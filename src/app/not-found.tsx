import Link from 'next/link';
import { buttonStyles } from '@/components/ui/button';

export default function NotFound() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-6">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">
          Error 404
        </p>
        <h1 className="mt-2 text-2xl font-semibold text-slate-900">
          Página no encontrada
        </h1>
        <p className="mt-2 text-sm text-slate-500">
          La ruta o el expediente solicitado no existe en el entorno de
          demostración.
        </p>
        <Link href="/" className={buttonStyles('primary', 'mt-6')}>
          Volver al panel
        </Link>
      </div>
    </div>
  );
}
