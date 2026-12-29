import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import api from '../api/axios';
import { useAuth } from './AuthContext';
import { useStoreConfig } from './StoreConfigContext';

const CartContext = createContext();
const GUEST_CART_KEY = 'aurenza_guest_cart';
const GIFT_OPTIONS_KEY = 'aurenza_gift_options';
export const CEDAR_BOX_FEE = 450;

const DEFAULT_GIFT_OPTIONS = {
  packaging: 'cotton_pouch',
  note: '',
  hidePrice: false,
};

const readGuestCart = () => {
  try {
    return JSON.parse(localStorage.getItem(GUEST_CART_KEY)) || [];
  } catch {
    return [];
  }
};
const writeGuestCart = (items) => localStorage.setItem(GUEST_CART_KEY, JSON.stringify(items));

const readGiftOptions = () => {
  try {
    const parsed = JSON.parse(localStorage.getItem(GIFT_OPTIONS_KEY));
    if (!parsed || typeof parsed !== 'object') return DEFAULT_GIFT_OPTIONS;
    return {
      packaging: parsed.packaging === 'cedar_box' ? 'cedar_box' : 'cotton_pouch',
      note: typeof parsed.note === 'string' ? parsed.note.slice(0, 280) : '',
      hidePrice: Boolean(parsed.hidePrice),
    };
  } catch {
    return DEFAULT_GIFT_OPTIONS;
  }
};

