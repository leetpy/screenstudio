# 漫游手记 Roamlet

- 旅行记录优先展示实景，再展示日期、地点与照片数。使用 --font 无衬线字体，26px 页标题、19px 分区标题、12px 辅助信息。长地名允许换行。
- 首页用 .rm-card 容纳一张横向主图，.rm-caption 上叠 23px。列表用 .rm-grid 两列，照片统一裁切，避免在照片上叠长文。
- .rm-folders 只用于合集，桃、梨、丁香三色交替。深咖 --accent 留给 .rm-tabs 当前项和主操作。绿色圆点表示活跃状态。
- 详情用 .rm-hero 一张全宽图，底部暗渐变承托白字；接圆角浅色面板。按天叙述用 .rm-log，短日程用 .rm-stop。地图为示意布局，.rm-pin 用白相框和短地名。
- 一级页底栏放在 main 外，当前项标记 aria-current；计划页仅留主操作。保持 18px 边距，避免厚边框与重阴影。

参考：https://x.com/UxDamini_/status/2133425297450221650

## 本地照片来源
- sea.jpg — https://images.unsplash.com/photo-1613490493576-7fde63acd811
- paris.jpg — https://images.unsplash.com/photo-1502602898657-3e91760cbb34
- japan.jpg — https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e
- bali.jpg — https://images.unsplash.com/photo-1537996194471-e657df975ab4
- greece.jpg — https://images.unsplash.com/photo-1570077188670-e3a8d69ac5ff
- coffee.jpg — https://images.unsplash.com/photo-1442512595331-e89e73853f31
- ava.jpg — https://images.unsplash.com/photo-1494790108377-be9c29b29330
- street.jpg — https://images.unsplash.com/photo-1471623320832-752e8bbf8413
