# 诗战历史版本

这里保存从早期独立 HTML 到 6.4 长安诗宴的游戏文件。33 组快照共引用 19,822 个文件，按 SHA-256 合并为 3,987 份不同内容。快照区分工作目录、实际发出的压缩包和原生运行包。同号包有时使用不同牌桌或数值；恢复时选具体 ID。

## 查找版本

| 想打开的版本 | 快照 ID | 还原后的入口 |
|---|---|---|
| 旧版、0.5、0.6、0.7、0.8、0.9、2.0、3.0、4.0 | `early` | 对应的 HTML；五行版和典藏版按原文件名保存。另有「旧版本」与「构建源码」 |
| 4.5、4.7 网页；5.8 至 6.4 的 Godot 项目树 | `studio` | 根目录独立 HTML、`project.godot` 和 `web-*/index.html` |
| 5.10 五玩法 / 5.12 / 5.13 | `web510-release`、`web512-release`、`studio` | 5.10 另有宴席身份、飞花令、架势、双诗人和诗庭分支 |
| 5.15、5.16、5.17 的发布快照 | `web-515-delivery`、`web-516-delivery`、`web-517-delivery` | `web-*/index.html`；包含对应时期的画风分支与共享加载器 |
| 5.18 原始/平衡版、选版门户 | `web518-delivery`、`web518-full` | `web-5.18-portal/index.html`；后者还含网页用卡图 |
| 5.20last | `v520`、`release-520-small`、`release-520` | `index.html`；要看完整网页卡图选 `release-520` |
| 6.0.1 | `release-3` 普通版、`release-1` 三维修订版、`release-2` 书案交互版、`v601` 工作目录 | `Start-6.0.1.cmd` |
| 6.2 | `v62` | `Start-6.2.cmd` |
| 6.3 | `release-4` 卡牌书案整合版、`release-5` 平衡微调版、`v63` 工作目录 | `Start-6.3.cmd` |
| 6.35 | `v635`、`release-6` 留诗待成实验包 | `Start-6.35test.cmd` |
| 6.4 | `release-7` 形态实验包、`v64` 最后工作目录 | `Start-6.4test.cmd`。`v64` 还提供 `Start-Cardbacks.cmd` 与 `Start-Yueyan.cmd` |
| Godot 4.7、5.10、5.12、5.15 的 Windows 构建 | `native47`、`native510`、`native201`、`native202`、`native515` | 对应 EXE 或 BAT。另保留 ZIP 发布快照 `native510-zip`、`native-release-1`、`native-release-2` |
| 较早的 Godot 工程备份；已退出正式池的宋诗 | `studio-original`、`studio` | `project.godot`；后者的 `archive/removed_song_poets_2026-09-01/` 含退役数据 |

每组文件的来源、数量和网页入口见 [完整目录](catalogue.json)。筛选重复包时保留文件差异，例如 6.0.1 的三维修订包与工作目录有 8 个同路径文件内容不同，6.3 卡牌书案包有 11 个。内容相同的包名也可单独恢复。

## 还原与检查

在仓库根目录使用标准 Python 3.9 或以上版本。还原目录必须是新路径。

```sh
python history/restore.py --list
python history/restore.py --restore v64 --to ../poetry-duel-6.4
python history/restore.py --verify
```

Windows 可以直接使用还原目录中的启动器。其他系统安装 Node，可在还原的 6.4 目录运行 `node web-6.4-yueyan/tools/launch.cjs --no-open`。如果要运行开发测试，按相应版本的锁文件安装依赖；某些跨版本数值测试还需把 6.3 与 6.4 分别恢复到同一父目录下的 `6.3` 与 `6.4test`。

逐文件清单位于 [manifests](manifests/)。可阅读的源码保存在 [sources](sources/) 中第一次出现该内容的位置；相同字节在其他快照通过校验值引用。二进制数据以不超过 12 MiB 的原始分块压缩存放；还原时依次解压并核对分块与整文件哈希。所需内容随仓库保存，恢复过程可离线运行。重新从原工作区生产快照需要 Python 3.11 或以上，构建器在 [tools/catalogue.py](tools/catalogue.py)。

## 范围

归档保留游戏源码、数据、运行时美术、原生发行文件、必要的本地运行程序，以及 6.4 交互案实际引用的截图。清理了重复 ZIP、依赖安装目录、引擎导入缓存、浏览器测试用户目录和进程日志。线下卡牌印刷出血稿、重复印前母图、个人材料及其他投稿项目另存于原工作区；网页用卡图、规则和游玩入口在对应快照内。校验覆盖归档内容的逐字节一致性，较早的 Windows 可执行程序未逐版进行系统兼容测试。
