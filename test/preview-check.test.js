import test from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { inspectLayout, previewSize } from '../src/preview-check.js';
import { buildDesignContextText } from '../src/mcp.js';

test('context selects only relevant guides', () => {
  const project = { state: {style:'calm'}, screens:()=>[], listComponents:()=>[], customRules:()=>'', customTokens:()=>'' };
  assert.doesNotMatch(buildDesignContextText(project), /## 品牌网页与三维展示/);
  assert.match(buildDesignContextText(project, undefined, 'delivery'), /## 正式建站与交付/);
  project.state.style = 'web-krono';
  assert.match(buildDesignContextText(project), /## 品牌网页与三维展示/);
  assert.equal(previewSize({platform:'web'}).width,1280);
});

test('static layout diagnostics', async t => {
  const browser = await chromium.launch(process.env.CHROME ? {channel:'chrome'} : {});
  t.after(() => browser.close());
  const page = await browser.newPage();
  await page.setContent('<button>OK</button>');
  assert.equal((await page.evaluate(inspectLayout)).count,0);
  await page.setContent('<div style="width:2000px;height:2px"></div><button>OK</button><div style="width:5px;overflow:hidden">abcdef</div><img src="data:,"><div style="position:fixed;inset:0"></div>');
  const result = await page.evaluate(inspectLayout);
  assert.equal(new Set(result.issues.map(i => i.type)).size,4);
});
