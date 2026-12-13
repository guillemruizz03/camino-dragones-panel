import type {
  AuditCategory,
  AuditEvent,
  Authority,
  Communication,
  CommunicationStatus,
  DocumentStatus,
  Permit,
  PermitDocument,
  RaceEdition,
  Task,
} from '@/types';
import type {
  AuditEventRow,
  AuthorityRow,
  CommunicationRow,
  DocumentRow,
  Json,
  PermitCodeRow,
  PermitRow,
  RaceEditionRow,
  TaskRow,
} from '@/types/database';
import { NOT_AVAILABLE } from '@/lib/constants';
import { formatShortDate } from '@/lib/utils/date';
import {
  auditEventRowSchema,
  authorityRowSchema,
  communicationRowSchema,
  documentRowSchema,
  parseRow,
  parseRows,
  permitCodeRowSchema,
  permitRowSchema,
  raceEditionRowSchema,
  taskRowSchema,
} from './schemas';

/**
 * Conversión entre filas de Supabase y modelos de la interfaz.
 *
 * Reglas deliberadas:
 * - Toda fila se valida con Zod antes de convertirse (`./schemas.ts`).
 *   Una fila inválida lanza `RowValidationError`; no se repara en silencio.
 * - Los campos que no existen en la base de datos no se rellenan con datos
 *   inventados: quedan sin definir y la interfaz muestra "No disponible".
 * - Las relaciones se resuelven por los campos `*_id` recibidos, sin asumir
 *   que existan claves foráneas declaradas en la base de datos.
 * - Los estados son texto libre en la base de datos y se conservan tal cual.
 */

const TABLE = {
  editions: 'demo_race_editions',
  authorities: 'demo_authorities',
  permits: 'demo_permits',
  documents: 'demo_documents',
  tasks: 'demo_tasks',
  communications: 'demo_communications',
  audit: 'demo_audit_events',
} as const;

function text(value: string | null | undefined, fallback = ''): string {
  const normalized = value?.trim();
  return normalized ? normalized : fallback;
}

function dateOnly(value: string | null | undefined): string {
  return value ? value.slice(0, 10) : '';
}

function displayDate(
  value: string | null | undefined,
  fallback = 'Sin fecha',
): string {
  const iso = dateOnly(value);
  return iso ? formatShortDate(iso) : fallback;
}

/** El estado documental solo se deriva de `verified`, que sí existe. */
function documentStatus(verified: boolean | null): DocumentStatus {
  if (verified === true) return 'Validado';
  if (verified === false) return 'Pendiente';
  return NOT_AVAILABLE;
}

/** La aprobación humana sí existe; el estado editorial no. */
function communicationStatus(
  approvedByHuman: boolean | null,
): CommunicationStatus {
  if (approvedByHuman === true) return 'Registrada';
  if (approvedByHuman === false) return 'Borrador';
  return NOT_AVAILABLE;
}

function mapRaceEdition(row: RaceEditionRow): RaceEdition {
  return {
    id: row.id,
    name: row.name,
    year: row.year,
    status: text(row.status, NOT_AVAILABLE),
    notes: text(row.notes),
    createdAt: row.created_at,
  };
}

export function toRaceEdition(row: unknown): RaceEdition {
  return mapRaceEdition(parseRow(raceEditionRowSchema, row, TABLE.editions));
}

function mapAuthority(row: AuthorityRow): Authority {
  return {
    id: row.id,
    name: row.name,
    jurisdiction: text(row.jurisdiction),
    websiteUrl: text(row.website_url),
    notes: text(row.notes),
    createdAt: row.created_at,
  };
}

export function toAuthority(row: unknown): Authority {
  return mapAuthority(parseRow(authorityRowSchema, row, TABLE.authorities));
}

