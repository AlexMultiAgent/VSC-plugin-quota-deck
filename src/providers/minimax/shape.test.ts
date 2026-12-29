import { describe, expect, it } from 'vitest';
import { loadFixture } from '../../test/helpers/fixture';
import {
  readMiniMaxAccountBalance,
  readMiniMaxPlan,
  readMiniMaxRemainsPercent,
  readMiniMaxSubscription,
  readMiniMaxTokenUsage,
  withAvailability,
  type MiniMaxPlan,
} from './shape';

const capturedPlan = loadFixture('minimax-cn', 'minimax.plan', 'standard') as {
  response: unknown;
};

describe('readMiniMaxPlan', () => {
  it('reads the current model_remains envelope and general windows', () => {
    const plan = readMiniMaxPlan(capturedPlan.response);
    expect(plan.models.map((model) => model.model)).toEqual(['general', 'video']);
    expect(plan.windows.map((window) => window.window)).toEqual(['fiveHour', 'weekly']);
  });

  it('reads the Token Plan percentage shape when the counts are zero', () => {
    const plan = readMiniMaxPlan(capturedPlan.response);
    expect(
      plan.windows.map((window) => [
        window.window,
        window.remainingPercent,
        window.remainingPercentSource,
      ]),
    ).toEqual([
      ['fiveHour', 90, 'field'],
      ['weekly', 14, 'field'],
    ]);
  });

  it('keeps the server weekly percentage when a boost is present', () => {
    const response = JSON.parse(JSON.stringify(capturedPlan.response)) as {
      model_remains: Array<Record<string, unknown>>;
    };
    const general = response.model_remains[0]!;
    general.current_weekly_remaining_percent = 50;
    general.weekly_boost_permille = 1500;

    const plan = readMiniMaxPlan(response);

    // The server percentage is already the share of the weekly total. Scaling
    // it by the multiplier again turned 87 % into an impossible 131 %.
    expect(plan.windows.find((window) => window.window === 'weekly')?.remainingPercent).toBe(50);
    expect(plan.weeklyBoostPermille).toBe(1500);
  });

  it('marks the weekly percentages as shares of the weekly total', () => {
    expect(readMiniMaxPlan(capturedPlan.response).weeklyPercentBasis).toBe('total');
  });

  it('treats status 3 as unlimited, except for a model outside the plan', () => {
    const response = (total: number) => ({
      model_remains: [
        {
          model_name: 'general',
          current_interval_total_count: total,
          current_interval_usage_count: 0,
          current_interval_remaining_percent: 100,
          current_interval_status: 3,
          current_weekly_total_count: total,
          current_weekly_usage_count: 0,
          current_weekly_remaining_percent: 100,
          current_weekly_status: 3,
          end_time: 1,
          weekly_end_time: 2,
        },
      ],
    });

    expect(
      readMiniMaxPlan(response(1)).windows.map((window) => ({
        window: window.window,
        unlimited: window.unlimited,
        percent: window.remainingPercent,
      })),
    ).toEqual([
      { window: 'fiveHour', unlimited: true, percent: null },
      { window: 'weekly', unlimited: true, percent: null },
    ]);

    expect(
      readMiniMaxPlan(response(0)).windows.every((window) => !window.unlimited),
    ).toBe(true);
  });

  it('reads a video count as the number of uses still left', () => {
    const plan = readMiniMaxPlan(capturedPlan.response);
    expect(plan.models.find((model) => model.model === 'video')).toMatchObject({
      total: 3,
      remaining: 3,
      used: 0,
      remainingPercent: 100,
      resetAt: 1795104000000,
      weeklyTotal: 21,
      weeklyRemaining: 21,
      weeklyUsed: 0,
      weeklyRemainingPercent: 100,
      weeklyResetAt: 1795363200000,
    });
  });

  it('keeps absolute reset timestamps in milliseconds', () => {
    const plan = readMiniMaxPlan(capturedPlan.response);
    expect(plan.windows[0]?.resetAt).toBe(1795035600000);
  });

  it('derives remaining percentages from a count shape', () => {
    const plan = readMiniMaxPlan({
      model_remains: [
        {
          model_name: 'general',
          current_interval_total_count: 0,
          current_interval_remaining_percent: 90,
        },
        {
          model_name: 'video',
          current_interval_total_count: 10,
          current_interval_usage_count: 4,
        },
      ],
    });
    expect(plan.models.find((model) => model.model === 'video')).toMatchObject({
      total: 10,
      remaining: 4,
      used: 6,
      remainingPercent: 40,
    });
  });

  it('does not invent a percentage for an unknown shape', () => {
    expect(() => readMiniMaxPlan({ unexpected: true })).toThrow(/unknown response shape/);
  });

  it('fails when the plan has no general row instead of borrowing another model', () => {
    expect(() =>
      readMiniMaxPlan({
        model_remains: [
          {
            model_name: 'video',
            current_interval_total_count: 3,
            current_interval_usage_count: 3,
            current_interval_remaining_percent: 100,
            current_weekly_remaining_percent: 100,
          },
        ],
      }),
    ).toThrow(/unknown response shape: model_remains has no general row/);
  });

  it('reads the general row even when the media row comes first', () => {
    const plan = readMiniMaxPlan({
      model_remains: [
        {
          model_name: 'video',
          current_interval_total_count: 3,
          current_interval_usage_count: 3,
          current_interval_remaining_percent: 100,
          current_weekly_remaining_percent: 100,
        },
        {
          model_name: 'general',
          current_interval_total_count: 0,
          current_interval_usage_count: 0,
          current_interval_remaining_percent: 90,
          current_weekly_total_count: 0,
          current_weekly_usage_count: 0,
          current_weekly_remaining_percent: 14,
        },
      ],
    });

    // The video row carries the media allowance; reading it as the coding
    // plan would show its counts in the 5-hour and weekly windows.
    expect(plan.windows.map((window) => window.remainingPercent)).toEqual([90, 14]);
  });
});

