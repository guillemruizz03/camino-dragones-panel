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

  const isSupabase = process.env.DATA_SOURCE === 'supabase';

  return (
    <>
      <PageHeader
        eyebrow="Seguimiento"
        title="Bandeja de entrada"
        description="Revisa los correos recibidos, clasifícalos, asócialos a su expediente y prepara borradores para aprobación humana."
      />

      <DemoNotice>
        {isSupabase
          ? 'Conectado a Supabase y n8n/Gmail. Las comunicaciones, asociaciones y borradores persisten en Supabase; ningún correo se envía automáticamente.'
          : 'Gmail se conecta mediante n8n y el webhook del panel. En modo demo los mensajes se guardan en el almacén local y ningún envío sale del navegador.'}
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
