import { timingSafeEqual } from 'node:crypto';
import { NextResponse } from 'next/server';
import { ingestInboundCommunication } from '@/services/comunicaciones';
import { InboundValidationError } from '@/lib/validation/inbound';
import {
  RepositoryWriteUnavailableError,
} from '@/lib/repository/data-repository';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

function sameToken(received: string, expected: string): boolean {
  const a = Buffer.from(received);
  const b = Buffer.from(expected);

  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

function readToken(request: Request): string {
  const authorization = request.headers.get('authorization') ?? '';

  if (authorization.toLowerCase().startsWith('bearer ')) {
    return authorization.slice(7).trim();
  }

  return (request.headers.get('x-webhook-token') ?? '').trim();
}

/**
 * Punto de entrada para n8n.
 *
 * - Requiere `INBOUND_WEBHOOK_TOKEN`; sin él responde 503.
 * - No registra el token ni el cuerpo del correo.
 * - Deduplica por `externalRef`.
 * - No envía correos ni ejecuta automatizaciones.
 */
export async function POST(request: Request) {
  const expected = process.env.INBOUND_WEBHOOK_TOKEN?.trim();

  if (!expected) {
    return NextResponse.json(
      {
        error:
          'La ingesta está desactivada: falta INBOUND_WEBHOOK_TOKEN en el servidor.',
      },
      { status: 503 },
    );
  }

  if (!sameToken(readToken(request), expected)) {
    return NextResponse.json({ error: 'No autorizado.' }, { status: 401 });
  }

  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: 'El cuerpo de la petición no es JSON válido.' },
      { status: 400 },
    );
  }

  try {
    const result = await ingestInboundCommunication(body);

    return NextResponse.json(
      {
        ok: true,
        created: result.created,
        duplicate: !result.created,
        id: result.communication.id,
        classification: result.communication.classification,
        permitCode: result.communication.permitCode,
        extractedDeadlineISO: result.communication.extractedDeadlineISO,
        createdTaskId: result.createdTask?.id,
      },
      { status: result.created ? 201 : 200 },
    );
  } catch (error) {
    if (error instanceof InboundValidationError) {
      return NextResponse.json(
        { error: error.message, issues: error.issues },
        { status: 400 },
      );
    }

    if (error instanceof RepositoryWriteUnavailableError) {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }

    console.error(
      '[inbound] error:',
      error instanceof Error ? error.message : 'unknown',
    );

    return NextResponse.json(
      { error: 'No se pudo registrar el correo entrante.' },
      { status: 500 },
    );
  }
}
