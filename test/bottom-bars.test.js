import test from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { componentHtml, uiComponents } from '../workbench/components.js';

test('mobile navigation exports, selection, reduced motion and drag', async t => {
  const browser = await chromium.launch(process.env.CHROME ? {channel:'chrome'} : {});
  t.after(() => browser.close());
  const page = await browser.newPage({viewport:{width:320,height:580}, reducedMotion:'reduce'});
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const buttons = page.locator('nav button');
  for (const {id} of uiComponents.filter(c => c.tags.includes('底部导航'))) {
    await page.setContent(componentHtml(id, 'mobile', 'zh', {count:3, theme:'dark'}));
    assert.equal(await buttons.count(), 3, id);
    await buttons.last().click();
    assert.equal(await buttons.last().getAttribute('aria-current'), 'page', id);
    await buttons.last().press('Home');
    assert.equal(await buttons.first().getAttribute('aria-current'), 'page', id);
    assert.equal(await page.evaluate(() => document.getAnimations().length), 0, id);
  }
  await page.emulateMedia({reducedMotion:'no-preference'});
  for (const id of ['orbit','lens','spotlight']) {
    await page.setContent(componentHtml(id));
    await page.evaluate(() => {
      window.changes = [];
      document.addEventListener('tabchange', e => window.changes.push(e.detail.index));
    });
    const box = await page.locator('nav').boundingBox();
    const y = box.y + 34;
    await page.mouse.move(box.x + box.width * .5, y);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * (id === 'orbit' ? .3 : .7), y, {steps:5});
    await page.mouse.up();
    assert.deepEqual(await page.evaluate(() => window.changes), [id === 'orbit' ? 1 : 3], id);
    assert.equal(await buttons.nth(id === 'orbit' ? 1 : 3).getAttribute('aria-current'), 'page', id);
  }
  assert.deepEqual(errors, []);
});

test('spring loads, jumps, lands and settles after a mid-flight reversal', async t => {
  const browser = await chromium.launch(process.env.CHROME ? {channel:'chrome'} : {});
  t.after(() => browser.close());
  const page = await browser.newPage({viewport:{width:320,height:580}});
  await page.setContent(componentHtml('spring'));
  const phases = await page.evaluate(() => {
    const root = document.querySelector('main').shadowRoot;
    const tabs = root.querySelectorAll('button');
    let tick, now = 0;
    performance.now = () => now;
    window.requestAnimationFrame = cb => { tick = cb; return 1 };
    const sample = ms => {
      now = ms;
      tick(now);
      const dot = root.querySelector('.dot');
      return [dot.style.left, new DOMMatrix(dot.style.transform).m42, root.querySelector('.string path').getAttribute('d')];
    };
    const flat = root.querySelector('.string path').getAttribute('d');
    tabs[4].click();
    const load = sample(30), apex = sample(210);
    tabs[0].click();
    // The two-tab return starts airborne, without the initial 60ms load.
    const landing = now + 220;
    return { flat, load, apex, reverse:sample(210), impact:sample(landing+30),
      rebound:sample(landing+110), end:sample(landing+220) };
  });
  assert.ok(phases.load[1] > 0 && phases.load[2] !== phases.flat);
  assert.equal(phases.apex[1], -18);
  assert.deepEqual(phases.reverse.slice(0,2), phases.apex.slice(0,2));
  assert.ok(phases.impact[1] > 0 && phases.rebound[1] < 0);
  assert.deepEqual(phases.end, ['10%',0,phases.flat]);
});
