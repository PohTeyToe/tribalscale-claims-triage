// Match the whole account, including any second sentence. Only known connectors,
// times and places can sit between an event and its damage. Unmatched words
// (including a denial, another owner or a condition) leave the facts open.
const when = '(?:yesterday(?: morning| afternoon| evening)?|last night|overnight|this morning|in the night|today|during (?:a|the) storm)';
const time = `(?: ${when})?`;
const own = '(?:my|our)';
const room = '(?:kitchen|bathroom|basement|laundry room|living room|bedroom|hall|hallway|garage)';
const building = `(?:house|home|${room}|floors?|flooring|ceiling|walls?|drywall|cabinets?|cupboards?|roof|carpet|hardwood|stairs|baseboards|tiles?)`;
const contents = '(?:sofa|couch|furniture|clothes|laptop|TV|belongings|rug|mattress|books|computer)';
const structure = `(?:hardwood |wooden |wood |laminate )?(?:${room} )?${building}(?: in (?:my|our|the) ${room})?`;
const home = `(?:my|our|the) (?:${structure}(?: and (?:(?:my|our|the) )?${structure})?|(?<contents>${contents}))`;
const fixture = '(?:a|an|the|my|our) (?:(?:water |supply |water supply |kitchen |bathroom |frozen )?pipe|supply line|washing machine(?: hose)?|washer(?: hose)?|dishwasher(?: hose)?|water heater|plumbing system|heating system|air conditioning system)';
const location = `(?: (?:under|beneath|in|behind) (?:my|our|the) (?:${room}(?: sink)?|sink|dishwasher|washing machine))?`;
const sudden = 'sudden(?: and)? accidental';
const escape = `(?:escape of water|water leak) from ${fixture}`;
const burst = `${fixture}${location} (?:(?:suddenly and accidentally |accidentally |suddenly )?(?:burst|ruptured|split)|suddenly (?:leaked|overflowed))${location}(?: without warning)?`;
const waterLoss = '(?:caused water damage to|flooded|soaked|water-damaged|damaged|ruined|warped|destroyed|soaked through)';
const fire = `(?:a|the) (?:${sudden} |kitchen |stove |house |grease |small )?fire(?: in (?:my|our|the) (?:${room}|house|home|condo))?`;
const burn = '(?:damaged|burned|destroyed|burnt|blackened|scorched|stained|ruined)';
const item = `${own} (?:laptop|phone|computer|TV|bike|bicycle|camera|tablet|tools|unscheduled (?:ring|necklace|bracelet))`;
const residence = '(?:my|our|the) (?:house|home|apartment|garage|condo|shed)';
const premises = `(?:(?:from|inside|out of) ${residence}|from home)`;
const thief = '(?:someone|a thief|a burglar|thieves)';
const theft = `(?:(?:${thief} (?:stole|took) ${item}|${item} (?:was|were) stolen) ${premises}|${thief} broke into ${residence} and stole ${item})`;
const filed = '(?:I|we) (?:have|received|filed) (?:a|the) police report';
const number = '(?:number |#)?[a-z-]*[0-9][a-z0-9-]*';
const report = `(?:${filed}(?: ${number})?(?: for (?:this|that|the) theft)?|(?:the )?police gave (?:me|us) report ${number}|police report ${number})`;

