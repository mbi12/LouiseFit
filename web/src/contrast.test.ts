import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/**
 * The palette is the design, so it has to be readable — checked here rather than
 * assumed. Every ratio below is WCAG 2.1: 4.5:1 for normal text, 3:1 for large.
 * If someone lightens a token for looks, this fails.
 */

const css = readFileSync(new URL('./styles.css', import.meta.url), 'utf8');

function token(name: string): string {
  const match = css.match(new RegExp(`--${name}:\\s*([^;]+);`));
  if (!match) throw new Error(`no token --${name}`);
  return match[1].trim();
}

/**
 * The same token, read from the night palette. Night mode is a second set of
 * values for the same names, so it gets the same scrutiny — a dark theme that
 * is pretty and unreadable is worse than no dark theme.
 */
function darkToken(name: string): string {
  const block = css.match(/\[data-theme='dark'\] \{([\s\S]*?)\n\}/);
  if (!block) throw new Error('no night palette');
  const match = block[1].match(new RegExp(`--${name}:\\s*([^;]+);`));
  if (!match) throw new Error(`no night token --${name}`);
  return match[1].trim();
}

function parse(color: string): { r: number; g: number; b: number; a: number } {
  const hex = color.match(/^#([0-9a-f]{6})$/i);
  if (hex) {
    const n = parseInt(hex[1], 16);
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255, a: 1 };
  }
  const rgba = color.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*([\d.]+))?\s*\)$/i);
  if (rgba) {
    return {
      r: Number(rgba[1]),
      g: Number(rgba[2]),
      b: Number(rgba[3]),
      a: rgba[4] === undefined ? 1 : Number(rgba[4]),
    };
  }
  throw new Error(`cannot read colour ${color}`);
}

/** Flatten a translucent colour onto the surface behind it. */
function over(fg: string, bg: string): { r: number; g: number; b: number } {
  const f = parse(fg);
  const b = parse(bg);
  return {
    r: Math.round(f.r * f.a + b.r * (1 - f.a)),
    g: Math.round(f.g * f.a + b.g * (1 - f.a)),
    b: Math.round(f.b * f.a + b.b * (1 - f.a)),
  };
}

function luminance({ r, g, b }: { r: number; g: number; b: number }): number {
  const f = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}

function contrast(fg: string, bg: string): number {
  const a = luminance(over(fg, bg));
  const b = luminance(parse(bg));
  const hi = Math.max(a, b);
  const lo = Math.min(a, b);
  return (hi + 0.05) / (lo + 0.05);
}

const surfaces = ['bg', 'surface', 'surface-2', 'surface-3'];
const pastels = ['pink-card', 'lavender-card', 'peach-card'];

describe('text on the surfaces it actually sits on', () => {
  it.each(surfaces)('body text reads on --%s', (surface) => {
    expect(contrast(token('text'), token(surface))).toBeGreaterThanOrEqual(7);
  });

  it.each(surfaces)('secondary text reads on --%s', (surface) => {
    expect(contrast(token('text-2'), token(surface))).toBeGreaterThanOrEqual(4.5);
  });

  it.each(surfaces)('the quietest text still passes AA on --%s', (surface) => {
    expect(contrast(token('text-3'), token(surface))).toBeGreaterThanOrEqual(4.5);
  });
});

describe('the pastel cards', () => {
  it.each(pastels)('dark plum type is strong on --%s', (card) => {
    expect(contrast(token('on-pastel'), token(card))).toBeGreaterThanOrEqual(7);
  });

  it.each(pastels)('the soft line under it still passes AA on --%s', (card) => {
    // This one was 4.38:1 at 0.66 alpha before the token was darkened.
    expect(contrast(token('on-pastel-soft'), token(card))).toBeGreaterThanOrEqual(4.5);
  });
});

describe('accents used as text', () => {
  it('the rose reads on both the canvas and a card', () => {
    expect(contrast(token('accent-strong'), token('surface'))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(token('accent-strong'), token('bg'))).toBeGreaterThanOrEqual(4.5);
  });

  it('ink on the pink accent is legible', () => {
    expect(contrast(token('accent-ink'), token('accent'))).toBeGreaterThanOrEqual(4.5);
  });

  it('the lavender, peach and danger tones hold up on white', () => {
    for (const name of ['lavender-strong', 'peach-strong', 'danger']) {
      expect(contrast(token(name), token('surface'))).toBeGreaterThanOrEqual(4.5);
    }
  });
});

describe('the night palette', () => {
  const dark = (name: string) => darkToken(name);

  it.each(surfaces)('body text still reads on the dark --%s', (surface) => {
    expect(contrast(dark('text'), dark(surface))).toBeGreaterThanOrEqual(7);
  });

  it.each(surfaces)('secondary and quiet text still pass AA on the dark --%s', (surface) => {
    expect(contrast(dark('text-2'), dark(surface))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(dark('text-3'), dark(surface))).toBeGreaterThanOrEqual(4.5);
  });

  it.each(pastels)('light type reads on the deep --%s', (card) => {
    expect(contrast(dark('on-pastel'), dark(card))).toBeGreaterThanOrEqual(7);
    expect(contrast(dark('on-pastel-soft'), dark(card))).toBeGreaterThanOrEqual(4.5);
  });

  it('the pink survives the swap: ink on accent, and the rose as text', () => {
    expect(contrast(dark('accent-ink'), dark('accent'))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(dark('accent-strong'), dark('surface'))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(dark('accent-strong'), dark('bg'))).toBeGreaterThanOrEqual(4.5);
  });

  it('the lavender, peach and danger tones are lifted for the dark ground', () => {
    for (const name of ['lavender-strong', 'peach-strong', 'danger']) {
      expect(contrast(dark(name), dark('surface'))).toBeGreaterThanOrEqual(4.5);
      expect(contrast(dark(name), dark('bg'))).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('is genuinely darker than the day palette, not just a different hue', () => {
    const night = parse(dark('bg'));
    const day = parse(token('bg'));
    const sum = (c: { r: number; g: number; b: number }) => c.r + c.g + c.b;
    expect(sum(night)).toBeLessThan(sum(day) / 3);
  });
});
