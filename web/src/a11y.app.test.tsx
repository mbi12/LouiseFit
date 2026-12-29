// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Root } from './App';

/**
 * The rules checked here are the ones that can be checked without a screen
 * reader: every control announces something, every field has a label, no id is
 * used twice, the current section is marked, and Escape closes a sheet. Colour
 * contrast lives in `contrast.test.ts`.
 */

beforeEach(() => {
  cleanup();
  vi.useRealTimers();
  localStorage.clear();
  // Already set up: the welcome questions are exercised in onboarding.app.test.
  localStorage.setItem('louisefit:onboarded', '1');
  vi.stubGlobal('scrollTo', () => {});
  vi.stubGlobal('Notification', undefined);
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
    null as unknown as CanvasRenderingContext2D,
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function accessibleName(el: Element): string {
  if (el.closest('[aria-hidden="true"]')) return 'hidden';
  const aria = el.getAttribute('aria-label');
  if (aria?.trim()) return aria.trim();
  const labelledBy = el.getAttribute('aria-labelledby');
  if (labelledBy) {
    const text = labelledBy
      .split(/\s+/)
      .map((id) => document.getElementById(id)?.textContent ?? '')
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (text) return text;
  }
  if (
    el instanceof HTMLInputElement ||
    el instanceof HTMLTextAreaElement ||
    el instanceof HTMLSelectElement
  ) {
    if (el.labels?.length) {
      const text = Array.from(el.labels)
        .map((label) => label.textContent ?? '')
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim();
      if (text) return text;
    }
    if (el instanceof HTMLInputElement && el.type === 'file') return 'file';
    if ('placeholder' in el && el.placeholder) return `placeholder:${el.placeholder}`;
  }
  const text = (el.textContent ?? '').replace(/\s+/g, ' ').trim();
  if (text) return text;
  const title = el.getAttribute('title');
  return title ? `title:${title}` : '';
}

/** Escape is heard by the document and by the window; dispatch where both can see it. */
function escape() {
  fireEvent.keyDown(document, { key: 'Escape' });
}

/** Every interactive thing on screen right now, described for a failure message. */
function interactive(): Element[] {
  return Array.from(
    document.querySelectorAll(
      'button, [role="switch"], [role="button"], a[href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
    ),
  ).filter((el) => !(el as HTMLButtonElement).disabled);
}

function unnamed(): string[] {
  return interactive()
    .filter((el) => !accessibleName(el))
    .map((el) => el.outerHTML.slice(0, 140));
}

function unlabelledFields(): string[] {
  return Array.from(document.querySelectorAll('input, select, textarea'))
    .filter((el) => !(el as HTMLInputElement).disabled)
    .filter((el) => !accessibleName(el))
    .map((el) => el.outerHTML.slice(0, 140));
}

function duplicateIds(): string[] {
  const ids = Array.from(document.querySelectorAll('[id]')).map((el) => el.id);
  return [...new Set(ids.filter((id, i) => ids.indexOf(id) !== i))];
}

const navButton = (nav: HTMLElement, name: RegExp) =>
  Array.from(nav.querySelectorAll('button')).find((b) => name.test(b.textContent ?? '')) as
    | HTMLElement
    | undefined;

describe('every screen can be read out loud', () => {
  it('has a name for every control, a label for every field, and no doubled ids', async () => {
    const user = userEvent.setup();
    render(<Root />);
    escape();
    await waitFor(() => expect(screen.queryByTestId('splash')).toBeNull());

    const problems: string[] = [];
    const check = (screen: string) => {
      for (const note of unnamed()) problems.push(`${screen}: unnamed ${note}`);
      for (const note of unlabelledFields()) problems.push(`${screen}: unlabelled ${note}`);
      for (const id of duplicateIds()) problems.push(`${screen}: duplicate id #${id}`);
    };

    check('home');
    const nav = screen.getByRole('navigation');

    for (const name of [/^Study$/i, /^Sports$/i, /^Progress$/i]) {
      await user.click(navButton(nav, name) as HTMLElement);
      check(name.source);
    }

    await user.click(navButton(nav, /^Study$/i) as HTMLElement);
    const assignment = screen.queryByRole('button', { name: /add assignment|new assignment/i });
    if (assignment) {
      await user.click(assignment);
      check('assignment sheet');
      escape();
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    }

    await user.click(navButton(nav, /^Sports$/i) as HTMLElement);
    const library = screen.queryByRole('button', { name: /exercise library/i });
    if (library) {
      await user.click(library);
      check('exercise library');
      escape();
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    }

    await user.click(screen.getByRole('button', { name: /open profile/i }));
    check('profile');

    await user.click(screen.getByRole('button', { name: /open reminders/i }));
    check('reminders');
    await user.click(screen.getByRole('button', { name: /\+ add/i }));
    check('reminder form');

    expect(problems).toEqual([]);
  });

  it('marks the section she is on, and closes a sheet with Escape', async () => {
    const user = userEvent.setup();
    render(<Root />);
    escape();
    await waitFor(() => expect(screen.queryByTestId('splash')).toBeNull());

    const nav = screen.getByRole('navigation');
    const current = nav.querySelector('[aria-current="page"]');
    expect(current?.textContent).toMatch(/home/i);

    await user.click(navButton(nav, /^Progress$/i) as HTMLElement);
    expect(nav.querySelector('[aria-current="page"]')?.textContent).toMatch(/progress/i);

    await user.click(screen.getByRole('button', { name: /open profile/i }));
    await user.click(screen.getByRole('button', { name: /open reminders/i }));
    expect(screen.getByRole('dialog', { name: 'Reminders' })).toBeTruthy();

    escape();
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Reminders' })).toBeNull());
  });
});
