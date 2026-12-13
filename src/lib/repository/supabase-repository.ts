import type {
  AuditEvent,
  Authority,
  Automation,
  Communication,
  Integration,
  Meeting,
  MessageTemplate,
  Permit,
  PermitDocument,
  RaceEdition,
  Task,
} from '@/types';
import type {
  AuditEventRow,
  AuthorityRow,
  CommunicationRow as CommunicationTableRow,
  DocumentRow as DocumentTableRow,
  PermitRow,
  RaceEditionRow,
  TaskRow,
} from '@/types/database';
import { getSupabaseAdminClient } from '@/lib/supabase/admin';
import {
  RepositoryWriteUnavailableError,
  type DataRepository,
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
 * Adaptador de solo lectura para Supabase.
 *
 * - Usa una credencial privada de servidor (`SUPABASE_SERVER_KEY`).
 * - Las tablas tienen RLS activo y ninguna política pública.
 * - No se ejecutan escrituras, migraciones ni llamadas a otros servicios.
 * - Cada fila se valida con Zod antes de convertirse en modelo de interfaz.
 * - Las relaciones se resuelven en memoria por los campos `*_id`; no se
 *   asume que existan claves foráneas declaradas.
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

interface SupabaseError {
  message: string;
}

function fail(operation: string, error: SupabaseError | null): never {
  throw new Error(
    `No se pudo ${operation} en Supabase: ${error?.message ?? 'error desconocido'}.`,
  );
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
    );
  }

  async function getPermit(code: string): Promise<Permit | null> {
    const { data, error } = await client()
      .from('demo_permits')
      .select(PERMIT_COLUMNS)
      .eq('reference_code', code)
      .maybeSingle();

    if (error) fail('leer el expediente', error);
    if (!data) return null;

    const row = data as PermitRow;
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

    return toPermit(
      row,
      authorityResult.data
        ? toAuthority(authorityResult.data as AuthorityRow)
        : undefined,
      editionResult.data
        ? toRaceEdition(editionResult.data as RaceEditionRow)
        : undefined,
    );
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
      toTask(row, row.permit_id ? codes.get(row.permit_id) : undefined),
    );
  }

  async function listCommunications(): Promise<Communication[]> {
    const [communicationsResult, permitsResult] = await Promise.all([
      client()
        .from('demo_communications')
        .select(COMMUNICATION_COLUMNS)
        .order('created_at', { ascending: false }),
      client().from('demo_permits').select(PERMIT_CODE_COLUMNS),
    ]);

    if (communicationsResult.error) {
      fail('leer las comunicaciones', communicationsResult.error);
    }
    if (permitsResult.error) {
      fail('leer las referencias de expedientes', permitsResult.error);
    }

    const codes = mapPermitCodes(permitsResult.data ?? []);

    return ((communicationsResult.data ?? []) as CommunicationTableRow[]).map(
      (row) =>
        toCommunication(
          row,
          row.permit_id ? codes.get(row.permit_id) : undefined,
        ),
    );
  }

  async function listAuditEvents(): Promise<AuditEvent[]> {
    const [auditResult, permitsResult] = await Promise.all([
      client()
        .from('demo_audit_events')
        .select(AUDIT_COLUMNS)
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

  return {
    listRaceEditions,
    listAuthorities,
    listPermits,
    getPermit,
    listTasks,
    listDocuments,
    listCommunications,
    async listMessageTemplates() {
      // No existe tabla de plantillas en el esquema real.
      return [] as MessageTemplate[];
    },
    listAuditEvents,
    async listIntegrations() {
      // No existe tabla de integraciones en el esquema real.
      return [] as Integration[];
    },
    async listAutomations() {
      // No existe tabla de automatizaciones en el esquema real.
      return [] as Automation[];
    },
    async listMeetings() {
      // `demo_calendar_events` está propuesta, no aplicada. No se inventan
      // reuniones ni se consulta una tabla que todavía no existe.
      return [] as Meeting[];
    },
    async createMeeting() {
      throw new RepositoryWriteUnavailableError('crear una reunión');
    },
    async updateMeeting() {
      throw new RepositoryWriteUnavailableError('editar una reunión');
    },
    async setMeetingStatus() {
      throw new RepositoryWriteUnavailableError('cambiar el estado de una reunión');
    },
    async ingestCommunication() {
      throw new RepositoryWriteUnavailableError('registrar un correo entrante');
    },
    async updateCommunication() {
      throw new RepositoryWriteUnavailableError('actualizar una comunicación');
    },
    async recordAuditEvent() {
      throw new RepositoryWriteUnavailableError('registrar auditoría');
    },
  };
}
