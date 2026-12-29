import { useCallback, useEffect, useRef, useState } from 'react';
import { Icon, type IconName } from './Icon';

export type TabKey = 'home' | 'study' | 'sports' | 'progress' | 'profile';

/* Profile is not a tab: it is reached from the button in the header corner and
   dismissed from the same corner, the way a pushed page works on iOS. Keeping
   it out of the bar also leaves the four real sections evenly spaced. */
const TABS: { key: TabKey; label: string; icon: IconName }[] = [
  { key: 'home', label: 'Home', icon: 'home' },
  { key: 'study', label: 'Study', icon: 'book' },
  { key: 'sports', label: 'Sports', icon: 'dumbbell' },
  { key: 'progress', label: 'Progress', icon: 'chart' },
];

const BUBBLE = 48;
/** Spring for the bubble. Under-damped on purpose: a small overshoot is what
 *  makes it feel like a bubble settling rather than a panel sliding. */
const STIFFNESS = 420;
const DAMPING = 26;
/** No more than this much horizontal squash, so it never swallows a neighbour. */
const MAX_STRETCH = 0.12;

export function TabBar({
  active,
  onChange,
}: {
  active: TabKey;
  onChange: (tab: TabKey) => void;
}) {
  const navRef = useRef<HTMLElement>(null);
  const bubbleRef = useRef<HTMLDivElement>(null);
  const btnRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const [hot, setHot] = useState<number | null>(null);

  const anim = useRef({
    x: BUBBLE / 2,
    v: 0,
    target: BUBBLE / 2,
    dragging: false,
    raf: 0,
    running: false,
    reduced: false,
    placed: false,
  });

  const centreOf = useCallback((index: number) => {
    const btn = btnRefs.current[index];
    if (!btn) return null;
    return btn.offsetLeft + btn.offsetWidth / 2;
  }, []);

  const nearestIndex = useCallback((x: number) => {
    let best = 0;
    let bestDist = Infinity;
    btnRefs.current.forEach((btn, i) => {
      if (!btn) return;
      const d = Math.abs(btn.offsetLeft + btn.offsetWidth / 2 - x);
      if (d < bestDist) {
        bestDist = d;
        best = i;
      }
    });
    return best;
  }, []);

  const draw = useCallback(() => {
    const el = bubbleRef.current;
    if (!el) return;
    const a = anim.current;
    // Squash and stretch from velocity: the bubble leans into its own motion.
    const stretch = Math.min(MAX_STRETCH, Math.abs(a.v) / 6000);
    el.style.transform = `translateX(${(a.x - BUBBLE / 2).toFixed(2)}px) scaleX(${(
      1 + stretch
    ).toFixed(3)}) scaleY(${(1 - stretch * 0.6).toFixed(3)})`;
  }, []);

  const start = useCallback(() => {
    const a = anim.current;
    if (a.running) return;
    a.running = true;
    let last = performance.now();

    const step = (now: number) => {
      const dt = Math.min((now - last) / 1000, 1 / 30);
      last = now;

      if (a.reduced) {
        a.x = a.target;
        a.v = 0;
      } else {
        const accel = (a.target - a.x) * STIFFNESS - a.v * DAMPING;
        a.v += accel * dt;
        a.x += a.v * dt;
      }
      draw();

      if (Math.abs(a.target - a.x) < 0.2 && Math.abs(a.v) < 0.2) {
        a.x = a.target;
        a.v = 0;
        draw();
        a.running = false;
        return;
      }
      a.raf = requestAnimationFrame(step);
    };

    a.raf = requestAnimationFrame(step);
  }, [draw]);

  // Park the bubble under the active tab, and follow it whenever the section
  // changes from anywhere else in the app.
  useEffect(() => {
    const a = anim.current;
    a.reduced =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const index = TABS.findIndex((t) => t.key === active);
    const centre = centreOf(index < 0 ? 0 : index);
    if (centre === null) return;

    a.target = centre;
    if (!a.placed || a.reduced) {
      a.x = centre;
      a.placed = true;
      draw();
      return;
    }
    start();
  }, [active, centreOf, draw, start]);

  // Rotation or a resize moves every tab; re-park rather than leave the bubble
  // pointing at the old geometry.
  useEffect(() => {
    const onResize = () => {
      const a = anim.current;
      const index = TABS.findIndex((t) => t.key === active);
      const centre = centreOf(index < 0 ? 0 : index);
      if (centre === null) return;
      a.x = centre;
      a.target = centre;
      a.placed = true;
      draw();
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [active, centreOf, draw]);

  useEffect(() => {
    const a = anim.current;
    return () => {
      cancelAnimationFrame(a.raf);
      a.running = false;
    };
  }, []);

  const pointAt = (clientX: number) => {
    const nav = navRef.current;
    if (!nav) return null;
    const rect = nav.getBoundingClientRect();
    // jsdom has no layout: without this, every tab would sit at x = 0.
    if (rect.width === 0) return null;
    const a = anim.current;
    a.target = Math.min(
      Math.max(clientX - rect.left, BUBBLE / 2 + 4),
      rect.width - BUBBLE / 2 - 4,
    );
    return { a, rect };
  };

  const onPointerDown = (e: React.PointerEvent<HTMLElement>) => {
    const hit = pointAt(e.clientX);
    if (!hit) return;
    hit.a.dragging = true;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Older Safari: no capture, dragging still works while the finger is down.
    }
    setHot(nearestIndex(hit.a.target));
    start();
  };

  const onPointerMove = (e: React.PointerEvent<HTMLElement>) => {
    if (!anim.current.dragging) return;
    const hit = pointAt(e.clientX);
    if (!hit) return;
    const next = nearestIndex(hit.a.target);
    setHot((prev) => (prev === next ? prev : next));
    start();
  };

  const release = () => {
    const a = anim.current;
    if (!a.dragging) return;
    a.dragging = false;
    const index = nearestIndex(a.x);
    const centre = centreOf(index);
    if (centre !== null) a.target = centre;
    setHot(null);
    start();
    return TABS[index]?.key;
  };

  const onPointerUp = () => {
    const key = release();
    if (key) onChange(key);
  };

  return (
    <nav
      className="tabbar"
      aria-label="Main sections"
      ref={navRef}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={() => release()}
    >
      <div className="tabbar__bubble" aria-hidden="true" ref={bubbleRef} />
      {TABS.map((t, i) => (
        <button
          key={t.key}
          type="button"
          ref={(el) => {
            btnRefs.current[i] = el;
          }}
          className={`tabbar__btn${hot === i ? ' tabbar__btn--hot' : ''}`}
          aria-current={active === t.key ? 'page' : undefined}
          onClick={() => onChange(t.key)}
        >
          <Icon name={t.icon} size={22} strokeWidth={active === t.key ? 2.1 : 1.8} />
          <span className="sr-only">{t.label}</span>
        </button>
      ))}
    </nav>
  );
}

/* Titles only: the wordmark sits above them on every screen now, so there is no
   second label line competing with it. */
export const TAB_META: Record<TabKey, { title: string }> = {
  home: { title: 'Home' },
  study: { title: 'Study' },
  sports: { title: 'Sports' },
  progress: { title: 'Progress' },
  profile: { title: 'Profile' },
};
