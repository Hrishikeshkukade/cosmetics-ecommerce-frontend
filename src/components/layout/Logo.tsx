import { Link } from 'react-router';
import { cn } from '@/lib/cn';

export function Logo({ to = '/', compact = false, light = false }: { to?: string; compact?: boolean; light?: boolean }) {
  return (
    <Link to={to} className="flex items-center gap-2.5" aria-label="Shree Samarth Distributors — home">
      <span className="relative flex size-9 shrink-0 items-center justify-center rounded-xl bg-brand-800 text-sm font-bold text-white">
        SS
        <span className="absolute -right-0.5 -top-0.5 size-2.5 rounded-full bg-accent-500 ring-2 ring-white" />
      </span>
      {!compact && (
        <span className="leading-tight">
          <span className={cn('block text-[15px] font-bold', light ? 'text-white' : 'text-brand-900')}>Shree Samarth</span>
          <span className={cn('block text-[11px] font-semibold uppercase tracking-[0.14em]', light ? 'text-brand-200' : 'text-stone-600')}>Distributors</span>
        </span>
      )}
    </Link>
  );
}
