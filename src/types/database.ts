/**
 * Tipos de fila del esquema real del proyecto `camino-permisos-dev`.
 *
 * Columnas confirmadas en information_schema (13 dic 2026).
 * La nulabilidad, los valores por defecto, las claves foráneas y los checks
 * NO se han verificado todavía. Por eso los campos de texto se declaran
 * conservadoramente como anulables salvo `id` y las columnas de fecha de alta.
 *
 * Estos tipos representan la base de datos. No son el modelo de la interfaz:
 * la conversión se hace en `src/lib/repository/supabase/mappers.ts`.
 */

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json }
  | Json[];

export interface RaceEditionRow {
  id: string;
  name: string;
  year: number | null;
  status: string | null;
  notes: string | null;
  created_at: string;
}

export interface AuthorityRow {
  id: string;
  name: string;
  jurisdiction: string | null;
  website_url: string | null;
  notes: string | null;
  created_at: string;
}

export interface PermitRow {
  id: string;
  edition_id: string | null;
  authority_id: string | null;
  title: string;
  reference_code: string;
  status: string | null;
  due_date: string | null;
  submitted_at: string | null;
  source_type: string | null;
  source_ref: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string | null;
}

export interface DocumentRow {
  id: string;
  permit_id: string | null;
  title: string;
  document_type: string | null;
  version_label: string | null;
  source_type: string | null;
  source_url: string | null;
  verified: boolean | null;
  valid_until: string | null;
  notes: string | null;
  created_at: string;
}

export interface TaskRow {
  id: string;
  permit_id: string | null;
  title: string;
  assigned_agent: string | null;
  status: string | null;
  due_at: string | null;
  requires_human_approval: boolean | null;
  created_at: string;
}

export interface CommunicationRow {
  id: string;
  permit_id: string | null;
  channel: string | null;
  direction: string | null;
  subject: string;
  body: string | null;
  external_ref: string | null;
  approved_by_human: boolean | null;
  created_at: string;
}

export interface AuditEventRow {
  id: string;
  entity_type: string | null;
  entity_id: string | null;
  event_type: string;
  actor: string | null;
  details: Json | null;
  created_at: string;
}

/**
 * Proyección mínima de `demo_permits` usada para resolver relaciones
 * (`id` → `reference_code`) sin joins incrustados.
 */
export interface PermitCodeRow {
  id: string;
  reference_code: string;
}
