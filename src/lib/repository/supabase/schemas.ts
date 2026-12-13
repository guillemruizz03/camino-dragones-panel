import { z } from 'zod';
import type {
  AuditEventRow,
  AuthorityRow,
  CommunicationRow,
  DocumentRow,
  Json,
  PermitCodeRow,
  PermitRow,
  RaceEditionRow,
  TaskRow,
} from '@/types/database';

/**
 * Esquemas de validación de las siete tablas reales.
 *
 * Objetivo: que una fila inesperada falle con un error controlado en lugar de
 * producir un modelo de interfaz aparentemente correcto.
 *
 * Criterios:
 * - Las columnas se validan tal como se seleccionan; `.strict()` rechaza
 *   columnas desconocidas para detectar consultas y tipos desincronizados.
 * - La nulabilidad refleja la declaración conservadora de `src/types/database.ts`
 *   (no verificada todavía contra la base de datos).
 * - Las fechas se aceptan como `YYYY-MM-DD` o ISO 8601 completo, porque el
 *   tipo exacto de cada columna (`date` frente a `timestamptz`) no se ha
 *   confirmado.
 * - Los mensajes de error solo describen campo y tipo esperado. Nunca incluyen
 *   el valor recibido ni credenciales.
 */

const ISO_DATE_PREFIX = /^\d{4}-\d{2}-\d{2}/;

function isJsonValue(value: unknown, depth = 0): value is Json {
  if (depth > 20) return false;

  if (
    value === null ||
    typeof value === 'string' ||
    typeof value === 'boolean'
  ) {
    return true;
  }

  if (typeof value === 'number') {
    return Number.isFinite(value);
  }

  if (Array.isArray(value)) {
    return value.every((item) => isJsonValue(item, depth + 1));
  }

  if (typeof value === 'object') {
    return Object.values(value as Record<string, unknown>).every((item) =>
      isJsonValue(item, depth + 1),
    );
  }

  return false;
}

const idSchema = z.string().min(1, 'se esperaba un identificador no vacío');

const nullableText = z.string().nullable();

const dateSchema = z.string().refine(
  (value) =>
    ISO_DATE_PREFIX.test(value) && !Number.isNaN(Date.parse(value)),
  'se esperaba una fecha ISO válida',
);

const nullableDate = dateSchema.nullable();

const nullableBoolean = z.boolean().nullable();

const jsonSchema: z.ZodType<Json> = z.custom<Json>(isJsonValue, {
  message: 'se esperaba un valor JSON válido',
});

const nullableJson = jsonSchema.nullable();

export const raceEditionRowSchema: z.ZodType<RaceEditionRow> = z
  .object({
    id: idSchema,
    name: z.string(),
    year: z.number().int().nullable(),
    status: nullableText,
    notes: nullableText,
    created_at: dateSchema,
  })
  .strict();

export const authorityRowSchema: z.ZodType<AuthorityRow> = z
  .object({
    id: idSchema,
    name: z.string(),
    jurisdiction: nullableText,
    website_url: nullableText,
    notes: nullableText,
    created_at: dateSchema,
  })
  .strict();

export const permitRowSchema: z.ZodType<PermitRow> = z
  .object({
    id: idSchema,
    edition_id: nullableText,
    authority_id: nullableText,
    title: z.string(),
    reference_code: z.string().min(1, 'se esperaba una referencia no vacía'),
    status: nullableText,
    due_date: nullableDate,
    submitted_at: nullableDate,
    source_type: nullableText,
    source_ref: nullableText,
    notes: nullableText,
    created_at: dateSchema,
    updated_at: nullableDate,
  })
  .strict();

export const documentRowSchema: z.ZodType<DocumentRow> = z
  .object({
    id: idSchema,
    permit_id: nullableText,
    title: z.string(),
    document_type: nullableText,
    version_label: nullableText,
    source_type: nullableText,
    source_url: nullableText,
    verified: nullableBoolean,
    valid_until: nullableDate,
    notes: nullableText,
    created_at: dateSchema,
  })
  .strict();

export const taskRowSchema: z.ZodType<TaskRow> = z
  .object({
    id: idSchema,
    permit_id: nullableText,
    title: z.string(),
    assigned_agent: nullableText,
    status: nullableText,
    due_at: nullableDate,
    requires_human_approval: nullableBoolean,
    created_at: dateSchema,
  })
  .strict();

export const communicationRowSchema: z.ZodType<CommunicationRow> = z
  .object({
    id: idSchema,
    permit_id: nullableText,
    channel: nullableText,
    direction: nullableText,
    subject: z.string(),
    body: nullableText,
    external_ref: nullableText,
    approved_by_human: nullableBoolean,
    created_at: dateSchema,
  })
  .strict();

export const auditEventRowSchema: z.ZodType<AuditEventRow> = z
  .object({
    id: idSchema,
    entity_type: nullableText,
    entity_id: nullableText,
    event_type: z.string(),
    actor: nullableText,
    details: nullableJson,
    created_at: dateSchema,
  })
  .strict();

/** Subconjunto usado para resolver el código de expediente de una relación. */
export const permitCodeRowSchema: z.ZodType<PermitCodeRow> = z
  .object({
    id: idSchema,
    reference_code: z.string().min(1, 'se esperaba una referencia no vacía'),
  })
  .strict();

/**
 * Error controlado de validación.
 * No incluye los datos de la fila ni información de conexión.
 */
export class RowValidationError extends Error {
  readonly table: string;
  readonly issues: string[];

  constructor(table: string, issues: string[]) {
    super(
      `Datos inválidos en ${table}: ${issues.join('; ')}. ` +
        'Revisa el esquema real y los tipos antes de continuar.',
    );
    this.name = 'RowValidationError';
    this.table = table;
    this.issues = issues;
  }
}

function formatIssues(error: z.ZodError): string[] {
  return error.issues.map((issue) => {
    const path = issue.path.join('.');
    return `${path || '(raíz)'}: ${issue.message}`;
  });
}

export function parseRow<T>(
  schema: z.ZodType<T>,
  row: unknown,
  table: string,
): T {
  const result = schema.safeParse(row);

  if (!result.success) {
    throw new RowValidationError(table, formatIssues(result.error));
  }

  return result.data;
}

export function parseRows<T>(
  schema: z.ZodType<T>,
  rows: unknown,
  table: string,
): T[] {
  if (!Array.isArray(rows)) {
    throw new RowValidationError(table, ['(raíz): se esperaba una lista de filas']);
  }

  const parsed: T[] = [];

  rows.forEach((row, index) => {
    const result = schema.safeParse(row);

    if (!result.success) {
      throw new RowValidationError(
        table,
        formatIssues(result.error).map((issue) => `fila ${index} · ${issue}`),
      );
    }

    parsed.push(result.data);
  });

  return parsed;
}
