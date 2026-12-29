import { useCallback, useEffect, useRef, useState } from 'react';
import { Icon, type IconName } from './Icon';
import { haptic } from '../haptics';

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

/** The body. Under-damped on purpose: a small overshoot is what makes it feel
 *  like a drop settling instead of a panel sliding. */
const STIFFNESS = 460;
const DAMPING = 22;

/** The trail behind it — much softer, so it arrives late and wobbles. */
const TAIL_STIFFNESS = 150;
const TAIL_DAMPING = 13;

/** How far it can be dragged past either end of the bar before it stops giving. */
const EDGE_GIVE = 22;
/** Pull absorbed before the bubble starts to move at all. This is the "sticky"
 *  part of the feel: it strains in place, then lets go. */
const DEAD_ZONE = 16;
/** Progressive give. Zero pull moves 1:1; the further it is dragged the less of
 *  that drag it keeps, so the whole gesture has weight to it. */
const RESIST = 520;
/** Hard ceiling on how far out of shape it can be pulled. */
const MAX_STRETCH = 0.34;
/** Pixels of pull that equal one full unit of strain. */
const STRAIN_PER_PX = 120;

const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), hi);

/** Rubber band: the first millimetres move freely, the last barely at all. */
function rubber(over: number, give: number): number {
  const sign = Math.sign(over);
  const d = Math.abs(over);
  return sign * give * (1 - 1 / (d / give + 1));
}

/** Progressive give: slope 1 at the start, falling away as it is stretched. */
function give(distance: number): number {
  return distance - (distance * distance) / (distance + RESIST);
}


