import type {
  EstrategiaPermisos,
  EstrategiaVista,
  GrupoMunicipio,
  MunicipioAlta,
  MunicipioEstrategia,
  MunicipioPatch,
  MunicipioVista,
  TareaEstrategia,
  TareaPatch,
} from '@/types';
import { GRUPOS_MUNICIPIO } from '@/lib/validation/estrategia';

/**
 * Reglas del to-do de la estrategia de permisos 2027.
 * Funciones puras: reciben el estado y lo devuelven modificado o resumido.
 */

export class EstrategiaNotFoundError extends Error {
  constructor(entity: string, id: string) {
    super(`No existe ${entity} con identificador "${id}".`);
    this.name = 'EstrategiaNotFoundError';
  }
}

export class EstrategiaValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'EstrategiaValidationError';
  }
}

/** Nuevos primero, luego repetidos y al final los que solo estaban en 2026. */
const PRIORIDAD: Record<GrupoMunicipio, number> = {
  'Nuevo 2027': 0,
  Repetido: 1,
  'Solo 2026': 2,
};

export function ordenarMunicipios<T extends Pick<MunicipioEstrategia, 'grupo' | 'nombre'>>(
  municipios: T[],
): T[] {
  return [...municipios].sort(
    (a, b) =>
      PRIORIDAD[a.grupo] - PRIORIDAD[b.grupo] ||
      a.nombre.localeCompare(b.nombre, 'es'),
  );
}

export function cuentaParaObjetivo(municipio: Pick<MunicipioEstrategia, 'grupo'>): boolean {
  return municipio.grupo !== 'Solo 2026';
}

export function instanciaPresentada(municipio: MunicipioEstrategia): boolean {
  return cuentaParaObjetivo(municipio) && municipio.pasos.justificante === true;
}

export function vistaMunicipio(
  estrategia: EstrategiaPermisos,
  municipio: MunicipioEstrategia,
): MunicipioVista {
  const pasosVista = estrategia.pasos[municipio.grupo].map((paso) => ({
    ...paso,
    hecho: municipio.pasos[paso.id] === true,
    detalle:
      paso.id === 'instancia' && municipio.tipo === 'Paso'
        ? 'Municipio de paso: es una instancia de comunicación.'
        : undefined,
  }));

  return {
    ...municipio,
    pasosVista,
    pasosHechos: pasosVista.filter((paso) => paso.hecho).length,
    cuentaParaObjetivo: cuentaParaObjetivo(municipio),
    instanciaPresentada: instanciaPresentada(municipio),
  };
}

export function construirVista(estrategia: EstrategiaPermisos): EstrategiaVista {
  const bloques: EstrategiaVista['bloques'] = [];
  for (const tarea of estrategia.tareas) {
    let bloque = bloques.find((item) => item.bloque === tarea.bloque);
    if (!bloque) {
      bloque = { bloque: tarea.bloque, tareas: [] };
      bloques.push(bloque);
    }
    bloque.tareas.push(tarea);
  }

  const municipiosPorGrupo = Object.fromEntries(
    GRUPOS_MUNICIPIO.map((grupo) => [
      grupo,
      estrategia.municipios.filter((municipio) => municipio.grupo === grupo).length,
    ]),
  ) as Record<GrupoMunicipio, number>;

  return {
    resumen: {
      objetivoInstancias: estrategia.objetivoInstancias,
      instanciasPresentadas: estrategia.municipios.filter(instanciaPresentada).length,
      tareasHechas: estrategia.tareas.filter((tarea) => tarea.estado === 'hecho').length,
      tareasTotal: estrategia.tareas.length,
      municipiosTotal: estrategia.municipios.length,
      municipiosPorGrupo,
      resolucionesRecibidas: estrategia.municipios.filter(
        (municipio) => municipio.pasos.resolucion === true,
      ).length,
    },
    bloques,
    municipios: ordenarMunicipios(estrategia.municipios).map((municipio) =>
      vistaMunicipio(estrategia, municipio),
    ),
  };
}

export function actualizarTarea(
  estrategia: EstrategiaPermisos,
  id: string,
  patch: TareaPatch,
): TareaEstrategia {
  const tarea = estrategia.tareas.find((item) => item.id === id);
  if (!tarea) throw new EstrategiaNotFoundError('la tarea', id);

  if (patch.estado !== undefined) tarea.estado = patch.estado;
  if (patch.nota !== undefined) tarea.nota = patch.nota;
  return tarea;
}

function siguienteIdMunicipio(estrategia: EstrategiaPermisos): string {
  const usados = new Set(estrategia.municipios.map((municipio) => municipio.id));
  let numero = estrategia.municipios.length + 1;
  while (usados.has(`m${numero}`)) numero += 1;
  return `m${numero}`;
}

function normalizarNombre(nombre: string): string {
  return nombre
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .trim()
    .toLowerCase();
}

export function altaMunicipio(
  estrategia: EstrategiaPermisos,
  alta: Required<MunicipioAlta>,
): MunicipioEstrategia {
  const nombre = alta.nombre.trim();
  if (!nombre) throw new EstrategiaValidationError('El nombre del municipio es obligatorio.');

  const repetido = estrategia.municipios.some(
    (municipio) => normalizarNombre(municipio.nombre) === normalizarNombre(nombre),
  );
  if (repetido) {
    throw new EstrategiaValidationError(`${nombre} ya está en la lista.`);
  }

  const municipio: MunicipioEstrategia = {
    id: siguienteIdMunicipio(estrategia),
    nombre,
    grupo: alta.grupo,
    tipo: alta.tipo,
    provincia: alta.provincia,
    expediente2026: '',
    tecnico: '',
    via: '',
    registro: '',
    notas: '',
    pasos: {},
  };
  estrategia.municipios.push(municipio);
  return municipio;
}

export function actualizarMunicipio(
  estrategia: EstrategiaPermisos,
  id: string,
  patch: MunicipioPatch,
): MunicipioEstrategia {
  const municipio = estrategia.municipios.find((item) => item.id === id);
  if (!municipio) throw new EstrategiaNotFoundError('el municipio', id);

  const { paso, nombre, ...campos } = patch;

  if (nombre !== undefined) {
    const repetido = estrategia.municipios.some(
      (item) => item.id !== id && normalizarNombre(item.nombre) === normalizarNombre(nombre),
    );
    if (repetido) throw new EstrategiaValidationError(`${nombre} ya está en la lista.`);
    municipio.nombre = nombre;
  }

  for (const [clave, valor] of Object.entries(campos)) {
    if (valor !== undefined) {
      (municipio as unknown as Record<string, unknown>)[clave] = valor;
    }
  }

  if (paso) {
    const existe = estrategia.pasos[municipio.grupo].some((item) => item.id === paso.id);
    if (!existe) {
      throw new EstrategiaValidationError(
        `El paso "${paso.id}" no existe para el grupo ${municipio.grupo}.`,
      );
    }
    municipio.pasos[paso.id] = paso.hecho;
  }

  return municipio;
}

export function quitarMunicipio(estrategia: EstrategiaPermisos, id: string): void {
  const indice = estrategia.municipios.findIndex((item) => item.id === id);
  if (indice === -1) throw new EstrategiaNotFoundError('el municipio', id);
  estrategia.municipios.splice(indice, 1);
}
