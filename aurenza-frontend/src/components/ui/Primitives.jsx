import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { MotionConfig, motion, animate, useMotionValue } from 'framer-motion';

export const EASE = [0.22, 1, 0.36, 1];

/** Page shell: consistent top padding + respects the OS "reduce motion" setting. */
export const Page = ({ children, className = '', narrow = false }) => (
  <MotionConfig reducedMotion="user">
    <motion.main
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.5 }}
      className={`pt-32 pb-24 px-6 mx-auto ${narrow ? 'max-w-6xl' : 'max-w-7xl'} ${className}`}
    >
      {children}
    </motion.main>
  </MotionConfig>
);

/** Page heading with a gold hairline that draws in once. */
export const PageHeader = ({ eyebrow, title, text, children }) => (
  <header className="text-center mb-12 max-w-2xl mx-auto">
    {eyebrow && <p className="label-caps mb-3">{eyebrow}</p>}
    <h1 className="text-4xl md:text-5xl leading-tight">{title}</h1>
    <motion.span
      initial={{ scaleX: 0 }}
      animate={{ scaleX: 1 }}
      transition={{ duration: 0.9, delay: 0.2, ease: EASE }}
      className="block h-px w-24 mx-auto mt-6 origin-center"
      style={{ background: 'linear-gradient(90deg, transparent, var(--champagne-gold), transparent)' }}
    />
    {text && <p className="mt-5" style={{ color: 'var(--text-secondary)' }}>{text}</p>}
    {children}
  </header>
);

/** Rolls a number up/down smoothly. */
export const AnimatedPrice = ({ value, prefix = 'Rs. ' }) => {
  const mv = useMotionValue(value);
  const [shown, setShown] = useState(value);
  useEffect(() => {
    const controls = animate(mv, value, { duration: 0.6, ease: 'easeOut', onUpdate: (v) => setShown(Math.round(v)) });
    return () => controls.stop();
  }, [value, mv]);
  return <>{prefix}{shown.toLocaleString()}</>;
};

export const ProductGridSkeleton = ({ count = 8, cols = 'grid-cols-2 md:grid-cols-3 lg:grid-cols-4' }) => (
  <div className={`grid ${cols} gap-6`} aria-busy="true" aria-label="Loading products">
    {Array.from({ length: count }).map((_, i) => (
      <div key={i} className="animate-pulse">
        <div className="aspect-square rounded-xl" style={{ background: 'var(--bg-tertiary)' }} />
        <div className="h-3 w-3/4 rounded mt-4" style={{ background: 'var(--bg-tertiary)' }} />
        <div className="h-3 w-1/3 rounded mt-2" style={{ background: 'var(--bg-tertiary)' }} />
      </div>
    ))}
  </div>
);

export const EmptyState = ({ title, text, to, cta }) => (
  <motion.div
    initial={{ opacity: 0, y: 16 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ duration: 0.6, ease: EASE }}
    className="text-center py-20 card-surface rounded-2xl max-w-xl mx-auto px-8"
  >
    <div className="mx-auto mb-6 w-14 h-14 rounded-full flex items-center justify-center text-2xl" style={{ border: '1px solid var(--border-gold)', color: 'var(--text-gold)' }}>
      ◇
    </div>
    <h2 className="font-display text-2xl mb-2">{title}</h2>
    <p style={{ color: 'var(--text-muted)' }}>{text}</p>
    {to && <Link to={to} className="btn-primary inline-block mt-6">{cta}</Link>}
  </motion.div>
);

export const gridStagger = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.06 } },
};
export const gridItem = {
  hidden: { opacity: 0, y: 24 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.6, ease: EASE } },
};
export const pct = (orig, now) => (orig > 0 ? Math.round(((orig - now) / orig) * 100) : 0);