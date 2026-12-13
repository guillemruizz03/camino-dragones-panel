'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Route } from 'lucide-react';
import { cn } from '@/lib/utils/cn';
import { isNavItemActive, NAV_ITEMS } from './nav-items';

export function Sidebar({ isSupabase = false }: { isSupabase?: boolean }) {
  const pathname = usePathname();

  return (
    <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-slate-200 bg-white lg:flex">
      <div className="border-b border-slate-100 px-6 py-5">
        <Link href="/" className="flex items-center gap-3">
          <span className="grid h-9 w-9 place-items-center rounded-lg bg-slate-900 text-white">
            <Route size={18} strokeWidth={1.8} aria-hidden="true" />
          </span>
          <span className="min-w-0">
            <span className="block text-sm font-semibold text-slate-900">
              Camino de Dragones
            </span>
            <span className="block text-xs text-slate-500">
              Gestión de permisos
            </span>
          </span>
        </Link>
      </div>

      <p className="px-5 pb-2 pt-6 text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-400">
        Espacio de trabajo
      </p>

      <nav
        className="flex-1 space-y-1 overflow-y-auto px-3 pb-4"
        aria-label="Navegación principal"
      >
        {NAV_ITEMS.map((item) => {
          const active = isNavItemActive(item.href, pathname);
          const Icon = item.icon;

          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm transition-colors',
                active
                  ? 'bg-slate-900 font-medium text-white'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900',
              )}
            >
              <Icon
                size={16}
                strokeWidth={1.8}
                className={active ? 'text-slate-200' : 'text-slate-400'}
                aria-hidden="true"
              />
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="m-4 rounded-xl border border-slate-200 bg-slate-50 p-3">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
          {isSupabase ? 'Supabase desarrollo' : 'Entorno de demostración'}
        </div>
        <p className="mt-1 text-xs leading-relaxed text-slate-500">
          {isSupabase
            ? 'Persistencia activa en Supabase y recepción vía n8n.'
            : 'Solo datos ficticios. Sin conexiones corporativas.'}
        </p>
      </div>
    </aside>
  );
}
