// Aurenza Virtual Try-On Engine
// Supports static IMAGE detection + real-time VIDEO AR tracking (FaceLandmarker + HandLandmarker),
// automatic solid-background cutout & feathering, tight bounding crop,
// cylindrical finger/wrist perspective wrapping, and catenary collarbone necklace draping.
import { FilesetResolver, FaceLandmarker, HandLandmarker, PoseLandmarker } from '@mediapipe/tasks-vision';
import {
  computeEarringPlacements,
  computeNecklacePlacement,
  computeRingPlacement,
  computeBraceletPlacement,
  getStudioFallbackLandmarks,
  smoothLandmarks,
  smoothLandmarksAdaptive,
  estimateHandOrientation,
  smoothNecklaceTransition,
  getProductTryOnConfig,
  DEFAULT_RING_CONFIG,
  DEFAULT_NECKLACE_CONFIG,
  rgbToLab,
  labChromaWeightedDistSq,
} from './tryOnMath';

const WASM_URL = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm';
const FACE_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';
const HAND_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';
const POSE_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';

let faceLandmarker = null;
let handLandmarker = null;
let poseLandmarker = null;
let initPromise = null;

let videoFaceLandmarker = null;
let videoHandLandmarker = null;
let videoPoseLandmarker = null;
let videoInitPromise = null;

const cutoutCache = new Map();

let tfliteLogFiltered = false;
function installTfliteConsoleFilter() {
  if (tfliteLogFiltered || typeof console === 'undefined' || typeof console.error !== 'function') return;
  tfliteLogFiltered = true;
  const origError = console.error.bind(console);
  console.error = (...args) => {
    const first = typeof args[0] === 'string' ? args[0] : '';
    if (/^INFO:\s+Created TensorFlow Lite XNNPACK delegate for CPU/i.test(first)) {
      return;
    }
    origError(...args);
  };
}

export const initTryOnModels = async () => {
  installTfliteConsoleFilter();
  if (faceLandmarker && handLandmarker && poseLandmarker) {
    return { ready: true, fallbackOnly: false };
  }
  if (initPromise) return initPromise;

  initPromise = (async () => {
    try {
      const filesetResolver = await FilesetResolver.forVisionTasks(WASM_URL);
      const [faceResult, handResult, poseResult] = await Promise.allSettled([
        faceLandmarker
          ? Promise.resolve(faceLandmarker)
          : FaceLandmarker.createFromOptions(filesetResolver, {
              baseOptions: { modelAssetPath: FACE_MODEL_URL, delegate: 'GPU' },
              runningMode: 'IMAGE',
              numFaces: 1,
            }),
        handLandmarker
          ? Promise.resolve(handLandmarker)
          : HandLandmarker.createFromOptions(filesetResolver, {
              baseOptions: { modelAssetPath: HAND_MODEL_URL, delegate: 'GPU' },
              runningMode: 'IMAGE',
              numHands: 1,
            }),
        poseLandmarker
          ? Promise.resolve(poseLandmarker)
          : PoseLandmarker.createFromOptions(filesetResolver, {
              baseOptions: { modelAssetPath: POSE_MODEL_URL, delegate: 'GPU' },
              runningMode: 'IMAGE',
              numPoses: 1,
            }),
      ]);

      if (faceResult.status === 'fulfilled') faceLandmarker = faceResult.value;
      if (handResult.status === 'fulfilled') handLandmarker = handResult.value;
      if (poseResult.status === 'fulfilled') poseLandmarker = poseResult.value;

      return {
        ready: Boolean(faceLandmarker || handLandmarker || poseLandmarker),
        fallbackOnly: !faceLandmarker && !handLandmarker,
      };
    } catch (err) {
      console.warn('[AURENZA Try-On] MediaPipe CDN unavailable, activating studio landmark presets.', err);
      return { ready: false, fallbackOnly: true };
    }
  })();

  return initPromise;
};

export const initTryOnVideoModels = async () => {
  installTfliteConsoleFilter();
  if (videoFaceLandmarker && videoHandLandmarker && videoPoseLandmarker) {
    return { ready: true, fallbackOnly: false };
  }
  if (videoInitPromise) return videoInitPromise;

  videoInitPromise = (async () => {
    try {
      const filesetResolver = await FilesetResolver.forVisionTasks(WASM_URL);
      const [faceResult, handResult, poseResult] = await Promise.allSettled([
        videoFaceLandmarker
          ? Promise.resolve(videoFaceLandmarker)
          : FaceLandmarker.createFromOptions(filesetResolver, {
              baseOptions: { modelAssetPath: FACE_MODEL_URL, delegate: 'GPU' },
              runningMode: 'VIDEO',
              numFaces: 1,
            }),
        videoHandLandmarker
          ? Promise.resolve(videoHandLandmarker)
          : HandLandmarker.createFromOptions(filesetResolver, {
              baseOptions: { modelAssetPath: HAND_MODEL_URL, delegate: 'GPU' },
              runningMode: 'VIDEO',
              numHands: 1,
            }),
        videoPoseLandmarker
          ? Promise.resolve(videoPoseLandmarker)
          : PoseLandmarker.createFromOptions(filesetResolver, {
              baseOptions: { modelAssetPath: POSE_MODEL_URL, delegate: 'GPU' },
              runningMode: 'VIDEO',
              numPoses: 1,
            }),
      ]);

      if (faceResult.status === 'fulfilled') videoFaceLandmarker = faceResult.value;
      if (handResult.status === 'fulfilled') videoHandLandmarker = handResult.value;
      if (poseResult.status === 'fulfilled') videoPoseLandmarker = poseResult.value;

      return {
        ready: Boolean(videoFaceLandmarker || videoHandLandmarker || videoPoseLandmarker),
        fallbackOnly: !videoFaceLandmarker && !videoHandLandmarker,
      };
    } catch (err) {
      console.warn('[AURENZA Try-On] Video AR models unavailable.', err);
      return { ready: false, fallbackOnly: true };
    }
  })();

  return videoInitPromise;
};

