import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/lib/auth';
import { assistantApi } from '@/api/endpoints';
import type { PriceStep } from '@/api/types';
import { formatPrice } from '@/lib/format';
import { useProductPricing, useQuote } from '@/features/pricing/usePricing';
import { Link, useNavigate, useParams } from 'react-router';
import { ChevronRight, Heart, ShieldCheck, ShoppingCart, Truck, Zap } from 'lucide-react';
import { useProduct, useProductSearch } from '@/api/queries';
import { ApiError } from '@/lib/http';
import { cn } from '@/lib/cn';
import { Button, ButtonLink } from '@/components/ui/Button';
import { ProductImage, QuantityStepper } from '@/components/ui/Controls';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/Feedback';
import { PriceTag, ProductGrid, StockLabel } from '@/components/product/ProductCard';
import { useAddToCart, useSaveToggle } from '@/components/product/useProductActions';
import { useSaved } from '@/features/account/SavedProvider';
import { useCart } from '@/features/cart/CartProvider';
import { freeUnits } from '@/features/cart/cartReducer';

/** "Buy more, pay less" table; only shown when the price changes with quantity. */
function PriceLadder({ steps, current }: { steps: PriceStep[]; current: number }) {
  if (steps.length < 2) return null;
  const active = [...steps].reverse().find((s) => current >= s.minQuantity)?.minQuantity;
  return (
    <div className="mt-4 overflow-hidden rounded-xl border border-stone-200">
      <p className="bg-stone-50 px-4 py-2 text-xs font-semibold uppercase tracking-wide text-stone-600">Buy more, pay less</p>
      <table className="w-full text-sm">
        <tbody className="divide-y divide-stone-100">
          {steps.map((s, i) => {
            const next = steps[i + 1];
            const range = next ? `${s.minQuantity}–${next.minQuantity - 1} units` : `${s.minQuantity}+ units`;
            return (
              <tr key={s.minQuantity} className={cn(s.minQuantity === active && 'bg-brand-50 font-semibold text-brand-900')}>
                <td className="px-4 py-2">{range}</td>
                <td className="px-4 py-2 text-right">{formatPrice(s.unitPrice)} <span className="font-normal text-stone-500">each</span></td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/** "Customers also buy": the server explains each suggestion (needs a signed-in user for prices). */
function AlsoBought({ productId }: { productId: number }) {
  const { isAuthenticated } = useAuth();
  const { data } = useQuery({
    queryKey: ['assistant', 'also-bought', productId],
    queryFn: () => assistantApi.recommendations([productId]),
    enabled: isAuthenticated,
    staleTime: 5 * 60_000,
  });
  if (!data?.length) return null;
  return (
    <section className="mt-16">
      <h2 className="mb-4 text-2xl font-bold">Customers also buy</h2>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {data.slice(0, 4).map((p) => (
          <li key={p.id} className="rounded-xl border border-stone-200 p-3">
            <Link to={`/products/${p.id}`} className="font-semibold text-brand-800 hover:underline">{p.name}</Link>
            <p className="text-sm text-stone-600">{formatPrice(p.unitPrice)}{p.minOrderQuantity > 1 ? ` · min. ${p.minOrderQuantity}` : ''}</p>
            {p.reason && <p className="mt-1 text-xs text-stone-500">{p.reason}</p>}
          </li>
        ))}
      </ul>
    </section>
  );
}

function Related({ categoryId, productId }: { categoryId: number; productId: number }) {
  const { data } = useProductSearch({ categoryId, size: 5, sortBy: 'soldCount', sortOrder: 'desc' });
  const items = data?.content.filter((p) => p.id !== productId).slice(0, 4);
  if (!items?.length) return null;
  return (
    <section className="mt-16">
      <h2 className="mb-6 text-2xl font-bold">More in this category</h2>
      <ProductGrid products={items} />
    </section>
  );
}

export default function ProductPage() {
  const id = Number(useParams().id);
  const { data: product, isLoading, error, refetch } = useProduct(id);
  const [chosen, setChosen] = useState<number | null>(null);
  const pricing = useProductPricing(id);
  const addToCart = useAddToCart();
  const toggleSave = useSaveToggle();
  const { isSaved } = useSaved();
  const cart = useCart();
  const navigate = useNavigate();
  const inCartQty = cart.quantityOf(id);
  const moq = Math.max(1, product?.minOrderQuantity ?? 1);
  // The first add must reach the minimum order; once it is in the cart, any top-up is fine.
  const minAdd = inCartQty > 0 ? 1 : moq;
  const quantity = Math.max(chosen ?? minAdd, minAdd);
  // Price the cart total for this product, so slabs reflect what is already in the cart.
  const quoteItems = useMemo(() => (product ? [{ productId: product.id, quantity: inCartQty + quantity }] : []), [product, inCartQty, quantity]);
  const quoted = useQuote(quoteItems).line(id);

  if (isLoading) {
    return (
      <div className="container-page grid gap-10 py-10 lg:grid-cols-2">
        <Skeleton className="aspect-square" />
        <div className="space-y-4">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-9 w-3/4" />
          <Skeleton className="h-8 w-40" />
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-12 w-full" />
        </div>
      </div>
    );
  }

  if (error instanceof ApiError && error.status === 404) {
    return (
      <div className="container-page py-16">
        <EmptyState title="Product not found" description="It may have been removed from the catalogue." action={<ButtonLink to="/products">Browse catalogue</ButtonLink>} />
      </div>
    );
  }
  if (error || !product) return <div className="container-page py-16"><ErrorState error={error} onRetry={() => refetch()} /></div>;

  const inCart = cart.quantityOf(product.id);
  const available = Math.max(0, product.stockQuantity - inCart);
  const tooFewInStock = inCart === 0 && available < moq;
  const soldOut = product.stockQuantity <= 0;
  const saved = isSaved(product.id);
  const specs = [
    ['Brand', product.brand?.name],
    ['Category', product.category?.name],
    ['Size', product.size],
    ['Weight', product.weight],
  ].filter(([, v]) => v) as [string, string][];

  return (
    <div className="container-page py-8">
      <nav aria-label="Breadcrumb" className="mb-6 flex flex-wrap items-center gap-1 text-sm text-stone-500">
        <Link to="/" className="hover:text-stone-800">Home</Link>
        <ChevronRight className="size-4" />
        <Link to="/products" className="hover:text-stone-800">Catalogue</Link>
        {product.category && (
          <>
            <ChevronRight className="size-4" />
            <Link to={`/products?category=${product.category.id}`} className="hover:text-stone-800">{product.category.name}</Link>
          </>
        )}
      </nav>

      <div className="grid gap-10 lg:grid-cols-2 lg:gap-14">
        <div className="self-start overflow-hidden rounded-3xl border border-stone-200 bg-white lg:sticky lg:top-24">
          <ProductImage src={product.imageUrl} alt={product.name} className="aspect-square w-full" />
        </div>

        <div>
          {product.brand && (
            <Link to={`/products?brand=${product.brand.id}`} className="text-sm font-semibold uppercase tracking-wide text-brand-700 hover:text-brand-900">
              {product.brand.name}
            </Link>
          )}
          <h1 className="mt-2 text-3xl font-bold leading-tight sm:text-4xl">{product.name}</h1>
          {(product.size || product.weight) && <p className="mt-2 text-stone-500">{[product.size, product.weight].filter(Boolean).join(' · ')}</p>}

          <div className="mt-6 rounded-2xl border border-stone-200 bg-white p-5">
            <PriceTag product={product} quote={quoted} size="lg" />
            <p className="mt-1 text-xs text-stone-500">
              Price per unit{quoted && quoted.quantity > 1 ? ` for ${quoted.quantity} units` : ''}
              {pricing.data?.tierName ? ` · ${pricing.data.tierName} pricing` : ''}
            </p>
            {moq > 1 && <p className="mt-2 text-sm font-medium text-stone-700">Minimum order: {moq} units</p>}
            {product.schemeBuyQty && product.schemeFreeQty && (
              <p className="mt-2 rounded-lg bg-emerald-50 px-3 py-2 text-sm font-medium text-emerald-800">
                Scheme: buy {product.schemeBuyQty}, get {product.schemeFreeQty} free
                {freeUnits({ schemeBuy: product.schemeBuyQty, schemeFree: product.schemeFreeQty }, inCart + quantity) > 0 && ` · ${freeUnits({ schemeBuy: product.schemeBuyQty, schemeFree: product.schemeFreeQty }, inCart + quantity)} free with ${inCart + quantity} units`}
              </p>
            )}
            <PriceLadder steps={pricing.data?.steps ?? []} current={inCart + quantity} />
            <div className="mt-4 flex items-center gap-3">
              <StockLabel stock={product.stockQuantity} className="text-sm" />
              {inCart > 0 && <span className="text-sm text-stone-500">· {inCart} in your cart</span>}
            </div>

            {!soldOut && tooFewInStock && (
              <p className="mt-5 rounded-xl bg-amber-50 p-3 text-sm text-amber-800">
                Only {available} in stock, below the minimum order of {moq}. <Link to="/contact" className="font-semibold underline">Contact us</Link> to order.
              </p>
            )}
            {!soldOut && !tooFewInStock && (
              <div className="mt-5 flex flex-wrap items-center gap-3">
                <QuantityStepper value={Math.min(quantity, Math.max(available, minAdd))} onChange={setChosen} min={minAdd} max={Math.max(available, minAdd)} />
                <Button size="lg" className="flex-1" disabled={available <= 0} icon={<ShoppingCart className="size-5" />} onClick={() => { addToCart(product, quantity); setChosen(null); }}>
                  Add to cart
                </Button>
                <Button
                  size="lg"
                  variant="accent"
                  disabled={available <= 0 && inCart === 0}
                  icon={<Zap className="size-5" />}
                  onClick={() => {
                    if (available >= quantity) cart.add(product, quantity);
                    navigate('/cart');
                  }}
                >
                  Buy now
                </Button>
              </div>
            )}
            {available <= 0 && inCart > 0 && <p className="mt-3 text-sm text-amber-700">You already have all available stock in your cart.</p>}
            <button
              type="button"
              onClick={() => toggleSave(product)}
              aria-pressed={saved}
              className="mt-4 inline-flex items-center gap-2 text-sm font-medium text-stone-600 hover:text-brand-800"
            >
              <Heart className={cn('size-4', saved && 'fill-brand-700 text-brand-700')} />
              {saved ? 'Saved' : 'Save for later'}
            </button>
          </div>

          <ul className="mt-5 grid gap-3 text-sm text-stone-600 sm:grid-cols-2">
            <li className="flex items-center gap-2"><ShieldCheck className="size-5 text-emerald-600" />Genuine product</li>
            <li className="flex items-center gap-2"><Truck className="size-5 text-brand-700" />Dispatched by Shree Samarth</li>
          </ul>

          {product.description && (
            <section className="mt-8">
              <h2 className="text-lg font-semibold">About this product</h2>
              <p className="mt-2 whitespace-pre-line leading-relaxed text-stone-700">{product.description}</p>
            </section>
          )}

          {specs.length > 0 && (
            <section className="mt-8">
              <h2 className="text-lg font-semibold">Details</h2>
              <dl className="mt-3 divide-y divide-stone-100 rounded-xl border border-stone-200 bg-white">
                {specs.map(([k, v]) => (
                  <div key={k} className="grid grid-cols-3 gap-4 px-4 py-3 text-sm">
                    <dt className="text-stone-500">{k}</dt>
                    <dd className="col-span-2 font-medium text-stone-900">{v}</dd>
                  </div>
                ))}
              </dl>
            </section>
          )}

          {product.ingredients && (
            <section className="mt-8">
              <h2 className="text-lg font-semibold">Ingredients</h2>
              <p className="mt-2 text-sm leading-relaxed text-stone-600">{product.ingredients}</p>
            </section>
          )}
        </div>
      </div>

      <AlsoBought productId={product.id} />
      {product.category && <Related categoryId={product.category.id} productId={product.id} />}
    </div>
  );
}
