import type { LucideIcon } from 'lucide-react';
import { Card } from './card';

export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
}: {
  label: string;
  value: number | string;
  hint: string;
  icon: LucideIcon;
}) {
  return (
    <Card className="p-4 sm:p-5">
      <div className="flex items-center gap-2">
        <Icon size={15} strokeWidth={1.8} className="text-brand-red" aria-hidden="true" />
        <p className="text-sm font-medium text-slate-600">{label}</p>
      </div>
      <p className="mt-3 text-3xl font-semibold tracking-[-0.04em] tabular-nums text-slate-950">
        {value}
      </p>
      <p className="mt-1 text-xs leading-5 text-slate-500">{hint}</p>
    </Card>
  );
}
