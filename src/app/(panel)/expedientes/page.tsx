import Link from 'next/link';
import { Plus } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { buttonStyles } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { DemoNotice } from '@/components/ui/demo-notice';
import { PageHeader } from '@/components/ui/page-header';
import { getPermits, getPermitStats } from '@/services/expedientes';
import { PermitsTable } from '@/components/modules/expedientes/permits-table';

export default async function ExpedientesPage() {
  const permits = await getPermits();
  const stats = getPermitStats(permits);

  return (
    <>
      <PageHeader
        eyebrow="Gestión administrativa"
        title="Expedientes"
        description="Consulta el estado, el responsable y los plazos de cada permiso del entorno de demostración."
        actions={
          <button
            type="button"
            disabled
            title="El alta de expedientes estará disponible al conectar la base de datos."
            className={buttonStyles('primary')}
          >
            <Plus size={16} aria-hidden="true" />
            Nuevo expediente
          </button>
        }
      />

      <DemoNotice>
        Los expedientes son ficticios. El alta y la edición están deshabilitadas
        hasta configurar Supabase, RLS y autenticación de servidor.
      </DemoNotice>

      <div className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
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
          <Card key={item.label} className="flex items-center justify-between gap-3 p-4">
            <span className="text-sm text-slate-500">{item.label}</span>
            <Badge tone={item.tone}>{item.value}</Badge>
          </Card>
        ))}
      </div>

      <PermitsTable permits={permits} />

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