describe('weekly availability', () => {
  const general = (fields: Record<string, unknown>) => ({
    model_remains: [{ model_name: 'general', ...fields }],
  });

  it('blocks the five-hour window when the weekly window is exhausted', () => {
    const plan = readMiniMaxPlan(
      general({
        current_interval_remaining_percent: 80,
        current_weekly_remaining_percent: 0,
      }),
    );

    expect(plan.weeklyExhausted).toBe(true);
    expect(plan.windows.find((window) => window.window === 'fiveHour')?.blocked).toBe(true);
    expect(plan.windows.find((window) => window.window === 'weekly')?.blocked).toBe(false);
  });

  it('keeps the five-hour window usable while the weekly window has quota', () => {
    const plan = readMiniMaxPlan(
      general({
        current_interval_remaining_percent: 80,
        current_weekly_remaining_percent: 40,
      }),
    );

    expect(plan.weeklyExhausted).toBe(false);
    expect(plan.windows.find((window) => window.window === 'fiveHour')?.blocked).toBe(false);
  });

  it('does not treat a zero boost as an empty week', () => {
    const plan = readMiniMaxPlan(
      general({
        current_interval_remaining_percent: 80,
        current_weekly_remaining_percent: 50,
        weekly_boost_permille: 0,
      }),
    );

    // The boost is information about the allowance; the percentage already is
    // the remaining share of the weekly total, so it cannot empty the week.
    expect(plan.weeklyExhausted).toBe(false);
    expect(plan.windows.find((window) => window.window === 'weekly')?.remainingPercent).toBe(50);
  });

  it('does not call an unlimited weekly window exhausted', () => {
    const plan = readMiniMaxPlan({
      model_remains: [
        {
          model_name: 'general',
          current_interval_total_count: 1,
          current_interval_usage_count: 1,
          current_interval_status: 3,
          current_weekly_total_count: 1,
          current_weekly_usage_count: 1,
          current_weekly_status: 3,
        },
      ],
    });

    expect(plan.weeklyExhausted).toBe(false);
    expect(plan.windows.every((window) => !window.blocked)).toBe(true);
  });

  it('blocks a media model whose own weekly pool is empty', () => {
    const plan = readMiniMaxPlan({
      model_remains: [
        { model_name: 'general', current_interval_remaining_percent: 80 },
        {
          model_name: 'video',
          current_interval_total_count: 3,
          current_interval_usage_count: 3,
          current_weekly_total_count: 21,
          current_weekly_usage_count: 0,
        },
      ],
    });

    expect(plan.models.find((model) => model.model === 'video')?.blocked).toBe(true);
  });

  it('keeps a media model usable while its own weekly pool has quota', () => {
    const plan = readMiniMaxPlan({
      model_remains: [
        { model_name: 'general', current_interval_remaining_percent: 80 },
        {
          model_name: 'video',
          current_interval_total_count: 3,
          current_interval_usage_count: 3,
          current_weekly_total_count: 21,
          current_weekly_usage_count: 21,
        },
      ],
    });

    expect(plan.models.find((model) => model.model === 'video')?.blocked).toBe(false);
  });

  it('derives the flags for a snapshot cached before the rule existed', () => {
    const cached = {
      windows: [
        { window: 'fiveHour', remainingPercent: 80, resetAt: null, unlimited: false },
        { window: 'weekly', remainingPercent: 0, resetAt: null, unlimited: false },
      ],
    } as unknown as MiniMaxPlan;

    const plan = withAvailability(cached);

    expect(plan.weeklyExhausted).toBe(true);
    expect(plan.windows[0]?.blocked).toBe(true);
    expect(plan.windows[1]?.blocked).toBe(false);
    expect(plan.models).toEqual([]);
  });
});

