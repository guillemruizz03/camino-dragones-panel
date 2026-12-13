'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Bell,
  CalendarClock,
  CheckSquare,
  Mail,
  ShieldAlert,
  TriangleAlert,
  X,
} from 'lucide-react';
import type { NotificationKind, PanelNotification } from '@/types';
import { formatDateTime } from '@/lib/utils/date';
import { cn } from '@/lib/utils/cn';

const STORAGE_KEY = 'camino-notificaciones-vistas';
const POLL_INTERVAL_MS = 15_000;

const KIND_ICONS: Record<NotificationKind, typeof Bell> = {
  Correo: Mail,
  Revisión: Mail,
  Reunión: CalendarClock,
  Vencimiento: TriangleAlert,
  Tarea: CheckSquare,
  Aprobación: ShieldAlert,
};

export function NotificationsBell() {
  const [notifications, setNotifications] = useState<PanelNotification[]>([]);
  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const [toast, setToast] = useState<PanelNotification | null>(null);
  const seenRef = useRef<Set<string>>(new Set());
  const initializedRef = useRef(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed: unknown = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          seenRef.current = new Set(
            parsed.filter((item): item is string => typeof item === 'string'),
          );
        }
      }
    } catch {
      // Un almacenamiento no disponible no debe romper el panel.
    }

    let cancelled = false;

    function persist() {
      try {
        window.localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify(Array.from(seenRef.current).slice(-200)),
        );
      } catch {
        // Sin persistencia: la sesión sigue funcionando.
      }
    }

    async function load() {
      try {
        const response = await fetch('/api/notifications', {
          cache: 'no-store',
        });

        if (!response.ok || cancelled) return;

        const data = (await response.json()) as {
          notifications?: PanelNotification[];
        };

        if (cancelled || !Array.isArray(data.notifications)) return;

        setNotifications(data.notifications);

        if (!initializedRef.current) {
          data.notifications.forEach((notification) =>
            seenRef.current.add(notification.id),
          );
          persist();
          initializedRef.current = true;
          setUnread(0);
          return;
        }

        const fresh = data.notifications.filter(
          (notification) => !seenRef.current.has(notification.id),
        );

        if (fresh.length > 0) {
          fresh.forEach((notification) =>
            seenRef.current.add(notification.id),
          );
          persist();
          setUnread((current) => current + fresh.length);
          setToast(fresh[fresh.length - 1]);
        }
      } catch {
        // Un fallo de red no vacía la lista ya mostrada.
      }
    }

    void load();
    const timer = window.setInterval(load, POLL_INTERVAL_MS);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 10_000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  function toggle() {
    setOpen((current) => {
      const next = !current;
      if (next) setUnread(0);
      return next;
    });
  }

  return (
    <>
      <div className="relative">
        <button
          type="button"
          onClick={toggle}
          aria-label={
            unread > 0
              ? `Notificaciones, ${unread} sin leer`
              : 'Notificaciones'
          }
          aria-expanded={open}
          className="relative rounded-lg p-2 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800"
        >
          <Bell size={18} aria-hidden="true" />
          {unread > 0 ? (
            <span className="absolute -right-0.5 -top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-rose-600 px-1 text-[10px] font-semibold text-white">
              {unread > 9 ? '9+' : unread}
            </span>
          ) : null}
        </button>

        {open ? (
          <>
            <button
              type="button"
              className="fixed inset-0 z-40 cursor-default"
              aria-label="Cerrar notificaciones"
              onClick={() => setOpen(false)}
            />
            <div className="absolute right-0 z-50 mt-2 w-[min(22rem,calc(100vw-2.5rem))] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
              <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                <p className="text-sm font-semibold text-slate-900">
                  Notificaciones
                </p>
                <span className="text-xs text-slate-400">
                  {notifications.length} activas
                </span>
              </div>

              {notifications.length === 0 ? (
                <p className="px-4 py-8 text-center text-sm text-slate-500">
                  No hay avisos pendientes.
                </p>
              ) : (
                <ul className="max-h-[24rem] divide-y divide-slate-100 overflow-y-auto">
                  {notifications.map((notification) => {
                    const Icon = KIND_ICONS[notification.kind] ?? Bell;

                    return (
                      <li key={notification.id}>
                        <Link
                          href={notification.href}
                          onClick={() => setOpen(false)}
                          className="flex gap-3 px-4 py-3 transition-colors hover:bg-slate-50"
                        >
                          <span className="mt-0.5 rounded-lg bg-slate-50 p-2 text-slate-400 ring-1 ring-inset ring-slate-100">
                            <Icon size={14} aria-hidden="true" />
                          </span>
                          <span className="min-w-0">
                            <span className="block text-xs font-medium text-slate-800">
                              {notification.title}
                            </span>
                            <span className="mt-0.5 block text-xs text-slate-500">
                              {notification.description}
                            </span>
                            <span className="mt-1 block text-[11px] text-slate-400">
                              {formatDateTime(notification.occurredAt)}
                            </span>
                          </span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </>
        ) : null}
      </div>

      {toast ? (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-4 right-4 z-50 w-[min(24rem,calc(100vw-2rem))] rounded-xl border border-slate-200 bg-white p-4 shadow-xl"
        >
          <div className="flex items-start gap-3">
            <span className="rounded-lg bg-slate-900 p-2 text-white">
              <Bell size={15} aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">
                Nueva notificación
              </p>
              <p className="mt-0.5 text-sm font-semibold text-slate-900">
                {toast.title}
              </p>
              <p className="mt-0.5 text-xs text-slate-500">
                {toast.description}
              </p>
              <Link
                href={toast.href}
                onClick={() => setToast(null)}
                className="mt-2 inline-block text-xs font-medium text-slate-700 underline hover:text-slate-900"
              >
                Ver en el panel
              </Link>
            </div>
            <button
              type="button"
              onClick={() => setToast(null)}
              aria-label="Cerrar notificación"
              className={cn(
                'rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700',
              )}
            >
              <X size={15} aria-hidden="true" />
            </button>
          </div>
        </div>
      ) : null}
    </>
  );
}
