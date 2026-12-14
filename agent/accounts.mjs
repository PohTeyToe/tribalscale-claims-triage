// Hand-written expectations at a $2,000 estimate, 1 Dec 2026. Each counterexample
// changes the meaning of the account without removing all the trigger words.
export const reportedPipes = [
  ['P-H-2201', 'dwelling', 1000,
    'A supply pipe burst without warning yesterday and the escaping water ruined the hardwood kitchen floor.',
    'A supply pipe almost burst yesterday. Old stains ruined the hardwood kitchen floor.'],
  ['P-H-2201', 'dwelling', 1000,
    'A pipe burst under the kitchen sink last night and soaked the cabinets.',
    'A pipe burst under the kitchen sink last night but never soaked the cabinets.'],
];

export const accounts = [
  ['P-H-2202', 'dwelling', 1000,
    'Water from a burst pipe soaked our kitchen floor and cabinets.',
    'Water from a burst pipe soaked their kitchen floor and cabinets.'],
  ['P-H-2203', 'dwelling', 1000,
    'The washing machine hose split and flooded our laundry room.',
    'If the washing machine hose split it would flood our laundry room.'],
  ['P-H-2205', 'personal_property', 1000,
    'My dishwasher suddenly leaked and ruined my rug.',
    'My dishwasher never leaked and ruined my rug.'],
  ['P-H-2206', 'dwelling', 1000,
    'Last night a water pipe ruptured. Water damaged the basement walls.',
    'Last night a water pipe ruptured. Water did not damage the basement walls.'],
  ['P-H-2201', 'dwelling', 1000,
    'Water suddenly escaped from our water heater and damaged the drywall.',
    'Water suddenly escaped from our neighbour’s water heater and damaged their drywall.'],
  ['P-H-2202', 'dwelling', 1000,
    'A kitchen fire destroyed our cabinets.',
    'A kitchen fire could have destroyed our cabinets.'],
  ['P-H-2204', 'personal_property', 1500,
    'Smoke from a fire ruined my sofa.',
    'Smoke from a fire ruined my sister’s sofa.'],
  ['P-H-2205', 'dwelling', 1000,
    'A pan caught fire and burned the kitchen wall.',
    'A pan caught fire but did not burn the kitchen wall.'],
  ['P-H-2206', 'dwelling', 1000,
    'The kitchen ceiling was blackened by smoke from a stove fire.',
    'The kitchen ceiling was not blackened by smoke from a stove fire.'],
  ['P-H-2204', 'personal_property', 1500,
    'A fire in my condo damaged my furniture.',
    'A fire in my condo damaged the tenant’s furniture.'],
  ['P-H-2201', 'personal_property', 1000,
    'Someone stole my laptop from my house. I filed a police report.',
    'Someone stole my laptop from my house. I have not filed a police report.'],
  ['P-H-2203', 'personal_property', 1000,
    'My bike was stolen from our garage. Police report number 49271.',
    'My friend’s bike was stolen from our garage. Police report number 49271.'],
  ['P-H-2204', 'jewellery_theft', 1500,
    'A burglar stole my unscheduled ring from my condo. The police gave me report number AB-431.',
    'A burglar stole my unscheduled ring from my condo. The police might give me a report tomorrow.'],
  ['P-A-3101', 'comprehensive', 1750,
    'Hail dented the hood and roof of my parked car.',
    'Hail dented the hood and roof of her parked car.'],
  ['P-A-3103', 'comprehensive', 1500,
    'Last night hail cracked my windshield.',
    'Last night hail nearly cracked my windshield.'],
  ['P-A-3104', 'comprehensive', 1500,
    'My truck was damaged by hail during the storm.',
    'My truck was not damaged by hail during the storm.'],
  ['P-A-3106', 'comprehensive', 1750,
    'A tree branch fell on our car and smashed the windshield.',
    'What if a tree branch fell on our car and smashed the windshield?'],
  ['P-A-3101', 'comprehensive', 1750,
    'A falling tree limb shattered the windshield of my parked Civic.',
    'A falling tree limb shattered the windshield of my colleague’s parked Civic.'],
  ['P-A-3103', 'comprehensive', 1500,
    'A tree fell on my vehicle, crushing the roof.',
    'I imagined a tree fell on my vehicle, crushing the roof.'],
  ['P-A-3102', 'collision', 1000,
    'I backed into a fence and dented my rear bumper.',
    'I backed into a fence but did not dent my rear bumper.'],
  ['P-A-3101', 'collision', 1500,
    'Another car rear-ended my car and damaged the bumper.',
    'Another car rear-ended my brother’s car and damaged the bumper.'],
  ['P-A-3104', 'collision', 1000,
    'I hit a guardrail and scratched the passenger door of my truck.',
    'I might have hit a guardrail and scratched the passenger door of my truck.'],
  ['P-A-3106', 'collision', 1500,
    'My car hit a pole, denting the hood.',
    'My car missed a pole. There was no dent in the hood.'],
  ['P-H-2201', 'personal_property', 1000,
    'Thieves broke into my garage and stole my tools. I have a police report number 4567.',
    'Thieves broke into my garage and stole my tools. I hope to have a police report number soon.'],
  ['P-A-3106', 'comprehensive', 1750,
    'A hailstorm left dents all over the roof of our car yesterday.',
    'A hailstorm left dents all over the roof of their car yesterday.'],
];

