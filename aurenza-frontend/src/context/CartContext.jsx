import { createContext, useContext, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import api from '../api/axios';
import { useAuth } from './AuthContext';

const CartContext = createContext();
const GUEST_CART_KEY = 'aurenza_guest_cart';

const readGuestCart = () => {
  try {
    return JSON.parse(localStorage.getItem(GUEST_CART_KEY)) || [];
  } catch {
    return [];
  }
};
const writeGuestCart = (items) => localStorage.setItem(GUEST_CART_KEY, JSON.stringify(items));

export const CartProvider = ({ children }) => {
  const { user } = useAuth();
  const [cart, setCart] = useState({ items: [] });
  const [loading, setLoading] = useState(false);

  // Server cart (logged-in users)
  const fetchServerCart = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/cart');
      setCart(data);
    } catch (err) {
      // silent
    } finally {
      setLoading(false);
    }
  };

  // Guest cart (localStorage) - shaped identically to the server cart so
  // Cart.jsx / Checkout.jsx don't need to know which mode they're in.
  const loadGuestCart = () => {
    const items = readGuestCart();
    setCart({ items });
  };

  useEffect(() => {
    if (user) {
      mergeGuestCartIntoServer();
    } else {
      loadGuestCart();
    }
  }, [user]);

  // Called right after login/signup: pushes any items added as a guest
  // into the now-authenticated user's server-side cart, then clears local storage.
  const mergeGuestCartIntoServer = async () => {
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
      } catch (err) {
        // if merge fails for any reason, don't block loading the real cart
      }
    }
    fetchServerCart();
  };

  const addToCart = async (product, quantity = 1, variantSku) => {
    const productId = typeof product === 'string' ? product : product._id;

    if (user) {
      const { data } = await api.post('/cart', { productId, quantity, variantSku });
      setCart(data);
      toast.success('Added to bag');
      return;
    }

    // Guest flow - needs the full product object to store locally.
    let fullProduct = typeof product === 'object' ? product : null;
    if (!fullProduct) {
      const { data } = await api.get(`/products/${productId}`);
      fullProduct = data;
    }

    const items = readGuestCart();
    const hasVariants=fullProduct.variants?.some(v=>v.isActive); if(hasVariants&&!variantSku) throw new Error('Choose a variant before adding this product.');
    const variant = variantSku ? fullProduct.variants?.find(v => v.sku === variantSku && v.isActive) : null;
    if (variantSku && !variant) throw new Error('Selected variant is unavailable.');
    const currentPrice = variant?.price ?? fullProduct.price;
    const existing = items.find((i) => i.product._id === fullProduct._id && String(i.variantSku||'')===String(variantSku||''));
    if (existing) {
      if(existing.quantity+quantity>(variant?variant.stock:fullProduct.stock)) throw new Error('Requested quantity exceeds available stock.');
      existing.quantity += quantity; existing.price=currentPrice;
    } else {
      if(quantity>(variant?variant.stock:fullProduct.stock)) throw new Error('Requested quantity exceeds available stock.');
      items.push({ _id: `${fullProduct._id}-${variantSku||'default'}`, product: fullProduct, variantSku, quantity, price: currentPrice });
    }
    writeGuestCart(items);
    setCart({ items });
    toast.success('Added to bag');
  };

  const updateItem = async (itemId, quantity) => {
    if (user) {
      try { const { data } = await api.put(`/cart/${itemId}`, { quantity }); setCart(data); } catch(err) { toast.error(err.userMessage || 'Could not update quantity.'); }
      return;
    }
    const current = readGuestCart(); const target=current.find(i=>i._id===itemId); if(target){const variant=target.variantSku?target.product.variants?.find(v=>v.sku===target.variantSku):null;const stock=variant?variant.stock:target.product.stock;if(quantity>stock){toast.error('Requested quantity exceeds available stock.');return;}} const items = current.map((i) => (i._id === itemId ? { ...i, quantity } : i));
    writeGuestCart(items);
    setCart({ items });
  };

  const removeItem = async (itemId) => {
    if (user) {
      try { const { data } = await api.delete(`/cart/${itemId}`); setCart(data); toast.success('Removed from bag'); } catch(err) { toast.error(err.userMessage || 'Could not remove item.'); }
      return;
    }
    const items = readGuestCart().filter((i) => i._id !== itemId);
    writeGuestCart(items);
    setCart({ items });
    toast.success('Removed from bag');
  };

  const clearGuestCart = () => {
    writeGuestCart([]);
    setCart({ items: [] });
  };

  const cartCount = cart.items?.reduce((sum, i) => sum + i.quantity, 0) || 0;
  const cartTotal = cart.items?.reduce((sum, i) => sum + i.quantity * i.price, 0) || 0;

  return (
    <CartContext.Provider
      value={{
        cart,
        loading,
        addToCart,
        updateItem,
        removeItem,
        clearGuestCart,
        fetchCart: user ? fetchServerCart : loadGuestCart,
        cartCount,
        cartTotal,
        isGuestCart: !user,
      }}
    >
      {children}
    </CartContext.Provider>
  );
};

export const useCart = () => useContext(CartContext);
