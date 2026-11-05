const amount = new Intl.NumberFormat('en-IN', {
  style: 'currency', currency: 'INR', maximumFractionDigits: 2,
});
const compactAmount = new Intl.NumberFormat('en-IN', {
  style: 'currency', currency: 'INR', notation: 'compact', maximumFractionDigits: 1,
});

export const formatMoney = value => value == null ? 'Unavailable' : amount.format(value);
export const compactMoney = value => value == null ? 'Unavailable' : compactAmount.format(value);
export const signedMoney = value => Number(value) > 0 ? '+' + formatMoney(value) : formatMoney(value);
export const signedPercent = value => value == null ? 'Unavailable' : `${Number(value) > 0 ? '+' : ''}${Number(value).toFixed(2)}%`;
export const returnTone = value => Number(value) > 0 ? 'positive' : Number(value) < 0 ? 'negative' : undefined;
export const chartTooltip = { borderRadius: 10, border: '1px solid var(--border)', backgroundColor: 'var(--card)', color: 'var(--foreground)' };
export const stamp = timestamp => timestamp
  ? new Date(timestamp * 1000).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }) + ' IST'
  : 'Unavailable';
