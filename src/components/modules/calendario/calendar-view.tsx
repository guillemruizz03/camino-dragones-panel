'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  CalendarPlus,
  ChevronLeft,
  ChevronRight,
  Clock,
  MapPin,
  Pencil,
} from 'lucide-react';
import type {
  Authority,
  CalendarEvent,
  Meeting,
  Permit,
} from '@/types';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { getCurrentISODate } from '@/lib/constants';
import {
  addDaysISO,
  dateFromISO,
  formatLongDate,
  formatShortDate,
  getMonthGrid,
  monthLabel,
  parseISODate,
  startOfWeekISO,
  toISODate,
  WEEKDAY_LABELS,
} from '@/lib/utils/date';
import { cn } from '@/lib/utils/cn';
import { statusTone } from '@/lib/utils/status';
import { MeetingForm } from './meeting-form';

type CalendarMode = 'mes' | 'semana' | 'día';

type FormState =
  | { type: 'new' }
  | { type: 'edit'; meeting: Meeting }
  | null;

const MODES: Array<{ id: CalendarMode; label: string }> = [
  { id: 'mes', label: 'Mensual' },
  { id: 'semana', label: 'Semanal' },
  { id: 'día', label: 'Diaria' },
];

function eventTone(kind: CalendarEvent['kind']) {
  if (kind === 'Vencimiento') return 'warning' as const;
  if (kind === 'Reunión') return 'info' as const;
  return 'neutral' as const;
}

function chipClass(kind: CalendarEvent['kind']): string {
  if (kind === 'Vencimiento') return 'bg-amber-50 text-amber-800';
  if (kind === 'Reunión') return 'bg-brand-red-soft text-brand-red-dark';
  return 'bg-sky-50 text-sky-800';
}

function dotClass(kind: CalendarEvent['kind']): string {
  if (kind === 'Vencimiento') return 'bg-amber-500';
  if (kind === 'Reunión') return 'bg-brand-red';
  return 'bg-sky-500';
}

function isMeeting(event: CalendarEvent): event is CalendarEvent & {
  meeting: Meeting;
} {
  return event.kind === 'Reunión' && Boolean(event.meeting);
}

