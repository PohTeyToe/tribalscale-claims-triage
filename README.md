# Claims triage, with the guardrails in code

Live: https://tribalscale-claims-triage.vercel.app

I built this from TribalScale's public Agile Software Engineer co-op posting and the agentic workflows page on tribalscale.com, which lists insurance claims triage as its first example. AI agents were my dev team. It is not made with or for TribalScale.

An agent triages 12 made-up insurance claims. It reads each claim, the policy, the estimate and the policy wording through six MCP tools, and submits a recommendation that quotes the wording. It can't pay, deny or send anything. Code (`site/rules.js`) checks every quote word for word, redoes the payout math, checks the policy dates and the reporting delay, and decides if the claim can go ahead or goes to an adjuster. An authority-limit slider on the page changes that rule live.

## What's real and what's made up

- Made up for this demo: the insurer, the people, the policies, the claims, the estimates and the policy wording (`site/data/`).
- Written from the wording before the first run, by the Claude agent building the demo, and not changed since: the answer key (`site/data/answer_key.json`).
- Real and recorded: the agent runs, `site/data/run.json` (run 2, shown on the page) and `site/data/run-1.json`. One `claude -p` session per claim, model `claude-opus-5-5`, high effort, through the Claude Code CLI with no built-in tools and only the `claims` MCP server. Tool calls and times come from the tool server's call log.
- The page makes no model calls and needs no key. It replays the recorded run.

Run 1: 12 of 12 decisions and amounts match the key, 10 of 12 lanes. The two lane misses were soft flags, and any flag sends a claim to a person. For run 2 the output got separate flags (block) and notes (don't block), and three claims' loss dates were moved one day so their weekdays match the text (run 1 used the old dates). Run 2: 12 of 12 on decisions, amounts and lanes. That is a tuned score; a fresh set of claims is the fair next test.

Code does not judge coverage or exclusions. If the agent picked the wrong coverage, a payment under the limit could still go ahead.

## Layout

- `site/` the static page (no build step) and its data. `site/rules.js` is the guardrail code, shared by the page and the tool server.
- `agent/server.mjs` the MCP server (stdio, no dependencies) with the six tools.
- `agent/system.md` the agent's instructions.
- `agent/run.mjs` runs the agent on every claim. Raw transcripts go to `runs/` (git-ignored).
- `agent/build.mjs` turns a run into `site/data/run.json`.
- `agent/rules.test.mjs` tests the guardrails against the answer key.

## Run it

Needs Node 20 or later. The agent run also needs the Claude Code CLI, signed in.

```
npm test                       # guardrail tests
node agent/run.mjs myrun       # one agent session per claim
node agent/build.mjs myrun     # write site/data/run.json
npx serve site                 # open the page
```
