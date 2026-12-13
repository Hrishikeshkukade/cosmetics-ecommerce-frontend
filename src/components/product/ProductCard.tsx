import { Link } from 'react-router';
import { Heart, ShoppingCart } from 'lucide-react';
import type { Product, QuoteLine } from '@/api/types';
import { cn } from '@/lib/cn';
import { effectivePrice, formatPrice } from '@/lib/format';
import { useSaved } from '@/features/account/SavedProvider';
import { ProductImage } from '@/components/ui/Controls';
import { Skeleton } from '@/components/ui/Feedback';
import { useListingPrices } from '@/features/pricing/usePricing';
import { useAddToCart, useSaveToggle } from './useProductActions';

export function StockLabel({ stock, className }: { stock: number; className?: string }) {
  if (stock <= 0) return <span className={cn('text-xs font-semibold text-red-600', className)}>Out of stock</span>;
  if (stock <= 10) return <span className={cn('text-xs font-semibold text-amber-700', className)}>Only {stock} left</span>;
  return <span className={cn('text-xs font-semibold text-emerald-700', className)}>In stock</span>;
}

/**
 * Catalogue price, or the buyer's own price when the server quoted a lower one
 * (tier discount, promotion or quantity slab).
 */
export function PriceTag({ product, quote, size = 'md' }: { product: Pick<Product, 'price' | 'discountPrice'>; quote?: QuoteLine; size?: 'md' | 'lg' }) {
  const listed = effectivePrice(product);
  const price = quote && quote.unitPrice < listed ? quote.unitPrice : listed;
  const off = price < product.price ? Math.round(((product.price - price) / product.price) * 100) : 0;
  const label = price < listed ? quote?.discountLabel || 'Your price' : null;
  return (
    <div className="flex flex-wrap items-baseline gap-x-2">
      <span className={cn('font-bold text-stone-900', size === 'lg' ? 'text-3xl' : 'text-lg')}>{formatPrice(price)}</span>
      {off > 0 && (
        <>
          <span className={cn('text-stone-500 line-through', size === 'lg' ? 'text-lg' : 'text-sm')}>{formatPrice(product.price)}</span>
          <span className={cn('font-semibold text-emerald-700', size === 'lg' ? 'text-base' : 'text-xs')}>{off}% off</span>
        </>
      )}
      {label && <span className={cn('basis-full font-medium text-brand-700', size === 'lg' ? 'text-sm' : 'text-xs')}>{label}</span>}
    </div>
  );
}

export function ProductCard({ product, quote }: { product: Product; quote?: QuoteLine }) {
  const addToCart = useAddToCart();
  const toggleSave = useSaveToggle();
  const { isSaved } = useSaved();
  const listed = effectivePrice(product);
  const price = quote && quote.unitPrice < listed ? quote.unitPrice : listed;
  const off = price < product.price ? Math.round(((product.price - price) / product.price) * 100) : 0;
  const moq = Math.max(1, product.minOrderQuantity ?? 1);
  const soldOut = product.stockQuantity <= 0;
  const saved = isSaved(product.id);

  return (
    <article className="group relative flex flex-col overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-card transition-shadow hover:shadow-pop">
      <Link to={`/products/${product.id}`} className="relative block aspect-square overflow-hidden bg-stone-100">
        <ProductImage src={product.imageUrl} alt={product.name} className="size-full transition-transform duration-300 group-hover:scale-[1.03]" />
        <div className="absolute left-3 top-3 flex flex-col gap-1.5">
          {off > 0 && <span className="rounded-md bg-accent-700 px-2 py-0.5 text-xs font-bold text-white">{off}% OFF</span>}
          {soldOut && <span className="rounded-md bg-stone-900/80 px-2 py-0.5 text-xs font-semibold text-white">Sold out</span>}
        </div>
      </Link>
      <button
        type="button"
        onClick={() => toggleSave(product)}
        aria-pressed={saved}
        aria-label={saved ? `Remove ${product.name} from saved` : `Save ${product.name}`}
        className="absolute right-3 top-3 flex size-9 items-center justify-center rounded-full bg-white/90 text-stone-600 shadow-sm backdrop-blur hover:text-brand-700"
      >
        <Heart className={cn('size-4', saved && 'fill-brand-700 text-brand-700')} />
      </button>
      <div className="flex flex-1 flex-col p-4">
        {product.brand && <p className="text-xs font-semibold uppercase tracking-wide text-brand-700">{product.brand.name}</p>}
        <h3 className="mt-1 line-clamp-2 text-sm font-semibold leading-snug text-stone-900">
          <Link to={`/products/${product.id}`} className="hover:text-brand-800">{product.name}</Link>
        </h3>
        {(product.size || product.weight) && <p className="mt-1 text-xs text-stone-500">{[product.size, product.weight].filter(Boolean).join(' · ')}</p>}
        <div className="mt-auto pt-3">
          <PriceTag product={product} quote={quote} />
          {moq > 1 && <p className="mt-1 text-xs text-stone-500">Min. order {moq} units</p>}
          <div className="mt-3 flex items-center justify-between gap-2">
            <StockLabel stock={product.stockQuantity} />
            <button
              type="button"
              disabled={soldOut}
              onClick={() => addToCart(product)}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-brand-800 px-3 text-sm font-semibold text-white hover:bg-brand-900 disabled:bg-stone-200 disabled:text-stone-500"
            >
              <ShoppingCart className="size-4" aria-hidden />
              Add
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}

export function ProductCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white">
      <Skeleton className="aspect-square rounded-none" />
      <div className="space-y-2 p-4">
        <Skeleton className="h-3 w-1/3" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-5 w-1/2" />
        <Skeleton className="h-9 w-full" />
      </div>
    </div>
  );
}

export function ProductGrid({ products, loading, count = 8 }: { products?: Product[]; loading?: boolean; count?: number }) {
  const prices = useListingPrices(products);
  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 xl:grid-cols-4">
      {loading ? Array.from({ length: count }, (_, i) => <ProductCardSkeleton key={i} />) : products?.map((p) => <ProductCard key={p.id} product={p} quote={prices.line(p.id)} />)}
    </div>
  );
}
