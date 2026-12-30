import { describe, expect, it } from 'vitest';
import { backupIsDue } from './backup';

const now = new Date('2026-12-29T10:00:00Z');

describe('backup nudge', () => {
  it('says nothing with an empty log', () => {
    expect(backupIsDue(0, undefined, now)).toBe(false);
    expect(backupIsDue(0, '2020-01-01T00:00:00Z', now)).toBe(false);
  });

  it('waits until there is something worth losing', () => {
    expect(backupIsDue(1, undefined, now)).toBe(false);
    expect(backupIsDue(2, undefined, now)).toBe(false);
    expect(backupIsDue(3, undefined, now)).toBe(true);
  });

  it('goes quiet for a fortnight after a copy leaves the phone', () => {
    expect(backupIsDue(20, '2026-12-20T10:00:00Z', now)).toBe(false);
    expect(backupIsDue(20, '2026-12-16T10:00:00Z', now)).toBe(false);
    expect(backupIsDue(20, '2026-12-01T10:00:00Z', now)).toBe(true);
  });

  it('treats an unreadable date as never having backed up', () => {
    expect(backupIsDue(5, 'not-a-date', now)).toBe(true);
  });
});
