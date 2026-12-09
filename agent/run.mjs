// Run the agent once per claim through the claude CLI, with only the `claims` MCP tools.
// Usage: node agent/run.mjs <run_id> [CLM-1001,CLM-1002]
// Raw transcripts go to runs/<run_id>/ (git-ignored). agent/build.mjs turns them into site/data/run.json.
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync, existsSync, rmSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const MODEL = 'claude-opus-5-5';
export const EFFORT = 'high';
const MAX_TURNS = '30';
const WORKERS = 4;
const TOOLS = ['read_claim', 'get_policy', 'get_estimate', 'search_wording', 'read_section', 'submit_recommendation'].map((t) => `mcp__claims__${t}`);

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const runId = process.argv[2];
if (!runId) throw new Error('usage: node agent/run.mjs <run_id> [claim ids]');
const only = new Set((process.argv[3] || '').split(',').filter(Boolean));
const claims = JSON.parse(readFileSync(join(ROOT, 'site/data/claims.json'), 'utf8')).filter((c) => !only.size || only.has(c.id));
const system = readFileSync(join(ROOT, 'agent/system.md'), 'utf8');
const runDir = join(ROOT, 'runs', runId);
mkdirSync(runDir, { recursive: true });
// An empty folder outside the repo, so no project instructions get loaded.
const cwd = join(homedir(), '.claims-triage-agent-cwd');
mkdirSync(cwd, { recursive: true });

function runOne(claim) {
  const base = join(runDir, claim.id);
  const toolLog = `${base}.tools.jsonl`;
  for (const f of [toolLog, `${base}.stream.jsonl`]) if (existsSync(f)) rmSync(f);
  const cfg = { mcpServers: { claims: { type: 'stdio', command: process.execPath, args: [join(ROOT, 'agent/server.mjs')], env: { CLAIM_ID: claim.id, TOOL_LOG: toolLog } } } };
  writeFileSync(`${base}.mcp.json`, JSON.stringify(cfg, null, 1));
  const args = ['-p', '--model', MODEL, '--effort', EFFORT, '--tools', '', '--strict-mcp-config', '--mcp-config', `${base}.mcp.json`,
    '--allowedTools', TOOLS.join(' '), '--system-prompt', system, '--setting-sources', '', '--disable-slash-commands',
    '--output-format', 'stream-json', '--verbose', '--no-session-persistence', '--max-turns', MAX_TURNS];
  const started = new Date();
  return new Promise((resolve) => {
    const p = spawn('claude', args, { cwd, shell: false });
    let out = '', err = '';
    p.stdout.on('data', (d) => (out += d));
    p.stderr.on('data', (d) => (err += d));
    p.on('close', (code) => {
      writeFileSync(`${base}.stream.jsonl`, out);
      const events = out.split('\n').filter((l) => l.startsWith('{')).map((l) => JSON.parse(l));
      const init = events.find((e) => e.type === 'system' && e.subtype === 'init') || {};
      const result = [...events].reverse().find((e) => e.type === 'result') || {};
      const meta = { claim: claim.id, started: started.toISOString(), seconds: Math.round((Date.now() - started) / 100) / 10, code, stderr: err.slice(-1500),
        model: init.model, tools: init.tools, cli: init.claude_code_version, subtype: result.subtype, turns: result.num_turns, final: result.result };
      writeFileSync(`${base}.meta.json`, JSON.stringify(meta, null, 1));
      console.log(`${claim.id}: ${meta.subtype} in ${meta.turns} turns, ${meta.seconds}s, model ${meta.model}, tools ${(meta.tools || []).length}`);
      resolve(meta);
    });
    p.stdin.end(`Triage claim ${claim.id}.`);
  });
}

const queue = [...claims];
await Promise.all(Array.from({ length: WORKERS }, async () => { while (queue.length) await runOne(queue.shift()); }));
writeFileSync(join(runDir, 'manifest.json'), JSON.stringify({ runId, model: MODEL, effort: EFFORT, finished: new Date().toISOString(), tools: TOOLS, system }, null, 1));
