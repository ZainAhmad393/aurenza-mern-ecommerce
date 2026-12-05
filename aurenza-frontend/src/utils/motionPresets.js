/**
 * Editorial motion presets for "The Atelier Catalogue".
 * Uses GPU-composited properties (transform, opacity, clip-path) with crisp
 * press-inspired easing and zero bouncy overshoot.
 */

export const ATELIER_EASE = [0.22, 1, 0.36, 1];

export const VIEWPORT_ONCE = {
  once: true,
  amount: 0.12,
};

export function getStaggerDelay(index, step = 0.055, maxDelay = 0.38) {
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
      duration: 0.56,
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
      duration: 0.78,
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
      duration: 0.95,
      delay: 0.16,
      ease: ATELIER_EASE,
    },
  },
};

export const drawerSlideTransition = {
  duration: 0.34,
  ease: ATELIER_EASE,
};

export const modalRevealTransition = {
  duration: 0.28,
  ease: ATELIER_EASE,
};
