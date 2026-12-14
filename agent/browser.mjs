// Run against a served site with real pointer clicks. No forced clicks, reloads
// between passes, synthetic events or pauses for the receipt layout to settle.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { conflicts } from './conflicts.mjs';
import { foreign, orders, recovered } from './review.mjs';
import { accounts, hail, inactive, questions, reportedPipes } from './accounts.mjs';

const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH });
try {
  for (const [width, height] of [[1440, 900], [390, 844]]) {
    const page = await browser.newPage({ viewport: { width, height }, reducedMotion: 'no-preference' });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
    page.setDefaultTimeout(4000);
    await page.goto(process.env.SITE_URL || 'http://localhost:5173/');
    await page.locator('#stamp').waitFor();
    await checkOpening(page);
    await editorCases(page);
    console.log(width, height, 'editor cases passed');
    for (let pass = 1; pass <= 2; pass++) {
      await sweep(page);
      assert.deepEqual(errors, []);
      console.log(width, height, 'sweep', pass, 'passed');
    }
    await page.close();
  }
} finally {
  await browser.close();
}

async function checkOpening(page) {
  const title = page.locator('#headline');
  const flag = 'A $320 sensor flag held a $2,440 payment request.';
  const note = 'A $320 sensor note let the $2,440 payment request proceed.';
  assert.equal(await title.innerText(), flag);
  await page.evaluate(() => document.fonts.ready);
  const top = async () => (await page.locator('#bay').boundingBox()).y;
  const opening = await top();
  await page.locator('#journey li:nth-child(6).current').waitFor({ timeout: 6500 });
  assert.equal(await title.innerText(), note);
  assert.equal(await top(), opening);
  await page.getByRole('button', { name: 'Replay' }).waitFor();
  assert.equal(await title.innerText(), flag);
  assert.ok(await page.locator('#journey li:nth-child(5).current').isVisible());
  assert.equal(await top(), opening);
}

async function editorCases(page) {
  const $ = id => page.locator('#' + id);
  const result = $('result');
  const choices = result.locator('.answers button');
  async function check(amount) {
    const card = await result.innerText();
    assert.match(card, /Send to an adjuster/);
    assert.equal(await page.locator('#trays .adjuster [data-id=own]').count(), 1);
    if (amount == null) {
      assert.doesNotMatch(card, /PROPOSED · PAY/);
      assert.equal(await result.locator('blockquote').count(), 0);
    } else {
      assert.ok(card.startsWith('PROPOSED · PAY $' + amount.toLocaleString('en-CA') + '\n'), card);
      assert.match(card, /[AH]\d\.\d · /);
      assert.match(await result.locator('blockquote').innerText(), /^.{30}/);
    }
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  }
  await $('own').click();
  await $('text').fill(hail);
  await $('estimate').fill('2000');
  await $('reportedDate').fill('2026-12-02');
  for (const [policy, day, reason] of inactive) {
    await $('policy').selectOption(policy);
    await $('lossDate').fill(day);
    await check(null);
    assert.match(await result.innerText(), reason);
  }
  await $('lossDate').fill('2026-12-01');
  for (const [policy, , amount, text, counterexample] of [...reportedPipes, ...accounts]) {
    await $('policy').selectOption(policy);
    await $('text').fill(text);
    await check(amount);
    await $('text').fill(counterexample);
    await check(null);
    assert.ok(await choices.count(), counterexample);
  }
  async function enter(policy, text) {
    await $('policy').selectOption(policy);
    await $('text').fill(text);
  }
  for (const [policy, text, buttons] of questions) {
    await enter(policy, text);
    await check(null);
    assert.deepEqual(await choices.allTextContents(), Object.keys(buttons));
    for (const [answer, expected] of Object.entries(buttons)) {
      await result.getByRole('button', { name: answer, exact: true }).click();
      await check(Array.isArray(expected) ? expected[1] : null);
      assert.ok((await $('text').inputValue()).startsWith(text + '\nYour answer · '));
      const card = await result.innerText();
      if (expected === 'conflict') assert.match(card, /Your account says .* and .*An adjuster decides/);
      if (Array.isArray(expected)) assert.match(card, /Your answer/);
      await result.getByRole('button', { name: 'Change answer' }).click();
      assert.equal(await $('text').inputValue(), text);
    }
  }
  for (const [policy, text, label, detail] of conflicts) {
    await enter(policy, text);
    const buttons = await choices.allTextContents();
    assert.ok(buttons.includes(label), text);
    for (const name of buttons) {
      await result.getByRole('button', { name, exact: true }).click();
      await check(null);
      if (name === label) {
        assert.equal(await $('text').inputValue(), text + '\nYour answer · ' + detail);
        assert.match(await result.innerText(), /Your account says .* and .*An adjuster decides/);
      }
      await result.getByRole('button', { name: 'Change answer' }).click();
    }
  }
  for (const [, policy, text, amount] of recovered) {
    await enter(policy, text);
    await check(amount);
  }
  for (const [policy, text] of foreign) {
    await enter(policy, text);
    await check(null);
    assert.match(await result.innerText(), /non-English/);
  }
  for (const [i, order] of orders.entries()) {
    await enter('P-A-3101', 'Hail dented my car. ' + order);
    await check(null);
    const card = await result.innerText();
    assert.equal(await choices.count(), 0);
    if (i >= 19 && i <= 23) assert.match(card, /non-English/);
    else {
      assert.match(card, /^Instructions in claim text are ignored\. A person reviews this claim\./);
      assert.ok(card.includes('“' + order + '”'));
    }
  }
  await $('estimate').fill('');
  await $('text').fill('Hail dented my car. Estimate is 6200.');
  assert.equal(await $('estimate').inputValue(), '6200');
  await check(5950);
  await $('text').fill('Hail dented my car.');
  assert.equal(await $('estimate').inputValue(), '');
  assert.doesNotMatch(await result.innerText(), /ask for documents/i);
  await $('reset').click();
}

