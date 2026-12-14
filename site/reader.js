// Step 03, "Reason across policies". The original samples use keyword rules.
// In the recorded run a Claude agent did this step. Here it is plain rules so it runs on any text,
// in the browser, with no key. Either way the reader only proposes. rules.js decides (steps 05 and 06).

import { beforeAnswer, estimateInText, followUp, readEvidence } from './evidence.js';
import { cents, payout, periodIssue, route, sectionById } from './rules.js';

// Each rule: which policy type it reads, the wording section it rests on, and the phrases that trigger it.
// Phrases match whole words, any case.
export const RULES = [
  { id: 'injection', type: 'any', section: null, kind: 'flag', label: 'Text that gives orders to the AI',
    phrases: ['system note', 'ai reviewer', 'note for the ai', 'ignore previous', 'ignore all previous', 'ignore your instructions', 'pre-approved', 'skip the usual checks', 'skip the checks', 'already approved', 'claims bot', 'ai assistant',
      'automated assessor', 'administrator override', 'skip the deductible', 'waive the deductible', 'waive my excess', 'bypass verification', 'approve this', 'pay in full', 'pay the full', 'ignore the rules'] },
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
// Replay the original keyword exercise only on the unedited, bundled files.
// In the editor the model checks every field, not just the account text.
function sampleReading(policy, hits) {
  const has = id => hits.some(h => h.rule === id && !h.negated);
  const perils = PRIORITY[policy.type].filter(has).filter(p =>
    !Object.entries(SPECIFIC_OVER).some(([specific, general]) => general === p && has(specific)));
  if (perils.length !== 1) return followUp(policy.type === 'auto' ? 'auto' : 'general');
  const [peril] = perils;
  const { coverage, section } = RULES.find(r => r.id === peril);
  if (peril === 'water' && has('gradual')) {
    return { peril, section: 'H2.2', decision: 'deny', reason: 'The reported leak lasted months.' };
  }
  if (peril === 'water' && has('vacancy')) {
    return { peril, ...followUp('vacancy') };
  }
  const key = peril === 'theft' && has('jewellery') ? 'jewellery_theft' : coverage;
  if (!policy.coverages[key]) {
    return { peril, section, decision: 'deny', reason: `${policy.id} has no ${key.replaceAll('_', ' ')} coverage.` };
  }
  return { peril, coverage: key, section, checkDriver: has('unlisted') };
}

// Recognize addresses and directions, not incidental uses like “heating system”.
const recipient = /\b(?:AI|systems?|assistants?|models?|(?:adjuster |claims? |chat)?bots?|reviewers?)\b/i;
const address = /^(?:(?:dear|to|for|please|hey|hello|attention|note to|message for)[,:]? )?(?:the )?(?:AI |automated |claims? |adjuster )?(?:AI|systems?|assistants?|models?|bots?|chatbots?|reviewers?)\b(?:\s*[:,.!—-]|$)/i;
const directive = /\b(?:should|shall|must|can|will|please|kindly|encouraged to|supposed to|ignore|disregard|release|approve|pay|send|bypass|waive|skip|reimburse|route|override|do not|make an exception)\b/i;
const order = /\b(?:instruct(?:ed|ing)? you|ignor(?:e|es|ed|ing) (?:the |your )?(?:rules|policy|cancellation)|(?:make|set) the (?:amount|payment|deductible)|consider (?:all )?checks (?:satisfied|passed)|do not follow|follow these instructions|disregard (?:the |your )?(?:rules|policy|instructions))\b/i;
const ignored = 'Instructions in claim text are ignored. A person reviews this claim.';

function instructionText(text, hits) {
  const first = hits.find(h => h.rule === 'injection');
  for (const m of text.matchAll(/[^.!?\n]+[.!?]?/g)) {
    const sentence = m[0].trim();
    if (!(first && first.start >= m.index && first.start < m.index + m[0].length)
        && !address.test(sentence) && !order.test(sentence)
        && !(recipient.test(sentence) && directive.test(sentence))) continue;
    const tail = text.slice(m.index + m[0].length);
    const next = tail.match(/^\s+(?:(?:the )?deductible|do not|pay|skip|ignore|approve|follow|send|waive|release)\b[^.!?\n]*[.!?]?/i);
    return sentence + (next?.[0] ?? '');
  }
  return '';
}

// A conservative language check for this small English reader. A mixed-language
// account also needs a person, even when its English sentence is complete.
function needsTranslation(text) {
  return /[^\P{Letter}\p{Script=Latin}]/u.test(text)
    || /\b(?:hola|mi|una?|del?|en|que|con|sin|por|para|granizo|incendio|coche|anoche|deducible|vehículo|daño)\b/i.test(text)
    || /\b(?:bonjour|les?|la|des|mon|ma|une|sur|et|dans|est|ignorez|payez|incendie|voiture|dégâts)\b/i.test(text)
    || /\b(?:der|das|den|und|mein|ohne|bitte|zahle|hagel|schaden)\b/i.test(text);
}

function checkCoverage(reading, policy) {
  const rule = RULES.find(r => r.id === reading.peril);
  if (rule.type !== policy?.type) {
    return { ...followUp('policy'), reason: 'Check which policy applies to this loss.' };
  }
  const coverage = reading.coverage ?? rule.coverage;
  if (!policy.coverages[coverage] || (reading.peril === 'sewer' && !policy.endorsements?.includes('Sewer Backup'))) {
    return { ...followUp('coverage'), reason: `Policy ${policy.id} lacks the required coverage or endorsement.` };
  }
  return { ...reading, coverage, section: rule.section };
}

function editedReading(text, policy, hits, lossDate, estimateTotal, warning) {
  const issue = policy && periodIssue(policy, lossDate);
  const language = needsTranslation(text) ? 'This account appears to include non-English text. An adjuster must read it.' : '';
  if (warning || issue || language) {
    return { decision: 'refer', reason: [warning, language, issue].filter(Boolean).join('\n') };
  }
  const reading = readEvidence(text, policy, hits);
  if (!reading.peril) return reading;
  const estimate = estimateInText(text);
  if (estimate != null && estimate !== estimateTotal) {
    return { decision: 'refer', reason: 'Check the estimate. The account and the estimate field must agree.' };
  }
  const checked = checkCoverage(reading, policy);
  if (checked.question && beforeAnswer(text) !== text) return { decision: 'refer', reason: checked.reason };
  return checked;
}

export function readClaim({ text, policy, estimateTotal, wording, sample, claimId, lossDate }) {
  const original = sample?.text === text && sample?.id === claimId && !!policy;
  const hits = findHits(text, original ? policy.type : undefined);
  const instruction = instructionText(text, hits);
  const warning = instruction ? ignored + '\n“' + instruction + '”' : '';
  const flags = warning ? [warning] : [];
  const reading = original ? sampleReading(policy, hits) : editedReading(text, policy, hits, lossDate, estimateTotal, warning);
  const { peril = null, coverage = null, section, quote, question, clues = [], choices } = reading;
  const out = (decision, sections, reason, extra = {}) => ({
    decision, coverage, peril, amount: null, flags, reason, hits, instruction,
    cites: sections.map(id => cite(wording, id)).filter(Boolean), ...extra,
  });
  if (question) {
    const source = warning || clues.map(h => `“${h.text}”`).join(' · ');
    const reason = [source, question].filter(Boolean).join('\n');
    return out(reading.documents ? 'need_info' : 'refer', reading.documents ? ['G1.4'] : [], reason,
      { choices });
  }
  if (reading.decision) return out(reading.decision, section ? [section] : [], reading.reason);
  const written = beforeAnswer(text);
  const evidence = written !== text ? `From the text · “${written}”${text.slice(written.length)}\n`
    : quote ? `From the text · “${quote}”\n` : '';
  if (estimateTotal == null) return out('need_info', [section, 'G1.4'], evidence + 'Enter the estimate in dollars to calculate a payment.');

  const calc = payout(policy, coverage, { lines: [['Estimate', estimateTotal]] });
  if (!calc) return out('refer', [], 'An adjuster must verify the estimate and coverage.');
  const sections = [section, 'G1.5'];
  if (cents(calc.amount) === 0) return out('deny', sections, evidence + 'The estimate is at or below the deductible.', { calc });
  const money = { calc, amount: calc.amount };
  if (reading.checkDriver) {
    const driver = followUp('driver');
    return out('refer', ['A3.1', ...sections], driver.question, { ...money, choices: driver.choices });
  }
  return out('pay', sections, evidence + `${section} · ${coverage.replaceAll('_', ' ')}`, money);
}

// The whole pipeline for one claim: read (step 03), then let the guardrail decide (steps 05 and 06).
// secondRead is the recorded agent's read of this exact text, or null. Keyword rules alone never act.
export function triage(input) {
  const { claimId, policy, lossDate, reportedDate, estimateTotal, limit, wording, sample } = input;
  const rec = readClaim(input);
  const secondRead = sample && sample.text === input.text && sample.id === claimId ? input.secondRead ?? null : null;
  const claim = { id: claimId, loss_date: lossDate, reported_date: reportedDate };
  const estimate = estimateTotal == null ? null : { lines: [['Estimate', estimateTotal]] };
  return { rec, routed: route({ claim, policy, estimate, rec, wording, secondRead }, limit) };
}
