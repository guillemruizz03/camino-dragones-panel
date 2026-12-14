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
import { getProjectDocuments } from '@/services/documentacion-proyecto';
import { DocumentsView } from '@/components/modules/documentacion/documents-view';
import { ProjectDocuments } from '@/components/modules/documentacion/project-documents';

export default async function DocumentacionPage() {
  const [rows, checklists, projectDocuments] = await Promise.all([
    getDocuments(),
    getDocumentChecklists(),
    getProjectDocuments(),
  ]);
  const stats = getDocumentStats(rows.map((row) => row.document));
  const isSupabase = process.env.DATA_SOURCE === 'supabase';

  return (
    <>
      <PageHeader
        eyebrow="Control documental"
        title="Documentación"
        description="Consulta los documentos del proyecto, el estado de los documentos obligatorios y el avance del checklist de cada expediente."
        actions={
          <button
            type="button"
            disabled
            title="La carga de archivos no está disponible en esta interfaz."
            className={buttonStyles('primary')}
          >
            <Upload size={15} aria-hidden="true" />
            Subir documento
          </button>
        }
      />

      <DemoNotice>
        {isSupabase
          ? 'Fuente Supabase seleccionada. Los documentos por expediente se pueden consultar, pero no se cargan ni descargan sus archivos.'
          : 'Entorno demo: los estados documentales por expediente son ficticios y no se cargan ni descargan sus archivos.'}
      </DemoNotice>

      <ProjectDocuments
        documents={projectDocuments.documents}
        attachments={projectDocuments.attachments}
      />

      <section aria-label="Resumen documental" className="mb-6 grid grid-cols-2 divide-y divide-slate-200 border-y border-slate-200 sm:grid-cols-4 sm:divide-x sm:divide-y-0">
        {[
          { label: 'Documentos totales', value: stats.total, tone: 'neutral' as const },
          { label: 'Pendientes', value: stats.pending, tone: 'warning' as const },
          { label: 'Recibidos', value: stats.received, tone: 'info' as const },
          { label: 'Validados', value: stats.validated, tone: 'success' as const },
        ].map((item) => (
          <div key={item.label} className="flex min-w-0 items-center justify-between gap-2 px-3 py-4 sm:px-5">
            <span className="text-sm text-slate-600">{item.label}</span>
            <Badge tone={item.tone} className="tabular-nums">{item.value}</Badge>
          </div>
        ))}
      </section>

      <DocumentsView rows={rows} isDemo={!isSupabase} />

      <Card className="mt-5">
        <CardHeader
          title="Checklist por expediente"
          description="Documentos obligatorios validados sobre el total requerido"
        />
        <ul className="divide-y divide-slate-100">
          {checklists.map((checklist) => (
            <li key={checklist.permit.id} className="grid gap-3 px-5 py-4 md:grid-cols-[minmax(12rem,1.1fr)_minmax(12rem,1fr)_minmax(12rem,0.9fr)] md:items-center">
              <div className="min-w-0">
                <Link
                  href={`/expedientes/${checklist.permit.code}`}
                  className="text-sm font-semibold text-slate-800 decoration-brand-red underline-offset-4 hover:underline"
                >
                  {checklist.permit.title}
                </Link>
                <p className="mt-0.5 text-xs text-slate-500">{checklist.permit.code}</p>
              </div>
              {checklist.completion === null ? (
                <p className="text-xs leading-5 text-slate-500">
                  {NOT_AVAILABLE} · La fuente no indica qué documentos son obligatorios.
                </p>
              ) : (
                <Progress
                  value={checklist.completion}
                  label={`${checklist.validated} de ${checklist.required} validados`}
                />
              )}
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
                <span><strong className="font-semibold text-slate-700">{checklist.pending}</strong> pendientes</span>
                <span><strong className="font-semibold text-slate-700">{checklist.received}</strong> recibidos</span>
                <span><strong className="font-semibold text-slate-700">{checklist.total}</strong> total</span>
              </div>
            </li>
          ))}
        </ul>
      </Card>
    </>
  );
}
