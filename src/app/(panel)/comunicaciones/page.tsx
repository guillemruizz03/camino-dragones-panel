import { DemoNotice } from '@/components/ui/demo-notice';
import { PageHeader } from '@/components/ui/page-header';
import {
  getCommunications,
  getMessageTemplates,
} from '@/services/comunicaciones';
import { getPermits } from '@/services/expedientes';
import { CommunicationsWorkspace } from '@/components/modules/comunicaciones/communications-workspace';

export default async function ComunicacionesPage({
  searchParams,
}: {
  searchParams: Promise<{ mensaje?: string }>;
}) {
  const [rows, templates, permits, params] = await Promise.all([
    getCommunications(),
    getMessageTemplates(),
    getPermits(),
    searchParams,
  ]);

  return (
    <>
      <PageHeader
        eyebrow="Seguimiento"
        title="Bandeja de entrada"
        description="Revisa los correos recibidos, identifica su expediente y mantén la aprobación humana antes de cualquier respuesta."
      />

      <DemoNotice>
        Gmail se conecta mediante n8n y el webhook del panel. En este entorno
        los mensajes son ficticios y ningún envío sale del navegador.
      </DemoNotice>

      <CommunicationsWorkspace
        initialRows={rows}
        permits={permits}
        templates={templates}
        initialMessageId={params.mensaje}
      />
    </>
  );
}
