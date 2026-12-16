import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Scheduler } from './scheduler';

describe('Scheduler', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('refreshes on the configured interval', async () => {
    const refresh = vi.fn().mockResolvedValue(undefined);
    const scheduler = new Scheduler({ refreshIntervalSeconds: 300, pauseWhenUnfocused: false });
    scheduler.start(refresh);

    await vi.advanceTimersByTimeAsync(300_000);
    expect(refresh).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(300_000);
    expect(refresh).toHaveBeenCalledTimes(2);
    scheduler.stop();
  });

  it('does not refresh while the window is unfocused', async () => {
    const refresh = vi.fn().mockResolvedValue(undefined);
    const scheduler = new Scheduler({ refreshIntervalSeconds: 300, pauseWhenUnfocused: true });
    scheduler.start(refresh);
    scheduler.setFocused(false);
    await vi.advanceTimersByTimeAsync(600_000);
    expect(refresh).not.toHaveBeenCalled();
    scheduler.stop();
  });

  it('refreshes immediately when the window regains focus and the data is stale', async () => {
    const refresh = vi.fn().mockResolvedValue(undefined);
    const scheduler = new Scheduler({ refreshIntervalSeconds: 300, pauseWhenUnfocused: true });
    scheduler.start(refresh);
    scheduler.setFocused(false);
    await vi.advanceTimersByTimeAsync(360_000);
    scheduler.setFocused(true);
    expect(refresh).toHaveBeenCalledTimes(1);
    scheduler.stop();
  });

  it('does not refresh on focus when the data is still fresh', async () => {
    const refresh = vi.fn().mockResolvedValue(undefined);
    const scheduler = new Scheduler({ refreshIntervalSeconds: 300, pauseWhenUnfocused: true });
    scheduler.start(refresh);
    scheduler.setFocused(false);
    scheduler.setFocused(true);
    expect(refresh).not.toHaveBeenCalled();
    scheduler.stop();
  });

  it('stops the timer', async () => {
    const refresh = vi.fn().mockResolvedValue(undefined);
    const scheduler = new Scheduler({ refreshIntervalSeconds: 300, pauseWhenUnfocused: false });
    scheduler.start(refresh);
    scheduler.stop();
    await vi.advanceTimersByTimeAsync(1_200_000);
    expect(refresh).not.toHaveBeenCalled();
  });

  it('debounces a burst of manual refreshes into one request', async () => {
    const refresh = vi.fn().mockResolvedValue(undefined);
    const scheduler = new Scheduler({ refreshIntervalSeconds: 300, pauseWhenUnfocused: false });
    scheduler.start(refresh);
    await scheduler.refreshNow();
    await scheduler.refreshNow();
    await scheduler.refreshNow();
    expect(refresh).toHaveBeenCalledTimes(1);
    scheduler.stop();
  });

  it('lets a forced refresh past the manual debounce', async () => {
    const refresh = vi.fn().mockResolvedValue(undefined);
    const scheduler = new Scheduler({ refreshIntervalSeconds: 300, pauseWhenUnfocused: false });
    scheduler.start(refresh);
    await scheduler.refreshNow();
    await scheduler.refreshNow(true);
    expect(refresh).toHaveBeenCalledTimes(2);
    scheduler.stop();
  });

  it('pauses automatic refresh until the backoff expires', async () => {
    const refresh = vi.fn().mockResolvedValue(undefined);
    const scheduler = new Scheduler({ refreshIntervalSeconds: 300, pauseWhenUnfocused: false });
    scheduler.start(refresh);
    scheduler.pauseUntil(Date.now() + 10 * 60_000);
    await vi.advanceTimersByTimeAsync(300_000);
    expect(refresh).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(360_000);
    expect(refresh).toHaveBeenCalledTimes(1);
    scheduler.stop();
  });

  it('uses the new interval after a reconfiguration', async () => {
    const refresh = vi.fn().mockResolvedValue(undefined);
    const scheduler = new Scheduler({ refreshIntervalSeconds: 300, pauseWhenUnfocused: false });
    scheduler.start(refresh);
    scheduler.reconfigure({ refreshIntervalSeconds: 60, pauseWhenUnfocused: false });
    await vi.advanceTimersByTimeAsync(60_000);
    expect(refresh).toHaveBeenCalledTimes(1);
    scheduler.stop();
  });

  it('joins the run that is already in flight for an unforced refresh', async () => {
    const releases: Array<() => void> = [];
    const refresh = vi.fn().mockImplementation(
      () => new Promise<void>((resolve) => { releases.push(resolve); }),
    );
    const scheduler = new Scheduler({ refreshIntervalSeconds: 300, pauseWhenUnfocused: false });
    scheduler.start(refresh);

    const first = scheduler.refreshNow();
    const second = scheduler.refreshNow();
    expect(refresh).toHaveBeenCalledTimes(1);

    releases.forEach((release) => release());
    await first;
    await second;
    scheduler.stop();
  });

  it('starts a new run for a forced refresh while one is in flight', async () => {
    const releases: Array<() => void> = [];
    const refresh = vi.fn().mockImplementation(
      () => new Promise<void>((resolve) => { releases.push(resolve); }),
    );
    const scheduler = new Scheduler({ refreshIntervalSeconds: 300, pauseWhenUnfocused: false });
    scheduler.start(refresh);

    const first = scheduler.refreshNow();
    await Promise.resolve();
    const forced = scheduler.refreshNow(true);

    // The click is not swallowed: it produces a run of its own.
    expect(refresh).toHaveBeenCalledTimes(2);

    releases.forEach((release) => release());
    await first;
    await forced;
    scheduler.stop();
  });

  it('reports a scheduled refresh that fails instead of leaving a rejection', async () => {
    const errors: unknown[] = [];
    const refresh = vi.fn().mockRejectedValue(new Error('boom'));
    const scheduler = new Scheduler({
      refreshIntervalSeconds: 300,
      pauseWhenUnfocused: false,
      onError: (error) => { errors.push(error); },
    });
    scheduler.start(refresh);

    await vi.advanceTimersByTimeAsync(300_000);

    expect(errors).toHaveLength(1);
    expect((errors[0] as Error).message).toBe('boom');
    scheduler.stop();
  });

  it('reports a focus catch-up that fails', async () => {
    const errors: unknown[] = [];
    const refresh = vi.fn().mockRejectedValue(new Error('boom'));
    const scheduler = new Scheduler({
      refreshIntervalSeconds: 300,
      pauseWhenUnfocused: true,
      onError: (error) => { errors.push(error); },
    });
    scheduler.start(refresh);
    scheduler.setFocused(false);
    await vi.advanceTimersByTimeAsync(360_000);
    scheduler.setFocused(true);
    await vi.advanceTimersByTimeAsync(1);

    expect(errors).toHaveLength(1);
    scheduler.stop();
  });

  it('keeps the timer alive when the error reporter itself fails', async () => {
    const refresh = vi.fn().mockRejectedValue(new Error('boom'));
    const scheduler = new Scheduler({
      refreshIntervalSeconds: 300,
      pauseWhenUnfocused: false,
      onError: () => { throw new Error('reporter failed'); },
    });
    scheduler.start(refresh);

    await vi.advanceTimersByTimeAsync(300_000);
    await vi.advanceTimersByTimeAsync(300_000);

    expect(refresh).toHaveBeenCalledTimes(2);
    scheduler.stop();
  });

  it('keeps the error reporter when reconfigured without it', async () => {
    const errors: unknown[] = [];
    const refresh = vi.fn().mockRejectedValue(new Error('boom'));
    const scheduler = new Scheduler({
      refreshIntervalSeconds: 300,
      pauseWhenUnfocused: false,
      onError: (error) => { errors.push(error); },
    });
    scheduler.start(refresh);
    scheduler.reconfigure({ refreshIntervalSeconds: 60, pauseWhenUnfocused: false });

    await vi.advanceTimersByTimeAsync(60_000);

    expect(errors).toHaveLength(1);
    expect((errors[0] as Error).message).toBe('boom');
    scheduler.stop();
  });
});
