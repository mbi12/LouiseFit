import { useEffect, useRef, useState } from 'react';
import { drawEmblem, spawnBurst, stepParticles, type Particle } from './emblem';
import { dayKey } from '../date';

/** The full reveal, on the first open of the day. */
export const SPLASH_HOLD_MS = 10_000;
/** Every later open that day: long enough to land, short enough to ignore. */
export const SPLASH_SHORT_MS = 1_400;
/** Fade length; keep in sync with the .splash transition in styles.css. */
export const SPLASH_FADE_MS = 420;

const SPLASH_KEY = 'louisefit:splashOn';

/**
 * Ten seconds is a fine gift once, with a real count and a line to read. On the
 * fourth open of the morning it is a toll, so the full pass runs on the first
 * open of each day and a short one after that. Clock-based, so it survives
 * reloads without a timer.
 */
export function splashHoldMs(now = new Date()): number {
  try {
    return localStorage.getItem(SPLASH_KEY) === dayKey(now) ? SPLASH_SHORT_MS : SPLASH_HOLD_MS;
  } catch {
    return SPLASH_HOLD_MS;
  }
}

export function markSplashShown(now = new Date()): void {
  try {
    localStorage.setItem(SPLASH_KEY, dayKey(now));
  } catch {
    // Private mode: every open gets the full load. Harmless.
  }
}
const PHASE_MS = 2800;
const VESSEL = 114;

/** One line at a time, low key, and never a promise the app can't keep. */
const NOTES = [
  'Every minute you log is a minute you kept.',
  'Small steps, kept daily, become a year.',
  'You do not have to be fast. You have to come back.',
  'One session is enough to start.',
  'Rest is part of the work.',
  'Nothing here is scored but your own patience.',
];
const NOTE_MS = 1_900;

const CHARS: { ch: string; fit: boolean }[] = [
  { ch: 'L', fit: false },
  { ch: 'o', fit: false },
  { ch: 'u', fit: false },
  { ch: 'i', fit: false },
  { ch: 's', fit: false },
  { ch: 'e', fit: false },
  { ch: 'F', fit: true },
  { ch: 'i', fit: true },
  { ch: 't', fit: true },
];

/**
 * The loading screen: her logo, alive. The vessel morphs between the open book
 * and the dumbbell on its own, so the first thing she sees is both halves of
 * what she does.
 */
