import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { triage } from '../site/reader.js';
import { DEFAULT_LIMIT } from '../site/cases.js';

const load = file => JSON.parse(readFileSync(new URL('../site/data/' + file + '.json', import.meta.url)));
const policies = load('policies');
const wording = load('wording');
const home = 'P-H-2201', auto = 'P-A-3101';

function read(text, policyId, policy = policies.find(p => p.id === policyId)) {
  const { rec, routed } = triage({ text, policy, estimateTotal: 2000, lossDate: '2026-11-28',
    reportedDate: '2026-11-29', wording, limit: DEFAULT_LIMIT });
  assert.equal(routed.action, 'adjuster', text);
  for (const [, quote] of rec.reason.matchAll(/“([^”]+)”/g)) assert.ok(text.includes(quote), rec.reason);
  return rec;
}

function question(rec, text) {
  assert.equal(rec.amount, null, text);
  assert.equal(rec.coverage, null, text);
  assert.ok(['refer', 'need_info'].includes(rec.decision), text);
  assert.match(rec.reason, /\?$/, text);
  assert.ok(!rec.cites.some(c => /^[AH]/.test(c.section)), text);
}

// Each part is a separate requirement. First prove the intact sentence works on
// the named policy. Never derive expectations from the reader's own patterns.
const examples = [
  ['H2.1', home, 'dwelling', 1000, ['A sudden', 'accidental', 'water leak', 'from a pipe', 'damaged', 'my kitchen']],
  ['H2.3', 'P-H-2203', 'sewer_backup', 1000, ['A sudden', 'accidental', 'sewer backup', 'flooded', 'my basement']],
  ['H3.1', home, 'personal_property', 1000, ['I have a police report for', 'the theft of', 'my laptop', 'from my house']],
  ['H3.1', 'P-H-2204', 'jewellery_theft', 1500, ['I received a police report for', 'the theft of', 'my unscheduled ring', 'from my condo']],
  ['H3.2', home, 'personal_property', 1000, ['Smoke from a sudden', 'accidental', 'fire', 'ruined', 'my couch']],
  ['H3.2', home, 'dwelling', 1000, ['A sudden', 'accidental', 'fire', 'burned', 'my wall']],
  ['A1.1', auto, 'collision', 1500, ['An accidental', 'collision', 'with a post', 'dented', 'my car']],
  ['A1.2', auto, 'comprehensive', 1750, ['Hail', 'caused', 'accidental', 'damage', 'to my car']],
  // General coverage, exclusions, rental periods and driver status always
  // require a human check in the free-text reader, even with all cues present.
  ['H1.1', home, null, null, ['A sudden', 'accidental', 'physical loss', 'to my home']],
  ['H2.2', home, null, null, ['A pipe', 'leaked', 'repeatedly', 'for weeks', 'and damaged my floor']],
  ['H2.4', home, null, null, ['My house', 'was vacant', 'for 40 consecutive days', 'before', 'the flood']],
  ['A2.1', auto, null, null, ['I rented a car', 'while', 'my car was being repaired', 'for five days', 'at $40 a day']],
  ['A3.1', auto, null, null, ['My son', 'who lives with me', 'and is unlisted', 'was driving', 'my car']],
];

function* changeEachPart(parts) {
  for (const [i, part] of parts.entries()) {
    const rest = parts.filter((_, j) => j !== i).join(' ');
    yield rest + '.';
    yield parts.map((word, j) => i === j ? 'not ' + word : word).join(' ') + '.';
    yield rest + '. ' + part + '.';
    yield rest + ', but the other claim mentions ' + part + '.';
  }
}

for (const [section, id, coverage, amount, parts] of examples) {
  test(section + ' ' + parts.join(' ') + ' requires linked evidence', () => {
    const text = parts.join(' ') + '.';
    const rec = read(text, id);
    if (coverage) {
      assert.equal(rec.decision, 'pay');
      assert.equal(rec.coverage, coverage);
      assert.equal(rec.amount, amount);
      assert.ok(rec.cites.some(c => c.section === section));
      const noCover = structuredClone(policies.find(p => p.id === id));
      delete noCover.coverages[coverage];
      question(read(text, id, noCover), text);
    } else question(rec, text);
    for (const variant of changeEachPart(parts)) question(read(variant, id), variant);
  });
}

test('a sewer coverage amount is insufficient without the endorsement', () => {
  const policy = { ...policies.find(p => p.id === 'P-H-2203'), endorsements: [] };
  const text = 'A sudden accidental sewer backup damaged my kitchen.';
  question(read(text, policy.id, policy), text);
});

const regressions = [
  [home, 'The pipe is intact. Rain leaked through the roof and flooded the basement.', /Did the water come from/],
  [auto, 'My friend borrowed my car and hit a post. He lives elsewhere and is listed on the policy.', /Who was driving/],
  [home, 'Someone stole my laptop from my house. I am still waiting for police to give me a report.', /Is there a police report yet/],
  [home, 'There is a smell of smoke in the kitchen. I cannot see any damage.', /Is anything damaged/],
  [auto, 'My car was hit from behind and then a branch fell on it.', /“hit” · “branch”/],
  [home, 'A basement flooded during a storm.', /Did the water come from/],
];
for (const [id, text, reason] of regressions) {
  test(text, () => {
    const rec = read(text, id);
    question(rec, text);
    assert.match(rec.reason, reason);
    assert.doesNotMatch(rec.reason, /hail, falling object|Covered under|household member who/i);
  });
}

test('an incomplete statement prompts for the missing evidence', () => {
  for (const [id, text, questionAbout] of [
    [home, 'A sudden accidental water leak from a pipe.', /What did it damage/],
    [home, 'A water leak from my washing machine soaked my kitchen.', /suddenly and accidentally/],
    [home, 'I received a police report for the theft from my home.', /What was stolen/],
    [home, 'I have a police report for the theft of my laptop.', /taken from your home/],
    [auto, 'I accidentally hit a pole.', /accidental damage to your car/],
  ]) {
    const rec = read(text, id);
    question(rec, text);
    assert.match(rec.reason, questionAbout);
  }
});
