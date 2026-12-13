import 'server-only';
import type {
  AuditEvent,
  Authority,
  Communication,
  Permit,
  PermitDocument,
  PermitStatus,
  RaceEdition,
  Task,
} from '@/types';
import { getRepository } from '@/lib/repository';

export interface PermitStats {
  total: number;
  preparation: number;
  pendingReview: number;
  inProgress: number;
}

export function getPermitStats(permits: Permit[]): PermitStats {
  const count = (status: PermitStatus) =>
    permits.filter((permit) => permit.status === status).length;

  return {
    total: permits.length,
    preparation: count('En preparación'),
    pendingReview: count('Pendiente de revisión'),
    inProgress: count('En trámite'),
  };
}

export async function getPermits(): Promise<Permit[]> {
  const permits = await getRepository().listPermits();
  return permits.sort((a, b) => a.deadlineISO.localeCompare(b.deadlineISO));
}

/** Lecturas preparadas para la futura vista de ediciones. */
export async function getRaceEditions(): Promise<RaceEdition[]> {
  const editions = await getRepository().listRaceEditions();
  return editions.sort((a, b) => (b.year ?? 0) - (a.year ?? 0));
}

/** Lecturas preparadas para la futura vista de organismos. */
export async function getAuthorities(): Promise<Authority[]> {
  const authorities = await getRepository().listAuthorities();
  return authorities.sort((a, b) => a.name.localeCompare(b.name, 'es'));
}

export interface PermitDetail {
  permit: Permit;
  documents: PermitDocument[];
  communications: Communication[];
  tasks: Task[];
  auditEvents: AuditEvent[];
}

export async function getPermitDetail(
  code: string,
): Promise<PermitDetail | null> {
  const repository = getRepository();
  const [permit, allDocuments, allCommunications, allTasks, allAuditEvents] =
    await Promise.all([
      repository.getPermit(code),
      repository.listDocuments(),
      repository.listCommunications(),
      repository.listTasks(),
      repository.listAuditEvents(),
    ]);

  if (!permit) {
    return null;
  }

  return {
    permit,
    documents: allDocuments.filter((document) => document.permitCode === code),
    communications: allCommunications
      .filter((communication) => communication.permitCode === code)
      .sort((a, b) => b.dateISO.localeCompare(a.dateISO)),
    tasks: allTasks.filter((task) => task.code === code),
    auditEvents: allAuditEvents
      .filter((event) => event.entityCode === code)
      .sort((a, b) => b.occurredAt.localeCompare(a.occurredAt)),
  };
}
