/**
 * The demo account the Marketplace screenshots are taken from.
 *
 * The values are invented but plausible. The extension's own fixtures are
 * sanitized to zero on purpose, so they can never show a balance; the
 * screenshots have to look like a real account, which is why the money lives
 * here and not in `src/test/fixtures/`.
 *
 * Everything is anchored to `DEMO_NOW`, a fixed instant, so re-running the
 * capture produces byte-identical PNGs.
 */
import type { ProviderId, ProviderSnapshot } from '../src/core/types';
import type {
  MiniMaxAccountBalance,
  MiniMaxPlan,
  MiniMaxSubscription,
  MiniMaxTokenUsage,
} from '../src/providers/minimax/shape';
import type { DeepSeekBalance } from '../src/providers/deepseek/shape';
import type { KimiUsage } from '../src/providers/kimi/shape';
import type { MoonshotBalance } from '../src/providers/moonshot/shape';
import type { QwenTokenPlan } from '../src/providers/qwen/shape';
import type { GlmPlan } from '../src/providers/glm/shape';

/** 2026-12-10 12:30 in Asia/Shanghai — a Thursday, outside the peak window. */
export const DEMO_NOW = Date.UTC(2026, 11, 10, 4, 30, 0);
export const DEMO_TIME_ZONE = 'Asia/Shanghai';
// Mirrors DEFAULT_WARNING_THRESHOLD_PERCENT in src/core/settings.ts. Kept as
// a literal so this module stays type-only: importing core/settings at runtime
// would pull its `vscode` import into the screenshot bundle.
export const DEMO_WARNING_THRESHOLD_PERCENT = 10;
export const DEMO_LAST_REFRESH_ISO = '2026-12-10T04:30:00Z';
export const DEMO_RANGE = 'last7';

/**
 * The `quotaDeck.statusBar.providerOrder` the demo runs with.
 *
 * Qwen is left out of this list on purpose: the status bar frame is 720 px
 * wide, and a fourth segment overflows it (the two MiniMax regions collapse
 * into one segment, so three remain). The dashboard shows the three providers
 * that fit above the fold through `DEMO_DASHBOARD_ORDER`, and the Activity Bar
 * tree shows the providers in this list.
 */
export const DEMO_ORDER: ProviderId[] = [
  'minimax-cn',
  'minimax-global',
  'deepseek',
  'glm',
];

/**
 * The providers the dashboard panel shows.
 *
 * The dashboard is a scrollable webview, and at 1100 px wide the visible demo
 * providers need more height than a 1100 × 970 frame has. The screenshot frames
 * the panel the way the Marketplace page shows it, so it carries the three
 * providers that fit above the fold. A fourth card does not fit. The Activity
 * Bar tree shows every provider in `DEMO_ORDER`.
 */
export const DEMO_DASHBOARD_ORDER: ProviderId[] = ['minimax-cn', 'deepseek', 'qwen'];

function at(iso: string): number {
  return Date.parse(iso);
}

/**
 * The plan names the vendor returns.
 *
 * They are part of the account data, so they follow the account's own
 * language rather than the extension's UI language. The English screenshots
 * therefore show the English plan names the international plans carry, instead
 * of a Chinese plan name inside an otherwise English panel.
 */
export const PLAN_NAME = {
  cn: { zh: 'TokenPlanMax-年度会员', en: 'TokenPlanMax-Annual' },
  global: { zh: 'TokenPlanPro-月度会员', en: 'TokenPlanPro-Monthly' },
} as const;

export type DemoLanguage = 'zh-CN' | 'en-US';

function ok<T>(data: T, fetchedAt: string): { readonly kind: 'ok'; readonly fetchedAt: string; readonly data: T } {
  return { kind: 'ok', fetchedAt, data };
}

function stale<T>(
  data: T,
  fetchedAt: string,
  reason: string,
): {
  readonly kind: 'stale';
  readonly fetchedAt: string;
  readonly data: T;
  readonly reason: string;
} {
  return { kind: 'stale', fetchedAt, data, reason };
}

