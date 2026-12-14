import { getCurrentISODate } from '@/lib/constants';

const MS_PER_DAY = 24 * 60 * 60 * 1000;

const longDateFormatter = new Intl.DateTimeFormat('es-ES', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});

const shortDateFormatter = new Intl.DateTimeFormat('es-ES', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});

const dateTimeFormatter = new Intl.DateTimeFormat('es-ES', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'UTC',
});

const monthFormatter = new Intl.DateTimeFormat('es-ES', {
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});

const ISO_DATE_PREFIX = /^\d{4}-\d{2}-\d{2}/;

function hasValidISODate(iso: string): boolean {
  return ISO_DATE_PREFIX.test(iso);
}

/**
 * Normaliza una fecha ISO para mostrarla.
 * - `YYYY-MM-DD` se interpreta como medianoche UTC.
 * - `YYYY-MM-DD HH:mm:ss` se convierte a formato ISO.
 * - Una fecha con offset o `Z` se respeta tal cual.
 */
function normalizeDateTime(iso: string): string {
  const withTime = iso.includes('T')
    ? iso
    : iso.includes(' ')
      ? iso.replace(' ', 'T')
      : `${iso}T00:00:00`;

  return /(?:Z|[+-]\d{2}:?\d{2})$/i.test(withTime)
    ? withTime
    : `${withTime}Z`;
}

function isValidDate(date: Date): boolean {
  return !Number.isNaN(date.getTime());
}

/** Convierte `YYYY-MM-DD` en una fecha UTC estable (sin saltos de zona horaria). */
export function parseISODate(iso: string): Date {
  const [year, month, day] = iso.slice(0, 10).split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}

export function toISODate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function formatLongDate(iso: string): string {
  if (!hasValidISODate(iso)) return 'Sin fecha';
  return longDateFormatter.format(parseISODate(iso));
}

export function formatShortDate(iso: string): string {
  if (!hasValidISODate(iso)) return 'Sin fecha';
  return shortDateFormatter.format(parseISODate(iso));
}

export function formatDateTime(iso: string): string {
  if (!iso) return 'Sin fecha';

  const normalized = normalizeDateTime(iso);
  const date = new Date(normalized);

  if (!isValidDate(date)) return 'Sin fecha';

  return dateTimeFormatter.format(date);
}

export function daysBetween(fromISO: string, toISO: string): number {
  if (!hasValidISODate(fromISO) || !hasValidISODate(toISO)) {
    return Number.NaN;
  }

  return Math.round(
    (parseISODate(toISO).getTime() - parseISODate(fromISO).getTime()) / MS_PER_DAY,
  );
}

export function daysUntil(iso: string, today: string = getCurrentISODate()): number {
  return daysBetween(today, iso);
}

export function relativeDaysLabel(
  iso: string,
  today: string = getCurrentISODate(),
): string {
  if (!hasValidISODate(iso)) return 'Sin fecha';

  const days = daysUntil(iso, today);
  if (!Number.isFinite(days)) return 'Sin fecha';
  if (days === 0) return 'Hoy';
  if (days > 0) return `En ${days} días`;
  return 'Vencido';
}

export function isWithinDays(
  iso: string,
  days: number,
  today: string = getCurrentISODate(),
): boolean {
  const difference = daysUntil(iso, today);
  return difference >= 0 && difference <= days;
}

export function monthLabel(year: number, month: number): string {
  return monthFormatter.format(new Date(Date.UTC(year, month, 1)));
}

/** Devuelve una matriz de 6 semanas (42 días) que empieza en lunes. */
export function getMonthGrid(year: number, month: number): Date[] {
  const firstDay = new Date(Date.UTC(year, month, 1));
  const mondayOffset = (firstDay.getUTCDay() + 6) % 7;
  const start = new Date(Date.UTC(year, month, 1 - mondayOffset));

  return Array.from({ length: 42 }, (_, index) => {
    const date = new Date(start);
    date.setUTCDate(start.getUTCDate() + index);
    return date;
  });
}

export const WEEKDAY_LABELS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

/** Día `YYYY-MM-DD` de una fecha-hora local (`YYYY-MM-DDTHH:mm`). */
export function dateFromISO(value: string): string {
  return value.slice(0, 10);
}

/** Hora `HH:mm` de una fecha-hora local. */
export function timeFromISO(value: string): string {
  return value.slice(11, 16);
}

/** Rango horario legible para una reunión. */
export function formatTimeRange(startsAt: string, endsAt: string): string {
  const start = timeFromISO(startsAt);
  const end = timeFromISO(endsAt);

  if (!start) return '';
  return end ? `${start} – ${end}` : start;
}

export function addDaysISO(iso: string, days: number): string {
  const date = parseISODate(iso);
  date.setUTCDate(date.getUTCDate() + days);
  return toISODate(date);
}

/** Lunes de la semana que contiene `iso`. */
export function startOfWeekISO(iso: string): string {
  const date = parseISODate(iso);
  const mondayOffset = (date.getUTCDay() + 6) % 7;
  date.setUTCDate(date.getUTCDate() - mondayOffset);
  return toISODate(date);
}
