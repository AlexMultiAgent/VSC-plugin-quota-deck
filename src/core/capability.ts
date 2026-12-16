import type { CapabilityState, ProviderSnapshot } from './types';

export function capabilityState(
  snapshot: ProviderSnapshot | undefined,
  capabilityId: string,
): CapabilityState | undefined {
  const state = snapshot?.capabilities[capabilityId];
  return typeof state === 'object' && state !== null ? state : undefined;
}

/**
 * A shape check for capability data.
 *
 * The cache is not parsed again when it is read, so a payload that another
 * version of the extension wrote can reach a surface with a shape nobody
 * verified. A caller that knows the shape passes it here and reads
 * `undefined` instead of a value it would have to trust.
 */
export type CapabilityShape<T> = (data: unknown) => data is T;

/**
 * Whether the value can be a capability payload.
 *
 * Every capability in the product carries a named-field object — a plan, a
 * balance, a subscription — so a payload that is a string, a number, an
 * array or `null` cannot be one of them.
 */
function isCapabilityPayload(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * The data of a capability that carries a value.
 *
 * A capability that failed, was never configured, or is unsupported has no
 * usable value, so it reads as `undefined` rather than as a zero.
 *
 * The cached data is not trusted blindly: it was parsed by whichever version
 * of the extension wrote it, and a hand-built payload may omit the fields
 * the type declares. A payload that is not a record at all cannot be a
 * capability value, so it reads as no value rather than as a cast — the
 * reader must tolerate a missing field, but it must not invent a shape.
 */
export function capabilityValue<T>(
  snapshot: ProviderSnapshot | undefined,
  capabilityId: string,
): T | undefined {
  const state = capabilityState(snapshot, capabilityId);
  if (state === undefined) return undefined;
  if (state.kind !== 'ok' && state.kind !== 'stale') return undefined;
  if (!isCapabilityPayload(state.data)) return undefined;
  return state.data as T;
}

/**
 * The data of a capability that carries a value, checked against a shape.
 *
 * `capabilityValue` only knows that a payload is a record; this knows what
 * the payload must contain. A payload that fails the check reads as no
 * value, so a caller can drop the row instead of painting a number it
 * cannot vouch for.
 */
export function validatedCapabilityValue<T>(
  snapshot: ProviderSnapshot | undefined,
  capabilityId: string,
  isValue: CapabilityShape<T>,
): T | undefined {
  const state = capabilityState(snapshot, capabilityId);
  if (state === undefined) return undefined;
  if (state.kind !== 'ok' && state.kind !== 'stale') return undefined;
  return isValue(state.data) ? state.data : undefined;
}

/**
 * A number that has to lie in a range.
 *
 * The cached data is not parsed again when it is read, so a value the parser
 * would have rejected can still be in the cache. A number outside the range
 * its contract allows is a contract break, not a display value: it reads as
 * absent so the caller can drop it instead of painting it.
 */
export function readBoundedNumber(
  value: unknown,
  min: number,
  max: number,
): number | undefined {
  if (typeof value !== 'number' || !Number.isFinite(value)) return undefined;
  return value >= min && value <= max ? value : undefined;
}

/**
 * A used ratio: the share of a window that has been spent, in 0..1.
 */
export function readRatio(value: unknown): number | undefined {
  return readBoundedNumber(value, 0, 1);
}

/**
 * The share that is left, as a percentage.
 *
 * A cached ratio outside 0..1 is a contract break, so it reads as absent:
 * the caller drops the window rather than painting a percentage that the
 * scale cannot show. Use `clampPercent` when a value has to be shown.
 */
export function remainingPercentFromRatio(value: unknown): number | undefined {
  const ratio = readRatio(value);
  return ratio === undefined ? undefined : (1 - ratio) * 100;
}

/**
 * A percentage inside 0..100.
 *
 * The scale a quota bar is drawn on has no room for a value outside it, so
 * every surface that shows a percentage clamps it. A value that is not a
 * number at all reads as zero rather than as `NaN%`.
 */
export function clampPercent(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(100, Math.max(0, value));
}
