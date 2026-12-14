import 'server-only';
import type { PanelNotification } from '@/types';
import { getCurrentISODate, NOT_AVAILABLE, UPCOMING_WINDOW_DAYS } from '@/lib/constants';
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
  const today = getCurrentISODate();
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
          : communication.direction === 'Borrador'
            ? 'Borrador pendiente de revisión humana'
            : 'Comunicación pendiente de revisión',
        description: communication.classification
          ? `${communication.classification} · ${communication.subject}`
          : communication.subject,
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
      const remaining = daysUntil(permit.deadlineISO, today);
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
      const remaining = daysUntil(task.dateISO, today);
      const taskHref =
        task.code && task.code !== 'Sin expediente'
          ? `/expedientes/${task.code}`
          : '/calendario';
      const taskOccurredAt = task.dueAt ?? (task.dateISO ? `${task.dateISO}T00:00:00` : new Date().toISOString());

      if (task.requiresHumanApproval) {
        notifications.push({
          id: `approval-${task.id}`,
          kind: 'Aprobación',
          title: `Actuación humana: ${task.title}`,
          description: `${task.code} · requiere aprobación antes de continuar`,
          href: taskHref,
          occurredAt: taskOccurredAt,
        });
        return;
      }

      if (remaining >= 0 && remaining <= 7) {
        notifications.push({
          id: `task-${task.id}`,
          kind: 'Tarea',
          title: `Tarea pendiente: ${task.title}`,
          description: `${task.code} · ${task.date}`,
          href: taskHref,
          occurredAt: taskOccurredAt,
        });
      }
    });

  return notifications
    .sort((a, b) => {
      const aMail = a.kind === 'Correo' ? 0 : 1;
      const bMail = b.kind === 'Correo' ? 0 : 1;
      if (aMail !== bMail) return aMail - bMail;
      return b.occurredAt.localeCompare(a.occurredAt);
    })
    .slice(0, 20);
}
