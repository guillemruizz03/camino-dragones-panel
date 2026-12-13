import { describe, expect, it } from 'vitest';
import {
  mapPermitCodes,
  toAuditEvent,
  toAuthority,
  toCommunication,
  toDocument,
  toPermit,
  toPermitCollection,
  toRaceEdition,
  toTask,
} from '@/lib/repository/supabase/mappers';
import { RowValidationError } from '@/lib/repository/supabase/schemas';
import {
  auditEventRows,
  authorityRows,
  communicationRows,
  documentRows,
  editionRows,
  permitCodeRows,
  permitRows,
  taskRows,
} from './fixtures/rows';

describe('ediciones y organismos', () => {
  it('convierte una edición con todos los campos', () => {
    const edition = toRaceEdition(editionRows[0]);

    expect(edition).toEqual({
      id: 'edition-2027',
      name: 'Edición de prueba 2027',
      year: 2027,
      status: 'Preparación',
      notes: 'Edición ficticia',
      createdAt: '2026-11-20T10:00:00+00:00',
    });
  });

  it('conserva nulos con valores de presentación explícitos', () => {
    const edition = toRaceEdition(editionRows[1]);

    expect(edition.year).toBeNull();
    expect(edition.status).toBe('No disponible');
    expect(edition.notes).toBe('');
  });

  it('convierte un organismo y deja vacía la jurisdicción ausente', () => {
    expect(toAuthority(authorityRows[0]).jurisdiction).toBe('Municipio ficticio');
    expect(toAuthority(authorityRows[1]).jurisdiction).toBe('');
    expect(toAuthority(authorityRows[1]).websiteUrl).toBe('');
  });
});

describe('expedientes', () => {
  it('convierte columnas reales al modelo de interfaz', () => {
    const permit = toPermit(
      permitRows[0],
      toAuthority(authorityRows[0]),
      toRaceEdition(editionRows[0]),
    );

    expect(permit.code).toBe('TEST-2027-001');
    expect(permit.deadlineISO).toBe('2027-03-15');
    expect(permit.type).toBe('Solicitud');
    expect(permit.status).toBe('En trámite');
    expect(permit.authority).toBe('Ayuntamiento ficticio');
    expect(permit.municipality).toBe('Municipio ficticio');
    expect(permit.editionName).toBe('Edición de prueba 2027');
    expect(permit.updatedAt).toBe('2026-12-01T09:30:00+00:00');
  });

  it('no inventa campos que no existen en demo_permits', () => {
    const permit = toPermit(permitRows[0]);

    expect(permit.owner).toBeUndefined();
    expect(permit.progress).toBeUndefined();
    expect(permit.nextAction).toBeUndefined();
  });

  it('mantiene sin definir las relaciones ausentes', () => {
    const permit = toPermit(permitRows[1]);

    expect(permit.authority).toBeUndefined();
    expect(permit.municipality).toBeUndefined();
    expect(permit.editionName).toBeUndefined();
    expect(permit.deadlineISO).toBe('');
    expect(permit.deadline).toBe('Sin fecha');
    expect(permit.type).toBe('No disponible');
    expect(permit.status).toBe('No disponible');
    expect(permit.updatedAt).toBe('2026-11-21T10:00:00+00:00');
  });

  it('resuelve ediciones, organismos y expedientes en una colección', () => {
    const permits = toPermitCollection(permitRows, authorityRows, editionRows);

    expect(permits).toHaveLength(2);
    expect(permits[0].authority).toBe('Ayuntamiento ficticio');
    expect(permits[0].editionName).toBe('Edición de prueba 2027');
    expect(permits[1].authority).toBeUndefined();
    expect(permits[1].editionName).toBeUndefined();
  });

  it('genera el mapa id → referencia', () => {
    const codes = mapPermitCodes(permitCodeRows);

    expect(codes.get('permit-0001')).toBe('TEST-2027-001');
    expect(codes.get('permit-0002')).toBe('TEST-2027-002');
    expect(codes.get('permit-inexistente')).toBeUndefined();
  });
});

describe('documentos', () => {
  it('deriva el estado solo de verified', () => {
    expect(toDocument(documentRows[0], 'TEST-2027-001').status).toBe('Validado');
    expect(toDocument(documentRows[1], 'TEST-2027-001').status).toBe(
      'Pendiente',
    );
    expect(toDocument(documentRows[2], 'TEST-2027-002').status).toBe(
      'No disponible',
    );
  });

  it('no inventa obligatoriedad ni responsable', () => {
    const document = toDocument(documentRows[0], 'TEST-2027-001');

    expect(document.required).toBeUndefined();
    expect(document.owner).toBeUndefined();
    expect(document.verified).toBe(true);
    expect(document.permitId).toBe('permit-0001');
  });

  it('resuelve el código de expediente y los huérfanos', () => {
    expect(toDocument(documentRows[0], 'TEST-2027-001').permitCode).toBe(
      'TEST-2027-001',
    );
    expect(toDocument(documentRows[3], undefined).permitCode).toBe(
      'Sin expediente',
    );
  });

  it('usa "No disponible" para el tipo documental nulo o vacío', () => {
    expect(toDocument(documentRows[1], undefined).category).toBe(
      'No disponible',
    );
    expect(toDocument(documentRows[2], undefined).category).toBe(
      'No disponible',
    );
  });
});

