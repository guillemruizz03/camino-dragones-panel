import { DemoNotice } from '@/components/ui/demo-notice';
import { PageHeader } from '@/components/ui/page-header';
import {
  getCommunications,
  getMessageTemplates,
} from '@/services/comunicaciones';
import { getPermits } from '@/services/expedientes';
import { getSystemRuntimeStatus } from '@/services/integraciones';
import { CommunicationsWorkspace } from '@/components/modules/comunicaciones/communications-workspace';

export default async function ComunicacionesPage({
  searchParams,
}: {
  searchParams: Promise<{ mensaje?: string }>;
}) {
  const [rows, templates, permits, params, runtime] = await Promise.all([
    getCommunications(),
    getMessageTemplates(),
    getPermits(),
    searchParams,
    getSystemRuntimeStatus(),
  ]);

  const isSupabase = runtime.dataSource === 'supabase';

  return (
    <>
      <PageHeader
        eyebrow="Seguimiento"
        title="Bandeja de entrada"
        description="Revisa los correos recibidos, clasifícalos, asócialos a su expediente y prepara borradores para aprobación humana."
      />

      <DemoNotice>
        {isSupabase
          ? `Fuente Supabase seleccionada · credenciales ${runtime.supabaseConfigured ? 'presentes' : 'pendientes'}. n8n ${runtime.n8nReachable ? 'responde al healthcheck' : 'no responde al healthcheck'}; token de ingesta ${runtime.inboundWebhookConfigured ? 'presente' : 'pendiente'}. Gemini API: ${runtime.geminiApiKeyConfigured ? 'clave presente (servicio no verificado)' : 'clave pendiente'}. Al solicitar una propuesta, el cuerpo de ese correo se envía a Gemini; no se envían respuestas.`
          : `Modo demo local · los mensajes se guardan en el almacén local. n8n ${runtime.n8nReachable ? 'responde al healthcheck' : 'no responde al healthcheck'}; token de ingesta ${runtime.inboundWebhookConfigured ? 'presente' : 'pendiente'}. Gemini API: ${runtime.geminiApiKeyConfigured ? 'clave presente (servicio no verificado)' : 'clave pendiente'}. Al solicitar una propuesta, el cuerpo de ese correo se envía a Gemini; no se envían respuestas.`}
      </DemoNotice>

      <CommunicationsWorkspace
        initialRows={rows}
        permits={permits}
        templates={templates}
        initialMessageId={params.mensaje}
        mailboxes={{
          personalEmail: runtime.personalGmailAddress,
          corporateEmail: runtime.corporateGmailAddress,
          n8nReachable: runtime.n8nReachable,
        }}
      />
    </>
  );
}
