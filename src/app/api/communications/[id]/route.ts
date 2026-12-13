import { NextResponse } from 'next/server';
import { updateCommunication } from '@/services/comunicaciones';
import { InboundValidationError } from '@/lib/validation/inbound';
import {
  RepositoryNotFoundError,
  RepositoryWriteUnavailableError,
} from '@/lib/repository/data-repository';

export const dynamic = 'force-dynamic';

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;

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
    const communication = await updateCommunication(id, body);
    return NextResponse.json({ communication });
  } catch (error) {
    if (error instanceof InboundValidationError) {
      return NextResponse.json(
        { error: error.message, issues: error.issues },
        { status: 400 },
      );
    }

    if (error instanceof RepositoryNotFoundError) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }

    if (error instanceof RepositoryWriteUnavailableError) {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }

    return NextResponse.json(
      { error: 'No se pudo actualizar la comunicación.' },
      { status: 500 },
    );
  }
}
