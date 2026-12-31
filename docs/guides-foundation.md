## 构图与字体
先写出用户打开这屏要做的第一件事。以产品特征建立识别点，例如唱片商店用封套比例组织列表，编辑后台用刊期和状态组织行。非对称布局、渐变、边框和序号都应有信息用途。复核时遮住品牌名，检查是否还能识别业务。
沿用现有字体变量。新风格可从 Google Fonts 选以下搭配（拉丁 / 中文）：
- 极简 Manrope / Noto Sans SC，编辑 Playfair Display / Noto Serif SC。
- 科技 Space Grotesk、后台 Inter、生活 Nunito 均可搭配 Noto Sans SC。金融数据可局部用 IBM Plex Mono。
优先一至两套字体，正文 400、标题 600 起试，核对实际字重。核实授权后按需本地加载 WOFF2，设置 font-display: swap，中文回退 PingFang SC、Microsoft YaHei 和对应通用字体族。断网复查长标题、金额小数位和单位。数字列使用 tabular-nums。
## 动效实施
按组件规范选 L0–L5。L1 用 CSS，L2 优先 CSS 或 WAAPI，反向操作从当前位置继续。L3 仅在多段时间线需要同步时考虑 GSAP。优先 transform 和 opacity。连续点击、键盘操作和减少动态效果模式下复测，焦点与结果应立即可用。
