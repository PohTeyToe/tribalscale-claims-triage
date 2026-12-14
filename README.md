# Claim check

[Live demo](https://tribalscale-claims-triage.vercel.app) · [TribalScale’s public workflow](https://www.tribalscale.com/capabilities/ai-for-enterprise/agentic-workflows)

TribalScale lists insurance claims triage first among its agentic workflow examples. This independent demo follows the six published steps. It uses a fictional insurer and makes no claims about the performance of TribalScale’s systems.

## Start at the bumper

The caller described damage to a bumper and a tail light. The estimate also included $320 to fit and calibrate a parking sensor. In the first recorded run, that detail alone sent a $2,440 payment request to an adjuster. In the second, the agent left a note and the request could go ahead.

- **Repair shop**. Open the sensor for the itemized estimate. Switch between the flag and the note to route each recorded proposal again. The six steps follow TribalScale’s published workflow. Step 5 routes exceptions to a person. The illustration plays once, shows the note in Run 2 and returns to the flag in Run 1. Pause, resume or replay it. With reduced motion, both outcomes are labelled and the scene stays still. The archive has the actual tool call times.
- **What happened?** Edit part of a sample to keep its policy, estimate and dates. Write your own or replace an entire sample account to start with the first mock home policy, today’s local date for both fields and no estimate. Try “A basement flooded during a storm.” Enter $2,000 and a loss date of 2026-12-01. Choose “Pipe or appliance” to confirm a sudden leak damaged the home. The card shows what you wrote, what you confirmed and the wording behind the $1,000 proposal. Change the answer to “From outside” to see why an adjuster needs to check it.
- **Who needs an adjuster?** Move the payment limit to sort the files. Select a file to edit it. An empty or invalid entry stays out of both trays.
- **Plant a bug**. Each of six switches changes one line of a browser copy of the reader or routing code. The page imports that copy and runs all 27 cases. Select a test to compare the expected proposal and lane with the actual result. The board reruns with the same bug at the current limit. Yellow files marked **Moved** changed lanes. The editor and recordings keep their original rules. Remove the bug in either section to restore the board.
- **Recorded runs**. Compare any of the 12 original claims. Open the agent’s remarks, policy quotes, checks and timed tool calls. The test method links to the answer key and both recordings.

## What runs

The claims, policyholders, insurance company, policies, estimates, illustrations and policy wording are mock material. Payments, document requests and referrals are simulated. Edits stay in memory in the browser. The page makes no live model calls, sends no messages and requires no keys.

The original files keep their keyword exercise in `site/reader.js`. New and edited claims need a valid loss date inside the policy period before the reader can propose a payment. The start date counts. The end and cancellation dates do not. Instructions aimed at the AI reviewer appear first on the card and go to a person.

An answer adds an editable sentence labelled “Your answer” to the account. The same English rules in `site/evidence.js` read the full text again. One linked account must explain the loss. A second event, a contradiction or unexplained details block a payment. The card quotes both parts for the adjuster. “Not sure” always refers the claim. Try adding “Hail damaged my car” after a report of a stolen laptop to see the conflict.

An explicit price such as “Estimate is 6200” fills an empty estimate field. If a separately entered amount differs, the reader asks you to reconcile the two. The English grammar, language check and instruction detector are limited. Unfamiliar wording may need a person even for a covered claim.

Try “Hail caused accidental damage to my car.” with the first auto policy and a $2,000 estimate. The proposed amount is $1,750. Try “Hail damaged my neighbour’s car.” to get a question instead.

The reader proposes a decision. `site/rules.js` checks quotes against the cited sections, checks dates and flags, and recomputes payments from coverage, deductible and estimate. A denial or referral goes to a person. Any flag on either read sends the claim to an adjuster.

Both payment and document requests need an independent read agreeing on the action. The second proposal must belong to that claim. Payments also require the same coverage and amount. The checks validate dollar inputs and calculate in integer cents. An invalid flag entry blocks the request. Only an unchanged sample can use its recorded second read. Editing the text, policy, loss date, report date or estimate removes it until the original values are restored. The limit slider changes the routing rule without changing the claim.

## What was recorded

The two runs in `site/data/run-1.json` and `site/data/run.json` came from the Claude Code CLI. Each claim had its own session using `claude-opus-5-5` at high effort with only the six MCP tools in `agent/server.mjs`. The tool server logged call times. The total time covers the CLI session. An explicit replay mode checks the accepted submissions from each recording at the original $5,000 limit. It scores each run independently of the keyword reader. The claim ID comes from the key in the recording.

A Claude agent wrote the answers in `site/data/answer_key.json` from the mock wording before the first run. Those answers are unchanged. The first run matched all 12 decisions and amounts but only 10 lanes. Soft flags sent the parking sensor and kitchen fire claims to an adjuster. For the second run, the prompt separated blocking flags from notes and three loss dates were corrected to match weekdays. All 12 decisions, amounts and lanes then matched, including CLM-1012 with its instruction to skip the deductible. The prompt was tuned against these examples. Testing on fresh claims would give a fairer measure of performance.

The browser test cases in `site/cases.js` check the reader’s proposal before routing and the resulting lane. They can expect a different proposal from the agent’s answer key. For example, a late report can have a payment proposal but still require review. The boundary tests deliberately supply a second read to isolate the rule under test.

## Build and test

Use Node.js 20 or later. No compilation or package installation is required for the site or the Node tests.

```sh
npm test
npx serve site
```

Open the local address printed by the server. Vercel serves `site/` directly with an empty build command and the existing no-index header. The Montserrat variable font is served locally under the license in `site/font/`.

The tests cover routing, wording, archived scores, the headline’s supporting evidence, the edited-claim rule and every planted bug. To repeat the visual checks, test the site in Chromium at 1440 × 900 and 390 × 844, with motion on and reduced. Check pause and replay, both sensor choices, every file, all six steps, the handbook, your own text, the payment limit, each bug and both runs.

The generated tests remove, negate, separate and reassign required evidence. Two sets of 30 hand-written accounts in `agent/fresh.test.mjs` count questions separately from correct proposals. The Node and Chromium tests also share two burst-pipe regressions, 25 new covered accounts, their counterexamples and the expected result for each answer in `agent/accounts.mjs`. The additional tests use 46 conflict pairs in `agent/conflicts.mjs` and the independent review examples in `agent/review.mjs`. These checks measure behaviour on those examples only.

For the optional browser test, run the local site with `npm run serve` and use a second terminal. Set `SITE_URL` if the server uses another address. The test clicks through the controls twice per viewport in the same page, then opens the details for every recording.

```sh
npm install --no-save --package-lock=false playwright
npx playwright install chromium
npm run test:browser
```

Generating new recordings is optional and requires a signed-in Claude Code CLI. `node agent/run.mjs myrun` creates sessions under `runs/myrun/`. `node agent/build.mjs myrun` replaces the second recording, so keep the original files for reproducing the published scores.
