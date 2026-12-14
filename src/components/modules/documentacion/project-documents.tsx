import Link from 'next/link';
import { Download, FileText } from 'lucide-react';
import type { ProjectAttachment, ProjectDocument } from '@/types';
import { Card, CardHeader } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} MB`;
}

export function ProjectDocuments({
  documents,
  attachments,
}: {
  documents: ProjectDocument[];
  attachments: ProjectAttachment[];
}) {
  return (
    <Card className="mb-6">
      <CardHeader
        title="Documentos del proyecto"
        description="Análisis y estrategia de permisos de la carrera. Se leen de content/documentacion/."
      />
      {documents.length === 0 && attachments.length === 0 ? (
        <EmptyState
          title="Todavía no hay documentos"
          description="Añade archivos .md o adjuntos a la carpeta content/documentacion/ del panel."
        />
      ) : (
        <ul className="divide-y divide-slate-100">
          {documents.map((document) => (
            <li key={document.slug}>
              <Link
                href={`/documentacion/proyecto/${encodeURIComponent(document.slug)}`}
                className="flex items-center gap-3 px-5 py-3.5 transition-colors hover:bg-slate-50/70"
              >
                <FileText size={16} className="shrink-0 text-slate-400" aria-hidden="true" />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium text-slate-800">{document.title}</span>
                  <span className="block truncate text-xs text-slate-400">{document.fileName}</span>
                </span>
              </Link>
            </li>
          ))}
          {attachments.map((attachment) => (
            <li key={attachment.fileName}>
              <a
                href={`/documentacion/archivos/${encodeURIComponent(attachment.fileName)}`}
                download={attachment.fileName}
                className="flex items-center gap-3 px-5 py-3.5 transition-colors hover:bg-slate-50/70"
              >
                <Download size={16} className="shrink-0 text-slate-400" aria-hidden="true" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-slate-800">
                    {attachment.fileName}
                  </span>
                  <span className="block text-xs text-slate-400">
                    Descargar · {formatSize(attachment.sizeBytes)}
                  </span>
                </span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
