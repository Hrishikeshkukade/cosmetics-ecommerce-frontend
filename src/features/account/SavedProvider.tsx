import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Product } from '@/api/types';
import { readJson, writeJson } from '@/lib/storage';
import { useAuth } from '@/lib/auth';

/** "Saved for later" list, kept per user on this device. */
interface SavedApi {
  items: Product[];
  isSaved: (id: number) => boolean;
  toggle: (product: Product) => boolean;
  remove: (id: number) => void;
}

const SavedContext = createContext<SavedApi | null>(null);
const keyFor = (userId: number | null) => (userId == null ? null : `ssd.saved.${userId}`);

export function SavedProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const [state, setState] = useState(() => ({ userId, items: readSaved(userId) }));

  // Switch lists when a different user signs in (adjusting state during render).
  if (state.userId !== userId) setState({ userId, items: readSaved(userId) });

  useEffect(() => {
    const key = keyFor(state.userId);
    if (key) writeJson(key, state.items);
  }, [state]);

  const value = useMemo<SavedApi>(() => {
    const ids = new Set(state.items.map((p) => p.id));
    return {
      items: state.items,
      isSaved: (id) => ids.has(id),
      toggle: (product) => {
        const saved = !ids.has(product.id);
        setState((s) => ({
          ...s,
          items: saved ? [product, ...s.items].slice(0, 200) : s.items.filter((p) => p.id !== product.id),
        }));
        return saved;
      },
      remove: (id) => setState((s) => ({ ...s, items: s.items.filter((p) => p.id !== id) })),
    };
  }, [state.items]);

  return <SavedContext.Provider value={value}>{children}</SavedContext.Provider>;
}

function readSaved(userId: number | null): Product[] {
  const key = keyFor(userId);
  return key ? readJson<Product[]>(key, []) : [];
}

// eslint-disable-next-line react-refresh/only-export-components -- hook belongs with its provider
export function useSaved(): SavedApi {
  const ctx = useContext(SavedContext);
  if (!ctx) throw new Error('useSaved must be used inside SavedProvider');
  return ctx;
}
