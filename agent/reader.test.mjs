// The keyword reader plus the guardrail, run on every case the page shows, then once per planted bug.
// A planted bug must make at least one case fail, or the tests have a gap.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import * as engine from '../site/reader.js';
import { CASES, runCases } from '../site/cases.js';
import { MUTANTS, mutate } from '../site/mutants.js';

const site = new URL('../site/', import.meta.url);
const load = (f) => JSON.parse(readFileSync(new URL(`data/${f}`, site), 'utf8'));
const data = { claims: load('claims.json'), policies: load('policies.json'), estimates: load('estimates.json'), wording: load('wording.json'), run: load('run.json') };
const sources = { 'rules.js': readFileSync(new URL('rules.js', site), 'utf8'), 'reader.js': readFileSync(new URL('reader.js', site), 'utf8') };

test('every case passes on the real code', () => {
  for (const r of runCases(engine, data)) assert.ok(r.ok, `${r.case.id}: expected ${JSON.stringify(r.case.expect)}, got ${JSON.stringify(r.got)}`);
});

test('the reader and the guardrail agree with the answer key routes on all 12 claims', () => {
  const key = load('answer_key.json').claims;
  for (const r of runCases(engine, data, CASES.filter((c) => c.id === c.claim))) assert.equal(r.got.lane, key[r.case.claim].route, r.case.id);
});

test('typed text never pays alone, and contradictory timing requires a question', () => {
  const pay = { id: 'typed', text: 'A sudden accidental escape of water from the supply line damaged my kitchen.', policy: 'P-H-2201', estimate: 4180, loss: '2026-11-28', reported: '2026-11-29', expect: { lane: 'adjuster', decision: 'pay', amount: 3180 } };
  assert.ok(runCases(engine, data, [pay])[0].ok);
  const c = { id: 'edit', text: 'The supply line burst, but the plumber says it has been leaking for months.', policy: 'P-H-2201', estimate: 4180, loss: '2026-11-28', reported: '2026-11-29', expect: { lane: 'adjuster', decision: 'refer', amount: null } };
  assert.ok(runCases(engine, data, [c])[0].ok);
});

for (const m of MUTANTS) {
  test(`planted bug is caught: ${m.title}`, async () => {
    const dir = mkdtempSync(join(tmpdir(), 'mutant-'));
    try {
      const mutated = mutate(sources, m);
      writeFileSync(join(dir, 'package.json'), '{"type":"module"}');
      writeFileSync(join(dir, 'rules.js'), mutated['rules.js']);
      writeFileSync(join(dir, 'evidence.js'), readFileSync(new URL('evidence.js', site)));
      writeFileSync(join(dir, 'reader.js'), mutated['reader.js']);
      const bad = await import(pathToFileURL(join(dir, 'reader.js')).href);
      const failed = runCases(bad, data).filter((r) => !r.ok);
      assert.ok(failed.length > 0, `${m.id} survived every case`);
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });
}

test('flooding is damage, not evidence of a particular water source', () => {
  const policy = data.policies.find(p => p.id === 'P-H-2201');
  const read = (text, estimateTotal, selected, lossDate = '2026-12-01') =>
    engine.readClaim({ text, estimateTotal, policy: selected, lossDate, wording: data.wording });
  for (const text of ['A basement flooded during a storm.', 'A storm flooded my basement.', 'Our basement is full of water.', 'The basement flooded near a pipe.', 'Water leaked in after heavy rain.']) {
    for (const selected of [policy, null]) {
      for (const estimate of [null, 4180]) {
        const rec = read(text, estimate, selected);
        assert.equal(rec.decision, 'refer', text);
        assert.match(rec.reason, /Did the water come from/i);
        assert.equal(rec.amount, null);
        assert.equal(rec.coverage, null);
        assert.ok(!rec.cites.some(c => c.section === 'H2.1'));
      }
    }
  }
  const burst = 'A pipe burst and flooded the basement.';
  assert.equal(read(burst, 4180, policy, '').amount, null);
  assert.equal(read(burst, 4180, policy).amount, 3180);
  const full = 'A pipe suddenly and accidentally burst and flooded my basement.';
  assert.equal(read(full, null, policy).decision, 'need_info');
  assert.equal(read(full, 4180, policy).amount, 3180);
});
