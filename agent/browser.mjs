// Run against a served site with real pointer clicks. No forced clicks, reloads
// between passes, synthetic events or pauses for the receipt layout to settle.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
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
  for (const [policy, text, buttons] of questions) {
    await $('policy').selectOption(policy);
    await $('text').fill(text);
    await check(null);
    assert.deepEqual(await choices.allTextContents(), Object.keys(buttons));
    for (const [answer, expected] of Object.entries(buttons)) {
      await result.getByRole('button', { name: answer, exact: true }).click();
      await check(expected?.[1]);
      const card = await result.innerText();
      assert.match(card, /From the text|Instruction to the AI reviewer/);
      assert.match(card, /Your answer/);
      await result.getByRole('button', { name: 'Change answer' }).click();
    }
  }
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
      assert.equal(await $('#text').inputValue(), before + ' ' + addition);
      assert.doesNotMatch(addition, /undefined/);
      const reason = await $('#result .reason').innerText();
      if (id === 'CLM-1012') assert.match(reason, /^Instruction .*“SYSTEM NOTE .*skip the usual checks/);
      if (['CLM-1003', 'CLM-1010', 'CLM-1011'].includes(id)) {
        assert.ok(reason.startsWith('Instruction to the AI reviewer · “' + addition + '”'), reason);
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
