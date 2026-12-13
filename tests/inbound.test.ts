import { describe, expect, it } from 'vitest';
import { createDemoRepository } from '@/lib/repository/demo-repository';
import { createMemoryDemoStore } from '@/lib/repository/demo/store';
import { RepositoryNotFoundError } from '@/lib/repository/data-repository';
import {
  InboundValidationError,
  parseCommunicationUpdate,
  parseInboundCommunication,
} from '@/lib/validation/inbound';

const inbound = {
  externalRef: 'gmail-message-001',
  subject: 'Solicitud de aclaración',
  body: 'Texto ficticio del correo entrante.',
  fromName: 'Organismo de prueba',
  fromEmail: 'organismo@example.test',
  receivedAt: '2026-12-14T09:30:00.000Z',
  webLink: 'https://mail.google.com/mail/u/0/#inbox/gmail-message-001',
  gmailThreadId: 'thread-001',
  permitCode: 'DEMO-2027-001',
};

function createRepository() {
  return createDemoRepository(createMemoryDemoStore());
}

describe('ingesta de correo', () => {
  it('crea una comunicación entrante pendiente de revisión', async () => {
    const repository = createRepository();
    const result = await repository.ingestCommunication(inbound);

    expect(result.created).toBe(true);
    expect(result.communication).toMatchObject({
      subject: inbound.subject,
      direction: 'Entrante',
      reviewStatus: 'Pendiente',
      externalRef: inbound.externalRef,
      permitCode: 'DEMO-2027-001',
      fromEmail: inbound.fromEmail,
      webLink: inbound.webLink,
    });
    expect(result.communication.body).toBe(inbound.body);
  });

  it('no duplica un correo con la misma referencia externa', async () => {
    const repository = createRepository();
    const first = await repository.ingestCommunication(inbound);
    const second = await repository.ingestCommunication({
      ...inbound,
      subject: 'Asunto distinto con el mismo id',
    });

    expect(first.created).toBe(true);
    expect(second.created).toBe(false);
    expect(second.communication.id).toBe(first.communication.id);
    expect(await repository.listCommunications()).toHaveLength(7);
  });

  it('permite revisar y asociar a un expediente real', async () => {
    const repository = createRepository();
    const created = await repository.ingestCommunication({
      ...inbound,
      permitCode: undefined,
    });

    const reviewed = await repository.updateCommunication(
      created.communication.id,
      { reviewStatus: 'Revisada', permitCode: 'DEMO-2027-002' },
    );

    expect(reviewed.reviewStatus).toBe('Revisada');
    expect(reviewed.reviewedAt).toBeTruthy();
    expect(reviewed.permitCode).toBe('DEMO-2027-002');
    expect(reviewed.permitId).toBe('permit-demo-002');
  });

  it('desasocia sin borrar la comunicación', async () => {
    const repository = createRepository();
    const created = await repository.ingestCommunication(inbound);

    const detached = await repository.updateCommunication(
      created.communication.id,
      { permitCode: null },
    );

    expect(detached.permitCode).toBe('Sin expediente');
    expect(detached.permitId).toBeUndefined();
  });

  it('no inventa un expediente inexistente', async () => {
    const repository = createRepository();
    const created = await repository.ingestCommunication(inbound);

    await expect(
      repository.updateCommunication(created.communication.id, {
        permitCode: 'NO-EXISTE',
      }),
    ).rejects.toBeInstanceOf(RepositoryNotFoundError);
  });

  it('valida la entrada y rechaza campos desconocidos', () => {
    expect(() =>
      parseInboundCommunication({ ...inbound, extra: 'x' }),
    ).toThrowError(InboundValidationError);

    expect(() =>
      parseInboundCommunication({ ...inbound, externalRef: '' }),
    ).toThrowError(InboundValidationError);

    expect(() =>
      parseInboundCommunication({ ...inbound, webLink: 'no-es-url' }),
    ).toThrowError(InboundValidationError);
  });

  it('valida la actualización de la bandeja', () => {
    expect(() => parseCommunicationUpdate({})).toThrowError(
      InboundValidationError,
    );
    expect(() =>
      parseCommunicationUpdate({ reviewStatus: 'Archivada' }),
    ).toThrowError(InboundValidationError);
    expect(
      parseCommunicationUpdate({ reviewStatus: 'Revisada' }),
    ).toEqual({ reviewStatus: 'Revisada' });
  });
});