const vehicle = `${own} (?:parked )?(?:car|vehicle|truck|van|SUV)`;
const autoPart = '(?:hood|bumper|windshield|windscreen|fender|trunk|tail light|headlight|grille)';
const part = `(?:(?:rear|front|passenger|driver[’']s) )?(?:${autoPart}|roof|door|window|mirror)`;
const parts = `${part}(?: and ${part})?`;
const car = `(?:${vehicle}(?:[’']s ${parts})?|the ${parts} of ${vehicle}|${own} (?:rear |front )?${autoPart}(?: and ${part})?)`;
const object = '(?:a|the|another) (?:pole|post|wall|fence|tree|truck|car|vehicle|guardrail|garage door|concrete barrier)';
const impact = '(?:dented|damaged|scratched|crushed|cracked|smashed|broke|shattered|scraped|bent)';
const damaged = `(?:,? and ${impact}|,? (?:denting|damaging|scratching|crushing|cracking|smashing|breaking|shattering|scraping|bending))`;
const damage = `(?:${damaged} (?:the ${parts}|${car})|(?:,? and|\\.) (?:the|my|our) ${parts} (?:is|was|were) ${impact})`;
const fall = '(?:tree|tree branch|branch|limb|tree limb|object)';
const other = `(?:(?:the )?hail|(?:a|the) hail ?storm|(?:a|the) falling ${fall})`;
const crash = `(?:accidentally )?(?:hit|struck|backed into|slid into|crashed into|collided with) ${object}`;

const rearEnded = `${vehicle} was (?:rear-ended|hit from behind)(?: at a (?:red light|stop sign))?`;

const patterns = [];
function allow(peril, ...forms) {
  for (const form of forms) {
    patterns.push({ peril, match: new RegExp(`^(?:${when},? )?${form}${time}[.!]?$`, 'i') });
  }
}

allow('water',
  `(?:a|the) ${sudden} ${escape} ${waterLoss} ${home}`,
  `(?:water from )?(?:a|the|my|our) (?:burst|ruptured) (?:water |supply )?(?:pipe|line|hose)${location} ${waterLoss} ${home}`,
  `(?:${burst}|water suddenly (?:escaped|leaked) from ${fixture})${time}(?:,? and (?:(?:the )?(?:escaping )?water )?|\\. (?:the )?(?:escaping )?water )${waterLoss} ${home}`,
  `${burst}${time},? (?:soaking|flooding|damaging|ruining) ${home}`);
allow('sewer', `(?:a|the) ${sudden} sewer backup ${waterLoss} ${home}`);
allow('theft',
  `${filed} for the theft of ${item} ${premises}`,
  `${filed} after ${theft}`,
  `${theft}(?:\\. |,? and )${report}`);
allow('fire',
  `(?:${fire}|smoke from ${fire}|(?:a|the|my|our) (?:pan|stove|oven|dryer|dishwasher) caught fire and) ${burn} ${home}`,
  `(?:a|the) fire broke out in ${own} ${room} and ${burn} ${home}`,
  `${home} (?:was|were) ${burn} by (?:smoke from )?${fire}`);
allow('collision',
  `(?:an accidental|a|the) collision with ${object} ${impact} ${car}`,
  `(?:I|we) ${crash}${damaged} ${car}`,
  `(?:${vehicle} ${crash}|(?:another|a) (?:car|truck|vehicle|driver) (?:hit|rear-ended|sideswiped) ${vehicle}|${rearEnded})${damage}`,
  `${vehicle} (?:suffered|sustained) (?:direct )?accidental damage (?:from|in) (?:a collision with ${object}|a rollover)`);
allow('comprehensive',
  `${other} (?:accidentally )?${impact} ${car}`,
  `${other} (?:left dents (?:all over|on|in)|caused (?:direct )?accidental damage to) ${car}`,
  `${car} (?:suffered|sustained) (?:direct )?accidental damage from ${other}`,
  `${car} (?:was|were) (?:accidentally )?${impact} by ${other}`,
  `(?:a|the) ${fall} (?:fell|came down|landed) on ${vehicle}${damage}`,
  `(?:a|the) ${fall} (?:fell|came down)(?: in the wind)? and ${impact} ${car}`);

