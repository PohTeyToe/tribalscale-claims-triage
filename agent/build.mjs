// Turn one recorded run (runs/<run_id>/) into site/data/run.json, the file the page replays.
// Usage: node agent/build.mjs <run_id>
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const runId = process.argv[2];
if (!runId) throw new Error('usage: node agent/build.mjs <run_id>');
const dir = join(ROOT, 'runs', runId);
const manifest = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8'));
const jsonl = (f) => readFileSync(f, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));

function summary(tool, args, result) {
  switch (tool) {
    case 'read_claim': return 'Read the claim';
    case 'get_policy': return result.error ? `Asked for policy ${args.policy_id}: not found` : `Read policy ${args.policy_id}`;
    case 'get_estimate': return result.total != null ? `Read the estimate: $${result.total.toLocaleString('en-CA')}` : 'Read the estimate: none on file';
    case 'search_wording': return `Searched the wording for "${args.query}": ${result.map((s) => s.id).join(', ') || 'nothing'}`;
    case 'read_section': return result.error ? `Asked for section ${args.section_id}: no such section` : `Read section ${args.section_id}`;
    case 'submit_recommendation': return result.accepted ? `Submitted "${args.decision}": accepted` : `Submitted "${args.decision}": rejected (${result.problems.join('; ')})`;
    default: return tool;
  }
}

const claims = {};
for (const f of readdirSync(dir).filter((f) => f.endsWith('.meta.json'))) {
  const meta = JSON.parse(readFileSync(join(dir, f), 'utf8'));
  const calls = jsonl(join(dir, `${meta.claim}.tools.jsonl`));
  const t0 = Date.parse(meta.started);
  const accepted = calls.find((c) => c.tool === 'submit_recommendation' && c.result.accepted);
  claims[meta.claim] = {
    seconds: meta.seconds,
    turns: meta.turns,
    outcome: meta.subtype,
    steps: calls.map((c) => ({ ms: Date.parse(c.ts) - t0, tool: c.tool, text: summary(c.tool, c.args, c.result), ...(c.tool === 'submit_recommendation' && !c.result.accepted ? { rejected: true } : {}) })),
    recommendation: accepted ? accepted.args : null,
  };
}

const out = { runId, model: manifest.model, effort: manifest.effort, finished: manifest.finished, claims };
writeFileSync(join(ROOT, 'site/data/run.json'), JSON.stringify(out, null, 1));
const missing = Object.entries(claims).filter(([, c]) => !c.recommendation).map(([id]) => id);
if (missing.length) throw new Error(`no accepted recommendation for ${missing.join(', ')}; rerun those claims`);
console.log(`wrote site/data/run.json: ${Object.keys(claims).length} claims, ${Object.values(claims).filter((c) => !c.recommendation).length} without an accepted recommendation`);
