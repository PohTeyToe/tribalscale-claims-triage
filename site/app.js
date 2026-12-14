import { $, esc, money, reduce } from './ui.js';
import { scoreRun, sensorStory, repairId, replay } from './model.js';
import { setupEditor, routingStep, steps } from './editor.js';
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
  const fork = steps.findIndex(([title]) => title === routingStep);
  const amount = `<strong>${money(calc.amount)}</strong>`;
  $('journey').innerHTML = steps.map(([title]) => `<li>${title}</li>`).join('');
  $('bill').innerHTML = `<div class="spread">Repairs <b>${money(calc.total)}</b></div>
    <div class="spread">Deductible <b>−${money(calc.deductible)}</b></div>
    <div class="spread">Proposed payment <b>${money(calc.amount)}</b></div>`;
  const estimate = data.estimates[repairId];
  $('sheet-title').textContent = estimate.vendor;
  $('items').innerHTML = [...estimate.lines, ['Total', calc.total]].map(([name, amount]) =>
    `<p class="spread ${name.includes('parking sensor') ? 'highlight' : ''}"><span>${esc(name)}</span> <b>${money(amount)}</b></p>`).join('');
  const buttons = [$('flag'), $('note')];
  const stages = [...$('journey').children];
  const status = action => action === 'adjuster' ? 'With adjuster' : 'Request ready';
  const runs = [data['run-1'], data.run];
  buttons.forEach((button, i) => {
    button.querySelector('small').textContent = status(scores[i].rows.find(r => r.id === repairId).routed.action);
    button.onclick = () => { stop(); showRun(i); };
  });

  function light(step) {
    stages.forEach((stage, i) => {
      stage.classList.toggle('current', i === step);
      stage.classList.toggle('passed', i < step);
    });
    [...$('bill').children].forEach((row, i) => row.classList.toggle('lit', i + 1 === step));
  }

  function showRun(i) {
    const { action } = replay(data, runs[i], repairId);
    const hold = action === 'adjuster';
    $('headline').innerHTML = hold
      ? `A ${money(sensor)} sensor flag held a ${amount} payment request.`
      : `A ${money(sensor)} sensor note let the ${amount} payment request proceed.`;
    $('shop').classList.toggle('hold', hold);
    $('run').textContent = scores[i].label;
    $('sensor').textContent = (hold ? '⚑ Flag' : '✎ Note') + ' · ' + money(sensor) + ' sensor ＋';
    $('stamp').textContent = status(action);
    buttons.forEach((button, j) => button.setAttribute('aria-pressed', i === j));
    light(hold ? fork : stages.length - 1);
  }

  // Replay the common steps once, then show the two outcomes at the routing step.
  // These intervals pace the illustration. The archive shows the recorded timings.
  const frames = [
    ...stages.slice(0, fork).map((_, i) => () => light(i)),
    () => { light(fork); $('stamp').classList.add('land'); },
    () => showRun(1),
  ];
  let next = 0;
  let timer;
  function advance() {
    if (next === frames.length) {
      showRun(0);
      return stop();
    }
    frames[next++]();
    timer = setTimeout(advance, next > fork ? 1450 : 400);
  }
  function pause() {
    clearTimeout(timer);
    timer = null;
    $('shop').classList.add('paused');
    $('pause').textContent = 'Resume';
  }
  function stop() {
    pause();
    next = 0;
    $('stamp').classList.remove('land');
    $('pause').textContent = 'Replay';
  }
  function play() {
    if (!next) showRun(0);
    $('shop').classList.remove('paused');
    $('pause').textContent = 'Pause';
    advance();
  }
  $('pause').onclick = () => timer ? pause() : play();
  $('sensor').onclick = () => { if (timer) pause(); $('estimate-sheet').showModal(); };
  $('evidence').onclick = () => compare(repairId);
  reduce.onchange = () => { stop(); showRun(0); };
  if (reduce.matches) { stop(); showRun(0); }
  else play();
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
  document.querySelector('main').hidden = false;
  const preview = setupEditor(data);
  setupLab(data, preview);
  document.querySelector('footer').hidden = false;
  $(location.hash.slice(1))?.scrollIntoView();
}

load().catch(err => {
  console.error(err.stack);
  document.querySelector('main').hidden = true;
  document.querySelector('footer').hidden = true;
  $('loading').hidden = false;
  $('loading').innerHTML = 'The claims didn’t load. <a href="">Try again</a>';
});
