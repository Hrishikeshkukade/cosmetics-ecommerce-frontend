import { Link, useSearchParams } from 'react-router';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { AlertTriangle, CalendarClock, IndianRupee, PackageX, Upload, X } from 'lucide-react';
import { catalogApi, inventoryApi } from '@/api/endpoints';
import type { MovementType } from '@/api/types';
import { formatDay, formatNumber, formatPrice } from '@/lib/format';
import { cn } from '@/lib/cn';
import { ButtonLink } from '@/components/ui/Button';
import { Badge, Card, CardHeader, PageHeader, StatCard, Table } from '@/components/ui/Display';
import { Input, Select } from '@/components/ui/Form';
import { Pagination, Tabs } from '@/components/ui/Controls';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/Feedback';
import { ALERT_REASON, MOVEMENT_LABEL, expiryText } from './inventory';
import { MovementTable } from './MovementTable';

type Tab = 'alerts' | 'history';

function Summary() {
  const summary = useQuery({ queryKey: ['inventory', 'summary'], queryFn: inventoryApi.summary });
  if (summary.error) return <ErrorState error={summary.error} onRetry={() => summary.refetch()} />;
  const s = summary.data;
  if (!s) return <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-28" />)}</div>;
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <StatCard label="Out of stock" value={formatNumber(s.outOfStock)} icon={<PackageX className="size-5" />} tone={s.outOfStock ? 'danger' : 'success'} hint="Active products" />
      <StatCard label="Needs reordering" value={formatNumber(s.belowAlertLevel + s.runningOut)} icon={<AlertTriangle className="size-5" />} tone={s.belowAlertLevel + s.runningOut ? 'accent' : 'success'}
        hint={`${formatNumber(s.belowAlertLevel)} below alert level · ${formatNumber(s.runningOut)} running out`} />
      <StatCard label="Expiring in 30 days" value={formatNumber(s.unitsExpiringIn30Days)} icon={<CalendarClock className="size-5" />} tone={s.unitsExpiringIn30Days ? 'accent' : 'neutral'}
        hint={`Units in ${formatNumber(s.batchesExpiringIn30Days)} batch${s.batchesExpiringIn30Days === 1 ? '' : 'es'} · ${formatNumber(s.unitsExpiredLast30Days)} expired last 30 days`} />
      <StatCard label="Stock value at cost" value={formatPrice(s.stockValueAtCost)} icon={<IndianRupee className="size-5" />} tone="brand" hint="Batches with a cost entered" />
    </div>
  );
}

