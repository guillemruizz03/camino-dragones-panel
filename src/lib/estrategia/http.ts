import { NextResponse } from 'next/server';
import type { z } from 'zod';
import {
  EstrategiaNotFoundError,
  EstrategiaValidationError,
} from '@/lib/estrategia/logic';

/** Lee y valida el cuerpo JSON. Devuelve la respuesta de error si falla. */
export async function leerCuerpo<T extends z.ZodType>(
  request: Request,
  schema: T,
): Promise<{ data: z.infer<T> } | { error: NextResponse }> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return {
      error: NextResponse.json(
        { error: 'El cuerpo de la petición no es JSON válido.' },
        { status: 400 },
      ),
    };
  }

  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return {
      error: NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Datos no válidos.' },
        { status: 400 },
      ),
    };
  }
  return { data: parsed.data };
}

export function respuestaError(error: unknown, mensaje: string): NextResponse {
  if (error instanceof EstrategiaNotFoundError) {
    return NextResponse.json({ error: error.message }, { status: 404 });
  }
  if (error instanceof EstrategiaValidationError) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
  console.error(mensaje, error);
  return NextResponse.json({ error: mensaje }, { status: 500 });
}
