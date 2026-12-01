# 5.17 连续长卷资产区

正式目录约定：`assets/art_v4/poems/<诗人>/<诗名>/`。5.15、5.16 不读取或改写这里。

## 单诗输入与输出

```text
poems/<诗人>/<诗名>/
  source.png     # 无字连续构图源，必须精确 26:9
  master.webp    # 8320×2880，高质量 WebP q94
  runtime.webp   # 2600×900，WebP q92
  01.webp        # 起，2080×2880，WebP q94
  02.webp        # 承，2080×2880
  03.webp        # 转，2080×2880
  04.webp        # 合，2080×2880
  web/01.webp    # 起，650×900，WebP q91
  web/02.webp
  web/03.webp
  web/04.webp
```

- 从左至右四个等宽重点区对应起、承、转、合，生产分界为 `x=2080 / 4160 / 6240`。
- 画面内不得有诗句、题名、Logo、水印、卡框或 UI；文字与规则由 Web 叠加。
- `2132×738` 是严格 26:9，可作为当前原生构图源并进入 Web 测试；它会被标为 `draft`。
- 最终印刷生产门槛仍为原生 `8320×2880`，不得把低清图放大后宣称为原生 8K。

生成 72 首制作队列：

```powershell
node tools/art-5.17/inkscroll-pipeline.mjs queue
```

随时只读盘点已落盘的源图：

```powershell
node tools/art-5.17/inkscroll-pipeline.mjs status --verbose
```

ImageGen 偶尔输出 2131—2134×737—738 的近似比例。先运行安全归一化：

```powershell
node tools/art-5.17/inkscroll-pipeline.mjs normalize --dry-run
node tools/art-5.17/inkscroll-pipeline.mjs normalize
```

只有相对 26:9 偏差不超过 0.5% 的图片会处理。工具先以排他方式保存 `source-original.png`（已存在则保留），再从中心纯裁切到最大的 `26k×9k` 区域并写回 `source.png`；不会 resize、拉伸、补像素或覆盖原始备份。明显比例错误仍会拒绝。可用 `--x-anchor left|center|right` 与 `--y-anchor top|center|bottom` 指定保留哪一侧。

完成一张 `source.png` 后接入：

```powershell
node tools/art-5.17/inkscroll-pipeline.mjs ingest --input "assets/art_v4/poems/李白/静夜思/source.png" --poet "李白" --title "静夜思" --draft
```

工具不会降低任何输出尺寸。它先建立 8320×2880 与 2600×900 两层标准 RGBA 平面，再让母卷和四切片直接从各自同一平面分别编码，避免有损文件二次转码。清单记录平面 SHA-256、每卡源区间、源区间 SHA-256、固定 WebP 参数、文件体积，并做严格几何校验和解码后近似复拼校验（全局 RMSE、切线带 RMSE、P99、最大通道差）。

编码与体积基准：

```powershell
node tools/art-5.17/benchmark-encoding.mjs
```

单诗衍生文件（不含 `source.png`）以 15—25 MiB 为规划区间；超过 25 MiB 会写入警告，但工具不会偷偷降尺寸或质量。72 首最终完整校验同时执行总量上限。最终验收：

```powershell
node tools/art-5.17/inkscroll-pipeline.mjs verify --complete --production
```

默认不覆盖已有导出；只有显式 `--replace` 才会替换。处理先在单诗目录的临时构建区完成并通过复拼，再发布最终文件，失败不会先删除旧资产或 `source.png`。
