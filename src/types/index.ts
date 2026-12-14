export type { Priority } from './common';
export type { Permit, PermitStatus, PermitType } from './expediente';
export type { RaceEdition } from './edicion';
export type { Authority } from './autoridad';
export type { Meeting, MeetingInput, MeetingStatus } from './reunion';
export type { Task, TaskInput, TaskStatus } from './tarea';
export type {
  DocumentCategory,
  DocumentRow,
  DocumentStatus,
  PermitDocument,
} from './documento';
export type {
  Communication,
  CommunicationChannel,
  CommunicationClassification,
  CommunicationDirection,
  CommunicationReviewStatus,
  CommunicationRow,
  CommunicationStatus,
  DraftCommunicationInput,
  InboundCommunicationInput,
  MailboxId,
  MessageTemplate,
} from './comunicacion';
export type {
  AuditCategory,
  AuditEvent,
  AuditEventInput,
} from './auditoria';
export type { CalendarEvent, CalendarEventKind } from './calendario';
export type { NotificationKind, PanelNotification } from './notificacion';
export type {
  Automation,
  AutomationStatus,
  Integration,
  IntegrationStatus,
} from './integracion';
export type {
  ProjectAttachment,
  ProjectDocument,
  ProjectDocumentContent,
} from './documento-proyecto';
export type {
  EstadoTarea,
  EstrategiaPermisos,
  EstrategiaVista,
  GrupoMunicipio,
  MunicipioAlta,
  MunicipioEstrategia,
  MunicipioPatch,
  MunicipioVista,
  PasoEstrategia,
  PasoMunicipioVista,
  Provincia,
  ResumenEstrategia,
  TareaEstrategia,
  TareaPatch,
  TipoMunicipio,
} from './estrategia';
