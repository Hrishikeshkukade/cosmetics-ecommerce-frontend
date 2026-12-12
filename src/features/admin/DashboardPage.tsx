import { Link } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, ArrowRight, IndianRupee, Package, ShoppingBag, UserCheck } from 'lucide-react';
import { adminApi } from '@/api/endpoints';
import { formatDateTime, formatNumber, formatPrice } from '@/lib/format';
import { ButtonLink } from '@/components/ui/Button';
import { Card, CardHeader, OrderStatusBadge, PageHeader, StatCard, Table } from '@/components/ui/Display';
import { ErrorState, Skeleton } from '@/components/ui/Feedback';
import { RevenueLine } from './charts';
import { fillDays, shortDay } from './chartUtils';
import { useBusinessStats } from './businessStats';

export default function DashboardPage() {
  const stats = useQuery({ queryKey: ['admin', 'dashboard'], queryFn: adminApi.dashboardStats });
  const revenue = useQuery({ queryKey: ['admin', 'revenue'], queryFn: adminApi.revenueSummary });
  const businesses = useBusinessStats();
  const trend = useQuery({ queryKey: ['admin', 'trend', 30], queryFn: () => adminApi.salesTrend(30) });
  const recent = useQuery({ queryKey: ['admin', 'recent-orders'], queryFn: adminApi.recentOrders });
  const lowStock = useQuery({ queryKey: ['admin', 'low-stock'], queryFn: () => adminApi.lowStock(10) });

  if (stats.error) return <ErrorState error={stats.error} onRetry={() => stats.refetch()} />;
  const s = stats.data;

  return (
    <>
      <PageHeader title="Dashboard" description="Today at Shree Samarth Distributors." actions={<ButtonLink to="/admin/products/new">Add product</ButtonLink>} />

      {!!businesses.data?.PENDING && (
        <Link to="/admin/businesses" className="mb-6 flex items-center gap-3 rounded-xl border border-accent-200 bg-accent-50 px-4 py-3 text-sm text-accent-700 hover:bg-accent-100">
          <UserCheck className="size-5" />
          <span className="flex-1"><strong>{businesses.data.PENDING}</strong> business{businesses.data.PENDING === 1 ? '' : 'es'} waiting for review</span>
          <ArrowRight className="size-4" />
        </Link>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {!s || !revenue.data ? (
          Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-28" />)
        ) : (
          <>
            <StatCard label="Revenue this month" value={formatPrice(revenue.data.month)} hint={`Today ${formatPrice(revenue.data.today)} · paid orders`} icon={<IndianRupee className="size-5" />} />
            <StatCard label="Orders" value={formatNumber(s.totalOrders)} hint={`${formatNumber(s.pendingOrders)} waiting to be confirmed`} icon={<ShoppingBag className="size-5" />} tone="accent" />
            <StatCard label="Active products" value={formatNumber(s.totalProducts)} hint={`${formatNumber(s.outOfStockProducts)} out of stock`} icon={<Package className="size-5" />} tone="success" />
            <StatCard label="Low stock" value={formatNumber(s.lowStockProducts)} hint="Products needing a reorder" icon={<AlertTriangle className="size-5" />} tone="danger" />
          </>
        )}
      </div>

      <Card className="mt-6">
        <CardHeader title="Sales, last 30 days" description="Paid orders, by the day they were placed" action={<Link to="/admin/analytics" className="text-sm font-semibold text-brand-700">Analytics →</Link>} />
        <div className="p-5">
          {trend.data ? (() => {
            const { labels, series } = fillDays(trend.data.dates, trend.data.sales, 30);
            return <RevenueLine labels={labels.map(shortDay)} values={series} />;
          })() : <Skeleton className="h-[280px]" />}
        </div>
      </Card>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1.4fr_1fr]">
        <Card>
          <CardHeader title="Recent orders" action={<Link to="/admin/orders" className="text-sm font-semibold text-brand-700">All orders →</Link>} />
          {recent.data?.length ? (
            <Table>
              <thead><tr><th>Order</th><th>Placed</th><th>Items</th><th>Total</th><th>Status</th></tr></thead>
              <tbody>
                {recent.data.map((o) => (
                  <tr key={o.id}>
                    <td><Link to={`/admin/orders/${o.id}`} className="font-semibold text-brand-800 hover:underline">{o.orderNumber}</Link></td>
                    <td className="text-stone-500">{formatDateTime(o.createdAt)}</td>
                    <td>{o.itemCount}</td>
                    <td className="font-medium">{formatPrice(o.totalAmount)}</td>
                    <td><OrderStatusBadge status={o.status} /></td>
                  </tr>
                ))}
              </tbody>
            </Table>
          ) : (
            <p className="p-5 text-sm text-stone-500">{recent.isLoading ? 'Loading…' : 'No orders yet.'}</p>
          )}
        </Card>

        <Card>
          <CardHeader title="Low stock" description="10 units or fewer" action={<Link to="/admin/products?stock=low" className="text-sm font-semibold text-brand-700">Products →</Link>} />
          {lowStock.data?.length ? (
            <ul className="divide-y divide-stone-100">
              {lowStock.data.slice(0, 8).map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-3 px-5 py-3">
                  <Link to={`/admin/products/${p.id}/edit`} className="min-w-0 truncate text-sm font-medium hover:text-brand-800">{p.name}</Link>
                  <span className={p.stockQuantity === 0 ? 'text-sm font-bold text-red-600' : 'text-sm font-semibold text-amber-700'}>
                    {p.stockQuantity === 0 ? 'Out of stock' : `${p.stockQuantity} left`}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="p-5 text-sm text-stone-500">{lowStock.isLoading ? 'Loading…' : 'All products are well stocked.'}</p>
          )}
        </Card>
      </div>
    </>
  );
}
