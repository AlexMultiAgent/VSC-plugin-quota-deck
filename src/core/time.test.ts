import { describe, expect, it } from 'vitest';
import {
  rangeFor,
  resolveTimeZone,
  systemTimeZone,
  toDayStart,
  toShanghaiDayStart,
  validTimeZone,
  zoneSummary,
} from './time';

describe('toShanghaiDayStart', () => {
  it('returns midnight Asia/Shanghai for a given instant', () => {
    const instant = Date.parse('2026-03-15T07:30:00Z');
    expect(toShanghaiDayStart(instant)).toBe(Date.parse('2026-03-14T16:00:00Z'));
  });

  it('does not shift the day for an instant already inside the day', () => {
    const instant = Date.parse('2026-03-15T01:00:00Z');
    expect(toShanghaiDayStart(instant)).toBe(Date.parse('2026-03-14T16:00:00Z'));
  });
});

describe('toDayStart', () => {
  it('uses the configured time zone for the day boundary', () => {
    const instant = Date.parse('2026-03-15T07:30:00Z');
    expect(toDayStart(instant, 'America/New_York')).toBe(Date.parse('2026-03-15T04:00:00Z'));
  });

  it('lands on the first instant of the day when midnight does not exist', () => {
    const instant = Date.parse('2026-03-08T12:00:00Z');
    expect(toDayStart(instant, 'America/Havana')).toBe(Date.parse('2026-03-08T05:00:00Z'));
  });

  it('keeps the Asia/Shanghai boundary for the default zone', () => {
    const instant = Date.parse('2026-03-15T07:30:00Z');
    expect(toDayStart(instant, 'Asia/Shanghai')).toBe(Date.parse('2026-03-14T16:00:00Z'));
  });
});

describe('rangeFor', () => {
  it('builds a last-7-day range as seven calendar days including today', () => {
    const now = Date.parse('2026-03-15T07:30:00Z');
    const range = rangeFor('last7', now);
    expect(range.bucket).toBe('day');
    expect(range.start).toBe(Date.parse('2026-03-08T16:00:00Z'));
    expect(range.end).toBe(now);
  });

  it('builds a last-month range from the first of the previous month', () => {
    const now = Date.parse('2026-03-15T07:30:00Z');
    const range = rangeFor('lastMonth', now);
    expect(range.start).toBe(Date.parse('2026-01-31T16:00:00Z'));
    expect(range.end).toBe(Date.parse('2026-02-28T16:00:00Z'));
  });

  it('builds a today range from midnight with hourly buckets', () => {
    const now = Date.parse('2026-03-15T07:30:00Z');
    const range = rangeFor('today', now);
    expect(range.bucket).toBe('hour');
    expect(range.start).toBe(Date.parse('2026-03-14T16:00:00Z'));
    expect(range.end).toBe(now);
  });

  it('builds the day range in the configured time zone', () => {
    const now = Date.parse('2026-03-15T07:30:00Z');
    const range = rangeFor('today', now, 'America/New_York');
    expect(range.start).toBe(Date.parse('2026-03-15T04:00:00Z'));
  });

  it('builds the month range in the configured time zone', () => {
    const now = Date.parse('2026-03-15T07:30:00Z');
    const range = rangeFor('thisMonth', now, 'America/New_York');
    expect(range.start).toBe(Date.parse('2026-03-01T05:00:00Z'));
  });

  it('keeps calendar-day boundaries across a spring-forward transition', () => {
    const now = Date.parse('2026-03-09T12:00:00Z');
    const zone = 'America/New_York';
    expect(toDayStart(now, zone)).toBe(Date.parse('2026-03-09T04:00:00Z'));
    expect(rangeFor('yesterday', now, zone).start).toBe(Date.parse('2026-03-08T05:00:00Z'));
    expect(rangeFor('last7', now, zone).start).toBe(Date.parse('2026-03-03T05:00:00Z'));
    expect(rangeFor('last30', now, zone).start).toBe(Date.parse('2026-02-08T05:00:00Z'));
  });

  it('keeps calendar-day boundaries across a fall-back transition', () => {
    const now = Date.parse('2026-11-02T12:00:00Z');
    const zone = 'America/New_York';
    expect(rangeFor('yesterday', now, zone).start).toBe(Date.parse('2026-11-01T04:00:00Z'));
    expect(rangeFor('last7', now, zone).start).toBe(Date.parse('2026-10-27T04:00:00Z'));
  });
});

describe('validTimeZone', () => {
  it('accepts a known IANA zone', () => {
    expect(validTimeZone('America/New_York')).toBe('America/New_York');
  });

  it('falls back to the system zone for an unknown zone', () => {
    expect(validTimeZone('Not/AZone')).toBe(systemTimeZone());
  });

  it('falls back to the system zone for an empty zone', () => {
    expect(validTimeZone('')).toBe(systemTimeZone());
  });
});

describe('resolveTimeZone', () => {
  it('resolves auto to the system zone regardless of case', () => {
    expect(resolveTimeZone('auto')).toBe(systemTimeZone());
    expect(resolveTimeZone('AUTO')).toBe(systemTimeZone());
    expect(resolveTimeZone(' auto ')).toBe(systemTimeZone());
  });

  it('keeps an explicit zone', () => {
    expect(resolveTimeZone('America/New_York')).toBe('America/New_York');
  });

  it('falls back to the system zone for an unusable value', () => {
    expect(resolveTimeZone('Not/AZone')).toBe(systemTimeZone());
    expect(resolveTimeZone(8)).toBe(systemTimeZone());
    expect(resolveTimeZone(undefined)).toBe(systemTimeZone());
  });
});

describe('zoneSummary', () => {
  const instant = Date.parse('2026-11-21T12:00:00Z');

  it('reports the UTC offset and wall clock of a zone', () => {
    expect(zoneSummary(instant, 'Asia/Shanghai')).toEqual({ offset: 'UTC+08:00', clock: '20:00' });
    expect(zoneSummary(instant, 'UTC')).toEqual({ offset: 'UTC+00:00', clock: '12:00' });
  });

  it('renders a negative offset with a minus sign', () => {
    expect(zoneSummary(instant, 'America/New_York')).toEqual({ offset: 'UTC-05:00', clock: '07:00' });
  });

  it('renders half-hour zones', () => {
    expect(zoneSummary(instant, 'Asia/Kolkata')).toEqual({ offset: 'UTC+05:30', clock: '17:30' });
  });
});

