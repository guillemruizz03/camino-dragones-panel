import { cn } from '@/lib/utils/cn';

export function Progress({
  value,
  label,
  className,
  hideValue = false,
}: {
  value: number;
  label?: string;
  className?: string;
  hideValue?: boolean;
}) {
  const safeValue = Math.min(100, Math.max(0, Math.round(value)));

  return (
    <div className={className}>
      {label || !hideValue ? (
        <div className="mb-1.5 flex items-center justify-between gap-3 text-xs">
          {label ? <span className="text-slate-500">{label}</span> : <span />}
          {hideValue ? null : (
            <span className="font-medium text-slate-600">{safeValue}%</span>
          )}
        </div>
      ) : null}
      <div
        className="h-1.5 overflow-hidden rounded-full bg-slate-100"
        role="progressbar"
        aria-valuenow={safeValue}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={label ?? 'Progreso'}
      >
        <div
          className={cn(
            'h-full rounded-full bg-slate-800 transition-[width] duration-300',
            safeValue === 100 && 'bg-emerald-600',
          )}
          style={{ width: `${safeValue}%` }}
        />
      </div>
    </div>
  );
}
