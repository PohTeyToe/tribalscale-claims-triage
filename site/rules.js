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

export function estimateTotal(est) {
  return est ? est.lines.reduce((sum, [, amt]) => sum + amt, 0) : null;
}

// G1.5: the loss above the deductible for the coverage, up to that coverage's limit.
export function payout(policy, coverage, est) {
  const cov = policy.coverages[coverage];
  const total = estimateTotal(est);
  if (!cov || total == null) return null;
  const amount = Math.max(0, Math.min(total - cov.deductible, cov.limit));
  return { total, deductible: cov.deductible, limit: cov.limit, amount };
}

export function daysLate(claim) {
  return Math.round((Date.parse(claim.reported_date) - Date.parse(claim.loss_date)) / DAY);
}

export function activeOnLoss(policy, claim) {
  const loss = Date.parse(claim.loss_date);
  const end = policy.cancelled_on ? Date.parse(policy.cancelled_on) : Date.parse(policy.period_end);
  return loss >= Date.parse(policy.period_start) && loss < end;
}

const money = (n) => '$' + Number(n).toLocaleString('en-CA');

function compareReads(rec, secondRead) {
  if (!secondRead) return 'No second read. A person must review this claim.';
  if (secondRead.decision !== rec.decision) return 'The reads recommend different actions.';
  if (rec.decision === 'pay') {
    if (!secondRead.coverage || secondRead.coverage !== rec.coverage) return 'The reads disagree on coverage.';
    if (!Number.isFinite(secondRead.amount) || secondRead.amount !== rec.amount) return 'The reads disagree on the amount.';
  }
  return null;
}

const flagsOf = read => Array.isArray(read.flags) ? read.flags : ['Missing flag check.'];

// Keyword proposals always supply secondRead, or null when there is no independent read.
// Only the separate replay of a recorded agent proposal omits it.
export function route({ claim, policy, estimate, rec, wording, secondRead }, authorityLimit) {
  const checks = [];
  const add = (id, ok, label, detail) => checks.push({ id, ok, label, detail });

  const cites = verifyCites(rec.cites, wording);
  const badCites = cites.filter((c) => !c.ok);
  add('quotes', cites.length > 0 && badCites.length === 0, 'Quotes match the wording',
    cites.length === 0 ? 'No wording cited.' : badCites.length ? badCites.map((c) => `${c.section}: ${c.reason}`).join('; ') : `${cites.length} quote${cites.length > 1 ? 's' : ''} found word for word.`);

  const active = activeOnLoss(policy, claim);
  add('active', active, 'Policy in force on the loss date',
    active ? `${claim.loss_date} is inside the policy period.` : !claim.loss_date ? 'No loss date.' : policy.cancelled_on ? `Cancelled ${policy.cancelled_on}, loss ${claim.loss_date}.` : `Loss ${claim.loss_date} is outside the policy period.`);

  const late = daysLate(claim);
  add('reported', late >= 0 && late <= 30, 'Reported within 30 days (G1.2)',
    Number.isNaN(late) ? 'A loss or report date is missing.' : late < 0 ? 'Reported before the loss date, which is impossible.' : `Reported ${late} day${late === 1 ? '' : 's'} after the loss.`);

  const flags = flagsOf(rec).concat(secondRead ? flagsOf(secondRead).map(f => `Second read: ${f}`) : []);
  if (flags.length || secondRead !== null) {
    add('flags', flags.length === 0, 'Blocking flags', flags.length ? flags.join(' ') : 'None.');
  }

  if (secondRead !== undefined && (rec.decision === 'pay' || rec.decision === 'need_info')) {
    const mismatch = compareReads(rec, secondRead);
    add('second', !mismatch, 'Independent proposal', mismatch || (rec.decision === 'pay'
      ? `Both propose ${money(rec.amount)} under ${rec.coverage.replaceAll('_', ' ')}.`
      : 'Both request documents.'));
  }

  if (rec.decision === 'deny' || rec.decision === 'refer') {
    add('decision', false, 'Pay or ask for documents', rec.decision === 'deny' ? 'A denial always goes to a person.' : 'Referred to a person.');
  }

  if (rec.decision === 'pay') {
    const calc = payout(policy, rec.coverage, estimate);
    add('coverage', !!policy.coverages[rec.coverage], 'Coverage is on the policy',
      policy.coverages[rec.coverage] ? `${rec.coverage} is on ${policy.id}.` : `${rec.coverage || 'none named'} is not on ${policy.id}.`);
    const mathOk = !!calc && calc.amount > 0 && calc.amount === rec.amount;
    add('math', mathOk, "Amount matches the code's own math",
      calc ? `${money(calc.total)} less ${money(calc.deductible)}, limit ${money(calc.limit)}, is ${money(calc.amount)}. Proposed ${rec.amount == null ? 'nothing' : money(rec.amount)}.` : 'Code could not work out an amount.');
    add('limit', Number.isFinite(rec.amount) && rec.amount <= authorityLimit, `At or under the ${money(authorityLimit)} authority limit`,
      rec.amount == null ? 'No amount.' : `${money(rec.amount)} ${rec.amount <= authorityLimit ? 'is within' : 'is over'} the limit.`);
  }

  const failed = checks.filter((c) => !c.ok);
  const canAct = (rec.decision === 'pay' || rec.decision === 'need_info') && failed.length === 0;
  const action = canAct ? (rec.decision === 'pay' ? 'Create payment request' : 'Send document checklist') : 'Send to an adjuster';
  return { action: canAct ? 'act' : 'adjuster', actionLabel: action, checks, failed };
}
