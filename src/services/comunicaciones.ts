import 'server-only';
import type {
  Communication,
  CommunicationRow,
  MessageTemplate,
  Task,
} from '@/types';
import { getRepository } from '@/lib/repository';
import { analyzeInboundCommunication } from '@/lib/inbound/analyzer';
import {
  parseCommunicationUpdate,
  parseDraftCommunication,
  parseInboundCommunication,
} from '@/lib/validation/inbound';

const ACTOR = 'Sistema de correo';
const TEAM_ACTOR = 'Equipo de permisos';

export interface CommunicationStats {
  total: number;
  pending: number;
  reviewed: number;
  imported: number;
}

export async function getCommunications(): Promise<CommunicationRow[]> {
  const repository = getRepository();
  const [communications, permits, authorities] = await Promise.all([
    repository.listCommunications(),
    repository.listPermits(),
    repository.listAuthorities(),
  ]);

  const titles = new Map(permits.map((permit) => [permit.code, permit.title]));
  const authorityNames = new Map(
    authorities.map((authority) => [authority.id, authority.name]),
  );

  return communications
    .map((communication) => ({
      communication: {
        ...communication,
        authorityName:
          communication.authorityName ??
          (communication.authorityId
            ? authorityNames.get(communication.authorityId)
            : undefined),
      },
      permitTitle:
        titles.get(communication.permitCode) ?? 'Sin expediente asignado',
    }))
    .sort((a, b) =>
      (b.communication.receivedAt ?? b.communication.dateISO).localeCompare(
        a.communication.receivedAt ?? a.communication.dateISO,
      ),
    );
}

export function getCommunicationStats(
  communications: Communication[],
): CommunicationStats {
  return {
    total: communications.length,
    pending: communications.filter(
      (communication) => communication.reviewStatus === 'Pendiente',
    ).length,
    reviewed: communications.filter(
      (communication) => communication.reviewStatus === 'Revisada',
    ).length,
    imported: communications.filter((communication) =>
      Boolean(communication.externalRef),
    ).length,
  };
}

export async function getMessageTemplates(): Promise<MessageTemplate[]> {
  return getRepository().listMessageTemplates();
}

/**
 * Registra un correo normalizado por n8n, lo clasifica, intenta asociarlo a
 * un expediente existente y crea una tarea si detecta un plazo o requerimiento.
 */
export async function ingestInboundCommunication(raw: unknown) {
  const input = parseInboundCommunication(raw);
  // La conexión actual es la cuenta personal. El flujo corporativo enviará
  // mailboxId='corporate' cuando esa cuenta se autorice en n8n.
  const mailboxId = input.mailboxId ?? 'personal';
  const repository = getRepository();
  const [permits, authorities] = await Promise.all([
    repository.listPermits(),
    repository.listAuthorities(),
  ]);

  const analysis = analyzeInboundCommunication(input, permits, authorities);

  const result = await repository.ingestCommunication({
    ...input,
    mailboxId,
    permitCode: analysis.permit?.code ?? input.permitCode,
    authorityId: analysis.authority?.id ?? input.authorityId,
    classification: analysis.classification,
    extractedDeadlineISO: analysis.deadline?.deadlineISO,
    extractedDeadlineReason: analysis.deadline?.reason,
  });

  let createdTask: Task | undefined;
  let finalCommunication = result.communication;

  if (result.created) {
    const shouldCreateTask =
      Boolean(analysis.deadline) ||
      analysis.classification === 'Requerimiento' ||
      analysis.classification === 'Subsanación';

    if (shouldCreateTask) {
      const requiresHumanApproval =
        analysis.classification === 'Requerimiento' ||
        analysis.classification === 'Subsanación';

      createdTask = await repository.createTask({
        title: `[${analysis.classification}] ${input.subject}`.slice(0, 180),
        permitId: finalCommunication.permitId,
        permitCode:
          finalCommunication.permitCode !== 'Sin expediente'
            ? finalCommunication.permitCode
            : undefined,
        dueAt: analysis.deadline?.deadlineISO,
        priority: requiresHumanApproval ? 'Alta' : 'Media',
        status: 'Pendiente',
        assignedAgent: 'n8n_ingesta',
        requiresHumanApproval,
      });

      finalCommunication = await repository.updateCommunication(
        finalCommunication.id,
        { createdTaskId: createdTask.id },
      );

      await repository.recordAuditEvent({
        action: 'Tarea automática creada desde correo',
        entityType: 'Tarea',
        entityId: createdTask.id,
        entityCode: createdTask.code,
        actor: ACTOR,
        detail: `${createdTask.title}${
          analysis.deadline
            ? ` · plazo ${analysis.deadline.deadlineISO}`
            : ''
        }`,
        category: 'Expediente',
      });
    }

    const parts = [
      `[${analysis.classification}]`,
      `Correo de ${input.fromName ?? input.fromEmail ?? 'remitente no disponible'}`,
      input.subject,
    ];
    if (analysis.deadline) {
      parts.push(`Plazo: ${analysis.deadline.deadlineISO}`);
    }

    await repository.recordAuditEvent({
      action: 'Correo entrante registrado',
      entityType: 'Comunicación',
      entityId: finalCommunication.id,
      entityCode:
        finalCommunication.permitCode !== 'Sin expediente'
          ? finalCommunication.permitCode
          : undefined,
      actor: ACTOR,
      detail: parts.join(' · '),
      category: 'Comunicación',
    });
  }

  return {
    created: result.created,
    communication: finalCommunication,
    createdTask,
  };
}

