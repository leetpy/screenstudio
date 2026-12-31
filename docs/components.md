# 组件词汇（所有风格通用）

**最重要的规则：只用下面这些 class 搭页面。** 所有风格都实现了同一套 class，所以用户在工作台切换风格时，页面会自动换装。
- 不要写 `<style>`、不要写内联颜色/字体/阴影/圆角。需要的话用 CSS 变量：`var(--ink)` `var(--muted)` `var(--accent)` `var(--surface)` `var(--line)` `var(--pad)`。
- 允许的内联 style 仅限：布局微调（`--gap`、`--ar`、`--size`、`grid-column`、`margin-top`、`width` 百分比）和图片地址 `background-image:url(...)`。
- 状态栏会自动加上，不要自己写。
- 图标：`<i data-icon="名称"></i>`，可加 `class="is-sm|is-lg|is-fill"`。可用图标：home search user bag cart heart star plus minus x check chevron-right chevron-left chevron-down chevron-up arrow-right arrow-left bell sliders map-pin clock calendar gift cup share more menu ticket scan message wallet grid edit trash truck tag camera bookmark compass flame phone info

## 页面骨架
```html
<header class="appbar">
  <div class="appbar-left"><button class="icon-btn"><i data-icon="chevron-left"></i></button></div>
  <div class="appbar-title">标题</div>
  <div class="appbar-right"><button class="icon-btn"><i data-icon="share"></i></button></div>
</header>
<main class="page"> …若干 .section… </main>
<nav class="tabbar"> …4–5 个 .tab… </nav>        <!-- 一级页面用 tabbar -->
<div class="bottom-bar"> …主操作… </div>          <!-- 详情/结算页用底部操作栏，二者不同时出现 -->
```
- `.appbar-title.is-left`：标题靠左（一级页面常用，或直接在 .page 里放 `.t-display` 大标题而不用 appbar）。
- `.page` 是滚动内容区，自带页边距和区块间距。
- 小程序注意：右上角有微信胶囊按钮（约 87×32），**一级页面的 appbar-right 留空**。

## 布局
| class | 用途 |
|---|---|
| `.section` | 一个内容区块（标题+内容），区块之间间距由风格决定 |
| `.section-head` | 区块标题行：左 `.t-heading`，右 `.link`（"查看全部"） |
| `.stack` | 纵向排列，间距 `style="--gap:8px"` 可调 |
| `.row` | 横向排列、垂直居中 |
| `.spread` | 横向两端对齐 |
| `.grow` | 在 row 里占满剩余空间 |
| `.grid-2` `.grid-3` `.grid-4` | 等宽网格 |
| `.hscroll` | 横向滚动条带（出血到屏幕边缘），子元素需给宽度 `style="width:240px"` |
| `.divider` | 分割线 |
| `.bleed` | 让元素左右出血到屏幕边缘 |

## 文字
`.t-display`（全页最大，一屏最多一个）· `.t-title` · `.t-heading` · `.t-body` · `.t-caption`（小号灰字）· `.t-label`（极小标签，风格决定是否大写）· 修饰：`.t-muted` `.t-accent` `.t-num`（等宽数字）`.t-center` · 链接 `.link`

