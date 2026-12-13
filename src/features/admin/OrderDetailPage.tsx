import { Link, useParams } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, FileText, Mail, MapPin, Phone, User } from 'lucide-react';
import { adminApi, orderApi } from '@/api/endpoints';
import type { OrderStatus } from '@/api/types';
import { errorMessage } from '@/lib/http';
import { useToast } from '@/lib/toast';
import { formatDate, formatDateTime, formatPrice, ORDER_NEXT_STATUS, ORDER_STATUS_LABEL, PAYMENT_METHOD_LABEL, PAYMENT_STATUS_LABEL } from '@/lib/format';
import { Button } from '@/components/ui/Button';
import { Badge, Card, CardHeader, OrderStatusBadge, Table } from '@/components/ui/Display';
import { ProductImage } from '@/components/ui/Controls';
import { ErrorState, PageSpinner } from '@/components/ui/Feedback';
import { useConfirm } from '@/components/ui/Overlay';
import { OrderTimeline } from '@/components/product/OrderTimeline';
import { StatusHistory } from '@/components/product/StatusHistory';

const ACTION_LABEL: Record<OrderStatus, string> = {
  PENDING: 'Mark pending',
  CONFIRMED: 'Confirm order',
  PROCESSING: 'Start packing',
  PACKED: 'Mark packed',
  SHIPPED: 'Mark shipped',
  OUT_FOR_DELIVERY: 'Out for delivery',
  DELIVERED: 'Mark delivered',
  CANCELLED: 'Cancel order',
  RETURN_REQUESTED: 'Return requested',
  RETURNED: 'Returned',
  REFUNDED: 'Refunded',
};

