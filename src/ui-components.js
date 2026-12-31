import { z } from 'zod';
import { componentHtml, uiComponents } from '../workbench/components.js';

const field = z.string().trim().min(1);
const platform = z.enum(['mobile', 'web']);
const filters = {
  platform: platform.optional(),
  category: field.optional().describe('分类中文名或英文名，如导航或 Navigation'),
  tags: z.array(field).optional().describe('必须同时包含的标签，如 ["胶囊","转场"]'),
};
const target = {
  id: field.describe('组件 ID 或中英文全名，如 dock、流体收缩导航栏'),
  platform: platform.optional().describe('默认 mobile'),
};
const normalize = value => value.toLowerCase().replace(/[\s_-]+/g, '');
const matches = (names, value) => names.some(name => normalize(name) === normalize(value));
const result = value => ({ content: [{ type: 'text', text: typeof value === 'string' ? value : JSON.stringify(value, null, 2) }] });

function list({ platform, category, tags = [], query = '' }) {
  const words = query.toLowerCase().split(/\s+/);
  const items = uiComponents.filter(c => {
    if (platform && !c.platforms.includes(platform)) return false;
    if (category && !matches([c.category, c.categoryEn], category)) return false;
    if (!tags.every(tag => matches([...c.tags, ...c.tagsEn], tag))) return false;
    const fields = [c.id, c.name, c.nameEn, c.keywords, c.category, c.categoryEn,
      ...c.tags, ...c.tagsEn, c.usage, c.interaction, c.interactionEn].map(normalize);
    return words.every(word => fields.some(field => field.includes(normalize(word))));
  }).map(({ id, name, nameEn, platforms, category, categoryEn, tags, tagsEn }) =>
    ({ id, name, nameEn, platforms, category, categoryEn, tags, tagsEn }));
  return result({ count: items.length, items });
}

const navOptions = z.object({
  count: z.union([z.literal(3), z.literal(4), z.literal(5)]).optional(),
  theme: z.enum(['auto', 'light', 'dark']).optional(),
  speed: z.number().min(.5).max(2).optional(),
  radius: z.number().min(0).max(44).optional(),
  accent: z.string().regex(/^#[0-9a-f]{6}$/i).optional(),
  labels: z.array(field.max(20)).min(3).max(5).optional(),
  icons: z.array(field.max(4096)).min(3).max(5).optional(),
}).strict().optional().describe('仅限底部导航。labels 和 icons（SVG path d）长度应与 count 一致，环轨仅支持 3 或 5 项。');

function lookup({ id, platform = 'mobile', lang = 'zh', options }, code) {
  const item = uiComponents.find(c => matches([c.id, c.name, c.nameEn], id));
  if (!item || !item.platforms.includes(platform)) {
    return { ...result('找不到该组件或平台，请用 list_ui_components 查询支持的 ID 和平台。'), isError: true };
  }
  if (code && options) {
    if (!item.designSpec) return { ...result('该组件不支持底部导航配置。'), isError: true };
    const count = options.count ?? options.labels?.length ?? options.icons?.length ?? 5;
    if ((item.id === 'orbit' && count === 4) ||
        [options.labels, options.icons].some(a => a && a.length !== count)) {
      return { ...result('入口数量与配置不匹配，环轨居中仅支持 3 或 5 项。'), isError: true };
    }
    return result(componentHtml(item.id, platform, lang, { ...options, count }));
  }
  if (code) return result(componentHtml(item.id, platform, lang));
  if (item.designSpec) return result({ id:item.id, name:item.name, platform, ...item.designSpec });
  return result({ ...item, platform, source: { tool: 'get_ui_component_code', arguments: { id: item.id, platform, lang } } });
}

export function registerUiComponents(server) {
  const register = (name, title, description, inputSchema, handler) =>
    server.registerTool(name, { title, description, inputSchema, annotations: { readOnlyHint: true } }, handler);
  register('list_ui_components', '列出内置交互组件',
    '跨项目查询 ScreenStudio 工作台组件目录，支持平台、分类和标签组合筛选。项目自定义组件使用 list_components。',
    filters, list);
  register('search_ui_components', '搜索内置交互组件',
    '按中英文名称、关键词、场景或交互描述搜索。空格分隔的关键词需全部匹配。',
    { query: field, ...filters }, list);
  register('get_ui_component', '查看内置组件详情',
    '底部导航返回设计规范，包括结构、尺寸、状态和动效。其他组件返回用途、交互和动效说明。', target, args => lookup(args, false));
  register('get_ui_component_code', '读取内置交互组件源码',
    '获取可独立运行的 HTML（含 CSS 和原生 JS）。按宿主项目技术栈适配交互和动效，替换演示数据。不会写入项目。',
    { ...target, lang: z.enum(['zh', 'en']).optional(), options: navOptions }, args => lookup(args, true));
}