export const detectVideoLandmarks = (
  videoElement,
  timestampMs,
  { needFace = true, needHand = true, needPose = false } = {}
) => {
  const out = { face: null, hand: null, pose: null };
  if (!videoElement || videoElement.readyState < 2) return out;
  const ts = Math.max(1, Math.round(timestampMs || performance.now()));

  if (needFace && videoFaceLandmarker) {
    try {
      const res = videoFaceLandmarker.detectForVideo(videoElement, ts);
      if (res?.faceLandmarks?.length > 0) {
        out.face = res.faceLandmarks[0];
      }
    } catch {
      // keep null if video frame was momentarily empty
    }
  }
  if (needHand && videoHandLandmarker) {
    try {
      const res = videoHandLandmarker.detectForVideo(videoElement, ts);
      if (res?.landmarks?.length > 0) {
        out.hand = res.landmarks[0];
      }
    } catch {
      // keep null
    }
  }
  if (needPose && videoPoseLandmarker) {
    try {
      const res = videoPoseLandmarker.detectForVideo(videoElement, ts);
      if (res?.landmarks?.length > 0) {
        out.pose = res.landmarks[0];
      }
    } catch {
      // keep null
    }
  }
  return out;
};

export const detectPoseLandmarks = (imageElement) => {
  if (poseLandmarker) {
    try {
      const result = poseLandmarker.detect(imageElement);
      if (result?.landmarks?.length > 0) {
        return { landmarks: result.landmarks[0], detected: true };
      }
    } catch {
      // ignore if pose not ready
    }
  }
  return null;
};

export const detectFaceLandmarks = (imageElement, presetId = null) => {
  if (faceLandmarker) {
    try {
      const result = faceLandmarker.detect(imageElement);
      if (result?.faceLandmarks?.length > 0) {
        return { landmarks: result.faceLandmarks[0], detected: true };
      }
    } catch {
      // fall through to studio preset if available
    }
  }
  if (presetId === 'studio-portrait') {
    return { landmarks: getStudioFallbackLandmarks('studio-portrait').landmarks, detected: false };
  }
  return null;
};

export const detectHandLandmarks = (imageElement, presetId = null) => {
  if (handLandmarker) {
    try {
      const result = handLandmarker.detect(imageElement);
      if (result?.landmarks?.length > 0) {
        return { landmarks: result.landmarks[0], detected: true };
      }
    } catch {
      // fall through to studio preset if available
    }
  }
  if (presetId === 'studio-hand') {
    return { landmarks: getStudioFallbackLandmarks('studio-hand').landmarks, detected: false };
  }
  return null;
};

export const isReady = () => Boolean(faceLandmarker && handLandmarker);

/**
 * Samples actual skin boundaries perpendicular to the finger/wrist axis on the source photo canvas
 * so rings & bracelets span 100% edge-to-edge around the wearer's real limb thickness.
 */
export function detectLimbSpanOnCanvas(imageData, w, h, placement, kind = 'ring') {
  if (!imageData?.data || !placement) return null;
  const data = imageData.data;
  const rot = Number(placement.rotation || 0);
  const nx = Math.cos(rot);
  const ny = Math.sin(rot);
  const cx = placement.x;
  const cy = placement.y;
  const kSpan = Math.max(24, Number(placement.knuckleSpan || 140));

  const maxHalf = kind === 'ring' ? kSpan * 0.46 : kSpan * 0.72;
  const minHalf = kind === 'ring' ? kSpan * 0.14 : kSpan * 0.25;

  const sampleLabAt = (d) => {
    const px = Math.round(cx + nx * d);
    const py = Math.round(cy + ny * d);
    if (px < 0 || py < 0 || px >= w || py >= h) return null;
    const idx = (py * w + px) * 4;
    return rgbToLab(data[idx], data[idx + 1], data[idx + 2]);
  };

  // Skin reference averaged cleanly around center [-2..+2] px
  let sL = 0;
  let sA = 0;
  let sB = 0;
  let sCount = 0;
  for (let d = -2; d <= 2; d++) {
    const lab = sampleLabAt(d);
    if (lab) {
      sL += lab[0];
      sA += lab[1];
      sB += lab[2];
      sCount += 1;
    }
  }
  if (!sCount) return null;
  sL /= sCount;
  sA /= sCount;
  sB /= sCount;

  const scanDir = (sign) => {
    let prevLab = [sL, sA, sB];
    let hit = maxHalf;
    for (let d = 2; d <= maxHalf; d += 1) {
      const lab = sampleLabAt(sign * d);
      if (!lab) {
        hit = d;
        break;
      }
      if (d >= minHalf) {
        // Weight chroma higher than lightness so natural cylindrical skin shading along the finger side does not trigger early
        const diffFromCenter = Math.sqrt(
          labChromaWeightedDistSq(lab[0], lab[1], lab[2], sL, sA, sB, 0.55, 1.55)
        );
        const stepJump = Math.sqrt(
          labChromaWeightedDistSq(lab[0], lab[1], lab[2], prevLab[0], prevLab[1], prevLab[2], 0.9, 1.3)
        );
        if (diffFromCenter > 28.5 || (stepJump > 14.0 && diffFromCenter > 16.5)) {
          hit = d;
          break;
        }
      }
      prevLab = lab;
    }
    return hit;
  };

  const posEdge = scanDir(1);
  const negEdge = scanDir(-1);
  const rawSpan = posEdge + negEdge;
  const centerShift = (posEdge - negEdge) * 0.5;

  const minAllowed = kind === 'ring' ? kSpan * 0.28 : kSpan * 0.80;
  const maxAllowed = kind === 'ring' ? kSpan * 0.44 : kSpan * 1.12;
  const clampedSpan = Math.max(minAllowed, Math.min(maxAllowed, rawSpan));
  const clampedShift = Math.max(-kSpan * 0.08, Math.min(kSpan * 0.08, centerShift));

  return {
    measuredSpanPx: clampedSpan,
    measuredCenterOffsetPx: clampedShift,
  };
}