// A button can supply a complete fact or explain why a person still has to
// resolve the question. It never supplies a dollar amount or a routing decision.
const water = {
  'Pipe or appliance': { peril: 'water', fact: 'A sudden pipe or appliance leak damaged the home.' },
  'From outside': 'An adjuster needs to check outside water damage. H2.1 concerns water escaping inside the home.',
};
const homeDamage = {
  'Sudden leak damaged my home': water['Pipe or appliance'],
  'Sudden leak damaged my belongings': { peril: 'water', coverage: 'personal_property', fact: 'A sudden pipe or appliance leak damaged my belongings.' },
  'Neither': 'An adjuster needs to confirm the water source and the damage.',
};
const fireDamage = {
  'Fire or smoke damaged my home': { peril: 'fire', fact: 'Fire or its smoke damaged the home.' },
  'Fire or smoke damaged my belongings': { peril: 'fire', coverage: 'personal_property', fact: 'Fire or its smoke damaged my belongings.' },
  'No visible damage': 'An adjuster needs evidence of physical damage.',
};
const carDamage = {
  'Collision': { peril: 'collision', fact: 'A collision damaged my car.' },
  'Hail': { peril: 'comprehensive', fact: 'Hail damaged my car.' },
  'Falling object': { peril: 'comprehensive', fact: 'A falling object damaged my car.' },
  'No damage to my car': 'An adjuster needs evidence of damage to the insured car.',
};
const questions = {
  instruction: ['Did you add this instruction?', {
    'Yes': 'An adjuster must check the claim independently of that instruction.',
    'No': 'An adjuster must check who changed the account.',
  }],
  driver: ['Who was driving, where do they live, and are they listed on the policy?', {
    'Listed driver': 'An adjuster still needs to confirm the driver and the damage.',
    'Unlisted, lives with me': 'An unlisted household driver needs review under A3.1.',
    'Unlisted, lives elsewhere': 'An adjuster needs to check the driver’s permission and the damage.',
  }],
  rental: ['Do you have the rental dates and daily rate?', {
    'Yes': 'An adjuster will compare the rental bill with the repair dates and the limits in A2.1.',
    'Not yet': 'An adjuster needs the rental dates and daily rate.',
  }],
  events: ['Which event damaged your car?', {
    'Only the collision': carDamage.Collision,
    'Only the falling object': carDamage['Falling object'],
    'Both events': 'An adjuster needs to split the estimate between the two events.',
  }],
  vacancy: ['Was the home vacant for more than 30 days before the loss?', {
    'Yes': 'An adjuster must check the vacancy exclusion in H2.4.',
    'No': 'An adjuster still needs to confirm what caused the damage.',
  }],
  gradual: ['Did the same leak continue or recur over weeks or months?', {
    'Yes': 'An adjuster must check the gradual leak exclusion in H2.2.',
    'No': 'An adjuster still needs to confirm the source and extent of damage.',
  }],
  sewer: ['Did sewage back up and damage your property?', {
    'Yes': { peril: 'sewer', fact: 'Sewer backup damaged my property.' },
    'No': 'An adjuster needs to identify the water source.',
  }],
  water: ['Did the water come from a sudden pipe or appliance leak that damaged the home, or from outside?', water],
  leak: ['Did water escape suddenly and accidentally from a pipe or appliance? What did it damage?', homeDamage],
  jewellery: ['Was the item scheduled on the policy?', {
    'Scheduled': 'An adjuster must check the item against the schedule.',
    'Unscheduled': 'An adjuster needs to verify the theft, the police report and the jewellery limit.',
  }],
  theft: ['What was stolen, and was it taken from your home?', {
    'Belongings from home': 'An adjuster must verify the stolen items and police report.',
    'Taken elsewhere': 'An adjuster needs to check the location. H3.1 applies to theft from your premises.',
  }],
  report: ['Is there a police report yet?', {
    'Yes, report number in hand': { peril: 'theft', fact: 'I have the police report number for this theft.' },
    'Not yet': 'An adjuster needs the police report for this theft.',
  }],
  fire: ['Is anything damaged? Was the cause a sudden, accidental fire or its smoke?', fireDamage],
  collision: ['What did the car hit? Was there accidental damage to your car?', {
    'Another vehicle': { peril: 'collision', fact: 'A collision with another vehicle damaged my car.' },
    'An object': { peril: 'collision', fact: 'A collision with an object damaged my car.' },
    'No damage to my car': carDamage['No damage to my car'],
  }],
  auto: ['Was your car damaged by accident? What caused the damage?', carDamage],
  general: ['What happened, and what was damaged?', {
    'A burst pipe damaged my home': water['Pipe or appliance'],
    ...fireDamage,
  }],
  policy: ['Which mock policy applies to this loss?', {
    'Home': 'Check the home policy in Policy, estimate & dates.',
    'Auto': 'Check the auto policy in Policy, estimate & dates.',
  }],
  coverage: ['Does the policy include this coverage?', {
    'Yes': 'An adjuster must check the declarations. This coverage is missing from the selected policy.',
    'No': 'An adjuster must review the missing coverage.',
  }],
};

