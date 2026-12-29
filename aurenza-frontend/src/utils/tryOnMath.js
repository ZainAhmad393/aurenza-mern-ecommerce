// Pure mathematical geometry helpers for anatomical Virtual Try-On fitting
// Decoupled from DOM & MediaPipe WASM so unit tests can run deterministically in Node.

export const FINGER_LANDMARKS = {
  thumb: { mcp: 2, pip: 3, widthRatio: 0.34, label: 'Thumb', mcpLabel: '2 MCP', pipLabel: '3 IP' },
  index: { mcp: 5, pip: 6, widthRatio: 0.305, label: 'Index', mcpLabel: '5 MCP', pipLabel: '6 PIP' },
  middle: { mcp: 9, pip: 10, widthRatio: 0.315, label: 'Middle', mcpLabel: '9 MCP', pipLabel: '10 PIP' },
  ring: { mcp: 13, pip: 14, widthRatio: 0.30, label: 'Ring', mcpLabel: '13 MCP', pipLabel: '14 PIP' },
  pinky: { mcp: 17, pip: 18, widthRatio: 0.27, label: 'Pinky', mcpLabel: '17 MCP', pipLabel: '18 PIP' },
};

export const DEFAULT_RING_CONFIG = {
  anchorY: 0.5,
  widthMul: 1.0,
  rotationOffsetDeg: 0,
  seatT: 0.425,
};

export const DEFAULT_NECKLACE_CONFIG = {
  anchorY: 0.24,
  widthMul: 1.0,
};

export const PRODUCT_TRYON_CONFIGS = {
  // Paste tuned JSON per product slug/id here when ready, e.g.:
  // 'emerald-solitaire-ring': { anchorY: 0.65, widthMul: 1.0, rotationOffsetDeg: 0, seatT: 0.425 },
};

export function getProductTryOnConfig(product, typeOverride) {
  const type = String(typeOverride || product?.tryOnType || '').toLowerCase();
  const base = type === 'necklace' ? DEFAULT_NECKLACE_CONFIG : DEFAULT_RING_CONFIG;
  const matched =
    PRODUCT_TRYON_CONFIGS[product?.slug] ||
    PRODUCT_TRYON_CONFIGS[product?._id] ||
    PRODUCT_TRYON_CONFIGS[product?.id] ||
    null;
  return { ...base, ...(matched || {}), ...(product?.tryOnConfig || {}) };
}

export function dist2D(a, b) {
  return Math.hypot((b?.x || 0) - (a?.x || 0), (b?.y || 0) - (a?.y || 0));
}

export function ptToPx(pt, w, h) {
  return { x: (pt?.x || 0) * w, y: (pt?.y || 0) * h };
}

export function clampRotationRad(rad, maxAbsRad = Math.PI * 0.45) {
  if (!Number.isFinite(rad)) return 0;
  let r = rad;
  while (r > Math.PI) r -= Math.PI * 2;
  while (r < -Math.PI) r += Math.PI * 2;
  return Math.max(-maxAbsRad, Math.min(maxAbsRad, r));
}

/**
 * Exponential moving average landmark smoother for jitter-free real-time video AR tracking.
 */
export function smoothLandmarks(prev, next, alpha = 0.3) {
  if (!Array.isArray(next) || next.length === 0) return next;
  if (!Array.isArray(prev) || prev.length !== next.length) {
    return next.map((p) => ({ x: p.x, y: p.y, z: p.z || 0, ...(p.visibility != null ? { visibility: p.visibility } : {}) }));
  }
  const a = Math.max(0.05, Math.min(1, Number(alpha) || 0.3));
  const inv = 1 - a;
  return next.map((p, i) => ({
    x: prev[i].x * inv + p.x * a,
    y: prev[i].y * inv + p.y * a,
    z: (prev[i].z || 0) * inv + (p.z || 0) * a,
    ...(p.visibility != null ? { visibility: p.visibility } : {}),
  }));
}

/**
 * Velocity-adaptive landmark smoother: keeps hands/faces rock steady when still
 * while snapping responsively when moving or rotating quickly.
 */