const CN_FETCHED_AT = '2026-12-10T04:29:52Z';
const GLOBAL_FETCHED_AT = '2026-12-10T04:28:11Z';
const DEEPSEEK_FETCHED_AT = '2026-12-10T04:29:58Z';
const QWEN_FETCHED_AT = '2026-12-10T04:29:41Z';
const GLM_FETCHED_AT = '2026-12-10T04:29:55Z';
const KIMI_FETCHED_AT = '2026-12-10T04:29:54Z';
const MOONSHOT_FETCHED_AT = '2026-12-10T04:29:53Z';

const cnPlan: MiniMaxPlan = {
  windows: [
    {
      window: 'fiveHour',
      remainingPercent: 89,
      remainingPercentSource: 'field',
      resetAt: at('2026-12-10T06:45:00Z'),
      unlimited: false,
      blocked: false,
    },
    {
      window: 'weekly',
      remainingPercent: 8,
      remainingPercentSource: 'field',
      resetAt: at('2026-12-13T18:57:00Z'),
      unlimited: false,
      blocked: false,
    },
  ],
  models: [],
  weeklyBoostPermille: 1500,
  weeklyExhausted: false,
  weeklyPercentBasis: 'total',
};

function cnSubscription(language: DemoLanguage): MiniMaxSubscription {
  return {
    expiresAt: at('2027-07-04T21:00:00Z'),
    planName: language === 'zh-CN' ? PLAN_NAME.cn.zh : PLAN_NAME.cn.en,
    voiceSlotTotal: 5,
    voiceSlotUsed: 2,
    renewalPrice: null,
  };
}

const cnBalance: MiniMaxAccountBalance = {
  availableAmount: 328.5,
  cashBalance: 120,
  voucherBalance: 88.5,
  creditBalance: 120,
  owedAmount: 0,
  currency: 'CNY',
};

const cnUsage: MiniMaxTokenUsage = {
  rangeId: 'last7',
  tokens: 1284500,
  cash: 32.18,
  currency: 'CNY',
  hasUsageRecords: true,
  hasAnyUsageRecord: true,
};

/**
 * The international region is the one provider whose last fetch failed, so
 * the screenshots show what a stale value looks like: the numbers survive and
 * every surface says they are out of date.
 */
const globalPlan: MiniMaxPlan = {
  windows: [
    {
      window: 'fiveHour',
      remainingPercent: 62,
      remainingPercentSource: 'field',
      resetAt: at('2026-12-10T05:18:00Z'),
      unlimited: false,
      blocked: false,
    },
    {
      window: 'weekly',
      remainingPercent: 45,
      remainingPercentSource: 'field',
      resetAt: at('2026-12-12T10:00:00Z'),
      unlimited: false,
      blocked: false,
    },
  ],
  models: [
    {
      model: 'video',
      total: 3,
      remaining: 3,
      used: 0,
      remainingPercent: 100,
      resetAt: at('2026-12-10T18:57:00Z'),
      weeklyTotal: null,
      weeklyRemaining: null,
      weeklyUsed: null,
      weeklyRemainingPercent: null,
      weeklyResetAt: null,
      blocked: false,
    },
  ],
  weeklyBoostPermille: null,
  weeklyExhausted: false,
  weeklyPercentBasis: 'total',
};

function globalSubscription(language: DemoLanguage): MiniMaxSubscription {
  return {
    expiresAt: at('2026-12-31T15:59:00Z'),
    planName: language === 'zh-CN' ? PLAN_NAME.global.zh : PLAN_NAME.global.en,
    voiceSlotTotal: null,
    voiceSlotUsed: null,
    renewalPrice: null,
  };
}

const globalBalance: MiniMaxAccountBalance = {
  availableAmount: 86.4,
  cashBalance: 60,
  voucherBalance: 0,
  creditBalance: 26.4,
  owedAmount: 0,
  currency: 'USD',
};

const deepSeekBalance: DeepSeekBalance = {
  available: true,
  entries: [
    { currency: 'CNY', total: 48.94, granted: 8.94, toppedUp: 40 },
  ],
};

const qwenTokenPlan: QwenTokenPlan = {
  windows: [
    { cycle: 'weekly', usedRatio: 0.13, resetAt: at('2026-12-13T16:00:00Z') },
  ],
};

/**
 * The GLM Coding Plan: two credit pools (shares) and the monthly MCP tool
 * allowance (a count). The parser inverts the server's "used" share, so the
 * demo is written in the same units the snapshot carries — what is left.
 */
