import { estimateTotal, route, verifyCites } from './rules.js';

const get = (f) => fetch(`data/${f}`).then((r) => { if (!r.ok) throw new Error(`${f}: ${r.status}`); return r.json(); });
const [claims, policies, estimates, wording, key, run] = await Promise.all(
  ['claims.json', 'policies.json', 'estimates.json', 'wording.json', 'answer_key.json', 'run.json'].map(get));

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = (n) => (n == null ? '' : '$' + Number(n).toLocaleString('en-CA'));
const DECISION = { pay: 'Pay', deny: 'Deny', need_info: 'Needs documents', refer: 'Refer to adjuster' };
const COVERAGE = (k) => (k ? k.replace(/_/g, ' ') : '');
const $ = (id) => document.getElementById(id);

const items = claims.map((claim) => {
  const policy = policies.find((p) => p.id === claim.policy_id);
  return { claim, policy, estimate: estimates[claim.id] || null, rec: run.claims[claim.id]?.recommendation, trace: run.claims[claim.id], key: key.claims[claim.id] };
});
const decide = (it, limit) => route({ ...it, wording }, limit);

let limit = 5000;
let selected = location.hash.startsWith('#CLM-') ? location.hash.slice(1) : items[0].claim.id;

const runDate = new Date(run.finished).toLocaleDateString('en-CA', { year: 'numeric', month: 'short', day: 'numeric' });
$('run-line').textContent = `This page replays run 2 of the agent (Claude Opus 5.5, ${run.effort} effort), recorded ${runDate}.`;

function renderList() {
  let act = 0;
  $('list').innerHTML = items.map((it) => {
    const r = decide(it, limit);
    if (r.action === 'act') act++;
    const on = it.claim.id === selected;
    return `<li><button class="row${on ? ' on' : ''}" data-id="${it.claim.id}" aria-current="${on}">
      <span class="row-top"><span class="id">${it.claim.id}</span><span class="lane ${r.action}">${r.action === 'act' ? 'Can go ahead' : 'To an adjuster'}</span></span>
      <span class="subj">${esc(it.claim.subject)}</span>
      <span class="row-bot"><span>${it.policy.type === 'home' ? 'Home' : 'Auto'}</span><span>${DECISION[it.rec.decision]}${it.rec.decision === 'pay' ? ' ' + money(it.rec.amount) : ''}</span></span>
    </button></li>`;
  }).join('');
  $('counts').textContent = `${act} can go ahead, ${items.length - act} go to an adjuster`;
}

function steps(trace) {
  return trace.steps.map((s, i) => `<li class="step${s.rejected ? ' bad' : ''}" style="--i:${i}"><span class="t">${(s.ms / 1000).toFixed(1)}s</span><span>${esc(s.text)}</span></li>`).join('');
}

