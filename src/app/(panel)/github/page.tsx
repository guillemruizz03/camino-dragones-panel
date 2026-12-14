import {
  Circle,
  GitBranch,
  GitPullRequest,
  Github,
  History,
  LockKeyhole,
  ServerCog,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { buttonStyles } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { DemoNotice } from '@/components/ui/demo-notice';
import { PageHeader } from '@/components/ui/page-header';
import { getIntegrationsOverview } from '@/services/integraciones';
import { statusTone } from '@/lib/utils/status';

const FLOW_STEPS = [
  {
    title: 'Expediente actualizado',
    description: 'Un cambio validado en el panel genera un evento interno.',
    icon: History,
  },
  {
    title: 'Rama de trabajo',
    description: 'Se prepara una rama en un repositorio privado de pruebas.',
    icon: GitBranch,
  },
  {
    title: 'Pull request',
    description: 'La propuesta se revisa con trazabilidad y un diff claro.',
    icon: GitPullRequest,
  },
  {
    title: 'Revisión y auditoría',
    description: 'La aprobación queda registrada. Nada se fusiona solo.',
    icon: LockKeyhole,
  },
];

export default async function GithubPage() {
  const { integrations } = await getIntegrationsOverview();
  const github = integrations.find(
    (integration) => integration.id === 'int-github',
  );

  return (
    <>
      <PageHeader
        eyebrow="Integraciones"
        title="GitHub"
        description="Conecta el repositorio de Camino de Dragones para registrar cambios con trazabilidad."
        actions={
          <button
            type="button"
            disabled
            title="La integración requiere un repositorio y una credencial de servidor."
            className={buttonStyles('primary')}
          >
            <Github size={15} aria-hidden="true" />
            Conectar GitHub
          </button>
        }
      />

      <DemoNotice>
        GitHub no está conectado: no hay repositorio configurado ni se ha
        verificado una credencial. No se realizan llamadas a su API.
      </DemoNotice>

      <div className="grid gap-5 xl:grid-cols-[1.6fr_1fr]">
        <div className="space-y-5">
          <Card>
            <CardHeader
              title="Estado de la integración"
              description="Comprobación local, sin tráfico externo"
              action={
                <Badge tone={statusTone(github?.status ?? 'No conectado')}>
                  {github?.status ?? 'No conectado'}
                </Badge>
              }
            />
            <div className="p-5">
              <p className="text-sm text-slate-600">
                {github?.detail ??
                  'Sin token, sin repositorio y sin llamadas a la API.'}
              </p>
              <dl className="mt-5 grid gap-4 sm:grid-cols-2">
                {[
                  ['Repositorio', 'No configurado'],
                  ['Organización', 'No configurada'],
                  ['Rama base', 'No definida'],
                  ['Última comprobación', 'Nunca'],
                ].map(([label, value]) => (
                  <div key={label}>
                    <dt className="text-xs text-slate-400">{label}</dt>
                    <dd className="mt-1 text-sm font-medium text-slate-700">
                      {value}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          </Card>

          <Card>
            <CardHeader
              title="Requisitos previos"
              description="Ninguno está completado en este entorno"
            />
            <ul className="divide-y divide-slate-100">
              {(github?.requirements ?? []).map((requirement) => (
                <li
                  key={requirement}
                  className="flex items-center gap-3 px-5 py-3.5"
                >
                  <Circle
                    size={15}
                    className="shrink-0 text-slate-300"
                    aria-hidden="true"
                  />
                  <span className="text-sm text-slate-600">{requirement}</span>
                  <Badge tone="neutral" className="ml-auto">
                    Pendiente
                  </Badge>
                </li>
              ))}
            </ul>
          </Card>

          <Card>
            <CardHeader
              title="Flujo propuesto"
              description="Diseño previsto, todavía no activo"
            />
            <div className="grid gap-3 p-5 sm:grid-cols-2">
              {FLOW_STEPS.map((step, index) => {
                const Icon = step.icon;
                return (
                  <div
                    key={step.title}
                    className="rounded-xl border border-slate-200 p-4"
                  >
                    <div className="flex items-center gap-2">
                      <span className="grid h-6 w-6 place-items-center rounded-full bg-slate-900 text-[11px] font-semibold text-white">
                        {index + 1}
                      </span>
                      <Icon
                        size={16}
                        className="text-slate-400"
                        aria-hidden="true"
                      />
                    </div>
                    <p className="mt-2.5 text-sm font-medium text-slate-800">
                      {step.title}
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-slate-500">
                      {step.description}
                    </p>
                  </div>
                );
              })}
            </div>
          </Card>
        </div>

        <div className="space-y-5">
          <Card>
            <CardHeader
              title="Configuración"
              description="Pendiente de configurar el acceso al repositorio"
            />
            <div className="space-y-3 p-5">
              {[
                ['Organización', 'No configurada'],
                ['Repositorio', 'No configurado'],
                ['Rama base', 'No definida'],
                ['Token de servidor', 'No configurado'],
              ].map(([label, placeholder], index) => {
                const inputId = `github-config-${index}`;
                return (
                  <div key={label}>
                    <label
                      htmlFor={inputId}
                      className="mb-1 block text-xs font-medium text-slate-600"
                    >
                      {label}
                    </label>
                    <input
                      id={inputId}
                      type="text"
                      disabled
                      placeholder={placeholder}
                      className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-400"
                    />
                  </div>
                );
              })}
              <p className="flex items-start gap-2 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-500">
                <ServerCog
                  size={14}
                  className="mt-0.5 shrink-0 text-slate-400"
                  aria-hidden="true"
                />
                El token, si se configura en el futuro, vivirá solo en el
                servidor. Nunca en variables NEXT_PUBLIC_.
              </p>
              <button
                type="button"
                disabled
                className={buttonStyles('primary', 'w-full')}
              >
                Guardar conexión
              </button>
            </div>
          </Card>

          <Card>
            <CardHeader
              title="Qué no hace esta versión"
              description="Alcance actual de la integración"
            />
            <ul className="space-y-3 p-5 text-sm text-slate-600">
              {[
                'No autentica con GitHub.',
                'No lee ni escribe repositorios.',
                'No crea ramas ni pull requests.',
                'No registra credenciales ni secretos.',
              ].map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-slate-300" />
                  {item}
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>
    </>
  );
}
