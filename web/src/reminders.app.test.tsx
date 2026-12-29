// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Root } from './App';
import { dayKey } from './date';
import { DEFAULT_SETTINGS } from './storage';
import type { Reminder } from './types';

const TODAY = dayKey(new Date());

beforeEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  localStorage.clear();
  // Already set up: the welcome questions are exercised in onboarding.app.test.
  localStorage.setItem('louisefit:onboarded', '1');
  vi.stubGlobal('scrollTo', () => {});
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
    null as unknown as CanvasRenderingContext2D,
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

/** A Notification the test can inspect, with the permission the phone would report. */
function stubNotification(permission: 'granted' | 'denied' | 'default') {
  const sent: { title: string; body?: string }[] = [];
  class FakeNotification {
    static permission = permission;
    static requestPermission = vi.fn(async () => permission);
    constructor(title: string, options?: { body?: string }) {
      sent.push({ title, body: options?.body });
    }
  }
  vi.stubGlobal('Notification', FakeNotification);
  return sent;
}

const water: Reminder = {
  id: 'r-water',
  kind: 'water',
  title: 'Water',
  time: '09:00',
  days: [],
  enabled: true,
};

function seed(over: {
  reminders?: Reminder[];
  firedReminders?: string[];
  settings?: Record<string, unknown>;
  entries?: unknown[];
} = {}) {
  localStorage.setItem(
    'louisefit:state',
    JSON.stringify({
      version: 12,
      entries: over.entries ?? [],
      settings: { ...DEFAULT_SETTINGS, ...(over.settings ?? {}) },
      reminders: over.reminders ?? [],
      firedReminders: over.firedReminders ?? [],
    }),
  );
}

function saved() {
  return JSON.parse(localStorage.getItem('louisefit:state') ?? '{}');
}

/** The splash covers the app (and any toast) until it is skipped or times out. */
async function dismissSplash() {
  fireEvent.keyDown(window, { key: 'Escape' });
  await waitFor(() => expect(screen.queryByTestId('splash')).toBeNull());
}

async function openReminders() {
  const user = userEvent.setup();
  await user.click(screen.getByRole('button', { name: /open profile/i }));
  await user.click(await screen.findByRole('button', { name: /open reminders/i }));
  const sheet = await screen.findByRole('dialog', { name: 'Reminders' });
  return { user, sheet };
}

describe('the reminders screen', () => {
  it('is reachable from Profile and says honestly when it can fire', async () => {
    stubNotification('default');
    seed();
    render(<Root />);
    const { sheet } = await openReminders();

    expect(within(sheet).getByText(/cannot wake the phone while the app is closed/i)).toBeTruthy();
    expect(within(sheet).getByText(/no reminders are switched on/i)).toBeTruthy();
    expect(within(sheet).getByText('No reminders yet')).toBeTruthy();
  });

  it('adds a reminder, remembers it, and lists it', async () => {
    stubNotification('default');
    seed();
    render(<Root />);
    const { user, sheet } = await openReminders();

    await user.click(within(sheet).getByRole('button', { name: '+ Add' }));
    const form = await screen.findByRole('dialog', { name: 'New reminder' });

    const title = within(form).getByLabelText(/what it is/i);
    await user.clear(title);
    await user.type(title, 'Stretch before bed');

    // A masked time field does not take typing well in jsdom; set it directly.
    const time = within(form).getByLabelText(/^time$/i);
    fireEvent.change(time, { target: { value: '21:30' } });

    await user.click(within(form).getByRole('button', { name: /^weekdays$/i }));
    await user.click(within(form).getByRole('button', { name: /add reminder/i }));

    await waitFor(() => expect(saved().reminders).toHaveLength(1));
    const stored = saved().reminders[0];
    expect(stored).toMatchObject({
      title: 'Stretch before bed',
      time: '21:30',
      days: [1, 2, 3, 4, 5],
      enabled: true,
    });
    // Back on the list, with the days spelled out rather than as numbers.
    const list = await screen.findByRole('dialog', { name: 'Reminders' });
    expect(within(list).getByText('Stretch before bed')).toBeTruthy();
    expect(within(list).getByText('Weekdays · 9:30 pm')).toBeTruthy();
    expect(screen.getByText('Reminder saved')).toBeTruthy();
  });

  it('edits a reminder and can switch it off without deleting it', async () => {
    stubNotification('default');
    seed({ reminders: [water] });
    render(<Root />);
    const { user, sheet } = await openReminders();

    await user.click(within(sheet).getByRole('button', { name: 'Edit Water' }));
    const form = await screen.findByRole('dialog', { name: 'Edit reminder' });

    await user.click(within(form).getByRole('switch', { name: /reminder switched on/i }));
    await user.click(within(form).getByRole('button', { name: /save reminder/i }));

    await waitFor(() => expect(saved().reminders[0].enabled).toBe(false));
    const list = await screen.findByRole('dialog', { name: 'Reminders' });
    expect(within(list).getByText('Off · Every day · 9:00 am')).toBeTruthy();
    expect(screen.getByText('Reminder updated')).toBeTruthy();
  });

  it('deletes only on the second tap', async () => {
    stubNotification('default');
    seed({ reminders: [water] });
    render(<Root />);
    const { user, sheet } = await openReminders();

    await user.click(within(sheet).getByRole('button', { name: 'Edit Water' }));
    const form = await screen.findByRole('dialog', { name: 'Edit reminder' });

    await user.click(within(form).getByRole('button', { name: /delete reminder/i }));
    expect(saved().reminders).toHaveLength(1); // first tap only asks

    await user.click(screen.getByRole('button', { name: /tap again to delete/i }));
    await waitFor(() => expect(saved().reminders).toHaveLength(0));
    const list = await screen.findByRole('dialog', { name: 'Reminders' });
    expect(within(list).getByText('No reminders yet')).toBeTruthy();
  });

  it('shows what comes next, and explains a browser with no notifications', async () => {
    vi.stubGlobal('Notification', undefined);
    seed({ reminders: [water] });
    render(<Root />);
    const { sheet } = await openReminders();

    expect(within(sheet).getByText(/This browser has none/i)).toBeTruthy();
    expect(within(sheet).getByText(/^Next: Water/)).toBeTruthy();
  });
});

