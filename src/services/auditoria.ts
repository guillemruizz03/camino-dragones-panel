import 'server-only';
import type { AuditCategory, AuditEvent, Permit } from '@/types';
import { getRepository } from '@/lib/repository';

export interface AuditStats {
  total: number;
  lastEventAt: string | null;
  categories: Array<{ category: AuditCategory; count: number }>;
}

export async function getAuditEvents(): Promise<AuditEvent[]> {
  const events = await getRepository().listAuditEvents();
  return events.sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));
}

export async function getAuditPermits(): Promise<Permit[]> {
  return getRepository().listPermits();
}

export function getAuditStats(events: AuditEvent[]): AuditStats {
  const counts = new Map<AuditCategory, number>();

  events.forEach((event) => {
    counts.set(event.category, (counts.get(event.category) ?? 0) + 1);
  });

  return {
    total: events.length,
    lastEventAt: events.length > 0 ? events[0].occurredAt : null,
    categories: Array.from(counts.entries())
      .map(([category, count]) => ({ category, count }))
      .sort((a, b) => b.count - a.count),
  };
}
