import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import seed from '../content/estrategia-2027.json';
import {
  EstrategiaNotFoundError,
  EstrategiaValidationError,
  actualizarMunicipio,
  actualizarTarea,
  altaMunicipio,
  construirVista,
  quitarMunicipio,
} from '@/lib/estrategia/logic';
import {
  createFileEstrategiaRepository,
  createMemoryEstrategiaRepository,
  parseEstrategia,
} from '@/lib/estrategia/store';
import {
  estrategiaSchema,
  municipioAltaSchema,
  municipioPatchSchema,
} from '@/lib/validation/estrategia';
import type { EstrategiaPermisos } from '@/types';

function estado(): EstrategiaPermisos {
  return estrategiaSchema.parse(structuredClone(seed));
}

const alta = (nombre: string, grupo: 'Nuevo 2027' | 'Repetido' | 'Solo 2026', tipo: 'Relevo' | 'Paso' | '' = '') =>
  municipioAltaSchema.parse({ nombre, grupo, tipo });

describe('estrategia 2027: archivo de partida', () => {
  it('cumple el formato y no trae municipios ni fechas', () => {
    const data = estado();
    expect(data.objetivoInstancias).toBe(46);
    expect(data.municipios).toEqual([]);
    expect(data.tareas).toHaveLength(12);
    expect(JSON.stringify(seed)).not.toMatch(/fecha|\d{4}-\d{2}-\d{2}/i);
  });

  it('agrupa las tareas por bloque en el orden del archivo', () => {
    const vista = construirVista(estado());
    expect(vista.bloques.map((bloque) => bloque.bloque)).toEqual([
      'Preparación',
      'Servei Català de Trànsit',
    ]);
    expect(vista.resumen).toMatchObject({
      instanciasPresentadas: 0,
      tareasHechas: 0,
      tareasTotal: 12,
      municipiosTotal: 0,
    });
  });
});