describe('the reminder runner', () => {
  it('raises a due reminder on open, once, and records that it was said', async () => {
    const sent = stubNotification('granted');
    seed({ reminders: [{ ...water, time: '00:00' }] });
    render(<Root />);
    await dismissSplash();

    expect(await screen.findByText(/Reminder · Water/)).toBeTruthy();
    await waitFor(() => expect(saved().firedReminders).toContain(`water:r-water:${TODAY}`));
    expect(sent).toHaveLength(1);
    expect(sent[0].title).toBe('Water');
  });

  it('says nothing while the loading screen is still up', async () => {
    const sent = stubNotification('granted');
    seed({ reminders: [{ ...water, time: '00:00' }] });
    render(<Root />);

    // The splash can hold for ten seconds; a toast shown behind it is lost.
    await new Promise((resolve) => setTimeout(resolve, 120));
    expect(screen.queryByText(/Reminder · Water/)).toBeNull();
    expect(sent).toHaveLength(0);

    await dismissSplash();
    expect(await screen.findByText(/Reminder · Water/)).toBeTruthy();
  });

  it('shows it inside the app when the browser refuses notifications', async () => {
    const sent = stubNotification('denied');
    seed({ reminders: [{ ...water, time: '00:00' }] });
    render(<Root />);
    await dismissSplash();

    expect(await screen.findByText(/Reminder · Water/)).toBeTruthy();
    expect(sent).toHaveLength(0);
  });

  it('does not repeat a reminder that has already been shown today', async () => {
    stubNotification('granted');
    seed({
      reminders: [{ ...water, time: '00:00' }],
      firedReminders: [`water:r-water:${TODAY}`],
    });
    render(<Root />);
    await dismissSplash();

    await new Promise((resolve) => setTimeout(resolve, 60));
    expect(screen.queryByText(/Reminder · Water/)).toBeNull();
  });

  it('leaves a switched-off reminder silent', async () => {
    stubNotification('granted');
    seed({ reminders: [{ ...water, time: '00:00', enabled: false }] });
    render(<Root />);
    await dismissSplash();

    await new Promise((resolve) => setTimeout(resolve, 60));
    expect(screen.queryByText(/Reminder · Water/)).toBeNull();
  });

  it('keeps the evening study nudge, and only when she is behind her goal', async () => {
    stubNotification('granted');
    seed({ settings: { remindersEnabled: true, reminderTime: '00:00', dailyStudyGoal: 60 } });
    render(<Root />);
    await dismissSplash();

    expect(await screen.findByText(/Reminder · Evening study reminder/)).toBeTruthy();
    await waitFor(() => expect(saved().firedReminders).toContain(`study:evening:${TODAY}`));
  });

  it('stays quiet when the evening goal is already met', async () => {
    stubNotification('granted');
    const now = new Date();
    seed({
      settings: { remindersEnabled: true, reminderTime: '00:00', dailyStudyGoal: 30 },
      entries: [
        {
          id: 'e1',
          kind: 'study',
          title: 'Maths',
          date: now.toISOString(),
          minutes: 45,
        },
      ],
    });
    render(<Root />);
    await dismissSplash();

    await new Promise((resolve) => setTimeout(resolve, 60));
    expect(screen.queryByText(/Evening study reminder/)).toBeNull();
  });
});
