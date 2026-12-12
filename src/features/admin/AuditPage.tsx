import { useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { auditApi } from '@/api/endpoints';
import { formatDateTime } from '@/lib/format';
import { Badge, Card, PageHeader, Table } from '@/components/ui/Display';
import { ErrorState, PageSpinner } from '@/components/ui/Feedback';
import { Pagination } from '@/components/ui/Controls';

const inputClass = 'h-10 rounded-lg border border-stone-300 bg-white px-3 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30';

/** Read-only history of sign-ins and admin changes. The server stores it append-only. */
export default function AuditPage() {
  const [filters, setFilters] = useState({ action: '', actor: '', from: '', to: '' });
  const [page, setPage] = useState(0);
  const actions = useQuery({ queryKey: ['admin', 'audit', 'actions'], queryFn: auditApi.actions, staleTime: 60_000 });
  const entries = useQuery({
    queryKey: ['admin', 'audit', filters, page],
    queryFn: () => auditApi.search({ ...filters, page, size: 25 }),
    placeholderData: keepPreviousData,
  });
  const set = (field: keyof typeof filters) => (e: { target: { value: string } }) => {
    setFilters((f) => ({ ...f, [field]: e.target.value }));
    setPage(0);
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Audit log" description="Who did what, and when. Entries cannot be edited or deleted." />
      <Card className="flex flex-wrap items-end gap-3 p-4">
        <label className="text-sm font-medium text-stone-700">Action
          <select className={`${inputClass} mt-1 block`} value={filters.action} onChange={set('action')}>
            <option value="">All actions</option>
            {actions.data?.map((a) => <option key={a} value={a}>{a}</option>)}
          </select>
        </label>
        <label className="text-sm font-medium text-stone-700">Person
          <input className={`${inputClass} mt-1 block`} value={filters.actor} onChange={set('actor')} placeholder="Username" />
        </label>
        <label className="text-sm font-medium text-stone-700">From
          <input type="date" className={`${inputClass} mt-1 block`} value={filters.from} onChange={set('from')} />
        </label>
        <label className="text-sm font-medium text-stone-700">To
          <input type="date" className={`${inputClass} mt-1 block`} value={filters.to} onChange={set('to')} />
        </label>
      </Card>
      {entries.isPending ? <PageSpinner /> : entries.isError ? <ErrorState error={entries.error} onRetry={() => entries.refetch()} /> : (
        <Card>
          <Table>
            <thead><tr><th>When</th><th>Person</th><th>Action</th><th>On</th><th>Details</th><th>IP</th></tr></thead>
            <tbody>
              {entries.data.content.length === 0 && <tr><td colSpan={6} className="text-center text-stone-500">Nothing matches these filters.</td></tr>}
              {entries.data.content.map((e) => (
                <tr key={e.id}>
                  <td className="whitespace-nowrap">{formatDateTime(e.createdAt)}</td>
                  <td>{e.actor ?? '-'}</td>
                  <td><Badge tone="neutral">{e.action}</Badge></td>
                  <td>{e.targetType ? `${e.targetType} #${e.targetId ?? ''}` : '-'}</td>
                  <td className="max-w-xs truncate text-xs text-stone-600" title={e.details ? JSON.stringify(e.details) : undefined}>
                    {e.details ? JSON.stringify(e.details) : ''}
                  </td>
                  <td className="whitespace-nowrap text-xs text-stone-500">{e.ipAddress ?? ''}</td>
                </tr>
              ))}
            </tbody>
          </Table>
          <div className="border-t border-stone-100 p-3">
            <Pagination page={entries.data.number} totalPages={entries.data.totalPages} onChange={setPage} />
          </div>
        </Card>
      )}
    </div>
  );
}
