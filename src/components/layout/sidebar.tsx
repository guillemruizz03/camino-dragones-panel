'use client';

import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils/cn';
import { isNavItemActive, NAV_ITEMS } from './nav-items';

export function Sidebar({
  isSupabase = false,
  supabaseConfigured = false,
}: {
  isSupabase?: boolean;
  supabaseConfigured?: boolean;
}) {
  const pathname = usePathname();

  return (
    <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r border-slate-200 bg-white lg:flex">
      <div className="border-b border-slate-100 px-5 py-4">
        <Link
          href="/"
            className="block rounded-md focus-visible:outline-none"
        >
          <Image
            src="/brand/logo_negro.png"
            alt="Camino de Dragones"
            width={840}
            height={525}
            priority
            className="h-auto w-32 object-contain"
          />
          <span className="mt-1 block text-xs font-medium tracking-wide text-slate-500">
            Gestión de permisos
          </span>
        </Link>
      </div>

      <p className="px-5 pb-2 pt-5 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">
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
                'flex min-h-10 items-center gap-3 rounded-lg px-3 text-sm transition-[background-color,color] duration-150',
                active
                  ? 'bg-brand-red-soft font-semibold text-brand-red-dark'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-950',
              )}
            >
              <Icon
                size={17}
                strokeWidth={1.8}
                className={active ? 'text-brand-red' : 'text-slate-400'}
                aria-hidden="true"
              />
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="m-3 border-t border-slate-100 px-2 pb-2 pt-4">
        <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">
          Fuente de datos
        </p>
        <div className="mt-2 flex items-center gap-2 text-xs font-semibold text-slate-800">
          <span className={`h-1.5 w-1.5 rounded-full ${isSupabase ? 'bg-amber-500' : 'bg-slate-400'}`} aria-hidden="true" />
          {isSupabase ? 'Supabase seleccionada' : 'Modo demo local'}
        </div>
        <p className="mt-1 text-xs leading-relaxed text-slate-500">
          {isSupabase
            ? supabaseConfigured
              ? 'Credenciales de servidor presentes; disponibilidad remota no comprobada.'
              : 'Faltan credenciales de servidor. La conexión no está disponible.'
            : 'Datos ficticios guardados en el entorno local.'}
        </p>
      </div>
    </aside>
  );
}
