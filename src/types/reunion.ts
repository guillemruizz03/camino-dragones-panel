/** Estado operativo de una reunión. */
export type MeetingStatus = 'Programada' | 'Realizada' | 'Cancelada';

/**
 * Reunión del calendario.
 *
 * `startsAt` y `endsAt` se guardan como fecha y hora local sin zona
 * (`YYYY-MM-DDTHH:mm:00`). La interfaz las muestra como hora de pared y no
 * convierte zonas horarias. En Supabase se persistirán como `timestamptz`.
 */
export interface Meeting {
  id: string;
  title: string;
  authorityId?: string;
  authorityName?: string;
  permitId?: string;
  permitCode?: string;
  description: string;
  location: string;
  participants: string;
  startsAt: string;
  endsAt: string;
  notes: string;
  status: MeetingStatus;
  createdAt: string;
  updatedAt: string;
}

/** Datos editables de una reunión. */
export interface MeetingInput {
  title: string;
  authorityId?: string;
  permitId?: string;
  description: string;
  location: string;
  participants: string;
  startsAt: string;
  endsAt: string;
  notes: string;
  status: MeetingStatus;
}
