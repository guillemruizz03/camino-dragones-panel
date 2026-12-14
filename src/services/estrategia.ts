import 'server-only';
import type {
  EstrategiaVista,
  MunicipioAlta,
  MunicipioPatch,
  TareaPatch,
} from '@/types';
import {
  actualizarMunicipio,
  actualizarTarea,
  altaMunicipio,
  construirVista,
  quitarMunicipio,
} from '@/lib/estrategia/logic';
import { getEstrategiaRepository } from '@/lib/estrategia/store';
import { municipioAltaSchema } from '@/lib/validation/estrategia';

/**
 * To-do de la estrategia de permisos 2027. Estado en archivo local; no usa
 * `DataRepository` ni Supabase. Cada escritura devuelve la vista actualizada.
 */
export async function getEstrategia(): Promise<EstrategiaVista> {
  return construirVista(await getEstrategiaRepository().read());
}

export async function updateTareaEstrategia(
  id: string,
  patch: TareaPatch,
): Promise<EstrategiaVista> {
  return getEstrategiaRepository().update((data) => {
    actualizarTarea(data, id, patch);
    return construirVista(data);
  });
}

export async function createMunicipioEstrategia(
  alta: MunicipioAlta,
): Promise<EstrategiaVista> {
  const parsed = municipioAltaSchema.parse(alta);
  return getEstrategiaRepository().update((data) => {
    altaMunicipio(data, parsed);
    return construirVista(data);
  });
}

export async function updateMunicipioEstrategia(
  id: string,
  patch: MunicipioPatch,
): Promise<EstrategiaVista> {
  return getEstrategiaRepository().update((data) => {
    actualizarMunicipio(data, id, patch);
    return construirVista(data);
  });
}

export async function deleteMunicipioEstrategia(
  id: string,
): Promise<EstrategiaVista> {
  return getEstrategiaRepository().update((data) => {
    quitarMunicipio(data, id);
    return construirVista(data);
  });
}
