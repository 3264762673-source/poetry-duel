# 诗战 5.18 总验收报告

- 时间：2026-09-01T21:38:35.366Z
- 项目：`D:\个人作品\来自C盘\Desktop\游概作业版本\2.0\godotpoemfight`
- 结果：PASS（8/8）

| 验收项 | 结果 |
| --- | --- |
| 项目根目录存在 | PASS |
| 两版网页关键文件与既有测试可静态调用 | PASS |
| 原典全卡、参考卡与卡背 | PASS |
| 衡制全卡、参考卡与卡背 | PASS |
| O/B 同源字段，B 仅白名单数值 | PASS |
| 原典两份 A3 PDF 与 layout | PASS |
| 衡制两份 A3 PDF 与 layout | PASS |
| 三份 ZIP、manifest/SHA、安全路径与交付闭包 | PASS |
## 说明

- 本工具不生成卡图、不渲染 PDF、不打包 ZIP，也不运行网页游戏测试。
- 图像仅读取文件头/manifest；ZIP 仅读取目录、清单并做少量 SHA-256 抽检。
