import {
  groupHistoryTiles,
  type DashboardModel,
  type ProviderDetail,
  type QuotaMeter,
} from '../viewModel';
import type { RangeId } from '../../../core/time';
import type { PricingState } from '../../../providers/deepseek/pricing';

/** The class that paints the pricing-period badge for each period. */
const HOURS_CLASS: Record<PricingState, string> = {
  peak: 'is-peak',
  offPeak: 'is-off-peak',
  unavailable: 'is-unknown',
};

export interface WebviewRenderOptions {
  readonly onRangeChange: (range: RangeId) => void;
  readonly onConfigure: () => void;
  readonly onConfigureInternational: () => void;
  readonly onRefresh: () => void;
  readonly onSettings: () => void;
}

function element<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

interface ProviderSection {
  readonly label: string | undefined;
  readonly meters: QuotaMeter[];
  readonly details: ProviderDetail[];
}

/**
 * Merge meters and details that share a group label into one visual section,
 * so a provider such as Qwen does not repeat a "Token Plan" heading.
 */
function buildSections(
  meters: readonly QuotaMeter[],
  details: readonly ProviderDetail[],
): ProviderSection[] {
  const sections: ProviderSection[] = [];
  const add = (label: string | undefined): ProviderSection => {
    const existing = sections.find((section) => section.label === label);
    if (existing !== undefined) return existing;
    const section: ProviderSection = { label, meters: [], details: [] };
    sections.push(section);
    return section;
  };
  for (const meter of meters) add(meter.group).meters.push(meter);
  for (const detail of details) add(detail.group).details.push(detail);
  return sections;
}

function isDarkTheme(): boolean {
  const classes = document.body.classList;
  return classes.contains('vscode-dark') || classes.contains('vscode-high-contrast');
}

/**
 * The key under the action row that explains the quota colours and, when a
 * provider card carries a billing period, the peak / off-peak badges.
 */
function buildLegend(model: DashboardModel): HTMLElement | null {
  if (model.providers.length === 0) return null;
  const legend = element('section', 'legend');
  legend.setAttribute('aria-label', model.labels.legendTitle);
  const tones = element('div', 'legend-row');
  for (const [tone, text] of [
    ['positive', model.labels.legendPositive],
    ['warning', model.labels.legendWarning],
    ['critical', model.labels.legendCritical],
  ] as const) {
    tones.appendChild(element('span', `legend-tone is-${tone}`, text));
  }
  legend.appendChild(tones);
  if (model.providers.some((provider) => provider.hoursLabel !== null)) {
    const periods = element('div', 'legend-row');
    const addPeriod = (stateClass: string, badge: string, explanation: string): void => {
      const period = element('span', 'legend-period');
      period.appendChild(element('span', `provider-state is-hours ${stateClass}`, badge));
      period.appendChild(document.createTextNode(explanation));
      periods.appendChild(period);
    };
    addPeriod(HOURS_CLASS.peak, model.labels.legendPeakBadge, model.labels.legendPeak);
    addPeriod(HOURS_CLASS.offPeak, model.labels.legendOffPeakBadge, model.labels.legendOffPeak);
    legend.appendChild(periods);
  }
  return legend;
}

