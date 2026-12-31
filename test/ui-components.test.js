import test from 'node:test';
import assert from 'node:assert/strict';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { registerUiComponents } from '../src/ui-components.js';
import { uiComponents, componentHtml } from '../workbench/components.js';

test('built-in components are discoverable and export standalone examples', async t => {
  const server = new McpServer({ name: 'test', version: '1' });
  registerUiComponents(server);
  const client = new Client({ name: 'client', version: '1' });
  const [a, b] = InMemoryTransport.createLinkedPair();
  await server.connect(a);
  await client.connect(b);
  t.after(() => client.close());
  const call = (name, args = {}) => client.callTool({ name, arguments: args });
  const json = async (...args) => JSON.parse((await call(...args)).content[0].text);
  assert.equal((await client.listTools()).tools.length, 4);
  assert.equal((await json('list_ui_components')).count, uiComponents.length);
  const bars = await json('list_ui_components', { platform: 'mobile', category: '导航', tags: ['底部导航'] });
  assert.deepEqual(bars.items.map(c=>c.name), ['伸缩标签','浮岛上位','弹线落点','磨砂透镜','翻页选中','环轨居中','抽屉书签','聚光追踪','双岛开合','墨滴相连']);
  assert.equal((await json('list_ui_components', { platform: 'web', tags: ['底部导航'] })).count, 0);
  assert.ok((await call('get_ui_component_code', { id: 'lens', platform: 'web' })).isError);
  const custom = await call('get_ui_component_code', { id: 'ink', options: {
    labels: ['首页', '</script>', '我的'], theme: 'dark',
  } });
  const source = custom.content[0].text;
  assert.equal(source.split('</script>').length, 2);
  assert.match(source, /"count":3/);
  assert.ok((await call('get_ui_component_code', { id:'orbit', options:{count:4} })).isError);
  assert.ok((await call('get_ui_component_code', { id:'split', options:{count:5, labels:['a','b','c']} })).isError);
  const filtered = await json('list_ui_components', { platform: 'web', category: '导航', tags: ['胶囊','Transition'] });
  assert.deepEqual(filtered.items.map(x => x.id), ['dock']);
  assert.equal((await json('search_ui_components', { query: '花瓣 menu' })).items[0].id, 'bloom');
  assert.equal((await json('search_ui_components', { query: '不存在' })).count, 0);
  assert.ok((await call('get_ui_component', { id: '../invalid' })).isError);
  assert.ok((await call('get_ui_component_code', { id: 'dock', platform: 'invalid' })).isError);
  for (const item of uiComponents) {
    for (const platform of item.platforms) {
      const detail = await json('get_ui_component', { id: item.name, platform });
      assert.ok(detail.motion && detail.interaction);
      if (item.designSpec) assert.ok(detail.layout && detail.structure && detail.states && !detail.source);
      const html = (await call('get_ui_component_code', {id:item.id,platform})).content[0].text;
      if (item.designSpec) assert.doesNotMatch(html, /FIELD NOTES|<article|<figure|cx-phone|cx-settings/);
      assert.equal(html, componentHtml(item.id, platform));
      assert.equal(html.match(/function render\w+\(/g).length, 1);
      new Function(html.match(/<script>([\s\S]+)<\/script>/)[1]);
    }
  }
});
