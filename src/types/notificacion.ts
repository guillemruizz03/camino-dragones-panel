export type NotificationKind =
  | 'Correo'
  | 'Revisión'
  | 'Reunión'
  | 'Vencimiento'
  | 'Tarea'
  | 'Aprobación';

/** Aviso calculado en servidor y mostrado en el panel. */
export interface PanelNotification {
  /** Identificador estable para detectar avisos nuevos entre sondeos. */
  id: string;
  kind: NotificationKind;
  title: string;
  description: string;
  href: string;
  /** Fecha ISO usada para ordenar y mostrar el aviso. */
  occurredAt: string;
}
