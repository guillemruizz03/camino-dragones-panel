import type {
  AuditEvent,
  AuditEventInput,
  Authority,
  Automation,
  Communication,
  CommunicationReviewStatus,
  InboundCommunicationInput,
  Integration,
  Meeting,
  MeetingInput,
  MeetingStatus,
  MessageTemplate,
  Permit,
  PermitDocument,
  RaceEdition,
  Task,
} from '@/types';

/** Actualización permitida de una comunicación desde la bandeja de entrada. */
export interface CommunicationUpdate {
  reviewStatus?: CommunicationReviewStatus;
  /** `null` desasocia el expediente; `undefined` no lo modifica. */
  permitCode?: string | null;
}

export interface IngestCommunicationResult {
  /** `false` cuando `externalRef` ya existía: no se ha duplicado el registro. */
  created: boolean;
  communication: Communication;
}

/**
 * Contrato único de acceso a datos.
 * Las páginas y servicios dependen de esta interfaz, no de una fuente concreta.
 *
 * El repositorio demo implementa lectura y escritura local. El repositorio
 * Supabase implementa solo lectura: las escrituras lanzan
 * `RepositoryWriteUnavailableError` hasta que se aprueben las migraciones y
 * la autenticación.
 */
export interface DataRepository {
  listRaceEditions(): Promise<RaceEdition[]>;
  listAuthorities(): Promise<Authority[]>;
  listPermits(): Promise<Permit[]>;
  getPermit(code: string): Promise<Permit | null>;
  listTasks(): Promise<Task[]>;
  listDocuments(): Promise<PermitDocument[]>;
  listCommunications(): Promise<Communication[]>;
  listMessageTemplates(): Promise<MessageTemplate[]>;
  listAuditEvents(): Promise<AuditEvent[]>;
  listIntegrations(): Promise<Integration[]>;
  listAutomations(): Promise<Automation[]>;

  listMeetings(): Promise<Meeting[]>;
  createMeeting(input: MeetingInput): Promise<Meeting>;
  updateMeeting(id: string, input: MeetingInput): Promise<Meeting>;
  setMeetingStatus(id: string, status: MeetingStatus): Promise<Meeting>;

  ingestCommunication(
    input: InboundCommunicationInput,
  ): Promise<IngestCommunicationResult>;
  updateCommunication(
    id: string,
    update: CommunicationUpdate,
  ): Promise<Communication>;

  recordAuditEvent(input: AuditEventInput): Promise<AuditEvent>;
}

export class RepositoryWriteUnavailableError extends Error {
  constructor(operation: string) {
    super(
      `La operación "${operation}" no está disponible con DATA_SOURCE=supabase. ` +
        'Las escrituras requieren aprobar antes las migraciones y la autenticación.',
    );
    this.name = 'RepositoryWriteUnavailableError';
  }
}

export class RepositoryNotFoundError extends Error {
  constructor(entity: string, id: string) {
    super(`No existe ${entity} con identificador "${id}".`);
    this.name = 'RepositoryNotFoundError';
  }
}
