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
});