export function CalendarView({
  events,
  authorities,
  permits,
  initialMeetingId,
}: {
  events: CalendarEvent[];
  authorities: Authority[];
  permits: Permit[];
  initialMeetingId?: string;
}) {
  const router = useRouter();
  const todayISO = getCurrentISODate();
  const today = parseISODate(todayISO);
  const [mode, setMode] = useState<CalendarMode>('mes');
  const [selectedISO, setSelectedISO] = useState(todayISO);
  const [cursor, setCursor] = useState({
    year: today.getUTCFullYear(),
    month: today.getUTCMonth(),
  });
  const [form, setForm] = useState<FormState>(() => {
    if (!initialMeetingId) return null;
    const match = events.find(
      (event) => event.meeting?.id === initialMeetingId,
    );
    return match?.meeting ? { type: 'edit', meeting: match.meeting } : null;
  });
  const handledMeetingRef = useRef<string | undefined>(initialMeetingId);

  useEffect(() => {
    if (!initialMeetingId || handledMeetingRef.current === initialMeetingId) {
      return;
    }

    const match = events.find(
      (event) => event.meeting?.id === initialMeetingId,
    );

    if (match?.meeting) {
      handledMeetingRef.current = initialMeetingId;
      setForm({ type: 'edit', meeting: match.meeting });
    }
  }, [initialMeetingId, events]);

  const eventsByDate = useMemo(() => {
    const map = new Map<string, CalendarEvent[]>();
    events.forEach((event) => {
      const current = map.get(event.dateISO) ?? [];
      current.push(event);
      map.set(event.dateISO, current);
    });
    return map;
  }, [events]);

  const grid = useMemo(
    () => getMonthGrid(cursor.year, cursor.month),
    [cursor],
  );

  const weekDays = useMemo(() => {
    const start = startOfWeekISO(selectedISO);
    return Array.from({ length: 7 }, (_, index) => addDaysISO(start, index));
  }, [selectedISO]);

  const selectedEvents = eventsByDate.get(selectedISO) ?? [];

  const upcoming = useMemo(() => {
    const limit = addDaysISO(todayISO, 7);
    return events
      .filter(
        (event) =>
          event.kind !== 'Tarea' &&
          event.status !== 'Cancelada' &&
          event.dateISO >= todayISO &&
          event.dateISO <= limit,
      )
      .slice(0, 6);
  }, [events, todayISO]);

  const currentMonthLabel = monthLabel(cursor.year, cursor.month);
  const displayMonth =
    currentMonthLabel.charAt(0).toUpperCase() + currentMonthLabel.slice(1);

  function move(direction: -1 | 1) {
    if (mode === 'mes') {
      const next = new Date(
        Date.UTC(cursor.year, cursor.month + direction, 1),
      );
      setCursor({
        year: next.getUTCFullYear(),
        month: next.getUTCMonth(),
      });
      return;
    }

    setSelectedISO((current) =>
      addDaysISO(current, direction * (mode === 'semana' ? 7 : 1)),
    );
  }

  function goToday() {
    setSelectedISO(todayISO);
    const date = parseISODate(todayISO);
    setCursor({ year: date.getUTCFullYear(), month: date.getUTCMonth() });
  }

  function openMeeting(meeting: Meeting) {
    setForm({ type: 'edit', meeting });
  }

  function handleSaved(meeting: Meeting) {
    setForm(null);
    setSelectedISO(dateFromISO(meeting.startsAt));
    router.refresh();
  }

  function renderEventRow(event: CalendarEvent) {
    const meeting = isMeeting(event) ? event.meeting : null;

    return (
      <li key={event.id} className="px-5 py-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={eventTone(event.kind)}>{event.kind}</Badge>
              {event.timeLabel ? (
                <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                  <Clock size={12} aria-hidden="true" />
                  {event.timeLabel}
                </span>
              ) : null}
              {event.status ? (
                <Badge tone={statusTone(event.status)}>{event.status}</Badge>
              ) : null}
            </div>
            {meeting ? (
              <button
                type="button"
                onClick={() => openMeeting(meeting)}
                className="mt-2 block text-left text-sm font-medium text-slate-800 hover:underline"
              >
                {event.title}
              </button>
            ) : event.code ? (
              <Link
                href={`/expedientes/${event.code}`}
                className="mt-2 block text-sm font-medium text-slate-800 hover:underline"
              >
                {event.title}
              </Link>
            ) : (
              <p className="mt-2 text-sm font-medium text-slate-800">
                {event.title}
              </p>
            )}
            <p className="mt-0.5 text-xs text-slate-500">{event.description}</p>
            <p className="mt-1 text-xs text-slate-400">
              {event.code ?? 'Sin expediente asociado'}
            </p>
          </div>
          {meeting ? (
            <Button
              variant="secondary"
              className="px-2.5 py-1.5 text-xs"
              onClick={() => openMeeting(meeting)}
            >
              <Pencil size={13} aria-hidden="true" />
              Editar
            </Button>
          ) : null}
        </div>
      </li>
    );
  }

  return (
    <>
      <Card className="mb-5 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
              {MODES.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setMode(item.id)}
                  aria-pressed={mode === item.id}
                  className={cn(
                    'rounded-md px-3 py-1.5 text-xs font-medium transition-colors',
                    mode === item.id
                      ? 'bg-white text-slate-950 ring-1 ring-inset ring-slate-200'
                      : 'text-slate-500 hover:text-slate-800',
                  )}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <Button variant="secondary" onClick={goToday} className="px-3 py-1.5 text-xs">
              Hoy
            </Button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => move(-1)}
              className="grid size-10 place-items-center rounded-lg border border-slate-200 text-slate-500 transition-colors hover:bg-slate-50"
              aria-label="Periodo anterior"
            >
              <ChevronLeft size={16} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => move(1)}
              className="grid size-10 place-items-center rounded-lg border border-slate-200 text-slate-500 transition-colors hover:bg-slate-50"
              aria-label="Periodo siguiente"
            >
              <ChevronRight size={16} aria-hidden="true" />
            </button>
            <Button onClick={() => setForm({ type: 'new' })}>
              <CalendarPlus size={15} aria-hidden="true" />
              Nueva reunión
            </Button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              {mode === 'mes'
                ? displayMonth
                : mode === 'semana'
                  ? `${formatShortDate(weekDays[0])} – ${formatShortDate(weekDays[6])}`
                  : formatLongDate(selectedISO)}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Reuniones, tareas y vencimientos
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
              <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-brand-red" />
              Reunión
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-sky-500" />
              Tarea
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-amber-500" />
              Vencimiento
            </span>
          </div>
        </div>

        {mode === 'mes' ? (
          <div>
            <div className="grid grid-cols-7 border-y border-slate-100 bg-slate-50/70">
              {WEEKDAY_LABELS.map((day) => (
                <div
                  key={day}
                  className="px-1 py-2 text-center text-[11px] font-medium text-slate-500"
                >
                  {day}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7">
              {grid.map((date) => {
                const iso = toISODate(date);
                const inMonth =
                  date.getUTCMonth() === cursor.month &&
                  date.getUTCFullYear() === cursor.year;
                const dayEvents = eventsByDate.get(iso) ?? [];
                const selected = iso === selectedISO;
                const isToday = iso === todayISO;

                return (
                  <button
                    key={iso}
                    type="button"
                    onClick={() => setSelectedISO(iso)}
                    aria-label={`${formatLongDate(iso)}${
                      dayEvents.length
                        ? `, ${dayEvents.length} eventos`
                        : ', sin eventos'
                    }`}
                    aria-pressed={selected}
                    className={cn(
                      'min-h-16 border-b border-r border-slate-100 p-1.5 text-left align-top transition-colors sm:min-h-20 sm:p-2',
                      inMonth ? 'bg-white hover:bg-slate-50' : 'bg-slate-50/50',
                      selected && 'ring-2 ring-inset ring-brand-red',
                    )}
                  >
                    <span
                      className={cn(
                        'inline-grid h-6 w-6 place-items-center rounded-full text-xs',
                        !inMonth && 'text-slate-300',
                        inMonth && 'text-slate-600',
                        isToday &&
                          !selected &&
                          'bg-brand-red font-semibold text-white',
                        selected && 'bg-brand-red-dark font-semibold text-white',
                      )}
                    >
                      {date.getUTCDate()}
                    </span>

                    <div className="mt-1 space-y-1">
                      {dayEvents.slice(0, 2).map((event) => (
                        <span
                          key={event.id}
                          title={`${event.title}${event.timeLabel ? ` · ${event.timeLabel}` : ''}`}
                          className={cn(
                            'hidden truncate rounded px-1.5 py-0.5 text-[10px] leading-tight sm:block',
                            chipClass(event.kind),
                          )}
                        >
                          {event.timeLabel ? `${event.timeLabel} ` : ''}
                          {event.title}
                        </span>
                      ))}
                      {dayEvents.length > 2 ? (
                        <span className="hidden text-[10px] text-slate-400 sm:block">
                          +{dayEvents.length - 2} más
                        </span>
                      ) : null}
                      {dayEvents.length > 0 ? (
                        <span className="flex gap-0.5 sm:hidden">
                          {dayEvents.slice(0, 3).map((event) => (
                            <span
                              key={event.id}
                              className={cn('h-1.5 w-1.5 rounded-full', dotClass(event.kind))}
                            />
                          ))}
                        </span>
                      ) : null}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}

        {mode === 'semana' ? (
          <div className="grid grid-cols-1 divide-y divide-slate-100 sm:grid-cols-7 sm:divide-x sm:divide-y-0">
            {weekDays.map((iso, index) => {
              const dayEvents = eventsByDate.get(iso) ?? [];
              const isToday = iso === todayISO;

              return (
                <div key={iso} className="min-h-24 p-2">
                  <button
                    type="button"
                    onClick={() => setSelectedISO(iso)}
                    className={cn(
                      'mb-2 w-full rounded-lg px-2 py-1 text-left text-xs font-medium',
                      isToday
                        ? 'bg-brand-red text-white'
                        : 'text-slate-600 hover:bg-slate-50',
                    )}
                  >
                    {WEEKDAY_LABELS[index]} {formatShortDate(iso)}
                  </button>
                  <div className="space-y-1">
                    {dayEvents.map((event) => (
                      <button
                        key={event.id}
                        type="button"
                        onClick={() =>
                          isMeeting(event)
                            ? openMeeting(event.meeting)
                            : setSelectedISO(iso)
                        }
                        className={cn(
                          'block w-full truncate rounded px-1.5 py-1 text-left text-[11px]',
                          chipClass(event.kind),
                        )}
                        title={event.title}
                      >
                        {event.timeLabel ? `${event.timeLabel} ` : ''}
                        {event.title}
                      </button>
                    ))}
                    {dayEvents.length === 0 ? (
                      <p className="text-[11px] text-slate-300">Sin eventos</p>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
        ) : null}

        {mode === 'día' ? (
          <div>
            {selectedEvents.length === 0 ? (
              <EmptyState
                title="Sin eventos este día"
                description="Crea una reunión o selecciona otro día del calendario."
                action={
                  <Button onClick={() => setForm({ type: 'new' })}>
                    <CalendarPlus size={15} aria-hidden="true" />
                    Crear reunión
                  </Button>
                }
              />
            ) : (
              <ul className="divide-y divide-slate-100">{selectedEvents.map(renderEventRow)}</ul>
            )}
          </div>
        ) : null}
      </Card>

      <div className="grid gap-5 xl:grid-cols-[1.7fr_1fr]">
        <Card className="self-start">
          <CardHeader
            title={formatLongDate(selectedISO)}
            description={`${selectedEvents.length} ${
              selectedEvents.length === 1 ? 'evento' : 'eventos'
            } en esta fecha`}
            action={
              <Button
                variant="secondary"
                className="px-2.5 py-1.5 text-xs"
                onClick={() => setForm({ type: 'new' })}
              >
                <CalendarPlus size={13} aria-hidden="true" />
                Añadir
              </Button>
            }
          />
          {selectedEvents.length === 0 ? (
            <EmptyState
              title="Sin eventos este día"
              description="Selecciona otro día del calendario o crea una reunión."
            />
          ) : (
            <ul className="divide-y divide-slate-100">
              {selectedEvents.map(renderEventRow)}
            </ul>
          )}
        </Card>

        <Card className="self-start">
          <CardHeader
            title="Próximas alertas"
            description="Reuniones y vencimientos de los próximos 7 días"
          />
          {upcoming.length === 0 ? (
            <EmptyState
              title="Sin alertas próximas"
              description="No hay reuniones ni vencimientos en la ventana de 7 días."
            />
          ) : (
            <ul className="divide-y divide-slate-100">
              {upcoming.map((event) => (
                <li key={event.id} className="px-5 py-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Badge tone={eventTone(event.kind)}>{event.kind}</Badge>
                    <span className="text-xs text-slate-500">
                      {event.timeLabel
                        ? `${formatShortDate(event.dateISO)} · ${event.timeLabel}`
                        : formatShortDate(event.dateISO)}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      isMeeting(event)
                        ? openMeeting(event.meeting)
                        : setSelectedISO(event.dateISO)
                    }
                    className="mt-1.5 block text-left text-sm font-medium text-slate-800 hover:underline"
                  >
                    {event.title}
                  </button>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {event.description}
                  </p>
                </li>
              ))}
            </ul>
          )}
          <div className="flex items-center gap-2 border-t border-slate-100 px-5 py-3 text-xs text-slate-400">
            <MapPin size={13} aria-hidden="true" />
            Las alertas se calculan con la fecha de referencia del entorno.
          </div>
        </Card>
      </div>

      {form ? (
        <MeetingForm
          meeting={form.type === 'edit' ? form.meeting : undefined}
          defaultDateISO={selectedISO}
          authorities={authorities}
          permits={permits}
          onClose={() => setForm(null)}
          onSaved={handleSaved}
        />
      ) : null}
    </>
  );
}
