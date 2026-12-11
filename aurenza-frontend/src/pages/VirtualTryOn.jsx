import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import toast from 'react-hot-toast';
import api from '../api/axios';
import { useCart } from '../context/CartContext';
import { useCurrency } from '../context/CurrencyContext';
import {
  initTryOnModels,
  initTryOnVideoModels,
  detectFaceLandmarks,
  detectHandLandmarks,
  detectPoseLandmarks,
  detectVideoLandmarks,
  createJewelryCutoutCanvas,
  drawFittedPiece,
  detectLimbSpanOnCanvas,
  computeEarringPlacements,
  computeNecklacePlacement,
  computeRingPlacement,
  computeBraceletPlacement,
  smoothLandmarks,
} from '../utils/tryOnEngine';
import { Page, PageHeader, EASE } from '../components/ui/Primitives';
import {
  getProductImageSrc,
  resolveTryOnOverlaySrc,
  TRYON_MODEL_PORTRAIT,
  TRYON_MODEL_HAND,
} from '../utils/productImages';
import { normalizeApiList } from '../utils/normalizeApiList';

const DEFAULT_MODELS = [
  { id: 'studio-portrait', label: '🪞 Portrait (Earrings & Necklaces)', img: TRYON_MODEL_PORTRAIT, mode: 'face' },
  { id: 'studio-hand', label: '🖐️ Hand & Wrist (Rings & Bangles)', img: TRYON_MODEL_HAND, mode: 'hand' },
];

const TYPES = [
  { key: '', label: '✨ All' },
  { key: 'earrings', label: '💎 Earrings' },
  { key: 'necklace', label: '📿 Necklaces' },
  { key: 'ring', label: '💍 Rings' },
  { key: 'bracelet', label: '✨ Bracelets' },
];

const FINGERS = [
  { key: 'ring', label: 'Ring' },
  { key: 'index', label: 'Index' },
  { key: 'middle', label: 'Middle' },
  { key: 'pinky', label: 'Pinky' },
];

const EAR_SIDES = [
  { key: 'both', label: 'Both Ears' },
  { key: 'left', label: 'Left' },
  { key: 'right', label: 'Right' },
];

