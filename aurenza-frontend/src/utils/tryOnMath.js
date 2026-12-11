// Pure mathematical geometry helpers for anatomical Virtual Try-On fitting
// Decoupled from DOM & MediaPipe WASM so unit tests can run deterministically in Node.

export const FINGER_LANDMARKS = {
  index: { mcp: 5, pip: 6, widthRatio: 0.305 },
  middle: { mcp: 9, pip: 10, widthRatio: 0.315 },
  ring: { mcp: 13, pip: 14, widthRatio: 0.305 },
  pinky: { mcp: 17, pip: 18, widthRatio: 0.270 },
};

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
    return next.map((p) => ({ x: p.x, y: p.y, z: p.z || 0 }));
  }
  const a = Math.max(0.05, Math.min(1, Number(alpha) || 0.3));
  const inv = 1 - a;
  return next.map((p, i) => ({
    x: prev[i].x * inv + p.x * a,
    y: prev[i].y * inv + p.y * a,
    z: (prev[i].z || 0) * inv + (p.z || 0) * a,
  }));
}

/**
 * Compute anatomically calibrated earring placements (earlobe below cheek/tragus, rotated by head roll)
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

  const downX = -Math.sin(roll);
  const downY = Math.cos(roll);
  const outX = Math.cos(roll);
  const outY = Math.sin(roll);

  const pieceWidth = faceWidth * 0.155 * scale;

  // Keep lateral anchor tight on the outer tragus/earlobe contour rather than pulling inward toward the jaw
  const leftLobeX = leftTragus.x * 0.76 + leftJawLobe.x * 0.24 - outX * faceWidth * 0.032 + downX * faceWidth * 0.048;
  const leftLobeY = leftTragus.y * 0.76 + leftJawLobe.y * 0.24 - outY * faceWidth * 0.032 + downY * faceWidth * 0.048;

  const rightLobeX = rightTragus.x * 0.76 + rightJawLobe.x * 0.24 + outX * faceWidth * 0.032 + downX * faceWidth * 0.048;
  const rightLobeY = rightTragus.y * 0.76 + rightJawLobe.y * 0.24 + outY * faceWidth * 0.032 + downY * faceWidth * 0.048;

  const placements = [];
  if ((earSide === 'both' || earSide === 'left') && leftVisible) {
    placements.push({
      side: 'left',
      x: leftLobeX + offsetX,
      y: leftLobeY + offsetY,
      width: pieceWidth,
      rotation: roll + extraRad,
      anchorYRatio: 0.10,
      flipX: false,
    });
  }
  if ((earSide === 'both' || earSide === 'right') && rightVisible) {
    placements.push({
      side: 'right',
      x: rightLobeX + offsetX,
      y: rightLobeY + offsetY,
      width: pieceWidth,
      rotation: roll + extraRad,
      anchorYRatio: 0.10,
      flipX: true,
    });
  }

  return { faceWidth, roll, placements };
}

/**
 * Compute collarbone/necklace placement using FaceMesh 152 (chin) + Pose 11 & 12 (shoulders)
 * when available, falling back cleanly to FaceMesh tragus/chin proportions on tight portraits.
 */
