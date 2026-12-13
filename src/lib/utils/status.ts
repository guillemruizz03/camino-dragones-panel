export type StatusTone = 'neutral' | 'info' | 'warning' | 'success' | 'danger';

const TONES: Record<string, StatusTone> = {
  'En preparación': 'warning',
  'Pendiente de revisión': 'warning',
  'En trámite': 'info',
  Presentado: 'info',
  Aprobado: 'success',
  Pendiente: 'warning',
  Recibido: 'info',
  Validado: 'success',
  Rechazado: 'danger',
  Borrador: 'neutral',
  'Pendiente de aprobación': 'warning',
  Registrada: 'info',
  Respondida: 'success',
  Alta: 'danger',
  Media: 'warning',
  Baja: 'neutral',
  Propuesto: 'info',
  Desactivado: 'neutral',
  Preparada: 'info',
  'No conectado': 'neutral',
  Local: 'success',
  Programada: 'info',
  Realizada: 'success',
  Cancelada: 'danger',
  Revisada: 'success',
  'En curso': 'info',
  Conectado: 'success',
  Activo: 'success',
  Requerimiento: 'danger',
  Subsanación: 'warning',
  Autorización: 'success',
  Solicitud: 'info',
  Comunicación: 'neutral',
};

export function statusTone(status: string): StatusTone {
  return TONES[status] ?? 'neutral';
}
