import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import ProductCard from '../components/ProductCard';
import { Page, PageHeader, ProductGridSkeleton, EmptyState, gridStagger, gridItem } from '../components/ui/Primitives';
import { normalizeApiList } from '../utils/normalizeApiList';

const Wishlist = () => {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const { user, wishlistIds } = useAuth();
  const { addToCart } = useCart();

  useEffect(() => {
    let active = true;
    setLoading(true);
    if (user) {
      api
        .get('/wishlist')
        .then((res) => {
          if (active) setProducts(res.data?.products || normalizeApiList(res.data));
        })
        .catch(() => {})
        .finally(() => {
          if (active) setLoading(false);
        });
    } else {
      if (!wishlistIds.length) {
        setProducts([]);
        setLoading(false);
        return undefined;
      }
      api
        .get('/products')
        .then((res) => {
          if (!active) return;
          const all = normalizeApiList(res.data);
          const idSet = new Set(wishlistIds.map(String));
          setProducts(all.filter((p) => idSet.has(String(p._id || p.id || p.slug))));
        })
        .catch(() => {})
        .finally(() => {
          if (active) setLoading(false);
        });
    }
    return () => {
      active = false;
    };
  }, [user, wishlistIds]);

  const addAll = async () => {
    try {
      for (const p of products) {
        const variant = p.variants?.find((v) => v.isActive && v.stock > 0);
        await addToCart(p, 1, variant?.sku, { openBag: false, silent: true });
      }
      toast.success(`${products.length} pieces added to your bag.`);
    } catch (err) {
      toast.error(err.userMessage || err.message || 'Some items could not be added. Choose options on their plate pages.');
    }
  };

  return (
    <Page>
      <PageHeader
        eyebrow="Saved Plates"
        title="Your saved edit"
        text={!loading && products.length ? `${products.length} saved ${products.length === 1 ? 'plate' : 'plates'}` : 'Numbered plates set aside for closer reading.'}
      >
        {!loading && products.length > 1 && (
          <motion.button
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.25 }}
            whileTap={{ scale: 0.98 }}
            onClick={addAll}
            className="btn-outline mt-6"
          >
            Add all to bag
          </motion.button>
        )}
      </PageHeader>

      {loading ? (
        <ProductGridSkeleton count={4} cols="grid-cols-2 md:grid-cols-4" />
      ) : products.length === 0 ? (
        <EmptyState
          title="No saved plates yet"
          text="Use the Save mark on any catalogue plate to keep it here."
          to="/collections"
          cta="Browse the catalogue"
        />
      ) : (
        <motion.div variants={gridStagger} initial="hidden" animate="visible" className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-6">
          {products.map((p, index) => (
            <motion.div key={p._id} variants={gridItem}>
              <ProductCard product={p} index={index} uniform />
            </motion.div>
          ))}
        </motion.div>
      )}
    </Page>
  );
};

export default Wishlist;