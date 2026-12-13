import { Link } from 'react-router';
import { ArrowRight, BadgeCheck, ClipboardCheck, Headset, IndianRupee, PackageCheck, Store, Truck } from 'lucide-react';
import { useBrands, useCategories, useFeatured, useTopSelling } from '@/api/queries';
import { useAuth } from '@/lib/auth';
import { ButtonLink } from '@/components/ui/Button';
import { ProductGrid } from '@/components/product/ProductCard';
import { Skeleton } from '@/components/ui/Feedback';

const TILE_COLORS = [
  'from-brand-100 to-brand-50 text-brand-800',
  'from-accent-100 to-accent-50 text-accent-700',
  'from-rose-100 to-rose-50 text-rose-800',
  'from-emerald-100 to-emerald-50 text-emerald-800',
  'from-sky-100 to-sky-50 text-sky-800',
  'from-violet-100 to-violet-50 text-violet-800',
];

function SectionHeader({ title, subtitle, link }: { title: string; subtitle?: string; link?: { to: string; label: string } }) {
  return (
    <div className="mb-6 flex items-end justify-between gap-4">
      <div>
        <h2 className="text-2xl font-bold sm:text-3xl">{title}</h2>
        {subtitle && <p className="mt-1 text-stone-600">{subtitle}</p>}
      </div>
      {link && (
        <Link to={link.to} className="hidden shrink-0 items-center gap-1 text-sm font-semibold text-brand-700 hover:text-brand-900 sm:flex">
          {link.label} <ArrowRight className="size-4" />
        </Link>
      )}
    </div>
  );
}

function Hero() {
  const { isAuthenticated } = useAuth();
  const { data: categories } = useCategories();
  return (
    <section className="relative overflow-hidden bg-gradient-to-br from-brand-950 via-brand-900 to-brand-800 text-white">
      <div className="pointer-events-none absolute -right-24 -top-24 size-96 rounded-full bg-accent-500/20 blur-3xl" aria-hidden />
      <div className="pointer-events-none absolute -bottom-32 left-1/3 size-96 rounded-full bg-brand-500/30 blur-3xl" aria-hidden />
      <div className="container-page relative grid items-center gap-12 py-16 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:py-24">
        <div>
          <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-brand-100 ring-1 ring-white/20">
            <BadgeCheck className="size-4 text-accent-300" /> Trusted B2B cosmetics distributor
          </span>
          <h1 className="mt-5 text-4xl font-bold leading-[1.1] tracking-tight text-white sm:text-5xl lg:text-6xl">
            Salon & beauty supplies for your business, <span className="text-accent-300">at wholesale prices.</span>
          </h1>
          <p className="mt-5 max-w-xl text-lg leading-relaxed text-brand-100">
            Genuine products from trusted brands for parlours, salons and retailers. Reliable stock, business pricing and quick dispatch.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <ButtonLink to="/products" variant="accent" size="lg" icon={<Store className="size-5" />}>Browse catalogue</ButtonLink>
            {!isAuthenticated && (
              <ButtonLink to="/register" variant="light" size="lg">Register your business</ButtonLink>
            )}
          </div>
        </div>
        <div className="hidden lg:block">
          <div className="grid grid-cols-2 gap-4">
            {(categories ?? []).slice(0, 4).map((c, i) => (
              <Link
                key={c.id}
                to={`/products?category=${c.id}`}
                className={`group rounded-2xl bg-white/95 p-6 shadow-pop transition-transform hover:-translate-y-1 ${i % 2 ? 'translate-y-8' : ''}`}
              >
                <div className={`mb-6 flex size-12 items-center justify-center rounded-xl bg-gradient-to-br text-lg font-bold ${TILE_COLORS[i % TILE_COLORS.length]}`}>{c.name[0]}</div>
                <p className="font-semibold text-stone-900">{c.name}</p>
                <p className="mt-1 flex items-center gap-1 text-sm text-brand-700">Shop now <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" /></p>
              </Link>
            ))}
            {!categories?.length &&
              [0, 1, 2, 3].map((i) => <div key={i} className={`h-40 rounded-2xl bg-white/10 ${i % 2 ? 'translate-y-8' : ''}`} />)}
          </div>
        </div>
      </div>
    </section>
  );
}

const PROMISES = [
  { icon: BadgeCheck, title: '100% genuine', text: 'Sourced from brands and authorised channels' },
  { icon: IndianRupee, title: 'Business pricing', text: 'Wholesale rates for verified accounts' },
  { icon: Truck, title: 'Quick dispatch', text: 'Orders packed and shipped promptly' },
  { icon: Headset, title: 'Real support', text: 'Talk to our team from your account' },
];

