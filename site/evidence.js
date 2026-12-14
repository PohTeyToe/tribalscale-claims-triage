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
const burst = `${fixture}${location} (?:(?:suddenly and accidentally |accidentally |suddenly )?(?:burst|ruptured|split)|suddenly (?:leaked|overflowed)|overflowed without warning)${location}(?: without warning)?`;
const waterLoss = '(?:caused water damage to|flooded|soaked|water-damaged|damaged|ruined|warped|destroyed|soaked through)';
const fire = `(?:a|the) (?:${sudden} |kitchen |stove |house |grease |small )?fire(?: in (?:my|our|the) (?:${room}|house|home|condo))?`;
const burn = '(?:damaged|burned|destroyed|burnt|blackened|scorched|stained|ruined)';
const item = `${own} (?:laptop|phone|computer|TV|bike|bicycle|camera|tablet|tools|unscheduled (?:ring|necklace|bracelet))`;
const residence = '(?:my|our|the) (?:locked )?(?:house|home|apartment|garage|condo|shed)';
const premises = `(?:(?:from|inside|out of) ${residence}|from home)`;
const thief = '(?:someone|a thief|a burglar|thieves)';
const theft = `(?:(?:${thief} (?:stole|took) ${item}|${item} (?:was|were) stolen) ${premises}|${thief} broke into ${residence} and stole ${item})`;
const filed = '(?:I|we) (?:have|received|filed|attached) (?:a|the) police report';
const number = '(?:number |#)?[a-z-]*[0-9][a-z0-9-]*';
const report = `(?:(?:I|we) have the police report number for this theft|${filed}(?: ${number})?(?: for (?:this|that|the) theft)?|(?:the )?police gave (?:me|us) report ${number}|police report ${number})`;

const vehicle = `${own} (?:parked )?(?:car|vehicle|truck|van|SUV)`;
const autoPart = '(?:hood|bumper|windshield|windscreen|fender|trunk|tail light|headlight|grille)';
const part = `(?:(?:rear|front|passenger|driver[’']s) )?(?:${autoPart}|roof|door|window|mirror)`;
const parts = `${part}(?: and ${part})?`;
const car = `(?:${vehicle}(?:[’']s ${parts})?|the ${parts} of ${vehicle}|${own} (?:rear |front )?${autoPart}(?: and ${part})?)`;
const object = '(?:a|the|another) (?:pole|post|wall|fence|tree|truck|car|vehicle|guardrail|garage door|concrete barrier)';
const impact = '(?:dented|damaged|scratched|crushed|cracked|smashed|broke|shattered|scraped|bent)';
const damaged = `(?:,? and ${impact}|,? (?:denting|damaging|scratching|crushing|cracking|smashing|breaking|shattering|scraping|bending))`;
const damage = `(?:${damaged} (?:(?:the|its) ${parts}|${car})|(?:,? and|\\.) (?:the|my|our) ${parts} (?:is|was|were) ${impact}(?: and needs replacing)?)`;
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
  `${home} (?:was|were) ${waterLoss} when ${burst}`,
  `(?:a|the) ${sudden} ${escape} ${waterLoss} ${home}`,
  `(?:water from )?(?:a|the|my|our) (?:burst|ruptured) (?:water |supply )?(?:pipe|line|hose)${location} ${waterLoss} ${home}`,
  `(?:${burst}|water suddenly (?:escaped|leaked) from ${fixture})${time}(?:,? and (?:(?:the )?(?:escaping )?water )?|\\. (?:the )?(?:escaping )?water )${waterLoss} ${home}`,
  `${burst}${time},? (?:soaking|flooding|damaging|ruining) ${home}`);
allow('sewer',
  `(?:the|our|my) (?:basement )?floor drain backed up with sewage and ${waterLoss} ${home}`,
  `(?:a|the) ${sudden} sewer backup ${waterLoss} ${home}`);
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
  `(?:a|the) (?:tree )?branch ${impact} ${car} while it was parked(?: outside)?`,
  `hail damage (?:to|on) ${car}`,
  `${car} (?:has|sustained|suffered) hail damage`,
  `${other} (?:accidentally )?${impact} ${car}`,
  `${other} (?:left dents (?:all over|on|in)|caused (?:direct )?accidental damage to) ${car}`,
  `${car} (?:suffered|sustained) (?:direct )?accidental damage from ${other}`,
  `${car} (?:was|were) (?:accidentally )?${impact} by ${other}`,
  `(?:a|the) ${fall} (?:fell|came down|landed) (?:on|onto) ${vehicle}${damage}`,
  `(?:a|the) ${fall} (?:fell|came down|dropped out of a tree)(?: in the wind)? and ${impact} ${car}`);