export function smoothLandmarksAdaptive(prev, next, minAlpha = 0.18, maxAlpha = 0.65, speedScale = 18) {
  if (!Array.isArray(next) || next.length === 0) return next;
  if (!Array.isArray(prev) || prev.length !== next.length) {
    return smoothLandmarks(prev, next, maxAlpha);
  }
  let sumDisp = 0;
  for (let i = 0; i < next.length; i++) {
    sumDisp += Math.hypot(next[i].x - prev[i].x, next[i].y - prev[i].y);
  }
  const meanDisp = sumDisp / next.length;
  const t = Math.max(0, Math.min(1, meanDisp * speedScale));
  const alpha = minAlpha + (maxAlpha - minAlpha) * t;
  return smoothLandmarks(prev, next, alpha);
}

/**
 * Estimates palm vs back-of-hand orientation, hand roll, and foreshortening factor
 * from MediaPipe 21 hand landmarks.
 */
export function estimateHandOrientation(handLandmarks, { mirrored = false } = {}) {
  if (!Array.isArray(handLandmarks) || handLandmarks.length < 21) {
    return { facing: 'unknown', rollDeg: 0, foreshorten: 1, confidence: 0 };
  }
  const wrist = handLandmarks[0];
  const indexMcp = handLandmarks[5];
  const middleMcp = handLandmarks[9];
  const pinkyMcp = handLandmarks[17];

  const v1x = indexMcp.x - wrist.x;
  const v1y = indexMcp.y - wrist.y;
  const v2x = pinkyMcp.x - wrist.x;
  const v2y = pinkyMcp.y - wrist.y;
  const crossZ = v1x * v2y - v1y * v2x;
  const palmLen = Math.max(1e-4, Math.hypot(middleMcp.x - wrist.x, middleMcp.y - wrist.y));
  const knuckleLen = Math.max(1e-4, Math.hypot(pinkyMcp.x - indexMcp.x, pinkyMcp.y - indexMcp.y));
  const normCross = (mirrored ? -crossZ : crossZ) / (palmLen * knuckleLen);

  // Thumb relative position distinguishes left vs right when combined with cross product;
  // near-zero normCross indicates the hand is viewed edge-on.
  const absCross = Math.abs(normCross);
  let facing = 'back';
  if (absCross < 0.22) {
    facing = 'side';
  } else {
    const thumbX = handLandmarks[4]?.x ?? indexMcp.x;
    const isThumbRight = thumbX > pinkyMcp.x;
    const rawSign = isThumbRight ? -normCross : normCross;
    facing = rawSign > 0 ? 'palm' : 'back';
  }

  const ratio = knuckleLen / palmLen;
  // Healthy open palm ratio is roughly 0.55–0.90; lower indicates strong tilt away/side.
  const foreshorten = Math.max(0.75, Math.min(1.0, ratio / 0.58));
  const rollDeg = Math.round(((Math.atan2(middleMcp.y - wrist.y, middleMcp.x - wrist.x) + Math.PI / 2) * 180) / Math.PI);
  const confidence = Math.max(0.2, Math.min(1, 0.35 + absCross * 0.65));

  return { facing, rollDeg, foreshorten: Number(foreshorten.toFixed(3)), confidence: Number(confidence.toFixed(2)) };
}

/**
 * Compute anatomically calibrated earring placements (snug on earlobe contour, rotated by head roll,
 * with subtle head-yaw perspective scaling so turned faces look realistic).
 */