const DEFAULT_ADJUST = {
  scale: 1,
  rotationDeg: 0,
  offsetX: 0,
  offsetY: 0,
  finger: 'ring',
  earSide: 'both',
  removeBg: true,
  tolerance: 44,
};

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
  const { formatPrice } = useCurrency();

  const [products, setProducts] = useState([]);
  const [activeProduct, setActiveProduct] = useState(null);
  const [layeredItems, setLayeredItems] = useState([]);
  const [filter, setFilter] = useState('');

  const [sourcePresetId, setSourcePresetId] = useState('studio-portrait');
  const [sourceImage, setSourceImage] = useState(DEFAULT_MODELS[0].img);
  const [adjust, setAdjust] = useState(DEFAULT_ADJUST);

  const [modelsState, setModelsState] = useState({ calibrating: true, fallbackOnly: false });
  const [processing, setProcessing] = useState(false);
  const [resultReady, setResultReady] = useState(false);
  const [showOriginal, setShowOriginal] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [liveArReady, setLiveArReady] = useState(false);

  const imgRef = useRef(null);
  const canvasRef = useRef(null);
  const liveCanvasRef = useRef(null);
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const liveRafRef = useRef(null);
  const smoothFaceRef = useRef(null);
  const smoothHandRef = useRef(null);
  const smoothPoseRef = useRef(null);
  const faceFadeRef = useRef(0);
  const handFadeRef = useRef(0);
  const bodyFadeRef = useRef(0);
  const objectUrlRef = useRef(null);
  const dragRef = useRef(null);
  const landmarkCacheRef = useRef({ key: '', face: null, hand: null, pose: null, imageData: null });
  const overlayCacheRef = useRef(new Map());

  useEffect(() => {
    initTryOnModels().then((res) => {
      setModelsState({ calibrating: false, fallbackOnly: Boolean(res?.fallbackOnly) });
    });
    return () => {
      if (liveRafRef.current) cancelAnimationFrame(liveRafRef.current);
      if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  useEffect(() => {
    api
      .get('/products')
      .then((res) => {
        const tryable = normalizeApiList(res.data).filter((p) => p.tryOnType && p.tryOnType !== 'none');
        setProducts(tryable);
        if (!productId && tryable.length > 0) {
          setActiveProduct((prev) => prev || tryable.find((p) => p.tryOnType === 'earrings') || tryable[0]);
        }
      })
      .catch(() => setProducts([]));
  }, [productId]);

  useEffect(() => {
    if (!productId) return;
    api
      .get(`/products/${productId}`)
      .then((res) => {
        if (res.data) {
          const p = res.data;
          setActiveProduct(p);
          if (p.tryOnType === 'ring' || p.tryOnType === 'bracelet') {
            setSourcePresetId('studio-hand');
            setSourceImage(DEFAULT_MODELS[1].img);
          }
        }
      })
      .catch(() => {});
  }, [productId]);

  const stopCamera = useCallback(() => {
    if (liveRafRef.current) {
      cancelAnimationFrame(liveRafRef.current);
      liveRafRef.current = null;
    }
    smoothFaceRef.current = null;
    smoothHandRef.current = null;
    smoothPoseRef.current = null;
    faceFadeRef.current = 0;
    handFadeRef.current = 0;
    bodyFadeRef.current = 0;
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setLiveArReady(false);
    setCameraOpen(false);
  }, []);

  const ensureCutout = useCallback(async (piece, cfg) => {
    const overlaySrc = resolveTryOnOverlaySrc(piece);
    let rawImg = overlayCacheRef.current.get(overlaySrc);
    if (!rawImg) {
      rawImg = await loadImage(overlaySrc);
      overlayCacheRef.current.set(overlaySrc, rawImg);
    }
    return createJewelryCutoutCanvas(rawImg, {
      tolerance: cfg.tolerance,
      removeBg: cfg.removeBg,
      clearInteriorHoles: piece.tryOnType === 'ring' || piece.tryOnType === 'bracelet',
      pieceType: piece.tryOnType || 'generic',
    });
  }, []);

  const startCamera = async () => {
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        return toast.error('Camera capture is not supported in this browser.');
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 960 }, height: { ideal: 960 } },
      });
      streamRef.current = stream;
      setCameraOpen(true);
      initTryOnVideoModels().then((res) => {
        setLiveArReady(Boolean(res?.ready));
      });
      requestAnimationFrame(() => {
        if (videoRef.current) videoRef.current.srcObject = stream;
      });
    } catch {
      toast.error('Camera access was blocked or unavailable. Please upload a photo instead.');
    }
  };

  // Real-time live AR camera render loop with smooth landmark filtering
  useEffect(() => {
    if (!cameraOpen) return undefined;
    let active = true;
    let preparedCutouts = [];

    const prepareAll = async () => {
      const itemsToRender = [
        ...layeredItems,
        ...(activeProduct ? [{ product: activeProduct, adjust }] : []),
      ];
      const next = [];
      for (const entry of itemsToRender) {
        try {
          const cutout = await ensureCutout(entry.product, entry.adjust);
          next.push({ product: entry.product, adjust: entry.adjust, cutout });
        } catch {
          // ignore unloadable overlay
        }
      }
      if (active) preparedCutouts = next;
    };
    prepareAll();

    const loop = (now) => {
      if (!active) return;
      const video = videoRef.current;
      const canvas = liveCanvasRef.current;
      if (video && canvas && video.readyState >= 2 && video.videoWidth > 0) {
        const w = video.videoWidth;
        const h = video.videoHeight;
        if (canvas.width !== w || canvas.height !== h) {
          canvas.width = w;
          canvas.height = h;
        }
        const ctx = canvas.getContext('2d');
        ctx.save();
        // Mirror webcam feed like a real dressing mirror
        ctx.translate(w, 0);
        ctx.scale(-1, 1);
        ctx.drawImage(video, 0, 0, w, h);
        ctx.restore();

        const needsFace = preparedCutouts.some(
          (i) => i.product.tryOnType === 'earrings' || i.product.tryOnType === 'necklace'
        );
        const needsPose = preparedCutouts.some((i) => i.product.tryOnType === 'necklace');
        const needsHand = preparedCutouts.some(
          (i) => i.product.tryOnType === 'ring' || i.product.tryOnType === 'bracelet'
        );

        const raw = detectVideoLandmarks(video, now, { needFace: needsFace, needHand: needsHand, needPose: needsPose });
        if (raw.face) {
          const mirroredFace = raw.face.map((p) => ({ x: 1 - p.x, y: p.y, z: p.z || 0 }));
          smoothFaceRef.current = smoothLandmarks(smoothFaceRef.current, mirroredFace, 0.3);
          faceFadeRef.current = faceFadeRef.current + (1 - faceFadeRef.current) * 0.2;
        } else {
          faceFadeRef.current = faceFadeRef.current * 0.84;
          if (faceFadeRef.current < 0.02) smoothFaceRef.current = null;
        }

        if (raw.pose) {
          const mirroredPose = raw.pose.map((p) => ({
            x: 1 - p.x,
            y: p.y,
            z: p.z || 0,
            visibility: p.visibility ?? 1,
          }));
          smoothPoseRef.current = smoothLandmarks(smoothPoseRef.current, mirroredPose, 0.3);
          bodyFadeRef.current = bodyFadeRef.current + (1 - bodyFadeRef.current) * 0.2;
        } else {
          bodyFadeRef.current = bodyFadeRef.current * 0.86;
          if (bodyFadeRef.current < 0.02) smoothPoseRef.current = null;
        }

        if (raw.hand) {
          const mirroredHand = raw.hand.map((p) => ({ x: 1 - p.x, y: p.y, z: p.z || 0 }));
          smoothHandRef.current = smoothLandmarks(smoothHandRef.current, mirroredHand, 0.3);
          handFadeRef.current = handFadeRef.current + (1 - handFadeRef.current) * 0.2;
        } else {
          handFadeRef.current = handFadeRef.current * 0.84;
          if (handFadeRef.current < 0.02) smoothHandRef.current = null;
        }

        for (const entry of preparedCutouts) {
          const cfg = entry.adjust;
          const opts = {
            scale: cfg.scale,
            offsetX: cfg.offsetX,
            offsetY: cfg.offsetY,
            extraRotationDeg: cfg.rotationDeg,
            earSide: cfg.earSide,
            poseLandmarks: smoothPoseRef.current,
          };
          const t = entry.product.tryOnType;
          if (t === 'earrings' && smoothFaceRef.current && faceFadeRef.current > 0.02) {
            const earRes = computeEarringPlacements(smoothFaceRef.current, w, h, opts);
            earRes?.placements?.forEach((pl) => drawFittedPiece(ctx, entry.cutout, pl, 'earrings', faceFadeRef.current));
          } else if (t === 'necklace' && smoothFaceRef.current && faceFadeRef.current > 0.02) {
            const neckPl = computeNecklacePlacement(smoothFaceRef.current, w, h, opts);
            drawFittedPiece(ctx, entry.cutout, neckPl, 'necklace', faceFadeRef.current);
          } else if (t === 'ring' && smoothHandRef.current && handFadeRef.current > 0.02) {
            const ringPl = computeRingPlacement(smoothHandRef.current, w, h, cfg.finger, opts);
            drawFittedPiece(ctx, entry.cutout, ringPl, 'ring', handFadeRef.current);
          } else if (t === 'bracelet' && smoothHandRef.current && handFadeRef.current > 0.02) {
            const wristPl = computeBraceletPlacement(smoothHandRef.current, w, h, opts);
            drawFittedPiece(ctx, entry.cutout, wristPl, 'bracelet', handFadeRef.current);
          }
        }
      }
      liveRafRef.current = requestAnimationFrame(loop);
    };

    liveRafRef.current = requestAnimationFrame(loop);
    return () => {
      active = false;
      if (liveRafRef.current) {
        cancelAnimationFrame(liveRafRef.current);
        liveRafRef.current = null;
      }
    };
  }, [cameraOpen, activeProduct, adjust, layeredItems, ensureCutout]);

  const captureCameraFrame = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    const temp = document.createElement('canvas');
    temp.width = video.videoWidth;
    temp.height = video.videoHeight;
    const tCtx = temp.getContext('2d');
    tCtx.translate(temp.width, 0);
    tCtx.scale(-1, 1);
    tCtx.drawImage(video, 0, 0);
    const dataUrl = temp.toDataURL('image/jpeg', 0.92);
    stopCamera();
    landmarkCacheRef.current = { key: '', face: null, hand: null, pose: null, imageData: null };
    setSourcePresetId(null);
    setSourceImage(dataUrl);
    setResultReady(false);
  };

  const selectPresetModel = (preset) => {
    stopCamera();
    landmarkCacheRef.current = { key: '', face: null, hand: null, pose: null, imageData: null };
    setSourcePresetId(preset.id);
    setSourceImage(preset.img);
    setAdjust((a) => ({ ...a, offsetX: 0, offsetY: 0, rotationDeg: 0 }));
    setResultReady(false);
  };

  const handleUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    stopCamera();
    if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
    objectUrlRef.current = URL.createObjectURL(file);
    landmarkCacheRef.current = { key: '', face: null, hand: null, pose: null, imageData: null };
    setSourcePresetId(null);
    setSourceImage(objectUrlRef.current);
    setAdjust((a) => ({ ...a, offsetX: 0, offsetY: 0, rotationDeg: 0 }));
    setResultReady(false);
    e.target.value = '';
  };

  const pickProduct = (p) => {
    setActiveProduct(p);
    setAdjust((prev) => ({
      ...DEFAULT_ADJUST,
      removeBg: prev.removeBg,
      tolerance: prev.tolerance,
    }));
    if (sourcePresetId) {
      const needsHand = p.tryOnType === 'ring' || p.tryOnType === 'bracelet';
      const targetPreset = needsHand ? DEFAULT_MODELS[1] : DEFAULT_MODELS[0];
      if (targetPreset.id !== sourcePresetId) {
        landmarkCacheRef.current = { key: '', face: null, hand: null, imageData: null };
        setSourcePresetId(targetPreset.id);
        setSourceImage(targetPreset.img);
      }
    }
  };

  const renderComposite = useCallback(async () => {
    if (cameraOpen) return;
    const itemsToRender = [
      ...layeredItems,
      ...(activeProduct ? [{ product: activeProduct, adjust }] : []),
    ];
    if (itemsToRender.length === 0) return;

    const img = imgRef.current;
    const canvas = canvasRef.current;
    if (!img || !canvas) return;

    setProcessing(true);
    try {
      if (!img.complete || !img.naturalWidth) {
        await new Promise((resolve, reject) => {
          const done = () => {
            img.removeEventListener('load', done);
            img.removeEventListener('error', fail);
            resolve();
          };
          const fail = () => {
            img.removeEventListener('load', done);
            img.removeEventListener('error', fail);
            reject(new Error('Could not load preview photo.'));
          };
          img.addEventListener('load', done, { once: true });
          img.addEventListener('error', fail, { once: true });
        });
      }

      const w = img.naturalWidth;
      const h = img.naturalHeight;
      if (!w || !h) return;

      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      ctx.clearRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);

      const cacheKey = `${sourceImage}::${modelsState.calibrating ? 'cal' : 'rdy'}`;
      if (landmarkCacheRef.current.key !== cacheKey) {
        let capturedImageData = null;
        try {
          capturedImageData = ctx.getImageData(0, 0, w, h);
        } catch {
          capturedImageData = null;
        }
        landmarkCacheRef.current = {
          key: cacheKey,
          face: detectFaceLandmarks(img, sourcePresetId),
          hand: detectHandLandmarks(img, sourcePresetId),
          pose: detectPoseLandmarks(img),
          imageData: capturedImageData,
        };
      }

      const faceData = landmarkCacheRef.current.face;
      const handData = landmarkCacheRef.current.hand;
      const poseData = landmarkCacheRef.current.pose;
      const srcImageData = landmarkCacheRef.current.imageData;

      let missingLandmarkMsg = '';

      for (const entry of itemsToRender) {
        const piece = entry.product;
        const cfg = entry.adjust;
        const cutout = await ensureCutout(piece, cfg);

        const opts = {
          scale: cfg.scale,
          offsetX: cfg.offsetX,
          offsetY: cfg.offsetY,
          extraRotationDeg: cfg.rotationDeg,
          earSide: cfg.earSide,
          poseLandmarks: poseData?.landmarks || null,
        };

        if (piece.tryOnType === 'earrings') {
          if (!faceData?.landmarks) {
            missingLandmarkMsg = 'No clear face detected in this photo. Switch to Portrait or upload a front-facing photo.';
            continue;
          }
          const earRes = computeEarringPlacements(faceData.landmarks, w, h, opts);
          earRes?.placements?.forEach((pl) => drawFittedPiece(ctx, cutout, pl, 'earrings'));
        } else if (piece.tryOnType === 'necklace') {
          if (!faceData?.landmarks) {
            missingLandmarkMsg = 'No clear face/neck detected. Try a front-facing portrait showing your collarbone.';
            continue;
          }
          const neckPl = computeNecklacePlacement(faceData.landmarks, w, h, opts);
          drawFittedPiece(ctx, cutout, neckPl, 'necklace');
        } else if (piece.tryOnType === 'ring') {
          if (!handData?.landmarks) {
            missingLandmarkMsg = 'No hand detected in this portrait. Switch to Hand & Wrist or upload a clear hand photo.';
            continue;
          }
          const baseRingPl = computeRingPlacement(handData.landmarks, w, h, cfg.finger, opts);
          const span = srcImageData ? detectLimbSpanOnCanvas(srcImageData, w, h, baseRingPl, 'ring') : null;
          const ringPl = span
            ? computeRingPlacement(handData.landmarks, w, h, cfg.finger, { ...opts, ...span })
            : baseRingPl;
          drawFittedPiece(ctx, cutout, ringPl, 'ring');
        } else if (piece.tryOnType === 'bracelet') {
          if (!handData?.landmarks) {
            missingLandmarkMsg = 'No wrist detected. Switch to Hand & Wrist or upload a clear photo showing your wrist.';
            continue;
          }
          const baseWristPl = computeBraceletPlacement(handData.landmarks, w, h, opts);
          const span = srcImageData ? detectLimbSpanOnCanvas(srcImageData, w, h, baseWristPl, 'bracelet') : null;
          const wristPl = span
            ? computeBraceletPlacement(handData.landmarks, w, h, { ...opts, ...span })
            : baseWristPl;
          drawFittedPiece(ctx, cutout, wristPl, 'bracelet');
        }
      }

      if (missingLandmarkMsg) {
        toast.error(missingLandmarkMsg, { id: 'tryon-landmark-warn' });
      }
      setResultReady(true);
    } catch (err) {
      toast.error(err?.message || 'Unable to render piece on this photo.');
    } finally {
      setProcessing(false);
    }
  }, [activeProduct, adjust, layeredItems, modelsState.calibrating, sourceImage, sourcePresetId, cameraOpen, ensureCutout]);

  useEffect(() => {
    if (!activeProduct || cameraOpen) return undefined;
    const id = requestAnimationFrame(() => {
      renderComposite();
    });
    return () => cancelAnimationFrame(id);
  }, [activeProduct, adjust, layeredItems, sourceImage, modelsState.calibrating, cameraOpen, renderComposite]);

  const handleCanvasPointerDown = (e) => {
    if (!resultReady || showOriginal || !canvasRef.current) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const rect = canvasRef.current.getBoundingClientRect();
    dragRef.current = {
      startClientX: e.clientX,
      startClientY: e.clientY,
      startOffsetX: adjust.offsetX,
      startOffsetY: adjust.offsetY,
      scaleX: canvasRef.current.width / Math.max(1, rect.width),
      scaleY: canvasRef.current.height / Math.max(1, rect.height),
    };
  };

  const handleCanvasPointerMove = (e) => {
    if (!dragRef.current) return;
    const d = dragRef.current;
    const dx = (e.clientX - d.startClientX) * d.scaleX;
    const dy = (e.clientY - d.startClientY) * d.scaleY;
    setAdjust((prev) => ({
      ...prev,
      offsetX: Math.round(d.startOffsetX + dx),
      offsetY: Math.round(d.startOffsetY + dy),
    }));
  };

  const handleCanvasPointerUp = () => {
    dragRef.current = null;
  };

  const pinActiveLayer = () => {
    if (!activeProduct) return;
    setLayeredItems((prev) => {
      const next = prev.filter((item) => item.product._id !== activeProduct._id);
      return [...next, { product: activeProduct, adjust: { ...adjust } }];
    });
    toast.success(`Pinned ${activeProduct.name} to your look — pick another piece to layer!`);
  };

  const addLookToBag = async () => {
    const pieces = new Map();
    layeredItems.forEach((l) => pieces.set(l.product._id, l.product));
    if (activeProduct) pieces.set(activeProduct._id, activeProduct);
    for (const p of pieces.values()) {
      await addToCart(p);
    }
  };

  const download = () => {
    try {
      const targetCanvas = cameraOpen ? liveCanvasRef.current : canvasRef.current;
      const a = document.createElement('a');
      a.href = targetCanvas.toDataURL('image/png');
      a.download = `aurenza-try-on-${activeProduct?.slug || 'look'}.png`;
      a.click();
    } catch {
      toast.error('Your browser blocked saving this image. Try a screenshot instead.');
    }
  };

  const shown = useMemo(
    () => products.filter((p) => !filter || p.tryOnType === filter),
    [products, filter]
  );

  const canvasVisible = resultReady && !showOriginal && !cameraOpen;

  return (
    <Page narrow>
      <PageHeader
        eyebrow="Real-Time Anatomical Mirror"
        title="Virtual Try-On Studio"
        text="Rings curve cylindrically around the finger, necklaces drape smoothly along the collarbone, and Live AR tracks your face and hand in real time."
      />

      <div className="grid lg:grid-cols-2 gap-8 lg:gap-12 items-start">
        <div>
          <div className="tryon-frame relative select-none">
            {cameraOpen ? (
              <div className="relative w-full h-full bg-black">
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="sr-only"
                />
                <canvas
                  ref={liveCanvasRef}
                  className="w-full h-full object-cover block"
                />
                <div className="absolute top-3 left-3 flex gap-2">
                  <span className="text-[11px] uppercase tracking-[0.14em] px-3 py-1 rounded-full bg-[var(--emerald)] text-[var(--ivory)]">
                    {liveArReady ? '● Live AR Active' : 'Initializing Live AR…'}
                  </span>
                </div>
                <div className="absolute bottom-4 inset-x-4 flex justify-center gap-2.5 flex-wrap">
                  <button type="button" onClick={download} className="btn-primary text-xs px-3.5 py-2">
                    📷 Capture Photo
                  </button>
                  <button type="button" onClick={captureCameraFrame} className="btn-outline bg-[var(--ivory)] text-xs px-3.5 py-2">
                    ✂️ Snap &amp; Fine-Tune
                  </button>
                  <button type="button" onClick={stopCamera} className="btn-outline bg-[var(--ivory)] text-xs px-3.5 py-2">
                    Close Camera
                  </button>
                </div>
              </div>
            ) : (
              <>
                <img
                  ref={imgRef}
                  src={sourceImage}
                  crossOrigin="anonymous"
                  alt="Model or uploaded photo for virtual jewellery fitting"
                  className={`w-full h-full object-cover ${canvasVisible ? 'hidden' : 'block'}`}
                />
                <canvas
                  ref={canvasRef}
                  onPointerDown={handleCanvasPointerDown}
                  onPointerMove={handleCanvasPointerMove}
                  onPointerUp={handleCanvasPointerUp}
                  onPointerCancel={handleCanvasPointerUp}
                  title="Drag directly on the jewellery to fine-tune placement"
                  className={`w-full h-full object-cover touch-none cursor-grab active:cursor-grabbing ${
                    canvasVisible ? 'block' : 'hidden'
                  }`}
                />
              </>
            )}

            <AnimatePresence>
              {processing && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="tryon-processing pointer-events-none"
                >
                  <motion.div
                    className="tryon-scan-band"
                    animate={{ top: ['-10%', '100%'] }}
                    transition={{ duration: 1.2, repeat: Infinity, ease: 'easeInOut' }}
                  />
                </motion.div>
              )}
            </AnimatePresence>

            {resultReady && !cameraOpen && (
              <div className="absolute top-3 left-3 flex flex-wrap gap-2">
                <span className="text-[11px] uppercase tracking-[0.14em] px-3 py-1 rounded-full bg-[var(--emerald)] text-[var(--ivory)]">
                  ✋ Drag to adjust
                </span>
              </div>
            )}

            <AnimatePresence>
              {resultReady && !cameraOpen && (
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
                  👁️ Hold to compare
                </motion.button>
              )}
            </AnimatePresence>
          </div>

          <div className="flex gap-2 flex-wrap items-center">
            {DEFAULT_MODELS.map((m) => (
              <button
                type="button"
                key={m.id}
                onClick={() => selectPresetModel(m)}
                className={sourcePresetId === m.id && !cameraOpen ? 'btn-primary text-xs px-3.5 py-2' : 'btn-outline text-xs px-3.5 py-2'}
              >
                {m.label}
              </button>
            ))}
            <button
              type="button"
              onClick={cameraOpen ? stopCamera : startCamera}
              className={cameraOpen ? 'btn-primary text-xs px-3.5 py-2' : 'btn-outline text-xs px-3.5 py-2'}
            >
              {cameraOpen ? '⏹ Stop Live AR' : '📹 Live AR Camera'}
            </button>
            <label className="btn-outline cursor-pointer inline-flex items-center gap-1.5 text-xs px-3.5 py-2">
              📤 Upload Photo
              <input type="file" accept="image/*" onChange={handleUpload} className="sr-only" />
            </label>
          </div>

          {layeredItems.length > 0 && (
            <div className="mt-4 paper-box p-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5 items-center">
                <span className="label-caps mr-1">Layered Stack:</span>
                {layeredItems.map((item) => (
                  <button
                    key={item.product._id}
                    type="button"
                    onClick={() =>
                      setLayeredItems((prev) => prev.filter((x) => x.product._id !== item.product._id))
                    }
                    className="chip text-xs px-2.5 py-1"
                  >
                    {item.product.name} ✕
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setLayeredItems([])}
                className="text-xs underline ink-oxblood bg-transparent border-0 cursor-pointer"
              >
                Clear stack
              </button>
            </div>
          )}
        </div>

        <div className="space-y-5">
          <div className="flex gap-2 flex-wrap" role="tablist" aria-label="Jewellery type">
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

          <div className="grid grid-cols-3 sm:grid-cols-4 gap-3 max-h-60 overflow-y-auto pr-1">
            {shown.length === 0 && (
              <p className="col-span-full text-sm ink-muted">
                No try-on plates in this type yet.
              </p>
            )}
            {shown.map((p) => {
              const active = activeProduct?._id === p._id;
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
                  <img
                    src={getProductImageSrc(p)}
                    alt=""
                    loading="lazy"
                    className="w-full aspect-square object-cover"
                  />
                </motion.button>
              );
            })}
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={activeProduct?._id || 'none'}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.25, ease: EASE }}
              className="paper-box p-4 flex flex-wrap items-center justify-between gap-3"
            >
              <div>
                <p className="label-caps">Selected Piece</p>
                <h2 className="font-display text-2xl mt-0.5">
                  {activeProduct ? activeProduct.name : 'Choose a piece above'}
                </h2>
                {activeProduct && (
                  <p className="font-medium text-sm text-[var(--rose-gold)]">
                    {formatPrice(activeProduct.price)}
                  </p>
                )}
              </div>
              {activeProduct && (
                <button
                  type="button"
                  onClick={pinActiveLayer}
                  className="btn-outline text-xs px-3 py-2"
                >
                  ✨ + Pin to Stack
                </button>
              )}
            </motion.div>
          </AnimatePresence>

          {activeProduct && (
            <div className="paper-box p-5 space-y-4">
              <div className="flex items-center justify-between">
                <p className="label-caps">📐 Precision Fit Controls</p>
                <button
                  type="button"
                  onClick={() => setAdjust((prev) => ({ ...DEFAULT_ADJUST, removeBg: prev.removeBg }))}
                  className="text-xs underline ink-brass bg-transparent border-0 cursor-pointer"
                >
                  Re-center Auto Fit
                </button>
              </div>

              {activeProduct.tryOnType === 'ring' && (
                <div>
                  <p className="text-xs ink-soft mb-1.5">Finger Selection</p>
                  <div className="flex flex-wrap gap-1.5">
                    {FINGERS.map((f) => (
                      <button
                        type="button"
                        key={f.key}
                        aria-selected={adjust.finger === f.key}
                        onClick={() => setAdjust((a) => ({ ...a, finger: f.key, offsetX: 0, offsetY: 0 }))}
                        className="chip text-xs px-3 py-1.5"
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {activeProduct.tryOnType === 'earrings' && (
                <div>
                  <p className="text-xs ink-soft mb-1.5">Ear Placement</p>
                  <div className="flex flex-wrap gap-1.5">
                    {EAR_SIDES.map((s) => (
                      <button
                        type="button"
                        key={s.key}
                        aria-selected={adjust.earSide === s.key}
                        onClick={() => setAdjust((a) => ({ ...a, earSide: s.key }))}
                        className="chip text-xs px-3 py-1.5"
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid sm:grid-cols-2 gap-4">
                <label className="block text-xs">
                  <div className="flex justify-between mb-1">
                    <span className="ink-soft">Size Scale</span>
                    <span className="font-medium">{Math.round(adjust.scale * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min="0.55"
                    max="1.65"
                    step="0.05"
                    value={adjust.scale}
                    onChange={(e) => setAdjust((a) => ({ ...a, scale: Number(e.target.value) }))}
                    className="w-full accent-[var(--emerald)]"
                  />
                </label>

                <label className="block text-xs">
                  <div className="flex justify-between mb-1">
                    <span className="ink-soft">Tilt Angle</span>
                    <span className="font-medium">{adjust.rotationDeg > 0 ? `+${adjust.rotationDeg}` : adjust.rotationDeg}°</span>
                  </div>
                  <input
                    type="range"
                    min="-45"
                    max="45"
                    step="1"
                    value={adjust.rotationDeg}
                    onChange={(e) => setAdjust((a) => ({ ...a, rotationDeg: Number(e.target.value) }))}
                    className="w-full accent-[var(--emerald)]"
                  />
                </label>

                <label className="block text-xs">
                  <div className="flex justify-between mb-1">
                    <span className="ink-soft">Horizontal Offset</span>
                    <span className="font-medium">{adjust.offsetX > 0 ? `+${adjust.offsetX}` : adjust.offsetX} px</span>
                  </div>
                  <input
                    type="range"
                    min="-80"
                    max="80"
                    step="1"
                    value={adjust.offsetX}
                    onChange={(e) => setAdjust((a) => ({ ...a, offsetX: Number(e.target.value) }))}
                    className="w-full accent-[var(--emerald)]"
                  />
                </label>

                <label className="block text-xs">
                  <div className="flex justify-between mb-1">
                    <span className="ink-soft">Vertical Offset</span>
                    <span className="font-medium">{adjust.offsetY > 0 ? `+${adjust.offsetY}` : adjust.offsetY} px</span>
                  </div>
                  <input
                    type="range"
                    min="-80"
                    max="80"
                    step="1"
                    value={adjust.offsetY}
                    onChange={(e) => setAdjust((a) => ({ ...a, offsetY: Number(e.target.value) }))}
                    className="w-full accent-[var(--emerald)]"
                  />
                </label>
              </div>

              <div className="pt-2 border-t hairline-rule flex flex-wrap items-center justify-between gap-3">
                <label className="flex items-center gap-2 text-xs ink-soft cursor-pointer">
                  <input
                    type="checkbox"
                    checked={adjust.removeBg}
                    onChange={(e) => setAdjust((a) => ({ ...a, removeBg: e.target.checked }))}
                  />
                  <span>Auto background cutout</span>
                </label>
                {adjust.removeBg && (
                  <label className="flex items-center gap-2 text-xs">
                    <span className="ink-muted">Edge Trim</span>
                    <input
                      type="range"
                      min="20"
                      max="76"
                      step="2"
                      value={adjust.tolerance}
                      onChange={(e) => setAdjust((a) => ({ ...a, tolerance: Number(e.target.value) }))}
                      className="w-24 accent-[var(--emerald)]"
                    />
                  </label>
                )}
              </div>
            </div>
          )}

          <div className="grid grid-cols-3 gap-3">
            <button
              type="button"
              onClick={addLookToBag}
              disabled={!activeProduct && layeredItems.length === 0}
              className="btn-primary col-span-3 sm:col-span-1"
            >
              🛍️ Add to Bag
            </button>
            <button
              type="button"
              onClick={download}
              disabled={!resultReady && !cameraOpen}
              className="btn-outline"
            >
              💾 Save Look
            </button>
            <button
              type="button"
              onClick={renderComposite}
              disabled={processing || !activeProduct || cameraOpen}
              className="btn-outline"
            >
              {processing ? 'Fitting…' : '✨ Refit'}
            </button>
          </div>
        </div>
      </div>
    </Page>
  );
};

export default VirtualTryOn;