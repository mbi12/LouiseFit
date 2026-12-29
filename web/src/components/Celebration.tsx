import { useEffect, useRef } from 'react';
import { spawnBurst, stepParticles, type Particle } from './emblem';

/**
 * Her mark throws its own particles when the day's goal is met: the same
 * ten-at-a-time burst the logo uses for its flip, blown up to screen size and
 * fired twice in the two brand colours. No new art, no new palette.
 *
 * Deliberately small and brief — it is a wink, not a cutscene.
 */
export function Celebration({ onDone }: { onDone: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const doneRef = useRef(onDone);
  doneRef.current = onDone;

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d') ?? null;
    const reduced =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // Nothing to draw, or someone who asked for less motion: don't hold the app.
    if (!canvas || !ctx || reduced) {
      doneRef.current();
      return;
    }

    const dpr = Math.min(window.devicePixelRatio || 2, 3);
    const w = window.innerWidth;
    const h = window.innerHeight;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const particles: Particle[] = [];
    const scale = 4;
    const cx = w / 2;
    const cy = h * 0.36;

    spawnBurst(particles, true);

    let raf = 0;
    let stopped = false;
    let last = performance.now();
    let elapsed = 0;
    let second = false;

    const frame = (now: number) => {
      if (stopped) return;
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      elapsed += dt;

      if (!second && elapsed > 0.24) {
        second = true;
        spawnBurst(particles, false);
      }

      stepParticles(particles, dt);

      ctx.clearRect(0, 0, w, h);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(scale, scale);
      for (const p of particles) {
        ctx.globalAlpha = Math.max(0, Math.min(1, p.life));
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * 0.85, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      if (elapsed > 0.9 && particles.length === 0) {
        stopped = true;
        doneRef.current();
        return;
      }
      raf = requestAnimationFrame(frame);
    };

    raf = requestAnimationFrame(frame);

    return () => {
      stopped = true;
      cancelAnimationFrame(raf);
    };
  }, []);

  return <canvas className="celebration" ref={ref} aria-hidden="true" />;
}
