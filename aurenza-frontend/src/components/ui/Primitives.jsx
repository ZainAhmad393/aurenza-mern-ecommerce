import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { MotionConfig, motion, animate, useMotionValue } from 'framer-motion';

export const EASE = [0.22, 1, 0.36, 1];

export const Page = ({ children, className = '', narrow = false }) => (
  <MotionConfig reducedMotion="user">
    <motion.main
      id="main"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.4 }}
      className={`catalogue-page ${narrow ? 'catalogue-page--narrow' : ''} ${className}`}
    >
      {children}
    </motion.main>
  </MotionConfig>
);

export const PageHeader = ({ eyebrow, title, text, children }) => (
  <header className="catalogue-page-head max-w-2xl">
    {eyebrow && <p className="specimen-stamp mb-2">{eyebrow}</p>}
    <h1 className="text-4xl md:text-5xl leading-tight">{title}</h1>
    {text && <p className="mt-3 text-sm md:text-base max-w-[60ch] ink-soft">{text}</p>}
    {children}
  </header>
);

export const AnimatedPrice = ({ value, prefix = 'Rs. ' }) => {
  const mv = useMotionValue(value);
  const [shown, setShown] = useState(value);
  useEffect(() => {
    const controls = animate(mv, value, {
      duration: 0.5,
      ease: 'easeOut',
      onUpdate: (v) => setShown(Math.round(v)),
    });
    return () => controls.stop();
  }, [value, mv]);
  return <>{prefix}{shown.toLocaleString('en-PK')}</>;
};

export const ProductGridSkeleton = ({ count = 8, cols = 'grid-cols-2 md:grid-cols-3 lg:grid-cols-4' }) => (
  <div className={`grid ${cols} gap-5 md:gap-6`} aria-busy="true" aria-label="Loading products">
    {Array.from({ length: count }).map((_, i) => (
      <div key={i} className="animate-pulse">
        <div className="aspect-[4/5] paper-box" />
        <div className="h-2.5 w-1/3 mt-3.5 skeleton-block" />
        <div className="h-3.5 w-3/4 mt-2 skeleton-block" />
        <div className="h-3.5 w-1/4 mt-2 skeleton-block" />
        <div className="h-10 w-full mt-3 skeleton-block" />
      </div>
    ))}
  </div>
);

export const EmptyState = ({ title, text, to, cta, onAction }) => (
  <motion.div
    initial={{ opacity: 0, y: 12 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ duration: 0.45, ease: EASE }}
    className="text-center py-16 card-surface max-w-xl mx-auto px-8"
  >
    <p className="specimen-stamp mb-3">Catalogue notice</p>
    <h2 className="font-display text-3xl mb-2">{title}</h2>
    <p className="text-sm ink-muted">{text}</p>
    {to && <Link to={to} className="btn-primary mt-6">{cta}</Link>}
    {!to && onAction && (
      <button type="button" onClick={onAction} className="btn-primary mt-6">
        {cta}
      </button>
    )}
  </motion.div>
);

export const gridStagger = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.05 } },
};

export const gridItem = {
  hidden: { opacity: 0, y: 18 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.45, ease: EASE } },
};

export const pct = (orig, now) => (orig > 0 ? Math.round(((orig - now) / orig) * 100) : 0);