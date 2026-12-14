import { NextResponse } from 'next/server';
import { municipioPatchSchema } from '@/lib/validation/estrategia';
import {
  deleteMunicipioEstrategia,
  updateMunicipioEstrategia,
} from '@/services/estrategia';
import { leerCuerpo, respuestaError } from '@/lib/estrategia/http';

export const dynamic = 'force-dynamic';

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const cuerpo = await leerCuerpo(request, municipioPatchSchema);
  if ('error' in cuerpo) return cuerpo.error;

  try {
    return NextResponse.json({ vista: await updateMunicipioEstrategia(id, cuerpo.data) });
  } catch (error) {
    return respuestaError(error, 'No se pudo actualizar el municipio.');
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  try {
    return NextResponse.json({ vista: await deleteMunicipioEstrategia(id) });
  } catch (error) {
    return respuestaError(error, 'No se pudo quitar el municipio.');
  }
}
