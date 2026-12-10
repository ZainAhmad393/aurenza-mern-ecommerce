// Aurenza Virtual Try-On Engine
// Supports static IMAGE detection + real-time VIDEO AR tracking (FaceLandmarker + HandLandmarker),
// automatic solid-background cutout & feathering, tight bounding crop,
// cylindrical finger/wrist perspective wrapping, and catenary collarbone necklace draping.
import { FilesetResolver, FaceLandmarker, HandLandmarker } from '@mediapipe/tasks-vision';
import {
  computeEarringPlacements,
  computeNecklacePlacement,
  computeRingPlacement,
  computeBraceletPlacement,
  getStudioFallbackLandmarks,
  smoothLandmarks,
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

let videoFaceLandmarker = null;
let videoHandLandmarker = null;
let videoInitPromise = null;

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

export const initTryOnVideoModels = async () => {
  if (videoFaceLandmarker && videoHandLandmarker) {
    return { ready: true, fallbackOnly: false };
  }
  if (videoInitPromise) return videoInitPromise;

  videoInitPromise = (async () => {
    try {
      const filesetResolver = await FilesetResolver.forVisionTasks(WASM_URL);
      const [faceResult, handResult] = await Promise.allSettled([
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
      ]);

      if (faceResult.status === 'fulfilled') videoFaceLandmarker = faceResult.value;
      if (handResult.status === 'fulfilled') videoHandLandmarker = handResult.value;

      return {
        ready: Boolean(videoFaceLandmarker || videoHandLandmarker),
        fallbackOnly: !videoFaceLandmarker && !videoHandLandmarker,
      };
    } catch (err) {
      console.warn('[AURENZA Try-On] Video AR models unavailable.', err);
      return { ready: false, fallbackOnly: true };
    }
  })();

  return videoInitPromise;
};

export const detectVideoLandmarks = (videoElement, timestampMs, { needFace = true, needHand = true } = {}) => {
  const out = { face: null, hand: null };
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
  return out;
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

  const cornerIdx = [
    0,
    (w - 1) * 4,
    (h - 1) * w * 4,
    ((h - 1) * w + (w - 1)) * 4,
  ];
  const transparentCorners = cornerIdx.filter((idx) => data[idx + 3] < 220).length;

  if (removeBg && transparentCorners < 2) {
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
    const softSq = (tolerance + 22) * (tolerance + 22);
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

    if (clearInteriorHoles && bgR > 220 && bgG > 220 && bgB > 220) {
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
        if (component.length >= 60) {
          for (const px of component) isBg[px] = 1;
        }
      }
    }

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
          const dist = colorDistanceSq(data[idx], data[idx + 1], data[idx + 2], bgR, bgG, bgB);
          if (dist <= softSq) {
            const ratio = Math.min(1, Math.max(0.22, (Math.sqrt(dist) - tolerance * 0.55) / 28));
            data[idx + 3] = Math.round(data[idx + 3] * ratio);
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

  if (cutoutCache.size > 28) {
    const firstKey = cutoutCache.keys().next().value;
    cutoutCache.delete(firstKey);
  }
  cutoutCache.set(key, cropped);
  return cropped;
}

let shadeBuffer = null;

function buildCylindricalShadedCutout(cutoutCanvas, edgeDarkness = 0.42) {
  if (!shadeBuffer) shadeBuffer = document.createElement('canvas');
  shadeBuffer.width = cutoutCanvas.width;
  shadeBuffer.height = cutoutCanvas.height;
  const sCtx = shadeBuffer.getContext('2d');
  sCtx.clearRect(0, 0, shadeBuffer.width, shadeBuffer.height);
  sCtx.globalCompositeOperation = 'source-over';
  sCtx.drawImage(cutoutCanvas, 0, 0);

  // Darken outer limb edges & softly tint warm skin-ambient reflection at the wrap horizon
  sCtx.globalCompositeOperation = 'source-atop';
  const shadeGrad = sCtx.createLinearGradient(0, 0, shadeBuffer.width, 0);
  shadeGrad.addColorStop(0, `rgba(22, 13, 8, ${edgeDarkness})`);
  shadeGrad.addColorStop(0.18, 'rgba(22, 13, 8, 0.08)');
  shadeGrad.addColorStop(0.5, 'rgba(255, 248, 232, 0.08)');
  shadeGrad.addColorStop(0.82, 'rgba(22, 13, 8, 0.08)');
  shadeGrad.addColorStop(1, `rgba(22, 13, 8, ${edgeDarkness})`);
  sCtx.fillStyle = shadeGrad;
  sCtx.fillRect(0, 0, shadeBuffer.width, shadeBuffer.height);
  return shadeBuffer;
}

/**
 * Renders cylindrical perspective slices so rings & bracelets physically curve backward around the skin cylinder
 * rather than floating flat like a sticker on top.
 */
function drawCylindricalWrapped(ctx, source, drawW, drawH, anchorY, curvatureStrength = 0.14) {
  const STRIPS = 18;
  const maxTheta = Math.PI * 0.44;
  const normMaxSin = Math.sin(maxTheta);
  const srcW = source.width;
  const srcH = source.height;
  const topY = -drawH * anchorY;

  // Soft direct skin-contact shadow directly underneath the ring/cuff band
  ctx.save();
  ctx.filter = `blur(${Math.max(1.5, Math.round(drawW * 0.045))}px)`;
  ctx.fillStyle = 'rgba(24, 14, 9, 0.34)';
  ctx.beginPath();
  ctx.ellipse(0, topY + drawH * 0.56, drawW * 0.47, Math.max(2, drawH * 0.19), 0, 0, Math.PI * 2);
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
    const sliceDstW = Math.max(0.8, x1 - x0 + 0.6);

    const thetaM = um * maxTheta;
    // Bend shoulders softly toward proximal base so band hugs cylinder around left/right limb
    const bendY = (1 - Math.cos(thetaM)) * drawH * curvatureStrength;
    // Gently shrink vertical thickness slightly at cylinder limb for natural 3D foreshortening
    const limbScaleY = 1 - (1 - Math.cos(thetaM)) * 0.12;
    const sliceDstH = drawH * limbScaleY;
    const dstY = topY + bendY + (drawH - sliceDstH) * 0.5;

    // Fade slightly at very outer limb edges so metal merges around the skin contour
    const absU = Math.abs(um);
    const edgeAlpha = absU > 0.78 ? Math.max(0.62, 1 - (absU - 0.78) * 1.65) : 1;

    ctx.save();
    ctx.globalAlpha = edgeAlpha;
    const sx = Math.floor(t0 * srcW);
    const sw = Math.max(1, Math.ceil((t1 - t0) * srcW));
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

  // Softly fade the upper 20% of tall pendant chains in a single destination-in pass so the medallion stays 100% crisp
  nCtx.globalCompositeOperation = 'destination-in';
  const maskGrad = nCtx.createLinearGradient(0, 0, 0, necklaceMaskBuffer.height);
  maskGrad.addColorStop(0, 'rgba(0,0,0,0)');
  maskGrad.addColorStop(0.12, 'rgba(0,0,0,0.65)');
  maskGrad.addColorStop(0.22, 'rgba(0,0,0,1)');
  maskGrad.addColorStop(1, 'rgba(0,0,0,1)');
  nCtx.fillStyle = maskGrad;
  nCtx.fillRect(0, 0, necklaceMaskBuffer.width, necklaceMaskBuffer.height);
  return necklaceMaskBuffer;
}

/**
 * Renders necklaces with natural collarbone U-curve strip warping and directional chest contact shadow.
 */
function drawNecklaceDraped(ctx, source, drawW, drawH, anchorY, curveDepth = 12) {
  const STRIPS = 20;
  const srcW = source.width;
  const srcH = source.height;
  const topY = -drawH * anchorY;

  ctx.save();
  ctx.shadowColor = 'rgba(22, 13, 9, 0.30)';
  ctx.shadowBlur = Math.max(3, drawW * 0.055);
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = Math.max(2, drawW * 0.025);

  for (let i = 0; i < STRIPS; i++) {
    const t0 = i / STRIPS;
    const t1 = (i + 1) / STRIPS;
    const tm = (t0 + t1) * 0.5;
    const um = (tm - 0.5) * 2;

    const dstX = (t0 - 0.5) * drawW;
    const dstW = (t1 - t0) * drawW + 0.6;
    const drapeOffset = (1 - um * um) * curveDepth - curveDepth * 0.35;
    const absU = Math.abs(um);
    const edgeAlpha = absU > 0.84 ? Math.max(0.68, 1 - (absU - 0.84) * 1.8) : 1;

    ctx.save();
    ctx.globalAlpha = edgeAlpha;
    const sx = Math.floor(t0 * srcW);
    const sw = Math.max(1, Math.ceil((t1 - t0) * srcW));
    ctx.drawImage(source, sx, 0, sw, srcH, dstX, topY + drapeOffset, dstW, drawH);
    ctx.restore();
  }
  ctx.restore();
}

/**
 * Draws a single jewelry cutout cleanly onto canvas with anatomical geometry, shadow, and perspective wrapping.
 */
export function drawFittedPiece(ctx, cutoutCanvas, placement, type) {
  if (!cutoutCanvas || !placement) return;
  const aspect = cutoutCanvas.height / Math.max(1, cutoutCanvas.width);
  let drawW = Math.max(8, placement.width);
  let drawH = drawW * aspect;
  let anchorY = Number.isFinite(placement.anchorYRatio) ? placement.anchorYRatio : 0.5;

  ctx.save();
  ctx.translate(placement.x, placement.y);
  ctx.rotate(placement.rotation || 0);
  if (placement.flipX) ctx.scale(-1, 1);

  if (type === 'ring') {
    const shaded = buildCylindricalShadedCutout(cutoutCanvas, 0.46);
    drawCylindricalWrapped(ctx, shaded, drawW, drawH, anchorY, 0.16);
  } else if (type === 'bracelet') {
    const shaded = buildCylindricalShadedCutout(cutoutCanvas, 0.44);
    drawCylindricalWrapped(ctx, shaded, drawW * 0.94, drawH * 0.94, anchorY, 0.11);
  } else if (type === 'necklace') {
    // Tall drop pendants (aspect > 1.05) get slightly narrower chain stance & upper-chain neck wrap fade so medallion sits visibly on collarbone/chest
    const isTallPendant = aspect > 1.02;
    if (isTallPendant) {
      drawW = drawW * 0.64;
      drawH = drawW * aspect;
      anchorY = 0.25;
    }
    const neckSource = isTallPendant ? buildTallChainNeckWrap(cutoutCanvas) : cutoutCanvas;
    drawNecklaceDraped(ctx, neckSource, drawW, drawH, anchorY, placement.collarCurveDepth || drawH * 0.06);
  } else {
    ctx.shadowColor = 'rgba(20, 14, 10, 0.36)';
    ctx.shadowBlur = Math.max(3, drawW * 0.085);
    ctx.shadowOffsetX = placement.flipX ? -drawW * 0.02 : drawW * 0.02;
    ctx.shadowOffsetY = drawW * 0.045;
    ctx.drawImage(cutoutCanvas, -drawW / 2, -drawH * anchorY, drawW, drawH);
  }

  ctx.restore();
}

export {
  computeEarringPlacements,
  computeNecklacePlacement,
  computeRingPlacement,
  computeBraceletPlacement,
  smoothLandmarks,
};
