import { NextResponse } from 'next/server';
import type { MeetingStatus } from '@/types';
import { MEETING_STATUSES, MeetingValidationError } from '@/lib/validation/meeting';
import { setMeetingStatus, updateMeeting } from '@/services/reuniones';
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
    { error: 'No se pudo actualizar la reunión.' },
    { status: 500 },
  );
}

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
    if (
      body &&
      typeof body === 'object' &&
      'status' in body &&
      Object.keys(body).length === 1
    ) {
      const status = (body as { status: unknown }).status;

      if (
        typeof status !== 'string' ||
        !MEETING_STATUSES.includes(status as MeetingStatus)
      ) {
        return NextResponse.json(
          { error: 'Estado de reunión no válido.' },
          { status: 400 },
        );
      }

      const meeting = await setMeetingStatus(id, status as MeetingStatus);
      return NextResponse.json({ meeting });
    }

    const meeting = await updateMeeting(id, body);
    return NextResponse.json({ meeting });
  } catch (error) {
    return errorResponse(error);
  }
}
