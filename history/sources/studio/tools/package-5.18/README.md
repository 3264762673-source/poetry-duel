# 5.18 跨版本 ZIP64 交付打包

一次运行会生成一份网站 ZIP 和一份全卡图 ZIP；只有提供 `--print-root` 时，才额外生成可选的完整交付 ZIP。所有源文件保留项目相对路径，因此网站包解压后可直接从 `web-5.18-portal/index.html` 启动门户，或打开两个版本的各自 `index.html`。

```powershell
$py = 'C:\path\to\workspace-python.exe'
& $py tools/package-5.18/package_delivery.py --project-root . --output-dir deliverables/5.18

# 如果 PDF 已完成并验收，请直接改用这一条；不要先运行上一条，
# 因为流水线会拒绝覆盖已经存在的网站包与卡图包：
& $py tools/package-5.18/package_delivery.py --project-root . --print-root outputs/print-5.18 --output-dir deliverables/5.18
```

输出名称固定为：

- `poemfight-5.18-website.zip`
- `poemfight-5.18-all-card-images.zip`
- `poemfight-5.18-complete-delivery.zip`（仅 `--print-root`）

网站 ZIP 包含 `web-5.18-portal`、两个 5.18 版本、`web-5.18-shared`、实际引用的 `web-5.17-shared/inkscroll-runtime-5.17.js`、`assets/art_v4/manifest.js`/`manifest.json`、288 张网页切片、72 张连续长卷 `runtime.webp` 和门户链接的 `docs/design-5.18`。它不打包 art 的 master、print 或 source 资源。

全卡图 ZIP 同时包含 `cards-5.18-original` 与 `cards-5.18-balanced`。运行前会硬性验证每版 `manifest.json`、trim/bleed/web 各 288 张成品、10 张参考卡、1 张卡背，以及 72 张无 UI 母卷与 288 张无 UI 四切片；网站侧会验证关键入口、288 张网页切片、72 张连续长卷，以及所有真实的项目内静态依赖均已进入同一 ZIP。门户指向同级 ZIP/PDF 的下载链接属于独立交付物，不会递归塞进网站 ZIP。

每个 ZIP 都使用 ZIP64 兼容写入，内含 `DELIVERY_MANIFEST.json` 和 `SHA256SUMS`。默认在写完后于临时目录安全解压并逐文件校验大小与 SHA-256；只在调试紧急情况用 `--skip-smoke`。缓存、样张/预览、中间临时稿、失败稿、测试与 `node_modules` 均被排除。输出已存在时脚本拒绝覆盖。
