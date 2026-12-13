import { NextResponse } from 'next/server';
import { createMeeting } from '@/services/reuniones';
import { MeetingValidationError } from '@/lib/validation/meeting';
import {
  RepositoryNotFoundError,
  RepositoryWriteUnavailableError,
} from '@/lib/repository/data-repository';

export const dynamic = 'force-dynamic';

function errorResponse(error: unknown) {
  if (error instanceof MeetingValidationError) {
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
    { error: 'No se pudo guardar la reunión.' },
    { status: 500 },
  );
}

export async function POST(request: Request) {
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
    const meeting = await createMeeting(body);
    return NextResponse.json({ meeting }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
