import { useQuery } from '@tanstack/react-query';
import { Landmark } from 'lucide-react';
import { customerApi } from '@/api/endpoints';
import { ApiError } from '@/lib/http';
import { EmptyState, ErrorState, PageSpinner } from '@/components/ui/Feedback';
import { CreditView } from './CreditView';

export default function MyCreditPage() {
  const q = useQuery({ queryKey: ['credit', 'mine'], queryFn: () => customerApi.credit(), retry: false });
  if (q.isLoading) return <PageSpinner />;
  if (q.error instanceof ApiError && q.error.status === 404) {
    return <EmptyState icon={<Landmark className="size-6" />} title="No credit account" description="Ask our team if you would like to buy now and pay later." />;
  }
  if (q.error || !q.data) return <ErrorState error={q.error} onRetry={() => q.refetch()} />;
  return <CreditView view={q.data} />;
}