function mapPermit(
  row: PermitRow,
  authority?: Authority,
  edition?: RaceEdition,
): Permit {
  return {
    id: row.id,
    code: row.reference_code,
    title: row.title,
    authority: authority?.name,
    authorityId: row.authority_id ?? undefined,
    editionId: row.edition_id ?? undefined,
    editionName: edition?.name,
    status: text(row.status, NOT_AVAILABLE),
    deadline: displayDate(row.due_date),
    deadlineISO: dateOnly(row.due_date),
    type: text(row.source_type, NOT_AVAILABLE),
    municipality: authority?.jurisdiction || undefined,
    summary: text(row.notes),
    updatedAt: row.updated_at ?? row.created_at,
  };
}

export function toPermit(
  row: unknown,
  authority?: Authority,
  edition?: RaceEdition,
): Permit {
  return mapPermit(parseRow(permitRowSchema, row, TABLE.permits), authority, edition);
}

/**
 * Resuelve la colección completa de expedientes con sus organismos y ediciones.
 * Se usa para que las tres tablas se validen una sola vez por consulta.
 */
export function toPermitCollection(
  permitRows: unknown,
  authorityRows: unknown,
  editionRows: unknown,
): Permit[] {
  const permits = parseRows(permitRowSchema, permitRows, TABLE.permits);
  const authorities = new Map(
    parseRows(authorityRowSchema, authorityRows, TABLE.authorities).map(
      (row) => {
        const authority = mapAuthority(row);
        return [authority.id, authority] as const;
      },
    ),
  );
  const editions = new Map(
    parseRows(raceEditionRowSchema, editionRows, TABLE.editions).map((row) => {
      const edition = mapRaceEdition(row);
      return [edition.id, edition] as const;
    }),
  );

  return permits.map((row) =>
    mapPermit(
      row,
      row.authority_id ? authorities.get(row.authority_id) : undefined,
      row.edition_id ? editions.get(row.edition_id) : undefined,
    ),
  );
}

export function toDocument(
  row: unknown,
  permitCode: string | undefined,
): PermitDocument {
  const parsed: DocumentRow = parseRow(
    documentRowSchema,
    row,
    TABLE.documents,
  );

  return {
    id: parsed.id,
    permitCode: permitCode ?? 'Sin expediente',
    name: parsed.title,
    category: text(parsed.document_type, NOT_AVAILABLE),
    status: documentStatus(parsed.verified),
    updatedAt: parsed.created_at,
    permitId: parsed.permit_id ?? undefined,
    documentType: parsed.document_type ?? undefined,
    versionLabel: parsed.version_label ?? undefined,
    sourceType: parsed.source_type ?? undefined,
    sourceUrl: parsed.source_url ?? undefined,
    verified: parsed.verified ?? undefined,
    validUntil: parsed.valid_until ?? undefined,
    notes: parsed.notes ?? undefined,
    createdAt: parsed.created_at,
  };
}

export function toTask(row: unknown, permitCode: string | undefined): Task {
  const parsed: TaskRow = parseRow(taskRowSchema, row, TABLE.tasks);

  return {
    id: parsed.id,
    title: parsed.title,
    code: permitCode ?? 'Sin expediente',
    date: displayDate(parsed.due_at),
    dateISO: dateOnly(parsed.due_at),
    status: text(parsed.status, NOT_AVAILABLE),
    permitId: parsed.permit_id ?? undefined,
    assignedAgent: parsed.assigned_agent ?? undefined,
    dueAt: parsed.due_at ?? undefined,
    requiresHumanApproval: parsed.requires_human_approval ?? undefined,
  };
}

export function toCommunication(
  row: unknown,
  permitCode: string | undefined,
): Communication {
  const parsed: CommunicationRow = parseRow(
    communicationRowSchema,
    row,
    TABLE.communications,
  );

  return {
    id: parsed.id,
    permitCode: permitCode ?? 'Sin expediente',
    subject: parsed.subject,
    channel: text(parsed.channel, NOT_AVAILABLE),
    direction: text(parsed.direction, NOT_AVAILABLE),
    dateISO: dateOnly(parsed.created_at),
    status: communicationStatus(parsed.approved_by_human),
    summary: text(parsed.body).slice(0, 140),
    permitId: parsed.permit_id ?? undefined,
    body: parsed.body ?? undefined,
    externalRef: parsed.external_ref ?? undefined,
    approvedByHuman: parsed.approved_by_human ?? undefined,
  };
}

