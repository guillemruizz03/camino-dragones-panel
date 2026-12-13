import { promises as fs } from 'node:fs';
import path from 'node:path';
import type { AuditEvent, Communication, Meeting, Task } from '@/types';
import {
  auditEvents as seedAuditEvents,
  calendarEvents as seedMeetings,
  communications as seedCommunications,
  tasks as seedTasks,
} from '@/lib/demo-data';

/**
 * Almacén del modo demo.
 *
 * Los datos semilla viven en `demo-data.ts`, pero las altas y ediciones
 * (reuniones, correos entrantes, tareas, auditoría) necesitan persistir entre
 * rutas y reinicios del servidor. Se guardan en un archivo JSON local.
 *
 * En producción con `DATA_SOURCE=supabase` este almacén no se usa.
 */

export interface DemoStoreData {
  meetings: Meeting[];
  communications: Communication[];
  auditEvents: AuditEvent[];
  tasks: Task[];
}

export interface DemoStore {
  read(): Promise<DemoStoreData>;
  /**
   * Lee, muta y guarda de forma serializada. El mutador puede devolver un
   * valor que se propaga al llamador.
   */
  update<T>(mutator: (data: DemoStoreData) => T | Promise<T>): Promise<T>;
}

function seedData(): DemoStoreData {
  return structuredClone({
    meetings: seedMeetings,
    communications: seedCommunications,
    auditEvents: seedAuditEvents,
    tasks: seedTasks,
  });
}

function isStoreData(value: unknown): value is DemoStoreData {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<DemoStoreData>;
  return (
    Array.isArray(candidate.meetings) &&
    Array.isArray(candidate.communications) &&
    Array.isArray(candidate.auditEvents)
  );
}

function normalizeStoreData(parsed: DemoStoreData): DemoStoreData {
  if (!Array.isArray(parsed.tasks)) {
    parsed.tasks = structuredClone(seedTasks);
  }
  return parsed;
}

export function resolveDemoStorePath(): string {
  const configured = process.env.DEMO_STORE_PATH?.trim();
  if (configured) {
    return path.isAbsolute(configured)
      ? configured
      : path.join(process.cwd(), configured);
  }

  return path.join(process.cwd(), '.data', 'demo-store.json');
}

/**
 * Almacén en archivo. Las lecturas siempre van a disco para que las distintas
 * rutas de Next compartan el mismo estado. Las escrituras se serializan por
 * instancia y se hacen con archivo temporal + rename.
 */
export function createFileDemoStore(
  filePath: string = resolveDemoStorePath(),
): DemoStore {
  let queue: Promise<unknown> = Promise.resolve();

  async function read(): Promise<DemoStoreData> {
    try {
      const raw = await fs.readFile(filePath, 'utf8');
      const parsed: unknown = JSON.parse(raw);

      if (!isStoreData(parsed)) {
        throw new Error(
          `El almacén demo ${filePath} no tiene el formato esperado.`,
        );
      }

      return normalizeStoreData(parsed);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
        return seedData();
      }

      if (error instanceof SyntaxError) {
        throw new Error(
          `El almacén demo ${filePath} está dañado y no se puede leer.`,
        );
      }

      throw error;
    }
  }

  async function persist(data: DemoStoreData): Promise<void> {
    await fs.mkdir(path.dirname(filePath), { recursive: true });
    const temporary = `${filePath}.${process.pid}.${Date.now()}.tmp`;
    await fs.writeFile(temporary, JSON.stringify(data, null, 2), 'utf8');
    await fs.rename(temporary, filePath);
  }

  return {
    read,
    update<T>(mutator: (data: DemoStoreData) => T | Promise<T>): Promise<T> {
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

let singleton: DemoStore | null = null;

/**
 * Almacén compartido por todas las rutas del servidor de desarrollo.
 * Se crea una sola vez para serializar las escrituras del proceso.
 */
export function getDemoStore(): DemoStore {
  if (!singleton) {
    singleton = createFileDemoStore();
  }

  return singleton;
}

/** Almacén en memoria para pruebas y para escenarios sin disco. */
export function createMemoryDemoStore(
  initial?: Partial<DemoStoreData>,
): DemoStore {
  let data: DemoStoreData = {
    ...seedData(),
    ...(initial ? structuredClone(initial) : {}),
  };

  return {
    async read() {
      return structuredClone(data);
    },
    async update<T>(mutator: (data: DemoStoreData) => T | Promise<T>) {
      const result = await mutator(data);
      data = structuredClone(data);
      return result;
    },
  };
}