const glmPlan: GlmPlan = {
  level: 'pro',
  windows: [
    {
      window: 'fiveHour',
      remainingPercent: 58,
      remainingPercentSource: 'field',
      resetAt: at('2026-12-10T05:45:00Z'),
      total: 500,
      used: 210,
      remaining: 290,
    },
    {
      window: 'weekly',
      remainingPercent: 88,
      remainingPercentSource: 'field',
      resetAt: at('2026-12-14T16:00:00Z'),
      total: 5000,
      used: 600,
      remaining: 4400,
    },
    {
      window: 'toolMonthly',
      remainingPercent: null,
      remainingPercentSource: null,
      resetAt: at('2027-01-01T00:00:00Z'),
      total: 500,
      used: 380,
      remaining: 120,
    },
  ],
};

/** Kimi Coding Plan usage: two windows and a booster wallet. */
const kimiUsage: KimiUsage = {
  windows: [
    { window: 'fiveHour', remainingPercent: 72, resetAt: at('2026-12-10T06:30:00Z') },
    { window: 'weekly', remainingPercent: 61, resetAt: at('2026-12-14T00:00:00Z') },
  ],
  booster: { remaining: 20, currency: 'CNY' },
};

/** Moonshot open-platform balance (CNY). */
const moonshotBalance: MoonshotBalance = {
  available: 48.5,
  voucher: 10,
  cash: 38.5,
};

/** The one demo snapshot every surface renders. */
export function demoSnapshots(language: DemoLanguage = 'zh-CN'): Partial<Record<ProviderId, ProviderSnapshot>> {
  return {
    'minimax-cn': {
      providerId: 'minimax-cn',
      fetchedAt: CN_FETCHED_AT,
      capabilities: {
        'minimax.plan': ok(cnPlan, CN_FETCHED_AT),
        'minimax.subscription': ok(cnSubscription(language), CN_FETCHED_AT),
        'minimax.accountBalance': ok(cnBalance, CN_FETCHED_AT),
        'minimax.tokenUsage': ok(cnUsage, CN_FETCHED_AT),
      },
    },
    'minimax-global': {
      providerId: 'minimax-global',
      fetchedAt: GLOBAL_FETCHED_AT,
      capabilities: {
        'minimax.plan': stale(globalPlan, GLOBAL_FETCHED_AT, 'error.network'),
        'minimax.subscription': stale(globalSubscription(language), GLOBAL_FETCHED_AT, 'error.network'),
        'minimax.accountBalance': stale(globalBalance, GLOBAL_FETCHED_AT, 'error.network'),
      },
    },
    deepseek: {
      providerId: 'deepseek',
      fetchedAt: DEEPSEEK_FETCHED_AT,
      capabilities: {
        'deepseek.balance': ok(deepSeekBalance, DEEPSEEK_FETCHED_AT),
      },
    },
    qwen: {
      providerId: 'qwen',
      fetchedAt: QWEN_FETCHED_AT,
      capabilities: {
        'qwen.tokenPlan': ok(qwenTokenPlan, QWEN_FETCHED_AT),
      },
    },
    glm: {
      providerId: 'glm',
      fetchedAt: GLM_FETCHED_AT,
      capabilities: {
        'glm.plan': ok(glmPlan, GLM_FETCHED_AT),
      },
    },
    kimi: {
      providerId: 'kimi',
      fetchedAt: KIMI_FETCHED_AT,
      capabilities: {
        'kimi.usage': ok(kimiUsage, KIMI_FETCHED_AT),
      },
    },
    moonshot: {
      providerId: 'moonshot',
      fetchedAt: MOONSHOT_FETCHED_AT,
      capabilities: {
        'moonshot.balance': ok(moonshotBalance, MOONSHOT_FETCHED_AT),
      },
    },
  };
}

/** Every demo provider counts as configured. */
export function demoConfigured(): Record<ProviderId, boolean> {
  return {
    'minimax-cn': true,
    'minimax-global': true,
    deepseek: true,
    qwen: true,
    'qwen-global': true,
    glm: true,
    'glm-global': true,
    kimi: true,
    'kimi-global': true,
    moonshot: true,
    'moonshot-global': true,
  };
}
