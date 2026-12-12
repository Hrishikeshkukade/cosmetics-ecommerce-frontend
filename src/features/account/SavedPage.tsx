import { Heart } from 'lucide-react';
import { ButtonLink } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/Feedback';
import { ProductGrid } from '@/components/product/ProductCard';
import { useSaved } from './SavedProvider';

export default function SavedPage() {
  const { items } = useSaved();
  if (!items.length) {
    return <EmptyState icon={<Heart className="size-6" />} title="Nothing saved yet" description="Tap the heart on any product to keep it here for your next order." action={<ButtonLink to="/products">Browse catalogue</ButtonLink>} />;
  }
  return (
    <div>
      <p className="mb-4 text-sm text-stone-500">Prices and stock shown are from when you saved each product; open it to see the current price.</p>
      <ProductGrid products={items} />
    </div>
  );
}
