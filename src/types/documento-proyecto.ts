/**
 * Documentos de la carrera (análisis, estrategia, decisiones).
 * Son archivos versionados en `content/documentacion/`, no datos de expedientes:
 * no pasan por `DataRepository` ni por Supabase.
 */
export interface ProjectDocument {
  /** Nombre del archivo sin `.md`. Se usa en la URL. */
  slug: string;
  /** Primer encabezado `# ` del archivo, o el slug si no tiene. */
  title: string;
  fileName: string;
}

/** Archivo descargable de la carpeta (Word, PDF…). */
export interface ProjectAttachment {
  fileName: string;
  sizeBytes: number;
  contentType: string;
}

export interface ProjectDocumentContent {
  document: ProjectDocument;
  /** Markdown sin el encabezado principal, que la página muestra aparte. */
  markdown: string;
}
