import {
  authorities,
  automations,
  documents,
  integrations,
  messageTemplates,
  permits,
  raceEditions,
} from '@/lib/demo-data';
import type {
  AuditEvent,
  Communication,
  DraftCommunicationInput,
  Meeting,
  MeetingInput,
  MeetingStatus,
  Task,
  TaskInput,
  TaskStatus,
} from '@/types';
import { formatShortDate } from '@/lib/utils/date';
import {
  RepositoryNotFoundError,
  type CommunicationUpdate,
  type DataRepository,
  type IngestCommunicationResult,
} from './data-repository';
import { getDemoStore, type DemoStore } from './demo/store';

function clone<T>(value: T): T {
  return structuredClone(value);
}

function nowISO(): string {
  return new Date().toISOString();
}

function findPermit(permitId: string | undefined) {
  return permitId ? permits.find((permit) => permit.id === permitId) : undefined;
}

function findPermitByCode(code: string | undefined) {
  return code ? permits.find((permit) => permit.code === code) : undefined;
}

function findAuthority(authorityId: string | undefined) {
  return authorityId
    ? authorities.find((authority) => authority.id === authorityId)
    : undefined;
}

/**
 * Implementación local de demostración.
 *
 * Las lecturas de catálogos vienen de `demo-data.ts`; las altas y ediciones
 * (reuniones, correos, auditoría) se guardan en el almacén JSON local para
 * que persistan entre rutas y reinicios. Devuelve copias para que ninguna
 * vista pueda mutar el estado compartido.
 */
