import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import toast from 'react-hot-toast';
import api from '../api/axios';
import { useCart } from '../context/CartContext';
import { initTryOnModels, getFaceAnchors, getHandAnchors } from '../utils/tryOnEngine';
import { Page, PageHeader, EASE } from '../components/ui/Primitives';
import { getProductImageSrc, TRYON_MODEL_PORTRAIT } from '../utils/productImages';
import { normalizeApiList } from '../utils/normalizeApiList';

const DEFAULT_MODELS = [
  { id: 'model-1', label: 'Studio Portrait', img: TRYON_MODEL_PORTRAIT },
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
    api
      .get('/products')
      .then((res) => setProducts(normalizeApiList(res.data).filter((p) => p.tryOnType && p.tryOnType !== 'none')))
      .catch(() => setProducts([]));
  }, []);

  useEffect(() => {
    if (productId) api.get(`/products/${productId}`).then((res) => setProduct(res.data)).catch(() => {});
  }, [productId]);

  const changeSource = (src) => {
    setSourceImage(src);
    setResultReady(false);
    setShowOriginal(false);
  };

  const handleUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
    objectUrl.current = URL.createObjectURL(file);
    changeSource(objectUrl.current);
    e.target.value = '';
  };

  const pickProduct = (p) => {
    setProduct(p);
    setResultReady(false);
  };

  const runTryOn = async () => {
    if (!product) return toast.error('Choose a piece to try on first.');
    if (!modelsReady) return toast.error('Still calibrating — try again in a moment.');

    setProcessing(true);
    setResultReady(false);
    setShowOriginal(false);
    try {
      const img = imgRef.current;
      if (!img) throw new Error('The preview image is not ready. Please try again.');
      if (!img.complete || !img.naturalWidth) {
        await new Promise((resolve, reject) => {
          const onLoad = () => {
            cleanup();
            resolve();
          };
          const onError = () => {
            cleanup();
            reject(new Error('Could not load the preview photo. Please choose another photo.'));
          };
          const cleanup = () => {
            img.removeEventListener('load', onLoad);
            img.removeEventListener('error', onError);
          };
          img.addEventListener('load', onLoad, { once: true });
          img.addEventListener('error', onError, { once: true });
        });
      }
      if (!img.naturalWidth || !img.naturalHeight) {
        throw new Error('The preview photo is invalid. Please choose another photo.');
      }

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
        [a.leftEar, a.rightEar].forEach((pt) =>
          ctx.drawImage(overlay, pt.x - size / 2, pt.y - size / 4, size, size * 1.4)
        );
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
      <PageHeader
        eyebrow="Fitting Mirror"
        title="Virtual try-on"
        text="Select the studio portrait or upload a clear front-facing photo. Processing runs strictly inside your browser."
      />

      <div className="grid lg:grid-cols-2 gap-10 lg:gap-14">
        <div>
          <div className="tryon-frame">
            <img
              ref={imgRef}
              src={sourceImage}
              crossOrigin="anonymous"
              alt="Photo to try jewellery on"
              className={`w-full h-full object-cover ${canvasVisible ? 'hidden' : 'block'}`}
            />
            <canvas
              ref={canvasRef}
              className={`w-full h-full object-cover ${canvasVisible ? 'block' : 'hidden'}`}
            />

            <AnimatePresence>
              {processing && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="tryon-processing"
                >
                  <motion.div
                    className="tryon-scan-band"
                    animate={{ top: ['-10%', '100%'] }}
                    transition={{ duration: 1.4, repeat: Infinity, ease: 'easeInOut' }}
                  />
                </motion.div>
              )}
            </AnimatePresence>

            <AnimatePresence>
              {resultReady && (
                <motion.button
                  type="button"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  onPointerDown={() => setShowOriginal(true)}
                  onPointerUp={() => setShowOriginal(false)}
                  onPointerLeave={() => setShowOriginal(false)}
                  className="tryon-compare-btn"
                >
                  Hold to compare original
                </motion.button>
              )}
            </AnimatePresence>
          </div>

          <div className="flex gap-2.5 flex-wrap items-center">
            {DEFAULT_MODELS.map((m) => (
              <button
                type="button"
                key={m.id}
                onClick={() => changeSource(m.img)}
                className={sourceImage === m.img ? 'btn-primary' : 'btn-outline'}
              >
                {m.label}
              </button>
            ))}
            <label className="btn-outline cursor-pointer inline-flex items-center gap-2">
              Upload photo
              <input type="file" accept="image/*" onChange={handleUpload} className="sr-only" />
            </label>
          </div>
          <p className="text-xs mt-3 ink-muted">
            Note: Use even front lighting. For rings &amp; bracelets, hold your hand open clearly toward the camera.
          </p>
        </div>

        <div>
          <div className="flex gap-2 flex-wrap mb-5" role="tablist" aria-label="Jewellery type">
            {TYPES.map((t) => (
              <button
                type="button"
                key={t.key || 'all'}
                role="tab"
                aria-selected={filter === t.key}
                onClick={() => setFilter(t.key)}
                className="chip"
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-3 sm:grid-cols-4 gap-3 mb-6 max-h-72 overflow-y-auto pr-1">
            {shown.length === 0 && (
              <p className="col-span-full text-sm ink-muted">
                No try-on plates in this type yet.
              </p>
            )}
            {shown.map((p) => {
              const active = product?._id === p._id;
              return (
                <motion.button
                  type="button"
                  key={p._id}
                  whileHover={{ y: -2 }}
                  whileTap={{ scale: 0.96 }}
                  onClick={() => pickProduct(p)}
                  aria-label={p.name}
                  aria-pressed={active}
                  className={`tryon-swatch ${active ? 'is-active' : ''}`}
                >
                  <img src={getProductImageSrc(p)} alt="" loading="lazy" className="w-full aspect-square object-cover" />
                </motion.button>
              );
            })}
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={product?._id || 'none'}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.3, ease: EASE }}
              className="mb-6 min-h-[64px]"
            >
              <h2 className="font-display text-2xl">
                {product ? product.name : 'Choose a plate to preview'}
              </h2>
              {product && (
                <p className="font-medium ink-brass">
                  Rs. {Number(product.price || 0).toLocaleString('en-PK')}
                </p>
              )}
            </motion.div>
          </AnimatePresence>

          <motion.button
            type="button"
            whileTap={{ scale: 0.98 }}
            onClick={runTryOn}
            disabled={processing || !modelsReady || !product}
            className="btn-primary w-full"
          >
            {!modelsReady
              ? 'Calibrating mirror…'
              : processing
              ? 'Placing piece…'
              : resultReady
              ? 'Try again'
              : 'Preview on portrait'}
          </motion.button>

          <AnimatePresence>
            {resultReady && product && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="overflow-hidden"
              >
                <div className="grid grid-cols-3 gap-3 pt-4">
                  <button type="button" onClick={() => addToCart(product)} className="btn-outline col-span-3 sm:col-span-1">
                    Add to bag
                  </button>
                  <button type="button" onClick={download} className="btn-outline">
                    Save
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setResultReady(false);
                      setShowOriginal(false);
                    }}
                    className="btn-outline"
                  >
                    Reset
                  </button>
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