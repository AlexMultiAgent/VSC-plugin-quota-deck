/**
 * The bridge between the extension's real rendering code and the screenshot
 * harness.
 *
 * Every string that ends up in a PNG comes from the same functions the
 * extension runs at runtime: `renderTooltip`, `renderStatusBarSegments`,
 * `buildDashboardModel` and `buildOverviewItems`. Nothing here re-implements a
 * label, a percentage or a countdown, so a screenshot can never drift away
 * from the product again.
 */
import { translatorFor, type ResolvedLanguage } from '../src/localization';
import { renderTooltip } from '../src/presentation/tooltip';
import { renderStatusBarSegments } from '../src/presentation/statusBar';
import { buildDashboardModel } from '../src/presentation/dashboard/viewModel';
import { dashboardLocalization } from '../src/presentation/dashboard/locale';
import { buildOverviewItems } from '../src/presentation/overview/model';
import { pricingState } from '../src/providers/deepseek/pricing';
import { glmPricingState } from '../src/providers/glm/period';
import type { RangeId } from '../src/core/time';
import {
  DEMO_DASHBOARD_ORDER,
  DEMO_LAST_REFRESH_ISO,
  DEMO_NOW,
  DEMO_ORDER,
  DEMO_RANGE,
  DEMO_TIME_ZONE,
  DEMO_WARNING_THRESHOLD_PERCENT,
  demoConfigured,
  demoSnapshots,
} from './screenshot-demo';

export interface StatusBarSegmentArtifact {
  readonly id: string;
  readonly text: string;
  readonly tone: string;
}

export interface LanguageArtifact {
  readonly language: ResolvedLanguage;
  /** The hover card, exactly as `renderTooltip` builds it. */
  readonly tooltipHtml: string;
  /** The dashboard model, exactly as `buildDashboardModel` builds it. */
  readonly dashboardModel: unknown;
  /** The payload the dashboard panel injects into the webview body. */
  readonly dashboardLocalization: unknown;
  /** The Activity Bar tree, exactly as `buildOverviewItems` builds it. */
  readonly overviewItems: unknown;
  /** The status bar items, exactly as `renderStatusBarSegments` builds them. */
  readonly statusBarSegments: readonly StatusBarSegmentArtifact[];
  /** The DeepSeek pricing period the demo falls into. */
  readonly pricing: string;
}

export interface Artifacts {
  readonly now: number;
  readonly timeZone: string;
  readonly lastRefreshIso: string;
  readonly order: readonly string[];
  readonly languages: Record<string, LanguageArtifact>;
}

const LANGUAGES: ResolvedLanguage[] = ['zh-CN', 'en-US'];

/**
 * The provider whose hover the tooltip screenshot shows.
 *
 * The extension gives every status bar segment its own hover — `refreshTooltip()`
 * in `src/extension.ts` calls `renderTooltip(snapshots, [id], …)` — so a
 * screenshot of one hover is a screenshot of the product, not of a combined
 * summary that the code no longer builds. MiniMax CN is the primary provider
 * and the richest card.
 */
export const DEMO_TOOLTIP_PROVIDER = 'minimax-cn';

export function buildArtifacts(): Artifacts {
  const configured = demoConfigured();
  const pricing = pricingState(DEMO_NOW);
  // GLM's period is computed from the clock at paint time, so it is pinned to
  // the demo clock here: a regeneration at another hour of day must not flip
  // the demo's GLM badge between 高峰时段 and 空闲时段.
  const glmPeriod = glmPricingState(DEMO_NOW);
  const languages: Record<string, LanguageArtifact> = {};

  for (const language of LANGUAGES) {
    // The plan name is account data, so it follows the account's own language
    // rather than the extension's UI language. Each screenshot therefore shows
    // the plan names its audience would actually see.
    const snapshots = demoSnapshots(language);
    const t = translatorFor(language);
    languages[language] = {
      language,
      tooltipHtml: renderTooltip(
        snapshots,
        [DEMO_TOOLTIP_PROVIDER],
        t,
        DEMO_LAST_REFRESH_ISO,
        DEMO_TIME_ZONE,
        pricing,
        DEMO_NOW,
        DEMO_WARNING_THRESHOLD_PERCENT,
        glmPeriod,
      ),
      dashboardModel: buildDashboardModel({
        snapshots,
        order: DEMO_DASHBOARD_ORDER,
        t,
        range: DEMO_RANGE as RangeId,
        pricing,
        glmPeriod,
        timeZone: DEMO_TIME_ZONE,
        warningThresholdPercent: DEMO_WARNING_THRESHOLD_PERCENT,
        now: DEMO_NOW,
      }),
      dashboardLocalization: dashboardLocalization(language, t),
      overviewItems: buildOverviewItems({
        snapshots,
        configured,
        order: DEMO_ORDER,
        t,
        pricing,
        glmPeriod,
        timeZone: DEMO_TIME_ZONE,
        warningThresholdPercent: DEMO_WARNING_THRESHOLD_PERCENT,
        lastRefreshIso: DEMO_LAST_REFRESH_ISO,
        now: DEMO_NOW,
      }),
      statusBarSegments: renderStatusBarSegments(
        snapshots,
        DEMO_ORDER,
        t,
        'all',
        'minimax-cn',
        DEMO_WARNING_THRESHOLD_PERCENT,
        configured,
        pricing,
        DEMO_NOW,
        glmPeriod,
      ).map((segment) => ({
        id: segment.id,
        text: segment.text,
        tone: segment.tone,
      })),
      pricing,
    };
  }

  return {
    now: DEMO_NOW,
    timeZone: DEMO_TIME_ZONE,
    lastRefreshIso: DEMO_LAST_REFRESH_ISO,
    order: DEMO_ORDER,
    languages,
  };
}
