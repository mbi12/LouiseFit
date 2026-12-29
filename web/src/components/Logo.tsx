import { useEffect, useRef } from 'react';
import { drawEmblem } from './emblem';

/** Static mark for the header: the emblem at rest, drawn once, no animation. */
export function Emblem({ size = 26 }: { size?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 2, 3);
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);
    // No rings or page lines below 44px — they turn to mud at small sizes.
    drawEmblem(ctx, size, 0, 0, [], size >= 44);
  }, [size]);

  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      style={{ width: size, height: size, display: 'block' }}
    />
  );
}
