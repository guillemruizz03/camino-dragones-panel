/**
 * Estado del expediente.
 *
 * En `demo_permits.status` es una columna de texto libre: los valores reales
 * no se han verificado todavía. Los valores conocidos del modo demo se
 * mantienen como referencia para la interfaz.
 */
export type PermitStatus = string;

/**
 * Tipo de origen del expediente.
 *
 * Corresponde a `demo_permits.source_type`, también texto libre.
 */
export type PermitType = string;

export interface Permit {
  /** Identificador interno. Corresponde a `demo_permits.id`. */
  id: string;
  code: string;
  title: string;
  /** Nombre del organismo resuelto desde `demo_authorities`. */
  authority?: string;
  /** Referencia a `demo_authorities.id`. */
  authorityId?: string;
  /** Referencia a `demo_race_editions.id`. */
  editionId?: string;
  /** Nombre de la edición resuelto desde `demo_race_editions`. */
  editionName?: string;
  status: PermitStatus;
  /** Fecha legible que ya usaba el panel de demostración. */
  deadline: string;
  /** Misma fecha en formato ISO para ordenar y calcular plazos. */
  deadlineISO: string;
  type: PermitType;
  /** Jurisdicción del organismo, cuando existe. */
  municipality?: string;
  /**
   * Campos sin columna en `demo_permits`. Quedan sin definir cuando los datos
   * vienen de Supabase y la interfaz muestra "No disponible".
   */
  owner?: string;
  progress?: number;
  summary: string;
  nextAction?: string;
  updatedAt: string;
}