export function createDemoRepository(
  store: DemoStore = getDemoStore(),
): DataRepository {
  async function listMeetings(): Promise<Meeting[]> {
    const data = await store.read();
    return clone(data.meetings);
  }

  async function createMeeting(input: MeetingInput): Promise<Meeting> {
    const permit = findPermit(input.permitId);
    const authority = findAuthority(input.authorityId);
    const timestamp = nowISO();

    const meeting: Meeting = {
      id: `meeting-${crypto.randomUUID()}`,
      title: input.title,
      authorityId: input.authorityId,
      authorityName: authority?.name,
      permitId: input.permitId,
      permitCode: permit?.code,
      description: input.description,
      location: input.location,
      participants: input.participants,
      startsAt: input.startsAt,
      endsAt: input.endsAt,
      notes: input.notes,
      status: input.status,
      createdAt: timestamp,
      updatedAt: timestamp,
    };

    return store.update((data) => {
      data.meetings.push(meeting);
      return clone(meeting);
    });
  }

  async function updateMeeting(
    id: string,
    input: MeetingInput,
  ): Promise<Meeting> {
    const permit = findPermit(input.permitId);
    const authority = findAuthority(input.authorityId);

    return store.update((data) => {
      const current = data.meetings.find((meeting) => meeting.id === id);

      if (!current) {
        throw new RepositoryNotFoundError('la reunión', id);
      }

      const updated: Meeting = {
        ...current,
        title: input.title,
        authorityId: input.authorityId,
        authorityName: authority?.name,
        permitId: input.permitId,
        permitCode: permit?.code,
        description: input.description,
        location: input.location,
        participants: input.participants,
        startsAt: input.startsAt,
        endsAt: input.endsAt,
        notes: input.notes,
        status: input.status,
        updatedAt: nowISO(),
      };

      const index = data.meetings.findIndex((meeting) => meeting.id === id);
      data.meetings[index] = updated;
      return clone(updated);
    });
  }

  async function setMeetingStatus(
    id: string,
    status: MeetingStatus,
  ): Promise<Meeting> {
    return store.update((data) => {
      const current = data.meetings.find((meeting) => meeting.id === id);

      if (!current) {
        throw new RepositoryNotFoundError('la reunión', id);
      }

      current.status = status;
      current.updatedAt = nowISO();
      return clone(current);
    });
  }

  async function ingestCommunication(
    input: Parameters<DataRepository['ingestCommunication']>[0],
  ): Promise<IngestCommunicationResult> {
    return store.update((data) => {
      const existing = data.communications.find(
        (communication) =>
          communication.externalRef === input.externalRef,
      );

      if (existing) {
        return { created: false, communication: clone(existing) };
      }

      const permit = findPermitByCode(input.permitCode);
      const authority = findAuthority(input.authorityId);
      const receivedAt = input.receivedAt ?? nowISO();
      const summary = (input.body ?? input.subject).slice(0, 140);

      const communication: Communication = {
        id: `comm-${crypto.randomUUID()}`,
        permitCode: permit?.code ?? 'Sin expediente',
        permitId: permit?.id,
        subject: input.subject,
        channel: 'Correo',
        direction: 'Entrante',
        dateISO: receivedAt.slice(0, 10),
        status: 'Pendiente de aprobación',
        summary,
        author: input.fromName,
        body: input.body,
        externalRef: input.externalRef,
        approvedByHuman: false,
        reviewStatus: 'Pendiente',
        fromName: input.fromName,
        fromEmail: input.fromEmail,
        receivedAt,
        webLink: input.webLink,
        gmailThreadId: input.gmailThreadId,
        mailboxId: input.mailboxId ?? 'personal',
        authorityId: authority?.id,
        authorityName: authority?.name,
        classification: input.classification,
        extractedDeadlineISO: input.extractedDeadlineISO,
        extractedDeadlineReason: input.extractedDeadlineReason,
        createdTaskId: input.createdTaskId,
      };

      data.communications.unshift(communication);
      return { created: true, communication: clone(communication) };
    });
  }

  async function createDraftCommunication(
    input: DraftCommunicationInput,
  ): Promise<Communication> {
    return store.update((data) => {
      const code = input.permitCode?.trim();
      const permit = code ? findPermitByCode(code) : undefined;

      if (code && !permit) {
        throw new RepositoryNotFoundError('el expediente', code);
      }

      const timestamp = nowISO();
      const communication: Communication = {
        id: `comm-${crypto.randomUUID()}`,
        permitCode: permit?.code ?? 'Sin expediente',
        permitId: permit?.id,
        subject: input.subject.trim(),
        channel: input.channel ?? 'Correo',
        direction: 'Borrador',
        dateISO: timestamp.slice(0, 10),
        status: 'Borrador',
        summary: input.body.trim().slice(0, 140),
        author: 'Equipo de permisos (demo)',
        body: input.body.trim(),
        approvedByHuman: false,
        reviewStatus: 'Pendiente',
        classification: 'Comunicación',
        mailboxId: input.mailboxId ?? 'personal',
      };

      data.communications.unshift(communication);
      return clone(communication);
    });
  }

  async function updateCommunication(
    id: string,
    update: CommunicationUpdate,
  ): Promise<Communication> {
    return store.update((data) => {
      const current = data.communications.find(
        (communication) => communication.id === id,
      );

      if (!current) {
        throw new RepositoryNotFoundError('la comunicación', id);
      }

      if (update.permitCode !== undefined) {
        const code = update.permitCode?.trim();

        if (!code) {
          current.permitCode = 'Sin expediente';
          current.permitId = undefined;
        } else {
          const permit = findPermitByCode(code);

          if (!permit) {
            throw new RepositoryNotFoundError('el expediente', code);
          }

          current.permitCode = permit.code;
          current.permitId = permit.id;
        }
      }

      if (update.reviewStatus !== undefined) {
        current.reviewStatus = update.reviewStatus;
        current.reviewedAt =
          update.reviewStatus === 'Revisada' ? nowISO() : undefined;
      }

      if (update.classification !== undefined) {
        current.classification = update.classification;
      }

      if (update.approvedByHuman !== undefined) {
        current.approvedByHuman = update.approvedByHuman;
        current.status = update.approvedByHuman ? 'Registrada' : 'Borrador';
        if (update.approvedByHuman) {
          current.reviewStatus = 'Revisada';
          current.reviewedAt = current.reviewedAt ?? nowISO();
        }
      }

      if (update.subject !== undefined) {
        current.subject = update.subject.trim();
      }

      if (update.body !== undefined) {
        current.body = update.body;
        current.summary = update.body.slice(0, 140);
      }

      if (update.createdTaskId !== undefined) {
        current.createdTaskId = update.createdTaskId;
      }

      return clone(current);
    });
  }

  async function listTasks(): Promise<Task[]> {
    const data = await store.read();
    return clone(data.tasks);
  }

  async function createTask(input: TaskInput): Promise<Task> {
    const permit = input.permitId
      ? findPermit(input.permitId)
      : findPermitByCode(input.permitCode);

    const dueISO = input.dueAt ? input.dueAt.slice(0, 10) : '';
    const task: Task = {
      id: `task-${crypto.randomUUID()}`,
      title: input.title,
      code: permit?.code ?? input.permitCode ?? 'Sin expediente',
      date: dueISO ? formatShortDate(dueISO) : 'Sin fecha',
      dateISO: dueISO,
      priority: input.priority,
      status: input.status ?? 'Pendiente',
      permitId: permit?.id,
      assignedAgent: input.assignedAgent,
      dueAt: input.dueAt,
      requiresHumanApproval: input.requiresHumanApproval ?? false,
    };

    return store.update((data) => {
      data.tasks.unshift(task);
      return clone(task);
    });
  }

  async function updateTaskStatus(
    id: string,
    status: TaskStatus,
  ): Promise<Task> {
    return store.update((data) => {
      const current = data.tasks.find((task) => task.id === id);

      if (!current) {
        throw new RepositoryNotFoundError('la tarea', id);
      }

      current.status = status;
      return clone(current);
    });
  }

  return {
    async listRaceEditions() {
      return clone(raceEditions);
    },
    async listAuthorities() {
      return clone(authorities);
    },
    async listPermits() {
      return clone(permits);
    },
    async getPermit(code) {
      const permit = permits.find((item) => item.code === code);
      return permit ? clone(permit) : null;
    },
    listTasks,
    createTask,
    updateTaskStatus,
    async listDocuments() {
      return clone(documents);
    },
    async listCommunications() {
      const data = await store.read();
      return clone(data.communications);
    },
    async listMessageTemplates() {
      return clone(messageTemplates);
    },
    async listAuditEvents() {
      const data = await store.read();
      return clone(data.auditEvents);
    },
    async listIntegrations() {
      return clone(integrations);
    },
    async listAutomations() {
      return clone(automations);
    },
    listMeetings,
    createMeeting,
    updateMeeting,
    setMeetingStatus,
    ingestCommunication,
    createDraftCommunication,
    updateCommunication,
    async recordAuditEvent(input) {
      const event: AuditEvent = {
        id: `aud-${crypto.randomUUID()}`,
        occurredAt: nowISO(),
        actor: input.actor,
        action: input.action,
        entity: input.entityType,
        entityCode: input.entityCode,
        detail: input.detail,
        category: input.category,
        entityType: input.entityType,
        entityId: input.entityId,
      };

      return store.update((data) => {
        data.auditEvents.unshift(event);
        return clone(event);
      });
    },
  };
}
