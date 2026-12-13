import { z } from 'zod';
import type { InboundCommunicationInput } from '@/types';

/**
 * Entrada normalizada que n8n envía al panel cuando llega un correo.
 *
 * El panel no confía en el origen: valida el cuerpo, exige una referencia
 * externa estable para evitar duplicados y no acepta campos desconocidos.
 */

const isoDateTimeSchema = z
  .string()
  .regex(
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})?$/,
    'se esperaba una fecha ISO',
  )
  .refine(
    (value) => !Number.isNaN(Date.parse(value)),
    'se esperaba una fecha válida',
  );

export const inboundCommunicationSchema = z
  .object({
    externalRef: z
      .string()
      .trim()
      .min(1, 'la referencia externa es obligatoria')
      .max(500),
    subject: z.string().trim().min(1, 'el asunto es obligatorio').max(500),
    body: z.string().max(200_000).optional(),
    fromName: z.string().trim().max(300).optional(),
    fromEmail: z.string().trim().max(320).optional(),
    receivedAt: isoDateTimeSchema.optional(),
    webLink: z.string().trim().url('se esperaba un enlace válido').optional(),
    gmailThreadId: z.string().trim().max(500).optional(),
    authorityId: z.string().trim().min(1).max(200).optional(),
    permitCode: z.string().trim().min(1).max(200).optional(),
  })
  .strict();

export const communicationUpdateSchema = z
  .object({
    reviewStatus: z.enum(['Pendiente', 'Revisada']).optional(),
    permitCode: z.string().trim().max(200).nullable().optional(),
  })
  .strict()
  .refine(
    (value) =>
      value.reviewStatus !== undefined || value.permitCode !== undefined,
    { message: 'no se ha indicado ningún cambio' },
  );

export class InboundValidationError extends Error {
  readonly issues: string[];

  constructor(issues: string[]) {
    super(`Correo entrante no válido: ${issues.join('; ')}.`);
    this.name = 'InboundValidationError';
    this.issues = issues;
  }
}

function formatIssues(error: z.ZodError): string[] {
  return error.issues.map((issue) => {
    const path = issue.path.join('.');
    return `${path || '(raíz)'}: ${issue.message}`;
  });
}

/** Valida el cuerpo recibido desde n8n. No registra ni devuelve el cuerpo. */
export function parseInboundCommunication(
  input: unknown,
): InboundCommunicationInput {
  const result = inboundCommunicationSchema.safeParse(input);

  if (!result.success) {
    throw new InboundValidationError(formatIssues(result.error));
  }

  return result.data;
}

/** Valida los cambios permitidos desde la bandeja de entrada. */
export function parseCommunicationUpdate(input: unknown): {
  reviewStatus?: 'Pendiente' | 'Revisada';
  permitCode?: string | null;
} {
  const result = communicationUpdateSchema.safeParse(input);

  if (!result.success) {
    throw new InboundValidationError(formatIssues(result.error));
  }

  return result.data;
}
