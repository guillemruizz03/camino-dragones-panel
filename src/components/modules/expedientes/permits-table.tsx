'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { Search } from 'lucide-react';
import type { Permit } from '@/types';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Progress } from '@/components/ui/progress';
import { NOT_AVAILABLE } from '@/lib/constants';
import { relativeDaysLabel } from '@/lib/utils/date';
import { statusTone } from '@/lib/utils/status';

export function PermitsTable({ permits, isDemo = true }: { permits: Permit[]; isDemo?: boolean }) {
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('Todos');
  const [type, setType] = useState('Todos');

  const statuses = useMemo(
    () => Array.from(new Set(permits.map((permit) => permit.status))),
    [permits],
  );
  const types = useMemo(
    () => Array.from(new Set(permits.map((permit) => permit.type))),
    [permits],
  );

  const rows = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();

    return permits.filter((permit) => {
      const matchesQuery =
        normalizedQuery.length === 0 ||
        [
          permit.code,
          permit.title,
          permit.authority ?? '',
          permit.municipality ?? '',
          permit.owner ?? '',
          permit.type,
          permit.status,
        ]
          .join(' ')
          .toLowerCase()
          .includes(normalizedQuery);

      return (
        matchesQuery &&
        (status === 'Todos' || permit.status === status) &&
        (type === 'Todos' || permit.type === type)
      );
    });
  }, [permits, query, status, type]);

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 p-4 sm:p-5">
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
            placeholder="Buscar expediente..."
            aria-label="Buscar expedientes"
            className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-800 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-200"
          />
        </div>
        <select
          value={status}
          onChange={(event) => setStatus(event.target.value)}
          aria-label="Filtrar por estado"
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
          value={type}
          onChange={(event) => setType(event.target.value)}
          aria-label="Filtrar por tipo"
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:border-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-200"
        >
          <option value="Todos">Todos los tipos</option>
          {types.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </select>
      </div>

      {rows.length === 0 ? (
        <EmptyState
          title="No hay expedientes que coincidan"
          description="Prueba a cambiar la búsqueda o los filtros aplicados."
        />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs text-slate-500">
              <tr>
                <th className="whitespace-nowrap px-3 py-3 font-medium sm:px-5">
                  Expediente
                </th>
                <th className="whitespace-nowrap px-3 py-3 font-medium sm:px-5">
                  Estado
                </th>
                <th className="hidden whitespace-nowrap px-5 py-3 font-medium xl:table-cell">
                  Responsable
                </th>
                <th className="hidden whitespace-nowrap px-5 py-3 font-medium xl:table-cell">
                  Vencimiento
                </th>
                <th className="hidden whitespace-nowrap px-5 py-3 font-medium xl:table-cell">
                  Progreso
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((permit) => (
                <tr
                  key={permit.id}
                  className="transition-colors hover:bg-slate-50/70"
                >
                  <td className="px-3 py-4 sm:px-5">
                    <Link
                      href={`/expedientes/${permit.code}`}
                      className="font-semibold text-slate-950 decoration-brand-red decoration-2 underline-offset-4 hover:underline"
                    >
                      {permit.title}
                    </Link>
                    <div className="mt-1 text-xs text-slate-400">
                      {permit.code}
                    </div>
                    <div className="mt-1 text-xs text-slate-500">
                      {permit.type} · {permit.authority ?? NOT_AVAILABLE}
                    </div>
                    <div className="mt-1.5 text-xs text-slate-500 xl:hidden">
                      Vence {permit.deadline} ·{' '}
                      {relativeDaysLabel(permit.deadlineISO)}
                    </div>
                  </td>
                  <td className="whitespace-nowrap px-3 py-4 align-top sm:px-5">
                    <Badge tone={statusTone(permit.status)}>
                      {permit.status}
                    </Badge>
                  </td>
                  <td className="hidden whitespace-nowrap px-5 py-4 text-slate-600 xl:table-cell">
                    {permit.owner ?? NOT_AVAILABLE}
                  </td>
                  <td className="hidden whitespace-nowrap px-5 py-4 text-slate-600 xl:table-cell">
                    {permit.deadline}
                    <div className="mt-0.5 text-xs text-slate-400">
                      {relativeDaysLabel(permit.deadlineISO)}
                    </div>
                  </td>
                  <td className="hidden whitespace-nowrap px-5 py-4 xl:table-cell">
                    {permit.progress === undefined ? (
                      <span className="text-xs text-slate-500">
                        {NOT_AVAILABLE}
                      </span>
                    ) : (
                      <>
                        <Progress
                          value={permit.progress}
                          hideValue
                          className="w-28"
                        />
                        <div className="mt-1 text-xs text-slate-400">
                          {permit.progress}%
                        </div>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="border-t border-slate-100 px-5 py-3 text-xs text-slate-400">
        Mostrando {rows.length} de {permits.length} expedientes{isDemo ? ' de demostración' : ''}
      </div>
    </Card>
  );
}