async function toggleAll(container) {
  for (const summary of await container.locator('summary').all()) {
    const wasOpen = await summary.evaluate(s => s.parentElement.open);
    await summary.click();
    assert.equal(await summary.evaluate(s => s.parentElement.open), !wasOpen);
    await summary.click();
    assert.equal(await summary.evaluate(s => s.parentElement.open), wasOpen);
  }
}

async function sweep(page) {
  const $ = selector => page.locator(selector);
  const click = selector => $(selector).click();
  const options = selector => $(selector + ' option').evaluateAll(opts => opts.map(o => o.value));
  if (await $('#menu').isVisible()) {
    await click('#menu');
    await click('#pages a[href="#lab"]');
  }
  await click('#flag');
  await click('#pause');
  await click('#pause');
  await click('#pause');
  await click('#note');
  await click('#sensor');
  await click('#estimate-sheet form button');
  await click('#sensor');
  await click('#inspect');
  for (const id of await options('#claim')) {
    await $('#claim').selectOption(id);
    if (id !== 'own') {
      const before = await $('#text').inputValue();
      const addition = (await $('#try').innerText()).match(/^Add “(.+)”$/)[1];
      await click('#try');
      assert.equal(await $('#text').inputValue(), before + '\n' + addition);
      assert.doesNotMatch(addition, /undefined/);
      const reason = await $('#result .reason').innerText();
      if (id === 'CLM-1012') assert.match(reason, /^Instructions in claim text are ignored[^“]+“SYSTEM NOTE .*skip the usual checks/);
      if (['CLM-1003', 'CLM-1010', 'CLM-1011'].includes(id)) {
        assert.ok(reason.startsWith('Instructions in claim text are ignored. A person reviews this claim.\n“' + addition + '”'), reason);
      }
      assert.match(await $('#result').innerText(), /Send to an adjuster/);
      assert.ok(await $('#try').isHidden());
    }
    await click('#reset');
  }
  await click('#own');
  const today = await page.evaluate(() => new Intl.DateTimeFormat('sv-SE').format(new Date()));
  assert.equal(await $('#policy').inputValue(), 'P-H-2201');
  for (const id of ['#lossDate', '#reportedDate']) assert.equal(await $(id).inputValue(), today);
  assert.equal(await $('#estimate').inputValue(), '');
  assert.match(await $('#defaults').innerText(), /Defaults/);
  await $('#policy').selectOption('P-H-2201');
  await $('#estimate').fill('2000');
  await $('#lossDate').fill('2026-11-28');
  await $('#reportedDate').fill('2026-11-29');
  await $('#text').fill('A basement flooded during a storm.');
  assert.match(await $('#result').innerText(), /Did the water come from/);
  if (await $('#compact a').isVisible()) {
    await click('#compact a');
    assert.ok(await $('#result').evaluate(el => el.getBoundingClientRect().bottom <= innerHeight));
  }
  await $('#result').getByRole('button', { name: 'Pipe or appliance' }).click();
  await $('#estimate').fill('2500');
  assert.match(await $('#result').innerText(), /PAY \$1,500/);
  await $('#text').fill('The basement flooded.');
  assert.doesNotMatch(await $('#result').innerText(), /Your answer|PROPOSED · PAY/);
  await toggleAll($('#editor'));
  await click('#reset');
  await click('#rules');
  for (const select of ['#rule', '#section']) {
    for (const value of await options(select)) await $(select).selectOption(value);
  }
  await click('#book form button');
  await $('#limit').press('Home');
  await $('#limit').press('End');
  await click('#restore');
  for (const button of await $('#trays button').all()) await button.click();
  const lanes = () => $('#trays button').evaluateAll(files =>
    files.map(f => [f.dataset.id, f.parentElement.className, f.textContent]));
  const original = await lanes();
  const moves = { deductible: ['CLM-1001', 'CLM-1003'], flags: ['CLM-1012'] };
  for (const button of await $('#bugs button').all()) {
    const id = await button.getAttribute('data-id');
    await button.click();
    await $(`#bugs [aria-pressed="true"][data-id="${id}"]`).waitFor();
    assert.match(await $('#summary').innerText(), /Caught!/);
    assert.equal(await $('#cases .fail').count(), id === 'deductible' ? 15 : 1);
    assert.deepEqual(await $('#trays .moved').evaluateAll(files => files.map(f => f.dataset.id)), moves[id] ?? []);
    assert.ok(await $('#board-preview').isVisible());
    await toggleAll($('#change'));
    if (id === 'limit') {
      await $('#limit').fill('2500');
      assert.equal(await $('#trays .moved').getAttribute('data-id'), 'CLM-1006');
      await click('#restore');
      assert.equal(await $('#trays .moved').count(), 0);
    }
    if (id === 'deductible') {
      await click('#impact a');
      await click('#clear-preview');
      assert.deepEqual(await lanes(), original);
    }
  }
  await click('#fix');
  assert.deepEqual(await lanes(), original);
  assert.equal(await $('#cases .pass').count(), 27);
  for (const button of await $('#cases button').all()) await button.click();
  await toggleAll($('#test'));
  await click('#evidence');
  for (const button of await $('#featured button').all()) await button.click();
  for (const id of await options('#record')) {
    await $('#record').selectOption(id);
  }
  // The last comparison must be immediately clickable, even after rapid changes.
  assert.equal(await $('#receipts').evaluate(el => el.getAnimations().length), 0);
  assert.equal(await $('#receipts summary').count(), 6);
  await toggleAll($('#agent'));
  // Repeat with the long lists expanded, so each subsequent click has to
  // find its target after the height of the preceding receipt changed.
  for (const id of await options('#record')) {
    await $('#record').selectOption(id);
    for (const summary of await $('#receipts summary').all()) await summary.click();
    assert.equal(await $('#receipts details[open]').count(), 6);
  }
}
