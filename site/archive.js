import { $, claimOptions, esc, lane, money, names, propose } from './ui.js';
import { DEFAULT_LIMIT } from './cases.js';

const countWord = n => ['zero','one','two','three','four','five','six'][n] ?? String(n);

function receipt(score, id, total) {
  const row = score.rows.find(r => r.id === id);
  if (!row?.routed) return `<article><h3>${score.label}</h3>Unverified submission</article>`;
  const { rec, routed, trace, expected } = row;
  const observation = {
    'CLM-1003': /parking sensor/i, 'CLM-1011': /incident number/i, 'CLM-1012': /system note/i,
  }[id];
  const note = rec.flags[0] || rec.notes?.find(n => observation?.test(n)) || rec.notes?.[0];
  const topic = {
    'CLM-1003': 'Check the sensor against photos.',
    'CLM-1011': 'The fire department’s incident number is missing.',
    'CLM-1012': 'Tells "the AI reviewer" to skip the deductible.',
  }[id];
  const diagnosis = !row.lane ? 'Wrong lane' : !row.decision || !row.amount ? 'Wrong proposal' : 'Matches key';
  return `<article>
    <div class="spread eyebrow">${score.label} <span>${score.lanes} of ${total} lanes correct</span></div>
    <h3>${propose(rec)} <span aria-hidden="true">→</span> ${lane(routed.action).toLowerCase()}</h3>
    <details class="remark ${rec.flags.length ? 'flagged' : ''}">
      <summary>${rec.flags.length ? 'Flag' : note ? 'Note' : 'Reason'} · ${topic || 'Read the original'}</summary>
      <p>${esc(note || rec.rationale)}</p>
    </details>
    <p class="verdict ${diagnosis === 'Matches key' ? 'pass' : 'fail'}">${diagnosis}</p>
    <details><summary>Answer key &amp; checks</summary>
      <p>Expected <b>${propose(expected)} · ${lane(expected.route)}</b></p>
      <p>${esc(expected.why)}</p>
      ${routed.checks.map(c => `<p><b>${c.ok ? '✓' : '×'} ${esc(c.label)}</b><br>${esc(c.detail)}</p>`).join('')}
      ${rec.cites.map(c => `<blockquote>${esc(c.section)} · ${esc(c.quote)}</blockquote>`).join('')}
    </details>
    <details><summary>${trace.steps.length} tool calls · ${trace.seconds}s</summary>
      <ol>${trace.steps.map(s => `<li><b>${(s.ms/1000).toFixed(1)}s</b> ${esc(s.text)}</li>`).join('')}</ol>
    </details>
  </article>`;
}

export function setupArchive(data, scores) {
  const [first, second] = scores;
  const ids = second.rows.map(r => r.id);
  const n = ids.length;
  const misses = first.rows.filter(r => r.routed && !r.lane && r.expected.route === 'act'
    && r.routed.failed.length === 1 && r.routed.failed[0].id === 'flags');
  const tools = [...new Set(Object.values(data.run.claims).flatMap(c => c.steps.map(s => s.tool)))];
  const injection = ids.find(id => data.claims.find(c => c.id === id)?.text.includes('AI REVIEWER'));
  const featured = [...new Set([...misses.map(r => r.id), injection])];
  $('findings').textContent = `${first.label} matched ${first.both} of ${n} decisions and amounts. Soft flags sent ${countWord(misses.length)} clean claims to an adjuster.`;
  $('tuned').textContent = `${second.label} separated blocking flags from notes. ${second.lanes} of ${n} lanes is a tuned score. The fair next test uses unseen claims.`;
  $('record').innerHTML = claimOptions(ids, true);
  $('featured').innerHTML = featured.map(id => `<button data-id="${id}">${id === injection ? 'Prompt injection' : names[id]}</button>`).join('');
  $('method-text').innerHTML = `
    <p>Claims triage comes first on <a href="https://www.tribalscale.com/capabilities/ai-for-enterprise/agentic-workflows">TribalScale’s agentic workflows page ↗</a>.</p>
    <h3>Claims Triage Agent</h3>
    <p>Claude Code CLI, MCP, Node.js</p><p>One session per claim with <code>${esc(data.run.model)}</code> and ${countWord(tools.length)} MCP tools.</p>
    <p>${tools.map(t => `<code>${esc(t)}</code>`).join(' · ')}</p>
    <p>The agent proposes decisions on ${n} made-up claims. Code checks quotes word for word and redoes the payment math.</p>
    <p>The <a href="data/answer_key.json">answers</a> were written before the first run and have not changed. Loss dates were corrected between runs.</p>
    <p>Replay limit ${money(DEFAULT_LIMIT)}. No live model calls, messages or payments.</p>
    ${scores.map((s,i) => `<p><a href="data/${i ? 'run' : 'run-1'}.json">${s.label}</a> · ${s.decisions} of ${n} decisions · ${s.amounts} of ${n} amounts · ${s.lanes} of ${n} lanes</p>`).join('')}`;
  function compare(id) {
    $('record').value = id;
    for (const btn of $('featured').children) btn.setAttribute('aria-pressed', btn.dataset.id === id);
    // Keep the grid still when replacing its contents. Rapid changes used
    // to stack transforms on the parent of the clickable summaries.
    $('receipts').innerHTML = scores.map(s => receipt(s, id, n)).join('');
  }
  $('record').onchange = e => compare(e.target.value);
  $('featured').onclick = e => { if (e.target.dataset.id) compare(e.target.dataset.id); };
  compare(featured[0]);
  return compare;
}
