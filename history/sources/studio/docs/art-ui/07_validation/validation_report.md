# 5.14 美术与 UI 验证报告

日期：2026-09-01

## 结果摘要

- 活动卡池：6 位诗人、18 种形态、72 首诗、288 张句卡。
- 苏轼、李清照：不再被运行时、教学、构筑、旧存档规范化或主动测试引用；专属内容移入可恢复归档。
- Web：72 首诗均由整诗母图按句位裁切；《静夜思》使用光栅横卷，其余 71 首使用同规格程序化横卷兜底。
- Godot：四句共用 `poem_art_path` 母图，`CardView` 用 `AtlasTexture` 按句位裁切；不再显示四张互不连续的句图。
- 卡比：Web 1920×1080 实测 121×168，比例 0.7202；目标 65/90＝0.7222，差异来自 CSS 整像素取整。Godot 基准 199×276，比例 0.7210。
- 五行：金/木/水/火/土均改为图形 + 汉字 + 颜色，不再只靠色相辨认。

## 自动验证

| 验证 | 结果 |
|---|---|
| `node web-5.13/tests/run-all.mjs` | 31 组规则/数据/联机测试全部通过；6 个 JS 文件语法通过 |
| `node tools/validate_art_v2.mjs` | 6 张运行时立绘、1 张 8320×2880 母版、4 张 2080×2880 切片尺寸通过 |
| Godot 4.6.1 `res://scenes/tests/smoke_510.tscn` | 6 人 / 18 形态 / 72 诗 / 288 卡、四卡长卷、8 个界面全部通过 |
| 浏览器控制台 | 无 error 日志 |

Godot 冒烟退出时仍会报告旧测试脚本的 `ObjectDB instances leaked at exit` 警告，但进程以成功码退出，且不属于本次卡图/UI 修改产生的规则或资源错误。

## 响应式实测

| 视口 | 结果 |
|---|---|
| 1920×1080 | 首页、藏诗阁、战斗、图鉴四卡长卷通过；文档宽度无横向溢出 |
| 1320×900 | 手牌 121×168；页面宽 1305/1305，无横向溢出 |
| 720×900 | 手牌 155×214；页面宽 705/705，无横向溢出；手牌与四卡长卷在各自容器内横向滚动 |

## 截图

- `before-after/before_home_1920x1080.png`
- `before-after/after_home_1920x1080.png`
- `before-after/after_deck_1920x1080.png`
- `before-after/after_codex_scroll_1920x1080.png`
- `before-after/after_battle_1920x1080.png`
- `before-after/after_battle_1320x900.png`
- `before-after/after_battle_720x900.png`
- `before-after/after_codex_scroll_720x900.png`

## 尚未冒充完成的部分

《静夜思》的 `master_8320x2880.png` 是把 2129×739 样张放大到精确生产画布，用于验证接缝、切片、构图与 UI；它不是原生 8K 细节成图。其余 71 首具备可玩、可拼接的程序横卷，但高质量光栅绘制仍应按 `06_plans/implementation_plan.md` 分 12 批生产与验收。
