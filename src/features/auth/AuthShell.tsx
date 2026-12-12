import type { ReactNode } from 'react';
import { BadgeCheck, IndianRupee, Truck } from 'lucide-react';
import { Logo } from '@/components/layout/Logo';

/** Split layout for sign-in / registration: form on the left, brand panel on the right. */
export function AuthShell({ title, subtitle, children, wide = false }: { title: string; subtitle?: ReactNode; children: ReactNode; wide?: boolean }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="flex flex-col px-6 py-8 sm:px-12">
        <Logo />
        <div className={`mx-auto flex w-full flex-1 flex-col justify-center py-10 ${wide ? 'max-w-xl' : 'max-w-md'}`}>
          <h1 className="text-3xl font-bold">{title}</h1>
          {subtitle && <p className="mt-2 text-stone-600">{subtitle}</p>}
          <div className="mt-8">{children}</div>
        </div>
      </div>
      <div className="relative hidden overflow-hidden bg-gradient-to-br from-brand-950 via-brand-900 to-brand-700 lg:flex lg:flex-col lg:justify-center lg:px-16">
        <div className="pointer-events-none absolute -right-20 top-10 size-80 rounded-full bg-accent-500/25 blur-3xl" aria-hidden />
        <h2 className="relative max-w-md text-4xl font-bold leading-tight text-white">Your trusted partner for salon & beauty supplies.</h2>
        <ul className="relative mt-10 space-y-5 text-brand-100">
          {[
            [BadgeCheck, 'Genuine products from trusted brands'],
            [IndianRupee, 'Wholesale pricing for verified businesses'],
            [Truck, 'Reliable stock and quick dispatch'],
          ].map(([Icon, text], i) => {
            const I = Icon as typeof BadgeCheck;
            return (
              <li key={i} className="flex items-center gap-3">
                <span className="flex size-10 items-center justify-center rounded-xl bg-white/10"><I className="size-5 text-accent-300" /></span>
                {text as string}
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
