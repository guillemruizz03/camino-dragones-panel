'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Check,
  ExternalLink,
  FileText,
  Mail,
  MessageSquare,
  Phone,
  RefreshCw,
  Search,
  Users,
  type LucideIcon,
} from 'lucide-react';
import type {
  Communication,
  CommunicationRow,
  Permit,
  MessageTemplate,
} from '@/types';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { DEMO_TODAY, NOT_AVAILABLE } from '@/lib/constants';
import { formatDateTime, formatLongDate } from '@/lib/utils/date';
import { statusTone } from '@/lib/utils/status';
import { cn } from '@/lib/utils/cn';

const CHANNEL_ICONS: Record<string, LucideIcon> = {
  Correo: Mail,
  Registro: FileText,
  Llamada: Phone,
  Reunión: Users,
};

type InboxTab = 'pendientes' | 'revisadas' | 'todas';

function DirectionIcon({ communication }: { communication: Communication }) {
  if (communication.direction === 'Entrante') {
    return <ArrowDownLeft size={14} aria-hidden="true" />;
  }
  if (communication.direction === 'Saliente') {
    return <ArrowUpRight size={14} aria-hidden="true" />;
  }
  return <RefreshCw size={13} aria-hidden="true" />;
}

export function CommunicationsWorkspace({
  initialRows,
  permits,
  templates,
  initialMessageId,
}: {
  initialRows: CommunicationRow[];
  permits: Permit[];
  templates: MessageTemplate[];
  initialMessageId?: string;
}) {
  const router = useRouter();
  const [rows, setRows] = useState(initialRows);
  const [tab, setTab] = useState<InboxTab>('pendientes');
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(
    initialMessageId ?? initialRows[0]?.communication.id ?? null,
  );
  const [assignCode, setAssignCode] = useState(() => {
    const initial =
      initialRows.find(
        (row) => row.communication.id === initialMessageId,
      ) ?? initialRows[0];

    return initial && initial.communication.permitCode !== 'Sin expediente'
      ? initial.communication.permitCode
      : '';
  });
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState('');

  const [permitCode, setPermitCode] = useState(permits[0]?.code ?? '');
  const [templateId, setTemplateId] = useState('');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');

  // Refresco periódico: los correos que llegan por n8n aparecen sin recargar.
  useEffect(() => {
    const timer = window.setInterval(() => router.refresh(), 20_000);
    return () => window.clearInterval(timer);
  }, [router]);

  // Sincroniza los datos del servidor sin perder los borradores locales.
  useEffect(() => {
    setRows((current) => {
      const localDrafts = current.filter((row) =>
        row.communication.id.startsWith('local-'),
      );
      return [...localDrafts, ...initialRows];
    });
  }, [initialRows]);

  useEffect(() => {
    if (initialMessageId) setSelectedId(initialMessageId);
  }, [initialMessageId]);

  useEffect(() => {
    const row = rows.find((item) => item.communication.id === selectedId);

    if (row) {
      setAssignCode(
        row.communication.permitCode === 'Sin expediente'
          ? ''
          : row.communication.permitCode,
      );
    }
  }, [rows, selectedId]);

  const stats = useMemo(
    () => ({
      total: rows.length,
      pending: rows.filter(
        (row) => row.communication.reviewStatus === 'Pendiente',
      ).length,
      reviewed: rows.filter(
        (row) => row.communication.reviewStatus === 'Revisada',
      ).length,
      imported: rows.filter((row) => Boolean(row.communication.externalRef))
        .length,
    }),
    [rows],
  );

  const filtered = useMemo(() => {
    const normalized = query.trim().toLowerCase();

    return rows.filter((row) => {
      const communication = row.communication;
      const matchesTab =
        tab === 'todas' ||
        (tab === 'pendientes' && communication.reviewStatus === 'Pendiente') ||
        (tab === 'revisadas' && communication.reviewStatus === 'Revisada');

      const matchesQuery =
        normalized.length === 0 ||
        [
          communication.subject,
          communication.summary,
          communication.body ?? '',
          communication.permitCode,
          row.permitTitle,
          communication.author ?? '',
          communication.fromName ?? '',
          communication.fromEmail ?? '',
          communication.authorityName ?? '',
          communication.externalRef ?? '',
        ]
          .join(' ')
          .toLowerCase()
          .includes(normalized);

      return matchesTab && matchesQuery;
    });
  }, [rows, tab, query]);

  const selectedRow =
    rows.find((row) => row.communication.id === selectedId) ?? null;
  const selected = selectedRow?.communication ?? null;
  const selectedPermitCode =
    selected && selected.permitCode !== 'Sin expediente'
      ? selected.permitCode
      : '';

  function permitTitle(code: string | undefined): string {
    if (!code) return 'Sin expediente asignado';
    return (
      permits.find((permit) => permit.code === code)?.title ??
      'Sin expediente asignado'
    );
  }

  function selectRow(row: CommunicationRow) {
    setSelectedId(row.communication.id);
    setAssignCode(
      row.communication.permitCode === 'Sin expediente'
        ? ''
        : row.communication.permitCode,
    );
    setFeedback('');
  }

  function replaceCommunication(updated: Communication) {
    setRows((current) =>
      current.map((row) =>
        row.communication.id === updated.id
          ? {
              communication: updated,
              permitTitle: permitTitle(updated.permitCode),
            }
          : row,
      ),
    );
  }

  async function patchCommunication(
    payload: Record<string, unknown>,
    successMessage: string,
  ) {
    if (!selected) return;

    setBusy(true);
    setFeedback('');

    try {
      const response = await fetch(`/api/communications/${selected.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = (await response.json()) as {
        communication?: Communication;
        error?: string;
      };

      if (!response.ok || !data.communication) {
        throw new Error(data.error ?? 'No se pudo actualizar la comunicación.');
      }

      replaceCommunication(data.communication);
      setFeedback(successMessage);
    } catch (error) {
      setFeedback(
        error instanceof Error
          ? error.message
          : 'No se pudo actualizar la comunicación.',
      );
    } finally {
      setBusy(false);
    }
  }

  function applyTemplate(nextTemplateId: string) {
    setTemplateId(nextTemplateId);
    const template = templates.find((item) => item.id === nextTemplateId);
    if (!template) return;

    const permit = permits.find((item) => item.code === permitCode);
    const fill = (text: string) =>
      text
        .replaceAll('{expediente}', permit?.code ?? '{expediente}')
        .replaceAll('{fecha_límite}', permit?.deadline ?? '{fecha_límite}');

    setSubject(fill(template.subject));
    setBody(fill(template.body));
  }

  function saveLocalDraft() {
    const permit = permits.find((item) => item.code === permitCode);

    if (!permit || !subject.trim() || !body.trim()) {
      setFeedback(
        'Completa el expediente, el asunto y el mensaje antes de guardar el borrador.',
      );
      return;
    }

    const draft: CommunicationRow = {
      permitTitle: permit.title,
      communication: {
        id: `local-${Date.now()}`,
        permitCode: permit.code,
        permitId: permit.id,
        subject: subject.trim(),
        channel: 'Correo',
        direction: 'Interna',
        dateISO: DEMO_TODAY,
        status: 'Borrador',
        summary: body.trim().slice(0, 140),
        body: body.trim(),
        author: 'Equipo de permisos (demo)',
        reviewStatus: 'Revisada',
      },
    };

    setRows((current) => [draft, ...current]);
    setSelectedId(draft.communication.id);
    setSubject('');
    setBody('');
    setTemplateId('');
    setFeedback(
      'Borrador guardado solo en esta sesión. No se ha enviado ningún correo.',
    );
  }

  const fieldClass =
    'w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:border-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-200';

  return (
    <>
      <div className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: 'Pendientes de revisión', value: stats.pending, tone: 'warning' as const },
          { label: 'Revisadas', value: stats.reviewed, tone: 'success' as const },
          { label: 'Correos importados', value: stats.imported, tone: 'info' as const },
          { label: 'Registros totales', value: stats.total, tone: 'neutral' as const },
        ].map((item) => (
          <Card key={item.label} className="flex items-center justify-between gap-3 p-4">
            <span className="text-sm text-slate-500">{item.label}</span>
            <Badge tone={item.tone}>{item.value}</Badge>
          </Card>
        ))}
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
          {[
            { id: 'pendientes' as const, label: 'Pendientes' },
            { id: 'revisadas' as const, label: 'Revisadas' },
            { id: 'todas' as const, label: 'Todas' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              aria-pressed={tab === item.id}
              className={cn(
                'rounded-md px-3 py-1.5 text-xs font-medium transition-colors',
                tab === item.id
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-500 hover:text-slate-800',
              )}
            >
              {item.label}
            </button>
          ))}
        </div>
        <div className="relative min-w-56 flex-1">
          <Search
            size={15}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Buscar por remitente, asunto, expediente..."
            aria-label="Buscar comunicaciones"
            className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-800 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-200"
          />
        </div>
      </div>

      <div className="grid gap-5 xl:grid-cols-[1fr_1.35fr]">
        <Card className="self-start overflow-hidden">
          <CardHeader
            title="Bandeja de entrada"
            description={`${filtered.length} de ${rows.length} comunicaciones`}
          />
          {filtered.length === 0 ? (
            <EmptyState
              title="No hay mensajes que coincidan"
              description="Cambia la pestaña o prueba otra búsqueda."
            />
          ) : (
            <ul className="max-h-[70vh] divide-y divide-slate-100 overflow-y-auto">
              {filtered.map((row) => {
                const communication = row.communication;
                const ChannelIcon = CHANNEL_ICONS[communication.channel] ?? Mail;
                const active = communication.id === selectedId;
                const sender =
                  communication.fromName ??
                  communication.author ??
                  communication.fromEmail ??
                  NOT_AVAILABLE;

                return (
                  <li key={communication.id}>
                    <button
                      type="button"
                      onClick={() => selectRow(row)}
                      aria-pressed={active}
                      className={cn(
                        'w-full px-5 py-4 text-left transition-colors',
                        active ? 'bg-slate-50' : 'hover:bg-slate-50/70',
                      )}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="flex min-w-0 items-start gap-2.5">
                          <span className="mt-0.5 rounded-lg bg-white p-2 text-slate-400 ring-1 ring-inset ring-slate-100">
                            <ChannelIcon size={15} aria-hidden="true" />
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-slate-800">
                              {communication.subject}
                            </p>
                            <p className="mt-0.5 truncate text-xs text-slate-500">
                              {sender}
                              {communication.fromEmail
                                ? ` · ${communication.fromEmail}`
                                : ''}
                            </p>
                          </div>
                        </div>
                        <span className="whitespace-nowrap text-xs text-slate-400">
                          {communication.receivedAt
                            ? formatDateTime(communication.receivedAt)
                            : formatLongDate(communication.dateISO)}
                        </span>
                      </div>

                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        <Badge
                          tone={statusTone(
                            communication.reviewStatus ?? NOT_AVAILABLE,
                          )}
                        >
                          {communication.reviewStatus ?? NOT_AVAILABLE}
                        </Badge>
                        {communication.externalRef ? (
                          <Badge tone="info">Gmail</Badge>
                        ) : null}
                        <span className="inline-flex items-center gap-1 text-xs text-slate-400">
                          <DirectionIcon communication={communication} />
                          {communication.direction}
                        </span>
                        <span className="text-xs text-slate-400">
                          {communication.permitCode === 'Sin expediente'
                            ? 'Sin expediente'
                            : communication.permitCode}
                        </span>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <Card className="self-start">
          {!selected ? (
            <EmptyState
              title="Selecciona un mensaje"
              description="Elige una comunicación de la bandeja para ver su contenido y asociarla a un expediente."
            />
          ) : (
            <>
              <CardHeader
                title={selected.subject}
                description={
                  selected.receivedAt
                    ? `Recibido el ${formatDateTime(selected.receivedAt)}`
                    : `Registrado el ${formatLongDate(selected.dateISO)}`
                }
                action={
                  selected.webLink ? (
                    <a
                      href={selected.webLink}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900"
                    >
                      Abrir en Gmail
                      <ExternalLink size={13} aria-hidden="true" />
                    </a>
                  ) : null
                }
              />

              <div className="grid gap-3 border-b border-slate-100 px-5 py-4 sm:grid-cols-2">
                <div>
                  <p className="text-[11px] uppercase tracking-wide text-slate-400">
                    Remitente
                  </p>
                  <p className="mt-0.5 text-sm text-slate-800">
                    {selected.fromName ??
                      selected.author ??
                      selected.fromEmail ??
                      NOT_AVAILABLE}
                  </p>
                  {selected.fromEmail ? (
                    <p className="text-xs text-slate-500">{selected.fromEmail}</p>
                  ) : null}
                </div>
                <div>
                  <p className="text-[11px] uppercase tracking-wide text-slate-400">
                    Organismo identificado
                  </p>
                  <p className="mt-0.5 text-sm text-slate-800">
                    {selected.authorityName ?? 'No identificado'}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] uppercase tracking-wide text-slate-400">
                    Expediente relacionado
                  </p>
                  {selectedPermitCode ? (
                    <Link
                      href={`/expedientes/${selectedPermitCode}`}
                      className="mt-0.5 block text-sm text-slate-800 hover:underline"
                    >
                      {selectedPermitCode} · {selectedRow?.permitTitle}
                    </Link>
                  ) : (
                    <p className="mt-0.5 text-sm text-slate-800">
                      Sin expediente asignado
                    </p>
                  )}
                </div>
                <div>
                  <p className="text-[11px] uppercase tracking-wide text-slate-400">
                    Referencia externa
                  </p>
                  <p className="mt-0.5 truncate text-sm text-slate-800">
                    {selected.externalRef ?? NOT_AVAILABLE}
                  </p>
                </div>
              </div>

              <div className="px-5 py-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[11px] uppercase tracking-wide text-slate-400">
                    Contenido
                  </p>
                  <Badge
                    tone={statusTone(selected.reviewStatus ?? NOT_AVAILABLE)}
                  >
                    {selected.reviewStatus ?? NOT_AVAILABLE}
                  </Badge>
                </div>
                {selected.body ? (
                  <p className="mt-3 whitespace-pre-line rounded-lg bg-slate-50 px-4 py-3 text-sm leading-relaxed text-slate-700 ring-1 ring-inset ring-slate-100">
                    {selected.body}
                  </p>
                ) : (
                  <p className="mt-3 rounded-lg bg-slate-50 px-4 py-3 text-sm text-slate-500 ring-1 ring-inset ring-slate-100">
                    {NOT_AVAILABLE}
                  </p>
                )}
                {selected.reviewedAt ? (
                  <p className="mt-2 text-xs text-slate-400">
                    Revisada el {formatDateTime(selected.reviewedAt)}
                  </p>
                ) : null}
              </div>

              <div className="space-y-3 border-t border-slate-100 px-5 py-4">
                <div>
                  <label
                    htmlFor="assign-permit"
                    className="mb-1 block text-xs font-medium text-slate-600"
                  >
                    Asociar a un expediente
                  </label>
                  <div className="flex flex-wrap gap-2">
                    <select
                      id="assign-permit"
                      value={assignCode}
                      onChange={(event) => setAssignCode(event.target.value)}
                      className={cn(fieldClass, 'min-w-48 flex-1')}
                    >
                      <option value="">Sin expediente</option>
                      {permits.map((permit) => (
                        <option key={permit.id} value={permit.code}>
                          {permit.code} · {permit.title}
                        </option>
                      ))}
                    </select>
                    <Button
                      variant="secondary"
                      disabled={busy}
                      onClick={() =>
                        patchCommunication(
                          { permitCode: assignCode || null },
                          assignCode
                            ? 'Comunicación asociada al expediente.'
                            : 'Se ha retirado la asociación de la comunicación.',
                        )
                      }
                    >
                      Asociar
                    </Button>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    disabled={busy || selected.reviewStatus === 'Revisada'}
                    onClick={() =>
                      patchCommunication(
                        { reviewStatus: 'Revisada' },
                        'Comunicación marcada como revisada.',
                      )
                    }
                  >
                    <Check size={15} aria-hidden="true" />
                    Marcar como revisada
                  </Button>
                  <Button
                    variant="secondary"
                    disabled={busy || selected.reviewStatus === 'Pendiente'}
                    onClick={() =>
                      patchCommunication(
                        { reviewStatus: 'Pendiente' },
                        'Comunicación marcada como pendiente.',
                      )
                    }
                  >
                    Marcar como pendiente
                  </Button>
                </div>

                <p className="text-xs leading-relaxed text-slate-400">
                  No se envía ninguna respuesta. La asociación y la revisión
                  quedan registradas en auditoría.
                </p>

                {feedback ? (
                  <p
                    role="status"
                    className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-700 ring-1 ring-inset ring-slate-100"
                  >
                    {feedback}
                  </p>
                ) : null}
              </div>
            </>
          )}
        </Card>
      </div>

      <Card className="mt-5">
        <CardHeader
          title="Borrador interno"
          description="Prepara un mensaje sin enviarlo. No se conecta con Gmail."
        />
        <div className="grid gap-4 p-5 lg:grid-cols-2">
          <div className="space-y-3">
            <div>
              <label
                htmlFor="comm-permit"
                className="mb-1 block text-xs font-medium text-slate-600"
              >
                Expediente
              </label>
              <select
                id="comm-permit"
                value={permitCode}
                onChange={(event) => setPermitCode(event.target.value)}
                className={fieldClass}
              >
                {permits.map((permit) => (
                  <option key={permit.code} value={permit.code}>
                    {permit.code} · {permit.title}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label
                htmlFor="comm-template"
                className="mb-1 block text-xs font-medium text-slate-600"
              >
                Plantilla
              </label>
              <select
                id="comm-template"
                value={templateId}
                onChange={(event) => applyTemplate(event.target.value)}
                className={fieldClass}
              >
                <option value="">Sin plantilla</option>
                {templates.map((template) => (
                  <option key={template.id} value={template.id}>
                    {template.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label
                htmlFor="comm-subject"
                className="mb-1 block text-xs font-medium text-slate-600"
              >
                Asunto
              </label>
              <input
                id="comm-subject"
                value={subject}
                onChange={(event) => setSubject(event.target.value)}
                placeholder="Asunto del mensaje"
                className={fieldClass}
              />
            </div>
          </div>
          <div className="space-y-3">
            <div>
              <label
                htmlFor="comm-body"
                className="mb-1 block text-xs font-medium text-slate-600"
              >
                Mensaje
              </label>
              <textarea
                id="comm-body"
                rows={7}
                value={body}
                onChange={(event) => setBody(event.target.value)}
                placeholder="Escribe el contenido del borrador..."
                className={cn(fieldClass, 'resize-y leading-relaxed')}
              />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button onClick={saveLocalDraft}>
                <MessageSquare size={15} aria-hidden="true" />
                Guardar borrador local
              </Button>
              <Button
                variant="secondary"
                disabled
                title="Requiere conexión de correo y aprobación humana."
              >
                Enviar
              </Button>
            </div>
            <p className="text-xs leading-relaxed text-slate-400">
              El envío está deshabilitado. No se conecta Gmail ni se realizan
              llamadas externas.
            </p>
          </div>
        </div>
      </Card>
    </>
  );
}
