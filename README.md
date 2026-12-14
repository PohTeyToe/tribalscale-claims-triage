# Claims triage is TribalScale's first agentic use case. Here it runs.

Live: https://tribalscale-claims-triage.vercel.app

TribalScale's agentic workflows page (tribalscale.com/capabilities/ai-for-enterprise/agentic-workflows) lists six steps: Ingest inputs, Call internal tools and APIs, Reason across policies, Generate outputs, Route exceptions to humans, Execute actions when permitted. Its first use case is "Claims triage and recommendation". This page runs those six steps on an insurance claim you can edit. I built it for their Agile Software Engineer co-op and Agentic QA Engineer postings. AI agents were my dev team. It is not made with or for TribalScale.

## What you can do on the page

- Watch the 12 sample claims go through the steps on load and land in "went ahead alone" or "to a person".
- Edit any claim, or write your own, and it re-triages on every keystroke. The phrases that triggered a rule light up in the text.
- Drag the authority limit and watch payments move between lanes.
- Plant one of six bugs. Each is a one-line change to the real `rules.js` or `reader.js`. The page rebuilds the module in your browser, reruns every test case, and shows which ones catch it. The claim at the top runs on the broken code too.
- Read every rule and every section of the policy wording.
- See the recorded Claude agent run, which did step 03 before the keyword rules, scored against its answer key.

## What's real and what's made up

- Made up for this demo: the insurer, the people, the policies, the claims, the estimates and the policy wording (`site/data/`).
- Real: the code. Step 03 on the page is keyword rules (`site/reader.js`). Steps 05 and 06 are `site/rules.js`; the agent's tool server imports the same file for its quote checks. Everything runs in the browser. The page makes no model calls and needs no key. The actions in step 06 are simulated: nothing is sent.
- A keyword read never pays alone. `rules.js` lets a keyword-rule payment go ahead only when a second, independent read of the same claim agrees on the amount. On the page the second read is the recorded agent's read of each sample claim, so text you type or edit has one read and any payment goes to a person.
- The keyword reader also refers what it can't read safely: a phrase after "no" or "not", two perils at once, jewellery on a policy with no jewellery line, a vacant home, theft with no place named. It still misses paraphrase, which is why it only proposes.
- The test expectations (`site/cases.js`) were written from the wording, and each one names the section it follows, so you can check it on the page.
- Real and recorded: two agent runs, `site/data/run.json` (run 2) and `site/data/run-1.json`. One `claude -p` session per claim, model `claude-opus-5-5`, high effort, through the Claude Code CLI with no built-in tools and only the six tools of the `claims` MCP server. Step times come from the tool server's call log; each claim's total is the CLI session time. The page recomputes each run's lanes from the recorded proposals with today's `rules.js`.
- Written from the wording before the first agent run, by the Claude agent building the demo, and not changed since: the answer key (`site/data/answer_key.json`).

Run 1: 12 of 12 decisions and amounts match the key, 10 of 12 lanes. The two lane misses were soft flags, and any flag sends a claim to a person. For run 2 the output got separate flags (block) and notes (don't block), and three claims' loss dates were moved one day so their weekdays match the text. Run 2: 12 of 12 on decisions, amounts and lanes. That is a tuned score; a fresh set of claims is the fair next test. The keyword rules put all 12 claims in the same lane as run 2.

## Layout

- `site/index.html`, `site/app.js`, `site/style.css` the page (no build step).
- `site/reader.js` step 03 as keyword rules, plus `triage()`, which runs the reader then the guardrail.
- `site/rules.js` steps 05 and 06: quote check, policy dates, reporting delay, flags, payout math, authority limit.
- `site/cases.js` the test cases. `site/mutants.js` the six plantable bugs.
- `agent/server.mjs` the MCP server (stdio, no dependencies) with the six tools. `agent/system.md` the agent's instructions.
- `agent/run.mjs` runs the agent on every claim. `agent/build.mjs` turns a run into `site/data/run.json`.
- `agent/rules.test.mjs` guardrail tests against the answer key. `agent/reader.test.mjs` runs every case, then plants each bug and checks that at least one case fails.

## Run it

Needs Node 20 or later. The agent run also needs the Claude Code CLI, signed in.

```
npm test                       # guardrail, reader and planted-bug tests
npx serve site                 # open the page
node agent/run.mjs myrun       # one agent session per claim
node agent/build.mjs myrun     # write site/data/run.json
```