/**
 * Perceptual CIE L*a*b* multi-seed border palette + Sobel edge-stopped geodesic fabric cutout.
 * Cleanly segments jewelry from white studios, shaded champagne/tan satin silk, linen, and neutral tabletops,
 * despeckles pinholes, de-fringes edge halos, and crops tightly around the piece.
 */
export function createJewelryCutoutCanvas(
  imgElement,
  { tolerance = 44, removeBg = true, clearInteriorHoles = false, pieceType = 'generic' } = {}
) {
  const key = `${imgElement.currentSrc || imgElement.src}::${removeBg ? tolerance : 'raw'}::${
    clearInteriorHoles ? 'holes' : 'outer'
  }::${pieceType}`;
  if (cutoutCache.has(key)) return cutoutCache.get(key);

  const srcW = imgElement.naturalWidth || imgElement.width || 400;
  const srcH = imgElement.naturalHeight || imgElement.height || 400;

  const scaleFactor = Math.min(1, 760 / Math.max(srcW, srcH));
  const w = Math.max(16, Math.round(srcW * scaleFactor));
  const h = Math.max(16, Math.round(srcH * scaleFactor));

  const work = document.createElement('canvas');
  work.width = w;
  work.height = h;
  const wCtx = work.getContext('2d', { willReadFrequently: true });
  wCtx.drawImage(imgElement, 0, 0, w, h);

  const imgData = wCtx.getImageData(0, 0, w, h);
  const data = imgData.data;
  const total = w * h;

  const cornerIdx = [
    0,
    (w - 1) * 4,
    (h - 1) * w * 4,
    ((h - 1) * w + (w - 1)) * 4,
  ];
  const transparentCorners = cornerIdx.filter((idx) => data[idx + 3] < 220).length;

  if (removeBg && transparentCorners < 2) {
    // 1. Precompute CIE L*a*b* arrays and luminance map
    const L = new Float32Array(total);
    const A = new Float32Array(total);
    const B = new Float32Array(total);
    for (let p = 0; p < total; p++) {
      const idx = p * 4;
      const lab = rgbToLab(data[idx], data[idx + 1], data[idx + 2]);
      L[p] = lab[0];
      A[p] = lab[1];
      B[p] = lab[2];
    }

    // 2. Fast Sobel edge magnitude over lightness + chroma so subtle metallic rims stop fabric flood fill
    const edge = new Uint8Array(total);
    for (let y = 1; y < h - 1; y++) {
      const row = y * w;
      for (let x = 1; x < w - 1; x++) {
        const p = row + x;
        const gxL =
          -L[p - w - 1] + L[p - w + 1] - 2 * L[p - 1] + 2 * L[p + 1] - L[p + w - 1] + L[p + w + 1];
        const gyL =
          -L[p - w - 1] - 2 * L[p - w] - L[p - w + 1] + L[p + w - 1] + 2 * L[p + w] + L[p + w + 1];
        const gxA = -A[p - 1] + A[p + 1];
        const gyA = -A[p - w] + A[p + w];
        const gxB = -B[p - 1] + B[p + 1];
        const gyB = -B[p - w] + B[p + w];
        const mag = Math.hypot(gxL * 0.45, gyL * 0.45) + Math.hypot(gxA, gyA) * 1.4 + Math.hypot(gxB, gyB) * 1.4;
        edge[p] = mag > 255 ? 255 : mag | 0;
      }
    }

    // 3. Build multi-cluster backdrop palette along entire perimeter (handles shaded satin silk, velvet, and gradients)
    const borderSamples = [];
    const step = Math.max(1, Math.floor(Math.min(w, h) / 140));
    for (let x = 0; x < w; x += step) {
      borderSamples.push(x, (h - 1) * w + x);
      if (h > 8) borderSamples.push(3 * w + x, (h - 4) * w + x);
    }
    for (let y = 0; y < h; y += step) {
      borderSamples.push(y * w, y * w + (w - 1));
      if (w > 8) borderSamples.push(y * w + 3, y * w + (w - 4));
    }

    const clusters = [];
    let minBorderL = 100;
    let maxBorderL = 0;
    for (const px of borderSamples) {
      const l = L[px];
      const a = A[px];
      const b = B[px];
      if (l < minBorderL) minBorderL = l;
      if (l > maxBorderL) maxBorderL = l;
      let matched = false;
      for (const c of clusters) {
        if (labChromaWeightedDistSq(l, a, b, c.L, c.a, c.b, 0.75, 1.2) <= 100) {
          const n = c.count + 1;
          c.L = (c.L * c.count + l) / n;
          c.a = (c.a * c.count + a) / n;
          c.b = (c.b * c.count + b) / n;
          c.count = n;
          matched = true;
          break;
        }
      }
      if (!matched && clusters.length < 12) {
        clusters.push({ L: l, a, b, count: 1 });
      }
    }

    const texturedBackdrop = maxBorderL - minBorderL > 7.5 || clusters.length > 1;
    let bgMaxChroma = 0;
    let bgMinB = 128;
    for (const c of clusters) {
      const ch = Math.hypot(c.a, c.b);
      if (ch > bgMaxChroma) bgMaxChroma = ch;
      if (c.b < bgMinB) bgMinB = c.b;
    }

    // Tighten Lab tolerance strongly on uniform white/cream studio backdrops so white pearls & pale gold shanks stay intact;
    // on shaded satin/silk backdrops, allow lower lightness weight so folds merge cleanly while chroma+Sobel protects gold.
    const tolLab = Math.max(6.5, tolerance * (texturedBackdrop ? 0.38 : 0.24));
    const tolSq = tolLab * tolLab;
    const seedTolSq = (tolLab * 1.25) * (tolLab * 1.25);
    const chromaOnlyTolSq = (tolLab * (texturedBackdrop ? 0.84 : 0.55)) ** 2;

    const minClusterDistSq = (p) => {
      const l = L[p];
      const a = A[p];
      const b = B[p];
      let best = 1e9;
      for (let i = 0; i < clusters.length; i++) {
        const c = clusters[i];
        const d = labChromaWeightedDistSq(l, a, b, c.L, c.a, c.b, texturedBackdrop ? 0.46 : 1.15, 1.38);
        if (d < best) best = d;
      }
      return best;
    };

    const minChromaDistSq = (p) => {
      const a = A[p];
      const b = B[p];
      let best = 1e9;
      for (let i = 0; i < clusters.length; i++) {
        const da = a - clusters[i].a;
        const db = b - clusters[i].b;
        const d = da * da + db * db;
        if (d < best) best = d;
      }
      return best;
    };

    const isProtectedMetal = (p) => {
      if (edge[p] >= (texturedBackdrop ? 28 : 22)) return true;
      if (texturedBackdrop && Math.hypot(A[p], B[p]) > bgMaxChroma + 7.5) return true;
      return false;
    };

    // 4. Geodesic border-seeded flood fill
    const visited = new Uint8Array(total);
    const isBg = new Uint8Array(total);
    const queue = new Int32Array(total);
    let head = 0;
    let tail = 0;

    const trySeed = (px) => {
      if (visited[px]) return;
      visited[px] = 1;
      if (minClusterDistSq(px) <= seedTolSq && (texturedBackdrop || edge[px] < 36)) {
        isBg[px] = 1;
        queue[tail++] = px;
      }
    };

    for (let x = 0; x < w; x++) {
      trySeed(x);
      trySeed((h - 1) * w + x);
      if (h > 4) {
        trySeed(w + x);
        trySeed((h - 2) * w + x);
      }
    }
    for (let y = 1; y < h - 1; y++) {
      trySeed(y * w);
      trySeed(y * w + (w - 1));
      if (w > 4) {
        trySeed(y * w + 1);
        trySeed(y * w + (w - 2));
      }
    }

    const tryNeighbor = (cur, nb) => {
      if (visited[nb]) return;
      visited[nb] = 1;
      if (isProtectedMetal(nb)) return;
      const e = edge[nb];
      // Direct backdrop match below metallic rim edge threshold
      if (e < (texturedBackdrop ? 38 : 26) && minClusterDistSq(nb) <= tolSq) {
        isBg[nb] = 1;
        queue[tail++] = nb;
        return;
      }
      // Smooth shaded fabric walk: follows gentle silk/linen shadow waves while halting cleanly at jewellery edges
      if (texturedBackdrop && e < 18 && minChromaDistSq(nb) <= chromaOnlyTolSq) {
        const stepSq = labChromaWeightedDistSq(L[cur], A[cur], B[cur], L[nb], A[nb], B[nb], 0.85, 1.3);
        if (stepSq <= 34) {
          isBg[nb] = 1;
          queue[tail++] = nb;
        }
      }
    };

    while (head < tail) {
      const curr = queue[head++];
      const cx = curr % w;
      const cy = (curr / w) | 0;
      if (cx > 0) tryNeighbor(curr, curr - 1);
      if (cx < w - 1) tryNeighbor(curr, curr + 1);
      if (cy > 0) tryNeighbor(curr, curr - w);
      if (cy < h - 1) tryNeighbor(curr, curr + w);
    }

    // 5. Interior hole clearing (ring holes, bracelet openings, necklace V-loops) without harming white pearls or gems
    const holeMode = clearInteriorHoles || pieceType === 'necklace';
    if (holeMode) {
      const holeTolSq = (tolLab * (clearInteriorHoles ? 0.86 : 0.68)) ** 2;
      const minArea = clearInteriorHoles ? 42 : 70;
      const maxAvgEdge = clearInteriorHoles ? 21 : 13;
      const holeVisited = new Uint8Array(isBg);

      const isBackdropHoleCandidate = (px) => {
        if (edge[px] >= 22) return false;
        if (texturedBackdrop && (Math.hypot(A[px], B[px]) > bgMaxChroma + 5.5 || B[px] < bgMinB - 6)) {
          return false;
        }
        return minClusterDistSq(px) <= holeTolSq;
      };

      for (let p = 0; p < total; p++) {
        if (holeVisited[p]) continue;
        if (!isBackdropHoleCandidate(p)) {
          holeVisited[p] = 1;
          continue;
        }
        const comp = [];
        let cHead = 0;
        let edgeSum = 0;
        holeVisited[p] = 1;
        comp.push(p);

        while (cHead < comp.length) {
          const cur = comp[cHead++];
          edgeSum += edge[cur];
          const cx = cur % w;
          const cy = (cur / w) | 0;
          const nbs = [];
          if (cx > 0) nbs.push(cur - 1);
          if (cx < w - 1) nbs.push(cur + 1);
          if (cy > 0) nbs.push(cur - w);
          if (cy < h - 1) nbs.push(cur + w);

          for (const nb of nbs) {
            if (holeVisited[nb]) continue;
            holeVisited[nb] = 1;
            if (isBackdropHoleCandidate(nb)) {
              comp.push(nb);
            }
          }
        }

        const avgEdge = edgeSum / Math.max(1, comp.length);
        if (comp.length >= minArea && avgEdge <= maxAvgEdge) {
          for (const px of comp) isBg[px] = 1;
        }
      }
    }

    // 6. Despeckle isolated 1px pinholes & prune tiny detached dust dots
    const bgCopy = new Uint8Array(isBg);
    for (let y = 1; y < h - 1; y++) {
      const row = y * w;
      for (let x = 1; x < w - 1; x++) {
        const p = row + x;
        if (!bgCopy[p]) continue;
        let fgNeighbors = 0;
        if (!bgCopy[p - 1]) fgNeighbors++;
        if (!bgCopy[p + 1]) fgNeighbors++;
        if (!bgCopy[p - w]) fgNeighbors++;
        if (!bgCopy[p + w]) fgNeighbors++;
        if (fgNeighbors >= 3) isBg[p] = 0;
      }
    }

    // Clear isolated 1-2px outer frame hairline artifacts from webp/jpg edges when neighboring pixels are already background
    for (let y = 0; y < h; y++) {
      const row = y * w;
      if (isBg[row + 2]) { isBg[row] = 1; isBg[row + 1] = 1; }
      if (isBg[row + w - 3]) { isBg[row + w - 1] = 1; isBg[row + w - 2] = 1; }
    }
    for (let x = 0; x < w; x++) {
      if (isBg[2 * w + x]) { isBg[x] = 1; isBg[w + x] = 1; }
      if (isBg[(h - 3) * w + x]) { isBg[(h - 1) * w + x] = 1; isBg[(h - 2) * w + x] = 1; }
    }

    // Keep meaningful jewellery components (including delicate chain links) and prune tiny disconnected dust flecks
    const fgVisited = new Uint8Array(isBg);
    let fgTotal = 0;
    for (let p = 0; p < total; p++) if (!isBg[p]) fgTotal++;
    const minDust = Math.max(10, Math.round(fgTotal * 0.0012));

    for (let p = 0; p < total; p++) {
      if (fgVisited[p]) continue;
      const comp = [];
      let cHead = 0;
      fgVisited[p] = 1;
      comp.push(p);
      while (cHead < comp.length) {
        const cur = comp[cHead++];
        const cx = cur % w;
        const cy = (cur / w) | 0;
        if (cx > 0 && !fgVisited[cur - 1]) { fgVisited[cur - 1] = 1; comp.push(cur - 1); }
        if (cx < w - 1 && !fgVisited[cur + 1]) { fgVisited[cur + 1] = 1; comp.push(cur + 1); }
        if (cy > 0 && !fgVisited[cur - w]) { fgVisited[cur - w] = 1; comp.push(cur - w); }
        if (cy < h - 1 && !fgVisited[cur + w]) { fgVisited[cur + w] = 1; comp.push(cur + w); }
      }
      if (comp.length < minDust) {
        for (const px of comp) isBg[px] = 1;
      }
    }

    // 7. Apply smooth alpha feather & color decontamination (replaces beige/white border halo with adjacent metal/stone RGB)
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const p = y * w + x;
        const idx = p * 4;
        if (isBg[p]) {
          data[idx + 3] = 0;
          continue;
        }
        const touchesBg =
          (x > 0 && isBg[p - 1]) ||
          (x < w - 1 && isBg[p + 1]) ||
          (y > 0 && isBg[p - w]) ||
          (y < h - 1 && isBg[p + w]);
        if (touchesBg) {
          const d = Math.sqrt(minClusterDistSq(p));
          const fade = Math.min(0.92, Math.max(0.28, (d - tolLab * 0.45) / Math.max(4, tolLab * 0.55)));
          data[idx + 3] = Math.round(data[idx + 3] * fade);

          // Sample pure interior neighbor foreground color for de-fringing
          let inR = 0;
          let inG = 0;
          let inB = 0;
          let inC = 0;
          const offsets = [p - 1, p + 1, p - w, p + w];
          for (const nb of offsets) {
            if (nb >= 0 && nb < total && !isBg[nb]) {
              const nIdx = nb * 4;
              inR += data[nIdx];
              inG += data[nIdx + 1];
              inB += data[nIdx + 2];
              inC++;
            }
          }
          if (inC > 0) {
            data[idx] = Math.round(data[idx] * 0.55 + (inR / inC) * 0.45);
            data[idx + 1] = Math.round(data[idx + 1] * 0.55 + (inG / inC) * 0.45);
            data[idx + 2] = Math.round(data[idx + 2] * 0.55 + (inB / inC) * 0.45);
          }
        }
      }
    }
    wCtx.putImageData(imgData, 0, 0);
  }

  let minX = w;
  let minY = h;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const alpha = data[(y * w + x) * 4 + 3];
      if (alpha > 18) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  const metaBase = {
    src: imgElement.currentSrc || imgElement.src || '',
    srcWidth: srcW,
    srcHeight: srcH,
    workWidth: w,
    workHeight: h,
  };

  if (maxX <= minX || maxY <= minY) {
    work._debugMeta = { ...metaBase, croppedWidth: w, croppedHeight: h };
    cutoutCache.set(key, work);
    return work;
  }

  const pad = 4;
  const cx = Math.max(0, minX - pad);
  const cy = Math.max(0, minY - pad);
  const cw = Math.min(w - cx, maxX - minX + 1 + pad * 2);
  const ch = Math.min(h - cy, maxY - minY + 1 + pad * 2);

  const cropped = document.createElement('canvas');
  cropped.width = cw;
  cropped.height = ch;
  cropped.getContext('2d').drawImage(work, cx, cy, cw, ch, 0, 0, cw, ch);
  cropped._debugMeta = { ...metaBase, croppedWidth: cw, croppedHeight: ch };

  if (cutoutCache.size > 32) {
    const firstKey = cutoutCache.keys().next().value;
    cutoutCache.delete(firstKey);
  }
  cutoutCache.set(key, cropped);
  return cropped;
}

