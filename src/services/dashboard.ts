import 'server-only';
import type { AuditEvent, Integration, Permit, Priority, Task } from '@/types';
import { getCurrentISODate, UPCOMING_WINDOW_DAYS } from '@/lib/constants';
import { getRepository } from '@/lib/repository';
import { daysUntil } from '@/lib/utils/date';
import { getIntegrationsOverview } from './integraciones';

export interface DashboardMetric {
  id: 'active' | 'review' | 'deadlines' | 'tasks';
  label: string;
  value: number;
  hint: string;
}

export interface AgendaItem {
  id: string;
  title: string;
  dateISO: string;
  kind: 'Vencimiento' | 'Tarea' | 'Reunión';
  code: string;
  priority?: Priority;
  timeLabel?: string;
}

export interface DashboardData {
  metrics: DashboardMetric[];
  recentPermits: Permit[];
  pendingTasks: Task[];
  agenda: AgendaItem[];
  integrations: Integration[];
  recentAudit: AuditEvent[];
  documentSummary: {
    /**
     * `null` cuando la fuente no indica qué documentos son obligatorios
     * (por ejemplo, en Supabase: `demo_documents` no tiene esa columna).
     */
    required: number | null;
    validated: number;
    pending: number;
    tracksRequirements: boolean;
  };
}

export async function getDashboardData(): Promise<DashboardData> {
  const today = getCurrentISODate();
  const repository = getRepository();
  const [
    permits,
    tasks,
    documents,
    integrationsOverview,
    auditEvents,
    meetings,
  ] = await Promise.all([
    repository.listPermits(),
    repository.listTasks(),
    repository.listDocuments(),
    getIntegrationsOverview(),
    repository.listAuditEvents(),
    repository.listMeetings(),
  ]);
  const integrations = integrationsOverview.integrations;

  const pendingTasks = tasks.filter((task) => task.status !== 'Completada');

  const upcomingPermits = permits
    .filter((permit) => {
      const remaining = daysUntil(permit.deadlineISO, today);
      return remaining >= 0 && remaining <= UPCOMING_WINDOW_DAYS;
    })
    .sort((a, b) => a.deadlineISO.localeCompare(b.deadlineISO));

  const agenda: AgendaItem[] = [
    ...upcomingPermits.map((permit) => ({
      id: `deadline-${permit.code}`,
      title: permit.title,
      dateISO: permit.deadlineISO,
      kind: 'Vencimiento' as const,
      code: permit.code,
    })),
    ...pendingTasks.map((task) => ({
      id: task.id,
      title: task.title,
      dateISO: task.dateISO,
      kind: 'Tarea' as const,
      code: task.code,
      priority: task.priority,
    })),
    ...meetings
      .filter((meeting) => {
        const remaining = daysUntil(meeting.startsAt.slice(0, 10), today);
        return (
          meeting.status === 'Programada' &&
          remaining >= 0 &&
          remaining <= UPCOMING_WINDOW_DAYS
        );
      })
      .map((meeting) => ({
        id: meeting.id,
        title: meeting.title,
        dateISO: meeting.startsAt.slice(0, 10),
        kind: 'Reunión' as const,
        code: meeting.permitCode ?? '',
        timeLabel: meeting.startsAt.slice(11, 16),
      })),
  ]
    .sort((a, b) => a.dateISO.localeCompare(b.dateISO))
    .slice(0, 6);

  // Solo se calcula obligatoriedad si la fuente la declara. En Supabase está
  // sin definir y no se debe presentar un 0 % como si fuera un dato real.
  const tracksRequirements = documents.some(
    (document) => document.required !== undefined,
  );
  const requiredDocuments = documents.filter(
    (document) => document.required === true,
  );

  return {
    metrics: [
      {
        id: 'active',
        label: 'Expedientes activos',
        value: permits.filter((permit) => permit.status !== 'Aprobado').length,
        hint: 'En seguimiento',
      },
      {
        id: 'review',
        label: 'Pendientes de revisión',
        value: permits.filter(
          (permit) => permit.status === 'Pendiente de revisión',
        ).length,
        hint: 'Requieren atención',
      },
      {
        id: 'deadlines',
        label: 'Próximos vencimientos',
        value: upcomingPermits.length,
        hint: `En los próximos ${UPCOMING_WINDOW_DAYS} días`,
      },
      {
        id: 'tasks',
        label: 'Tareas pendientes',
        value: pendingTasks.length,
        hint: 'Por completar',
      },
    ],
    recentPermits: [...permits]
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .slice(0, 3),
    pendingTasks,
    agenda,
    integrations,
    recentAudit: [...auditEvents]
      .sort((a, b) => b.occurredAt.localeCompare(a.occurredAt))
      .slice(0, 5),
    documentSummary: {
      required: tracksRequirements ? requiredDocuments.length : null,
      validated: requiredDocuments.filter(
        (document) => document.status === 'Validado',
      ).length,
      pending: requiredDocuments.filter(
        (document) => document.status === 'Pendiente',
      ).length,
      tracksRequirements,
    },
  };
}
