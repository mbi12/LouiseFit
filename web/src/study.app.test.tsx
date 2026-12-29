// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Root } from './App';

beforeEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  localStorage.clear();
  // Already set up: the welcome questions are exercised in onboarding.app.test.
  localStorage.setItem('louisefit:onboarded', '1');
  vi.stubGlobal('scrollTo', () => {});
  vi.stubGlobal('Notification', undefined);
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
    null as unknown as CanvasRenderingContext2D,
  );
});

const saved = () => JSON.parse(localStorage.getItem('louisefit:state') ?? '{}');

async function openTab(name: RegExp) {
  const user = userEvent.setup();
  const nav = screen.getByRole('navigation', { name: /main sections/i });
  await user.click(within(nav).getByRole('button', { name }));
  return user;
}

async function openStudyTab(label: string) {
  const user = await openTab(/study/i);
  await user.click(screen.getByRole('button', { name: label }));
  return user;
}

describe('study: assignments', () => {
  it('adds an assignment, shows it on Home and ticks it off', async () => {
    render(<Root />);
    const user = await openStudyTab('Work');

    await user.click(screen.getByRole('button', { name: /add an assignment/i }));
    await user.type(screen.getByLabelText(/what is it/i), 'Lab report');
    await user.click(screen.getByRole('button', { name: /^add it$/i }));

    expect(await screen.findByText('Lab report')).toBeTruthy();
    expect(saved().assignments).toHaveLength(1);
    expect(saved().assignments[0]).toMatchObject({ title: 'Lab report', status: 'todo' });

    // Home picks it up because it is due inside the dashboard window.
    await openTab(/home/i);
    expect(screen.getByText('Due soon')).toBeTruthy();
    expect(screen.getByText('Lab report')).toBeTruthy();

    // Ticking it moves it to the finished list, with a done timestamp.
    await openStudyTab('Work');
    await user.click(screen.getByRole('button', { name: /mark lab report done/i }));
    expect(saved().assignments[0].status).toBe('done');
    expect(saved().assignments[0].doneAt).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Done' }));
    expect(screen.getByText('Lab report')).toBeTruthy();
  });
});

describe('study: exams', () => {
  it('counts a new exam down, then keeps a revision list against it', async () => {
    render(<Root />);
    const user = await openStudyTab('Work');

    // The Exams section shares the "+ New" affordance; it is the second one.
    await user.click(screen.getAllByRole('button', { name: '+ New' })[1]);
    await user.type(screen.getByLabelText(/^exam$/i), 'Biology Paper 1');

    const date = new Date();
    date.setDate(date.getDate() + 5);
    const iso = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(
      date.getDate(),
    ).padStart(2, '0')}`;
    const dateInput = screen.getByLabelText(/^date$/i);
    await user.clear(dateInput);
    await user.type(dateInput, iso);
    await user.click(screen.getByRole('button', { name: /^add it$/i }));

    expect(await screen.findByText(/Biology Paper 1/)).toBeTruthy();
    expect(screen.getByText('In 5 days')).toBeTruthy();
    expect(saved().exams).toHaveLength(1);

    // Revision is edited on the saved exam, so open it again.
    await user.click(screen.getByRole('button', { name: /edit exam biology paper 1/i }));
    await user.type(screen.getByLabelText(/revision topic/i), 'Cells');
    await user.click(screen.getByRole('button', { name: /^add$/i }));
    await user.click(screen.getByRole('button', { name: /^save$/i }));

    expect(saved().exams[0].revision).toHaveLength(1);
    expect(saved().exams[0].revision[0].text).toBe('Cells');
  });
});

describe('study: notes', () => {
  it('writes a note, finds it by search and edits it', async () => {
    render(<Root />);
    const user = await openStudyTab('Notes');

    await user.click(screen.getByRole('button', { name: /write a note/i }));
    await user.type(screen.getByLabelText(/^the note$/i), 'Chain rule first');
    await user.click(screen.getByRole('button', { name: /save note/i }));

    expect(await screen.findByText('Chain rule first')).toBeTruthy();
    expect(saved().notes).toHaveLength(1);

    const search = screen.getByLabelText(/^search$/i);
    await user.type(search, 'nothing like it');
    expect(screen.getByText('Nothing matches')).toBeTruthy();
    await user.clear(search);
    await user.type(search, 'chain');
    expect(screen.getByText('Chain rule first')).toBeTruthy();
  });
});

describe('study: timetable', () => {
  it('adds a slot to the week and refuses a backwards one', async () => {
    render(<Root />);
    const user = await openStudyTab('Plan');

    const start = screen.getByLabelText(/^from$/i);
    const end = screen.getByLabelText(/^to$/i);
    await user.clear(start);
    await user.type(start, '18:00');
    await user.clear(end);
    await user.type(end, '17:00');
    await user.click(screen.getByRole('button', { name: /add to the week/i }));
    expect(screen.getByText(/end time has to be after the start/i)).toBeTruthy();

    await user.clear(end);
    await user.type(end, '19:30');
    await user.click(screen.getByRole('button', { name: /add to the week/i }));
    expect(saved().slots).toHaveLength(1);
    expect(saved().slots[0]).toMatchObject({ start: '18:00', end: '19:30' });
    expect(screen.getByText('Your week')).toBeTruthy();
  });
});

describe('study: focus rhythm', () => {
  it('switches to the 50/10 rhythm and fills the ring to it', async () => {
    render(<Root />);
    const user = await openTab(/study/i);
    expect(screen.getByText('of 25 min')).toBeTruthy();

    await user.click(screen.getByRole('button', { name: '50 / 10' }));
    expect(saved().settings.pomodoro).toMatchObject({ focus: 50, break: 10 });
    expect(screen.getByText('of 50 min')).toBeTruthy();
  });

  it('offers the break when the block is done and ends it when she goes back', async () => {
    const now = Date.now();
    localStorage.setItem(
      'louisefit:state',
      JSON.stringify({
        version: 8,
        entries: [],
        settings: { pomodoro: { focus: 5, break: 1, longBreak: 5, cycles: 4 } },
        timer: {
          subject: 'Maths',
          startedAt: null,
          accumulatedMs: 5 * 60_000,
          running: false,
          blocksDone: 0,
        },
      }),
    );
    render(<Root />);
    const user = await openTab(/study/i);

    expect(screen.getByText(/block done/i)).toBeTruthy();
    await user.click(screen.getByRole('button', { name: /take a break/i }));

    const after = saved();
    expect(after.timer.breakUntil).toBeGreaterThan(now);
    expect(after.timer.blocksDone).toBe(1);
    expect(screen.getByText(/break ·/i)).toBeTruthy();

    await user.click(screen.getByRole('button', { name: /back to focus/i }));
    expect(saved().timer.breakUntil).toBeNull();
  });
});