export default function AdminOrderDetailPage() {
  const id = Number(useParams().id);
  const queryClient = useQueryClient();
  const toast = useToast();
  const confirm = useConfirm();
  const order = useQuery({ queryKey: ['admin', 'order', id], queryFn: () => orderApi.get(id) });

  const update = useMutation({
    mutationFn: (status: OrderStatus) => adminApi.updateOrderStatus(id, status),
    onSuccess: (updated) => {
      queryClient.setQueryData(['admin', 'order', id], updated);
      queryClient.invalidateQueries({ queryKey: ['admin'] });
      toast.success(`Order ${ORDER_STATUS_LABEL[updated.status].toLowerCase()}`);
    },
    onError: (e) => toast.error('Status not changed', errorMessage(e)),
  });

  if (order.isLoading) return <PageSpinner />;
  if (order.error || !order.data) return <ErrorState error={order.error} onRetry={() => order.refetch()} />;
  const o = order.data;
  const next = ORDER_NEXT_STATUS[o.status];

  const change = async (status: OrderStatus) => {
    if (status === 'CANCELLED') {
      const ok = await confirm({ title: `Cancel order ${o.orderNumber}?`, description: 'The stock will be returned to inventory and the customer will be emailed. This cannot be undone.', confirmLabel: 'Cancel order' });
      if (!ok) return;
    }
    if (status === 'DELIVERED' && o.paymentMethod === 'CASH_ON_DELIVERY') {
      const ok = await confirm({ title: 'Mark as delivered?', description: 'Pay-on-delivery orders are marked as paid when delivered.', confirmLabel: 'Mark delivered', tone: 'primary' });
      if (!ok) return;
    }
    update.mutate(status);
  };

  return (
    <div className="space-y-6">
      <Link to="/admin/orders" className="inline-flex items-center gap-1 text-sm font-medium text-stone-600 hover:text-stone-900">
        <ArrowLeft className="size-4" /> Orders
      </Link>

      <Card>
        <CardHeader
          title={<span className="flex flex-wrap items-center gap-2">Order {o.orderNumber} <OrderStatusBadge status={o.status} /></span>}
          description={`Placed ${formatDateTime(o.createdAt)}${o.updatedAt ? ` · updated ${formatDateTime(o.updatedAt)}` : ''}`}
          action={
            next.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {next.map((s) => (
                  <Button key={s} size="sm" variant={s === 'CANCELLED' ? 'outline' : s === next[0] ? 'primary' : 'secondary'} className={s === 'CANCELLED' ? 'text-red-600' : undefined} loading={update.isPending && update.variables === s} disabled={update.isPending} onClick={() => change(s)}>
                    {ACTION_LABEL[s]}
                  </Button>
                ))}
              </div>
            )
          }
        />
        <div className="px-5 py-6"><OrderTimeline status={o.status} /></div>
      </Card>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <Card>
          <CardHeader title="Items" description={`${o.orderItems.length} products · ${o.orderItems.reduce((n, i) => n + i.quantity, 0)} units`} />
          <Table>
            <thead><tr><th>Product</th><th className="text-right">Unit price</th><th className="text-right">Qty</th><th className="text-right">Subtotal</th></tr></thead>
            <tbody>
              {o.orderItems.map((i) => (
                <tr key={i.id}>
                  <td>
                    <div className="flex items-center gap-3">
                      <ProductImage src={i.productImage} alt={i.productName} className="size-10 shrink-0 rounded-lg" />
                      <Link to={`/admin/products/${i.productId}/edit`} className="font-medium hover:text-brand-800">{i.productName}</Link>
                    </div>
                  </td>
                  <td className="text-right">{formatPrice(i.price)}</td>
                  <td className="text-right">{i.quantity}{i.freeQuantity ? <span className="text-emerald-700"> + {i.freeQuantity} free</span> : null}</td>
                  <td className="text-right font-semibold">{formatPrice(i.subtotal)}</td>
                </tr>
              ))}
            </tbody>
          </Table>
          <div className="flex justify-between border-t border-stone-200 px-5 py-4">
            <span className="font-semibold">Order total</span>
            <span className="text-lg font-bold">{formatPrice(o.totalAmount)}</span>
          </div>
        </Card>

        <div className="space-y-6">
          <Card className="p-5">
            <h3 className="font-semibold">Customer</h3>
            <ul className="mt-3 space-y-2 text-sm text-stone-700">
              <li className="flex gap-2"><User className="mt-0.5 size-4 shrink-0 text-stone-500" />{o.customerName} <span className="text-stone-500">(@{o.username})</span></li>
              <li className="flex gap-2"><Phone className="mt-0.5 size-4 shrink-0 text-stone-500" /><a href={`tel:${o.customerPhone}`} className="hover:underline">{o.customerPhone}</a></li>
              {o.customerEmail && <li className="flex gap-2"><Mail className="mt-0.5 size-4 shrink-0 text-stone-500" /><a href={`mailto:${o.customerEmail}`} className="break-all hover:underline">{o.customerEmail}</a></li>}
              <li className="flex gap-2"><MapPin className="mt-0.5 size-4 shrink-0 text-stone-500" />{o.shippingAddress}, {o.shippingCity}, {o.shippingState} {o.shippingZipCode}, {o.shippingCountry}</li>
            </ul>
          </Card>
          <Card className="p-5">
            <h3 className="font-semibold">Payment</h3>
            <div className="mt-3 flex items-center justify-between text-sm">
              <span>{PAYMENT_METHOD_LABEL[o.paymentMethod]}</span>
              <Badge tone={o.paymentStatus === 'PAID' ? 'success' : 'neutral'}>{PAYMENT_STATUS_LABEL[o.paymentStatus]}</Badge>
            </div>
            {o.paymentDueDate && <p className="mt-2 text-sm text-stone-600">Payment due {formatDate(o.paymentDueDate)}</p>}
            {o.paymentReference && <p className="mt-1 truncate font-mono text-xs text-stone-500">{o.paymentReference}</p>}
            {o.status !== 'CANCELLED' && (
              <Button variant="outline" size="sm" className="mt-4 w-full" icon={<FileText className="size-4" />} onClick={() => orderApi.invoice(o.id, o.orderNumber).catch((e) => toast.error('Invoice not available', errorMessage(e)))}>
                Download GST invoice
              </Button>
            )}
          </Card>
          {!!o.history?.length && <Card className="p-5"><h3 className="mb-3 font-semibold">History</h3><StatusHistory history={o.history} /></Card>}
          {o.notes && (
            <Card className="p-5">
              <h3 className="font-semibold">Customer notes</h3>
              <p className="mt-2 whitespace-pre-line text-sm text-stone-700">{o.notes}</p>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