export function TabBar({
  active,
  onChange,
}: {
  active: TabKey;
  onChange: (tab: TabKey) => void;
}) {
  const navRef = useRef<HTMLElement>(null);
  const bubbleRef = useRef<HTMLDivElement>(null);
  const tailRef = useRef<HTMLDivElement>(null);
  const btnRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const [hot, setHot] = useState<number | null>(null);

  const anim = useRef({
    x: BUBBLE / 2,
    v: 0,
    target: BUBBLE / 2,
    /** The centre of the tab the bubble is resting on, or heading to. Pull is
     *  measured from here, which is what produces the visible strain. */
    anchor: BUBBLE / 2,
    /** How far the finger is from home, in px. Strain is read from this, so the
     *  bubble visibly stretches toward a finger it cannot yet follow. */
    pull: 0,
    tx: BUBBLE / 2,
    tv: 0,
    wobT: 0,
    wobAmp: 0,
    dragging: false,
    lastIndex: -1,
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
    const a = anim.current;
    const bubble = bubbleRef.current;
    const tail = tailRef.current;

    // While a finger is down, strain is read from the finger — not from where
    // the body has got to — so the dead zone is visible as a stretch rather
    // than as nothing happening.
    const pull = a.dragging ? a.pull : a.x - a.anchor;
    const speed = Math.abs(a.v);
    const wobble = a.reduced ? 0 : Math.sin(a.wobT) * a.wobAmp;

    if (bubble) {
      // Strain grows with speed and with how far it is being pulled out of shape.
      const strain = a.reduced
        ? 0
        : Math.min(MAX_STRETCH, speed / 7000 + Math.abs(pull) / STRAIN_PER_PX);
      const lean = clamp(-a.v * 0.0045, -4, 4) + clamp(-pull * 0.045, -3, 3);
      bubble.style.transform =
        `translateX(${(a.x - BUBBLE / 2).toFixed(2)}px) ` +
        `skewX(${lean.toFixed(2)}deg) ` +
        `scaleX(${(1 + strain).toFixed(3)}) ` +
        `scaleY(${(1 - strain * 0.5 + wobble * 0.07).toFixed(3)})`;
    }

    if (tail) {
      // The trail is the lagging spring, so it naturally sits behind the body.
      const gap = Math.abs(a.x - a.tx);
      const spread = Math.min(1.4, gap / 44 + speed / 9000);
      tail.style.transform =
        `translateX(${(a.tx - BUBBLE / 2).toFixed(2)}px) ` +
        `scaleX(${(1 + spread).toFixed(3)}) ` +
        `scaleY(${(1 - spread * 0.2).toFixed(3)})`;
      tail.style.opacity = (0.14 + Math.min(0.36, spread * 0.28)).toFixed(3);
    }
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
        a.tx = a.x;
        a.tv = 0;
        a.wobAmp = 0;
      } else {
        const accel = (a.target - a.x) * STIFFNESS - a.v * DAMPING;
        a.v += accel * dt;
        a.x += a.v * dt;

        // Against the pull, so a stuck body leaves a strand reaching for the
        // finger instead of just sitting there.
        const tailTarget = a.dragging ? a.x - a.pull * 0.55 : a.x;
        const tAccel = (tailTarget - a.tx) * TAIL_STIFFNESS - a.tv * TAIL_DAMPING;
        a.tv += tAccel * dt;
        a.tx += a.tv * dt;

        a.wobT += dt * 24;
        a.wobAmp *= Math.exp(-dt * 6);
      }
      draw();

      const settled =
        Math.abs(a.target - a.x) < 0.2 &&
        Math.abs(a.v) < 0.2 &&
        Math.abs(a.x - a.tx) < 0.3 &&
        Math.abs(a.tv) < 0.3 &&
        a.wobAmp < 0.01 &&
        !a.dragging;

      if (settled) {
        a.x = a.target;
        a.v = 0;
        a.tx = a.x;
        a.tv = 0;
        a.wobAmp = 0;
        draw();
        a.running = false;
        return;
      }
      a.raf = requestAnimationFrame(step);
    };

    a.raf = requestAnimationFrame(step);
  }, [draw]);

  // Rest on the active tab, and follow it whenever the section changes from
  // anywhere else in the app.
  useEffect(() => {
    const a = anim.current;
    a.reduced =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const index = TABS.findIndex((t) => t.key === active);
    const centre = centreOf(index < 0 ? 0 : index);
    if (centre === null) return;

    a.target = centre;
    a.anchor = centre;
    if (!a.placed || a.reduced) {
      a.x = centre;
      a.tx = centre;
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
      a.tx = centre;
      a.target = centre;
      a.anchor = centre;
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

  /** Where the finger is pulling the bubble to. Returns null when the bar has no
   *  layout yet (jsdom), in which case the buttons' own onClick does the work. */
  const pullTo = (clientX: number) => {
    const nav = navRef.current;
    if (!nav) return null;
    const rect = nav.getBoundingClientRect();
    if (rect.width === 0) return null;

    const a = anim.current;
    const finger = clamp(clientX - rect.left, 0, rect.width);
    const delta = finger - a.anchor;
    const held = Math.max(0, Math.abs(delta) - DEAD_ZONE);
    const moved = give(held);

    // Strain is read from what the bubble is *refusing*, not from raw distance:
    // the part of the pull banked against the dead zone, plus every pixel of
    // motion the resistance has swallowed. That is why it swells as you fight
    // it, and why it stays near its own tab instead of bloating mid-crossing.
    a.pull = Math.sign(delta) * (Math.min(Math.abs(delta), DEAD_ZONE) + (held - moved) * 0.9);

    let want = a.anchor + Math.sign(delta) * moved;
    const lo = BUBBLE / 2 + 4;
    const hi = rect.width - BUBBLE / 2 - 4;
    if (want < lo) want = lo + rubber(want - lo, EDGE_GIVE);
    if (want > hi) want = hi + rubber(want - hi, EDGE_GIVE);

    a.target = want;
    // The body may not be moving yet; the stretch has to keep up with the finger.
    if (!a.running) draw();
    return a;
  };

  const onPointerDown = (e: React.PointerEvent<HTMLElement>) => {
    const a = pullTo(e.clientX);
    if (!a) return;
    a.dragging = true;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Older Safari: no capture, dragging still works while the finger is down.
    }
    a.lastIndex = nearestIndex(a.target);
    haptic('light');
    setHot(a.lastIndex);
    start();
  };

  const onPointerMove = (e: React.PointerEvent<HTMLElement>) => {
    if (!anim.current.dragging) return;
    const a = pullTo(e.clientX);
    if (!a) return;
    const next = nearestIndex(a.target);
    if (a.lastIndex !== next) {
      // A tick per rim crossed, so the pull has a ratchet to it.
      a.lastIndex = next;
      haptic('light');
      setHot(next);
    }
    start();
  };

  const release = () => {
    const a = anim.current;
    if (!a.dragging) return undefined;
    a.dragging = false;
    a.pull = 0;

    const index = nearestIndex(a.x);
    const centre = centreOf(index);
    if (centre !== null) {
      a.target = centre;
      a.anchor = centre;
    }
    // The snap home is the punch: amplitude from the speed it was let go at.
    a.wobAmp = a.reduced ? 0 : Math.min(0.9, Math.abs(a.v) / 2200 + 0.16);
    a.wobT = 0;
    a.lastIndex = -1;
    setHot(null);
    start();
    haptic('strong');
    return TABS[index]?.key;
  };

  return (
    <nav
      className="tabbar"
      aria-label="Main sections"
      ref={navRef}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={() => {
        const key = release();
        if (key) onChange(key);
      }}
      onPointerCancel={() => release()}
    >
      <div className="tabbar__goo" aria-hidden="true">
        <div className="tabbar__tail" ref={tailRef} />
        <div className="tabbar__bubble" ref={bubbleRef} />
      </div>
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
