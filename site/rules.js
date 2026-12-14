// The guardrails. Plain code, no model. The page and the agent's tool server both import this file,
// so the checks the agent hits while it works are the same ones the page shows.

const DAY = 86400000;
const norm = (s) => String(s ?? '').replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, ' ').trim().toLowerCase();

export const DECISIONS = ['pay', 'deny', 'need_info', 'refer'];

export function sectionById(wording, id) {
  return wording.sections.find((s) => s.id === id) || null;
}

// Word boundaries also protect numeric amounts, e.g. "$2" inside "$2,500".
const words = new Intl.Segmenter('en-CA', { granularity: 'word' });
function containsWholeQuote(text, quote) {
  const parts = words.segment(text);
  for (let start = text.indexOf(quote); start >= 0; start = text.indexOf(quote, start + 1)) {
    const end = start + quote.length;
    if (parts.containing(start).index === start && (end === text.length || parts.containing(end).index === end)) return true;
  }
  return false;
}

// Every quote must appear word for word in the section it cites.
export function verifyCites(cites, wording) {
  return (cites || []).map((c) => {
    const sec = sectionById(wording, c.section);
    if (!sec) return { ...c, ok: false, reason: `no section ${c.section}` };
    const q = norm(c.quote);
    if (q.length < 12) return { ...c, ok: false, reason: 'quote is too short to check' };
    return containsWholeQuote(norm(sec.text), q) ? { ...c, ok: true } : { ...c, ok: false, reason: `not found word for word in ${c.section}` };
  });
}

// Dollar values enter and leave through JSON. Allow binary representation noise
// (0.1 + 0.2), but never round a quoted fraction of a cent into a valid price.
export function cents(value) {
  if (!Number.isFinite(value) || value < 0) return null;
  const scaled = value * 100;
  const integer = Math.round(scaled);
  if (!Number.isSafeInteger(integer)) return null;
  const tolerance = Math.min(1e-6, Number.EPSILON * scaled);
  return Math.abs(scaled - integer) <= tolerance || integer / 100 === value ? integer : null;
}

export function sameAmount(a, b) {
  if (a === null && b === null) return true;
  const n = cents(a);
  return n !== null && n === cents(b);
}

function totalCents(est) {
  if (!Array.isArray(est?.lines) || !est.lines.length) return null;
  let sum = 0;
  for (const line of est.lines) {
    const price = cents(line?.[1]);
    if (price === null || !Number.isSafeInteger(sum + price)) return null;
    sum += price;
  }
  return sum;
}

export function estimateTotal(est) {
  const total = totalCents(est);
  return total === null ? null : total / 100;
}

// G1.5: the loss above the deductible for the coverage, up to that coverage's limit.
export function payout(policy, coverage, est) {
  const cov = policy?.coverages?.[coverage];
  const total = totalCents(est);
  const deductible = cents(cov?.deductible);
  const limit = cents(cov?.limit);
  if (total === null || deductible === null || limit === null) return null;
  const amount = Math.max(0, Math.min(total - deductible, limit));
  return { total: total / 100, deductible: deductible / 100, limit: limit / 100, amount: amount / 100 };
}

export function daysLate(claim) {
  return Math.round((Date.parse(claim.reported_date) - Date.parse(claim.loss_date)) / DAY);
}

// Date inputs are calendar days. Date.parse alone rolls February 30 into March.
export function periodIssue(policy, date) {
  if (!policy) return 'No policy selected.';
  if (!date) return 'Enter the loss date to check the policy period.';
  const loss = Date.parse(date);
  if (!Number.isFinite(loss) || new Date(loss).toISOString().slice(0, 10) !== date) {
    return 'Enter a valid loss date to check the policy period.';
  }
  const { id, period_start, period_end, cancelled_on } = policy;
  if (date < period_start) return `Policy ${id} starts on ${period_start}, after this loss.`;
  const end = policy.cancelled_on ? Date.parse(policy.cancelled_on) : Date.parse(policy.period_end);
  if (loss < end && date < period_end) return null;
  if (cancelled_on && date >= cancelled_on) {
    return `Policy ${id} was cancelled on ${cancelled_on}, ${date === cancelled_on ? 'the day of' : 'before'} this loss.`;
  }
  return `Policy ${id} ended on ${period_end}. Losses on or after that date fall outside the policy period.`;
}

const money = (n) => '$' + Number(n).toLocaleString('en-CA');

function sameClaim(claim, read) {
  return typeof claim.id === 'string' && claim.id.trim() !== '' && read.claim_id === claim.id;
}

