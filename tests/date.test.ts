import { describe, expect, it } from 'vitest';
import {
  daysBetween,
  daysUntil,
  formatDateTime,
  formatLongDate,
  formatShortDate,
  relativeDaysLabel,
} from '@/lib/utils/date';

describe('formato de fechas', () => {
  it('formatea fechas sin hora como medianoche UTC', () => {
    expect(formatLongDate('2026-12-13')).toContain('2026');
    expect(formatShortDate('2027-03-15')).toContain('2027');
  });

  it('acepta fechas con Z, offset y espacio', () => {
    const values = [
      '2026-12-13T10:00:00Z',
      '2026-12-13T10:00:00+00:00',
      '2026-12-13T10:00:00+02:00',
      '2026-12-13 10:00:00',
      '2026-12-13T10:00:00',
    ];

    values.forEach((value) => {
      expect(formatDateTime(value)).not.toBe('Sin fecha');
    });
  });

  it('devuelve "Sin fecha" en lugar de lanzar con valores inválidos', () => {
    expect(formatDateTime('')).toBe('Sin fecha');
    expect(formatDateTime('no-es-una-fecha')).toBe('Sin fecha');
    expect(formatLongDate('')).toBe('Sin fecha');
    expect(formatShortDate('')).toBe('Sin fecha');
    expect(relativeDaysLabel('')).toBe('Sin fecha');
  });

  it('calcula diferencias de días en UTC', () => {
    expect(daysBetween('2026-12-13', '2026-12-20')).toBe(7);
    expect(daysUntil('2026-12-13', '2026-12-13')).toBe(0);
    expect(Number.isNaN(daysBetween('', '2026-12-20'))).toBe(true);
  });

  it('etiqueta plazos relativos', () => {
    expect(relativeDaysLabel('2026-12-13', '2026-12-13')).toBe('Hoy');
    expect(relativeDaysLabel('2026-12-14', '2026-12-13')).toBe('En 1 días');
    expect(relativeDaysLabel('2026-12-12', '2026-12-13')).toBe('Vencido');
  });
});
