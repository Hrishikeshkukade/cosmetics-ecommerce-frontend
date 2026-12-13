import type { ReactNode } from 'react';
import { Link, useNavigate } from 'react-router';
import { ArrowRight, ShoppingBag, Trash2 } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { formatPrice } from '@/lib/format';
import { Button, ButtonLink } from '@/components/ui/Button';
import { Card } from '@/components/ui/Display';
import { ProductImage, QuantityStepper } from '@/components/ui/Controls';
import { EmptyState } from '@/components/ui/Feedback';
import { useConfirm } from '@/components/ui/Overlay';
import { useCart } from './CartProvider';
import { useFreshCart } from './useFreshCart';
import { useCartPricing } from './useCartPricing';
import { freeUnits, minQtyOf } from './cartReducer';

export function OrderSummary({ children }: { children?: ReactNode }) {
  const totals = useCartPricing();
  return (
    <Card className="p-5">
      <h2 className="text-lg font-semibold">Order summary</h2>
      <dl className="mt-4 space-y-3 text-sm">
        <div className="flex justify-between">
          <dt className="text-stone-600">Items ({totals.units} units)</dt>
          <dd className="font-medium">{formatPrice(totals.mrpTotal)}</dd>
        </div>
        {totals.savings > 0 && (
          <div className="flex justify-between text-emerald-700">
            <dt>Discount{totals.tierName ? ` (${totals.tierName})` : ''}</dt>
            <dd className="font-medium">− {formatPrice(totals.savings)}</dd>
          </div>
        )}
        <div className="flex justify-between">
          <dt className="text-stone-600">Delivery</dt>
          <dd className="text-stone-600">Confirmed with your order</dd>
        </div>
        <div className="flex justify-between border-t border-stone-200 pt-3 text-base">
          <dt className="font-semibold">Total</dt>
          <dd className="font-bold">{formatPrice(totals.subtotal)}</dd>
        </div>
      </dl>
      {totals.pending && <p className="mt-2 text-xs text-stone-500">Updating your prices…</p>}
      {children}
    </Card>
  );
}

export default function CartPage() {
  const cart = useCart();
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const confirm = useConfirm();
  const { checking } = useFreshCart();
  const priced = useCartPricing();

  if (cart.lines.length === 0) {
    return (
      <div className="container-page py-16">
        <EmptyState
          icon={<ShoppingBag className="size-6" />}
          title="Your cart is empty"
          description="Browse the catalogue and add products to start an order."
          action={<ButtonLink to="/products">Browse catalogue</ButtonLink>}
        />
      </div>
    );
  }

  return (
    <div className="container-page py-8">
      <div className="mb-6 flex items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold sm:text-3xl">Your cart</h1>
          <p className="mt-1 text-sm text-stone-500">{cart.totals.lines} product{cart.totals.lines === 1 ? '' : 's'}{checking ? ' · checking current prices…' : ''}</p>
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={async () => {
            if (await confirm({ title: 'Empty your cart?', description: 'All products will be removed from your cart.', confirmLabel: 'Empty cart' })) cart.clear();
          }}
        >
          Empty cart
        </Button>
      </div>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_360px]">
        <Card className="divide-y divide-stone-100">
          {priced.lines.map((line) => {
            const short = line.stock < line.quantity;
            const minQty = minQtyOf(line);
            return (
              <div key={line.productId} className="flex gap-4 p-4 sm:p-5">
                <Link to={`/products/${line.productId}`} className="shrink-0 overflow-hidden rounded-xl border border-stone-200">
                  <ProductImage src={line.imageUrl} alt={line.name} className="size-20 sm:size-24" />
                </Link>
                <div className="flex min-w-0 flex-1 flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0">
                    {line.brandName && <p className="text-xs font-semibold uppercase tracking-wide text-brand-700">{line.brandName}</p>}
                    <Link to={`/products/${line.productId}`} className="line-clamp-2 font-semibold text-stone-900 hover:text-brand-800">{line.name}</Link>
                    <p className="mt-1 text-sm text-stone-600">
                      {formatPrice(line.price)} each
                      {line.mrp > line.price && <span className="ml-2 text-stone-500 line-through">{formatPrice(line.mrp)}</span>}
                    </p>
                    {line.discountLabel && <p className="mt-0.5 text-xs font-medium text-brand-700">{line.discountLabel}</p>}
                    {minQty > 1 && <p className="mt-0.5 text-xs text-stone-500">Minimum order {minQty} units</p>}
                    {freeUnits(line, line.quantity) > 0 && <p className="mt-0.5 text-xs font-semibold text-emerald-700">+ {freeUnits(line, line.quantity)} free with this order</p>}
                    {line.schemeBuy && line.schemeFree && freeUnits(line, line.quantity) === 0 && <p className="mt-0.5 text-xs text-emerald-700">Scheme: buy {line.schemeBuy}, get {line.schemeFree} free</p>}
                    {line.stock <= 0 ? (
                      <p className="mt-1 text-sm font-medium text-red-600">Out of stock — remove to continue</p>
                    ) : short && line.stock < minQty ? (
                      <p className="mt-1 text-sm font-medium text-red-600">Only {line.stock} available, below the minimum order — remove to continue</p>
                    ) : short ? (
                      <p className="mt-1 text-sm font-medium text-amber-700">Only {line.stock} available</p>
                    ) : null}
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 sm:flex-col sm:items-end">
                    <QuantityStepper size="sm" value={line.quantity} min={minQty} max={Math.max(line.stock, minQty)} onChange={(q) => cart.setQuantity(line.productId, q)} label={`Quantity of ${line.name}`} />
                    <p className="font-bold">{formatPrice(line.lineTotal)}</p>
                    <button type="button" onClick={() => cart.remove(line.productId)} className="inline-flex items-center gap-1 text-sm text-stone-500 hover:text-red-600">
                      <Trash2 className="size-4" /> Remove
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </Card>

        <div className="lg:sticky lg:top-32 lg:self-start">
          <OrderSummary>
            <Button
              size="lg"
              className="mt-5 w-full"
              disabled={cart.lines.some((l) => l.stock <= 0 || l.stock < minQtyOf(l))}
              onClick={() => navigate(isAuthenticated ? '/checkout' : '/login', { state: { from: '/checkout' } })}
            >
              {isAuthenticated ? 'Proceed to checkout' : 'Sign in to checkout'} <ArrowRight className="size-4" />
            </Button>
            <Link to="/products" className="mt-3 block text-center text-sm font-medium text-brand-700 hover:text-brand-900">Continue shopping</Link>
          </OrderSummary>
        </div>
      </div>
    </div>
  );
}
