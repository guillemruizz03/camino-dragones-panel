import { DemoNotice } from '@/components/ui/demo-notice';
import { PageHeader } from '@/components/ui/page-header';
import { getCalendarEvents } from '@/services/calendario';
import { getAuthorities, getPermits } from '@/services/expedientes';
import { CalendarView } from '@/components/modules/calendario/calendar-view';

export default async function CalendarioPage({
  searchParams,
}: {
  searchParams: Promise<{ reunion?: string }>;
}) {
  const [events, authorities, permits, params] = await Promise.all([
    getCalendarEvents(),
    getAuthorities(),
    getPermits(),
    searchParams,
  ]);

  const isSupabase = process.env.DATA_SOURCE === 'supabase';

  return (
    <>
      <PageHeader
        eyebrow="Planificación"
        title="Calendario operativo"
        description="Crea y edita reuniones, consulta vistas mensual, semanal y diaria, y revisa tareas y vencimientos."
      />

      <DemoNotice>
        {isSupabase
          ? 'Las reuniones, tareas generadas desde correos y vencimientos persisten en Supabase. No hay envío automático de invitaciones externas.'
          : 'Las reuniones se guardan en el almacén local del modo demo. No hay sincronización con calendarios externos ni envío de invitaciones.'}
      </DemoNotice>

      <CalendarView
        events={events}
        authorities={authorities}
        permits={permits}
        initialMeetingId={params.reunion}
      />
    </>
  );
}
