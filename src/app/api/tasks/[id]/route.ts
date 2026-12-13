import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getRepository } from '@/lib/repository';
import { RepositoryNotFoundError } from '@/lib/repository/data-repository';

export const dynamic = 'force-dynamic';

const taskPatchSchema = z
  .object({
    status: z.enum(['Pendiente', 'En curso', 'Completada']),
  })
  .strict();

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

  const parsed = taskPatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Estado de tarea no válido.' },
      { status: 400 },
    );
  }

  try {
    const repository = getRepository();
    const task = await repository.updateTaskStatus(id, parsed.data.status);

    await repository.recordAuditEvent({
      action: 'Estado de tarea actualizado',
      entityType: 'Tarea',
      entityId: task.id,
      entityCode: task.code !== 'Sin expediente' ? task.code : undefined,
      actor: 'Equipo de permisos',
      detail: `${task.title} · estado ${task.status}`,
      category: 'Expediente',
    });

    return NextResponse.json({ task });
  } catch (error) {
    if (error instanceof RepositoryNotFoundError) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }

    return NextResponse.json(
      { error: 'No se pudo actualizar la tarea.' },
      { status: 500 },
    );
  }
}
