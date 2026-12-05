import { useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { EASE } from './ui/Primitives';

const MODES = [
  { key: 'day', label: 'Daylight' },
  { key: 'evening', label: 'Evening' },
  { key: 'flash', label: 'Flash' },
];

const LightStage = ({ src, alt }) => {
  const [mode, setMode] = useState('day');
  const [loupe, setLoupe] = useState(false);
  const frameRef = useRef(null);

  const move = (e) => {
    const el = frameRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const x = (((e.clientX - r.left) / r.width) * 100).toFixed(1);
    const y = (((e.clientY - r.top) / r.height) * 100).toFixed(1);
    el.style.setProperty('--lx', `${x}%`);
    el.style.setProperty('--ly', `${y}%`);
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
      >
        <AnimatePresence mode="wait" initial={false}>
          <motion.img
            key={src}
            src={src}
            alt={alt}
            data-mode={mode}
            data-loupe={loupe}
            initial={{ opacity: 0, scale: 1.03 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{
              opacity: { duration: 0.35 },
              scale: { duration: 0.65, ease: EASE },
            }}
            className="lightstage-img"
            draggable={false}
          />
        </AnimatePresence>
        <span className="lightstage-loupe-tag" aria-hidden="true">
          {loupe ? '2× Loupe Active' : 'Click or hover to inspect'}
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
          className={`lightstage-loupe-btn${loupe ? ' is-active' : ''}`}
        >
          {loupe ? 'Exit Zoom (2×)' : 'Zoom 2× Loupe'}
        </button>
      </div>
    </div>
  );
};

export default LightStage;