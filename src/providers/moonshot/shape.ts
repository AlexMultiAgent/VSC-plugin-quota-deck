import { asRecord, requireNumber, ShapeError } from '../shape';

export interface MoonshotBalance {
  readonly available: number;
  readonly voucher: number;
  readonly cash: number;
}

/**
 * Parse the Moonshot open-platform balance payload.
 *
 * `available_balance = voucher_balance + cash_balance`, and `cash_balance`
 * may be negative (owed). The payload carries no currency: the provider id
 * decides the label at display time (CN → CNY, global → USD).
 */
export function readMoonshotBalance(response: unknown): MoonshotBalance {
  const root = asRecord(response, 'root');
  if (root.code !== 0 || root.status !== true) {
    throw new ShapeError('root.code');
  }
  const data = asRecord(root.data, 'data');
  return {
    available: requireNumber(data.available_balance, 'data.available_balance'),
    voucher: requireNumber(data.voucher_balance, 'data.voucher_balance'),
    cash: requireNumber(data.cash_balance, 'data.cash_balance'),
  };
}