export function computeEarringPlacements(landmarks, w, h, options = {}) {
  if (!Array.isArray(landmarks) || landmarks.length < 460) return null;
  const { scale = 1, offsetX = 0, offsetY = 0, extraRotationDeg = 0, earSide = 'both' } = options;

  const leftEye = ptToPx(landmarks[33], w, h);
  const rightEye = ptToPx(landmarks[263], w, h);
  const noseTip = ptToPx(landmarks[1], w, h);
  const leftTragus = ptToPx(landmarks[234], w, h);
  const rightTragus = ptToPx(landmarks[454], w, h);
  const leftJawLobe = ptToPx(landmarks[132] || landmarks[177] || landmarks[234], w, h);
  const rightJawLobe = ptToPx(landmarks[361] || landmarks[401] || landmarks[454], w, h);

  const faceWidth = Math.max(24, dist2D(leftTragus, rightTragus));
  const roll = clampRotationRad(Math.atan2(rightEye.y - leftEye.y, rightEye.x - leftEye.x));
  const extraRad = (extraRotationDeg * Math.PI) / 180;

  const yawDenom = Math.max(1, rightTragus.x - leftTragus.x);
  const yawRatio = (noseTip.x - leftTragus.x) / yawDenom;
  const leftVisible = yawRatio > 0.22;
  const rightVisible = yawRatio < 0.78;

  // Subtle perspective narrowing when head turns slightly left/right
  const leftYawScale = Math.max(0.76, Math.min(1.06, 0.8 + (yawRatio - 0.22) * 0.65));
  const rightYawScale = Math.max(0.76, Math.min(1.06, 0.8 + (0.78 - yawRatio) * 0.65));

  const downX = -Math.sin(roll);
  const downY = Math.cos(roll);
  const outX = Math.cos(roll);
  const outY = Math.sin(roll);

  const baseWidth = faceWidth * 0.132 * scale;

  // Hug the lower tragus/earlobe contour closely so studs and drops do not float onto cheeks/neck
  const leftLobeX = leftTragus.x * 0.84 + leftJawLobe.x * 0.16 - outX * faceWidth * 0.014 + downX * faceWidth * 0.022;
  const leftLobeY = leftTragus.y * 0.84 + leftJawLobe.y * 0.16 - outY * faceWidth * 0.014 + downY * faceWidth * 0.022;

  const rightLobeX = rightTragus.x * 0.84 + rightJawLobe.x * 0.16 + outX * faceWidth * 0.014 + downX * faceWidth * 0.022;
  const rightLobeY = rightTragus.y * 0.84 + rightJawLobe.y * 0.16 + outY * faceWidth * 0.014 + downY * faceWidth * 0.022;

  const placements = [];
  if ((earSide === 'both' || earSide === 'left') && leftVisible) {
    placements.push({
      side: 'left',
      x: leftLobeX + offsetX,
      y: leftLobeY + offsetY,
      width: baseWidth * leftYawScale,
      rotation: roll + extraRad,
      anchorYRatio: 0.08,
      flipX: false,
    });
  }
  if ((earSide === 'both' || earSide === 'right') && rightVisible) {
    placements.push({
      side: 'right',
      x: rightLobeX + offsetX,
      y: rightLobeY + offsetY,
      width: baseWidth * rightYawScale,
      rotation: roll + extraRad,
      anchorYRatio: 0.08,
      flipX: true,
    });
  }

  return { faceWidth, roll, yawRatio: Number(yawRatio.toFixed(3)), placements };
}

/**
 * Compute collarbone/necklace placement anchored primarily to Pose 11 & 12 shoulders
 * with normalized offsetX/offsetY (fraction of shoulderDist or faceWidth) and per-product config.
 */
