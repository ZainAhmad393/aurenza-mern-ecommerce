// Aurenza Virtual Try-On Engine
// Uses parallel MediaPipe Tasks Vision (FaceLandmarker + HandLandmarker) with graceful fallback,
// plus automatic border flood-fill background cutout, feathering, tight bounding crop,
// drop-shadow rendering, and cylindrical skin-wrap shading for photorealistic fitting.
import { FilesetResolver, FaceLandmarker, HandLandmarker } from '@mediapipe/tasks-vision';
import {
  computeEarringPlacements,
  computeNecklacePlacement,
  computeRingPlacement,
  computeBraceletPlacement,
  getStudioFallbackLandmarks,
  colorDistanceSq,
} from './tryOnMath';

const WASM_URL = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm';
const FACE_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';
const HAND_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

let faceLandmarker = null;
let handLandmarker = null;
let initPromise = null;
const cutoutCache = new Map();

export const initTryOnModels = async () => {
  if (faceLandmarker && handLandmarker) {
    return { ready: true, fallbackOnly: false };
  }
  if (initPromise) return initPromise;

  initPromise = (async () => {
    try {
      const filesetResolver = await FilesetResolver.forVisionTasks(WASM_URL);
      const [faceResult, handResult] = await Promise.allSettled([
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
      ]);

      if (faceResult.status === 'fulfilled') faceLandmarker = faceResult.value;
      if (handResult.status === 'fulfilled') handLandmarker = handResult.value;

      return {
        ready: Boolean(faceLandmarker || handLandmarker),
        fallbackOnly: !faceLandmarker && !handLandmarker,
      };
    } catch (err) {
      console.warn('[AURENZA Try-On] MediaPipe CDN unavailable, activating studio landmark presets.', err);
      return { ready: false, fallbackOnly: true };
    }
  })();

  return initPromise;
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
 * Automatically removes opaque studio backgrounds via edge-seeded flood fill + smooth feathering,
 * and crops transparently around the jewelry pixels so sizing is 100% proportional.
 */
export function createJewelryCutoutCanvas(
  imgElement,
  { tolerance = 46, removeBg = true, clearInteriorHoles = false } = {}
) {
  const key = `${imgElement.currentSrc || imgElement.src}::${removeBg ? tolerance : 'raw'}::${
    clearInteriorHoles ? 'holes' : 'outer'
  }`;
  if (cutoutCache.has(key)) return cutoutCache.get(key);

  const srcW = imgElement.naturalWidth || imgElement.width || 400;
  const srcH = imgElement.naturalHeight || imgElement.height || 400;

  // Cap working dimension at 760px for near-instant mobile & desktop pixel processing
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

  // Check if corners already have genuine alpha transparency
  const cornerIdx = [
    0,
    (w - 1) * 4,
    (h - 1) * w * 4,
    ((h - 1) * w + (w - 1)) * 4,
  ];
  const transparentCorners = cornerIdx.filter((idx) => data[idx + 3] < 220).length;

  if (removeBg && transparentCorners < 2) {
    // Average 4 corners as studio background reference color
    let bgR = 0;
    let bgG = 0;
    let bgB = 0;
    for (const idx of cornerIdx) {
      bgR += data[idx];
      bgG += data[idx + 1];
      bgB += data[idx + 2];
    }
    bgR = Math.round(bgR / cornerIdx.length);
    bgG = Math.round(bgG / cornerIdx.length);
    bgB = Math.round(bgB / cornerIdx.length);

    const tolSq = tolerance * tolerance;
    const softSq = (tolerance + 20) * (tolerance + 20);
    const total = w * h;
    const visited = new Uint8Array(total);
    const isBg = new Uint8Array(total);
    const queue = new Int32Array(total);
    let head = 0;
    let tail = 0;

    const pushPixel = (px) => {
      if (visited[px]) return;
      visited[px] = 1;
      const idx = px * 4;
      const dist = colorDistanceSq(data[idx], data[idx + 1], data[idx + 2], bgR, bgG, bgB);
      if (dist <= tolSq) {
        isBg[px] = 1;
        queue[tail++] = px;
      }
    };

    // Seed flood-fill from all 4 outer borders
    for (let x = 0; x < w; x++) {
      pushPixel(x);
      pushPixel((h - 1) * w + x);
    }
    for (let y = 1; y < h - 1; y++) {
      pushPixel(y * w);
      pushPixel(y * w + (w - 1));
    }

    while (head < tail) {
      const curr = queue[head++];
      const cx = curr % w;
      const cy = (curr / w) | 0;
      if (cx > 0) pushPixel(curr - 1);
      if (cx < w - 1) pushPixel(curr + 1);
      if (cy > 0) pushPixel(curr - w);
      if (cy < h - 1) pushPixel(curr + w);
    }

    // Clear large uniform trapped background pockets inside rings/bangles on light studio paper
    if (clearInteriorHoles && bgR > 225 && bgG > 225 && bgB > 225) {
      const holeTol = Math.max(24, Math.min(40, tolerance * 0.8));
      const holeTolSq = holeTol * holeTol;
      const holeVisited = new Uint8Array(visited);
      for (let p = 0; p < total; p++) {
        if (holeVisited[p]) continue;
        const pIdx = p * 4;
        if (colorDistanceSq(data[pIdx], data[pIdx + 1], data[pIdx + 2], bgR, bgG, bgB) > holeTolSq) {
          holeVisited[p] = 1;
          continue;
        }
        const component = [];
        let cHead = 0;
        holeVisited[p] = 1;
        component.push(p);
        while (cHead < component.length) {
          const cur = component[cHead++];
          const cx = cur % w;
          const cy = (cur / w) | 0;
          const neighbors = [];
          if (cx > 0) neighbors.push(cur - 1);
          if (cx < w - 1) neighbors.push(cur + 1);
          if (cy > 0) neighbors.push(cur - w);
          if (cy < h - 1) neighbors.push(cur + w);
          for (const nb of neighbors) {
            if (holeVisited[nb]) continue;
            holeVisited[nb] = 1;
            const nIdx = nb * 4;
            if (colorDistanceSq(data[nIdx], data[nIdx + 1], data[nIdx + 2], bgR, bgG, bgB) <= holeTolSq) {
              component.push(nb);
            }
          }
        }
        if (component.length >= 80) {
          for (const px of component) isBg[px] = 1;
        }
      }
    }

    // Apply transparent alpha to connected background + 1.5px anti-aliased edge feathering
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const p = y * w + x;
        const idx = p * 4;
        if (isBg[p]) {
          data[idx + 3] = 0;
          continue;
        }
        // Check 4-neighborhood for background contact to feather silhouette softly
        const touchesBg =
          (x > 0 && isBg[p - 1]) ||
          (x < w - 1 && isBg[p + 1]) ||
          (y > 0 && isBg[p - w]) ||
          (y < h - 1 && isBg[p + w]);
        if (touchesBg) {
          const dist = colorDistanceSq(data[idx], data[idx + 1], data[idx + 2], bgR, bgG, bgB);
          if (dist <= softSq) {
            const ratio = Math.min(1, Math.max(0.25, (Math.sqrt(dist) - tolerance * 0.6) / 28));
            data[idx + 3] = Math.round(data[idx + 3] * ratio);
          }
        }
      }
    }
    wCtx.putImageData(imgData, 0, 0);
  }

  // Tight crop to opaque bounding box so jewelry dimensions match skin landmarks precisely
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

  if (maxX <= minX || maxY <= minY) {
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

  if (cutoutCache.size > 24) {
    const firstKey = cutoutCache.keys().next().value;
    cutoutCache.delete(firstKey);
  }
  cutoutCache.set(key, cropped);
  return cropped;
}