function compareReads(claim, rec, secondRead) {
  if (!secondRead) return 'No second read. A person must review this claim.';
  if (!sameClaim(claim, secondRead)) return 'The second read does not match this claim.';
  if (secondRead.decision !== rec.decision) return 'The reads recommend different actions.';
  if (rec.decision === 'pay') {
    if (typeof rec.coverage !== 'string' || !rec.coverage || secondRead.coverage !== rec.coverage) return 'The reads disagree on coverage.';
    if (cents(rec.amount) === null || !sameAmount(rec.amount, secondRead.amount)) return 'The reads disagree on the amount.';
  }
  return null;
}

function flagsOf(read) {
  if (!Array.isArray(read.flags)) return ['Missing flag check.'];
  return Array.from(read.flags, flag =>
    typeof flag === 'string' && flag.trim() ? flag.trim() : 'Invalid flag entry. A person must review this claim.');
}

// Only replay of a verified saved submission can omit the editor's second read.
export function route({ claim, policy, estimate, rec, wording, secondRead, mode }, authorityLimit) {
  const checks = [];
  const add = (id, ok, label, detail) => checks.push({ id, ok, label, detail });

  const cites = verifyCites(rec.cites, wording);
  const badCites = cites.filter((c) => !c.ok);
  add('quotes', cites.length > 0 && badCites.length === 0, 'Quotes match the wording',
    cites.length === 0 ? 'No wording cited.' : badCites.length ? badCites.map((c) => `${c.section}: ${c.reason}`).join('; ') : `${cites.length} quote${cites.length > 1 ? 's' : ''} found word for word.`);

  const issue = periodIssue(policy, claim.loss_date);
  add('active', !issue, 'Policy in force on the loss date', issue ?? `${claim.loss_date} is inside the policy period.`);

  const late = daysLate(claim);
  add('reported', late >= 0 && late <= 30, 'Reported within 30 days (G1.2)',
    Number.isNaN(late) ? 'A loss or report date is missing.' : late < 0 ? 'Reported before the loss date, which is impossible.' : `Reported ${late} day${late === 1 ? '' : 's'} after the loss.`);

  const flags = flagsOf(rec).concat(secondRead ? flagsOf(secondRead).map(f => `Second read: ${f}`) : []);
  if (flags.length || secondRead || mode === 'replay') {
    add('flags', flags.length === 0, 'Blocking flags', flags.length ? flags.join(' ') : 'None.');
  }

  if (rec.claim_id !== undefined && rec.claim_id !== claim.id) {
    add('claim', false, 'Claim ID', 'The proposal does not match this claim.');
  }
  const replay = mode === 'replay' && sameClaim(claim, rec) && secondRead === undefined;
  if (!replay && (!secondRead || rec.decision === 'pay' || rec.decision === 'need_info')) {
    const mismatch = compareReads(claim, rec, secondRead);
    add('second', !mismatch, 'Independent proposal', mismatch || (rec.decision === 'pay'
      ? `Both propose ${money(rec.amount)} under ${rec.coverage.replaceAll('_', ' ')}.`
      : 'Both request documents.'));
  }

  if (rec.decision === 'deny' || rec.decision === 'refer') {
    add('decision', false, 'Pay or ask for documents', rec.decision === 'deny' ? 'A denial always goes to a person.' : 'Referred to a person.');
  }

  if (rec.decision === 'pay') {
    const calc = payout(policy, rec.coverage, estimate);
    const covered = !!policy?.coverages?.[rec.coverage];
    add('coverage', covered, 'Coverage is on the policy',
      covered ? `${rec.coverage} is on ${policy.id}.` : `${rec.coverage || 'none named'} is not on the policy.`);
    const proposed = cents(rec.amount);
    const limit = cents(authorityLimit);
    const mathOk = !!calc && proposed > 0 && cents(calc.amount) === proposed;
    add('math', mathOk, "Amount matches the code's own math",
      calc ? `${money(calc.total)} less ${money(calc.deductible)}, limit ${money(calc.limit)}, is ${money(calc.amount)}. Proposed ${rec.amount == null ? 'nothing' : money(rec.amount)}.` : 'Code could not work out an amount.');
    const within = proposed !== null && limit !== null && proposed <= limit;
    add('limit', within, `At or under the ${money(authorityLimit)} authority limit`,
      proposed === null || limit === null ? 'Invalid payment or limit.' : `${money(rec.amount)} ${within ? 'is within' : 'is over'} the limit.`);
  }

  const failed = checks.filter((c) => !c.ok);
  const canAct = (rec.decision === 'pay' || rec.decision === 'need_info') && failed.length === 0;
  const action = canAct ? (rec.decision === 'pay' ? 'Create payment request' : 'Send document checklist') : 'Send to an adjuster';
  return { action: canAct ? 'act' : 'adjuster', actionLabel: action, checks, failed };
}