export function computeNecklacePlacement(landmarks, w, h, options = {}) {
  if (!Array.isArray(landmarks) || landmarks.length < 460) return null;
  const {
    scale = 1,
    offsetX = 0,
    offsetY = 0,
    extraRotationDeg = 0,
    poseLandmarks = null,
    config = null,
  } = options;

  const cfg = { ...DEFAULT_NECKLACE_CONFIG, ...(config || {}) };
  const anchorY = Number.isFinite(options.anchorY) ? options.anchorY : cfg.anchorY;
  const widthMul = Number.isFinite(options.widthMul) ? options.widthMul : cfg.widthMul;

  const leftEye = ptToPx(landmarks[33], w, h);
  const rightEye = ptToPx(landmarks[263], w, h);
  const leftTragus = ptToPx(landmarks[234], w, h);
  const rightTragus = ptToPx(landmarks[454], w, h);
  const chin = ptToPx(landmarks[152], w, h);

  const faceWidth = Math.max(24, dist2D(leftTragus, rightTragus));
  const roll = clampRotationRad(Math.atan2(rightEye.y - leftEye.y, rightEye.x - leftEye.x));
  const extraRad = (extraRotationDeg * Math.PI) / 180;

  if (
    Array.isArray(poseLandmarks) &&
    poseLandmarks[11] &&
    poseLandmarks[12] &&
    (poseLandmarks[11].visibility ?? 1) > 0.35 &&
    (poseLandmarks[12].visibility ?? 1) > 0.35
  ) {
    const raw11 = ptToPx(poseLandmarks[11], w, h);
    const raw12 = ptToPx(poseLandmarks[12], w, h);
    const leftShoulder = raw11.x <= raw12.x ? raw11 : raw12;
    const rightShoulder = raw11.x <= raw12.x ? raw12 : raw11;
    const shoulderDist = dist2D(leftShoulder, rightShoulder);

    if (shoulderDist > 24) {
      const midShoulderX = (leftShoulder.x + rightShoulder.x) * 0.5;
      const midShoulderY = (leftShoulder.y + rightShoulder.y) * 0.5;
      const shoulderAngle = clampRotationRad(
        Math.atan2(rightShoulder.y - leftShoulder.y, rightShoulder.x - leftShoulder.x)
      );

      const neckBaseY = midShoulderY - shoulderDist * 0.16;
      const baseX = (chin.x + midShoulderX) * 0.5;
      const baseY = neckBaseY + (chin.y - neckBaseY) * 0.10;
      const finalX = baseX + offsetX * shoulderDist;
      const finalY = baseY + offsetY * shoulderDist;

      return {
        mode: 'pose',
        usesPose: true,
        refSpan: shoulderDist,
        faceWidth,
        shoulderDist,
        roll: shoulderAngle,
        x: finalX,
        y: finalY,
        width: Math.min(shoulderDist * 0.48, faceWidth * 1.36) * widthMul * scale,
        collarCurveDepth: shoulderDist * 0.03,
        rotation: shoulderAngle + extraRad,
        anchorYRatio: anchorY,
        debug: {
          chin,
          pose11: raw11,
          pose12: raw12,
          anchor: { x: finalX, y: finalY },
        },
      };
    }
  }

  const downX = -Math.sin(roll);
  const downY = Math.cos(roll);
  const drop = faceWidth * 0.50;
  const finalX = chin.x + downX * drop + offsetX * faceWidth;
  const finalY = chin.y + downY * drop + offsetY * faceWidth;

  return {
    mode: 'fallback',
    usesPose: false,
    refSpan: faceWidth,
    faceWidth,
    roll,
    x: finalX,
    y: finalY,
    width: faceWidth * 1.34 * widthMul * scale,
    collarCurveDepth: faceWidth * 0.05,
    rotation: roll + extraRad,
    anchorYRatio: anchorY,
    debug: {
      chin,
      pose11: null,
      pose12: null,
      anchor: { x: finalX, y: finalY },
    },
  };
}

/**
 * Smoothly blends necklace placement over ~300ms when transitioning between Pose-anchored
 * and face-only fallback modes so there is no sudden jump.
 */
export function smoothNecklaceTransition(trackerState, nextPlacement, nowMs, durationMs = 300) {
  if (!nextPlacement) {
    return { placement: null, state: null };
  }
  if (!trackerState || !trackerState.lastPlacement) {
    return {
      placement: nextPlacement,
      state: {
        lastMode: nextPlacement.mode,
        lastPlacement: nextPlacement,
        transition: null,
      },
    };
  }

  let transition = trackerState.transition;
  if (nextPlacement.mode !== trackerState.lastMode) {
    transition = {
      from: trackerState.lastPlacement,
      startMs: Number.isFinite(nowMs) ? nowMs : 0,
      durationMs: Math.max(1, durationMs),
    };
  }

  if (!transition) {
    return {
      placement: nextPlacement,
      state: {
        lastMode: nextPlacement.mode,
        lastPlacement: nextPlacement,
        transition: null,
      },
    };
  }

  const elapsed = Math.max(0, (Number.isFinite(nowMs) ? nowMs : 0) - transition.startMs);
  const rawT = Math.min(1, elapsed / transition.durationMs);
  if (rawT >= 1) {
    return {
      placement: nextPlacement,
      state: {
        lastMode: nextPlacement.mode,
        lastPlacement: nextPlacement,
        transition: null,
      },
    };
  }

  // Smoothstep ease over ~300ms
  const t = rawT * rawT * (3 - 2 * rawT);
  const from = transition.from;
  const lerpVal = (a, b) => a + (b - a) * t;
  const blended = {
    ...nextPlacement,
    x: lerpVal(from.x, nextPlacement.x),
    y: lerpVal(from.y, nextPlacement.y),
    width: lerpVal(from.width, nextPlacement.width),
    collarCurveDepth: lerpVal(from.collarCurveDepth || 0, nextPlacement.collarCurveDepth || 0),
    rotation: lerpVal(from.rotation || 0, nextPlacement.rotation || 0),
    anchorYRatio: lerpVal(from.anchorYRatio ?? 0.24, nextPlacement.anchorYRatio ?? 0.24),
    debug: nextPlacement.debug
      ? {
          ...nextPlacement.debug,
          anchor: {
            x: lerpVal(from.x, nextPlacement.x),
            y: lerpVal(from.y, nextPlacement.y),
          },
        }
      : undefined,
  };

  return {
    placement: blended,
    state: {
      lastMode: nextPlacement.mode,
      lastPlacement: blended,
      transition,
    },
  };
}

