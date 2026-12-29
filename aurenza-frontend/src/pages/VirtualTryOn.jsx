import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Bookmark,
  Camera,
  ChevronDown,
  ChevronUp,
  Eye,
  Hand,
  Move,
  RefreshCw,
  Scissors,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
  SwitchCamera,
  Upload,
  User,
  Video,
  VideoOff,
  X,
} from 'lucide-react';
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
  drawDebugLandmarks,
  getRenderedPieceMetrics,
  detectLimbSpanOnCanvas,
  computeEarringPlacements,
  computeNecklacePlacement,
  computeRingPlacement,
  computeBraceletPlacement,
  smoothLandmarksAdaptive,
  estimateHandOrientation,
  smoothNecklaceTransition,
  getProductTryOnConfig,
  DEFAULT_RING_CONFIG,
  DEFAULT_NECKLACE_CONFIG,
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
  { id: 'studio-portrait', label: 'Portrait (Earrings & Necklaces)', img: TRYON_MODEL_PORTRAIT, mode: 'face', Icon: User },
  { id: 'studio-hand', label: 'Hand & Wrist (Rings & Bangles)', img: TRYON_MODEL_HAND, mode: 'hand', Icon: Hand },
];

const TYPES = [
  { key: '', label: 'All' },
  { key: 'earrings', label: 'Earrings' },
  { key: 'necklace', label: 'Necklaces' },
  { key: 'ring', label: 'Rings' },
  { key: 'bracelet', label: 'Bracelets' },
];

