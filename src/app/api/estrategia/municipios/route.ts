import { NextResponse } from 'next/server';
import { municipioAltaSchema } from '@/lib/validation/estrategia';
import { createMunicipioEstrategia } from '@/services/estrategia';
import { leerCuerpo, respuestaError } from '@/lib/estrategia/http';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const cuerpo = await leerCuerpo(request, municipioAltaSchema);
  if ('error' in cuerpo) return cuerpo.error;

  try {
    return NextResponse.json(
      { vista: await createMunicipioEstrategia(cuerpo.data) },
      { status: 201 },
    );
  } catch (error) {
    return respuestaError(error, 'No se pudo dar de alta el municipio.');
  }
}
