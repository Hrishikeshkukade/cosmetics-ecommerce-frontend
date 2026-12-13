import { useState } from 'react';
import { Link } from 'react-router';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { ChevronRight, Undo2 } from 'lucide-react';
import { customerApi } from '@/api/endpoints';
import { formatDate, RETURN_REASON_LABEL } from '@/lib/format';
import { Card } from '@/components/ui/Display';
import { Pagination } from '@/components/ui/Controls';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/Feedback';
import { ReturnStatusBadge } from './returnUi';

export default function ReturnsPage() {
  const [page, setPage] = useState(0);
  const { data, isLoading, error, refetch } = useQuery({ queryKey: ['returns', 'mine', page], queryFn: () => customerApi.returns(page), placeholderData: keepPreviousData });
  if (error) return <ErrorState error={error} onRetry={() => refetch()} />;
  if (isLoading) return <Skeleton className="h-24" />;
  if (!data?.content.length) {
    return <EmptyState icon={<Undo2 className="size-6" />} title="No returns" description="Open a delivered order and choose “Return items” if something is wrong." />;
  }
  return (
    <div className="space-y-4">
      {data.content.map((r) => (
        <Link key={r.id} to={`/account/returns/${r.id}`} className="block">
          <Card className="flex items-center gap-4 p-4 hover:shadow-pop">
            <div className="min-w-0 flex-1">
              <p className="flex flex-wrap items-center gap-2 font-semibold">{r.returnNumber} <ReturnStatusBadge status={r.status} /></p>
              <p className="mt-1 text-sm text-stone-500">Order {r.orderNumber} · {formatDate(r.createdAt)} · {RETURN_REASON_LABEL[r.reason]}</p>
            </div>
            <ChevronRight className="size-5 text-stone-500" />
          </Card>
        </Link>
      ))}
      <Pagination page={data.number} totalPages={data.totalPages} onChange={setPage} />
    </div>
  );
}
