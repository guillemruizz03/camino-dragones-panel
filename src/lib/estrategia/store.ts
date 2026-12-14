import { promises as fs } from 'node:fs';
import path from 'node:path';
import type { EstrategiaPermisos } from '@/types';
import { estrategiaSchema } from '@/lib/validation/estrategia';

/**
 * Almacén del to-do de la estrategia 2027.
 *
 * Separado de `DataRepository` para no tocar su interfaz ni Supabase.
 * - Semilla versionada: `content/estrategia-2027.json` (no se modifica).
 * - Estado de trabajo: `.data/estrategia-2027.json` (ignorado por Git), o la
 *   ruta de `ESTRATEGIA_STORE_PATH`. Se crea al primer cambio.
 *
 * Una implementación con Supabase podrá cumplir la misma interfaz cuando se
 * apruebe su migración.
 */
export interface EstrategiaRepository {
  read(): Promise<EstrategiaPermisos>;
  /** Lee, muta y guarda de forma serializada. */
  update<T>(mutator: (data: EstrategiaPermisos) => T | Promise<T>): Promise<T>;
}

export function resolveEstrategiaSeedPath(): string {
  return path.join(process.cwd(), 'content', 'estrategia-2027.json');
}

export function resolveEstrategiaStorePath(): string {
  const configured = process.env.ESTRATEGIA_STORE_PATH?.trim();
  if (configured) {
    return path.isAbsolute(configured)
      ? configured
      : path.join(process.cwd(), configured);
  }
  return path.join(process.cwd(), '.data', 'estrategia-2027.json');
}

export function parseEstrategia(raw: string, origen: string): EstrategiaPermisos {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error(`${origen} está dañado: no es JSON válido.`);
  }

  const result = estrategiaSchema.safeParse(parsed);
  if (!result.success) {
    const issue = result.error.issues[0];
    throw new Error(
      `${origen} no tiene el formato esperado (${issue?.path.join('.') || 'raíz'}: ${issue?.message}).`,
    );
  }
  return result.data;
}

export function createFileEstrategiaRepository(
  storePath: string = resolveEstrategiaStorePath(),
  seedPath: string = resolveEstrategiaSeedPath(),
): EstrategiaRepository {
  let queue: Promise<unknown> = Promise.resolve();

  async function read(): Promise<EstrategiaPermisos> {
    try {
      return parseEstrategia(await fs.readFile(storePath, 'utf8'), storePath);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    }
    return parseEstrategia(await fs.readFile(seedPath, 'utf8'), seedPath);
  }

  async function persist(data: EstrategiaPermisos): Promise<void> {
    const validated = estrategiaSchema.parse(data);
    await fs.mkdir(path.dirname(storePath), { recursive: true });
    const temporary = `${storePath}.${process.pid}.${Date.now()}.tmp`;
    await fs.writeFile(temporary, `${JSON.stringify(validated, null, 2)}\n`, 'utf8');
    await fs.rename(temporary, storePath);
  }

  return {
    read,
    update<T>(mutator: (data: EstrategiaPermisos) => T | Promise<T>): Promise<T> {
      const run = queue.then(async () => {
        const data = await read();
        const result = await mutator(data);
        await persist(data);
        return result;
      });
      queue = run.catch(() => undefined);
      return run;
    },
  };
}

/** Almacén en memoria para pruebas. */
export function createMemoryEstrategiaRepository(
  initial: EstrategiaPermisos,
): EstrategiaRepository {
  let data = structuredClone(initial);
  return {
    async read() {
      return structuredClone(data);
    },
    async update<T>(mutator: (value: EstrategiaPermisos) => T | Promise<T>) {
      const draft = structuredClone(data);
      const result = await mutator(draft);
      data = estrategiaSchema.parse(draft);
      return result;
    },
  };
}

let singleton: EstrategiaRepository | null = null;

export function getEstrategiaRepository(): EstrategiaRepository {
  if (!singleton) singleton = createFileEstrategiaRepository();
  return singleton;
}
