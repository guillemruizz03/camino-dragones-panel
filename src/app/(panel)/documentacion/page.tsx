import Link from 'next/link';
import { Upload } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { buttonStyles } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { DemoNotice } from '@/components/ui/demo-notice';
import { PageHeader } from '@/components/ui/page-header';
import { Progress } from '@/components/ui/progress';
import { NOT_AVAILABLE } from '@/lib/constants';
import {
  getDocumentChecklists,
  getDocuments,
  getDocumentStats,
} from '@/services/documentos';
import { DocumentsView } from '@/components/modules/documentacion/documents-view';

export default async function DocumentacionPage() {
  const [rows, checklists] = await Promise.all([
    getDocuments(),
    getDocumentChecklists(),
  ]);
  const stats = getDocumentStats(rows.map((row) => row.document));

  return (
    <>
      <PageHeader
        eyebrow="Control documental"
        title="Documentación"
        description="Revisa el estado de los documentos obligatorios y el avance del checklist de cada expediente."
        actions={
          <button
            type="button"
            disabled
            title="La carga de archivos se habilitará al conectar el almacenamiento."
            className={buttonStyles('primary')}
          >
            <Upload size={15} aria-hidden="true" />
            Subir documento
          </button>
        }
      />

      <DemoNotice>
        No se suben ni descargan archivos en el entorno de demostración. Los
        estados documentales son ficticios.
      </DemoNotice>

      <div className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: 'Documentos totales', value: stats.total, tone: 'neutral' as const },
          { label: 'Pendientes', value: stats.pending, tone: 'warning' as const },
          { label: 'Recibidos', value: stats.received, tone: 'info' as const },
          { label: 'Validados', value: stats.validated, tone: 'success' as const },
        ].map((item) => (
          <Card
            key={item.label}
            className="flex items-center justify-between gap-3 p-4"
          >
            <span className="text-sm text-slate-500">{item.label}</span>
            <Badge tone={item.tone}>{item.value}</Badge>
          </Card>
        ))}
      </div>

      <DocumentsView rows={rows} />

      <Card className="mt-5">
        <CardHeader
          title="Checklist por expediente"
          description="Documentos obligatorios validados sobre el total requerido"
        />
        <div className="grid gap-4 p-5 md:grid-cols-3">
          {checklists.map((checklist) => (
            <div
              key={checklist.permit.code}
              className="rounded-xl border border-slate-200 p-4"
            >
              <Link
                href={`/expedientes/${checklist.permit.code}`}
                className="text-sm font-medium text-slate-800 hover:underline"
              >
                {checklist.permit.title}
              </Link>
              <p className="mt-0.5 text-xs text-slate-400">
                {checklist.permit.code}
              </p>
              {checklist.completion === null ? (
                <p className="mt-4 text-xs text-slate-500">
                  {NOT_AVAILABLE} · La fuente de datos no indica qué documentos
                  son obligatorios.
                </p>
              ) : (
                <Progress
                  value={checklist.completion}
                  label={`${checklist.validated} de ${checklist.required} validados`}
                  className="mt-4"
                />
              )}
              <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
                <span>{checklist.pending} pendientes</span>
                <span>{checklist.received} recibidos</span>
                <span>{checklist.total} documentos</span>
              </div>
            </div>
          ))}
        </div>
      </Card>
    </>
  );
}
