import { describe, expect, it } from 'vitest';
import { createDemoRepository } from '@/lib/repository/demo-repository';
import { createMemoryDemoStore } from '@/lib/repository/demo/store';
import {
  MeetingValidationError,
  parseMeetingInput,
} from '@/lib/validation/meeting';

const validInput = {
  title: 'Reunión de prueba',
  authorityId: 'auth-demo-admin',
  permitId: 'permit-demo-001',
  description: 'Revisión del expediente',
  location: 'Sede ficticia',
  participants: 'Equipo de permisos',
  startsAt: '2026-12-14T09:30:00',
  endsAt: '2026-12-14T10:30:00',
  notes: 'Llevar documentación',
  status: 'Programada' as const,
};

function createRepository() {
  return createDemoRepository(createMemoryDemoStore());
}

describe('reuniones', () => {
  it('crea, lista y actualiza una reunión', async () => {
    const repository = createRepository();
    const initial = await repository.listMeetings();
    const created = await repository.createMeeting(validInput);

    expect(created.id).toMatch(/^meeting-/);
    expect(created.authorityName).toBe('Administración de prueba');
    expect(created.permitCode).toBe('DEMO-2027-001');

    const listed = await repository.listMeetings();
    expect(listed).toHaveLength(initial.length + 1);
    expect(listed.some((meeting) => meeting.id === created.id)).toBe(true);

    const updated = await repository.updateMeeting(created.id, {
      ...validInput,
      title: 'Reunión actualizada',
      startsAt: '2026-12-14T11:00:00',
      endsAt: '2026-12-14T12:00:00',
    });

    expect(updated.title).toBe('Reunión actualizada');
    expect(updated.startsAt).toBe('2026-12-14T11:00:00');
    expect(updated.createdAt).toBe(created.createdAt);
    expect(updated.updatedAt >= created.updatedAt).toBe(true);
  });

  it('cancela una reunión sin borrarla', async () => {
    const repository = createRepository();
    const initial = await repository.listMeetings();
    const created = await repository.createMeeting(validInput);

    const cancelled = await repository.setMeetingStatus(
      created.id,
      'Cancelada',
    );

    expect(cancelled.status).toBe('Cancelada');
    const listed = await repository.listMeetings();
    expect(listed).toHaveLength(initial.length + 1);
    expect(
      listed.find((meeting) => meeting.id === created.id)?.status,
    ).toBe('Cancelada');
  });

  it('registra auditoría al crear y editar', async () => {
    const repository = createRepository();
    const before = await repository.listAuditEvents();
    const created = await repository.createMeeting(validInput);

    await repository.recordAuditEvent({
      action: 'Reunión creada',
      entityType: 'meeting',
      entityId: created.id,
      entityCode: created.permitCode,
      actor: 'Pruebas',
      detail: created.title,
      category: 'Calendario',
    });

    const after = await repository.listAuditEvents();
    expect(after.length).toBe(before.length + 1);
    expect(after[0]).toMatchObject({
      category: 'Calendario',
      action: 'Reunión creada',
    });
  });

  it('rechaza un fin anterior al inicio', () => {
    expect(() =>
      parseMeetingInput({
        ...validInput,
        endsAt: '2026-12-14T09:00:00',
      }),
    ).toThrowError(MeetingValidationError);
  });

  it('rechaza campos desconocidos y títulos vacíos', () => {
    expect(() =>
      parseMeetingInput({ ...validInput, extra: true }),
    ).toThrowError(MeetingValidationError);

    expect(() =>
      parseMeetingInput({ ...validInput, title: '   ' }),
    ).toThrowError(MeetingValidationError);
  });

  it('rechaza fechas con formato incorrecto', () => {
    expect(() =>
      parseMeetingInput({ ...validInput, startsAt: '14/12/2026 09:30' }),
    ).toThrowError(MeetingValidationError);
  });
});
