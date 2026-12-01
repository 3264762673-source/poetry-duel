# 诗战 5.18 只读总验收

```powershell
node tools/release-5.18/release-qa.mjs
```

该工具只读取最终交付物，输出：

- `tools/release-5.18/reports/release-report.json`（机器可读）
- `tools/release-5.18/reports/release-report.md`（简明人工报告）

验收项包括两个网页版本的关键入口与静态 JS 语法、两套 288 张卡的 ID/尺寸/样张标识、参考卡与卡背、原典—衡制仅白名单数值差异、每版两份 A3 PDF/布局，以及三份 ZIP 的安全路径、清单、SHA-256 抽检和交付闭包。

它不会调用卡图生成、PDF 生成、ZIP 打包、浏览器或游戏测试。网页测试命令只被列入报告供正式执行；本工具仅用 `node --check` 确认其可被 Node 解析。
