import { Sidebar } from '@/components/layout/sidebar';
import { Topbar } from '@/components/layout/topbar';
import { isSupabaseServerConfigured } from '@/lib/supabase/admin';

/**
 * El panel se renderiza en servidor en cada petición para que, al activar
 * DATA_SOURCE=supabase, las páginas no queden congeladas con los datos del
 * build. En modo demo el comportamiento visible es el mismo.
 */
export const dynamic = 'force-dynamic';

export default function PanelLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const isSupabase = process.env.DATA_SOURCE === 'supabase';
  const supabaseConfigured = isSupabase && isSupabaseServerConfigured();

  return (
    <div className="min-h-screen lg:flex">
      <Sidebar isSupabase={isSupabase} supabaseConfigured={supabaseConfigured} />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar isSupabase={isSupabase} supabaseConfigured={supabaseConfigured} />
        <main id="main-content" className="mx-auto w-full max-w-[1560px] flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>
        <footer className="border-t border-slate-200 px-4 py-4 text-xs text-slate-500 sm:px-6 lg:px-8">
          <div className="mx-auto flex w-full max-w-[1560px] flex-col justify-between gap-2 sm:flex-row">
            <span>Camino de Dragones · Panel de permisos</span>
            <span>
              {isSupabase ? 'Supabase desarrollo · v0.2.0' : 'Datos ficticios · v0.2.0'}
            </span>
          </div>
        </footer>
      </div>
    </div>
  );
}