let shadeBuffer = null;

/**
 * Draws a single jewelry cutout cleanly onto canvas with rotated transform, contact drop shadow,
 * and optional cylindrical edge wrap shading strictly clipped to opaque jewelry pixels.
 */
export function drawFittedPiece(ctx, cutoutCanvas, placement, type) {
  if (!cutoutCanvas || !placement) return;
  const aspect = cutoutCanvas.height / Math.max(1, cutoutCanvas.width);
  const drawW = Math.max(8, placement.width);
  const drawH = drawW * aspect;
  const anchorY = Number.isFinite(placement.anchorYRatio) ? placement.anchorYRatio : 0.5;

  let sourceToDraw = cutoutCanvas;

  if (type === 'ring' || type === 'bracelet') {
    if (!shadeBuffer) shadeBuffer = document.createElement('canvas');
    shadeBuffer.width = cutoutCanvas.width;
    shadeBuffer.height = cutoutCanvas.height;
    const sCtx = shadeBuffer.getContext('2d');
    sCtx.clearRect(0, 0, shadeBuffer.width, shadeBuffer.height);
    sCtx.globalCompositeOperation = 'source-over';
    sCtx.drawImage(cutoutCanvas, 0, 0);
    sCtx.globalCompositeOperation = 'source-atop';
    const shadeGrad = sCtx.createLinearGradient(0, 0, shadeBuffer.width, 0);
    shadeGrad.addColorStop(0, 'rgba(18, 12, 8, 0.3)');
    shadeGrad.addColorStop(0.16, 'rgba(18, 12, 8, 0)');
    shadeGrad.addColorStop(0.84, 'rgba(18, 12, 8, 0)');
    shadeGrad.addColorStop(1, 'rgba(18, 12, 8, 0.3)');
    sCtx.fillStyle = shadeGrad;
    sCtx.fillRect(0, 0, shadeBuffer.width, shadeBuffer.height);
    sourceToDraw = shadeBuffer;
  }

  ctx.save();
  ctx.translate(placement.x, placement.y);
  ctx.rotate(placement.rotation || 0);
  if (placement.flipX) ctx.scale(-1, 1);

  ctx.shadowColor = 'rgba(20, 14, 10, 0.38)';
  ctx.shadowBlur = Math.max(3, drawW * 0.085);
  ctx.shadowOffsetX = placement.flipX ? -drawW * 0.02 : drawW * 0.02;
  ctx.shadowOffsetY = drawW * 0.045;

  ctx.drawImage(sourceToDraw, -drawW / 2, -drawH * anchorY, drawW, drawH);
  ctx.restore();
}

export {
  computeEarringPlacements,
  computeNecklacePlacement,
  computeRingPlacement,
  computeBraceletPlacement,
};
