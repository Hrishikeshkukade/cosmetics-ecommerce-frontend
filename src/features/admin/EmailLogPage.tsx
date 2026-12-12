import { useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { notificationApi } from '@/api/endpoints';
import { formatDateTime } from '@/lib/format';
import { Badge, Card, PageHeader, Table } from '@/components/ui/Display';
import { Pagination } from '@/components/ui/Controls';
import { Select } from '@/components/ui/Form';
import { ErrorState, PageSpinner } from '@/components/ui/Feedback';

/** Every email the system tried to send. Failed ones are retried automatically every few minutes. */
export default function EmailLogPage() {
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(0);
  const q = useQuery({ queryKey: ['admin', 'email-log', status, page], queryFn: () => notificationApi.emailLog(status, page), placeholderData: keepPreviousData });
  return (
    <div className="space-y-6">
      <PageHeader title="Email log" description="Every email sent to customers and admins, and whether it went through." />
      <div className="max-w-xs">
        <Select aria-label="Filter by result" value={status} onChange={(e) => { setStatus(e.target.value); setPage(0); }}>
          <option value="">All emails</option>
          <option value="SENT">Sent</option>
          <option value="FAILED">Failed</option>
        </Select>
      </div>
      {q.error ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : q.isLoading || !q.data ? <PageSpinner /> : (
        <Card>
          <Table>
            <thead><tr><th>When</th><th>To</th><th>Subject</th><th>Result</th></tr></thead>
            <tbody>
              {q.data.content.map((e) => (
                <tr key={e.id}>
                  <td className="whitespace-nowrap">{formatDateTime(e.createdAt)}</td>
                  <td>{e.recipient}</td>
                  <td className="max-w-80 truncate">{e.subject}</td>
                  <td><Badge tone={e.status === 'SENT' ? 'success' : 'danger'}>{e.status === 'SENT' ? 'Sent' : 'Failed'}</Badge>{e.error && <p className="mt-1 max-w-64 truncate text-xs text-red-600" title={e.error}>{e.error}</p>}</td>
                </tr>
              ))}
              {!q.data.content.length && <tr><td colSpan={4} className="py-8 text-center text-stone-500">No emails yet.</td></tr>}
            </tbody>
          </Table>
          <Pagination page={q.data.number} totalPages={q.data.totalPages} onChange={setPage} />
        </Card>
      )}
    </div>
  );
}