export function followUp(key, ...clues) {
  const [question, answers] = questions[key];
  return { question, clues: clues.filter(Boolean),
    choices: { ...answers, 'Not sure': 'An adjuster needs to confirm the missing facts.' } };
}

// Ask just for the report only when the account already establishes theft
// from home. A mention of police elsewhere cannot establish either fact.
const pending = '(?:I|we) (?:(?:am |are )?(?:still )?waiting for (?:police to give (?:me|us) |the police to issue )?(?:a|the) (?:police )?report|have (?:no|not filed a) police report)';
const stolen = new RegExp(`^${theft}(?:\\. ${pending})?[.!]?$`, 'i');
const namedSource = new RegExp(`\\b(?:${escape}|${burst}|${fixture} leaked)\\b`, 'i');

export function readEvidence(text, policy, hits) {
  // Only a model named on this policy can stand in for “my car”.
  const models = policy?.vehicle?.toLowerCase().split(' ').slice(1) ?? [];
  const statement = text.trim().replace(/\s+/g, ' ').replace(/\b(my|our) (parked )?([a-z0-9-]+)\b/gi,
    (phrase, who, parked, name) => models.includes(name.toLowerCase()) ? who + ' car' : phrase);
  for (const { peril, match } of patterns) {
    const found = match.exec(statement);
    if (!found) continue;
    let coverage;
    if (found.groups?.contents && peril !== 'sewer') coverage = 'personal_property';
    if (peril === 'theft' && /unscheduled/i.test(statement)) coverage = 'jewellery_theft';
    return { peril, coverage, quote: text.trim().replace(/[.!]$/, '') };
  }

  // Cues select a question. They never establish the cause or ownership.
  const cue = id => hits.find(h => h.rule === id);
  const auto = policy?.type === 'auto' || /\b(?:car|truck|vehicle|van)\b/i.test(text);
  if ((cue('unlisted') && auto) || /\b(?:driver|driving|drove|listed)\b/i.test(text)) {
    return followUp('driver', cue('unlisted'));
  }
  if (/\b(?:rental|renting|rented|loss of use)\b/i.test(text)) return followUp('rental');
  if (cue('collision') && cue('comprehensive')) {
    return followUp(/branch|tree|fell|falling/i.test(cue('comprehensive').text) ? 'events' : 'auto',
      cue('collision'), cue('comprehensive'));
  }
  for (const id of ['vacancy', 'gradual', 'sewer']) if (cue(id)) return followUp(id, cue(id));
  if (cue('water') || cue('flood') || /^leak/i.test(cue('escape')?.text)) {
    if (namedSource.test(statement) && !/\b(?:intact|not|never|no)\b/i.test(statement)) {
      return followUp('leak', cue('water'), cue('escape'));
    }
    return followUp('water', cue('water'), cue('flood'));
  }
  if (cue('theft') && policy?.type === 'home') {
    if (cue('jewellery')) return followUp('jewellery', cue('jewellery'));
    if (stolen.test(statement)) return { ...followUp('report', cue('theft'), cue('police')), documents: !cue('police') };
    return followUp('theft', cue('theft'));
  }
  if (cue('fire') && !auto) return followUp('fire', cue('fire'));
  if (cue('collision')) return followUp('collision', cue('collision'));
  return auto ? followUp('auto', cue('comprehensive')) : followUp('general');
}
