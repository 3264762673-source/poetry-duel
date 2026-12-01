# 5.18 印刷 PDF 流水线

此目录只处理已经完成的卡图，绝不重新生成卡面。每个版本必须单独运行、单独印刷：`original` 与 `balanced` 不可混用。

## 输入约定

- `cards-5.18-original/` 或 `cards-5.18-balanced/`
- `card-fronts/bleed-3mm/**/*.png`：恰好 288 张、每张 `2272 x 3072` PNG（71 x 96 mm，含 3 mm 出血）
- 根目录 `manifest.json`；有 `cards`、`cardCount` 或 `counts.cards` 时必须声明 288
- 一张文件名含 `back` 的 `2272 x 3072` PNG 卡背，或以 `--card-back` 指定
- 用 `--reference-dir` 加入恰好 10 张参考卡；同样必须为 `2272 x 3072` PNG

请使用工作区依赖所提供的 Python，而不是假定 `python` 位于 PATH。示例把它放在环境变量中：

```powershell
$py = 'C:\path\to\workspace-python.exe'
& $py tools/print-5.18/build_print_pdf.py --edition original --input-root cards-5.18-original --reference-dir cards-5.18-original/reference-cards --output-dir outputs/print-5.18/original
& $py tools/print-5.18/check_print_pdf.py --layout outputs/print-5.18/original/poemfight-5.18-original-print-layout.json
```

生成器拒绝覆盖既有 PDF 或布局清单。它输出正面和背面两份 A3 PDF；每页 A3 竖向、`3 x 4`，每个位置正好为 71 x 96 mm 出血图。每版 `288 + 10 = 298` 张，正反面各 25 页；末页余 2 个空槽。裁切线位于 65 x 90 mm trim 边界，并留在 3 mm 出血范围内。

## 印刷设置

- 纸张：A3，纵向，100% / Actual size（不要 "Fit to page"）。
- 双面：**长边翻转**（long-edge flip）。A3 纵向从长边翻面时，实体左右列会互换。
- 背面 PDF 已做镜像列顺序 `3, 2, 1`；不可再在打印机驱动中镜像。
- 必须以同一版本的正面 PDF 与背面 PDF 配对；页眉同时含版本、页码和 `DO NOT MIX EDITIONS`。

## Poppler 渲染交接

自检不会渲染，但可检查一个预先创建的渲染目录并打印下一步命令：

```powershell
New-Item -ItemType Directory -Force outputs/pdf-qa-5.18/original | Out-Null
& $py tools/print-5.18/check_print_pdf.py --layout outputs/print-5.18/original/poemfight-5.18-original-print-layout.json --render-dir outputs/pdf-qa-5.18/original
```

按脚本打印的两条 `pdftoppm` 命令渲染后，再做人工抽样查看裁切线、首尾页和双面配对。
