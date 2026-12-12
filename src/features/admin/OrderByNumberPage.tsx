import { Navigate, useParams } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { orderApi } from '@/api/endpoints';
import { ErrorState, PageSpinner } from '@/components/ui/Feedback';

/** Stock history refers to orders by number; this opens the order. */
export default function OrderByNumberPage() {
  const { number = '' } = useParams();
  const order = useQuery({ queryKey: ['order-number', number], queryFn: () => orderApi.byNumber(number) });
  if (order.data) return <Navigate to={`/admin/orders/${order.data.id}`} replace />;
  if (order.error) return <ErrorState error={order.error} title={`Order ${number} not found`} onRetry={() => order.refetch()} />;
  return <PageSpinner />;
}
