import 'server-only';
import type {
  DocumentRow,
  DocumentStatus,
  Permit,
  PermitDocument,
} from '@/types';
import { getRepository } from '@/lib/repository';

export interface DocumentStats {
  total: number;
  pending: number;
  received: number;
  validated: number;
  rejected: number;
}

export interface DocumentChecklist {
  permit: Permit;
  total: number;
  /**
   * `null` cuando la fuente no declara obligatoriedad documental.
   * En ese caso la interfaz debe mostrar "No disponible" y no un 0 %.
   */
  required: number | null;
  validated: number;
  received: number;
  pending: number;
  completion: number | null;
  tracksRequirements: boolean;
}

export async function getDocuments(): Promise<DocumentRow[]> {
  const repository = getRepository();
  const [documents, permits] = await Promise.all([
    repository.listDocuments(),
    repository.listPermits(),
  ]);

  const titles = new Map(permits.map((permit) => [permit.code, permit.title]));

  return documents
    .map((document) => ({
      document,
      permitTitle: titles.get(document.permitCode) ?? 'Expediente sin asignar',
    }))
    .sort((a, b) => b.document.updatedAt.localeCompare(a.document.updatedAt));
}

export function getDocumentStats(documents: PermitDocument[]): DocumentStats {
  const count = (status: DocumentStatus) =>
    documents.filter((document) => document.status === status).length;

  return {
    total: documents.length,
    pending: count('Pendiente'),
    received: count('Recibido'),
    validated: count('Validado'),
    rejected: count('Rechazado'),
  };
}

export async function getDocumentChecklists(): Promise<DocumentChecklist[]> {
  const repository = getRepository();
  const [permits, documents] = await Promise.all([
    repository.listPermits(),
    repository.listDocuments(),
  ]);

  return permits.map((permit) => {
    const permitDocuments = documents.filter(
      (document) => document.permitCode === permit.code,
    );
    const tracksRequirements = permitDocuments.some(
      (document) => document.required !== undefined,
    );
    const required = permitDocuments.filter(
      (document) => document.required === true,
    );
    const validated = required.filter(
      (document) => document.status === 'Validado',
    ).length;

    return {
      permit,
      total: permitDocuments.length,
      required: tracksRequirements ? required.length : null,
      validated,
      received: required.filter((document) => document.status === 'Recibido')
        .length,
      pending: required.filter((document) => document.status === 'Pendiente')
        .length,
      completion:
        tracksRequirements && required.length
          ? Math.round((validated / required.length) * 100)
          : tracksRequirements
            ? 0
            : null,
      tracksRequirements,
    };
  });
}
