import 'server-only';
import type { DataRepository } from './data-repository';
import { createDemoRepository } from './demo-repository';
import { createSupabaseRepository } from './supabase-repository';

let repository: DataRepository | null = null;

/**
 * Selecciona la fuente de datos en servidor.
 * Por defecto y en este entorno: demo. Nunca se expone al navegador.
 */
export function getRepository(): DataRepository {
  if (repository) {
    return repository;
  }

  const source = process.env.DATA_SOURCE;

  if (!source) {
    throw new Error(
      'Falta DATA_SOURCE. Configura explícitamente "supabase" o "demo" en el servidor.',
    );
  }

  if (source === 'demo') {
    repository = createDemoRepository();
    return repository;
  }

  if (source === 'supabase') {
    repository = createSupabaseRepository();
    return repository;
  }

  throw new Error(
    `DATA_SOURCE no válido: "${source}". Valores admitidos: demo, supabase.`,
  );
}
