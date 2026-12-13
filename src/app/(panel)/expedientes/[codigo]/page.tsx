import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  ArrowLeft,
  CalendarClock,
  FileText,
  MessageSquare,
  Pencil,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { buttonStyles } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { DemoNotice } from '@/components/ui/demo-notice';
import { EmptyState } from '@/components/ui/empty-state';
import { PageHeader } from '@/components/ui/page-header';
import { Progress } from '@/components/ui/progress';
import {
  formatDateTime,
  formatLongDate,
  relativeDaysLabel,
} from '@/lib/utils/date';
import { statusTone } from '@/lib/utils/status';
import { NOT_AVAILABLE } from '@/lib/constants';
import { getPermitDetail } from '@/services/expedientes';

export default async function ExpedienteDetailPage({
  params,
}: {
  params: Promise<{ codigo: string }>;
}) {
  const { codigo } = await params;
  const detail = await getPermitDetail(codigo);

  if (!detail) {
    notFound();
  }

  const { permit, documents, communications, tasks, auditEvents } = detail;
  const validatedDocuments = documents.filter(
    (document) => document.status === 'Validado',
  ).length;
  const documentCompletion = documents.length
    ? Math.round((validatedDocuments / documents.length) * 100)
    : 0;
  // Si la fuente no permite saber si un documento está verificado, no se
  // presenta un porcentaje de validación como si fuera un dato real.
  const hasDocumentStatus = documents.some(
    (document) => document.status !== NOT_AVAILABLE,
  );

  return (
    <>
      <PageHeader
        eyebrow={`Expedientes / ${permit.code}`}
        title={permit.title}
        description={permit.summary}
        actions={
          <>
            <Link
              href="/expedientes"
              className={buttonStyles('secondary')}
            >
              <ArrowLeft size={15} aria-hidden="true" />
              Volver
            </Link>
            <button
              type="button"
              disabled
              title="La edición no está disponible en esta interfaz."
              className={buttonStyles('primary')}
            >
              <Pencil size={15} aria-hidden="true" />
              Editar expediente
            </button>
          </>
        }
      />

      <DemoNotice>
        {process.env.DATA_SOURCE === 'supabase'
          ? 'Fuente Supabase seleccionada. La edición, la carga de archivos y el envío de comunicaciones no están disponibles en esta interfaz.'
          : 'Ficha de demostración con datos ficticios. La edición, la carga de archivos y el envío de comunicaciones están deshabilitados.'}
      </DemoNotice>

      <Card className="mb-5 p-5">
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
          <div>
            <p className="text-xs uppercase tracking-wide text-slate-400">
              Estado
            </p>
            <div className="mt-2">
              <Badge tone={statusTone(permit.status)}>{permit.status}</Badge>
            </div>
          </div>
          <div>
            <p className="text-xs uppercase tracking-wide text-slate-400">
              Organismo
            </p>
            <p className="mt-2 text-sm font-medium text-slate-800">
              {permit.authority ?? NOT_AVAILABLE}
            </p>
            <p className="mt-0.5 text-xs text-slate-500">
              {permit.municipality ?? NOT_AVAILABLE}
            </p>
          </div>
          <div>
            <p className="text-xs uppercase tracking-wide text-slate-400">
              Tipo de permiso
            </p>
            <p className="mt-2 text-sm font-medium text-slate-800">
              {permit.type}
            </p>
          </div>
          <div>
            <p className="text-xs uppercase tracking-wide text-slate-400">
              Fecha límite
            </p>
            <p className="mt-2 flex items-center gap-1.5 text-sm font-medium text-slate-800">
              <CalendarClock
                size={15}
                className="text-slate-400"
                aria-hidden="true"
              />
              {permit.deadline}
            </p>
            <p className="mt-0.5 text-xs text-slate-500">
              {relativeDaysLabel(permit.deadlineISO)}
            </p>
          </div>
        </div>
      </Card>

      <div className="grid gap-5 xl:grid-cols-[1.7fr_1fr]">
        <div className="min-w-0 space-y-5">
          <Card>
            <CardHeader
              title="Seguimiento"
              description="Progreso general y siguiente acción prevista"
            />
            <div className="p-5">
              {permit.progress === undefined ? (
                <p className="text-sm text-slate-500">
                  {NOT_AVAILABLE} · La fuente de datos no incluye un porcentaje
                  de progreso.
                </p>
              ) : (
                <Progress
                  value={permit.progress}
                  label="Progreso del expediente"
                />
              )}
              <div className="mt-5 rounded-lg border border-slate-200 bg-slate-50 p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                  Siguiente paso
                </p>
                <p className="mt-1.5 text-sm font-medium text-slate-800">
                  {permit.nextAction ?? NOT_AVAILABLE}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {permit.nextAction
                    ? 'Acción pendiente en el entorno de demostración.'
                    : 'La fuente de datos no incluye una siguiente acción.'}
                </p>
              </div>
              <dl className="mt-5 grid gap-4 sm:grid-cols-2">
                <div>
                  <dt className="text-xs text-slate-400">Responsable</dt>
                  <dd className="mt-1 text-sm text-slate-700">
                    {permit.owner ?? NOT_AVAILABLE}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-400">
                    Última actualización
                  </dt>
                  <dd className="mt-1 text-sm text-slate-700">
                    {formatLongDate(permit.updatedAt)}
                  </dd>
                </div>
              </dl>
            </div>
          </Card>

          <Card>
            <CardHeader
              title="Documentación"
              description={`${validatedDocuments} de ${documents.length} documentos validados`}
              action={
                <Link
                  href="/documentacion"
                  className="text-xs font-medium text-slate-600 hover:text-slate-900"
                >
                  Ver módulo
                </Link>
              }
            />
            {documents.length === 0 ? (
              <EmptyState
                title="Sin documentación registrada"
                description="Este expediente no tiene documentos asociados en la fuente consultada."
              />
            ) : (
              <>
                <div className="px-5 pt-4">
                  {hasDocumentStatus ? (
                    <Progress
                      value={documentCompletion}
                      hideValue
                      label={`${documentCompletion}% validado`}
                    />
                  ) : (
                    <p className="text-xs text-slate-500">
                      {NOT_AVAILABLE} · La fuente de datos no indica si los
                      documentos están verificados.
                    </p>
                  )}
                </div>
                <ul className="mt-2 divide-y divide-slate-100">
                  {documents.map((document) => (
                    <li
                      key={document.id}
                      className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5"
                    >
                      <div className="flex min-w-0 items-start gap-2.5">
                        <FileText
                          size={15}
                          className="mt-0.5 shrink-0 text-slate-400"
                          aria-hidden="true"
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-slate-800">
                            {document.name}
                          </p>
                          <p className="mt-0.5 text-xs text-slate-400">
                            {document.category}
                            {document.required === undefined
                              ? ' · Obligatoriedad no disponible'
                              : document.required
                                ? ' · Obligatorio'
                                : ' · Opcional'}
                          </p>
                        </div>
                      </div>
                      <Badge tone={statusTone(document.status)}>
                        {document.status}
                      </Badge>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </Card>

          <Card>
            <CardHeader
              title="Comunicaciones"
              description={`${communications.length} registros asociados`}
              action={
                <Link
                  href="/comunicaciones"
                  className="text-xs font-medium text-slate-600 hover:text-slate-900"
                >
                  Ver módulo
                </Link>
              }
            />
            {communications.length === 0 ? (
              <EmptyState
                title="Sin comunicaciones"
                description="No hay comunicaciones asociadas a este expediente."
              />
            ) : (
              <ul className="divide-y divide-slate-100">
                {communications.map((communication) => (
                  <li key={communication.id} className="px-5 py-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2">
                        <MessageSquare
                          size={15}
                          className="shrink-0 text-slate-400"
                          aria-hidden="true"
                        />
                        <p className="text-sm font-medium text-slate-800">
                          {communication.subject}
                        </p>
                      </div>
                      <Badge tone={statusTone(communication.status)}>
                        {communication.status}
                      </Badge>
                    </div>
                    <p className="mt-1.5 text-xs text-slate-500">
                      {communication.summary}
                    </p>
                    <p className="mt-1 text-xs text-slate-400">
                      {communication.channel} · {communication.direction} ·{' '}
                      {formatLongDate(communication.dateISO)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card>
            <CardHeader
              title="Actividad del expediente"
              description="Eventos de auditoría asociados"
              action={
                <Link
                  href="/auditoria"
                  className="text-xs font-medium text-slate-600 hover:text-slate-900"
                >
                  Ver auditoría
                </Link>
              }
            />
            {auditEvents.length === 0 ? (
              <EmptyState
                title="Sin actividad registrada"
                description="No hay eventos de auditoría para este expediente."
              />
            ) : (
              <ul className="divide-y divide-slate-100">
                {auditEvents.map((event) => (
                  <li key={event.id} className="px-5 py-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm font-medium text-slate-800">
                        {event.action}
                      </p>
                      <span className="text-xs text-slate-400">
                        {formatDateTime(event.occurredAt)}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-500">{event.detail}</p>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <div className="space-y-5">
          <Card>
            <CardHeader title="Tareas del expediente" />
            {tasks.length === 0 ? (
              <EmptyState
                title="Sin tareas pendientes"
                description="No hay tareas asociadas a este expediente."
              />
            ) : (
              <ul className="space-y-4 p-5">
                {tasks.map((task) => (
                  <li
                    key={task.id}
                    className="border-l-2 border-slate-200 pl-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm font-medium text-slate-800">
                        {task.title}
                      </p>
                      <Badge tone={statusTone(task.priority ?? NOT_AVAILABLE)}>
                        {task.priority ?? NOT_AVAILABLE}
                      </Badge>
                    </div>
                    <p className="mt-1 text-xs text-slate-400">
                      {formatLongDate(task.dateISO)} · {task.status}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card>
            <CardHeader title="Ficha del expediente" />
            <dl className="space-y-4 p-5 text-sm">
              <div>
                <dt className="text-xs text-slate-400">Referencia</dt>
                <dd className="mt-0.5 font-medium text-slate-800">
                  {permit.code}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-400">Tipo</dt>
                <dd className="mt-0.5 text-slate-700">{permit.type}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-400">Municipio</dt>
                <dd className="mt-0.5 text-slate-700">
                  {permit.municipality ?? NOT_AVAILABLE}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-400">Responsable</dt>
                <dd className="mt-0.5 text-slate-700">
                  {permit.owner ?? NOT_AVAILABLE}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-400">Última actualización</dt>
                <dd className="mt-0.5 text-slate-700">
                  {formatLongDate(permit.updatedAt)}
                </dd>
              </div>
            </dl>
          </Card>
        </div>
      </div>
    </>
  );
}
