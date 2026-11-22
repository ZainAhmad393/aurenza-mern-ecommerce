import { useEffect, useState } from 'react';
import { AnimatePresence, animate, motion, useMotionTemplate, useMotionValue, useReducedMotion } from 'framer-motion';
import { FiSun, FiMoon, FiZap } from 'react-icons/fi';
import { EASE } from './ui/Primitives';

const MODES = [
  { key: 'day', label: 'Daylight', Icon: FiSun, filter: 'none', glint: 0.18 },
  { key: 'evening', label: 'Evening', Icon: FiMoon, filter: 'brightness(.72) contrast(1.15) sepia(.35) saturate(1.3)', glint: 0.48 },
  { key: 'flash', label: 'Flash', Icon: FiZap, filter: 'brightness(1.15) contrast(1.25) saturate(1.15)', glint: 0.9 },
];

const SPARKLES = [[16, 22], [74, 16], [42, 38], [84, 56], [26, 68], [62, 76], [50, 28]];

const STAR = 'polygon(50% 0, 61% 35%, 98% 35%, 68% 57%, 79% 91%, 50% 70%, 21% 91%, 32% 57%, 2% 35%, 39% 35%)';

const LightStage = ({ src, alt }) => {
  const [mode, setMode] = useState('day');
  const [hover, setHover] = useState(false);
  const reduce = useReducedMotion();
  const m = MODES.find((x) => x.key === mode);

  const mx = useMotionValue(32);
  const my = useMotionValue(38);
  const origin = useMotionTemplate`${mx}% ${my}%`;
  const glint = useMotionTemplate`radial-gradient(circle at ${mx}% ${my}%, rgba(255,246,214,${m.glint}) 0%, transparent 42%)`;
  const band = useMotionTemplate`linear-gradient(108deg, transparent calc(${mx}% - 16%), rgba(255,246,214,${m.glint * 0.75}) ${mx}%, transparent calc(${mx}% + 16%))`;

  useEffect(() => {
    if (hover || reduce) return;
    const c = animate(mx, [22, 78], {
      duration: 4.2,
      repeat: Infinity,
      repeatType: 'reverse',
      ease: 'easeInOut',
    });
    return () => c.stop();
  }, [hover, reduce, mx]);

  const move = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    mx.set(((e.clientX - r.left) / r.width) * 100);
    my.set(((e.clientY - r.top) / r.height) * 100);
  };

  return (
    <div>
      <div
        className="relative aspect-square rounded-3xl overflow-hidden mb-5 cursor-zoom-in group"
        onPointerEnter={() => setHover(true)}
        onPointerMove={move}
        onPointerLeave={() => setHover(false)}
        style={{
          touchAction: 'pan-y',
          boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)',
          border: '1px solid var(--border-subtle)',
        }}
      >
        <AnimatePresence mode="wait" initial={false}>
          <motion.img
            key={src}
            src={src}
            alt={alt}
            initial={{ opacity: 0, scale: 1.05 }}
            animate={{
              opacity: 1,
              scale: hover && !reduce ? 1.55 : 1.02,
            }}
            exit={{ opacity: 0 }}
            transition={{
              opacity: { duration: 0.35 },
              scale: { duration: 0.7, ease: EASE },
            }}
            style={{
              filter: m.filter,
              transition: 'filter 0.7s cubic-bezier(0.22, 1, 0.36, 1)',
              transformOrigin: origin,
            }}
            className="w-full h-full object-cover will-change-transform"
            draggable={false}
          />
        </AnimatePresence>

        {/* soft vignette */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background: 'radial-gradient(ellipse at center, transparent 40%, rgba(0,0,0,0.18) 100%)',
          }}
        />

        {/* evening warm glow from below */}
        <div
          className="absolute inset-0 pointer-events-none transition-opacity duration-700"
          style={{
            opacity: mode === 'evening' ? 1 : 0,
            background: 'radial-gradient(ellipse at 50% 110%, rgba(255,140,50,.38), transparent 68%)',
          }}
        />

        {/* moving highlight */}
        <motion.div
          aria-hidden
          className="absolute inset-0 pointer-events-none"
          style={{ background: glint, mixBlendMode: 'screen' }}
        />
        <motion.div
          aria-hidden
          className="absolute inset-0 pointer-events-none"
          style={{ background: band, mixBlendMode: 'screen' }}
        />

        {/* flash sparkles */}
        <AnimatePresence>
          {mode === 'flash' && !reduce &&
            SPARKLES.map(([x, y], i) => (
              <motion.span
                key={i}
                aria-hidden
                initial={{ opacity: 0, scale: 0.3 }}
                animate={{ opacity: [0, 1, 0], scale: [0.3, 1.1, 0.3] }}
                exit={{ opacity: 0 }}
                transition={{
                  duration: 2.1,
                  repeat: Infinity,
                  delay: i * 0.28,
                  ease: 'easeInOut',
                }}
                className="absolute w-3 h-3 pointer-events-none"
                style={{
                  left: `${x}%`,
                  top: `${y}%`,
                  background: '#fff8e0',
                  clipPath: STAR,
                  filter: 'drop-shadow(0 0 4px rgba(255,246,214,0.8))',
                }}
              />
            ))}
        </AnimatePresence>
      </div>

      {/* lighting controls */}
      <div className="flex items-center justify-between gap-4 flex-wrap mb-2">
        <div
          role="radiogroup"
          aria-label="Lighting"
          className="flex gap-1 p-1 rounded-full"
          style={{ border: '1px solid var(--border-subtle)', background: 'var(--bg-secondary)' }}
        >
          {MODES.map(({ key, label, Icon }) => {
            const on = key === mode;
            return (
              <button
                key={key}
                role="radio"
                aria-checked={on}
                onClick={() => setMode(key)}
                className="relative px-4 py-2 text-sm rounded-full inline-flex items-center gap-2 transition-colors"
                style={{ color: on ? 'var(--bg-primary)' : 'var(--text-secondary)' }}
              >
                {on && (
                  <motion.span
                    layoutId="light-pill"
                    className="absolute inset-0 rounded-full"
                    style={{ background: 'var(--champagne-gold)' }}
                    transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                  />
                )}
                <Icon className="relative w-4 h-4" aria-hidden />
                <span className="relative font-medium">{label}</span>
              </button>
            );
          })}
        </div>

        <p className="text-xs tracking-wide" style={{ color: 'var(--text-muted)' }}>
          Move across the piece to catch the light
        </p>
      </div>
    </div>
  );
};

export default LightStage;