import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { FiUpload, FiDownload, FiShoppingBag, FiRotateCcw } from 'react-icons/fi';
import toast from 'react-hot-toast';
import api from '../api/axios';
import { useCart } from '../context/CartContext';
import { initTryOnModels, getFaceAnchors, getHandAnchors } from '../utils/tryOnEngine';
import { Page, PageHeader, EASE } from '../components/ui/Primitives';
import { getProductImageSrc } from '../utils/productImages';
import { normalizeApiList } from '../utils/normalizeApiList';

// Replace with your own studio model shots.
const DEFAULT_MODELS = [
  // These are actual face/hand templates required by the landmark detector.
  { id: 'model-1', label: 'Face & neck', img: 'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?w=800&q=80' },
  { id: 'model-2', label: 'Hand', img: 'https://images.unsplash.com/photo-1526397751294-331021109fbd?w=800&q=80' },
];
const TYPES = [
  { key: '', label: 'All' },
  { key: 'earrings', label: 'Earrings' },
  { key: 'necklace', label: 'Necklaces' },
  { key: 'ring', label: 'Rings' },
  { key: 'bracelet', label: 'Bracelets' },
];

const loadImage = (src) =>
  new Promise((resolve, reject) => {
    const im = new Image();
    im.crossOrigin = 'anonymous';
    im.onload = () => resolve(im);
    im.onerror = reject;
    im.src = src;
  });

