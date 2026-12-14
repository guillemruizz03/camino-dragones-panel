import 'server-only';
import type { Meeting, MeetingStatus } from '@/types';
import { getCurrentISODate } from '@/lib/constants';
import { getRepository } from '@/lib/repository';
import { parseMeetingInput } from '@/lib/validation/meeting';
import { dateFromISO } from '@/lib/utils/date';

const ACTOR = 'Equipo de permisos';

export async function getMeetings(): Promise<Meeting[]> {
  const meetings = await getRepository().listMeetings();
  return meetings.sort((a, b) => a.startsAt.localeCompare(b.startsAt));
}

export async function createMeeting(raw: unknown): Promise<Meeting> {
  const input = parseMeetingInput(raw);
  const repository = getRepository();
  const meeting = await repository.createMeeting(input);

  await repository.recordAuditEvent({
    action: 'Reunión creada',
    entityType: 'Reunión',
    entityId: meeting.id,
    entityCode: meeting.permitCode,
    actor: ACTOR,
    detail: `${meeting.title} · ${dateFromISO(meeting.startsAt)} · ${meeting.startsAt.slice(11, 16)}`,
    category: 'Calendario',
  });

  return meeting;
}

export async function updateMeeting(
  id: string,
  raw: unknown,
): Promise<Meeting> {
  const input = parseMeetingInput(raw);
  const repository = getRepository();
  const meeting = await repository.updateMeeting(id, input);

  await repository.recordAuditEvent({
    action: 'Reunión actualizada',
    entityType: 'Reunión',
    entityId: meeting.id,
    entityCode: meeting.permitCode,
    actor: ACTOR,
    detail: `${meeting.title} · ${dateFromISO(meeting.startsAt)} · ${meeting.startsAt.slice(11, 16)}`,
    category: 'Calendario',
  });

  return meeting;
}

export async function setMeetingStatus(
  id: string,
  status: MeetingStatus,
): Promise<Meeting> {
  const repository = getRepository();
  const meeting = await repository.setMeetingStatus(id, status);

  await repository.recordAuditEvent({
    action: status === 'Cancelada' ? 'Reunión cancelada' : 'Estado de reunión actualizado',
    entityType: 'Reunión',
    entityId: meeting.id,
    entityCode: meeting.permitCode,
    actor: ACTOR,
    detail: `${meeting.title} · estado ${status}`,
    category: 'Calendario',
  });

  return meeting;
}

/** Reuniones programadas próximas, usadas por el panel y las alertas. */
export function upcomingMeetings(
  meetings: Meeting[],
  days = 7,
  today = getCurrentISODate(),
): Meeting[] {
  const todayTime = Date.parse(`${today}T00:00:00`);
  const limit = todayTime + days * 24 * 60 * 60 * 1000;

  return meetings
    .filter((meeting) => {
      if (meeting.status !== 'Programada') return false;
      const starts = Date.parse(meeting.startsAt);
      return starts >= todayTime && starts <= limit;
    })
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
}
