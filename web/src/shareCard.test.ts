import { describe, expect, it } from 'vitest';
import { drawLetterCard, drawWeekCard, weekCardData } from './shareCard';
import type { Entry } from './types';

/**
 * The picture is only allowed to say what she actually did — so the numbers come
 * from the same functions the rest of the app counts with, the seven days are the
 * week that contains today, and an empty week draws grey bars, never fake ones.
 */

// Wednesday 30 December 2026. The week it belongs to starts Monday 28 December.
const NOW = new Date(2026, 11, 30, 18, 0);

function at(day: number, hour: number, minutes = 30, kind: Entry['kind'] = 'study'): Entry {
  return {
    id: `${kind}-${day}-${hour}`,
    kind,
    title: kind === 'study' ? 'Mathematics' : 'Run',
    date: new Date(2026, 11, day, hour, 0).toISOString(),
    minutes,
  };
}

describe('what the card counts', () => {
  it('covers Monday to Sunday of the week she is in', () => {
    const data = weekCardData([], NOW);
    expect(data.days).toHaveLength(7);
    expect(data.days[0].date).toBe('2026-12-28');
    expect(data.days[6].date).toBe('2027-01-03');
  });

  it('adds up only the days inside this week', () => {
    const entries = [
      at(28, 9, 60), // Monday, in
      at(30, 9, 30), // Wednesday, in
      at(27, 9, 500), // Sunday before — last week, out
      at(4, 9, 500), // January 4 — next week, out
    ];
    const data = weekCardData(entries, NOW);

    expect(data.minutes).toBe(90);
    expect(data.minutesLabel).toBe('1 h 30 m');
    expect(data.activeDays).toBe(2);
    expect(data.days[0].minutes).toBe(60);
    expect(data.days[2].minutes).toBe(30);
    expect(data.days[1].minutes).toBe(0);
    expect(data.days[1].active).toBe(false);
  });

  it('counts a workout as a logged day even with no study minutes', () => {
    const data = weekCardData([at(29, 7, 25, 'workout')], NOW);
    expect(data.days[1].active).toBe(true);
    expect(data.days[1].minutes).toBe(0);
    expect(data.workouts).toBe(1);
    expect(data.activeDays).toBe(1);
  });

  it('shows a label she recognises at the top of the card', () => {
    const data = weekCardData([], NOW);
    expect(data.rangeLabel).toContain('28');
    expect(data.rangeLabel).toContain('3');
    expect(data.rangeLabel).toMatch(/–/);
  });

  it('says 0 min and nothing logged when the week is empty', () => {
    const data = weekCardData([], NOW);
    expect(data.minutes).toBe(0);
    expect(data.minutesLabel).toBe('0 min');
    expect(data.activeDays).toBe(0);
    expect(data.workouts).toBe(0);
  });
});

/**
 * A canvas stand-in that records every call. It is a Proxy so that the emblem's
 * arc/rotate/scale drawing is harmless here: this test is about the words and the
 * bars, not about antialiasing.
 */
function stubContext() {
  const calls: { op: string; args: unknown[] }[] = [];
  const props: Record<string, unknown> = {};

  const target = {
    calls,
    createLinearGradient: (...args: unknown[]) => {
      calls.push({ op: 'gradient', args });
      return { addColorStop: (...stop: unknown[]) => calls.push({ op: 'stop', args: stop }) };
    },
  } as Record<string, unknown>;

  return new Proxy(target, {
    get(obj, key: string) {
      if (key in obj) return obj[key];
      if (key in props) return props[key];
      return (...args: unknown[]) => {
        calls.push({ op: key, args });
      };
    },
    set(_obj, key: string, value) {
      props[key] = value;
      return true;
    },
  }) as unknown as CanvasRenderingContext2D & {
    calls: { op: string; args: unknown[] }[];
  };
}

describe('what the picture says', () => {
  const data = weekCardData([at(28, 9, 60), at(30, 9, 30), at(29, 7, 25, 'workout')], NOW);

  it('writes her real numbers and the app name on it', () => {
    const ctx = stubContext();
    drawWeekCard(ctx, 1080, 1350, data);

    const text = ctx.calls.filter((c) => c.op === 'fillText').map((c) => c.args[0]);
    expect(text).toContain('LouiseFit');
    expect(text).toContain('1 h 30 m');
    expect(text).toContain('louisefit.vercel.app');
    // workout / streak / days logged values
    expect(text).toContain('1');
    expect(text).toContain('3');
  });

  it('draws seven labelled bars, one per weekday, inside the sheet', () => {
    const ctx = stubContext();
    drawWeekCard(ctx, 1080, 1350, data);

    const letters = ctx.calls.filter((c) => c.op === 'fillText').map((c) => c.args[0]) as string[];
    for (const letter of ['M', 'T', 'W', 'F', 'S']) expect(letters).toContain(letter);

    // Nothing is ever drawn outside the canvas.
    const rects = ctx.calls.filter((c) => c.op === 'fillRect');
    expect(rects.length).toBeGreaterThan(0);
    for (const rect of rects) {
      const [x, y, w, h] = rect.args as number[];
      expect(x).toBeGreaterThanOrEqual(0);
      expect(y).toBeGreaterThanOrEqual(0);
      expect(x + w).toBeLessThanOrEqual(1080);
      expect(y + h).toBeLessThanOrEqual(1350);
    }
  });

  it('does not invent a bar for a day she did nothing', () => {
    const empty = stubContext();
    drawWeekCard(empty, 1080, 1350, weekCardData([], NOW));
    const labels = empty.calls.filter((c) => c.op === 'fillText').map((c) => c.args[0]);
    expect(labels).toContain('0 min');
    expect(labels).not.toContain('NaN');
  });
});

describe('his note, as a picture', () => {
  const lines = ['Hey Louise', 'I love you so much', 'Nd I hope u will love this app I made for you'];

  it('puts every line he wrote on it, in order, and never a line that is not his', () => {
    const ctx = stubContext();
    drawLetterCard(ctx, 1080, 1350, lines);

    const drawn = ctx.calls.filter((c) => c.op === 'fillText').map((c) => c.args[0]) as string[];
    const his = drawn.filter((t) => lines.includes(t));
    expect(his).toEqual(lines);
    expect(drawn).toContain('LouiseFit');
    expect(drawn).toContain('louisefit.vercel.app');
  });

  it('fits inside the sheet, whatever the words', () => {
    const ctx = stubContext();
    drawLetterCard(ctx, 1080, 1350, ['a very long first line indeed', ...Array(6).fill('and another')]);

    for (const call of ctx.calls.filter((c) => c.op === 'fillRect')) {
      const [x, y, w, h] = call.args as number[];
      expect(x >= 0 && y >= 0 && x + w <= 1080 && y + h <= 1350).toBe(true);
    }
    const ys = ctx.calls
      .filter((c) => c.op === 'fillText' && lines.includes(c.args[0] as string))
      .map((c) => c.args[2] as number);
    for (const y of ys) expect(y).toBeLessThan(1350 - 140);
  });
});
