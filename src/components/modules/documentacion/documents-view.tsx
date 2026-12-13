'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { Search } from 'lucide-react';
import type { DocumentRow } from '@/types';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { NOT_AVAILABLE } from '@/lib/constants';
import { formatLongDate } from '@/lib/utils/date';
import { statusTone } from '@/lib/utils/status';

export function DocumentsView({ rows, isDemo = true }: { rows: DocumentRow[]; isDemo?: boolean }) {
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('Todos');
  const [permitCode, setPermitCode] = useState('Todos');

  const statuses = useMemo(
    () => Array.from(new Set(rows.map((row) => row.document.status))),
    [rows],
  );
  const permits = useMemo(() => {
    const map = new Map<string, string>();
    rows.forEach((row) => map.set(row.document.permitCode, row.permitTitle));
    return Array.from(map.entries());
  }, [rows]);

  const filtered = useMemo(() => {
    const normalized = query.trim().toLowerCase();

    return rows.filter((row) => {
      const matchesQuery =
        normalized.length === 0 ||
        [
          row.document.name,
          row.document.category,
          row.document.permitCode,
          row.permitTitle,
          row.document.owner ?? '',
          row.document.status,
        ]
          .join(' ')
          .toLowerCase()
          .includes(normalized);

      return (
        matchesQuery &&
        (status === 'Todos' || row.document.status === status) &&
        (permitCode === 'Todos' || row.document.permitCode === permitCode)
      );
    });
  }, [rows, query, status, permitCode]);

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
            placeholder="Buscar documento, expediente o responsable..."
            aria-label="Buscar documentación"
            className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-800 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-200"
          />
        </div>
        <select
          value={status}
          onChange={(event) => setStatus(event.target.value)}
          aria-label="Filtrar por estado documental"
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:border-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-200"
        >
          <option value="Todos">Todos los estados</option>
          {statuses.map((item) => (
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
          {permits.map(([code]) => (
            <option key={code} value={code}>
              {code}
            </option>
          ))}
        </select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No hay documentos que coincidan"
          description="Ajusta la búsqueda o los filtros para ver otros resultados."
        />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs text-slate-500">
              <tr>
                <th className="whitespace-nowrap px-3 py-3 font-medium sm:px-5">
                  Documento
                </th>
                <th className="hidden whitespace-nowrap px-5 py-3 font-medium xl:table-cell">
                  Expediente
                </th>
                <th className="whitespace-nowrap px-3 py-3 font-medium sm:px-5">
                  Estado
                </th>
                <th className="hidden whitespace-nowrap px-5 py-3 font-medium xl:table-cell">
                  Actualizado
                </th>
                <th className="hidden whitespace-nowrap px-5 py-3 font-medium 2xl:table-cell">
                  Responsable
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((row) => (
                <tr
                  key={row.document.id}
                  className="transition-colors hover:bg-slate-50/70"
                >
                  <td className="px-3 py-4 sm:px-5">
                    <p className="font-medium text-slate-800">
                      {row.document.name}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-400">
                      {row.document.category} ·{' '}
                      {row.document.required === undefined
                        ? 'Obligatoriedad no disponible'
                        : row.document.required
                          ? 'Obligatorio'
                          : 'Opcional'}
                    </p>
                    <p className="mt-1 text-xs text-slate-400 xl:hidden">
                      {row.document.permitCode} ·{' '}
                      {formatLongDate(row.document.updatedAt)}
                    </p>
                  </td>
                  <td className="hidden px-5 py-4 xl:table-cell">
                    <Link
                      href={`/expedientes/${row.document.permitCode}`}
                      className="text-slate-700 hover:underline"
                    >
                      {row.permitTitle}
                    </Link>
                    <p className="mt-0.5 text-xs text-slate-400">
                      {row.document.permitCode}
                    </p>
                  </td>
                  <td className="whitespace-nowrap px-3 py-4 sm:px-5">
                    <Badge tone={statusTone(row.document.status)}>
                      {row.document.status}
                    </Badge>
                  </td>
                  <td className="hidden whitespace-nowrap px-5 py-4 text-slate-600 xl:table-cell">
                    {formatLongDate(row.document.updatedAt)}
                  </td>
                  <td className="hidden whitespace-nowrap px-5 py-4 text-slate-600 2xl:table-cell">
                    {row.document.owner ?? NOT_AVAILABLE}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="border-t border-slate-100 px-5 py-3 text-xs text-slate-400">
        Mostrando {filtered.length} de {rows.length} documentos{isDemo ? ' de demostración' : ''}
      </div>
    </Card>
  );
}
