import { Link, useLocation, useParams } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, CheckCircle2, MapPin, Phone } from 'lucide-react';
import { orderApi } from '@/api/endpoints';
import { qk } from '@/api/queries';
import { ApiError } from '@/lib/http';
import { useToast } from '@/lib/toast';
import { canCustomerCancel, formatDateTime, formatPrice, PAYMENT_METHOD_LABEL, PAYMENT_STATUS_LABEL } from '@/lib/format';
import { Button, ButtonLink } from '@/components/ui/Button';
import { Card, CardHeader, OrderStatusBadge } from '@/components/ui/Display';
import { ProductImage } from '@/components/ui/Controls';
import { EmptyState, ErrorState, PageSpinner } from '@/components/ui/Feedback';
import { useConfirm } from '@/components/ui/Overlay';
import { OrderTimeline } from '@/components/product/OrderTimeline';

export default function OrderDetailPage() {
  const id = Number(useParams().id);
  const placed = (useLocation().state as { placed?: boolean } | null)?.placed;
  const queryClient = useQueryClient();
  const toast = useToast();
  const confirm = useConfirm();
  const { data: order, isLoading, error, refetch } = useQuery({ queryKey: qk.order(id), queryFn: () => orderApi.get(id) });

  const cancel = useMutation({
    mutationFn: () => orderApi.cancel(id),
    onSuccess: (updated) => {
      queryClient.setQueryData(qk.order(id), updated);
      queryClient.invalidateQueries({ queryKey: ['orders', 'mine'] });
      toast.success('Order cancelled', 'Stock has been released.');
    },
    onError: (e) => toast.error('Could not cancel the order', e instanceof ApiError ? e.message : undefined),
  });

  if (isLoading) return <PageSpinner />;
  if (error instanceof ApiError && error.status === 404) {
    return <EmptyState title="Order not found" action={<ButtonLink to="/account/orders">Back to orders</ButtonLink>} />;
  }
  if (error || !order) return <ErrorState error={error} onRetry={() => refetch()} />;

  return (
    <div className="space-y-6">
      <Link to="/account/orders" className="inline-flex items-center gap-1 text-sm font-medium text-stone-600 hover:text-stone-900">
        <ArrowLeft className="size-4" /> All orders
      </Link>

      {placed && (
        <div className="flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-emerald-900">
          <CheckCircle2 className="mt-0.5 size-6 shrink-0 text-emerald-600" />
          <div>
            <p className="font-semibold">Thank you! Your order has been placed.</p>
            <p className="mt-0.5 text-sm">Our team will confirm it shortly. You can follow its progress here.</p>
          </div>
        </div>
      )}

      <Card>
        <CardHeader
          title={<span className="flex flex-wrap items-center gap-2">Order {order.orderNumber} <OrderStatusBadge status={order.status} /></span>}
          description={`Placed ${formatDateTime(order.createdAt)}`}
          action={
            canCustomerCancel(order.status) && (
              <Button
                variant="outline"
                size="sm"
                loading={cancel.isPending}
                onClick={async () => {
                  if (await confirm({ title: 'Cancel this order?', description: 'This cannot be undone. Place a new order if you change your mind.', confirmLabel: 'Cancel order' })) cancel.mutate();
                }}
              >
                Cancel order
              </Button>
            )
          }
        />
        <div className="px-5 py-6">
          <OrderTimeline status={order.status} />
        </div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <Card>
          <CardHeader title="Items" />
          <ul className="divide-y divide-stone-100">
            {order.orderItems.map((item) => (
              <li key={item.id} className="flex items-center gap-4 px-5 py-4">
                <ProductImage src={item.productImage} alt={item.productName} className="size-14 shrink-0 rounded-lg border border-stone-200" />
                <div className="min-w-0 flex-1">
                  <Link to={`/products/${item.productId}`} className="line-clamp-2 font-medium hover:text-brand-800">{item.productName}</Link>
                  <p className="text-sm text-stone-500">{item.quantity} × {formatPrice(item.price)}</p>
                </div>
                <p className="font-semibold">{formatPrice(item.subtotal)}</p>
              </li>
            ))}
          </ul>
          <div className="flex justify-between border-t border-stone-200 px-5 py-4 text-base">
            <span className="font-semibold">Total</span>
            <span className="font-bold">{formatPrice(order.totalAmount)}</span>
          </div>
        </Card>

        <div className="space-y-6">
          <Card className="p-5">
            <h3 className="font-semibold">Delivery</h3>
            <p className="mt-3 font-medium">{order.customerName}</p>
            <p className="mt-1 flex gap-2 text-sm text-stone-600"><MapPin className="mt-0.5 size-4 shrink-0" />{order.shippingAddress}, {order.shippingCity}, {order.shippingState} {order.shippingZipCode}</p>
            <p className="mt-1 flex gap-2 text-sm text-stone-600"><Phone className="mt-0.5 size-4 shrink-0" />{order.customerPhone}</p>
          </Card>
          <Card className="p-5">
            <h3 className="font-semibold">Payment</h3>
            <dl className="mt-3 space-y-2 text-sm">
              <div className="flex justify-between"><dt className="text-stone-500">Method</dt><dd className="font-medium">{PAYMENT_METHOD_LABEL[order.paymentMethod]}</dd></div>
              <div className="flex justify-between"><dt className="text-stone-500">Status</dt><dd className="font-medium">{PAYMENT_STATUS_LABEL[order.paymentStatus]}</dd></div>
            </dl>
          </Card>
          {order.notes && (
            <Card className="p-5">
              <h3 className="font-semibold">Notes</h3>
              <p className="mt-2 whitespace-pre-line text-sm text-stone-600">{order.notes}</p>
            </Card>
          )}
          <p className="text-sm text-stone-500">Questions about this order? <Link to="/account/support" className="font-semibold text-brand-700">Chat with us</Link>.</p>
        </div>
      </div>
    </div>
  );
}
