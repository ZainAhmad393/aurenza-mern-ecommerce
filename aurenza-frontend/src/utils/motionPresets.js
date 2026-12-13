/**
 * Motion presets for AURENZA.
 * Calm, compositor-only transitions that respect prefers-reduced-motion.
 */

export const ATELIER_EASE = [0.22, 1, 0.36, 1];

export const VIEWPORT_ONCE = {
  once: true,
  amount: 0.15,
};

export function getStaggerDelay(index, step = 0.05, maxDelay = 0.3) {
  const safeIndex = Math.max(0, Number(index) || 0);
  const safeStep = Math.max(0, Number(step) || 0);
  return Number(Math.min(safeIndex * safeStep, maxDelay).toFixed(4));
}

export const folioFadeUp = {
  hidden: { opacity: 0, y: 16 },
  visible: (delay = 0) => ({
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.48,
      delay,
      ease: ATELIER_EASE,
    },
  }),
};

export const folioClipReveal = {
  hidden: { opacity: 0, clipPath: 'inset(7% 0% 0% 0%)' },
  visible: (delay = 0.08) => ({
    opacity: 1,
    clipPath: 'inset(0% 0% 0% 0%)',
    transition: {
      duration: 0.65,
      delay,
      ease: ATELIER_EASE,
    },
  }),
};

export const signatureInkReveal = {
  hidden: { opacity: 0, clipPath: 'inset(0% 100% 0% 0%)' },
  visible: {
    opacity: 1,
    clipPath: 'inset(0% 0% 0% 0%)',
    transition: {
      duration: 0.75,
      delay: 0.12,
      ease: ATELIER_EASE,
    },
  },
};

export const drawerSlideTransition = {
  duration: 0.28,
  ease: ATELIER_EASE,
};

export const modalRevealTransition = {
  duration: 0.22,
  ease: ATELIER_EASE,
};