// The first sentence of a linked pair must itself be an affirmative fragment
// about the same source or object. Neither sentence needs to come from a button.
const suddenLeak = 'a sudden pipe or appliance leak damaged';
allow('water',
  `(?:${burst}${time}\\. )?${suddenLeak} (?:the home|(?<contents>my belongings))`,
  `(?:a|the|my|our) basement flooded(?: during a storm)?\\. ${suddenLeak} the home`);
allow('fire', 'fire or its smoke damaged (?:the home|(?<contents>my belongings))');
allow('collision',
  'a collision(?: with an object)? damaged my car',
  '(?:my|our) car was damaged\\. a collision damaged my car',
  '(?:I|we) (?:accidentally )?(?:hit|struck|backed into) (?:a|the) (?:pole|post|tree|fence|wall|guardrail)\\. a collision with an object damaged my car');
allow('comprehensive', `(?:my|our) car was damaged\\. ${other} damaged my car`);
allow('sewer', '(?:there was water near the floor drain\\. )?sewer backup damaged my property');

// Ask just for the report only when the account already establishes theft
// from home. A mention of police elsewhere cannot establish either fact.
const pending = '(?:I|we) (?:(?:am |are )?(?:still )?waiting for (?:police to give (?:me|us) |the police to issue )?(?:a|the) (?:police )?report|have (?:no|not filed a) police report)';
const proof = new RegExp(`^${report}[.!]?$`, 'i');
const stolen = new RegExp(`^${theft}(?:\\. ${pending})?[.!]?$`, 'i');
const namedSource = new RegExp(`\\b(?:${escape}|${burst}|${fixture} leaked)\\b`, 'i');

function complete(text, policy) {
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

  return null;
}

