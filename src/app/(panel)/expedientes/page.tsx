import Link from 'next/link';
import { Plus } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { buttonStyles } from '@/components/ui/button';
import { DemoNotice } from '@/components/ui/demo-notice';
import { PageHeader } from '@/components/ui/page-header';
import { getPermits, getPermitStats } from '@/services/expedientes';
import { PermitsTable } from '@/components/modules/expedientes/permits-table';

export default async function ExpedientesPage() {
  const permits = await getPermits();
  const stats = getPermitStats(permits);
  const isSupabase = process.env.DATA_SOURCE === 'supabase';

  return (
    <>
      <PageHeader
        eyebrow="Gestión administrativa"
        title="Expedientes"
        description={isSupabase
          ? 'Consulta el estado, el responsable y los plazos devueltos por la fuente seleccionada.'
          : 'Consulta los datos de prueba, el estado, el responsable y los plazos de cada permiso.'}
        actions={
          <button
            type="button"
            disabled
            title="El alta de expedientes no está disponible en esta interfaz."
            className={buttonStyles('primary')}
          >
            <Plus size={16} aria-hidden="true" />
            Nuevo expediente
          </button>
        }
      />

      <DemoNotice>
        {isSupabase
          ? 'Fuente Supabase seleccionada. El alta y la edición no están disponibles en esta interfaz.'
          : 'Los expedientes son ficticios. El alta y la edición están deshabilitadas hasta configurar Supabase, RLS y autenticación de servidor.'}
      </DemoNotice>

      <section aria-label="Resumen de expedientes" className="mb-6 grid grid-cols-2 divide-y divide-slate-200 border-y border-slate-200 sm:grid-cols-4 sm:divide-x sm:divide-y-0">
        {[
          { label: 'Total', value: stats.total, tone: 'neutral' as const },
          {
            label: 'En preparación',
            value: stats.preparation,
            tone: 'warning' as const,
          },
          {
            label: 'Pendientes de revisión',
            value: stats.pendingReview,
            tone: 'warning' as const,
          },
          {
            label: 'En trámite',
            value: stats.inProgress,
            tone: 'info' as const,
          },
        ].map((item) => (
          <div key={item.label} className="flex min-w-0 items-center justify-between gap-2 px-3 py-4 sm:px-5">
            <span className="text-sm text-slate-600">{item.label}</span>
            <Badge tone={item.tone} className="tabular-nums">{item.value}</Badge>
          </div>
        ))}
      </section>

      <PermitsTable permits={permits} isDemo={!isSupabase} />

      <p className="mt-4 text-xs text-slate-400">
        ¿Necesitas el detalle de un expediente? Selecciona su título para abrir
        la ficha completa.{' '}
        <Link href="/calendario" className="underline hover:text-slate-600">
          Consulta también el calendario de vencimientos.
        </Link>
      </p>
    </>
  );
}
