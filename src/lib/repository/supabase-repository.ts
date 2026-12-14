import type {
  AuditEvent,
  AuditEventInput,
  Authority,
  Automation,
  Communication,
  CommunicationClassification,
  CommunicationReviewStatus,
  DraftCommunicationInput,
  InboundCommunicationInput,
  Integration,
  Meeting,
  MeetingInput,
  MeetingStatus,
  MessageTemplate,
  Permit,
  PermitDocument,
  RaceEdition,
  Task,
  TaskInput,
  TaskStatus,
} from '@/types';
import type {
  AuditEventRow,
  AuthorityRow,
  CommunicationRow as CommunicationTableRow,
  DocumentRow as DocumentTableRow,
  Json,
  PermitRow,
  RaceEditionRow,
  TaskRow,
} from '@/types/database';
import { getSupabaseAdminClient } from '@/lib/supabase/admin';
import { formatShortDate } from '@/lib/utils/date';
import {
  RepositoryNotFoundError,
  type CommunicationUpdate,
  type DataRepository,
  type IngestCommunicationResult,
} from './data-repository';
import {
  mapPermitCodes,
  toAuditEvent,
  toAuthority,
  toCommunication,
  toDocument,
  toPermit,
  toPermitCollection,
  toRaceEdition,
  toTask,
} from './supabase/mappers';

/**
 * Adaptador de lectura y escritura para Supabase sobre las 7 tablas existentes.
 *
 * - Usa credencial privada de servidor (`SUPABASE_SERVER_KEY`).
 * - Cada fila leída se valida con Zod antes de convertirse al modelo de UI.
 * - Las reuniones editables y metadatos extendidos de bandeja (hasta que se
 *   aplique la migración DDL) se almacenan como instantáneas en `demo_audit_events`
 *   con `entity_type` técnico filtrado del historial visible de auditoría.
 */

const EDITION_COLUMNS = 'id,name,year,status,notes,created_at';
const AUTHORITY_COLUMNS =
  'id,name,jurisdiction,website_url,notes,created_at';
const PERMIT_COLUMNS =
  'id,edition_id,authority_id,title,reference_code,status,due_date,submitted_at,source_type,source_ref,notes,created_at,updated_at';
const PERMIT_CODE_COLUMNS = 'id,reference_code';
const DOCUMENT_COLUMNS =
  'id,permit_id,title,document_type,version_label,source_type,source_url,verified,valid_until,notes,created_at';
const TASK_COLUMNS =
  'id,permit_id,title,assigned_agent,status,due_at,requires_human_approval,created_at';
const COMMUNICATION_COLUMNS =
  'id,permit_id,channel,direction,subject,body,external_ref,approved_by_human,created_at';
const AUDIT_COLUMNS =
  'id,entity_type,entity_id,event_type,actor,details,created_at';

const CALENDAR_SNAPSHOT_ENTITY = 'calendar_snapshot';
const COMMUNICATION_META_ENTITY = 'communication_meta';
const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const PERMIT_STATUS_LABELS: Record<string, string> = {
  preparing: 'En preparación',
  draft: 'En preparación',
  pending_review: 'Pendiente de revisión',
  in_progress: 'En trámite',
  submitted: 'Presentado',
  approved: 'Aprobado',
};

const TASK_STATUS_LABELS: Record<string, string> = {
  pending: 'Pendiente',
  in_progress: 'En curso',
  completed: 'Completada',
};

const TASK_STATUS_TO_DB: Record<string, string> = {
  Pendiente: 'pending',
  'En curso': 'in_progress',
  Completada: 'completed',
};

const CHANNEL_LABELS: Record<string, string> = {
  gmail_demo: 'Correo',
  gmail: 'Correo',
  email: 'Correo',
};

const DIRECTION_LABELS: Record<string, string> = {
  incoming: 'Entrante',
  inbound: 'Entrante',
  outgoing: 'Saliente',
  outbound: 'Saliente',
  draft: 'Borrador',
};

