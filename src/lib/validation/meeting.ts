import { z } from 'zod';
import type { MeetingInput, MeetingStatus } from '@/types';

/**
 * Validación de reuniones antes de persistirlas.
 *
 * - Rechaza campos desconocidos y textos desproporcionados.
 * - Exige una fecha y hora locales en formato `YYYY-MM-DDTHH:mm`.
 * - Comprueba que la reunión termine después de empezar.
 * - Los mensajes de error no incluyen los valores enviados.
 */

const localDateTimeSchema = z
  .string()
  .regex(
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?$/,
    'se esperaba una fecha y hora en formato ISO local',
  )
  .refine(
    (value) => !Number.isNaN(Date.parse(value)),
    'se esperaba una fecha y hora válidas',
  );

const optionalId = z.string().trim().min(1).max(200).optional();

export const MEETING_STATUSES: MeetingStatus[] = [
  'Programada',
  'Realizada',
  'Cancelada',
];

export const meetingInputSchema = z
  .object({
    title: z.string().trim().min(1, 'el título es obligatorio').max(200),
    authorityId: optionalId,
    permitId: optionalId,
    description: z.string().max(4000).default(''),
    location: z.string().max(500).default(''),
    participants: z.string().max(1000).default(''),
    startsAt: localDateTimeSchema,
    endsAt: localDateTimeSchema,
    notes: z.string().max(4000).default(''),
    status: z.enum(['Programada', 'Realizada', 'Cancelada']),
  })
  .strict()
  .refine(
    (value) => Date.parse(value.endsAt) > Date.parse(value.startsAt),
    {
      message: 'la hora de fin debe ser posterior a la hora de inicio',
      path: ['endsAt'],
    },
  );

export class MeetingValidationError extends Error {
  readonly issues: string[];

  constructor(issues: string[]) {
    super(`Reunión no válida: ${issues.join('; ')}.`);
    this.name = 'MeetingValidationError';
    this.issues = issues;
  }
}

function formatIssues(error: z.ZodError): string[] {
  return error.issues.map((issue) => {
    const path = issue.path.join('.');
    return `${path || '(raíz)'}: ${issue.message}`;
  });
}

/** Valida y normaliza una entrada de reunión. */
export function parseMeetingInput(input: unknown): MeetingInput {
  const result = meetingInputSchema.safeParse(input);

  if (!result.success) {
    throw new MeetingValidationError(formatIssues(result.error));
  }

  return result.data;
}