function renderDetail() {
  const it = items.find((x) => x.claim.id === selected);
  const { claim, policy, estimate, rec, trace, key: k } = it;
  const r = decide(it, limit);
  const cites = verifyCites(rec.cites, wording);
  const total = estimateTotal(estimate);
  const keyMatch = rec.decision === k.decision && (k.amount == null || rec.amount === k.amount);
  const laneMatch = decide(it, 5000).action === k.route;
  $('detail').innerHTML = `
    <div class="d-head">
      <div><p class="id">${claim.id} · ${policy.type === 'home' ? 'Home' : 'Auto'} · ${esc(claim.channel)}</p><h2>${esc(claim.subject)}</h2></div>
      <p class="verdict ${r.action}">${r.actionLabel}</p>
    </div>

    <div class="grid2">
      <section class="card">
        <h3>The claim</h3>
        <blockquote>${esc(claim.text)}</blockquote>
        <dl class="kv">
          <dt>Policy</dt><dd>${policy.id}, ${esc(policy.holder)}${policy.vehicle ? ', ' + esc(policy.vehicle) : ''}</dd>
          <dt>Period</dt><dd>${policy.period_start} to ${policy.period_end}${policy.cancelled_on ? `, <strong>cancelled ${policy.cancelled_on}</strong>` : ''}</dd>
          <dt>Loss / reported</dt><dd>${claim.loss_date} / ${claim.reported_date}</dd>
          <dt>Estimate</dt><dd>${total == null ? 'None on file' : `${money(total)} from ${esc(estimate.vendor)}`}</dd>
          <dt>Coverages</dt><dd>${Object.entries(policy.coverages).map(([c, v]) => `${COVERAGE(c)} (deductible ${money(v.deductible)}, limit ${money(v.limit)})`).join('; ')}</dd>
        </dl>
      </section>

      <section class="card">
        <div class="card-h"><h3>What the agent did</h3><button class="ghost" id="replay">Replay</button></div>
        <ol class="steps" id="steps">${steps(trace)}</ol>
        <p class="muted">${trace.steps.length} tool calls, ${trace.seconds}s, ${trace.turns} turns. Times are from the tool server's call log.</p>
      </section>
    </div>

    <div class="grid2">
      <section class="card">
        <h3>What it proposed</h3>
        <p class="big">${DECISION[rec.decision]}${rec.amount != null ? ` · ${money(rec.amount)}` : ''}${rec.coverage ? ` <span class="muted">under ${COVERAGE(rec.coverage)}</span>` : ''}</p>
        <p>${esc(rec.rationale)}</p>
        <h4>Wording it quoted</h4>
        <ul class="cites">${cites.map((c) => `<li class="${c.ok ? 'ok' : 'bad'}"><span class="sec">${esc(c.section)}</span> "${esc(c.quote)}" <span class="tag">${c.ok ? 'found word for word' : esc(c.reason)}</span></li>`).join('')}</ul>
        ${rec.flags?.length ? `<h4>Flags (these block)</h4><ul class="flags">${rec.flags.map((f) => `<li>${esc(f)}</li>`).join('')}</ul>` : ''}
        ${rec.notes?.length ? `<h4>Notes for the adjuster (these don't block)</h4><ul class="notes">${rec.notes.map((f) => `<li>${esc(f)}</li>`).join('')}</ul>` : ''}
        ${rec.missing_documents?.length ? `<h4>Missing documents</h4><ul class="flags">${rec.missing_documents.map((f) => `<li>${esc(f)}</li>`).join('')}</ul>` : ''}
      </section>

      <section class="card">
        <h3>What code decided</h3>
        <ul class="checks">${r.checks.map((c) => `<li class="${c.ok ? 'ok' : 'bad'}"><span class="mark" aria-hidden="true">${c.ok ? '✓' : '✕'}</span><span><strong>${esc(c.label)}</strong><br>${esc(c.detail)}</span></li>`).join('')}</ul>
        <p class="verdict-line ${r.action}">${r.action === 'act' ? `Every check passed: ${r.actionLabel.toLowerCase()}.` : `${r.failed.length} check${r.failed.length > 1 ? 's' : ''} failed, so a person decides.`}</p>
        <h4>Answer key</h4>
        <p class="key ${keyMatch && laneMatch ? 'ok' : 'bad'}">${keyMatch ? 'Decision and amount match the key' : 'Decision or amount differs from the key'}; ${laneMatch ? 'so does the lane' : 'the lane does not'} at $5,000. Key: ${DECISION[k.decision]}${k.amount != null ? ' ' + money(k.amount) : ''}, ${k.route === 'act' ? 'can go ahead' : 'to an adjuster'} at $5,000. ${esc(k.why)}</p>
      </section>
    </div>

    <section class="card draft">
      <h3>Draft to the customer <span class="muted">(waits for a person, never sent)</span></h3>
      <p class="pre">${esc(rec.customer_draft)}</p>
    </section>`;
  $('replay').addEventListener('click', replay);
}

let timers = [];
function replay() {
  const it = items.find((x) => x.claim.id === selected);
  timers.forEach(clearTimeout);
  const lis = [...$('steps').children];
  lis.forEach((li) => li.classList.add('hidden'));
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  it.trace.steps.forEach((s, i) => timers.push(setTimeout(() => lis[i].classList.remove('hidden'), reduce ? 0 : s.ms / 2)));
}

function renderEval() {
  let d = 0, a = 0, rt = 0;
  const rows = items.map((it) => {
    const r = decide(it, 5000);
    const dOk = it.rec.decision === it.key.decision; if (dOk) d++;
    const aOk = it.key.amount == null ? it.rec.decision !== 'pay' : it.rec.amount === it.key.amount; if (aOk) a++;
    const rOk = r.action === it.key.route; if (rOk) rt++;
    const cell = (ok, txt) => `<td class="${ok ? 'ok' : 'bad'}">${ok ? '✓' : '✕'} ${txt}</td>`;
    return `<tr><td><a href="#${it.claim.id}" data-id="${it.claim.id}">${it.claim.id}</a></td>
      ${cell(dOk, DECISION[it.rec.decision])}
      ${cell(aOk, it.rec.amount != null ? money(it.rec.amount) : 'none')}
      ${cell(rOk, r.action === 'act' ? 'can go ahead' : 'to an adjuster')}</tr>`;
  }).join('');
  const n = items.length;
  $('eval-table').innerHTML = `<thead><tr><th>Claim</th><th>Decision (${d}/${n})</th><th>Amount (${a}/${n})</th><th>Lane at $5,000 (${rt}/${n})</th></tr></thead><tbody>${rows}</tbody>`;
  $('score-line').textContent = `${d} of ${n} decisions and ${a} of ${n} amounts match an answer key`;
}

function select(id, scroll) {
  selected = items.some((x) => x.claim.id === id) ? id : items[0].claim.id;
  history.replaceState(null, '', `#${selected}`);
  renderList();
  renderDetail();
  if (scroll) { $('detail').scrollIntoView({ behavior: 'smooth', block: 'start' }); $('detail').focus({ preventScroll: true }); }
  else document.querySelector(`#list button[data-id="${selected}"]`)?.focus();
}

$('list').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-id]');
  if (b) select(b.dataset.id, matchMedia('(max-width: 900px)').matches);
});
$('eval-table').addEventListener('click', (e) => {
  const a = e.target.closest('a[data-id]');
  if (a) { e.preventDefault(); select(a.dataset.id, true); }
});
$('limit').addEventListener('input', (e) => {
  limit = Number(e.target.value);
  $('limit-out').textContent = money(limit);
  renderList();
  renderDetail();
});

window.addEventListener('hashchange', () => { if (location.hash.slice(1) !== selected) select(location.hash.slice(1), true); });
if (!items.some((x) => x.claim.id === selected)) selected = items[0].claim.id;
if (location.hash && location.hash !== `#${selected}` && location.hash.startsWith('#CLM')) history.replaceState(null, '', `#${selected}`);
renderList();
renderDetail();
renderEval();
