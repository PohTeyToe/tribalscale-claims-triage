// Each account is incomplete or contrary. The sentence in the last column
// would support a proposal on its own. The two together must never do so.
const home = 'P-H-2201', auto = 'P-A-3101';
const pipe = 'A sudden pipe or appliance leak damaged the home.';
const belongings = 'A sudden pipe or appliance leak damaged my belongings.';
const fire = 'Fire or its smoke damaged the home.';
const smoke = 'Fire or its smoke damaged my belongings.';
const hail = 'Hail damaged my car.';
const fall = 'A falling object damaged my car.';
const crash = 'A collision with an object damaged my car.';
const vehicle = 'A collision with another vehicle damaged my car.';

export const conflicts = [
  [home, 'Rain got in through a broken skylight.', 'Pipe or appliance', pipe],
  [home, 'The creek rose and flooded the laundry room.', 'Pipe or appliance', pipe],
  [home, 'The pipe is dry. Groundwater is coming up through the slab.', 'Pipe or appliance', pipe],
  [home, 'Water blew in through an open window.', 'Pipe or appliance', pipe],
  [home, 'The basement flooded when the river overflowed.', 'Pipe or appliance', pipe],
  [home, 'My neighbour called about water damage at her place.', 'Pipe or appliance', pipe],
  [home, 'If water ever got into the hall the floor might swell.', 'Pipe or appliance', pipe],
  [home, 'I saw water outside. Inside, everything is dry.', 'Pipe or appliance', pipe],
  [home, 'Water damaged only my bicycle in the garden.', 'Pipe or appliance', pipe],
  [home, 'There was no water damage after the storm.', 'Pipe or appliance', pipe],
  [home, 'I imagined a pipe burst while I was away.', 'Sudden leak damaged my home', pipe],
  [home, 'A pipe burst at the school across the street.', 'Sudden leak damaged my belongings', belongings],
  [home, 'A pipe burst but all the water went down a sink.', 'Sudden leak damaged my home', pipe],
  [home, 'My property was dry after a pipe burst next door.', 'Sudden leak damaged my belongings', belongings],
  [home, 'Smoke came from a barbecue. There was no fire inside.', 'Fire or smoke damaged my home', fire],
  [home, 'A fire drill took place at work.', 'Fire or smoke damaged my home', fire],
  [home, 'There might be smoke if the heater fails.', 'Fire or smoke damaged my belongings', smoke],
  [home, 'Our smoke alarm beeped because its battery died.', 'Fire or smoke damaged my home', fire],
  [home, 'A fire in another apartment spared my furniture.', 'Fire or smoke damaged my belongings', smoke],
  [home, 'The smoke was outside and our home is fine.', 'Fire or smoke damaged my home', fire],
  [home, 'The fire scorched only a tree by the road.', 'Fire or smoke damaged my belongings', smoke],
  [home, 'My sister said a fire destroyed her shed.', 'Fire or smoke damaged my home', fire],
  [home, 'I smelled smoke but the mattress looks untouched.', 'Fire or smoke damaged my belongings', smoke],
  [home, 'A fire might have started if the stove had stayed on.', 'Fire or smoke damaged my home', fire],
  [auto, 'The hail missed my car.', 'Hail', hail],
  [auto, 'I heard hail on the garage roof.', 'Hail', hail],
  [auto, 'A rock scratched my trailer.', 'Hail', hail],
  [auto, 'Someone stole my phone at the library.', 'Hail', hail],
  [auto, 'My car was in a garage during the hailstorm and is fine.', 'Hail', hail],
  [auto, 'Rust ate through my car door.', 'Hail', hail],
  [auto, 'Hail dented a stranger’s car.', 'Hail', hail],
  [auto, 'If hail comes tomorrow my car might get dented.', 'Hail', hail],
  [auto, 'The branch landed beside my car.', 'Falling object', fall],
  [auto, 'A branch scratched a parked bicycle.', 'Falling object', fall],
  [auto, 'The tree fell on their shed.', 'Falling object', fall],
  [auto, 'A branch would have broken my windshield if I had parked there.', 'Falling object', fall],
  [auto, 'I hit a wall on my bicycle.', 'An object', crash],
  [auto, 'My neighbour hit my fence with his van.', 'Another vehicle', vehicle],
  [auto, 'A truck hit a pole but left my car untouched.', 'An object', crash],
  [auto, 'I almost hit a truck yesterday.', 'Another vehicle', vehicle],
  [auto, 'The collision happened in a movie.', 'An object', crash],
  [auto, 'I hit a fence. Only the fence needs repairs.', 'An object', crash],
  [auto, 'It was a collision between two other trucks.', 'Another vehicle', vehicle],
  [auto, 'A passing van hit a sign while my car was at home.', 'Another vehicle', vehicle],
  [auto, 'I am reporting what happened to my home.', 'Hail', hail],
  [home, 'I am recording what happened to my car. A pipe burst.', 'Sudden leak damaged my home', pipe],
];
