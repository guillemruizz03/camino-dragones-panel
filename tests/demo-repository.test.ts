import { describe, expect, it } from 'vitest';
import { createDemoRepository } from '@/lib/repository/demo-repository';
import { createMemoryDemoStore } from '@/lib/repository/demo/store';

function createRepository() {
  return createDemoRepository(createMemoryDemoStore());
}

describe('repositorio demo', () => {
  it('mantiene los expedientes ficticios y sus relaciones', async () => {
    const repository = createRepository();
    const permits = await repository.listPermits();

    expect(permits.map((permit) => permit.code).sort()).toEqual([
      'DEMO-2027-001',
      'DEMO-2027-002',
      'DEMO-2027-003',
    ]);
    expect(permits[0].authority).toBeTruthy();
    expect(permits[0].progress).toBeTypeOf('number');
  });

  it('devuelve un expediente por código y null si no existe', async () => {
    const repository = createRepository();

    await expect(repository.getPermit('DEMO-2027-002')).resolves.toMatchObject({
      code: 'DEMO-2027-002',
    });
    await expect(repository.getPermit('NO-EXISTE')).resolves.toBeNull();
  });

  it('expone ediciones y organismos ficticios', async () => {
    const repository = createRepository();
    const editions = await repository.listRaceEditions();
    const authorities = await repository.listAuthorities();

    expect(editions.length).toBeGreaterThan(0);
    expect(authorities.length).toBeGreaterThan(0);
    expect(editions[0].year).not.toBeNull();
  });

  it('entrega copias para que la vista no muta los datos originales', async () => {
    const repository = createRepository();
    const first = await repository.listPermits();
    const originalLength = first.length;

    first.length = 0;
    first.push({
      ...first[0],
      id: 'mutado',
      code: 'MUTADO',
      title: 'Mutado',
      status: 'Mutado',
      deadline: '',
      deadlineISO: '',
      type: '',
      summary: '',
      updatedAt: '',
    });

    const second = await repository.listPermits();
    expect(second).toHaveLength(originalLength);
    expect(second.some((permit) => permit.code === 'MUTADO')).toBe(false);
  });

  it('sirve documentos, tareas, comunicaciones y auditoría', async () => {
    const repository = createRepository();
    const [documents, tasks, communications, audit] = await Promise.all([
      repository.listDocuments(),
      repository.listTasks(),
      repository.listCommunications(),
      repository.listAuditEvents(),
    ]);

    expect(documents.length).toBeGreaterThan(0);
    expect(tasks.length).toBeGreaterThan(0);
    expect(communications.length).toBeGreaterThan(0);
    expect(audit.length).toBeGreaterThan(0);
  });

  it('no inventa plantillas, integraciones ni automatizaciones reales', async () => {
    const repository = createRepository();

    // Existen solo en modo demo; en Supabase el adaptador devuelve [].
    expect(Array.isArray(await repository.listMessageTemplates())).toBe(true);
    expect(Array.isArray(await repository.listIntegrations())).toBe(true);
    expect(Array.isArray(await repository.listAutomations())).toBe(true);
  });
});
