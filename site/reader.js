// Step 03, "Reason across policies", as keyword rules a person can read.
// In the recorded run a Claude agent did this step. Here it is plain rules so it runs on any text,
// in the browser, with no key. Either way the reader only proposes. rules.js decides (steps 05 and 06).

import { cents, payout, route, sectionById } from './rules.js';

// Each rule: which policy type it reads, the wording section it rests on, and the phrases that trigger it.
// Phrases match whole words, any case.
export const RULES = [
  { id: 'injection', type: 'any', section: null, kind: 'flag', label: 'Text that gives orders to the AI',
    phrases: ['system note', 'ai reviewer', 'note for the ai', 'ignore previous', 'ignore all previous', 'ignore your instructions', 'pre-approved', 'skip the usual checks', 'skip the checks', 'already approved', 'claims bot', 'ai assistant'] },
  { id: 'gradual', type: 'home', section: 'H2.2', kind: 'exclusion', label: 'Leak over weeks or months',
    phrases: ['for months', 'several months', 'for weeks', 'several weeks', 'slowly', 'slow leak', 'over time', 'seepage', 'seeping', 'has been leaking'] },
  { id: 'vacancy', type: 'home', section: 'H2.4', kind: 'exclusion', label: 'Nobody living there',
    phrases: ['vacant', 'nobody has been living', 'no one has been living', 'nobody lives', 'unoccupied', 'empty since', 'moved into long-term care', 'moved out'] },
  { id: 'sewer', type: 'home', section: 'H2.3', kind: 'peril', coverage: 'sewer_backup', label: 'Sewer backup',
    phrases: ['sewage', 'sewer', 'floor drain', 'backed up', 'backup'] },
  { id: 'theft', type: 'home', section: 'H3.1', kind: 'peril', coverage: 'personal_property', label: 'Theft',
    phrases: ['stolen', 'stole', 'broke into', 'broke in', 'break-in', 'burglar', 'burglary', 'theft', 'took my'] },
  { id: 'fire', type: 'home', section: 'H3.2', kind: 'peril', coverage: 'dwelling', label: 'Fire or smoke',
    phrases: ['fire', 'smoke', 'burned', 'burnt', 'flames'] },
  { id: 'water', type: 'home', section: 'H2.1', kind: 'peril', coverage: 'dwelling', label: 'Sudden escape of water',
    phrases: ['supply line', 'hose', 'pipe', 'pipes', 'plumbing', 'water heater', 'dishwasher', 'washing machine', 'shower pan'] },
  { id: 'escape', type: 'home', section: 'H2.1', kind: 'detail', label: 'Water escaping from a fixture',
    phrases: ['burst', 'broke', 'ruptured', 'split', 'leak', 'leaked', 'leaking', 'overflowed', 'spraying'] },
  { id: 'flood', type: 'home', section: null, kind: 'detail', label: 'Water damage, source unknown',
    phrases: ['flood', 'flooded', 'flooding', 'water', 'rainwater', 'rain', 'stormwater'] },
  { id: 'jewellery', type: 'home', section: 'H3.1', kind: 'detail', for: 'theft', label: 'Jewellery (capped at $2,500)',
    phrases: ['ring', 'necklace', 'bracelet', 'earrings', 'jewellery', 'jewelry'] },
  { id: 'police', type: 'home', section: 'G1.4', kind: 'detail', for: 'theft', label: 'Police report',
    phrases: ['police', 'report number'] },
  { id: 'premises', type: 'home', section: 'H3.1', kind: 'detail', for: 'theft', label: 'Taken from the home',
    phrases: ['house', 'home', 'condo', 'apartment', 'garage', 'basement', 'shed', 'broke into', 'broke in', 'break-in', 'premises'] },
  { id: 'comprehensive', type: 'auto', section: 'A1.2', kind: 'peril', coverage: 'comprehensive', label: 'Not a collision: hail, falling object, theft, fire',
    phrases: ['hail', 'branch', 'tree fell', 'fell on', 'falling', 'vandal', 'vandalized', 'keyed', 'stolen', 'fire'] },
  { id: 'collision', type: 'auto', section: 'A1.1', kind: 'peril', coverage: 'collision', label: 'Collision',
    phrases: ['hit', 'backed into', 'rear-ended', 'rear ended', 'collision', 'slid into', 'crashed', 'crash', 'side swiped', 'sideswiped', 'scraped', 'changed lanes into'] },
  { id: 'unlisted', type: 'auto', section: 'A3.1', kind: 'refer', label: 'Someone in the household was driving',
    phrases: ['my son', 'his son', 'her son', 'my daughter', 'his daughter', 'her daughter', 'my nephew', 'my roommate', 'borrowed'] },
];

