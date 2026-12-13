import 'server-only';
import type { Automation, Integration } from '@/types';
import { getRepository } from '@/lib/repository';
import { isSupabaseServerConfigured } from '@/lib/supabase/admin';

export interface SystemRuntimeStatus {
  dataSource: 'demo' | 'supabase';
  supabaseConnected: boolean;
  inboundWebhookConfigured: boolean;
  n8nUrl: string;
  n8nReachable: boolean;
}

export interface IntegrationsOverview {
  integrations: Integration[];
  automations: Automation[];
  runtime: SystemRuntimeStatus;
}

async function checkN8nHealth(url: string): Promise<boolean> {
  try {
    const res = await fetch(`${url.replace(/\/$/, '')}/healthz`, {
      cache: 'no-store',
      signal: AbortSignal.timeout(1500),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function getSystemRuntimeStatus(): Promise<SystemRuntimeStatus> {
  const rawSource = process.env.DATA_SOURCE ?? 'demo';
  const dataSource = rawSource === 'supabase' ? 'supabase' : 'demo';
  const supabaseConnected =
    dataSource === 'supabase' && isSupabaseServerConfigured();
  const inboundWebhookConfigured = Boolean(
    process.env.INBOUND_WEBHOOK_TOKEN?.trim(),
  );
  const n8nUrl = (process.env.N8N_URL ?? 'http://localhost:5678').trim();
  const n8nReachable = await checkN8nHealth(n8nUrl);

  return {
    dataSource,
    supabaseConnected,
    inboundWebhookConfigured,
    n8nUrl,
    n8nReachable,
  };
}

export async function getIntegrationsOverview(): Promise<IntegrationsOverview> {
  const repository = getRepository();
  const [repoIntegrations, repoAutomations, runtime] = await Promise.all([
    repository.listIntegrations(),
    repository.listAutomations(),
    getSystemRuntimeStatus(),
  ]);

  if (runtime.dataSource === 'demo') {
    return {
      integrations: repoIntegrations,
      automations: repoAutomations,
      runtime,
    };
  }

  const integrations: Integration[] = [
    {
      id: 'int-supabase',
      name: 'Supabase (desarrollo)',
      description: 'Base de datos PostgreSQL para expedientes, tareas, correos y auditoría.',
      status: runtime.supabaseConnected ? 'Conectado' : 'No conectado',
      detail: runtime.supabaseConnected
        ? 'Lectura y escritura activas sobre tablas demo_* con clave de servidor.'
        : 'Faltan variables de servidor de Supabase.',
      requirements: ['SUPABASE_URL', 'SUPABASE_SERVER_KEY'],
    },
    {
      id: 'int-n8n',
      name: 'n8n local (OrbStack)',
      description: 'Orquestador de recepción automática desde Gmail.',
      status: runtime.n8nReachable ? 'Conectado' : 'No conectado',
      detail: runtime.n8nReachable
        ? `Instancia operativa en ${runtime.n8nUrl}.`
        : `No se detecta respuesta en ${runtime.n8nUrl}.`,
      requirements: ['OrbStack / Docker', 'Credencial OAuth2 de Gmail'],
    },
    {
      id: 'int-gmail-webhook',
      name: 'Gmail → Webhook del panel',
      description: 'Recepción normalizada de correos entrantes en el servidor.',
      status: runtime.inboundWebhookConfigured ? 'Activo' : 'No conectado',
      detail: runtime.inboundWebhookConfigured
        ? 'Endpoint POST /api/inbound/communications protegido con token Bearer.'
        : 'Falta INBOUND_WEBHOOK_TOKEN en el servidor.',
      requirements: ['INBOUND_WEBHOOK_TOKEN'],
    },
    {
      id: 'int-outbound',
      name: 'Envío de correos',
      description: 'Salvaguarda de aprobación humana obligatoria.',
      status: 'Desactivado',
      detail: 'Solo se preparan borradores; ningún envío sale sin aprobación humana.',
      requirements: ['Autorización humana explícita'],
    },
  ];

  const automations: Automation[] = [
    {
      id: 'auto-gmail-intake',
      name: 'Ingesta automática de Gmail vía n8n',
      description:
        'Normaliza correos entrantes, clasifica requerimientos/autorizaciones/solicitudes/subsanaciones, asocia expedientes y extrae plazos.',
      trigger: 'Gmail Trigger (n8n) → POST /api/inbound/communications',
      safeguard:
        'Deduplicación por externalRef, token Bearer en servidor y cero envíos automáticos.',
      status:
        runtime.n8nReachable && runtime.inboundWebhookConfigured
          ? 'Activo'
          : 'Preparada',
    },
    {
      id: 'auto-deadline-tasks',
      name: 'Creación de tareas desde plazos detectados',
      description:
        'Genera automáticamente tareas pendientes en Supabase cuando un correo incluye fechas límite, requerimientos o subsanaciones.',
      trigger: 'Ingesta de correo con plazo o requerimiento',
      safeguard:
        'Las tareas de requerimiento y subsanación se marcan con revisión humana obligatoria.',
      status: runtime.supabaseConnected ? 'Activo' : 'Preparada',
    },
  ];

  return { integrations, automations, runtime };
}
