import { createContext, useContext, useState, useEffect } from 'react';
import { useAuth } from './AuthContext';

const WishlistContext = createContext();

const loadWishlist = (userId) => {
  if (userId == null) return [];
  try {
    return JSON.parse(localStorage.getItem(`wishlist_${userId}`)) || [];
  } catch {
    return [];
  }
};

// eslint-disable-next-line react-refresh/only-export-components -- hook lives next to its provider
export const useWishlist = () => {
  const context = useContext(WishlistContext);
  if (!context) throw new Error('useWishlist must be used within WishlistProvider');
  return context;
};

export const WishlistProvider = ({ children }) => {
  const { user } = useAuth();
  const userId = user?.id ?? null;

  // The wishlist belongs to the logged-in user: reload it when the user changes.
  const [state, setState] = useState(() => ({ userId, items: loadWishlist(userId) }));
  if (state.userId !== userId) {
    setState({ userId, items: loadWishlist(userId) });
  }
  const wishlist = state.items;
  const setWishlist = (update) =>
    setState((prev) => ({ ...prev, items: typeof update === 'function' ? update(prev.items) : update }));

  useEffect(() => {
    if (user) {
      localStorage.setItem(`wishlist_${user.id}`, JSON.stringify(wishlist));
    }
  }, [wishlist, user]);

  const addToWishlist = (product) => {
    if (!user) {
      alert('Please login to add items to wishlist');
      return;
    }
    
    if (!isInWishlist(product.id)) {
      setWishlist((prev) => [...prev, product]);
    }
  };

  const removeFromWishlist = (productId) => {
    setWishlist((prev) => prev.filter((item) => item.id !== productId));
  };

  const toggleWishlist = (product) => {
    if (isInWishlist(product.id)) {
      removeFromWishlist(product.id);
    } else {
      addToWishlist(product);
    }
  };

  const isInWishlist = (productId) => {
    return wishlist.some((item) => item.id === productId);
  };

  const clearWishlist = () => {
    setWishlist([]);
  };

  const value = {
    wishlist,
    addToWishlist,
    removeFromWishlist,
    toggleWishlist,
    isInWishlist,
    clearWishlist,
    wishlistCount: wishlist.length,
  };

  return <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>;
};