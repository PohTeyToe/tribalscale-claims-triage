import { $, esc, money, reduce } from './ui.js';
import { scoreRun, sensorStory, repairId, replay } from './model.js';
import { setupEditor } from './editor.js';
import { setupLab } from './lab.js';
import { setupArchive } from './archive.js';

function setupShop(data, scores, compare) {
  const story = sensorStory(data, scores);
  if (!story) {
    $('headline').textContent = 'The sensor comparison could not be verified.';
    $('bay').hidden = document.querySelector('.console').hidden = true;
    return;
  }
  const { sensor, calc } = story;
  $('headline').innerHTML = `A ${money(sensor)} sensor flag sent a <strong>${money(calc.amount)}</strong> payment request for review.`;
  $('bill').innerHTML = `<div class="spread">Repairs <b>${money(calc.total)}</b></div>
    <div class="spread">Deductible <b>−${money(calc.deductible)}</b></div>
    <div class="spread">Proposed <b>${money(calc.amount)}</b></div>`;
  const estimate = data.estimates[repairId];
  $('sheet-title').textContent = estimate.vendor;
  $('items').innerHTML = [...estimate.lines, ['Total', calc.total]].map(([name, amount]) =>
    `<p class="spread ${name.includes('parking sensor') ? 'highlight' : ''}"><span>${esc(name)}</span> <b>${money(amount)}</b></p>`).join('');
  $('sensor').onclick = () => { play(false); $('estimate-sheet').showModal(); };

  let index = 0;
  let timer;
  const render = () => {
    const hold = replay(data, index ? data.run : data['run-1'], repairId).action === 'adjuster';
    $('bay').classList.toggle('hold', hold);
    $('run').textContent = scores[index].label;
    $('sensor').textContent = (hold ? '⚑ ' : '✓ ') + 'Sensor · ' + money(sensor) + ' ＋';
    $('stamp').textContent = hold ? 'With adjuster' : 'Request ready';
    if (!reduce.matches) {
      $('stamp').animate([{ transform: 'rotate(-13deg) scale(1.18)', opacity: .12 },
        { transform: getComputedStyle($('stamp')).transform, opacity: 1 }], { duration: 340 });
    }
    $('flag').setAttribute('aria-pressed', hold);
    $('note').setAttribute('aria-pressed', !hold);
  };
  function play(on, replayRuns = false) {
    if (!on) $('stamp').getAnimations().forEach(a => a.finish());
    clearInterval(timer);
    timer = null;
    document.body.classList.toggle('paused', !on);
    $('pause').textContent = on ? 'Pause' : 'Play';
    if (on && replayRuns) timer = setInterval(() => { index = 1 - index; render(); }, 3400);
  }
  // Animate the sensor on load. Switch proposals only on a choice or explicit Play.
  $('pause').onclick = () => play(document.body.classList.contains('paused'), true);
  for (const [i, id] of ['flag', 'note'].entries()) {
    $(id).onclick = () => { play(false); index = i; render(); };
  }
  $('evidence').onclick = () => compare(repairId);
  reduce.onchange = () => play(false);
  render();
  play(!reduce.matches);
}

function setupMenu() {
  function menu(open) {
    $('menu').setAttribute('aria-expanded', open);
    $('pages').classList.toggle('show', open);
  }
  $('menu').onclick = () => menu(!$('pages').classList.contains('show'));
  document.addEventListener('click', e => { if (e.target !== $('menu')) menu(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') menu(false); });
}

async function load() {
  const files = ['claims', 'policies', 'estimates', 'wording', 'answer_key', 'run', 'run-1'];
  const data = Object.fromEntries(await Promise.all(files.map(async name => {
    const response = await fetch(`data/${name}.json`);
    if (!response.ok) throw new Error(name);
    return [name === 'answer_key' ? 'key' : name, await response.json()];
  })));
  const scores = [data['run-1'], data.run].map(recording => scoreRun(data, recording));
  const compare = setupArchive(data, scores);
  setupMenu();
  setupShop(data, scores, compare);
  setupLab(data);
  $('loading').hidden = true;
  document.querySelector('main').hidden = false;
  setupEditor(data);
  $(location.hash.slice(1))?.scrollIntoView();
}

load().catch(err => {
  console.error(err.stack);
  document.querySelector('main').hidden = true;
  $('loading').hidden = false;
  $('loading').innerHTML = 'The claims didn’t load. <a href="">Try again</a>';
});
