'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Menu, UserRound, X } from 'lucide-react';
import { cn } from '@/lib/utils/cn';
import {
  getSectionLabel,
  isNavItemActive,
  NAV_ITEMS,
} from './nav-items';
import { NotificationsBell } from './notifications-bell';

export function Topbar({
  isSupabase = false,
  supabaseConfigured = false,
}: {
  isSupabase?: boolean;
  supabaseConfigured?: boolean;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const section = getSectionLabel(pathname);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!open) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [open]);

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white">
        <div className="flex h-16 items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              className="grid size-10 place-items-center rounded-lg text-slate-600 transition-colors hover:bg-slate-100 lg:hidden"
              aria-label="Abrir menú de navegación"
              aria-expanded={open}
              aria-controls="mobile-navigation"
              onClick={() => setOpen(true)}
            >
              <Menu size={20} aria-hidden="true" />
            </button>
            <Link
              href="/"
              className="shrink-0 rounded-md bg-white px-1 py-0.5 lg:hidden"
            >
              <Image
                src="/brand/logo_negro.png"
                alt="Camino de Dragones"
                width={840}
                height={525}
                priority
                className="h-9 w-auto object-contain"
              />
            </Link>
            <div className="min-w-0">
              <p className="truncate text-xs text-slate-500">
                Camino de Dragones <span className="px-1 text-slate-300">/</span> {section}
              </p>
              <p className="truncate text-[11px] font-medium text-slate-500">
                Gestión administrativa
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <NotificationsBell />
            <span className="hidden items-center gap-1.5 rounded-md bg-slate-50 px-2.5 py-2 text-[11px] font-medium text-slate-600 sm:inline-flex">
              <span className={`h-1.5 w-1.5 rounded-full ${isSupabase && supabaseConfigured ? 'bg-amber-500' : 'bg-slate-400'}`} aria-hidden="true" />
              {isSupabase ? 'Fuente Supabase' : 'Datos demo'}
            </span>
            <span
              className="grid h-8 w-8 place-items-center rounded-full bg-slate-200 text-xs font-semibold text-slate-700"
              aria-label="Cuenta de usuario"
            >
              <UserRound size={16} aria-hidden="true" />
            </span>
          </div>
        </div>
      </header>

      {open ? (
        <div id="mobile-navigation" className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            className="absolute inset-0 bg-slate-900/30 backdrop-blur-sm"
            aria-label="Cerrar menú de navegación"
            onClick={() => setOpen(false)}
          />
          <div role="dialog" aria-modal="true" aria-label="Navegación principal" className="absolute inset-y-0 left-0 flex w-72 max-w-[88vw] flex-col bg-white shadow-[var(--shadow-menu)]">
            <div className="flex items-center justify-between border-b border-slate-100 bg-white px-5 py-4">
              <Link href="/" className="block bg-white">
                <Image
                  src="/brand/logo_negro.png"
                  alt="Camino de Dragones"
                  width={840}
                  height={525}
                  className="h-12 w-auto object-contain"
                />
                <span className="mt-1 block text-xs font-medium text-slate-500">
                  Gestión de permisos
                </span>
              </Link>
              <button
                type="button"
                  className="grid size-10 place-items-center rounded-lg text-slate-500 hover:bg-slate-100"
                aria-label="Cerrar menú"
                onClick={() => setOpen(false)}
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>

            <nav
              className="flex-1 space-y-1 overflow-y-auto px-3 py-4"
              aria-label="Navegación móvil"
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
                      'flex min-h-12 items-center gap-3 rounded-lg px-3 text-sm transition-[background-color,color] duration-150',
                      active
                        ? 'bg-brand-red-soft font-semibold text-brand-red-dark'
                        : 'text-slate-600 hover:bg-slate-50 hover:text-slate-950',
                    )}
                  >
                    <Icon
                      size={16}
                      strokeWidth={1.8}
                      className={active ? 'text-brand-red' : 'text-slate-400'}
                      aria-hidden="true"
                    />
                    <span>
                      <span className="block">{item.label}</span>
                      <span
                        className={cn(
                          'block text-[11px]',
                          active ? 'text-brand-red-dark/75' : 'text-slate-500',
                        )}
                      >
                        {item.description}
                      </span>
                    </span>
                  </Link>
                );
              })}
            </nav>

            <div className="m-4 border-t border-slate-200 px-2 pt-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-800">
                <span className={`h-1.5 w-1.5 rounded-full ${isSupabase && supabaseConfigured ? 'bg-amber-500' : 'bg-slate-400'}`} aria-hidden="true" />
                {isSupabase ? 'Supabase seleccionada' : 'Modo demo local'}
              </div>
              <p className="mt-1 text-xs leading-relaxed text-slate-500">
                {isSupabase
                  ? supabaseConfigured
                    ? 'Credenciales presentes; conexión remota sin verificar.'
                    : 'Faltan credenciales de servidor.'
                  : 'Datos ficticios en el almacén local.'}
              </p>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
