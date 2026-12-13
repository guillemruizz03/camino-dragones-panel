import { Sidebar } from '@/components/layout/sidebar';
import { Topbar } from '@/components/layout/topbar';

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

  return (
    <div className="min-h-screen lg:flex">
      <Sidebar isSupabase={isSupabase} />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar isSupabase={isSupabase} />
        <main className="mx-auto w-full max-w-[1500px] flex-1 px-5 py-6 md:px-9 md:py-8">
          {children}
        </main>
        <footer className="border-t border-slate-200/70 px-5 py-5 text-xs text-slate-400 md:px-9">
          <div className="mx-auto flex w-full max-w-[1500px] flex-col justify-between gap-2 sm:flex-row">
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
