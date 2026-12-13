import type { Priority } from './common';
import type { Meeting } from './reunion';

export type CalendarEventKind = 'Vencimiento' | 'Tarea' | 'Reunión';

/**
 * Elemento unificado del calendario: reuniones, tareas y vencimientos.
 * Solo las reuniones son editables.
 */
export interface CalendarEvent {
  id: string;
  title: string;
  /** Día del evento en formato `YYYY-MM-DD`. */
  dateISO: string;
  /** Hora de inicio y fin, solo para reuniones. */
  timeLabel?: string;
  kind: CalendarEventKind;
  code?: string;
  description: string;
  priority?: Priority;
  status?: string;
  /** Presente solo cuando `kind === 'Reunión'`. */
  meeting?: Meeting;
}
