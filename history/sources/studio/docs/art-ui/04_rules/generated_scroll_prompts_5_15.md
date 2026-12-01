# 诗战 5.15 生成式母卷提示词与来源记录

## 使用范围

本轮使用内置 ImageGen 生成 5 首新的代表性连续母卷，并沿用上一轮同流程生成的李白《静夜思》。六张图都作为“一首诗一张横卷”的源图：运行时只改变横向裁切位置，四张卡按 1→4 可复原为连续长卷。

这份记录用于复现美术方向，不授权模仿在世画师或复制受保护作品。参考作品仅拆解构图、色彩、留白、材质和视觉层级；输出要求为原创中国水墨幻想插画。

## 共用母提示词

```text
Use case: stylized-concept.
Asset type: seamless four-card mother-scroll illustration for game 《诗战》.
Create one original ultra-wide Chinese ink-wash fantasy panorama, aspect ratio about 2.89:1, designed as an 8320×2880 mother image for four equal vertical card crops.
The complete panorama must read as one continuous horizontal handscroll, while each quarter has an independent readable focal point. Preserve continuous horizon, terrain, cloud, water, mist, light direction, pigment texture and ink rhythm across all three crop seams. Keep faces, hands and key props away from seams. Chinese ink, mineral pigments, restrained anime-readable silhouettes, cinematic atmosphere, elegant negative space, high readability at card size.
No text, no calligraphy, no border, no card frame, no logo, no watermark, no modern objects, no franchise characters, no named-artist imitation.
```

## 分诗场景提示

### 李白《静夜思》

夜色客舍由左向右过渡为月光、霜白庭地、抬头望月与远山故乡。靛蓝、银白、微暖灯色；孤旅安静而非悲惨。四段焦点分别是窗灯与床前、霜光庭院、举头人物剪影、远山归乡意象。

源图：`assets/art_v2/poems/李白/静夜思/source.png`

### 杜甫《春望》

春日长安残城，断垣仍立，草木过深，花瓣含露如泪，惊鸟掠过烽火，远处家书与白发诗人形成末段焦点。灰青、土褐、压低朱红；沉郁克制，不直接描画血腥。

源图：`assets/art_v2/poems/杜甫/春望/source.png`

### 王维《山居秋暝》

空山新雨后的秋暮，从湿润松林、松间明月、清泉石上、浣女竹影与渔舟莲动顺滑展开。青绿、月白、墨蓝，气氛澄澈禅静；人物保持小尺度、剪影化。

源图：`assets/art_v2/poems/王维/山居秋暝/source.png`

### 白居易《钱塘湖春行》

早春西湖长卷，从孤山寺与贾亭水面、低云春水、早莺争暖树与新燕衔泥、浅草没马蹄、绿杨阴里的白沙堤渐次展开。明净青绿、暖金、淡粉；轻快但不甜腻。

源图：`assets/art_v2/poems/白居易/钱塘湖春行/source.png`

### 贾岛《题李凝幽居》

月下幽居与寻访路径：稀疏古木、荒园小径、僧人推敲门扉、过桥分野色、移石动云根。冷灰、墨绿、月白；大量留白与硬朗枯笔，突出“苦吟推敲”的寂静张力。

源图：`assets/art_v2/poems/贾岛/题李凝幽居/source.png`

### 高适《别董大·其一》

塞外送别横卷：千里黄云遮住白日、北风卷雪、雁阵横空、两位旅人于驿道分别，末段以开阔天际表达“天下谁人不识君”的豪迈。沙金、雪白、铁灰、少量暖红；苍凉而昂扬。

源图：`assets/art_v2/poems/高适/别董大·其一/source.png`

## 生产约束

1. 先生成无文字母卷，再由程序叠加卡名、诗句、五行、接色、句效和句位，避免生成式文字错误。
2. 关键人物、面部、手和武器不得跨越 25%、50%、75% 三条裁切线。
3. 四段必须共享地平线、光源和天气；段落可以换焦点，不能换画风。
4. 单诗内部只使用一个母卷，禁止四张卡分别生成后硬拼。
5. 输出链：源图 → 2600×900 运行母卷 → 8320×2880 无损 WebP 母版 → 四张 2080×2880 单卡。
6. 对导出后的四卡做 RGBA 逐字节重拼校验；只有与母版完全一致才可进入交付包。

## 完成度说明

- 六首代表诗使用生成式横卷源图，其中《静夜思》另有原生 8320×2880 母版。
- 其余 66 首采用项目既有 SVG 连续画面，按统一流程导出为尺寸合规的母卷和单卡；它们是无缝、可用的生产资产，但不是原生 8K 逐首重绘。
- 最终卡图包以 `manifest.json` 和 `manifest.csv` 记录每项来源、尺寸、SHA-256 和重拼结果。
