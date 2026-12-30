import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/**
 * A stylesheet this size breaks quietly: a renamed token leaves a rule pointing
 * at nothing, the browser drops the declaration, and the only symptom is
 * something invisible on one screen. This reads the file and insists that every
 * token used is defined, and that night mode has a value for the ones it must.
 */

const css = readFileSync(new URL('./styles.css', import.meta.url), 'utf8');

function definedIn(pattern: RegExp): Set<string> {
  const block = css.match(pattern);
  if (!block) throw new Error(`no block matched ${pattern}`);
  return new Set(Array.from(block[1].matchAll(/--([a-z0-9-]+):/g)).map((m) => m[1]));
}

const declared = definedIn(/:root \{([\s\S]*?)\n\}/);
const night = definedIn(/\[data-theme='dark'\] \{([\s\S]*?)\n\}/);
const used = new Set(Array.from(css.matchAll(/var\(--([a-z0-9-]+)/g)).map((m) => m[1]));
// Declared somewhere in this file, in any block — the subject colours and the
// couple of measurements the app sets from JavaScript.
const anywhere = new Set(Array.from(css.matchAll(/--([a-z0-9-]+):/g)).map((m) => m[1]));
const fromScript = new Set(['install-inset', 'kb']);

describe('the stylesheet', () => {
  it('never points at a token that does not exist', () => {
    const missing = [...used]
      .filter((name) => !anywhere.has(name) && !fromScript.has(name))
      .sort();
    expect(missing).toEqual([]);
  });

  it('defines night values for everything the page is painted with', () => {
    const must = [
      'paper',
      'bg',
      'surface',
      'surface-2',
      'surface-3',
      'text',
      'text-2',
      'text-3',
      'on-pastel',
      'accent',
      'accent-ink',
      'accent-strong',
      'pink-card',
      'lavender-card',
      'peach-card',
      'hair',
      'hair-2',
      'track',
      'glass-fill',
      'glass-edge',
      'glass-spec',
    ];
    for (const name of must) expect(night.has(name)).toBe(true);
  });

  it('keeps the day palette as the default, with no theme attribute needed', () => {
    // `--bg` lives in :root, not behind a selector, so a phone that never opens
    // Profile still gets a finished app.
    expect(declared.has('bg')).toBe(true);
    expect(declared.has('paper')).toBe(true);
  });
});