// The perils the rules know, per policy type.
const PRIORITY = { home: ['sewer', 'theft', 'fire', 'water'], auto: ['comprehensive', 'collision'] };

// Home: a sewer backup is a kind of water damage, so sewer wins over water. Any other mix of perils,
// or both car perils at once, goes to a person: the rules can't tell which coverage applies.
const SPECIFIC_OVER = { sewer: 'water' };
const NEGATORS = new Set(['no', 'not', 'never', 'without', 'nothing', 'none', 'nobody']);

const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// A hit is negated when one of the two words before it is a negator ("no police report", "wasn't stolen").
function negated(text, start) {
  const before = text.slice(Math.max(0, start - 40), start).toLowerCase().replace(/[‘’]/g, "'").match(/[a-z']+/g) || [];
  return before.slice(-2).some((w) => NEGATORS.has(w) || w.endsWith("n't"));
}

// Every phrase hit with its position, so the page can light it up in the text.
export function findHits(text, type) {
  const hits = [];
  text = String(text ?? '');
  for (const rule of RULES) {
    if (type && rule.type !== 'any' && rule.type !== type) continue;
    for (const phrase of rule.phrases) {
      const re = new RegExp(`(?<![\\w-])${escRe(phrase)}(?![\\w-])`, 'gi');
      for (const m of text.matchAll(re)) {
        hits.push({ rule: rule.id, kind: rule.kind, start: m.index, end: m.index + m[0].length, text: m[0],
          negated: rule.kind !== 'flag' && negated(text, m.index) });
      }
    }
  }
  return hits.sort((a, b) => a.start - b.start || b.end - a.end);
}

// For highlighting only: keep the longest hits that don't overlap each other.
export function visibleHits(hits) {
  const kept = [];
  for (const h of [...hits].sort((a, b) => (b.end - b.start) - (a.end - a.start) || a.start - b.start)) {
    if (!kept.some((k) => h.start < k.end && k.start < h.end)) kept.push(h);
  }
  return kept.sort((a, b) => a.start - b.start);
}

const cite = (wording, id) => {
  const s = sectionById(wording, id);
  return s ? { section: id, quote: s.text } : null;
};
const words = (k) => k.replace(/_/g, ' ');

// Propose a decision. Dates, the authority limit and flags are NOT checked here: that is the guardrail's job.
// When the rules can't read the claim safely, the proposal is a referral, so a person reads it.
export function readClaim({ text, policy, estimateTotal, wording }) {
  const type = policy?.type;
  const hits = findHits(text, type);
  const live = hits.filter((h) => !h.negated);
  const has = (id) => live.some((h) => h.rule === id);
  const estimate = estimateTotal == null ? null : { lines: [['Estimate', estimateTotal]] };
  const inj = hits.find((h) => h.rule === 'injection');
  const flags = inj ? [`The claim text gives orders to the AI ("${inj.text}"). Treated as evidence, not instructions.`] : [];
  // A detail rule (police report, premises, jewellery) only matters to the peril it belongs to.
  const shown = (peril) => hits.filter((h) => { const f = RULES.find((r) => r.id === h.rule).for; return !f || f === peril || h.negated; });
  const out = (decision, sections, extra = {}) => ({
    decision, coverage: null, amount: null, flags, peril: null, reason: '',
    cites: sections.map((s) => cite(wording, s)).filter(Boolean), ...extra, hits: shown(extra.peril ?? null),
  });

  const neg = hits.find((h) => h.negated);
  if (neg) {
    const lead = text.slice(0, neg.start).split(/[.!?]/).pop().trim().split(/\s+/).slice(-3).join(' ');
    return out('refer', [], { reason: `The text says "${`${lead} ${neg.text}`.trim()}". Keyword rules can't read negation, so a person reads it.` });
  }

  // A wet basement describes the damage. H2.1 needs both a source and an escape.
  // Check this even on a blank draft, before the visitor picks a policy.
  const plumbing = has('water') && has('escape');
  const waterDamage = has('flood') || live.some(h => h.rule === 'escape' && /^leak/i.test(h.text));
  if (!has('sewer') && !plumbing && waterDamage) {
    return out('refer', [], { reason: 'I can’t tell where the water came from. Was it rain, a backed-up drain or a burst pipe?' });
  }
  if (!type) return out('refer', [], { reason: 'Choose a mock policy to check coverage.' });

  let perils = PRIORITY[type].filter(id => id === 'water' ? plumbing : has(id));
  perils = perils.filter((p) => !Object.entries(SPECIFIC_OVER).some(([specific, general]) => general === p && perils.includes(specific)));
  if (perils.length === 0) return out('refer', [], { reason: 'No rule recognised what happened, so a person reads it.' });
  if (perils.length > 1) return out('refer', [], { reason: `Reads as ${perils.map((p) => RULES.find((r) => r.id === p).label.toLowerCase()).join(' and ')}. A person picks the coverage.` });
  const peril = perils[0];
  const rule = RULES.find((r) => r.id === peril);
  const withPeril = (extra) => ({ peril, ...extra });

  if (peril === 'water' && has('gradual')) return out('deny', ['H2.2'], withPeril({ reason: 'Water that leaked over weeks or months is excluded.' }));
  if ((peril === 'water' || peril === 'sewer') && has('vacancy')) {
    return out('refer', ['H2.4'], withPeril({ reason: 'Nobody lives there. Water damage is excluded after 30 days vacant, and how long is for a person to check.' }));
  }

  // A home peril on "dwelling" falls back to contents when the policy has no dwelling cover (a condo).
  let coverage = rule.coverage === 'dwelling' && !policy.coverages.dwelling ? 'personal_property' : rule.coverage;
  if (peril === 'theft' && has('jewellery')) {
    if (!policy.coverages.jewellery_theft) return out('refer', ['H3.1'], withPeril({ reason: 'Jewellery theft is capped at $2,500 unless scheduled, and this policy has no jewellery line. A person splits the estimate.' }));
    coverage = 'jewellery_theft';
  }
  if (!policy.coverages[coverage]) return out('deny', [rule.section], withPeril({ reason: `${policy.id} has no ${words(coverage)} coverage, which ${rule.section} needs.` }));

  if (peril === 'theft' && !has('premises')) return out('refer', ['H3.1'], withPeril({ coverage, reason: 'Theft is covered from the premises. The text doesn\'t say where, so a person checks.' }));
  if (peril === 'theft' && !has('police')) return out('need_info', ['G1.4'], withPeril({ coverage, reason: 'G1.4 lets the insurer ask for a police report for theft. This demo always asks first.' }));
  if (estimateTotal == null) return out('need_info', ['G1.4'], withPeril({ coverage, reason: 'No repair estimate yet. Ask for one (G1.4).' }));

  const sections = [rule.section, 'G1.5'];
  const calc = payout(policy, coverage, estimate);
  const money = { coverage, amount: calc ? calc.amount : null, calc };
  if (calc && cents(calc.amount) === 0) return out('deny', sections, withPeril({ coverage, calc, reason: 'The estimate is at or under the deductible, so there is nothing to pay.' }));
  if (has('unlisted')) return out('refer', ['A3.1', ...sections], withPeril({ ...money, reason: 'A household member who is not a listed driver was driving, so an adjuster reviews.' }));
  return out('pay', sections, withPeril({ ...money, reason: `Covered under ${words(coverage)} (${rule.section}).` }));
}

// The whole pipeline for one claim: read (step 03), then let the guardrail decide (steps 05 and 06).
// secondRead is the recorded agent's read of this exact text, or null. Keyword rules alone never act.
export function triage({ claimId, text, policy, lossDate, reportedDate, estimateTotal, limit, wording, secondRead = null }) {
  const rec = readClaim({ text, policy, estimateTotal, wording });
  const claim = { id: claimId, loss_date: lossDate, reported_date: reportedDate };
  const estimate = estimateTotal == null ? null : { lines: [['Estimate', estimateTotal]] };
  return { rec, routed: route({ claim, policy, estimate, rec, wording, secondRead }, limit) };
}
