import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Truck,
  XCircle,
} from 'lucide-react';

type StatusTone = 'success' | 'warning' | 'danger' | 'info' | 'neutral';

interface StatusTextProps {
  label: string;
  tone: StatusTone;
}

const toneClasses: Record<StatusTone, string> = {
  success: 'text-emerald-700',
  warning: 'text-amber-700',
  danger: 'text-red-700',
  info: 'text-brand-700',
  neutral: 'text-slate-600',
};

const toneIcon = {
  success: CheckCircle2,
  warning: AlertTriangle,
  danger: XCircle,
  info: Truck,
  neutral: Clock,
};

/**
 * Clean unboxed typographic status indicator with icon + explicit text label
 * (follows zero-pill discipline and color-blind safe signaling).
 */
export function StatusText({ label, tone }: StatusTextProps) {
  const Icon = toneIcon[tone];
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-semibold ${toneClasses[tone]}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}