function Alerts() {
  const alerts = useQuery({ queryKey: ['inventory', 'alerts'], queryFn: inventoryApi.alerts });
  if (alerts.error) return <ErrorState error={alerts.error} onRetry={() => alerts.refetch()} />;
  if (!alerts.data) return <Skeleton className="h-64" />;
  const { stock, expiring, recentlyExpired } = alerts.data;

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader title="Reorder" description="Out of stock, below the alert level, or with 14 days of stock or less at the last 30 days' sales." />
        {stock.length === 0 ? (
          <div className="p-5"><EmptyState title="Nothing to reorder" description="Every product is above its alert level." /></div>
        ) : (
          <Table>
            <thead><tr><th>Product</th><th>Why</th><th className="text-right">In stock</th><th className="text-right">Alert level</th><th className="text-right">Sold, 30 days</th><th className="text-right">Lasts</th></tr></thead>
            <tbody>
              {stock.map((a) => (
                <tr key={a.productId}>
                  <td>
                    <Link to={`/admin/products/${a.productId}/stock`} className="font-medium hover:text-brand-800">{a.name}</Link>
                    <p className="font-mono text-xs text-stone-500">{a.sku}</p>
                  </td>
                  <td><Badge tone={ALERT_REASON[a.reason].tone}>{ALERT_REASON[a.reason].label}</Badge></td>
                  <td className={cn('text-right font-semibold tabular-nums', a.stockQuantity === 0 && 'text-red-600')}>{formatNumber(a.stockQuantity)}</td>
                  <td className="text-right tabular-nums text-stone-500">{formatNumber(a.alertLevel)}</td>
                  <td className="text-right tabular-nums">{formatNumber(a.soldLast30Days)}</td>
                  <td className="text-right whitespace-nowrap">{a.stockQuantity === 0 ? '—' : a.daysOfCover == null ? 'No recent sales' : `${a.daysOfCover} day${a.daysOfCover === 1 ? '' : 's'}`}</td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>

      <Card>
        <CardHeader title="Expiring in the next 90 days" description="Sell these first, offer them at a discount, or return them to the supplier." />
        {expiring.length === 0 ? (
          <p className="p-5 text-sm text-stone-500">No batch expires in the next 90 days.</p>
        ) : (
          <Table>
            <thead><tr><th>Product</th><th>Batch</th><th>Expiry</th><th className="text-right">Units</th></tr></thead>
            <tbody>
              {expiring.map((b) => (
                <tr key={b.batchId}>
                  <td>
                    <Link to={`/admin/products/${b.productId}/stock`} className="font-medium hover:text-brand-800">{b.productName}</Link>
                    <p className="font-mono text-xs text-stone-500">{b.sku}</p>
                  </td>
                  <td className="font-mono text-sm">{b.batchNumber}</td>
                  <td className="whitespace-nowrap">
                    {formatDay(b.expiryDate)}
                    <p className={cn('text-xs', b.daysToExpiry <= 30 ? 'font-semibold text-amber-700' : 'text-stone-500')}>{expiryText(b.daysToExpiry)}</p>
                  </td>
                  <td className="text-right font-semibold tabular-nums">{formatNumber(b.quantityRemaining)}</td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>

      <Card>
        <CardHeader title="Written off as expired" description="Last 30 days. Expired stock is removed automatically the day after its expiry date." />
        {recentlyExpired.length ? <MovementTable movements={recentlyExpired} showProduct /> : <p className="p-5 text-sm text-stone-500">Nothing expired in the last 30 days.</p>}
      </Card>
    </div>
  );
}

const TYPES = Object.keys(MOVEMENT_LABEL) as MovementType[];

function History() {
  const [params, setParams] = useSearchParams();
  const productId = Number(params.get('product')) || undefined;
  const type = (TYPES as string[]).includes(params.get('type') ?? '') ? (params.get('type') as MovementType) : undefined;
  const from = params.get('from') ?? undefined;
  const to = params.get('to') ?? undefined;
  const reference = params.get('order') ?? undefined;
  const page = Math.max(0, Number(params.get('page') ?? 1) - 1) || 0;

  const set = (changes: Record<string, string | undefined>) => {
    const next = new URLSearchParams(params);
    Object.entries(changes).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    if (!('page' in changes)) next.delete('page');
    setParams(next, { replace: true });
  };

  const filter = { productId, type, from, to, reference, page };
  const movements = useQuery({ queryKey: ['inventory', 'movements', filter], queryFn: () => inventoryApi.movements(filter), placeholderData: keepPreviousData });
  const product = useQuery({ queryKey: ['product', productId], queryFn: () => catalogApi.product(productId!), enabled: !!productId });
  const filtered = !!(productId || type || from || to || reference);

  return (
    <Card>
      <div className="flex flex-wrap items-end gap-3 border-b border-stone-100 p-4">
        {productId && (
          <span className="inline-flex h-10 items-center gap-2 rounded-lg bg-brand-50 pl-3 pr-1 text-sm font-medium text-brand-900">
            {product.data?.name ?? `Product #${productId}`}
            <button type="button" onClick={() => set({ product: undefined })} className="rounded p-1 hover:bg-brand-100" aria-label="Show all products"><X className="size-4" /></button>
          </span>
        )}
        <label className="text-xs font-medium text-stone-600">
          Type
          <Select className="mt-1 w-44" value={type ?? ''} onChange={(e) => set({ type: e.target.value || undefined })}>
            <option value="">All changes</option>
            {TYPES.map((t) => <option key={t} value={t}>{MOVEMENT_LABEL[t]}</option>)}
          </Select>
        </label>
        <label className="text-xs font-medium text-stone-600">
          From
          <Input className="mt-1 w-40" type="date" value={from ?? ''} max={to} onChange={(e) => set({ from: e.target.value || undefined })} />
        </label>
        <label className="text-xs font-medium text-stone-600">
          To
          <Input className="mt-1 w-40" type="date" value={to ?? ''} min={from} onChange={(e) => set({ to: e.target.value || undefined })} />
        </label>
        <label className="text-xs font-medium text-stone-600">
          Order number
          <Input className="mt-1 w-48" placeholder="ORD-…" defaultValue={reference} key={reference ?? ''}
            onKeyDown={(e) => { if (e.key === 'Enter') set({ order: e.currentTarget.value.trim() || undefined }); }}
            onBlur={(e) => { if ((e.target.value.trim() || undefined) !== reference) set({ order: e.target.value.trim() || undefined }); }} />
        </label>
      </div>
      {movements.error ? (
        <div className="p-5"><ErrorState error={movements.error} onRetry={() => movements.refetch()} /></div>
      ) : !movements.data ? (
        <div className="space-y-2 p-5">{Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="h-12" />)}</div>
      ) : movements.data.content.length === 0 ? (
        <div className="p-5"><EmptyState title={filtered ? 'No stock changes match' : 'No stock changes yet'} description={filtered ? 'Try different filters.' : 'Receiving stock, orders and adjustments appear here.'} /></div>
      ) : (
        <MovementTable movements={movements.data.content} showProduct={!productId} dim={movements.isPlaceholderData} />
      )}
      {movements.data && movements.data.totalPages > 1 && (
        <div className="border-t border-stone-100 p-4">
          <Pagination page={movements.data.number} totalPages={movements.data.totalPages} onChange={(p) => set({ page: p > 0 ? String(p + 1) : undefined })} />
        </div>
      )}
    </Card>
  );
}

export default function InventoryPage() {
  const [params, setParams] = useSearchParams();
  const tab: Tab = params.get('tab') === 'history' ? 'history' : 'alerts';

  return (
    <>
      <PageHeader
        title="Inventory"
        description="Stock by batch and expiry date. Every change is recorded."
        actions={<ButtonLink to="/admin/imports" variant="outline" icon={<Upload className="size-4" />}>Import products</ButtonLink>}
      />
      <Summary />
      <div className="mt-6 mb-4">
        <Tabs value={tab} onChange={(t) => setParams(t === 'alerts' ? {} : { tab: t }, { replace: true })} items={[{ value: 'alerts', label: 'Alerts' }, { value: 'history', label: 'Stock history' }]} />
      </div>
      {tab === 'alerts' ? <Alerts /> : <History />}
    </>
  );
}
