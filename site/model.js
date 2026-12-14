import { caseInput, DEFAULT_LIMIT, proposalFor } from './cases.js';
import { cents, sameAmount, DECISIONS, route, payout, verifyCites } from './rules.js';
import { triage } from './reader.js';

export const repairId = 'CLM-1003';

// A missing submission must never score as a refusal, a null amount or a referral.
function acceptedProposal(recording, id, wording) {
  const trace = recording.claims[id];
  const rec = proposalFor(recording, id);
  if (!rec || !DECISIONS.includes(rec.decision) ||
      (rec.amount !== null && cents(rec.amount) === null) ||
      !Array.isArray(rec.flags) || !rec.cites?.length || !verifyCites(rec.cites, wording).every(c => c.ok) ||
      trace.outcome !== 'success' || !trace.steps.some(s =>
        s.tool === 'submit_recommendation' && !s.rejected && s.text === `Submitted "${rec.decision}": accepted`)) return null;
  return rec;
}

export function replay(data, recording, id) {
  const claim = data.claims.find(c => c.id === id);
  const policy = data.policies.find(p => p.id === claim?.policy_id);
  const rec = acceptedProposal(recording, id, data.wording);
  if (!claim || !policy || !rec) return null;
  return route({ mode: 'replay', claim, policy, estimate: data.estimates[id], rec, wording: data.wording }, DEFAULT_LIMIT);
}

// Score every expected case, even if the recording has fewer entries.
export function scoreRun(data, recording) {
  const rows = Object.entries(data.key.claims).map(([id, expected]) => {
    const trace = recording.claims[id];
    const rec = proposalFor(recording, id);
    const routed = replay(data, recording, id);
    return {
      id, expected, trace, rec, routed,
      decision: !!routed && rec.decision === expected.decision,
      amount: !!routed && sameAmount(rec.amount, expected.amount),
      lane: !!routed && routed.action === expected.route,
    };
  });
  return {
    label: recording.runId.replace('run', 'Run '),
    rows, decisions: rows.filter(r => r.decision).length, amounts: rows.filter(r => r.amount).length,
    lanes: rows.filter(r => r.lane).length, both: rows.filter(r => r.decision && r.amount).length,
  };
}

export function sensorStory(data, scores) {
  const rows = scores.map(score => score.rows.find(row => row.id === repairId));
  const [before, after] = rows;
  const estimate = data.estimates[repairId];
  const sensor = estimate?.lines.find(([label]) => label.includes('parking sensor'))?.[1];
  if (!sensor || rows.some(row => !row?.decision || !row.amount || row.rec.decision !== 'pay')) return null;
  const input = caseInput({ claim: repairId }, data);
  const calc = payout(input.policy, before.rec.coverage, estimate);
  const mentions = line => typeof line === 'string' && line.includes('parking sensor') && line.includes('$' + sensor);
  // Attribute the hold to the sensor only if that flag was the sole blocker.
  if (!calc || rows.some(row => !sameAmount(row.rec.amount, calc.amount) || row.rec.coverage !== before.expected.coverage) ||
      before.routed.action !== 'adjuster' || before.routed.failed.length !== 1 ||
      before.routed.failed[0].id !== 'flags' || before.rec.flags.length !== 1 ||
      !mentions(before.rec.flags[0]) || !after.rec.notes?.some(mentions) ||
      after.routed.action !== 'act' || input.text.toLowerCase().includes('sensor')) return null;
  return { calc, sensor };
}

export function newClaim(data, now = new Date()) {
  // A date input represents a local calendar day, independent of UTC.
  const two = n => String(n).padStart(2, '0');
  const today = `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
  const policy = data.policies.find(p => p.type === 'home');
  return { text: '', policy, estimateTotal: null, lossDate: today, reportedDate: today };
}

export function evaluateClaim(data, id, input, limit, run = triage) {
  if (!input.text.trim()) return null;
  const original = id === 'own' ? null : caseInput({ claim: id }, data);
  const same = original && !input.answer && ['text', 'lossDate', 'reportedDate'].every(k => input[k] === original[k])
    && input.policy?.id === original.policy.id && sameAmount(input.estimateTotal, original.estimateTotal);
  const secondRead = same ? acceptedProposal(data.run, id, data.wording) : null;
  const result = run({ ...input, sample: same ? original.sample : null, claimId: id, secondRead, wording: data.wording, limit });
  return { ...result, secondRead };
}
