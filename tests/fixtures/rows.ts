import type {
  AuditEventRow,
  AuthorityRow,
  CommunicationRow,
  DocumentRow,
  PermitCodeRow,
  PermitRow,
  RaceEditionRow,
  TaskRow,
} from '@/types/database';

/**
 * Filas ficticias para las pruebas de contrato.
 *
 * No contienen datos reales de producción. Los identificadores son cadenas
 * legibles a propósito: el esquema real no se ha confirmado como UUID.
 */

export const editionRows: RaceEditionRow[] = [
  {
    id: 'edition-2027',
    name: 'Edición de prueba 2027',
    year: 2027,
    status: 'Preparación',
    notes: 'Edición ficticia',
    created_at: '2026-11-20T10:00:00+00:00',
  },
  {
    id: 'edition-legacy',
    name: 'Edición sin año',
    year: null,
    status: null,
    notes: null,
    created_at: '2026-01-05T08:00:00+00:00',
  },
];

export const authorityRows: AuthorityRow[] = [
  {
    id: 'authority-ayto',
    name: 'Ayuntamiento ficticio',
    jurisdiction: 'Municipio ficticio',
    website_url: 'https://example.test/ayto',
    notes: 'Organismo de prueba',
    created_at: '2026-11-20T10:00:00+00:00',
  },
  {
    id: 'authority-sin-datos',
    name: 'Organismo sin jurisdicción',
    jurisdiction: null,
    website_url: null,
    notes: null,
    created_at: '2026-11-20T10:00:00+00:00',
  },
];

export const permitRows: PermitRow[] = [
  {
    id: 'permit-0001',
    edition_id: 'edition-2027',
    authority_id: 'authority-ayto',
    title: 'Autorización de ocupación de vía',
    reference_code: 'TEST-2027-001',
    status: 'En trámite',
    due_date: '2027-03-15',
    submitted_at: '2026-12-01T09:30:00+00:00',
    source_type: 'Solicitud',
    source_ref: 'EXP-1',
    notes: 'Expediente de prueba',
    created_at: '2026-11-20T10:00:00+00:00',
    updated_at: '2026-12-01T09:30:00+00:00',
  },
  {
    id: 'permit-0002',
    edition_id: null,
    authority_id: null,
    title: 'Expediente sin relaciones',
    reference_code: 'TEST-2027-002',
    status: null,
    due_date: null,
    submitted_at: null,
    source_type: null,
    source_ref: null,
    notes: null,
    created_at: '2026-11-21T10:00:00+00:00',
    updated_at: null,
  },
];

export const permitCodeRows: PermitCodeRow[] = permitRows.map((permit) => ({
  id: permit.id,
  reference_code: permit.reference_code,
}));

export const documentRows: DocumentRow[] = [
  {
    id: 'document-0001',
    permit_id: 'permit-0001',
    title: 'Póliza de seguro',
    document_type: 'Seguro',
    version_label: 'v1',
    source_type: 'manual',
    source_url: 'https://example.test/seguro.pdf',
    verified: true,
    valid_until: '2027-06-30',
    notes: 'Documento de prueba',
    created_at: '2026-11-25T12:00:00+00:00',
  },
  {
    id: 'document-0002',
    permit_id: 'permit-0001',
    title: 'Autorización pendiente',
    document_type: null,
    version_label: null,
    source_type: null,
    source_url: null,
    verified: false,
    valid_until: null,
    notes: null,
    created_at: '2026-11-26T12:00:00+00:00',
  },
  {
    id: 'document-0003',
    permit_id: 'permit-0002',
    title: 'Documento sin verificar',
    document_type: '',
    version_label: null,
    source_type: null,
    source_url: null,
    verified: null,
    valid_until: null,
    notes: null,
    created_at: '2026-11-27T12:00:00+00:00',
  },
  {
    id: 'document-orphan',
    permit_id: null,
    title: 'Documento huérfano',
    document_type: 'Otro',
    version_label: null,
    source_type: null,
    source_url: null,
    verified: null,
    valid_until: null,
    notes: null,
    created_at: '2026-11-28T12:00:00+00:00',
  },
];

export const taskRows: TaskRow[] = [
  {
    id: 'task-0001',
    permit_id: 'permit-0001',
    title: 'Revisar documentación',
    assigned_agent: 'agente-demo',
    status: 'Pendiente',
    due_at: '2027-02-01T08:00:00+00:00',
    requires_human_approval: true,
    created_at: '2026-11-20T10:00:00+00:00',
  },
  {
    id: 'task-0002',
    permit_id: null,
    title: 'Tarea sin fecha',
    assigned_agent: null,
    status: 'Estado desconocido',
    due_at: null,
    requires_human_approval: false,
    created_at: '2026-11-20T10:00:00+00:00',
  },
];

export const communicationRows: CommunicationRow[] = [
  {
    id: 'communication-0001',
    permit_id: 'permit-0001',
    channel: 'Correo',
    direction: 'Saliente',
    subject: 'Solicitud de subsanación',
    body: 'x'.repeat(200),
    external_ref: 'MSG-1',
    approved_by_human: true,
    created_at: '2026-12-02T09:00:00+00:00',
  },
  {
    id: 'communication-0002',
    permit_id: 'permit-0001',
    channel: null,
    direction: null,
    subject: 'Borrador sin aprobar',
    body: null,
    external_ref: null,
    approved_by_human: false,
    created_at: '2026-12-03T09:00:00+00:00',
  },
  {
    id: 'communication-0003',
    permit_id: 'permit-0002',
    channel: 'Registro',
    direction: 'Entrante',
    subject: 'Comunicación sin aprobación registrada',
    body: 'Texto',
    external_ref: null,
    approved_by_human: null,
    created_at: '2026-12-04T09:00:00+00:00',
  },
];

export const auditEventRows: AuditEventRow[] = [
  {
    id: 'audit-0001',
    entity_type: 'demo_permits',
    entity_id: 'permit-0001',
    event_type: 'permit.created',
    actor: 'sistema',
    details: { origen: 'prueba', ok: true },
    created_at: '2026-12-05T09:00:00+00:00',
  },
  {
    id: 'audit-0002',
    entity_type: 'Documents',
    entity_id: 'document-0001',
    event_type: 'document.verified',
    actor: null,
    details: ['uno', 'dos'],
    created_at: '2026-12-06T09:00:00+00:00',
  },
  {
    id: 'audit-0003',
    entity_type: null,
    entity_id: null,
    event_type: 'system.tick',
    actor: null,
    details: null,
    created_at: '2026-12-07T09:00:00+00:00',
  },
];
