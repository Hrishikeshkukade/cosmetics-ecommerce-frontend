import { Link } from 'react-router';
import { useBrands } from '@/api/queries';
import { PageHeader } from '@/components/ui/Display';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/Feedback';

export default function BrandsPage() {
  const { data, isLoading, error, refetch } = useBrands();
  return (
    <div className="container-page py-10">
      <PageHeader title="Brands" description="Trusted names in beauty and professional salon care." />
      {error ? (
        <ErrorState error={error} onRetry={() => refetch()} />
      ) : isLoading ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">{Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="h-36" />)}</div>
      ) : !data?.length ? (
        <EmptyState title="No brands yet" description="Brands will appear here once they are added to the catalogue." />
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {data.map((b) => (
            <Link key={b.id} to={`/products?brand=${b.id}`} className="group flex flex-col items-center justify-center rounded-2xl border border-stone-200 bg-white p-6 text-center shadow-card hover:border-brand-300 hover:shadow-pop">
              {b.logoUrl ? (
                <img src={b.logoUrl} alt="" className="h-14 w-auto object-contain" loading="lazy" />
              ) : (
                <span className="flex size-14 items-center justify-center rounded-full bg-brand-50 text-xl font-bold text-brand-700">{b.name[0]}</span>
              )}
              <p className="mt-3 font-semibold text-stone-900 group-hover:text-brand-800">{b.name}</p>
              {b.description && <p className="mt-1 line-clamp-2 text-xs text-stone-500">{b.description}</p>}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