export function Splash({ onDone }: { onDone: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const [leaving, setLeaving] = useState(false);
  const [sports, setSports] = useState(false);
  const [pct, setPct] = useState(0);
  const [note, setNote] = useState(0);
  // Fixed for the life of this mount, so a re-render can't change the promise.
  const holdRef = useRef(0);
  if (holdRef.current === 0) holdRef.current = splashHoldMs();

  // One way out, whether the timer ran or she tapped. Guarded so a tap during
  // the fade can't call onDone twice.
  const finished = useRef(false);
  const finish = () => {
    if (finished.current) return;
    finished.current = true;
    markSplashShown();
    onDone();
  };

  useEffect(() => {
    const reduced =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d') ?? null;
    let raf = 0;
    let stopped = false;

    if (canvas && ctx) {
      const dpr = Math.min(window.devicePixelRatio || 2, 3);
      canvas.width = VESSEL * dpr;
      canvas.height = VESSEL * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    if (ctx && !reduced) {
      // Spring-damped morph between the two halves of the emblem.
      let target = 0;
      let value = 0;
      let velocity = 0;
      let phase = 0;
      let last = performance.now();
      let clock = 0;
      const particles: Particle[] = [];

      const frame = (now: number) => {
        if (stopped) return;
        const dt = Math.min((now - last) / 1000, 0.05);
        last = now;
        clock += dt;

        phase += dt * 1000;
        if (phase >= PHASE_MS) {
          phase = 0;
          target = target === 0 ? 1 : 0;
          spawnBurst(particles, target === 1);
          setSports(target === 1);
        }

        const force = (target - value) * 92;
        velocity = (velocity + force * dt) * Math.exp(-13.5 * dt);
        value = Math.max(0, Math.min(1, value + velocity * dt));

        stepParticles(particles, dt);

        ctx.clearRect(0, 0, VESSEL, VESSEL);
        const aura = ctx.createRadialGradient(57, 57, 4, 57, 57, 46);
        aura.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
        aura.addColorStop(0.55, value < 0.5 ? 'rgba(234, 216, 255, 0.45)' : 'rgba(255, 214, 236, 0.48)');
        aura.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.arc(57, 57, 46, 0, Math.PI * 2);
        ctx.fill();

        drawEmblem(ctx, VESSEL, value, clock, particles);
        raf = requestAnimationFrame(frame);
      };

      raf = requestAnimationFrame(frame);
    } else if (ctx) {
      // Reduced motion: still her logo, just held still. The load itself takes
      // the same time — it is a wait, not an animation.
      drawEmblem(ctx, VESSEL, 0, 0);
    }

    // The bar is driven straight from elapsed time rather than a CSS
    // transition, so it stays honest under prefers-reduced-motion (where the
    // global stylesheet collapses transitions to nothing) and when the tab is
    // throttled in the background.
    const holdMs = holdRef.current;
    const started = performance.now();
    const tick = window.setInterval(() => {
      const t = Math.min(1, (performance.now() - started) / holdMs);
      if (barRef.current) barRef.current.style.width = `${(t * 100).toFixed(2)}%`;
      // The number is the same clock as the bar, rounded — never a fake count
      // that arrives at 100 before the screen goes.
      const next = Math.round(t * 100);
      setPct((prev) => (prev === next ? prev : next));
    }, 50);

    // A new line every couple of seconds; on the short pass she sees the first.
    const lines = window.setInterval(() => {
      setNote((n) => (n + 1) % NOTES.length);
    }, NOTE_MS);

    // Escape hatch: the loader blocks the app, so a tap or Escape skips it.
    const skip = (e: KeyboardEvent) => {
      if (e.key === 'Escape') finish();
    };
    window.addEventListener('keydown', skip);

    const hold = window.setTimeout(() => setLeaving(true), holdMs);
    // Marked when the splash ends, however it ends. Tapping past it is still a
    // completed reveal: otherwise the long version came back on the next open,
    // and every open of the day was long again.
    const done = window.setTimeout(finish, holdMs + SPLASH_FADE_MS);

    return () => {
      stopped = true;
      cancelAnimationFrame(raf);
      window.clearInterval(tick);
      window.clearInterval(lines);
      window.removeEventListener('keydown', skip);
      window.clearTimeout(hold);
      window.clearTimeout(done);
    };
  }, [onDone]);

  return (
    <div
      className={`splash${leaving ? ' splash--leaving' : ''}`}
      data-testid="splash"
      role="status"
      aria-label="LouiseFit is loading"
      onClick={finish}
    >
      <div className="splash__inner" aria-hidden="true">
        <div className={`splash__glow${sports ? ' splash__glow--sports' : ''}`} />

        <div className="splash__stack">
          <div className="splash__lockup">
            <div className="splash__vessel">
              <canvas ref={canvasRef} style={{ width: VESSEL, height: VESSEL }} />
              <div className="splash__glint" />
            </div>
            <div className="splash__text">
              <div className="brand__wordmark">
                {CHARS.map((c, i) => (
                  <span
                    key={`${c.ch}-${i}`}
                    className={`brand__char${c.fit ? ' brand__char--fit' : ''}`}
                    style={{ animationDelay: `${i * 34 + 80}ms` }}
                  >
                    {c.ch}
                  </span>
                ))}
              </div>
              <div className="splash__modes">
                <div className={`splash__thumb${sports ? ' splash__thumb--sports' : ''}`} />
                <span className={`splash__label${sports ? '' : ' splash__label--on'}`}>Study</span>
                <span
                  className={`splash__label splash__label--sports${sports ? ' splash__label--on' : ''}`}
                >
                  Sports
                </span>
              </div>
            </div>
          </div>

          <div className="splash__progress">
            <div className="splash__bar">
              <div className="splash__bar-fill" ref={barRef} />
            </div>
            <span className="splash__pct">{pct}%</span>
          </div>
        </div>
      </div>

      {/* Keyed on the index so each new line fades in rather than swapping. */}
      <p className="splash__note" key={note} aria-hidden="true">
        {NOTES[note]}
      </p>
    </div>
  );
}
