import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, MotionConfig, motion, animate, useMotionValue } from 'framer-motion';
import { X } from 'lucide-react';
import { ATELIER_EASE, VIEWPORT_ONCE, drawerSlideTransition, folioFadeUp, modalRevealTransition } from '../../utils/motionPresets';

export const EASE = ATELIER_EASE;

export const Page = ({ children, className = '', narrow = false }) => (
  <MotionConfig reducedMotion="user">
    <motion.main
      id="main"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.25, ease: ATELIER_EASE }}
      className={`catalogue-page ${narrow ? 'catalogue-page--narrow' : ''} ${className}`}
    >
      {children}
    </motion.main>
  </MotionConfig>
);

export const PageHeader = ({ eyebrow, title, text, children }) => (
  <header className="catalogue-page-head max-w-2xl">
    {eyebrow && <p className="az-eyebrow-dark mb-2">{eyebrow}</p>}
    <h1 className="text-3xl md:text-5xl leading-tight">{title}</h1>
    {text && <p className="mt-3 text-base max-w-[60ch] ink-soft">{text}</p>}
    {children}
  </header>
);

export const SectionReveal = ({ children, className = '', delay = 0 }) => (
  <motion.div
    variants={folioFadeUp}
    initial="hidden"
    whileInView="visible"
    viewport={VIEWPORT_ONCE}
    custom={delay}
    className={className}
  >
    {children}
  </motion.div>
);

export const Button = ({
  variant = 'primary',
  size = 'md',
  className = '',
  children,
  type = 'button',
  ...props
}) => {
  const variantClass =
    variant === 'secondary'
      ? 'btn-secondary'
      : variant === 'text'
        ? 'btn-text'
        : variant === 'danger'
          ? 'btn-danger'
          : 'btn-primary';
  const sizeClass = size === 'sm' ? 'btn-compact' : '';
  return (
    <button type={type} className={`${variantClass} ${sizeClass} ${className}`.trim()} {...props}>
      {children}
    </button>
  );
};

export const Badge = ({ variant = 'neutral', className = '', children }) => {
  const cls =
    variant === 'sale'
      ? 'az-badge az-badge--sale'
      : variant === 'primary'
        ? 'az-badge az-badge--primary'
        : variant === 'danger'
          ? 'az-badge az-badge--danger'
          : 'az-badge';
  return <span className={`${cls} ${className}`.trim()}>{children}</span>;
};

export const Input = ({ label, id, error, className = '', ...props }) => (
  <div className="w-full">
    {label && (
      <label htmlFor={id} className="block text-sm font-medium ink-soft mb-1.5">
        {label}
      </label>
    )}
    <input id={id} className={`az-input ${className}`.trim()} {...props} />
    {error && <p className="mt-1.5 text-sm ink-oxblood">{error}</p>}
  </div>
);

export const Card = ({ className = '', children, ...props }) => (
  <div className={`card-surface ${className}`.trim()} {...props}>
    {children}
  </div>
);

export const Modal = ({ open, onClose, label, className = '', children }) => (
  <AnimatePresence>
    {open && (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.2, ease: ATELIER_EASE }}
        className="catalogue-modal-backdrop"
        role="dialog"
        aria-modal="true"
        aria-label={label}
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose?.();
        }}
      >
        <motion.div
          initial={{ opacity: 0, y: 14, scale: 0.985 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 10, scale: 0.985 }}
          transition={modalRevealTransition}
          className={`catalogue-modal ${className}`.trim()}
        >
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label={`Close ${label || 'dialog'}`}
              className="catalogue-modal-close"
            >
              <X size={16} strokeWidth={1.5} />
              <span>Close</span>
            </button>
          )}
          {children}
        </motion.div>
      </motion.div>
    )}
  </AnimatePresence>
);

export const Drawer = ({ open, onClose, label, className = '', children }) => (
  <AnimatePresence>
    {open && (
      <>
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2, ease: ATELIER_EASE }}
          onClick={onClose}
          className="az-backdrop"
          aria-hidden="true"
        />
        <motion.aside
          initial={{ x: '100%' }}
          animate={{ x: 0 }}
          exit={{ x: '100%' }}
          transition={drawerSlideTransition}
          className={`bag-drawer ${className}`.trim()}
          role="dialog"
          aria-modal="true"
          aria-label={label}
        >
          {children}
        </motion.aside>
      </>
    )}
  </AnimatePresence>
);

export const BlurImage = ({
  src,
  alt = '',
  className = '',
  onError,
  ...props
}) => {
  const imgRef = useRef(null);
  const [loaded, setLoaded] = useState(false);

  const attachRef = (node) => {
    imgRef.current = node;
    if (node && node.complete && node.naturalWidth > 0 && !loaded) {
      setLoaded(true);
    }
  };

  useEffect(() => {
    const img = imgRef.current;
    if (img && img.complete && img.naturalWidth > 0) {
      setLoaded(true);
    } else {
      setLoaded(false);
    }
  }, [src]);

  return (
    <img
      ref={attachRef}
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onLoad={() => setLoaded(true)}
      onError={(e) => {
        setLoaded(true);
        onError?.(e);
      }}
      className={`az-blur-img ${loaded ? 'is-loaded' : ''} ${className}`.trim()}
      {...props}
    />
  );
};

export const AnimatedPrice = ({ value, prefix = 'Rs. ' }) => {
  const mv = useMotionValue(value);
  const [shown, setShown] = useState(value);
  useEffect(() => {
    const controls = animate(mv, value, {
      duration: 0.45,
      ease: 'easeOut',
      onUpdate: (v) => setShown(Math.round(v)),
    });
    return () => controls.stop();
  }, [value, mv]);
  return <>{prefix}{shown.toLocaleString('en-PK')}</>;
};

export const ProductGridSkeleton = ({
  count = 8,
  cols = 'grid-cols-2 md:grid-cols-3 xl:grid-cols-4',
}) => (
  <div className={`grid ${cols} gap-4 sm:gap-6`} aria-busy="true" aria-label="Loading products">
    {Array.from({ length: count }).map((_, i) => (
      <div key={i} className="plate">
        <div className="aspect-[4/5] skeleton-block rounded-none" />
        <div className="p-4 space-y-3">
          <div className="h-4 w-3/4 skeleton-block" />
          <div className="h-3.5 w-1/2 skeleton-block" />
          <div className="flex justify-between pt-2">
            <div className="h-4 w-1/3 skeleton-block" />
            <div className="h-10 w-24 skeleton-block" />
          </div>
        </div>
      </div>
    ))}
  </div>
);

export const EmptyState = ({ title, text, to, cta, onAction }) => (
  <motion.div
    initial={{ opacity: 0, y: 12 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ duration: 0.35, ease: ATELIER_EASE }}
    className="text-center py-16 card-surface max-w-xl mx-auto px-8"
  >
    <h2 className="font-display text-3xl mb-2">{title}</h2>
    <p className="text-base ink-muted">{text}</p>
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
  hidden: { opacity: 0, y: 16 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.45, ease: ATELIER_EASE } },
};

export const pct = (orig, now) => (orig > 0 ? Math.round(((orig - now) / orig) * 100) : 0);