interface CommunicationMeta {
  fromName?: string;
  fromEmail?: string;
  receivedAt?: string;
  webLink?: string;
  gmailThreadId?: string;
  mailboxId?: InboundCommunicationInput['mailboxId'];
  authorityId?: string;
  authorityName?: string;
  reviewStatus?: CommunicationReviewStatus;
  reviewedAt?: string;
  classification?: CommunicationClassification;
  extractedDeadlineISO?: string;
  extractedDeadlineReason?: string;
  createdTaskId?: string;
}

interface SupabaseError {
  message: string;
}

function fail(operation: string, error: SupabaseError | null): never {
  throw new Error(
    `No se pudo ${operation} en Supabase: ${error?.message ?? 'error desconocido'}.`,
  );
}

function normalizePermitStatus(permit: Permit): Permit {
  return {
    ...permit,
    status: PERMIT_STATUS_LABELS[permit.status] ?? permit.status,
  };
}

function normalizeTaskStatus(task: Task): Task {
  return {
    ...task,
    status: TASK_STATUS_LABELS[task.status] ?? task.status,
  };
}

function isObjectRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function extractCommunicationMeta(
  rows: AuditEventRow[],
): Map<string, CommunicationMeta> {
  const byComm = new Map<string, CommunicationMeta>();

  for (const row of rows) {
    if (!row.entity_id || !isObjectRecord(row.details)) continue;
    const prev = byComm.get(row.entity_id) ?? {};
    const details = row.details;

    byComm.set(row.entity_id, {
      ...prev,
      ...(typeof details.fromName === 'string'
        ? { fromName: details.fromName }
        : {}),
      ...(typeof details.fromEmail === 'string'
        ? { fromEmail: details.fromEmail }
        : {}),
      ...(typeof details.receivedAt === 'string'
        ? { receivedAt: details.receivedAt }
        : {}),
      ...(typeof details.webLink === 'string'
        ? { webLink: details.webLink }
        : {}),
      ...(typeof details.gmailThreadId === 'string'
        ? { gmailThreadId: details.gmailThreadId }
        : {}),
      ...(details.mailboxId === 'personal' || details.mailboxId === 'corporate'
        ? { mailboxId: details.mailboxId }
        : {}),
      ...(typeof details.authorityId === 'string'
        ? { authorityId: details.authorityId }
        : {}),
      ...(typeof details.authorityName === 'string'
        ? { authorityName: details.authorityName }
        : {}),
      ...(details.reviewStatus === 'Pendiente' ||
        details.reviewStatus === 'Revisada'
        ? { reviewStatus: details.reviewStatus }
        : {}),
      ...(typeof details.reviewedAt === 'string'
        ? { reviewedAt: details.reviewedAt }
        : details.reviewStatus === 'Pendiente'
          ? { reviewedAt: undefined }
          : {}),
      ...(typeof details.classification === 'string'
        ? {
          classification:
            details.classification as CommunicationClassification,
        }
        : {}),
      ...(typeof details.extractedDeadlineISO === 'string'
        ? { extractedDeadlineISO: details.extractedDeadlineISO }
        : {}),
      ...(typeof details.extractedDeadlineReason === 'string'
        ? { extractedDeadlineReason: details.extractedDeadlineReason }
        : {}),
      ...(typeof details.createdTaskId === 'string'
        ? { createdTaskId: details.createdTaskId }
        : {}),
    });
  }

  return byComm;
}

function enrichCommunication(
  base: Communication,
  meta: CommunicationMeta | undefined,
  authorityNames: Map<string, string>,
): Communication {
  const channel = CHANNEL_LABELS[base.channel] ?? base.channel;
  const direction = DIRECTION_LABELS[base.direction] ?? base.direction;
  const authorityId = meta?.authorityId ?? base.authorityId;
  const authorityName =
    meta?.authorityName ??
    (authorityId ? authorityNames.get(authorityId) : undefined);

  const reviewStatus: CommunicationReviewStatus =
    meta?.reviewStatus ??
    (base.approvedByHuman === true ? 'Revisada' : 'Pendiente');

  const status =
    direction === 'Entrante' && !base.approvedByHuman
      ? 'Pendiente de aprobación'
      : base.status;

  return {
    ...base,
    channel,
    direction,
    status,
    author: meta?.fromName ?? base.author,
    fromName: meta?.fromName,
    fromEmail: meta?.fromEmail,
    receivedAt: meta?.receivedAt ?? base.receivedAt,
    webLink: meta?.webLink,
    gmailThreadId: meta?.gmailThreadId,
    mailboxId: meta?.mailboxId,
    authorityId,
    authorityName,
    reviewStatus,
    reviewedAt: meta?.reviewedAt,
    classification: meta?.classification,
    extractedDeadlineISO: meta?.extractedDeadlineISO,
    extractedDeadlineReason: meta?.extractedDeadlineReason,
    createdTaskId: meta?.createdTaskId,
  };
}

