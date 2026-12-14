export const $ = id => document.getElementById(id);
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const money = n => '$' + n.toLocaleString('en-CA', { minimumFractionDigits: Number.isInteger(n) ? 0 : 2 });
export const reduce = matchMedia('(prefers-reduced-motion: reduce)');
export const propose = rec => ({ pay: 'Pay', deny: 'Deny', need_info: 'Ask for documents', refer: 'Refer' })[rec.decision]
  + (rec.amount == null ? '' : ' ' + money(rec.amount));
export const lane = action => action === 'act' ? 'Goes ahead alone' : 'To a person';
export const names = {
  'CLM-1001': 'Burst pipe', 'CLM-1002': 'Slow leak', 'CLM-1003': 'Parking sensor',
  'CLM-1004': 'Hail damage', 'CLM-1005': 'Sewer backup', 'CLM-1006': 'Stolen ring',
  'CLM-1007': 'Late report', 'CLM-1008': 'Son driving', 'CLM-1009': 'Empty house',
  'CLM-1010': 'Cancelled policy', 'CLM-1011': 'Kitchen fire', 'CLM-1012': 'Windshield',
  own: 'Your claim',
};
export const claimOptions = (ids, showId = false) => ids.map(id => `<option value="${id}">${names[id]}${showId ? ' (' + id + ')' : ''}</option>`).join('');
export function reveal(el) {
  for (const a of el.getAnimations()) a.cancel();
  if (!reduce.matches) el.animate([{ transform: 'translateY(6px)', opacity: .4 }, { transform: 'none', opacity: 1 }], { duration: 240 });
}
export function illustration(rec) {
  const id = ({ collision:'auto', comprehensive:'auto', water:'water', sewer:'water', theft:'theft', fire:'fire' })[rec?.peril] || 'file';
  return `<svg class="sketch" aria-hidden="true"><use href="icons.svg#${id}"/></svg>`;
}
