// Pure layout maths for the Lookbook ring / grid. No DOM, no React: easy to unit test.
// Formulas from sections 10, 11, and 16 of HERO_PROMPT.md with Aurenza v2 card enhancements.

export const TAU = Math.PI * 2;
export const FIG_RATIO = 4 / 5; // 4:5 aspect ratio for luxury jewellery cards
export const ACTIVE_BOOST = 0.22; // active card scale boost applied via `near`
export const FRONT_FACTOR = 0.30; // front figure height ≈ 30% of stage height (desktop)
export const FRONT_FACTOR_MOBILE = 0.22; // front figure height on mobile
export const RING_SAFETY_PX = 16; // minimum clearance from stage top / bottom edge

export const mod = (n, m) => ((n % m) + m) % m;
export const wrapAngle = (a) => mod(a + Math.PI, TAU) - Math.PI;

/** Shortest signed way round a ring of N looks from `from` to `target`. */
export const shortest = (target, from, N) => mod(target - from + N / 2, N) - N / 2;

/** Stage measurements. W/H = stage client size. Section 10.1 */
export function measure(W, H) {
  const mobile = typeof window !== 'undefined' ? window.innerWidth < 810 : W < 810;
  const bottomPad = mobile ? 196 : 144;
  const topPad = mobile ? 154 : 136;
  const modelH = Math.max(200, Math.round((H - bottomPad - 18 - topPad) / 1.12));
  const w = modelH * FIG_RATIO;
  const dragPx = Math.max(mobile ? 90 : 120, W * 0.3);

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

/** Ellipse geometry the figures stand on + front figure scale factor. Section 10.2 & v2 */
export function ringGeometry(m) {
  const { W, H, mobile, topPad, bottomPad, modelH } = m;
  const inner = Math.max(220, H - topPad - bottomPad);
  const cx = W * 0.5;
  const cy = topPad + inner * 0.5 + (mobile ? 12 : 6);
  const ry = inner * (mobile ? 0.33 : 0.37);
  // v2: Widen ellipse on wide screens to use full display width without touching side controls
  const rx = mobile ? Math.min(W * 0.30, ry * 1.15) : Math.min(W * 0.34, ry * 2.4);
  // Bound frontH proportionally to inner space so short viewports never collide with the central headline
  const frontH = mobile
    ? Math.min(H * FRONT_FACTOR_MOBILE, inner * 0.44)
    : Math.min(H * FRONT_FACTOR, inner * 0.50);
  const front = frontH / modelH;

  const g = { cx, cy, rx, ry, frontH, front };
  return clampRingGeometry(g, m);
}

/**
 * Safety clamp: keep the highest (back) figure and the lowest (front/dock) figure
 * clear of the stage edges and mobile headline band.
 */
function clampRingGeometry(g, m) {
  const { H, mobile, bottomPad, modelH } = m;
  let { cy, ry, front } = g;
  const sBack = front * 0.5;
  const sFront = front * (1 + ACTIVE_BOOST);
  const minTopEdge = mobile ? 112 : RING_SAFETY_PX;

  for (let k = 0; k < 10; k++) {
    let changed = false;
    const topEdge = cy - ry - modelH * sBack;
    if (topEdge < minTopEdge) {
      const shortfall = minTopEdge - topEdge;
      ry = Math.max(ry - shortfall * 0.5, modelH * 0.2);
      cy += shortfall * 0.5;
      changed = true;
    }
    const frontBottom = cy + ry + modelH * sFront * 0.08;
    const bottomLimit = H - bottomPad + 6;
    if (frontBottom > bottomLimit) {
      const excess = frontBottom - bottomLimit;
      ry = Math.max(ry - excess * 0.5, modelH * 0.2);
      cy -= excess * 0.4;
      changed = true;
    }
    if (!changed) break;
  }

  g.cy = cy;
  g.ry = ry;
  g.frontH = front * modelH;
  g.rx = m.mobile ? Math.min(m.W * 0.30, ry * 1.15) : Math.min(m.W * 0.34, ry * 2.4);
  return g;
}

/** Placement of look i when the (continuous) ring position is `pos`. Section 10.2 & v2 */
export function ringPlace(i, pos, N, m, g) {
  const step = TAU / N;
  const a = wrapAngle((i - pos) * step);
  const depth = (1 + Math.cos(a)) / 2; // 1 at front/bottom, 0 at back/top
  const dist = Math.abs(a) / step;
  const near = Math.max(0, Math.min(1, 1 - dist));
  const s = g.front * (0.5 + 0.5 * depth) * (1 + ACTIVE_BOOST * near);

  // v2 Performance: blur only the 3 farthest items (max 1.5px); use brightness/opacity falloff for rest
  const maxDist = N / 2;
  const isFarthest3 = dist >= (maxDist - 1.5);
  const blur = isFarthest3 ? Math.min(1.5, Math.max(0, (1 - depth) * 1.5)) : 0;
  const brightness = 0.82 + 0.18 * depth;
  const opacity = 1 - (1 - depth) * 0.45;

  return {
    x: g.cx + g.rx * Math.sin(a),
    y: g.cy + g.ry * Math.cos(a) + m.modelH * s * 0.08, // 8% foot offset so soles/cards sit on ellipse
    s,
    blur,
    brightness,
    opacity: near >= 0.999 ? 1 : opacity,
    z: Math.round(depth * 1000) + 10,
    depth,
  };
}

/** Placement of look i in the 3-column grid view. Section 16 & v2 */
export function gridPlace(i, N, m) {
  const cols = 3;
  const rows = Math.max(1, Math.ceil(N / cols));
  const top = m.mobile ? 72 : 80;
  const rowH = (m.H - (m.mobile ? 104 : 96) - top) / rows;
  const colW = m.W / cols;
  const s = Math.min(rowH - 40, colW * (5 / 4) * 0.92) / m.modelH;
  const row = Math.floor(i / cols);

  return {
    x: colW * ((i % cols) + 0.5),
    y: top + rowH * (row + 1) - 32,
    s,
    z: 10 + row,
  };
}
