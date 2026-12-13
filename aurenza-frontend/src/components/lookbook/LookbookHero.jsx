import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../api/axios';
import { getHero } from '../../api/hero';
import { useCart } from '../../context/CartContext';
import { useAuth } from '../../context/AuthContext';
import { getProductImageSrc, normalizeImage } from '../../utils/productImages';
import {
  FIG_RATIO,
  mod,
  shortest,
  measure,
  ringGeometry,
  ringPlace,
} from '../../utils/ringLayout';
import './lookbook.css';

const LookbookFocusSlip = lazy(() => import('./LookbookFocusSlip'));
const LookbookDrawer = lazy(() => import('./LookbookDrawer'));

const STIFF = 140;
const DAMP = 2 * Math.sqrt(STIFF);
const ROTATE_SPEED = 0.34;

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

export const getOptimizedImageUrl = (url, width = 640) => {
  if (!url || typeof url !== 'string') return '';
  if (url.includes('cloudinary.com') && url.includes('/upload/') && !url.includes('/f_auto')) {
    return url.replace('/upload/', `/upload/f_auto,q_auto,c_limit,w_${width}/`);
  }
  return url;
};

let cachedHero = null;

const toProductItem = (p) => {
  const catName =
    typeof p.category === 'object' ? p.category?.name : p.category || 'Jewellery';
  const img = normalizeImage(p.cutoutImage) || getProductImageSrc(p);
  return {
    id: String(p._id || p.id || p.slug),
    product: p,
    name: p.name || 'Jewellery Piece',
    slug: p.slug,
    price: Number(p.price || 0),
    compareAt: p.compareAtPrice ? Number(p.compareAtPrice) : null,
    category: catName,
    metal: p.material || p.metal || '',
    material: p.material || p.metal || '',
    description: p.description || '',
    variants: Array.isArray(p.variants) ? p.variants : [],
    images: Array.isArray(p.images) ? p.images : [img],
    rating: Number(p.rating || 0),
    numReviews: Number(p.numReviews || 0),
    tryOnType: p.tryOnType || 'none',
    stock: typeof p.stock === 'number' ? p.stock : 15,
    image: img,
    cutoutImage: p.cutoutImage || '',
    isCutout: Boolean(p.cutoutImage),
    inStock: typeof p.stock === 'number' ? p.stock > 0 : true,
  };
};

const toHeroItem = (item) => {
  const prodImage = getProductImageSrc({
    name: item.name,
    slug: item.slug,
    category: item.subtitle,
    images: item.images?.length ? item.images : item.image ? [item.image] : [],
  });
  return {
    id: String(item.id),
    name: item.name,
    slug: item.slug || item.id,
    price: Number(item.price || 0),
    compareAt: item.compareAt ? Number(item.compareAt) : null,
    category:
      item.subtitle ||
      (item.type === 'collection'
        ? 'Collection'
        : item.type === 'combo'
        ? 'Suite'
        : 'Jewellery'),
    material: item.material || '',
    metal: item.material || '',
    description: item.description || '',
    variants: Array.isArray(item.variants) ? item.variants : [],
    images: item.images?.length ? item.images : [prodImage],
    rating: Number(item.rating || 0),
    numReviews: Number(item.numReviews || 0),
    tryOnType: item.tryOnType || 'none',
    stock: typeof item.stock === 'number' ? item.stock : item.inStock === false ? 0 : 12,
    image: normalizeImage(item.cutout) || prodImage,
    cutoutImage: item.cutout || '',
    isCutout: Boolean(item.cutout),
    inStock: item.inStock !== false,
    href: item.href,
    type: item.type,
    product:
      item.type === 'product'
        ? {
            _id: item.id,
            slug: item.slug || item.id,
            name: item.name,
            price: item.price,
            compareAtPrice: item.compareAt,
            material: item.material,
            description: item.description,
            variants: Array.isArray(item.variants) ? item.variants : [],
            tryOnType: item.tryOnType || 'none',
            images: item.images?.length ? item.images : [prodImage],
            stock: typeof item.stock === 'number' ? item.stock : item.inStock === false ? 0 : 12,
            category: { name: item.subtitle || 'Jewellery' },
          }
        : null,
    items: [],
  };
};

