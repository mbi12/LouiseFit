/**
 * The week as a picture.
 *
 * Teenagers send pictures, not screenshots of apps — so the week is drawn on a
 * canvas at 1080×1350 (the shape Instagram and WhatsApp keep whole), shared
 * through the phone's own share sheet where it exists, and downloaded as a file
 * where it does not. Everything it says comes from her own entries; a card with
 * nothing on it is never offered.
 */

import { addDays, formatMinutes, startOfWeek, weekdayShort } from './date';
import { streaks, studyMinutes, workoutCount } from './logic';
import { drawEmblem } from './components/emblem';
import type { Entry } from './types';

export interface WeekDay {
  /** M T W T F S S */
  letter: string;
  date: string;
  minutes: number;
  active: boolean;
}

export interface WeekCardData {
  days: WeekDay[];
  minutes: number;
  workouts: number;
  streak: number;
  activeDays: number;
  rangeLabel: string;
  /** "2 h 05 m" — the headline, spelled the way the rest of the app spells it. */
  minutesLabel: string;
}

export function weekCardData(entries: Entry[], now: Date = new Date()): WeekCardData {
  const start = startOfWeek(now);
  const days: WeekDay[] = [];

  for (let i = 0; i < 7; i += 1) {
    const day = addDays(start, i);
    const range = { start: day, end: addDays(day, 1) };
    const dayStudy = studyMinutes(entries, range);
    const dayWorkout = workoutCount(entries, range);
    days.push({
      letter: weekdayShort(day).slice(0, 1),
      date: day.toISOString().slice(0, 10),
      minutes: dayStudy,
      active: dayStudy > 0 || dayWorkout > 0,
    });
  }

  const end = addDays(start, 6);
  const fmt = (d: Date) => d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
  const week = {
    start,
    end: addDays(end, 1),
  };

  const minutes = studyMinutes(entries, week);

  return {
    days,
    minutes,
    minutesLabel: formatMinutes(minutes),
    workouts: workoutCount(entries, week),
    streak: streaks(entries, now).current,
    activeDays: days.filter((d) => d.active).length,
    rangeLabel: `${fmt(start)} – ${fmt(end)}`,
  };
}

const INK = '#3b1f2e';
const MUTED = '#7e6273';
const PINK = '#ffb0cd';
const PINK_DEEP = '#f79ac0';
const ROSE = '#bd3270';

function roundRect(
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

/** Draws the card. `ctx` is anything canvas-shaped, so a test can watch it. */
export function drawWeekCard(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  data: WeekCardData,
): void {
  const font = (weight: number, size: number) =>
    `${weight} ${size}px 'Rubik', -apple-system, BlinkMacSystemFont, 'SF Pro Text', system-ui, sans-serif`;

  // The blush field, with the same light from the top left as the icon.
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#fff6fa');
  bg.addColorStop(0.55, '#fdeef4');
  bg.addColorStop(1, '#f6d8e6');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // The card.
  ctx.save();
  ctx.shadowColor = 'rgba(180, 96, 130, 0.22)';
  ctx.shadowBlur = 60;
  ctx.shadowOffsetY = 18;
  ctx.fillStyle = '#ffffff';
  roundRect(ctx, 70, 70, width - 140, height - 140, 64);
  ctx.fill();
  ctx.restore();

  // Her emblem, and the name.
  ctx.save();
  ctx.translate(126, 128);
  drawEmblem(ctx, 84, 0, 0.4, [], true);
  ctx.restore();
  ctx.fillStyle = INK;
  ctx.font = font(700, 46);
  ctx.textBaseline = 'middle';
  ctx.fillText('LouiseFit', 232, 172);

  // The week it covers.
  ctx.fillStyle = MUTED;
  ctx.font = font(500, 30);
  ctx.fillText(`Week of ${data.rangeLabel}`, 126, 268);

  // The headline number.
  ctx.fillStyle = INK;
  ctx.font = font(700, 168);
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(data.minutesLabel, 120, 470);
  ctx.fillStyle = MUTED;
  ctx.font = font(500, 38);
  ctx.fillText('of focus this week', 126, 528);

  // Three facts under it.
  const facts: [string, string][] = [
    [String(data.workouts), data.workouts === 1 ? 'workout' : 'workouts'],
    [String(data.streak), data.streak === 1 ? 'day in a row' : 'days in a row'],
    [String(data.activeDays), 'days logged'],
  ];
  facts.forEach(([value, label], i) => {
    const x = 126 + i * 280;
    ctx.fillStyle = INK;
    ctx.font = font(700, 64);
    ctx.fillText(value, x, 660);
    ctx.fillStyle = MUTED;
    ctx.font = font(500, 28);
    ctx.fillText(label, x, 700);
  });

  // The week itself: seven bars, the tallest day setting the scale.
  const peak = Math.max(60, ...data.days.map((d) => d.minutes));
  const base = 1020;
  const barWidth = 74;
  const gap = 44;
  data.days.forEach((day, i) => {
    const x = 126 + i * (barWidth + gap);
    const height = day.minutes > 0 ? Math.max(14, (day.minutes / peak) * 260) : 10;

    ctx.fillStyle = 'rgba(59, 31, 46, 0.07)';
    roundRect(ctx, x, base - 260, barWidth, 260, barWidth / 2);
    ctx.fill();

    if (day.minutes > 0) {
      const fill = ctx.createLinearGradient(0, base - height, 0, base);
      fill.addColorStop(0, PINK);
      fill.addColorStop(1, PINK_DEEP);
      ctx.fillStyle = fill;
    } else {
      ctx.fillStyle = 'rgba(59, 31, 46, 0.12)';
    }
    roundRect(ctx, x, base - (day.minutes > 0 ? height : 10), barWidth, day.minutes > 0 ? height : 10, barWidth / 2);
    ctx.fill();

    ctx.fillStyle = day.active ? INK : MUTED;
    ctx.font = font(600, 30);
    ctx.textAlign = 'center';
    ctx.fillText(day.letter, x + barWidth / 2, base + 52);
    ctx.textAlign = 'left';
  });

  // Where it came from, in the corner.
  ctx.fillStyle = ROSE;
  ctx.font = font(600, 26);
  ctx.textAlign = 'right';
  ctx.fillText('louisefit.vercel.app', width - 126, height - 120);
  ctx.textAlign = 'left';
}

export type ShareResult = 'shared' | 'saved' | 'failed';

/** Draws the card, then hands it to the phone: share sheet, or a download. */
export async function shareWeekCard(data: WeekCardData): Promise<ShareResult> {
  if (typeof document === 'undefined') return 'failed';

  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1350;
  const ctx = canvas.getContext('2d');
  if (!ctx) return 'failed';
  drawWeekCard(ctx, canvas.width, canvas.height, data);

  const blob = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob((b) => resolve(b), 'image/png');
  });
  if (!blob) return 'failed';

  const file = new File([blob], 'louisefit-week.png', { type: 'image/png' });
  const nav = navigator as Navigator & {
    canShare?: (data: { files?: File[] }) => boolean;
  };

  if (nav.canShare?.({ files: [file] })) {
    try {
      await nav.share({ files: [file], title: 'My week' });
      return 'shared';
    } catch {
      // She closed the sheet, or it refused: fall through to the file.
    }
  }

  try {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'louisefit-week.png';
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return 'saved';
  } catch {
    return 'failed';
  }
}