let shadeBuffer = null;

function buildCylindricalShadedCutout(cutoutCanvas, edgeDarkness = 0.48, clipBottomBackBand = false) {
  if (!shadeBuffer) shadeBuffer = document.createElement('canvas');
  shadeBuffer.width = cutoutCanvas.width;
  shadeBuffer.height = cutoutCanvas.height;
  const sCtx = shadeBuffer.getContext('2d');
  sCtx.clearRect(0, 0, shadeBuffer.width, shadeBuffer.height);
  sCtx.globalCompositeOperation = 'source-over';
  sCtx.drawImage(cutoutCanvas, 0, 0);

  // Darken outer limb edges & softly lift center specular highlight to match cylindrical depth
  sCtx.globalCompositeOperation = 'source-atop';
  const shadeGrad = sCtx.createLinearGradient(0, 0, shadeBuffer.width, 0);
  shadeGrad.addColorStop(0, `rgba(20, 12, 7, ${edgeDarkness})`);
  shadeGrad.addColorStop(0.18, 'rgba(20, 12, 7, 0.12)');
  shadeGrad.addColorStop(0.5, 'rgba(255, 250, 236, 0.10)');
  shadeGrad.addColorStop(0.82, 'rgba(20, 12, 7, 0.12)');
  shadeGrad.addColorStop(1, `rgba(20, 12, 7, ${edgeDarkness})`);
  sCtx.fillStyle = shadeGrad;
  sCtx.fillRect(0, 0, shadeBuffer.width, shadeBuffer.height);

  // If a ring photo shows a full upright circular hoop, softly fade the rear lower hoop so it hugs behind the finger
  if (clipBottomBackBand) {
    sCtx.globalCompositeOperation = 'destination-in';
    const vertMask = sCtx.createLinearGradient(0, 0, 0, shadeBuffer.height);
    vertMask.addColorStop(0, 'rgba(0,0,0,1)');
    vertMask.addColorStop(0.68, 'rgba(0,0,0,1)');
    vertMask.addColorStop(0.86, 'rgba(0,0,0,0.45)');
    vertMask.addColorStop(1, 'rgba(0,0,0,0)');
    sCtx.fillStyle = vertMask;
    sCtx.fillRect(0, 0, shadeBuffer.width, shadeBuffer.height);
  }
  return shadeBuffer;
}