export const CartProvider = ({ children }) => {
  const { user } = useAuth();
  const { config } = useStoreConfig();
  const [cart, setCart] = useState({ items: [] });
  const [loading, setLoading] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [giftOptions, setGiftOptionsState] = useState(readGiftOptions);

  const openDrawer = useCallback(() => setDrawerOpen(true), []);
  const closeDrawer = useCallback(() => setDrawerOpen(false), []);

  const setGiftOptions = useCallback((updater) => {
    setGiftOptionsState((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : { ...prev, ...updater };
      const sanitized = {
        packaging: next.packaging === 'cedar_box' ? 'cedar_box' : 'cotton_pouch',
        note: typeof next.note === 'string' ? next.note.slice(0, 280) : '',
        hidePrice: Boolean(next.hidePrice),
      };
      try {
        localStorage.setItem(GIFT_OPTIONS_KEY, JSON.stringify(sanitized));
      } catch {
        // ignore storage errors
      }
      return sanitized;
    });
  }, []);

  const resetGiftOptions = useCallback(() => {
    setGiftOptionsState(DEFAULT_GIFT_OPTIONS);
    try {
      localStorage.removeItem(GIFT_OPTIONS_KEY);
    } catch {
      // ignore
    }
  }, []);

  const fetchServerCart = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/cart');
      setCart(data);
    } catch {
      // silent
    } finally {
      setLoading(false);
    }
  }, []);

  const loadGuestCart = useCallback(() => {
    setCart({ items: readGuestCart() });
  }, []);

  const mergeGuestCartIntoServer = useCallback(async () => {
    const guestItems = readGuestCart();
    if (guestItems.length > 0) {
      try {
        const payload = guestItems.map((item) => ({
          productId: item.product?._id || item.product,
          quantity: item.quantity,
          variantSku: item.variantSku,
        }));
        const { data } = await api.post('/cart/merge', { items: payload });
        writeGuestCart([]);
        setCart(data);
        toast.success('Your saved bag items have been added to your account');
        return;
      } catch {
        // fallback to loading server cart
      }
    }
    fetchServerCart();
  }, [fetchServerCart]);

  useEffect(() => {
    if (user && !['admin', 'staff'].includes(user.role)) {
      mergeGuestCartIntoServer();
    } else {
      loadGuestCart();
    }
  }, [user, mergeGuestCartIntoServer, loadGuestCart]);

  const addToCart = useCallback(async (product, quantity = 1, variantSku, { openBag = true, silent = false } = {}) => {
    const productId = typeof product === 'string' ? product : product._id;

    if (user) {
      const { data } = await api.post('/cart', { productId, quantity, variantSku });
      setCart(data);
      if (!silent) toast.success('Added to your bag');
      if (openBag) setDrawerOpen(true);
      return;
    }

    let fullProduct = typeof product === 'object' ? product : null;
    if (!fullProduct) {
      const { data } = await api.get(`/products/${productId}`);
      fullProduct = data;
    }

    const items = readGuestCart();
    const hasVariants = fullProduct.variants?.some((v) => v.isActive);
    if (hasVariants && !variantSku) {
      throw new Error('Please choose a variant before adding this piece.');
    }
    const variant = variantSku
      ? fullProduct.variants?.find((v) => v.sku === variantSku && v.isActive)
      : null;
    if (variantSku && !variant) {
      throw new Error('Selected variant is unavailable.');
    }

    const currentPrice = variant?.price ?? fullProduct.price;
    const availableStock = variant ? variant.stock : fullProduct.stock;
    const existing = items.find(
      (i) => i.product._id === fullProduct._id && String(i.variantSku || '') === String(variantSku || '')
    );

    if (existing) {
      if (existing.quantity + quantity > availableStock) {
        throw new Error('Requested quantity exceeds available stock.');
      }
      existing.quantity += quantity;
      existing.price = currentPrice;
    } else {
      if (quantity > availableStock) {
        throw new Error('Requested quantity exceeds available stock.');
      }
      items.push({
        _id: `${fullProduct._id}-${variantSku || 'default'}`,
        product: fullProduct,
        variantSku,
        quantity,
        price: currentPrice,
      });
    }

    writeGuestCart(items);
    setCart({ items });
    if (!silent) toast.success('Added to your bag');
    if (openBag) setDrawerOpen(true);
  }, [user]);

  const updateItem = useCallback(async (itemId, quantity) => {
    if (user) {
      try {
        const { data } = await api.put(`/cart/${itemId}`, { quantity });
        setCart(data);
      } catch (err) {
        toast.error(err.userMessage || 'Could not update quantity.');
      }
      return;
    }
    const current = readGuestCart();
    const target = current.find((i) => i._id === itemId);
    if (target) {
      const variant = target.variantSku
        ? target.product.variants?.find((v) => v.sku === target.variantSku)
        : null;
      const stock = variant ? variant.stock : target.product.stock;
      if (quantity > stock) {
        toast.error('Requested quantity exceeds available stock.');
        return;
      }
    }
    const items = current.map((i) => (i._id === itemId ? { ...i, quantity } : i));
    writeGuestCart(items);
    setCart({ items });
  }, [user]);

  const removeItem = useCallback(async (itemId) => {
    if (user) {
      try {
        const { data } = await api.delete(`/cart/${itemId}`);
        setCart(data);
        toast.success('Removed from bag');
      } catch (err) {
        toast.error(err.userMessage || 'Could not remove item.');
      }
      return;
    }
    const items = readGuestCart().filter((i) => i._id !== itemId);
    writeGuestCart(items);
    setCart({ items });
    toast.success('Removed from bag');
  }, [user]);

  const clearGuestCart = useCallback(() => {
    writeGuestCart([]);
    setCart({ items: [] });
  }, []);

  const cedarBoxFee = Number(config?.cedarBoxFee ?? CEDAR_BOX_FEE);
  const cartCount = useMemo(
    () => cart.items?.reduce((sum, i) => sum + i.quantity, 0) || 0,
    [cart.items]
  );
  const cartTotal = useMemo(
    () => cart.items?.reduce((sum, i) => sum + i.quantity * i.price, 0) || 0,
    [cart.items]
  );
  const packagingFee = cartCount > 0 && giftOptions.packaging === 'cedar_box' ? cedarBoxFee : 0;

  const value = useMemo(
    () => ({
      cart,
      loading,
      drawerOpen,
      openDrawer,
      closeDrawer,
      addToCart,
      updateItem,
      removeItem,
      clearGuestCart,
      fetchCart: user ? fetchServerCart : loadGuestCart,
      cartCount,
      cartTotal,
      packagingFee,
      cedarBoxFee,
      giftOptions,
      setGiftOptions,
      resetGiftOptions,
      isGuestCart: !user,
    }),
    [
      cart,
      loading,
      drawerOpen,
      openDrawer,
      closeDrawer,
      addToCart,
      updateItem,
      removeItem,
      clearGuestCart,
      user,
      fetchServerCart,
      loadGuestCart,
      cartCount,
      cartTotal,
      packagingFee,
      cedarBoxFee,
      giftOptions,
      setGiftOptions,
      resetGiftOptions,
    ]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
};

export const useCart = () => useContext(CartContext);