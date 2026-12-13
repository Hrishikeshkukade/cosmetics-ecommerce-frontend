import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, History, PackagePlus, Pencil, SlidersHorizontal } from 'lucide-react';
import { inventoryApi } from '@/api/endpoints';
import type { Batch } from '@/api/types';
import { formatDateTime, formatDay, formatNumber, formatPrice } from '@/lib/format';
import { cn } from '@/lib/cn';
import { Button, ButtonLink } from '@/components/ui/Button';
import { Badge, Card, CardHeader, PageHeader, StatCard, Table } from '@/components/ui/Display';
import { Checkbox } from '@/components/ui/Form';
import { EmptyState, ErrorState, PageSpinner } from '@/components/ui/Feedback';
import { BATCH_STATUS, expiryText } from './inventory';
import { MovementTable } from './MovementTable';
import { AdjustStockModal, ReceiveStockModal } from './StockDialogs';

export default function ProductStockPage() {
  const productId = Number(useParams().id);
  const stock = useQuery({ queryKey: ['inventory', 'product', productId], queryFn: () => inventoryApi.product(productId), staleTime: 0 });
  const [receiving, setReceiving] = useState(false);
  const [adjusting, setAdjusting] = useState<Batch | null>(null);
  const [showEmpty, setShowEmpty] = useState(false);

  const back = (
    <Link to="/admin/products" className="mb-4 inline-flex items-center gap-1 text-sm font-medium text-stone-600 hover:text-stone-900">
      <ArrowLeft className="size-4" /> Products
    </Link>
  );
  if (stock.isLoading) return <>{back}<PageSpinner /></>;
  if (stock.error || !stock.data) return <>{back}<ErrorState error={stock.error} onRetry={() => stock.refetch()} /></>;

  const s = stock.data;
  const batches = showEmpty ? s.batches : s.batches.filter((b) => b.status !== 'EMPTY');
  const emptyCount = s.batches.length - s.batches.filter((b) => b.status !== 'EMPTY').length;
  const live = s.batches.filter((b) => b.quantityRemaining > 0 && b.status !== 'EXPIRED');
  const nextToSell = live[0]; // the server lists batches in selling order (soonest expiry first)
  const expiringSoon = live.filter((b) => b.status === 'EXPIRING_SOON').reduce((n, b) => n + b.quantityRemaining, 0);
  const low = s.stockQuantity < s.alertLevel;

  return (
    <>
      {back}
      <PageHeader
        title={s.name}
        description={<span className="font-mono">{s.sku}{s.isActive ? '' : ' · hidden from the catalogue'}</span>}
        actions={
          <>
            <ButtonLink to={`/admin/inventory?tab=history&product=${s.productId}`} variant="outline" icon={<History className="size-4" />}>Full history</ButtonLink>
            <ButtonLink to={`/admin/products/${s.productId}/edit`} variant="outline" icon={<Pencil className="size-4" />}>Edit product</ButtonLink>
            <Button icon={<PackagePlus className="size-4" />} onClick={() => setReceiving(true)}>Receive stock</Button>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Units in stock" value={formatNumber(s.stockQuantity)} tone={s.stockQuantity === 0 ? 'danger' : low ? 'accent' : 'success'}
          hint={s.stockQuantity === 0 ? 'Out of stock' : low ? 'Below the alert level' : 'Sellable now'} />
        <StatCard label="Alert level" value={formatNumber(s.alertLevel)} tone="neutral"
          hint={s.usesDefaultAlertLevel ? 'Shop default · change it on the product' : 'Set for this product'} />
        <StatCard label="Sold next from" value={nextToSell ? nextToSell.batchNumber : '—'} tone="brand"
          hint={nextToSell ? `${expiryText(nextToSell.daysToExpiry)} · soonest expiry goes first` : 'No stock'} />
        <StatCard label="Expiring in 30 days" value={formatNumber(expiringSoon)} tone={expiringSoon ? 'accent' : 'neutral'} hint="Units" />
      </div>

      <Card className="mt-6">
        <CardHeader
          title="Batches"
          description="Orders take units from the batch that expires first."
          action={emptyCount > 0 ? <Checkbox label={`Show ${emptyCount} used-up`} checked={showEmpty} onChange={(e) => setShowEmpty(e.target.checked)} /> : undefined}
        />
        {batches.length === 0 ? (
          <div className="p-5">
            <EmptyState title="No stock yet" description="Receive the first batch to start selling this product." action={<Button onClick={() => setReceiving(true)}>Receive stock</Button>} />
          </div>
        ) : (
          <Table>
            <thead>
              <tr><th>Batch</th><th>Expiry</th><th>Status</th><th className="text-right">Left</th><th className="text-right">Received</th><th className="text-right">Cost / unit</th><th>Supplier</th><th>Received on</th><th /></tr>
            </thead>
            <tbody>
              {batches.map((b) => (
                <tr key={b.id} className={cn(b.status === 'EMPTY' && 'text-stone-500')}>
                  <td className="font-mono text-sm font-semibold">{b.batchNumber}</td>
                  <td className="whitespace-nowrap">
                    {b.expiryDate ? formatDay(b.expiryDate) : '—'}
                    <p className={cn('text-xs', b.status === 'EXPIRED' ? 'text-red-600' : b.status === 'EXPIRING_SOON' ? 'text-amber-700' : 'text-stone-500')}>{expiryText(b.daysToExpiry)}</p>
                  </td>
                  <td><Badge tone={BATCH_STATUS[b.status].tone}>{BATCH_STATUS[b.status].label}</Badge></td>
                  <td className="text-right font-semibold tabular-nums">{formatNumber(b.quantityRemaining)}</td>
                  <td className="text-right tabular-nums text-stone-500">{formatNumber(b.quantityReceived)}</td>
                  <td className="text-right">{b.unitCost != null ? formatPrice(b.unitCost) : '—'}</td>
                  <td className="max-w-40 truncate text-stone-600">{b.supplier ?? '—'}</td>
                  <td className="whitespace-nowrap text-stone-500">{formatDateTime(b.receivedAt)}</td>
                  <td className="text-right">
                    {!(b.status === 'EXPIRED' && b.quantityRemaining === 0) && (
                      <Button variant="ghost" size="sm" icon={<SlidersHorizontal className="size-4" />} onClick={() => setAdjusting(b)} aria-label={`Adjust batch ${b.batchNumber}`}>
                        Adjust
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>

      <Card className="mt-6">
        <CardHeader title="Recent stock changes" description="Last 20" action={<Link to={`/admin/inventory?tab=history&product=${s.productId}`} className="text-sm font-semibold text-brand-700">Full history →</Link>} />
        {s.recentMovements.length ? <MovementTable movements={s.recentMovements} /> : <p className="p-5 text-sm text-stone-500">No stock changes yet.</p>}
      </Card>

      <ReceiveStockModal productId={s.productId} productName={s.name} open={receiving} onClose={() => setReceiving(false)} />
      <AdjustStockModal key={adjusting?.id ?? 'none'} productId={s.productId} batch={adjusting} onClose={() => setAdjusting(null)} />
    </>
  );
}