describe('readMiniMaxSubscription', () => {
  it('reads the subscription expiry from the current subscribe envelope', () => {
    const subscription = readMiniMaxSubscription({
      current_subscribe: {
        current_subscribe_end_time: '2027-03-01T00:00:00Z',
        combo_name: 'Token Plan Pro',
      },
    });
    expect(subscription.planName).toBe('Token Plan Pro');
    expect(subscription.expiresAt).toBe(Date.parse('2027-03-01T00:00:00Z'));
  });

  it('reads the expiry from the epoch field regardless of the machine time zone', () => {
    const fixture = loadFixture('minimax-cn', 'minimax.subscription', 'standard') as {
      response: unknown;
    };
    expect(readMiniMaxSubscription(fixture.response).planName).toBe(
      'TokenPlanMax-年度会员',
    );
    expect(readMiniMaxSubscription(fixture.response).voiceSlotTotal).toBe(0);
    expect(readMiniMaxSubscription(fixture.response).voiceSlotUsed).toBe(0);
    expect(readMiniMaxSubscription(fixture.response).renewalPrice).toBe(1190);
    const originalTimeZone = process.env.TZ;
    try {
      for (const timeZone of ['UTC', 'America/New_York', 'Asia/Shanghai']) {
        process.env.TZ = timeZone;
        expect(readMiniMaxSubscription(fixture.response).expiresAt).toBe(1814803200000);
      }
    } finally {
      process.env.TZ = originalTimeZone;
    }
  });
});

describe('readMiniMaxAccountBalance', () => {
  const fixture = loadFixture('minimax-cn', 'minimax.accountBalance', 'standard') as {
    response: unknown;
  };

  it('parses the captured balance in the provider currency', () => {
    expect(readMiniMaxAccountBalance(fixture.response, 'CNY')).toEqual({
      availableAmount: 0,
      cashBalance: 0,
      voucherBalance: 0,
      creditBalance: 0,
      owedAmount: 0,
      currency: 'CNY',
    });
  });

  it('rejects a non-zero base_resp', () => {
    expect(() =>
      readMiniMaxAccountBalance(
        { base_resp: { status_code: 1004 }, available_amount: '0' },
        'CNY',
      ),
    ).toThrow();
  });
});