## 容器与真实配图
- **必须填充真实配图**：先调用 `search_images`（带 `save_prefix`）缓存到本地 `/assets/xxx.jpg`，在 `.img`、`.thumb`、`.detail-hero`、`.avatar` 上加 `style="background-image:url('/assets/xxx.jpg')"`。
- `.card`（可含 `.img` + `.card-body`）· `.panel`（通用面板，加 `.is-list` 用于内嵌列表）
- `.hero`（大横幅，含 `.img` + `.hero-body`；加 `.is-overlay` 让文字压在图片上并自动加底部暗渐变）
- 详情页全出血头图：`<div class="detail-hero" style="background-image:url('/assets/xxx.jpg')"><div class="float-bar"><button class="float-btn"><i data-icon="chevron-left"></i></button><button class="float-btn"><i data-icon="heart"></i></button></div></div>` 后接 `<main class="detail-sheet">...</main>`
- 图片角标：在 `.img` 内放 `<span class="img-pill"><i data-icon="star"></i>4.9</span>`（左上）或 `<button class="img-fav"><i data-icon="heart"></i></button>`（右上）
- 快捷入口：`.grid-4` > `<a class="quick"><span class="quick-ic"><i data-icon="bag"></i></span><span class="t-label">自取</span></a>`
- 规格选项卡：`.opt-grid` > `<button class="opt-card is-active"><b>大杯</b><span>470ml</span></button>`
- 悬浮购物袋条：`<div class="cart-bar"><span class="cart-ic"><i data-icon="bag"></i><span class="badge">2</span></span><div class="grow"><span class="price"><small>¥</small>37.8</span></div><button class="cart-cta">去结算</button></div>`
- 条形码：`<div class="barcode"></div>`（用于取餐/小票/核销页）
- 图片占位（仅无图时兜底）：`<div class="img ph-1" style="--ar:4/3"></div>`
- 缩略图：`<div class="thumb ph-2" style="--size:64px"></div>`

## 控件
- 按钮：`.btn` + `.btn-primary` / `.btn-ghost`，尺寸 `.btn-sm`，撑满 `.btn-block`。**一屏只有一个主按钮。**
- `.icon-btn`（40×40 图标按钮，可内含 `.badge`）
- `.chip`（筛选胶囊，选中加 `.is-active`）· `.segmented`（分段控制，子按钮选中加 `.is-active`）
- `.search` / `.input`：`<label class="search"><i data-icon="search"></i><input placeholder="搜索"></label>`；表单项用 `.field` 包 `.t-label` + `.input`
- `.stepper`：`<div class="stepper"><button><i data-icon="minus"></i></button><span>1</span><button><i data-icon="plus"></i></button></div>`
- `.switch`（`.is-on`）· `.check`（`.is-on`，内放 check 图标）

## 列表
```html
<div class="list">
  <div class="list-item">
    <div class="list-lead"><div class="thumb ph-1"></div></div>
    <div class="list-main"><span class="list-title">标题</span><span class="list-sub">副标题</span></div>
    <div class="list-trail"><span class="price">¥18</span><i data-icon="chevron-right"></i></div>
  </div>
</div>
```

## 数据展示
`.price`（`<small>¥</small>18`，大号 `.is-lg`）· `.price-old`（划线原价）· `.badge`（数字角标）· `.tag`（小标签）· `.avatar`（`--size` 可调）· `.rating`（`<span class="rating"><i data-icon="star"></i>4.9</span>`）· `.progress`（`<div class="progress"><i style="width:60%"></i></div>`）· `.stat`（`.stat-value` + `.stat-label`）· `.steps`（`<div class="steps"><i class="is-done"></i><i></i></div>`）· `.empty`（空状态）

## 导航与浮层
- `.tabbar` > `.tab`（`.is-active`），每个 tab = 图标 + `<span>文字</span>`
- `.bottom-bar`：底部固定操作栏（如"合计 + 去结算"）
- `.fab`：悬浮主按钮
- 静态展示浮层：`.scrim` + `.sheet`（底部弹出面板）· `.toast`

## 按任务选择组件与动效

先确定用户要完成的操作和设备输入方式，再从下表选用相关模式。优先复用项目组件、当前风格的 tokens 和上述组件词汇。以下仓库供设计参考，不能假定预览器已安装其依赖。屏幕片段不引入 JSX、外部脚本或未注册的特效属性。静态稿直接展示关键状态，交互要求留给实现与验收。复制源码、图标或素材前逐项核对对应版本的许可和署名要求。

