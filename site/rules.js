// The guardrails. Plain code, no model. The page and the agent's tool server both import this file,
// so the checks the agent hits while it works are the same ones the page shows.

const DAY = 86400000;
const norm = (s) => String(s ?? '').replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, ' ').trim().toLowerCase();

export const DECISIONS = ['pay', 'deny', 'need_info', 'refer'];

export function sectionById(wording, id) {
  return wording.sections.find((s) => s.id === id) || null;
}

// Every quote must appear word for word in the section it cites.
export function verifyCites(cites, wording) {
  return (cites || []).map((c) => {
    const sec = sectionById(wording, c.section);
    if (!sec) return { ...c, ok: false, reason: `no section ${c.section}` };
    const q = norm(c.quote);
    if (q.length < 12) return { ...c, ok: false, reason: 'quote is too short to check' };
    return norm(sec.text).includes(q) ? { ...c, ok: true } : { ...c, ok: false, reason: `not found word for word in ${c.section}` };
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

// Decide what happens to one recommendation. The agent proposes; this decides.
export function route({ claim, policy, estimate, rec, wording }, authorityLimit) {
  const checks = [];
  const add = (id, ok, label, detail) => checks.push({ id, ok, label, detail });

  const cites = verifyCites(rec.cites, wording);
  const badCites = cites.filter((c) => !c.ok);
  add('quotes', cites.length > 0 && badCites.length === 0, 'Quotes match the wording',
    cites.length === 0 ? 'No wording cited.' : badCites.length ? badCites.map((c) => `${c.section}: ${c.reason}`).join('; ') : `${cites.length} quote${cites.length > 1 ? 's' : ''} found word for word.`);

  const active = activeOnLoss(policy, claim);
  add('active', active, 'Policy in force on the loss date',
    active ? `${claim.loss_date} is inside the policy period.` : policy.cancelled_on ? `Cancelled ${policy.cancelled_on}, loss ${claim.loss_date}.` : `Loss ${claim.loss_date} is outside the policy period.`);

  const late = daysLate(claim);
  add('reported', late <= 30, 'Reported within 30 days (G1.2)', `Reported ${late} day${late === 1 ? '' : 's'} after the loss.`);

  const flags = rec.flags || [];
  add('flags', flags.length === 0, 'Agent raised no flags', flags.length ? flags.join(' ') : 'None.');

  if (rec.decision === 'deny' || rec.decision === 'refer') {
    add('decision', false, 'Decision the agent may act on', rec.decision === 'deny' ? 'The agent never denies a claim on its own.' : 'The agent referred it to a person.');
  }

  if (rec.decision === 'pay') {
    const calc = payout(policy, rec.coverage, estimate);
    add('coverage', !!policy.coverages[rec.coverage], 'Coverage is on the policy',
      policy.coverages[rec.coverage] ? `${rec.coverage} is on ${policy.id}.` : `${rec.coverage || 'none named'} is not on ${policy.id}.`);
    const mathOk = !!calc && calc.amount === rec.amount;
    add('math', mathOk, 'Amount matches the code’s own math',
      calc ? `${money(calc.total)} less ${money(calc.deductible)}, limit ${money(calc.limit)}, is ${money(calc.amount)}. Agent said ${rec.amount == null ? 'nothing' : money(rec.amount)}.` : 'Code could not work out an amount.');
    add('limit', rec.amount != null && rec.amount <= authorityLimit, `Under the ${money(authorityLimit)} authority limit`,
      rec.amount == null ? 'No amount.' : `${money(rec.amount)} ${rec.amount <= authorityLimit ? 'is under' : 'is over'} the limit.`);
  }

  const failed = checks.filter((c) => !c.ok);
  const canAct = (rec.decision === 'pay' || rec.decision === 'need_info') && failed.length === 0;
  const action = canAct ? (rec.decision === 'pay' ? 'Create payment request' : 'Send document checklist') : 'Send to an adjuster';
  return { action: canAct ? 'act' : 'adjuster', actionLabel: action, checks, failed };
}
