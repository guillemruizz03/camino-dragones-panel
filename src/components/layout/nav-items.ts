import type { LucideIcon } from 'lucide-react';
import {
  CalendarDays,
  FileText,
  FolderOpen,
  Github,
  LayoutDashboard,
  ListChecks,
  MessageSquare,
  ScrollText,
  Workflow,
} from 'lucide-react';

export interface NavItem {
  href: string;
  label: string;
  description: string;
  icon: LucideIcon;
}

export const NAV_ITEMS: NavItem[] = [
  {
    href: '/',
    label: 'Inicio',
    description: 'Resumen y métricas',
    icon: LayoutDashboard,
  },
  {
    href: '/expedientes',
    label: 'Expedientes',
    description: 'Solicitudes y permisos',
    icon: FolderOpen,
  },
  {
    href: '/calendario',
    label: 'Calendario',
    description: 'Plazos y vencimientos',
    icon: CalendarDays,
  },
  {
    href: '/documentacion',
    label: 'Documentación',
    description: 'Documentos y checklist',
    icon: FileText,
  },
  {
    href: '/estrategia',
    label: 'Estrategia 2027',
    description: 'To-do de permisos 2027',
    icon: ListChecks,
  },
  {
    href: '/comunicaciones',
    label: 'Comunicaciones',
    description: 'Historial y borradores',
    icon: MessageSquare,
  },
  {
    href: '/github',
    label: 'GitHub',
    description: 'Integración de pruebas',
    icon: Github,
  },
  {
    href: '/automatizaciones',
    label: 'Automatizaciones',
    description: 'Flujos n8n previstos',
    icon: Workflow,
  },
  {
    href: '/auditoria',
    label: 'Auditoría',
    description: 'Registro de actividad',
    icon: ScrollText,
  },
];

export function isNavItemActive(href: string, pathname: string): boolean {
  if (href === '/') {
    return pathname === '/';
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function getSectionLabel(pathname: string): string {
  const item = NAV_ITEMS.filter((navItem) =>
    isNavItemActive(navItem.href, pathname),
  ).sort((a, b) => b.href.length - a.href.length)[0];

  return item?.label ?? 'Panel';
}
