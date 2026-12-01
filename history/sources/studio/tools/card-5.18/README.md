# 5.18 实体卡生成器

数据源是 `web-5.12/game-data.js` 暴露的 `POEM47_DATA.pools`，美术源是 `assets/art_v4/manifest.json`。生成器不手抄诗句、颜色、数值、接色、整诗、共鸣或绝艺。

## 运行

```powershell
node tools/card-5.18/card-generator.mjs --profile tools/card-5.18/profiles/original.json --representative
node tools/card-5.18/verify-output.mjs outputs/card-5.18-samples/original
```

正式流水线先做预检，得到 1 张衡制正面、两版卡背和两版各 10 张参考卡；视觉批准前不运行全量：

```powershell
node tools/card-5.18/balance/build-balanced-profile.mjs --check
node tools/card-5.18/production-generator.mjs --preflight --edition both --concurrency 2
node tools/card-5.18/verify-production.mjs outputs/card-5.18-preflight
```

预检批准后的全量命令如下，但不会由预检命令自动触发：

```powershell
node tools/card-5.18/production-generator.mjs --all --edition both --concurrency 2
node tools/card-5.18/verify-production.mjs cards-5.18-original
node tools/card-5.18/verify-production.mjs cards-5.18-balanced
```

生产 runner 将正式目录写到项目根 `cards-5.18-original` / `cards-5.18-balanced`。默认并行度 2，可设 1—4；每张完成后写原子断点，恢复前同时核对文件 hash 与 `renderInputSha256`（卡数据、UI、profile、字体、布局和流水线版本），成功写出原子 manifest 后移除断点。全量模式还以硬链接优先、复制回退的方式生成每版 `clean-art/<诗人>/<诗名>/{master.webp,01.webp..04.webp}`。

衡制 profile 由批准包机械生成并锁定 181 项纯整数覆盖：8 项系统、36 项英雄、137 项卡池。批准 payload SHA-256 为 `bb39bb575f8fdc9e0ee0a5422eaa90633be539fc1f2da5dc8a48181dba6faa52`；任何 5.12 源 hash、old 值、白名单路径或计数漂移都会中止。

默认选择至少 12 张边界样卡，并确保覆盖：6 位诗人、8 种 5.12 FX_META 效果、0/1/2/4 个接色、最长诗题、最长诗句、信息密度最高卡，以及一首完整的 01—04 复拼组。

`--all` 可渲染 288 张，但当前 art_v4 仍是约 2K 草稿源放大，会强制保留 `DRAFT / 样张`标记。本工具不生成 PDF。

## Profile

Profile schema 为 `poemfight-card-profile/v1`。Original 不允许 overrides；Balanced 可提供 `overrides: [{path,value}]`，但每个路径都必须命中迁移审计中的纯数字白名单。任何诗句、颜色、类型、接色、标签或操作顺序修改都会被拒绝。

## 字体和依赖

图像由 Sharp 合成，字形边界由 `@napi-rs/canvas` 使用真实字体测量，再由 Sharp/Pango 栅格化。默认使用当前 Windows 的微软雅黑/宋体；每次输出会在 manifest 记录字体路径和 SHA-256，不把系统字体复制进仓库。可用以下环境变量切换已授权字体：

```text
POEMFIGHT_FONT_SANS
POEMFIGHT_FONT_SANS_BOLD
POEMFIGHT_FONT_SERIF
POEMFIGHT_SHARP_MODULE
POEMFIGHT_CANVAS_MODULE
```

## 输出

- `card-fronts/print-32px-mm`：2080×2880 trim PNG。
- `card-fronts/bleed-3mm`：2272×3072，四边 96 px / 3 mm 出血 PNG。
- `card-fronts/web`：650×900 WebP。
- `stitch-previews`：8320×2880 四卡复拼与 2080×720 轻量预览。
- `manifest.json`：数据、母卷/切片 hash、字体/UI hash、布局、产出和文本 QA。
- `qa/report.json` / `qa/report.md`：尺寸、字段、溢出、覆盖和复拼检查。

中间卡的左右出血直接从同一 8320×2880 母卷的真实相邻区域取样；首尾只在母卷外边缘做像素延展。四张不会各自缩放或独立生图。
