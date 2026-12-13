import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Download, ShoppingBag } from 'lucide-react';
import { adminApi } from '@/api/endpoints';
import type { OrderStatus } from '@/api/types';
import { formatDateTime, formatPrice, ORDER_STATUS_LABEL, PAYMENT_STATUS_LABEL } from '@/lib/format';
import { Badge, Card, OrderStatusBadge, PageHeader, Table } from '@/components/ui/Display';
import { Pagination, Tabs } from '@/components/ui/Controls';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/Feedback';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/lib/toast';
import { ApiError } from '@/lib/http';

const STATUSES: (OrderStatus | 'ALL')[] = ['ALL', 'PENDING', 'CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'CANCELLED'];

const isoDay = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);

/** Download the web orders as a sheet for the billing software (Medivision). */
function ExportPanel() {
  const toast = useToast();
  const today = isoDay(new Date());
  const [from, setFrom] = useState(today);
  const [to, setTo] = useState(today);
  const [busy, setBusy] = useState(false);
  const run = async (format: 'xlsx' | 'csv') => {
    setBusy(true);
    try {
      await adminApi.exportOrders(from, to, format);
    } catch (e) {
      toast.error('Could not export', e instanceof ApiError ? e.message : 'Try again.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <Card className="mb-4 flex flex-wrap items-end gap-3 p-4">
      <div className="min-w-48 flex-1">
        <p className="font-semibold">Export for billing software</p>
        <p className="text-sm text-stone-600">One row per product, ready to enter in Medivision.</p>
      </div>
      <label className="text-sm">From<input type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} className="mt-1 block h-10 rounded-lg border border-stone-300 px-2" /></label>
      <label className="text-sm">To<input type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} className="mt-1 block h-10 rounded-lg border border-stone-300 px-2" /></label>
      <Button icon={<Download className="size-4" />} loading={busy} disabled={!from || !to} onClick={() => run('xlsx')}>Excel</Button>
      <Button variant="secondary" loading={busy} disabled={!from || !to} onClick={() => run('csv')}>CSV</Button>
    </Card>
  );
}

export default function OrdersPage() {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const status = (STATUSES.includes(params.get('status') as OrderStatus) ? params.get('status') : 'ALL') as OrderStatus | 'ALL';
  const page = Math.max(0, Number(params.get('page') ?? 1) - 1) || 0;
  const stats = useQuery({ queryKey: ['admin', 'order-stats'], queryFn: adminApi.orderStats });
  const orders = useQuery({
    queryKey: ['admin', 'orders', status, page],
    queryFn: () => adminApi.orders(page, 20, status === 'ALL' ? undefined : status),
    placeholderData: keepPreviousData,
  });

  const counts: Partial<Record<OrderStatus | 'ALL', number>> = stats.data
    ? {
        ALL: stats.data.totalOrders,
        PENDING: stats.data.pendingOrders,
        CONFIRMED: stats.data.confirmedOrders,
        SHIPPED: stats.data.shippedOrders,
        DELIVERED: stats.data.deliveredOrders,
        CANCELLED: stats.data.cancelledOrders,
      }
    : {};

  const setStatus = (s: OrderStatus | 'ALL') => setParams(s === 'ALL' ? {} : { status: s });

  return (
    <>
      <PageHeader title="Orders" description="Confirm, pack and ship customer orders." />
      <ExportPanel />
      <Card>
        <div className="px-2 pt-2">
          <Tabs value={status} onChange={setStatus} items={STATUSES.map((s) => ({ value: s, label: s === 'ALL' ? 'All' : ORDER_STATUS_LABEL[s], count: counts[s] }))} />
        </div>
        {orders.error ? (
          <div className="p-5"><ErrorState error={orders.error} onRetry={() => orders.refetch()} /></div>
        ) : orders.isLoading ? (
          <div className="space-y-2 p-5">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-12" />)}</div>
        ) : !orders.data?.content.length ? (
          <div className="p-5"><EmptyState icon={<ShoppingBag className="size-6" />} title="No orders here" description={status === 'ALL' ? 'Orders will appear as customers place them.' : `No ${ORDER_STATUS_LABEL[status as OrderStatus].toLowerCase()} orders.`} /></div>
        ) : (
          <Table className={orders.isPlaceholderData ? 'opacity-60' : undefined}>
            <thead>
              <tr><th>Order</th><th>Customer</th><th>Placed</th><th>Items</th><th>Total</th><th>Payment</th><th>Status</th></tr>
            </thead>
            <tbody>
              {orders.data.content.map((o) => (
                <tr key={o.id} className="cursor-pointer" onClick={() => navigate(`/admin/orders/${o.id}`)}>
                  <td className="font-semibold text-brand-800">{o.orderNumber}</td>
                  <td>
                    <p className="font-medium">{o.customerName}</p>
                    <p className="text-xs text-stone-500">{o.shippingCity} · {o.customerPhone}</p>
                  </td>
                  <td className="text-stone-500">{formatDateTime(o.createdAt)}</td>
                  <td>{o.orderItems.reduce((n, i) => n + i.quantity, 0)} units</td>
                  <td className="font-semibold">{formatPrice(o.totalAmount)}</td>
                  <td><Badge tone={o.paymentStatus === 'PAID' ? 'success' : 'neutral'}>{PAYMENT_STATUS_LABEL[o.paymentStatus]}</Badge></td>
                  <td><OrderStatusBadge status={o.status} /></td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
        {orders.data && orders.data.totalPages > 1 && (
          <div className="border-t border-stone-100 p-4">
            <Pagination page={orders.data.number} totalPages={orders.data.totalPages} onChange={(p) => setParams({ ...(status !== 'ALL' && { status }), ...(p > 0 && { page: String(p + 1) }) })} />
          </div>
        )}
      </Card>
    </>
  );
}
