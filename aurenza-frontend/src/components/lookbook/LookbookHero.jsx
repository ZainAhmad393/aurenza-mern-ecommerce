import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import toast from 'react-hot-toast';
import { FiHeart } from 'react-icons/fi';
import api from '../../api/axios';
import { getHero } from '../../api/hero';
import { useCart } from '../../context/CartContext';
import { useAuth } from '../../context/AuthContext';
import { getProductImageSrc, normalizeImage } from '../../utils/productImages';
import {
  TAU,
  FIG_RATIO,
  mod,
  wrapAngle,
  shortest,
  measure,
  ringGeometry,
  ringPlace,
  gridPlace,
} from '../../utils/ringLayout';
import './lookbook.css';

// Lazy-load focus view + slip and drawer for minimal initial bundle
const LookbookFocusSlip = lazy(() => import('./LookbookFocusSlip'));
const LookbookDrawer = lazy(() => import('./LookbookDrawer'));

const EASE = 'cubic-bezier(.16,1,.3,1)';
const STIFF = 95;
const DAMP = 2 * Math.sqrt(STIFF); // critically damped
// Auto-rotate speed: one full item step every 0.7s (solar-system style continuous orbit)
const ROTATE_SPEED = 1 / 0.7;

const pad = (n) => String(n).padStart(2, '0');
const money = (n) => `Rs. ${Number(n || 0).toLocaleString('en-PK')}`;
const reduced = () =>
  typeof window !== 'undefined' &&
  !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

const toList = (d) =>
  Array.isArray(d)
    ? d
    : Array.isArray(d?.combos)
    ? d.combos
    : Array.isArray(d?.products)
    ? d.products
    : Array.isArray(d?.items)
    ? d.items
    : Array.isArray(d?.data)
    ? d.data
    : [];

// Cloudinary optimization helper
export const getOptimizedImageUrl = (url, width = 480) => {
  if (!url || typeof url !== 'string') return '';
  if (url.includes('cloudinary.com') && url.includes('/upload/')) {
    // Avoid duplicate transformations
    if (!url.includes('/f_auto')) {
      return url.replace('/upload/', `/upload/f_auto,q_auto,c_limit,w_${width}/`);
    }
  }
  return url;
};

// In-memory session cache for the public hero payload (aborted on unmount)
let cachedHero = null;

// Map product from API to Lookbook ring item
const toProductItem = (p) => {
  const catName =
    typeof p.category === 'object' ? p.category?.name : p.category || 'Jewellery';
  const img = normalizeImage(p.cutoutImage) || getProductImageSrc(p);
  const isCutout = Boolean(p.cutoutImage);

  return {
    id: String(p._id || p.id || p.slug),
    product: p,
    name: p.name || 'Jewellery Piece',
    slug: p.slug,
    price: Number(p.price || 0),
    compareAt: p.compareAtPrice ? Number(p.compareAtPrice) : null,
    category: catName,
    metal: p.material || p.metal || '',
    image: img,
    cutoutImage: p.cutoutImage || '',
    isCutout,
    inStock: typeof p.stock === 'number' ? p.stock > 0 : true,
    foot: 0.05,
  };
};

// Map combo from API to Lookbook ring item (fallback mode)
const toComboItem = (c) => {
  const items = (c.products || [])
    .map((p) => p?.product || p)
    .filter((p) => p && (p._id || p.id))
    .slice(0, 4)
    .map((p) => {
      const pId = String(p._id || p.id);
      return {
        id: pId,
        product: p,
        name: p.name || 'Jewellery Piece',
        price: Number(p.price || 0),
        category: p.category?.name || 'Jewellery',
        img: getProductImageSrc(p),
      };
    });

  const sum = items.reduce((acc, it) => acc + it.price, 0);
  const total = Number(c.comboPrice) || sum;

  return {
    id: String(c._id || c.id || c.slug),
    name: c.name || 'Aurenza Set',
    slug: c.slug,
    price: total,
    compareAt: c.originalPrice ? Number(c.originalPrice) : null,
    category: c.eventTag ? `${c.eventTag.toUpperCase()} EDIT` : 'CURATED SET',
    metal: 'Gold Plated & Pearls',
    image: normalizeImage(c.cutoutImage) || normalizeImage(c.image),
    cutoutImage: c.cutoutImage || '',
    isCutout: Boolean(c.cutoutImage),
    items,
    sum,
    total,
    foot: Number(c.foot) || 0.05,
    inStock: true,
  };
};

const toHeroItem = (item) => ({
  id: String(item.id),
  name: item.name,
  slug: item.slug || item.id,
  price: Number(item.price || 0),
  compareAt: item.compareAt ? Number(item.compareAt) : null,
  category: item.subtitle || (item.type === 'collection' ? 'COLLECTION' : item.type === 'combo' ? 'CURATED SET' : 'Jewellery'),
  metal: '',
  image: normalizeImage(item.cutout || item.image),
  cutoutImage: item.cutout || '',
  isCutout: Boolean(item.cutout),
  inStock: item.inStock !== false,
  href: item.href,
  type: item.type,
  foot: 0.05,
  product: item.type === 'product' ? { _id: item.id, name: item.name, price: item.price, images: [item.image], stock: item.inStock === false ? 0 : 1 } : null,
  items: [],
});

const inverseTransform = (src, dst) =>
  `translate(${src.left - dst.left}px,${src.bottom - dst.bottom}px) scale(${src.height / dst.height})`;

// Icons
const PlusIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
    <path d="M12 4v16M4 12h16" />
  </svg>
);

const PauseIcon = () => (
  <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M6.5 4.5h3.5v15H6.5zM14 4.5h3.5v15H14z" />
  </svg>
);

const PlayIcon = () => (
  <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M7 4.5v15l12.5-7.5z" />
  </svg>
);

