'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { Download, Search } from 'lucide-react';
import type {
  AuditCategory,
  AuditEvent,
  Permit,
} from '@/types';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { getCurrentISODate } from '@/lib/constants';
import { formatDateTime } from '@/lib/utils/date';

const CATEGORY_TONE: Record<
  AuditCategory,
  'neutral' | 'info' | 'warning' | 'success'
> = {
  Expediente: 'info',
  Documento: 'success',
  Comunicación: 'warning',
  Sistema: 'neutral',
  Integración: 'info',
  Calendario: 'info',
};

export function AuditTable({
  events,
  permits,
  isDemo = true,
}: {
  events: AuditEvent[];
  permits: Permit[];
  isDemo?: boolean;
}) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('Todas');
  const [permitCode, setPermitCode] = useState('Todos');

  const categories = useMemo(
    () => Array.from(new Set(events.map((event) => event.category))),
    [events],
  );
  const permitCodes = useMemo(
    () =>
      Array.from(new Set(permits.map((permit) => permit.code))).filter(
        (code) => !code.startsWith('='),
      ),
    [permits],
  );

  const filtered = useMemo(() => {
    const normalized = query.trim().toLowerCase();

    return events.filter((event) => {
      const matchesQuery =
        normalized.length === 0 ||
        [
          event.action,
          event.detail,
          event.actor,
          event.entity,
          event.entityCode ?? '',
          event.category,
        ]
          .join(' ')
          .toLowerCase()
          .includes(normalized);

      return (
        matchesQuery &&
        (category === 'Todas' || event.category === category) &&
        (permitCode === 'Todos' || event.entityCode === permitCode)
      );
    });
  }, [events, query, category, permitCode]);

  function exportCsv() {
    const escape = (value: string) => `"${value.replaceAll('"', '""')}"`;
    const headers = [
      'Fecha y hora',
      'Actor',
      'Acción',
      'Entidad',
      'Referencia',
      'Detalle',
      'Categoría',
    ];
    const lines = [
      headers.join(';'),
      ...filtered.map((event) =>
        [
          formatDateTime(event.occurredAt),
          event.actor,
          event.action,
          event.entity,
          event.entityCode ?? '',
          event.detail,
          event.category,
        ]
          .map(escape)
          .join(';'),
      ),
    ];

    const blob = new Blob([`\uFEFF${lines.join('\n')}`], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `auditoria-${isDemo ? 'demo-' : ''}${getCurrentISODate()}.csv`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  }

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 p-4">
        <div className="relative min-w-52 flex-1">
          <Search
            size={15}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Buscar eventos..."
            aria-label="Buscar eventos de auditoría"
            className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-800 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-200"
          />
        </div>
        <select
          value={category}
          onChange={(event) => setCategory(event.target.value)}
          aria-label="Filtrar por categoría"
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:border-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-200"
        >
          <option value="Todas">Todas las categorías</option>
          {categories.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </select>
        <select
          value={permitCode}
          onChange={(event) => setPermitCode(event.target.value)}
          aria-label="Filtrar por expediente"
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:border-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-200"
        >
          <option value="Todos">Todos los expedientes</option>
          {permitCodes.map((code) => (
            <option key={code} value={code}>
              {code}
            </option>
          ))}
        </select>
        <Button
          variant="secondary"
          onClick={exportCsv}
          disabled={filtered.length === 0}
          title="Descarga un CSV local con los eventos filtrados."
        >
          <Download size={15} aria-hidden="true" />
          Exportar CSV
        </Button>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No hay eventos que coincidan"
          description="Cambia la búsqueda o los filtros para consultar otros registros."
        />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs text-slate-500">
              <tr>
                <th className="hidden whitespace-nowrap px-5 py-3 font-medium md:table-cell">
                  Fecha
                </th>
                <th className="whitespace-nowrap px-3 py-3 font-medium sm:px-5">
                  Acción
                </th>
                <th className="hidden whitespace-nowrap px-5 py-3 font-medium xl:table-cell">
                  Referencia
                </th>
                <th className="hidden whitespace-nowrap px-5 py-3 font-medium 2xl:table-cell">
                  Actor
                </th>
                <th className="hidden whitespace-nowrap px-5 py-3 font-medium xl:table-cell">
                  Categoría
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((event) => (
                <tr
                  key={event.id}
                  className="align-top transition-colors hover:bg-slate-50/70"
                >
                  <td className="hidden whitespace-nowrap px-5 py-4 text-xs text-slate-500 md:table-cell">
                    {formatDateTime(event.occurredAt)}
                  </td>
                  <td className="px-3 py-4 sm:px-5">
                    <p className="font-medium text-slate-800">{event.action}</p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {event.detail}
                    </p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-slate-400 xl:hidden">
                      <span className="md:hidden">
                        {formatDateTime(event.occurredAt)}
                      </span>
                      <Badge tone={CATEGORY_TONE[event.category]}>
                        {event.category}
                      </Badge>
                      <span>{event.entity}</span>
                      {event.entityCode ? (
                        <Link
                          href={`/expedientes/${event.entityCode}`}
                          className="underline hover:text-slate-600"
                        >
                          {event.entityCode}
                        </Link>
                      ) : null}
                    </div>
                  </td>
                  <td className="hidden whitespace-nowrap px-5 py-4 text-slate-600 xl:table-cell">
                    {event.entity}
                    <div className="mt-0.5 text-xs text-slate-400">
                      {event.entityCode ? (
                        <Link
                          href={`/expedientes/${event.entityCode}`}
                          className="hover:underline"
                        >
                          {event.entityCode}
                        </Link>
                      ) : (
                        'Sin referencia'
                      )}
                    </div>
                  </td>
                  <td className="hidden whitespace-nowrap px-5 py-4 text-slate-600 2xl:table-cell">
                    {event.actor}
                  </td>
                  <td className="hidden whitespace-nowrap px-5 py-4 xl:table-cell">
                    <Badge tone={CATEGORY_TONE[event.category]}>
                      {event.category}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="border-t border-slate-100 px-5 py-3 text-xs text-slate-400">
        Mostrando {filtered.length} de {events.length} eventos{isDemo ? ' de demostración' : ''} · La
        exportación se genera en el navegador
      </div>
    </Card>
  );
}
