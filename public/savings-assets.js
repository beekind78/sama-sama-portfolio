import {dayKey, moneyToSen, safeError, validDate} from './core.js';

export const ASSET_TYPES = ['Bank account', 'Cash', 'ASB', 'Tabung Haji', 'Other'];

export function validateAsset(input, holders) {
 const name = String(input.name ?? '').trim();
 if (!name || name.length > 80) throw safeError('Enter an asset name, up to 80 characters.');
 if (!ASSET_TYPES.includes(input.type)) throw safeError('Choose an asset type.');
 if (!holders.includes(input.holder)) throw safeError('Choose who holds this asset.');
 return {name, type:input.type, holder:input.holder};
}

export function validateAssetBalance(input, today = dayKey()) {
 const date = String(input.date ?? '');
 const balance = String(input.balance ?? '').trim();
 if (!validDate(date) || date > today) throw safeError('Choose a balance date of today or earlier.');
 if (/^0+(?:\.0{1,2})?$/.test(balance)) return {date, balanceSen:0};
 try {
  const balanceSen = moneyToSen(balance);
  if (balanceSen === null) throw new Error('Missing balance');
  return {date, balanceSen};
 } catch {
  throw safeError('Enter a balance from RM0.00 to RM9,999,999.99.');
 }
}

export function assetBalanceHistory(asset) {
 return [...asset.balances].sort((a,b) => b.date.localeCompare(a.date) || b.recordedAt-a.recordedAt || b.order-a.order);
}

export function savingsAssetTotal(assets) {
 return assets.reduce((sum,asset) => sum + (assetBalanceHistory(asset)[0]?.balanceSen ?? 0), 0);
}
