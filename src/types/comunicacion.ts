/** `demo_communications.channel` es texto libre. */
export type CommunicationChannel = string;

/** `demo_communications.direction` es texto libre. */
export type CommunicationDirection = string;

/**
 * Estado editorial de la comunicación.
 *
 * En Supabase no existe una columna de estado: `Registrada` y `Borrador` se
 * derivan de `approved_by_human`. `No disponible` aparece cuando ese campo es
 * `null`. Los demás valores existen solo en el modo demo.
 */
export type CommunicationStatus =
  | 'Borrador'
  | 'Pendiente de aprobación'
  | 'Registrada'
  | 'Respondida'
  | 'No disponible';

/** Estado de revisión en la bandeja de entrada. */
export type CommunicationReviewStatus = 'Pendiente' | 'Revisada';

/** Bandeja de correo a la que pertenece una comunicación entrante. */
export type MailboxId = 'personal' | 'corporate';

/** Clasificación administrativa del correo o comunicación. */
export type CommunicationClassification =
  | 'Requerimiento'
  | 'Autorización'
  | 'Solicitud'
  | 'Subsanación'
  | 'Comunicación';

export interface Communication {
  id: string;
  permitCode: string;
  subject: string;
  channel: CommunicationChannel;
  direction: CommunicationDirection;
  dateISO: string;
  status: CommunicationStatus;
  summary: string;
  /** Sin columna en `demo_communications`; indefinido en Supabase. */
  author?: string;
  /** Referencia a `demo_permits.id`. */
  permitId?: string;
  body?: string;
  externalRef?: string;
  approvedByHuman?: boolean;
  /** Presente en la bandeja de entrada y en los correos importados. */
  reviewStatus?: CommunicationReviewStatus;
  reviewedAt?: string;
  fromName?: string;
  fromEmail?: string;
  receivedAt?: string;
  webLink?: string;
  gmailThreadId?: string;
  mailboxId?: MailboxId;
  authorityId?: string;
  authorityName?: string;
  classification?: CommunicationClassification;
  extractedDeadlineISO?: string;
  extractedDeadlineReason?: string;
  createdTaskId?: string;
}

/** Datos normalizados que llegan desde n8n a partir de un correo. */
export interface InboundCommunicationInput {
  /** Identificador del mensaje en Gmail. Evita duplicados. */
  externalRef: string;
  subject: string;
  body?: string;
  fromName?: string;
  fromEmail?: string;
  receivedAt?: string;
  webLink?: string;
  gmailThreadId?: string;
  mailboxId?: MailboxId;
  authorityId?: string;
  /** Expediente ya identificado por n8n; opcional y nunca inventado. */
  permitCode?: string;
  classification?: CommunicationClassification;
  extractedDeadlineISO?: string;
  extractedDeadlineReason?: string;
  createdTaskId?: string;
}

/** Entrada para crear un borrador persistente para revisión humana. */
export interface DraftCommunicationInput {
  permitCode?: string;
  subject: string;
  body: string;
  channel?: CommunicationChannel;
  replyToId?: string;
  mailboxId?: MailboxId;
}

export interface MessageTemplate {
  id: string;
  name: string;
  subject: string;
  body: string;
  channel: CommunicationChannel;
  updatedAt: string;
}

export interface CommunicationRow {
  communication: Communication;
  permitTitle: string;
}
