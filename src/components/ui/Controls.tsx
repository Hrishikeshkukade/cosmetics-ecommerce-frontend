import { useState } from 'react';
import { ChevronLeft, ChevronRight, Minus, Plus, Package } from 'lucide-react';
import { cn } from '@/lib/cn';
import { initials } from '@/lib/format';

export function Pagination({ page, totalPages, onChange }: { page: number; totalPages: number; onChange: (page: number) => void }) {
  if (totalPages <= 1) return null;
  // show first, last, and a window around the current page
  const pages = Array.from({ length: totalPages }, (_, i) => i).filter((i) => i === 0 || i === totalPages - 1 || Math.abs(i - page) <= 1);
  const items: (number | 'gap')[] = [];
  pages.forEach((p, idx) => {
    if (idx > 0 && p - pages[idx - 1]! > 1) items.push('gap');
    items.push(p);
  });
  const btn = 'inline-flex size-9 items-center justify-center rounded-lg text-sm font-medium transition-colors';
  return (
    <nav aria-label="Pagination" className="flex items-center justify-center gap-1">
      <button type="button" className={cn(btn, 'hover:bg-stone-100 disabled:opacity-40')} disabled={page === 0} onClick={() => onChange(page - 1)} aria-label="Previous page">
        <ChevronLeft className="size-4" />
      </button>
      {items.map((item, i) =>
        item === 'gap' ? (
          <span key={`gap-${i}`} className="px-1 text-stone-400">…</span>
        ) : (
          <button
            key={item}
            type="button"
            onClick={() => onChange(item)}
            aria-current={item === page ? 'page' : undefined}
            className={cn(btn, item === page ? 'bg-brand-800 text-white' : 'text-stone-700 hover:bg-stone-100')}
          >
            {item + 1}
          </button>
        ),
      )}
      <button type="button" className={cn(btn, 'hover:bg-stone-100 disabled:opacity-40')} disabled={page >= totalPages - 1} onClick={() => onChange(page + 1)} aria-label="Next page">
        <ChevronRight className="size-4" />
      </button>
    </nav>
  );
}

export function QuantityStepper({ value, onChange, max, min = 1, size = 'md', label = 'Quantity' }: { value: number; onChange: (v: number) => void; max: number; min?: number; size?: 'sm' | 'md'; label?: string }) {
  const h = size === 'sm' ? 'h-8' : 'h-10';
  const w = size === 'sm' ? 'w-8' : 'w-10';
  const clamp = (v: number) => Math.max(min, Math.min(max, Number.isFinite(v) ? Math.floor(v) : min));
  return (
    <div className={cn('inline-flex items-center rounded-lg border border-stone-300 bg-white', h)} role="group" aria-label={label}>
      <button type="button" className={cn('flex h-full items-center justify-center text-stone-600 hover:bg-stone-50 disabled:opacity-40', w)} onClick={() => onChange(clamp(value - 1))} disabled={value <= min} aria-label="Decrease quantity">
        <Minus className="size-4" />
      </button>
      <input
        type="number"
        inputMode="numeric"
        min={min}
        max={max}
        value={value}
        aria-label={label}
        onChange={(e) => onChange(clamp(Number(e.target.value)))}
        className="h-full w-14 border-x border-stone-200 text-center text-sm font-semibold [appearance:textfield] focus:outline-none [&::-webkit-inner-spin-button]:appearance-none"
      />
      <button type="button" className={cn('flex h-full items-center justify-center text-stone-600 hover:bg-stone-50 disabled:opacity-40', w)} onClick={() => onChange(clamp(value + 1))} disabled={value >= max} aria-label="Increase quantity">
        <Plus className="size-4" />
      </button>
    </div>
  );
}

/** Product image with a branded fallback when there is no image or it fails to load. */
export function ProductImage({ src, alt, className }: { src?: string | null; alt: string; className?: string }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) {
    return (
      <div className={cn('flex flex-col items-center justify-center bg-gradient-to-br from-brand-50 to-accent-50 text-brand-300', className)} role="img" aria-label={alt}>
        <Package className="size-1/4 max-h-12 max-w-12" aria-hidden />
        <span className="mt-1 text-xs font-bold tracking-wider text-brand-400">{initials(alt)}</span>
      </div>
    );
  }
  return <img src={src} alt={alt} loading="lazy" onError={() => setFailed(true)} className={cn('object-cover', className)} />;
}

export function Tabs<T extends string>({ value, onChange, items }: { value: T; onChange: (v: T) => void; items: { value: T; label: string; count?: number }[] }) {
  return (
    <div role="tablist" className="flex gap-1 overflow-x-auto border-b border-stone-200">
      {items.map((item) => (
        <button
          key={item.value}
          type="button"
          role="tab"
          aria-selected={value === item.value}
          onClick={() => onChange(item.value)}
          className={cn(
            '-mb-px flex items-center gap-2 whitespace-nowrap border-b-2 px-4 py-2.5 text-sm font-medium transition-colors',
            value === item.value ? 'border-brand-700 text-brand-800' : 'border-transparent text-stone-500 hover:text-stone-800',
          )}
        >
          {item.label}
          {item.count !== undefined && (
            <span className={cn('rounded-full px-2 py-0.5 text-xs', value === item.value ? 'bg-brand-100 text-brand-800' : 'bg-stone-100 text-stone-600')}>{item.count}</span>
          )}
        </button>
      ))}
    </div>
  );
}
