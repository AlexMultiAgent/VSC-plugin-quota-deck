export interface SchedulerOptions {
  readonly refreshIntervalSeconds: number;
  readonly pauseWhenUnfocused: boolean;
  readonly manualDebounceMs?: number;
  /**
   * Reports a refresh that failed unexpectedly.
   *
   * A scheduled tick has no caller to hand a failure to, so the scheduler
   * catches it — an unhandled rejection takes the extension host down with
   * it. The extension writes no console output, because a credential must
   * never reach a log, so the failure is handed to the caller instead: the
   * extension can append it to the `quotaDeck.checkConnection` output
   * channel, which is where every other diagnostic already goes.
   */
  readonly onError?: (error: unknown) => void;
}

export class Scheduler {
  private timer: ReturnType<typeof setInterval> | undefined;
  private focused = true;
  private lastRefreshAt = 0;
  private refresh: (() => Promise<void>) | undefined;
  private backoffUntil = 0;
  private lastManualAt = Number.NEGATIVE_INFINITY;
  private manualInFlight: Promise<void> | undefined;
  private options: SchedulerOptions;

  constructor(options: SchedulerOptions) {
    this.options = options;
  }

  start(refresh: () => Promise<void>): void {
    this.refresh = refresh;
    this.stop();
    this.lastRefreshAt = Date.now();
    this.timer = setInterval(() => {
      if (this.options.pauseWhenUnfocused && !this.focused) return;
      if (Date.now() < this.backoffUntil) return;
      void this.run().catch((error: unknown) => this.report(error));
    }, this.options.refreshIntervalSeconds * 1_000);
  }

  /**
   * Apply new options and restart the timer so the new interval takes effect.
   * An option the caller did not mention keeps its current value — the
   * extension reconfigures with only the two settings that changed, and
   * dropping `onError` there would silently stop reporting failures.
   */
  reconfigure(options: SchedulerOptions): void {
    this.options = { ...this.options, ...options };
    if (this.refresh !== undefined) this.start(this.refresh);
  }

  /**
   * Run a manual refresh. `force` skips the burst debounce for an explicit
   * dashboard click, where a silently dropped press looks like a broken button.
   *
   * A forced refresh also skips the in-flight guard: an explicit click must
   * always produce a new state, so it starts its own run even while another
   * one is on its way. The coordinator coalesces the two into a single
   * fetch, so the extra run never overlaps a fetch — it only makes sure the
   * click is not swallowed.
   */
  async refreshNow(force = false): Promise<void> {
    if (force) {
      this.lastManualAt = Date.now();
      return this.run();
    }
    if (this.manualInFlight !== undefined) return this.manualInFlight;
    const debounce = this.options.manualDebounceMs ?? 2_000;
    if (Date.now() - this.lastManualAt < debounce) return;
    this.lastManualAt = Date.now();
    this.manualInFlight = this.run().finally(() => {
      this.manualInFlight = undefined;
    });
    return this.manualInFlight;
  }

  pauseUntil(timestamp: number): void {
    this.backoffUntil = Math.max(this.backoffUntil, timestamp);
  }

  setFocused(focused: boolean): void {
    const wasFocused = this.focused;
    this.focused = focused;
    if (focused && !wasFocused) {
      void this.runIfStale().catch((error: unknown) => this.report(error));
    }
  }

  stop(): void {
    if (this.timer !== undefined) clearInterval(this.timer);
    this.timer = undefined;
  }

  /**
   * Hand an unexpected failure to the caller.
   *
   * The reporter itself must not throw: a failing reporter would put the
   * failure back on the floor as an unhandled rejection, which is the very
   * thing this catches.
   */
  private report(error: unknown): void {
    const onError = this.options.onError;
    if (onError === undefined) return;
    try {
      onError(error);
    } catch {
      // A broken reporter must not take the timer down with it.
    }
  }

  private async run(): Promise<void> {
    this.lastRefreshAt = Date.now();
    if (this.refresh === undefined) return;
    await this.refresh();
  }

  private async runIfStale(): Promise<void> {
    if (this.refresh === undefined) return;
    if (Date.now() < this.backoffUntil) return;
    const age = Date.now() - this.lastRefreshAt;
    if (age >= this.options.refreshIntervalSeconds * 1_000) await this.run();
  }
}