describe('tareas', () => {
  it('convierte fechas y conserva estados libres', () => {
    const task = toTask(taskRows[0], 'TEST-2027-001');

    expect(task.code).toBe('TEST-2027-001');
    expect(task.dateISO).toBe('2027-02-01');
    expect(task.status).toBe('Pendiente');
    expect(task.assignedAgent).toBe('agente-demo');
    expect(task.requiresHumanApproval).toBe(true);
    expect(task.priority).toBeUndefined();
  });

  it('admite tareas sin fecha ni expediente', () => {
    const task = toTask(taskRows[1], undefined);

    expect(task.dateISO).toBe('');
    expect(task.date).toBe('Sin fecha');
    expect(task.code).toBe('Sin expediente');
    expect(task.status).toBe('Estado desconocido');
    expect(task.dueAt).toBeUndefined();
  });
});

describe('comunicaciones', () => {
  it('deriva el estado de approved_by_human', () => {
    expect(toCommunication(communicationRows[0], 'TEST-2027-001').status).toBe(
      'Registrada',
    );
    expect(toCommunication(communicationRows[1], 'TEST-2027-001').status).toBe(
      'Borrador',
    );
    expect(toCommunication(communicationRows[2], 'TEST-2027-002').status).toBe(
      'No disponible',
    );
  });

  it('no inventa autor y recorta el resumen', () => {
    const communication = toCommunication(
      communicationRows[0],
      'TEST-2027-001',
    );

    expect(communication.author).toBeUndefined();
    expect(communication.summary).toHaveLength(140);
    expect(communication.approvedByHuman).toBe(true);
    expect(communication.externalRef).toBe('MSG-1');
  });

  it('usa "No disponible" en canal y dirección ausentes', () => {
    const communication = toCommunication(
      communicationRows[1],
      'TEST-2027-001',
    );

    expect(communication.channel).toBe('No disponible');
    expect(communication.direction).toBe('No disponible');
    expect(communication.summary).toBe('');
  });
});

describe('auditoría', () => {
  const codes = new Map([['permit-0001', 'TEST-2027-001']]);

  it('resuelve el código del expediente referenciado', () => {
    const event = toAuditEvent(auditEventRows[0], codes);

    expect(event.entity).toBe('demo_permits');
    expect(event.entityCode).toBe('TEST-2027-001');
    expect(event.category).toBe('Expediente');
    expect(event.detail).toContain('origen');
  });

  it('normaliza tipos de entidad en plural y mayúsculas', () => {
    const event = toAuditEvent(auditEventRows[1], codes);

    expect(event.category).toBe('Documento');
    expect(event.actor).toBe('No disponible');
    expect(event.detail).toBe('uno, dos');
  });

  it('trata nulos sin romper la conversión', () => {
    const event = toAuditEvent(auditEventRows[2], codes);

    expect(event.entity).toBe('Sistema');
    expect(event.category).toBe('Sistema');
    expect(event.detail).toBe('Sin detalle');
    expect(event.entityCode).toBeUndefined();
  });

  it('no resuelve códigos de expediente para entidades que no lo son', () => {
    const event = toAuditEvent(auditEventRows[1], codes);

    expect(event.entityCode).toBeUndefined();
  });
});

describe('filas inválidas', () => {
  it('rechaza un tipo inesperado con un error controlado', () => {
    expect(() =>
      toPermit({ ...permitRows[0], title: 42 }),
    ).toThrowError(RowValidationError);

    try {
      toPermit({ ...permitRows[0], title: 42 });
    } catch (error) {
      expect(error).toBeInstanceOf(RowValidationError);
      expect((error as RowValidationError).table).toBe('demo_permits');
      expect((error as RowValidationError).message).toContain('title');
      expect((error as RowValidationError).message).not.toContain('42');
    }
  });

  it('rechaza columnas desconocidas', () => {
    expect(() =>
      toPermit({ ...permitRows[0], columna_extra: 'x' }),
    ).toThrowError(/columna_extra|Unrecognized key/);
  });

  it('rechaza fechas imposibles', () => {
    expect(() =>
      toPermit({ ...permitRows[0], due_date: '2027-13-45' }),
    ).toThrowError(RowValidationError);
  });

  it('rechaza booleanos y años como texto', () => {
    expect(() =>
      toDocument({ ...documentRows[0], verified: 'true' }, undefined),
    ).toThrowError(RowValidationError);

    expect(() =>
      toRaceEdition({ ...editionRows[0], year: '2027' }),
    ).toThrowError(RowValidationError);
  });

  it('rechaza referencias vacías', () => {
    expect(() =>
      toPermit({ ...permitRows[0], reference_code: '' }),
    ).toThrowError(RowValidationError);
  });

  it('rechaza listas y detalles que no son JSON', () => {
    expect(() => toPermitCollection(null, [], [])).toThrowError(
      RowValidationError,
    );

    expect(() =>
      toAuditEvent({ ...auditEventRows[0], details: () => undefined }, new Map()),
    ).toThrowError(RowValidationError);
  });

  it('informa de la fila concreta en una colección', () => {
    try {
      toPermitCollection([permitRows[0], { id: 'roto' }], [], []);
      throw new Error('La validación debía fallar');
    } catch (error) {
      expect(error).toBeInstanceOf(RowValidationError);
      expect((error as RowValidationError).message).toContain('fila 1');
    }
  });
});