export default function LookbookHero({ source = 'api', previewItems = null, fallback = null }) {
  const { addToCart } = useCart();
  const { user } = useAuth();

  const [items, setItems] = useState(null); // null = loading skeleton
  const [combos, setCombos] = useState([]);
  const [combosDebug, setCombosDebug] = useState(null);
  const [active, setActiveState] = useState(0);
  const [grid, setGridState] = useState(false);
  const [focus, setFocus] = useState(false);
  const [closing, setClosing] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [auto, setAutoState] = useState(() => {
    if (reduced()) return false;
    try {
      const saved = sessionStorage.getItem('az_lookbook_paused');
      return saved ? saved !== '1' : true;
    } catch {
      return true;
    }
  });
  const [autoplayMs, setAutoplayMs] = useState(5000);
  const [autoRotate, setAutoRotateState] = useState(() => {
    if (reduced()) return false;
    try {
      const saved = sessionStorage.getItem('az_lookbook_autorotate');
      return saved ? saved !== '1' : true;
    } catch {
      return true;
    }
  });
  const [addedIds, setAddedIds] = useState([]);
  const [wishlistIds, setWishlistIds] = useState(() => user?.wishlistIds || []);
  const [wishlistBusy, setWishlistBusy] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [collectionProducts, setCollectionProducts] = useState([]);

  // First-visit hint state (persisted via sessionStorage)
  const [showHint, setShowHint] = useState(() => {
    try {
      return !sessionStorage.getItem('az_lookbook_hint_seen');
    } catch {
      return true;
    }
  });

  // Follow cursor state for fine pointers
  const [hasFollow, setHasFollow] = useState(false);
  const [followView, setFollowView] = useState(false);
  const [followLink, setFollowLink] = useState(false);
  const [followOn, setFollowOn] = useState(false);
  const [cursorOverHeadline, setCursorOverHeadline] = useState(false);

  const rootRef = useRef(null);
  const stageRef = useRef(null);
  const crowdRef = useRef(null);
  const ringRef = useRef(null);
  const ticksRef = useRef(null);
  const spotlightRef = useRef(null);
  const loopRef = useRef(null);
  const modelEls = useRef([]);
  const figEls = useRef([]);
  const figInnerEls = useRef([]);
  const labelEls = useRef([]);
  const tickEls = useRef([]);
  const focusModelRef = useRef(null);
  const slipRef = useRef(null);
  const closeBtnRef = useRef(null);
  const liveRef = useRef(null);

  // Follow cursor refs
  const followElRef = useRef(null);
  const followState = useRef({
    x: 0,
    y: 0,
    targetX: 0,
    targetY: 0,
    active: false,
    raf: 0,
  });

  // Animation loop state (kept completely in refs to prevent per-frame re-renders)
  const S = useRef({
    pos: reduced() ? 0 : -1.15,
    goal: 0,
    vel: 0,
    raf: 0,
    last: 0,
    drag: false,
    st: null,
    dragEnd: 0,
    wheelLock: 0,
    wheelSum: 0,
    N: 0,
    active: 0,
    grid: false,
    focus: false,
    closing: false,
    drawer: false,
    auto: !reduced(),
    autoRotate: !reduced(),
    hover: false,
    visible: true,
    m: null,
    g: null,
    dirty: true,
    animT: 0,
  });

  S.current.grid = grid;
  S.current.focus = focus;
  S.current.drawer = drawer;
  S.current.autoRotate = autoRotate;

  // Sync user wishlist
  useEffect(() => {
    if (user?.wishlistIds) {
      setWishlistIds(user.wishlistIds.map(String));
    }
  }, [user?.wishlistIds]);

  /* ---------- Dismiss first-visit hint on interaction ---------- */
  const dismissHint = useCallback(() => {
    if (showHint) {
      setShowHint(false);
      try {
        sessionStorage.setItem('az_lookbook_hint_seen', '1');
      } catch {}
    }
  }, [showHint]);

  /* ---------- Fetch Data (/api/hero) ---------- */
  const loadData = useCallback(() => {
    setLoadError(false);
    if (source === 'static') {
      const mapped = (previewItems || []).map(toHeroItem).filter((item) => item.image);
      setItems(mapped);
      setAutoplayMs(5000);
      S.current.N = mapped.length;
      return () => {};
    }

    const controller = new AbortController();
    if (cachedHero) {
      const mapped = cachedHero.items.map(toHeroItem).filter((item) => item.image);
      setItems(mapped);
      setAutoplayMs(cachedHero.autoplayMs || 5000);
      S.current.N = mapped.length;
      return () => controller.abort();
    }

    getHero({ signal: controller.signal })
      .then((res) => {
        if (controller.signal.aborted) return;
        const payload = res.data || {};
        cachedHero = payload;
        const mapped = (payload.items || []).map(toHeroItem).filter((item) => item.image);
        setItems(mapped);
        setAutoplayMs(payload.autoplayMs || 5000);
        S.current.N = mapped.length;
        if (mapped.length === 0) setLoadError(false);
      })
      .catch((err) => {
        if (!controller.signal.aborted) {
          console.error('Failed to load hero:', err);
          setLoadError(true);
          setItems([]);
        }
      });
    return () => controller.abort();
  }, [source, previewItems]);

  useEffect(() => {
    const cancel = loadData();
    return () => cancel?.();
  }, [loadData]);

  useEffect(() => {
    const activeItem = items?.[active];
    if (!activeItem || activeItem.type !== 'collection') {
      setCollectionProducts([]);
      return undefined;
    }
    const controller = new AbortController();
    api.get(`/products?category=${encodeURIComponent(activeItem.id)}&limit=4`, { signal: controller.signal })
      .then((response) => {
        const raw = toList(response.data);
        setCollectionProducts(raw.slice(0, 4).map(toProductItem));
      })
      .catch((error) => {
        if (!controller.signal.aborted) setCollectionProducts([]);
      });
    return () => controller.abort();
  }, [items, active]);

  useEffect(() => {
    if (!items?.length) return undefined;
    items.slice(active + 1, active + 3).concat(items.slice(0, Math.max(0, active + 3 - items.length)))
      .forEach((item) => {
        if (!item.image) return;
        const image = new Image();
        image.src = getOptimizedImageUrl(item.image, 720);
      });
  }, [items, active]);

  /* ---------- Fine Pointer Detection for Follow Cursor ---------- */
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const media = window.matchMedia('(hover: hover) and (pointer: fine)');
    setHasFollow(media.matches);
    const handler = (e) => setHasFollow(e.matches);
    media.addEventListener?.('change', handler);
    return () => media.removeEventListener?.('change', handler);
  }, []);

  /* ---------- Preload Next 2 Images on Active Item Change ---------- */
  useEffect(() => {
    if (!items?.length) return;
    const N = items.length;
    const next1 = items[(active + 1) % N];
    const next2 = items[(active + 2) % N];
    if (next1?.image) {
      const img1 = new Image();
      img1.src = getOptimizedImageUrl(next1.image, 480);
    }
    if (next2?.image) {
      const img2 = new Image();
      img2.src = getOptimizedImageUrl(next2.image, 480);
    }
  }, [active, items]);

  /* ---------- Follow cursor lerp loop (64px, mix-blend-mode: normal) ---------- */
  const tickFollow = useCallback(() => {
    const fs = followState.current;
    const el = followElRef.current;
    if (!el || !fs.active) return;

    const lerpFactor = reduced() ? 1 : 0.18;
    fs.x += (fs.targetX - fs.x) * lerpFactor;
    fs.y += (fs.targetY - fs.y) * lerpFactor;

    el.style.transform = `translate3d(${fs.x.toFixed(1)}px,${fs.y.toFixed(1)}px,0)`;

    const dist = Math.hypot(fs.targetX - fs.x, fs.targetY - fs.y);
    if (dist >= 0.4 || S.current.drag) {
      fs.raf = requestAnimationFrame(tickFollow);
    } else {
      fs.raf = 0;
    }
  }, []);

  const updateFollowPointer = useCallback(
    (clientX, clientY, targetEl) => {
      if (!hasFollow) return;
      const stage = stageRef.current;
      if (!stage) return;
      const rect = stage.getBoundingClientRect();
      const fs = followState.current;

      fs.targetX = clientX - rect.left;
      fs.targetY = clientY - rect.top;

      if (!followOn) {
        fs.x = fs.targetX;
        fs.y = fs.targetY;
        setFollowOn(true);
      }

      // Check if cursor is over the headline block (reserve clear zone)
      const overHeadline = Boolean(targetEl?.closest?.('.lb-loop'));
      setCursorOverHeadline(overHeadline);

      // Check what is hovered
      const hit = targetEl?.closest?.('.lb-hit');
      if (hit) {
        const hitIdx = Number(hit.dataset.i);
        const isFront = hitIdx === S.current.active;
        if (S.current.grid || isFront) {
          setFollowView(true);
          setFollowLink(false);
        } else {
          setFollowView(false);
          setFollowLink(true);
        }
      } else {
        setFollowView(false);
        setFollowLink(false);
      }

      fs.active = true;
      if (!fs.raf) {
        fs.raf = requestAnimationFrame(tickFollow);
      }

      // Cursor tilt: tilt front card up to 6° toward pointer
      if (!reduced() && !S.current.grid && !S.current.focus) {
        const frontFig = figEls.current[S.current.active];
        const frontInner = figInnerEls.current[S.current.active];
        if (frontFig && frontInner) {
          const figRect = frontFig.getBoundingClientRect();
          const centerX = figRect.left + figRect.width / 2;
          const centerY = figRect.top + figRect.height / 2;
          const normX = Math.max(-1, Math.min(1, (clientX - centerX) / (figRect.width / 2)));
          const normY = Math.max(-1, Math.min(1, (clientY - centerY) / (figRect.height / 2)));
          const tiltX = -normY * 6;
          const tiltY = normX * 6;
          frontInner.style.transform = `perspective(800px) rotateX(${tiltX.toFixed(2)}deg) rotateY(${tiltY.toFixed(2)}deg)`;
        }
      }
    },
    [hasFollow, followOn, tickFollow]
  );

  /* ---------- Layout calculation (Ring / Grid / Ticks / Spotlight) ---------- */
  const layout = useCallback(() => {
    const s = S.current;
    const { m, N } = s;
    if (!m || !N) return;

    if (s.grid) {
      for (let i = 0; i < N; i++) {
        const p = gridPlace(i, N, m);
        const el = modelEls.current[i];
        if (el) {
          el.style.opacity = '1';
          el.style.visibility = 'visible';
          el.style.transform = `translate3d(${p.x.toFixed(1)}px,${(p.y - m.H).toFixed(1)}px,0) translateX(-50%) scale(${p.s.toFixed(4)})`;
          el.style.filter = 'none';
          el.style.zIndex = p.z;
        }
        const l = labelEls.current[i];
        if (l) {
          l.style.transform = `translate3d(${p.x.toFixed(1)}px,${(p.y + 12).toFixed(1)}px,0) translateX(-50%)`;
        }
      }
      return;
    }

    const g = s.g;
    const stage = stageRef.current;

    // Headline clearance: position title in the clear zone with >= 24px between title and back-most/front cards
    if (stage) {
      const isMobile = Boolean(m.mobile);
      const loopY = isMobile ? (g.cy - g.ry * 0.70) : (g.cy - g.ry * 0.62);
      stage.style.setProperty('--loop-y', `${loopY.toFixed(1)}px`);
    }

    const ring = ringRef.current;
    if (ring) {
      ring.style.top = `${g.cy.toFixed(1)}px`;
      ring.style.width = `${(g.rx * 2).toFixed(1)}px`;
      ring.style.height = `${(g.ry * 2).toFixed(1)}px`;
    }

    let frontX = g.cx;
    let frontY = g.cy;

    for (let i = 0; i < N; i++) {
      const p = ringPlace(i, s.pos, N, m, g);
      const el = modelEls.current[i];
      if (el) {
        const half = (m.modelH * FIG_RATIO * p.s) / 2;
        const off = p.x + half < -4 || p.x - half > m.W + 4;
        el.style.opacity = off ? '0' : String(p.opacity);
        el.style.visibility = off ? 'hidden' : 'visible';
        el.style.transform = `translate3d(${p.x.toFixed(1)}px,${(p.y - m.H).toFixed(1)}px,0) translateX(-50%) scale(${p.s.toFixed(4)})`;
        el.style.filter = p.blur > 0.05 ? `blur(${p.blur.toFixed(1)}px)` : 'none';
        el.style.zIndex = p.z;
      }

      if (i === s.active) {
        frontX = p.x;
        frontY = p.y;
      }

      // Update gold bezel tick
      const tick = tickEls.current[i];
      if (tick) {
        const step = TAU / N;
        const a = wrapAngle((i - s.pos) * step);
        const tx = g.cx + g.rx * Math.sin(a);
        const ty = g.cy + g.ry * Math.cos(a);
        const rot = a * (180 / Math.PI);
        const isCurrentFront = Math.abs(a) < step * 0.5;

        tick.style.transform = `translate3d(${tx.toFixed(1)}px,${ty.toFixed(1)}px,0) translate(-50%,-50%) rotate(${rot.toFixed(1)}deg)`;
        tick.classList.toggle('is-active-tick', isCurrentFront);
      }
    }

    // Spotlight follows front card
    const spot = spotlightRef.current;
    if (spot) {
      spot.style.transform = `translate3d(${frontX.toFixed(1)}px,${(frontY - g.frontH * 0.45).toFixed(1)}px,0) translate(-50%,-50%)`;
    }
  }, []);

  /* ---------- Spring animation loop ---------- */
  const tick = useCallback(
    (t) => {
      const s = S.current;
      s.raf = 0;
      const dt = s.last ? Math.min(0.034, (t - s.last) / 1000) : 1 / 60;
      s.last = t;
      let moving = false;

      // Auto-rotate: continuous gentle spin like a solar system (0.7s per step)
      if (
        s.autoRotate &&
        !s.drag &&
        !s.focus &&
        !s.grid &&
        !s.drawer &&
        s.visible &&
        s.N
      ) {
        s.goal += dt * ROTATE_SPEED;
        const newActive = mod(Math.round(s.goal), s.N);
        if (newActive !== s.active) {
          s.active = newActive;
          setActiveState(newActive);
        }
        moving = true;
      }

      if (reduced()) {
        s.pos = s.goal;
        s.vel = 0;
      } else {
        const h = dt / 3;
        for (let k = 0; k < 3; k++) {
          const acc = -STIFF * (s.pos - s.goal) - DAMP * s.vel;
          s.vel += acc * h;
          s.pos += s.vel * h;
        }
        if (Math.abs(s.pos - s.goal) <= 5e-4 && Math.abs(s.vel) <= 5e-4) {
          s.pos = s.goal;
          s.vel = 0;
        } else {
          moving = true;
        }
      }

      if (moving || s.dirty || s.drag) {
        layout();
        s.dirty = false;
      }

      crowdRef.current?.classList.toggle('is-moving', moving || s.drag);

      if (moving || s.drag) {
        s.raf = requestAnimationFrame(tick);
      } else {
        s.last = 0;
      }
    },
    [layout]
  );

  const kick = useCallback(() => {
    const s = S.current;
    if (!s.raf && s.visible) {
      s.raf = requestAnimationFrame(tick);
    }
  }, [tick]);

  // Stage measurement and IntersectionObserver
  useEffect(() => {
    const el = stageRef.current;
    const root = rootRef.current;
    if (!el || !root || !items?.length) return undefined;

    const s = S.current;
    const runMeasure = () => {
      const m = measure(el.clientWidth, el.clientHeight);
      s.m = m;
      s.g = ringGeometry(m);
      el.style.setProperty('--model-h', `${m.modelH}px`);
      s.dirty = true;
      kick();
      if (import.meta.env.DEV) {
        requestAnimationFrame(() => {
          const navBottom = document.querySelector('[data-site-nav]')?.getBoundingClientRect().bottom
            || parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--nav-h'))
            || 88;
          figEls.current.forEach((figure) => {
            if (figure) {
              const top = figure.getBoundingClientRect().top;
              if (top < navBottom + 12) {
                console.error('[LookbookHero] Figure overlaps navbar', { top, navBottom, minTop: navBottom + 12 });
              }
            }
          });
        });
      }
    };

    runMeasure();

    const ro = new ResizeObserver(runMeasure);
    ro.observe(el);

    const io = new IntersectionObserver(([entry]) => {
      s.visible = entry.isIntersecting;
      if (entry.isIntersecting) kick();
    });
    io.observe(root);

    return () => {
      ro.disconnect();
      io.disconnect();
      cancelAnimationFrame(s.raf);
      s.raf = 0;
    };
  }, [items, kick]);

  /* ---------- Navigation & Autoplay ---------- */
  const stopAuto = useCallback(() => {
    S.current.auto = false;
    setAutoState(false);
  }, []);

  const setActive = useCallback(
    (i, quiet = false) => {
      const s = S.current;
      const n = mod(i, s.N);
      if (!s.N || n === s.active) return;
      s.active = n;
      setActiveState(n);

      if (!quiet && liveRef.current && items?.[n]) {
        liveRef.current.textContent = `Piece ${n + 1} of ${s.N}: ${items[n].name}, ${money(items[n].price)}`;
      }
    },
    [items]
  );

  const goTo = useCallback(
    (g) => {
      const s = S.current;
      s.goal = g;
      setActive(Math.round(g));
      kick();
    },
    [setActive, kick]
  );

  const next = useCallback(() => goTo(Math.round(S.current.goal) + 1), [goTo]);
  const prev = useCallback(() => goTo(Math.round(S.current.goal) - 1), [goTo]);
  const jumpTo = useCallback(
    (i) => {
      const s = S.current;
      goTo(Math.round(s.goal) + shortest(i, s.active, s.N));
    },
    [goTo]
  );

  const toggleAuto = () => {
    dismissHint();
    const on = !S.current.auto;
    S.current.auto = on;
    setAutoState(on);
    try {
      sessionStorage.setItem('az_lookbook_paused', on ? '0' : '1');
    } catch {}
  };

  const toggleAutoRotate = () => {
    dismissHint();
    const on = !S.current.autoRotate;
    S.current.autoRotate = on;
    setAutoRotateState(on);
    try {
      sessionStorage.setItem('az_lookbook_autorotate', on ? '0' : '1');
    } catch {}
  };

  // Autoplay is re-armed whenever the active item changes.
  useEffect(() => {
    if (!auto || !items?.length) return undefined;
    const id = setTimeout(() => {
      const s = S.current;
      if (
        document.hidden ||
        !s.visible ||
        s.drag ||
        s.focus ||
        s.grid ||
        s.drawer ||
        s.hover
      )
        return;
      next();
    }, autoplayMs);
    return () => clearTimeout(id);
  }, [auto, items, active, autoplayMs, next]);

  /* ---------- Grid morph view ---------- */
  const setGrid = (on) => {
    dismissHint();
    const s = S.current;
    if (on === s.grid || s.focus) return;
    const crowd = crowdRef.current;
    for (let i = 0; i < s.N; i++) {
      const ringDist = Math.round(
        (Math.abs(wrapAngle((i - s.pos) * (TAU / s.N))) / Math.PI) * 4
      );
      modelEls.current[i]?.style.setProperty(
        '--d',
        `${(ringDist * (on ? 0.32 : 0.24)).toFixed(2)}s`
      );
    }
    if (crowd) crowd.classList.add('is-anim');
    clearTimeout(s.animT);
    s.animT = setTimeout(
      () => crowd?.classList.remove('is-anim'),
      reduced() ? 0 : 1700
    );
    s.grid = on;
    setGridState(on);
    s.dirty = true;
    layout();
  };

  /* ---------- Focus FLIP morph view ---------- */
  const openFocus = useCallback(() => {
    dismissHint();
    const s = S.current;
    if (s.focus) return;
    setDrawer(false);
    setClosing(false);
    setFocus(true);
  }, [dismissHint, stopAuto]);

  useLayoutEffect(() => {
    if (!focus) return;
    const dst = focusModelRef.current;
    const src = figEls.current[S.current.active];
    closeBtnRef.current?.focus({ preventScroll: true });

    if (!dst || !src || reduced()) return;

    const srcRect = src.getBoundingClientRect();
    const dstRect = dst.getBoundingClientRect();
    dst.animate(
      [
        { transformOrigin: '0 100%', transform: inverseTransform(srcRect, dstRect) },
        { transformOrigin: '0 100%', transform: 'none' },
      ],
      { duration: 950, easing: EASE }
    );
  }, [focus]);

  const closeFocus = useCallback(() => {
    const s = S.current;
    if (!s.focus || s.closing) return;
    const dst = focusModelRef.current;
    const src = figEls.current[s.active];

    if (!dst || !src || reduced()) {
      setFocus(false);
      stageRef.current?.focus({ preventScroll: true });
      return;
    }

    s.closing = true;
    setClosing(true);
    const srcRect = src.getBoundingClientRect();
    const dstRect = dst.getBoundingClientRect();

    dst.animate(
      [
        { transformOrigin: '0 100%', transform: 'none' },
        { transformOrigin: '0 100%', transform: inverseTransform(srcRect, dstRect) },
      ],
      { duration: 700, easing: EASE, fill: 'forwards' }
    ).onfinish = () => {
      s.closing = false;
      setClosing(false);
      setFocus(false);
      stageRef.current?.focus({ preventScroll: true });
    };
  }, []);

  /* ---------- Pointer drag & fling ---------- */
  const onPointerDown = (e) => {
    dismissHint();
    const s = S.current;
    if (s.focus || s.grid || (e.pointerType === 'mouse' && e.button !== 0)) return;
    s.st = {
      x: e.clientX,
      y: e.clientY,
      goal: s.goal,
      id: e.pointerId,
      trail: [{ x: e.clientX, t: performance.now() }],
    };
  };

  const onPointerMove = (e) => {
    updateFollowPointer(e.clientX, e.clientY, e.target);

    const s = S.current;
    const st = s.st;
    if (!st || e.pointerId !== st.id) return;
    const dx = e.clientX - st.x;
    const dy = e.clientY - st.y;

    if (!s.drag) {
      if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) {
        s.st = null;
        return; // vertical scroll wins
      }
      if (Math.abs(dx) > 8 && Math.abs(dx) > 1.2 * Math.abs(dy)) {
        s.drag = true;
        stageRef.current?.classList.add('is-dragging');
        stageRef.current?.setPointerCapture?.(e.pointerId);
      } else {
        return;
      }
    }

    st.trail.push({ x: e.clientX, t: performance.now() });
    if (st.trail.length > 6) st.trail.shift();
    s.goal = st.goal - dx / s.m.dragPx;
    setActive(Math.round(s.goal));
    kick();
  };

  const onPointerUp = (e) => {
    const s = S.current;
    const st = s.st;
    if (!st || e.pointerId !== st.id) return;
    s.st = null;
    if (!s.drag) return;

    s.drag = false;
    stageRef.current?.classList.remove('is-dragging');

    const first = st.trail[0];
    const last = st.trail[st.trail.length - 1];
    const v = last.t > first.t ? (last.x - first.x) / (last.t - first.t) : 0; // px/ms
    const base = Math.round(st.goal);
    const dx = e.clientX - st.x;

    let target;
    if (s.m.mobile) {
      target = Math.abs(dx) > 30 || Math.abs(v) > 0.3 ? base + (dx < 0 ? 1 : -1) : base;
    } else {
      target = Math.round(s.goal - (v * 160) / s.m.dragPx);
      if (target === base && Math.abs(v) > 0.3) {
        target = base + (v < 0 ? 1 : -1);
      }
      target = Math.max(base - 2, Math.min(base + 2, target));
    }

    s.dragEnd = performance.now();
    goTo(target);
  };

  const onPointerLeave = () => {
    setFollowOn(false);
    setFollowView(false);
    setFollowLink(false);
    setCursorOverHeadline(false);
    // Reset card tilt
    const frontInner = figInnerEls.current[S.current.active];
    if (frontInner) {
      frontInner.style.transform = 'perspective(800px) rotateX(0deg) rotateY(0deg)';
    }
  };

  const onHit = (i) => {
    dismissHint();
    const s = S.current;
    if (performance.now() - s.dragEnd < 60) return;
    if (s.grid) {
      s.goal = s.pos = i;
      s.vel = 0;
      setActive(i);
      openFocus();
      return;
    }
    const d = shortest(i, s.active, s.N);
    if (d === 0) {
      openFocus();
    } else {
      goTo(Math.round(s.goal) + d);
    }
  };

  const onKeyDown = (e) => {
    dismissHint();
    const s = S.current;
    if (s.focus) return;
    const k = e.key;
    if (k === 'ArrowRight' || k === 'ArrowLeft') {
      e.preventDefault();
      if (s.grid) jumpTo(s.active + (k === 'ArrowRight' ? 1 : -1));
      else (k === 'ArrowRight' ? next : prev)();
    } else if (s.grid && (k === 'ArrowDown' || k === 'ArrowUp')) {
      e.preventDefault();
      jumpTo(s.active + (k === 'ArrowDown' ? 3 : -3));
    } else if (k === 'Enter' && e.target === e.currentTarget) {
      e.preventDefault();
      if (s.grid) {
        s.goal = s.pos = s.active;
        s.vel = 0;
      }
      openFocus();
    }
  };

  // Wheel horizontal rotation
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return undefined;
    const onWheel = (e) => {
      const s = S.current;
      if (s.focus || s.grid || Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
      e.preventDefault();
      dismissHint();
      if (performance.now() < s.wheelLock) return;
      s.wheelSum += e.deltaX;
      if (Math.abs(s.wheelSum) > 45) {
        if (s.wheelSum > 0) next();
        else prev();
        s.wheelSum = 0;
        s.wheelLock = performance.now() + 520;
      }
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [items, next, prev, stopAuto, dismissHint]);

  // Global Escape key
  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      if (S.current.focus) closeFocus();
      else if (S.current.drawer) setDrawer(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [closeFocus]);

  /* ---------- Cart Actions ---------- */
  const handleAddToCart = (product) => {
    const pId = String(product?._id || product?.id || product?.slug);
    if (!pId) return;
    addToCart(product);
    setAddedIds((prev) => (prev.includes(pId) ? prev : [...prev, pId]));
    toast.success('Piece added to your bag.');
  };

  const handleAddAllToCart = (slipItems) => {
    const fresh = slipItems.filter((it) => !addedIds.includes(it.id));
    if (!fresh.length) return;
    fresh.forEach((it) => addToCart(it.product || it));
    setAddedIds((prev) => [...prev, ...fresh.map((f) => f.id)]);
    toast.success(`${fresh.length} pieces added to your bag.`);
  };

  /* ---------- Wishlist Toggle Action ---------- */
  const toggleWishlist = async (targetProduct) => {
    const pId = String(targetProduct?._id || targetProduct?.id);
    if (!pId || wishlistBusy) return;
    setWishlistBusy(true);

    const isWished = wishlistIds.includes(pId);
    const nextList = isWished ? wishlistIds.filter((id) => id !== pId) : [...wishlistIds, pId];
    setWishlistIds(nextList);

    try {
      const { data } = await api.post('/wishlist', { productId: pId });
      if (data?.productIds) {
        setWishlistIds(data.productIds.map(String));
      }
      toast.success(isWished ? 'Removed from wishlist' : 'Saved to wishlist');
    } catch {
      // Revert if failed
      setWishlistIds(wishlistIds);
      toast.error('Please log in to save your wishlist.');
    } finally {
      setWishlistBusy(false);
    }
  };

  /* ---------- Skeleton Loading State ---------- */
  if (items === null) {
    return (
      <section className="lb lb-skeleton" aria-busy="true" aria-label="Loading Aurenza Lookbook">
        <div className="lb-skeleton-ring" />
        <div className="lb-skeleton-card card-1" />
        <div className="lb-skeleton-card card-2" />
        <div className="lb-skeleton-card card-3" />
      </section>
    );
  }

  /* ---------- Error / Empty State ---------- */
  if (items.length === 0 || loadError) {
    return (
      <div style={{ position: 'relative' }}>
        {fallback}
        <div className="lb-retry-bar">
          <span>Unable to display Lookbook ring.</span>
          <button type="button" onClick={loadData} className="lb-retry-btn">
            Retry
          </button>
        </div>
        {import.meta.env.DEV && (
          <aside className="lb-dev-banner">
            <strong>Lookbook Diagnostic:</strong> 0 usable items loaded. Received {combosDebug?.total || 0} entries.
          </aside>
        )}
      </div>
    );
  }

  const activeItem = items[active] || items[0];
  const isMainInBag = addedIds.includes(activeItem.id);
  const isMainWished = wishlistIds.includes(activeItem.id);

  // Compute pairing for focus view
  let relatedPairs = [];
  let relatedCombo = null;

  if (activeItem.type === 'collection') {
    relatedPairs = collectionProducts.map((product) => ({
      id: product.id,
      product: product.product,
      name: product.name,
      price: product.price,
    }));
  } else if (source === 'products' || activeItem.type === 'product') {
    // Find first combo containing this product
    relatedCombo = combos.find((c) =>
      (c.products || []).some(
        (p) => String(p._id || p.id || p.product?._id || p.product || '') === activeItem.id
      )
    );

    if (relatedCombo) {
      relatedPairs = (relatedCombo.products || [])
        .map((p) => p?.product || p)
        .filter((p) => p && String(p._id || p.id) !== activeItem.id)
        .map((p) => ({
          id: String(p._id || p.id),
          product: p,
          name: p.name || 'Pairing Piece',
          price: Number(p.price || 0),
          img: getProductImageSrc(p),
          category: p.category?.name || 'Jewellery',
        }));
    } else {
      // Fallback: top items from same category
      relatedPairs = items
        .filter((it) => it.id !== activeItem.id && it.category === activeItem.category)
        .slice(0, 3);
    }
  } else {
    // In combo mode, related items are items from the combo
    relatedPairs = activeItem.items || [];
    relatedCombo = activeItem;
  }

  return (
    <section
      ref={rootRef}
      className={[
        'lb',
        grid ? 'is-grid' : '',
        focus ? 'is-focus' : '',
        closing ? 'is-closing' : '',
        drawer ? 'is-drawer' : '',
        hasFollow ? 'has-follow' : '',
      ]
        .filter(Boolean)
        .join(' ')}
      aria-labelledby="lb-title"
    >
      {/* Hidden intro for screen readers (§5) */}
      <div className="lb-intro" aria-hidden="true">
        <h1 id="lb-title">
          <span>Jewellery for your</span> <span>moments.</span>
        </h1>
        <p>
          <span>Vol. 01 · {items.length} pieces we love.</span>{' '}
          <span>Spin the ring, choose a piece, view details.</span>
        </p>
      </div>

      {/* Follow cursor (§13 & v2: 64px, mix-blend-mode: normal) */}
      {hasFollow && (
        <span
          ref={followElRef}
          className={[
            'lb-follow',
            followOn ? 'is-on' : '',
            followView ? 'is-view' : '',
            followLink ? 'is-link' : '',
            S.current.drag ? 'is-drag' : '',
            cursorOverHeadline ? 'is-hidden-headline' : '',
          ]
            .filter(Boolean)
            .join(' ')}
          aria-hidden="true"
        >
          <span className="lb-follow-in">
            <b className="f-drag">Drag</b>
            <b className="f-view">View</b>
          </span>
        </span>
      )}

      {/* Main carousel stage */}
      <div
        ref={stageRef}
        className="lb-stage"
        tabIndex={0}
        role="region"
        aria-roledescription={grid ? 'grid of pieces' : 'carousel'}
        aria-label="Jewellery pieces. Arrow keys turn the ring, Enter views the piece"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onPointerLeave={onPointerLeave}
        onKeyDown={onKeyDown}
      >
        {/* Spotlight following front card (§4) */}
        <div ref={spotlightRef} className="lb-spotlight" aria-hidden="true" />

        {/* Gold dashed bezel ring with watch ticks (§4) */}
        <span ref={ringRef} className="lb-ring" aria-hidden="true" />
        <div ref={ticksRef} className="lb-ticks" aria-hidden="true">
          {items.map((_, i) => (
            <span
              key={i}
              ref={(el) => {
                tickEls.current[i] = el;
              }}
              className="lb-tick"
            />
          ))}
        </div>

        {/* Central typography (§4) */}
        <div ref={loopRef} className="lb-loop" aria-hidden="true">
          <h1 className="lb-title font-display">
            Jewellery for<br />
            your <em>moments.</em>
          </h1>
          <p className="lb-sub">Vol. 01 · {items.length} pieces we love</p>

          {/* Crossfading live detail for the front active piece */}
          <div key={activeItem.id} className="lb-sub-live">
            <span className="lb-sub-cat">{activeItem.category}</span>
            <span className="lb-sub-sep"> · </span>
            <em className="lb-sub-name font-display">{activeItem.name}</em>
            <span className="lb-sub-sep"> · </span>
            <span className="lb-sub-price">{money(activeItem.price)}</span>
          </div>
        </div>

        {/* Models / Cards crowd (§3 & §7) */}
        <div ref={crowdRef} className="lb-crowd">
          {items.map((it, i) => (
            <div
              key={it.id}
              ref={(el) => {
                modelEls.current[i] = el;
              }}
              className={`lb-model${i === active ? ' is-active' : ''}`}
              style={{ '--foot': it.isCutout ? it.foot : 0 }}
            >
              <div
                ref={(el) => {
                  figEls.current[i] = el;
                }}
                className="lb-fig"
              >
                {/* Inner wrapper for 3D cursor tilt on front card */}
                <div
                  ref={(el) => {
                    figInnerEls.current[i] = el;
                  }}
                  className="lb-fig-inner"
                >
                  {it.isCutout && <span className="lb-shadow" aria-hidden="true" />}
                  <img
                    className={it.isCutout ? 'lb-pic' : 'lb-pic is-card'}
                    src={getOptimizedImageUrl(it.image, 480)}
                    srcSet={`${getOptimizedImageUrl(it.image, 360)} 360w, ${getOptimizedImageUrl(
                      it.image,
                      480
                    )} 480w, ${getOptimizedImageUrl(it.image, 720)} 720w`}
                    sizes="(max-width: 809px) 240px, 360px"
                    alt={it.name}
                    draggable={false}
                    decoding="async"
                    loading={i === 0 ? 'eager' : 'lazy'}
                    fetchpriority={i === 0 ? 'high' : 'auto'}
                  />
                  <button
                    type="button"
                    className="lb-hit"
                    tabIndex={i === active ? 0 : -1}
                    data-i={i}
                    aria-label={`Piece ${pad(i + 1)}: ${it.name}, ${money(it.price)}`}
                    onClick={() => onHit(i)}
                  />
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Grid View Labels */}
        <div className="lb-labels" aria-hidden="true">
          {items.map((it, i) => (
            <span
              key={it.id}
              ref={(el) => {
                labelEls.current[i] = el;
              }}
              className={['lb-label lb-cap', i === active ? 'is-on' : ''].filter(Boolean).join(' ')}
              style={{ '--i': i }}
            >
              {pad(i + 1)}&nbsp;&nbsp;{it.name}
            </span>
          ))}
        </div>

        {/* First-visit hint (§4) */}
        {showHint && (
          <div className="lb-hint-pill lb-cap" aria-hidden="true">
            <span className="lb-hint-icon">&larr;</span> Drag to explore <span className="lb-hint-icon">&rarr;</span>
          </div>
        )}

        {/* Gold tinted glint sweep (§4) */}
        <span key={active} className="lb-glint" aria-hidden="true" />

        <span ref={liveRef} className="lb-live" aria-live="polite">
          {`Piece ${active + 1} of ${items.length}: ${activeItem.name}, ${money(activeItem.price)}`}
        </span>
      </div>

      {/* Dock (bottom controls) (§14 & v2: padded inline to avoid floating widgets) */}
      <div className="lb-dock">
        <div className="lb-now">
          <div className="lb-count">
            <span className="lb-cap">
              {pad(active + 1)} / {pad(items.length)}
            </span>
            <button
              type="button"
              className="lb-auto"
              aria-label="Autoplay"
              aria-pressed={auto}
              onClick={toggleAuto}
            >
              <svg className="lb-progress-ring" viewBox="0 0 36 36" aria-hidden="true">
                <circle className="lb-progress-track" cx="18" cy="18" r="16" />
                <circle
                  key={active}
                  className={['lb-progress-value', auto ? 'is-running' : 'is-paused'].join(' ')}
                  cx="18"
                  cy="18"
                  r="16"
                />
              </svg>
              {auto ? <PauseIcon /> : <PlayIcon />}
            </button>
            {/* Auto-rotate toggle: continuous solar-system style orbit (0.7s per step) */}
            <button
              type="button"
              className="lb-auto"
              data-rotate
              aria-label="Auto-rotate ring"
              aria-pressed={autoRotate}
              onClick={toggleAutoRotate}
              title="Auto-rotate ring"
            >
              {autoRotate ? <PauseIcon /> : <PlayIcon />}
            </button>
          </div>
          <p key={active} className="lb-name font-display">
            {activeItem.name}
            <span
              key={`progress-${active}`}
              className={['lb-name-progress', auto ? 'is-running' : 'is-paused'].join(' ')}
            />
          </p>
        </div>

        {/* Centre Dock: 3 Compact Chips (§2) */}
        <div className="lb-dock-chips" role="group" aria-label="Piece quick actions">
          {/* 1. Price Chip with CompareAt */}
          <div className="lb-chip lb-chip-price" aria-label={`Price ${money(activeItem.price)}`}>
            {activeItem.compareAt && activeItem.compareAt > activeItem.price && (
              <span className="lb-chip-compare">{money(activeItem.compareAt)}</span>
            )}
            <span className="lb-chip-amount">{money(activeItem.price)}</span>
          </div>

          {/* 2. Add to bag chip */}
          <button
            type="button"
            className={['lb-chip lb-chip-btn', isMainInBag ? 'is-in-bag' : ''].filter(Boolean).join(' ')}
            aria-label={isMainInBag ? 'Piece in bag' : `Add ${activeItem.name} to bag`}
            onClick={() => handleAddToCart(activeItem.product || activeItem)}
          >
            {isMainInBag ? 'In bag' : '+ Bag'}
          </button>

          {/* 3. Wishlist Heart chip */}
          <button
            type="button"
            className={['lb-chip lb-chip-icon', isMainWished ? 'is-wished' : ''].filter(Boolean).join(' ')}
            aria-label={isMainWished ? 'Remove from wishlist' : 'Save to wishlist'}
            onClick={() => toggleWishlist(activeItem.product || activeItem)}
          >
            <FiHeart size={15} className={isMainWished ? 'fill-current text-rose-500' : ''} />
          </button>
        </div>

        {/* Right Dock: View piece button (§1) */}
        <button
          type="button"
          className="lb-shop"
          aria-label={`View piece: ${activeItem.name}`}
          onClick={openFocus}
        >
          <span className="lb-cap lb-shop-t">View piece</span>
          <span className="lb-shop-dot">
            <PlusIcon />
          </span>
        </button>
      </div>

      {/* Side controls (§1: fixed vertical pill with 64px min-height text spans) */}
      <button
        type="button"
        className="lb-pill lb-looksbtn"
        aria-expanded={drawer}
        aria-controls="lb-drawer"
        onClick={() => {
          dismissHint();
          if (!drawer) {
            if (S.current.focus) closeFocus();
          }
          setDrawer(!drawer);
        }}
      >
        <span className="lb-vertical-txt">Looks</span>
      </button>

      <div className="lb-view" role="group" aria-label="View selection">
        <button
          type="button"
          className="lb-vbtn"
          aria-pressed={!grid}
          onClick={() => setGrid(false)}
        >
          <span className="lb-vertical-txt">Ring</span>
        </button>
        <button
          type="button"
          className="lb-vbtn"
          aria-pressed={grid}
          onClick={() => setGrid(true)}
        >
          <span className="lb-vertical-txt">Grid</span>
        </button>
      </div>

      {/* Lazy-loaded Drawer */}
      <Suspense fallback={null}>
        {drawer && (
          <LookbookDrawer
            drawer={drawer}
            items={items}
            active={active}
            onClose={() => setDrawer(false)}
            onSelect={(i) => {
              jumpTo(i);
              setDrawer(false);
            }}
          />
        )}
      </Suspense>

      {/* Lazy-loaded Focus view + Thermal Receipt Slip */}
      <Suspense fallback={null}>
        {focus && (
          <LookbookFocusSlip
            item={activeItem}
            active={active}
            pairs={relatedPairs}
            comboInfo={relatedCombo}
            addedIds={addedIds}
            closeBtnRef={closeBtnRef}
            focusModelRef={focusModelRef}
            slipRef={slipRef}
            onClose={closeFocus}
            onAddProduct={handleAddToCart}
            onAddAll={handleAddAllToCart}
            onSlipPointerEnter={(e) => {
              if (e.pointerType === 'mouse') S.current.hover = true;
            }}
            onSlipPointerLeave={() => {
              S.current.hover = false;
            }}
          />
        )}
      </Suspense>
    </section>
  );
}
