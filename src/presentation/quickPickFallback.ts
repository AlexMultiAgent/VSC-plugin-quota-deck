import type { Translator } from '../localization';
import type { ProviderId, ProviderSnapshot } from '../core/types';
import { capabilityValue } from '../core/capability';
import type { MiniMaxAccountBalance } from '../providers/minimax/shape';
import type { DeepSeekBalance } from '../providers/deepseek/shape';
import type { QwenAccountBalance } from '../providers/qwen/shape';
import {
  deepSeekBalanceEntries,
  formatMoney,
  glmCreditWindows,
  kimiQuotaWindows,
  miniMaxQuotaWindows,
  moonshotBalanceView,
  pickTightestWindow,
  providerDisplayName,
  qwenTokenPlanWindows,
  selectPrimaryCurrency,
} from './display';

export interface FallbackItem {
  readonly label: string;
  readonly description: string;
  readonly detail?: string;
}

function formattedBalance(amount: unknown, currency: unknown): string | undefined {
  if (typeof amount !== 'number' || !Number.isFinite(amount)) return undefined;
  if (typeof currency !== 'string' || currency.length === 0) return undefined;
  return formatMoney(amount, currency);
}

function deepSeekBalance(snapshot: ProviderSnapshot | undefined): string | undefined {
  const entries = deepSeekBalanceEntries(
    capabilityValue<DeepSeekBalance>(snapshot, 'deepseek.balance'),
  );
  const currency = selectPrimaryCurrency(entries.map((entry) => entry.currency));
  if (currency === undefined) return undefined;
  const entry = entries.find((candidate) => candidate.currency === currency);
  return entry === undefined ? undefined : formatMoney(entry.total, entry.currency);
}

function providerBalance(
  id: ProviderId,
  snapshot: ProviderSnapshot | undefined,
): string | undefined {
  if (id === 'deepseek') return deepSeekBalance(snapshot);
  if (id === 'moonshot' || id === 'moonshot-global') {
    const view = moonshotBalanceView(id, snapshot);
    return view === undefined ? undefined : formatMoney(view.available, view.currency);
  }
  if (id === 'qwen') {
    const balance = capabilityValue<QwenAccountBalance>(snapshot, 'qwen.accountBalance');
    return balance === undefined
      ? undefined
      : formattedBalance(balance.availableAmount, balance.currency);
  }
  if (id === 'minimax-cn' || id === 'minimax-global') {
    const balance = capabilityValue<MiniMaxAccountBalance>(snapshot, 'minimax.accountBalance');
    return balance === undefined
      ? undefined
      : formattedBalance(balance.availableAmount, balance.currency);
  }
  return undefined;
}

/**
 * The tightest displayable share across the providers' own window helpers.
 * The shared helpers skip missing and unlimited windows, so a capability
 * without a usable percentage reads as absent instead of as `0%`.
 */
function tightestPercent(
  id: ProviderId,
  snapshot: ProviderSnapshot | undefined,
  t: Translator,
): number | undefined {
  if (id === 'minimax-cn' || id === 'minimax-global') {
    const window = pickTightestWindow(miniMaxQuotaWindows(snapshot, t));
    return window?.remainingPercent ?? undefined;
  }
  if (id === 'qwen' || id === 'qwen-global') {
    return qwenTokenPlanWindows(snapshot).reduce<number | undefined>(
      (lowest, window) =>
        lowest === undefined || window.remainingPercent < lowest
          ? window.remainingPercent
          : lowest,
      undefined,
    );
  }
  if (id === 'glm' || id === 'glm-global') {
    const window = pickTightestWindow(glmCreditWindows(snapshot, t));
    return window?.remainingPercent ?? undefined;
  }
  if (id === 'kimi' || id === 'kimi-global') {
    const window = pickTightestWindow(kimiQuotaWindows(snapshot, t));
    return window?.remainingPercent ?? undefined;
  }
  return undefined;
}

export function buildFallbackItems(
  snapshots: Partial<Record<ProviderId, ProviderSnapshot>>,
  order: ProviderId[],
  t: Translator,
): FallbackItem[] {
  return order.map((id) => {
    const snapshot = snapshots[id];
    if (snapshot === undefined) return { label: providerDisplayName(id), description: '—' };

    const balance = providerBalance(id, snapshot);
    if (balance !== undefined) return { label: providerDisplayName(id), description: balance };

    const percent = tightestPercent(id, snapshot, t);
    if (percent !== undefined) {
      return { label: providerDisplayName(id), description: `${Math.round(percent)}%` };
    }
    const failed = Object.values(snapshot.capabilities).find((state) => state.kind === 'failed');
    if (failed !== undefined && failed.kind === 'failed') {
      return { label: providerDisplayName(id), description: t(failed.error.message) };
    }
    const unsupported = Object.values(snapshot.capabilities).find((state) => state.kind === 'unsupported');
    if (unsupported !== undefined && unsupported.kind === 'unsupported') {
      return { label: providerDisplayName(id), description: t('state.unsupported') };
    }
    return { label: providerDisplayName(id), description: '—' };
  });
}
