/* The LouiseFit emblem, drawn on canvas so it can morph between the two halves
   of her life: an open book (Study) and a dumbbell (Sports).
   Ported from the logo the owner designed: dual activity rings, gull-wing
   pages that fold into weight plates, a spine that becomes the grip bar, and a
   rose bookmark that only exists on the study side. */

type RGB = [number, number, number];

const STUDY_DEEP: RGB = [96, 52, 178];
const STUDY_BRIGHT: RGB = [174, 134, 255];
const SPORT_DEEP: RGB = [162, 31, 100];
const SPORT_BRIGHT: RGB = [235, 86, 154];

export type Particle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  size: number;
  color: string;
};

export function spawnBurst(particles: Particle[], toSports: boolean): void {
  const color = toSports ? '#E1488E' : '#8B5CF6';
  for (let i = 0; i < 10; i++) {
    const angle = (Math.PI * 2 * i) / 10 + Math.random() * 0.3;
    const speed = 18 + Math.random() * 24;
    particles.push({
      x: Math.cos(angle) * 26,
      y: Math.sin(angle) * 26,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 1,
      size: 1.5 + Math.random() * 1.8,
      color,
    });
  }
}

export function stepParticles(particles: Particle[], dt: number): void {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.94;
    p.vy *= 0.94;
    p.life -= dt * 1.8;
    if (p.life <= 0) particles.splice(i, 1);
  }
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

function lerpColor(c1: RGB, c2: RGB, t: number): string {
  const r = Math.round(lerp(c1[0], c2[0], t));
  const g = Math.round(lerp(c1[1], c2[1], t));
  const b = Math.round(lerp(c1[2], c2[2], t));
  return `rgb(${r}, ${g}, ${b})`;
}

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

/**
 * Draws the emblem centred in a `size` × `size` canvas box.
 * `m` is the morph: 0 = open book, 1 = dumbbell.
 * `detail` adds the fine study lines — worth drawing on the splash, wasted
 * pixels on a 26px header mark.
 */
