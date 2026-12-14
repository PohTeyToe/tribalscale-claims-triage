// Two hand-written sets of 30, one after the evidence rules and one after
// refining follow-up questions. Neither is an independent accuracy estimate.
// At a $2,000 estimate, the optional last two columns name an acceptable
// reading. Asking a question is counted separately, even on a clear account.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { triage } from '../site/reader.js';
import { DEFAULT_LIMIT } from '../site/cases.js';

const load = file => JSON.parse(readFileSync(new URL('../site/data/' + file + '.json', import.meta.url)));
const policies = load('policies'), wording = load('wording');
const home = 'P-H-2201', car = 'P-A-3101', condo = 'P-H-2204', sewer = 'P-H-2203';
const accounts = [
  [home, 'The dishwasher stopped working, but all the water stayed inside.'],
  [home, 'Our pipe burst without warning in the night, soaking the hardwood in the hall.', 'dwelling', 1000],
  [home, 'A sudden accidental water leak from my washing machine damaged my kitchen.', 'dwelling', 1000],
  [home, 'There is a broken pipe on the street. The rain came through my window.'],
  [home, 'My son smelled smoke in the hall but the kitchen looks fine.'],
  [home, 'A sudden accidental fire destroyed our roof.', 'dwelling', 1000],
  [condo, 'Smoke from a sudden accidental fire ruined my clothes.', 'personal_property', 1500],
  [condo, 'I saw flames from the balcony. They burned the unit across the street.'],
  [home, 'I received a police report for the theft of my camera from my apartment.', 'personal_property', 1000],
  [home, 'We have a police report for the break-in last year. Someone stole my phone today at the library.'],
  [home, 'Thieves took my bike out of our shed and the officer promised a report tomorrow.'],
  [condo, 'Someone stole my unscheduled necklace from my condo and I filed a police report for this theft.', 'jewellery_theft', 1500],
  [sewer, 'A sudden and accidental sewer backup soaked our carpet.', 'sewer_backup', 1000],
  [home, 'A sudden and accidental sewer backup soaked our carpet.'],
  [sewer, 'The plumber said the sewer never backed up. It was a leak in the roof.'],
  [home, 'The house was vacant for a fortnight. The water heater came on by itself.'],
  [home, 'Our shower has been leaking for months behind the tiles.'],
  [car, 'A cyclist hit my parked car. I cannot see a scratch.'],
  [car, 'I accidentally backed into a fence and scratched my car.', 'collision', 1500],
  [car, 'An accidental collision with another car crushed the bumper of my car.', 'collision', 1500],
  [car, 'My brother borrowed the car and scraped a wall. He moved to Calgary last year.'],
  [car, 'Hail caused direct accidental damage to my vehicle.', 'comprehensive', 1750],
  [car, 'Hail dented the roof of the shed beside my car.'],
  [car, 'A falling branch cracked the windshield of my parked Civic.', 'comprehensive', 1750],
  [car, 'The branch was on the road when I hit it. There was also an older dent from hail.'],
  [car, 'My car was accidentally damaged by a falling tree.', 'comprehensive', 1750],
  [car, 'The driver on the police report is my neighbour, not my daughter.'],
  [car, 'I had a rental for six days while the garage worked on my brakes.'],
  [car, 'My car sustained accidental damage in a rollover.', 'collision', 1500],
  [car, 'I thought my car had been stolen. It was towed by the city.'],
];

const fresh = [
  [home, 'The bath upstairs overflowed while I was out and the living room ceiling is sagging.'],
  [home, 'The supply line suddenly and accidentally ruptured and soaked our floor.', 'dwelling', 1000],
  [home, 'There was no leak from the washing machine. It was a wet towel.'],
  [home, 'Water came in through the foundation after three days of heavy rain.'],
  [home, 'A sudden and accidental escape of water from the dishwasher damaged our cabinets.', 'dwelling', 1000],
  [home, 'We turned off the pipe before it burst. The old stain is from a previous leak.'],
  [home, 'A neighbour reported a fire but there is no smoke or damage at our house.'],
  [home, 'A sudden accidental fire burned our furniture.', 'personal_property', 1000],
  [condo, 'My sink caught fire and the cupboards in my unit are blackened.'],
  [home, 'Smoke from the restaurant next door left soot on every wall in the house.', 'dwelling', 1000],
  [home, 'I filed a police report for the theft of my tools from my garage.', 'personal_property', 1000],
  [home, 'My computer went missing at work. I brought the police report home.'],
  [condo, 'Someone stole my ring and watch from my locker at the gym.'],
  [condo, 'We received a police report for the theft of our unscheduled bracelet from our condo.', 'jewellery_theft', 1500],
  [home, 'I am reporting a break-in. The officer has yet to return my call.'],
  [sewer, 'We have sewer backup insurance. A drain blocked up at the shop across the street.'],
  [sewer, 'A sudden accidental sewer backup damaged my floor.', 'sewer_backup', 1000],
  [home, 'Our rental was vacant while it was listed. A windstorm took off the shingles.'],
  [car, 'Ice pellets fell on the road and I hit the brakes. We missed the tree.'],
  [car, 'I accidentally struck a guardrail and damaged my vehicle.', 'collision', 1500],
  [car, 'Hail cracked my skylight, but my car was under cover.'],
  [car, 'The right rear door was dented in a parking lot and no one left a note.'],
  [car, 'My son picked me up after I crashed. He was not driving my car.'],
  [car, 'My car suffered direct accidental damage from vandalism.', 'comprehensive', 1750],
  [car, 'My partner was behind the wheel when the deer jumped out in front of us.'],
  [car, 'A falling object caused accidental damage to the roof of my vehicle.', 'comprehensive', 1750],
  [car, 'I cannot tell if the windshield cracked before or after the collision.'],
  [car, 'An accidental collision with a truck smashed my car’s windshield.', 'collision', 1500],
  [car, 'The car was with the mechanic for ten days. The rental was sixty dollars each day.'],
  [car, 'A branch fell and scratched a truck parked next to me. Is that my responsibility?'],
];

for (const [name, set] of [['initial', accounts], ['fresh', fresh]]) {
  test(name + ' hand-written accounts have no unsupported coverage or amount', t => score(set, t));
}
function score(accounts, t) {
  assert.equal(accounts.length, 30);
  let correct = 0, questions = 0;
  const wrong = [];
  for (const [id, text, coverage, amount] of accounts) {
    const policy = policies.find(p => p.id === id);
    const { rec, routed } = triage({ text, policy, wording, estimateTotal: 2000,
      lossDate: '2026-12-01', reportedDate: '2026-12-02', limit: DEFAULT_LIMIT });
    assert.equal(routed.action, 'adjuster');
    if (rec.amount === null && rec.coverage === null && rec.reason.endsWith('?')) questions++;
    else if (coverage && rec.decision === 'pay' && rec.coverage === coverage && rec.amount === amount) correct++;
    else wrong.push({ text, rec });
  }
  t.diagnostic(`${correct} correct proposals, ${questions} questions, ${wrong.length} incorrect statements`);
  assert.deepEqual(wrong, []);
}
