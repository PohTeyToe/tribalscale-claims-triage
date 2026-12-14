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
  return { claim, policy: policies.find((p) => p.id === claim.policy_id), estimate: estimates[id], rec, wording, secondRead: { ...rec, claim_id: id } };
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

const clean = () => ctx('CLM-1001', { decision: 'pay', amount: 3180, coverage: 'dwelling', cites: CITE, flags: [] });

test('no missing, unidentified or cross-claim second read can release a request', () => {
  for (const id of ['CLM-1001', 'CLM-1011']) {
    const { decision, coverage, amount } = key.claims[id];
    const input = ctx(id, { decision, coverage, amount, cites: CITE, flags: [] });
    const { secondRead, ...alone } = input;
    assert.equal(route(input, 5000).action, 'act');
    assert.equal(route(alone, 5000).action, 'adjuster');
    for (const read of [undefined, null, input.rec, { ...secondRead, claim_id: 'CLM-1002' }]) {
      const result = route({ ...input, secondRead: read }, 5000);
      assert.equal(result.action, 'adjuster');
      assert.ok(result.failed.some(c => c.id === 'second'));
    }
  }
});

test('only explicit replay can route a single proposal bound to the recorded claim', () => {
  const { secondRead, ...input } = clean();
  input.rec = secondRead;
  assert.equal(route(input, 5000).action, 'adjuster');
  const replay = { ...input, mode: 'replay' };
  assert.equal(route(replay, 5000).action, 'act');
  assert.equal(route({ ...replay, rec: { ...input.rec, claim_id: 'CLM-1002' } }, 5000).action, 'adjuster');
  const claim = { ...input.claim, id: ' ' };
  const rec = { ...input.rec, claim_id: ' ' };
  assert.equal(route({ ...replay, claim, rec }, 5000).action, 'adjuster');
  assert.equal(route({ ...input, claim, secondRead: rec, rec }, 5000).action, 'adjuster');
});

test('integer cents agree across sums, deductible, proposed amount and authority limit', () => {
  const input = clean();
  input.estimate = { lines: [['A', 1000], ['B', 0.1], ['C', 0.2]] };
  input.rec.amount = 0.3;
  input.secondRead.amount = 0.1 + 0.2;
  assert.equal(payout(input.policy, 'dwelling', input.estimate).amount, 0.3);
  assert.equal(route(input, 0.3).action, 'act');
  [input.rec.amount, input.secondRead.amount] = [input.secondRead.amount, input.rec.amount];
  assert.equal(route(input, 0.3).action, 'act');
  assert.equal(route(input, 0.29).action, 'adjuster');
  input.secondRead.amount = 0.31;
  assert.ok(route(input, 1).failed.some(c => c.id === 'second'));
});

test('invalid money cannot be rounded into a valid payment', () => {
  for (const bad of [-1, NaN, Infinity, null, '3180', 3180.001, 3180.005, Number.MAX_SAFE_INTEGER]) {
    const input = clean();
    for (const name of ['rec', 'secondRead']) {
      assert.equal(route({ ...input, [name]: { ...input[name], amount: bad } }, 5000).action, 'adjuster');
    }
    assert.equal(route(input, bad).action, 'adjuster');
    assert.equal(payout(input.policy, 'dwelling', { lines: [['Repair', bad]] }), null);
    for (const field of ['deductible', 'limit']) {
      const policy = structuredClone(input.policy);
      policy.coverages.dwelling[field] = bad;
      assert.equal(payout(policy, 'dwelling', input.estimate), null);
    }
  }
  assert.equal(payout(clean().policy, 'dwelling', { lines: [['A', 6e13], ['B', 6e13]] }), null);
});

test('malformed flag entries on either read block with a visible reason', () => {
  for (const name of ['rec', 'secondRead']) {
    for (const entry of ['', '  ', null, 0, {}]) {
      const input = clean();
      input[name].flags = [entry];
      const result = route(input, 5000);
      assert.equal(result.action, 'adjuster');
      assert.match(result.failed.find(c => c.id === 'flags').detail, /invalid flag entry/i);
    }
  }
});