/**
 * Renders smooth 48-strip cylindrical perspective slices so rings & bracelets physically curve backward
 * around the skin cylinder with seamless edges and realistic contact shadow.
 */
function drawCylindricalWrapped(ctx, source, drawW, drawH, anchorY, curvatureStrength = 0.16) {
  const STRIPS = 48;
  const maxTheta = Math.PI * 0.45;
  const normMaxSin = Math.sin(maxTheta);
  const srcW = source.width;
  const srcH = source.height;
  const topY = -drawH * anchorY;

  // Tight ambient contact shadow directly underneath the ring/cuff band
  ctx.save();
  ctx.filter = `blur(${Math.max(1.2, Math.round(drawW * 0.042))}px)`;
  ctx.fillStyle = 'rgba(22, 13, 8, 0.36)';
  ctx.beginPath();
  ctx.ellipse(0, topY + drawH * 0.56, drawW * 0.46, Math.max(2, drawH * 0.18), 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  for (let i = 0; i < STRIPS; i++) {
    const t0 = i / STRIPS;
    const t1 = (i + 1) / STRIPS;
    const tm = (t0 + t1) * 0.5;

    const u0 = (t0 - 0.5) * 2;
    const u1 = (t1 - 0.5) * 2;
    const um = (tm - 0.5) * 2;

    const x0 = (Math.sin(u0 * maxTheta) / normMaxSin) * (drawW * 0.5);
    const x1 = (Math.sin(u1 * maxTheta) / normMaxSin) * (drawW * 0.5);
    const sliceDstW = Math.max(0.6, x1 - x0 + 0.45);

    const thetaM = um * maxTheta;
    const bendY = (1 - Math.cos(thetaM)) * drawH * curvatureStrength;
    const limbScaleY = 1 - (1 - Math.cos(thetaM)) * 0.13;
    const sliceDstH = drawH * limbScaleY;
    const dstY = topY + bendY + (drawH - sliceDstH) * 0.5;

    const absU = Math.abs(um);
    const edgeAlpha = absU > 0.88 ? Math.max(0.76, 1 - (absU - 0.88) * 1.8) : 1;

    ctx.save();
    ctx.globalAlpha = edgeAlpha;
    const sx = t0 * srcW;
    const sw = Math.max(0.5, (t1 - t0) * srcW);
    ctx.drawImage(source, sx, 0, sw, srcH, x0, dstY, sliceDstW, sliceDstH);
    ctx.restore();
  }
}

let necklaceMaskBuffer = null;

function buildTallChainNeckWrap(cutoutCanvas) {
  if (!necklaceMaskBuffer) necklaceMaskBuffer = document.createElement('canvas');
  necklaceMaskBuffer.width = cutoutCanvas.width;
  necklaceMaskBuffer.height = cutoutCanvas.height;
  const nCtx = necklaceMaskBuffer.getContext('2d');
  nCtx.clearRect(0, 0, necklaceMaskBuffer.width, necklaceMaskBuffer.height);
  nCtx.globalCompositeOperation = 'source-over';
  nCtx.drawImage(cutoutCanvas, 0, 0);

  // Softly fade the upper 18% of tall pendant chains behind the neck silhouette so the pendant stays crisp
  nCtx.globalCompositeOperation = 'destination-in';
  const maskGrad = nCtx.createLinearGradient(0, 0, 0, necklaceMaskBuffer.height);
  maskGrad.addColorStop(0, 'rgba(0,0,0,0)');
  maskGrad.addColorStop(0.11, 'rgba(0,0,0,0.62)');
  maskGrad.addColorStop(0.20, 'rgba(0,0,0,1)');
  maskGrad.addColorStop(1, 'rgba(0,0,0,1)');
  nCtx.fillStyle = maskGrad;
  nCtx.fillRect(0, 0, necklaceMaskBuffer.width, necklaceMaskBuffer.height);
  return necklaceMaskBuffer;
}

/**
 * Renders necklaces with smooth 64-strip fractional sampling (zero jagged steps) & realistic chest contact shadow.
 */
function drawNecklaceDraped(ctx, source, drawW, drawH, anchorY, curveDepth = 10) {
  const STRIPS = 64;
  const srcW = source.width;
  const srcH = source.height;
  const topY = -drawH * anchorY;

  ctx.save();
  ctx.shadowColor = 'rgba(22, 13, 9, 0.28)';
  ctx.shadowBlur = Math.max(2.5, drawW * 0.048);
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = Math.max(2, drawW * 0.022);

  for (let i = 0; i < STRIPS; i++) {
    const t0 = i / STRIPS;
    const t1 = (i + 1) / STRIPS;
    const tm = (t0 + t1) * 0.5;
    const um = (tm - 0.5) * 2;

    const dstX = (t0 - 0.5) * drawW;
    const dstW = (t1 - t0) * drawW + 0.45;
    const drapeOffset = (1 - um * um) * curveDepth - curveDepth * 0.35;
    const absU = Math.abs(um);
    const edgeAlpha = absU > 0.85 ? Math.max(0.65, 1 - (absU - 0.85) * 2.0) : 1;

    ctx.save();
    ctx.globalAlpha = edgeAlpha;
    const sx = t0 * srcW;
    const sw = Math.max(0.5, (t1 - t0) * srcW);
    ctx.drawImage(source, sx, 0, sw, srcH, dstX, topY + drapeOffset, dstW, drawH);
    ctx.restore();
  }
  ctx.restore();
}

export function getRenderedPieceMetrics(cutoutCanvas, placement, type) {
  if (!cutoutCanvas || !placement) return null;
  const aspect = cutoutCanvas.height / Math.max(1, cutoutCanvas.width);
  let width = Math.max(8, placement.width);
  let height = width * aspect;
  if (type === 'necklace' && aspect > 1.02) {
    width = width * 0.65;
    height = width * aspect;
  } else if (type === 'bracelet') {
    width = width * 0.94;
    height = height * 0.94;
  }
  const anchorYRatio = Number.isFinite(placement.anchorYRatio) ? placement.anchorYRatio : 0.5;
  return { width, height, anchorYRatio };
}

/**
 * Draws a single jewelry cutout cleanly onto canvas with anatomical geometry, shadow, and perspective wrapping.
 */
export function drawFittedPiece(ctx, cutoutCanvas, placement, type, opacity = 1) {
  if (!cutoutCanvas || !placement || opacity <= 0.01) return;
  const aspect = cutoutCanvas.height / Math.max(1, cutoutCanvas.width);
  let drawW = Math.max(8, placement.width);
  let drawH = drawW * aspect;
  let anchorY = Number.isFinite(placement.anchorYRatio) ? placement.anchorYRatio : 0.5;

  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, opacity));
  ctx.translate(placement.x, placement.y);
  ctx.rotate(placement.rotation || 0);
  if (placement.flipX) ctx.scale(-1, 1);

  if (type === 'ring') {
    // Only soften the lower rear hoop when the ring cutout is a tall circular hoop view;
    // keep horizontal band cutouts crisp edge-to-edge.
    const isFullHoop = aspect > 0.56;
    const shaded = buildCylindricalShadedCutout(cutoutCanvas, 0.26, isFullHoop);
    drawCylindricalWrapped(ctx, shaded, drawW, drawH, anchorY, 0.15);
  } else if (type === 'bracelet') {
    const shaded = buildCylindricalShadedCutout(cutoutCanvas, 0.34, false);
    drawCylindricalWrapped(ctx, shaded, drawW * 0.94, drawH * 0.94, anchorY, 0.12);
  } else if (type === 'necklace') {
    const isTallPendant = aspect > 1.02;
    if (isTallPendant) {
      drawW = drawW * 0.65;
      drawH = drawW * aspect;
    }
    const neckSource = isTallPendant ? buildTallChainNeckWrap(cutoutCanvas) : cutoutCanvas;
    const curveDepth = isTallPendant
      ? Math.min(8, (placement.collarCurveDepth || drawW * 0.05) * 0.4)
      : placement.collarCurveDepth || drawH * 0.04;
    drawNecklaceDraped(ctx, neckSource, drawW, drawH, anchorY, curveDepth);
  } else {
    // Earlobe piercing ambient occlusion dot right at stud anchor
    ctx.save();
    ctx.fillStyle = 'rgba(28, 16, 10, 0.22)';
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(1.5, drawW * 0.08), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.shadowColor = 'rgba(20, 14, 10, 0.34)';
    ctx.shadowBlur = Math.max(3, drawW * 0.085);
    ctx.shadowOffsetX = placement.flipX ? -drawW * 0.02 : drawW * 0.02;
    ctx.shadowOffsetY = drawW * 0.045;
    ctx.drawImage(cutoutCanvas, -drawW / 2, -drawH * anchorY, drawW, drawH);
  }

  ctx.restore();
}