describe('readMiniMaxTokenUsage', () => {
  const now = Date.parse('2026-03-15T07:30:00Z');
  const inRange = Date.parse('2026-03-14T10:00:00Z') / 1000;
  const alsoInRange = Date.parse('2026-03-10T17:00:00Z') / 1000;

  it('aggregates the records inside the requested range', () => {
    const records = [
      { consume_token: 10, created_at: inRange },
      { consume_token: 20, created_at: alsoInRange },
      { consume_token: 30, created_at: Date.parse('2026-02-20T17:00:00Z') / 1000 },
    ];
    expect(readMiniMaxTokenUsage({ charge_records: records }, 'last7', now)).toEqual({
      rangeId: 'last7',
      tokens: 30,
      // No record in the range carried a cash amount, so the total is unknown
      // rather than a zero that would read as "nothing was spent".
      cash: null,
      currency: null,
      hasUsageRecords: true,
      hasAnyUsageRecord: true,
    });
  });

  it('flags a usage record that predates the selected range', () => {
    const records = [{ consume_token: 30, created_at: Date.parse('2026-02-20T17:00:00Z') / 1000 }];
    expect(readMiniMaxTokenUsage({ charge_records: records }, 'last7', now))
      .toMatchObject({ tokens: 0, hasUsageRecords: false, hasAnyUsageRecord: true });
  });

  it('sums the cash amounts of the records inside the requested range', () => {
    const records = [
      { consume_token: 10, consume_cash: '1.50', created_at: inRange },
      { consume_token: 20, consume_cash: '0.25', created_at: alsoInRange },
    ];
    expect(readMiniMaxTokenUsage({ charge_records: records }, 'last7', now)).toMatchObject({
      tokens: 30,
      cash: 1.75,
    });
  });

  it('does not read a missing token count as a zero', () => {
    const usage = readMiniMaxTokenUsage(
      {
        charge_records: [
          { consume_token: 10, consume_cash: '1.50', created_at: inRange },
          { consume_cash: '2.00', created_at: alsoInRange },
        ],
      },
      'last7',
      now,
    );

    // The second record's share is unknown, so the total is unknown too.
    expect(usage.tokens).toBeNull();
    expect(usage.cash).toBe(3.5);
  });

  it('does not read a missing cash amount as a zero', () => {
    const usage = readMiniMaxTokenUsage(
      {
        charge_records: [
          { consume_token: 10, consume_cash: '1.50', created_at: inRange },
          { consume_token: 20, created_at: alsoInRange },
        ],
      },
      'last7',
      now,
    );

    expect(usage.cash).toBeNull();
    expect(usage.tokens).toBe(30);
  });

  it('does not read a count of an unknown type as a zero', () => {
    const usage = readMiniMaxTokenUsage(
      {
        charge_records: [
          { consume_token: 'many', consume_cash: '1.50', created_at: inRange },
        ],
      },
      'last7',
      now,
    );

    expect(usage.tokens).toBeNull();
    expect(usage.cash).toBe(1.5);
  });

  it('keeps a zero the server reported', () => {
    const usage = readMiniMaxTokenUsage(
      {
        charge_records: [{ consume_token: 0, consume_cash: '0.0000', created_at: inRange }],
      },
      'last7',
      now,
    );

    expect(usage).toMatchObject({ tokens: 0, cash: 0 });
  });

  it('ignores a record outside the range when deciding what is known', () => {
    const usage = readMiniMaxTokenUsage(
      {
        charge_records: [
          { consume_token: 10, consume_cash: '1.50', created_at: inRange },
          { created_at: Date.parse('2026-02-20T17:00:00Z') / 1000 },
        ],
      },
      'last7',
      now,
    );

    expect(usage).toMatchObject({ tokens: 10, cash: 1.5 });
  });

  it('does not mark a range as populated when every record is outside it', () => {
    const usage = readMiniMaxTokenUsage(
      {
        charge_records: [
          {
            consume_token: 10,
            consume_cash: '1.00',
            created_at: Date.parse('2026-02-20T17:00:00Z') / 1000,
          },
        ],
      },
      'last7',
      now,
    );

    expect(usage).toMatchObject({ tokens: 0, cash: 0, hasUsageRecords: false });
  });

  it('does not mark a range as populated for a record with an unreadable timestamp', () => {
    const usage = readMiniMaxTokenUsage(
      { charge_records: [{ consume_token: 10, created_at: 'not a date' }] },
      'last7',
      now,
    );

    expect(usage.hasUsageRecords).toBe(false);
  });

  it('reports only the records inside the current month for a month range', () => {
    const records = [
      { consume_token: 10, created_at: Date.parse('2026-03-14T10:00:00Z') / 1000 },
      { consume_token: 30, created_at: Date.parse('2026-02-20T17:00:00Z') / 1000 },
    ];
    expect(readMiniMaxTokenUsage({ charge_records: records }, 'thisMonth', now).tokens).toBe(10);
  });

  it('does not present plan purchases as Token usage', () => {
    const usage = readMiniMaxTokenUsage(
      {
        charge_records: [
          {
            method: 'code_plan_purchase',
            consume_token: 0,
            created_at: Date.parse('2026-03-14T10:00:00Z') / 1000,
          },
          {
            method: 'openplatform_purchase',
            consume_token: 0,
            created_at: Date.parse('2026-03-14T11:00:00Z') / 1000,
          },
        ],
      },
      'last30',
      Date.parse('2026-03-15T07:30:00Z'),
    );
    expect(usage).toMatchObject({ tokens: 0, hasUsageRecords: false, hasAnyUsageRecord: false });
  });

  it('reads the captured charge records without counting a purchase as usage', () => {
    const fixture = loadFixture('minimax-cn', 'minimax.tokenUsage', 'standard') as {
      response: unknown;
    };

    const usage = readMiniMaxTokenUsage(
      fixture.response,
      'last30',
      Date.parse('2026-12-11T00:42:32.351Z'),
    );

    // Every captured record is a purchase, so the range holds no usage.
    expect(usage).toMatchObject({
      rangeId: 'last30',
      tokens: 0,
      cash: 0,
      hasUsageRecords: false,
      hasAnyUsageRecord: false,
    });
  });

  it('keeps the captured consume_token as a number, not a redacted credential', () => {
    // The sanitizer once matched `consume_token` on its name and replaced the
    // count with `<redacted>`, which left the fixture unable to prove how the
    // count is parsed. The field is a measurement, not a credential, and the
    // captured value has to survive sanitization as a number string.
    const fixture = loadFixture('minimax-cn', 'minimax.tokenUsage', 'standard') as {
      response: {
        charge_records: Array<{ consume_token: unknown }>;
        consume_token_sum: unknown;
      };
    };

    expect(fixture.response.charge_records.length).toBeGreaterThan(0);
    for (const record of fixture.response.charge_records) {
      expect(record.consume_token).not.toBe('<redacted>');
      expect(Number.isFinite(Number(record.consume_token))).toBe(true);
    }
    expect(fixture.response.consume_token_sum).not.toBe('<redacted>');
  });

  it('still redacts the captured credential names next to the count', () => {
    // The exclusion is by exact field name: `api_token_name` and `api_key_id`
    // are credentials and stay redacted, so loosening the count rule did not
    // loosen the credential rule.
    const fixture = loadFixture('minimax-cn', 'minimax.tokenUsage', 'standard') as {
      response: { charge_records: Array<{ api_token_name: unknown; api_key_id: unknown }> };
    };

    for (const record of fixture.response.charge_records) {
      expect(record.api_token_name).toBe('<redacted>');
      expect(record.api_key_id).toBe('<redacted>');
    }
  });
});

