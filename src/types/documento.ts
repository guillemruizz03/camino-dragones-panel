/**
 * Estado documental.
 *
 * `Pendiente`, `Recibido`, `Validado` y `Rechazado` son valores editoriales
 * del modo demo. `No disponible` aparece cuando la base de datos no permite
 * derivar un estado (por ejemplo, `verified` es `null`).
 */
export type DocumentStatus =
  | 'Pendiente'
  | 'Recibido'
  | 'Validado'
  | 'Rechazado'
  | 'No disponible';

/**
 * Tipo documental. En `demo_documents.document_type` es texto libre, por lo
 * que no se restringe a una lista cerrada.
 */
export type DocumentCategory = string;

export interface PermitDocument {
  id: string;
  permitCode: string;
  name: string;
  category: DocumentCategory;
  status: DocumentStatus;
  updatedAt: string;
  /**
   * Campos sin columna en `demo_documents`. Quedan sin definir cuando los
   * datos vienen de Supabase y la interfaz muestra "No disponible".
   */
  required?: boolean;
  owner?: string;
  /** Referencia a `demo_permits.id`. */
  permitId?: string;
  documentType?: string;
  versionLabel?: string;
  sourceType?: string;
  sourceUrl?: string;
  verified?: boolean;
  validUntil?: string;
  notes?: string;
  createdAt?: string;
}

export interface DocumentRow {
  document: PermitDocument;
  permitTitle: string;
}
