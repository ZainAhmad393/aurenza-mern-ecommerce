import { Link } from 'react-router-dom';
import { FiTrash2, FiPlus, FiMinus } from 'react-icons/fi';
import { useCart } from '../context/CartContext';
import { getProductImageSrc } from '../utils/productImages';

const Cart = () => {
  const { cart, updateItem, removeItem, cartTotal } = useCart();

  if (!cart.items || cart.items.length === 0) {
    return (
      <div className="pt-40 pb-24 text-center">
        <p className="text-xl mb-4">Your bag is empty</p>
        <Link to="/collections" className="btn-primary">Continue Shopping</Link>
      </div>
    );
  }

  return (
    <div className="pt-32 pb-24 px-6 max-w-5xl mx-auto">
      <h1 className="text-4xl mb-10 text-center">Your Bag</h1>
      <div className="space-y-4 mb-10">
        {cart.items.map((item) => (
          <div key={item._id} className="flex items-center gap-4 card-surface rounded-xl p-4">
            <img src={getProductImageSrc(item.product)} alt={item.product?.name} className="w-20 h-20 rounded-lg object-cover" loading="lazy" />
            <div className="flex-1">
              <p className="font-display">{item.product?.name}</p>
              {item.variantSku && <p className="text-xs" style={{color:'var(--text-muted)'}}>Variant: {item.variantSku}</p>}
              <p style={{ color: 'var(--text-gold)' }}>Rs. {Number(item.price || 0).toLocaleString('en-PK')}</p>
            </div>
            <div className="flex items-center gap-2">
              <button onClick={() => updateItem(item._id, Math.max(1, item.quantity - 1))} className="btn-outline p-2"><FiMinus size={12} /></button>
              <span className="w-6 text-center">{item.quantity}</span>
              <button onClick={() => updateItem(item._id, item.quantity + 1)} className="btn-outline p-2"><FiPlus size={12} /></button>
            </div>
            <button onClick={() => removeItem(item._id)} aria-label="Remove"><FiTrash2 style={{ color: 'var(--text-muted)' }} /></button>
          </div>
        ))}
      </div>
      <div className="flex justify-between items-center card-surface rounded-xl p-6">
        <p className="text-xl">Total: <span style={{ color: 'var(--text-gold)' }}>Rs. {cartTotal.toLocaleString()}</span></p>
        <Link to="/checkout" className="btn-primary">Proceed to Checkout</Link>
      </div>
    </div>
  );
};

export default Cart;
