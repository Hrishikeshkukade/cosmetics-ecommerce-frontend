import { useNavigate } from 'react-router';
import type { Product } from '@/api/types';
import { useAuth } from '@/lib/auth';
import { useToast } from '@/lib/toast';
import { useCart } from '@/features/cart/CartProvider';
import { useSaved } from '@/features/account/SavedProvider';

export function useSaveToggle() {
  const { isAuthenticated } = useAuth();
  const saved = useSaved();
  const toast = useToast();
  const navigate = useNavigate();
  return (product: Product) => {
    if (!isAuthenticated) {
      toast.show({ title: 'Sign in to save products', action: { label: 'Sign in', onClick: () => navigate('/login') } });
      return;
    }
    const nowSaved = saved.toggle(product);
    toast.show({ title: nowSaved ? 'Saved for later' : 'Removed from saved', tone: 'success' });
  };
}

export function useAddToCart() {
  const cart = useCart();
  const toast = useToast();
  const navigate = useNavigate();
  return (product: Product, quantity?: number) => {
    const inCart = cart.quantityOf(product.id);
    const moq = Math.max(1, product.minOrderQuantity ?? 1);
    // The first add starts at the minimum order; later adds top up one at a time.
    quantity ??= inCart > 0 ? 1 : moq;
    if (inCart + quantity < moq) quantity = moq - inCart;
    if (inCart + quantity > product.stockQuantity) {
      toast.error(
        'Not enough stock',
        inCart === 0 && moq > product.stockQuantity
          ? `The minimum order is ${moq}, but only ${product.stockQuantity} are available. Contact us to order this product.`
          : `Only ${product.stockQuantity} available${inCart ? `, ${inCart} already in your cart` : ''}.`,
      );
      return;
    }
    cart.add(product, quantity);
    toast.show({ title: 'Added to cart', description: `${quantity} × ${product.name}`, tone: 'success', action: { label: 'View cart', onClick: () => navigate('/cart') } });
  };
}
