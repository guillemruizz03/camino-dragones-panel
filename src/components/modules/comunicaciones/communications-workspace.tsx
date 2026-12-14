'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Building2,
  CalendarClock,
  Check,
  ExternalLink,
  FileText,
  Mail,
  MessageSquare,
  Phone,
  RefreshCw,
  Reply,
  Search,
  ShieldCheck,
  Users,
  UserRound,
  type LucideIcon,
} from 'lucide-react';
import type {
  Communication,
  CommunicationClassification,
  CommunicationRow,
  MailboxId,
  MessageTemplate,
  Permit,
} from '@/types';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { NOT_AVAILABLE } from '@/lib/constants';
import { formatDateTime, formatLongDate, formatShortDate } from '@/lib/utils/date';
import { statusTone } from '@/lib/utils/status';
import { cn } from '@/lib/utils/cn';

const CHANNEL_ICONS: Record<string, LucideIcon> = {
  Correo: Mail,
  Registro: FileText,
  Llamada: Phone,
  Reunión: Users,
};

const CLASSIFICATIONS: CommunicationClassification[] = [
  'Requerimiento',
  'Subsanación',
  'Autorización',
  'Solicitud',
  'Comunicación',
];

type InboxTab = 'pendientes' | 'revisadas' | 'borradores' | 'todas';

function DirectionIcon({ communication }: { communication: Communication }) {
  if (communication.direction === 'Entrante') {
    return <ArrowDownLeft size={14} aria-hidden="true" />;
  }
  if (communication.direction === 'Saliente') {
    return <ArrowUpRight size={14} aria-hidden="true" />;
  }
  return <RefreshCw size={13} aria-hidden="true" />;
}

function isDraft(communication: Communication): boolean {
  return (
    communication.direction === 'Borrador' ||
    communication.direction === 'draft' ||
    communication.status === 'Borrador'
  );
}

