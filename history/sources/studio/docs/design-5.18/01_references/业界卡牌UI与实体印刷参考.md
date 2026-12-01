# 业界卡牌 UI 与实体印刷参考

> 检索日期：2026-09-02（Asia/Shanghai）  
> 研究范围：为《诗战》5.18 后续的**实体卡 UI**与**轻策略卡牌体验**建立参考边界。本文件只做研究与验证框架，**不构成 UI 设计稿、规则改动或代码任务**。  
> 证据标记：**[事实]** 可由官方规则、产品页、规范或论文核验；**[来源观点]** 为作者/机构的经验主张；**[推论]** 为对《诗战》后续阶段可测试的迁移，不是既定设计决定。  
> 互动数据：本任务只记录视频可核验的标题、作者与链接；**不记录也不推测播放量、点赞量。**

---

## 一页结论

1. **实体卡的首要任务是“立即做对当前动作”，不是展示尽可能多的世界观。**《万智牌》的卡框改版明确把标题可读性、深浅对比、关键数值与规则文字空间置于装饰性框纹之前；《ONE PIECE CARD GAME》《Weiß Schwarz》《Vanguard》的官方规则也都把卡面拆成固定、可指认的信息区。[事实]
2. **轻策略的深度应放在“何时、对谁、用哪一张”，而不是让每张卡新增一套读法。**《宝可梦集换式卡牌游戏》的分级教学、预构筑与桌面引导，以及《Riftbound》以正面可见的 Legend/Champion 承担构筑身份，都是“先给玩家可抓住的核心，再逐层加入选择”的实例。[事实] [推论]
3. **颜色是加速扫读的助力，绝不能是唯一规则语言。**W3C 的可及性原则要求以文字、形状、位置等补足颜色；RNIB、USWDS 同样强调图标须清楚、同义且配套文字。对实体卡而言，建议采用“**颜色 + 轮廓/纹样 + 短标签 + 固定位置**”的冗余编码，而不是只靠红绿蓝紫。[事实] [推论]
4. **“卡面上有更多可见信息”不等于更易懂。**儿童工作记忆与视觉提示研究显示，处理项目增多会加重负荷；提示有效的前提是帮助玩家找到重点。卡面应先建立稳定信息层级，再谨慎增添图标、关键词、底纹与数值。[事实] [推论]
5. **印刷文件应从一开始就区分 bleed / trim / safe。**多家印厂的模板都要求约 1/8 in（3.175 mm）出血与内安全区，并警示细等宽边框会放大裁切偏差；但这只是常见起点，最终必须服从选定印厂、卡尺寸、圆角和后加工模板。[事实]
6. **不能把成熟 TCG 的全部复杂度移入《诗战》。**60/50 张牌库、多资源区、反应时点、私有术语、超小正文、多个数值与高频例外，均会与“实体上手快、轻策略、诗句阅读本身已占认知负荷”的目标冲突。[推论]

---

## 1. 名称消歧与研究边界

### 1.1 “一决”不是 ONE PIECE CARD GAME 的中文别称

