# 诗战 5.10 交付索引

## 三个入口

- 主网页版：`web-5.10/index.html`
- 五玩法总入口：`web-5.10-variants/index.html`
- Godot Windows 成品：`build/5.10-win64/诗战5.10-曲水对令.exe`

主网页版与五个玩法均保持 HTML、CSS、JavaScript 分离；Godot 的规则、数据、界面场景和复用组件也保持分层，便于继续替换数值、美术与交互。

## 主版本 5.10

- 只读继承4.7的72首诗、288张卡，新增苏轼、李清照各4首，合计8位诗人、80首诗、320张诗句牌。
- 每位诗人有3种形态、3点研习分配及4诗/16卡构筑；诗人被动与AI权重已分别校准。
- 最终规则采用R13「三句引章」：同诗第1、2、3句在同回合依序成功且未被驳，第4句优先从手牌、其次从诗囊自动落下；第4句不可驳、仍可和，只触发一次成章。
- 网页版包含90秒引导、规则页、构筑确认、单机AI、完整承/和/驳、中心提示、卡牌动效、转场、结算、程序化音效、WebGL水墨背景及真实WebSocket房主权威联机。
- 320张网页版诗句均有独立可编辑SVG水墨底图；4首重点诗篇使用生成式PNG覆盖。新增美术可用 `node tools/generate_web510_art.js` 重建，提示词与生成方式见 `assets/generated_assets_manifest.md`。

平衡脚本保留R1至R14。最终R13每轮1120局的复现结果：成章对局率25.3%，平均11.86回合，线上估时4.96分钟，线下估时12.57分钟，平局2.6%，八诗人决胜胜率47.8%–52.8%。这证明当前数值进入预设验收区间，但不替代目标人群的真人盲测。

## 五个独立玩法

1. `stance-duel` / 花间问锋：雅、烈架势与三档距离。
2. `banquet-roles` / 长安夜宴：公开身份与每轮宴中事件。
3. `twin-poets` / 双璧联吟：双诗人前后阵、换位与协吟。
4. `verse-court` / 诗府竞章：灵感费用与三个篇章席位。
5. `feihua-wager` / 飞花暗令：公共题目、暗置诗句与墨筹押注。

五款均独立可玩，读取4.7完整288张诗句，包含规则、引导、音效、AI、胜负/平局结算和重开；已做1920×1080截图回归及窄卡长文本裁切修复。

## 运行与联机

在项目根目录启动静态服务：

```powershell
node tools/static_server.mjs 8058
```

打开：

- `http://127.0.0.1:8058/web-5.10/`
- `http://127.0.0.1:8058/web-5.10-variants/`

启动联机中继：

```powershell
cd server
npm install
npm test
npm start
```

本机中继地址为 `ws://127.0.0.1:8787`；公网HTTPS网页应配套使用 `wss://`。

网页端已实现完整5.10逐句响应联机。Godot 保留房主权威创建/加入、暗置、校验、隐藏快照、心跳与断线，并可权威结算按“不应”落定后的三句引章；但Godot远端逐句承/和/驳尚未完成全量同步，界面与 `README.md` 已明确标注兼容模式。

## 验收命令

```powershell
node web-5.10/tests/rules.test.js
node web-5.10/tests/data.test.js
node web-5.10/tests/netcode.test.js
node web-5.10/tests/balance-sim.js
cd web-5.10-variants; npm test
cd ../server; npm test
```

Godot默认与显式烟测均输出：

```text
SMOKE 5.10 PASS: 8 poets, 24 heroes, 80 poems, 320 cards, 全量卡图, 承/和/驳/三句引章/换韵/六巡, 8 screens
```

Windows包信息：

- 大小：142,143,800 bytes（135.56 MiB）
- File/Product Version：5.10.0.0
- SHA-256：`73FDC558B70443F6EBB0C723499A894FF6C3756BBB3EC989FAF3B4118980C8F3`
- 原4.7包未覆盖。

主要1920×1080验收截图位于 `analysis/screenshots/`，包括主网页首页、规则、构筑、引导、战斗、新诗人构筑/战斗，以及五个独立玩法修正版。
