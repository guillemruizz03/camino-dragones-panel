import type { Priority } from './common';

/** En la base de datos es texto libre (`demo_tasks.status`). */
export type TaskStatus = string;

export interface Task {
  id: string;
  title: string;
  code: string;
  /** Fecha legible que ya usaba el panel de demostración. */
  date: string;
  /** Misma fecha en formato ISO para el calendario y los cálculos. */
  dateISO: string;
  /**
   * Prioridad de la interfaz. No existe en `demo_tasks`; queda indefinida
   * cuando los datos vienen de Supabase.
   */
  priority?: Priority;
  status: TaskStatus;
  /** Referencia a `demo_permits.id`. */
  permitId?: string;
  assignedAgent?: string;
  dueAt?: string;
  requiresHumanApproval?: boolean;
}

/** Entrada para crear una tarea desde la ingesta o el panel. */
export interface TaskInput {
  title: string;
  permitId?: string;
  permitCode?: string;
  dueAt?: string;
  priority?: Priority;
  status?: TaskStatus;
  assignedAgent?: string;
  requiresHumanApproval?: boolean;
}
