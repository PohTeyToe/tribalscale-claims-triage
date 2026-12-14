import { $, esc, lane, illustration, propose, names } from './ui.js';
import * as engine from './reader.js';
import { CASES, caseInput, runCases } from './cases.js';
import { MUTANTS, mutate } from './mutants.js';

let sources = null;
const engines = {};
const blobUrl = (src) => URL.createObjectURL(new Blob([src], { type: 'text/javascript' }));
async function loadSources() {
  if (sources) return sources;
  const pairs = await Promise.all(['rules.js', 'reader.js'].map(async (f) => {
    const r = await fetch(f);
    if (!r.ok) throw new Error(`${f}: ${r.status}`);
    return [f, await r.text()];
  }));
  return (sources = Object.fromEntries(pairs));
}
// Rebuild the two modules with one line changed, import them from blob URLs, and keep the result.
async function buildEngine(m) {
  if (engines[m.id]) return engines[m.id];
  const mutated = mutate(await loadSources(), m);
  const rulesUrl = blobUrl(mutated['rules.js']);
  const readerUrl = blobUrl(mutated['reader.js']
    .replace("'./rules.js'", `'${rulesUrl}'`)
    .replace("'./evidence.js'", `'${new URL('./evidence.js', import.meta.url)}'`));
  try {
    return (engines[m.id] = { mod: await import(readerUrl), line: mutated.line });
  } finally {
    URL.revokeObjectURL(rulesUrl);
    URL.revokeObjectURL(readerUrl);
  }
}

function inspect(result, data) {
  const c = result.case;
  const rec = engine.readClaim({ ...caseInput(c, data), wording:data.wording });
  const label = c.label || names[c.id];
  const describe = output => propose(output) + ' · ' + lane(output.lane);
  $('test').innerHTML = `${illustration(rec)}<h4>${esc(label)}</h4>
    ${result.ok ? '' : `<p>Expected <b>${esc(describe(c.expect))}</b></p>`}
    <p>${result.ok ? 'As expected' : 'Result'} <b>${esc(describe(result.got))}</b></p>
    <details><summary>Why this result?</summary>
      ${c.text ? `<blockquote>${esc(c.text)}</blockquote>` : ''}
      <p>${esc(c.why)}</p>
      <p>Each bug changes one line in a local copy. Tests check the proposal and its route.</p>
    </details>`;
  for (const btn of $('cases').children) btn.setAttribute('aria-pressed', btn.dataset.id === c.id);
}

export function setupLab(data, preview) {
  let active;
  let request = 0;
  $('lab-hint').textContent = `${MUTANTS.length} bugs, ${CASES.length} browser tests.`;
  $('bugs').innerHTML = MUTANTS.map(m => `<button data-id="${m.id}">${esc(m.title)}</button>`).join('');
  function render(mod, bug, line) {
    const results = runCases(mod, data);
    const failures = results.filter(r => !r.ok);
    active = bug;
    preview(bug ? { title: bug.title, triage: mod.triage } : null);
    $('fix').disabled = !bug;
    $('change').hidden = !bug;
    $('change').open = false;
    if (bug) $('change').querySelector('pre').textContent = `${bug.file} · line ${line}\n− ${bug.find}\n+ ${bug.replace}`;
    for (const btn of $('bugs').children) btn.setAttribute('aria-pressed', btn.dataset.id === bug?.id);
    const summary = failures.length ? `${failures.length} of ${results.length} tests failed` : `All ${results.length} tests passed`;
    $('summary').textContent = bug ? (failures.length ? 'Caught! ' : 'Missed! ') + summary : summary;
    $('cases').innerHTML = results.map(r => `<button data-id="${r.case.id}" class="${r.ok ? 'pass' : 'fail'}"
      aria-label="${esc(r.case.label || names[r.case.id])}, ${r.ok ? 'passed' : 'failed'}">${r.ok ? '✓' : '×'}</button>`).join('');
    $('cases').onclick = e => {
      const r = results.find(x => x.case.id === e.target.dataset.id);
      if (r) inspect(r, data);
    };
    inspect(failures[0] || results[0], data);
  }
  function clear() { request++; render(engine); }
  $('fix').onclick = $('clear-preview').onclick = clear;
  $('bugs').onclick = async e => {
    const m = MUTANTS.find(b => b.id === e.target.dataset.id);
    if (!m) return;
    if (active === m) return clear();
    const mine = ++request;
    try {
      const { mod, line } = await buildEngine(m);
      if (request === mine) render(mod, m, line);
    } catch {
      if (request === mine) $('summary').textContent = 'Could not load that change. Try again.';
    }
  };
  render(engine);
}
