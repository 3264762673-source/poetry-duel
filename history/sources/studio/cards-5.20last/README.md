# 诗战 5.20last 衡制卡图

- 版本：5.20last
- 规则：5.12；数值：严格应用已批准的 181 项调整。高适追加破军为 1。
- 普通卡：288 张，位于 `card-fronts`；各有出血 PNG、裁切 PNG、WebP 预览。
- 诗人形态卡：18 张，位于 `poet-cards`；6 张原始古风立绘位于 `portraits`。
- 参考卡：10 张，位于 `reference-cards`；裁切及网页预览位于 `reference-previews`。
- 卡背：`card-back.png`，支持旋转 180°；预览位于 `card-back-previews`。
- 无 UI 原画：`clean-art` 包含 72 卷完整母卷及每卷 4 张切片，共 360 个 WebP。

普通卡裁切图为 2080×2880，出血图为 2272×3072，网页预览为 650×900；完整母卷为 8320×2880。以上是导出画布尺寸。连续母卷仍为草稿源放大衍生，普通卡与参考卡保留 `DRAFT / 样张`，不表示原始绘画具有同等分辨率的细节。

`manifest.json` 保存全量卡牌的规则数据、文字、来源、尺寸及 SHA-256；`qa/formal-verification.json` 为全量校验结果；`qa/contact-sheet.png` 为六诗人、八效果与最长文案的 12 张抽样总览。诗人形态卡另有自己的 `poet-cards/manifest.json`。
