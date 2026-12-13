import Link from 'next/link';
import {
  ArrowRight,
  CalendarClock,
  CircleAlert,
  FolderCheck,
  ListTodo,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card, CardHeader } from '@/components/ui/card';
import { DemoNotice } from '@/components/ui/demo-notice';
import { PageHeader } from '@/components/ui/page-header';
import { Progress } from '@/components/ui/progress';
import { StatCard } from '@/components/ui/stat-card';
import { DEMO_TODAY, NOT_AVAILABLE } from '@/lib/constants';
import {
  formatDateTime,
  formatLongDate,
  formatShortDate,
  relativeDaysLabel,
} from '@/lib/utils/date';
import { statusTone } from '@/lib/utils/status';
import { getDashboardData, type DashboardMetric } from '@/services/dashboard';
import { getSystemRuntimeStatus } from '@/services/integraciones';

const METRIC_ICONS = {
  active: FolderCheck,
  review: CircleAlert,
  deadlines: CalendarClock,
  tasks: ListTodo,
} as const;

function metricIcon(metric: DashboardMetric) {
  return METRIC_ICONS[metric.id];
}

export default async function DashboardPage() {
  const [data, runtime] = await Promise.all([
    getDashboardData(),
    getSystemRuntimeStatus(),
  ]);
  const isSupabase = runtime.dataSource === 'supabase';
  const documentCompletion =
    data.documentSummary.required !== null && data.documentSummary.required > 0
      ? Math.round(
          (data.documentSummary.validated / data.documentSummary.required) * 100,
        )
      : null;

  return (
    <>
      <PageHeader
        eyebrow="Panel de control"
        title="Resumen general"
        description={`${formatLongDate(DEMO_TODAY)} · Supervisa expedientes, plazos y actividad administrativa.`}
        actions={
          <span className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-600">
            {isSupabase ? 'Supabase desarrollo · activo' : 'Solo lectura · demo'}
          </span>
        }
      />

      <DemoNotice>
        {isSupabase
          ? 'Conectado al proyecto Supabase de desarrollo y al receptor n8n/Gmail. Los envíos externos siguen deshabilitados sin autorización humana.'
          : undefined}
      </DemoNotice>

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {data.metrics.map((metric) => (
          <StatCard
            key={metric.id}
            label={metric.label}
            value={metric.value}
            hint={metric.hint}
            icon={metricIcon(metric)}
          />
        ))}
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.65fr_1fr]">
        <div className="min-w-0 space-y-5">
          <Card>
            <CardHeader
              title="Expedientes recientes"
              description="Permisos registrados en el entorno de prueba"
              action={
                <Link
                  href="/expedientes"
                  className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900"
                >
                  Ver todos <ArrowRight size={13} aria-hidden="true" />
                </Link>
              }
            />
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs text-slate-500">
                  <tr>
                    <th className="whitespace-nowrap px-3 py-3 font-medium sm:px-5">
                      Expediente
                    </th>
                    <th className="hidden whitespace-nowrap px-5 py-3 font-medium md:table-cell">
                      Estado
                    </th>
                    <th className="hidden whitespace-nowrap px-5 py-3 font-medium md:table-cell">
                      Vencimiento
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.recentPermits.map((permit) => (
                    <tr
                      key={permit.id}
                      className="transition-colors hover:bg-slate-50/70"
                    >
                      <td className="px-3 py-4 sm:px-5">
                        <Link
                          href={`/expedientes/${permit.code}`}
                          className="font-semibold text-slate-900 hover:underline"
                        >
                          {permit.title}
                        </Link>
                        <div className="mt-1 text-xs text-slate-400">
                          {permit.code} · {permit.authority ?? NOT_AVAILABLE}
                        </div>
                        <div className="mt-2 flex flex-wrap items-center gap-2 md:hidden">
                          <Badge tone={statusTone(permit.status)}>
                            {permit.status}
                          </Badge>
                          <span className="text-xs text-slate-500">
                            {permit.deadline}
                          </span>
                        </div>
                      </td>
                      <td className="hidden whitespace-nowrap px-5 py-4 md:table-cell">
                        <Badge tone={statusTone(permit.status)}>
                          {permit.status}
                        </Badge>
                      </td>
                      <td className="hidden whitespace-nowrap px-5 py-4 text-slate-600 md:table-cell">
                        {permit.deadline}
                        <div className="mt-0.5 text-xs text-slate-400">
                          {relativeDaysLabel(permit.deadlineISO)}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          <Card>
            <CardHeader
              title="Agenda próxima"
              description="Vencimientos y tareas de los siguientes días"
              action={
                <Link
                  href="/calendario"
                  className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900"
                >
                  Calendario <ArrowRight size={13} aria-hidden="true" />
                </Link>
              }
            />
            <ul className="divide-y divide-slate-100">
              {data.agenda.map((item) => (
                <li
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5"
                >
                  <div className="min-w-0">
                    <Link
                      href={
                        item.kind === 'Reunión' ||
                        !item.code ||
                        item.code === 'Sin expediente'
                          ? '/calendario'
                          : `/expedientes/${item.code}`
                      }
                      className="text-sm font-medium text-slate-800 hover:underline"
                    >
                      {item.title}
                    </Link>
                    <div className="mt-0.5 text-xs text-slate-400">
                      {item.code || 'Sin expediente asociado'}
                      {item.timeLabel ? ` · ${item.timeLabel}` : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <Badge
                      tone={
                        item.kind === 'Vencimiento'
                          ? 'warning'
                          : item.kind === 'Reunión'
                            ? 'info'
                            : 'neutral'
                      }
                    >
                      {item.kind}
                    </Badge>
                    <span className="whitespace-nowrap text-xs text-slate-500">
                      {formatShortDate(item.dateISO)}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          </Card>

          <Card>
            <CardHeader
              title="Actividad reciente"
              description="Últimos eventos del registro de demostración"
              action={
                <Link
                  href="/auditoria"
                  className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900"
                >
                  Auditoría <ArrowRight size={13} aria-hidden="true" />
                </Link>
              }
            />
            <ul className="divide-y divide-slate-100">
              {data.recentAudit.map((event) => (
                <li key={event.id} className="flex gap-3 px-5 py-3.5">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-slate-300" />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm font-medium text-slate-800">
                        {event.action}
                      </p>
                      <span className="text-xs text-slate-400">
                        {formatDateTime(event.occurredAt)}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {event.detail}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          </Card>
        </div>

        <div className="space-y-5">
          <Card>
            <CardHeader
              title="Próximas tareas"
              description={`${data.pendingTasks.length} pendientes`}
            />
            <div className="space-y-4 p-5">
              {data.pendingTasks.map((task) => (
                <div
                  key={task.id}
                  className="border-l-2 border-slate-200 pl-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Link
                      href={
                        task.code && task.code !== 'Sin expediente'
                          ? `/expedientes/${task.code}`
                          : '/calendario'
                      }
                      className="text-sm font-medium text-slate-800 hover:underline"
                    >
                      {task.title}
                    </Link>
                    <Badge tone={statusTone(task.priority ?? NOT_AVAILABLE)}>
                      {task.priority ?? NOT_AVAILABLE}
                    </Badge>
                  </div>
                  <div className="mt-1 text-xs text-slate-400">
                    {task.code} · {task.date}
                  </div>
                </div>
              ))}
            </div>
          </Card>

          <Card>
            <CardHeader
              title="Documentación obligatoria"
              description="Validación sobre el total requerido"
              action={
                <Link
                  href="/documentacion"
                  className="text-xs font-medium text-slate-600 hover:text-slate-900"
                >
                  Ver checklist
                </Link>
              }
            />
            <div className="p-5">
              {documentCompletion === null ? (
                <div>
                  <p className="text-sm font-medium text-slate-800">
                    {NOT_AVAILABLE}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    La fuente de datos no indica qué documentos son
                    obligatorios, así que no se calcula un porcentaje.
                  </p>
                </div>
              ) : (
                <>
                  <div className="flex items-end justify-between gap-3">
                    <div>
                      <p className="text-3xl font-semibold tracking-tight text-slate-900">
                        {documentCompletion}%
                      </p>
                      <p className="mt-1 text-xs text-slate-400">
                        {data.documentSummary.validated} de{' '}
                        {data.documentSummary.required} documentos validados
                      </p>
                    </div>
                    <Badge tone="warning">
                      {data.documentSummary.pending} pendientes
                    </Badge>
                  </div>
                  <Progress
                    value={documentCompletion}
                    className="mt-4"
                    hideValue
                  />
                </>
              )}
            </div>
          </Card>

          <Card>
            <CardHeader
              title="Estado de las conexiones"
              description={
                isSupabase
                  ? 'Estado en tiempo real de servicios locales y desarrollo'
                  : 'Sin conexiones externas activas'
              }
            />
            <div className="space-y-3 p-5">
              {data.integrations.map((integration) => (
                <div
                  key={integration.id}
                  className="flex items-center justify-between gap-3 text-sm"
                >
                  <span className="font-medium text-slate-700">
                    {integration.name}
                  </span>
                  <Badge tone={statusTone(integration.status)}>
                    {integration.status}
                  </Badge>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </>
  );
}