export function renderDashboard(
  container: HTMLElement,
  model: DashboardModel,
  options: WebviewRenderOptions,
): void {
  container.replaceChildren();
  const actions = element('div', 'action-row');
  if (model.lastUpdated !== null) {
    actions.appendChild(element('span', 'action-updated', model.lastUpdated));
  }
  const refresh = element('button', 'action-button', model.labels.refreshNow);
  refresh.type = 'button';
  refresh.addEventListener('click', () => options.onRefresh());
  const configure = element('button', 'action-button', model.labels.configureProviders);
  configure.type = 'button';
  configure.addEventListener('click', () => options.onConfigure());
  const configureInternational = element(
    'button',
    'action-button',
    model.labels.configureProvidersInternational,
  );
  configureInternational.type = 'button';
  configureInternational.addEventListener('click', () => options.onConfigureInternational());
  const settings = element('button', 'action-button', model.labels.openSettings);
  settings.type = 'button';
  settings.addEventListener('click', () => options.onSettings());
  actions.appendChild(refresh);
  actions.appendChild(configure);
  actions.appendChild(configureInternational);
  actions.appendChild(settings);
  container.appendChild(actions);
  const legend = buildLegend(model);
  if (legend !== null) container.appendChild(legend);

  if (model.hero !== null) {
    const hero = element('section', 'hero-section');
    hero.appendChild(element('div', 'hero-label', model.hero.label));
    hero.appendChild(element('div', 'hero', model.hero.value));
    if (model.hero.sourceLabel !== null) {
      hero.appendChild(element('div', 'hero-source', model.hero.sourceLabel));
    }
    container.appendChild(hero);
  }

  const providers = element('section', 'providers');
  for (const provider of model.providers) {
    const card = element('article', 'provider-card');
    card.style.borderTopColor = isDarkTheme() ? provider.accent.dark : provider.accent.light;
    const header = element('header', 'provider-header');
    const title = element('h2', 'provider-name');
    const dot = element('span', 'provider-dot');
    dot.style.background = isDarkTheme() ? provider.accent.dark : provider.accent.light;
    title.appendChild(dot);
    title.appendChild(document.createTextNode(provider.name));
    header.appendChild(title);
    const badges = element('div', 'provider-badges');
    badges.appendChild(element('span', 'provider-state', provider.stateLabel));
    if (provider.hoursLabel !== null) {
      const hours = element('span', 'provider-state is-hours', provider.hoursLabel);
      if (provider.hoursState !== null) {
        hours.classList.add(HOURS_CLASS[provider.hoursState]);
      }
      badges.appendChild(hours);
    }
    header.appendChild(badges);
    card.appendChild(header);
    if (provider.accountValue !== null) {
      const account = element('div', 'provider-account');
      account.appendChild(element('span', 'provider-account-label', provider.accountValue.label));
      account.appendChild(element('strong', 'provider-account-value', provider.accountValue.value));
      card.appendChild(account);
    }
    for (const section of buildSections(provider.meters, provider.details)) {
      const block = element('section', 'provider-section');
      if (section.label !== undefined) {
        block.appendChild(element('h3', 'provider-section-title', section.label));
      }
      if (section.meters.length > 0) {
        const meters = element('div', 'meter-list');
        for (const meter of section.meters) {
          const row = element('div', 'meter');
          const meterHead = element('div', 'meter-head');
          meterHead.appendChild(element('div', 'meter-label', meter.label));
          meterHead.appendChild(
            element(
              'div',
              `meter-value is-${meter.tone}`,
              meter.valueLabel ??
                (meter.percent === null ? '—' : `${Math.round(meter.percent)}%`),
            ),
          );
          row.appendChild(meterHead);
          if (meter.unlimited !== true && meter.trackless !== true) {
            const track = element('div', 'meter-track');
            const fill = element('div', 'meter-fill');
            fill.style.width = `${Math.max(0, Math.min(100, meter.percent ?? 0))}%`;
            fill.style.background =
              meter.tone === 'critical'
                ? 'var(--vscode-charts-red)'
                : meter.tone === 'warning'
                  ? 'var(--vscode-charts-orange)'
                  : meter.tone === 'muted'
                    ? 'var(--vscode-descriptionForeground)'
                    : 'var(--vscode-charts-green)';
            track.appendChild(fill);
            row.appendChild(track);
          }
          if (meter.resetLabel !== null) {
            row.appendChild(element('div', 'meter-reset', meter.resetLabel));
          }
          meters.appendChild(row);
        }
        block.appendChild(meters);
      }
      if (section.details.length > 0) {
        const details = element('dl', 'provider-details');
        for (const detail of section.details) {
          const row = element('div', 'provider-detail');
          row.appendChild(element('dt', undefined, detail.label));
          row.appendChild(element('dd', undefined, detail.value));
          details.appendChild(row);
        }
        block.appendChild(details);
      }
      card.appendChild(block);
    }
    if (provider.note) card.appendChild(element('p', 'provider-note', provider.note));
    if (provider.message) card.appendChild(element('p', 'provider-error', provider.message));
    providers.appendChild(card);
  }
  container.appendChild(providers);

  if (model.hasAnyHistory) {
    const history = element('section', 'history-section');
    history.appendChild(element('h2', 'history-title', model.labels.historyUsage));
    const filters = element('nav', 'filter-row');
    filters.setAttribute('aria-label', model.labels.historyRange);
    for (const option of model.ranges) {
      const button = element('button', 'filter-button', option.label);
      button.type = 'button';
      button.setAttribute('aria-pressed', String(option.id === model.range));
      if (option.id === model.range) button.classList.add('is-selected');
      button.addEventListener('click', () => options.onRangeChange(option.id));
      filters.appendChild(button);
    }
    history.appendChild(filters);
    history.appendChild(element('p', 'filter-note', model.labels.liveQuotaNote));
    if (model.hasHistoryData) {
      for (const group of groupHistoryTiles(model.historyTiles)) {
        const groupNode = element('section', 'history-group');
        groupNode.appendChild(
          element('h3', 'history-group-title', `${group.scope} · ${model.rangeLabel}`),
        );
        const tiles = element('div', 'history-tiles');
        if (group.tiles.length === 1) tiles.classList.add('is-single');
        for (const tile of group.tiles) {
          const card = element('div', 'tile');
          card.appendChild(element('div', 'tile-label', tile.label));
          card.appendChild(element('div', 'tile-value', tile.value));
          tiles.appendChild(card);
        }
        groupNode.appendChild(tiles);
        history.appendChild(groupNode);
      }
    } else {
      // The range buttons stay visible without records in this range: the
      // section hides only while the ledger holds no usage record at all, so a
      // record outside the selected range keeps the only way back on the page.
      history.appendChild(element('p', 'filter-note', model.labels.historyEmpty));
    }
    container.appendChild(history);
  }
}
