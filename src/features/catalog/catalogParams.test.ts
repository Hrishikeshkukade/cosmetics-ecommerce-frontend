import { describe, expect, it } from 'vitest';
import { searchFromParams } from './catalogParams';

describe('searchFromParams', () => {
  it('maps the URL to a search request', () => {
    const s = searchFromParams(new URLSearchParams('q=shampoo&category=3&brand=2&min=100&max=900&stock=1&sort=price-asc&page=2'));
    expect(s).toMatchObject({ keyword: 'shampoo', categoryId: 3, brandId: 2, minPrice: 100, maxPrice: 900, inStockOnly: true, sortBy: 'price', sortOrder: 'asc', page: 1 });
  });

  it('ignores junk values instead of sending them to the server', () => {
    const s = searchFromParams(new URLSearchParams('category=abc&page=-4&sort=password&min=-5'));
    expect(s.categoryId).toBeUndefined();
    expect(s.minPrice).toBeUndefined();
    expect(s.page).toBe(0);
    expect(s.sortKey).toBe('newest');
    expect(s.sortBy).toBe('createdAt');
  });
});
