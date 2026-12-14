import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { caseInput, DEFAULT_LIMIT, runCases } from '../site/cases.js';
import { evaluateClaim, repairId, scoreRun, sensorStory } from '../site/model.js';
import { route } from '../site/rules.js';

const load = name => JSON.parse(readFileSync(new URL(`../site/data/${name}.json`, import.meta.url)));
const data = {
  claims: load('claims'), policies: load('policies'), estimates: load('estimates'),
  wording: load('wording'), key: load('answer_key'), run: load('run'), first: load('run-1'),
};
const scores = d => [d.first, d.run].map(r => scoreRun(d, r));

test('the recorded proposals reproduce both scores and identify the two unnecessary referrals', () => {
  const [first, second] = scores(data);
  assert.deepEqual([first.decisions, first.amounts, first.lanes], [12, 12, 10]);
  assert.deepEqual([second.decisions, second.amounts, second.lanes], [12, 12, 12]);
  assert.deepEqual(first.rows.filter(r => !r.lane).map(r => r.id), [repairId, 'CLM-1011']);
  const story = sensorStory(data, [first, second]);
  assert.equal(story.sensor, 320);
  assert.deepEqual(story.calc, { total: 2940, deductible: 500, limit: 30000, amount: 2440 });
});

test('a missing submission, missing amount or rejected submission earns no credit', () => {
  for (const change of [
    trace => { delete trace.recommendation; },
    trace => { delete trace.recommendation.amount; },
    trace => { trace.steps = trace.steps.filter(s => s.tool !== 'submit_recommendation'); },
    trace => { trace.steps.at(-1).rejected = true; },
    trace => { trace.recommendation.cites[0].section = 'G1.3'; },
  ]) {
    const copy = structuredClone(data.run);
    change(copy.claims['CLM-1002']);
    const score = scoreRun(data, copy);
    assert.equal(score.rows.length, 12);
    assert.deepEqual([score.decisions, score.amounts, score.lanes], [11, 11, 11]);
  }
});

test('suppress the headline if the amount, sensor explanation or sole cause no longer holds', () => {
  for (const change of [
    d => { d.estimates[repairId].lines.pop(); },
    d => { d.run.claims[repairId].recommendation.notes = []; },
    d => { d.first.claims[repairId].recommendation.flags.push('Another issue'); },
    d => { d.claims.find(c => c.id === repairId).reported_date = '2027-05-01'; },
    d => { d.run.claims[repairId].recommendation.amount++; },
    d => { delete d.first.claims[repairId]; },
  ]) {
    const copy = structuredClone(data);
    change(copy);
    assert.equal(sensorStory(copy, scores(copy)), null);
  }
});

test('each editable field invalidates the archived read, even with the same payout', () => {
  const original = caseInput({ claim: repairId }, data);
  const check = patch => evaluateClaim(data, repairId, { ...original, ...patch }, DEFAULT_LIMIT);
  for (const patch of [
    { text: original.text + ' ' }, { lossDate: '2026-11-30' }, { reportedDate: '2026-12-02' },
    { policy: data.policies.find(p => p.id === 'P-A-3103') }, { estimateTotal: original.estimateTotal + 1 },
  ]) {
    const result = check(patch);
    assert.equal(result.secondRead, null);
    assert.equal(result.routed.action, 'adjuster');
    assert.ok(result.routed.failed.some(c => c.id === 'second'));
  }
  assert.equal(check({}).routed.action, 'act');
  assert.equal(evaluateClaim(data, 'own', original, DEFAULT_LIMIT).routed.action, 'adjuster');
  assert.equal(check({ text: '  ' }), null);
});

test('payment requests move at the limit, while the injection and document request keep their lanes', () => {
  const count = limit => data.claims.filter(({ id }) =>
    evaluateClaim(data, id, caseInput({ claim: id }, data), limit).routed.action === 'act').map(c => c.id);
  assert.deepEqual(count(0), ['CLM-1011']);
  assert.deepEqual(count(2440), [repairId, 'CLM-1011']);
  assert.deepEqual(count(DEFAULT_LIMIT), ['CLM-1001', repairId, 'CLM-1006', 'CLM-1011']);
  assert.deepEqual(count(10000), ['CLM-1001', repairId, 'CLM-1005', 'CLM-1006', 'CLM-1011']);
});

test('absent flags, zero payments and absent test outputs cannot pass', () => {
  const input = caseInput({ claim: repairId }, data);
  const ctx = { claim: data.claims.find(c => c.id === repairId), policy: input.policy, estimate: data.estimates[repairId], wording: data.wording };
  const rec = input.secondRead;
  assert.equal(route({ ...ctx, rec: { ...rec, flags: undefined } }, DEFAULT_LIMIT).action, 'adjuster');
  assert.equal(route({ ...ctx, estimate: { lines: [['Repair', 1]] }, rec: { ...rec, amount: 0 } }, DEFAULT_LIMIT).action, 'adjuster');
  const broken = { triage: () => ({ rec: { decision: 'deny' }, routed: { action: 'adjuster' } }) };
  const [r] = runCases(broken, data, [{ claim: 'CLM-1002', expect: { lane: 'adjuster', decision: 'deny', amount: null } }]);
  assert.deepEqual(r.wrong, ['amount']);
});
