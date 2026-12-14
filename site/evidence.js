// Free text is open-ended. A keyword can prompt a question, never prove coverage.
// Match a complete, affirmative statement with its own subject, cause and loss.
// An extra clause, a negation or a second incident falls outside this grammar.
// Keep the exact matching span so the visitor can inspect the evidence.
const home = '(?:my|our) (?:(?<building>house|home|kitchen|basement|floor|floors|ceiling|wall|walls|drywall|cabinets|roof|carpet)|(?<contents>sofa|couch|furniture|clothes|laptop|TV|belongings))';
const fixture = '(?:a|an|the|my|our) (?:pipe|water pipe|supply line|washing machine|dishwasher|water heater|plumbing system|heating system|air conditioning system)';
const sudden = 'sudden(?: and)? accidental';
const escape = '(?:escape of water|water leak) from ' + fixture;
const waterLoss = '(?:caused water damage to|flooded|soaked|water-damaged)';
const car = '(?:(?:my|our) (?:car|vehicle)(?:[’\']s (?:hood|roof|bumper|door|windshield))?|the (?:hood|roof|bumper|windshield|roof and hood) of (?:my|our) (?:car|vehicle))';
const object = '(?:a|the|another) (?:pole|post|wall|fence|tree|truck|car|vehicle|guardrail|garage door)';
const impact = '(?:dented|damaged|scratched|crushed|cracked|smashed)';
const other = '(?:hail|a hailstorm|a falling (?:tree|branch|object)|vandalism|fire)';
const theft = '(?:my|our) (?:laptop|phone|computer|TV|bike|bicycle|camera|tablet|tools|unscheduled (?:ring|necklace|bracelet)) (?:from|inside) (?:my|our) (?:house|home|apartment|garage|condo|shed)';
const theftProof = '(?:I|we) (?:have|received|filed) (?:a|the) police report';
const patterns = [];
function allow(peril, section, coverage, ...forms) {
  for (const form of forms) {
    patterns.push({ peril, section, coverage, match: new RegExp('^(' + form + ')[.!]?$', 'i') });
  }
}

allow('water', 'H2.1', null,
  `(?:a|the) ${sudden} ${escape} (?:damaged|soaked|flooded) ${home}`,
  `${fixture} (?:suddenly and accidentally|accidentally) (?:burst|ruptured) and ${waterLoss} ${home}`);
allow('sewer', 'H2.3', 'sewer_backup',
  `(?:a|the) ${sudden} sewer backup (?:damaged|flooded|soaked) ${home}`);
allow('theft', 'H3.1', 'personal_property',
  `${theftProof} for the theft of ${theft}`,
  `(?:someone|a thief|a burglar) stole ${theft} and ${theftProof} for (?:this|that|the) theft`);
allow('fire', 'H3.2', null,
  `(?:a|the) ${sudden} fire (?:damaged|burned|destroyed|burnt) ${home}`,
  `smoke from (?:a|the) ${sudden} fire (?:damaged|stained|ruined) ${home}`);
allow('collision', 'A1.1', 'collision',
  `(?:an|the) accidental collision with ${object} ${impact} ${car}`,
  `I accidentally (?:hit|struck|backed into) ${object} and ${impact} ${car}`,
  `${car} (?:suffered|sustained) (?:direct )?accidental damage (?:from|in) (?:a collision with ${object}|a rollover)`);
allow('comprehensive', 'A1.2', 'comprehensive',
  `${other} accidentally ${impact} ${car}`,
  `${other} caused (?:direct )?accidental damage to ${car}`,
  `${car} (?:suffered|sustained) (?:direct )?accidental damage from ${other}`,
  `${car} was accidentally damaged by ${other}`);

// Recognizing part of a statement can narrow a question. It cannot supply
// evidence to any of the coverage forms above.
const namedSource = new RegExp('\\b(?:' + escape + '|' + fixture + ' (?:burst|leaked|ruptured))\\b', 'i');
const itemAndPlace = new RegExp('\\b' + theft + '\\b', 'i');
const waterQuestion = 'Did the water come from a pipe or appliance, or from outside?';
const driverQuestion = 'Who was driving, where do they live, and are they listed on the policy?';

export function readEvidence(text, policy, hits) {
  const statement = text.trim();
  for (const pattern of patterns) {
    const match = pattern.match.exec(statement);
    if (!match) continue;
    const { section, peril } = pattern;
    if (policy?.type !== (section.startsWith('A') ? 'auto' : 'home')) {
      return { question: 'Which mock policy applies to this loss?' };
    }
    let coverage = pattern.coverage ?? (match.groups.building ? 'dwelling' : 'personal_property');
    if (peril === 'theft' && /unscheduled/i.test(statement)) coverage = 'jewellery_theft';
    if (!policy.coverages[coverage] || (peril === 'sewer' && !policy.endorsements?.includes('Sewer Backup'))) {
      return { question: 'Does the policy include this coverage?' };
    }
    return { section, peril, coverage, quote: match[1] };
  }

  // These cues select a follow-up, not an assertion about the incident.
  const cue = id => hits.find(h => h.rule === id);
  const ask = (question, ...ids) => ({ question, clues: ids.map(cue).filter(Boolean) });
  const auto = policy?.type === 'auto' || /\b(?:car|truck|vehicle|van)\b/i.test(text);
  if ((cue('unlisted') && auto) || /\b(?:driver|driving|drove|listed)\b/i.test(text)) {
    return ask(driverQuestion, 'unlisted');
  }
  if (/\b(?:rental|renting|rented|loss of use)\b/i.test(text)) {
    return ask('Which days was your car being repaired, and what did the rental cost per day?');
  }
  if (cue('collision') && cue('comprehensive')) {
    return ask('Which event caused which damage?', 'collision', 'comprehensive');
  }
  if (cue('vacancy')) return ask('Was the home vacant for more than 30 days before the loss?', 'vacancy');
  if (cue('gradual')) return ask('Did the same leak continue or recur over weeks or months?', 'gradual');
  if (cue('sewer')) return ask('Did sewage back up and damage anything? Is sewer backup on the policy?', 'sewer');
  if (cue('water') || cue('flood') || /^leak/i.test(cue('escape')?.text)) {
    if (namedSource.test(statement) && !/\b(?:intact|not|never|no)\b/i.test(statement)) {
      return ask('Did water escape suddenly and accidentally? What did it damage?', 'water', 'escape');
    }
    return ask(waterQuestion, 'water', 'flood');
  }
  if (cue('theft') && policy?.type === 'home') {
    if (cue('jewellery')) return ask('Was the item scheduled on the policy?', 'jewellery');
    if (!cue('premises') || (cue('police') && !itemAndPlace.test(statement))) {
      return ask('What was stolen, and was it taken from your home?', 'theft');
    }
    return { ...ask('Is there a police report yet?', 'theft', 'police'), documents: !cue('police') };
  }
  if (cue('fire') && !auto) {
    return ask('Is anything damaged? Was the cause a sudden, accidental fire or its smoke?', 'fire');
  }
  if (cue('collision')) return ask('What did the car hit? Was there accidental damage to your car?', 'collision');
  if (cue('comprehensive')) return ask('Was your car damaged by accident? What caused the damage?', 'comprehensive');
  return ask('What happened, and what was damaged?');
}
