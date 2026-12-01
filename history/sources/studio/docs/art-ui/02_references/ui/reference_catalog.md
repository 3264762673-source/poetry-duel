# UI/UX 参考目录

## 组合与槽位

| 来源 | 经核实事实 | 本项目采用的抽象原则 |
|---|---|---|
| [The Witcher: Old World 官方介绍](https://thewitcheroldworld.com/about-game) | 官方明确以 action card synergy 形成组合 | 下一张为何可接必须紧邻卡牌显示，不能藏进日志 |
| [The Witcher: Old World 教学视频](https://www.youtube.com/watch?v=GhzuFdlTwoQ) | 视频在 23:41 单列 action card combinations | 教学用“预览—打出—结算”三步局部演示 |
| [Sakura Arms 官方规则页](https://furuyoni.sekiseiro.com/re/rules/) | 角色、卡牌、公共状态各有稳定区域 | 角色身份、公开诗稿、手牌和日志分区固定 |
| [Sakura Arms / AEG](https://www.alderac.com/sakura-arms/) | 角色身份卡与小牌组构筑紧密对应 | 诗人立绘负责“我是谁”，句卡负责“我做什么” |
| [Sakura Arms 规则书](https://www.alderac.com/wp-content/uploads/2017/05/sakuraarms_rulebook_web2.pdf) | 固定信息位、资源区和角色参考减少查找成本 | 不让长卷挤占角色区；把它放在公开诗稿与成章层 |

说明：《巫师：旧世界》的可学点是相邻 Combo Extension，不应声称其卡图本身就是拼图；本项目的视觉长卷是自主设计。

## 可访问性与响应式

| 来源 | 采用规则 |
|---|---|
| [WCAG 2.2](https://www.w3.org/TR/WCAG22/) | 正文对比至少 4.5:1；非文字状态至少 3:1；不能只靠颜色 |
| [WCAG 2.2 新增准则](https://www.w3.org/WAI/standards-guidelines/wcag/new-in-22/) | 拖拽必须有单指针替代；最小目标 24×24 CSS px |
| [W3C Focus Appearance](https://www.w3.org/WAI/WCAG22/Understanding/focus-appearance.html) | 水墨动态背景上采用深墨内环 + 米白外环 |
| [Apple UI Design Tips](https://developer.apple.com/design/tips/) | 触控主目标按 44×44 设计；文字不能靠同比例缩卡解决 |
| [Material Responsive UI](https://m1.material.io/layout/responsive-ui.html) | 断点按可用栏宽切换布局模式，而非按设备名硬编码 |

## 社区制作经验的共同结论

1. 先做固定信息网格，再做古风装饰；否则卡面“好看但不能玩”。
2. 装饰只占边角和安全区，不遮住诗句、效果与连接口。
3. 长卷应在完成时显露完整画面；平时卡牌仍须独立可读。
4. 小屏采用“长卷总览 + 单卡检视”，不把 14px 规则文字继续压小。
5. 颜色连接必须同时给出图形和文字，例如“水 ≋ / 可接：木 芽”。
