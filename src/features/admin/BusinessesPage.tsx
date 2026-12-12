import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Ban, Clock, FileQuestion, Search, Store, UserCheck } from 'lucide-react';
import { adminApi } from '@/api/endpoints';
import type { AccountStatus } from '@/api/types';
import { BUSINESS_TYPE_LABEL, formatDate } from '@/lib/format';
import { useDebounced } from '@/lib/useDebounced';
import { Card, PageHeader, StatCard, Table, VerificationBadge } from '@/components/ui/Display';
import { Pagination, Tabs } from '@/components/ui/Controls';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/Feedback';
import { useBusinessStats } from './businessStats';

type Tab = AccountStatus | 'ALL';

const TABS: { value: Tab; label: string }[] = [
  { value: 'PENDING', label: 'To review' },
  { value: 'UNDER_REVIEW', label: 'Under review' },
  { value: 'INFO_REQUESTED', label: 'Waiting on business' },
  { value: 'APPROVED', label: 'Approved' },
  { value: 'REJECTED', label: 'Not approved' },
  { value: 'SUSPENDED', label: 'Suspended' },
  { value: 'ALL', label: 'All' },
];

export default function BusinessesPage() {
  const [params, setParams] = useSearchParams();
  const tab = (params.get('status') as Tab | null) ?? 'PENDING';
  const page = Number(params.get('page') ?? 0);
  const [search, setSearch] = useState(params.get('q') ?? '');
  const q = useDebounced(search.trim(), 300);

  const stats = useBusinessStats();
  const list = useQuery({
    queryKey: ['admin', 'businesses', tab, q, page],
    queryFn: () => adminApi.businesses({ status: tab === 'ALL' ? undefined : tab, q: q || undefined, page }),
    placeholderData: keepPreviousData,
  });

  const go = (next: { status?: Tab; page?: number }) => {
    const p = new URLSearchParams(params);
    if (next.status) p.set('status', next.status);
    p.set('page', String(next.page ?? 0));
    setParams(p, { replace: true });
  };

  const s = stats.data;
  return (
    <>
      <PageHeader title="Businesses" description="Verify new parlours, salons and shops, and manage existing business accounts." />
      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {s ? (
          <>
            <StatCard label="To review" value={s.PENDING} hint="New or corrected applications" icon={<Clock className="size-5" />} tone="accent" />
            <StatCard label="Waiting on business" value={s.INFO_REQUESTED} hint="Asked for more details" icon={<FileQuestion className="size-5" />} tone="neutral" />
            <StatCard label="Approved" value={s.APPROVED} icon={<UserCheck className="size-5" />} tone="success" />
            <StatCard label="Suspended" value={s.SUSPENDED} icon={<Ban className="size-5" />} tone="danger" />
          </>
        ) : (
          Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-28" />)
        )}
      </div>

      <Card>
        <div className="flex flex-wrap items-end justify-between gap-3 px-2 pt-2">
          <Tabs value={tab} onChange={(status) => go({ status })} items={TABS.map((t) => ({ ...t, count: s ? (t.value === 'ALL' ? s.total : s[t.value]) : undefined }))} />
          <div className="relative mb-2 mr-2 w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-stone-400" />
            <input
              type="search" value={search}
              onChange={(e) => { setSearch(e.target.value); if (page) go({ page: 0 }); }}
              placeholder="Business, GSTIN, city, phone, email" aria-label="Search businesses"
              className="h-9 w-full rounded-lg border border-stone-300 pl-9 pr-3 text-sm focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
            />
          </div>
        </div>

        {list.error ? (
          <div className="p-5"><ErrorState error={list.error} onRetry={() => list.refetch()} /></div>
        ) : list.isPending ? (
          <div className="space-y-2 p-5">{Array.from({ length: 5 }, (_, i) => <Skeleton key={i} className="h-14" />)}</div>
        ) : !list.data.content.length ? (
          <div className="p-5">
            <EmptyState
              icon={<Store className="size-6" />}
              title={tab === 'PENDING' && !q ? 'Nothing to review' : 'No businesses found'}
              description={tab === 'PENDING' && !q ? 'New registrations and corrected applications appear here, oldest first.' : undefined}
            />
          </div>
        ) : (
          <>
            <Table>
              <thead><tr><th>Business</th><th>Owner</th><th>GSTIN</th><th>Submitted</th><th>Status</th></tr></thead>
              <tbody>
                {list.data.content.map(({ business: b, owner }) => (
                  <tr key={b.id}>
                    <td>
                      <Link to={`/admin/businesses/${b.id}`} className="font-medium text-brand-800 hover:underline">{b.businessName}</Link>
                      <p className="text-xs text-stone-500">{BUSINESS_TYPE_LABEL[b.businessType]}{b.city ? ` · ${b.city}` : ''}</p>
                    </td>
                    <td>
                      {owner ? (
                        <>
                          <p>{owner.firstName} {owner.lastName}</p>
                          <p className="text-xs text-stone-500">{owner.phoneNumber ?? owner.email}</p>
                        </>
                      ) : '—'}
                    </td>
                    <td className="font-mono text-xs">{b.gstin ?? <span className="font-sans text-stone-400">Not given</span>}</td>
                    <td className="text-stone-600">{formatDate(b.submittedAt)}</td>
                    <td><VerificationBadge status={b.verificationStatus} /></td>
                  </tr>
                ))}
              </tbody>
            </Table>
            {list.data.totalPages > 1 && (
              <div className="border-t border-stone-100 p-4">
                <Pagination page={list.data.number} totalPages={list.data.totalPages} onChange={(p) => go({ page: p })} />
              </div>
            )}
          </>
        )}
      </Card>
    </>
  );
}
