import { Badge } from '@/components/ui/badge';
import { Card, CardHeader } from '@/components/ui/card';
import { DemoNotice } from '@/components/ui/demo-notice';
import { PageHeader } from '@/components/ui/page-header';
import {
  getAuditEvents,
  getAuditPermits,
  getAuditStats,
} from '@/services/auditoria';
import { formatDateTime } from '@/lib/utils/date';
import { AuditTable } from '@/components/modules/auditoria/audit-table';

export default async function AuditoriaPage() {
  const [events, permits] = await Promise.all([
    getAuditEvents(),
    getAuditPermits(),
  ]);
  const stats = getAuditStats(events);

  const isSupabase = process.env.DATA_SOURCE === 'supabase';

  return (
    <>
      <PageHeader
        eyebrow="Trazabilidad"
        title="Auditoría"
        description="Consulta los eventos registrados en el panel y exporta el resultado filtrado."
        actions={
          <Badge tone="neutral">
            {isSupabase ? 'Fuente Supabase seleccionada' : 'Registro local · demo'}
          </Badge>
        }
      />

      <DemoNotice>
        {isSupabase
          ? 'Fuente Supabase seleccionada. Estos eventos son los que devuelve la consulta de auditoría; este estado no confirma por sí solo la disponibilidad de escrituras.'
          : 'El registro es local al modo demo. Cada cambio guarda actor, acción, entidad, fecha y detalle.'}
      </DemoNotice>

      <div className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <Card className="flex items-center justify-between gap-3 p-4">
          <span className="text-sm text-slate-500">Eventos registrados</span>
          <Badge tone="neutral">{stats.total}</Badge>
        </Card>
        <Card className="flex items-center justify-between gap-3 p-4">
          <span className="text-sm text-slate-500">Categorías</span>
          <Badge tone="info">{stats.categories.length}</Badge>
        </Card>
        <Card className="flex flex-col gap-1 p-4">
          <span className="text-sm text-slate-500">Última actividad</span>
          <span className="text-sm font-medium text-slate-800">
            {stats.lastEventAt
              ? formatDateTime(stats.lastEventAt)
              : 'Sin actividad'}
          </span>
        </Card>
      </div>

      <AuditTable events={events} permits={permits} isDemo={!isSupabase} />

      <Card className="mt-5">
        <CardHeader
          title="Criterios de registro"
          description="Requisitos mínimos del futuro registro persistente"
        />
        <ul className="grid gap-3 p-5 text-sm text-slate-600 sm:grid-cols-2">
          {[
            'Identificar al actor y la fecha exacta del cambio.',
            'Registrar la entidad afectada y su referencia.',
            'Describir la acción sin incluir datos sensibles.',
            'Conservar el histórico sin permitir ediciones silenciosas.',
          ].map((item) => (
            <li key={item} className="flex items-start gap-2">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-slate-300" />
              {item}
            </li>
          ))}
        </ul>
      </Card>
    </>
  );
}