const STEPS = [
  { icon: ClipboardCheck, title: 'Register your business', text: 'Create an account with your contact details. It takes two minutes.' },
  { icon: BadgeCheck, title: 'Get verified', text: 'Our team reviews your application and approves your account.' },
  { icon: PackageCheck, title: 'Order at wholesale prices', text: 'Order in bulk, track every order and reorder in a few clicks.' },
];

export default function HomePage() {
  const { isAuthenticated } = useAuth();
  const categories = useCategories();
  const featured = useFeatured();
  const top = useTopSelling();
  const brands = useBrands();

  return (
    <>
      <Hero />

      <section className="border-b border-stone-200 bg-white">
        <div className="container-page grid grid-cols-2 gap-6 py-8 lg:grid-cols-4">
          {PROMISES.map(({ icon: Icon, title, text }) => (
            <div key={title} className="flex items-start gap-3">
              <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700"><Icon className="size-5" /></div>
              <div>
                <p className="text-sm font-semibold text-stone-900">{title}</p>
                <p className="text-xs text-stone-500 sm:text-sm">{text}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="container-page py-16">
        <SectionHeader title="Shop by category" subtitle="Everything your counter and salon chair needs" link={{ to: '/products', label: 'View all products' }} />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-6">
          {categories.isLoading
            ? Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-32" />)
            : categories.data?.map((c, i) => (
                <Link
                  key={c.id}
                  to={`/products?category=${c.id}`}
                  className={`group flex h-32 flex-col justify-between rounded-2xl bg-gradient-to-br p-4 transition-shadow hover:shadow-pop ${TILE_COLORS[i % TILE_COLORS.length]}`}
                >
                  <span className="text-2xl font-bold opacity-60">{c.name[0]}</span>
                  <span className="flex items-center justify-between text-sm font-semibold">
                    {c.name}
                    <ArrowRight className="size-4 opacity-0 transition-opacity group-hover:opacity-100" />
                  </span>
                </Link>
              ))}
        </div>
      </section>

      {(featured.isLoading || !!featured.data?.length) && (
        <section className="container-page pb-16">
          <SectionHeader title="Featured products" subtitle="Picked by our team for this season" link={{ to: '/products', label: 'Browse catalogue' }} />
          <ProductGrid products={featured.data?.slice(0, 8)} loading={featured.isLoading} count={4} />
        </section>
      )}

      <section className="bg-white py-16">
        <div className="container-page">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-2xl font-bold sm:text-3xl">How ordering works</h2>
            <p className="mt-2 text-stone-600">Built for parlours, salons and retailers who restock regularly.</p>
          </div>
          <ol className="mt-10 grid gap-6 md:grid-cols-3">
            {STEPS.map(({ icon: Icon, title, text }, i) => (
              <li key={title} className="relative rounded-2xl border border-stone-200 bg-stone-50 p-6">
                <span className="absolute right-5 top-5 text-4xl font-bold text-stone-200">{i + 1}</span>
                <div className="flex size-12 items-center justify-center rounded-xl bg-brand-800 text-white"><Icon className="size-6" /></div>
                <h3 className="mt-5 font-semibold">{title}</h3>
                <p className="mt-1 text-sm text-stone-600">{text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {(top.isLoading || !!top.data?.length) && (
        <section className="container-page py-16">
          <SectionHeader title="Best sellers" subtitle="What businesses reorder most" link={{ to: '/products?sort=popular', label: 'See more' }} />
          <ProductGrid products={top.data?.slice(0, 8)} loading={top.isLoading} count={4} />
        </section>
      )}

      {!!brands.data?.length && (
        <section className="container-page pb-16">
          <SectionHeader title="Brands we distribute" link={{ to: '/brands', label: 'All brands' }} />
          <div className="flex flex-wrap gap-3">
            {brands.data.slice(0, 16).map((b) => (
              <Link key={b.id} to={`/products?brand=${b.id}`} className="rounded-xl border border-stone-200 bg-white px-5 py-3 text-sm font-semibold text-stone-700 shadow-card hover:border-brand-300 hover:text-brand-800">
                {b.name}
              </Link>
            ))}
          </div>
        </section>
      )}

      {!isAuthenticated && (
        <section className="container-page">
          <div className="flex flex-col items-start gap-6 rounded-3xl bg-gradient-to-r from-accent-500 to-accent-600 p-8 text-white sm:p-12 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <h2 className="text-2xl font-bold text-white sm:text-3xl">Run a parlour, salon or shop?</h2>
              <p className="mt-2 max-w-xl text-accent-50">Open a business account to order at wholesale prices and track all your orders in one place.</p>
            </div>
            <ButtonLink to="/register" variant="light" size="lg">Register your business</ButtonLink>
          </div>
        </section>
      )}
    </>
  );
}