export function drawEmblem(
  ctx: CanvasRenderingContext2D,
  size: number,
  m: number,
  time: number,
  particles: Particle[] = [],
  detail = true,
): void {
  // Without the rings the artwork is drawn tighter, so a 28px header mark does
  // not become a speck of purple in the middle of an empty box.
  const scale = size / (detail ? 114 : 74);
  const cx = size / 2;
  const cy = size / 2;

  const colDeep = lerpColor(STUDY_DEEP, SPORT_DEEP, m);
  const colBright = lerpColor(STUDY_BRIGHT, SPORT_BRIGHT, m);

  const grad = ctx.createLinearGradient(-26, -24, 26, 26);
  grad.addColorStop(0, colBright);
  grad.addColorStop(1, colDeep);

  const midMorph = Math.sin(m * Math.PI);
  const bounceScale = 1 + midMorph * 0.08;
  const morphTilt = midMorph * -0.1;

  ctx.save();
  ctx.translate(cx, cy + Math.sin(time * 2.1) * 1.1 * scale);
  ctx.scale(scale * bounceScale, scale * bounceScale);
  ctx.rotate(morphTilt);

  // Dual concentric activity rings — sports outside, study inside.
  ctx.lineCap = 'round';

  if (detail) {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(0, 0, 40, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = `rgba(217, 74, 140, ${lerp(0.28, 0.95, m)})`;
    ctx.lineWidth = lerp(2.8, 3.6, m);
    ctx.beginPath();
    const sportStart = -Math.PI / 2 + time * 0.35;
    ctx.arc(0, 0, 40, sportStart, sportStart + lerp(Math.PI * 0.85, Math.PI * 1.65, m));
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(0, 0, 34, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = `rgba(112, 67, 194, ${lerp(0.95, 0.28, m)})`;
    ctx.lineWidth = lerp(3.4, 2.4, m);
    ctx.beginPath();
    const studyStart = Math.PI * 0.65 - time * 0.28;
    ctx.arc(0, 0, 34, studyStart, studyStart + lerp(Math.PI * 1.6, Math.PI * 0.8, m));
    ctx.stroke();
  }

  // Canvas shadow blur ignores the transform, so at 26px a 10px glow swallows
  // the whole emblem. Only pay for the shadow where it can be seen.
  ctx.shadowColor = detail
    ? m < 0.5
      ? 'rgba(96, 52, 178, 0.28)'
      : 'rgba(162, 31, 100, 0.3)'
    : 'transparent';
  ctx.shadowBlur = detail ? 10 : 0;
  ctx.shadowOffsetY = detail ? 4 : 0;

  // Book cover cradle, fading as it becomes a dumbbell.
  if (m < 0.85) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - m * 1.55) * 0.45;
    ctx.fillStyle = colDeep;
    ctx.beginPath();
    ctx.moveTo(-25, -8);
    ctx.quadraticCurveTo(-13, -10, 0, -5);
    ctx.quadraticCurveTo(13, -10, 25, -8);
    ctx.lineTo(25, 14);
    ctx.quadraticCurveTo(13, 12, 0, 17);
    ctx.quadraticCurveTo(-13, 12, -25, 14);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Left element: page ↔ weight plate.
  const lx = lerp(-23.5, -19, m);
  const ly = lerp(-14, -12.5, m);
  const lw = lerp(21.5, 8.5, m);
  const lh = lerp(24, 25, m);

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(lx + 3, ly + lerp(2, 0, m));
  ctx.bezierCurveTo(
    lx + lw * 0.38,
    ly + lerp(-6.5, 0, m),
    lx + lw * 0.78,
    ly + lerp(-4.5, 0, m),
    lx + lw,
    ly + lerp(4.5, 0, m),
  );
  ctx.lineTo(lx + lw, ly + lh + lerp(1.5, -3.5, m));
  ctx.bezierCurveTo(
    lx + lw * 0.72,
    ly + lh + lerp(-5.5, 0, m),
    lx + lw * 0.32,
    ly + lh + lerp(-5.5, 0, m),
    lx + 3,
    ly + lh + lerp(-1, 0, m),
  );
  ctx.quadraticCurveTo(lx, ly + lh + lerp(-1, 0, m), lx, ly + lh - 3.5);
  ctx.lineTo(lx, ly + lerp(5, 3.5, m));
  ctx.quadraticCurveTo(lx, ly + lerp(2, 0, m), lx + 3, ly + lerp(2, 0, m));
  ctx.closePath();
  ctx.fill();

  // Right element: page ↔ weight plate.
  const rx = lerp(2, 10.5, m);
  const ry = lerp(-14, -12.5, m);
  const rw = lerp(21.5, 8.5, m);
  const rh = lerp(24, 25, m);

  ctx.beginPath();
  ctx.moveTo(rx, ry + lerp(4.5, 0, m));
  ctx.bezierCurveTo(
    rx + rw * 0.22,
    ry + lerp(-4.5, 0, m),
    rx + rw * 0.62,
    ry + lerp(-6.5, 0, m),
    rx + rw - 3,
    ry + lerp(2, 0, m),
  );
  ctx.quadraticCurveTo(rx + rw, ry + lerp(2, 0, m), rx + rw, ry + lerp(5, 3.5, m));
  ctx.lineTo(rx + rw, ry + rh - 3.5);
  ctx.quadraticCurveTo(rx + rw, ry + rh + lerp(-1, 0, m), rx + rw - 3, ry + rh + lerp(-1, 0, m));
  ctx.bezierCurveTo(
    rx + rw * 0.68,
    ry + rh + lerp(-5.5, 0, m),
    rx + rw * 0.28,
    ry + rh + lerp(-5.5, 0, m),
    rx,
    ry + rh + lerp(1.5, -3.5, m),
  );
  ctx.closePath();
  ctx.fill();

  // Centre bridge: spine valley ↔ grip bar.
  const barY = lerp(10.5, -2.5, m);
  const barX = lerp(-4, -11, m);
  const barW = lerp(8, 22, m);
  const barH = lerp(3.4, 5, m);
  roundRectPath(ctx, barX, barY, barW, barH, 2.2);
  ctx.fill();

  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;

  ctx.fillStyle = 'rgba(255, 255, 255, 0.24)';
  roundRectPath(ctx, lx + 1.8, ly + lerp(2.5, 1.5, m), lw * 0.32, lh - 5, 2);
  ctx.fill();
  roundRectPath(ctx, rx + rw * 0.14, ry + 1.5, rw * 0.3, rh - 5, 2);
  ctx.fill();

  // Study details: crease, page lines, bookmark ribbon.
  if (m < 0.85) {
    ctx.save();
    const studyAlpha = Math.max(0, 1 - m * 1.65);

    ctx.globalAlpha = studyAlpha * 0.55;
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, -8.5);
    ctx.lineTo(0, 10.5);
    ctx.stroke();

    if (detail) {
      ctx.globalAlpha = studyAlpha * 0.82;
      ctx.lineWidth = 1.45;
      ctx.beginPath();
      ctx.moveTo(-18.5, -6.5);
      ctx.quadraticCurveTo(-12.5, -8.2, -6.5, -5.5);
      ctx.moveTo(-18.5, -1.5);
      ctx.quadraticCurveTo(-12.5, -3.2, -6.5, -0.5);
      ctx.moveTo(-18.5, 3.5);
      ctx.quadraticCurveTo(-12.5, 1.8, -6.5, 4.5);
      ctx.moveTo(6.5, -5.5);
      ctx.quadraticCurveTo(12.5, -8.2, 18.5, -6.5);
      ctx.moveTo(6.5, -0.5);
      ctx.quadraticCurveTo(12.5, -3.2, 18.5, -1.5);
      ctx.moveTo(6.5, 4.5);
      ctx.quadraticCurveTo(12.5, 1.8, 18.5, 3.5);
      ctx.stroke();

      ctx.globalAlpha = studyAlpha * 0.95;
      ctx.fillStyle = '#D94A8C';
      ctx.beginPath();
      ctx.moveTo(-2.2, 12.5);
      ctx.lineTo(2.2, 12.5);
      ctx.lineTo(2.2, 19.5);
      ctx.lineTo(0, 17.5);
      ctx.lineTo(-2.2, 19.5);
      ctx.closePath();
      ctx.fill();
    }

    ctx.restore();
  }

  // Sports details: weight collars and a metallic grip highlight.
  if (m > 0.15) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, (m - 0.15) * 1.4);
    ctx.fillStyle = grad;
    roundRectPath(ctx, -24, -7.5, 4, 15, 2);
    ctx.fill();
    roundRectPath(ctx, 20, -7.5, 4, 15, 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
    roundRectPath(ctx, -7, -1.5, 14, 1.6, 0.8);
    ctx.fill();
    ctx.restore();
  }

  for (const p of particles) {
    ctx.save();
    ctx.globalAlpha = p.life;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * p.life, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();
}
