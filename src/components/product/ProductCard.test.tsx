import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { product, renderElement } from '@/test/render';
import { ProductCard } from './ProductCard';

describe('ProductCard', () => {
  it('shows the selling price, MRP and discount', () => {
    renderElement(<ProductCard product={product()} />);
    expect(screen.getByText('₹799')).toBeInTheDocument();
    expect(screen.getByText('₹899')).toBeInTheDocument();
    expect(screen.getByText('11% OFF')).toBeInTheDocument();
    expect(screen.getByText('In stock')).toBeInTheDocument();
  });

  it('adds to the cart and confirms with a message', async () => {
    renderElement(<ProductCard product={product()} />);
    await userEvent.click(screen.getByRole('button', { name: /add/i }));
    expect(await screen.findByText('Added to cart')).toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem('ssd.cart.v1')!)).toHaveLength(1);
  });

  it('cannot add a sold-out product', () => {
    renderElement(<ProductCard product={product({ stockQuantity: 0 })} />);
    expect(screen.getByRole('button', { name: /add/i })).toBeDisabled();
    expect(screen.getByText('Sold out')).toBeInTheDocument();
  });

  it('asks guests to sign in before saving', async () => {
    renderElement(<ProductCard product={product()} />);
    await userEvent.click(screen.getByRole('button', { name: /save keratin/i }));
    expect(await screen.findByText('Sign in to save products')).toBeInTheDocument();
  });

  it("shows the buyer's own price when the server quotes a lower one", () => {
    const quote = { productId: 1, quantity: 1, minOrderQuantity: 1, mrp: 899, listUnitPrice: 799, discountPercent: 10, discountLabel: 'Gold price', unitPrice: 719.1, lineTotal: 719.1 };
    renderElement(<ProductCard product={product()} quote={quote} />);
    expect(screen.getByText('Gold price')).toBeInTheDocument();
    expect(screen.getByText('20% OFF')).toBeInTheDocument();
  });

  it('shows the minimum order and adds that many at first', async () => {
    renderElement(<ProductCard product={product({ minOrderQuantity: 6 })} />);
    expect(screen.getByText('Min. order 6 units')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /add/i }));
    expect(JSON.parse(localStorage.getItem('ssd.cart.v1')!)[0].quantity).toBe(6);
  });
});