const CATEGORY_BY_ENTITY: Record<string, AuditCategory> = {
  permit: 'Expediente',
  expediente: 'Expediente',
  document: 'Documento',
  documento: 'Documento',
  communication: 'Comunicación',
  comunicacion: 'Comunicación',
  comunicación: 'Comunicación',
  integracion: 'Integración',
  integración: 'Integración',
  integration: 'Integración',
  system: 'Sistema',
  sistema: 'Sistema',
  meeting: 'Calendario',
  reunion: 'Calendario',
  reunión: 'Calendario',
  calendar: 'Calendario',
  calendario: 'Calendario',
  task: 'Expediente',
  tarea: 'Expediente',
};

const VALID_CATEGORIES = new Set<AuditCategory>([
  'Expediente',
  'Documento',
  'Comunicación',
  'Sistema',
  'Integración',
  'Calendario',
]);

function summarizeDetails(details: Json | null): string {
  if (details === null) return 'Sin detalle';
  if (typeof details === 'string') return details;
  if (typeof details === 'number' || typeof details === 'boolean') {
    return String(details);
  }
  if (Array.isArray(details)) {
    return details
      .map((item) =>
        typeof item === 'object' && item !== null
          ? JSON.stringify(item)
          : String(item),
      )
      .join(', ');
  }

  if (typeof details.detail === 'string' && details.detail.trim()) {
    return details.detail;
  }

  return Object.entries(details)
    .map(([key, value]) => {
      if (value === null) return `${key}: —`;
      if (typeof value === 'object') return `${key}: ${JSON.stringify(value)}`;
      return `${key}: ${String(value)}`;
    })
    .join(' · ');
}

function normalizeEntityType(entityType: string): string {
  return entityType
    .toLowerCase()
    .replace(/^demo_/, '')
    .replace(/s$/, '');
}

/** El código de expediente se resuelve por id cuando el evento lo referencia. */
export function toAuditEvent(
  row: unknown,
  permitCodeById: Map<string, string>,
): AuditEvent {
  const parsed: AuditEventRow = parseRow(
    auditEventRowSchema,
    row,
    TABLE.audit,
  );
  const entityType = text(parsed.entity_type, 'Sistema');
  const normalized = normalizeEntityType(entityType);
  const isPermit = normalized === 'permit' || normalized === 'expediente';

  const detailsObj =
    parsed.details &&
    typeof parsed.details === 'object' &&
    !Array.isArray(parsed.details)
      ? parsed.details
      : null;
  const detailsEntityCode =
    detailsObj && typeof detailsObj.entityCode === 'string'
      ? detailsObj.entityCode
      : undefined;
  const detailsCategory =
    detailsObj &&
    typeof detailsObj.category === 'string' &&
    VALID_CATEGORIES.has(detailsObj.category as AuditCategory)
      ? (detailsObj.category as AuditCategory)
      : undefined;

  return {
    id: parsed.id,
    occurredAt: parsed.created_at,
    actor: text(parsed.actor, NOT_AVAILABLE),
    action: parsed.event_type,
    entity: entityType,
    entityCode:
      detailsEntityCode ??
      (isPermit && parsed.entity_id
        ? permitCodeById.get(parsed.entity_id)
        : undefined),
    detail: summarizeDetails(parsed.details ?? null),
    category: detailsCategory ?? CATEGORY_BY_ENTITY[normalized] ?? 'Sistema',
    entityType,
    entityId: parsed.entity_id ?? undefined,
  };
}

/**
 * Mapa `id → reference_code` para resolver relaciones sin joins.
 * Valida explícitamente las filas seleccionadas.
 */
export function mapPermitCodes(rows: unknown): Map<string, string> {
  const permits: PermitCodeRow[] = parseRows(
    permitCodeRowSchema,
    rows,
    TABLE.permits,
  );

  return new Map(permits.map((permit) => [permit.id, permit.reference_code]));
}
