export type AuditCategory =
  | 'Expediente'
  | 'Documento'
  | 'Comunicación'
  | 'Sistema'
  | 'Integración'
  | 'Calendario';

export interface AuditEvent {
  id: string;
  /** Fecha y hora ISO del evento. */
  occurredAt: string;
  actor: string;
  action: string;
  entity: string;
  entityCode?: string;
  detail: string;
  category: AuditCategory;
  /** Valores originales de `demo_audit_events`. */
  entityType?: string;
  entityId?: string;
}

/** Entrada para registrar un evento de auditoría desde la aplicación. */
export interface AuditEventInput {
  action: string;
  entityType: string;
  entityId?: string;
  entityCode?: string;
  actor: string;
  detail: string;
  category: AuditCategory;
  details?: Record<string, unknown>;
}