describe('estrategia 2027: reglas', () => {
  it('ordena nuevos, repetidos y solo 2026', () => {
    const data = estado();
    altaMunicipio(data, alta('Zeta', 'Solo 2026'));
    altaMunicipio(data, alta('Beta', 'Repetido'));
    altaMunicipio(data, alta('Alfa', 'Nuevo 2027'));
    altaMunicipio(data, alta('Ágora', 'Repetido'));

    expect(construirVista(data).municipios.map((municipio) => municipio.nombre)).toEqual([
      'Alfa',
      'Ágora',
      'Beta',
      'Zeta',
    ]);
  });

  it('cuenta instancias con justificante y excluye Solo 2026', () => {
    const data = estado();
    const nuevo = altaMunicipio(data, alta('Uno', 'Nuevo 2027'));
    const repetido = altaMunicipio(data, alta('Dos', 'Repetido'));
    altaMunicipio(data, alta('Tres', 'Solo 2026'));
    data.municipios[2].pasos.justificante = true;

    actualizarMunicipio(data, nuevo.id, { paso: { id: 'justificante', hecho: true } });
    actualizarMunicipio(data, repetido.id, { paso: { id: 'instancia', hecho: true } });

    const vista = construirVista(data);
    expect(vista.resumen.instanciasPresentadas).toBe(1);
    expect(vista.resumen.municipiosPorGrupo).toEqual({
      'Nuevo 2027': 1,
      Repetido: 1,
      'Solo 2026': 1,
    });
  });

  it('usa los pasos del grupo y marca la instancia de comunicación en municipios de paso', () => {
    const data = estado();
    altaMunicipio(data, alta('Paso', 'Nuevo 2027', 'Paso'));
    altaMunicipio(data, alta('Relevo', 'Repetido', 'Relevo'));
    const [paso, relevo] = construirVista(data).municipios;

    expect(paso.pasosVista).toHaveLength(8);
    expect(paso.pasosVista.find((item) => item.id === 'instancia')?.detalle).toMatch(/comunicación/);
    expect(relevo.pasosVista.map((item) => item.id)).toEqual([
      'expediente',
      'cambios',
      'instancia',
      'justificante',
      'resolucion',
    ]);
    expect(relevo.pasosVista.every((item) => item.detalle === undefined)).toBe(true);
  });

  it('rechaza pasos de otro grupo, nombres repetidos e identificadores inexistentes', () => {
    const data = estrategiaSchema.parse(structuredClone(seed));
    const municipio = altaMunicipio(data, alta('Girona', 'Solo 2026'));

    expect(() =>
      actualizarMunicipio(data, municipio.id, { paso: { id: 'sede', hecho: true } }),
    ).toThrow(EstrategiaValidationError);
    expect(() => altaMunicipio(data, alta(' girona ', 'Repetido'))).toThrow(EstrategiaValidationError);
    expect(() => actualizarTarea(data, 'no-existe', { estado: 'hecho' })).toThrow(EstrategiaNotFoundError);
    expect(() => quitarMunicipio(data, 'no-existe')).toThrow(EstrategiaNotFoundError);
  });

  it('actualiza tareas, datos y quita municipios', () => {
    const data = estado();
    actualizarTarea(data, 't1', { estado: 'hecho' });
    const municipio = altaMunicipio(data, alta('Uno', 'Repetido'));
    actualizarMunicipio(data, municipio.id, { tecnico: 'Técnico', registro: 'R-1' });

    expect(data.tareas[0].estado).toBe('hecho');
    expect(data.municipios[0]).toMatchObject({ tecnico: 'Técnico', registro: 'R-1' });
    quitarMunicipio(data, municipio.id);
    expect(data.municipios).toEqual([]);
  });

  it('valida las entradas de la API', () => {
    expect(municipioAltaSchema.safeParse({ nombre: '  ', grupo: 'Repetido' }).success).toBe(false);
    expect(municipioAltaSchema.safeParse({ nombre: 'X', grupo: 'Otro' }).success).toBe(false);
    expect(municipioPatchSchema.safeParse({ pasos: {} }).success).toBe(false);
    expect(municipioAltaSchema.parse({ nombre: 'X', grupo: 'Repetido' })).toMatchObject({
      tipo: '',
      provincia: '',
    });
  });
});

describe('estrategia 2027: almacenes', () => {
  it('no guarda nada si la mutación falla', async () => {
    const repository = createMemoryEstrategiaRepository(estado());
    await expect(
      repository.update((data) => actualizarTarea(data, 'no-existe', { estado: 'hecho' })),
    ).rejects.toThrow(EstrategiaNotFoundError);
    expect((await repository.read()).tareas.every((tarea) => tarea.estado === 'pendiente')).toBe(true);
  });

  it('lee la semilla, escribe en el archivo de trabajo y no toca la semilla', async () => {
    const dir = await mkdtemp(path.join(os.tmpdir(), 'estrategia-'));
    const seedPath = path.join(dir, 'seed.json');
    const storePath = path.join(dir, 'data', 'estado.json');
    const seedRaw = JSON.stringify(seed, null, 2);
    await writeFile(seedPath, seedRaw, 'utf8');

    const repository = createFileEstrategiaRepository(storePath, seedPath);
    await repository.update((data) => altaMunicipio(data, alta('Uno', 'Nuevo 2027')));

    expect(await readFile(seedPath, 'utf8')).toBe(seedRaw);
    const stored = parseEstrategia(await readFile(storePath, 'utf8'), storePath);
    expect(stored.municipios.map((municipio) => municipio.nombre)).toEqual(['Uno']);
    expect((await repository.read()).municipios).toHaveLength(1);
  });

  it('avisa si el archivo de trabajo está dañado', () => {
    expect(() => parseEstrategia('{', 'estado.json')).toThrow(/no es JSON válido/);
    expect(() => parseEstrategia('{"objetivoInstancias": 1}', 'estado.json')).toThrow(/formato esperado/);
  });
});
