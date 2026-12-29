import { useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, ZoomIn, ZoomOut } from 'lucide-react';
import { EASE } from './ui/Primitives';

const MODES = [
  { key: 'day', label: 'Daylight' },
  { key: 'evening', label: 'Evening' },
  { key: 'flash', label: 'Flash' },
];

const LightStage = ({ src, alt, images = [], activeIndex = 0, onSelectIndex }) => {
  const [mode, setMode] = useState('day');
  const [loupe, setLoupe] = useState(false);
  const frameRef = useRef(null);
  const touchStartX = useRef(null);

  const hasGallery = Array.isArray(images) && images.length > 1 && typeof onSelectIndex === 'function';

  const move = (e) => {
    const el = frameRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const x = (((e.clientX - r.left) / r.width) * 100).toFixed(1);
    const y = (((e.clientY - r.top) / r.height) * 100).toFixed(1);
    el.style.setProperty('--lx', `${x}%`);
    el.style.setProperty('--ly', `${y}%`);
  };

  const handleStep = (delta) => {
    if (!hasGallery) return;
    const next = (activeIndex + delta + images.length) % images.length;
    onSelectIndex(next);
  };

  const handleTouchStart = (e) => {
    if (!hasGallery) return;
    touchStartX.current = e.touches?.[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e) => {
    if (!hasGallery || touchStartX.current === null) return;
    const endX = e.changedTouches?.[0]?.clientX ?? null;
    if (endX !== null) {
      const dx = endX - touchStartX.current;
      if (Math.abs(dx) > 45) {
        handleStep(dx < 0 ? 1 : -1);
      }
    }
    touchStartX.current = null;
  };

  return (
    <div>
      <div
        ref={frameRef}
        className={`lightstage-frame${loupe ? ' is-loupe' : ''}`}
        data-loupe={loupe}
        onClick={() => setLoupe((prev) => !prev)}
        onPointerMove={move}
        onPointerLeave={() => {
          frameRef.current?.style.setProperty('--lx', '50%');
          frameRef.current?.style.setProperty('--ly', '50%');
        }}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        <AnimatePresence mode="wait" initial={false}>
          <motion.img
            key={src}
            src={src}
            alt={alt}
            data-mode={mode}
            data-loupe={loupe}
            initial={{ opacity: 0, scale: 1.02 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{
              opacity: { duration: 0.3 },
              scale: { duration: 0.55, ease: EASE },
            }}
            className="lightstage-img"
            draggable={false}
          />
        </AnimatePresence>

        {hasGallery && (
          <>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleStep(-1);
              }}
              aria-label="Previous image"
              className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-[rgba(26,32,41,0.9)] border border-[var(--color-border-strong)] grid place-items-center text-[var(--color-ink)] hover:border-[var(--color-accent)] hover:bg-[var(--color-primary)] cursor-pointer transition-colors"
            >
              <ChevronLeft size={18} strokeWidth={1.5} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleStep(1);
              }}
              aria-label="Next image"
              className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-[rgba(26,32,41,0.9)] border border-[var(--color-border-strong)] grid place-items-center text-[var(--color-ink)] hover:border-[var(--color-accent)] hover:bg-[var(--color-primary)] cursor-pointer transition-colors"
            >
              <ChevronRight size={18} strokeWidth={1.5} aria-hidden="true" />
            </button>
          </>
        )}

        <span className="lightstage-loupe-tag" aria-hidden="true">
          {loupe ? '2× Loupe Active' : 'Tap to zoom'}
        </span>
      </div>

      <div className="flex items-center justify-between gap-3 flex-wrap mb-2">
        <div
          role="radiogroup"
          aria-label="Lighting preview"
          className="lightstage-controls"
        >
          {MODES.map(({ key, label }) => {
            const on = key === mode;
            return (
              <button
                type="button"
                key={key}
                role="radio"
                aria-checked={on}
                onClick={() => setMode(key)}
                className="lightstage-mode-btn"
              >
                {label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setLoupe((prev) => !prev)}
          aria-pressed={loupe}
          className={`lightstage-loupe-btn inline-flex items-center gap-1.5${loupe ? ' is-active' : ''}`}
        >
          {loupe ? (
            <>
              <ZoomOut size={15} strokeWidth={1.5} aria-hidden="true" />
              <span>Exit zoom</span>
            </>
          ) : (
            <>
              <ZoomIn size={15} strokeWidth={1.5} aria-hidden="true" />
              <span>Zoom 2×</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
};

export default LightStage;