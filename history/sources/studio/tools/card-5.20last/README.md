# 诗战 5.20last 卡图流水线

在项目根目录运行：

```powershell
node tools/card-5.20last/production-generator.mjs --preflight --edition balanced --concurrency 2
node tools/card-5.20last/verify-production.mjs outputs/card-5.20last-preflight/balanced
node tools/card-5.20last/production-generator.mjs --all --edition balanced --concurrency 2
node tools/card-5.20last/verify-production.mjs cards-5.20last
```

正式输出为 `cards-5.20last`。每张普通卡提供 2272×3072 PNG 出血图、2080×2880 PNG 裁切图、650×900 WebP 预览，共 288 张。另有 10 张参考卡、1 张双向卡背，以及 72 卷无 UI 母卷与 288 张无 UI 切片。诗人卡由同目录的独立脚本负责。

规则结构来自 `web-5.12/game-data.js`，数值应用已批准的 181 项覆盖：8 项系统、36 项形态、137 项卡池。`profiles/balanced.json` 只更新成品版号及卡号前缀，批准覆盖与哈希保持一致；`profiles/original.json` 仅用于内部非数值字段对照。高适追加破军固定为 1。

古风画面复用 `assets/art_v4`，宣纸和印章框架复用 `assets/ui-5.18` 的颜色及符号。5.20last 使用独立 renderer，版号印章分为 `5.20` 和 `last` 两行，页脚保留完整版本号。参考卡页脚位于裁切范围内，规则条目保留显式换行。

原画仍属草稿源衍生图，成品保留 `DRAFT / 样张`。2080×2880 / 8320×2880 是导出画布尺寸，不代表原始绘画具备同等细节。

`manifest.json` 记录源文件、181 项覆盖、每张图的文字、尺寸、SHA-256 和质量事实。`qa/formal-verification.json` 验证源文件及覆盖哈希、所有规则文本、所有成品尺寸和哈希、原画来源、卡号、版号与字形裁切边界。生产支持有界并行和按渲染输入哈希断点续作，不修改旧版卡图。
