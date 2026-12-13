import 'server-only';
import type { CalendarEvent } from '@/types';
import { NOT_AVAILABLE } from '@/lib/constants';
import { getRepository } from '@/lib/repository';
import {
  formatTimeRange,
  dateFromISO,
} from '@/lib/utils/date';

const ISO_DATE_PREFIX = /^\d{4}-\d{2}-\d{2}/;

/**
 * Une en un solo flujo los tres tipos de evento del calendario:
 * reuniones editables, tareas y vencimientos de expedientes.
 */
export async function getCalendarEvents(): Promise<CalendarEvent[]> {
  const repository = getRepository();
  const [permits, tasks, meetings] = await Promise.all([
    repository.listPermits(),
    repository.listTasks(),
    repository.listMeetings(),
  ]);

  const events: CalendarEvent[] = [
    ...permits.map((permit) => ({
      id: `deadline-${permit.code}`,
      title: permit.title,
      dateISO: permit.deadlineISO,
      kind: 'Vencimiento' as const,
      code: permit.code,
      description: `Fecha límite del expediente · ${permit.authority ?? NOT_AVAILABLE}`,
    })),
    ...tasks.map((task) => ({
      id: task.id,
      title: task.title,
      dateISO: task.dateISO,
      kind: 'Tarea' as const,
      code: task.code,
      description: task.priority
        ? `Tarea · Prioridad ${task.priority.toLowerCase()}`
        : 'Tarea programada',
      priority: task.priority,
    })),
    ...meetings.map((meeting) => ({
      id: meeting.id,
      title: meeting.title,
      dateISO: dateFromISO(meeting.startsAt),
      timeLabel: formatTimeRange(meeting.startsAt, meeting.endsAt),
      kind: 'Reunión' as const,
      code: meeting.permitCode,
      description: meeting.location || 'Reunión sin ubicación indicada',
      status: meeting.status,
      meeting,
    })),
  ];

  // Sin fecha no se puede situar el evento en el calendario.
  return events
    .filter((event) => ISO_DATE_PREFIX.test(event.dateISO))
    .sort((a, b) => {
      const byDate = a.dateISO.localeCompare(b.dateISO);
      if (byDate !== 0) return byDate;
      return (a.timeLabel ?? '').localeCompare(b.timeLabel ?? '');
    });
}