const VirtualTryOn = () => {
  const [searchParams] = useSearchParams();
  const productId = searchParams.get('productId');
  const { addToCart } = useCart();

  const [product, setProduct] = useState(null);
  const [products, setProducts] = useState([]);
  const [filter, setFilter] = useState('');
  const [sourceImage, setSourceImage] = useState(DEFAULT_MODELS[0].img);
  const [modelsReady, setModelsReady] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [resultReady, setResultReady] = useState(false);
  const [showOriginal, setShowOriginal] = useState(false);

  const imgRef = useRef(null);
  const canvasRef = useRef(null);
  const objectUrl = useRef(null);

  useEffect(() => {
    initTryOnModels()
      .then(() => setModelsReady(true))
      .catch((err) => {
        console.error(err);
        toast.error('Couldn’t load the try-on models. Check your connection and refresh.');
      });
    return () => objectUrl.current && URL.revokeObjectURL(objectUrl.current);
  }, []);

  useEffect(() => {
    api.get('/products').then((res) => setProducts(normalizeApiList(res.data).filter((p) => p.tryOnType && p.tryOnType !== 'none'))).catch(() => setProducts([]));
  }, []);

  useEffect(() => {
    if (productId) api.get(`/products/${productId}`).then((res) => setProduct(res.data)).catch(() => {});
  }, [productId]);

  const changeSource = (src) => { setSourceImage(src); setResultReady(false); setShowOriginal(false); };

  const handleUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
    objectUrl.current = URL.createObjectURL(file);
    changeSource(objectUrl.current);
    e.target.value = '';
  };

  const pickProduct = (p) => { setProduct(p); setResultReady(false); };

  const runTryOn = async () => {
    if (!product) return toast.error('Choose a piece to try on first');
    if (!modelsReady) return toast.error('Still loading — try again in a moment');

    setProcessing(true);
    setResultReady(false);
    setShowOriginal(false);
    try {
      const img = imgRef.current;
      if (!img) throw new Error('The preview image is not ready. Please try again.');
      if (!img.complete || !img.naturalWidth) {
        await new Promise((resolve, reject) => {
          const onLoad = () => { cleanup(); resolve(); };
          const onError = () => { cleanup(); reject(new Error('Could not load the preview photo. Please choose another photo.')); };
          const cleanup = () => { img.removeEventListener('load', onLoad); img.removeEventListener('error', onError); };
          img.addEventListener('load', onLoad, { once: true });
          img.addEventListener('error', onError, { once: true });
        });
      }
      if (!img.naturalWidth || !img.naturalHeight) throw new Error('The preview photo is invalid. Please choose another photo.');

      const canvas = canvasRef.current;
      if (!canvas) throw new Error('The preview canvas is not available. Please refresh and try again.');
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Your browser could not start the image preview.');
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0);

      const overlay = await loadImage(product.tryOnImage || getProductImageSrc(product));

      if (product.tryOnType === 'earrings') {
        const a = getFaceAnchors(img);
        if (!a) throw new Error('No face found. Try a clear, front-facing photo.');
        const size = a.faceWidth * 0.18;
        [a.leftEar, a.rightEar].forEach((pt) => ctx.drawImage(overlay, pt.x - size / 2, pt.y - size / 4, size, size * 1.4));
      } else if (product.tryOnType === 'necklace') {
        const a = getFaceAnchors(img);
        if (!a) throw new Error('No face found. Try a clear, front-facing photo.');
        const w = a.faceWidth * 1.3;
        ctx.drawImage(overlay, a.neckPoint.x - w / 2, a.neckPoint.y, w, w * 0.6);
      } else if (product.tryOnType === 'ring') {
        const a = getHandAnchors(img);
        if (!a) throw new Error('No hand found. Try a clear photo of your hand.');
        const size = a.handWidth * 0.45;
        ctx.drawImage(overlay, a.ringFingerJoint.x - size / 2, a.ringFingerJoint.y - size / 2, size, size);
      } else if (product.tryOnType === 'bracelet') {
        const a = getHandAnchors(img);
        if (!a) throw new Error('No wrist found. Try a photo that shows your wrist.');
        const w = a.handWidth * 1.1;
        ctx.drawImage(overlay, a.wrist.x - w / 2, a.wrist.y - w * 0.2, w, w * 0.5);
      }
      setResultReady(true);
    } catch (err) {
      toast.error(err?.message || 'We couldn’t process this photo. Try another one.');
    } finally {
      setProcessing(false);
    }
  };

  const download = () => {
    try {
      const a = document.createElement('a');
      a.href = canvasRef.current.toDataURL('image/png');
      a.download = `aurenza-try-on-${product?.slug || 'look'}.png`;
      a.click();
    } catch {
      toast.error('Your browser blocked saving this image. Try a screenshot instead.');
    }
  };

  const shown = products.filter((p) => !filter || p.tryOnType === filter);
  const canvasVisible = resultReady && !showOriginal;

  return (
    <Page narrow>
      <PageHeader title="Virtual try-on" text="Use a model photo or upload your own. Your photo stays in your browser and is never uploaded." />

      <div className="grid lg:grid-cols-2 gap-10 lg:gap-14">
        {/* STAGE */}
        <div>
          <div className="relative aspect-square rounded-2xl overflow-hidden card-surface mb-4">
            <img ref={imgRef} src={sourceImage} crossOrigin="anonymous" alt="Photo to try jewellery on" className="w-full h-full object-cover" style={{ display: canvasVisible ? 'none' : 'block' }} />
            <canvas ref={canvasRef} className="w-full h-full object-cover" style={{ display: canvasVisible ? 'block' : 'none' }} />

            {/* scanning beam while processing */}
            <AnimatePresence>
              {processing && (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 pointer-events-none" style={{ background: 'rgba(0,0,0,.25)' }}>
                  <motion.div
                    className="absolute inset-x-0 h-24"
                    style={{ background: 'linear-gradient(transparent, rgba(212,175,55,.45), transparent)', borderBottom: '1px solid var(--champagne-gold)' }}
                    animate={{ top: ['-10%', '100%'] }}
                    transition={{ duration: 1.4, repeat: Infinity, ease: 'easeInOut' }}
                  />
                </motion.div>
              )}
            </AnimatePresence>

            {/* before/after */}
            <AnimatePresence>
              {resultReady && (
                <motion.button initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} onPointerDown={() => setShowOriginal(true)} onPointerUp={() => setShowOriginal(false)} onPointerLeave={() => setShowOriginal(false)} className="absolute bottom-4 left-1/2 -translate-x-1/2 text-xs px-4 py-2 rounded-full backdrop-blur-md select-none" style={{ background: 'rgba(0,0,0,.55)', border: '1px solid var(--border-gold)' }}>
                  Hold to compare with original
                </motion.button>
              )}
            </AnimatePresence>
          </div>

          <div className="flex gap-2 flex-wrap items-center">
            {DEFAULT_MODELS.map((m) => (
              <button key={m.id} onClick={() => changeSource(m.img)} className={`text-xs ${sourceImage === m.img ? 'btn-primary' : 'btn-outline'}`}>{m.label}</button>
            ))}
            <label className="btn-outline text-xs cursor-pointer inline-flex items-center gap-2 focus-within:ring-2">
              <FiUpload /> Upload your photo
              <input type="file" accept="image/*" onChange={handleUpload} className="sr-only" />
            </label>
          </div>
          <p className="text-xs mt-3" style={{ color: 'var(--text-muted)' }}>Best results: good light, facing the camera. For rings and bracelets, show your hand and wrist clearly.</p>
        </div>

        {/* CONTROLS */}
        <div>
          <div className="flex gap-1 flex-wrap mb-5" role="tablist" aria-label="Jewellery type">
            {TYPES.map((t) => (
              <button key={t.key || 'all'} role="tab" aria-selected={filter === t.key} onClick={() => setFilter(t.key)} className="relative px-4 py-1.5 text-sm rounded-full" style={{ color: filter === t.key ? 'var(--bg-primary)' : 'var(--text-secondary)' }}>
                {filter === t.key && <motion.span layoutId="tryon-type" className="absolute inset-0 rounded-full" style={{ background: 'var(--champagne-gold)' }} transition={{ type: 'spring', stiffness: 400, damping: 32 }} />}
                <span className="relative">{t.label}</span>
              </button>
            ))}
          </div>

          <div className="grid grid-cols-3 sm:grid-cols-4 gap-3 mb-6 max-h-72 overflow-y-auto pr-1">
            {shown.length === 0 && <p className="col-span-full text-sm" style={{ color: 'var(--text-muted)' }}>No try-on pieces in this type yet.</p>}
            {shown.map((p) => {
              const active = product?._id === p._id;
              return (
                <motion.button key={p._id} whileHover={{ y: -3 }} whileTap={{ scale: 0.95 }} onClick={() => pickProduct(p)} aria-label={p.name} aria-pressed={active} className="rounded-xl overflow-hidden" style={{ boxShadow: active ? '0 0 0 2px var(--champagne-gold)' : '0 0 0 1px var(--border-subtle)' }}>
                  <img src={getProductImageSrc(p)} alt="" loading="lazy" className="w-full aspect-square object-cover" />
                </motion.button>
              );
            })}
          </div>

          <AnimatePresence mode="wait">
            <motion.div key={product?._id || 'none'} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.3, ease: EASE }} className="mb-6 min-h-[64px]">
              <h2 className="font-display text-2xl">{product ? product.name : 'Choose a piece to try on'}</h2>
              {product && <p style={{ color: 'var(--text-gold)' }}>Rs. {Number(product.price || 0).toLocaleString('en-PK')}</p>}
            </motion.div>
          </AnimatePresence>

          <motion.button whileTap={{ scale: 0.98 }} onClick={runTryOn} disabled={processing || !modelsReady || !product} className="btn-primary w-full disabled:opacity-50">
            {!modelsReady ? 'Getting ready…' : processing ? 'Placing jewellery…' : resultReady ? 'Try again' : 'Try it on'}
          </motion.button>

          <AnimatePresence>
            {resultReady && product && (
              <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
                <div className="grid grid-cols-3 gap-3 pt-4">
                  <button onClick={() => addToCart(product)} className="btn-outline text-sm inline-flex items-center justify-center gap-2 col-span-3 sm:col-span-1"><FiShoppingBag /> Add to bag</button>
                  <button onClick={download} className="btn-outline text-sm inline-flex items-center justify-center gap-2"><FiDownload /> Save</button>
                  <button onClick={() => { setResultReady(false); setShowOriginal(false); }} className="btn-outline text-sm inline-flex items-center justify-center gap-2"><FiRotateCcw /> Reset</button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </Page>
  );
};

export default VirtualTryOn;