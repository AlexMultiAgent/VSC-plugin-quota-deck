import { PROVIDER_IDS, isProviderId, type ProviderId } from './types';

/**
 * `quotaDeck.statusBar.providerOrder` decides which providers appear at all,
 * in every surface. A user who customised that list before a provider was
 * registered keeps a list without it, so the provider is invisible: no
 * segment, no row, no error. The credential is stored and the extension
 * reports a healthy refresh, which is why the silence is so confusing.
 *
 * The reconciliation appends a provider the list does not mention, once, and
 * remembers that it did.
 */
export interface ProviderOrderState {
  /**
   * The providers this extension has appended to the user's order.
   *
   * The record is also the record of what the user rejected: a provider that
   * was appended and is no longer in the order was removed on purpose, and
   * the extension must not put it back.
   */
  readonly appended: ProviderId[];
}

export const EMPTY_PROVIDER_ORDER_STATE: ProviderOrderState = { appended: [] };

export interface ProviderOrderReconciliation {
  /** The order the surfaces should use. */
  readonly order: ProviderId[];
  /** The providers that were missing from the stored order. */
  readonly added: ProviderId[];
  /** The state to persist for the next run. */
  readonly state: ProviderOrderState;
}

/**
 * Appends every registered provider the stored order does not mention.
 *
 * A provider the user removed after it was appended stays removed: the
 * appended list doubles as the list of rejected providers, so the second
 * removal is the last one.
 */
export function reconcileProviderOrder(
  stored: ProviderId[],
  state: ProviderOrderState,
  registered: readonly ProviderId[] = PROVIDER_IDS,
): ProviderOrderReconciliation {
  const rejected = new Set(state.appended.filter((id) => !stored.includes(id)));
  const added = registered.filter((id) => !stored.includes(id) && !rejected.has(id));
  return {
    order: [...stored, ...added],
    added,
    state: { appended: [...new Set([...state.appended, ...added])] },
  };
}

/**
 * Reads the persisted state. An unknown value is treated as an empty state:
 * the reconciliation then appends the missing providers once, which is the
 * behaviour a fresh install wants anyway.
 */
export function parseProviderOrderState(value: unknown): ProviderOrderState {
  const appended = Array.isArray(value)
    ? value.filter((id): id is ProviderId => typeof id === 'string' && isProviderId(id))
    : [];
  return { appended: [...new Set(appended)] };
}

export interface ProviderOrderPersistence {
  /**
   * Writes the reconciled order back to the setting the user reads. The
   * state is recorded only once the write resolves, so a failed write is
   * retried on the next run instead of being remembered as done.
   */
  saveSetting(order: ProviderId[]): Promise<void>;
  /** Persists the state, so the next run knows what has been appended. */
  saveState(state: ProviderOrderState): void;
  /** Reports a write that failed. */
  onError(error: unknown): void;
}

/**
 * Reconciles the stored order and persists the result.
 *
 * Nothing is written when the order already lists every provider, so a
 * normal run touches neither the setting nor the state.
 */
export function applyProviderOrder(
  stored: ProviderId[],
  state: ProviderOrderState,
  persist: ProviderOrderPersistence,
  registered: readonly ProviderId[] = PROVIDER_IDS,
): ProviderId[] {
  const reconciliation = reconcileProviderOrder(stored, state, registered);
  if (reconciliation.added.length === 0) return reconciliation.order;
  void persist.saveSetting(reconciliation.order).then(
    () => persist.saveState(reconciliation.state),
    (error: unknown) => persist.onError(error),
  );
  return reconciliation.order;
}
