import { useEffect, useState } from 'react';

export default function CursorGlow() {
  const [pos, setPos] = useState({ x: -400, y: -400, active: false });

  useEffect(() => {
    if (
      typeof window === 'undefined' ||
      window.matchMedia?.('(pointer: coarse)').matches ||
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ) {
      return undefined;
    }

    let raf = 0;
    const onMove = (e) => {
      const x = e.clientX;
      const y = e.clientY;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        setPos({ x, y, active: true });
      });
    };
    const onLeave = () => setPos((p) => ({ ...p, active: false }));

    window.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('mouseleave', onLeave);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('pointermove', onMove);
      document.removeEventListener('mouseleave', onLeave);
    };
  }, []);

  if (!pos.active) return null;

  return (
    <div
      className="az-cursor-glow"
      aria-hidden="true"
      style={{
        transform: `translate3d(${pos.x - 170}px, ${pos.y - 170}px, 0)`,
      }}
    />
  );
}
