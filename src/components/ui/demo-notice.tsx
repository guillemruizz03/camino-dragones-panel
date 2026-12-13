import { Info } from 'lucide-react';
import type { ReactNode } from 'react';

export function DemoNotice({ children }: { children?: ReactNode }) {
  return (
    <div className="mb-5 flex items-start gap-2.5 rounded-lg border border-sky-100 bg-sky-50/60 px-3.5 py-2.5 text-xs text-sky-900">
      <Info size={15} className="mt-0.5 shrink-0 text-sky-600" aria-hidden="true" />
      <p>
        {children ??
          'Entorno de demostración: los datos son ficticios y las acciones externas están deshabilitadas.'}
      </p>
    </div>
  );
}