export function createSupabaseRepository(): DataRepository {
  function client() {
    return getSupabaseAdminClient();
  }

  async function listRaceEditions(): Promise<RaceEdition[]> {
    const { data, error } = await client()
      .from('demo_race_editions')
      .select(EDITION_COLUMNS)
      .order('year', { ascending: false });

    if (error) fail('leer las ediciones', error);

    return (data ?? []).map(toRaceEdition);
  }

  async function listAuthorities(): Promise<Authority[]> {
    const { data, error } = await client()
      .from('demo_authorities')
      .select(AUTHORITY_COLUMNS)
      .order('name', { ascending: true });

    if (error) fail('leer los organismos', error);

    return (data ?? []).map(toAuthority);
  }

  async function listPermits(): Promise<Permit[]> {
    const [permitsResult, authoritiesResult, editionsResult] =
      await Promise.all([
        client()
          .from('demo_permits')
          .select(PERMIT_COLUMNS)
          .order('due_date', { ascending: true, nullsFirst: false }),
        client().from('demo_authorities').select(AUTHORITY_COLUMNS),
        client().from('demo_race_editions').select(EDITION_COLUMNS),
      ]);

    if (permitsResult.error) {
      fail('leer los expedientes', permitsResult.error);
    }
    if (authoritiesResult.error) {
      fail('leer los organismos', authoritiesResult.error);
    }
    if (editionsResult.error) {
      fail('leer las ediciones', editionsResult.error);
    }

    return toPermitCollection(
      permitsResult.data ?? [],
      authoritiesResult.data ?? [],
      editionsResult.data ?? [],
    ).map(normalizePermitStatus);
  }

  async function getPermit(code: string): Promise<Permit | null> {
    // Limit(1) evita fallo cuando existen filas repetidas con el mismo reference_code.
    const { data, error } = await client()
      .from('demo_permits')
      .select(PERMIT_COLUMNS)
      .eq('reference_code', code)
      .order('created_at', { ascending: true })
      .limit(1);

    if (error) fail('leer el expediente', error);
    if (!data || data.length === 0) return null;

    const row = data[0] as PermitRow;
    const [authorityResult, editionResult] = await Promise.all([
      row.authority_id
        ? client()
          .from('demo_authorities')
          .select(AUTHORITY_COLUMNS)
          .eq('id', row.authority_id)
          .maybeSingle()
        : Promise.resolve({ data: null, error: null }),
      row.edition_id
        ? client()
          .from('demo_race_editions')
          .select(EDITION_COLUMNS)
          .eq('id', row.edition_id)
          .maybeSingle()
        : Promise.resolve({ data: null, error: null }),
    ]);

    if (authorityResult.error) {
      fail('leer el organismo del expediente', authorityResult.error);
    }
    if (editionResult.error) {
      fail('leer la edición del expediente', editionResult.error);
    }

    return normalizePermitStatus(
      toPermit(
        row,
        authorityResult.data
          ? toAuthority(authorityResult.data as AuthorityRow)
          : undefined,
        editionResult.data
          ? toRaceEdition(editionResult.data as RaceEditionRow)
          : undefined,
      ),
    );
  }

  async function findPermitRowByCode(
    code: string,
  ): Promise<PermitRow | null> {
    const { data, error } = await client()
      .from('demo_permits')
      .select(PERMIT_COLUMNS)
      .eq('reference_code', code)
      .order('created_at', { ascending: true })
      .limit(1);

    if (error) fail('buscar el expediente', error);
    return data && data.length > 0 ? (data[0] as PermitRow) : null;
  }

  async function listDocuments(): Promise<PermitDocument[]> {
    const [documentsResult, permitsResult] = await Promise.all([
      client()
        .from('demo_documents')
        .select(DOCUMENT_COLUMNS)
        .order('created_at', { ascending: false }),
      client().from('demo_permits').select(PERMIT_CODE_COLUMNS),
    ]);

    if (documentsResult.error) {
      fail('leer los documentos', documentsResult.error);
    }
    if (permitsResult.error) {
      fail('leer las referencias de expedientes', permitsResult.error);
    }

    const codes = mapPermitCodes(permitsResult.data ?? []);

    return ((documentsResult.data ?? []) as DocumentTableRow[]).map((row) =>
      toDocument(row, row.permit_id ? codes.get(row.permit_id) : undefined),
    );
  }

  async function listTasks(): Promise<Task[]> {
    const [tasksResult, permitsResult] = await Promise.all([
      client()
        .from('demo_tasks')
        .select(TASK_COLUMNS)
        .order('due_at', { ascending: true, nullsFirst: false }),
      client().from('demo_permits').select(PERMIT_CODE_COLUMNS),
    ]);

    if (tasksResult.error) fail('leer las tareas', tasksResult.error);
    if (permitsResult.error) {
      fail('leer las referencias de expedientes', permitsResult.error);
    }

    const codes = mapPermitCodes(permitsResult.data ?? []);

    return ((tasksResult.data ?? []) as TaskRow[]).map((row) =>
      normalizeTaskStatus(
        toTask(row, row.permit_id ? codes.get(row.permit_id) : undefined),
      ),
    );
  }

  async function createTask(input: TaskInput): Promise<Task> {
    let permitId =
      input.permitId && UUID_RE.test(input.permitId)
        ? input.permitId
        : undefined;
    let permitCode = input.permitCode;

    if (!permitId && permitCode) {
      const permit = await findPermitRowByCode(permitCode);
      if (permit) {
        permitId = permit.id;
        permitCode = permit.reference_code;
      }
    } else if (permitId && !permitCode) {
      const { data } = await client()
        .from('demo_permits')
        .select(PERMIT_CODE_COLUMNS)
        .eq('id', permitId)
        .maybeSingle();
      if (data) permitCode = (data as { reference_code: string }).reference_code;
    }

    const dueAtIso = input.dueAt
      ? input.dueAt.includes('T')
        ? input.dueAt
        : `${input.dueAt}T09:00:00Z`
      : null;

    const { data, error } = await client()
      .from('demo_tasks')
      .insert({
        permit_id: permitId ?? null,
        title: input.title,
        assigned_agent: input.assignedAgent ?? 'n8n_ingesta',
        status: TASK_STATUS_TO_DB[input.status ?? 'Pendiente'] ?? 'pending',
        due_at: dueAtIso,
        requires_human_approval: input.requiresHumanApproval ?? false,
      })
      .select(TASK_COLUMNS)
      .single();

    if (error || !data) fail('crear la tarea', error);

    const task = normalizeTaskStatus(toTask(data as TaskRow, permitCode));
    return {
      ...task,
      priority: input.priority,
      date: task.dateISO ? formatShortDate(task.dateISO) : 'Sin fecha',
    };
  }

  async function updateTaskStatus(
    id: string,
    status: TaskStatus,
  ): Promise<Task> {
    if (!UUID_RE.test(id)) {
      throw new RepositoryNotFoundError('la tarea', id);
    }

    const { data, error } = await client()
      .from('demo_tasks')
      .update({ status: TASK_STATUS_TO_DB[status] ?? status })
      .eq('id', id)
      .select(TASK_COLUMNS)
      .maybeSingle();

    if (error) fail('actualizar la tarea', error);
    if (!data) throw new RepositoryNotFoundError('la tarea', id);

    const row = data as TaskRow;
    let permitCode: string | undefined;
    if (row.permit_id) {
      const { data: permitData } = await client()
        .from('demo_permits')
        .select(PERMIT_CODE_COLUMNS)
        .eq('id', row.permit_id)
        .maybeSingle();
      permitCode = (permitData as { reference_code: string } | null)
        ?.reference_code;
    }

    return normalizeTaskStatus(toTask(row, permitCode));
  }

  async function listCommunications(): Promise<Communication[]> {
    const [communicationsResult, permitsResult, authoritiesResult, metaResult] =
      await Promise.all([
        client()
          .from('demo_communications')
          .select(COMMUNICATION_COLUMNS)
          .order('created_at', { ascending: false }),
        client().from('demo_permits').select(PERMIT_CODE_COLUMNS),
        client().from('demo_authorities').select(AUTHORITY_COLUMNS),
        client()
          .from('demo_audit_events')
          .select(AUDIT_COLUMNS)
          .eq('entity_type', COMMUNICATION_META_ENTITY)
          .order('created_at', { ascending: true }),
      ]);

    if (communicationsResult.error) {
      fail('leer las comunicaciones', communicationsResult.error);
    }
    if (permitsResult.error) {
      fail('leer las referencias de expedientes', permitsResult.error);
    }
    if (authoritiesResult.error) {
      fail('leer los organismos', authoritiesResult.error);
    }
    if (metaResult.error) {
      fail('leer los metadatos de comunicaciones', metaResult.error);
    }

    const codes = mapPermitCodes(permitsResult.data ?? []);
    const authorityNames = new Map(
      ((authoritiesResult.data ?? []) as AuthorityRow[]).map((row) => [
        row.id,
        row.name,
      ]),
    );
    const metaById = extractCommunicationMeta(
      (metaResult.data ?? []) as AuditEventRow[],
    );

    return ((communicationsResult.data ?? []) as CommunicationTableRow[]).map(
      (row) => {
        const base = toCommunication(
          row,
          row.permit_id ? codes.get(row.permit_id) : undefined,
        );
        return enrichCommunication(base, metaById.get(row.id), authorityNames);
      },
    );
  }

  async function saveCommunicationMeta(
    communicationId: string,
    meta: Record<string, unknown>,
    actor = 'n8n_gmail',
  ): Promise<void> {
    const { error } = await client()
      .from('demo_audit_events')
      .insert({
        entity_type: COMMUNICATION_META_ENTITY,
        entity_id: UUID_RE.test(communicationId) ? communicationId : null,
        event_type: 'communication_meta_saved',
        actor,
        details: meta as Json,
      });

    if (error) fail('guardar los metadatos de comunicación', error);
  }

  async function loadSingleEnrichedCommunication(
    id: string,
  ): Promise<Communication | null> {
    if (!UUID_RE.test(id)) {
      return null;
    }

    const { data, error } = await client()
      .from('demo_communications')
      .select(COMMUNICATION_COLUMNS)
      .eq('id', id)
      .maybeSingle();

    if (error) fail('leer la comunicación', error);
    if (!data) return null;

    const row = data as CommunicationTableRow;
    const [permitResult, authoritiesResult, metaResult] = await Promise.all([
      row.permit_id
        ? client()
          .from('demo_permits')
          .select(PERMIT_CODE_COLUMNS)
          .eq('id', row.permit_id)
          .maybeSingle()
        : Promise.resolve({ data: null, error: null }),
      client().from('demo_authorities').select(AUTHORITY_COLUMNS),
      client()
        .from('demo_audit_events')
        .select(AUDIT_COLUMNS)
        .eq('entity_type', COMMUNICATION_META_ENTITY)
        .eq('entity_id', row.id)
        .order('created_at', { ascending: true }),
    ]);

    if (permitResult.error) fail('leer el expediente', permitResult.error);
    if (authoritiesResult.error) {
      fail('leer los organismos', authoritiesResult.error);
    }
    if (metaResult.error) {
      fail('leer metadatos de la comunicación', metaResult.error);
    }

    const authorityNames = new Map(
      ((authoritiesResult.data ?? []) as AuthorityRow[]).map((item) => [
        item.id,
        item.name,
      ]),
    );
    const metaById = extractCommunicationMeta(
      (metaResult.data ?? []) as AuditEventRow[],
    );
    const permitCode = (permitResult.data as { reference_code: string } | null)
      ?.reference_code;

    return enrichCommunication(
      toCommunication(row, permitCode),
      metaById.get(row.id),
      authorityNames,
    );
  }

  async function ingestCommunication(
    input: InboundCommunicationInput,
  ): Promise<IngestCommunicationResult> {
    const { data: existingRows, error: existingError } = await client()
      .from('demo_communications')
      .select(COMMUNICATION_COLUMNS)
      .eq('external_ref', input.externalRef)
      .limit(1);

    if (existingError) {
      fail('comprobar duplicados de correo', existingError);
    }

    if (existingRows && existingRows.length > 0) {
      const existing = await loadSingleEnrichedCommunication(
        (existingRows[0] as CommunicationTableRow).id,
      );
      if (existing) {
        return { created: false, communication: existing };
      }
    }

    const permit = input.permitCode
      ? await findPermitRowByCode(input.permitCode.trim())
      : null;

    let authorityName: string | undefined;
    if (input.authorityId) {
      const { data: authData } = await client()
        .from('demo_authorities')
        .select(AUTHORITY_COLUMNS)
        .eq('id', input.authorityId)
        .maybeSingle();
      authorityName = (authData as AuthorityRow | null)?.name;
    }

    const { data: inserted, error: insertError } = await client()
      .from('demo_communications')
      .insert({
        permit_id: permit?.id ?? null,
        channel: 'gmail',
        direction: 'incoming',
        subject: input.subject,
        body: input.body ?? null,
        external_ref: input.externalRef,
        approved_by_human: false,
      })
      .select(COMMUNICATION_COLUMNS)
      .single();

    if (insertError || !inserted) {
      fail('registrar el correo entrante', insertError);
    }

    const insertedRow = inserted as CommunicationTableRow;

    await saveCommunicationMeta(insertedRow.id, {
      fromName: input.fromName ?? null,
      fromEmail: input.fromEmail ?? null,
      receivedAt: input.receivedAt ?? insertedRow.created_at,
      webLink: input.webLink ?? null,
      gmailThreadId: input.gmailThreadId ?? null,
      mailboxId: input.mailboxId ?? 'personal',
      authorityId: input.authorityId ?? null,
      authorityName: authorityName ?? null,
      classification: input.classification ?? 'Comunicación',
      extractedDeadlineISO: input.extractedDeadlineISO ?? null,
      extractedDeadlineReason: input.extractedDeadlineReason ?? null,
      createdTaskId: input.createdTaskId ?? null,
      reviewStatus: 'Pendiente',
    });

    const communication = await loadSingleEnrichedCommunication(insertedRow.id);
    if (!communication) {
      fail('recuperar la comunicación creada', null);
    }

    return { created: true, communication };
  }

  async function createDraftCommunication(
    input: DraftCommunicationInput,
  ): Promise<Communication> {
    const code = input.permitCode?.trim();
    const permit = code ? await findPermitRowByCode(code) : null;

    if (code && !permit) {
      throw new RepositoryNotFoundError('el expediente', code);
    }

    const { data: inserted, error: insertError } = await client()
      .from('demo_communications')
      .insert({
        permit_id: permit?.id ?? null,
        channel: input.channel ?? 'gmail',
        direction: 'draft',
        subject: input.subject.trim(),
        body: input.body.trim(),
        external_ref: null,
        approved_by_human: false,
      })
      .select(COMMUNICATION_COLUMNS)
      .single();

    if (insertError || !inserted) {
      fail('guardar el borrador', insertError);
    }

    const insertedRow = inserted as CommunicationTableRow;

    await saveCommunicationMeta(
      insertedRow.id,
      {
        fromName: 'Equipo de permisos',
        classification: 'Comunicación',
        reviewStatus: 'Pendiente',
        replyToId: input.replyToId ?? null,
        mailboxId: input.mailboxId ?? 'personal',
      },
      'Equipo de permisos',
    );

    const communication = await loadSingleEnrichedCommunication(insertedRow.id);
    if (!communication) {
      fail('recuperar el borrador creado', null);
    }

    return communication;
  }

  async function updateCommunication(
    id: string,
    update: CommunicationUpdate,
  ): Promise<Communication> {
    const current = await loadSingleEnrichedCommunication(id);
    if (!current) {
      throw new RepositoryNotFoundError('la comunicación', id);
    }

    const patch: Record<string, unknown> = {};

    if (update.permitCode !== undefined) {
      const code = update.permitCode?.trim();
      if (!code) {
        patch.permit_id = null;
      } else {
        const permit = await findPermitRowByCode(code);
        if (!permit) {
          throw new RepositoryNotFoundError('el expediente', code);
        }
        patch.permit_id = permit.id;
      }
    }

    if (update.approvedByHuman !== undefined) {
      patch.approved_by_human = update.approvedByHuman;
    }

    if (update.subject !== undefined) {
      patch.subject = update.subject.trim();
    }

    if (update.body !== undefined) {
      patch.body = update.body;
    }

    if (Object.keys(patch).length > 0) {
      const { error: updateError } = await client()
        .from('demo_communications')
        .update(patch)
        .eq('id', id);

      if (updateError) fail('actualizar la comunicación', updateError);
    }

    const metaPatch: Record<string, unknown> = {};

    if (update.reviewStatus !== undefined) {
      metaPatch.reviewStatus = update.reviewStatus;
      if (update.reviewStatus === 'Revisada') {
        metaPatch.reviewedAt = new Date().toISOString();
      }
    } else if (update.approvedByHuman === true) {
      metaPatch.reviewStatus = 'Revisada';
      metaPatch.reviewedAt = new Date().toISOString();
    }

    if (update.classification !== undefined) {
      metaPatch.classification = update.classification;
    }

    if (update.createdTaskId !== undefined) {
      metaPatch.createdTaskId = update.createdTaskId;
    }

    if (Object.keys(metaPatch).length > 0) {
      await saveCommunicationMeta(id, metaPatch, 'Equipo de permisos');
    }

    const updated = await loadSingleEnrichedCommunication(id);
    if (!updated) {
      throw new RepositoryNotFoundError('la comunicación', id);
    }

    return updated;
  }

  async function listMeetings(): Promise<Meeting[]> {
    const { data, error } = await client()
      .from('demo_audit_events')
      .select(AUDIT_COLUMNS)
      .eq('entity_type', CALENDAR_SNAPSHOT_ENTITY)
      .order('created_at', { ascending: true });

    if (error) fail('leer las reuniones', error);

    const byId = new Map<string, Meeting>();
    for (const row of (data ?? []) as AuditEventRow[]) {
      if (isObjectRecord(row.details) && isObjectRecord(row.details.meeting)) {
        const meeting = row.details.meeting as unknown as Meeting;
        if (typeof meeting.id === 'string') {
          byId.set(meeting.id, meeting);
        }
      }
    }

    return Array.from(byId.values());
  }

  async function resolveMeetingRelations(input: MeetingInput): Promise<{
    authorityName?: string;
    permitCode?: string;
  }> {
    let authorityName: string | undefined;
    let permitCode: string | undefined;

    if (input.authorityId && UUID_RE.test(input.authorityId)) {
      const { data } = await client()
        .from('demo_authorities')
        .select('name')
        .eq('id', input.authorityId)
        .maybeSingle();
      authorityName = (data as { name: string } | null)?.name;
    }

    if (input.permitId && UUID_RE.test(input.permitId)) {
      const { data } = await client()
        .from('demo_permits')
        .select('reference_code')
        .eq('id', input.permitId)
        .maybeSingle();
      permitCode = (data as { reference_code: string } | null)?.reference_code;
    }

    return { authorityName, permitCode };
  }

  async function saveMeetingSnapshot(meeting: Meeting): Promise<void> {
    const { error } = await client()
      .from('demo_audit_events')
      .insert({
        entity_type: CALENDAR_SNAPSHOT_ENTITY,
        entity_id: UUID_RE.test(meeting.id) ? meeting.id : null,
        event_type: 'calendar_meeting_state',
        actor: 'Equipo de permisos',
        details: { meeting } as unknown as Json,
      });

    if (error) fail('guardar la reunión', error);
  }

  async function createMeeting(input: MeetingInput): Promise<Meeting> {
    const { authorityName, permitCode } = await resolveMeetingRelations(input);
    const timestamp = new Date().toISOString();

    const meeting: Meeting = {
      id: crypto.randomUUID(),
      title: input.title,
      authorityId: input.authorityId,
      authorityName,
      permitId: input.permitId,
      permitCode,
      description: input.description,
      location: input.location,
      participants: input.participants,
      startsAt: input.startsAt,
      endsAt: input.endsAt,
      notes: input.notes,
      status: input.status,
      createdAt: timestamp,
      updatedAt: timestamp,
    };

    await saveMeetingSnapshot(meeting);
    return meeting;
  }

  async function updateMeeting(
    id: string,
    input: MeetingInput,
  ): Promise<Meeting> {
    const existing = (await listMeetings()).find((item) => item.id === id);
    if (!existing) {
      throw new RepositoryNotFoundError('la reunión', id);
    }

    const { authorityName, permitCode } = await resolveMeetingRelations(input);

    const updated: Meeting = {
      ...existing,
      title: input.title,
      authorityId: input.authorityId,
      authorityName,
      permitId: input.permitId,
      permitCode,
      description: input.description,
      location: input.location,
      participants: input.participants,
      startsAt: input.startsAt,
      endsAt: input.endsAt,
      notes: input.notes,
      status: input.status,
      updatedAt: new Date().toISOString(),
    };

    await saveMeetingSnapshot(updated);
    return updated;
  }

  async function setMeetingStatus(
    id: string,
    status: MeetingStatus,
  ): Promise<Meeting> {
    const existing = (await listMeetings()).find((item) => item.id === id);
    if (!existing) {
      throw new RepositoryNotFoundError('la reunión', id);
    }

    const updated: Meeting = {
      ...existing,
      status,
      updatedAt: new Date().toISOString(),
    };

    await saveMeetingSnapshot(updated);
    return updated;
  }

  async function listAuditEvents(): Promise<AuditEvent[]> {
    const [auditResult, permitsResult] = await Promise.all([
      client()
        .from('demo_audit_events')
        .select(AUDIT_COLUMNS)
        .not(
          'entity_type',
          'in',
          `("${CALENDAR_SNAPSHOT_ENTITY}","${COMMUNICATION_META_ENTITY}")`,
        )
        .order('created_at', { ascending: false }),
      client().from('demo_permits').select(PERMIT_CODE_COLUMNS),
    ]);

    if (auditResult.error) fail('leer la auditoría', auditResult.error);
    if (permitsResult.error) {
      fail('leer las referencias de expedientes', permitsResult.error);
    }

    const codes = mapPermitCodes(permitsResult.data ?? []);

    return ((auditResult.data ?? []) as AuditEventRow[]).map((row) =>
      toAuditEvent(row, codes),
    );
  }

  async function recordAuditEvent(input: AuditEventInput): Promise<AuditEvent> {
    const entityId =
      input.entityId && UUID_RE.test(input.entityId) ? input.entityId : null;

    const details: Record<string, unknown> = {
      detail: input.detail,
      category: input.category,
      ...(input.entityCode ? { entityCode: input.entityCode } : {}),
      ...(input.entityId && !entityId ? { originalEntityId: input.entityId } : {}),
      ...(input.details ?? {}),
    };

    const { data, error } = await client()
      .from('demo_audit_events')
      .insert({
        entity_type: input.entityType,
        entity_id: entityId,
        event_type: input.action,
        actor: input.actor,
        details: details as Json,
      })
      .select(AUDIT_COLUMNS)
      .single();

    if (error || !data) fail('registrar auditoría', error);

    const row = data as AuditEventRow;
    const codes = new Map<string, string>();
    if (entityId && input.entityCode) {
      codes.set(entityId, input.entityCode);
    }

    return toAuditEvent(row, codes);
  }

  return {
    listRaceEditions,
    listAuthorities,
    listPermits,
    getPermit,
    listTasks,
    createTask,
    updateTaskStatus,
    listDocuments,
    listCommunications,
    async listMessageTemplates() {
      return [] as MessageTemplate[];
    },
    listAuditEvents,
    async listIntegrations() {
      return [] as Integration[];
    },
    async listAutomations() {
      return [] as Automation[];
    },
    listMeetings,
    createMeeting,
    updateMeeting,
    setMeetingStatus,
    ingestCommunication,
    createDraftCommunication,
    updateCommunication,
    recordAuditEvent,
  };
}
