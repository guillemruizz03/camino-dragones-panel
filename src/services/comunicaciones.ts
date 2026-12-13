import 'server-only';
import type {
  Communication,
  CommunicationRow,
  MessageTemplate,
} from '@/types';
import { getRepository } from '@/lib/repository';
import {
  parseCommunicationUpdate,
  parseInboundCommunication,
} from '@/lib/validation/inbound';

const ACTOR = 'Sistema de correo (demo)';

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
    imported: communications.filter(
      (communication) => Boolean(communication.externalRef),
    ).length,
  };
}

export async function getMessageTemplates(): Promise<MessageTemplate[]> {
  return getRepository().listMessageTemplates();
}

/**
 * Registra un correo normalizado por n8n.
 * La deduplicación se delega al repositorio mediante `externalRef`.
 */
export async function ingestInboundCommunication(raw: unknown) {
  const input = parseInboundCommunication(raw);
  const repository = getRepository();
  const result = await repository.ingestCommunication(input);

  if (result.created) {
    await repository.recordAuditEvent({
      action: 'Correo entrante registrado',
      entityType: 'Comunicación',
      entityId: result.communication.id,
      entityCode: result.communication.permitCode,
      actor: ACTOR,
      detail: `Correo de ${input.fromName ?? input.fromEmail ?? 'remitente no disponible'} · ${input.subject}`,
      category: 'Comunicación',
    });
  }

  return result;
}

/** Marca una comunicación como revisada o pendiente y la asocia a un expediente. */
export async function updateCommunication(
  id: string,
  raw: unknown,
): Promise<Communication> {
  const update = parseCommunicationUpdate(raw);
  const repository = getRepository();
  const communication = await repository.updateCommunication(id, update);

  if (update.permitCode !== undefined) {
    await repository.recordAuditEvent({
      action: 'Comunicación asociada a expediente',
      entityType: 'Comunicación',
      entityId: communication.id,
      entityCode: communication.permitCode,
      actor: ACTOR,
      detail:
        communication.permitCode === 'Sin expediente'
          ? 'Se retira la asociación de la comunicación.'
          : `Se asocia la comunicación al expediente ${communication.permitCode}.`,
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
      entityCode: communication.permitCode,
      actor: ACTOR,
      detail: communication.subject,
      category: 'Comunicación',
    });
  }

  return communication;
}
