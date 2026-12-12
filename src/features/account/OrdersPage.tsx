import { useState } from 'react';
import { Link } from 'react-router';
import { useQuery, keepPreviousData } from '@tanstack/react-query';
import { ChevronRight, Package } from 'lucide-react';
import { orderApi } from '@/api/endpoints';
import { qk } from '@/api/queries';
import { formatDate, formatPrice } from '@/lib/format';
import { ButtonLink } from '@/components/ui/Button';
import { Card, OrderStatusBadge } from '@/components/ui/Display';
import { Pagination } from '@/components/ui/Controls';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/Feedback';

export default function OrdersPage() {
  const [page, setPage] = useState(0);
  const { data, isLoading, error, refetch } = useQuery({ queryKey: qk.myOrders(page), queryFn: () => orderApi.mine(page, 10), placeholderData: keepPreviousData });

  if (error) return <ErrorState error={error} onRetry={() => refetch()} />;
  if (isLoading) return <div className="space-y-3">{Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-24" />)}</div>;
  if (!data?.content.length) {
    return <EmptyState icon={<Package className="size-6" />} title="No orders yet" description="Orders you place will appear here." action={<ButtonLink to="/products">Start shopping</ButtonLink>} />;
  }

  return (
    <div className="space-y-4">
      {data.content.map((order) => (
        <Link key={order.id} to={`/account/orders/${order.id}`} className="block">
          <Card className="flex flex-wrap items-center gap-4 p-4 transition-shadow hover:shadow-pop sm:p-5">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <p className="font-semibold text-stone-900">{order.orderNumber}</p>
                <OrderStatusBadge status={order.status} />
              </div>
              <p className="mt-1 text-sm text-stone-500">
                {formatDate(order.createdAt)} · {order.orderItems.length} product{order.orderItems.length === 1 ? '' : 's'}
              </p>
              <p className="mt-1 truncate text-sm text-stone-600">{order.orderItems.map((i) => i.productName).join(', ')}</p>
            </div>
            <div className="flex items-center gap-3">
              <p className="text-lg font-bold">{formatPrice(order.totalAmount)}</p>
              <ChevronRight className="size-5 text-stone-400" />
            </div>
          </Card>
        </Link>
      ))}
      <Pagination page={data.number} totalPages={data.totalPages} onChange={setPage} />
    </div>
  );
}
