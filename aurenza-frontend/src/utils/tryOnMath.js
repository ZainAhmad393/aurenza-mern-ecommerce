// Pure mathematical geometry helpers for anatomical Virtual Try-On fitting
// Decoupled from DOM & MediaPipe WASM so unit tests can run deterministically in Node.

export const FINGER_LANDMARKS = {
  index: { mcp: 5, pip: 6, widthRatio: 0.245 },
  middle: { mcp: 9, pip: 10, widthRatio: 0.255 },
  ring: { mcp: 13, pip: 14, widthRatio: 0.235 },
  pinky: { mcp: 17, pip: 18, widthRatio: 0.205 },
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
export function smoothLandmarks(prev, next, alpha = 0.42) {
  if (!Array.isArray(next) || next.length === 0) return next;
  if (!Array.isArray(prev) || prev.length !== next.length) {
    return next.map((p) => ({ x: p.x, y: p.y, z: p.z || 0 }));
  }
  const a = Math.max(0.05, Math.min(1, Number(alpha) || 0.42));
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
  const leftJawLobe = ptToPx(landmarks[177] || landmarks[132] || landmarks[234], w, h);
  const rightJawLobe = ptToPx(landmarks[401] || landmarks[361] || landmarks[454], w, h);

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

  const pieceWidth = faceWidth * 0.16 * scale;

  const leftLobeX = leftTragus.x * 0.48 + leftJawLobe.x * 0.52 - outX * faceWidth * 0.025 + downX * faceWidth * 0.05;
  const leftLobeY = leftTragus.y * 0.48 + leftJawLobe.y * 0.52 - outY * faceWidth * 0.025 + downY * faceWidth * 0.05;

  const rightLobeX = rightTragus.x * 0.48 + rightJawLobe.x * 0.52 + outX * faceWidth * 0.025 + downX * faceWidth * 0.05;
  const rightLobeY = rightTragus.y * 0.48 + rightJawLobe.y * 0.52 + outY * faceWidth * 0.025 + downY * faceWidth * 0.05;

  const placements = [];
  if ((earSide === 'both' || earSide === 'left') && leftVisible) {
    placements.push({
      side: 'left',
      x: leftLobeX + offsetX,
      y: leftLobeY + offsetY,
      width: pieceWidth,
      rotation: roll + extraRad,
      anchorYRatio: 0.09,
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
      anchorYRatio: 0.09,
      flipX: true,
    });
  }

  return { faceWidth, roll, placements };
}

/**
 * Compute collarbone/necklace placement seated lower on the neck & collarbone curve below the chin
 */
export function computeNecklacePlacement(landmarks, w, h, options = {}) {
  if (!Array.isArray(landmarks) || landmarks.length < 460) return null;
  const { scale = 1, offsetX = 0, offsetY = 0, extraRotationDeg = 0 } = options;

  const leftEye = ptToPx(landmarks[33], w, h);
  const rightEye = ptToPx(landmarks[263], w, h);
  const leftTragus = ptToPx(landmarks[234], w, h);
  const rightTragus = ptToPx(landmarks[454], w, h);
  const chin = ptToPx(landmarks[152], w, h);

  const faceWidth = Math.max(24, dist2D(leftTragus, rightTragus));
  const roll = clampRotationRad(Math.atan2(rightEye.y - leftEye.y, rightEye.x - leftEye.x));
  const extraRad = (extraRotationDeg * Math.PI) / 180;

  const downX = -Math.sin(roll);
  const downY = Math.cos(roll);
  // Anchor cleanly at the collarbone hollow below chin so chokers hug neck sides & pendants sit on upper sternum
  const drop = faceWidth * 0.50;

  return {
    faceWidth,
    roll,
    x: chin.x + downX * drop + offsetX,
    y: chin.y + downY * drop + offsetY,
    width: faceWidth * 1.22 * scale,
    collarCurveDepth: faceWidth * 0.085,
    rotation: roll + extraRad,
    anchorYRatio: 0.30,
  };
}

/**
 * Compute proximal phalanx ring placement aligned perpendicular to the selected finger axis
 */
export function computeRingPlacement(handLandmarks, w, h, fingerKey = 'ring', options = {}) {
  if (!Array.isArray(handLandmarks) || handLandmarks.length < 21) return null;
  const { scale = 1, offsetX = 0, offsetY = 0, extraRotationDeg = 0 } = options;
  const spec = FINGER_LANDMARKS[fingerKey] || FINGER_LANDMARKS.ring;

  const indexMcp = ptToPx(handLandmarks[5], w, h);
  const pinkyMcp = ptToPx(handLandmarks[17], w, h);
  const knuckleSpan = Math.max(18, dist2D(indexMcp, pinkyMcp));

  const mcp = ptToPx(handLandmarks[spec.mcp], w, h);
  const pip = ptToPx(handLandmarks[spec.pip], w, h);

  // Proximal phalanx seat ~52% toward PIP joint so ring band wraps around the cylindrical base
  const seatX = mcp.x * 0.48 + pip.x * 0.52;
  const seatY = mcp.y * 0.48 + pip.y * 0.52;

  const fingerAngle = Math.atan2(pip.y - mcp.y, pip.x - mcp.x);
  const rotation = fingerAngle + Math.PI / 2 + (extraRotationDeg * Math.PI) / 180;

  const fingerWidthPx = knuckleSpan * spec.widthRatio;
  const ringWidth = fingerWidthPx * 1.1 * scale;

  return {
    fingerKey,
    knuckleSpan,
    fingerWidthPx: fingerWidthPx * scale,
    x: seatX + offsetX,
    y: seatY + offsetY,
    width: ringWidth,
    rotation,
    anchorYRatio: 0.48,
  };
}

/**
 * Compute wrist cuff/bracelet placement aligned perpendicular to the forearm axis
 */
export function computeBraceletPlacement(handLandmarks, w, h, options = {}) {
  if (!Array.isArray(handLandmarks) || handLandmarks.length < 21) return null;
  const { scale = 1, offsetX = 0, offsetY = 0, extraRotationDeg = 0 } = options;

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

  // Slide ~62% of knuckleSpan back along bare forearm onto narrow wrist bone
  const wristSeatX = wrist.x - ux * knuckleSpan * 0.62;
  const wristSeatY = wrist.y - uy * knuckleSpan * 0.62;

  const rotation = Math.atan2(dy, dx) + Math.PI / 2 + (extraRotationDeg * Math.PI) / 180;
  const wristWidthPx = knuckleSpan * 0.9 * scale;

  return {
    knuckleSpan,
    wristWidthPx,
    x: wristSeatX + offsetX,
    y: wristSeatY + offsetY,
    width: wristWidthPx * 1.02,
    rotation,
    anchorYRatio: 0.5,
  };
}

/**
 * Fallback normalized landmarks for Studio Portrait and calibrated Studio Hand & Wrist pose
 */
export function getStudioFallbackLandmarks(presetId) {
  if (presetId === 'studio-hand') {
    const lm = Array.from({ length: 21 }, () => ({ x: 0.5, y: 0.5 }));
    lm[0] = { x: 0.64, y: 0.37 }; // bare slender wrist crease
    lm[5] = { x: 0.42, y: 0.50 }; // index MCP
    lm[6] = { x: 0.34, y: 0.62 };
    lm[9] = { x: 0.48, y: 0.54 }; // middle MCP
    lm[10] = { x: 0.40, y: 0.67 };
    lm[13] = { x: 0.54, y: 0.58 }; // ring MCP
    lm[14] = { x: 0.46, y: 0.70 };
    lm[17] = { x: 0.60, y: 0.63 }; // pinky MCP
    lm[18] = { x: 0.53, y: 0.75 };
    return { type: 'hand', landmarks: lm };
  }

  const lm = Array.from({ length: 468 }, () => ({ x: 0.5, y: 0.5 }));
  lm[1] = { x: 0.50, y: 0.46 };
  lm[33] = { x: 0.42, y: 0.37 };
  lm[263] = { x: 0.58, y: 0.37 };
  lm[234] = { x: 0.33, y: 0.43 };
  lm[454] = { x: 0.67, y: 0.43 };
  lm[177] = { x: 0.34, y: 0.49 };
  lm[401] = { x: 0.66, y: 0.49 };
  lm[152] = { x: 0.50, y: 0.59 };
  return { type: 'face', landmarks: lm };
}

export function colorDistanceSq(r1, g1, b1, r2, g2, b2) {
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  return dr * dr + dg * dg + db * db;
}

export function isBorderBackgroundPixel(r, g, b, bgR, bgG, bgB, tolerance = 46) {
  return colorDistanceSq(r, g, b, bgR, bgG, bgB) <= tolerance * tolerance;
}