export function computeNecklacePlacement(landmarks, w, h, options = {}) {
  if (!Array.isArray(landmarks) || landmarks.length < 460) return null;
  const { scale = 1, offsetX = 0, offsetY = 0, extraRotationDeg = 0, poseLandmarks = null } = options;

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
    const rawA = ptToPx(poseLandmarks[11], w, h);
    const rawB = ptToPx(poseLandmarks[12], w, h);
    const leftShoulder = rawA.x <= rawB.x ? rawA : rawB;
    const rightShoulder = rawA.x <= rawB.x ? rawB : rawA;
    const shoulderDist = dist2D(leftShoulder, rightShoulder);

    if (shoulderDist > 24) {
      const midShoulderX = (leftShoulder.x + rightShoulder.x) * 0.5;
      const midShoulderY = (leftShoulder.y + rightShoulder.y) * 0.5;
      const shoulderAngle = clampRotationRad(
        Math.atan2(rightShoulder.y - leftShoulder.y, rightShoulder.x - leftShoulder.x)
      );

      return {
        faceWidth,
        shoulderDist,
        roll: shoulderAngle,
        x: (chin.x + midShoulderX) * 0.5 + offsetX,
        y: chin.y + (midShoulderY - chin.y) * 0.42 + offsetY,
        width: Math.min(shoulderDist * 0.48, faceWidth * 1.36) * scale,
        collarCurveDepth: shoulderDist * 0.03,
        rotation: shoulderAngle + extraRad,
        anchorYRatio: 0.24,
      };
    }
  }

  const downX = -Math.sin(roll);
  const downY = Math.cos(roll);
  const drop = faceWidth * 0.50;

  return {
    faceWidth,
    roll,
    x: chin.x + downX * drop + offsetX,
    y: chin.y + downY * drop + offsetY,
    width: faceWidth * 1.34 * scale,
    collarCurveDepth: faceWidth * 0.05,
    rotation: roll + extraRad,
    anchorYRatio: 0.24,
  };
}

/**
 * Compute proximal phalanx ring placement at 42.5% from MCP (13) toward PIP (14),
 * scaled by segment length * 1.1 with z-depth compensation so rings hug the finger base naturally.
 */
export function computeRingPlacement(handLandmarks, w, h, fingerKey = 'ring', options = {}) {
  if (!Array.isArray(handLandmarks) || handLandmarks.length < 21) return null;
  const { scale = 1, offsetX = 0, offsetY = 0, extraRotationDeg = 0, measuredSpanPx = 0, measuredCenterOffsetPx = 0 } = options;
  const spec = FINGER_LANDMARKS[fingerKey] || FINGER_LANDMARKS.ring;

  const indexMcp = ptToPx(handLandmarks[5], w, h);
  const pinkyMcp = ptToPx(handLandmarks[17], w, h);
  const knuckleSpan = Math.max(18, dist2D(indexMcp, pinkyMcp));

  const mcpRaw = handLandmarks[spec.mcp];
  const pipRaw = handLandmarks[spec.pip];
  const mcp = ptToPx(mcpRaw, w, h);
  const pip = ptToPx(pipRaw, w, h);

  // Sit around the base of the finger (42.5% from MCP 13 to PIP 14) rather than floating above
  const t = 0.425;
  const rawSeatX = mcp.x + (pip.x - mcp.x) * t;
  const rawSeatY = mcp.y + (pip.y - mcp.y) * t;

  const fingerAngle = Math.atan2(pip.y - mcp.y, pip.x - mcp.x);
  const rotation = fingerAngle + Math.PI / 2 + (extraRotationDeg * Math.PI) / 180;

  const perpX = Math.cos(fingerAngle + Math.PI / 2);
  const perpY = Math.sin(fingerAngle + Math.PI / 2);
  const seatX = rawSeatX + perpX * measuredCenterOffsetPx;
  const seatY = rawSeatY + perpY * measuredCenterOffsetPx;

  const segmentLength = Math.max(8, dist2D(mcp, pip));
  const avgZ = ((mcpRaw?.z || 0) + (pipRaw?.z || 0)) * 0.5;
  const depthScale = Math.max(0.8, Math.min(1.35, 1 - avgZ * 1.4));

  const baseFingerWidth = measuredSpanPx > 4 ? measuredSpanPx * 1.15 : Math.max(segmentLength * 1.1, knuckleSpan * spec.widthRatio * 1.25);
  const ringWidth = baseFingerWidth * depthScale * scale;

  return {
    fingerKey,
    knuckleSpan,
    fingerAngle,
    fingerWidthPx: baseFingerWidth * scale,
    x: seatX + offsetX,
    y: seatY + offsetY,
    width: ringWidth,
    rotation,
    anchorYRatio: 0.50,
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
