import 'server-only';
import type { PanelNotification } from '@/types';
import { DEMO_TODAY, NOT_AVAILABLE, UPCOMING_WINDOW_DAYS } from '@/lib/constants';
import { getRepository } from '@/lib/repository';
import { daysUntil } from '@/lib/utils/date';
import { upcomingMeetings } from './reuniones';

/**
 * Calcula las alertas del panel en servidor.
 *
 * No inventa nada: cada aviso procede de una reunión, un correo, un
 * vencimiento o una tarea que existe en la fuente de datos.
 */
export async function getNotifications(): Promise<PanelNotification[]> {
  const repository = getRepository();
  const [meetings, communications, permits, tasks] = await Promise.all([
    repository.listMeetings(),
    repository.listCommunications(),
    repository.listPermits(),
    repository.listTasks(),
  ]);

  const notifications: PanelNotification[] = [];

  communications
    .filter((communication) => communication.reviewStatus === 'Pendiente')
    .forEach((communication) => {
      const sender =
        communication.fromName ??
        communication.fromEmail ??
        communication.author ??
        NOT_AVAILABLE;

      notifications.push({
        id: `revision-${communication.id}`,
        kind: communication.externalRef ? 'Correo' : 'Revisión',
        title: communication.externalRef
          ? `Nuevo correo de ${sender}`
          : `Comunicación pendiente de revisión`,
        description: communication.subject,
        href: `/comunicaciones?mensaje=${communication.id}`,
        occurredAt:
          communication.receivedAt ?? `${communication.dateISO}T00:00:00`,
      });
    });

  upcomingMeetings(meetings).forEach((meeting) => {
    notifications.push({
      id: `meeting-${meeting.id}`,
      kind: 'Reunión',
      title: `Reunión próxima: ${meeting.title}`,
      description: `${meeting.startsAt.slice(11, 16)} · ${
        meeting.location || meeting.authorityName || NOT_AVAILABLE
      }`,
      href: `/calendario?reunion=${meeting.id}`,
      occurredAt: meeting.startsAt,
    });
  });

  permits
    .filter((permit) => {
      const remaining = daysUntil(permit.deadlineISO, DEMO_TODAY);
      return remaining >= 0 && remaining <= UPCOMING_WINDOW_DAYS;
    })
    .forEach((permit) => {
      notifications.push({
        id: `deadline-${permit.code}`,
        kind: 'Vencimiento',
        title: `Vencimiento próximo: ${permit.title}`,
        description: `${permit.code} · ${permit.deadline}`,
        href: `/expedientes/${permit.code}`,
        occurredAt: `${permit.deadlineISO}T00:00:00`,
      });
    });

  tasks
    .filter((task) => task.status !== 'Completada')
    .forEach((task) => {
      const remaining = daysUntil(task.dateISO, DEMO_TODAY);

      if (task.requiresHumanApproval) {
        notifications.push({
          id: `approval-${task.id}`,
          kind: 'Aprobación',
          title: `Actuación humana: ${task.title}`,
          description: `${task.code} · requiere aprobación antes de continuar`,
          href: `/expedientes/${task.code}`,
          occurredAt: `${task.dateISO}T00:00:00`,
        });
        return;
      }

      if (remaining >= 0 && remaining <= 7) {
        notifications.push({
          id: `task-${task.id}`,
          kind: 'Tarea',
          title: `Tarea pendiente: ${task.title}`,
          description: `${task.code} · ${task.date}`,
          href: `/expedientes/${task.code}`,
          occurredAt: `${task.dateISO}T00:00:00`,
        });
      }
    });

  return notifications
    .sort((a, b) => b.occurredAt.localeCompare(a.occurredAt))
    .slice(0, 20);
}
