import { useEffect, useRef } from 'react';
import { drawEmblem } from './emblem';

const PHASE_MS = 2800;
/** Header mark runs at ~30fps. It is 32px of moving purple; 60fps buys nothing. */
const FRAME_MS = 1000 / 30;

/**
 * The emblem, alive, at header size. It springs between the open book and the
 * dumbbell on its own, the same cycle the splash uses, so the mark is never
 * frozen and never disappears as she moves between screens.
 */
export function AnimatedEmblem({ size = 32 }: { size?: number }) {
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

    // No rings or page lines below 44px — they turn to mud.
    const detail = size >= 44;

    const reduced =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (reduced) {
      drawEmblem(ctx, size, 0, 0, [], detail);
      return;
    }

    let raf = 0;
    let stopped = false;
    let target = 0;
    let value = 0;
    let velocity = 0;
    let phase = 0;
    let clock = 0;
    let last = performance.now();
    let sinceDraw = 0;

    const frame = (now: number) => {
      if (stopped) return;
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      const ms = dt * 1000;
      clock += dt;
      sinceDraw += ms;
      phase += ms;

      if (phase >= PHASE_MS) {
        phase = 0;
        target = target === 0 ? 1 : 0;
      }

      const force = (target - value) * 92;
      velocity = (velocity + force * dt) * Math.exp(-13.5 * dt);
      value = Math.max(0, Math.min(1, value + velocity * dt));

      if (sinceDraw >= FRAME_MS) {
        sinceDraw = 0;
        ctx.clearRect(0, 0, size, size);
        drawEmblem(ctx, size, value, clock, [], detail);
      }

      raf = requestAnimationFrame(frame);
    };

    raf = requestAnimationFrame(frame);

    // iOS can keep a hidden standalone app alive; no reason to paint 32px of
    // purple for a screen nobody is looking at.
    let awake = true;
    const onVisibility = () => {
      if (document.hidden) {
        awake = false;
        cancelAnimationFrame(raf);
        return;
      }
      // Guarded: visibilitychange can fire more than once while already awake,
      // and a second rAF chain would run the mark at double speed.
      if (awake || stopped) return;
      awake = true;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      stopped = true;
      document.removeEventListener('visibilitychange', onVisibility);
      cancelAnimationFrame(raf);
    };
  }, [size]);

  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      style={{ width: size, height: size, display: 'block' }}
    />
  );
}