/**
 * Compute proximal phalanx ring placement matching FINGER THICKNESS:
 * baseFingerWidth = clamp(segmentLength * 0.50, knuckleSpan * 0.20, knuckleSpan * 0.32),
 * reading seatT, anchorY, widthMul, and rotationOffsetDeg from per-product config.
 */
export function computeRingPlacement(handLandmarks, w, h, fingerKey = 'ring', options = {}) {
  if (!Array.isArray(handLandmarks) || handLandmarks.length < 21) return null;
  const {
    scale = 1,
    offsetX = 0,
    offsetY = 0,
    extraRotationDeg = 0,
    measuredSpanPx = 0,
    measuredCenterOffsetPx = 0,
    config = null,
  } = options;
  const spec = FINGER_LANDMARKS[fingerKey] || FINGER_LANDMARKS.ring;
  const cfg = { ...DEFAULT_RING_CONFIG, ...(config || {}) };

  const seatT = Number.isFinite(options.seatT) ? options.seatT : cfg.seatT;
  const anchorY = Number.isFinite(options.anchorY) ? options.anchorY : cfg.anchorY;
  const widthMul = Number.isFinite(options.widthMul) ? options.widthMul : cfg.widthMul;
  const configRotDeg = Number.isFinite(options.rotationOffsetDeg)
    ? options.rotationOffsetDeg
    : cfg.rotationOffsetDeg;

  const indexMcp = ptToPx(handLandmarks[5], w, h);
  const pinkyMcp = ptToPx(handLandmarks[17], w, h);
  const rawKnuckleSpan = dist2D(indexMcp, pinkyMcp);

  const mcpRaw = handLandmarks[spec.mcp];
  const pipRaw = handLandmarks[spec.pip];
  const mcp = ptToPx(mcpRaw, w, h);
  const pip = ptToPx(pipRaw, w, h);

  const t = Math.max(0, Math.min(1, seatT));
  const rawSeatX = mcp.x + (pip.x - mcp.x) * t;
  const rawSeatY = mcp.y + (pip.y - mcp.y) * t;

  const fingerAngle = Math.atan2(pip.y - mcp.y, pip.x - mcp.x);
  const rotation = fingerAngle + Math.PI / 2 + ((extraRotationDeg + configRotDeg) * Math.PI) / 180;

  const perpX = Math.cos(fingerAngle + Math.PI / 2);
  const perpY = Math.sin(fingerAngle + Math.PI / 2);
  const seatX = rawSeatX + perpX * measuredCenterOffsetPx;
  const seatY = rawSeatY + perpY * measuredCenterOffsetPx;

  const segmentLength = Math.max(8, dist2D(mcp, pip));
  const knuckleReliable = Boolean(
    handLandmarks[5] &&
      handLandmarks[17] &&
      Number.isFinite(rawKnuckleSpan) &&
      rawKnuckleSpan >= 18 &&
      rawKnuckleSpan >= segmentLength * 0.4
  );
  const knuckleSpan = knuckleReliable ? rawKnuckleSpan : segmentLength / 0.66;
  const specRatio = Number.isFinite(spec.widthRatio) ? spec.widthRatio : 0.30;
  const anatomicalWidth = knuckleReliable ? rawKnuckleSpan * specRatio : segmentLength * 0.45;

  // Apply canvas-measured skin edge span when available, clamped to [1.0x, 1.48x] of the anatomical
  // estimate so natural cylindrical skin shading can never shrink a ring narrower than the finger
  // while background noise cannot blow up the ring size.
  const hasMeasuredSpan = Number.isFinite(measuredSpanPx) && measuredSpanPx > 8;
  const clampedMeasured = hasMeasuredSpan
    ? Math.max(anatomicalWidth, Math.min(anatomicalWidth * 1.48, measuredSpanPx))
    : anatomicalWidth;
  const baseFingerWidth = hasMeasuredSpan
    ? anatomicalWidth * 0.25 + clampedMeasured * 0.75
    : anatomicalWidth;

  const avgZ = ((mcpRaw?.z || 0) + (pipRaw?.z || 0)) * 0.5;
  const depthScale = Math.max(0.8, Math.min(1.35, 1 - avgZ * 1.4));
  const orientation = estimateHandOrientation(handLandmarks);
  const ringWidth = baseFingerWidth * widthMul * depthScale * scale;
  const finalX = seatX + offsetX;
  const finalY = seatY + offsetY;

  return {
    fingerKey,
    fingerLabel: spec.label || fingerKey,
    mcpIndex: spec.mcp,
    pipIndex: spec.pip,
    mcpLabel: spec.mcpLabel || `${spec.mcp} MCP`,
    pipLabel: spec.pipLabel || `${spec.pip} PIP`,
    knuckleSpan,
    fingerAngle,
    fingerWidthPx: baseFingerWidth * widthMul * scale,
    measuredSpanUsed: hasMeasuredSpan ? Number(clampedMeasured.toFixed(2)) : null,
    orientation,
    x: finalX,
    y: finalY,
    width: ringWidth,
    rotation,
    anchorYRatio: anchorY,
    debug: {
      p5: indexMcp,
      p17: pinkyMcp,
      pMcp: mcp,
      pPip: pip,
      p13: mcp,
      p14: pip,
      ring13: ptToPx(handLandmarks[13], w, h),
      ring14: ptToPx(handLandmarks[14], w, h),
      mcpLabel: spec.mcpLabel || `${spec.mcp} MCP`,
      pipLabel: spec.pipLabel || `${spec.pip} PIP`,
      segmentLength,
      depthScale,
      anatomicalWidth,
      measuredSpanPx: hasMeasuredSpan ? Number(measuredSpanPx.toFixed(2)) : null,
      baseWidth: baseFingerWidth,
      knuckleReliable,
      orientation,
      seat: { x: seatX, y: seatY },
      anchor: { x: finalX, y: finalY },
    },
  };
}

