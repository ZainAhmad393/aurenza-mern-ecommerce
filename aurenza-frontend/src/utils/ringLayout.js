// Pure 3D orbital layout maths for the Aurenza Signature Showcase.
export const TAU = Math.PI * 2;
export const FIG_RATIO = 4 / 5;
export const ACTIVE_BOOST = 0.16;

export const mod = (n, m) => ((n % m) + m) % m;
export const wrapAngle = (a) => mod(a + Math.PI, TAU) - Math.PI;

/** Shortest signed way round a ring of N looks from `from` to `target`. */
export const shortest = (target, from, N) => mod(target - from + N / 2, N) - N / 2;

/** Stage measurements. W/H = stage client size. */
export function measure(W, H) {
  const mobile = typeof window !== 'undefined' ? window.innerWidth < 810 : W < 810;
  const topPad = mobile ? 20 : 28;
  const bottomPad = mobile ? 20 : 28;
  const availableH = Math.max(180, H - topPad - bottomPad);
  const modelH = Math.round(Math.min(availableH * 0.82, mobile ? 225 : 295));
  const w = modelH * FIG_RATIO;
  const dragPx = mobile
    ? Math.max(68, Math.min(104, W * 0.22))
    : Math.max(90, Math.min(136, W * 0.11));

  return {
    W,
    H,
    mobile,
    bottomPad,
    topPad,
    modelH,
    w,
    dragPx,
  };
}

/** 3D orbital ellipse geometry + front scale factor for clean gallery stage. */
export function ringGeometry(m) {
  const { W, H, mobile, topPad, bottomPad, modelH } = m;
  const inner = Math.max(180, H - topPad - bottomPad);
  const cx = W * 0.5;
  // Center cards vertically inside the clean dedicated stage
  const cy = topPad + inner * 0.54;
  // Shallow curve keeps side cards neatly arranged without colliding at the top
  const ry = inner * (mobile ? 0.08 : 0.11);
  const rx = mobile ? Math.min(W * 0.34, 165) : Math.min(W * 0.36, 430);
  const frontH = Math.min(inner * (mobile ? 0.78 : 0.84), mobile ? 215 : 290);
  const front = frontH / modelH;

  return clampRingGeometry({ cx, cy, rx, ry, frontH, front }, m);
}

function clampRingGeometry(g, m) {
  const { H, mobile, topPad, bottomPad, modelH } = m;
  let { cy, ry, front } = g;
  const sFront = front * (1 + ACTIVE_BOOST);

  for (let k = 0; k < 8; k++) {
    let changed = false;
    const cardTop = cy + ry - modelH * sFront * 0.5;
    if (cardTop < topPad) {
      const shift = topPad - cardTop;
      cy += shift * 0.5;
      ry = Math.max(ry - shift * 0.25, 14);
      changed = true;
    }
    const cardBottom = cy + ry + modelH * sFront * 0.5;
    const bottomLimit = H - bottomPad;
    if (cardBottom > bottomLimit) {
      const excess = cardBottom - bottomLimit;
      cy -= excess * 0.5;
      ry = Math.max(ry - excess * 0.25, 14);
      changed = true;
    }
    if (!changed) break;
  }

  g.cy = cy;
  g.ry = ry;
  g.frontH = front * modelH;
  g.rx = mobile ? Math.min(m.W * 0.34, 165) : Math.min(m.W * 0.36, 430);
  return g;
}

/** 3D orbital placement of item i when ring angle is `pos`. */
export function ringPlace(i, pos, N, m, g) {
  const step = TAU / N;
  const a = wrapAngle((i - pos) * step);
  const absA = Math.abs(a);
  const depth = (1 + Math.cos(a)) / 2; // 1 = closest front, 0 = farthest back
  const dist = absA / step;
  const near = Math.max(0, Math.min(1, 1 - dist));

  // Uniform 4:5 gallery scale step so center + immediate flanks read harmoniously
  const s = g.front * (0.68 + 0.32 * depth) * (1 + ACTIVE_BOOST * near);

  // Subtle inward museum-arc tilt without extreme distortion
  const rawDeg = -(a * (180 / Math.PI)) * (m.mobile ? 0.14 : 0.18);
  const rotY = Math.max(-16, Math.min(16, rawDeg));
  const rotX = (1 - depth) * 2;
  const tz = (depth - 0.5) * (m.mobile ? 70 : 140);

  // Hide rear cards past ~112deg smoothly so the 5 forward pieces breathe without clutter behind the hero card
  const hideThreshold = N >= 5 ? Math.PI * 0.64 : Math.PI * 0.78;
  const isRear = absA > hideThreshold;
  const fadeRange = 0.24;
  let opacity = 0;
  if (!isRear) {
    opacity = Math.max(0.45, 0.55 + depth * 0.45);
    if (absA > hideThreshold - fadeRange) {
      const t = (hideThreshold - absA) / fadeRange;
      opacity *= Math.max(0, Math.min(1, t));
    }
  }

  const blur = !isRear && absA > Math.PI * 0.52 ? Math.min(1, (1 - depth) * 1.1) : 0;

  return {
    x: g.cx + g.rx * Math.sin(a),
    y: g.cy + g.ry * Math.cos(a),
    tz,
    rotY,
    rotX,
    s,
    blur,
    opacity: near >= 0.999 ? 1 : opacity,
    z: Math.round(depth * 1000) + 10,
    depth,
    near,
  };
}
