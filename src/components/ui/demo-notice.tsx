import { Info } from 'lucide-react';
import type { ReactNode } from 'react';

export function DemoNotice({ children }: { children?: ReactNode }) {
  return (
    <div className="mb-5 flex items-start gap-2.5 rounded-lg border border-slate-200 bg-white px-3.5 py-3 text-xs leading-5 text-slate-600">
      <Info size={15} className="mt-0.5 shrink-0 text-brand-red" aria-hidden="true" />
      <p>
        {children ??
          'Entorno de demostración: los datos son ficticios y las acciones externas están deshabilitadas.'}
      </p>
    </div>
  );
}
