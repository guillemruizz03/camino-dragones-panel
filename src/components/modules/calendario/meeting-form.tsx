'use client';

import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import type { Authority, Meeting, MeetingStatus, Permit } from '@/types';
import { Button } from '@/components/ui/button';
import { timeFromISO } from '@/lib/utils/date';

function dateFromMeeting(meeting: Meeting | undefined, fallback: string) {
  return meeting ? meeting.startsAt.slice(0, 10) : fallback;
}

export function MeetingForm({
  meeting,
  defaultDateISO,
  authorities,
  permits,
  onClose,
  onSaved,
}: {
  meeting?: Meeting;
  defaultDateISO: string;
  authorities: Authority[];
  permits: Permit[];
  onClose: () => void;
  onSaved: (meeting: Meeting) => void;
}) {
  const [title, setTitle] = useState(meeting?.title ?? '');
  const [authorityId, setAuthorityId] = useState(meeting?.authorityId ?? '');
  const [permitId, setPermitId] = useState(meeting?.permitId ?? '');
  const [date, setDate] = useState(
    dateFromMeeting(meeting, defaultDateISO),
  );
  const [start, setStart] = useState(
    meeting ? timeFromISO(meeting.startsAt) : '09:00',
  );
  const [end, setEnd] = useState(
    meeting ? timeFromISO(meeting.endsAt) : '10:00',
  );
  const [location, setLocation] = useState(meeting?.location ?? '');
  const [participants, setParticipants] = useState(
    meeting?.participants ?? '',
  );
  const [description, setDescription] = useState(meeting?.description ?? '');
  const [notes, setNotes] = useState(meeting?.notes ?? '');
  const [status, setStatus] = useState<MeetingStatus>(
    meeting?.status ?? 'Programada',
  );
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError('');

    if (!title.trim()) {
      setError('El título es obligatorio.');
      return;
    }

    if (!date || !start || !end) {
      setError('Indica la fecha y las horas de inicio y fin.');
      return;
    }

    if (end <= start) {
      setError('La hora de fin debe ser posterior a la hora de inicio.');
      return;
    }

    setBusy(true);

    try {
      const payload = {
        title: title.trim(),
        authorityId: authorityId || undefined,
        permitId: permitId || undefined,
        description,
        location,
        participants,
        startsAt: `${date}T${start}:00`,
        endsAt: `${date}T${end}:00`,
        notes,
        status,
      };

      const response = await fetch(
        meeting ? `/api/meetings/${meeting.id}` : '/api/meetings',
        {
          method: meeting ? 'PATCH' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        },
      );

      const data = (await response.json()) as {
        meeting?: Meeting;
        error?: string;
      };

      if (!response.ok || !data.meeting) {
        throw new Error(data.error ?? 'No se pudo guardar la reunión.');
      }

      onSaved(data.meeting);
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : 'No se pudo guardar la reunión.',
      );
    } finally {
      setBusy(false);
    }
  }

  async function cancelMeeting() {
    if (!meeting) return;

    const confirmed = window.confirm(
      '¿Cancelar esta reunión? Seguirá visible en el calendario como cancelada.',
    );

    if (!confirmed) return;

    setBusy(true);
    setError('');

    try {
      const response = await fetch(`/api/meetings/${meeting.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'Cancelada' }),
      });

      const data = (await response.json()) as {
        meeting?: Meeting;
        error?: string;
      };

      if (!response.ok || !data.meeting) {
        throw new Error(data.error ?? 'No se pudo cancelar la reunión.');
      }

      onSaved(data.meeting);
    } catch (cancelError) {
      setError(
        cancelError instanceof Error
          ? cancelError.message
          : 'No se pudo cancelar la reunión.',
      );
    } finally {
      setBusy(false);
    }
  }

  const fieldClass =
    'min-h-11 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 placeholder:text-slate-400 focus:border-brand-red focus:outline-none focus:ring-2 focus:ring-brand-red/20';

  return (
      <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/45 p-0 sm:items-center sm:p-6">
      <button
        type="button"
        className="absolute inset-0 cursor-default"
        aria-label="Cerrar formulario"
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="meeting-form-title"
        className="relative max-h-[92dvh] w-full max-w-2xl overscroll-contain overflow-y-auto rounded-t-2xl bg-white pb-[env(safe-area-inset-bottom)] shadow-[var(--shadow-menu)] sm:rounded-2xl sm:pb-0"
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">
          <div>
            <h2
              id="meeting-form-title"
              className="text-base font-semibold text-slate-900"
            >
              {meeting ? 'Editar reunión' : 'Nueva reunión'}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Los cambios se guardan en el repositorio del servidor y quedan en auditoría.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Cerrar"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={submit} className="space-y-4 p-5">
          <div>
            <label
              htmlFor="meeting-title"
              className="mb-1 block text-xs font-medium text-slate-600"
            >
              Título *
            </label>
            <input
              id="meeting-title"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="Reunión con el ayuntamiento"
              className={fieldClass}
              required
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="meeting-authority"
                className="mb-1 block text-xs font-medium text-slate-600"
              >
                Organismo o ayuntamiento
              </label>
              <select
                id="meeting-authority"
                value={authorityId}
                onChange={(event) => setAuthorityId(event.target.value)}
                className={fieldClass}
              >
                <option value="">Sin organismo</option>
                {authorities.map((authority) => (
                  <option key={authority.id} value={authority.id}>
                    {authority.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="meeting-permit"
                className="mb-1 block text-xs font-medium text-slate-600"
              >
                Expediente asociado
              </label>
              <select
                id="meeting-permit"
                value={permitId}
                onChange={(event) => setPermitId(event.target.value)}
                className={fieldClass}
              >
                <option value="">Sin expediente</option>
                {permits
                  .filter(
                    (permit, index, list) =>
                      !permit.code.startsWith('=') &&
                      list.findIndex((item) => item.code === permit.code) ===
                        index,
                  )
                  .map((permit) => (
                    <option key={permit.id} value={permit.id}>
                      {permit.code} · {permit.title}
                    </option>
                  ))}
              </select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label
                htmlFor="meeting-date"
                className="mb-1 block text-xs font-medium text-slate-600"
              >
                Fecha *
              </label>
              <input
                id="meeting-date"
                type="date"
                value={date}
                onChange={(event) => setDate(event.target.value)}
                className={fieldClass}
                required
              />
            </div>
            <div>
              <label
                htmlFor="meeting-start"
                className="mb-1 block text-xs font-medium text-slate-600"
              >
                Inicio *
              </label>
              <input
                id="meeting-start"
                type="time"
                value={start}
                onChange={(event) => setStart(event.target.value)}
                className={fieldClass}
                required
              />
            </div>
            <div>
              <label
                htmlFor="meeting-end"
                className="mb-1 block text-xs font-medium text-slate-600"
              >
                Fin *
              </label>
              <input
                id="meeting-end"
                type="time"
                value={end}
                onChange={(event) => setEnd(event.target.value)}
                className={fieldClass}
                required
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="meeting-location"
                className="mb-1 block text-xs font-medium text-slate-600"
              >
                Ubicación o enlace
              </label>
              <input
                id="meeting-location"
                value={location}
                onChange={(event) => setLocation(event.target.value)}
                placeholder="Sede, dirección o videollamada"
                className={fieldClass}
              />
            </div>
            <div>
              <label
                htmlFor="meeting-status"
                className="mb-1 block text-xs font-medium text-slate-600"
              >
                Estado
              </label>
              <select
                id="meeting-status"
                value={status}
                onChange={(event) =>
                  setStatus(event.target.value as MeetingStatus)
                }
                className={fieldClass}
              >
                <option value="Programada">Programada</option>
                <option value="Realizada">Realizada</option>
                <option value="Cancelada">Cancelada</option>
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="meeting-participants"
              className="mb-1 block text-xs font-medium text-slate-600"
            >
              Participantes
            </label>
            <input
              id="meeting-participants"
              value={participants}
              onChange={(event) => setParticipants(event.target.value)}
              placeholder="Nombres o equipos, separados por punto y coma"
              className={fieldClass}
            />
          </div>

          <div>
            <label
              htmlFor="meeting-description"
              className="mb-1 block text-xs font-medium text-slate-600"
            >
              Descripción
            </label>
            <textarea
              id="meeting-description"
              rows={3}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Objetivo de la reunión"
              className={fieldClass}
            />
          </div>

          <div>
            <label
              htmlFor="meeting-notes"
              className="mb-1 block text-xs font-medium text-slate-600"
            >
              Notas
            </label>
            <textarea
              id="meeting-notes"
              rows={2}
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              placeholder="Documentación que hay que llevar, acuerdos previos..."
              className={fieldClass}
            />
          </div>

          {error ? (
            <p
              role="alert"
              className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-800"
            >
              {error}
            </p>
          ) : null}

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4">
            <div className="flex flex-wrap gap-2">
              <Button type="submit" disabled={busy}>
                {busy ? 'Guardando...' : meeting ? 'Guardar cambios' : 'Crear reunión'}
              </Button>
              <Button type="button" variant="secondary" onClick={onClose}>
                Cerrar
              </Button>
            </div>
            {meeting && meeting.status !== 'Cancelada' ? (
              <Button
                type="button"
                variant="secondary"
                onClick={cancelMeeting}
                disabled={busy}
                className="border-rose-200 text-rose-700 hover:bg-rose-50"
              >
                Cancelar reunión
              </Button>
            ) : null}
          </div>
        </form>
      </div>
    </div>
  );
}