export const hail = 'Our vehicle sustained accidental damage from hail.';
export const inactive = [
  ['P-A-3105', '2026-12-01', /cancelled on 2026-10-31, before this loss/],
  ['P-A-3101', '2026-04-30', /starts on 2026-05-01/],
  ['P-A-3101', '2027-05-01', /ended on 2027-05-01/],
  ['P-A-3101', '', /loss date/i],
];

// Every question gets a real example. A null answer result means referral with
// no amount. The first six are the unsupported readings from the earlier pass.
const home = 'P-H-2201', auto = 'P-A-3101';
const water = { 'Pipe or appliance': ['dwelling', 1000], 'From outside': null };
const fire = {
  'Fire or smoke damaged my home': 'conflict',
  'Fire or smoke damaged my belongings': 'conflict',
  'No visible damage': null,
};
const yesNo = { Yes: null, No: null };
export const questions = [
  [home, 'The pipe is intact. Rain leaked through the roof and flooded the basement.', { ...water, 'Pipe or appliance': 'conflict' }],
  [auto, 'My friend borrowed my car and hit a post. He lives elsewhere and is listed on the policy.', {
    'Listed driver': null, 'Unlisted, lives with me': null, 'Unlisted, lives elsewhere': null,
  }],
  [home, 'Someone stole my laptop from my house. I am still waiting for police to give me a report.', {
    'Yes, report number in hand': 'conflict', 'Not yet': null,
  }],
  [home, 'There is a smell of smoke in the kitchen. I cannot see any damage.', fire],
  [auto, 'My car was hit from behind and then a branch fell on it.', {
    'Only the collision': 'conflict', 'Only the falling object': 'conflict', 'Both events': null,
  }],
  [home, 'A basement flooded during a storm.', water],
  [auto, 'Someone stole my laptop from my house. I am still waiting for police to give me a report.', {
    Collision: 'conflict', Hail: 'conflict', 'Falling object': 'conflict', 'No damage to my car': null,
  }],
  [home, 'Someone stole my laptop from my house.', {
    'Yes, report number in hand': ['personal_property', 1000], 'Not yet': null,
  }],
  [auto, 'I need a rental.', { Yes: null, 'Not yet': null }],
  [home, 'The home was vacant.', yesNo],
  [home, 'It leaked for months.', yesNo],
  ['P-H-2203', 'There was water near the floor drain.', { Yes: ['sewer_backup', 1000], No: null }],
  [home, 'There was water near the floor drain.', yesNo],
  [home, 'A pipe burst under the sink.', {
    'Sudden leak damaged my home': ['dwelling', 1000],
    'Sudden leak damaged my belongings': ['personal_property', 1000], Neither: null,
  }],
  [home, 'My ring was stolen.', { Scheduled: null, Unscheduled: null }],
  [home, 'Someone broke in.', { 'Belongings from home': null, 'Taken elsewhere': null }],
  [auto, 'I hit a pole.', {
    'Another vehicle': 'conflict', 'An object': ['collision', 1500], 'No damage to my car': null,
  }],
  [auto, 'My car was damaged.', {
    Collision: ['collision', 1500], Hail: ['comprehensive', 1750], 'Falling object': ['comprehensive', 1750], 'No damage to my car': 'conflict',
  }],
  [home, 'I need to report a loss.', {
    'A burst pipe damaged my home': ['dwelling', 1000],
    'Fire or smoke damaged my home': ['dwelling', 1000],
    'Fire or smoke damaged my belongings': ['personal_property', 1000],
    'No visible damage': null,
  }],
  [home, 'Hail dented my car.', { Home: null, Auto: null }],
  ['P-A-3102', 'Hail dented my car.', yesNo],
].map(([id, text, buttons]) => [id, text, { ...buttons, 'Not sure': null }]);