/** Crea un borrador persistente para revisión humana (nunca envía). */
export async function createDraftCommunication(
  raw: unknown,
): Promise<Communication> {
  const input = parseDraftCommunication(raw);
  const repository = getRepository();
  const communication = await repository.createDraftCommunication(input);

  await repository.recordAuditEvent({
    action: 'Borrador preparado para revisión humana',
    entityType: 'Comunicación',
    entityId: communication.id,
    entityCode:
      communication.permitCode !== 'Sin expediente'
        ? communication.permitCode
        : undefined,
    actor: TEAM_ACTOR,
    detail: communication.subject,
    category: 'Comunicación',
  });

  return communication;
}

/** Marca una comunicación como revisada/pendiente, la asocia o aprueba borrador. */
export async function updateCommunication(
  id: string,
  raw: unknown,
): Promise<Communication> {
  const update = parseCommunicationUpdate(raw);
  const repository = getRepository();
  const communication = await repository.updateCommunication(id, update);
  const entityCode =
    communication.permitCode !== 'Sin expediente'
      ? communication.permitCode
      : undefined;

  if (update.permitCode !== undefined) {
    await repository.recordAuditEvent({
      action: 'Comunicación asociada a expediente',
      entityType: 'Comunicación',
      entityId: communication.id,
      entityCode,
      actor: TEAM_ACTOR,
      detail:
        communication.permitCode === 'Sin expediente'
          ? 'Se retira la asociación de la comunicación.'
          : `Se asocia la comunicación al expediente ${communication.permitCode}.`,
      category: 'Comunicación',
    });
  }

  if (update.classification !== undefined) {
    await repository.recordAuditEvent({
      action: 'Clasificación actualizada',
      entityType: 'Comunicación',
      entityId: communication.id,
      entityCode,
      actor: TEAM_ACTOR,
      detail: `${communication.subject} · ${update.classification}`,
      category: 'Comunicación',
    });
  }

  if (update.reviewStatus !== undefined) {
    await repository.recordAuditEvent({
      action:
        update.reviewStatus === 'Revisada'
          ? 'Comunicación revisada'
          : 'Comunicación marcada como pendiente',
      entityType: 'Comunicación',
      entityId: communication.id,
      entityCode,
      actor: TEAM_ACTOR,
      detail: communication.subject,
      category: 'Comunicación',
    });
  }

  if (update.approvedByHuman !== undefined) {
    await repository.recordAuditEvent({
      action: update.approvedByHuman
        ? 'Borrador aprobado por revisión humana'
        : 'Aprobación retirada del borrador',
      entityType: 'Comunicación',
      entityId: communication.id,
      entityCode,
      actor: TEAM_ACTOR,
      detail: communication.subject,
      category: 'Comunicación',
    });
  }

  return communication;
}
