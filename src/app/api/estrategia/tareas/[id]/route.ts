import { NextResponse } from 'next/server';
import { tareaPatchSchema } from '@/lib/validation/estrategia';
import { updateTareaEstrategia } from '@/services/estrategia';
import { leerCuerpo, respuestaError } from '@/lib/estrategia/http';

export const dynamic = 'force-dynamic';

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const cuerpo = await leerCuerpo(request, tareaPatchSchema);
  if ('error' in cuerpo) return cuerpo.error;

  try {
    return NextResponse.json({ vista: await updateTareaEstrategia(id, cuerpo.data) });
  } catch (error) {
    return respuestaError(error, 'No se pudo actualizar la tarea.');
  }
}
