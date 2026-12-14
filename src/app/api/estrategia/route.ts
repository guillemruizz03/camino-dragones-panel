import { NextResponse } from 'next/server';
import { getEstrategia } from '@/services/estrategia';
import { respuestaError } from '@/lib/estrategia/http';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    return NextResponse.json({ vista: await getEstrategia() });
  } catch (error) {
    return respuestaError(error, 'No se pudo leer la estrategia.');
  }
}