const FINGERS = [
  { key: 'thumb', label: 'Thumb' },
  { key: 'index', label: 'Index' },
  { key: 'middle', label: 'Middle' },
  { key: 'ring', label: 'Ring' },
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

const round2 = (v) => (Number.isFinite(v) ? Math.round(v * 100) / 100 : null);
const round3 = (v) => (Number.isFinite(v) ? Math.round(v * 1000) / 1000 : null);
const roundPt = (pt) =>
  pt && Number.isFinite(pt.x) && Number.isFinite(pt.y) ? { x: round2(pt.x), y: round2(pt.y) } : null;

const inferImageType = (src = '') => {
  const s = String(src).toLowerCase();
  if (s.startsWith('data:image/')) {
    return s.slice(11).split(';')[0].toUpperCase();
  }
  const m = s.match(/\.([a-z0-9]+)(?:\?|#|$)/);
  return m ? m[1].toUpperCase() : 'UNKNOWN';
};

const CALIBRATION_STORAGE_PREFIX = 'aurenza_tryon_cfg_';

const loadSavedPieceConfig = (product) => {
  const base = getProductTryOnConfig(product);
  const key = product?._id || product?.id || product?.slug;
  if (!key) return base;
  try {
    const raw = window.localStorage.getItem(`${CALIBRATION_STORAGE_PREFIX}${key}`);
    if (!raw) return base;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? { ...base, ...parsed } : base;
  } catch {
    return base;
  }
};

const savePieceConfig = (product, cfg) => {
  const key = product?._id || product?.id || product?.slug;
  if (!key) return;
  try {
    window.localStorage.setItem(`${CALIBRATION_STORAGE_PREFIX}${key}`, JSON.stringify(cfg));
  } catch {
    // ignore storage quota errors
  }
};

const clearSavedPieceConfig = (product) => {
  const key = product?._id || product?.id || product?.slug;
  if (!key) return;
  try {
    window.localStorage.removeItem(`${CALIBRATION_STORAGE_PREFIX}${key}`);
  } catch {
    // ignore
  }
};

const formatRingDebug = (ringPl, cutout) => {
  if (!ringPl) return null;
  const dbg = ringPl.debug || {};
  const metrics = cutout ? getRenderedPieceMetrics(cutout, ringPl, 'ring') : null;
  const ringWidth = metrics?.width ?? ringPl.width;
  const ringHeight = metrics?.height ?? null;
  const mcpKey = String(ringPl.mcpIndex ?? 13);
  const pipKey = String(ringPl.pipIndex ?? 14);
  return {
    finger: ringPl.fingerKey || 'ring',
    landmarks: {
      [mcpKey]: roundPt(dbg.pMcp || dbg.p13),
      [pipKey]: roundPt(dbg.pPip || dbg.p14),
      5: roundPt(dbg.p5),
      17: roundPt(dbg.p17),
    },
    seat: roundPt(dbg.seat),
    segmentLength: round2(dbg.segmentLength),
    knuckleSpan: round2(ringPl.knuckleSpan),
    measuredSpanPx: round2(dbg.measuredSpanPx),
    orientation: dbg.orientation || ringPl.orientation || null,
    ringWidth: round2(ringWidth),
    ringHeight: round2(ringHeight),
    rotation: round2(((ringPl.rotation || 0) * 180) / Math.PI),
    anchorYRatio: round3(ringPl.anchorYRatio),
    depthScale: round3(dbg.depthScale),
  };
};

const formatNecklaceDebug = (neckPl, cutout) => {
  if (!neckPl) return null;
  const dbg = neckPl.debug || {};
  const metrics = cutout ? getRenderedPieceMetrics(cutout, neckPl, 'necklace') : null;
  return {
    chin: roundPt(dbg.chin),
    shoulders: {
      11: roundPt(dbg.pose11),
      12: roundPt(dbg.pose12),
    },
    shoulderDist: round2(neckPl.shoulderDist),
    faceWidth: round2(neckPl.faceWidth),
    x: round2(neckPl.x),
    y: round2(neckPl.y),
    width: round2(metrics?.width ?? neckPl.width),
    rotation: round2(((neckPl.rotation || 0) * 180) / Math.PI),
    anchorYRatio: round3(neckPl.anchorYRatio),
    mode: neckPl.usesPose ? 'pose' : 'face fallback',
  };
};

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
  const [pieceConfig, setPieceConfig] = useState(DEFAULT_RING_CONFIG);
  const [showLandmarks, setShowLandmarks] = useState(false);
  const [diagnosticsOpen, setDiagnosticsOpen] = useState(false);
  const [copiedConfig, setCopiedConfig] = useState(false);
  const [debugReportJson, setDebugReportJson] = useState('');
  const [copiedDebugReport, setCopiedDebugReport] = useState(false);
  const [selectedAngleIdx, setSelectedAngleIdx] = useState(0);

  const [modelsState, setModelsState] = useState({ calibrating: true, fallbackOnly: false });
  const [processing, setProcessing] = useState(false);
  const [resultReady, setResultReady] = useState(false);
  const [showOriginal, setShowOriginal] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [liveArReady, setLiveArReady] = useState(false);
  const [cameraDevices, setCameraDevices] = useState([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState('');
  const [trackingInfo, setTrackingInfo] = useState({ state: 'idle', label: '', orientation: '' });

  const imgRef = useRef(null);
  const canvasRef = useRef(null);
  const liveCanvasRef = useRef(null);
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const liveRafRef = useRef(null);
  const lastVideoTimeRef = useRef(-1);
  const trackingLabelRef = useRef('');
  const smoothFaceRef = useRef(null);
  const smoothHandRef = useRef(null);
  const smoothPoseRef = useRef(null);
  const necklaceTransitionRef = useRef(null);
  const lastNecklaceSpanRef = useRef(0);
  const faceFadeRef = useRef(0);
  const handFadeRef = useRef(0);
  const bodyFadeRef = useRef(0);
  const objectUrlRef = useRef(null);
  const dragRef = useRef(null);
  const landmarkCacheRef = useRef({ key: '', face: null, hand: null, pose: null, imageData: null });
  const overlayCacheRef = useRef(new Map());
  const debugSnapshotRef = useRef({ image: null, resolution: null, ring: null, necklace: null });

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
          setActiveProduct((prev) => {
            const chosen = prev || tryable.find((p) => p.tryOnType === 'earrings') || tryable[0];
            if (!prev && chosen) setPieceConfig(loadSavedPieceConfig(chosen));
            return chosen;
          });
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
          setSelectedAngleIdx(0);
          setPieceConfig(loadSavedPieceConfig(p));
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
    lastVideoTimeRef.current = -1;
    trackingLabelRef.current = '';
    smoothFaceRef.current = null;
    smoothHandRef.current = null;
    smoothPoseRef.current = null;
    necklaceTransitionRef.current = null;
    faceFadeRef.current = 0;
    handFadeRef.current = 0;
    bodyFadeRef.current = 0;
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setTrackingInfo({ state: 'idle', label: '', orientation: '' });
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

  const startCamera = async (deviceIdOverride = '') => {
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        return toast.error('Camera capture is not supported in this browser.');
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
      const targetDevice = deviceIdOverride || selectedDeviceId;
      const videoConstraints = targetDevice
        ? { deviceId: { exact: targetDevice }, width: { ideal: 960 }, height: { ideal: 960 } }
        : { facingMode: 'user', width: { ideal: 960 }, height: { ideal: 960 } };

      const stream = await navigator.mediaDevices.getUserMedia({ video: videoConstraints });
      streamRef.current = stream;
      lastVideoTimeRef.current = -1;
      setCameraOpen(true);

      if (navigator.mediaDevices.enumerateDevices) {
        navigator.mediaDevices
          .enumerateDevices()
          .then((list) => setCameraDevices(list.filter((d) => d.kind === 'videoinput')))
          .catch(() => {});
      }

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

  // Real-time live AR camera render loop with frame deduplication & velocity-adaptive smoothing
  useEffect(() => {
    if (!cameraOpen) return undefined;
    let active = true;
    let preparedCutouts = [];
    let lastRawDetection = { face: null, hand: null, pose: null };

    const prepareAll = async () => {
      const itemsToRender = [
        ...layeredItems,
        ...(activeProduct ? [{ product: activeProduct, adjust, pieceConfig }] : []),
      ];
      const next = [];
      for (const entry of itemsToRender) {
        try {
          const cutout = await ensureCutout(entry.product, entry.adjust);
          next.push({
            product: entry.product,
            adjust: entry.adjust,
            pieceConfig: entry.pieceConfig || getProductTryOnConfig(entry.product),
            cutout,
          });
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
        const isNewFrame = video.currentTime !== lastVideoTimeRef.current;
        if (isNewFrame) {
          lastVideoTimeRef.current = video.currentTime;
        }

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

        const raw = isNewFrame
          ? detectVideoLandmarks(video, now, { needFace: needsFace, needHand: needsHand, needPose: needsPose })
          : lastRawDetection;
        if (isNewFrame) {
          lastRawDetection = raw;
        }

        if (raw.face) {
          const mirroredFace = raw.face.map((p) => ({ x: 1 - p.x, y: p.y, z: p.z || 0 }));
          smoothFaceRef.current = isNewFrame
            ? smoothLandmarksAdaptive(smoothFaceRef.current, mirroredFace, 0.2, 0.68, 18)
            : smoothFaceRef.current;
          faceFadeRef.current = faceFadeRef.current + (1 - faceFadeRef.current) * 0.22;
        } else {
          faceFadeRef.current = faceFadeRef.current * 0.84;
          if (faceFadeRef.current < 0.02) {
            smoothFaceRef.current = null;
            necklaceTransitionRef.current = null;
          }
        }

        const hasPoseShoulders =
          raw.pose &&
          raw.pose[11] &&
          raw.pose[12] &&
          (raw.pose[11].visibility ?? 1) > 0.35 &&
          (raw.pose[12].visibility ?? 1) > 0.35;

        if (hasPoseShoulders) {
          const mirroredPose = raw.pose.map((p) => ({
            x: 1 - p.x,
            y: p.y,
            z: p.z || 0,
            visibility: p.visibility ?? 1,
          }));
          smoothPoseRef.current = isNewFrame
            ? smoothLandmarksAdaptive(smoothPoseRef.current, mirroredPose, 0.2, 0.62, 14)
            : smoothPoseRef.current;
          bodyFadeRef.current = bodyFadeRef.current + (1 - bodyFadeRef.current) * 0.2;
        } else {
          bodyFadeRef.current = bodyFadeRef.current * 0.86;
          if (bodyFadeRef.current < 0.02) smoothPoseRef.current = null;
        }

        if (raw.hand) {
          const mirroredHand = raw.hand.map((p) => ({ x: 1 - p.x, y: p.y, z: p.z || 0 }));
          smoothHandRef.current = isNewFrame
            ? smoothLandmarksAdaptive(smoothHandRef.current, mirroredHand, 0.18, 0.72, 20)
            : smoothHandRef.current;
          handFadeRef.current = handFadeRef.current + (1 - handFadeRef.current) * 0.24;
        } else {
          handFadeRef.current = handFadeRef.current * 0.84;
          if (handFadeRef.current < 0.02) smoothHandRef.current = null;
        }

        // Update concise tracking status badge only when label changes to avoid extra re-renders
        let nextState = 'searching';
        let nextLabel = 'Move into frame';
        let nextOrient = '';
        if (needsHand && smoothHandRef.current && handFadeRef.current > 0.25) {
          const orient = estimateHandOrientation(smoothHandRef.current, { mirrored: true });
          nextState = 'locked';
          nextOrient = orient.facing === 'palm' ? 'Palm' : orient.facing === 'back' ? 'Back of hand' : 'Side view';
          nextLabel = `Hand locked · ${nextOrient}`;
        } else if (needsFace && smoothFaceRef.current && faceFadeRef.current > 0.25) {
          nextState = 'locked';
          nextLabel = hasPoseShoulders ? 'Portrait & collar locked' : 'Face locked';
        } else if (needsHand && !raw.hand) {
          nextState = 'lost';
          nextLabel = 'Show hand clearly in light';
        } else if (needsFace && !raw.face) {
          nextState = 'lost';
          nextLabel = 'Center face in frame';
        }
        if (nextLabel !== trackingLabelRef.current) {
          trackingLabelRef.current = nextLabel;
          setTrackingInfo({ state: nextState, label: nextLabel, orientation: nextOrient });
        }

        let activeCutoutSnap = null;
        let activeDrawnSnap = null;
        let activeRingSnap = null;
        let activeNecklaceSnap = null;

        for (const entry of preparedCutouts) {
          const cfg = entry.adjust;
          const usePoseNow = Boolean(hasPoseShoulders && smoothPoseRef.current && bodyFadeRef.current > 0.02);
          const opts = {
            scale: cfg.scale,
            offsetX: cfg.offsetX,
            offsetY: cfg.offsetY,
            extraRotationDeg: cfg.rotationDeg,
            earSide: cfg.earSide,
            poseLandmarks: usePoseNow ? smoothPoseRef.current : null,
            config: entry.pieceConfig,
          };
          const t = entry.product.tryOnType;
          const isActiveEntry = activeProduct && entry.product._id === activeProduct._id;
          if (isActiveEntry) activeCutoutSnap = entry.cutout;

          if (t === 'earrings' && smoothFaceRef.current && faceFadeRef.current > 0.02) {
            const earRes = computeEarringPlacements(smoothFaceRef.current, w, h, opts);
            earRes?.placements?.forEach((pl) => {
              drawFittedPiece(ctx, entry.cutout, pl, 'earrings', faceFadeRef.current);
              if (showLandmarks) drawDebugLandmarks(ctx, pl, 'earrings');
              if (isActiveEntry && !activeDrawnSnap) activeDrawnSnap = getRenderedPieceMetrics(entry.cutout, pl, 'earrings');
            });
          } else if (t === 'necklace' && smoothFaceRef.current && faceFadeRef.current > 0.02) {
            const rawNeckPl = computeNecklacePlacement(smoothFaceRef.current, w, h, opts);
            if (rawNeckPl) {
              const gatedAlpha = rawNeckPl.usesPose
                ? Math.min(faceFadeRef.current, bodyFadeRef.current)
                : faceFadeRef.current;
              const { placement: neckPl, state: nextTransitionState } = smoothNecklaceTransition(
                necklaceTransitionRef.current,
                rawNeckPl,
                now,
                300
              );
              necklaceTransitionRef.current = nextTransitionState;
              if (gatedAlpha > 0.02 && neckPl) {
                drawFittedPiece(ctx, entry.cutout, neckPl, 'necklace', gatedAlpha);
                if (showLandmarks) drawDebugLandmarks(ctx, neckPl, 'necklace');
                if (isActiveEntry) {
                  activeNecklaceSnap = formatNecklaceDebug(neckPl, entry.cutout);
                  activeDrawnSnap = getRenderedPieceMetrics(entry.cutout, neckPl, 'necklace');
                }
              }
            }
          } else if (t === 'ring' && smoothHandRef.current && handFadeRef.current > 0.02) {
            const ringPl = computeRingPlacement(smoothHandRef.current, w, h, cfg.finger, opts);
            drawFittedPiece(ctx, entry.cutout, ringPl, 'ring', handFadeRef.current);
            if (showLandmarks && ringPl) drawDebugLandmarks(ctx, ringPl, 'ring');
            if (isActiveEntry) {
              activeRingSnap = formatRingDebug(ringPl, entry.cutout);
              activeDrawnSnap = getRenderedPieceMetrics(entry.cutout, ringPl, 'ring');
            }
          } else if (t === 'bracelet' && smoothHandRef.current && handFadeRef.current > 0.02) {
            const wristPl = computeBraceletPlacement(smoothHandRef.current, w, h, opts);
            drawFittedPiece(ctx, entry.cutout, wristPl, 'bracelet', handFadeRef.current);
            if (showLandmarks && wristPl) drawDebugLandmarks(ctx, wristPl, 'bracelet');
            if (isActiveEntry) activeDrawnSnap = getRenderedPieceMetrics(entry.cutout, wristPl, 'bracelet');
          }
        }

        if (!activeRingSnap && smoothHandRef.current) {
          const fallbackRingPl = computeRingPlacement(smoothHandRef.current, w, h, adjust.finger, {
            scale: adjust.scale,
            offsetX: adjust.offsetX,
            offsetY: adjust.offsetY,
            extraRotationDeg: adjust.rotationDeg,
            config: pieceConfig,
          });
          activeRingSnap = formatRingDebug(fallbackRingPl, activeCutoutSnap);
        }
        if (!activeNecklaceSnap && smoothFaceRef.current) {
          const usePoseNow = Boolean(hasPoseShoulders && smoothPoseRef.current && bodyFadeRef.current > 0.02);
          const fallbackNeckPl = computeNecklacePlacement(smoothFaceRef.current, w, h, {
            scale: adjust.scale,
            offsetX: adjust.offsetX,
            offsetY: adjust.offsetY,
            extraRotationDeg: adjust.rotationDeg,
            poseLandmarks: usePoseNow ? smoothPoseRef.current : null,
            config: pieceConfig,
          });
          activeNecklaceSnap = formatNecklaceDebug(fallbackNeckPl, activeCutoutSnap);
        }

        const cMeta = activeCutoutSnap?._debugMeta;
        debugSnapshotRef.current = {
          resolution: { width: w, height: h },
          image: activeCutoutSnap
            ? {
                type: inferImageType(cMeta?.src),
                width: cMeta?.srcWidth ?? activeCutoutSnap.width,
                height: cMeta?.srcHeight ?? activeCutoutSnap.height,
                croppedBox: {
                  width: cMeta?.croppedWidth ?? activeCutoutSnap.width,
                  height: cMeta?.croppedHeight ?? activeCutoutSnap.height,
                },
                croppedPngSize: {
                  width: cMeta?.croppedWidth ?? activeCutoutSnap.width,
                  height: cMeta?.croppedHeight ?? activeCutoutSnap.height,
                },
                drawnSize: activeDrawnSnap
                  ? { width: round2(activeDrawnSnap.width), height: round2(activeDrawnSnap.height) }
                  : null,
              }
            : null,
          ring: activeRingSnap,
          necklace: activeNecklaceSnap,
        };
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
  }, [cameraOpen, activeProduct, adjust, pieceConfig, showLandmarks, layeredItems, ensureCutout]);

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
    setSelectedAngleIdx(0);
    setPieceConfig(loadSavedPieceConfig(p));
    setCopiedConfig(false);
    setCopiedDebugReport(false);
    setAdjust((prev) => ({
      ...DEFAULT_ADJUST,
      removeBg: prev.removeBg,
      tolerance: prev.tolerance,
    }));
    if (sourcePresetId) {
      const needsHand = p.tryOnType === 'ring' || p.tryOnType === 'bracelet';
      const targetPreset = needsHand ? DEFAULT_MODELS[1] : DEFAULT_MODELS[0];
      if (targetPreset.id !== sourcePresetId) {
        landmarkCacheRef.current = { key: '', face: null, hand: null, pose: null, imageData: null };
        setSourcePresetId(targetPreset.id);
        setSourceImage(targetPreset.img);
      }
    }
  };

  const renderComposite = useCallback(async () => {
    if (cameraOpen) return;
    const itemsToRender = [
      ...layeredItems,
      ...(activeProduct ? [{ product: activeProduct, adjust, pieceConfig }] : []),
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
      let activeCutoutSnap = null;
      let activeDrawnSnap = null;
      let activeRingSnap = null;
      let activeNecklaceSnap = null;

      for (const entry of itemsToRender) {
        const piece = entry.product;
        const cfg = entry.adjust;
        const pCfg = entry.pieceConfig || getProductTryOnConfig(piece);
        const cutout = await ensureCutout(piece, cfg);
        const isActiveEntry = activeProduct && piece._id === activeProduct._id;
        if (isActiveEntry) activeCutoutSnap = cutout;

        const opts = {
          scale: cfg.scale,
          offsetX: cfg.offsetX,
          offsetY: cfg.offsetY,
          extraRotationDeg: cfg.rotationDeg,
          earSide: cfg.earSide,
          poseLandmarks: poseData?.landmarks || null,
          config: pCfg,
        };

        if (piece.tryOnType === 'earrings') {
          if (!faceData?.landmarks) {
            missingLandmarkMsg = 'No clear face detected in this photo. Switch to Portrait or upload a front-facing photo.';
            continue;
          }
          const earRes = computeEarringPlacements(faceData.landmarks, w, h, opts);
          earRes?.placements?.forEach((pl) => {
            drawFittedPiece(ctx, cutout, pl, 'earrings');
            if (showLandmarks) drawDebugLandmarks(ctx, pl, 'earrings');
            if (isActiveEntry && !activeDrawnSnap) activeDrawnSnap = getRenderedPieceMetrics(cutout, pl, 'earrings');
          });
        } else if (piece.tryOnType === 'necklace') {
          if (!faceData?.landmarks) {
            missingLandmarkMsg = 'No clear face/neck detected. Try a front-facing portrait showing your collarbone.';
            continue;
          }
          const neckPl = computeNecklacePlacement(faceData.landmarks, w, h, opts);
          if (neckPl) {
            lastNecklaceSpanRef.current = neckPl.refSpan || neckPl.faceWidth || w * 0.35;
            drawFittedPiece(ctx, cutout, neckPl, 'necklace');
            if (showLandmarks) drawDebugLandmarks(ctx, neckPl, 'necklace');
            if (isActiveEntry) {
              activeNecklaceSnap = formatNecklaceDebug(neckPl, cutout);
              activeDrawnSnap = getRenderedPieceMetrics(cutout, neckPl, 'necklace');
            }
          }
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
          if (showLandmarks && ringPl) drawDebugLandmarks(ctx, ringPl, 'ring');
          if (isActiveEntry) {
            activeRingSnap = formatRingDebug(ringPl, cutout);
            activeDrawnSnap = getRenderedPieceMetrics(cutout, ringPl, 'ring');
          }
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
          if (showLandmarks && wristPl) drawDebugLandmarks(ctx, wristPl, 'bracelet');
          if (isActiveEntry) activeDrawnSnap = getRenderedPieceMetrics(cutout, wristPl, 'bracelet');
        }
      }

      if (!activeRingSnap && handData?.landmarks) {
        const fallbackRingPl = computeRingPlacement(handData.landmarks, w, h, adjust.finger, {
          scale: adjust.scale,
          offsetX: adjust.offsetX,
          offsetY: adjust.offsetY,
          extraRotationDeg: adjust.rotationDeg,
          config: pieceConfig,
        });
        activeRingSnap = formatRingDebug(fallbackRingPl, activeCutoutSnap);
      }
      if (!activeNecklaceSnap && faceData?.landmarks) {
        const fallbackNeckPl = computeNecklacePlacement(faceData.landmarks, w, h, {
          scale: adjust.scale,
          offsetX: adjust.offsetX,
          offsetY: adjust.offsetY,
          extraRotationDeg: adjust.rotationDeg,
          poseLandmarks: poseData?.landmarks || null,
          config: pieceConfig,
        });
        activeNecklaceSnap = formatNecklaceDebug(fallbackNeckPl, activeCutoutSnap);
      }

      const cMeta = activeCutoutSnap?._debugMeta;
      debugSnapshotRef.current = {
        resolution: { width: w, height: h },
        image: activeCutoutSnap
          ? {
              type: inferImageType(cMeta?.src),
              width: cMeta?.srcWidth ?? activeCutoutSnap.width,
              height: cMeta?.srcHeight ?? activeCutoutSnap.height,
              croppedBox: {
                width: cMeta?.croppedWidth ?? activeCutoutSnap.width,
                height: cMeta?.croppedHeight ?? activeCutoutSnap.height,
              },
              croppedPngSize: {
                width: cMeta?.croppedWidth ?? activeCutoutSnap.width,
                height: cMeta?.croppedHeight ?? activeCutoutSnap.height,
              },
              drawnSize: activeDrawnSnap
                ? { width: round2(activeDrawnSnap.width), height: round2(activeDrawnSnap.height) }
                : null,
            }
          : null,
        ring: activeRingSnap,
        necklace: activeNecklaceSnap,
      };

      if (missingLandmarkMsg) {
        toast.error(missingLandmarkMsg, { id: 'tryon-landmark-warn' });
      }
      setResultReady(true);
    } catch (err) {
      toast.error(err?.message || 'Unable to render piece on this photo.');
    } finally {
      setProcessing(false);
    }
  }, [
    activeProduct,
    adjust,
    pieceConfig,
    showLandmarks,
    layeredItems,
    modelsState.calibrating,
    sourceImage,
    sourcePresetId,
    cameraOpen,
    ensureCutout,
  ]);

  useEffect(() => {
    if (!activeProduct || cameraOpen) return undefined;
    const id = requestAnimationFrame(() => {
      renderComposite();
    });
    return () => cancelAnimationFrame(id);
  }, [activeProduct, adjust, pieceConfig, showLandmarks, layeredItems, sourceImage, modelsState.calibrating, cameraOpen, renderComposite]);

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
    if (activeProduct?.tryOnType === 'necklace') {
      const span = Math.max(60, lastNecklaceSpanRef.current || (canvasRef.current?.width || 800) * 0.35);
      const clampFrac = (v) => Math.max(-0.4, Math.min(0.4, Number(v.toFixed(3))));
      setAdjust((prev) => ({
        ...prev,
        offsetX: clampFrac(d.startOffsetX + dx / span),
        offsetY: clampFrac(d.startOffsetY + dy / span),
      }));
    } else {
      setAdjust((prev) => ({
        ...prev,
        offsetX: Math.round(d.startOffsetX + dx),
        offsetY: Math.round(d.startOffsetY + dy),
      }));
    }
  };

  const handleCanvasPointerUp = () => {
    dragRef.current = null;
  };

  const pinActiveLayer = () => {
    if (!activeProduct) return;
    setLayeredItems((prev) => {
      const next = prev.filter((item) => item.product._id !== activeProduct._id);
      return [...next, { product: activeProduct, adjust: { ...adjust }, pieceConfig: { ...pieceConfig } }];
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
        title="Virtual Try-On Studio"
        text="Rings curve naturally around the finger, necklaces drape along the collarbone, and Live AR tracks your portrait in real time."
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
                <div className="absolute top-3 inset-x-3 flex items-center justify-between gap-2 flex-wrap">
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1 rounded-[var(--radius)] bg-[var(--color-primary)] text-[var(--color-on-primary)]">
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        trackingInfo.state === 'locked'
                          ? 'bg-[var(--color-success)]'
                          : trackingInfo.state === 'lost'
                          ? 'bg-[var(--color-danger)]'
                          : 'bg-[var(--color-accent)]'
                      }`}
                      aria-hidden="true"
                    />
                    {liveArReady ? trackingInfo.label || 'Live AR Active' : 'Initializing Live AR…'}
                  </span>
                  {cameraDevices.length > 1 && (
                    <button
                      type="button"
                      onClick={() => {
                        const idx = cameraDevices.findIndex((d) => d.deviceId === selectedDeviceId);
                        const nextDevice = cameraDevices[(idx + 1) % cameraDevices.length];
                        setSelectedDeviceId(nextDevice.deviceId);
                        startCamera(nextDevice.deviceId);
                      }}
                      className="inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-[var(--radius)] bg-[var(--color-surface)]/95 text-[var(--color-text)] border hairline-rule cursor-pointer"
                      aria-label="Switch camera"
                    >
                      <SwitchCamera size={13} strokeWidth={1.5} />
                      <span>Switch Camera</span>
                    </button>
                  )}
                </div>
                <div className="absolute bottom-4 inset-x-4 flex justify-center gap-2.5 flex-wrap">
                  <button type="button" onClick={download} className="btn-primary text-xs px-3.5 py-2">
                    <Camera size={14} strokeWidth={1.5} /> Capture Photo
                  </button>
                  <button type="button" onClick={captureCameraFrame} className="btn-secondary bg-[var(--color-surface)] text-xs px-3.5 py-2">
                    <Scissors size={14} strokeWidth={1.5} /> Snap &amp; Fine-Tune
                  </button>
                  <button type="button" onClick={stopCamera} className="btn-secondary bg-[var(--color-surface)] text-xs px-3.5 py-2">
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
                <span className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1 rounded-[var(--radius)] bg-[var(--color-primary)] text-[var(--color-on-primary)]">
                  <Move size={13} strokeWidth={1.5} /> Drag to adjust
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
                  <Eye size={14} strokeWidth={1.5} /> Hold to compare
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
                className={sourcePresetId === m.id && !cameraOpen ? 'btn-primary text-xs px-3.5 py-2' : 'btn-secondary text-xs px-3.5 py-2'}
              >
                <m.Icon size={14} strokeWidth={1.5} />
                {m.label}
              </button>
            ))}
            <button
              type="button"
              onClick={cameraOpen ? stopCamera : startCamera}
              className={cameraOpen ? 'btn-primary text-xs px-3.5 py-2' : 'btn-secondary text-xs px-3.5 py-2'}
            >
              {cameraOpen ? <VideoOff size={14} strokeWidth={1.5} /> : <Video size={14} strokeWidth={1.5} />}
              {cameraOpen ? 'Stop Live AR' : 'Live AR Camera'}
            </button>
            <label className="btn-secondary cursor-pointer inline-flex items-center gap-1.5 text-xs px-3.5 py-2">
              <Upload size={14} strokeWidth={1.5} />
              Upload Photo
              <input type="file" accept="image/*" onChange={handleUpload} className="sr-only" />
            </label>
          </div>

          {layeredItems.length > 0 && (
            <div className="mt-4 paper-box p-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5 items-center">
                <span className="text-xs font-medium ink-muted mr-1">Layered Stack:</span>
                {layeredItems.map((item) => (
                  <button
                    key={item.product._id}
                    type="button"
                    onClick={() =>
                      setLayeredItems((prev) => prev.filter((x) => x.product._id !== item.product._id))
                    }
                    className="chip text-xs px-2.5 py-1 inline-flex items-center gap-1"
                  >
                    {item.product.name} <X size={12} strokeWidth={1.5} />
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
              className="paper-box p-4 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-medium ink-muted">Selected Piece</p>
                  <h2 className="font-display text-2xl mt-0.5">
                    {activeProduct ? activeProduct.name : 'Choose a piece above'}
                  </h2>
                  {activeProduct && (
                    <p className="font-medium text-sm ink-brass">
                      {formatPrice(activeProduct.price)}
                    </p>
                  )}
                </div>
                {activeProduct && (
                  <button
                    type="button"
                    onClick={pinActiveLayer}
                    className="btn-secondary text-xs px-3 py-2"
                  >
                    <Sparkles size={14} strokeWidth={1.5} /> Pin to Stack
                  </button>
                )}
              </div>

              {Array.isArray(activeProduct?.images) && activeProduct.images.length > 1 && (
                <div className="pt-2 border-t hairline-rule flex items-center gap-2 overflow-x-auto">
                  <span className="text-xs ink-muted shrink-0">Gallery angles</span>
                  {activeProduct.images.slice(0, 4).map((imgUrl, idx) => (
                    <button
                      key={imgUrl || idx}
                      type="button"
                      onClick={() => setSelectedAngleIdx(idx)}
                      aria-label={`View gallery photo ${idx + 1}`}
                      className={`w-10 h-10 shrink-0 rounded-[var(--radius)] overflow-hidden border transition-all cursor-pointer p-0 bg-transparent ${
                        selectedAngleIdx === idx
                          ? 'border-[var(--color-primary)] ring-1 ring-[var(--color-primary)]'
                          : 'border-[var(--color-border)] opacity-75 hover:opacity-100'
                      }`}
                    >
                      <img src={imgUrl} alt="" className="w-full h-full object-cover" loading="lazy" />
                    </button>
                  ))}
                </div>
              )}
            </motion.div>
          </AnimatePresence>

          {activeProduct && (
            <div className="paper-box p-5 space-y-4">
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium ink-soft inline-flex items-center gap-1.5">
                  <SlidersHorizontal size={13} strokeWidth={1.5} />
                  Precision Fit Controls
                </p>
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
                    className="w-full accent-[var(--color-primary)]"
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
                    className="w-full accent-[var(--color-primary)]"
                  />
                </label>

                <label className="block text-xs">
                  <div className="flex justify-between mb-1">
                    <span className="ink-soft">Horizontal Offset</span>
                    <span className="font-medium">
                      {activeProduct.tryOnType === 'necklace'
                        ? `${adjust.offsetX > 0 ? '+' : ''}${Math.round(adjust.offsetX * 100)}%`
                        : `${adjust.offsetX > 0 ? '+' : ''}${adjust.offsetX} px`}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={activeProduct.tryOnType === 'necklace' ? '-0.4' : '-80'}
                    max={activeProduct.tryOnType === 'necklace' ? '0.4' : '80'}
                    step={activeProduct.tryOnType === 'necklace' ? '0.01' : '1'}
                    value={adjust.offsetX}
                    onChange={(e) => setAdjust((a) => ({ ...a, offsetX: Number(e.target.value) }))}
                    className="w-full accent-[var(--color-primary)]"
                  />
                </label>

                <label className="block text-xs">
                  <div className="flex justify-between mb-1">
                    <span className="ink-soft">Vertical Offset</span>
                    <span className="font-medium">
                      {activeProduct.tryOnType === 'necklace'
                        ? `${adjust.offsetY > 0 ? '+' : ''}${Math.round(adjust.offsetY * 100)}%`
                        : `${adjust.offsetY > 0 ? '+' : ''}${adjust.offsetY} px`}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={activeProduct.tryOnType === 'necklace' ? '-0.4' : '-80'}
                    max={activeProduct.tryOnType === 'necklace' ? '0.4' : '80'}
                    step={activeProduct.tryOnType === 'necklace' ? '0.01' : '1'}
                    value={adjust.offsetY}
                    onChange={(e) => setAdjust((a) => ({ ...a, offsetY: Number(e.target.value) }))}
                    className="w-full accent-[var(--color-primary)]"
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
              <ShoppingBag size={15} strokeWidth={1.5} />
              Add to Bag
            </button>
            <button
              type="button"
              onClick={download}
              disabled={!resultReady && !cameraOpen}
              className="btn-secondary"
            >
              <Bookmark size={15} strokeWidth={1.5} />
              Save Look
            </button>
            <button
              type="button"
              onClick={renderComposite}
              disabled={processing || !activeProduct || cameraOpen}
              className="btn-secondary"
            >
              <RefreshCw size={15} strokeWidth={1.5} />
              {processing ? 'Fitting…' : 'Refit'}
            </button>
          </div>

          {activeProduct && (
            <div className="paper-box overflow-hidden" data-testid="tryon-debug-panel">
              <button
                type="button"
                onClick={() => setDiagnosticsOpen((o) => !o)}
                aria-expanded={diagnosticsOpen}
                className="w-full px-4 py-3 flex items-center justify-between gap-2 bg-transparent border-0 cursor-pointer text-left hover:bg-[var(--color-surface-subtle)] transition-colors"
              >
                <span className="text-xs font-medium ink-muted">Fit Diagnostics &amp; Calibration</span>
                {diagnosticsOpen ? (
                  <ChevronUp size={15} strokeWidth={1.5} className="ink-muted" />
                ) : (
                  <ChevronDown size={15} strokeWidth={1.5} className="ink-muted" />
                )}
              </button>

              {diagnosticsOpen && (
                <div className="px-4 pb-4 pt-2 border-t hairline-rule space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="flex items-center gap-1.5 text-xs ink-soft cursor-pointer">
                      <input
                        type="checkbox"
                        checked={showLandmarks}
                        onChange={(e) => setShowLandmarks(e.target.checked)}
                      />
                      <span>Show landmarks</span>
                    </label>
                    {(activeProduct.tryOnType === 'ring' || activeProduct.tryOnType === 'necklace') && (
                      <button
                        type="button"
                        onClick={() => {
                          clearSavedPieceConfig(activeProduct);
                          setPieceConfig(getProductTryOnConfig(activeProduct));
                          setCopiedConfig(false);
                          toast.success('Reset piece calibration to default');
                        }}
                        className="text-xs underline ink-brass bg-transparent border-0 cursor-pointer"
                      >
                        Reset to Default
                      </button>
                    )}
                  </div>

                  {activeProduct.tryOnType === 'ring' && (
                    <div className="grid sm:grid-cols-2 gap-3">
                      <label className="block text-xs">
                        <div className="flex justify-between mb-1">
                          <span className="ink-soft">seatT</span>
                          <span className="font-medium">{Number(pieceConfig.seatT ?? DEFAULT_RING_CONFIG.seatT).toFixed(3)}</span>
                        </div>
                        <input
                          type="range"
                          min="0.15"
                          max="0.85"
                          step="0.005"
                          value={pieceConfig.seatT ?? DEFAULT_RING_CONFIG.seatT}
                          onChange={(e) => {
                            const next = { ...pieceConfig, seatT: Number(e.target.value) };
                            setPieceConfig(next);
                            savePieceConfig(activeProduct, next);
                          }}
                          className="w-full accent-[var(--color-primary)]"
                        />
                      </label>

                      <label className="block text-xs">
                        <div className="flex justify-between mb-1">
                          <span className="ink-soft">anchorY</span>
                          <span className="font-medium">{Number(pieceConfig.anchorY ?? DEFAULT_RING_CONFIG.anchorY).toFixed(2)}</span>
                        </div>
                        <input
                          type="range"
                          min="0.10"
                          max="0.90"
                          step="0.01"
                          value={pieceConfig.anchorY ?? DEFAULT_RING_CONFIG.anchorY}
                          onChange={(e) => {
                            const next = { ...pieceConfig, anchorY: Number(e.target.value) };
                            setPieceConfig(next);
                            savePieceConfig(activeProduct, next);
                          }}
                          className="w-full accent-[var(--color-primary)]"
                        />
                      </label>

                      <label className="block text-xs">
                        <div className="flex justify-between mb-1">
                          <span className="ink-soft">widthMul</span>
                          <span className="font-medium">{Number(pieceConfig.widthMul ?? DEFAULT_RING_CONFIG.widthMul).toFixed(2)}</span>
                        </div>
                        <input
                          type="range"
                          min="0.50"
                          max="1.80"
                          step="0.02"
                          value={pieceConfig.widthMul ?? DEFAULT_RING_CONFIG.widthMul}
                          onChange={(e) => {
                            const next = { ...pieceConfig, widthMul: Number(e.target.value) };
                            setPieceConfig(next);
                            savePieceConfig(activeProduct, next);
                          }}
                          className="w-full accent-[var(--color-primary)]"
                        />
                      </label>

                      <label className="block text-xs">
                        <div className="flex justify-between mb-1">
                          <span className="ink-soft">rotationOffsetDeg</span>
                          <span className="font-medium">{pieceConfig.rotationOffsetDeg ?? DEFAULT_RING_CONFIG.rotationOffsetDeg}°</span>
                        </div>
                        <input
                          type="range"
                          min="-180"
                          max="180"
                          step="1"
                          value={pieceConfig.rotationOffsetDeg ?? DEFAULT_RING_CONFIG.rotationOffsetDeg}
                          onChange={(e) => {
                            const next = { ...pieceConfig, rotationOffsetDeg: Number(e.target.value) };
                            setPieceConfig(next);
                            savePieceConfig(activeProduct, next);
                          }}
                          className="w-full accent-[var(--color-primary)]"
                        />
                      </label>
                    </div>
                  )}

                  {activeProduct.tryOnType === 'necklace' && (
                    <div className="grid sm:grid-cols-2 gap-3">
                      <label className="block text-xs">
                        <div className="flex justify-between mb-1">
                          <span className="ink-soft">anchorY</span>
                          <span className="font-medium">{Number(pieceConfig.anchorY ?? DEFAULT_NECKLACE_CONFIG.anchorY).toFixed(2)}</span>
                        </div>
                        <input
                          type="range"
                          min="0.05"
                          max="0.80"
                          step="0.01"
                          value={pieceConfig.anchorY ?? DEFAULT_NECKLACE_CONFIG.anchorY}
                          onChange={(e) => {
                            const next = { ...pieceConfig, anchorY: Number(e.target.value) };
                            setPieceConfig(next);
                            savePieceConfig(activeProduct, next);
                          }}
                          className="w-full accent-[var(--color-primary)]"
                        />
                      </label>

                      <label className="block text-xs">
                        <div className="flex justify-between mb-1">
                          <span className="ink-soft">widthMul</span>
                          <span className="font-medium">{Number(pieceConfig.widthMul ?? DEFAULT_NECKLACE_CONFIG.widthMul).toFixed(2)}</span>
                        </div>
                        <input
                          type="range"
                          min="0.50"
                          max="1.80"
                          step="0.02"
                          value={pieceConfig.widthMul ?? DEFAULT_NECKLACE_CONFIG.widthMul}
                          onChange={(e) => {
                            const next = { ...pieceConfig, widthMul: Number(e.target.value) };
                            setPieceConfig(next);
                            savePieceConfig(activeProduct, next);
                          }}
                          className="w-full accent-[var(--color-primary)]"
                        />
                      </label>
                    </div>
                  )}

                  {(activeProduct.tryOnType === 'ring' || activeProduct.tryOnType === 'necklace') && (() => {
                    const payload =
                      activeProduct.tryOnType === 'ring'
                        ? {
                            anchorY: Number((pieceConfig.anchorY ?? DEFAULT_RING_CONFIG.anchorY).toFixed(2)),
                            widthMul: Number((pieceConfig.widthMul ?? DEFAULT_RING_CONFIG.widthMul).toFixed(2)),
                            rotationOffsetDeg: Math.round(pieceConfig.rotationOffsetDeg ?? DEFAULT_RING_CONFIG.rotationOffsetDeg),
                            seatT: Number((pieceConfig.seatT ?? DEFAULT_RING_CONFIG.seatT).toFixed(3)),
                          }
                        : {
                            anchorY: Number((pieceConfig.anchorY ?? DEFAULT_NECKLACE_CONFIG.anchorY).toFixed(2)),
                            widthMul: Number((pieceConfig.widthMul ?? DEFAULT_NECKLACE_CONFIG.widthMul).toFixed(2)),
                          };
                    const jsonStr = JSON.stringify(payload);
                    const copyJson = async () => {
                      try {
                        if (navigator.clipboard?.writeText) {
                          await navigator.clipboard.writeText(jsonStr);
                        }
                        setCopiedConfig(true);
                        toast.success('Copied config JSON!');
                      } catch {
                        setCopiedConfig(true);
                        toast.success('Config JSON ready below');
                      }
                    };
                    return (
                      <div className="pt-2 border-t hairline-rule flex flex-wrap items-center justify-between gap-2">
                        <code className="text-[11px] ink-muted break-all">{jsonStr}</code>
                        <button type="button" onClick={copyJson} className="btn-secondary text-xs px-3 py-1.5">
                          {copiedConfig ? 'Copied!' : 'Copy config JSON'}
                        </button>
                      </div>
                    );
                  })()}

                  <div className="pt-2 border-t hairline-rule space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs ink-soft">Placement &amp; Landmark Telemetry</span>
                      <button
                        type="button"
                        data-testid="copy-debug-report-btn"
                        onClick={async () => {
                          const snap = debugSnapshotRef.current || {};
                          const activeCanvas = cameraOpen ? liveCanvasRef.current : canvasRef.current;
                          const resolution = snap.resolution || (
                            activeCanvas?.width && activeCanvas?.height
                              ? { width: activeCanvas.width, height: activeCanvas.height }
                              : null
                          );
                          const report = {
                            product: activeProduct
                              ? {
                                  id: activeProduct._id || activeProduct.id || null,
                                  name: activeProduct.name || '',
                                  category:
                                    typeof activeProduct.category === 'object'
                                      ? activeProduct.category?.name || activeProduct.category?.slug || activeProduct.tryOnType || ''
                                      : activeProduct.category || activeProduct.tryOnType || '',
                                }
                              : null,
                            image: snap.image || null,
                            resolution,
                            ...(snap.ring ? { ring: snap.ring } : {}),
                            ...(snap.necklace ? { necklace: snap.necklace } : {}),
                            tryOnConfig: pieceConfig,
                            sliders: {
                              offsetX: adjust.offsetX,
                              offsetY: adjust.offsetY,
                              scale: adjust.scale,
                              rotation: adjust.rotationDeg,
                            },
                            timestamp: new Date().toISOString(),
                          };
                          const formatted = JSON.stringify(report, null, 2);
                          setDebugReportJson(formatted);
                          try {
                            if (navigator.clipboard?.writeText) {
                              await navigator.clipboard.writeText(formatted);
                            }
                            setCopiedDebugReport(true);
                            toast.success('Copied Debug Report!');
                          } catch {
                            setCopiedDebugReport(true);
                            toast.success('Debug Report ready below');
                          }
                        }}
                        className="btn-secondary text-xs px-3 py-1.5"
                      >
                        {copiedDebugReport ? 'Copied Debug Report!' : 'Copy Debug Report'}
                      </button>
                    </div>
                    {debugReportJson && (
                      <pre
                        data-testid="tryon-debug-report"
                        className="text-[11px] leading-relaxed p-3 rounded-[var(--radius)] bg-[var(--color-surface-alt)] border hairline-rule overflow-x-auto max-h-56 overflow-y-auto whitespace-pre"
                      >
                        {debugReportJson}
                      </pre>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </Page>
  );
};

export default VirtualTryOn;