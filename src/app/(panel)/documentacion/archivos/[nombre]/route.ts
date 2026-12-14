import { promises as fs } from 'node:fs';
import { NextResponse } from 'next/server';
import { getProjectFile } from '@/services/documentacion-proyecto';

export const dynamic = 'force-dynamic';

/**
 * Descarga de adjuntos de `content/documentacion/`. Solo sirve archivos que
 * existen en esa carpeta (se comparan con su listado, no se construyen rutas).
 */
export async function GET(
  _request: Request,
  context: { params: Promise<{ nombre: string }> },
) {
  const { nombre } = await context.params;
  let decoded = nombre;
  try {
    decoded = decodeURIComponent(nombre);
  } catch {
    // Se usa tal cual.
  }

  const file = (await getProjectFile(nombre)) ?? (await getProjectFile(decoded));
  if (!file) {
    return NextResponse.json({ error: 'Archivo no encontrado.' }, { status: 404 });
  }

  const data = await fs.readFile(file.filePath);
  const fileName = file.filePath.split(/[\\/]/).pop() ?? 'documento';

  return new NextResponse(new Uint8Array(data), {
    headers: {
      'Content-Type': file.contentType,
      'Content-Length': String(data.byteLength),
      'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(fileName)}`,
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'no-store',
    },
  });
}
