// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ErrorBoundary } from './components/ErrorBoundary';

function Bomb(): never {
  throw new Error('boom');
}

beforeEach(() => {
  cleanup();
  // React logs the caught error; that is expected here and would drown the run.
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('when a screen throws', () => {
  it('shows one honest card instead of a blank page', () => {
    render(
      <ErrorBoundary>
        <Bomb />
      </ErrorBoundary>,
    );

    expect(screen.getByRole('alert')).toBeTruthy();
    expect(screen.getByText('Something went wrong')).toBeTruthy();
    // The thing she actually needs to know.
    expect(screen.getByText(/still stored on this phone/i)).toBeTruthy();
    expect(screen.getByRole('button', { name: /reload the app/i })).toBeTruthy();
  });

  it('offers another go, and catches it again if it fails again', async () => {
    const user = userEvent.setup();
    let shouldThrow = true;
    function Flaky() {
      if (shouldThrow) throw new Error('boom');
      return <p>Recovered</p>;
    }

    render(
      <ErrorBoundary>
        <Flaky />
      </ErrorBoundary>,
    );

    shouldThrow = false;
    await user.click(screen.getByRole('button', { name: /try again/i }));
    expect(screen.getByText('Recovered')).toBeTruthy();
  });
});