- **[事实]** 本次核验到的《一决》是**卡游原创国风 TCG《一决·三国对战卡牌》**；卡游官方账号的发布转载明确写为“卡游原创国风 TCG《一决》三国对战卡牌预组&补充包”，而其官方账号的“玩法指南”标签同时包含“一决对战卡牌 / 卡游 / TCG / 三国”。[卡游官方账号发布转载](https://www.sina.cn/news/detail/5167230431266515.html)；[官方账号玩法指南](https://www.weibo.com/7966451474/Py2uXmDgT)
- **[事实]** 它与万代的 **ONE PIECE CARD GAME** 是两款不同的产品；后者的官方规则手册使用 Leader、Character、Event、Stage、DON!! 等术语。[ONE PIECE 官方规则手册 v1.11](https://asia-en.onepiece-cardgame.com/pdf/manuel_en.pdf?v02=)
- **[研究边界]** 未检索到稳定、完整、公开且可逐页核验的《一决》官方综合规则书。因此，本报告只把《一决》用于**中文原创 TCG 的产品身份与官方教学/问答渠道**参考，不将其机制细节当作可复用的平衡或 UI 事实。

### 1.2 不能把屏幕规范直接当作印刷合规

- **[事实]** WCAG 2.2 的 4.5:1、3:1 等数值为网页/界面的对比规范；纸张白度、油墨、覆膜、环境光、反射与卡牌实际观看距离均可能改变实体可读性。[WCAG 2.2](https://www.w3.org/TR/WCAG22/)
- **[推论]** 它们适合作为数字源文件和灰阶审图的**检查起点**，不能替代 CMYK 实样、目标用户实物测试及印厂打样签样。

---

## 2. 参考卡牌作品：能借什么、不能照搬什么

### 2.1 Pokémon Trading Card Game（宝可梦集换式卡牌游戏）

- **[事实]** 官方将标准对局描述为 60 张卡牌的策略对战，也明确提供不同水平的场景；面向初学者的 `My First Battle` 使用迷你牌组与简化规则，推荐给 6 岁以上；`Battle Academy` 提供两人用棋盘、教程指南、预构筑牌组和配件。[Pokémon Parents：Trading Card Game](https://parents.pokemon.com/en-us/trading-card-game/)；[公司卡牌业务页](https://corporate.pokemon.co.jp/en/business/cardgame/)
- **[事实]** 官方 Play Lab 把新手路径拆为“认识属性的 Poké Catch → Catch & Attack → 30 张演示牌组对战 → 数字版演示”；其中第一级 5–10 分钟、30 张牌组用于引入更复杂动作。[Play Lab](https://play.pokemon.com/en-us/play-lab/)
- **[事实]** Pokémon Company 说明其卡牌在全球使用统一插画，目标之一是让不同语言玩家一眼识别卡的特征与能力；同时也承认低龄儿童可先以收藏和图像兴趣进入，而非先构筑牌组。[公司卡牌业务页](https://corporate.pokemon.co.jp/en/business/cardgame/)
- **[推论]** 可借鉴的是**分层的第一局**：先用少量、可完成的动作建立“我能看懂卡并完成一件事”的成功经验；再逐步引入更复杂的连携、构筑或诗题选择。实体教学可借鉴棋盘/桌垫作为外部记忆，而不是把所有流程塞进卡面。
- **不可照搬**：60 张牌库、奖赏卡、进化链、能量附件节奏与完整赛事生态都不适合直接承担《诗战》轻策略原型的第一局。

### 2.2 Yu-Gi-Oh! TRADING CARD GAME（游戏王）

- **[事实]** Konami 官方规则页提供正式规则书、入门指南，并把 `Speed Duel` 明确定位为“易于学习、适合作为 Yu-Gi-Oh! TCG 入门”的规则集。[Rulebook & Beginner’s Guide](https://www.yugioh-card.com/en/rulebook/)
- **[推论]** 最可迁移的不是主规则的卡面复杂度，而是“**同一主题可有低摩擦入口**”的产品思路：先让新玩家用缩减规则集或有限功能卡体验核心，再决定是否开放进阶卡池与条件链。
- **不可照搬**：怪兽/魔法/陷阱、多种额外牌组与长效果文本对战的复杂度，不能作为《诗战》实体轻策略的正文密度基准；更不能把“行文像法律条文”误当作专业感。

### 2.3 Magic: The Gathering（万智牌）

- **[来源观点]** Mark Rosewater 对卡框改版的官方回顾称，旧卡框的问题包括标题字体远看难读、浅色文字在深底上难读、关键攻防数值缺乏强调、框体占用过多有限面积；改版选择了可远读的标题字体、深字浅底、独立的关键数值框，并把空间让给插画、名称、类别和规则栏。[Frames of Reference](https://magic.wizards.com/en/news/making-magic/frames-reference-2003-01-27)
- **[来源观点]** 同一设计负责人把复杂度区分为：单卡是否看得懂的“理解复杂度”、多区域/多卡互动的“盘面复杂度”、以及最优使用方式的“策略复杂度”。他同时说明，实体追踪负担可用专用 token 作为记忆辅助。[The Grand Experiment](https://magic.wizards.com/en/news/making-magic/grand-experiment-2020-05-25)
- **[推论]** 《诗战》后续应把**身份、费用/前置、核心效果、关键数值/状态**分别放在长期稳定的位置；若存在持续状态，应优先使用可触摸、可见的外部标记或桌面区，而不是要求玩家记住卡外的隐含状态。策略深度应更多来自“什么时候出、怎样配、是否保留”，而不是读懂一张密集卡。
- **不可照搬**：万智牌完整牌张规则文本、堆叠/响应系统、跨区互动和巨量历史卡池只适合进阶生态，不能变成短局实体卡的默认认知负担。

### 2.4 ONE PIECE CARD GAME（一张“领导者”带动整套可读结构）

- **[事实]** 官方手册将卡牌分为 Leader、Character、Event、Stage 与 DON!!，并在示例上逐项标出 `颜色、卡种、名称、费用、战力、Counter、效果、类型、编号、稀有度、Block Icon` 等字段；这些字段以类型为单位保持稳定位置。[官方规则手册 v1.11，第 2–5 页](https://asia-en.onepiece-cardgame.com/pdf/manuel_en.pdf?v02=)
- **[事实]** 每位玩家以 1 张正面 Leader 为牌组中心；50 张主牌组只能使用含该 Leader 颜色的牌，并另有 10 张 DON!! 资源牌组。手册还建议每位玩家使用 play sheet。[官方规则手册 v1.11，第 6–10 页](https://asia-en.onepiece-cardgame.com/pdf/manuel_en.pdf?v02=)
- **[推论]** 对轻策略卡牌，正面、可见的“本局身份/主题”可提供玩家的第一层方向；一条**可见、规则稳定、数量有限**的资源或进度线，通常比每张卡都另立资源规则更容易扫读。Play sheet/桌垫也可承接区域与资源含义，降低卡面说明压力。
- **不可照搬**：50 张构筑、额外 10 张资源牌组、战斗 Counter、频繁横置与反应步骤会明显拉高新手解释与实体桌面操作成本。

### 2.5 《一决·三国对战卡牌》（卡游）

- **[事实]** 可稳定确认的公开一级信息为：它是卡游的原创国风三国 TCG，已有预组与补充包；官方账号持续以“玩法指南/问答”形式发布规则说明。[卡游官方发布转载](https://www.sina.cn/news/detail/5167230431266515.html)；[官方账号玩法指南](https://www.weibo.com/7966451474/Py2uXmDgT)
- **[推论]** 对《诗战》最有价值的是**本土题材不必牺牲竞技卡牌的产品语言**这一方向性参考：题材、插画、术语和玩法说明可以同属一个世界观，但仍需明确标识“卡种/动作/状态”。
- **不可照搬 / 证据边界**：因没有稳定的完整官方规则书可供本报告逐项核验，不应从社区转述中推导其数值、牌组规模、回合结构或卡面成功经验；待获取正式规则书与高清实体样卡后再进行专项拆解。

### 2.6 Weiß Schwarz（魏斯·施瓦茨）

- **[事实]** Bushiroad 的新手页将卡分为 Character、Event、Climax 三种，并用逐项图解说明 Character 的 `等级、费用、战力、Soul、特征、颜色、文本、Trigger Icon` 等区域；页面另给出 8 个桌面区域的 playmat 说明。[For Beginners](https://en.ws-tcg.com/about/)
- **[事实]** 其综合规则的“Card Information”章列出 11 个卡面字段（包括名称、等级、费用、图标、文本、战力、Soul、Trait、颜色），并明确插画/风味文案通常不承载规则意义。[Comprehensive Rules](https://en.ws-tcg.com/wp/wp-content/uploads/20211129115626/5ec1766f6ae2372a830812b0b2b1a5fb.pdf)
- **[推论]** 可借鉴“**规则信息与插画/风味分离**”以及“同类字段不换位置”的纪律。图标适合承接反复出现、可形成肌肉记忆的少量动作；它不应代替第一次见到时的文字解释。
- **不可照搬**：双语卡名、50 张牌组、多区桌垫、等级/费用/触发/数值并列，恰好是卡面信息过密的反例。若《诗战》复制其字段数量，诗句文本的阅读空间会首先被挤压。

### 2.7 Cardfight!! Vanguard（卡牌战斗先导者）

- **[事实]** 官方综合规则在“Card Information”中以 16 个编号说明卡面字段：`Name、Clan、Race、Grade、Power、Shield、Critical、Trigger Icon、Type、Skill Icon、Text、Flavor、Special Icon、Nation、Art、Collection Data`。[Comprehensive Rules v4.52](https://en.cf-vanguard.com/wordpress/wp-content/uploads/Cardfight-Vanguard-Comprehensive-Rules-4.52.pdf)
- **[事实]** 官方 Trial Deck 产品同时附带 50 张预构筑、Power Counters、play sheet 与 First Guide，说明复杂卡牌也必须借助外部物料降低进入门槛。[Title Trial Deck 03 “SHAMAN KING”](https://en.cf-vanguard.com/products/dttd03/)
- **[推论]** 这个案例的正面启示是：若信息确有必要，必须具备**固定位置、固定图标、固定读法**；第二个启示是把计数、区域和教学放到卡外。它也是“字段总量应被严格预算”的警示样本。
- **不可照搬**：16 字段、联盟/种族/等级/护盾/暴击/触发等多层标签不适合以同等权重进入诗词轻策略卡。收藏/编号信息应与战斗判断区隔，避免和核心诗句竞争注意力。

### 2.8 Riftbound: League of Legends Trading Card Game（符文战场）

- **[事实]** 官方入门页介绍：玩家先选 Champion Legend；它决定 Champion 及牌组可用 domains，Champion 正面开始于桌面。胜利通过争夺 Battlefield 获得分数，资源由单独 Rune Deck 提供；官方同时强调可从预构筑牌组开始。[How to Play: Get Started](https://playriftbound.com/es-es/news/rules-and-releases/how-to-play-get-started/)
- **[事实]** 官方首页提供 Champion Decks 以及为 2–4 人入门而设的 Proving Grounds；规则中心单列 Core Rules、Tournament Rules、FAQ、Errata，说明实体卡文字的一致性与更新通道不可缺失。[官方首页](https://playriftbound.com/en-us/)；[Rules Hub](https://playriftbound.com/en-us/rules-hub/)
- **[推论]** 可借鉴的是“**一个正面身份 + 一句清晰胜利进度 + 一类稳定资源**”形成一局的可读骨架；预构筑是把策略从“先学组牌”移到“先做选择”的有效支架。正式文本若后续修订，也应有透明、可检索的勘误路径。
- **不可照搬**：多战场争夺、双 domain、独立资源套牌和 2–4 人架构会显著扩大实体桌面与规则解释量；《诗战》不应把“可见骨架”误解为“要复制多条系统”。

---

## 3. 从作品归纳的实体卡信息层级

### 3.1 建议以“三次扫读”审查卡面，而非以“内容填满”为目标

| 扫读问题 | 卡面应当立即给出的信息 | 参考依据 | 对后续阶段的可执行检查 |
|---|---|---|---|
| **这是什么？** | 卡名/诗句身份、卡种、所属主题或状态 | Magic 的标题与类型框可读性；ONE PIECE、Weiß Schwarz、Vanguard 的稳定字段分区 | 抽出任意一张卡，首次玩家能否在不读正文时说出它属于哪类、与什么有关？ |
| **现在能不能用？** | 费用、前置、合法目标/位置、可用状态 | ONE PIECE 的费用/类别与 play sheet；Riftbound 的正面 Legend 与资源骨架 | 不翻说明书，玩家能否判断“我现在能否打出/接这张”？ |
| **用了会怎样？** | 一个主动作、必要条件、目标、关键数值或后果 | Magic 对理解复杂度的区分；儿童视觉提示/认知负荷研究 | 玩家能否复述动作而非逐字背诵？其目光是否在多个角落来回找条件？ |

- **[推论]** 这三层的优先级应为：`身份/可用性 → 主动作 → 细节、风味与收藏信息`。若一张卡的插画、边框、稀有度、背景纹样与主动作在同一视觉权重上，就不适合作为轻策略实体原型的判断界面。
- **[推论]** 不把“所有字段都做大”当解法。真正要做的是明确谁是当前回合的决定性信息，并将不影响当前出牌的内容降级或移到卡外资料。

### 3.2 颜色、图标、文字与位置必须互相补位

- **[事实]** W3C 规定颜色不能作为传达信息、触发回应或区分元素的唯一视觉方式；即使色相/明度差异足够，若玩家必须分辨具体颜色，仍需增加文字、形状或位置线索。[Understanding SC 1.4.1: Use of Color](https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html)
- **[事实]** USWDS 的图标无障碍检查要求图标意义不能只由颜色传达、图标与背景至少满足 3:1 对比，同一图标应在系统中保持同义；其图标指南强调文字/语境先建立含义，图标负责增强。[Icon Accessibility Tests](https://designsystem.digital.gov/components/icon/accessibility-tests/)；[Icon List Guidance](https://designsystem.digital.gov/components/icon-list/)
- **[来源观点]** NN/g 指出，大多数图标没有真正“普遍”的固定含义；文字标签可减少歧义，而图标是否真的被理解，应在语境内、语境外分别测试。[Icon Usability](https://www.nngroup.com/articles/icon-usability/)；[Icon Usability: When and How to Evaluate Digital Icons](https://www.nngroup.com/articles/how-to-test-digital-icons/)
- **[推论]** 后续卡面应建立一份小型“图标字典”：一个图标只对应一个动作/状态；首次出现附短标签；任何颜色类属性还需配套形状、纹样、位置或文字。不要让同一个月形、剑形、云形图案在不同诗人卡上改义。

### 3.3 文字与插画的关系：插画有情绪，规则要有底

- **[来源观点]** Magic 的卡框复盘认为框体应把注意力导向插画，而不是自己抢走注意力；同时规则与名称区域必须得到足够空间和对比。[Frames of Reference](https://magic.wizards.com/en/news/making-magic/frames-reference-2003-01-27)
- **[事实]** RNIB 的实体产品指南建议重要信息以位置、字号、粗细与对比突出；纯色底通常优于花纹底；避免整段全大写；图标须清晰、彼此形状不同，且至少与文字同等大。[RNIB Product Guidelines](https://www.rnib.org.uk/documents/2272/Complete_Product_Design_Guide.pdf)
- **[推论]** 诗词插画可保留为情绪和记忆钩子，但规则文本、数字、图标和关键词需要稳定的纯色/低纹理承载区。若一张卡必须在“好看”和“读得懂”间选择，第一局与局中判断应优先读得懂。

---

## 4. 儿童与青少年：认知负荷、字号与提示的证据边界

### 4.1 已有实证并不支持“字号越大越好”

- **[事实]** Katzir、Hershko、Halamish（PLoS ONE，2013）对 100 名二、五年级儿童操控字号、行长、行距。二年级儿童在小字号/较长行长下理解下降；五年级儿童反而在小字号下理解更高；行距没有显著主效应。[The Effect of Font Size on Reading Comprehension on Second and Fifth Grade Children: Bigger Is Not Always Better](https://pmc.ncbi.nlm.nih.gov/articles/PMC3777945/)
- **[事实]** Wilkins 等（Journal of Research in Reading，2009）针对 7–9 岁儿童的四项研究显示，Arial x-height 5.0 mm 相比 4.2 mm 在句子验证速度上快 9%；但字号、字距、词距、行距、行长会相互作用。[Typography for Children May Be Inappropriately Designed](https://visualstress.info/2009-185.pdf)
- **[推论]** 《诗战》不能直接指定一个“儿童万能字号”或把论文中的 5 mm 搬到扑克牌。目标年龄、汉字字形、诗句长度、纸卡可用面积、阅读距离和效果文本密度必须在 1:1 样卡上一起测试。

### 4.2 减负的关键是减少“跨区拼图”，不是消灭策略

- **[事实]** Chen 等（Frontiers in Psychology，2022）对 72 名 11 岁儿童的研究发现，处理复杂度提高、需要同时记忆的项目增多，会降低工作记忆储存并提高主观认知负荷。[Evaluation of Children’s Cognitive Load in Processing and Storage of Their Spatial Working Memory](https://www.frontiersin.org/journals/psychology/articles/10.3389/fpsyg.2022.918048/full)
- **[事实]** Bali 等（Journal of Experimental Child Psychology，2025）对 119 名平均约 9.35 岁儿童发现，清楚的视觉提示有助降低互动材料认知负荷，且对注意力困难儿童帮助更明显。[The Impact of Visual Cues on Reducing Cognitive Load in Interactive Storybooks for Children](https://www.sciencedirect.com/science/article/pii/S0022096525001262)
- **[事实]** 色彩编码的学习实验与图标视觉搜索研究均显示，规律、成组的颜色/布局能帮助寻找对应信息，但效果依赖任务、先验知识和布局；更多杂乱图标会增加负担。[Impacts of Color Coding on Programming Learning](https://pmc.ncbi.nlm.nih.gov/articles/PMC8677832/)；[Color Coding and Layout Coding on Visual Search](https://www.frontiersin.org/journals/psychology/articles/10.3389/fpsyg.2022.1040533/full)
- **[推论]** “轻策略”应保留选择后果，但每张卡优先让玩家看清一个当前主动作。条件、目标、数值需要空间相邻；提示只负责把视线带到重点，不应每个元素都上色、描边、发光或加箭头。

### 4.3 适龄测试应测任务，不只问“好不好看”

**[推论]** 后续实体样卡至少应在目标年龄段测试以下任务，并记录停顿、误读、询问规则和错误操作：

1. 10 秒内找出卡种/主题与当前可否使用；
2. 读出主动作、目标与代价；
3. 比较两张卡的一个关键差异；
4. 将卡放到正确桌面区并完成一次动作；
5. 在灰阶、普通顶灯反光与不同阅读距离下重复上述任务。

---

## 5. 实体印刷与无障碍：必须写进生产前检查的内容

### 5.1 对比、色弱与反光

- **[事实]** WCAG 2.2 将普通文字 4.5:1、大型文字 3:1 作为 AA 对比基线，并为重要非文字图形提供 3:1 的参考。[WCAG 2.2](https://www.w3.org/TR/WCAG22/)；[Non-text Contrast](https://www.w3.org/WAI/WCAG22/understanding/non-text-contrast.html)
- **[事实]** RNIB 建议重要信息通过位置、粗细、对比等多维突出，使用灰阶检查明度差异，并指出高反光表面会造成眩光。[RNIB Product Guidelines](https://www.rnib.org.uk/documents/2272/Complete_Product_Design_Guide.pdf)
- **[推论]** 关键诗句、规则文字、费用/数值和状态图标，应避免压在细密插画、金属箔、强纹样或高反射覆膜上。出片前做灰阶审图和色弱模拟；打样时在普通室内光、顶灯反光下再检查一次。

### 5.2 bleed、trim、safe 与边框风险

- **[事实]** PrintNinja 的卡牌指南要求四边各 0.125 in（3.175 mm）出血与安全区，并明确指出约 0.125 in 的等宽边框会因裁切偏差显得不均匀。[Card Deck Setup Guides](https://printninja.com/card-deck-setup-guides/)；[Full Bleed Printing](https://printninja.com/file-setup-for-full-bleed-printing/)
- **[事实]** MakePlayingCards 的标准交易卡模板同样要求每侧 1/8 in 出血和额外内安全区，位图最低 300 dpi；其系统可接受 RGB 或 CMYK，说明色彩工作流应按实际供应商模板而定。[Standard Trading Card Templates](https://www.makeplayingcards.com/design/standard-trading-cards-templates.html)；[Image Upload Tips](https://www.makeplayingcards.com/pops/faq-photo.html)
- **[推论]** 后续生产文件必须显式分层：`出血区（背景延展）/ 裁切线 / 安全区（文字、数值、图标、人物脸部）`。细的等宽外框优先改为全出血或明显加宽、内缩；不要把“边框不齐”留给印刷师傅现场解决。

### 5.3 印刷可读性不是只看屏幕 PDF

**[推论]** 打样清单至少包括：

- 使用最终或最接近最终的纸张、圆角、覆膜和印厂模板；
- 检查最小文字、浅色文字、反白文字、细线图标和近裁切线内容；
- 检查叠放、洗牌、手持和桌面距离下的识别；
- 在灰阶、色弱模拟、普通光与反光灯下检查；
- 若关键术语必须依赖颜色，给出文字/形状/纹样的冗余线索；
- 锁定供应商前，不把 300 dpi、RGB/CMYK、3.175 mm 等任一厂商参数写成“行业强制统一标准”。

### 5.4 双面套印必须把翻边轴和背面版位写进文件

- **[事实]** Microsoft 的双面打印说明把 long-edge / short-edge 定义为沿纸张长边或短边翻页，并提醒手动双面时，具体打印机可能还要求旋转或重排纸张。[Microsoft：Print a document in Word for Mac](https://support.microsoft.com/en-us/word/print-a-document-in-word-for-mac)
- **[来源观点]** 面向卡牌的双面套印说明指出：长边翻面会在实体上交换左右列，短边翻面会交换上下行；背面拼版必须与选择的翻边轴一致，而不是只写“请双面打印”。[Fabricard Duplex Alignment Guide](https://fabricard.net/duplex-printing-guide/)
- **[本项目结论]** 5.18 的 A3 纵向页采用长边翻转，背面 PDF 预先使用列顺序 `3,2,1`，行顺序不变；打印驱动不得再次镜像。卡背另做 180° 旋转安全，但首张仍须用普通纸做 1:1 正背定位测试，记录具体设备的水平/垂直套印偏移。

---

## 6. 可执行结论（供下一阶段验证，不是本阶段设计稿）

1. **先写卡面信息预算，再做视觉。**下一阶段应先定义每种卡在“身份、可用性、主动作、条件、数值、风味、收藏信息”各占多少层级；不影响当前决策的字段必须降级或移卡外。
2. **建立统一位置语法。**所有同功能的信息保持同一位置、同一图标语义、同一短标签。若要加入新卡种或新状态，应先证明它能在现有语法内被识别。
3. **建立“颜色以外的第二语言”。**所有类别、状态、资源、主题至少有一项非颜色线索：轮廓、图案、图标、短词或稳定位置；颜色仍可提升速度，但不能决定合法性。
4. **正文只服务一个主动作。**一张卡优先回答“此刻我能做什么”；多步例外、背景规则、长故事、罕见裁定移至规则书、参考卡或数字资料，不占用首读区。
5. **将外部记忆外包给桌面。**持续状态、进度、回合阶段、可放置区域、计数等优先考虑 play sheet、标记物或公共板，避免玩家从多张卡的角落拼出局势。
6. **用真实纸样决定字号与密度。**不预设一个万能字号/图标尺寸；针对中小学生、大学生和轻策略玩家分别测“识别—比较—出牌”任务，依据误读和耗时迭代。
7. **把生产容差当作 UI 约束。**在视觉方案确定前就锁定候选印厂模板、成品尺寸、圆角与后加工；关键内容留安全区，细边框按裁切偏差设计。

---

## 7. 明确不可照搬的部分

| 不应照搬 | 原因 |
|---|---|
| 完整 TCG 的 50/60 张构筑、扩展包生态与轮替逻辑 | 它们把大量学习与优化放在局外；不适合“先拿起就能玩”的轻策略入口。 |
| 多资源区、多时点响应、隐藏触发、跨区例外 | 会把诗词理解以外的工作记忆负担推高，且实体裁定成本很高。 |
| 把每种身份/稀有度/属性都做成独立颜色 | 色弱、灰阶、弱光和覆膜反射下会失效；也会形成“图例背诵”。 |
| 极小规则文本、全大写、手写风正文、文字压插画 | 对儿童、老花/低视力玩家和桌面阅读距离均不友好；诗句本身已经需要清晰字形。 |
| 3 mm 左右的细等宽外框 | 量产裁切偏差会让边框明显不均；应改用全出血或更宽、更内缩的边界。 |
| 论文或 WCAG 中的单一数值直接定稿 | 儿童研究语言/材料不同，WCAG 是屏幕标准，印厂模板也会不同；只能作为检查起点。 |
| 将《一决》的社区转述当作机制事实 | 目前缺少稳定完整的官方规则书，研究证据不足。 |

---

## 8. 来源索引

| 编号 | 标题、平台、作者/机构 | 链接 | 本报告的使用方式与证据等级 |
|---|---|---|---|
| R1 | *Trading Card Game*；The Pokémon Company；机构署名 | [链接](https://corporate.pokemon.co.jp/en/business/cardgame/) | **一手/高**：不同技能层级、全球识别与收藏入口。 |
| R2 | *Pokémon Parents — Trading Card Game*；The Pokémon Company International；机构署名 | [链接](https://parents.pokemon.com/en-us/trading-card-game/) | **一手/高**：My First Battle、Battle Academy、面向家庭/儿童的分层入口。 |
| R3 | *Pokémon Play Lab*；Pokémon；机构署名 | [链接](https://play.pokemon.com/en-us/play-lab/) | **一手/高**：5–10 分钟基础教学到 30 张演示牌组的递进。 |
| R4 | *Rulebook & Beginner’s Guide*；Konami / Yu-Gi-Oh! TCG；机构署名 | [链接](https://www.yugioh-card.com/en/rulebook/) | **一手/高**：正式规则、入门指南与 Speed Duel 的低摩擦入口。 |
| R5 | *Frames of Reference*；Magic 官方 Making Magic；Mark Rosewater | [链接](https://magic.wizards.com/en/news/making-magic/frames-reference-2003-01-27) | **一手/高**：卡框可读性、对比、有限卡面面积和关键数值层级。 |
| R6 | *The Grand Experiment*；Magic 官方 Making Magic；Mark Rosewater | [链接](https://magic.wizards.com/en/news/making-magic/grand-experiment-2020-05-25) | **一手/高**：理解/盘面/策略复杂度、on-ramping、实体记忆辅助。 |
| R7 | *Official Rule Manual Ver1.11*；ONE PIECE CARD GAME / Bandai；作者未具名 | [链接](https://asia-en.onepiece-cardgame.com/pdf/manuel_en.pdf?v02=) | **一手/高**：Leader、字段图解、稳定资源与 play sheet。 |
| R8 | *卡游国风 TCG「一决三国对战卡牌」正式上线*；卡游 APP 官方微博转载；机构署名 | [链接](https://www.sina.cn/news/detail/5167230431266515.html) | **一级发布转载/中高**：仅用于《一决》身份消歧。 |
| R9 | *一决 TCG｜玩法指南 17*；卡游·一决对战卡牌官方微博；机构署名 | [链接](https://www.weibo.com/7966451474/Py2uXmDgT) | **一手/中**：确认有官方玩法问答渠道；不据此推断完整机制。 |
| R10 | *For Beginners*；Weiß Schwarz / Bushiroad；机构署名 | [链接](https://en.ws-tcg.com/about/) | **一手/高**：三类卡、字段说明、桌垫区域与新手入口。 |
| R11 | *Weiß Schwarz Comprehensive Rules*；Bushiroad；作者未具名 | [链接](https://en.ws-tcg.com/wp/wp-content/uploads/20211129115626/5ec1766f6ae2372a830812b0b2b1a5fb.pdf) | **一手/高**：卡面字段与插画/风味不承载规则的边界。 |
| R12 | *Cardfight!! Vanguard Comprehensive Rules v4.52*；Bushiroad；作者未具名 | [链接](https://en.cf-vanguard.com/wordpress/wp-content/uploads/Cardfight-Vanguard-Comprehensive-Rules-4.52.pdf) | **一手/高**：16 个卡面字段的图解，也用作信息过密的反例。 |
| R13 | *Cardfight!! Vanguard Title Trial Deck 03 “SHAMAN KING”*；Bushiroad；机构署名 | [链接](https://en.cf-vanguard.com/products/dttd03/) | **一手/高**：预构筑 + Power Counters + play sheet + First Guide 的外部支架。 |
| R14 | *Cómo jugar: Primeros pasos*；Riftbound 官方；机构署名 | [链接](https://playriftbound.com/es-es/news/rules-and-releases/how-to-play-get-started/) | **一手/高**：正面 Legend/Champion、预构筑、Battlefield 与 Rune 的可见骨架。 |
| R15 | *Rules Hub*；Riftbound 官方；机构署名 | [链接](https://playriftbound.com/en-us/rules-hub/) | **一手/高**：Core Rules、FAQ、Errata 的正式更新通道。 |
| R16 | *Web Content Accessibility Guidelines (WCAG) 2.2*；W3C；Accessibility Guidelines Working Group | [链接](https://www.w3.org/TR/WCAG22/) | **标准/高**：文字、非文字对比的数字检查起点；非印刷合规。 |
| R17 | *Understanding SC 1.4.1: Use of Color*；W3C WAI；Accessibility Guidelines Working Group | [链接](https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html) | **标准解释/高**：颜色不能是唯一规则线索。 |
| R18 | *RNIB Product Guidelines*；Royal National Institute of Blind People；机构署名 | [链接](https://www.rnib.org.uk/documents/2272/Complete_Product_Design_Guide.pdf) | **权威专业指南/中高**：实体文字、纯色底、图标、灰阶、反光与数值适用边界。 |
| R19 | *Icon Accessibility Tests / Icon List Guidance*；U.S. Web Design System；机构署名 | [测试](https://designsystem.digital.gov/components/icon/accessibility-tests/) / [指南](https://designsystem.digital.gov/components/icon-list/) | **官方设计系统/中高**：图标+文字、对比、语义一致性。 |
| R20 | *Icon Usability*；Nielsen Norman Group；Aurora Harley | [链接](https://www.nngroup.com/articles/icon-usability/) | **专业研究机构/中高**：图标不可默认通用，需文字与测试。 |
| R21 | *The Effect of Font Size on Reading Comprehension on Second and Fifth Grade Children*；PLoS ONE；Tami Katzir、Shirley Hershko、Vered Halamish | [链接](https://pmc.ncbi.nlm.nih.gov/articles/PMC3777945/) | **同行评审实证/高**：目标年龄不同，字号效果不同。 |
| R22 | *Typography for Children May Be Inappropriately Designed*；Journal of Research in Reading；Arnold Wilkins、Roanna Cleave、Nicola Grayson、Louise Wilson | [链接](https://visualstress.info/2009-185.pdf) | **同行评审实证/高**：儿童阅读的字形/版式变量相互作用。 |
| R23 | *Evaluation of Children’s Cognitive Load in Processing and Storage of Their Spatial Working Memory*；Frontiers in Psychology；Hsiang-Chun Chen 等 | [链接](https://www.frontiersin.org/journals/psychology/articles/10.3389/fpsyg.2022.918048/full) | **同行评审实证/高**：处理复杂度、记忆项与儿童认知负荷。 |
| R24 | *The Impact of Visual Cues on Reducing Cognitive Load in Interactive Storybooks for Children*；Journal of Experimental Child Psychology；Cintia Bali 等 | [链接](https://www.sciencedirect.com/science/article/pii/S0022096525001262) | **同行评审实证/高**：清晰提示可降低儿童互动材料负荷。 |
| R25 | *Impacts of Color Coding on Programming Learning in Multimedia Learning*；Frontiers in Psychology；Jie Liu 等 | [链接](https://pmc.ncbi.nlm.nih.gov/articles/PMC8677832/) | **同行评审实证/高**：色彩编码可导视，但情境为数字学习材料。 |
| R26 | *Card Deck Setup Guides / Full Bleed Printing*；PrintNinja；机构署名 | [指南](https://printninja.com/card-deck-setup-guides/) / [出血](https://printninja.com/file-setup-for-full-bleed-printing/) | **印厂规范/中**：出血、安全区、细边框与裁切容差；仅对其工艺具直接约束。 |
| R27 | *Standard Trading Card Templates / Image Upload Tips*；MakePlayingCards；机构署名 | [模板](https://www.makeplayingcards.com/design/standard-trading-cards-templates.html) / [说明](https://www.makeplayingcards.com/pops/faq-photo.html) | **印厂规范/中**：1/8 in 出血/安全区、300 dpi 与供应商差异。 |
| R28 | *Print a document in Word for Mac*；Microsoft Support；机构署名 | [链接](https://support.microsoft.com/en-us/word/print-a-document-in-word-for-mac) | **厂商支持文档/中高**：长边/短边双面翻转定义与手动双面的设备差异。 |
| R29 | *Double-Sided MTG Proxy Printing — The Duplex Alignment Guide*；Fabricard | [链接](https://fabricard.net/duplex-printing-guide/) | **卡牌印刷实践指南/中**：翻边轴与背面行列镜像的几何关系；仍须以具体设备纸样验证。 |

---

## 9. 高质量设计讲座（不记录互动量）

| 标题 | 平台、作者 | 链接 | 可迁移结论 |
|---|---|---|---|
| *‘Magic: the Gathering’: 20 Years, 20 Lessons Learned* | YouTube / GDC Festival of Gaming；演讲者 Mark Rosewater | [视频](https://www.youtube.com/watch?v=QHHg99hwQGY) | 作为长期实体卡牌设计的设计复盘入口；本报告具体的复杂度与新手进入结论仍优先依据 R5、R6 的官方文字材料。 |
| *Hearthstone: 10 Bits Of Design Wisdom* | YouTube / GDC Festival of Gaming；演讲者 Eric Dodds | [视频](https://www.youtube.com/watch?v=pyjDMPTgxxk) | 适合作为“立即给予新手核心体验、简化单卡而保留局势深度、小胜利”的设计讨论入口；数字 CCG 的结论不能直接替代实体印刷测试。 |

---

## 10. 研究结论的限制

- 本文件不是对现有《诗战》卡池、代码、数值或美术文件的审计，也没有提出任何实现变更。
- 儿童阅读研究多使用英语/希伯来语或数字学习材料；不可据此直接为中文实体卡指定一个固定字号、行距或“最多图标数”。
- 儿童/成年人、收藏者/对局者、初学者/熟手的读取目标不同；应使用真实目标人群与真实卡尺寸样张验证。
- WCAG、USWDS、NN/g 的核心经验可迁移到实体信息设计，但原本主要服务于数字产品；实体卡必须额外验证纸张、覆膜、反光、磨损、叠放、裁切与阅读距离。
- PrintNinja、MPC 的尺寸与色彩规范是供应商工艺规范，不是所有印厂都相同的国家或行业强制标准。
