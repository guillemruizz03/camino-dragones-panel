import {
  authorities,
  automations,
  documents,
  integrations,
  messageTemplates,
  permits,
  raceEditions,
  tasks,
} from '@/lib/demo-data';
import type {
  AuditEvent,
  Communication,
  Meeting,
  MeetingInput,
  MeetingStatus,
} from '@/types';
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
        authorityId: authority?.id,
        authorityName: authority?.name,
      };

      data.communications.unshift(communication);
      return { created: true, communication: clone(communication) };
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
    async listTasks() {
      return clone(tasks);
    },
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