function question(text, policy, hits) {
  const statement = text.trim();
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

// A choice is only editable prose. It carries no classification or amount.
const homeLeak = 'A sudden pipe or appliance leak damaged the home.';
const contentsLeak = 'A sudden pipe or appliance leak damaged my belongings.';
const outside = 'The water came from outside.';
const fireDamage = {
  'Fire or smoke damaged my home': 'Fire or its smoke damaged the home.',
  'Fire or smoke damaged my belongings': 'Fire or its smoke damaged my belongings.',
  'No visible damage': 'I see no damage.',
};
const carDamage = {
  'Collision': 'A collision damaged my car.',
  'Hail': 'Hail damaged my car.',
  'Falling object': 'A falling object damaged my car.',
  'No damage to my car': 'My car was not damaged.',
};
const questions = {
  driver: ['Who was driving, where do they live, and are they listed on the policy?', {
    'Listed driver': 'The driver is listed on the policy.',
    'Unlisted, lives with me': 'The driver is unlisted and lives with me.',
    'Unlisted, lives elsewhere': 'The driver is unlisted and lives elsewhere.',
  }],
  rental: ['Do you have the rental dates and daily rate?', {
    'Yes': 'I have the rental dates and daily rate.',
    'Not yet': 'I still need the rental details.',
  }],
  events: ['Which event damaged your car?', {
    'Only the collision': carDamage.Collision,
    'Only the falling object': carDamage['Falling object'],
    'Both events': 'Both events damaged my car.',
  }],
  vacancy: ['Was the home vacant for more than 30 days before the loss?', {
    'Yes': 'The home was vacant for over 30 days.',
    'No': 'The home was not vacant for over 30 days.',
  }],
  gradual: ['Did the same leak continue or recur over weeks or months?', {
    'Yes': 'The same leak lasted weeks or months.',
    'No': 'The leak did not last weeks or months.',
  }],
  sewer: ['Did sewage back up and damage your property?', {
    'Yes': 'Sewer backup damaged my property.', 'No': 'There was no sewer damage.',
  }],
  water: ['Did the water come from a sudden pipe or appliance leak that damaged the home, or from outside?', {
    'Pipe or appliance': homeLeak, 'From outside': outside,
  }],
  leak: ['Did water escape suddenly and accidentally from a pipe or appliance? What did it damage?', {
    'Sudden leak damaged my home': homeLeak, 'Sudden leak damaged my belongings': contentsLeak,
    'Neither': 'Neither the home nor my belongings were damaged by this leak.',
  }],
  jewellery: ['Was the item scheduled on the policy?', {
    'Scheduled': 'This item was scheduled.', 'Unscheduled': 'This item was unscheduled.',
  }],
  theft: ['What was stolen, and was it taken from your home?', {
    'Belongings from home': 'My belongings were stolen from home.', 'Taken elsewhere': 'The theft happened elsewhere.',
  }],
  report: ['Is there a police report yet?', {
    'Yes, report number in hand': 'I have the police report number for this theft.',
    'Not yet': 'I do not have a police report yet.',
  }],
  fire: ['Is anything damaged? Was the cause a sudden, accidental fire or its smoke?', fireDamage],
  collision: ['What did the car hit? Was there accidental damage to your car?', {
    'Another vehicle': 'A collision with another vehicle damaged my car.',
    'An object': 'A collision with an object damaged my car.',
    'No damage to my car': carDamage['No damage to my car'],
  }],
  auto: ['Was your car damaged by accident? What caused the damage?', carDamage],
  general: ['What happened, and what was damaged?', {
    'A burst pipe damaged my home': 'A burst pipe damaged my home.', ...fireDamage,
  }],
  policy: ['Which mock policy applies to this loss?', {
    'Home': 'This is a home claim.', 'Auto': 'This is an auto claim.',
  }],
  coverage: ['Does the policy include this coverage?', {
    'Yes': 'I believe my policy includes this coverage.', 'No': 'My policy does not include this coverage.',
  }],
};

export function followUp(key, ...clues) {
  const [question, answers] = questions[key];
  return { question, clues: clues.filter(Boolean), choices: { ...answers, 'Not sure': 'I am not sure.' } };
}

const answerMarker = '\nYour answer · ';
export const addAnswer = (text, sentence) => text + answerMarker + sentence;
export const beforeAnswer = text => text.split(answerMarker)[0];

// Parse only an explicit price, never a bare number such as a report ID.
// The editor and the reader use the same extraction and compare both values.
const price = /(?:^|[,;] ?|[ \t]|(?<=\n))(?:(?:the|my) )?(?:repair )?estimate(?: is| of|:)?\s*\$?((?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d{1,2})?)(?: dollars)?(?:[.!](?=\s|$)|(?=\s*(?:\n|$)))/gi;
export function estimateInText(text) {
  const matches = [...text.matchAll(price)];
  if (!matches.length) return null;
  const amounts = new Set(matches.map(m => Number(m[1].replaceAll(',', ''))));
  return amounts.size === 1 ? [...amounts][0] : NaN;
}

const neutral = /^(?:I need to report a loss|I (?:have|attached) (?:the )?(?:photos|pictures|estimate)|(?:photos|estimate) attached|I am (?:recording|reporting) what happened)[.!]?$/i;
const subject = /^I am (?:recording|reporting) what happened to (?:the|my|our) (home|house|kitchen|car)[.!]?$/i;
const vacant = /^(?:the|our|my) (?:home|house) (?:was|had been|has been) vacant for \d+ (?:consecutive )?days[.!]?$/i;

function explains(loss, part) {
  // H2.4 limits water and vandalism. Vacancy alone does not exclude fire.
  if (loss.peril === 'fire' && vacant.test(part)) return true;
  const target = subject.exec(part)?.[1];
  if (!target) return false;
  if (/^car$/i.test(target)) return ['collision', 'comprehensive'].includes(loss.peril);
  return ['water', 'fire', 'sewer'].includes(loss.peril) && !loss.coverage;
}

function conflict(left, right) {
  const quote = part => '“' + part.replace(/[.!]$/, '') + '”';
  return { decision: 'refer', reason: `Your account says ${quote(left)} and ${quote(right)}. An adjuster decides.` };
}

export function readEvidence(text, policy, hits) {
  const parts = text.replace(price, ' ').replaceAll(answerMarker, '\n').trim()
    .split(/(?<=[.!?])\s+|\n+/).map(s => s.trim()).filter(s => s && !neutral.test(s));
  // Consume adjacent sentences together for linked reports and two-part
  // accounts. All other material must be accounted for by this one loss.
  for (let i = 0; i < parts.length; i++) {
    const separator = /[.!?]$/.test(parts[i]) ? ' ' : '. ';
    const pair = i + 1 < parts.length && complete(parts[i] + separator + parts[i + 1], policy);
    const loss = pair || complete(parts[i], policy);
    if (!loss) continue;
    const material = part => !explains(loss, part);
    const start = parts.slice(0, i).filter(material);
    const end = parts.slice(i + (pair ? 2 : 1)).filter(material);
    if (start.length) return conflict(start.join(' '), loss.quote);
    if (end.length) return conflict(loss.quote, end.join(' '));
    return loss;
  }
  // Even incomplete accounts can contradict a later statement.
  if (parts.length === 2 && parts.some(s => /^(my|our) car was damaged[.!]?$/i.test(s))
      && parts.some(s => /^(my|our) car was not damaged[.!]?$/i.test(s))) {
    return conflict(...parts);
  }
  // A police report must belong to the theft in the same reading.
  if (parts.length > 1 && stolen.test(parts.slice(0, -1).join(' ')) && proof.test(parts.at(-1))) {
    return conflict(parts.slice(0, -1).join(' '), parts.at(-1));
  }
  if (text.includes(answerMarker)) {
    const answer = text.split(answerMarker).at(-1);
    return { decision: 'refer', reason: `Your answer · ${answer}\nAn adjuster needs to confirm the loss.` };
  }
  return question(text, policy, hits);
}