/**
 * Compute wrist cuff/bracelet placement aligned perpendicular to the forearm axis
 */
export function computeBraceletPlacement(handLandmarks, w, h, options = {}) {
  if (!Array.isArray(handLandmarks) || handLandmarks.length < 21) return null;
  const { scale = 1, offsetX = 0, offsetY = 0, extraRotationDeg = 0, measuredSpanPx = 0, measuredCenterOffsetPx = 0 } = options;

  const wrist = ptToPx(handLandmarks[0], w, h);
  const indexMcp = ptToPx(handLandmarks[5], w, h);
  const middleMcp = ptToPx(handLandmarks[9], w, h);
  const pinkyMcp = ptToPx(handLandmarks[17], w, h);
  const knuckleSpan = Math.max(18, dist2D(indexMcp, pinkyMcp));

  const dx = middleMcp.x - wrist.x;
  const dy = middleMcp.y - wrist.y;
  const len = Math.max(1, Math.hypot(dx, dy));
  const ux = dx / len;
  const uy = dy / len;

  // Slide ~60% of knuckleSpan back along bare forearm onto narrow wrist bone
  const axisAngle = Math.atan2(dy, dx);
  const perpX = -uy;
  const perpY = ux;
  const wristSeatX = wrist.x - ux * knuckleSpan * 0.60 + perpX * measuredCenterOffsetPx;
  const wristSeatY = wrist.y - uy * knuckleSpan * 0.60 + perpY * measuredCenterOffsetPx;

  const rotation = axisAngle + Math.PI / 2 + (extraRotationDeg * Math.PI) / 180;
  const baseWristWidth = measuredSpanPx > 8 ? measuredSpanPx : knuckleSpan * 0.96;
  const wristWidthPx = baseWristWidth * scale;

  return {
    knuckleSpan,
    axisAngle,
    wristWidthPx,
    x: wristSeatX + offsetX,
    y: wristSeatY + offsetY,
    width: wristWidthPx * 0.98,
    rotation,
    anchorYRatio: 0.5,
  };
}

