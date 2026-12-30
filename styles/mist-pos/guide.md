# 暮雾批发
为服装批发商设计。01-home 先给出交接截止时间，再列状态与订单。02-catalog 用双列对比起订量、SKU 和含单位的批发价。03-sales 从商品身份、周期、销售额依次展开到趋势和指标。

## 视觉与布局
在 .page.mp 内沿用 --pad 和 --section-gap 的 20px 节奏。全屏渐变从 --bg 到 --mist-end，卡片用 .mp-box 透出底色。白色 17px 中等字重标题配 14px 辅文。--accent 只用于核心行动和选中数据提示，周期选中用 --accent-soft。不要叠加厚重阴影。
用 .mp-row 排列订单两端，.mp-grid.mp-stats 紧密并排关键指标。长商品名允许两行，金额保留单位。底部 .mp-nav 保留 125px 滚动余量。

## 状态与素材
无待发货订单时展示下一次揽收时间。归档商品保留 SKU 和价格，禁用开单。缺少统计数据时显示短横线，不能计为零。
.mp-photo 使用本项目通过 OpenAI 图像生成创建的透明四宫格 look.png，依次为羽绒服、抓绒衣、外套、针织帽。可随本风格包使用和修改，使用遵循生成服务条款。参考 Ronas IT 的 https://dribbble.com/shots/27938717-Point-of-Sale-Retail-Mobile-App ，未打包原作图片。
