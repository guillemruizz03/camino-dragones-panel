import 'server-only';
import type {
  ProjectAttachment,
  ProjectDocument,
  ProjectDocumentContent,
} from '@/types';
import {
  listProjectAttachments,
  listProjectDocuments,
  readProjectDocument,
  resolveProjectFile,
} from '@/lib/project-docs/reader';

/**
 * Documentos del proyecto (carpeta `content/documentacion/`).
 * Se leen del disco del servidor; no dependen de `DATA_SOURCE`.
 */
export async function getProjectDocuments(): Promise<{
  documents: ProjectDocument[];
  attachments: ProjectAttachment[];
}> {
  const [documents, attachments] = await Promise.all([
    listProjectDocuments(),
    listProjectAttachments(),
  ]);
  return { documents, attachments };
}

export function getProjectDocument(
  slug: string,
): Promise<ProjectDocumentContent | null> {
  return readProjectDocument(slug);
}

export function getProjectFile(fileName: string) {
  return resolveProjectFile(fileName);
}