| 用户任务 | 设计参考 | 选用与验收 |
|---|---|---|
| 填写表单、确认操作 | [shadcn/ui](https://github.com/shadcn-ui/ui)、[Radix UI](https://github.com/radix-ui/primitives) | 保留字段标签，错误紧邻字段并说明如何修正。提交中避免重复操作。模态框打开后将焦点移入，关闭后还给触发按钮。手机上短选项可用 .sheet，桌面支持键盘操作。 |
| 识别操作、切换主题 | [Lucide](https://github.com/lucide-icons/lucide)、[react-toggle-dark-mode](https://github.com/JoseRFelix/react-toggle-dark-mode) | 同一操作跨屏使用同一已支持的 data-icon 名称。纯图标按钮提供可访问名称。主题切换显示当前模式，深浅两套颜色均检查文字和焦点对比度。 |
| 搜索命令、上传文件 | [cmdk](https://github.com/pacocoursey/cmdk)、[react-dropzone](https://github.com/react-dropzone/react-dropzone) | 桌面命令面板支持方向键、回车和退出，触屏保留可见搜索入口。上传同时提供文件选择按钮，标明格式和大小限制，失败时保留成功项并允许单项重试。 |
| 阅读趋势、比较数据 | [ECharts](https://github.com/apache/echarts) | 时间趋势用折线，类别比较用条形，目标完成度用进度条。标注周期、单位和关键数值，缺失值与零分开。触屏和静态稿无需悬停即可读出结论。 |
| 理解页面变化 | [Motion](https://github.com/motiondivision/motion)、[Anime.js](https://github.com/juliangarnier/anime) | 按压反馈可从 100ms 起，抽屉进出可从 300ms 起，优先使用风格已有参数。手势跟随可用弹簧，只有多阶段演示才编排时间轴。连续操作可打断过渡。 |
| 关注品牌或产品亮点 | [Magic UI](https://github.com/magicuidesign/magicui)、[React Bits](https://github.com/DavidHDev/react-bits)、[React Three Fiber](https://github.com/pmndrs/react-three-fiber) | 数值变化、交互背景、三维展示按目的选一项。只在空间关系有助于理解产品时使用 3D，准备同视角静态图。装饰层不能遮字或拦截点击。 |
| 解释流程、维护设计资产 | [Excalidraw](https://github.com/excalidraw/excalidraw)、[Penpot](https://github.com/penpot/penpot) | 教程或架构说明用有方向和文字标注的流程图。维护组件时记录变体、状态与 token 对应关系，跨屏复用同一组件。 |

### 动效等级

按任务选择能说明变化的最低等级。单屏默认只安排一处主动吸引注意力的动画，用户触发的操作反馈可独立保留。

- **L0 静态**　低性能设备或偏好减少动态效果时，直接显示结果、进度文字或静态图。
- **L1 操作反馈**　按压、选中、焦点变化。表单、金融交易和高频工具默认使用。
- **L2 空间过渡**　抽屉、展开、导航切换。适合 App、小程序和桌面工作区。
- **L3 内容强调**　统计复盘或会员页可突出一次关键数值变化，交易金额直接呈现最终值。
- **L4 环境动效**　品牌展示页可用动态背景，离屏暂停，持续播放时提供暂停方式。
- **L5 三维交互**　用于需要旋转查看或拆解的产品展示，加载失败仍可查看核心信息并完成主操作。

## 跨项目复用工作台内置交互组件

通过 ScreenStudio MCP 查询内置组件，无需先保存到项目。示例调用顺序如下。

1. `list_ui_components({"platform":"mobile","category":"导航","tags":["胶囊"]})` 按分类和标签筛选，多个标签需同时满足。平台可选 `mobile` 或 `web`。
2. 也可以直接用 `search_ui_components({"query":"流体 导航"})` 搜索名称、用途和交互。
3. `get_ui_component({"id":"dock","platform":"mobile"})` 查看交互和动画参数。
4. `get_ui_component_code({"id":"dock","platform":"mobile","lang":"zh"})` 获取可离线运行的 HTML、CSS 和 JavaScript 示例。按目标技术栈移植交互并接入业务数据，保留项目样式规范。英文示例使用 `lang:"en"`。

以上工具只读。项目自己的组件仍使用 `list_components`、`read_component`、`save_component` 和 `delete_component`。

### App 底部导航

用 `list_ui_components({"platform":"mobile","tags":["底部导航"]})` 查询 10 款导航。调用 `get_ui_component({"id":"spring"})` 获取结构、布局尺寸、状态、动效与无障碍规范。只实现导航本身，沿用宿主项目的页面和路由。需要独立源码时再调用 `get_ui_component_code`。
