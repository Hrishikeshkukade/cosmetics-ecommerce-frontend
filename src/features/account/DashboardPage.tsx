import { Link } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { CalendarDays, IndianRupee, Landmark, PackageOpen } from 'lucide-react';
import { accountApi, assistantApi, catalogApi, customerApi } from '@/api/endpoints';
import { ApiError } from '@/lib/http';
import { formatDay, formatPrice } from '@/lib/format';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader, OrderStatusBadge, PageHeader, StatCard } from '@/components/ui/Display';
import { ErrorState, Skeleton } from '@/components/ui/Feedback';
import { useToast } from '@/lib/toast';
import { useAddToCart } from '@/components/product/useProductActions';
import { RevenueBars } from '@/features/admin/charts';
import { monthLabel } from '@/features/admin/chartUtils';
import type { DashboardOrder } from '@/api/types';

function OrderList({ orders, empty }: { orders: DashboardOrder[]; empty: string }) {
  if (!orders.length) return <p className="p-5 text-sm text-stone-500">{empty}</p>;
  return (
    <ul className="divide-y divide-stone-100">
      {orders.map((o) => (
        <li key={o.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-sm">
          <Link to={`/account/orders/${o.id}`} className="font-semibold text-brand-800 hover:underline">{o.orderNumber}</Link>
          <span className="text-stone-500">{formatDay(o.createdAt.slice(0, 10))} · {o.items} item{o.items === 1 ? '' : 's'}</span>
          <span className="font-medium">{formatPrice(o.total)}</span>
          <OrderStatusBadge status={o.status} />
        </li>
      ))}
    </ul>
  );
}

export default function AccountDashboardPage() {
  const dash = useQuery({ queryKey: ['account', 'dashboard'], queryFn: accountApi.dashboard });
  const credit = useQuery({ queryKey: ['credit', 'my', 0], queryFn: () => customerApi.credit(0), retry: false });
  const recs = useQuery({ queryKey: ['assistant', 'recommendations'], queryFn: () => assistantApi.recommendations(), retry: false });
  const addToCart = useAddToCart();
  const toast = useToast();

  const reorder = async (productId: number) => {
    try {
      const p = await catalogApi.product(productId);
      addToCart(p);
    } catch (e) {
      toast.error('Could not add to cart', e instanceof ApiError ? e.message : 'Try again.');
    }
  };

  if (dash.error) return <ErrorState error={dash.error} onRetry={() => dash.refetch()} />;
  const d = dash.data;
  const c = credit.data?.summary;
  const change = d && d.spendLastMonth > 0 ? Math.round(((d.spendThisMonth - d.spendLastMonth) / d.spendLastMonth) * 100) : null;

  return (
    <>
      <PageHeader title="Dashboard" description="Your business at a glance." />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {!d ? (
          Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-28" />)
        ) : (
          <>
            <StatCard label="Spent this month" value={formatPrice(d.spendThisMonth)} hint={change === null ? `Last month ${formatPrice(d.spendLastMonth)}` : `${change >= 0 ? '+' : ''}${change}% vs last month`} icon={<IndianRupee className="size-5" />} />
            <StatCard label="Open orders" value={d.openOrders} hint="Not yet delivered" icon={<PackageOpen className="size-5" />} tone="accent" />
            <StatCard label="Last order" value={d.lastOrderDate ? formatDay(d.lastOrderDate) : 'None yet'} icon={<CalendarDays className="size-5" />} tone="neutral" />
            {c?.enabled ? (
              <StatCard label="Credit available" value={formatPrice(c.available)} hint={c.overdue > 0 ? `${formatPrice(c.overdue)} overdue` : `${formatPrice(c.outstanding)} owed`} icon={<Landmark className="size-5" />} tone={c.overdue > 0 ? 'danger' : 'success'} />
            ) : (
              <StatCard label="Credit" value="Not enabled" hint="Ask us about credit terms" icon={<Landmark className="size-5" />} tone="neutral" />
            )}
          </>
        )}
      </div>

      <Card className="mt-6">
        <CardHeader title="Spending, last 6 months" description="Orders placed, excluding cancelled" />
        <div className="p-5">
          {d ? <RevenueBars labels={d.monthlySpend.map((m) => monthLabel(m.month))} values={d.monthlySpend.map((m) => m.total)} height={220} /> : <Skeleton className="h-[220px]" />}
        </div>
      </Card>

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader title="Current orders" action={<Link to="/account/orders" className="text-sm font-semibold text-brand-700">All orders →</Link>} />
          <OrderList orders={d?.currentOrders ?? []} empty={d ? 'Nothing in progress.' : 'Loading…'} />
        </Card>
        <Card>
          <CardHeader title="Recent orders" />
          <OrderList orders={d?.recentOrders ?? []} empty={d ? 'No orders yet.' : 'Loading…'} />
        </Card>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader title="Frequently ordered" description="Reorder in one click" />
          {d?.frequentProducts.length ? (
            <ul className="divide-y divide-stone-100">
              {d.frequentProducts.map((p) => (
                <li key={p.productId} className="flex items-center justify-between gap-3 px-5 py-3">
                  <div className="min-w-0">
                    <Link to={`/products/${p.productId}`} className="block truncate text-sm font-medium hover:text-brand-800">{p.name}</Link>
                    <p className="text-xs text-stone-500">{p.units} units over {p.orders} order{p.orders === 1 ? '' : 's'}</p>
                  </div>
                  <Button size="sm" variant="secondary" onClick={() => reorder(p.productId)}>Add to cart</Button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="p-5 text-sm text-stone-500">{d ? 'Products you order often will appear here.' : 'Loading…'}</p>
          )}
        </Card>
        <Card>
          <CardHeader title="Suggested for you" description="Based on what similar businesses buy" />
          {recs.data?.length ? (
            <ul className="divide-y divide-stone-100">
              {recs.data.slice(0, 5).map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-3 px-5 py-3">
                  <div className="min-w-0">
                    <Link to={`/products/${p.id}`} className="block truncate text-sm font-medium hover:text-brand-800">{p.name}</Link>
                    <p className="text-xs text-stone-500">{formatPrice(p.unitPrice)}{p.reason ? ` · ${p.reason}` : ''}</p>
                  </div>
                  <Button size="sm" variant="secondary" onClick={() => reorder(p.id)}>Add to cart</Button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="p-5 text-sm text-stone-500">{recs.isLoading ? 'Loading…' : 'No suggestions yet.'}</p>
          )}
        </Card>
      </div>

      {!!d?.topBrands.length && (
        <Card className="mt-6">
          <CardHeader title="Your top brands" description="By spend" />
          <ul className="flex flex-wrap gap-2 p-5">
            {d.topBrands.map((b) => (
              <li key={b.brand} className="rounded-full bg-brand-50 px-3 py-1 text-sm text-brand-800">{b.brand} · {formatPrice(b.total)}</li>
            ))}
          </ul>
        </Card>
      )}
    </>
  );
}
