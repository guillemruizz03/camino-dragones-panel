import { DemoNotice } from '@/components/ui/demo-notice';
import { PageHeader } from '@/components/ui/page-header';
import { EstrategiaWorkspace } from '@/components/modules/estrategia/estrategia-workspace';
import { getEstrategia } from '@/services/estrategia';

export const dynamic = 'force-dynamic';

export default async function EstrategiaPage() {
  const vista = await getEstrategia();

  return (
    <>
      <PageHeader
        eyebrow="Permisos 2027"
        title="Estrategia 2027"
        description="Tareas para ejecutar la estrategia de permisos: preparación, Servei Català de Trànsit y el seguimiento de cada municipio de la ruta."
      />
      <DemoNotice>
        El progreso se guarda en un archivo local del panel (.data/estrategia-2027.json). No usa Supabase. Los documentos de la estrategia están en Documentación.
      </DemoNotice>
      <EstrategiaWorkspace inicial={vista} />
    </>
  );
}