export default function LookbookHero({
  source = 'api',
  previewItems = null,
  fallback = null,
  embedded = false,
}) {
  const { addToCart } = useCart();
  const { isWished, toggleWishlist } = useAuth();

  const [items, setItems] = useState(null);
  const [active, setActiveState] = useState(0);
  const [hoveredIdx, setHoveredIdx] = useState(null);
  const [grid, setGridState] = useState(false);
  const [focus, setFocus] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [autoRotate, setAutoRotateState] = useState(() => !reduced());
  const [addedIds, setAddedIds] = useState([]);
  const [loadError, setLoadError] = useState(false);
  const [collectionProducts, setCollectionProducts] = useState([]);

  const rootRef = useRef(null);
  const stageRef = useRef(null);
  const crowdRef = useRef(null);
  const ringRef = useRef(null);
  const modelEls = useRef([]);
  const figInnerEls = useRef([]);
  const focusModelRef = useRef(null);
  const slipRef = useRef(null);
  const closeBtnRef = useRef(null);
  const liveRef = useRef(null);

  const S = useRef({
    pos: reduced() ? 0 : -0.35,
    goal: 0,
    vel: 0,
    raf: 0,
    last: 0,
    drag: false,
    st: null,
    dragEnd: 0,
    N: 0,
    active: 0,
    grid: false,
    focus: false,
    drawer: false,
    autoRotate: !reduced(),
    hover: false,
    visible: true,
    lastPointerMove: 0,
    lastClientX: -9999,
    lastClientY: -9999,
    m: null,
    g: null,
    dirty: true,
  });

  S.current.grid = grid;
  S.current.focus = focus;
  S.current.drawer = drawer;
  S.current.autoRotate = autoRotate;

  const loadData = useCallback(() => {
    setLoadError(false);
    if (source === 'static') {
      const mapped = (previewItems || []).map(toHeroItem).filter((item) => item.image);
      setItems(mapped);
      S.current.N = mapped.length;
      return () => {};
    }

    const controller = new AbortController();
    if (cachedHero) {
      const rawItems = Array.isArray(cachedHero.items) ? cachedHero.items : [];
      const mapped = rawItems.map(toHeroItem).filter((item) => item.image);
      setItems(mapped);
      S.current.N = mapped.length;
      return () => controller.abort();
    }

    getHero({ signal: controller.signal })
      .then((res) => {
        if (controller.signal.aborted) return;
        const payload = res.data || {};
        const rawItems = Array.isArray(payload.items) ? payload.items : [];
        if (rawItems.length > 0) cachedHero = payload;
        const mapped = rawItems.map(toHeroItem).filter((item) => item.image);
        setItems(mapped);
        S.current.N = mapped.length;
        if (mapped.length === 0) setLoadError(false);
      })
      .catch((err) => {
        if (!controller.signal.aborted) {
          console.error('Failed to load showcase:', err);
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
    api
      .get(`/products?category=${encodeURIComponent(activeItem.id)}&limit=4`, { signal: controller.signal })
      .then((response) => {
        const raw = toList(response.data);
        setCollectionProducts(raw.slice(0, 4).map(toProductItem));
      })
      .catch(() => {
        if (!controller.signal.aborted) setCollectionProducts([]);
      });
    return () => controller.abort();
  }, [items, active]);

  const layout = useCallback(() => {
    const s = S.current;
    const { m, N } = s;
    if (!m || !N || s.grid) return;

    const g = s.g;
    const ring = ringRef.current;
    if (ring) {
      ring.style.top = `${g.cy.toFixed(1)}px`;
      ring.style.width = `${(g.rx * 2).toFixed(1)}px`;
      ring.style.height = `${(g.ry * 2).toFixed(1)}px`;
    }

    for (let i = 0; i < N; i++) {
      const p = ringPlace(i, s.pos, N, m, g);
      const el = modelEls.current[i];
      if (el) {
        const half = (m.modelH * FIG_RATIO * p.s) / 2;
        const off = p.x + half < -16 || p.x - half > m.W + 16 || p.opacity <= 0.01;
        el.style.opacity = off ? '0' : String(p.opacity);
        el.style.visibility = off ? 'hidden' : 'visible';
        el.style.pointerEvents = off ? 'none' : 'auto';
        el.style.transform = `perspective(1500px) translate3d(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px,${p.tz.toFixed(1)}px) translate(-50%, -50%) rotateY(${p.rotY.toFixed(2)}deg) rotateX(${p.rotX.toFixed(2)}deg) scale(${p.s.toFixed(4)})`;
        el.style.filter = p.blur > 0.05 ? `blur(${p.blur.toFixed(1)}px)` : 'none';
        el.style.zIndex = p.z;
      }
    }
  }, []);

  const tick = useCallback(
    (t) => {
      const s = S.current;
      s.raf = 0;
      const dt = s.last ? Math.min(0.034, (t - s.last) / 1000) : 1 / 60;
      s.last = t;
      let moving = false;

      if (
        s.autoRotate &&
        !s.hover &&
        !s.drag &&
        !s.focus &&
        !s.grid &&
        !s.drawer &&
        s.visible &&
        s.N
      ) {
        s.goal += dt * ROTATE_SPEED;
        moving = true;
      }

      if (s.drag) {
        const alpha = Math.min(1, dt * 26);
        const prevPos = s.pos;
        s.pos += (s.goal - s.pos) * alpha;
        s.vel = dt > 0 ? (s.pos - prevPos) / dt : 0;
        const newActive = mod(Math.round(s.pos), s.N);
        if (newActive !== s.active) {
          s.active = newActive;
          setActiveState(newActive);
        }
        moving = true;
      } else if (reduced()) {
        s.pos = s.goal;
        s.vel = 0;
        const newActive = mod(Math.round(s.pos), s.N);
        if (newActive !== s.active) {
          s.active = newActive;
          setActiveState(newActive);
        }
      } else if (!s.hover || Math.abs(s.pos - s.goal) > 1e-3) {
        const h = dt / 3;
        for (let k = 0; k < 3; k++) {
          const acc = -STIFF * (s.pos - s.goal) - DAMP * s.vel;
          s.vel += acc * h;
          s.pos += s.vel * h;
        }
        const newActive = mod(Math.round(s.pos), s.N);
        if (newActive !== s.active) {
          s.active = newActive;
          setActiveState(newActive);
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
    if (!s.raf && s.visible && !s.grid) {
      s.raf = requestAnimationFrame(tick);
    }
  }, [tick]);

  useEffect(() => {
    const el = stageRef.current;
    const root = rootRef.current;
    if (!el || !root || !items?.length || grid) return undefined;

    const s = S.current;
    const runMeasure = () => {
      if (!el.clientWidth || !el.clientHeight) return;
      const m = measure(el.clientWidth, el.clientHeight);
      s.m = m;
      s.g = ringGeometry(m);
      el.style.setProperty('--model-h', `${m.modelH}px`);
      s.dirty = true;
      kick();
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
  }, [items, grid, kick]);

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

  const toggleAutoRotate = () => {
    const on = !S.current.autoRotate;
    S.current.autoRotate = on;
    setAutoRotateState(on);
    try {
      sessionStorage.setItem('az_lookbook_autorotate', on ? '0' : '1');
    } catch {}
    if (on) kick();
  };

  const handleCardEnter = useCallback((idx) => {
    const s = S.current;
    if (s.grid || s.focus || s.drag) return;
    if (performance.now() - s.dragEnd < 180) return;
    if (performance.now() - s.lastPointerMove > 180) return;
    s.hover = true;
    s.goal = s.pos;
    s.vel = 0;
    setHoveredIdx(idx);
  }, []);

  const handleCardLeave = useCallback(
    (idx) => {
      const s = S.current;
      s.hover = false;
      setHoveredIdx(null);
      const inner = figInnerEls.current[idx];
      if (inner) {
        inner.style.transform = 'perspective(900px) rotateX(0deg) rotateY(0deg)';
      }
      if (s.autoRotate) kick();
    },
    [kick]
  );

  const setGrid = (on) => {
    const s = S.current;
    if (on === s.grid || s.focus) return;
    s.grid = on;
    setGridState(on);
    s.dirty = true;
    if (!on) {
      requestAnimationFrame(() => kick());
    }
  };

  const openFocus = useCallback(() => {
    const s = S.current;
    if (s.focus) return;
    setDrawer(false);
    setFocus(true);
  }, []);

  useLayoutEffect(() => {
    if (!focus) return;
    closeBtnRef.current?.focus({ preventScroll: true });
  }, [focus]);

  const closeFocus = useCallback(() => {
    const s = S.current;
    if (!s.focus) return;
    s.hover = false;
    setHoveredIdx(null);
    setFocus(false);
    stageRef.current?.focus({ preventScroll: true });
    if (s.autoRotate) kick();
  }, [kick]);

  const onPointerDown = (e) => {
    const s = S.current;
    if (s.focus || s.grid || (e.pointerType === 'mouse' && e.button !== 0)) return;
    s.st = {
      x: e.clientX,
      y: e.clientY,
      goal: s.pos,
      id: e.pointerId,
      trail: [{ x: e.clientX, t: performance.now() }],
    };
  };

  const onPointerMove = (e) => {
    const s = S.current;
    if (
      Math.abs(e.clientX - s.lastClientX) > 1 ||
      Math.abs(e.clientY - s.lastClientY) > 1
    ) {
      s.lastClientX = e.clientX;
      s.lastClientY = e.clientY;
      s.lastPointerMove = performance.now();
    }

    const st = s.st;
    if (!st || e.pointerId !== st.id) return;
    const dx = e.clientX - st.x;
    const dy = e.clientY - st.y;

    if (!s.drag) {
      if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) {
        s.st = null;
        return;
      }
      if (Math.abs(dx) > 4) {
        s.drag = true;
        s.hover = false;
        setHoveredIdx(null);
        stageRef.current?.classList.add('is-dragging');
        stageRef.current?.setPointerCapture?.(e.pointerId);
      } else {
        return;
      }
    }

    const now = performance.now();
    st.trail.push({ x: e.clientX, t: now });
    while (st.trail.length > 5 && now - st.trail[0].t > 120) st.trail.shift();
    if (s.m?.dragPx) {
      s.goal = st.goal - dx / s.m.dragPx;
      kick();
    }
  };

  const onPointerUp = (e) => {
    const s = S.current;
    const st = s.st;
    if (!st || e.pointerId !== st.id) return;
    s.st = null;
    if (!s.drag) return;

    s.drag = false;
    s.hover = false;
    stageRef.current?.classList.remove('is-dragging');
    try {
      stageRef.current?.releasePointerCapture?.(e.pointerId);
    } catch {}

    const first = st.trail[0];
    const last = st.trail[st.trail.length - 1];
    const dtMs = Math.max(16, last.t - first.t);
    const vPxPerMs = (last.x - first.x) / dtMs;
    const dragPx = s.m?.dragPx || 100;
    const flingSlots = -(vPxPerMs * 240) / dragPx;
    const target = Math.round(s.goal + Math.max(-6, Math.min(6, flingSlots)));

    s.dragEnd = performance.now();
    goTo(target);
  };

  const onPointerLeave = () => {
    S.current.hover = false;
    setHoveredIdx(null);
    figInnerEls.current.forEach((inner) => {
      if (inner) inner.style.transform = 'perspective(900px) rotateX(0deg) rotateY(0deg)';
    });
    if (S.current.autoRotate) kick();
  };

  const onHit = (i) => {
    const s = S.current;
    if (performance.now() - s.dragEnd < 220) return;
    const d = shortest(i, s.active, s.N);
    if (d !== 0) {
      goTo(Math.round(s.goal) + d);
    }
    setActive(i);
    openFocus();
  };

  const onKeyDown = (e) => {
    const s = S.current;
    if (s.focus || s.grid) return;
    const k = e.key;
    if (k === 'ArrowRight' || k === 'ArrowLeft') {
      e.preventDefault();
      (k === 'ArrowRight' ? next : prev)();
    } else if (k === 'Enter' && e.target === e.currentTarget) {
      e.preventDefault();
      openFocus();
    }
  };

  useEffect(() => {
    const el = stageRef.current;
    if (!el || grid) return undefined;
    let wheelSnapTimer = 0;
    const onWheel = (e) => {
      const s = S.current;
      if (s.focus || s.grid) return;
      const horizontal = Math.abs(e.deltaX) > Math.abs(e.deltaY);
      const useShift = e.shiftKey && Math.abs(e.deltaY) > 0;
      if (!horizontal && !useShift) return;

      e.preventDefault();
      const delta = horizontal ? e.deltaX : e.deltaY;
      s.hover = false;
      s.goal += delta / 180;
      setActive(Math.round(s.goal));
      kick();

      clearTimeout(wheelSnapTimer);
      wheelSnapTimer = setTimeout(() => {
        if (!s.drag && !s.focus) {
          goTo(Math.round(s.goal));
        }
      }, 160);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      clearTimeout(wheelSnapTimer);
      el.removeEventListener('wheel', onWheel);
    };
  }, [items, grid, goTo, setActive, kick]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') {
        if (S.current.focus) closeFocus();
        else if (S.current.drawer) setDrawer(false);
      } else if (S.current.focus && e.key === 'ArrowRight') {
        next();
      } else if (S.current.focus && e.key === 'ArrowLeft') {
        prev();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [closeFocus, next, prev]);

  const handleAddToCart = async (product, variantSku) => {
    const pId = String(product?._id || product?.id || product?.slug);
    if (!pId) return;
    try {
      await addToCart(product, 1, variantSku);
      setAddedIds((prev) => (prev.includes(pId) ? prev : [...prev, pId]));
    } catch (err) {
      toast.error(err?.userMessage || err?.message || 'Select an option on the product page.');
    }
  };

  const handleAddAllToCart = async (slipItems) => {
    const fresh = slipItems.filter((it) => !addedIds.includes(it.id));
    if (!fresh.length) return;
    let addedCount = 0;
    for (const it of fresh) {
      try {
        const prod = it.product || it;
        const firstVar = (prod.variants || []).find((v) => v.isActive !== false && v.stock > 0)?.sku;
        await addToCart(prod, 1, firstVar, { openBag: false, silent: true });
        addedCount++;
      } catch {
        // skip unavailable
      }
    }
    if (addedCount > 0) {
      setAddedIds((prev) => [...prev, ...fresh.map((f) => f.id)]);
      toast.success(`${addedCount} pieces added to your bag.`);
    }
  };

  if (items === null) {
    return (
      <section className="lb lb-skeleton" aria-busy="true" aria-label="Loading Signature Archive">
        <div className="lb-skeleton-box">
          <div className="lb-skeleton-card card-2" />
          <div className="lb-skeleton-card card-1" />
          <div className="lb-skeleton-card card-3" />
        </div>
      </section>
    );
  }

  if (items.length === 0 || loadError) {
    return (
      <div className="relative">
        {fallback}
        <div className="lb-retry-bar">
          <span>Unable to load archive plates.</span>
          <button type="button" onClick={loadData} className="lb-retry-btn">
            Retry
          </button>
        </div>
      </div>
    );
  }

  const activeItem = items[active] || items[0];
  const isMainInBag = addedIds.includes(activeItem.id);
  const isMainWished = isWished(activeItem.id);

  const relatedPairs =
    activeItem.type === 'collection'
      ? collectionProducts
      : items
          .filter((it) => it.id !== activeItem.id && it.category === activeItem.category)
          .concat(items.filter((it) => it.id !== activeItem.id && it.category !== activeItem.category))
          .slice(0, 3);

  return (
    <section
      ref={rootRef}
      className={[
        'lb',
        embedded ? 'is-embedded' : '',
        grid ? 'is-grid' : '',
        focus ? 'is-focus' : '',
        drawer ? 'is-drawer' : '',
        hoveredIdx !== null ? 'is-ring-paused' : '',
      ]
        .filter(Boolean)
        .join(' ')}
      aria-labelledby="lb-title"
    >
      <div className="lb-shell">
        <header className="lb-crown">
          <div className="lb-crown-copy">
            <p className="lb-crown-kicker">Numbered Lookbook</p>
            {embedded ? (
              <h2 id="lb-title" className="lb-title font-display">
                Plates in Full Rotation
              </h2>
            ) : (
              <h1 id="lb-title" className="lb-title font-display">
                Plates in Full Rotation
              </h1>
            )}
            <p className="lb-crown-whisper">
              Drag horizontally to rotate · Hover any plate to pause · Select a plate to inspect
            </p>
          </div>

          <div className="lb-crown-controls">
            <div className="lb-segmented" role="group" aria-label="View mode">
              <button
                type="button"
                className="lb-seg-btn"
                aria-pressed={!grid}
                onClick={() => setGrid(false)}
              >
                3D Orbit
              </button>
              <button
                type="button"
                className="lb-seg-btn"
                aria-pressed={grid}
                onClick={() => setGrid(true)}
              >
                Gallery
              </button>
            </div>

            {!grid && (
              <button
                type="button"
                className="lb-control-btn"
                aria-pressed={autoRotate}
                aria-label={autoRotate ? 'Pause rotation' : 'Resume rotation'}
                onClick={toggleAutoRotate}
              >
                <span>{autoRotate ? 'Pause' : 'Play'}</span>
              </button>
            )}

            <button
              type="button"
              className="lb-control-btn"
              aria-expanded={drawer}
              aria-controls="lb-drawer"
              onClick={() => {
                if (!drawer && S.current.focus) closeFocus();
                setDrawer(!drawer);
              }}
            >
              <span>Index ({pad(items.length)})</span>
            </button>
          </div>
        </header>

        {grid ? (
          <div className="lb-gallery-grid" role="region" aria-label="Archive plate gallery">
            {items.map((it, i) => (
              <button
                key={it.id}
                type="button"
                onClick={() => {
                  setActive(i);
                  openFocus();
                }}
                className={`lb-gallery-card ${i === active ? 'is-selected' : ''}`}
              >
                <div className="lb-gallery-media">
                  <img
                    src={getOptimizedImageUrl(it.image, 640)}
                    alt={it.name}
                    loading="lazy"
                    decoding="async"
                  />
                </div>
                <div className="lb-gallery-info">
                  <span className="lb-gallery-cat">{it.category}</span>
                  <h3 className="lb-gallery-name font-display">{it.name}</h3>
                  <div className="lb-gallery-price">
                    <span>{money(it.price)}</span>
                    {it.compareAt && it.compareAt > it.price && (
                      <span className="lb-gallery-compare">{money(it.compareAt)}</span>
                    )}
                  </div>
                </div>
              </button>
            ))}
          </div>
        ) : (
          <div
            ref={stageRef}
            className="lb-stage"
            tabIndex={0}
            role="region"
            aria-roledescription="3D carousel"
            aria-label="Workshop plates carousel. Drag to rotate, hover a piece to pause, click to inspect details"
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            onPointerLeave={onPointerLeave}
            onKeyDown={onKeyDown}
          >
            <span ref={ringRef} className="lb-ring" aria-hidden="true" />

            <div ref={crowdRef} className="lb-crowd">
              {items.map((it, i) => {
                const isHovered = hoveredIdx === i;
                return (
                  <div
                    key={it.id}
                    ref={(el) => {
                      modelEls.current[i] = el;
                    }}
                    className={`lb-model${i === active ? ' is-active' : ''}${isHovered ? ' is-hovered' : ''}`}
                  >
                    <div className="lb-fig">
                      <div
                        ref={(el) => {
                          figInnerEls.current[i] = el;
                        }}
                        className="lb-fig-inner"
                      >
                        <img
                          className="lb-pic"
                          src={getOptimizedImageUrl(it.image, 640)}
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
                          aria-label={`Inspect ${it.name}, ${money(it.price)}`}
                          onPointerEnter={(e) => {
                            if (e.pointerType === 'mouse') handleCardEnter(i);
                          }}
                          onPointerLeave={(e) => {
                            if (e.pointerType === 'mouse') handleCardLeave(i);
                          }}
                          onClick={() => onHit(i)}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <button
              type="button"
              className="lb-orbital-arrow is-prev"
              onClick={prev}
              aria-label="Previous piece"
            >
              <ChevronLeft size={18} strokeWidth={1.5} />
            </button>
            <button
              type="button"
              className="lb-orbital-arrow is-next"
              onClick={next}
              aria-label="Next piece"
            >
              <ChevronRight size={18} strokeWidth={1.5} />
            </button>

            <span ref={liveRef} className="lb-live" aria-live="polite">
              {`Plate ${active + 1} of ${items.length}: ${activeItem.name}, ${money(activeItem.price)}`}
            </span>
          </div>
        )}

        <div className="lb-dock">
          <div className="lb-now">
            <div className="lb-count">
              <span className="lb-count-num">
                {pad(active + 1)} / {pad(items.length)}
              </span>
              <span className="lb-count-sep" aria-hidden="true" />
              <span>{activeItem.category}</span>
              {!grid && (
                <>
                  <span className="lb-count-sep" aria-hidden="true" />
                  <span className="lb-orbit-state">
                    {hoveredIdx !== null
                      ? 'Paused on hover'
                      : autoRotate
                      ? 'Rotating'
                      : 'Manual'}
                  </span>
                </>
              )}
            </div>
            <p key={activeItem.id} className="lb-name font-display">
              {activeItem.name}
            </p>
          </div>

          <div className="lb-dock-actions" role="group" aria-label="Active plate actions">
            <div className="lb-price-tag" aria-label={`Price ${money(activeItem.price)}`}>
              <span className="lb-chip-amount">{money(activeItem.price)}</span>
              {activeItem.compareAt && activeItem.compareAt > activeItem.price && (
                <span className="lb-chip-compare">{money(activeItem.compareAt)}</span>
              )}
            </div>

            <button
              type="button"
              className={['lb-dock-icon', isMainWished ? 'is-wished' : ''].filter(Boolean).join(' ')}
              aria-label={isMainWished ? 'Remove from saved' : 'Save plate'}
              onClick={() => toggleWishlist(activeItem.id)}
            >
              {isMainWished ? 'Saved' : 'Save'}
            </button>

            <button
              type="button"
              className={['lb-dock-btn', isMainInBag ? 'is-in-bag' : ''].filter(Boolean).join(' ')}
              aria-label={isMainInBag ? 'Open plate showcase' : `Add ${activeItem.name} to bag`}
              onClick={() => {
                if (activeItem.variants?.length) {
                  openFocus();
                } else {
                  handleAddToCart(activeItem.product || activeItem);
                }
              }}
            >
              {activeItem.variants?.length ? 'Select option' : isMainInBag ? 'In bag' : 'Add to bag'}
            </button>

            <button
              type="button"
              className="lb-inspect-cta"
              aria-label={`Inspect ${activeItem.name}`}
              onClick={openFocus}
            >
              Quick Inspect
            </button>
          </div>
        </div>
      </div>

      <Suspense fallback={null}>
        {drawer && (
          <LookbookDrawer
            drawer={drawer}
            items={items}
            active={active}
            onClose={() => setDrawer(false)}
            onSelect={(i) => {
              if (grid) {
                setActive(i);
                setDrawer(false);
                openFocus();
              } else {
                jumpTo(i);
                setDrawer(false);
              }
            }}
          />
        )}
      </Suspense>

      <Suspense fallback={null}>
        {focus && (
          <LookbookFocusSlip
            item={activeItem}
            active={active}
            totalCount={items.length}
            pairs={relatedPairs}
            addedIds={addedIds}
            isWished={isMainWished}
            closeBtnRef={closeBtnRef}
            focusModelRef={focusModelRef}
            slipRef={slipRef}
            onClose={closeFocus}
            onPrev={prev}
            onNext={next}
            onAddProduct={handleAddToCart}
            onAddAll={handleAddAllToCart}
            onToggleWishlist={(p) => toggleWishlist(p?._id || p?.id || activeItem.id)}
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
