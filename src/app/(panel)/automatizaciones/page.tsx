import Link from 'next/link';
import {
  ArrowRight,
  Bot,
  Database,
  Mail,
  Plus,
  ShieldCheck,
  Workflow,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { buttonStyles } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { DemoNotice } from '@/components/ui/demo-notice';
import { PageHeader } from '@/components/ui/page-header';
import { getIntegrationsOverview } from '@/services/integraciones';
import { statusTone } from '@/lib/utils/status';

const FLOW = [
  {
    title: 'Gmail → n8n (previsto)',
    description: 'Recepción y normalización de correos',
    icon: Mail,
  },
  {
    title: 'API del panel (previsto)',
    description: 'Clasificación, plazos y asociación',
    icon: Workflow,
  },
  {
    title: 'Supabase + revisión (previsto)',
    description: 'Persistencia, tareas y borradores',
    icon: Database,
  },
];

export default async function AutomatizacionesPage() {
  const { integrations, automations, runtime } =
    await getIntegrationsOverview();
  const configuredCount = automations.length;

  return (
    <>
      <PageHeader
        eyebrow="Integraciones"
        title="Automatizaciones"
        description="Estado del receptor, reglas previstas e integraciones para la gestión de permisos."
        actions={
          <button
            type="button"
            disabled
            title="La creación automática de nuevos flujos requiere revisión previa."
            className={buttonStyles('primary')}
          >
            <Plus size={15} aria-hidden="true" />
            Nueva automatización
          </button>
        }
      />

      <DemoNotice>
        {`Fuente de datos: ${runtime.dataSource === 'supabase' ? `Supabase seleccionada (credenciales ${runtime.supabaseConfigured ? 'presentes' : 'pendientes'})` : 'modo demo local'}. El endpoint n8n ${runtime.n8nReachable ? 'responde al healthcheck' : 'no responde al healthcheck'}; este control no confirma workflows activos. No se envían correos.`}
      </DemoNotice>

      <div className="mb-5 grid gap-5 xl:grid-cols-[1fr_1.4fr]">
        <Card>
          <CardHeader
            title="Estado de n8n"
            description={
              runtime.n8nReachable
                ? 'Respuesta HTTP verificada en /healthz'
                : 'Sin respuesta verificada en /healthz'
            }
            action={
              <Badge tone={statusTone(runtime.n8nReachable ? 'Conectado' : 'No conectado')}>
                {runtime.n8nReachable ? 'Responde' : 'Sin respuesta'}
              </Badge>
            }
          />
          <div className="p-5">
            <p className="text-sm text-slate-600">
              {runtime.n8nReachable
                ? `El endpoint /healthz responde en ${runtime.n8nUrl}. No se ha consultado el estado de los workflows.`
                : `No se recibió respuesta de ${runtime.n8nUrl}. La interfaz no puede confirmar ejecuciones.`}
            </p>
            <dl className="mt-5 grid grid-cols-2 gap-4">
              <div>
                <dt className="text-xs text-slate-400">URL</dt>
                <dd className="mt-1 text-sm text-slate-700">
                  {runtime.n8nUrl}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-400">Definiciones mostradas</dt>
                <dd className="mt-1 text-sm text-slate-700">{configuredCount}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-400">Webhook de ingesta</dt>
                <dd className="mt-1 text-sm text-slate-700">
                  {runtime.inboundWebhookConfigured
                    ? 'Configurado (Bearer)'
                    : 'Sin token'}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-400">Persistencia</dt>
                <dd className="mt-1 text-sm text-slate-700">
                  {runtime.dataSource === 'supabase' ? 'Supabase seleccionada' : 'Demo local'}
                </dd>
              </div>
            </dl>
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Flujo previsto"
            description="Esquema de referencia; no confirma workflows activos"
          />
          <div className="p-5">
            <div className="grid gap-3 sm:grid-cols-[1fr_auto_1fr_auto_1fr] sm:items-center">
              {FLOW.map((step, index) => {
                const Icon = step.icon;
                return (
                  <div key={step.title} className="contents">
                    <div className="rounded-xl border border-slate-200 p-4 text-center">
                      <span className="mx-auto grid h-9 w-9 place-items-center rounded-lg bg-slate-50 text-slate-500 ring-1 ring-inset ring-slate-100">
                        <Icon size={17} aria-hidden="true" />
                      </span>
                      <p className="mt-2 text-sm font-medium text-slate-800">
                        {step.title}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {step.description}
                      </p>
                    </div>
                    {index < FLOW.length - 1 ? (
                      <ArrowRight
                        size={16}
                        className="mx-auto rotate-90 text-slate-300 sm:rotate-0"
                        aria-hidden="true"
                      />
                    ) : null}
                  </div>
                );
              })}
            </div>
            <p className="mt-4 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
              Cualquier envío necesitará aprobación humana explícita. El flujo
              no puede enviar correos ni crear incidencias por sí solo.
            </p>
          </div>
        </Card>
      </div>

      <Card className="mb-5">
        <CardHeader
            title="Flujos previstos"
            description={`${automations.length} definiciones; la ejecución no se consulta desde el panel`}
        />
        <div className="grid gap-4 p-5 md:grid-cols-2">
          {automations.map((automation) => (
            <div
              key={automation.id}
              className="rounded-xl border border-slate-200 p-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="grid h-8 w-8 place-items-center rounded-lg bg-slate-50 text-slate-500 ring-1 ring-inset ring-slate-100">
                    <Bot size={16} aria-hidden="true" />
                  </span>
                  <p className="text-sm font-medium text-slate-800">
                    {automation.name}
                  </p>
                </div>
                <Badge tone={statusTone(automation.status)}>
                  {automation.status}
                </Badge>
              </div>
              <p className="mt-2.5 text-xs leading-relaxed text-slate-500">
                {automation.description}
              </p>
              <dl className="mt-3 space-y-2 text-xs">
                <div>
                  <dt className="text-slate-400">Disparador</dt>
                  <dd className="mt-0.5 text-slate-600">
                    {automation.trigger}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-400">Salvaguarda</dt>
                  <dd className="mt-0.5 text-slate-600">
                    {automation.safeguard}
                  </dd>
                </div>
              </dl>
            </div>
          ))}
        </div>
      </Card>

      <div className="grid gap-5 xl:grid-cols-[1.4fr_1fr]">
        <Card>
          <CardHeader
            title="Integraciones"
            description="Estado de configuración y señales que se comprueban en este entorno"
          />
          <div className="divide-y divide-slate-100">
            {integrations.map((integration) => (
              <div
                key={integration.id}
                className="flex items-center justify-between gap-3 px-5 py-3.5"
              >
                <div>
                  <p className="text-sm font-medium text-slate-800">
                    {integration.name}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {integration.detail}
                  </p>
                </div>
                <Badge tone={statusTone(integration.status)}>
                  {integration.status}
                </Badge>
              </div>
            ))}
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Salvaguardas"
            description="Reglas mínimas de operación"
          />
          <ul className="space-y-3 p-5">
            {[
              'Aprobación humana antes de cualquier envío.',
              'Credenciales solo en servidor, nunca en NEXT_PUBLIC_.',
              'Registro obligatorio en auditoría.',
              'Flujos idempotentes mediante externalRef.',
            ].map((item) => (
              <li
                key={item}
                className="flex items-start gap-2 text-sm text-slate-600"
              >
                <ShieldCheck
                  size={15}
                  className="mt-0.5 shrink-0 text-emerald-600"
                  aria-hidden="true"
                />
                {item}
              </li>
            ))}
          </ul>
          <div className="border-t border-slate-100 px-5 py-3 text-xs text-slate-400">
            <Link href="/auditoria" className="underline hover:text-slate-600">
              Consultar el registro de auditoría
            </Link>
          </div>
        </Card>
      </div>
    </>
  );
}