describe('MiniMax zero timestamp sentinel', () => {
  it('ignores a zero epoch field and falls back to the date string', () => {
    const subscription = readMiniMaxSubscription({
      current_subscribe: {
        current_subscribe_end_time_ts: 0,
        current_subscribe_end_time: '2027-03-01T00:00:00Z',
      },
    });
    expect(subscription.expiresAt).toBe(Date.parse('2027-03-01T00:00:00Z'));
  });
});

describe('readMiniMaxRemainsPercent', () => {
  // Reconstructed from the live payload captured on 2026-12-30
  // (src/test/fixtures/minimax-cn/remainsPercent/standard.json).
  const payload = {
    model_remains: [
      {
        model_name: 'general',
        current_interval_total_count: -1,
        current_interval_used_count: -1,
        current_interval_remains_count: -1,
        current_interval_used_percent: '100%',
        current_interval_total_percent: '100%',
        current_interval_status: 2,
        current_weekly_total_count: -1,
        current_weekly_used_count: -1,
        current_weekly_remains_count: -1,
        current_weekly_used_percent: '41%',
        current_weekly_total_percent: '150%',
        current_weekly_status: 1,
      },
      {
        model_name: 'video',
        current_interval_total_count: 3,
        current_interval_used_count: 0,
        current_interval_remains_count: 3,
        current_interval_used_percent: '0%',
        current_interval_total_percent: '100%',
        current_interval_status: 1,
        current_weekly_total_count: 21,
        current_weekly_used_count: 0,
        current_weekly_remains_count: 21,
        current_weekly_used_percent: '0%',
        current_weekly_total_percent: '100%',
        current_weekly_status: 1,
      },
    ],
    base_resp: { status_code: 0, status_msg: 'success' },
  };

  it('computes remaining from (total − used) / total, never 100 − used', () => {
    const plan = readMiniMaxRemainsPercent(payload);
    const weekly = plan.windows.find((window) => window.window === 'weekly');
    expect(weekly?.remainingPercent).toBeCloseTo(((150 - 41) / 150) * 100, 5);
    expect(weekly?.remainingPercentSource).toBe('field');
    const fiveHour = plan.windows.find((window) => window.window === 'fiveHour');
    expect(fiveHour?.remainingPercent).toBe(0);
    expect(plan.windows.map((window) => window.window)).toEqual(['fiveHour', 'weekly']);
  });

  it('reads the video counts from the explicit remains triple', () => {
    const plan = readMiniMaxRemainsPercent(payload);
    const video = plan.models.find((model) => model.model === 'video');
    expect(video).toMatchObject({ total: 3, remaining: 3, used: 0, remainingPercent: 100 });
    const general = plan.models.find((model) => model.model === 'general');
    expect(general).toMatchObject({ total: null, remaining: null, used: null });
  });

  it('extracts the server weekly total and a boost from either lookup position', () => {
    expect(readMiniMaxRemainsPercent(payload).weeklyTotalPercent).toBe(150);
    expect(readMiniMaxRemainsPercent(payload).intervalBoostPermille).toBeNull();
    const rowBoost = readMiniMaxRemainsPercent({
      model_remains: [
        { ...payload.model_remains[0], current_interval_boost_permille: 1200 },
        payload.model_remains[1],
      ],
    });
    expect(rowBoost.intervalBoostPermille).toBe(1200);
    const rootBoost = readMiniMaxRemainsPercent({
      model_remains: payload.model_remains,
      interval_boost_permill: 1300,
    });
    expect(rootBoost.intervalBoostPermille).toBe(1300);
  });

  it('keeps the unlimited and not-in-plan status rules', () => {
    const plan = readMiniMaxRemainsPercent({
      model_remains: [
        { ...payload.model_remains[0], current_interval_status: 3 },
        payload.model_remains[1],
      ],
    });
    expect(plan.windows[0]?.unlimited).toBe(true);
    const absent = readMiniMaxRemainsPercent({
      model_remains: [
        {
          model_name: 'general',
          current_interval_total_count: 0,
          current_interval_used_percent: '0%',
          current_interval_total_percent: '0%',
          current_interval_status: 3,
          current_weekly_total_count: 0,
          current_weekly_used_percent: '0%',
          current_weekly_total_percent: '0%',
          current_weekly_status: 3,
        },
      ],
    });
    expect(absent.windows[0]?.unlimited).toBe(false);
    expect(absent.windows[0]?.remainingPercent).toBeNull();
  });

  it('drops a window whose total_percent is missing and rejects a drifted payload', () => {
    const plan = readMiniMaxRemainsPercent({
      model_remains: [
        {
          model_name: 'general',
          current_interval_used_percent: '30%',
          current_weekly_used_percent: '41%',
          current_weekly_total_percent: '150%',
          current_interval_status: 1,
          current_weekly_status: 1,
        },
      ],
    });
    // The five-hour window stays (like readMiniMaxPlan's) but carries no
    // share; the surfaces omit a null percent at render time.
    const fiveHour = plan.windows.find((window) => window.window === 'fiveHour');
    expect(fiveHour?.remainingPercent).toBeNull();
    const weekly = plan.windows.find((window) => window.window === 'weekly');
    expect(weekly?.remainingPercent).toBeCloseTo(((150 - 41) / 150) * 100, 5);
    expect(() => readMiniMaxRemainsPercent({ base_resp: { status_code: 0 } })).toThrow(
      /unknown response shape/,
    );
  });
});
