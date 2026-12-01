# 诗战 5.17 连续长卷验收页

这是独立的图片资产 QA 画廊，不包含也不改动玩法规则。通过 HTTP 打开 `index.html` 后，会读取 `assets/art_v4/manifest.js`：

- 上方显示一首诗的 `2600×900` Web 母卷；
- 下方显示四张独立 `650×900` Web 卡；
- 清单为空时显示接入说明，不伪装成已经完成 72 首。

正式 Web 游戏的脚本顺序应为：

```html
<script src="game-data.js"></script>
<script src="../assets/art_v4/manifest.js"></script>
<script src="../web-5.17-shared/inkscroll-runtime-5.17.js"></script>
```

运行层会包装现有 `poemScrollArt(poet,title)`：已接入的诗返回 5.17 静态母卷，未接入的诗继续使用上一版回退图。若卡面希望直接加载独立切片，可调用：

```js
POEM517_INKSCROLL.resolveCard(poet, title, lineIndex); // lineIndex 为 0..3
```