/**
 * Fallback normalized landmarks for Studio Portrait and calibrated Studio Hand & Wrist pose (tryon-hand-pose.jpg)
 */
export function getStudioFallbackLandmarks(presetId) {
  if (presetId === 'studio-hand') {
    // Matches tryon-hand-pose.jpg: wrist top-right, thumb on right, pinky on left
    const lm = Array.from({ length: 21 }, () => ({ x: 0.5, y: 0.5 }));
    lm[0] = { x: 0.62, y: 0.38 }; // wrist crease
    lm[1] = { x: 0.63, y: 0.46 }; // thumb CMC
    lm[2] = { x: 0.64, y: 0.54 }; // thumb MCP
    lm[3] = { x: 0.62, y: 0.63 }; // thumb IP
    lm[4] = { x: 0.59, y: 0.70 }; // thumb TIP
    lm[5] = { x: 0.55, y: 0.59 }; // index MCP (right side near thumb)
    lm[6] = { x: 0.47, y: 0.70 }; // index PIP
    lm[9] = { x: 0.48, y: 0.55 }; // middle MCP
    lm[10] = { x: 0.40, y: 0.67 }; // middle PIP
    lm[13] = { x: 0.41, y: 0.52 }; // ring MCP (4th finger)
    lm[14] = { x: 0.33, y: 0.63 }; // ring PIP
    lm[17] = { x: 0.35, y: 0.49 }; // pinky MCP (far left)
    lm[18] = { x: 0.27, y: 0.59 }; // pinky PIP
    return { type: 'hand', landmarks: lm };
  }

  const lm = Array.from({ length: 468 }, () => ({ x: 0.5, y: 0.5 }));
  lm[1] = { x: 0.50, y: 0.46 };
  lm[33] = { x: 0.42, y: 0.37 };
  lm[263] = { x: 0.58, y: 0.37 };
  lm[234] = { x: 0.33, y: 0.43 };
  lm[454] = { x: 0.67, y: 0.43 };
  lm[132] = { x: 0.34, y: 0.49 };
  lm[361] = { x: 0.66, y: 0.49 };
  lm[177] = { x: 0.35, y: 0.51 };
  lm[401] = { x: 0.65, y: 0.51 };
  lm[152] = { x: 0.50, y: 0.59 };
  return { type: 'face', landmarks: lm };
}

export function colorDistanceSq(r1, g1, b1, r2, g2, b2) {
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  return dr * dr + dg * dg + db * db;
}

/**
 * Fast sRGB -> CIE L*a*b* conversion for perceptual luminance-vs-chroma fabric segmentation
 */
export function rgbToLab(r, g, b) {
  let rn = r / 255;
  let gn = g / 255;
  let bn = b / 255;
  rn = rn > 0.04045 ? ((rn + 0.055) / 1.055) ** 2.4 : rn / 12.92;
  gn = gn > 0.04045 ? ((gn + 0.055) / 1.055) ** 2.4 : gn / 12.92;
  bn = bn > 0.04045 ? ((bn + 0.055) / 1.055) ** 2.4 : bn / 12.92;

  const x = (rn * 0.4124 + gn * 0.3576 + bn * 0.1805) / 0.95047;
  const y = rn * 0.2126 + gn * 0.7152 + bn * 0.0722;
  const z = (rn * 0.0193 + gn * 0.1192 + bn * 0.9505) / 1.08883;

  const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const fx = f(x);
  const fy = f(y);
  const fz = f(z);

  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}

/**
 * Perceptual Lab squared distance weighting chroma higher than lightness so shaded satin/silk folds cluster cleanly
 */
export function labChromaWeightedDistSq(l1, a1, b1, l2, a2, b2, lWeight = 0.52, cWeight = 1.32) {
  const dl = (l1 - l2) * lWeight;
  const da = (a1 - a2) * cWeight;
  const db = (b1 - b2) * cWeight;
  return dl * dl + da * da + db * db;
}

export function isBorderBackgroundPixel(r, g, b, bgR, bgG, bgB, tolerance = 46) {
  return colorDistanceSq(r, g, b, bgR, bgG, bgB) <= tolerance * tolerance;
}
