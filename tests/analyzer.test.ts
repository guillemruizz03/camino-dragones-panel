import { describe, expect, it } from 'vitest';
import {
  analyzeInboundCommunication,
  classifyCommunication,
  extractDeadline,
} from '@/lib/inbound/analyzer';
import { authorities, permits } from '@/lib/demo-data';
import { createDemoRepository } from '@/lib/repository/demo-repository';
import { createMemoryDemoStore } from '@/lib/repository/demo/store';

describe('clasificación y análisis de correos entrantes', () => {
  it('clasifica requerimientos, subsanaciones, autorizaciones, solicitudes y comunicaciones', () => {
    expect(
      classifyCommunication(
        'Requerimiento de documentación adicional',
        'Le requerimos aportar memoria técnica antes del 20/12/2026.',
      ),
    ).toBe('Requerimiento');

    expect(
      classifyCommunication(
        'Notificación de subsanación',
        'Debe subsanar las deficiencias detectadas en la instancia.',
      ),
    ).toBe('Subsanación');

    expect(
      classifyCommunication(
        'Resolución favorable',
        'Se autoriza el uso de la vía pública solicitada.',
      ),
    ).toBe('Autorización');

    expect(
      classifyCommunication(
        'Acuse de recibo de solicitud',
        'Hemos registrado su petición inicial.',
      ),
    ).toBe('Solicitud');

    expect(
      classifyCommunication(
        'Recordatorio de reunión técnica',
        'Confirmamos asistencia para el próximo martes.',
      ),
    ).toBe('Comunicación');
  });

  it('extrae plazos explícitos en formato español, ISO y numérico', () => {
    expect(
      extractDeadline(
        'Requerimiento',
        'Deberán aportar la documentación antes del 22 de diciembre de 2026.',
        '2026-12-13',
      )?.deadlineISO,
    ).toBe('2026-12-22');

    expect(
      extractDeadline(
        'Aviso de plazo',
        'Fecha límite: 18/12/2026 para presentar alegaciones.',
        '2026-12-13',
      )?.deadlineISO,
    ).toBe('2026-12-18');

    expect(
      extractDeadline(
        'Plazo ISO',
        'Vencimiento fijado el 2026-12-29.',
        '2026-12-13',
      )?.deadlineISO,
    ).toBe('2026-12-29');

    expect(
      extractDeadline(
        'Confirmación de reunión técnica',
        'La reunión se celebrará el 18 de diciembre de 2026 a las 10:00 en la sede.',
        '2026-12-13',
      ),
    ).toBeUndefined();
  });

  it('no interpreta una fecha suelta como plazo', () => {
    expect(
      extractDeadline(
        'Confirmación de reunión técnica',
        'La reunión se celebrará el 18 de diciembre de 2026 a las 10:00 en la sede.',
        '2026-12-13',
      ),
    ).toBeUndefined();

    expect(
      extractDeadline(
        'Resolución',
        'Resolución de 1 de diciembre de 2026 por la que se aprueba el expediente.',
        '2026-12-13',
      ),
    ).toBeUndefined();
  });

  it('calcula plazos relativos en días naturales y hábiles', () => {
    // 2026-12-13 es domingo; +5 días hábiles => viernes 2026-12-18
    expect(
      extractDeadline(
        'Subsanación',
        'Dispone de un plazo de 5 días hábiles para completar el expediente.',
        '2026-12-13',
      )?.deadlineISO,
    ).toBe('2026-12-18');

    expect(
      extractDeadline(
        'Requerimiento',
        'Plazo máximo de 10 días naturales desde la recepción.',
        '2026-12-13',
      )?.deadlineISO,
    ).toBe('2026-12-23');
  });

  it('asocia automáticamente expediente y organismo existentes sin inventarlos', () => {
    const analysis = analyzeInboundCommunication(
      {
        externalRef: 'msg-ayto-1',
        subject: 'Requerimiento expediente DEMO-2027-003',
        body: 'El Ayuntamiento ficticio solicita aportar plano antes del 21 de diciembre de 2026.',
        fromName: 'Ayuntamiento ficticio',
        fromEmail: 'permisos@ayto.example.test',
        receivedAt: '2026-12-13T10:00:00Z',
      },
      permits,
      authorities,
    );

    expect(analysis.classification).toBe('Requerimiento');
    expect(analysis.permit?.code).toBe('DEMO-2027-003');
    expect(analysis.authority?.id).toBe('auth-demo-ayto');
    expect(analysis.deadline?.deadlineISO).toBe('2026-12-21');
  });

  it('persiste clasificación, plazo, tarea automática y borradores en el repositorio', async () => {
    const repository = createDemoRepository(createMemoryDemoStore());
    const result = await repository.ingestCommunication({
      externalRef: 'msg-test-task',
      subject: 'Requerimiento urgente',
      body: 'Aportar anexo antes del 19 de diciembre de 2026.',
      permitCode: 'DEMO-2027-001',
      classification: 'Requerimiento',
      extractedDeadlineISO: '2026-12-19',
      extractedDeadlineReason: 'Plazo detectado (19 de diciembre de 2026)',
    });

    expect(result.created).toBe(true);
    expect(result.communication.classification).toBe('Requerimiento');
    expect(result.communication.extractedDeadlineISO).toBe('2026-12-19');

    const task = await repository.createTask({
      title: '[Requerimiento] Requerimiento urgente',
      permitId: result.communication.permitId,
      permitCode: result.communication.permitCode,
      dueAt: '2026-12-19',
      priority: 'Alta',
      requiresHumanApproval: true,
    });
    expect(task.dateISO).toBe('2026-12-19');
    expect(task.requiresHumanApproval).toBe(true);

    const draft = await repository.createDraftCommunication({
      permitCode: 'DEMO-2027-001',
      subject: 'Re: Requerimiento urgente',
      body: 'Borrador preparado para revisión humana.',
    });
    expect(draft.direction).toBe('Borrador');
    expect(draft.approvedByHuman).toBe(false);

    const approved = await repository.updateCommunication(draft.id, {
      approvedByHuman: true,
    });
    expect(approved.approvedByHuman).toBe(true);
    expect(approved.reviewStatus).toBe('Revisada');
  });
});
