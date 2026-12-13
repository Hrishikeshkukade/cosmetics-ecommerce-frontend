import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { adminApi } from '@/api/endpoints';
import { formatNumber, formatPrice, ORDER_STATUS_LABEL } from '@/lib/format';
import type { OrderStatus } from '@/api/types';
import { Card, CardHeader, PageHeader, StatCard, Table } from '@/components/ui/Display';
import { Select } from '@/components/ui/Form';
import { EmptyState, Skeleton } from '@/components/ui/Feedback';
import { Donut, RevenueBars, RevenueLine } from './charts';
import { fillDays, monthLabel, shortDay } from './chartUtils';

export default function AnalyticsPage() {
  const [days, setDays] = useState(30);
  const revenue = useQuery({ queryKey: ['admin', 'revenue'], queryFn: adminApi.revenueSummary });
  const trend = useQuery({ queryKey: ['admin', 'trend', days], queryFn: () => adminApi.salesTrend(days) });
  const monthly = useQuery({ queryKey: ['admin', 'monthly', 6], queryFn: () => adminApi.monthly(6) });
  const top = useQuery({ queryKey: ['admin', 'top-products'], queryFn: () => adminApi.topProducts(10) });
  const categories = useQuery({ queryKey: ['admin', 'category-distribution'], queryFn: adminApi.categoryDistribution });
  const statuses = useQuery({ queryKey: ['admin', 'status-distribution'], queryFn: adminApi.orderStatusDistribution });
  const brands = useQuery({ queryKey: ['admin', 'brand-performance'], queryFn: adminApi.brandPerformance });

  const statusData = Object.fromEntries(Object.entries(statuses.data ?? {}).map(([k, v]) => [ORDER_STATUS_LABEL[k as OrderStatus] ?? k, v]));
  const brandRows = Object.entries(brands.data?.brands ?? {}).sort((a, b) => b[1].totalRevenue - a[1].totalRevenue);
  const r = revenue.data;

  return (
    <>
      <PageHeader title="Analytics" description="Revenue counts paid orders. Product, category and brand figures count every order that was not cancelled." />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {r ? (
          <>
            <StatCard label="Today" value={formatPrice(r.today)} />
            <StatCard label="Last 7 days" value={formatPrice(r.week)} tone="accent" />
            <StatCard label="This month" value={formatPrice(r.month)} tone="success" />
            <StatCard label="All time" value={formatPrice(r.total)} tone="neutral" />
          </>
        ) : (
          Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-24" />)
        )}
      </div>

      <Card className="mt-6">
        <CardHeader
          title="Daily revenue"
          action={
            <Select value={days} onChange={(e) => setDays(Number(e.target.value))} className="h-9 w-36" aria-label="Period">
              <option value={7}>Last 7 days</option>
              <option value={30}>Last 30 days</option>
              <option value={90}>Last 90 days</option>
            </Select>
          }
        />
        <div className="p-5">
          {trend.data ? (() => {
            const { labels, series } = fillDays(trend.data.dates, trend.data.sales, days);
            return <RevenueLine labels={labels.map(shortDay)} values={series} height={300} />;
          })() : <Skeleton className="h-[300px]" />}
        </div>
      </Card>

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader title="Monthly revenue" description="Last 6 months" />
          <div className="p-5">
            {monthly.data ? (monthly.data.months.length ? <RevenueBars labels={monthly.data.months.map(monthLabel)} values={monthly.data.sales} /> : <EmptyState title="No paid orders yet" />) : <Skeleton className="h-[280px]" />}
          </div>
        </Card>
        <Card>
          <CardHeader title="Orders by status" />
          <div className="p-5">
            {statuses.data ? (Object.keys(statusData).length ? <Donut data={statusData} height={280} format={formatNumber} /> : <EmptyState title="No orders yet" />) : <Skeleton className="h-[280px]" />}
          </div>
        </Card>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <Card>
          <CardHeader title="Top products" description="By units sold" />
          {top.data?.length ? (
            <Table>
              <thead><tr><th>#</th><th>Product</th><th className="text-right">Units</th><th className="text-right">Revenue</th></tr></thead>
              <tbody>
                {top.data.map((p, i) => (
                  <tr key={p.id}>
                    <td className="text-stone-500">{i + 1}</td>
                    <td><p className="font-medium">{p.name}</p><p className="text-xs text-stone-500">{p.brand} · {p.category}</p></td>
                    <td className="text-right">{formatNumber(p.soldCount)}</td>
                    <td className="text-right font-semibold">{formatPrice(p.revenue)}</td>
                  </tr>
                ))}
              </tbody>
            </Table>
          ) : (
            <p className="p-5 text-sm text-stone-500">{top.isLoading ? 'Loading…' : 'No sales yet.'}</p>
          )}
        </Card>
        <Card>
          <CardHeader title="Units sold by category" />
          <div className="p-5">
            {categories.data ? (Object.keys(categories.data).length ? <Donut data={categories.data} format={(v) => `${formatNumber(v)} units`} /> : <EmptyState title="No sales yet" />) : <Skeleton className="h-[260px]" />}
          </div>
        </Card>
      </div>

      <Card className="mt-6">
        <CardHeader title="Brand performance" />
        {brandRows.length ? (
          <Table>
            <thead><tr><th>Brand</th><th className="text-right">Products sold</th><th className="text-right">Units</th><th className="text-right">Revenue</th></tr></thead>
            <tbody>
              {brandRows.map(([name, b]) => (
                <tr key={name}>
                  <td className="font-medium">{name}</td>
                  <td className="text-right">{formatNumber(b.productCount)}</td>
                  <td className="text-right">{formatNumber(b.totalSold)}</td>
                  <td className="text-right font-semibold">{formatPrice(b.totalRevenue)}</td>
                </tr>
              ))}
            </tbody>
          </Table>
        ) : (
          <p className="p-5 text-sm text-stone-500">{brands.isLoading ? 'Loading…' : 'No sales yet.'}</p>
        )}
      </Card>
    </>
  );
}
