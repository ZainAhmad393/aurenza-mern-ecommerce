import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import api from '../api/axios';
import { useCart } from '../context/CartContext';
import ProductCard from '../components/ProductCard';
import { Page, PageHeader, ProductGridSkeleton, EmptyState, gridStagger, gridItem } from '../components/ui/Primitives';

const Wishlist = () => {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const { addToCart } = useCart();

  useEffect(() => {
    api.get('/wishlist')
      .then((res) => setProducts(res.data.products || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const addAll = async () => {
    try { await Promise.all(products.map((p) => { const variant=p.variants?.find(v=>v.isActive&&v.stock>0); return addToCart(p,1,variant?.sku); })); toast.success(`${products.length} pieces added to your bag`); }
    catch (err) { toast.error(err.userMessage || err.message || 'Some items could not be added. Choose variants on their product pages.'); }
  };

  return (
    <Page>
      <PageHeader title="Your wishlist" text={!loading && products.length ? `${products.length} saved ${products.length === 1 ? 'piece' : 'pieces'}` : 'Pieces you love, saved for later.'}>
        {!loading && products.length > 1 && (
          <motion.button initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.5 }} whileTap={{ scale: 0.97 }} onClick={addAll} className="btn-outline mt-6">
            Add all to bag
          </motion.button>
        )}
      </PageHeader>

      {loading ? (
        <ProductGridSkeleton count={4} cols="grid-cols-2 md:grid-cols-4" />
      ) : products.length === 0 ? (
        <EmptyState title="Your wishlist is empty" text="Tap the heart on any piece to save it here." to="/collections" cta="Browse the collection" />
      ) : (
        <motion.div variants={gridStagger} initial="hidden" animate="visible" className="grid grid-cols-2 md:grid-cols-4 gap-6">
          {products.map((p) => (
            <motion.div key={p._id} variants={gridItem}><ProductCard product={p} /></motion.div>
          ))}
        </motion.div>
      )}
    </Page>
  );
};

export default Wishlist;