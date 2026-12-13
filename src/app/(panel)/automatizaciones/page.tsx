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
import { EmptyState } from '@/components/ui/empty-state';
import { PageHeader } from '@/components/ui/page-header';
import { getIntegrationsOverview } from '@/services/integraciones';
import { statusTone } from '@/lib/utils/status';

const FLOW = [
  {
    title: 'Panel',
    description: 'Evento interno validado',
    icon: Database,
  },
  {
    title: 'n8n local',
    description: 'Flujo pendiente de definir',
    icon: Workflow,
  },
  {
    title: 'Acción controlada',
    description: 'Borrador o tarea interna',
    icon: Mail,
  },
];

export default async function AutomatizacionesPage() {
  const { integrations, automations } = await getIntegrationsOverview();
  const n8n = integrations.find((integration) => integration.id === 'int-n8n');

  return (
    <>
      <PageHeader
        eyebrow="Integraciones"
        title="Automatizaciones"
        description="Catálogo de flujos previstos para n8n, con aprobación humana y registro de auditoría."
        actions={
          <button
            type="button"
            disabled
            title="La creación de automatizaciones estará disponible al configurar n8n."
            className={buttonStyles('primary')}
          >
            <Plus size={15} aria-hidden="true" />
            Nueva automatización
          </button>
        }
      />

      <DemoNotice>
        No hay instancia de n8n conectada ni workflows activos. Ningún flujo se
        ejecuta y no se realizan envíos.
      </DemoNotice>

      <div className="mb-5 grid gap-5 xl:grid-cols-[1fr_1.4fr]">
        <Card>
          <CardHeader
            title="Estado de n8n"
            description="Instancia local prevista"
            action={
              <Badge tone={statusTone(n8n?.status ?? 'Local')}>
                {n8n?.status ?? 'Local'}
              </Badge>
            }
          />
          <div className="p-5">
            <p className="text-sm text-slate-600">
              {n8n?.detail ??
                'Instancia local prevista. No hay workflows activos ni ejecuciones.'}
            </p>
            <dl className="mt-5 grid grid-cols-2 gap-4">
              <div>
                <dt className="text-xs text-slate-400">URL</dt>
                <dd className="mt-1 text-sm text-slate-700">No configurada</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-400">Workflows activos</dt>
                <dd className="mt-1 text-sm text-slate-700">0</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-400">Ejecuciones</dt>
                <dd className="mt-1 text-sm text-slate-700">Ninguna</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-400">Última comprobación</dt>
                <dd className="mt-1 text-sm text-slate-700">Nunca</dd>
              </div>
            </dl>
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Arquitectura prevista"
            description="Diseño de referencia, sin conexión real"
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
              no puede enviar correos por sí solo.
            </p>
          </div>
        </Card>
      </div>

      <Card className="mb-5">
        <CardHeader
          title="Flujos propuestos"
          description={`${automations.length} definiciones en estado de borrador o propuesta`}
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
                  <dt className="text-slate-400">Disparador previsto</dt>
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
            title="Ejecuciones"
            description="Historial de automatizaciones"
          />
          <EmptyState
            title="Sin ejecuciones registradas"
            description="No hay workflows activos ni historial de ejecuciones en el entorno de demostración."
          />
        </Card>

        <Card>
          <CardHeader
            title="Salvaguardas"
            description="Reglas mínimas antes de activar cualquier flujo"
          />
          <ul className="space-y-3 p-5">
            {[
              'Aprobación humana antes de cualquier envío.',
              'Credenciales solo en servidor, nunca en NEXT_PUBLIC_.',
              'Registro obligatorio en auditoría.',
              'Flujos idempotentes y con límite de reintentos.',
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