export function CommunicationsWorkspace({
  initialRows,
  permits,
  templates,
  initialMessageId,
  mailboxes,
}: {
  initialRows: CommunicationRow[];
  permits: Permit[];
  templates: MessageTemplate[];
  initialMessageId?: string;
  mailboxes: {
    personalEmail: string | null;
    corporateEmail: string | null;
    n8nReachable: boolean;
  };
}) {
  const router = useRouter();
  const draftSectionRef = useRef<HTMLDivElement | null>(null);

  const uniquePermits = useMemo(() => {
    const byCode = new Map<string, Permit>();
    for (const permit of permits) {
      if (permit.code.startsWith('=')) continue;
      if (!byCode.has(permit.code)) {
        byCode.set(permit.code, permit);
      }
    }
    return Array.from(byCode.values());
  }, [permits]);

  const [rows, setRows] = useState(initialRows);
  const [mailboxId, setMailboxId] = useState<MailboxId>(() => {
    const requested = initialRows.find(
      (row) => row.communication.id === initialMessageId,
    )?.communication.mailboxId;
    return requested ?? 'personal';
  });
  const [tab, setTab] = useState<InboxTab>('pendientes');
  const [classificationFilter, setClassificationFilter] = useState<string>('Todas');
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

  const [permitCode, setPermitCode] = useState(uniquePermits[0]?.code ?? '');
  const [templateId, setTemplateId] = useState('');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [replyToId, setReplyToId] = useState<string | undefined>(undefined);
  const [draftBusy, setDraftBusy] = useState(false);
  const [geminiBusy, setGeminiBusy] = useState(false);
  const [draftFeedback, setDraftFeedback] = useState('');

  // Refresco periódico: los correos que llegan por n8n aparecen sin recargar.
  useEffect(() => {
    const timer = window.setInterval(() => router.refresh(), 20_000);
    return () => window.clearInterval(timer);
  }, [router]);

  useEffect(() => {
    setRows(initialRows);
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

  const mailboxRows = useMemo(
    () => rows.filter((row) => (row.communication.mailboxId ?? 'personal') === mailboxId),
    [rows, mailboxId],
  );

  useEffect(() => {
    if (!mailboxRows.some((row) => row.communication.id === selectedId)) {
      setSelectedId(mailboxRows[0]?.communication.id ?? null);
    }
  }, [mailboxRows, selectedId]);

  const stats = useMemo(
    () => ({
      total: mailboxRows.length,
      pending: mailboxRows.filter(
        (row) => row.communication.reviewStatus === 'Pendiente',
      ).length,
      reviewed: mailboxRows.filter(
        (row) => row.communication.reviewStatus === 'Revisada',
      ).length,
      imported: mailboxRows.filter((row) => Boolean(row.communication.externalRef))
        .length,
    }),
    [mailboxRows],
  );

  const mailboxCounts = useMemo(
    () => ({
      personal: rows.filter(
        (row) => (row.communication.mailboxId ?? 'personal') === 'personal',
      ).length,
      corporate: rows.filter(
        (row) => row.communication.mailboxId === 'corporate',
      ).length,
    }),
    [rows],
  );

  const filtered = useMemo(() => {
    const normalized = query.trim().toLowerCase();

    return mailboxRows.filter((row) => {
      const communication = row.communication;
      const matchesTab =
        tab === 'todas' ||
        (tab === 'pendientes' && communication.reviewStatus === 'Pendiente') ||
        (tab === 'revisadas' && communication.reviewStatus === 'Revisada') ||
        (tab === 'borradores' && isDraft(communication));

      const matchesClassification =
        classificationFilter === 'Todas' ||
        (communication.classification ?? 'Comunicación') === classificationFilter;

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
          communication.classification ?? '',
        ]
          .join(' ')
          .toLowerCase()
          .includes(normalized);

      return matchesTab && matchesClassification && matchesQuery;
    });
  }, [mailboxRows, tab, classificationFilter, query]);

  const selectedRow =
    mailboxRows.find((row) => row.communication.id === selectedId) ?? null;
  const selected = selectedRow?.communication ?? null;
  const selectedPermitCode =
    selected && selected.permitCode !== 'Sin expediente'
      ? selected.permitCode
      : '';

  function permitTitle(code: string | undefined): string {
    if (!code) return 'Sin expediente asignado';
    return (
      uniquePermits.find((permit) => permit.code === code)?.title ??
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
      router.refresh();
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

  function prepareReplyDraft(communication: Communication) {
    const code =
      communication.permitCode !== 'Sin expediente'
        ? communication.permitCode
        : uniquePermits[0]?.code ?? '';
    setPermitCode(code);
    setTemplateId('');
    setReplyToId(communication.id);
    setSubject(
      communication.subject.startsWith('Re:')
        ? communication.subject
        : `Re: ${communication.subject}`,
    );

    const recipient =
      communication.fromName ?? communication.authorityName ?? 'Responsable de tramitación';
    const deadlineNote = communication.extractedDeadlineISO
      ? `\n\nEn respuesta a su comunicación (plazo indicado: ${formatShortDate(communication.extractedDeadlineISO)}), adjuntamos la revisión preparada para su validación:`
      : '\n\nEn respuesta a su comunicación, trasladamos la siguiente información para revisión:';

    setBody(
      `Estimado/a ${recipient}:${deadlineNote}\n\n` +
        `Expediente de referencia: ${code || 'Pendiente de asignar'}\n` +
        `Clasificación: ${communication.classification ?? 'Comunicación'}\n\n` +
        '[Completar contenido tras validación humana]\n\nUn saludo,\nEquipo de permisos · Camino de Dragones',
    );
    setDraftFeedback(
      'Borrador pre-rellenado. Revisa el texto y guárdalo para aprobación humana.',
    );
    draftSectionRef.current?.scrollIntoView({ behavior: 'smooth' });
  }

  async function proposeReplyWithGemini(communication: Communication) {
    prepareReplyDraft(communication);
    setGeminiBusy(true);
    setDraftFeedback('Enviando el contenido de este correo a Gemini para preparar una propuesta…');
    try {
      const response = await fetch('/api/communications/propose-reply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ communicationId: communication.id }),
      });
      const data = (await response.json()) as { proposal?: string; error?: string };
      if (!response.ok || !data.proposal) {
        throw new Error(data.error ?? 'No se pudo generar la propuesta.');
      }
      setBody(data.proposal);
      setDraftFeedback('Propuesta de Gemini lista. Revísala y guárdala manualmente; no se ha enviado.');
    } catch (error) {
      setDraftFeedback(error instanceof Error ? error.message : 'No se pudo generar la propuesta.');
    } finally {
      setGeminiBusy(false);
    }
  }

  function applyTemplate(nextTemplateId: string) {
    setTemplateId(nextTemplateId);
    const template = templates.find((item) => item.id === nextTemplateId);
    if (!template) return;

    const permit = uniquePermits.find((item) => item.code === permitCode);
    const fill = (text: string) =>
      text
        .replaceAll('{expediente}', permit?.code ?? '{expediente}')
        .replaceAll('{fecha_límite}', permit?.deadline ?? '{fecha_límite}');

    setSubject(fill(template.subject));
    setBody(fill(template.body));
  }

  async function savePersistentDraft() {
    if (!subject.trim() || !body.trim()) {
      setDraftFeedback(
        'Completa el asunto y el mensaje antes de guardar el borrador.',
      );
      return;
    }

    setDraftBusy(true);
    setDraftFeedback('');

    try {
      const response = await fetch('/api/communications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          permitCode: permitCode || undefined,
          subject: subject.trim(),
          body: body.trim(),
          channel: 'Correo',
          mailboxId,
          ...(replyToId ? { replyToId } : {}),
        }),
      });

      const data = (await response.json()) as {
        communication?: Communication;
        error?: string;
      };

      if (!response.ok || !data.communication) {
        throw new Error(data.error ?? 'No se pudo guardar el borrador.');
      }

      const savedRow: CommunicationRow = {
        communication: data.communication,
        permitTitle: permitTitle(data.communication.permitCode),
      };

      setRows((current) => [savedRow, ...current]);
      setSelectedId(data.communication.id);
      setSubject('');
      setBody('');
      setTemplateId('');
      setReplyToId(undefined);
      setDraftFeedback(
        'Borrador persistido para revisión humana. No se ha enviado ningún correo.',
      );
      router.refresh();
    } catch (error) {
      setDraftFeedback(
        error instanceof Error
          ? error.message
          : 'No se pudo guardar el borrador.',
      );
    } finally {
      setDraftBusy(false);
    }
  }

  const fieldClass =
    'w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:border-brand-red focus:outline-none focus:ring-2 focus:ring-brand-red/20';

  return (
    <>
      <section aria-label="Cuentas de correo" className="mb-6">
        <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Cuentas de correo</h2>
            <p className="mt-1 text-xs text-slate-500">
              Bandejas separadas por cuenta. La autorización se gestiona en n8n.
            </p>
          </div>
          <span className="text-xs text-slate-500">
            {mailboxes.n8nReachable ? 'n8n disponible' : 'n8n sin conexión'}
          </span>
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          <button
            type="button"
            onClick={() => setMailboxId('personal')}
            aria-pressed={mailboxId === 'personal'}
            className={cn(
              'flex min-h-24 items-center justify-between gap-4 rounded-xl border bg-white px-4 py-4 text-left transition-colors',
              mailboxId === 'personal'
                ? 'border-brand-red ring-1 ring-brand-red/20'
                : 'border-slate-200 hover:border-slate-300',
            )}
          >
            <span className="flex min-w-0 items-center gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-rose-50 text-brand-red">
                <UserRound size={18} aria-hidden="true" />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-semibold text-slate-900">Gmail personal</span>
                <span className="mt-1 block truncate text-xs text-slate-600">
                  {mailboxes.personalEmail ?? 'Dirección personal pendiente de configurar'}
                </span>
                <span className="mt-1 block text-xs text-emerald-700">Credencial autorizada en n8n</span>
              </span>
            </span>
            <Badge tone="info" className="shrink-0 tabular-nums">{mailboxCounts.personal}</Badge>
          </button>

          <button
            type="button"
            onClick={() => setMailboxId('corporate')}
            aria-pressed={mailboxId === 'corporate'}
            className={cn(
              'flex min-h-24 items-center justify-between gap-4 rounded-xl border bg-white px-4 py-4 text-left transition-colors',
              mailboxId === 'corporate'
                ? 'border-brand-red ring-1 ring-brand-red/20'
                : 'border-slate-200 hover:border-slate-300',
            )}
          >
            <span className="flex min-w-0 items-center gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
                <Building2 size={18} aria-hidden="true" />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-semibold text-slate-900">Gmail corporativo</span>
                <span className="mt-1 block truncate text-xs text-slate-600">
                  {mailboxes.corporateEmail ?? 'Pendiente de conectar'}
                </span>
                <span className="mt-1 block text-xs text-slate-500">
                  {mailboxes.corporateEmail ? 'Cuenta configurada' : 'Se añadirá cuando exista la cuenta'}
                </span>
              </span>
            </span>
            <Badge tone={mailboxes.corporateEmail ? 'info' : 'neutral'} className="shrink-0 tabular-nums">
              {mailboxCounts.corporate}
            </Badge>
          </button>
        </div>
      </section>

      <section aria-label="Resumen de comunicaciones" className="mb-6 grid grid-cols-2 divide-y divide-slate-200 border-y border-slate-200 sm:grid-cols-4 sm:divide-x sm:divide-y-0">
        {[
          { label: 'Pendientes de revisión', value: stats.pending, tone: 'warning' as const },
          { label: 'Revisadas', value: stats.reviewed, tone: 'success' as const },
          { label: 'Correos importados', value: stats.imported, tone: 'info' as const },
          { label: 'Registros totales', value: stats.total, tone: 'neutral' as const },
        ].map((item) => (
          <div key={item.label} className="flex min-w-0 items-center justify-between gap-2 px-3 py-4 sm:px-5">
            <span className="text-sm text-slate-600">{item.label}</span>
            <Badge tone={item.tone} className="tabular-nums">{item.value}</Badge>
          </div>
        ))}
      </section>

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
          {[
            { id: 'pendientes' as const, label: 'Pendientes' },
            { id: 'revisadas' as const, label: 'Revisadas' },
            { id: 'borradores' as const, label: 'Borradores' },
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
                  ? 'bg-white text-slate-950 ring-1 ring-inset ring-slate-200'
                  : 'text-slate-500 hover:text-slate-800',
              )}
            >
              {item.label}
            </button>
          ))}
        </div>

        <select
          value={classificationFilter}
          onChange={(event) => setClassificationFilter(event.target.value)}
          aria-label="Filtrar por clasificación"
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700 focus:border-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-200"
        >
          <option value="Todas">Todas las clasificaciones</option>
          {CLASSIFICATIONS.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </select>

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
            placeholder="Buscar por remitente, asunto, expediente, tipo..."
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
              description={
                mailboxId === 'corporate' && !mailboxes.corporateEmail
                  ? 'La cuenta corporativa aún no está conectada. Esta bandeja quedará separada cuando se autorice en n8n.'
                  : 'Cambia la pestaña, la clasificación o prueba otra búsqueda.'
              }
            />
          ) : (
            <ul className="max-h-[42vh] divide-y divide-slate-100 overflow-y-auto sm:max-h-[50vh] xl:max-h-[70vh]">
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
                        active ? 'bg-brand-red-soft' : 'hover:bg-slate-50',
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
                        {communication.classification ? (
                          <Badge tone={statusTone(communication.classification)}>
                            {communication.classification}
                          </Badge>
                        ) : null}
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
                        {communication.extractedDeadlineISO ? (
                          <Badge tone="warning">
                            Plazo {formatShortDate(communication.extractedDeadlineISO)}
                          </Badge>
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
                    Clasificación y referencia
                  </p>
                  <div className="mt-1 flex flex-wrap items-center gap-2">
                    {selected.classification ? (
                      <Badge tone={statusTone(selected.classification)}>
                        {selected.classification}
                      </Badge>
                    ) : null}
                    <span className="truncate text-xs text-slate-500">
                      {selected.externalRef ?? 'Sin referencia Gmail'}
                    </span>
                  </div>
                </div>
              </div>

              {selected.extractedDeadlineISO || selected.createdTaskId ? (
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-100 bg-amber-50/70 px-5 py-3 text-xs text-amber-900">
                  <div className="flex items-center gap-2">
                    <CalendarClock size={15} className="shrink-0 text-amber-700" aria-hidden="true" />
                    <span>
                      {selected.extractedDeadlineISO
                        ? `Plazo detectado: ${formatLongDate(selected.extractedDeadlineISO)}`
                        : 'Requiere seguimiento de plazo'}
                      {selected.extractedDeadlineReason
                        ? ` · ${selected.extractedDeadlineReason}`
                        : ''}
                    </span>
                  </div>
                  {selected.createdTaskId ? (
                    <Link
                      href="/calendario"
                      className="font-medium underline hover:text-amber-950"
                    >
                      Ver tarea y calendario
                    </Link>
                  ) : null}
                </div>
              ) : null}

              <div className="px-5 py-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[11px] uppercase tracking-wide text-slate-400">
                    Contenido
                  </p>
                  <div className="flex items-center gap-2">
                    {isDraft(selected) ? (
                      <Badge
                        tone={selected.approvedByHuman ? 'success' : 'warning'}
                      >
                        {selected.approvedByHuman
                          ? 'Aprobado para revisión'
                          : 'Borrador pendiente'}
                      </Badge>
                    ) : null}
                    <Badge
                      tone={statusTone(selected.reviewStatus ?? NOT_AVAILABLE)}
                    >
                      {selected.reviewStatus ?? NOT_AVAILABLE}
                    </Badge>
                  </div>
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
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="assign-permit"
                      className="mb-1 block text-xs font-medium text-slate-600"
                    >
                      Asociar a un expediente
                    </label>
                    <div className="flex gap-2">
                      <select
                        id="assign-permit"
                        value={assignCode}
                        onChange={(event) => setAssignCode(event.target.value)}
                        className={cn(fieldClass, 'min-w-0 flex-1')}
                      >
                        <option value="">Sin expediente</option>
                        {uniquePermits.map((permit) => (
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

                  <div>
                    <label
                      htmlFor="assign-classification"
                      className="mb-1 block text-xs font-medium text-slate-600"
                    >
                      Clasificación administrativa
                    </label>
                    <select
                      id="assign-classification"
                      disabled={busy}
                      value={selected.classification ?? 'Comunicación'}
                      onChange={(event) =>
                        patchCommunication(
                          {
                            classification: event.target
                              .value as CommunicationClassification,
                          },
                          `Clasificación actualizada a ${event.target.value}.`,
                        )
                      }
                      className={fieldClass}
                    >
                      {CLASSIFICATIONS.map((item) => (
                        <option key={item} value={item}>
                          {item}
                        </option>
                      ))}
                    </select>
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
                  {isDraft(selected) ? (
                    <Button
                      variant="secondary"
                      disabled={busy || Boolean(selected.approvedByHuman)}
                      onClick={() =>
                        patchCommunication(
                          { approvedByHuman: true },
                          'Borrador aprobado tras revisión humana. Sigue sin enviarse automáticamente.',
                        )
                      }
                    >
                      <ShieldCheck size={15} aria-hidden="true" />
                      {selected.approvedByHuman
                        ? 'Aprobado'
                        : 'Aprobar borrador (revisión humana)'}
                    </Button>
                  ) : (
                    <>
                      <Button
                        variant="secondary"
                        onClick={() => prepareReplyDraft(selected)}
                      >
                        <Reply size={15} aria-hidden="true" />
                        Preparar borrador de respuesta
                      </Button>
                      <Button
                        disabled={geminiBusy || !selected.body?.trim()}
                        onClick={() => proposeReplyWithGemini(selected)}
                        title={!selected.body?.trim() ? 'Este correo no tiene cuerpo de texto disponible.' : undefined}
                      >
                        {geminiBusy ? 'Preparando propuesta…' : 'Proponer respuesta con Gemini'}
                      </Button>
                    </>
                  )}
                </div>

                <p className="text-xs leading-relaxed text-slate-400">
                  No se envía ninguna respuesta automáticamente. La asociación,
                  clasificación, revisión y aprobación quedan registradas en
                  auditoría.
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

      <div ref={draftSectionRef}>
        <Card className="mt-5">
          <CardHeader
            title="Preparar borrador para revisión humana"
            description="Guarda un borrador persistente en el repositorio. El envío requiere validación humana y no se ejecuta automáticamente."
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
                  <option value="">Sin expediente asignado</option>
                  {uniquePermits.map((permit) => (
                    <option key={permit.id} value={permit.code}>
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
                  placeholder="Asunto del borrador"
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
                  placeholder="Escribe el contenido del borrador para revisión humana..."
                  className={cn(fieldClass, 'resize-y leading-relaxed')}
                />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button disabled={draftBusy} onClick={savePersistentDraft}>
                  <MessageSquare size={15} aria-hidden="true" />
                  {draftBusy ? 'Guardando...' : 'Guardar borrador para revisión'}
                </Button>
                <Button
                  variant="secondary"
                  disabled
                  title="El envío directo está deshabilitado: requiere autorización humana explícita."
                >
                  Enviar (requiere autorización humana)
                </Button>
              </div>
              {draftFeedback ? (
                <p
                  role="status"
                  className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-700 ring-1 ring-inset ring-slate-100"
                >
                  {draftFeedback}
                </p>
              ) : null}
              <p className="text-xs leading-relaxed text-slate-400">
                El borrador queda registrado con estado pendiente de aprobación
                humana. Ningún correo se envía sin autorización.
              </p>
            </div>
          </div>
        </Card>
      </div>
    </>
  );
}
