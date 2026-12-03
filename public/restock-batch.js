import {safeError} from './core.js';

const UNIT = /^(?:biji|batang|labu|ikat|ulas|keping|ketul|bungkus|pek|paket|kotak|papan|botol|tin|guni|buku|[bc]ekak|cawan|sudu|kg|g|mg|ml|l|kilo|gram|liter|litre|pack(?:s)?|bag(?:s)?|tray(?:s)?|bottle(?:s)?|box(?:es)?|can(?:s)?|tin(?:s)?|piece(?:s)?|pcs)$/i;
const MEASURE = /^(?<title>.+?)\s+(?<amount>\d+(?:[.,]\d+)?)\s*(?<unit>[A-Za-z]+)?$/u;

export const restockNameKey = title => title.trim().replace(/\s+/g,' ').toLocaleLowerCase('en');

export function restockQuickItems(text) {
 // Keep decimal commas in quantities and split at commas or line breaks elsewhere.
 const parts = text.split(/\r?\n|(?<!\d),|,(?!\d)/u).map(part => part.trim()).filter(Boolean);
 if (parts.length > 20) throw safeError('Add up to 20 items at a time.');
 return parts.map(part => {
  const match = MEASURE.exec(part)?.groups;
  if (!match || (match.unit && !UNIT.test(match.unit))) return {title:part, quantity:'1'};
  return {title:match.title.trim(), quantity:[match.amount,match.unit].filter(Boolean).join(' ')};
 });
}