/**
 * Draws debug landmark dots for tuning & inspection:
 * ring 13/14 + seat point, chin 152, shoulders 11/12, and final jewelry anchor point.
 */
export function drawDebugLandmarks(ctx, placement, type) {
  if (!ctx || !placement) return;
  const r = Math.max(4, Math.round(Math.min(ctx.canvas.width, ctx.canvas.height) * 0.0065));
  const drawDot = (pt, color, label, radiusScale = 1) => {
    if (!pt || !Number.isFinite(pt.x) || !Number.isFinite(pt.y)) return;
    const rad = Math.max(2.5, r * radiusScale);
    ctx.save();
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, rad, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.lineWidth = Math.max(1.5, rad * 0.35);
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();
    if (label) {
      ctx.font = `600 ${Math.max(11, Math.round(r * 2.1))}px system-ui, sans-serif`;
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(15, 15, 15, 0.85)';
      ctx.strokeText(label, pt.x + rad + 4, pt.y + 4);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(label, pt.x + rad + 4, pt.y + 4);
    }
    ctx.restore();
  };

  const dbg = placement.debug || {};
  if (type === 'ring') {
    const pMcp = dbg.pMcp || dbg.p13 || dbg.ring13;
    const pPip = dbg.pPip || dbg.p14 || dbg.ring14;
    const mcpLabel = dbg.mcpLabel || placement.mcpLabel || '13 MCP';
    const pipLabel = dbg.pipLabel || placement.pipLabel || '14 PIP';

    if (dbg.p5 && dbg.p17) {
      ctx.save();
      ctx.setLineDash([5, 5]);
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.72)';
      ctx.lineWidth = 1.75;
      ctx.beginPath();
      ctx.moveTo(dbg.p5.x, dbg.p5.y);
      ctx.lineTo(dbg.p17.x, dbg.p17.y);
      ctx.stroke();
      ctx.restore();
      drawDot(dbg.p5, '#facc15', '5 idx', 0.75);
      drawDot(dbg.p17, '#facc15', '17 pnk', 0.75);
    }

    if (pMcp && pPip) {
      ctx.save();
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.9)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(pMcp.x, pMcp.y);
      ctx.lineTo(pPip.x, pPip.y);
      ctx.stroke();
      ctx.restore();
    }
    drawDot(pMcp, '#38bdf8', mcpLabel);
    drawDot(pPip, '#38bdf8', pipLabel);
    const ringW = Number(placement.width || 0);
    if (ringW > 0) {
      const cx = dbg.anchor?.x ?? placement.x;
      const cy = dbg.anchor?.y ?? placement.y;
      const rot = placement.rotation || 0;
      const hx = Math.cos(rot) * (ringW * 0.5);
      const hy = Math.sin(rot) * (ringW * 0.5);
      const tx = -Math.sin(rot) * 5;
      const ty = Math.cos(rot) * 5;
      ctx.save();
      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = 1.75;
      ctx.beginPath();
      ctx.moveTo(cx - hx, cy - hy);
      ctx.lineTo(cx + hx, cy + hy);
      ctx.moveTo(cx - hx - tx, cy - hy - ty);
      ctx.lineTo(cx - hx + tx, cy - hy + ty);
      ctx.moveTo(cx + hx - tx, cy + hy - ty);
      ctx.lineTo(cx + hx + tx, cy + hy + ty);
      ctx.stroke();
      ctx.restore();
    }
    drawDot(dbg.seat, '#fde047', 'seat', 1.3);
    drawDot(dbg.anchor || { x: placement.x, y: placement.y }, '#ff2e63', 'anchor', 0.85);
  } else if (type === 'necklace') {
    if (dbg.pose11 && dbg.pose12) {
      ctx.save();
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = 'rgba(34, 197, 94, 0.85)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(dbg.pose11.x, dbg.pose11.y);
      ctx.lineTo(dbg.pose12.x, dbg.pose12.y);
      ctx.stroke();
      ctx.restore();
    }
    drawDot(dbg.chin, '#38bdf8', '152 chin');
    drawDot(dbg.pose11, '#22c55e', '11 shoulder');
    drawDot(dbg.pose12, '#22c55e', '12 shoulder');
    drawDot(dbg.anchor || { x: placement.x, y: placement.y }, '#ff2e63', 'anchor', 1.0);
  } else {
    drawDot({ x: placement.x, y: placement.y }, '#ff2e63', 'anchor', 1.0);
  }
}

export {
  computeEarringPlacements,
  computeNecklacePlacement,
  computeRingPlacement,
  computeBraceletPlacement,
  smoothLandmarks,
  smoothLandmarksAdaptive,
  estimateHandOrientation,
  smoothNecklaceTransition,
  getProductTryOnConfig,
  DEFAULT_RING_CONFIG,
  DEFAULT_NECKLACE_CONFIG,
};
