import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Clock, Search, UserCheck, Users, UserX, X } from 'lucide-react';
import { adminApi } from '@/api/endpoints';
import type { User } from '@/api/types';
import { errorMessage } from '@/lib/http';
import { useToast } from '@/lib/toast';
import { formatDate } from '@/lib/format';
import { Button } from '@/components/ui/Button';
import { Badge, Card, PageHeader, StatCard, Table } from '@/components/ui/Display';
import { Field, Textarea } from '@/components/ui/Form';
import { Tabs } from '@/components/ui/Controls';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/Feedback';
import { Modal } from '@/components/ui/Overlay';

type Tab = 'PENDING' | 'APPROVED' | 'REJECTED' | 'ALL';
const STATUS_TONE = { PENDING: 'warning', APPROVED: 'success', REJECTED: 'danger' } as const;

export default function CustomersPage() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [tab, setTab] = useState<Tab>('PENDING');
  const [query, setQuery] = useState('');
  const [rejecting, setRejecting] = useState<User | null>(null);
  const [reason, setReason] = useState('');
  const stats = useQuery({ queryKey: ['admin', 'user-stats'], queryFn: adminApi.userStats });
  const users = useQuery({ queryKey: ['admin', 'users'], queryFn: adminApi.users });

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['admin'] });
  const approve = useMutation({
    mutationFn: (u: User) => adminApi.approveUser(u.id),
    onSuccess: (u) => {
      refresh();
      toast.success('Business approved', `${u.firstName} ${u.lastName} can now sign in and order.`);
    },
    onError: (e) => toast.error('Not approved', errorMessage(e)),
  });
  const reject = useMutation({
    mutationFn: ({ user, reason }: { user: User; reason: string }) => adminApi.rejectUser(user.id, reason || undefined),
    onSuccess: (u) => {
      refresh();
      setRejecting(null);
      setReason('');
      toast.success('Application rejected', `${u.firstName} ${u.lastName} has been told by email.`);
    },
    onError: (e) => toast.error('Not rejected', errorMessage(e)),
  });

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (users.data ?? [])
      .filter((u) => u.role === 'CUSTOMER')
      .filter((u) => tab === 'ALL' || u.accountStatus === tab)
      .filter((u) => !q || [u.firstName, u.lastName, u.username, u.email, u.phoneNumber, u.city].some((v) => v?.toLowerCase().includes(q)));
  }, [users.data, tab, query]);

  const s = stats.data;
  return (
    <>
      <PageHeader title="Customers" description="Review new business applications and manage customer accounts." />
      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {s ? (
          <>
            <StatCard label="Waiting for approval" value={s.pending} icon={<Clock className="size-5" />} tone="accent" />
            <StatCard label="Approved businesses" value={s.approved} icon={<UserCheck className="size-5" />} tone="success" />
            <StatCard label="Rejected" value={s.rejected} icon={<UserX className="size-5" />} tone="danger" />
            <StatCard label="All customers" value={s.total} icon={<Users className="size-5" />} tone="neutral" />
          </>
        ) : (
          Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-28" />)
        )}
      </div>

      <Card>
        <div className="flex flex-wrap items-end justify-between gap-3 px-2 pt-2">
          <Tabs value={tab} onChange={setTab} items={[
            { value: 'PENDING', label: 'Pending', count: s?.pending },
            { value: 'APPROVED', label: 'Approved', count: s?.approved },
            { value: 'REJECTED', label: 'Rejected', count: s?.rejected },
            { value: 'ALL', label: 'All', count: s?.total },
          ]} />
          <div className="relative mb-2 mr-2 w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-stone-400" />
            <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search name, email, phone" aria-label="Search customers" className="h-9 w-full rounded-lg border border-stone-300 pl-9 pr-3 text-sm focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20" />
          </div>
        </div>

        {users.error ? (
          <div className="p-5"><ErrorState error={users.error} onRetry={() => users.refetch()} /></div>
        ) : users.isLoading ? (
          <div className="space-y-2 p-5">{Array.from({ length: 5 }, (_, i) => <Skeleton key={i} className="h-14" />)}</div>
        ) : !rows.length ? (
          <div className="p-5">
            <EmptyState icon={<Users className="size-6" />} title={tab === 'PENDING' && !query ? 'No applications waiting' : 'No customers found'} description={tab === 'PENDING' && !query ? 'New business registrations will appear here for review.' : undefined} />
          </div>
        ) : (
          <Table>
            <thead><tr><th>Business contact</th><th>Contact details</th><th>Registered</th><th>Status</th><th /></tr></thead>
            <tbody>
              {rows.map((u) => (
                <tr key={u.id}>
                  <td>
                    <p className="font-medium">{u.firstName} {u.lastName}</p>
                    <p className="text-xs text-stone-500">@{u.username}{u.city ? ` · ${u.city}` : ''}</p>
                  </td>
                  <td>
                    <p><a href={`mailto:${u.email}`} className="hover:underline">{u.email}</a></p>
                    {u.phoneNumber && <p className="text-xs text-stone-500"><a href={`tel:${u.phoneNumber}`} className="hover:underline">{u.phoneNumber}</a></p>}
                  </td>
                  <td className="text-stone-600">{formatDate(u.createdAt)}</td>
                  <td>
                    <Badge tone={STATUS_TONE[u.accountStatus]}>{u.accountStatus.charAt(0) + u.accountStatus.slice(1).toLowerCase()}</Badge>
                    {u.accountStatus === 'REJECTED' && u.rejectionReason && <p className="mt-1 max-w-48 truncate text-xs text-stone-500" title={u.rejectionReason}>{u.rejectionReason}</p>}
                  </td>
                  <td>
                    <div className="flex justify-end gap-2">
                      {u.accountStatus !== 'APPROVED' && (
                        <Button size="sm" icon={<Check className="size-4" />} loading={approve.isPending && approve.variables?.id === u.id} onClick={() => approve.mutate(u)}>Approve</Button>
                      )}
                      {u.accountStatus === 'PENDING' && (
                        <Button size="sm" variant="outline" icon={<X className="size-4" />} onClick={() => setRejecting(u)}>Reject</Button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>

      <Modal
        open={!!rejecting}
        onClose={() => setRejecting(null)}
        title={`Reject ${rejecting?.firstName ?? ''} ${rejecting?.lastName ?? ''}?`}
        description="The applicant receives an email with your reason."
        footer={
          <>
            <Button variant="outline" onClick={() => setRejecting(null)}>Cancel</Button>
            <Button variant="danger" loading={reject.isPending} onClick={() => rejecting && reject.mutate({ user: rejecting, reason: reason.trim() })}>Reject application</Button>
          </>
        }
      >
        <Field label="Reason" hint="For example: could not verify the business, or incomplete details.">
          {(p) => <Textarea {...p} rows={3} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} />}
        </Field>
      </Modal>
    </>
  );
}
