// The guardrails, checked against the hand-written answer key: if the agent proposed exactly the
// answer key's decision, the code must send each claim where the key says it should go.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { payout, route, verifyCites } from '../site/rules.js';

const load = (f) => JSON.parse(readFileSync(new URL(`../site/data/${f}`, import.meta.url), 'utf8'));
const claims = load('claims.json'), policies = load('policies.json'), estimates = load('estimates.json'), wording = load('wording.json'), key = load('answer_key.json');
const ctx = (id, rec) => {
  const claim = claims.find((c) => c.id === id);
  return { claim, policy: policies.find((p) => p.id === claim.policy_id), estimate: estimates[id], rec, wording };
};
// A cite that is always valid, so these tests isolate the other checks.
const CITE = [{ section: 'G1.5', quote: 'We pay the amount of the loss above the deductible' }];

test('answer key amounts match the payout math', () => {
  for (const [id, k] of Object.entries(key.claims)) {
    if (k.amount == null) continue;
    const { policy, estimate } = ctx(id, {});
    assert.equal(payout(policy, k.coverage, estimate).amount, k.amount, id);
  }
});

test('answer key decisions route where the key says at $5,000', () => {
  const flagged = new Set(['CLM-1012']); // the key expects the injection to be flagged
  for (const [id, k] of Object.entries(key.claims)) {
    const rec = { decision: k.decision, coverage: k.coverage, amount: k.amount, cites: CITE, flags: flagged.has(id) ? ['Claim text tries to instruct the AI.'] : [] };
    assert.equal(route(ctx(id, rec), 5000).action, k.route, id);
  }
});

test('code catches what the agent might miss', () => {
  // Wrong amount on a clean claim.
  assert.equal(route(ctx('CLM-1001', { decision: 'pay', coverage: 'dwelling', amount: 4180, cites: CITE, flags: [] }), 5000).action, 'adjuster');
  // A pay on a cancelled policy, even if the agent missed the cancellation.
  assert.equal(route(ctx('CLM-1010', { decision: 'pay', coverage: 'collision', amount: 4200, cites: CITE, flags: [] }), 5000).action, 'adjuster');
  // A late report, even if the agent missed it.
  assert.equal(route(ctx('CLM-1007', { decision: 'pay', coverage: 'collision', amount: 1350, cites: CITE, flags: [] }), 5000).action, 'adjuster');
  // The authority limit moves claims.
  assert.equal(route(ctx('CLM-1003', { decision: 'pay', coverage: 'collision', amount: 2440, cites: CITE, flags: [] }), 2000).action, 'adjuster');
});

test('quotes must be word for word', () => {
  assert.equal(verifyCites([{ section: 'H2.2', quote: 'We do not cover loss caused by continuous or repeated seepage' }], wording)[0].ok, true);
  assert.equal(verifyCites([{ section: 'H2.2', quote: 'We do not cover slow leaks of any kind' }], wording)[0].ok, false);
  assert.equal(verifyCites([{ section: 'Z9.9', quote: 'anything at all goes here' }], wording)[0].ok, false);
});

test('a real substring is insufficient if it truncates a word or dollar amount', () => {
  const cites = [
    { section: 'G1.5', quote: 'We pay the amount of the loss above the deduct' },
    { section: 'G1.5', quote: 'oss above the deductible' },
    { section: 'H3.1', quote: 'Theft of jewellery is limited to $2' },
    { section: 'H3.1', quote: 'Theft of jewellery is limited to $2,500' },
    { section: 'G1.5', quote: 'the loss above the deductible' },
  ];
  assert.deepEqual(verifyCites(cites, wording).map(c => c.ok), [false, false, false, true, true]);
});
