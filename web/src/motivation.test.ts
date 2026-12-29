import { describe, expect, it } from 'vitest';
import { beat, momentFor, prompt, restSecondsLeft, sessionLabel } from './motivation';

const base = { minutes: 0, setsDone: 0, targetSets: 0, restLeft: null, name: '' };

describe('what she reads mid-session', () => {
  it('picks the pool from where she is, not at random', () => {
    expect(momentFor({ ...base, minutes: 0 })).toBe('start');
    expect(momentFor({ ...base, minutes: 3 })).toBe('early');
    expect(momentFor({ ...base, minutes: 12 })).toBe('middle');
    expect(momentFor({ ...base, minutes: 25 })).toBe('late');
    expect(momentFor({ ...base, minutes: 45 })).toBe('long');
    expect(momentFor({ ...base, minutes: 12, restLeft: 40 })).toBe('resting');
  });

  it('changes line as the session goes on, and then cycles', () => {
    const lines = [0, 1, 2, 3, 4].map((m) => prompt({ ...base, minutes: m }));
    expect(new Set(lines).size).toBeGreaterThan(1);
    // Beat repeats every 75 seconds; the pool is finite, so it comes back round.
    expect(beat({ ...base, minutes: 0 })).toBe(0);
    expect(beat({ ...base, minutes: 1 })).toBe(0);
    expect(beat({ ...base, minutes: 2 })).toBe(1);
  });

  it('counts sets down when she is doing sets', () => {
    // With two sets still to go it stays general; only the last two get counted.
    expect(prompt({ ...base, minutes: 10, setsDone: 1, targetSets: 3 }).length).toBeGreaterThan(10);
    expect(prompt({ ...base, minutes: 10, setsDone: 2, targetSets: 3 })).toBe(
      'One set left. Make it the good one.',
    );
    expect(prompt({ ...base, minutes: 10, setsDone: 3, targetSets: 3 })).toBe(
      'Every set done. Log it and go be proud.',
    );
  });

  it('uses her name, but only at the start', () => {
    expect(prompt({ ...base, minutes: 0, name: 'Louise' })).toMatch(/^Louise — /);
    expect(prompt({ ...base, minutes: 10, name: 'Louise' })).not.toMatch(/^Louise/);
    expect(prompt({ ...base, minutes: 0, name: '   ' })).not.toMatch(/^ — /);
  });

  it('says what she is on', () => {
    expect(sessionLabel('Boxing', 0, 3)).toBe('Boxing · set 1 of 3');
    expect(sessionLabel('Boxing', 2, 3)).toBe('Boxing · set 3 of 3');
    expect(sessionLabel('Running', 0, 0)).toBe('Running');
  });

  it('counts a rest down, and stops at zero', () => {
    const now = 1_000_000;
    expect(restSecondsLeft(null, now)).toBeNull();
    expect(restSecondsLeft(now + 60_000, now)).toBe(60);
    expect(restSecondsLeft(now + 1, now)).toBe(1);
    expect(restSecondsLeft(now - 5_000, now)).toBe(0);
  });
});
