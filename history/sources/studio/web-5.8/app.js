/* ================================================================
   诗战 4.0 · 千秋诗宴
   —— 底层框架（连携判定 / 牌库即生命 / 整诗爆发 / 英雄加点 /
      房主权威联机协议）与 诗战2.0/3.0 完全一致，逐字保留。
   —— 4.0 表现层：诗画引擎逐句独立卡图 / 三国杀式卡框 / 逐效果特效 /
      字段悬停说明 / 大数字血条 / 全程序化SVG美术（零栅格图）。
   —— 4.0 有意调整（非引擎规则）：单机AI拖局破解阈值 9→7 轮、
      后期进攻权重斜率上调（enemyChoose 内），使对局节奏≈3~5轮。
   —— 4.5 规则新增（用户明确要求的玩法深化，引擎级）：
      ① 连携上限4张（CHAIN_CAP） ② 手牌上限默认7（handCap，英雄/工坊可调）
      ③ 携诗上限4首 ④ 六诗人绝艺被动（POET_PASSIVE） ⑤ 新词条「裂甲」。
      其余判定/结算/联机协议保持不变。
   ================================================================ */

/* ===== 注入卡池与诗画引擎 ===== */
/* ================================================================
   诗画引擎 PoemArt · 诗战4.0
   —— 每一句诗一幅独一无二的程序化SVG卡图。
   —— 词表驱动：SCENES 表（逐句人工设计）+ autoScene 字符推断兜底。
   —— 同一引擎绘制：288张卡图 / 6幅诗人立绘 / 8幅页面背景 / 过场画。
   ================================================================ */
const SCENES = {"床前明月光，": {"t": "night", "w": null, "m": ["moon", "window", "candle"], "fg": null, "mood": "quiet"}, "疑是地上霜。": {"t": "night", "w": "frost", "m": ["moon", "window"], "fg": null, "mood": "quiet"}, "举头望明月，": {"t": "night", "w": null, "m": ["moon", "window", "figure"], "fg": null, "mood": "quiet"}, "低头思故乡。": {"t": "night", "w": null, "m": ["moon", "window", "figuresit"], "fg": "candle", "mood": "sad"}, "日照香炉生紫烟，": {"t": "day", "w": "mist", "m": ["sun", "peaks", "pine"], "fg": null, "mood": "bold"}, "遥看瀑布挂前川。": {"t": "day", "w": "mist", "m": ["peaks", "waterfall", "river"], "fg": null, "mood": "bold"}, "飞流直下三千尺，": {"t": "day", "w": null, "m": ["cliff", "waterfall"], "fg": "waterfall", "mood": "bold"}, "疑是银河落九天。": {"t": "day", "w": "mist", "m": ["milkyway", "cliff", "waterfall"], "fg": null, "mood": "bold"}, "朝辞白帝彩云间，": {"t": "dawn", "w": "mist", "m": ["dawnglow", "wallcity", "cliff"], "fg": null, "mood": "joy"}, "千里江陵一日还。": {"t": "day", "w": null, "m": ["mountains", "river", "sailboat"], "fg": "sailboat", "mood": "joy"}, "两岸猿声啼不住，": {"t": "day", "w": null, "m": ["cliff", "birds", "river", "figureboat"], "fg": null, "mood": "joy"}, "轻舟已过万重山。": {"t": "day", "w": null, "m": ["peaks", "mountains", "river", "boat"], "fg": "boat", "mood": "joy"}, "李白乘舟将欲行，": {"t": "day", "w": null, "m": ["mountains", "river", "figureboat"], "fg": null, "mood": "quiet"}, "忽闻岸上踏歌声。": {"t": "day", "w": null, "m": ["blossom", "figurepair", "boat"], "fg": null, "mood": "joy"}, "桃花潭水深千尺，": {"t": "day", "w": "petals", "m": ["blossom", "lake", "boat"], "fg": null, "mood": "joy"}, "不及汪伦送我情。": {"t": "day", "w": "petals", "m": ["mountains", "lake", "figurepair"], "fg": null, "mood": "joy"}, "故人西辞黄鹤楼，": {"t": "day", "w": "mist", "m": ["pagoda", "river", "figurepair"], "fg": null, "mood": "quiet"}, "烟花三月下扬州。": {"t": "day", "w": "petals", "m": ["blossom", "river", "sailboat"], "fg": null, "mood": "joy"}, "孤帆远影碧空尽，": {"t": "day", "w": null, "m": ["cloudband", "river", "sailboat"], "fg": "sailboat", "mood": "quiet"}, "唯见长江天际流。": {"t": "day", "w": null, "m": ["cloudband", "river", "figure"], "fg": null, "mood": "quiet"}, "天门中断楚江开，": {"t": "day", "w": null, "m": ["peaks", "cliff", "river"], "fg": null, "mood": "bold"}, "碧水东流至此回。": {"t": "day", "w": null, "m": ["cliff", "river", "waves"], "fg": null, "mood": "bold"}, "两岸青山相对出，": {"t": "day", "w": null, "m": ["peaks", "cliff", "waves", "figureboat"], "fg": null, "mood": "bold"}, "孤帆一片日边来。": {"t": "dusk", "w": null, "m": ["setsun", "peaks", "river", "sailboat"], "fg": "sailboat", "mood": "bold"}, "众鸟高飞尽，": {"t": "dusk", "w": null, "m": ["cloudband", "birds", "mountains"], "fg": null, "mood": "quiet"}, "孤云独去闲。": {"t": "dusk", "w": null, "m": ["cloudband", "mountains", "figuresit"], "fg": null, "mood": "zen"}, "相看两不厌，": {"t": "dusk", "w": null, "m": ["mountains", "pine", "figuresit"], "fg": null, "mood": "zen"}, "只有敬亭山。": {"t": "dusk", "w": null, "m": ["setsun", "mountains", "figuresit"], "fg": null, "mood": "zen"}, "兰陵美酒郁金香，": {"t": "dusk", "w": null, "m": ["window", "lantern", "wineset"], "fg": "wineset", "mood": "joy"}, "玉碗盛来琥珀光。": {"t": "dusk", "w": null, "m": ["window", "candle", "wineset"], "fg": "wineset", "mood": "joy"}, "但使主人能醉客，": {"t": "night", "w": null, "m": ["window", "lantern", "figurepair", "wineset"], "fg": null, "mood": "joy"}, "不知何处是他乡。": {"t": "night", "w": null, "m": ["moon", "window", "figuredrink"], "fg": null, "mood": "joy"}, "君不见黄河之水天上来，奔流到海不复回。": {"t": "day", "w": "wind", "m": ["cloudband", "peaks", "river", "waves"], "fg": null, "mood": "bold"}, "人生得意须尽欢，莫使金樽空对月。": {"t": "night", "w": null, "m": ["moon", "figuredrink", "wineset"], "fg": "wineset", "mood": "bold"}, "天生我材必有用，千金散尽还复来。": {"t": "night", "w": null, "m": ["stars", "moon", "lantern", "figurepair"], "fg": null, "mood": "bold"}, "呼儿将出换美酒，与尔同销万古愁。": {"t": "night", "w": null, "m": ["moon", "figurepair", "wineset"], "fg": "wineset", "mood": "bold"}, "赵客缦胡缨，吴钩霜雪明。": {"t": "night", "w": "frost", "m": ["crescent", "wallcity", "figure", "sword"], "fg": "sword", "mood": "bold"}, "银鞍照白马，飒沓如流星。": {"t": "night", "w": null, "m": ["stars", "road", "horse"], "fg": null, "mood": "bold"}, "十步杀一人，千里不留行。": {"t": "night", "w": "frost", "m": ["crescent", "road", "figure", "sword"], "fg": "sword", "mood": "war"}, "事了拂衣去，深藏身与名。": {"t": "night", "w": null, "m": ["crescent", "wallcity", "road", "figure"], "fg": null, "mood": "quiet"}, "金樽清酒斗十千，玉盘珍羞直万钱。": {"t": "night", "w": null, "m": ["window", "candle", "wineset"], "fg": "wineset", "mood": "joy"}, "停杯投箸不能食，拔剑四顾心茫然。": {"t": "night", "w": null, "m": ["window", "candle", "figure", "sword"], "fg": "sword", "mood": "sad"}, "欲渡黄河冰塞川，将登太行雪满山。": {"t": "day", "w": "snow", "m": ["peaks", "river", "baretree", "figurestaff"], "fg": null, "mood": "cold"}, "长风破浪会有时，直挂云帆济沧海。": {"t": "dawn", "w": "wind", "m": ["dawnglow", "waves", "sailboat"], "fg": "sailboat", "mood": "bold"}, "花间一壶酒，独酌无相亲。": {"t": "night", "w": "petals", "m": ["moon", "blossom", "figuresit", "wineset"], "fg": "wineset", "mood": "quiet"}, "举杯邀明月，对影成三人。": {"t": "night", "w": "petals", "m": ["moon", "blossom", "figuredrink"], "fg": null, "mood": "joy"}, "月既不解饮，影徒随我身。": {"t": "night", "w": null, "m": ["moon", "blossom", "figure", "wineset"], "fg": null, "mood": "quiet"}, "暂伴月将影，行乐须及春。": {"t": "night", "w": "petals", "m": ["moon", "blossom", "figuredrink", "wineset"], "fg": null, "mood": "joy"}, "国破山河在，城春草木深。": {"t": "day", "w": null, "m": ["mountains", "wallcity", "grass"], "fg": null, "mood": "sad"}, "感时花溅泪，恨别鸟惊心。": {"t": "day", "w": "petals", "m": ["wallcity", "blossom", "birds"], "fg": null, "mood": "sad"}, "烽火连三月，家书抵万金。": {"t": "dusk", "w": null, "m": ["mountains", "watchtower", "beacon"], "fg": "beacon", "mood": "war"}, "白头搔更短，浑欲不胜簪。": {"t": "dusk", "w": null, "m": ["window", "candle", "figuresit"], "fg": null, "mood": "sad"}, "风急天高猿啸哀，渚清沙白鸟飞回。": {"t": "day", "w": "wind", "m": ["peaks", "river", "birds"], "fg": null, "mood": "sad"}, "无边落木萧萧下，不尽长江滚滚来。": {"t": "day", "w": "leaves", "m": ["mountains", "river", "baretree"], "fg": null, "mood": "sad"}, "万里悲秋常作客，百年多病独登台。": {"t": "dusk", "w": "leaves", "m": ["river", "pavilion", "figurestaff"], "fg": null, "mood": "sad"}, "艰难苦恨繁霜鬓，潦倒新停浊酒杯。": {"t": "dusk", "w": "frost", "m": ["pavilion", "figuresit", "wineset"], "fg": "wineset", "mood": "sad"}, "两个黄鹂鸣翠柳，": {"t": "day", "w": null, "m": ["blossom", "willow", "bird"], "fg": null, "mood": "joy"}, "一行白鹭上青天。": {"t": "day", "w": null, "m": ["cloudband", "geese", "willow"], "fg": null, "mood": "joy"}, "窗含西岭千秋雪，": {"t": "day", "w": null, "m": ["peaks", "window"], "fg": null, "mood": "quiet"}, "门泊东吴万里船。": {"t": "day", "w": null, "m": ["river", "sailboat", "boat"], "fg": "sailboat", "mood": "quiet"}, "岱宗夫如何？齐鲁青未了。": {"t": "day", "w": null, "m": ["cloudband", "peaks", "mountains"], "fg": null, "mood": "bold"}, "造化钟神秀，阴阳割昏晓。": {"t": "dawn", "w": null, "m": ["sun", "peaks", "cliff"], "fg": null, "mood": "bold"}, "荡胸生曾云，决眦入归鸟。": {"t": "day", "w": null, "m": ["cloudband", "peaks", "birds"], "fg": null, "mood": "bold"}, "会当凌绝顶，一览众山小。": {"t": "day", "w": null, "m": ["mountains", "cliff", "figurestaff"], "fg": null, "mood": "bold"}, "好雨知时节，当春乃发生。": {"t": "night", "w": "rain", "m": ["wallcity", "willow", "blossom"], "fg": null, "mood": "quiet"}, "随风潜入夜，润物细无声。": {"t": "night", "w": "rain", "m": ["village", "bamboo", "grass"], "fg": null, "mood": "quiet"}, "野径云俱黑，江船火独明。": {"t": "night", "w": "rain", "m": ["cloudband", "river", "boat"], "fg": "lantern", "mood": "quiet"}, "晓看红湿处，花重锦官城。": {"t": "dawn", "w": "petals", "m": ["dawnglow", "wallcity", "blossom"], "fg": null, "mood": "joy"}, "剑外忽传收蓟北，初闻涕泪满衣裳。": {"t": "day", "w": null, "m": ["mountains", "road", "figureride"], "fg": null, "mood": "joy"}, "却看妻子愁何在，漫卷诗书喜欲狂。": {"t": "day", "w": null, "m": ["window", "figurepair"], "fg": null, "mood": "joy"}, "白日放歌须纵酒，青春作伴好还乡。": {"t": "day", "w": "petals", "m": ["sun", "blossom", "figuredrink", "wineset"], "fg": "wineset", "mood": "joy"}, "即从巴峡穿巫峡，便下襄阳向洛阳。": {"t": "day", "w": null, "m": ["cliff", "river", "sailboat"], "fg": "sailboat", "mood": "joy"}, "岐王宅里寻常见，": {"t": "day", "w": null, "m": ["pavilion", "blossom", "figurepair"], "fg": null, "mood": "quiet"}, "崔九堂前几度闻。": {"t": "day", "w": null, "m": ["pavilion", "willow", "zither"], "fg": "zither", "mood": "quiet"}, "正是江南好风景，": {"t": "day", "w": null, "m": ["mountains", "river", "willow"], "fg": null, "mood": "quiet"}, "落花时节又逢君。": {"t": "dusk", "w": "petals", "m": ["river", "blossom", "figurepair"], "fg": null, "mood": "sad"}, "锦城丝管日纷纷，": {"t": "day", "w": null, "m": ["wallcity", "pavilion", "zither"], "fg": "zither", "mood": "joy"}, "半入江风半入云。": {"t": "day", "w": "wind", "m": ["cloudband", "river", "willow"], "fg": null, "mood": "quiet"}, "此曲只应天上有，": {"t": "dusk", "w": null, "m": ["stars", "cloudband", "pavilion"], "fg": null, "mood": "zen"}, "人间能得几回闻。": {"t": "dusk", "w": null, "m": ["wallcity", "village", "figure"], "fg": null, "mood": "quiet"}, "丞相祠堂何处寻？锦官城外柏森森。": {"t": "day", "w": null, "m": ["wallcity", "temple", "pine"], "fg": null, "mood": "quiet"}, "映阶碧草自春色，隔叶黄鹂空好音。": {"t": "day", "w": null, "m": ["temple", "grass", "bird"], "fg": null, "mood": "sad"}, "三顾频烦天下计，两朝开济老臣心。": {"t": "day", "w": null, "m": ["mountains", "hut", "figurepair"], "fg": null, "mood": "quiet"}, "出师未捷身先死，长使英雄泪满襟。": {"t": "dusk", "w": "wind", "m": ["setsun", "watchtower", "banner"], "fg": "banner", "mood": "sad"}, "戍鼓断人行，边秋一雁声。": {"t": "night", "w": null, "m": ["watchtower", "road", "bird"], "fg": null, "mood": "cold"}, "露从今夜白，月是故乡明。": {"t": "night", "w": "frost", "m": ["moon", "mountains", "grass"], "fg": null, "mood": "sad"}, "有弟皆分散，无家问死生。": {"t": "night", "w": null, "m": ["moon", "baretree", "figure"], "fg": null, "mood": "sad"}, "寄书长不达，况乃未休兵。": {"t": "night", "w": null, "m": ["geese", "watchtower", "beacon"], "fg": null, "mood": "sad"}, "细草微风岸，危樯独夜舟。": {"t": "night", "w": "wind", "m": ["river", "grass", "sailboat"], "fg": "sailboat", "mood": "quiet"}, "星垂平野阔，月涌大江流。": {"t": "night", "w": null, "m": ["stars", "moon", "river"], "fg": null, "mood": "quiet"}, "名岂文章著，官应老病休。": {"t": "night", "w": null, "m": ["stars", "river", "figureboat"], "fg": null, "mood": "sad"}, "飘飘何所似，天地一沙鸥。": {"t": "night", "w": "wind", "m": ["milkyway", "river", "gull"], "fg": "gull", "mood": "sad"}, "布衾多年冷似铁，娇儿恶卧踏里裂。": {"t": "night", "w": "rain", "m": ["window", "candle", "figuresit"], "fg": null, "mood": "cold"}, "床头屋漏无干处，雨脚如麻未断绝。": {"t": "night", "w": "rain", "m": ["hut", "window", "candle"], "fg": null, "mood": "cold"}, "自经丧乱少睡眠，长夜沾湿何由彻！": {"t": "night", "w": "rain", "m": ["cloudband", "hut", "figuresit"], "fg": null, "mood": "sad"}, "安得广厦千万间，大庇天下寒士俱欢颜！风雨不动安如山。": {"t": "dawn", "w": "rain", "m": ["dawnglow", "mountains", "wallcity"], "fg": null, "mood": "bold"}, "空山不见人，": {"t": "dusk", "w": "mist", "m": ["mountains", "pine"], "fg": null, "mood": "zen"}, "但闻人语响。": {"t": "dusk", "w": "mist", "m": ["mountains", "bamboo", "stream"], "fg": null, "mood": "zen"}, "返景入深林，": {"t": "dusk", "w": null, "m": ["setsun", "mountains", "pine"], "fg": null, "mood": "zen"}, "复照青苔上。": {"t": "dusk", "w": null, "m": ["setsun", "pine", "grass"], "fg": null, "mood": "zen"}, "独坐幽篁里，": {"t": "night", "w": null, "m": ["bamboo", "figuresit"], "fg": null, "mood": "zen"}, "弹琴复长啸。": {"t": "night", "w": null, "m": ["bamboo", "figuresit", "zither"], "fg": "zither", "mood": "zen"}, "深林人不知，": {"t": "night", "w": null, "m": ["stars", "mountains", "bamboo"], "fg": null, "mood": "quiet"}, "明月来相照。": {"t": "night", "w": null, "m": ["moon", "bamboo", "figuresit"], "fg": null, "mood": "zen"}, "红豆生南国，": {"t": "day", "w": null, "m": ["mountains", "river", "blossom"], "fg": null, "mood": "quiet"}, "春来发几枝。": {"t": "day", "w": null, "m": ["mountains", "blossom", "bird"], "fg": null, "mood": "joy"}, "愿君多采撷，": {"t": "day", "w": null, "m": ["village", "blossom", "figure"], "fg": null, "mood": "quiet"}, "此物最相思。": {"t": "day", "w": "petals", "m": ["mountains", "blossom"], "fg": "blossom", "mood": "sad"}, "独在异乡为异客，": {"t": "day", "w": "leaves", "m": ["wallcity", "road", "figure"], "fg": null, "mood": "sad"}, "每逢佳节倍思亲。": {"t": "day", "w": null, "m": ["window", "figuresit", "wineset"], "fg": null, "mood": "sad"}, "遥知兄弟登高处，": {"t": "day", "w": null, "m": ["peaks", "redmaple", "figurepair"], "fg": null, "mood": "quiet"}, "遍插茱萸少一人。": {"t": "day", "w": "leaves", "m": ["peaks", "wildflower", "figurepair"], "fg": "wildflower", "mood": "sad"}, "渭城朝雨浥轻尘，": {"t": "dawn", "w": "rain", "m": ["wallcity", "road", "willow"], "fg": null, "mood": "quiet"}, "客舍青青柳色新。": {"t": "dawn", "w": "rain", "m": ["wallcity", "hut", "willow"], "fg": null, "mood": "quiet"}, "劝君更尽一杯酒，": {"t": "dawn", "w": "rain", "m": ["willow", "figurepair", "wineset"], "fg": "wineset", "mood": "sad"}, "西出阳关无故人。": {"t": "dawn", "w": null, "m": ["dunes", "gatetower", "figureride"], "fg": null, "mood": "sad"}, "人闲桂花落，": {"t": "night", "w": "petals", "m": ["mountains", "blossom", "figuresit"], "fg": null, "mood": "zen"}, "夜静春山空。": {"t": "night", "w": null, "m": ["stars", "mountains", "pine"], "fg": null, "mood": "zen"}, "月出惊山鸟，": {"t": "night", "w": null, "m": ["moon", "mountains", "birds"], "fg": null, "mood": "zen"}, "时鸣春涧中。": {"t": "night", "w": null, "m": ["moon", "cliff", "stream", "bird"], "fg": null, "mood": "zen"}, "空山新雨后，天气晚来秋。": {"t": "dusk", "w": "mist", "m": ["mountains", "pine"], "fg": null, "mood": "zen"}, "明月松间照，清泉石上流。": {"t": "night", "w": null, "m": ["moon", "pine", "stream"], "fg": null, "mood": "zen"}, "竹喧归浣女，莲动下渔舟。": {"t": "night", "w": null, "m": ["bamboo", "lotuspond", "boat"], "fg": null, "mood": "joy"}, "随意春芳歇，王孙自可留。": {"t": "night", "w": null, "m": ["moon", "mountains", "figuresit"], "fg": null, "mood": "zen"}, "单车欲问边，属国过居延。": {"t": "day", "w": null, "m": ["dunes", "road", "figureride"], "fg": null, "mood": "quiet"}, "征蓬出汉塞，归雁入胡天。": {"t": "day", "w": "wind", "m": ["geese", "gatetower", "grass"], "fg": null, "mood": "sad"}, "大漠孤烟直，长河落日圆。": {"t": "dusk", "w": null, "m": ["setsun", "dunes", "watchtower", "river"], "fg": "beacon", "mood": "bold"}, "萧关逢候骑，都护在燕然。": {"t": "dusk", "w": "wind", "m": ["gatetower", "banner", "figureride"], "fg": null, "mood": "bold"}, "君自故乡来，": {"t": "day", "w": null, "m": ["village", "road", "figurepair"], "fg": null, "mood": "quiet"}, "应知故乡事。": {"t": "day", "w": null, "m": ["mountains", "village", "figurepair"], "fg": null, "mood": "quiet"}, "来日绮窗前，": {"t": "day", "w": null, "m": ["window", "blossom"], "fg": null, "mood": "quiet"}, "寒梅著花未？": {"t": "day", "w": "frost", "m": ["window", "baretree", "blossom"], "fg": "blossom", "mood": "quiet"}, "山中相送罢，": {"t": "dusk", "w": null, "m": ["mountains", "road", "figurepair"], "fg": null, "mood": "sad"}, "日暮掩柴扉。": {"t": "dusk", "w": null, "m": ["setsun", "mountains", "hut", "figure"], "fg": null, "mood": "quiet"}, "春草明年绿，": {"t": "dusk", "w": null, "m": ["mountains", "grass", "wildflower"], "fg": null, "mood": "quiet"}, "王孙归不归？": {"t": "dusk", "w": null, "m": ["road", "hut", "figure"], "fg": null, "mood": "sad"}, "中岁颇好道，晚家南山陲。": {"t": "day", "w": null, "m": ["mountains", "hut", "pine"], "fg": null, "mood": "zen"}, "兴来每独往，胜事空自知。": {"t": "day", "w": null, "m": ["mountains", "road", "figurestaff"], "fg": null, "mood": "zen"}, "行到水穷处，坐看云起时。": {"t": "day", "w": null, "m": ["cloudband", "peaks", "stream", "figuresit"], "fg": null, "mood": "zen"}, "偶然值林叟，谈笑无还期。": {"t": "dusk", "w": null, "m": ["pine", "hut", "figurepair"], "fg": null, "mood": "joy"}, "木末芙蓉花，": {"t": "day", "w": null, "m": ["mountains", "blossom"], "fg": "blossom", "mood": "zen"}, "山中发红萼。": {"t": "day", "w": null, "m": ["peaks", "cliff", "blossom"], "fg": null, "mood": "zen"}, "涧户寂无人，": {"t": "day", "w": "mist", "m": ["cliff", "stream", "hut"], "fg": null, "mood": "zen"}, "纷纷开且落。": {"t": "day", "w": "petals", "m": ["blossom", "stream"], "fg": null, "mood": "zen"}, "离离原上草，一岁一枯荣。": {"t": "day", "w": null, "m": ["cloudband", "mountains", "grass"], "fg": null, "mood": "quiet"}, "野火烧不尽，春风吹又生。": {"t": "day", "w": "wind", "m": ["mountains", "grass", "wildflower"], "fg": null, "mood": "bold"}, "远芳侵古道，晴翠接荒城。": {"t": "day", "w": null, "m": ["wallcity", "road", "grass", "wildflower"], "fg": null, "mood": "quiet"}, "又送王孙去，萋萋满别情。": {"t": "dusk", "w": "wind", "m": ["mountains", "road", "grass", "figurepair"], "fg": null, "mood": "sad"}, "人间四月芳菲尽，": {"t": "day", "w": "petals", "m": ["mountains", "village", "grass"], "fg": null, "mood": "quiet"}, "山寺桃花始盛开。": {"t": "day", "w": null, "m": ["peaks", "temple", "blossom"], "fg": null, "mood": "joy"}, "长恨春归无觅处，": {"t": "day", "w": "petals", "m": ["mountains", "road", "figurestaff"], "fg": null, "mood": "quiet"}, "不知转入此中来。": {"t": "day", "w": null, "m": ["temple", "blossom", "figure"], "fg": null, "mood": "joy"}, "一道残阳铺水中，": {"t": "dusk", "w": null, "m": ["setsun", "mountains", "river"], "fg": null, "mood": "quiet"}, "半江瑟瑟半江红。": {"t": "dusk", "w": null, "m": ["setsun", "river", "waves"], "fg": null, "mood": "joy"}, "可怜九月初三夜，": {"t": "night", "w": null, "m": ["crescent", "stars", "river"], "fg": null, "mood": "quiet"}, "露似真珠月似弓。": {"t": "night", "w": null, "m": ["crescent", "river", "grass"], "fg": "crescent", "mood": "zen"}, "绿蚁新醅酒，": {"t": "dusk", "w": null, "m": ["window", "wineset"], "fg": "wineset", "mood": "joy"}, "红泥小火炉。": {"t": "dusk", "w": null, "m": ["window", "candle", "wineset"], "fg": "candle", "mood": "joy"}, "晚来天欲雪，": {"t": "dusk", "w": "snow", "m": ["cloudband", "mountains", "window"], "fg": null, "mood": "quiet"}, "能饮一杯无？": {"t": "night", "w": "snow", "m": ["window", "figuredrink", "wineset"], "fg": "wineset", "mood": "joy"}, "已讶衾枕冷，": {"t": "night", "w": null, "m": ["window", "candle", "figuresit"], "fg": null, "mood": "cold"}, "复见窗户明。": {"t": "night", "w": "snow", "m": ["window", "candle"], "fg": null, "mood": "quiet"}, "夜深知雪重，": {"t": "night", "w": "snow", "m": ["window", "bamboo"], "fg": null, "mood": "cold"}, "时闻折竹声。": {"t": "night", "w": "snow", "m": ["hut", "bamboo"], "fg": null, "mood": "zen"}, "小娃撑小艇，": {"t": "day", "w": null, "m": ["willow", "lotuspond", "figureboat"], "fg": null, "mood": "joy"}, "偷采白莲回。": {"t": "day", "w": null, "m": ["lake", "lotuspond", "figureboat"], "fg": null, "mood": "joy"}, "不解藏踪迹，": {"t": "day", "w": null, "m": ["willow", "lotuspond", "boat"], "fg": null, "mood": "joy"}, "浮萍一道开。": {"t": "day", "w": null, "m": ["lake", "lotuspond"], "fg": "boat", "mood": "joy"}, "孤山寺北贾亭西，水面初平云脚低。": {"t": "day", "w": null, "m": ["cloudband", "temple", "pavilion", "lake"], "fg": null, "mood": "quiet"}, "几处早莺争暖树，谁家新燕啄春泥。": {"t": "day", "w": null, "m": ["village", "willow", "birds"], "fg": null, "mood": "joy"}, "乱花渐欲迷人眼，浅草才能没马蹄。": {"t": "day", "w": null, "m": ["lake", "grass", "wildflower", "figureride"], "fg": null, "mood": "joy"}, "最爱湖东行不足，绿杨阴里白沙堤。": {"t": "day", "w": null, "m": ["lake", "willow", "road", "figure"], "fg": null, "mood": "joy"}, "千呼万唤始出来，犹抱琵琶半遮面。": {"t": "night", "w": null, "m": ["moon", "river", "boat", "figureboat"], "fg": null, "mood": "quiet"}, "大弦嘈嘈如急雨，小弦切切如私语。": {"t": "night", "w": "rain", "m": ["river", "figureboat", "zither"], "fg": "zither", "mood": "sad"}, "嘈嘈切切错杂弹，大珠小珠落玉盘。": {"t": "night", "w": "rain", "m": ["river", "waves", "zither"], "fg": "zither", "mood": "bold"}, "同是天涯沦落人，相逢何必曾相识。": {"t": "night", "w": null, "m": ["moon", "river", "boat", "figurepair"], "fg": null, "mood": "sad"}, "回眸一笑百媚生，六宫粉黛无颜色。": {"t": "day", "w": "petals", "m": ["gatetower", "pavilion", "blossom"], "fg": null, "mood": "joy"}, "七月七日长生殿，夜半无人私语时。": {"t": "night", "w": null, "m": ["stars", "milkyway", "pavilion", "figurepair"], "fg": null, "mood": "quiet"}, "在天愿作比翼鸟，在地愿为连理枝。": {"t": "night", "w": null, "m": ["moon", "birds", "blossom"], "fg": null, "mood": "joy"}, "天长地久有时尽，此恨绵绵无绝期。": {"t": "night", "w": "mist", "m": ["moon", "cloudband", "pavilion", "figure"], "fg": null, "mood": "sad"}, "江南好，风景旧曾谙。": {"t": "day", "w": null, "m": ["mountains", "village", "river", "willow"], "fg": null, "mood": "joy"}, "日出江花红胜火，": {"t": "dawn", "w": null, "m": ["dawnglow", "sun", "river", "blossom"], "fg": null, "mood": "joy"}, "春来江水绿如蓝。": {"t": "day", "w": null, "m": ["cloudband", "river", "waves"], "fg": null, "mood": "joy"}, "能不忆江南？": {"t": "dusk", "w": null, "m": ["setsun", "river", "sailboat", "figure"], "fg": null, "mood": "quiet"}, "卖炭翁，伐薪烧炭南山中。": {"t": "day", "w": null, "m": ["mountains", "baretree", "figurestaff"], "fg": null, "mood": "quiet"}, "卖炭得钱何所营？身上衣裳口中食。": {"t": "day", "w": "wind", "m": ["wallcity", "road", "figurestaff"], "fg": null, "mood": "sad"}, "可怜身上衣正单，心忧炭贱愿天寒。": {"t": "dusk", "w": "wind", "m": ["cloudband", "hut", "baretree", "figure"], "fg": null, "mood": "cold"}, "夜来城外一尺雪，晓驾炭车辗冰辙。": {"t": "dawn", "w": "snow", "m": ["dawnglow", "wallcity", "road", "figurestaff"], "fg": null, "mood": "cold"}, "花非花，雾非雾。": {"t": "night", "w": "mist", "m": ["moon", "blossom"], "fg": null, "mood": "zen"}, "夜半来，天明去。": {"t": "night", "w": "mist", "m": ["crescent", "window", "candle"], "fg": null, "mood": "quiet"}, "来如春梦几多时？": {"t": "night", "w": "petals", "m": ["moon", "blossom", "figuresit"], "fg": null, "mood": "quiet"}, "去似朝云无觅处。": {"t": "dawn", "w": "mist", "m": ["dawnglow", "cloudband", "mountains"], "fg": null, "mood": "zen"}, "松下问童子，": {"t": "day", "w": null, "m": ["mountains", "pine", "figurepair"], "fg": null, "mood": "zen"}, "言师采药去。": {"t": "day", "w": "mist", "m": ["peaks", "road", "pine"], "fg": null, "mood": "zen"}, "只在此山中，": {"t": "day", "w": "mist", "m": ["mountains", "peaks", "pine"], "fg": null, "mood": "zen"}, "云深不知处。": {"t": "day", "w": "mist", "m": ["cloudband", "peaks"], "fg": null, "mood": "zen"}, "十年磨一剑，": {"t": "night", "w": null, "m": ["crescent", "hut", "sword"], "fg": "sword", "mood": "bold"}, "霜刃未曾试。": {"t": "night", "w": "frost", "m": ["crescent", "sword"], "fg": "sword", "mood": "cold"}, "今日把示君，": {"t": "day", "w": null, "m": ["mountains", "figurepair", "sword"], "fg": "sword", "mood": "bold"}, "谁有不平事？": {"t": "day", "w": "wind", "m": ["peaks", "figure", "sword"], "fg": "sword", "mood": "bold"}, "二句三年得，": {"t": "night", "w": null, "m": ["window", "figuresit", "candle"], "fg": "candle", "mood": "quiet"}, "一吟双泪流。": {"t": "night", "w": null, "m": ["crescent", "window", "figuresit"], "fg": null, "mood": "sad"}, "知音如不赏，": {"t": "dusk", "w": "wind", "m": ["mountains", "road", "figurestaff"], "fg": null, "mood": "sad"}, "归卧故山秋。": {"t": "dusk", "w": "leaves", "m": ["mountains", "hut", "redmaple"], "fg": null, "mood": "quiet"}, "闲居少邻并，草径入荒园。": {"t": "dusk", "w": null, "m": ["mountains", "hut", "road", "grass"], "fg": null, "mood": "quiet"}, "鸟宿池边树，僧敲月下门。": {"t": "night", "w": null, "m": ["moon", "lotuspond", "bird", "monk"], "fg": null, "mood": "zen"}, "过桥分野色，移石动云根。": {"t": "night", "w": "mist", "m": ["cloudband", "peaks", "bridge", "figurestaff"], "fg": null, "mood": "zen"}, "暂去还来此，幽期不负言。": {"t": "night", "w": null, "m": ["moon", "mountains", "road", "figurestaff"], "fg": null, "mood": "quiet"}, "闽国扬帆去，蟾蜍亏复圆。": {"t": "night", "w": null, "m": ["moon", "river", "sailboat"], "fg": "sailboat", "mood": "sad"}, "秋风生渭水，落叶满长安。": {"t": "dusk", "w": "leaves", "m": ["wallcity", "river", "baretree"], "fg": null, "mood": "cold"}, "此地聚会夕，当时雷雨寒。": {"t": "night", "w": "rain", "m": ["window", "figurepair", "candle"], "fg": null, "mood": "quiet"}, "兰桡殊未返，消息海云端。": {"t": "dusk", "w": "mist", "m": ["cloudband", "waves", "sailboat"], "fg": null, "mood": "sad"}, "数里闻寒水，山家少四邻。": {"t": "dusk", "w": null, "m": ["mountains", "hut", "stream"], "fg": null, "mood": "cold"}, "怪禽啼旷野，落日恐行人。": {"t": "dusk", "w": "wind", "m": ["setsun", "grass", "crow", "figurestaff"], "fg": null, "mood": "cold"}, "初月未终夕，边烽不过秦。": {"t": "night", "w": null, "m": ["crescent", "watchtower", "beacon"], "fg": null, "mood": "quiet"}, "萧条桑柘外，烟火渐相亲。": {"t": "night", "w": "mist", "m": ["mountains", "village", "baretree", "lantern"], "fg": "lantern", "mood": "quiet"}, "众岫耸寒色，精庐向此分。": {"t": "dusk", "w": "mist", "m": ["peaks", "temple", "pine"], "fg": null, "mood": "cold"}, "流星透疏木，走月逆行云。": {"t": "night", "w": null, "m": ["stars", "moon", "cloudband", "baretree"], "fg": null, "mood": "zen"}, "绝顶人来少，高松鹤不群。": {"t": "night", "w": null, "m": ["peaks", "pine", "bird"], "fg": null, "mood": "zen"}, "一僧年八十，世事未曾闻。": {"t": "night", "w": null, "m": ["temple", "window", "monk"], "fg": "candle", "mood": "zen"}, "圭峰霁色新，送此草堂人。": {"t": "day", "w": null, "m": ["peaks", "hut", "figurepair"], "fg": null, "mood": "quiet"}, "麈尾同离寺，蛩鸣暂别亲。": {"t": "dusk", "w": null, "m": ["temple", "road", "figurepair"], "fg": null, "mood": "sad"}, "独行潭底影，数息树边身。": {"t": "dusk", "w": null, "m": ["baretree", "lake", "monk"], "fg": null, "mood": "zen"}, "终有烟霞约，天台作近邻。": {"t": "dusk", "w": "mist", "m": ["setsun", "cloudband", "peaks", "temple"], "fg": null, "mood": "zen"}, "病蝉飞不得，向我掌中行。": {"t": "day", "w": null, "m": ["baretree", "figuresit"], "fg": null, "mood": "sad"}, "折翼犹能薄，酸吟尚极清。": {"t": "day", "w": "wind", "m": ["baretree", "grass", "figuresit"], "fg": null, "mood": "sad"}, "露华凝在腹，尘点误侵睛。": {"t": "dawn", "w": "frost", "m": ["dawnglow", "grass", "wildflower"], "fg": null, "mood": "cold"}, "黄雀并鸢鸟，俱怀害尔情。": {"t": "day", "w": "wind", "m": ["birds", "baretree", "crow"], "fg": null, "mood": "sad"}, "此心曾与木兰舟，直到天南潮水头。": {"t": "day", "w": null, "m": ["cloudband", "waves", "boat"], "fg": "boat", "mood": "sad"}, "隔岭篇章来华岳，出关书信过泷流。": {"t": "day", "w": "wind", "m": ["peaks", "gatetower", "geese"], "fg": null, "mood": "quiet"}, "峰悬驿路残云断，海浸城根老树秋。": {"t": "dusk", "w": "leaves", "m": ["cloudband", "cliff", "wallcity", "baretree"], "fg": null, "mood": "cold"}, "一夕瘴烟风卷尽，月明初上浪西楼。": {"t": "night", "w": "wind", "m": ["moon", "waves", "pavilion"], "fg": null, "mood": "quiet"}, "三月正当三十日，": {"t": "dusk", "w": "petals", "m": ["setsun", "blossom", "willow"], "fg": null, "mood": "quiet"}, "风光别我苦吟身。": {"t": "dusk", "w": "petals", "m": ["blossom", "road", "figurestaff"], "fg": null, "mood": "sad"}, "共君今夜不须睡，": {"t": "night", "w": null, "m": ["window", "figurepair", "candle"], "fg": "candle", "mood": "quiet"}, "未到晓钟犹是春。": {"t": "night", "w": "petals", "m": ["crescent", "belltower", "blossom"], "fg": null, "mood": "quiet"}, "倚杖望晴雪，溪云几万重。": {"t": "dusk", "w": null, "m": ["cloudband", "peaks", "stream", "figurestaff"], "fg": null, "mood": "cold"}, "樵人归白屋，寒日下危峰。": {"t": "dusk", "w": null, "m": ["setsun", "peaks", "hut", "figurestaff"], "fg": null, "mood": "cold"}, "野火烧冈草，断烟生石松。": {"t": "dusk", "w": "mist", "m": ["peaks", "grass", "pine"], "fg": null, "mood": "cold"}, "却回山寺路，闻打暮天钟。": {"t": "dusk", "w": null, "m": ["temple", "road", "figurestaff"], "fg": "belltower", "mood": "zen"}, "千里黄云白日曛，": {"t": "dusk", "w": "wind", "m": ["sun", "cloudband", "dunes", "road"], "fg": null, "mood": "cold"}, "北风吹雁雪纷纷。": {"t": "dusk", "w": "snow", "m": ["cloudband", "geese", "dunes"], "fg": null, "mood": "cold"}, "莫愁前路无知己，": {"t": "dusk", "w": "snow", "m": ["mountains", "road", "figurepair"], "fg": "wineset", "mood": "bold"}, "天下谁人不识君。": {"t": "dusk", "w": "snow", "m": ["setsun", "mountains", "road", "figure"], "fg": null, "mood": "bold"}, "雪净胡天牧马还，": {"t": "dusk", "w": null, "m": ["mountains", "dunes", "horse", "figureride"], "fg": null, "mood": "quiet"}, "月明羌笛戍楼间。": {"t": "night", "w": null, "m": ["moon", "mountains", "watchtower", "soldier"], "fg": null, "mood": "quiet"}, "借问梅花何处落，": {"t": "night", "w": "petals", "m": ["moon", "blossom", "figure"], "fg": null, "mood": "quiet"}, "风吹一夜满关山。": {"t": "night", "w": "petals", "m": ["moon", "peaks", "gatetower"], "fg": null, "mood": "sad"}, "旅馆寒灯独不眠，": {"t": "night", "w": null, "m": ["window", "candle", "figuresit"], "fg": "candle", "mood": "sad"}, "客心何事转凄然。": {"t": "night", "w": null, "m": ["moon", "window", "figuresit"], "fg": null, "mood": "sad"}, "故乡今夜思千里，": {"t": "night", "w": null, "m": ["moon", "mountains", "village"], "fg": null, "mood": "sad"}, "霜鬓明朝又一年。": {"t": "dawn", "w": "frost", "m": ["dawnglow", "window", "figuresit"], "fg": null, "mood": "sad"}, "营州少年厌原野，": {"t": "day", "w": null, "m": ["cloudband", "grass", "figureride"], "fg": null, "mood": "bold"}, "狐裘蒙茸猎城下。": {"t": "day", "w": "wind", "m": ["wallcity", "grass", "horse", "figureride"], "fg": null, "mood": "bold"}, "虏酒千钟不醉人，": {"t": "day", "w": null, "m": ["wallcity", "figuredrink", "wineset"], "fg": "wineset", "mood": "joy"}, "胡儿十岁能骑马。": {"t": "day", "w": "wind", "m": ["dunes", "grass", "horse", "figureride"], "fg": null, "mood": "joy"}, "汉家烟尘在东北，汉将辞家破残贼。": {"t": "day", "w": "wind", "m": ["cloudband", "wallcity", "banner", "figureride"], "fg": "banner", "mood": "war"}, "战士军前半死生，美人帐下犹歌舞。": {"t": "dusk", "w": null, "m": ["dunes", "soldier", "banner", "lantern"], "fg": null, "mood": "war"}, "相看白刃血纷纷，死节从来岂顾勋。": {"t": "dusk", "w": "wind", "m": ["dunes", "soldier", "sword"], "fg": "sword", "mood": "war"}, "君不见沙场征战苦，至今犹忆李将军。": {"t": "dusk", "w": "wind", "m": ["setsun", "dunes", "watchtower", "baretree"], "fg": null, "mood": "sad"}, "嗟君此别意何如，驻马衔杯问谪居。": {"t": "day", "w": null, "m": ["road", "horse", "figurepair", "wineset"], "fg": "wineset", "mood": "sad"}, "巫峡啼猿数行泪，衡阳归雁几封书。": {"t": "day", "w": "mist", "m": ["geese", "peaks", "cliff", "river"], "fg": null, "mood": "sad"}, "青枫江上秋帆远，白帝城边古木疏。": {"t": "dusk", "w": "leaves", "m": ["wallcity", "redmaple", "river", "sailboat"], "fg": "sailboat", "mood": "sad"}, "圣代即今多雨露，暂时分手莫踌躇。": {"t": "day", "w": "rain", "m": ["cloudband", "river", "figurepair"], "fg": null, "mood": "bold"}, "策马自沙漠，长驱登塞垣。": {"t": "day", "w": "wind", "m": ["dunes", "gatetower", "figureride"], "fg": null, "mood": "bold"}, "边城何萧条，白日黄云昏。": {"t": "dusk", "w": "wind", "m": ["sun", "cloudband", "wallcity", "baretree"], "fg": null, "mood": "cold"}, "一到征战处，每愁胡虏翻。": {"t": "dusk", "w": null, "m": ["cloudband", "watchtower", "beacon", "soldier"], "fg": "beacon", "mood": "war"}, "惆怅孙吴事，归来独闭门。": {"t": "night", "w": null, "m": ["crescent", "hut", "candle"], "fg": null, "mood": "sad"}, "万鼓雷殷地，千旗火生风。": {"t": "day", "w": "wind", "m": ["cloudband", "dunes", "banner", "soldier"], "fg": "banner", "mood": "war"}, "日轮驻霜戈，月魄悬雕弓。": {"t": "dusk", "w": "frost", "m": ["crescent", "watchtower", "soldier"], "fg": "sword", "mood": "war"}, "青海阵云匝，黑山兵气冲。": {"t": "dusk", "w": "wind", "m": ["cloudband", "peaks", "banner", "soldier"], "fg": null, "mood": "war"}, "万里不惜死，一朝得成功。": {"t": "dawn", "w": null, "m": ["dawnglow", "dunes", "figureride", "banner"], "fg": null, "mood": "bold"}, "北楼西望满晴空，积水连山胜画中。": {"t": "day", "w": null, "m": ["cloudband", "mountains", "river", "gatetower"], "fg": null, "mood": "quiet"}, "湍上急流声若箭，城头残月势如弓。": {"t": "dusk", "w": null, "m": ["crescent", "wallcity", "stream", "waves"], "fg": null, "mood": "quiet"}, "垂竿已羡磻溪老，体道犹思塞上翁。": {"t": "dusk", "w": null, "m": ["mountains", "stream", "figuresit"], "fg": null, "mood": "zen"}, "为问边庭更何事，至今羌笛怨无穷。": {"t": "night", "w": null, "m": ["moon", "gatetower", "soldier"], "fg": null, "mood": "sad"}, "世上谩相识，此翁殊不然。": {"t": "day", "w": null, "m": ["willow", "hut", "figuresit"], "fg": null, "mood": "quiet"}, "兴来书自圣，醉后语尤颠。": {"t": "day", "w": null, "m": ["hut", "figuredrink", "wineset"], "fg": null, "mood": "joy"}, "白发老闲事，青云在目前。": {"t": "day", "w": null, "m": ["cloudband", "mountains", "pine", "figuresit"], "fg": null, "mood": "zen"}, "床头一壶酒，能更几回眠。": {"t": "night", "w": null, "m": ["window", "candle", "wineset"], "fg": "wineset", "mood": "quiet"}, "尚有绨袍赠，": {"t": "dusk", "w": "snow", "m": ["gatetower", "road", "figurepair"], "fg": null, "mood": "quiet"}, "应怜范叔寒。": {"t": "dusk", "w": "snow", "m": ["baretree", "hut", "figure"], "fg": null, "mood": "cold"}, "不知天下士，": {"t": "dusk", "w": "snow", "m": ["wallcity", "road", "figurestaff"], "fg": null, "mood": "cold"}, "犹作布衣看。": {"t": "dusk", "w": "snow", "m": ["gatetower", "baretree", "figure"], "fg": null, "mood": "sad"}, "六翮飘飖私自怜，": {"t": "dusk", "w": "wind", "m": ["cloudband", "bird", "road"], "fg": null, "mood": "sad"}, "一离京洛十余年。": {"t": "dusk", "w": "wind", "m": ["setsun", "wallcity", "road", "figure"], "fg": null, "mood": "sad"}, "丈夫贫贱应未足，": {"t": "dusk", "w": "wind", "m": ["road", "baretree", "figurepair"], "fg": null, "mood": "bold"}, "今日相逢无酒钱。": {"t": "dusk", "w": null, "m": ["baretree", "figurepair", "wineset"], "fg": "wineset", "mood": "sad"}};

/* ---------- 随机与工具 ---------- */
function paHash(s){ let h=2166136261; for(let i=0;i<s.length;i++){ h^=s.charCodeAt(i); h=Math.imul(h,16777619); } return h>>>0; }
function paRng(seed){ let a=seed>>>0; return function(){ a|=0; a=(a+0x6D2B79F5)|0; let t=Math.imul(a^(a>>>15),1|a); t=(t+Math.imul(t^(t>>>7),61|t))^t; return ((t^(t>>>14))>>>0)/4294967296; }; }
function pMix(c1,c2,k){ // hex 颜色插值
  const p=h=>[parseInt(h.slice(1,3),16),parseInt(h.slice(3,5),16),parseInt(h.slice(5,7),16)];
  const a=p(c1),b=p(c2);
  const q=v=>('0'+Math.round(v).toString(16)).slice(-2);
  return '#'+q(a[0]+(b[0]-a[0])*k)+q(a[1]+(b[1]-a[1])*k)+q(a[2]+(b[2]-a[2])*k);
}
function paNum(v){ return Math.round(v*10)/10; }

/* ---------- 调色：时辰 × 情绪 × 诗人 ---------- */
const PA_TIME={
  night:{sky:['#081020','#152642','#2c4866'], far:'#3a516f', mid:'#243550', near:'#0d1728', ink:'#081120',
         light:'#f5e8c6', cel:'#f6ecca', water:['#0d1a34','#2c506e'], hazek:0.55},
  dusk: {sky:['#1c1226','#542c3a','#b05a36'], far:'#6b4152', mid:'#432a3a', near:'#221623', ink:'#170e17',
         light:'#ffd9a0', cel:'#ffce78', water:['#2a1c30','#96543c'], hazek:0.5},
  dawn: {sky:['#1d2942','#535e82','#c08d97'], far:'#5f6488', mid:'#3d4466', near:'#222942', ink:'#151b2e',
         light:'#ffe7c2', cel:'#ffe2ae', water:['#222c48','#8a7190'], hazek:0.55},
  day:  {sky:['#7fa2bc','#a8c2c8','#ddddc6'], far:'#7695aa', mid:'#4c6f88', near:'#243e52', ink:'#152836',
         light:'#fff6dd', cel:'#f4ecd2', water:['#6f96aa','#b8cfcc'], hazek:0.62},
};
const PA_MOOD={
  quiet:{acc:'#d8ab5a', wash:null,      washOp:0},
  bold: {acc:'#d84a32', wash:'#c23b2e', washOp:0.05},
  sad:  {acc:'#8fa3c0', wash:'#3d4a66', washOp:0.06},
  joy:  {acc:'#e8b04a', wash:'#e8a04a', washOp:0.05},
  cold: {acc:'#a9c6d8', wash:'#39566e', washOp:0.07},
  zen:  {acc:'#9fc0a8', wash:'#6f9080', washOp:0.05},
  war:  {acc:'#d0543a', wash:'#7a2a1a', washOp:0.07},
};
const PA_POET={
  李白:  {wash:'#d8842a', op:0.040},
  杜甫:  {wash:'#4a5468', op:0.055},
  王维:  {wash:'#6e9a86', op:0.050},
  白居易:{wash:'#d09a4a', op:0.038},
  贾岛:  {wash:'#54748c', op:0.055},
  高适:  {wash:'#a06238', op:0.050},
};
const PA_WUXING={金:'#e8c058', 木:'#4ab070', 水:'#4a90c8', 火:'#d85a40', 土:'#b08050'};

/* ---------- 字符推断（工坊自制卡兜底） ---------- */
const PA_KW=[
  [/月|婵娟/,'moon'],[/霜/,'frost*'],[/雪/,'snow*'],[/星/,'stars'],[/银河|星河/,'milkyway'],
  [/夕|落日|残阳|斜阳/,'setsun'],[/日|昼|阳/,'sun'],[/云/,'cloudband'],[/霞/,'dawnglow'],
  [/瀑/,'waterfall'],[/江|河|川/,'river'],[/湖|潭/,'lake'],[/海|涛|浪/,'waves'],[/溪|涧|泉/,'stream'],[/莲|荷|萍/,'lotuspond'],
  [/峰|岳|巅/,'peaks'],[/山|岭/,'mountains'],[/崖|壁/,'cliff'],[/漠|沙/,'dunes'],
  [/城|郭/,'wallcity'],[/关|阙/,'gatetower'],[/烽|戍/,'watchtower'],[/塔/,'pagoda'],[/寺|庙/,'temple'],[/亭|榭/,'pavilion'],
  [/楼|台/,'pavilion'],[/茅|屋|庐/,'hut'],[/村|家|邻/,'village'],[/桥/,'bridge'],[/路|道|陌/,'road'],[/窗|户|帘|床/,'window'],
  [/松/,'pine'],[/竹|篁/,'bamboo'],[/柳/,'willow'],[/花|桃|李|梅|杏/,'blossom'],[/枫|红叶/,'redmaple'],
  [/草|原/,'grass'],[/苇|芦|蒹葭/,'reeds'],[/枯|寒枝|老树/,'baretree'],
  [/雁/,'geese'],[/鸦/,'crow'],[/鸥/,'gull'],[/鸟|莺|燕|鹤|鹂/,'bird'],[/马|骝|骑/,'horse'],
  [/僧|禅/,'monk'],[/军|兵|戈|征|战/,'soldier'],[/帆/,'sailboat'],[/舟|船|棹/,'boat'],
  [/酒|杯|樽|觞|醉|酌/,'wineset'],[/剑|刀|锋/,'sword'],[/琴|弦|琵琶/,'zither'],[/灯|烛/,'lantern'],[/钟/,'belltower'],[/旗|旌/,'banner'],
  [/雨/,'rain*'],[/风/,'wind*'],[/雾|烟|岚/,'mist*'],
];
function autoScene(verse){
  const m=[]; let w=null;
  for(const [re,tag] of PA_KW){
    if(re.test(verse)){
      if(tag.endsWith('*')){ if(!w) w=tag.slice(0,-1); }
      else if(!m.includes(tag)) m.push(tag);
      if(m.length>=4) break;
    }
  }
  const night=/月|夜|宿|眠|梦|烛|灯|星/.test(verse);
  const dusk=/暮|夕|晚|黄昏|斜阳|残阳/.test(verse);
  const dawn=/晓|晨|朝|旦/.test(verse);
  if(!m.length) m.push('mountains','figure');
  if(m.length===1) m.push(night?'figuresit':'figure');
  const sky=['moon','crescent','sun','setsun','stars','milkyway','cloudband','dawnglow'];
  if(night&&!m.some(x=>sky.includes(x))) m.unshift('moon');
  return {t:night?'night':dusk?'dusk':dawn?'dawn':'day', w, m:m.slice(0,4), fg:null,
          mood:/剑|军|战|鼓|杀/.test(verse)?'war':/雪|霜|寒|冷/.test(verse)?'cold':/酒|醉|歌|喜/.test(verse)?'joy':'quiet'};
}
function sceneOf(verse){
  const s=SCENES[verse];
  if(s&&Array.isArray(s.m)&&s.m.length) return s;
  return autoScene(verse||'');
}

/* ---------- 基础笔触 ---------- */
function ridge(rng,x0,x1,y,amp,n,jag){ // 山脊折线 → 闭合面
  let d=`M${x0},${y+amp*2}L${x0},${paNum(y-rng()*amp*0.5)}`;
  const step=(x1-x0)/n;
  for(let i=1;i<=n;i++){
    const px=x0+step*i, py=y-(rng()**(jag?0.7:1.4))*amp*(0.35+0.65*Math.sin(Math.PI*i/n));
    if(jag) d+=`L${paNum(px-step*(0.2+rng()*0.3))},${paNum(py)}`;
    else d+=`Q${paNum(px-step*0.5)},${paNum(y-rng()*amp)} ${paNum(px)},${paNum(py)}`;
  }
  d+=`L${x1},${y+amp*2}Z`;
  return d;
}
function paRoof(x,y,w,lift,fill){ // 中式翘檐
  return `<path d="M${paNum(x-w/2)},${y} C${paNum(x-w*0.28)},${paNum(y-lift*0.16)} ${paNum(x-w*0.12)},${paNum(y-lift*0.42)} ${x},${paNum(y-lift*0.5)} C${paNum(x+w*0.12)},${paNum(y-lift*0.42)} ${paNum(x+w*0.28)},${paNum(y-lift*0.16)} ${paNum(x+w/2)},${y} C${paNum(x+w*0.3)},${paNum(y-lift*0.06)} ${paNum(x-w*0.3)},${paNum(y-lift*0.06)} ${paNum(x-w/2)},${y} Z" fill="${fill}"/>`;
}
function paFigure(x,y,h,pose,ink,rng){
  // y=脚底基线；背影文人剪影，pose 变体
  const r=rng||paRng(paHash(pose+h));
  const w=h*0.40, hd=h*0.085, out=[];
  const head=(hx,hy,rr)=>`<circle cx="${paNum(hx)}" cy="${paNum(hy)}" r="${paNum(rr)}" fill="${ink}"/>`;
  const robe=(cx,fy,fh,sway)=>`<path d="M${paNum(cx-fh*0.19)},${fy} C${paNum(cx-fh*0.16+sway)},${paNum(fy-fh*0.4)} ${paNum(cx-fh*0.12)},${paNum(fy-fh*0.58)} ${paNum(cx-fh*0.07)},${paNum(fy-fh*0.7)} L${paNum(cx+fh*0.07)},${paNum(fy-fh*0.7)} C${paNum(cx+fh*0.12)},${paNum(fy-fh*0.58)} ${paNum(cx+fh*0.17+sway)},${paNum(fy-fh*0.4)} ${paNum(cx+fh*0.21)},${fy} Z" fill="${ink}"/>`;
  switch(pose){
    case 'figuresit':
      out.push(`<path d="M${paNum(x-w*0.55)},${y} Q${x},${paNum(y-h*0.9)} ${paNum(x+w*0.55)},${y} Z" fill="${ink}"/>`, head(x,y-h*0.78,hd*1.1));
      break;
    case 'figurestaff':
      out.push(robe(x,y,h,3), head(x-h*0.02,y-h*0.8,hd));
      out.push(`<path d="M${paNum(x+w*0.32)},${paNum(y+2)} L${paNum(x+w*0.42)},${paNum(y-h*0.62)}" stroke="${ink}" stroke-width="${paNum(h*0.025)}" stroke-linecap="round"/>`);
      out.push(`<path d="M${paNum(x+w*0.1)},${paNum(y-h*0.52)} L${paNum(x+w*0.4)},${paNum(y-h*0.58)}" stroke="${ink}" stroke-width="${paNum(h*0.05)}" stroke-linecap="round"/>`);
      break;
    case 'figuredrink':
      out.push(robe(x,y,h,-2), head(x+h*0.04,y-h*0.8,hd));
      out.push(`<path d="M${paNum(x+w*0.08)},${paNum(y-h*0.6)} Q${paNum(x+w*0.42)},${paNum(y-h*0.72)} ${paNum(x+w*0.5)},${paNum(y-h*0.86)}" stroke="${ink}" stroke-width="${paNum(h*0.05)}" fill="none" stroke-linecap="round"/>`);
      out.push(`<path d="M${paNum(x+w*0.42)},${paNum(y-h*0.86)} q${paNum(h*0.055)},${paNum(h*0.02)} ${paNum(h*0.11)},0 l${paNum(-h*0.014)},${paNum(h*0.05)} q${paNum(-h*0.04)},${paNum(h*0.02)} ${paNum(-h*0.08)},0 Z" fill="${ink}"/>`);
      break;
    case 'figurepair':
      out.push(robe(x-w*0.42,y,h*0.97,2), head(x-w*0.44,y-h*0.78,hd*0.97));
      out.push(robe(x+w*0.42,y-h*0.01,h*0.92,-2), head(x+w*0.44,y-h*0.75,hd*0.92));
      break;
    case 'monk':
      out.push(`<path d="M${paNum(x-w*0.3)},${y} C${paNum(x-w*0.26)},${paNum(y-h*0.5)} ${paNum(x-w*0.14)},${paNum(y-h*0.68)} ${x},${paNum(y-h*0.7)} C${paNum(x+w*0.14)},${paNum(y-h*0.68)} ${paNum(x+w*0.26)},${paNum(y-h*0.5)} ${paNum(x+w*0.3)},${y} Z" fill="${ink}"/>`, head(x,y-h*0.8,hd*1.05));
      break;
    case 'soldier':
      out.push(robe(x,y,h,0), head(x,y-h*0.8,hd));
      out.push(`<path d="M${paNum(x-hd*1.4)},${paNum(y-h*0.86)} L${paNum(x+hd*1.4)},${paNum(y-h*0.86)}" stroke="${ink}" stroke-width="${paNum(h*0.03)}"/>`); // 盔沿
      out.push(`<path d="M${paNum(x+w*0.34)},${paNum(y+2)} L${paNum(x+w*0.34)},${paNum(y-h*1.05)}" stroke="${ink}" stroke-width="${paNum(h*0.028)}"/>`);
      out.push(`<path d="M${paNum(x+w*0.34)},${paNum(y-h*1.05)} l${paNum(h*0.05)},${paNum(h*0.12)} l${paNum(-h*0.1)},0 Z" fill="${ink}"/>`); // 戟尖
      break;
    default: // figure 立姿
      out.push(robe(x,y,h,r()*4-2), head(x+(r()*2-1)*h*0.02,y-h*0.8,hd));
  }
  return out.join('');
}
function paHorse(x,y,s,ink,rider){ // y=蹄线 s=体长
  const h=s*0.62;
  let o=`<path d="M${paNum(x-s*0.42)},${paNum(y-h*0.52)} C${paNum(x-s*0.5)},${paNum(y-h*0.8)} ${paNum(x-s*0.34)},${paNum(y-h*0.92)} ${paNum(x-s*0.3)},${paNum(y-h*1.02)} L${paNum(x-s*0.24)},${paNum(y-h*1.28)} L${paNum(x-s*0.16)},${paNum(y-h*1.02)} C${paNum(x-s*0.05)},${paNum(y-h*0.88)} ${paNum(x+s*0.22)},${paNum(y-h*0.86)} ${paNum(x+s*0.36)},${paNum(y-h*0.7)} C${paNum(x+s*0.5)},${paNum(y-h*0.52)} ${paNum(x+s*0.46)},${paNum(y-h*0.3)} ${paNum(x+s*0.4)},${paNum(y-h*0.28)} L${paNum(x+s*0.34)},${y} L${paNum(x+s*0.26)},${paNum(y-h*0.3)} L${paNum(x+s*0.1)},${paNum(y-h*0.32)} L${paNum(x+s*0.05)},${y} L${paNum(x-s*0.05)},${paNum(y-h*0.3)} L${paNum(x-s*0.2)},${paNum(y-h*0.3)} L${paNum(x-s*0.3)},${y} L${paNum(x-s*0.34)},${paNum(y-h*0.34)} Z" fill="${ink}"/>`;
  o+=`<path d="M${paNum(x-s*0.42)},${paNum(y-h*0.55)} C${paNum(x-s*0.56)},${paNum(y-h*0.5)} ${paNum(x-s*0.6)},${paNum(y-h*0.3)} ${paNum(x-s*0.55)},${paNum(y-h*0.12)}" stroke="${ink}" stroke-width="${paNum(s*0.045)}" fill="none" stroke-linecap="round"/>`; // 尾
  if(rider) o+=paFigure(x+s*0.02,y-h*0.78,s*0.62,'figure',ink,null);
  return o;
}

/* ---------- 场景合成 ---------- */
function sceneSVG(desc, opt){
  const W=opt.W||300, H=opt.H||420;
  const seed=paHash((opt.seed||'')+(desc.m||[]).join()+desc.t);
  const rng=paRng(seed);
  const T=PA_TIME[desc.t]||PA_TIME.day;
  const MO=PA_MOOD[desc.mood]||PA_MOOD.quiet;
  const PG=PA_POET[opt.poet];
  const uid='g'+(seed%100000);
  const hy=Math.round(H*(0.56+rng()*0.1));           // 地平线
  const NSEG=Math.max(5,Math.round(7*W/H));          // 山脊分段随画幅加密
  const motifs=(desc.m||[]).slice(0,5);
  const has=t=>motifs.includes(t);
  const waterM=['river','lake','waterfall','waves','stream','lotuspond'].filter(has);
  const hasWater=waterM.length>0 || has('sailboat')||has('boat')||has('figureboat')||has('gull')||has('bridge');
  const heroK=opt.heroMode?1.55:1;                   // 立绘：主体放大
  const L={sky:[],cel:[],far:[],mid:[],water:[],near:[],fg:[],wx:[],lite:[]};
  const far=pMix(T.far,T.sky[2],T.hazek*0.5), mid=T.mid, near=T.near, ink=T.ink;

  /* 天空 */
  L.sky.push(`<rect width="${W}" height="${H}" fill="url(#sk${uid})"/>`);
  /* 地面 / 水面：分层入画 */
  if(hasWater){
    L.water.push(`<rect x="0" y="${hy}" width="${W}" height="${H-hy}" fill="url(#wt${uid})"/>`);
    // 对岸远滩 + 水平线亮痕
    L.water.push(`<path d="${ridge(rng,-10,W+10,hy+H*0.012,H*0.02,NSEG+3,false)}" fill="${pMix(far,T.water[0],0.5)}" opacity=".6"/>`);
    L.water.push(`<path d="M0,${hy} H${W}" stroke="${pMix(T.light,T.sky[2],0.4)}" stroke-width="1" opacity=".35"/>`);
    // 近岸黑滩
    L.near.push(`<path d="${ridge(rng,-10,W+10,H*0.965,H*0.06,NSEG,false)}" fill="${pMix(ink,near,0.4)}"/>`);
  }else{
    L.mid.push(`<rect x="0" y="${hy}" width="${W}" height="${H-hy}" fill="url(#gd${uid})"/>`);
    // 中景丘带 + 近景暗坡，打破平地
    L.mid.push(`<path d="${ridge(rng,-10,W+10,hy+H*0.09,H*0.05,NSEG+2,false)}" fill="${pMix(mid,near,0.45)}" opacity=".8"/>`);
    L.near.push(`<path d="${ridge(rng,-10,W+10,H*0.985,H*0.075,NSEG,false)}" fill="${pMix(near,ink,0.5)}"/>`);
    // 地面墨点草痕
    let tick='';
    for(let i=0;i<Math.round(16*W/300);i++){
      const tx=rng()*W, ty=hy+H*0.12+rng()*(H-hy-H*0.16), tl=2+rng()*5;
      tick+=`<path d="M${paNum(tx)},${paNum(ty)} l${paNum(rng()*2-1)},${paNum(-tl)}" stroke="${pMix(near,T.light,0.16)}" stroke-width="1" opacity="${paNum(0.16+rng()*0.22)}"/>`;
    }
    L.near.push(tick);
  }

  /* 天体位置 */
  const celX=W*(0.28+rng()*0.44), celY=H*(0.13+rng()*0.1), celR=Math.min(W,H)*0.1*(0.9+rng()*0.5);
  let hasCel=false;

  function figGroup(x,y,h,pose){
    return `<ellipse cx="${paNum(x)}" cy="${paNum(y-h*0.42)}" rx="${paNum(h*0.75)}" ry="${paNum(h*0.65)}" fill="url(#fh${uid})"/>`+
      `<ellipse cx="${paNum(x)}" cy="${paNum(y+2)}" rx="${paNum(h*0.33)}" ry="${paNum(h*0.045)}" fill="${ink}" opacity=".32"/>`+
      paFigure(x,y,h,pose,ink,rng);
  }
  const P={
    moon(){ hasCel=true;
      L.cel.push(`<circle cx="${paNum(celX)}" cy="${paNum(celY)}" r="${paNum(celR*2.6)}" fill="url(#ha${uid})"/>`,
        `<circle cx="${paNum(celX)}" cy="${paNum(celY)}" r="${paNum(celR)}" fill="${T.cel}"/>`,
        `<circle cx="${paNum(celX-celR*0.3)}" cy="${paNum(celY-celR*0.2)}" r="${paNum(celR*0.16)}" fill="${pMix(T.cel,'#c8b890',0.5)}" opacity=".5"/>`,
        `<circle cx="${paNum(celX+celR*0.25)}" cy="${paNum(celY+celR*0.3)}" r="${paNum(celR*0.11)}" fill="${pMix(T.cel,'#c8b890',0.5)}" opacity=".4"/>`);
    },
    crescent(){ hasCel=true;
      L.cel.push(`<circle cx="${paNum(celX)}" cy="${paNum(celY)}" r="${paNum(celR*2.2)}" fill="url(#ha${uid})"/>`,
        `<path d="M${paNum(celX)},${paNum(celY-celR)} A${paNum(celR)},${paNum(celR)} 0 1 1 ${paNum(celX)},${paNum(celY+celR)} A${paNum(celR*1.35)},${paNum(celR*1.35)} 0 1 0 ${paNum(celX)},${paNum(celY-celR)} Z" fill="${T.cel}"/>`);
    },
    sun(){ hasCel=true;
      L.cel.push(`<circle cx="${paNum(celX)}" cy="${paNum(celY)}" r="${paNum(celR*2.4)}" fill="url(#ha${uid})"/>`,
        `<circle cx="${paNum(celX)}" cy="${paNum(celY)}" r="${paNum(celR*0.92)}" fill="${T.cel}"/>`);
    },
    setsun(){ hasCel=true;
      const sy=hy-celR*0.5;
      L.cel.push(`<circle cx="${paNum(celX)}" cy="${paNum(sy)}" r="${paNum(celR*3)}" fill="url(#ha${uid})"/>`,
        `<circle cx="${paNum(celX)}" cy="${paNum(sy)}" r="${paNum(celR*1.25)}" fill="${pMix(T.cel,'#ff7a40',0.45)}"/>`);
    },
    stars(){
      const n=Math.round((16+Math.floor(rng()*12))*W/300);
      for(let i=0;i<n;i++){
        const sx=rng()*W, sy=rng()*hy*0.78, sr=0.7+rng()*1.7;
        L.sky.push(`<circle cx="${paNum(sx)}" cy="${paNum(sy)}" r="${paNum(sr)}" fill="${T.cel}" opacity="${paNum(0.35+rng()*0.6)}"/>`);
        if(rng()<0.28) L.sky.push(`<path d="M${paNum(sx-sr*3.4)},${paNum(sy)} L${paNum(sx+sr*3.4)},${paNum(sy)} M${paNum(sx)},${paNum(sy-sr*3.4)} L${paNum(sx)},${paNum(sy+sr*3.4)}" stroke="${T.cel}" stroke-width=".6" opacity=".55"/>`);
      }
    },
    milkyway(){
      L.sky.push(`<g transform="rotate(${paNum(-24+rng()*10)} ${W/2} ${H*0.25})"><rect x="${-W*0.3}" y="${paNum(H*0.1)}" width="${W*1.6}" height="${paNum(H*0.16)}" fill="url(#mw${uid})"/></g>`);
      for(let i=0;i<26;i++){ const sx=rng()*W, sy=rng()*hy*0.7;
        L.sky.push(`<circle cx="${paNum(sx)}" cy="${paNum(sy)}" r="${paNum(0.4+rng()*1.1)}" fill="${T.cel}" opacity="${paNum(0.25+rng()*0.6)}"/>`); }
    },
    cloudband(){
      for(let i=0;i<3+Math.floor(rng()*2);i++){
        const cy=H*(0.12+rng()*0.3), cw=W*(0.34+rng()*0.44), cx=rng()*W;
        L.cel.push(`<ellipse cx="${paNum(cx)}" cy="${paNum(cy)}" rx="${paNum(cw/2)}" ry="${paNum(cw*0.022)}" fill="${pMix(T.sky[2],T.light,0.3)}" opacity="${paNum(0.2+rng()*0.16)}"/>`,
          `<ellipse cx="${paNum(cx+cw*0.2)}" cy="${paNum(cy-cw*0.018)}" rx="${paNum(cw*0.3)}" ry="${paNum(cw*0.015)}" fill="${pMix(T.sky[2],T.light,0.42)}" opacity="${paNum(0.2+rng()*0.14)}"/>`,
          `<ellipse cx="${paNum(cx-cw*0.14)}" cy="${paNum(cy+cw*0.02)}" rx="${paNum(cw*0.24)}" ry="${paNum(cw*0.012)}" fill="${pMix(T.sky[2],T.light,0.2)}" opacity="${paNum(0.16+rng()*0.14)}"/>`);
      }
    },
    dawnglow(){
      L.cel.push(`<rect x="0" y="${paNum(hy-H*0.24)}" width="${W}" height="${paNum(H*0.24)}" fill="url(#dg${uid})"/>`);
    },
    mountains(){
      L.far.push(`<path d="${ridge(rng,-10,W+10,hy-H*0.02,H*0.13,NSEG,false)}" fill="${pMix(far,T.sky[2],0.4)}" opacity=".8"/>`);
      L.far.push(`<path d="${ridge(rng,-10,W+10,hy,H*0.2,NSEG,false)}" fill="${far}" opacity=".9"/>`);
      L.far.push(`<path d="${ridge(rng,-10,W+10,hy,H*0.115,NSEG-1,false)}" fill="${pMix(far,mid,0.6)}"/>`);
    },
    peaks(){
      L.far.push(`<path d="${ridge(rng,-10,W+10,hy-H*0.03,H*0.2,NSEG,true)}" fill="${pMix(far,T.sky[2],0.42)}" opacity=".85"/>`);
      L.far.push(`<path d="${ridge(rng,-10,W+10,hy,H*0.36,NSEG+1,true)}" fill="${far}" opacity=".92"/>`);
      L.far.push(`<path d="${ridge(rng,-20,W*0.85,hy,H*0.23,NSEG-1,true)}" fill="${pMix(far,mid,0.62)}"/>`);
    },
    cliff(){
      const cx=rng()<0.5?0:W, d=cx===0?1:-1, w1=W*0.3;
      const X=k=>paNum(cx+d*w1*k);
      L.mid.push(`<path d="M${cx},${H} L${cx},${paNum(H*0.03)} C${X(0.42)},${paNum(H*0.06)} ${X(0.26)},${paNum(H*0.16)} ${X(0.48)},${paNum(H*0.28)} C${X(0.66)},${paNum(H*0.38)} ${X(0.3)},${paNum(H*0.5)} ${X(0.52)},${paNum(H*0.62)} C${X(0.7)},${paNum(H*0.74)} ${X(0.42)},${paNum(H*0.86)} ${X(0.6)},${H} Z" fill="${mid}"/>`);
      L.mid.push(`<path d="M${cx},${H} L${cx},${paNum(H*0.3)} C${X(0.2)},${paNum(H*0.4)} ${X(0.12)},${paNum(H*0.6)} ${X(0.3)},${paNum(H*0.78)} C${X(0.4)},${paNum(H*0.9)} ${X(0.24)},${paNum(H*0.95)} ${X(0.34)},${H} Z" fill="${pMix(mid,ink,0.4)}"/>`);
      for(let i=0;i<4;i++){
        const sy=H*(0.16+i*0.2);
        L.mid.push(`<path d="M${X(0.06+rng()*0.1)},${paNum(sy)} q${paNum(d*w1*0.16)},${paNum(H*0.015)} ${paNum(d*w1*(0.26+rng()*0.14))},${paNum(H*0.005+rng()*4)}" stroke="${pMix(mid,T.light,0.2)}" stroke-width="1.1" fill="none" opacity=".4"/>`);
      }
      const ty=H*(0.05+rng()*0.06);
      L.mid.push(`<path d="M${X(0.34)},${paNum(ty+H*0.03)} L${X(0.5)},${paNum(ty)}" stroke="${ink}" stroke-width="2"/>`,
        `<ellipse cx="${X(0.52)}" cy="${paNum(ty)}" rx="${paNum(w1*0.16)}" ry="${paNum(w1*0.05)}" fill="${ink}"/>`,
        `<ellipse cx="${X(0.44)}" cy="${paNum(ty+H*0.016)}" rx="${paNum(w1*0.11)}" ry="${paNum(w1*0.04)}" fill="${ink}" opacity=".85"/>`);
    },
    dunes(){
      L.far.push(`<path d="M-10,${hy} Q${paNum(W*0.25)},${paNum(hy-H*0.07)} ${paNum(W*0.5)},${hy} T${W+10},${paNum(hy-H*0.02)} L${W+10},${H} L-10,${H} Z" fill="${pMix(far,'#a07040',0.35)}"/>`);
      L.mid.push(`<path d="M-10,${paNum(hy+H*0.1)} Q${paNum(W*0.4)},${paNum(hy+H*0.02)} ${paNum(W*0.75)},${paNum(hy+H*0.12)} T${W+10},${paNum(hy+H*0.08)} L${W+10},${H} L-10,${H} Z" fill="${pMix(mid,'#8a5a30',0.3)}"/>`);
    },
    wallcity(){
      const wy=hy-H*0.015, wh=H*0.05, teeth=10;
      let d=`M-5,${paNum(wy)} `;
      for(let i=0;i<=teeth;i++){ const tx=-5+(W+10)/teeth*i;
        d+=`L${paNum(tx)},${paNum(wy)} L${paNum(tx)},${paNum(wy-wh*0.3)} L${paNum(tx+(W+10)/teeth*0.45)},${paNum(wy-wh*0.3)} L${paNum(tx+(W+10)/teeth*0.45)},${paNum(wy)} `; }
      d+=`L${W+5},${paNum(wy+wh)} L-5,${paNum(wy+wh)} Z`;
      L.far.push(`<path d="${d}" fill="${pMix(far,ink,0.3)}"/>`);
    },
    gatetower(){
      const gx=W*(0.3+rng()*0.4), gw=W*0.34, gy=hy+H*0.005;
      L.mid.push(`<rect x="${paNum(gx-gw/2)}" y="${paNum(gy-H*0.1)}" width="${paNum(gw)}" height="${paNum(H*0.1)}" fill="${mid}"/>`,
        `<path d="M${paNum(gx-gw*0.14)},${gy} L${paNum(gx-gw*0.14)},${paNum(gy-H*0.055)} A${paNum(gw*0.14)},${paNum(gw*0.14)} 0 0 1 ${paNum(gx+gw*0.14)},${paNum(gy-H*0.055)} L${paNum(gx+gw*0.14)},${gy} Z" fill="${pMix(T.sky[1],T.sky[2],0.5)}"/>`,
        `<rect x="${paNum(gx-gw*0.4)}" y="${paNum(gy-H*0.155)}" width="${paNum(gw*0.8)}" height="${paNum(H*0.055)}" fill="${pMix(mid,ink,0.4)}"/>`,
        paRoof(gx,gy-H*0.155,gw*0.94,H*0.05,pMix(mid,ink,0.55)));
    },
    watchtower(){
      const tx=W*(0.6+rng()*0.25), ty=hy+H*0.01, tw=W*0.1;
      L.mid.push(`<path d="M${paNum(tx-tw/2)},${ty} L${paNum(tx-tw*0.34)},${paNum(ty-H*0.2)} L${paNum(tx+tw*0.34)},${paNum(ty-H*0.2)} L${paNum(tx+tw/2)},${ty} Z" fill="${pMix(mid,ink,0.3)}"/>`,
        `<rect x="${paNum(tx-tw*0.5)}" y="${paNum(ty-H*0.235)}" width="${paNum(tw)}" height="${paNum(H*0.035)}" fill="${pMix(mid,ink,0.45)}"/>`,
        paRoof(tx,ty-H*0.235,tw*1.3,H*0.028,pMix(mid,ink,0.6)));
    },
    pagoda(){
      const px=W*(0.25+rng()*0.5), py=hy+H*0.005, pw=W*0.16, tiers=4+Math.floor(rng()*2);
      let o='';
      for(let i=0;i<tiers;i++){
        const ty=py-H*0.05*i, tw=pw*(1-i*0.14);
        o+=`<rect x="${paNum(px-tw*0.32)}" y="${paNum(ty-H*0.038)}" width="${paNum(tw*0.64)}" height="${paNum(H*0.038)}" fill="${pMix(far,ink,0.28)}"/>`+paRoof(px,ty-H*0.038,tw,H*0.026,pMix(far,ink,0.42));
      }
      o+=`<path d="M${paNum(px)},${paNum(py-H*0.05*tiers-H*0.01)} L${paNum(px)},${paNum(py-H*0.05*tiers-H*0.045)}" stroke="${pMix(far,ink,0.4)}" stroke-width="2"/>`;
      L.far.push(o);
    },
    temple(){
      const tx=W*(0.3+rng()*0.4), ty=hy-H*0.02, tw=Math.max(W*0.24,H*0.3);
      L.far.push(`<rect x="${paNum(tx-tw*0.4)}" y="${paNum(ty-H*0.05)}" width="${paNum(tw*0.8)}" height="${paNum(H*0.05)}" fill="${pMix(far,ink,0.3)}"/>`,
        paRoof(tx,ty-H*0.05,tw,H*0.045,pMix(far,ink,0.45)),
        `<rect x="${paNum(tx-tw*0.28)}" y="${paNum(ty-H*0.115)}" width="${paNum(tw*0.56)}" height="${paNum(H*0.028)}" fill="${pMix(far,ink,0.35)}"/>`,
        paRoof(tx,ty-H*0.115,tw*0.7,H*0.04,pMix(far,ink,0.5)));
    },
    pavilion(){
      const px=W*(0.28+rng()*0.44), py=hasWater?hy+H*0.09:hy+H*0.03, pw=W*0.2;
      L.mid.push(`<path d="M${paNum(px-pw*0.3)},${py} L${paNum(px-pw*0.3)},${paNum(py-H*0.07)} M${paNum(px+pw*0.3)},${py} L${paNum(px+pw*0.3)},${paNum(py-H*0.07)} M${paNum(px-pw*0.18)},${py} L${paNum(px-pw*0.18)},${paNum(py-H*0.07)} M${paNum(px+pw*0.18)},${py} L${paNum(px+pw*0.18)},${paNum(py-H*0.07)}" stroke="${pMix(mid,ink,0.5)}" stroke-width="2"/>`,
        `<rect x="${paNum(px-pw*0.36)}" y="${paNum(py-H*0.078)}" width="${paNum(pw*0.72)}" height="${paNum(H*0.012)}" fill="${pMix(mid,ink,0.5)}"/>`,
        paRoof(px,py-H*0.078,pw,H*0.05,pMix(mid,ink,0.62)),
        `<rect x="${paNum(px-pw*0.4)}" y="${paNum(py)}" width="${paNum(pw*0.8)}" height="${paNum(H*0.008)}" fill="${pMix(mid,ink,0.45)}"/>`);
      if(hasWater) L.water.push(`<rect x="${paNum(px-pw*0.3)}" y="${paNum(py+2)}" width="${paNum(pw*0.6)}" height="${paNum(H*0.05)}" fill="${pMix(mid,ink,0.4)}" opacity=".25"/>`);
    },
    hut(){
      const hx=W*(0.3+rng()*0.4), hyy=hy+H*(hasWater?0.02:0.1), hw=Math.max(W*0.2,H*0.24);
      L.near.push(`<rect x="${paNum(hx-hw*0.34)}" y="${paNum(hyy-H*0.06)}" width="${paNum(hw*0.68)}" height="${paNum(H*0.06)}" fill="${pMix(near,ink,0.4)}"/>`,
        `<path d="M${paNum(hx-hw*0.52)},${paNum(hyy-H*0.055)} Q${paNum(hx)},${paNum(hyy-H*0.16)} ${paNum(hx+hw*0.52)},${paNum(hyy-H*0.055)} L${paNum(hx+hw*0.42)},${paNum(hyy-H*0.04)} Q${paNum(hx)},${paNum(hyy-H*0.125)} ${paNum(hx-hw*0.42)},${paNum(hyy-H*0.04)} Z" fill="${pMix(near,'#907040',0.35)}"/>`,
        `<rect x="${paNum(hx-hw*0.08)}" y="${paNum(hyy-H*0.045)}" width="${paNum(hw*0.16)}" height="${paNum(H*0.045)}" fill="${T.light}" opacity=".55"/>`);
    },
    village(){
      for(let i=0;i<3;i++){
        const vx=W*(0.15+rng()*0.7), vy=hy-H*0.01-rng()*H*0.02, vw=Math.max(W*0.07,H*0.085);
        L.far.push(`<rect x="${paNum(vx-vw/2)}" y="${paNum(vy-vw*0.5)}" width="${paNum(vw)}" height="${paNum(vw*0.5)}" fill="${pMix(far,ink,0.35)}"/>`,
          `<path d="M${paNum(vx-vw*0.62)},${paNum(vy-vw*0.48)} L${paNum(vx)},${paNum(vy-vw*0.95)} L${paNum(vx+vw*0.62)},${paNum(vy-vw*0.48)} Z" fill="${pMix(far,ink,0.5)}"/>`);
        if(rng()<0.6) L.far.push(`<path d="M${paNum(vx+vw*0.2)},${paNum(vy-vw*0.95)} C${paNum(vx+vw*0.3)},${paNum(vy-vw*1.6)} ${paNum(vx)},${paNum(vy-vw*2)} ${paNum(vx+vw*0.24)},${paNum(vy-vw*2.6)}" stroke="${pMix(far,T.light,0.4)}" stroke-width="${paNum(vw*0.14)}" fill="none" opacity=".4" stroke-linecap="round"/>`);
      }
    },
    bridge(){
      const bx=W*(0.3+rng()*0.4), by=hy+H*0.1, bw=W*0.44;
      L.mid.push(`<path d="M${paNum(bx-bw/2)},${paNum(by)} Q${paNum(bx)},${paNum(by-H*0.09)} ${paNum(bx+bw/2)},${paNum(by)} L${paNum(bx+bw/2)},${paNum(by+4)} Q${paNum(bx)},${paNum(by-H*0.075)} ${paNum(bx-bw/2)},${paNum(by+4)} Z" fill="${pMix(mid,ink,0.5)}"/>`,
        `<path d="M${paNum(bx-bw*0.2)},${paNum(by-H*0.028)} A${paNum(bw*0.2)},${paNum(H*0.05)} 0 0 1 ${paNum(bx+bw*0.2)},${paNum(by-H*0.028)}" fill="${pMix(T.sky[1],T.sky[2],0.4)}"/>`);
      L.water.push(`<path d="M${paNum(bx-bw*0.18)},${paNum(by+6)} A${paNum(bw*0.18)},${paNum(H*0.04)} 0 0 0 ${paNum(bx+bw*0.18)},${paNum(by+6)}" fill="${pMix(mid,ink,0.4)}" opacity=".3"/>`);
    },
    road(){
      L.near.push(`<path d="M${paNum(W*0.46)},${paNum(hy+2)} C${paNum(W*(0.3+rng()*0.1))},${paNum(hy+H*0.1)} ${paNum(W*(0.6+rng()*0.2))},${paNum(hy+H*0.2)} ${paNum(W*(0.25+rng()*0.2))},${H} L${paNum(W*(0.5+rng()*0.2))},${H} C${paNum(W*0.72)},${paNum(hy+H*0.18)} ${paNum(W*0.5)},${paNum(hy+H*0.08)} ${paNum(W*0.5)},${paNum(hy+2)} Z" fill="${pMix(mid,T.light,0.25)}" opacity=".5"/>`);
    },
    window(){ /* 室内框式构图：后置处理 */ },
    river(){
      L.water.push(`<path d="M0,${paNum(hy+H*0.02)} C${paNum(W*0.3)},${paNum(hy+H*0.04)} ${paNum(W*0.6)},${paNum(hy+H*0.01)} ${W},${paNum(hy+H*0.05)}" stroke="${pMix(T.water[1],T.light,0.35)}" stroke-width="1.4" fill="none" opacity=".6"/>`);
      for(let i=0;i<9;i++){
        const wy=hy+H*0.05+i*H*0.036, ww=W*(0.16+rng()*0.5);
        L.water.push(`<path d="M${paNum(rng()*(W-ww))},${paNum(wy)} h${paNum(ww)}" stroke="${pMix(T.water[1],T.light,0.28)}" stroke-width="${paNum(1+i*0.35)}" opacity="${paNum(0.28+rng()*0.22)}" stroke-linecap="round"/>`);
      }
      for(let i=0;i<3;i++){
        const wy=hy+H*(0.14+rng()*0.16), ww=W*(0.06+rng()*0.1);
        L.water.push(`<ellipse cx="${paNum(rng()*W)}" cy="${paNum(wy)}" rx="${paNum(ww)}" ry="${paNum(2+rng()*2)}" fill="${pMix(T.water[0],ink,0.3)}" opacity=".4"/>`);
      }
    },
    lake(){
      for(let i=0;i<8;i++){
        const wy=hy+H*0.04+i*H*0.035, ww=W*(0.12+rng()*0.32);
        L.water.push(`<ellipse cx="${paNum(rng()*W)}" cy="${paNum(wy)}" rx="${paNum(ww/2)}" ry="${paNum(1.2+i*0.2)}" fill="${pMix(T.water[1],T.light,0.3)}" opacity="${paNum(0.2+rng()*0.2)}"/>`);
      }
    },
    waterfall(){
      const fx=W*(0.3+rng()*0.36), fw=W*0.11;
      L.mid.push(`<path d="M${paNum(fx-fw*2.4)},${paNum(H*0.02)} L${paNum(fx-fw*0.7)},${paNum(H*0.08)} L${paNum(fx-fw*0.62)},${paNum(hy+H*0.12)} L${paNum(fx-fw*2.8)},${paNum(hy+H*0.16)} Z" fill="${mid}"/>`,
        `<path d="M${paNum(fx+fw*0.7)},${paNum(H*0.05)} L${paNum(fx+fw*2.6)},${paNum(H*0.01)} L${paNum(fx+fw*3)},${paNum(hy+H*0.18)} L${paNum(fx+fw*0.66)},${paNum(hy+H*0.13)} Z" fill="${pMix(mid,ink,0.25)}"/>`);
      L.water.push(`<rect x="${paNum(fx-fw*0.62)}" y="${paNum(H*0.06)}" width="${paNum(fw*1.28)}" height="${paNum(hy+H*0.1-H*0.06)}" fill="url(#fa${uid})"/>`);
      for(let i=0;i<4;i++) L.water.push(`<ellipse cx="${paNum(fx+(rng()*2-1)*fw)}" cy="${paNum(hy+H*0.11+rng()*H*0.03)}" rx="${paNum(fw*(0.5+rng()*0.7))}" ry="${paNum(3+rng()*3)}" fill="${T.light}" opacity="${paNum(0.14+rng()*0.16)}"/>`);
    },
    waves(){
      for(let i=0;i<6;i++){
        const wy=hy+H*0.03+i*H*0.05;
        let d=`M-6,${paNum(wy)}`;
        for(let x=0;x<W+20;x+=26) d+=` q13,${paNum(-5-rng()*6)} 26,0`;
        L.water.push(`<path d="${d}" stroke="${pMix(T.water[1],T.light,0.3)}" stroke-width="${paNum(1+i*0.25)}" fill="none" opacity="${paNum(0.5-i*0.05)}"/>`);
      }
    },
    stream(){
      L.water.push(`<path d="M${paNum(W*0.42)},${paNum(hy)} C${paNum(W*0.3)},${paNum(hy+H*0.12)} ${paNum(W*0.6)},${paNum(hy+H*0.2)} ${paNum(W*0.36)},${H} L${paNum(W*0.6)},${H} C${paNum(W*0.76)},${paNum(hy+H*0.2)} ${paNum(W*0.5)},${paNum(hy+H*0.1)} ${paNum(W*0.52)},${paNum(hy)} Z" fill="url(#wt${uid})"/>`,
        `<path d="M${paNum(W*0.46)},${paNum(hy+H*0.04)} C${paNum(W*0.4)},${paNum(hy+H*0.12)} ${paNum(W*0.56)},${paNum(hy+H*0.18)} ${paNum(W*0.47)},${paNum(hy+H*0.3)}" stroke="${pMix(T.water[1],T.light,0.35)}" stroke-width="1.4" fill="none" opacity=".55"/>`);
    },
    lotuspond(){
      for(let i=0;i<7;i++){
        const lx=W*(0.1+rng()*0.8), ly=hy+H*0.08+rng()*H*0.22, lr=6+rng()*13;
        L.water.push(`<path d="M${paNum(lx)},${paNum(ly)} m${paNum(-lr)},0 a${paNum(lr)},${paNum(lr*0.42)} 0 1 0 ${paNum(lr*2)},0 a${paNum(lr)},${paNum(lr*0.42)} 0 1 0 ${paNum(-lr*2)},0 M${paNum(lx)},${paNum(ly)} l${paNum(lr*0.8)},${paNum(-lr*0.2)}" fill="${pMix('#2e5e46',T.water[1],0.3)}" stroke="${pMix(T.water[0],ink,0.3)}" stroke-width=".6" opacity="${paNum(0.75+rng()*0.25)}"/>`);
      }
      L.water.push(`<path d="M${paNum(W*0.6)},${paNum(hy+H*0.16)} q2,-14 0,-20 q6,8 3,20 Z" fill="#c47a8a"/>`);
    },
    pine(){
      const px=W*(rng()<0.5?0.14+rng()*0.12:0.72+rng()*0.14), py=H*(0.985), s=H*0.4*(0.85+rng()*0.4);
      let o=`<path d="M${paNum(px)},${paNum(py)} C${paNum(px+s*0.03)},${paNum(py-s*0.38)} ${paNum(px-s*0.07)},${paNum(py-s*0.58)} ${paNum(px+s*0.06)},${paNum(py-s*0.88)}" stroke="${ink}" stroke-width="${paNum(s*0.055)}" fill="none" stroke-linecap="round"/>`;
      o+=`<path d="M${paNum(px-s*0.01)},${paNum(py-s*0.34)} C${paNum(px-s*0.14)},${paNum(py-s*0.4)} ${paNum(px-s*0.2)},${paNum(py-s*0.46)} ${paNum(px-s*0.27)},${paNum(py-s*0.48)}" stroke="${ink}" stroke-width="${paNum(s*0.032)}" fill="none" stroke-linecap="round"/>`;
      for(let i=0;i<5;i++){
        const by=py-s*(0.36+i*0.14), bx=px+(i%2?-1:1)*s*(0.15-i*0.014)+s*0.02*i;
        const rx2=s*(0.3-i*0.042);
        o+=`<ellipse cx="${paNum(bx)}" cy="${paNum(by)}" rx="${paNum(rx2)}" ry="${paNum(s*0.052)}" fill="${ink}" opacity=".94"/>`;
        o+=`<ellipse cx="${paNum(bx+rx2*0.3)}" cy="${paNum(by-s*0.03)}" rx="${paNum(rx2*0.55)}" ry="${paNum(s*0.035)}" fill="${pMix(ink,'#2e5040',0.3)}" opacity=".8"/>`;
      }
      o+=`<ellipse cx="${paNum(px+s*0.06)}" cy="${paNum(py-s*0.92)}" rx="${paNum(s*0.16)}" ry="${paNum(s*0.05)}" fill="${ink}"/>`;
      L.near.push(o);
    },
    bamboo(){
      const side=rng()<0.5, n=4+Math.floor(rng()*3);
      const S=H/420;
      let o='';
      for(let i=0;i<n;i++){
        const bx=(side?W*0.04:W*0.68)+i*W*0.055+rng()*10*S, bh=H*(0.3+rng()*0.26), lean=(rng()*2-1)*24*S;
        const bw=(4.5+rng()*3)*S;
        const inkc=i%2?pMix(ink,'#2e5040',0.35):ink;
        o+=`<path d="M${paNum(bx)},${H} C${paNum(bx+lean*0.3)},${paNum(H-bh*0.5)} ${paNum(bx+lean)},${paNum(H-bh*0.8)} ${paNum(bx+lean)},${paNum(H-bh)}" stroke="${inkc}" stroke-width="${paNum(bw)}" fill="none" stroke-linecap="round"/>`;
        for(let k=1;k<4;k++) o+=`<path d="M${paNum(bx+lean*k*0.22-bw*0.7)},${paNum(H-bh*k*0.26)} h${paNum(bw*1.4)}" stroke="${pMix(inkc,T.light,0.35)}" stroke-width="${paNum(1.2*S)}"/>`;
        for(let k=0;k<6;k++){
          const t2=0.34+k*0.12, ly=H-bh*t2, lx=bx+lean*t2;
          const nj=3+(rng()<0.5?1:0);
          for(let j=0;j<nj;j++){
            const ang=-0.9+j*0.44+(rng()*0.36-0.18), ll=(20+rng()*22)*S;
            o+=`<path d="M${paNum(lx)},${paNum(ly)} q${paNum(Math.cos(ang)*ll*0.5)},${paNum(Math.sin(ang)*ll*0.4-3*S)} ${paNum(Math.cos(ang)*ll)},${paNum(Math.sin(ang)*ll*0.55+4*S)}" stroke="${inkc}" stroke-width="${paNum(2.8*S)}" fill="none" stroke-linecap="round" opacity=".9"/>`;
          }
        }
      }
      L.near.push(o);
    },
    willow(){
      const wx=W*(rng()<0.5?0.13:0.85), wy=H*0.985, s=H*0.42;
      const S=H/420;
      let o=`<path d="M${paNum(wx)},${paNum(wy)} C${paNum(wx+s*0.07)},${paNum(wy-s*0.45)} ${paNum(wx-s*0.05)},${paNum(wy-s*0.65)} ${paNum(wx+s*0.1)},${paNum(wy-s*0.9)}" stroke="${ink}" stroke-width="${paNum(s*0.075)}" fill="none" stroke-linecap="round"/>`;
      o+=`<path d="M${paNum(wx+s*0.02)},${paNum(wy-s*0.5)} C${paNum(wx+s*0.2)},${paNum(wy-s*0.62)} ${paNum(wx+s*0.26)},${paNum(wy-s*0.72)} ${paNum(wx+s*0.34)},${paNum(wy-s*0.78)}" stroke="${ink}" stroke-width="${paNum(s*0.04)}" fill="none" stroke-linecap="round"/>`;
      const gr=pMix(ink,'#3e6e4e',0.42);
      for(let i=0;i<13;i++){
        const src=rng()<0.6?[wx+s*0.1+(rng()*2-1)*s*0.14, wy-s*(0.74+rng()*0.16)]:[wx+s*0.3+(rng()*2-1)*s*0.08, wy-s*(0.68+rng()*0.12)];
        const bx=src[0], by=src[1], dl=s*(0.45+rng()*0.35), sw=(rng()<0.4?1.8:1.2)*S;
        o+=`<path d="M${paNum(bx)},${paNum(by)} C${paNum(bx+s*0.16)},${paNum(by+dl*0.16)} ${paNum(bx+s*(0.1+rng()*0.14))},${paNum(by+dl*0.6)} ${paNum(bx+s*(0.03+rng()*0.18))},${paNum(by+dl)}" stroke="${gr}" stroke-width="${paNum(sw)}" fill="none" opacity="${paNum(0.6+rng()*0.35)}"/>`;
      }
      L.near.push(o);
    },
    blossom(){
      const bx=W*(rng()<0.5?0.16:0.8), by=H*0.99, s=H*0.3, pk=rng()<0.5?'#e8a8b8':'#f0e0e8';
      let o=`<path d="M${paNum(bx)},${paNum(by)} C${paNum(bx+s*0.04)},${paNum(by-s*0.36)} ${paNum(bx-s*0.1)},${paNum(by-s*0.5)} ${paNum(bx+s*0.14)},${paNum(by-s*0.72)} M${paNum(bx+s*0.03)},${paNum(by-s*0.42)} C${paNum(bx+s*0.24)},${paNum(by-s*0.52)} ${paNum(bx+s*0.3)},${paNum(by-s*0.6)} ${paNum(bx+s*0.42)},${paNum(by-s*0.62)}" stroke="${ink}" stroke-width="${paNum(s*0.035)}" fill="none"/>`;
      for(let i=0;i<16;i++){
        const fx=bx+s*(0.02+rng()*0.44), fy=by-s*(0.42+rng()*0.4);
        o+=`<circle cx="${paNum(fx)}" cy="${paNum(fy)}" r="${paNum(1.6+rng()*2.2)}" fill="${pk}" opacity="${paNum(0.6+rng()*0.4)}"/>`;
      }
      L.near.push(o);
    },
    redmaple(){
      const mx=W*(rng()<0.5?0.16:0.8), my=H*0.99, s=H*0.28;
      L.near.push(`<path d="M${paNum(mx)},${paNum(my)} C${paNum(mx+s*0.05)},${paNum(my-s*0.4)} ${paNum(mx-s*0.05)},${paNum(my-s*0.55)} ${paNum(mx+s*0.08)},${paNum(my-s*0.7)}" stroke="${ink}" stroke-width="${paNum(s*0.04)}" fill="none"/>`+
        `<ellipse cx="${paNum(mx+s*0.06)}" cy="${paNum(my-s*0.76)}" rx="${paNum(s*0.3)}" ry="${paNum(s*0.2)}" fill="#a83828" opacity=".85"/>`+
        `<ellipse cx="${paNum(mx+s*0.22)}" cy="${paNum(my-s*0.62)}" rx="${paNum(s*0.18)}" ry="${paNum(s*0.12)}" fill="#c24a30" opacity=".8"/>`);
    },
    grass(){
      let o='';
      for(let i=0;i<40;i++){
        const gx=rng()*W, gy=hy+H*0.06+rng()*(H-hy-H*0.08), gl=3+rng()*7;
        o+=`<path d="M${paNum(gx)},${paNum(gy)} q${paNum(rng()*3-1.5)},${paNum(-gl)} ${paNum(rng()*4-2)},${paNum(-gl*1.4)}" stroke="${pMix(near,'#5a7a4a',0.4)}" stroke-width="1" fill="none" opacity="${paNum(0.35+rng()*0.4)}"/>`;
      }
      L.near.push(o);
    },
    reeds(){
      const side=rng()<0.5;
      let o='';
      for(let i=0;i<8;i++){
        const rx=(side?W*0.04:W*0.74)+rng()*W*0.2, ry=H*0.99, rh=H*(0.16+rng()*0.12), lean=(rng()*2-1)*10;
        o+=`<path d="M${paNum(rx)},${paNum(ry)} C${paNum(rx+lean*0.4)},${paNum(ry-rh*0.6)} ${paNum(rx+lean)},${paNum(ry-rh*0.85)} ${paNum(rx+lean*1.2)},${paNum(ry-rh)}" stroke="${pMix(ink,'#8a7a50',0.3)}" stroke-width="1.2" fill="none"/><ellipse cx="${paNum(rx+lean*1.2)}" cy="${paNum(ry-rh)}" rx="1.8" ry="5" transform="rotate(${paNum(lean*2)} ${paNum(rx+lean*1.2)} ${paNum(ry-rh)})" fill="${pMix(ink,'#b09a68',0.4)}"/>`;
      }
      L.near.push(o);
    },
    baretree(){
      const tx=W*(rng()<0.55?0.2:0.78), ty=H*0.99, s=H*0.34;
      function br(x,y,ang,len,wd,dep){
        if(dep<=0||len<3) return '';
        const x2=x+Math.cos(ang)*len, y2=y-Math.sin(ang)*len;
        let o=`<path d="M${paNum(x)},${paNum(y)} L${paNum(x2)},${paNum(y2)}" stroke="${ink}" stroke-width="${paNum(wd)}" stroke-linecap="round"/>`;
        const n=2+(rng()<0.4?1:0);
        for(let i=0;i<n;i++) o+=br(x2,y2,ang+(rng()*1.1-0.55),len*(0.6+rng()*0.16),wd*0.62,dep-1);
        return o;
      }
      L.near.push(br(tx,ty,Math.PI/2+(rng()*0.3-0.15),s*0.34,s*0.045,5));
    },
    wildflower(){
      let o='';
      for(let i=0;i<9;i++){
        const fx=rng()*W, fy=hy+H*0.1+rng()*(H-hy-H*0.14);
        o+=`<path d="M${paNum(fx)},${paNum(fy)} l0,-7" stroke="${pMix(near,'#5a7a4a',0.5)}" stroke-width=".8"/><circle cx="${paNum(fx)}" cy="${paNum(fy-8)}" r="${paNum(1.4+rng()*1.2)}" fill="${['#e8c86a','#d88a9a','#e8e8e0'][Math.floor(rng()*3)]}" opacity=".8"/>`;
      }
      L.near.push(o);
    },
    geese(){
      const gy=H*(0.12+rng()*0.16), gx=W*(0.2+rng()*0.4), n=5+Math.floor(rng()*4);
      let o='';
      for(let i=0;i<n;i++){
        const k=Math.ceil(i/2), sideg=i%2?1:-1;
        const px=gx+sideg*k*16+k*3, py=gy+k*9, sc=1-k*0.06;
        o+=`<path d="M${paNum(px-5*sc)},${paNum(py)} Q${paNum(px)},${paNum(py-4*sc)} ${paNum(px+5*sc)},${paNum(py)}" stroke="${pMix(ink,T.sky[0],0.25)}" stroke-width="${paNum(1.7*sc)}" fill="none" stroke-linecap="round"/>`;
      }
      L.cel.push(o);
    },
    bird(){
      const bx=W*(0.24+rng()*0.5), by=H*(0.16+rng()*0.2);
      L.cel.push(`<path d="M${paNum(bx-6)},${paNum(by)} Q${paNum(bx)},${paNum(by-5)} ${paNum(bx+6)},${paNum(by)}" stroke="${pMix(ink,T.sky[0],0.2)}" stroke-width="1.8" fill="none" stroke-linecap="round"/>`);
    },
    birds(){
      let o='';
      for(let i=0;i<6;i++){
        const bx=W*(0.14+rng()*0.66), by=H*(0.1+rng()*0.26), sc=0.6+rng()*0.8;
        o+=`<path d="M${paNum(bx-5*sc)},${paNum(by)} Q${paNum(bx)},${paNum(by-4*sc)} ${paNum(bx+5*sc)},${paNum(by)}" stroke="${pMix(ink,T.sky[0],0.22)}" stroke-width="${paNum(1.5*sc)}" fill="none" stroke-linecap="round"/>`;
      }
      L.cel.push(o);
    },
    crow(){
      const cx2=W*(0.24+rng()*0.5), cy2=H*(0.3+rng()*0.2);
      L.mid.push(`<ellipse cx="${paNum(cx2)}" cy="${paNum(cy2)}" rx="4.6" ry="2.8" fill="${ink}"/><circle cx="${paNum(cx2+3.6)}" cy="${paNum(cy2-2.2)}" r="1.9" fill="${ink}"/><path d="M${paNum(cx2+5.2)},${paNum(cy2-2.2)} l3.4,.8 l-3.4,.8 Z" fill="${ink}"/><path d="M${paNum(cx2-4)},${paNum(cy2)} l-4,1.6" stroke="${ink}" stroke-width="1.4"/>`);
    },
    horse(){ L.near.push(paHorse(W*(0.3+rng()*0.4), H*0.97, W*0.3, ink, false)); },
    gull(){
      for(let i=0;i<3;i++){
        const gx=W*(0.2+rng()*0.6), gy=hy+H*(0.02+rng()*0.1);
        L.water.push(`<path d="M${paNum(gx-4)},${paNum(gy)} Q${paNum(gx)},${paNum(gy-3.4)} ${paNum(gx+4)},${paNum(gy)}" stroke="${pMix(T.light,T.water[0],0.2)}" stroke-width="1.4" fill="none" stroke-linecap="round"/>`);
      }
    },
    figure(){ L.near.push(figGroup(W*(0.34+rng()*0.3), H*0.965, H*0.225*heroK, 'figure')); },
    figuresit(){ L.near.push(figGroup(W*(0.34+rng()*0.3), H*0.965, H*0.175*heroK, 'figuresit')); },
    figurestaff(){ L.near.push(figGroup(W*(0.3+rng()*0.36), H*0.965, H*0.225*heroK, 'figurestaff')); },
    figuredrink(){ L.near.push(figGroup(W*(0.32+rng()*0.3), H*0.965, H*0.235*heroK, 'figuredrink')); },
    figurepair(){ L.near.push(figGroup(W*0.5, H*0.965, H*0.205*heroK, 'figurepair')); },
    monk(){ L.near.push(figGroup(W*(0.36+rng()*0.26), H*0.965, H*0.19*heroK, 'monk')); },
    soldier(){ L.near.push(figGroup(W*(0.3+rng()*0.36), H*0.965, H*0.225*heroK, 'soldier')); },
    figureride(){ L.near.push(`<ellipse cx="${paNum(W*0.48)}" cy="${paNum(H*0.955)}" rx="${paNum(W*0.19*heroK)}" ry="${paNum(H*0.014)}" fill="${ink}" opacity=".28"/>`+paHorse(W*(0.32+rng()*0.32), H*0.95, W*0.32*heroK, ink, true)); },
    figuredonkey(){ L.near.push(`<ellipse cx="${paNum(W*0.48)}" cy="${paNum(H*0.96)}" rx="${paNum(W*0.16*heroK)}" ry="${paNum(H*0.012)}" fill="${ink}" opacity=".28"/>`+paHorse(W*(0.32+rng()*0.32), H*0.955, W*0.26*heroK, ink, true)); },
    figureboat(){ P._boat(true); },
    boat(){ P._boat(false); },
    _boat(withMan){
      const bx=W*(0.3+rng()*0.4), by=hy+H*(0.1+rng()*0.14), bw=W*0.24;
      L.water.push(`<path d="M${paNum(bx-bw/2)},${paNum(by-4)} Q${paNum(bx)},${paNum(by+bw*0.12)} ${paNum(bx+bw/2)},${paNum(by-6)} L${paNum(bx+bw*0.36)},${paNum(by)} Q${paNum(bx)},${paNum(by+bw*0.07)} ${paNum(bx-bw*0.36)},${paNum(by)} Z" fill="${ink}"/>`,
        `<ellipse cx="${paNum(bx)}" cy="${paNum(by+7)}" rx="${paNum(bw*0.4)}" ry="2" fill="${ink}" opacity=".28"/>`);
      if(withMan) L.water.push(paFigure(bx-bw*0.1, by-3, bw*0.42, 'figuresit', ink, rng),
        `<path d="M${paNum(bx+bw*0.24)},${paNum(by-bw*0.34)} L${paNum(bx+bw*0.5)},${paNum(by+6)}" stroke="${ink}" stroke-width="1.6"/>`);
    },
    sailboat(){
      const bx=W*(0.34+rng()*0.32), by=hy+H*(0.06+rng()*0.1), sc=W*0.14*(0.8+rng()*0.5);
      L.water.push(`<path d="M${paNum(bx-sc*0.6)},${paNum(by)} Q${paNum(bx)},${paNum(by+sc*0.24)} ${paNum(bx+sc*0.6)},${paNum(by-sc*0.06)} L${paNum(bx+sc*0.44)},${paNum(by+sc*0.1)} Q${paNum(bx)},${paNum(by+sc*0.18)} ${paNum(bx-sc*0.44)},${paNum(by+sc*0.08)} Z" fill="${ink}"/>`,
        `<path d="M${paNum(bx)},${paNum(by)} L${paNum(bx)},${paNum(by-sc*1.3)}" stroke="${ink}" stroke-width="${paNum(sc*0.05)}"/>`,
        `<path d="M${paNum(bx+sc*0.04)},${paNum(by-sc*1.26)} C${paNum(bx+sc*0.5)},${paNum(by-sc*0.9)} ${paNum(bx+sc*0.46)},${paNum(by-sc*0.4)} ${paNum(bx+sc*0.06)},${paNum(by-sc*0.12)} Z" fill="${pMix(ink,T.light,0.18)}"/>`,
        `<path d="M${paNum(bx+sc*0.07)},${paNum(by-sc*1.02)} h${paNum(sc*0.32)} M${paNum(bx+sc*0.07)},${paNum(by-sc*0.76)} h${paNum(sc*0.36)} M${paNum(bx+sc*0.07)},${paNum(by-sc*0.5)} h${paNum(sc*0.3)}" stroke="${ink}" stroke-width="${paNum(sc*0.02)}" opacity=".6"/>`,
        `<ellipse cx="${paNum(bx)}" cy="${paNum(by+sc*0.22)}" rx="${paNum(sc*0.5)}" ry="1.6" fill="${ink}" opacity=".25"/>`);
    },
    wineset(){
      const wx=W*0.72, wy=H*0.94, s=H*0.09;
      L.fg.push(`<ellipse cx="${paNum(wx)}" cy="${paNum(wy+2)}" rx="${paNum(s*1.4)}" ry="${paNum(s*0.16)}" fill="${ink}" opacity=".4"/>`,
        `<path d="M${paNum(wx-s*0.5)},${paNum(wy)} C${paNum(wx-s*0.62)},${paNum(wy-s*0.5)} ${paNum(wx-s*0.4)},${paNum(wy-s*0.72)} ${paNum(wx-s*0.24)},${paNum(wy-s*0.8)} L${paNum(wx-s*0.28)},${paNum(wy-s*1.05)} L${paNum(wx-s*0.06)},${paNum(wy-s*1.05)} L${paNum(wx-s*0.1)},${paNum(wy-s*0.8)} C${paNum(wx+s*0.08)},${paNum(wy-s*0.72)} ${paNum(wx+s*0.28)},${paNum(wy-s*0.5)} ${paNum(wx+s*0.18)},${paNum(wy)} Z" fill="${ink}"/>`,
        `<path d="M${paNum(wx-s*0.5)},${paNum(wy-s*0.6)} q${paNum(-s*0.3)},${paNum(-s*0.1)} ${paNum(-s*0.34)},${paNum(-s*0.4)}" stroke="${ink}" stroke-width="${paNum(s*0.09)}" fill="none"/>`,
        `<path d="M${paNum(wx+s*0.44)},${paNum(wy)} l${paNum(s*0.09)},${paNum(-s*0.34)} q${paNum(s*0.15)},${paNum(-s*0.06)} ${paNum(s*0.3)},0 l${paNum(s*0.09)},${paNum(s*0.34)} Z" fill="${ink}"/>`,
        `<ellipse cx="${paNum(wx-s*0.17)}" cy="${paNum(wy-s*1.05)}" rx="${paNum(s*0.12)}" ry="${paNum(s*0.035)}" fill="${T.light}" opacity=".6"/>`);
    },
    sword(){
      const sx=W*0.78, sy=H*0.97, len=H*0.3, ang=-64*Math.PI/180;
      const dx=Math.cos(ang), dy=Math.sin(ang);
      const tipx=sx+dx*len, tipy=sy+dy*len;
      L.fg.push(`<path d="M${paNum(sx)},${paNum(sy)} L${paNum(tipx)},${paNum(tipy)}" stroke="${pMix(T.light,'#b8c8d8',0.5)}" stroke-width="${paNum(len*0.035)}" stroke-linecap="round"/>`,
        `<path d="M${paNum(sx)},${paNum(sy)} L${paNum(tipx)},${paNum(tipy)}" stroke="${T.light}" stroke-width="${paNum(len*0.012)}" stroke-linecap="round" opacity=".9"/>`,
        `<path d="M${paNum(sx-dy*len*0.05)},${paNum(sy+dx*len*0.05)} L${paNum(sx+dy*len*0.05)},${paNum(sy-dx*len*0.05)}" stroke="${ink}" stroke-width="${paNum(len*0.03)}" stroke-linecap="round"/>`,
        `<path d="M${paNum(sx)},${paNum(sy)} l${paNum(-dx*len*0.1)},${paNum(-dy*len*0.1)}" stroke="${ink}" stroke-width="${paNum(len*0.028)}" stroke-linecap="round"/>`,
        `<circle cx="${paNum(sx-dx*len*0.12)}" cy="${paNum(sy-dy*len*0.12)}" r="${paNum(len*0.02)}" fill="#c23b2e"/>`);
    },
    zither(){
      const zx=W*0.5, zy=H*0.93, zw=W*0.44;
      L.fg.push(`<path d="M${paNum(zx-zw/2)},${paNum(zy)} L${paNum(zx+zw/2)},${paNum(zy-zw*0.06)} L${paNum(zx+zw/2)},${paNum(zy)} L${paNum(zx-zw/2)},${paNum(zy+zw*0.05)} Z" fill="${ink}"/>`,
        Array.from({length:5},(_,i)=>`<path d="M${paNum(zx-zw*0.44)},${paNum(zy+zw*0.028-i*1.7)} L${paNum(zx+zw*0.44)},${paNum(zy-zw*0.052-i*1.7)}" stroke="${pMix(T.light,'#c8b890',0.3)}" stroke-width=".7" opacity=".8"/>`).join(''));
    },
    lantern(){
      const lx=W*(0.62+rng()*0.2), ly=H*(0.4+rng()*0.2), lr=H*0.035;
      L.near.push(`<circle cx="${paNum(lx)}" cy="${paNum(ly)}" r="${paNum(lr*3.2)}" fill="url(#la${uid})"/>`,
        `<path d="M${paNum(lx)},${paNum(ly-lr*2.4)} L${paNum(lx)},${paNum(ly-lr*1.3)}" stroke="${ink}" stroke-width="1.4"/>`,
        `<ellipse cx="${paNum(lx)}" cy="${paNum(ly)}" rx="${paNum(lr*0.9)}" ry="${paNum(lr)}" fill="#d86038"/>`,
        `<rect x="${paNum(lx-lr*0.5)}" y="${paNum(ly-lr*1.3)}" width="${paNum(lr)}" height="${paNum(lr*0.3)}" fill="${ink}"/>`,
        `<rect x="${paNum(lx-lr*0.5)}" y="${paNum(ly+lr)}" width="${paNum(lr)}" height="${paNum(lr*0.28)}" fill="${ink}"/>`,
        `<path d="M${paNum(lx)},${paNum(ly+lr*1.3)} l0,${paNum(lr*0.9)}" stroke="#c8a040" stroke-width="1"/>`);
    },
    candle(){
      const cx2=W*(0.56+rng()*0.2), cy2=H*0.62;
      L.near.push(`<circle cx="${paNum(cx2)}" cy="${paNum(cy2-8)}" r="26" fill="url(#la${uid})"/>`,
        `<rect x="${paNum(cx2-2.4)}" y="${paNum(cy2)}" width="4.8" height="16" fill="${pMix(T.light,'#c09a60',0.4)}"/>`,
        `<path d="M${paNum(cx2)},${paNum(cy2-9)} q3.4,5 0,9 q-3.4,-4 0,-9 Z" fill="#ffca60"/>`);
    },
    belltower(){
      const bx=W*(0.3+rng()*0.4), by=hy+H*0.02, bw=W*0.18;
      L.mid.push(`<path d="M${paNum(bx-bw*0.3)},${by} L${paNum(bx-bw*0.3)},${paNum(by-H*0.08)} M${paNum(bx+bw*0.3)},${by} L${paNum(bx+bw*0.3)},${paNum(by-H*0.08)}" stroke="${pMix(mid,ink,0.5)}" stroke-width="2.4"/>`,
        paRoof(bx,by-H*0.085,bw*1.15,H*0.045,pMix(mid,ink,0.6)),
        `<path d="M${paNum(bx)},${paNum(by-H*0.075)} l0,${paNum(H*0.012)} m${paNum(-bw*0.09)},0 q${paNum(bw*0.09)},${paNum(H*0.008)} ${paNum(bw*0.18)},0 l${paNum(-bw*0.03)},${paNum(H*0.028)} q${paNum(-bw*0.06)},${paNum(H*0.01)} ${paNum(-bw*0.12)},0 Z" fill="${pMix(mid,ink,0.45)}"/>`);
      for(let i=1;i<=3;i++) L.mid.push(`<path d="M${paNum(bx+bw*0.3+i*9)},${paNum(by-H*0.05)} a${paNum(i*8)},${paNum(i*8)} 0 0 1 0,${paNum(H*0.001+i*4)}" stroke="${PA_MOOD.quiet.acc}" stroke-width="1" fill="none" opacity="${paNum(0.5-i*0.12)}"/>`);
    },
    beacon(){
      const bx=W*(0.66+rng()*0.2), by=hy+H*0.01, bw=Math.max(W*0.05,H*0.055);
      L.mid.push(`<path d="M${paNum(bx-bw/2)},${by} L${paNum(bx-bw*0.36)},${paNum(by-H*0.13)} L${paNum(bx+bw*0.36)},${paNum(by-H*0.13)} L${paNum(bx+bw/2)},${by} Z" fill="${pMix(mid,ink,0.4)}"/>`,
        `<rect x="${paNum(bx-bw*0.44)}" y="${paNum(by-H*0.145)}" width="${paNum(bw*0.88)}" height="${paNum(H*0.016)}" fill="${pMix(mid,ink,0.55)}"/>`);
      const smk=pMix('#b08868',T.sky[2],0.45);
      let sx2=bx, sy2=by-H*0.15;
      for(let i=0;i<6;i++){
        const rr=bw*(0.22+i*0.13);
        L.mid.push(`<circle cx="${paNum(sx2)}" cy="${paNum(sy2)}" r="${paNum(rr)}" fill="${smk}" opacity="${paNum(0.4-i*0.05)}"/>`);
        sx2+=(rng()*2-1)*bw*0.22+bw*0.08; sy2-=rr*1.5;
      }
      L.mid.push(`<ellipse cx="${paNum(bx)}" cy="${paNum(by-H*0.152)}" rx="${paNum(bw*0.3)}" ry="${paNum(bw*0.18)}" fill="#e86a30" opacity=".95"/>`,
        `<ellipse cx="${paNum(bx)}" cy="${paNum(by-H*0.158)}" rx="${paNum(bw*0.16)}" ry="${paNum(bw*0.1)}" fill="#ffc060" opacity=".95"/>`);
    },
    banner(){
      const bx=W*(0.24+rng()*0.4), by=H*0.97, bh=H*0.34;
      L.near.push(`<path d="M${paNum(bx)},${paNum(by)} L${paNum(bx)},${paNum(by-bh)}" stroke="${ink}" stroke-width="2.6"/>`,
        `<path d="M${paNum(bx+1)},${paNum(by-bh)} C${paNum(bx+bh*0.2)},${paNum(by-bh*1.02)} ${paNum(bx+bh*0.26)},${paNum(by-bh*0.9)} ${paNum(bx+bh*0.4)},${paNum(by-bh*0.94)} L${paNum(bx+bh*0.34)},${paNum(by-bh*0.78)} C${paNum(bx+bh*0.2)},${paNum(by-bh*0.76)} ${paNum(bx+bh*0.14)},${paNum(by-bh*0.84)} ${paNum(bx+1)},${paNum(by-bh*0.8)} Z" fill="#a03024"/>`);
    },
  };
  for(const m of motifs){ if(P[m]) P[m](); }
  if(desc.fg && P[desc.fg] && !motifs.includes(desc.fg)) P[desc.fg]();

  /* 无天体的夜给点星光 */
  if(!hasCel && (desc.t==='night') && !has('stars') && !has('milkyway')){
    for(let i=0;i<8;i++) L.sky.push(`<circle cx="${paNum(rng()*W)}" cy="${paNum(rng()*hy*0.6)}" r="${paNum(0.5+rng())}" fill="${T.cel}" opacity="${paNum(0.25+rng()*0.4)}"/>`);
  }
  /* 月光水路 */
  if(hasCel && hasWater && (has('moon')||has('crescent')||has('setsun')||has('sun'))){
    L.water.push(`<path d="M${paNum(celX-celR*0.85)},${paNum(hy+3)} L${paNum(celX+celR*0.85)},${paNum(hy+3)} L${paNum(celX+celR*2.4)},${H} L${paNum(celX-celR*2.4)},${H} Z" fill="url(#mp${uid})" opacity=".6"/>`);
    for(let i=0;i<5;i++){
      const wy2=hy+H*0.05+i*H*0.055, ww2=celR*(1+i*0.5);
      L.water.push(`<path d="M${paNum(celX-ww2/2+(rng()*2-1)*celR*0.4)},${paNum(wy2)} h${paNum(ww2)}" stroke="${T.cel}" stroke-width="${paNum(1.2+i*0.4)}" opacity="${paNum(0.4-i*0.055)}" stroke-linecap="round"/>`);
    }
  }

  /* 天候覆盖层 */
  const WX={
    snow(){ let o=''; for(let i=0;i<46;i++){ o+=`<circle cx="${paNum(rng()*W)}" cy="${paNum(rng()*H)}" r="${paNum(0.7+rng()*1.9)}" fill="#f0f4f8" opacity="${paNum(0.35+rng()*0.5)}"/>`; } L.wx.push(o);
      L.wx.push(`<rect x="0" y="${paNum(H*0.9)}" width="${W}" height="${paNum(H*0.1)}" fill="#e8eef2" opacity=".14"/>`); },
    rain(){ let o=''; for(let i=0;i<34;i++){ const rx2=rng()*W, ry2=rng()*H; o+=`<path d="M${paNum(rx2)},${paNum(ry2)} l${paNum(-2.2)},${paNum(9+rng()*8)}" stroke="${pMix(T.light,T.sky[1],0.5)}" stroke-width=".8" opacity="${paNum(0.2+rng()*0.3)}"/>`; } L.wx.push(o); },
    mist(){ for(let i=0;i<3;i++){ const my=H*(0.42+i*0.16+rng()*0.06); L.wx.push(`<ellipse cx="${paNum(W*(0.3+rng()*0.4))}" cy="${paNum(my)}" rx="${paNum(W*0.62)}" ry="${paNum(H*0.035)}" fill="${pMix(T.sky[2],T.light,0.35)}" opacity="${paNum(0.2+rng()*0.14)}"/>`); } },
    wind(){ for(let i=0;i<4;i++){ const wy2=H*(0.24+rng()*0.5); L.wx.push(`<path d="M${paNum(-10)},${paNum(wy2)} C${paNum(W*0.3)},${paNum(wy2-14-rng()*10)} ${paNum(W*0.6)},${paNum(wy2+10)} ${paNum(W+10)},${paNum(wy2-8-rng()*12)}" stroke="${pMix(T.light,T.sky[2],0.5)}" stroke-width="1" fill="none" opacity="${paNum(0.2+rng()*0.16)}"/>`); } },
    frost(){ for(let i=0;i<12;i++){ const fx2=rng()*W, fy2=H*0.7+rng()*H*0.28; L.wx.push(`<path d="M${paNum(fx2-2.4)},${paNum(fy2)} h4.8 M${paNum(fx2)},${paNum(fy2-2.4)} v4.8" stroke="#d8e8f0" stroke-width=".7" opacity="${paNum(0.4+rng()*0.4)}"/>`); }
      L.wx.push(`<rect x="0" y="${paNum(H*0.8)}" width="${W}" height="${paNum(H*0.2)}" fill="#cfe0ec" opacity=".1"/>`); },
    petals(){ let o=''; for(let i=0;i<20;i++){ const px2=rng()*W, py2=rng()*H, rot=rng()*360; o+=`<ellipse cx="${paNum(px2)}" cy="${paNum(py2)}" rx="2.6" ry="1.3" transform="rotate(${paNum(rot)} ${paNum(px2)} ${paNum(py2)})" fill="#e8aab8" opacity="${paNum(0.4+rng()*0.5)}"/>`; } L.wx.push(o); },
    leaves(){ let o=''; for(let i=0;i<16;i++){ const px2=rng()*W, py2=rng()*H, rot=rng()*360; o+=`<ellipse cx="${paNum(px2)}" cy="${paNum(py2)}" rx="3" ry="1.4" transform="rotate(${paNum(rot)} ${paNum(px2)} ${paNum(py2)})" fill="#c08a40" opacity="${paNum(0.35+rng()*0.45)}"/>`; } L.wx.push(o); },
  };
  if(desc.w && WX[desc.w]) WX[desc.w]();

  /* 室内窗景 */
  let windowFrame='';
  if(has('window')){
    const fw=W*0.09;
    windowFrame=`<path d="M0,0 H${W} V${H} H0 Z M${paNum(fw)},${paNum(fw*1.4)} H${paNum(W-fw)} V${paNum(H-fw*1.8)} H${paNum(fw)} Z" fill-rule="evenodd" fill="${pMix(ink,'#241610',0.5)}"/>`+
      `<path d="M${paNum(fw)},${paNum(H*0.38)} H${paNum(W-fw)} M${paNum(W*0.5)},${paNum(fw*1.4)} V${paNum(H-fw*1.8)}" stroke="${pMix(ink,'#3a281c',0.4)}" stroke-width="5" opacity=".9"/>`+
      `<rect x="${paNum(fw*0.55)}" y="${paNum(fw*0.9)}" width="${paNum(W-fw*1.1)}" height="${paNum(H-fw*0.9-fw*1.2)}" fill="none" stroke="${pMix('#6a4a2a','#3a281c',0.3)}" stroke-width="${paNum(fw*0.5)}"/>`;
  }

  /* 诗人淡彩 & 情绪水洗 & 五行微调 */
  const washes=[];
  if(MO.wash) washes.push(`<rect width="${W}" height="${H}" fill="${MO.wash}" opacity="${MO.washOp}"/>`);
  if(PG) washes.push(`<rect width="${W}" height="${H}" fill="${PG.wash}" opacity="${PG.op}"/>`);
  if(opt.color && PA_WUXING[opt.color]) washes.push(`<rect width="${W}" height="${H}" fill="${PA_WUXING[opt.color]}" opacity="0.035"/>`);

  const defs=`<defs>
  <linearGradient id="sk${uid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${T.sky[0]}"/><stop offset=".55" stop-color="${T.sky[1]}"/><stop offset="1" stop-color="${T.sky[2]}"/></linearGradient>
  <linearGradient id="gd${uid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${pMix(T.sky[2],mid,0.5)}"/><stop offset="1" stop-color="${near}"/></linearGradient>
  <linearGradient id="wt${uid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${pMix(T.water[1],T.sky[2],0.4)}"/><stop offset="1" stop-color="${T.water[0]}"/></linearGradient>
  <radialGradient id="ha${uid}"><stop offset="0" stop-color="${T.cel}" stop-opacity=".34"/><stop offset=".5" stop-color="${T.cel}" stop-opacity=".12"/><stop offset="1" stop-color="${T.cel}" stop-opacity="0"/></radialGradient>
  <linearGradient id="mp${uid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${T.cel}" stop-opacity=".5"/><stop offset="1" stop-color="${T.cel}" stop-opacity=".04"/></linearGradient>
  <linearGradient id="fa${uid}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${T.light}" stop-opacity=".08"/><stop offset=".5" stop-color="${T.light}" stop-opacity=".5"/><stop offset="1" stop-color="${T.light}" stop-opacity=".08"/></linearGradient>
  <linearGradient id="mw${uid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${T.cel}" stop-opacity="0"/><stop offset=".5" stop-color="${T.cel}" stop-opacity=".16"/><stop offset="1" stop-color="${T.cel}" stop-opacity="0"/></linearGradient>
  <linearGradient id="dg${uid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${T.cel}" stop-opacity="0"/><stop offset="1" stop-color="${pMix(T.cel,'#ff9a50',0.4)}" stop-opacity=".4"/></linearGradient>
  <radialGradient id="la${uid}"><stop offset="0" stop-color="#ffb050" stop-opacity=".5"/><stop offset="1" stop-color="#ffb050" stop-opacity="0"/></radialGradient>
  <radialGradient id="fh${uid}"><stop offset="0" stop-color="${T.light}" stop-opacity=".13"/><stop offset=".7" stop-color="${T.light}" stop-opacity=".045"/><stop offset="1" stop-color="${T.light}" stop-opacity="0"/></radialGradient>
  <radialGradient id="vg${uid}" cx=".5" cy=".42" r=".8"><stop offset=".5" stop-color="#000" stop-opacity="0"/><stop offset=".85" stop-color="#000" stop-opacity=".26"/><stop offset="1" stop-color="#000" stop-opacity=".5"/></radialGradient>
  <filter id="gr${uid}" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".8" numOctaves="2" stitchTiles="stitch"/><feColorMatrix type="matrix" values="0 0 0 0 0.95 0 0 0 0 0.9 0 0 0 0 0.8 0 0 0 .05 0"/><feComposite operator="over" in2="SourceGraphic"/></filter>
  </defs>`;
  const grain=opt.noGrain?'':`<rect width="${W}" height="${H}" filter="url(#gr${uid})" opacity=".5" fill="none"/>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}">${defs}
<g>${L.sky.join('')}${L.cel.join('')}</g>
<g>${L.far.join('')}</g>
<g>${L.mid.join('')}</g>
<g>${L.water.join('')}</g>
<g>${L.near.join('')}</g>
<g>${L.fg.join('')}</g>
<g>${L.wx.join('')}</g>
${washes.join('')}
${windowFrame}
<rect width="${W}" height="${H}" fill="url(#vg${uid})"/>
${grain}</svg>`;
}

/* ---------- 缓存与对外接口 ---------- */
const _artCache=new Map();
function svgURL(svg){ return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg).replace(/%20/g,' '); }
function verseArt(poet, verse, color){
  const key='v|'+poet+'|'+verse+'|'+(color||'');
  if(!_artCache.has(key)){
    if(_artCache.size>900) _artCache.clear();
    _artCache.set(key, svgURL(sceneSVG(sceneOf(verse), {W:300,H:420,poet,color,seed:poet+verse})));
  }
  return _artCache.get(key);
}
function poemArt(poet, title){
  const key='p|'+poet+'|'+title;
  if(!_artCache.has(key)){
    let verse='', pc=(typeof config!=='undefined'&&config[poet])||null;
    if(pc){ const pm=pc.poems.find(p=>p.title===title); if(pm&&pm.lines.length){
      const best=pm.lines.find(l=>sceneOf(l.verse).fg)||pm.lines[0]; verse=best.verse; } }
    _artCache.set(key, svgURL(sceneSVG(sceneOf(verse||title), {W:600,H:400,poet,seed:poet+title,noGrain:false})));
  }
  return _artCache.get(key);
}

/* ---------- 诗人立绘（程序化手绘） ---------- */
const HERO_SCENE={
  李白:  {t:'night', w:'petals', m:['moon','stars','peaks','river','figuredrink'], fg:'sword', mood:'bold'},
  杜甫:  {t:'dusk',  w:'leaves', m:['cloudband','mountains','hut','baretree','figurestaff'], fg:null, mood:'sad'},
  王维:  {t:'day',   w:'mist',   m:['mountains','stream','bamboo','figuresit'], fg:null, mood:'zen'},
  白居易:{t:'day',   w:'petals', m:['cloudband','lake','willow','boat','figure'], fg:null, mood:'joy'},
  贾岛:  {t:'night', w:'frost',  m:['crescent','peaks','baretree','figuredonkey'], fg:'lantern', mood:'cold'},
  高适:  {t:'dusk',  w:'snow',   m:['setsun','dunes','watchtower','geese','soldier'], fg:'banner', mood:'war'},
};
function heroArtGen(poet){
  const key='h|'+poet;
  if(!_artCache.has(key)){
    const desc=HERO_SCENE[poet]||{t:'day',w:null,m:['mountains','figure'],fg:null,mood:'quiet'};
    _artCache.set(key, svgURL(sceneSVG(desc,{W:480,H:640,poet,seed:'hero'+poet,heroMode:true})));
  }
  return _artCache.get(key);
}

/* ---------- 页面背景（程序化全景） ---------- */
const PAGE_SCENE={
  home:  {t:'night', w:null,   m:['moon','milkyway','peaks','river','sailboat','blossom'], fg:null, mood:'quiet'},
  hero:  {t:'dawn',  w:'mist', m:['dawnglow','peaks','pine'], fg:null, mood:'bold'},
  deck:  {t:'dusk',  w:'petals',m:['cloudband','lake','pavilion','willow'], fg:null, mood:'quiet'},
  battle:{t:'dusk',  w:'wind', m:['setsun','cloudband','mountains','river','beacon'], fg:null, mood:'war'},
  online:{t:'night', w:null,   m:['milkyway','stars','mountains','lake'], fg:null, mood:'quiet'},
  codex: {t:'day',   w:'mist', m:['cloudband','mountains','temple','stream'], fg:null, mood:'zen'},
  forge: {t:'night', w:null,   m:['crescent','village','hut','bamboo','lantern'], fg:null, mood:'quiet'},
  guide: {t:'dawn',  w:null,   m:['dawnglow','mountains','bridge','river','willow'], fg:null, mood:'joy'},
};
function pageBg(id){
  const key='bg|'+id;
  if(!_artCache.has(key)){
    const desc=PAGE_SCENE[id]||PAGE_SCENE.home;
    _artCache.set(key, svgURL(sceneSVG(desc,{W:1600,H:900,seed:'bg'+id,noGrain:true})));
  }
  return _artCache.get(key);
}

const POOLS = [{"poet": "李白", "identity": "诗仙·爆发进攻流。高攻击与「势」连携，火金为主色。子流派：①酒(火)爆发——客中行/将进酒/行路难疯狂抽牌转攻击；②剑(金)连携势——侠客行/行路难金色长链滚雪球；③月(水金)共鸣——静夜思/月下独酌/将进酒以「月」互相点亮。", "heroes": [{"id": "青莲剑侠", "name": "青莲剑侠", "flavor": "十五好剑术，仗剑去国辞亲远游——才思如泉，出手极快。", "base": {"initHand": 6, "drawPerTurn": 3, "maxPoems": 3, "handCap": 7}}, {"id": "翰林谪仙", "name": "翰林谪仙", "flavor": "仰天大笑出门去，天子呼来不上船——从容持重，攻守自如。", "base": {"initHand": 5, "drawPerTurn": 2, "maxPoems": 4, "handCap": 7}}, {"id": "捉月狂客", "name": "捉月狂客", "flavor": "古来圣贤皆寂寞，惟有饮者留其名——诗囊厚重，博闻满腹。", "base": {"initHand": 4, "drawPerTurn": 1, "maxPoems": 4, "handCap": 9}}], "poems": [{"title": "静夜思", "tags": ["月", "思"], "cards": [{"verse": "床前明月光，", "color": "金", "type": "draw", "value": 1}, {"verse": "疑是地上霜。", "color": "水", "type": "defense", "value": 4}, {"verse": "举头望明月，", "color": "金", "type": "seek", "value": 2}, {"verse": "低头思故乡。", "color": "土", "type": "mend", "value": 3, "extraAccept": ["金", "水"]}], "full": {"name": "望月怀乡", "ops": [{"type": "draw", "value": 2}, {"type": "mend", "value": 6}, {"type": "defense", "value": 5}], "resonanceTag": "月", "resonanceOps": [{"type": "mend", "value": 2}, {"type": "draw", "value": 1}]}}, {"title": "望庐山瀑布", "tags": ["山", "水"], "cards": [{"verse": "日照香炉生紫烟，", "color": "火", "type": "draw", "value": 1}, {"verse": "遥看瀑布挂前川。", "color": "水", "type": "defense", "value": 4}, {"verse": "飞流直下三千尺，", "color": "水", "type": "attack", "value": 1}, {"verse": "疑是银河落九天。", "color": "金", "type": "attack", "value": 2}], "full": {"name": "银河落天", "ops": [{"type": "attack", "value": 3}, {"type": "pierce", "value": 2}], "resonanceTag": "山", "resonanceOps": [{"type": "attack", "value": 3}]}}, {"title": "早发白帝城", "tags": ["舟", "山"], "cards": [{"verse": "朝辞白帝彩云间，", "color": "火", "type": "draw", "value": 1}, {"verse": "千里江陵一日还。", "color": "水", "type": "attack", "value": 2}, {"verse": "两岸猿声啼不住，", "color": "木", "type": "pierce", "value": 2}, {"verse": "轻舟已过万重山。", "color": "土", "type": "defense", "value": 4, "extraAccept": ["水"]}], "full": {"name": "千里一日", "ops": [{"type": "draw", "value": 2}, {"type": "attack", "value": 3}], "resonanceTag": "舟", "resonanceOps": [{"type": "draw", "value": 2}, {"type": "attack", "value": 2}]}}, {"title": "赠汪伦", "tags": ["舟", "情"], "cards": [{"verse": "李白乘舟将欲行，", "color": "水", "type": "draw", "value": 1}, {"verse": "忽闻岸上踏歌声。", "color": "土", "type": "seek", "value": 2}, {"verse": "桃花潭水深千尺，", "color": "木", "type": "defense", "value": 4}, {"verse": "不及汪伦送我情。", "color": "火", "type": "mend", "value": 3}], "full": {"name": "踏歌相送", "ops": [{"type": "mend", "value": 7}, {"type": "defense", "value": 6}, {"type": "draw", "value": 1}]}}, {"title": "黄鹤楼送孟浩然之广陵", "tags": ["舟", "情"], "cards": [{"verse": "故人西辞黄鹤楼，", "color": "土", "type": "defense", "value": 4}, {"verse": "烟花三月下扬州。", "color": "木", "type": "draw", "value": 2}, {"verse": "孤帆远影碧空尽，", "color": "水", "type": "pierce", "value": 2}, {"verse": "唯见长江天际流。", "color": "水", "type": "mend", "value": 3}], "full": {"name": "孤帆远影", "ops": [{"type": "pierce", "value": 3}, {"type": "draw", "value": 2}]}}, {"title": "望天门山", "tags": ["山", "水"], "cards": [{"verse": "天门中断楚江开，", "color": "土", "type": "attack", "value": 2}, {"verse": "碧水东流至此回。", "color": "水", "type": "defense", "value": 4}, {"verse": "两岸青山相对出，", "color": "木", "type": "draw", "value": 1}, {"verse": "孤帆一片日边来。", "color": "火", "type": "attack", "value": 2}], "full": {"name": "天门中断", "ops": [{"type": "attack", "value": 3}, {"type": "defense", "value": 6}]}}, {"title": "独坐敬亭山", "tags": ["山"], "cards": [{"verse": "众鸟高飞尽，", "color": "金", "type": "pierce", "value": 1}, {"verse": "孤云独去闲。", "color": "水", "type": "draw", "value": 1}, {"verse": "相看两不厌，", "color": "木", "type": "seek", "value": 2}, {"verse": "只有敬亭山。", "color": "土", "type": "defense", "value": 4}], "full": {"name": "相看不厌", "ops": [{"type": "defense", "value": 6}, {"type": "mend", "value": 6}]}}, {"title": "客中行", "tags": ["酒"], "cards": [{"verse": "兰陵美酒郁金香，", "color": "火", "type": "draw", "value": 1}, {"verse": "玉碗盛来琥珀光。", "color": "金", "type": "seek", "value": 2}, {"verse": "但使主人能醉客，", "color": "火", "type": "attack", "value": 1}, {"verse": "不知何处是他乡。", "color": "土", "type": "mend", "value": 3}], "full": {"name": "兰陵醉", "ops": [{"type": "attack", "value": 3}, {"type": "draw", "value": 2}]}}, {"title": "将进酒·节选", "tags": ["酒", "月"], "cards": [{"verse": "君不见黄河之水天上来，奔流到海不复回。", "color": "水", "type": "attack", "value": 1}, {"verse": "人生得意须尽欢，莫使金樽空对月。", "color": "火", "type": "draw", "value": 1}, {"verse": "天生我材必有用，千金散尽还复来。", "color": "金", "type": "mend", "value": 3}, {"verse": "呼儿将出换美酒，与尔同销万古愁。", "color": "火", "type": "attack", "value": 2, "extraAccept": []}], "full": {"name": "万古销愁", "ops": [{"type": "attack", "value": 3}, {"type": "mend", "value": 5}, {"type": "draw", "value": 1}], "resonanceTag": "酒", "resonanceOps": [{"type": "attack", "value": 3}]}}, {"title": "侠客行·节选", "tags": ["剑"], "cards": [{"verse": "赵客缦胡缨，吴钩霜雪明。", "color": "金", "type": "chainatk", "value": 1}, {"verse": "银鞍照白马，飒沓如流星。", "color": "火", "type": "shred", "value": 1}, {"verse": "十步杀一人，千里不留行。", "color": "金", "type": "attack", "value": 1}, {"verse": "事了拂衣去，深藏身与名。", "color": "土", "type": "pierce", "value": 1, "extraAccept": []}], "full": {"name": "十步一杀", "ops": [{"type": "attack", "value": 2}, {"type": "pierce", "value": 2}], "resonanceTag": "剑", "resonanceOps": [{"type": "attack", "value": 2}, {"type": "pierce", "value": 1}]}}, {"title": "行路难·节选", "tags": ["剑", "酒"], "cards": [{"verse": "金樽清酒斗十千，玉盘珍羞直万钱。", "color": "火", "type": "draw", "value": 1}, {"verse": "停杯投箸不能食，拔剑四顾心茫然。", "color": "金", "type": "attack", "value": 2}, {"verse": "欲渡黄河冰塞川，将登太行雪满山。", "color": "水", "type": "defense", "value": 4}, {"verse": "长风破浪会有时，直挂云帆济沧海。", "color": "木", "type": "chainatk", "value": 1, "extraAccept": ["水"]}], "full": {"name": "长风破浪", "ops": [{"type": "attack", "value": 4}, {"type": "draw", "value": 2}], "resonanceTag": "剑", "resonanceOps": [{"type": "attack", "value": 2}, {"type": "draw", "value": 1}]}}, {"title": "月下独酌·节选", "tags": ["月", "酒"], "cards": [{"verse": "花间一壶酒，独酌无相亲。", "color": "木", "type": "draw", "value": 1}, {"verse": "举杯邀明月，对影成三人。", "color": "金", "type": "seek", "value": 2}, {"verse": "月既不解饮，影徒随我身。", "color": "水", "type": "defense", "value": 4}, {"verse": "暂伴月将影，行乐须及春。", "color": "火", "type": "mend", "value": 3}], "full": {"name": "对影三人", "ops": [{"type": "attack", "value": 3}, {"type": "draw", "value": 2}, {"type": "mend", "value": 5}], "resonanceTag": "月", "resonanceOps": [{"type": "draw", "value": 2}, {"type": "mend", "value": 1}]}}]}, {"poet": "杜甫", "identity": "诗圣·沉郁守御流。高护甲与归卷续航，前期以山岳厚防立盘，中期忧思归卷回填牌库，后期整诗爆发打出史诗级反击。子流派：①山岳(土)厚防——望岳/茅屋/春望，叠甲如山；②忧思(水)归卷——月夜忆舍弟/旅夜书怀/江南逢李龟年，墓地回环生生不息；③史诗(火金)反击——蜀相/闻官军收/赠花卿，沉郁蓄力后一击定音。共鸣网络：思(春望·江南逢·蜀相·茅屋)、军(春望·闻官军·蜀相)、月(月夜·旅夜)、舟(绝句·旅夜)、山(望岳→茅屋「安如山」)、酒(登高→闻官军「纵酒还乡」)。", "heroes": [{"id": "裘马少年", "name": "裘马少年", "flavor": "放荡齐赵间，裘马颇清狂——年少快意，锋芒毕露。", "base": {"initHand": 6, "drawPerTurn": 3, "maxPoems": 3, "handCap": 7}}, {"id": "困守长安", "name": "困守长安", "flavor": "朝扣富儿门，暮随肥马尘——沉潜蓄力，稳中求变。", "base": {"initHand": 5, "drawPerTurn": 2, "maxPoems": 4, "handCap": 7}}, {"id": "草堂诗圣", "name": "草堂诗圣", "flavor": "安得广厦千万间——历尽秋风，字字千钧。", "base": {"initHand": 4, "drawPerTurn": 1, "maxPoems": 4, "handCap": 9}}], "poems": [{"title": "春望", "tags": ["军", "思"], "cards": [{"verse": "国破山河在，城春草木深。", "color": "土", "type": "defense", "value": 4}, {"verse": "感时花溅泪，恨别鸟惊心。", "color": "木", "type": "mend", "value": 3}, {"verse": "烽火连三月，家书抵万金。", "color": "火", "type": "attack", "value": 2}, {"verse": "白头搔更短，浑欲不胜簪。", "color": "金", "type": "mend", "value": 3, "extraAccept": ["土"]}], "full": {"name": "山河犹在", "ops": [{"type": "defense", "value": 6}, {"type": "mend", "value": 5}], "resonanceTag": "思", "resonanceOps": [{"type": "mend", "value": 2}, {"type": "defense", "value": 2}]}}, {"title": "登高", "tags": ["秋", "酒"], "cards": [{"verse": "风急天高猿啸哀，渚清沙白鸟飞回。", "color": "金", "type": "draw", "value": 1}, {"verse": "无边落木萧萧下，不尽长江滚滚来。", "color": "水", "type": "chainatk", "value": 1}, {"verse": "万里悲秋常作客，百年多病独登台。", "color": "土", "type": "defense", "value": 4}, {"verse": "艰难苦恨繁霜鬓，潦倒新停浊酒杯。", "color": "火", "type": "mend", "value": 3, "extraAccept": ["金"]}], "full": {"name": "不尽长江", "ops": [{"type": "chainatk", "value": 2}, {"type": "mend", "value": 5}]}}, {"title": "绝句", "tags": ["雪", "舟"], "cards": [{"verse": "两个黄鹂鸣翠柳，", "color": "木", "type": "draw", "value": 1}, {"verse": "一行白鹭上青天。", "color": "金", "type": "draw", "value": 1}, {"verse": "窗含西岭千秋雪，", "color": "水", "type": "defense", "value": 4}, {"verse": "门泊东吴万里船。", "color": "水", "type": "seek", "value": 2, "extraAccept": ["木"]}], "full": {"name": "千秋万里", "ops": [{"type": "draw", "value": 3}, {"type": "defense", "value": 5}, {"type": "attack", "value": 3}]}}, {"title": "望岳", "tags": ["山"], "cards": [{"verse": "岱宗夫如何？齐鲁青未了。", "color": "土", "type": "defense", "value": 4}, {"verse": "造化钟神秀，阴阳割昏晓。", "color": "火", "type": "draw", "value": 1}, {"verse": "荡胸生曾云，决眦入归鸟。", "color": "水", "type": "seek", "value": 2}, {"verse": "会当凌绝顶，一览众山小。", "color": "土", "type": "defense", "value": 4, "extraAccept": ["金"]}], "full": {"name": "凌绝顶", "ops": [{"type": "defense", "value": 8}, {"type": "pierce", "value": 2}]}}, {"title": "春夜喜雨", "tags": ["春", "水"], "cards": [{"verse": "好雨知时节，当春乃发生。", "color": "木", "type": "draw", "value": 1}, {"verse": "随风潜入夜，润物细无声。", "color": "水", "type": "pierce", "value": 2}, {"verse": "野径云俱黑，江船火独明。", "color": "火", "type": "draw", "value": 1}, {"verse": "晓看红湿处，花重锦官城。", "color": "木", "type": "mend", "value": 3}], "full": {"name": "润物无声", "ops": [{"type": "pierce", "value": 4}, {"type": "mend", "value": 5}]}}, {"title": "闻官军收河南河北", "tags": ["军", "酒"], "cards": [{"verse": "剑外忽传收蓟北，初闻涕泪满衣裳。", "color": "金", "type": "draw", "value": 1}, {"verse": "却看妻子愁何在，漫卷诗书喜欲狂。", "color": "木", "type": "draw", "value": 2}, {"verse": "白日放歌须纵酒，青春作伴好还乡。", "color": "火", "type": "attack", "value": 2}, {"verse": "即从巴峡穿巫峡，便下襄阳向洛阳。", "color": "水", "type": "chainatk", "value": 1}], "full": {"name": "喜欲狂", "ops": [{"type": "attack", "value": 6}, {"type": "draw", "value": 3}], "resonanceTag": "酒", "resonanceOps": [{"type": "attack", "value": 2}, {"type": "draw", "value": 1}]}}, {"title": "江南逢李龟年", "tags": ["花", "思"], "cards": [{"verse": "岐王宅里寻常见，", "color": "土", "type": "seek", "value": 2}, {"verse": "崔九堂前几度闻。", "color": "土", "type": "seek", "value": 2}, {"verse": "正是江南好风景，", "color": "水", "type": "draw", "value": 1}, {"verse": "落花时节又逢君。", "color": "木", "type": "mend", "value": 3, "extraAccept": ["木"]}], "full": {"name": "又逢君", "ops": [{"type": "mend", "value": 6}, {"type": "draw", "value": 2}, {"type": "attack", "value": 3}]}}, {"title": "赠花卿", "tags": ["风"], "cards": [{"verse": "锦城丝管日纷纷，", "color": "火", "type": "draw", "value": 1}, {"verse": "半入江风半入云。", "color": "水", "type": "pierce", "value": 2}, {"verse": "此曲只应天上有，", "color": "金", "type": "attack", "value": 3}, {"verse": "人间能得几回闻。", "color": "土", "type": "mend", "value": 3}], "full": {"name": "天上曲", "ops": [{"type": "attack", "value": 6}, {"type": "pierce", "value": 3}]}}, {"title": "蜀相", "tags": ["军", "思"], "cards": [{"verse": "丞相祠堂何处寻？锦官城外柏森森。", "color": "土", "type": "seek", "value": 2}, {"verse": "映阶碧草自春色，隔叶黄鹂空好音。", "color": "木", "type": "draw", "value": 1}, {"verse": "三顾频烦天下计，两朝开济老臣心。", "color": "火", "type": "defense", "value": 4}, {"verse": "出师未捷身先死，长使英雄泪满襟。", "color": "金", "type": "attack", "value": 3}], "full": {"name": "出师未捷", "ops": [{"type": "attack", "value": 4}, {"type": "mend", "value": 6}], "resonanceTag": "军", "resonanceOps": [{"type": "attack", "value": 3}, {"type": "mend", "value": 1}]}}, {"title": "月夜忆舍弟", "tags": ["月", "雁"], "cards": [{"verse": "戍鼓断人行，边秋一雁声。", "color": "土", "type": "pierce", "value": 1}, {"verse": "露从今夜白，月是故乡明。", "color": "金", "type": "mend", "value": 3}, {"verse": "有弟皆分散，无家问死生。", "color": "水", "type": "seek", "value": 2}, {"verse": "寄书长不达，况乃未休兵。", "color": "火", "type": "mend", "value": 3}], "full": {"name": "故乡明", "ops": [{"type": "mend", "value": 6}, {"type": "defense", "value": 5}], "resonanceTag": "月", "resonanceOps": [{"type": "mend", "value": 3}, {"type": "draw", "value": 1}]}}, {"title": "旅夜书怀", "tags": ["舟", "月"], "cards": [{"verse": "细草微风岸，危樯独夜舟。", "color": "木", "type": "draw", "value": 1}, {"verse": "星垂平野阔，月涌大江流。", "color": "水", "type": "chainatk", "value": 1}, {"verse": "名岂文章著，官应老病休。", "color": "土", "type": "mend", "value": 3}, {"verse": "飘飘何所似，天地一沙鸥。", "color": "金", "type": "draw", "value": 1}], "full": {"name": "天地沙鸥", "ops": [{"type": "draw", "value": 3}, {"type": "mend", "value": 6}], "resonanceTag": "舟", "resonanceOps": [{"type": "draw", "value": 2}, {"type": "defense", "value": 2}]}}, {"title": "茅屋为秋风所破歌·节选", "tags": ["风", "思"], "cards": [{"verse": "布衾多年冷似铁，娇儿恶卧踏里裂。", "color": "金", "type": "defense", "value": 4}, {"verse": "床头屋漏无干处，雨脚如麻未断绝。", "color": "水", "type": "mend", "value": 3}, {"verse": "自经丧乱少睡眠，长夜沾湿何由彻！", "color": "土", "type": "draw", "value": 1}, {"verse": "安得广厦千万间，大庇天下寒士俱欢颜！风雨不动安如山。", "color": "土", "type": "defense", "value": 4}], "full": {"name": "广厦万间", "ops": [{"type": "defense", "value": 7}, {"type": "mend", "value": 5}], "resonanceTag": "山", "resonanceOps": [{"type": "defense", "value": 6}]}}]}, {"poet": "王维", "identity": "诗佛·调度控制流——空山不见人，句句自相寻。以寻句检索凑整诗，以禅心百搭接万色：①空山流派（山/禅/月）：鹿柴、鸟鸣涧、山居秋暝层层检索铺库；②相思流派（情/思/春）：红豆、茱萸、春草以归卷回血续航；③塞上奇兵（军/酒）：阳关一杯酒、大漠一道烟，破军直取牌库。行到水穷处，坐看云起时——全色百搭，绝处逢生。", "heroes": [{"id": "少年及第", "name": "少年及第", "flavor": "新丰美酒斗十千，相逢意气为君饮——灵气逼人。", "base": {"initHand": 6, "drawPerTurn": 3, "maxPoems": 3, "handCap": 7}}, {"id": "亦官亦隐", "name": "亦官亦隐", "flavor": "中岁颇好道，晚家南山陲——进退有度。", "base": {"initHand": 5, "drawPerTurn": 2, "maxPoems": 4, "handCap": 7}}, {"id": "辋川居士", "name": "辋川居士", "flavor": "行到水穷处，坐看云起时——静水流深。", "base": {"initHand": 4, "drawPerTurn": 1, "maxPoems": 4, "handCap": 9}}], "poems": [{"title": "鹿柴", "tags": ["山", "禅"], "cards": [{"verse": "空山不见人，", "color": "土", "type": "seek", "value": 2}, {"verse": "但闻人语响。", "color": "金", "type": "mend", "value": 3}, {"verse": "返景入深林，", "color": "火", "type": "attack", "value": 3}, {"verse": "复照青苔上。", "color": "木", "type": "defense", "value": 4, "extraAccept": ["土", "金"]}], "full": {"name": "空山返照", "ops": [{"type": "draw", "value": 2}, {"type": "attack", "value": 5}, {"type": "defense", "value": 5}], "resonanceTag": "禅", "resonanceOps": [{"type": "mend", "value": 2}, {"type": "draw", "value": 2}]}}, {"title": "竹里馆", "tags": ["月", "禅"], "cards": [{"verse": "独坐幽篁里，", "color": "木", "type": "defense", "value": 4}, {"verse": "弹琴复长啸。", "color": "金", "type": "attack", "value": 3}, {"verse": "深林人不知，", "color": "木", "type": "seek", "value": 2}, {"verse": "明月来相照。", "color": "金", "type": "draw", "value": 1, "extraAccept": ["水"]}], "full": {"name": "明月相照", "ops": [{"type": "draw", "value": 3}, {"type": "defense", "value": 6}, {"type": "attack", "value": 5}], "resonanceTag": "月", "resonanceOps": [{"type": "draw", "value": 2}, {"type": "mend", "value": 1}]}}, {"title": "相思", "tags": ["情", "春"], "cards": [{"verse": "红豆生南国，", "color": "火", "type": "mend", "value": 3}, {"verse": "春来发几枝。", "color": "木", "type": "draw", "value": 1}, {"verse": "愿君多采撷，", "color": "木", "type": "seek", "value": 2}, {"verse": "此物最相思。", "color": "火", "type": "mend", "value": 3, "extraAccept": ["木"]}], "full": {"name": "红豆相思", "ops": [{"type": "mend", "value": 7}, {"type": "attack", "value": 5}], "resonanceTag": "思", "resonanceOps": [{"type": "mend", "value": 2}, {"type": "draw", "value": 1}]}}, {"title": "九月九日忆山东兄弟", "tags": ["思", "秋"], "cards": [{"verse": "独在异乡为异客，", "color": "土", "type": "defense", "value": 4}, {"verse": "每逢佳节倍思亲。", "color": "火", "type": "draw", "value": 1}, {"verse": "遥知兄弟登高处，", "color": "土", "type": "seek", "value": 2}, {"verse": "遍插茱萸少一人。", "color": "木", "type": "mend", "value": 3}], "full": {"name": "遍插茱萸", "ops": [{"type": "mend", "value": 6}, {"type": "defense", "value": 5}, {"type": "attack", "value": 4}], "resonanceTag": "情", "resonanceOps": [{"type": "mend", "value": 2}, {"type": "draw", "value": 1}]}}, {"title": "送元二使安西", "tags": ["酒", "情"], "cards": [{"verse": "渭城朝雨浥轻尘，", "color": "水", "type": "defense", "value": 4}, {"verse": "客舍青青柳色新。", "color": "木", "type": "draw", "value": 1}, {"verse": "劝君更尽一杯酒，", "color": "火", "type": "attack", "value": 2}, {"verse": "西出阳关无故人。", "color": "土", "type": "pierce", "value": 1}], "full": {"name": "阳关三叠", "ops": [{"type": "attack", "value": 4}, {"type": "pierce", "value": 3}], "resonanceTag": "军", "resonanceOps": [{"type": "attack", "value": 2}, {"type": "pierce", "value": 2}]}}, {"title": "鸟鸣涧", "tags": ["山", "春"], "cards": [{"verse": "人闲桂花落，", "color": "木", "type": "mend", "value": 3}, {"verse": "夜静春山空。", "color": "土", "type": "seek", "value": 2}, {"verse": "月出惊山鸟，", "color": "金", "type": "attack", "value": 2}, {"verse": "时鸣春涧中。", "color": "水", "type": "draw", "value": 1, "extraAccept": ["木", "金"]}], "full": {"name": "月惊山鸟", "ops": [{"type": "attack", "value": 5}, {"type": "draw", "value": 2}], "resonanceTag": "月", "resonanceOps": [{"type": "attack", "value": 2}, {"type": "draw", "value": 1}]}}, {"title": "山居秋暝", "tags": ["山", "月"], "cards": [{"verse": "空山新雨后，天气晚来秋。", "color": "水", "type": "defense", "value": 4}, {"verse": "明月松间照，清泉石上流。", "color": "金", "type": "defense", "value": 4}, {"verse": "竹喧归浣女，莲动下渔舟。", "color": "木", "type": "attack", "value": 2}, {"verse": "随意春芳歇，王孙自可留。", "color": "土", "type": "seek", "value": 2, "extraAccept": ["金", "木", "水", "火"]}], "full": {"name": "明月清泉", "ops": [{"type": "defense", "value": 6}, {"type": "mend", "value": 5}, {"type": "attack", "value": 6}], "resonanceTag": "山", "resonanceOps": [{"type": "defense", "value": 3}, {"type": "draw", "value": 1}]}}, {"title": "使至塞上", "tags": ["军", "雁"], "cards": [{"verse": "单车欲问边，属国过居延。", "color": "土", "type": "draw", "value": 1}, {"verse": "征蓬出汉塞，归雁入胡天。", "color": "木", "type": "pierce", "value": 1}, {"verse": "大漠孤烟直，长河落日圆。", "color": "火", "type": "pierce", "value": 4}, {"verse": "萧关逢候骑，都护在燕然。", "color": "金", "type": "pierce", "value": 2, "extraAccept": ["火"]}], "full": {"name": "大漠孤烟", "ops": [{"type": "attack", "value": 3}, {"type": "pierce", "value": 3}]}}, {"title": "杂诗·其二", "tags": ["思", "花"], "cards": [{"verse": "君自故乡来，", "color": "土", "type": "draw", "value": 1}, {"verse": "应知故乡事。", "color": "土", "type": "seek", "value": 2}, {"verse": "来日绮窗前，", "color": "金", "type": "defense", "value": 4}, {"verse": "寒梅著花未？", "color": "木", "type": "mend", "value": 3}], "full": {"name": "寒梅著花", "ops": [{"type": "defense", "value": 6}, {"type": "attack", "value": 5}, {"type": "mend", "value": 4}]}}, {"title": "山中送别", "tags": ["情", "春"], "cards": [{"verse": "山中相送罢，", "color": "土", "type": "defense", "value": 4}, {"verse": "日暮掩柴扉。", "color": "火", "type": "defense", "value": 4}, {"verse": "春草明年绿，", "color": "木", "type": "mend", "value": 3}, {"verse": "王孙归不归？", "color": "土", "type": "attack", "value": 2}], "full": {"name": "春草再绿", "ops": [{"type": "mend", "value": 7}, {"type": "defense", "value": 5}, {"type": "attack", "value": 3}]}}, {"title": "终南别业", "tags": ["禅", "水"], "cards": [{"verse": "中岁颇好道，晚家南山陲。", "color": "土", "type": "seek", "value": 2}, {"verse": "兴来每独往，胜事空自知。", "color": "木", "type": "draw", "value": 1}, {"verse": "行到水穷处，坐看云起时。", "color": "水", "type": "mend", "value": 3, "extraAccept": ["金", "木", "火", "土"]}, {"verse": "偶然值林叟，谈笑无还期。", "color": "火", "type": "attack", "value": 2, "extraAccept": ["土", "水"]}], "full": {"name": "水穷云起", "ops": [{"type": "mend", "value": 7}, {"type": "draw", "value": 2}, {"type": "attack", "value": 4}]}}, {"title": "辛夷坞", "tags": ["花", "禅"], "cards": [{"verse": "木末芙蓉花，", "color": "木", "type": "draw", "value": 1}, {"verse": "山中发红萼。", "color": "火", "type": "attack", "value": 2}, {"verse": "涧户寂无人，", "color": "水", "type": "defense", "value": 4}, {"verse": "纷纷开且落。", "color": "土", "type": "mend", "value": 3}], "full": {"name": "纷纷开落", "ops": [{"type": "attack", "value": 6}, {"type": "mend", "value": 7}]}}]}, {"poet": "白居易", "identity": "诗魔·长链叙事流。白居易以叙事长诗见长，卡池围绕「势」（chainatk）与抽牌续航构筑：①琵琶·情长链——琵琶行、长恨歌、花非花以「情」共鸣互引，势牌收割长链；②草木·春续航——古原草、大林寺、钱塘湖、忆江南以「春」共鸣铺场归卷，野火烧不尽；③闲适·酒雪小combo——问刘十九与夜雪「酒」「雪」互为共鸣，围炉小循环。木水为主色，末句多留额外可接色，鼓励跨诗接龙、一链到底。", "heroes": [{"id": "长安居易", "name": "长安居易", "flavor": "野火烧不尽，春风吹又生——初到长安，锐气正盛。", "base": {"initHand": 6, "drawPerTurn": 3, "maxPoems": 3, "handCap": 7}}, {"id": "江州司马", "name": "江州司马", "flavor": "同是天涯沦落人——阅尽悲欢，叙事绵长。", "base": {"initHand": 5, "drawPerTurn": 2, "maxPoems": 4, "handCap": 7}}, {"id": "醉吟先生", "name": "醉吟先生", "flavor": "晚号香山居士——诗酒相伴，从容不迫。", "base": {"initHand": 4, "drawPerTurn": 1, "maxPoems": 4, "handCap": 9}}], "poems": [{"title": "赋得古原草送别", "tags": ["春", "思"], "cards": [{"verse": "离离原上草，一岁一枯荣。", "color": "木", "type": "draw", "value": 1}, {"verse": "野火烧不尽，春风吹又生。", "color": "火", "type": "mend", "value": 3, "extraAccept": ["木"]}, {"verse": "远芳侵古道，晴翠接荒城。", "color": "土", "type": "defense", "value": 4}, {"verse": "又送王孙去，萋萋满别情。", "color": "木", "type": "attack", "value": 2}], "full": {"name": "野火春风", "ops": [{"type": "mend", "value": 6}, {"type": "draw", "value": 2}, {"type": "defense", "value": 7}], "resonanceTag": "春", "resonanceOps": [{"type": "mend", "value": 2}]}}, {"title": "大林寺桃花", "tags": ["春", "花"], "cards": [{"verse": "人间四月芳菲尽，", "color": "木", "type": "attack", "value": 2}, {"verse": "山寺桃花始盛开。", "color": "火", "type": "draw", "value": 2}, {"verse": "长恨春归无觅处，", "color": "木", "type": "seek", "value": 2}, {"verse": "不知转入此中来。", "color": "土", "type": "draw", "value": 1}], "full": {"name": "春归此中", "ops": [{"type": "draw", "value": 2}, {"type": "mend", "value": 6}, {"type": "attack", "value": 3}]}}, {"title": "暮江吟", "tags": ["月", "水"], "cards": [{"verse": "一道残阳铺水中，", "color": "火", "type": "attack", "value": 2}, {"verse": "半江瑟瑟半江红。", "color": "水", "type": "defense", "value": 4}, {"verse": "可怜九月初三夜，", "color": "金", "type": "draw", "value": 1}, {"verse": "露似真珠月似弓。", "color": "金", "type": "pierce", "value": 4}], "full": {"name": "月似弓", "ops": [{"type": "pierce", "value": 5}, {"type": "attack", "value": 3}]}}, {"title": "问刘十九", "tags": ["酒", "雪"], "cards": [{"verse": "绿蚁新醅酒，", "color": "木", "type": "draw", "value": 1}, {"verse": "红泥小火炉。", "color": "火", "type": "defense", "value": 4}, {"verse": "晚来天欲雪，", "color": "水", "type": "draw", "value": 1}, {"verse": "能饮一杯无？", "color": "火", "type": "seek", "value": 2}], "full": {"name": "能饮一杯", "ops": [{"type": "draw", "value": 3}, {"type": "defense", "value": 7}], "resonanceTag": "雪", "resonanceOps": [{"type": "draw", "value": 2}]}}, {"title": "夜雪", "tags": ["雪"], "cards": [{"verse": "已讶衾枕冷，", "color": "金", "type": "defense", "value": 2}, {"verse": "复见窗户明。", "color": "水", "type": "draw", "value": 1}, {"verse": "夜深知雪重，", "color": "水", "type": "defense", "value": 4}, {"verse": "时闻折竹声。", "color": "木", "type": "attack", "value": 2}], "full": {"name": "夜深雪重", "ops": [{"type": "attack", "value": 6}, {"type": "defense", "value": 6}], "resonanceTag": "酒", "resonanceOps": [{"type": "mend", "value": 2}]}}, {"title": "池上", "tags": ["水", "花"], "cards": [{"verse": "小娃撑小艇，", "color": "水", "type": "draw", "value": 1}, {"verse": "偷采白莲回。", "color": "木", "type": "mend", "value": 3}, {"verse": "不解藏踪迹，", "color": "土", "type": "pierce", "value": 3}, {"verse": "浮萍一道开。", "color": "水", "type": "draw", "value": 1}], "full": {"name": "浮萍一道", "ops": [{"type": "pierce", "value": 4}, {"type": "draw", "value": 2}, {"type": "mend", "value": 4}]}}, {"title": "钱塘湖春行", "tags": ["春", "水"], "cards": [{"verse": "孤山寺北贾亭西，水面初平云脚低。", "color": "水", "type": "defense", "value": 4}, {"verse": "几处早莺争暖树，谁家新燕啄春泥。", "color": "木", "type": "draw", "value": 2}, {"verse": "乱花渐欲迷人眼，浅草才能没马蹄。", "color": "木", "type": "seek", "value": 2}, {"verse": "最爱湖东行不足，绿杨阴里白沙堤。", "color": "土", "type": "mend", "value": 3, "extraAccept": ["木"]}], "full": {"name": "最爱湖东", "ops": [{"type": "draw", "value": 2}, {"type": "defense", "value": 6}, {"type": "mend", "value": 5}], "resonanceTag": "春", "resonanceOps": [{"type": "draw", "value": 2}]}}, {"title": "琵琶行·节选", "tags": ["情"], "cards": [{"verse": "千呼万唤始出来，犹抱琵琶半遮面。", "color": "木", "type": "seek", "value": 2}, {"verse": "大弦嘈嘈如急雨，小弦切切如私语。", "color": "水", "type": "chainatk", "value": 1}, {"verse": "嘈嘈切切错杂弹，大珠小珠落玉盘。", "color": "金", "type": "chainatk", "value": 1}, {"verse": "同是天涯沦落人，相逢何必曾相识。", "color": "土", "type": "draw", "value": 1, "extraAccept": ["木", "水"]}], "full": {"name": "珠落玉盘", "ops": [{"type": "chainatk", "value": 2}, {"type": "draw", "value": 2}], "resonanceTag": "情", "resonanceOps": [{"type": "chainatk", "value": 1}]}}, {"title": "长恨歌·节选", "tags": ["情", "思"], "cards": [{"verse": "回眸一笑百媚生，六宫粉黛无颜色。", "color": "火", "type": "attack", "value": 3}, {"verse": "七月七日长生殿，夜半无人私语时。", "color": "土", "type": "draw", "value": 1}, {"verse": "在天愿作比翼鸟，在地愿为连理枝。", "color": "木", "type": "mend", "value": 3}, {"verse": "天长地久有时尽，此恨绵绵无绝期。", "color": "水", "type": "chainatk", "value": 1, "extraAccept": ["木"]}], "full": {"name": "此恨绵绵", "ops": [{"type": "chainatk", "value": 2}, {"type": "mend", "value": 6}], "resonanceTag": "情", "resonanceOps": [{"type": "attack", "value": 2}]}}, {"title": "忆江南·其一", "tags": ["春", "水"], "cards": [{"verse": "江南好，风景旧曾谙。", "color": "水", "type": "draw", "value": 1}, {"verse": "日出江花红胜火，", "color": "火", "type": "attack", "value": 2}, {"verse": "春来江水绿如蓝。", "color": "木", "type": "mend", "value": 3}, {"verse": "能不忆江南？", "color": "水", "type": "seek", "value": 2, "extraAccept": ["火"]}], "full": {"name": "日出江花", "ops": [{"type": "attack", "value": 4}, {"type": "mend", "value": 5}, {"type": "draw", "value": 1}]}}, {"title": "卖炭翁·节选", "tags": ["雪", "山"], "cards": [{"verse": "卖炭翁，伐薪烧炭南山中。", "color": "火", "type": "shred", "value": 2}, {"verse": "卖炭得钱何所营？身上衣裳口中食。", "color": "土", "type": "draw", "value": 1}, {"verse": "可怜身上衣正单，心忧炭贱愿天寒。", "color": "金", "type": "defense", "value": 4}, {"verse": "夜来城外一尺雪，晓驾炭车辗冰辙。", "color": "水", "type": "pierce", "value": 4}], "full": {"name": "炭车辗雪", "ops": [{"type": "pierce", "value": 4}, {"type": "attack", "value": 3}]}}, {"title": "花非花", "tags": ["情", "思"], "cards": [{"verse": "花非花，雾非雾。", "color": "木", "type": "seek", "value": 2}, {"verse": "夜半来，天明去。", "color": "金", "type": "pierce", "value": 3}, {"verse": "来如春梦几多时？", "color": "木", "type": "draw", "value": 1}, {"verse": "去似朝云无觅处。", "color": "水", "type": "pierce", "value": 2}], "full": {"name": "春梦朝云", "ops": [{"type": "pierce", "value": 4}, {"type": "draw", "value": 2}]}}]}, {"poet": "贾岛", "identity": "诗奴·苦吟凑句流：单句清瘦（几乎全是1点小效果），靠寻句/抽牌疯狂挖库凑整诗，整诗爆发冠绝全池。子流派：①推敲检索（禅/月共鸣，护甲抽牌滚雪球）②十年磨剑（秋霜喂剑，「十年一剑」一击斩杀）③羁旅归卷（思/山共鸣，归卷续航磨死对手）。", "heroes": [{"id": "云房无本", "name": "云房无本", "flavor": "早年为僧号无本——清寂空灵，一击即中。", "base": {"initHand": 6, "drawPerTurn": 3, "maxPoems": 3, "handCap": 7}}, {"id": "推敲行者", "name": "推敲行者", "flavor": "两句三年得，一吟双泪流——苦吟成癖，字字推敲。", "base": {"initHand": 5, "drawPerTurn": 2, "maxPoems": 4, "handCap": 7}}, {"id": "长江主簿", "name": "长江主簿", "flavor": "十年磨一剑，霜刃未曾试——厚积薄发。", "base": {"initHand": 4, "drawPerTurn": 1, "maxPoems": 4, "handCap": 9}}], "poems": [{"title": "寻隐者不遇", "tags": ["山", "禅"], "cards": [{"verse": "松下问童子，", "color": "木", "type": "seek", "value": 2}, {"verse": "言师采药去。", "color": "木", "type": "draw", "value": 1}, {"verse": "只在此山中，", "color": "土", "type": "defense", "value": 4}, {"verse": "云深不知处。", "color": "水", "type": "seek", "value": 2, "extraAccept": ["木"]}], "full": {"name": "云深不知", "ops": [{"type": "defense", "value": 6}, {"type": "draw", "value": 3}, {"type": "attack", "value": 3}], "resonanceTag": "禅", "resonanceOps": [{"type": "draw", "value": 2}]}}, {"title": "剑客", "tags": ["剑", "秋"], "cards": [{"verse": "十年磨一剑，", "color": "金", "type": "seek", "value": 2}, {"verse": "霜刃未曾试。", "color": "金", "type": "pierce", "value": 2}, {"verse": "今日把示君，", "color": "火", "type": "shred", "value": 2}, {"verse": "谁有不平事？", "color": "金", "type": "attack", "value": 4, "extraAccept": ["金"]}], "full": {"name": "十年一剑", "ops": [{"type": "attack", "value": 9}, {"type": "pierce", "value": 3}], "resonanceTag": "秋", "resonanceOps": [{"type": "attack", "value": 4}]}}, {"title": "题诗后", "tags": ["思", "秋"], "cards": [{"verse": "二句三年得，", "color": "土", "type": "seek", "value": 2}, {"verse": "一吟双泪流。", "color": "水", "type": "draw", "value": 1}, {"verse": "知音如不赏，", "color": "金", "type": "mend", "value": 3}, {"verse": "归卧故山秋。", "color": "土", "type": "defense", "value": 4}], "full": {"name": "一吟双泪", "ops": [{"type": "draw", "value": 3}, {"type": "mend", "value": 6}, {"type": "attack", "value": 3}]}}, {"title": "题李凝幽居", "tags": ["月", "禅"], "cards": [{"verse": "闲居少邻并，草径入荒园。", "color": "木", "type": "defense", "value": 4}, {"verse": "鸟宿池边树，僧敲月下门。", "color": "金", "type": "seek", "value": 2}, {"verse": "过桥分野色，移石动云根。", "color": "水", "type": "draw", "value": 1}, {"verse": "暂去还来此，幽期不负言。", "color": "土", "type": "mend", "value": 3}], "full": {"name": "僧敲月门", "ops": [{"type": "draw", "value": 3}, {"type": "defense", "value": 6}, {"type": "pierce", "value": 3}], "resonanceTag": "月", "resonanceOps": [{"type": "draw", "value": 2}]}}, {"title": "忆江上吴处士", "tags": ["秋", "思"], "cards": [{"verse": "闽国扬帆去，蟾蜍亏复圆。", "color": "水", "type": "draw", "value": 1}, {"verse": "秋风生渭水，落叶满长安。", "color": "金", "type": "attack", "value": 3}, {"verse": "此地聚会夕，当时雷雨寒。", "color": "火", "type": "defense", "value": 4}, {"verse": "兰桡殊未返，消息海云端。", "color": "水", "type": "seek", "value": 2}], "full": {"name": "落叶长安", "ops": [{"type": "attack", "value": 5}, {"type": "pierce", "value": 3}, {"type": "draw", "value": 1}], "resonanceTag": "秋", "resonanceOps": [{"type": "pierce", "value": 2}]}}, {"title": "暮过山村", "tags": ["山", "月"], "cards": [{"verse": "数里闻寒水，山家少四邻。", "color": "水", "type": "seek", "value": 2}, {"verse": "怪禽啼旷野，落日恐行人。", "color": "火", "type": "attack", "value": 3}, {"verse": "初月未终夕，边烽不过秦。", "color": "金", "type": "defense", "value": 4}, {"verse": "萧条桑柘外，烟火渐相亲。", "color": "木", "type": "mend", "value": 3}], "full": {"name": "烟火相亲", "ops": [{"type": "mend", "value": 6}, {"type": "defense", "value": 6}, {"type": "attack", "value": 4}]}}, {"title": "宿山寺", "tags": ["月", "禅"], "cards": [{"verse": "众岫耸寒色，精庐向此分。", "color": "土", "type": "defense", "value": 4}, {"verse": "流星透疏木，走月逆行云。", "color": "金", "type": "pierce", "value": 2}, {"verse": "绝顶人来少，高松鹤不群。", "color": "木", "type": "draw", "value": 1}, {"verse": "一僧年八十，世事未曾闻。", "color": "土", "type": "seek", "value": 2}], "full": {"name": "流星走月", "ops": [{"type": "pierce", "value": 3}, {"type": "defense", "value": 6}], "resonanceTag": "禅", "resonanceOps": [{"type": "defense", "value": 3}]}}, {"title": "送无可上人", "tags": ["禅", "思"], "cards": [{"verse": "圭峰霁色新，送此草堂人。", "color": "土", "type": "defense", "value": 4}, {"verse": "麈尾同离寺，蛩鸣暂别亲。", "color": "木", "type": "draw", "value": 1}, {"verse": "独行潭底影，数息树边身。", "color": "水", "type": "seek", "value": 2}, {"verse": "终有烟霞约，天台作近邻。", "color": "火", "type": "mend", "value": 3, "extraAccept": ["土"]}], "full": {"name": "烟霞有约", "ops": [{"type": "attack", "value": 3}, {"type": "defense", "value": 5}, {"type": "mend", "value": 6}]}}, {"title": "病蝉", "tags": ["思", "秋"], "cards": [{"verse": "病蝉飞不得，向我掌中行。", "color": "木", "type": "draw", "value": 1}, {"verse": "折翼犹能薄，酸吟尚极清。", "color": "金", "type": "attack", "value": 2}, {"verse": "露华凝在腹，尘点误侵睛。", "color": "水", "type": "mend", "value": 3}, {"verse": "黄雀并鸢鸟，俱怀害尔情。", "color": "火", "type": "defense", "value": 4}], "full": {"name": "酸吟极清", "ops": [{"type": "attack", "value": 6}, {"type": "defense", "value": 6}, {"type": "mend", "value": 5}]}}, {"title": "寄韩潮州愈", "tags": ["思", "秋"], "cards": [{"verse": "此心曾与木兰舟，直到天南潮水头。", "color": "水", "type": "mend", "value": 3}, {"verse": "隔岭篇章来华岳，出关书信过泷流。", "color": "土", "type": "attack", "value": 2}, {"verse": "峰悬驿路残云断，海浸城根老树秋。", "color": "金", "type": "defense", "value": 4}, {"verse": "一夕瘴烟风卷尽，月明初上浪西楼。", "color": "金", "type": "mend", "value": 3, "extraAccept": ["水"]}], "full": {"name": "月上西楼", "ops": [{"type": "mend", "value": 6}, {"type": "defense", "value": 6}, {"type": "draw", "value": 1}], "resonanceTag": "思", "resonanceOps": [{"type": "mend", "value": 3}]}}, {"title": "三月晦日赠刘评事", "tags": ["春", "思"], "cards": [{"verse": "三月正当三十日，", "color": "木", "type": "draw", "value": 1}, {"verse": "风光别我苦吟身。", "color": "土", "type": "seek", "value": 2}, {"verse": "共君今夜不须睡，", "color": "火", "type": "attack", "value": 2}, {"verse": "未到晓钟犹是春。", "color": "木", "type": "mend", "value": 3}], "full": {"name": "晓钟留春", "ops": [{"type": "draw", "value": 3}, {"type": "mend", "value": 6}, {"type": "attack", "value": 3}]}}, {"title": "雪晴晚望", "tags": ["雪", "山"], "cards": [{"verse": "倚杖望晴雪，溪云几万重。", "color": "水", "type": "seek", "value": 2}, {"verse": "樵人归白屋，寒日下危峰。", "color": "金", "type": "defense", "value": 4}, {"verse": "野火烧冈草，断烟生石松。", "color": "火", "type": "attack", "value": 2}, {"verse": "却回山寺路，闻打暮天钟。", "color": "土", "type": "draw", "value": 1, "extraAccept": ["金"]}], "full": {"name": "雪霁闻钟", "ops": [{"type": "defense", "value": 7}, {"type": "attack", "value": 4}, {"type": "draw", "value": 1}], "resonanceTag": "山", "resonanceOps": [{"type": "defense", "value": 3}]}}]}, {"poet": "高适", "identity": "诗侯·边塞直伤流——燕歌破军强攻、别离风雪直伤、咏怀思乡反手（", "heroes": [{"id": "梁宋浪游", "name": "梁宋浪游", "flavor": "混迹渔樵，落拓不羁——快马轻裘，说走就走。", "base": {"initHand": 6, "drawPerTurn": 3, "maxPoems": 3, "handCap": 7}}, {"id": "蓟门从军", "name": "蓟门从军", "flavor": "万里不惜死，一朝得成功——铁马直击。", "base": {"initHand": 5, "drawPerTurn": 2, "maxPoems": 4, "handCap": 7}}, {"id": "渤海县侯", "name": "渤海县侯", "flavor": "有唐以来，诗人之达者唯适而已——运筹帷幄。", "base": {"initHand": 4, "drawPerTurn": 1, "maxPoems": 4, "handCap": 9}}], "poems": [{"title": "别董大·其一", "tags": ["风", "雪"], "cards": [{"verse": "千里黄云白日曛，", "color": "土", "type": "defense", "value": 4}, {"verse": "北风吹雁雪纷纷。", "color": "水", "type": "attack", "value": 2}, {"verse": "莫愁前路无知己，", "color": "土", "type": "seek", "value": 2}, {"verse": "天下谁人不识君。", "color": "火", "type": "draw", "value": 2, "extraAccept": ["金"]}], "full": {"name": "天下识君", "ops": [{"type": "attack", "value": 4}, {"type": "defense", "value": 5}], "resonanceTag": "酒", "resonanceOps": [{"type": "draw", "value": 1}, {"type": "attack", "value": 2}]}}, {"title": "塞上听吹笛", "tags": ["雪", "月"], "cards": [{"verse": "雪净胡天牧马还，", "color": "水", "type": "defense", "value": 4}, {"verse": "月明羌笛戍楼间。", "color": "金", "type": "draw", "value": 1}, {"verse": "借问梅花何处落，", "color": "木", "type": "seek", "value": 2, "extraAccept": ["水"]}, {"verse": "风吹一夜满关山。", "color": "土", "type": "chainatk", "value": 1}], "full": {"name": "梅落关山", "ops": [{"type": "attack", "value": 3}, {"type": "defense", "value": 5}, {"type": "mend", "value": 3}], "resonanceTag": "月", "resonanceOps": [{"type": "defense", "value": 3}, {"type": "draw", "value": 1}]}}, {"title": "除夜作", "tags": ["思", "雪"], "cards": [{"verse": "旅馆寒灯独不眠，", "color": "火", "type": "defense", "value": 4}, {"verse": "客心何事转凄然。", "color": "水", "type": "seek", "value": 2}, {"verse": "故乡今夜思千里，", "color": "土", "type": "mend", "value": 3}, {"verse": "霜鬓明朝又一年。", "color": "金", "type": "defense", "value": 4}], "full": {"name": "故园千里", "ops": [{"type": "mend", "value": 7}, {"type": "defense", "value": 6}], "resonanceTag": "思", "resonanceOps": [{"type": "mend", "value": 2}, {"type": "draw", "value": 1}]}}, {"title": "营州歌", "tags": ["酒", "军"], "cards": [{"verse": "营州少年厌原野，", "color": "土", "type": "shred", "value": 1}, {"verse": "狐裘蒙茸猎城下。", "color": "金", "type": "seek", "value": 2}, {"verse": "虏酒千钟不醉人，", "color": "火", "type": "draw", "value": 2}, {"verse": "胡儿十岁能骑马。", "color": "木", "type": "attack", "value": 2}], "full": {"name": "少年骑射", "ops": [{"type": "attack", "value": 3}, {"type": "pierce", "value": 3}]}}, {"title": "燕歌行·节选", "tags": ["军", "剑"], "cards": [{"verse": "汉家烟尘在东北，汉将辞家破残贼。", "color": "土", "type": "attack", "value": 1}, {"verse": "战士军前半死生，美人帐下犹歌舞。", "color": "火", "type": "pierce", "value": 2}, {"verse": "相看白刃血纷纷，死节从来岂顾勋。", "color": "金", "type": "attack", "value": 2}, {"verse": "君不见沙场征战苦，至今犹忆李将军。", "color": "土", "type": "seek", "value": 2, "extraAccept": ["金", "火"]}], "full": {"name": "死节沙场", "ops": [{"type": "pierce", "value": 3}, {"type": "attack", "value": 3}], "resonanceTag": "军", "resonanceOps": [{"type": "pierce", "value": 3}]}}, {"title": "送李少府贬峡中王少府贬长沙", "tags": ["雁", "水"], "cards": [{"verse": "嗟君此别意何如，驻马衔杯问谪居。", "color": "火", "type": "draw", "value": 1}, {"verse": "巫峡啼猿数行泪，衡阳归雁几封书。", "color": "水", "type": "seek", "value": 2}, {"verse": "青枫江上秋帆远，白帝城边古木疏。", "color": "木", "type": "defense", "value": 4}, {"verse": "圣代即今多雨露，暂时分手莫踌躇。", "color": "水", "type": "mend", "value": 3}], "full": {"name": "归雁传书", "ops": [{"type": "draw", "value": 2}, {"type": "mend", "value": 6}, {"type": "defense", "value": 5}]}}, {"title": "蓟中作·节选", "tags": ["军", "思"], "cards": [{"verse": "策马自沙漠，长驱登塞垣。", "color": "土", "type": "attack", "value": 2}, {"verse": "边城何萧条，白日黄云昏。", "color": "金", "type": "defense", "value": 4}, {"verse": "一到征战处，每愁胡虏翻。", "color": "火", "type": "pierce", "value": 2}, {"verse": "惆怅孙吴事，归来独闭门。", "color": "土", "type": "seek", "value": 2}], "full": {"name": "长驱塞垣", "ops": [{"type": "pierce", "value": 3}, {"type": "attack", "value": 3}]}}, {"title": "塞下曲·节选", "tags": ["军", "月"], "cards": [{"verse": "万鼓雷殷地，千旗火生风。", "color": "火", "type": "attack", "value": 1}, {"verse": "日轮驻霜戈，月魄悬雕弓。", "color": "金", "type": "attack", "value": 2}, {"verse": "青海阵云匝，黑山兵气冲。", "color": "水", "type": "seek", "value": 2}, {"verse": "万里不惜死，一朝得成功。", "color": "土", "type": "chainatk", "value": 1, "extraAccept": ["火"]}], "full": {"name": "万鼓雷殷", "ops": [{"type": "attack", "value": 3}, {"type": "pierce", "value": 2}], "resonanceTag": "军", "resonanceOps": [{"type": "attack", "value": 3}]}}, {"title": "金城北楼", "tags": ["月", "水"], "cards": [{"verse": "北楼西望满晴空，积水连山胜画中。", "color": "水", "type": "draw", "value": 1}, {"verse": "湍上急流声若箭，城头残月势如弓。", "color": "金", "type": "attack", "value": 2}, {"verse": "垂竿已羡磻溪老，体道犹思塞上翁。", "color": "木", "type": "mend", "value": 3}, {"verse": "为问边庭更何事，至今羌笛怨无穷。", "color": "土", "type": "seek", "value": 2}], "full": {"name": "残月如弓", "ops": [{"type": "attack", "value": 3}, {"type": "mend", "value": 6}, {"type": "defense", "value": 5}]}}, {"title": "醉后赠张九旭", "tags": ["酒"], "cards": [{"verse": "世上谩相识，此翁殊不然。", "color": "土", "type": "draw", "value": 1}, {"verse": "兴来书自圣，醉后语尤颠。", "color": "火", "type": "seek", "value": 2}, {"verse": "白发老闲事，青云在目前。", "color": "木", "type": "defense", "value": 4}, {"verse": "床头一壶酒，能更几回眠。", "color": "火", "type": "mend", "value": 3}], "full": {"name": "醉圣颠书", "ops": [{"type": "draw", "value": 3}, {"type": "mend", "value": 6}]}}, {"title": "咏史", "tags": ["情", "思"], "cards": [{"verse": "尚有绨袍赠，", "color": "木", "type": "defense", "value": 4}, {"verse": "应怜范叔寒。", "color": "水", "type": "mend", "value": 3}, {"verse": "不知天下士，", "color": "土", "type": "draw", "value": 1}, {"verse": "犹作布衣看。", "color": "木", "type": "defense", "value": 4}], "full": {"name": "绨袍赠暖", "ops": [{"type": "defense", "value": 6}, {"type": "mend", "value": 6}, {"type": "draw", "value": 1}]}}, {"title": "别董大·其二", "tags": ["酒", "情"], "cards": [{"verse": "六翮飘飖私自怜，", "color": "金", "type": "attack", "value": 2}, {"verse": "一离京洛十余年。", "color": "土", "type": "pierce", "value": 2}, {"verse": "丈夫贫贱应未足，", "color": "木", "type": "attack", "value": 2}, {"verse": "今日相逢无酒钱。", "color": "火", "type": "draw", "value": 1, "extraAccept": ["火"]}], "full": {"name": "六翮飘飖", "ops": [{"type": "attack", "value": 4}, {"type": "draw", "value": 1}], "resonanceTag": "雪", "resonanceOps": [{"type": "attack", "value": 2}, {"type": "draw", "value": 1}]}}]}];

/* ===== 基础常量（引擎级；4.5按用户要求新增两条硬上限） ===== */
const WUXING = ["金","木","水","火","土"];
const CHAIN_CAP = 4;      // 4.5：一次连携最多打出4张
const ARMOR_CAP = 15;     // 4.6：护甲上限（防无限叠甲永动机）
const HAND_CAP_DEF = 7;   // 4.5：手牌上限默认7（英雄/工坊可改）
const BASE_HP = 24;       // 5.8：生命与牌库分离
const colorHex = { 金:"#d9a314", 木:"#36a565", 水:"#2f7fbd", 火:"#cf3e32", 土:"#8a6135" };
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const uid = () => Math.random().toString(36).slice(2,9);
function clone(o){ return JSON.parse(JSON.stringify(o)); }
function shuffle(a){ for(let i=a.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [a[i],a[j]]=[a[j],a[i]];} return a; }
function canConnect(a,b){ return Array.isArray(a.accept) && a.accept.includes(b.color); }
function escAttr(s){ return String(s).replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;'); }

/* ===== 效果词表（内容层） ===== */
const FX_META = {
  attack:  {name:'攻击', ico:'⚔', color:'#ffb3a4', desc:'对敌造成N伤害（先破甲）'},
  defense: {name:'护甲', ico:'⛨', color:'#a8cdff', desc:'获得N护甲'},
  draw:    {name:'抽',   ico:'✎', color:'#ffd873', desc:'抽N张牌'},
  pierce:  {name:'破军', ico:'⚡', color:'#ffb066', desc:'无视护甲直伤生命N点'},
  mend:    {name:'归卷', ico:'♻', color:'#8fe3b0', desc:'恢复N点生命'},
  seek:    {name:'寻句', ico:'☌', color:'#c9a6ff', desc:'从牌库检索本诗N张诗句入手'},
  chainatk:{name:'势',   ico:'❋', color:'#ff8fb3', desc:'伤害=本次连携张数×N'},
  shred:   {name:'裂甲', ico:'⛏', color:'#9fc8e8', desc:'击碎对方N点护甲（不伤牌库）'},
};
/* ===== 4.5 诗人绝艺（用户要求的诗人特色机制，引擎级被动） ===== */
const POET_PASSIVE={
  李白:  {name:'酒剑豪情', desc:'打出满4张的连携时，追加攻击2。'},
  杜甫:  {name:'沉郁顿挫', desc:'你的每次护甲效果额外+1。'},
  王维:  {name:'辋川心印', desc:'你的整诗绝技每项效果+1。'},
  白居易:{name:'歌行流转', desc:'打出含≥2首不同诗的连携时，抽1张。'},
  贾岛:  {name:'苦吟推敲', desc:'你的每次寻句额外+1张。'},
  高适:  {name:'边塞铁马', desc:'打出含攻击或势的连携（≥2张）后，追加破军2。'},
};
const ALL_TAGS=['月','酒','剑','山','水','花','雪','风','雁','舟','思','禅','军','情','春','秋'];
function effLabel(type,value){ const m=FX_META[type]||{name:type}; return m.name+value; }
function opText(op){ const m=FX_META[op.type]||{name:op.type}; return m.name+op.value; }
function opsText(ops){ return (ops||[]).map(opText).join('，'); }
function opsTextKw(ops){ return (ops||[]).map(op=>{ const m=FX_META[op.type]||{name:op.type}; return `<u class="kw" data-kw="${op.type}">${m.name}</u>${op.value}`; }).join('，'); }

/* ===== 卡池 → 配置 ===== */
function poolsToConfig(pools){
  const out={};
  for(const pl of pools){
    out[pl.poet]={
      identity: pl.identity||'',
      heroes: clone(pl.heroes||[]),
      poems: pl.poems.map(pm=>({
        title:pm.title,
        tags:(pm.tags||[]).slice(0,2),
        full:clone(pm.full),
        lines:pm.cards.map(c=>({verse:c.verse, color:c.color, type:c.type, value:c.value, extraAccept:(c.extraAccept||[]).slice()}))
      }))
    };
  }
  return out;
}
const DEFAULT_CONFIG = poolsToConfig(POOLS);
const STORAGE_KEY='诗战4.7卡池v1';
function normalizeConfig(cfg){
  for(const poet of Object.keys(DEFAULT_CONFIG)){
    if(!cfg[poet]) cfg[poet]=clone(DEFAULT_CONFIG[poet]);
    const pc=cfg[poet];
    if(!pc.heroes||!pc.heroes.length) pc.heroes=clone(DEFAULT_CONFIG[poet].heroes);
    pc.heroes.forEach(h=>{ if(h&&h.base){ h.base.maxPoems=Math.min(4,h.base.maxPoems||4); if(h.base.handCap) h.base.handCap=Math.max(5,Math.min(9,h.base.handCap)); } });
    if(!pc.identity) pc.identity=DEFAULT_CONFIG[poet].identity;
    pc.poems=(pc.poems||[]).filter(pm=>pm && pm.lines && pm.lines.length>=2);
    pc.poems.forEach(pm=>{
      pm.tags=(pm.tags||[]).slice(0,2);
      if(!pm.full) pm.full={name:'整诗爆发', ops:[{type:'attack',value:5}]};
      if(!pm.full.ops) pm.full.ops=[];
      pm.lines.forEach(ln=>{ if(!FX_META[ln.type]) ln.type='attack'; ln.value=Number(ln.value)||0; ln.extraAccept=(ln.extraAccept||[]).filter(c=>WUXING.includes(c)); });
    });
  }
  return cfg;
}
function loadConfig(){
  try{
    const s=localStorage.getItem(STORAGE_KEY);
    if(s){ const c=JSON.parse(s); if(c && typeof c==='object') return normalizeConfig(c); }
  }catch(e){}
  return normalizeConfig(clone(DEFAULT_CONFIG));
}
let config = loadConfig();
function saveConfig(){ try{ localStorage.setItem(STORAGE_KEY, JSON.stringify(config)); }catch(e){} }

/* ===== 英雄机制（与2.0一致；上限微调适配12首卡池） ===== */
const DEF_STATS = { initHand:5, drawPerTurn:2, maxPoems:4, handCap:HAND_CAP_DEF };
const HERO_POINTS = 3;
const STAT_META = [
  { key:"initHand",    label:"初始手牌数",   desc:"开局抽到的手牌",               min:3, max:7 },
  { key:"drawPerTurn", label:"每回合抽牌数", desc:"每轮准备阶段抽牌",             min:1, max:4 },
  { key:"maxPoems",    label:"携带诗上限",   desc:"卡组最多携带几首诗(每首4张)",  min:2, max:4 },
  { key:"handCap",     label:"手牌上限",     desc:"手牌满后抽牌/寻句不入手",      min:5, max:9 }
];
function heroesFor(poet){ return (config[poet]&&config[poet].heroes)||[]; }

/* ===== 牌组构造（引擎级；accept 数据层含 extraAccept） ===== */
function makeDeck(poet, selectedTitles){
  const pc = config[poet] || DEFAULT_CONFIG[poet];
  let poems = pc.poems;
  if(Array.isArray(selectedTitles) && selectedTitles.length){
    poems = poems.filter(p=> selectedTitles.includes(p.title));
  }
  return poems.flatMap((poem,pIndex)=> poem.lines.map((ln,i)=>{
    const nxt = i < poem.lines.length - 1 ? [poem.lines[i+1].color] : [];
    const accept = [...new Set([...nxt, ...(ln.extraAccept||[])])];
    const pf = poem.full || {name:'整诗爆发',ops:[]};
    return { id:uid(), poet, poem:poem.title, poemIndex:pIndex, lineNo:i+1, maxLine:poem.lines.length,
      verse:ln.verse, color:ln.color, accept, type:ln.type, value:ln.value,
      tags:(poem.tags||[]).slice(), fullName:pf.name, fullOps:clone(pf.ops||[]),
      resonanceTag:pf.resonanceTag||null, resonanceOps:pf.resonanceOps?clone(pf.resonanceOps):null,
      effectText:effLabel(ln.type,ln.value) };
  }));
}
function newPlayer(name, poet, selectedTitles, stats, heroId){
  /* 4.7 轻装锐气：携诗每少于4首一首，开局+4护甲（少带的命换成先手护势） */
  const pc=config[poet]||DEFAULT_CONFIG[poet]||{poems:[]};
  let nP=pc.poems.length;
  if(Array.isArray(selectedTitles)&&selectedTitles.length) nP=pc.poems.filter(p=>selectedTitles.includes(p.title)).length;
  const lightArmor=Math.max(0,(4-nP))*4;
  return {name, poet, hero:heroId||null, stats:stats||{...DEF_STATS}, hp:BASE_HP, maxHp:BASE_HP,
    deck:shuffle(makeDeck(poet, selectedTitles)), hand:[], grave:[], armor:lightArmor, played:[], fullDone:[]};
}
function handCapOf(p){ return (p&&p.stats&&p.stats.handCap)||HAND_CAP_DEF; }
function recycleDeck(p){
  if(p.deck.length || !p.grave.length) return;
  const topId=state&&state.currentCard&&state.currentCard.id;
  const keep=[], pool=[];
  p.grave.forEach(c=>(c.id===topId?keep:pool).push(c));
  p.grave=keep;
  p.deck=shuffle(pool);
}
function draw(p,n){
  let c=0; const cap=handCapOf(p);
  while(n-- >0 && p.hand.length<cap){
    recycleDeck(p);
    if(!p.deck.length) break;
    p.hand.push(p.deck.shift()); c++;
  }
  return c;
}
function damage(target, amount){
  let left=amount;
  const blocked=Math.min(target.armor,left); target.armor-=blocked; left-=blocked;
  const hpLost=Math.min(target.hp,left); target.hp-=hpLost;
  return {blocked, hpLost};
}

/* ===== 5.8 战斗状态：UNO式公共诗脉，双方交替出牌 ===== */
let state=null;
function log(html){ $('#log').innerHTML = `<p>${html}</p>` + $('#log').innerHTML; if(state){ state.netlog=state.netlog||[]; state.netlog.unshift(html); if(state.netlog.length>80)state.netlog.length=80; } }
function selectedCards(){ return state ? state.player.hand.filter(c=>state.selected.includes(c.id)) : []; }
function isCompletePoem(cards){
  if(cards.length===0) return false;
  const first = cards[0];
  const samePoem = cards.every(c=>c.poem===first.poem && c.poet===first.poet);
  const nums = cards.map(c=>c.lineNo).sort((a,b)=>a-b);
  return samePoem && cards.length===first.maxLine && nums[0]===1 && nums[nums.length-1]===first.maxLine;
}
function sortedPoem(cards){ return [...cards].sort((a,b)=>a.lineNo-b.lineNo); }
function findColorChain(cards){
  if(cards.length<=1) return cards;
  if(isCompletePoem(cards)){
    const ordered = sortedPoem(cards);
    if(ordered.every((c,i)=> i===ordered.length-1 || canConnect(c, ordered[i+1]))) return ordered;
  }
  let result = null;
  function dfs(path, rest){
    if(result) return;
    if(rest.length===0){ result = path; return; }
    const last = path[path.length-1];
    for(let i=0;i<rest.length;i++){
      if(canConnect(last, rest[i])) dfs([...path, rest[i]], [...rest.slice(0,i), ...rest.slice(i+1)]);
    }
  }
  for(let i=0;i<cards.length;i++) dfs([cards[i]], [...cards.slice(0,i), ...cards.slice(i+1)]);
  return result;
}
function canStartFromTable(card){
  return !state || state.freeLead || !state.currentCard || canConnect(state.currentCard,card);
}
function hasLegalCard(side){
  return !!(side&&side.hand.some(canStartFromTable));
}
function findColorChainFrom(first,cards){
  let result=null;
  function dfs(path,rest){
    if(result) return;
    if(!rest.length){ result=path; return; }
    const last=path.at(-1);
    for(let i=0;i<rest.length;i++) if(canConnect(last,rest[i])) dfs([...path,rest[i]],[...rest.slice(0,i),...rest.slice(i+1)]);
  }
  dfs([first],cards.filter(c=>c.id!==first.id));
  return result;
}
function analyzeCards(cards){
  if(cards.length===0) return {ok:false,cards,message:'未选择'};
  if(cards.length>CHAIN_CAP) return {ok:false,cards,message:`连携上限${CHAIN_CAP}张：一次最多打出${CHAIN_CAP}张牌。`};
  let ordered=null;
  if(isCompletePoem(cards)){
    const poemOrder=sortedPoem(cards);
    if(canStartFromTable(poemOrder[0])&&poemOrder.every((c,i)=>i===poemOrder.length-1||canConnect(c,poemOrder[i+1]))) ordered=poemOrder;
  }
  for(let i=0;i<cards.length&&!ordered;i++){
    if(!canStartFromTable(cards[i])) continue;
    const candidate=findColorChainFrom(cards[i],cards);
    if(candidate) ordered=candidate;
  }
  if(!ordered) return {ok:false,cards,message:state&&state.freeLead?'连携失败：所选诗句彼此无法接成诗脉。':'接句失败：第一张自身属性不在上一句的可接属性中。'};
  const complete = isCompletePoem(ordered);
  const chain = ordered.map(c=>c.color).join(' → ');
  return {ok:true,cards:ordered,complete,message: complete ? `整诗！诗脉：${chain}` : cards.length>1 ? `连出${cards.length}张：${chain}` : `接句成立：${cards[0].color}`};
}
function analyzeSelection(){ return analyzeCards(selectedCards()); }
function playCards(actor, cards){
  actor.played = cards;
  cards.forEach(c=>{ actor.hand = actor.hand.filter(x=>x.id!==c.id); actor.grave.push(c); });
}
function verseList(cards){ return cards.map(c=>`<span class="verseLog">${c.verse}</span>`).join(' → '); }

/* ===== 效果结算（内容层词表；攻/防/抽三种与2.0逐字同义） ===== */
function applyOp(actor, target, op, ctx){
  const v=Number(op.value)||0;
  switch(op.type){
    case 'attack': {
      const r=damage(target,v); flashHit(target); slashFX(target,ctx.big); floatFX(target,'-'+v,'dmg'+(ctx.big?' big':''));
      return `攻击${v}（挡${r.blocked}/伤命${r.hpLost}）`;
    }
    case 'defense': {
      const dv = v + (actor.poet==='杜甫'?1:0);   // 沉郁顿挫
      const before=actor.armor;
      actor.armor=Math.min(ARMOR_CAP, actor.armor+dv);
      const got=actor.armor-before;
      shieldFX(actor); floatFX(actor,'+'+got+' 护','def'+(ctx.big?' big':''));
      return `护甲${got}`+(actor.poet==='杜甫'&&got>0?'〔沉郁+1〕':'')+(got<dv?'（已达上限15）':'');
    }
    case 'shred': {
      const s=Math.min(target.armor, v); target.armor-=s;
      shredFX(target); floatFX(target,'-'+s+' 甲','def');
      return `裂甲${s}（击碎护甲）`;
    }
    case 'draw': { const n=draw(actor,v); drawFX(actor,n); floatFX(actor,'+'+n+' 抽','draw'); if(n<v && actor.hand.length>=handCapOf(actor)) floatFX(actor,'手满','draw'); return `抽${n}张`+(n<v&&actor.hand.length>=handCapOf(actor)?'（手满）':''); }
    case 'pierce': {
      const lost=Math.min(target.hp,v); target.hp-=lost;
      flashHit(target); pierceFX(target); floatFX(target,'-'+lost+' 破军','pierce'+(ctx.big?' big':''));
      return `破军${lost}（无视护甲直伤生命）`;
    }
    case 'mend': {
      const before=actor.hp;
      actor.hp=Math.min(actor.maxHp,actor.hp+v);
      const healed=actor.hp-before;
      mendFX(actor,healed); floatFX(actor,'+'+healed+' 归卷','mend');
      return `归卷${healed}（恢复生命）`;
    }
    case 'seek': {
      let got=0;
      const sv = v + (actor.poet==='贾岛'?1:0);   // 苦吟推敲
      const cap=handCapOf(actor);
      if(ctx.card){
        for(let i=0;i<sv && actor.hand.length<cap;i++){
          const idx=actor.deck.findIndex(d=>d.poet===ctx.card.poet && d.poem===ctx.card.poem);
          if(idx>=0){ actor.hand.push(actor.deck.splice(idx,1)[0]); got++; }
        }
      }
      seekFX(actor); floatFX(actor,'+'+got+' 寻句','seek');
      return `寻句${got}（检索《${ctx.card?ctx.card.poem:''}》）`+(actor.poet==='贾岛'?'〔苦吟+1〕':'');
    }
    case 'chainatk': {
      const total=(ctx.chainLen||1)*v;
      const r=damage(target,total); flashHit(target); chainFX(target,ctx.chainLen||1); slashFX(target,true); floatFX(target,'-'+total+' 势','dmg'+(ctx.big?' big':''));
      return `势：${ctx.chainLen}×${v}=攻击${total}（挡${r.blocked}/伤命${r.hpLost}）`;
    }
  }
  return '';
}
function resolveCards(actor, target, cards){
  let ana = analyzeCards(cards); if(!ana.ok) return;
  const ctx={chainLen:ana.cards.length, keepPlayed:true};
  log(`<b>${actor.name}</b>打出：${verseList(ana.cards)}（${ana.message}）`);
  for(const c of ana.cards){
    const finisher=c.lineNo===c.maxLine;
    const op={type:c.type,value:(Number(c.value)||0)+(finisher?1:0)};
    const txt=applyOp(actor, target, op, {...ctx, card:c, big:finisher||ctx.big});
    log(`　${c.verse}${finisher?' 〔第四句·效果+1〕':''} → ${txt}`);
  }
  /* —— 4.5 诗人绝艺（连携触发类） —— */
  const PAS=POET_PASSIVE[actor.poet];
  if(PAS){
    if(actor.poet==='李白' && ana.cards.length>=CHAIN_CAP){
      pasFX(actor, PAS.name);
      log(`　〖${PAS.name}〗满${CHAIN_CAP}张连携 → ${applyOp(actor,target,{type:'attack',value:2},{...ctx})}`);
    }
    if(actor.poet==='高适' && ana.cards.length>=2 && ana.cards.some(c=>c.type==='attack'||c.type==='chainatk')){
      pasFX(actor, PAS.name);
      log(`　〖${PAS.name}〗攻击连携 → ${applyOp(actor,target,{type:'pierce',value:2},{...ctx})}`);
    }
    if(actor.poet==='白居易' && new Set(ana.cards.map(c=>c.poet+'|'+c.poem)).size>=2){
      pasFX(actor, PAS.name);
      log(`　〖${PAS.name}〗跨诗连携 → ${applyOp(actor,target,{type:'draw',value:1},{...ctx})}`);
    }
  }
  if(ana.complete){
    const card0 = ana.cards[0];
    const fullName = card0.fullName || '整诗爆发';
    const encored = (actor.fullDone||[]).some(p=>p.title===card0.poem);   // 4.6：绝技一局一次
    if(encored){
      log(`<b>《${card0.poem}》已咏过</b>——四句效果照常，绝技一局只惊艳一次。`);
    }else{
    let resoHit = false;
    if(card0.resonanceTag){
      resoHit = (actor.fullDone||[]).some(p=>p.title!==card0.poem && (p.tags||[]).includes(card0.resonanceTag));
    }
    poemCinematic(ana.cards, fullName, actor, resoHit ? card0.resonanceTag : null);
    const parts=[];
    const wwBonus = actor.poet==='王维' ? 1 : 0;   // 辋川心印：绝技每项+1
    if(wwBonus) pasFX(actor, '辋川心印');
    for(const op of (card0.fullOps||[])) parts.push(applyOp(actor, target, wwBonus?{type:op.type,value:(Number(op.value)||0)+wwBonus}:op, {...ctx, card:card0, big:true}));
    burstFX(target);
    log(`<b>整诗爆发：《${card0.poem}》「${fullName}」</b>${wwBonus?'〔辋川心印·每项+1〕':''} → ${parts.join('，')||'—'}`);
    if(resoHit && card0.resonanceOps){
      resoFX(actor, '共鸣 · '+card0.resonanceTag);
      const rparts=[];
      for(const op of card0.resonanceOps) rparts.push(applyOp(actor, target, op, {...ctx, card:card0, big:true}));
      log(`<b>✦ 共鸣·${card0.resonanceTag}</b> → ${rparts.join('，')}`);
    }
    actor.fullDone=actor.fullDone||[];
    actor.fullDone.push({title:card0.poem, tags:card0.tags||[]});
    }
  }
}
function checkEnd(){
  const pDead = state.player.hp<=0;
  const eDead = state.enemy.hp<=0;
  if(pDead || eDead){
    state.over=true;
    state.outcome = (eDead&&pDead)?'draw':eDead?'win':'lose';
    state.result = state.outcome==='draw' ? '双方生命同时归零，平局。' : state.outcome==='win' ? '对方生命归零，我方胜利！' : '我方生命归零，对方胜利。';
    log(`<b>${state.result}</b>`);
    showEndOverlay();
    return true;
  }
  return false;
}
function toggleSelect(id){
  if(!state||state.over) return;
  if(NET.on){ if(state.player.submitted||NET.pending||state.revealing)return; }
  else { if(state.turn!=='player')return; }
  const i=state.selected.indexOf(id);
  const card=state.player.hand.find(c=>c.id===id);
  if(i>=0){ state.selected.splice(i,1); Sfx.unpick(); }
  else{
    if(state.selected.length>=CHAIN_CAP){ toast(`连携上限${CHAIN_CAP}张`); return; }
    state.selected.push(id); if(card) Sfx.pluck(card.color);
  }
  render();
}
function playerPlay(){
  if(!state||state.turn!=='player'||state.over) return;
  if(!hasLegalCard(state.player)){
    if(state.selected.length!==1){ toast('无牌可接：请选择一张手牌弃置'); return; }
    discardForMiss(state.player,state.selected[0]);
    state.selected=[]; render();
    setTimeout(()=>finishTurn('player'),420);
    return;
  }
  const ana = analyzeSelection();
  if(!ana.ok){ $('#message').textContent=ana.message; toast(ana.message); return; }
  if(NET.on){
    toast('5.8 联机协议正在切换为交替回合，请先体验单机规则');
    return;
  }
  const els=$$('#hand .card.selected');
  Sfx.play(ana.cards.length);
  flyFX(els, $('#playerPlayed'), ()=>{
    playCards(state.player, ana.cards); state.selected=[];
    resolveCards(state.player,state.enemy,ana.cards);
    updatePoemThread(ana.cards,state.enemy);
    render();
    if(checkEnd()){ render(); return; }
    setTimeout(()=>finishTurn('player'),650);
  });
}
function longestColorChain(cards, limit=4){
  let best = [];
  function dfs(path, rest){
    if(path.length > best.length) best = path;
    if(path.length >= limit) return;
    const last = path[path.length-1];
    for(let i=0;i<rest.length;i++){ if(canConnect(last, rest[i])) dfs([...path, rest[i]], [...rest.slice(0,i), ...rest.slice(i+1)]); }
  }
  for(let i=0;i<cards.length;i++) dfs([cards[i]], [...cards.slice(0,i), ...cards.slice(i+1)]);
  return best;
}
/* 智将AI：整诗优先 → 链枚举打分（新词表估价） → 斩杀检测 */
function aiVal(c){
  switch(c.type){
    case 'attack': return c.value;
    case 'pierce': return c.value*1.2;
    case 'defense': return c.value*0.95;
    case 'draw': return c.value*0.8;
    case 'mend': return c.value*1.35;
    case 'seek': return c.value*1.6;
    case 'chainatk': return c.value*2.2;
    case 'shred': return c.value*0.45;
    default: return c.value;
  }
}
function aiAtk(c, len){ return c.type==='attack'?c.value : c.type==='pierce'?c.value : c.type==='chainatk'?c.value*len : 0; }
function enemyChoose(){
  const me=state.enemy, foe=state.player;
  const h = [...me.hand];
  if(!h.length) return [];
  /* 1) 手上已有可打的整诗 → 直接爆发 */
  for(const key of [...new Set(h.map(c=>`${c.poet}|${c.poem}`))]){
    const cards=h.filter(c=>`${c.poet}|${c.poem}`===key);
    if(isCompletePoem(cards)){
      const ordered=sortedPoem(cards);
      if(canStartFromTable(ordered[0]) && ordered.every((c,i)=> i===ordered.length-1 || canConnect(c, ordered[i+1]))) return ordered;
    }
  }
  /* 2) 快凑齐的诗（差1~2句且缺句还在自己牌库里）标记为「保护中」 */
  const groups={};
  h.forEach(c=>{ const k=c.poet+'|'+c.poem; (groups[k]=groups[k]||[]).push(c); });
  const protecting=new Set();
  const handFullish = me.hand.length >= handCapOf(me);     // 手牌已满：抽牌被跳过，缺句进不来，此刻护诗=死锁
  for(const k of Object.keys(groups)){
    const g=groups[k], maxLine=g[0].maxLine;
    const missing=maxLine-g.length;
    const doneAlready=(me.fullDone||[]).some(p=>p.title===g[0].poem);
    if(missing>=1 && missing<=2 && !handFullish && !doneAlready){
      const inDeck=me.deck.filter(d=>`${d.poet}|${d.poem}`===k).length;
      if(inDeck>=missing) protecting.add(k);
    }
  }
  /* 3) 枚举可行链并打分 */
  const chains=[]; let nodes=0;
  (function dfs(path, rest){
    if(nodes>7000) return; nodes++;
    if(path.length) chains.push(path);
    if(path.length>=CHAIN_CAP) return;
    const last=path[path.length-1];
    for(let i=0;i<rest.length;i++){
      if((!path.length && canStartFromTable(rest[i])) || (path.length && canConnect(last, rest[i]))) dfs([...path, rest[i]], [...rest.slice(0,i), ...rest.slice(i+1)]);
    }
  })([], h);
  const foeLife = foe.hp + foe.armor;
  const myLife = me.hp;
  let best=null, bestScore=-1e9;
  const lateGame = state.round>9;    // 拖局破解：9轮后进攻权重快速上升（斩拖局尾巴，不缩正常局）
  for(const ch of chains){
    let atk=0, score=ch.length*0.3;
    for(const c of ch){
      score+=aiVal(c); atk+=aiAtk(c, ch.length);
      /* 别拆保护中的整诗组件（除非这条链本身把该诗打完整） */
      const k=c.poet+'|'+c.poem;
      if(protecting.has(k) && !isCompletePoem(ch.filter(x=>`${x.poet}|${x.poem}`===k))) score-=5.5;
      /* 濒死时防御/归卷更值钱 */
      if(myLife<8 && (c.type==='defense'||c.type==='mend')) score+=c.value*0.5;
      /* 14轮后决死心态；16轮后含奶链直接判死（-100），有任何进攻选项就绝不再奶 */
      if(state.round>14 && (c.type==='defense'||c.type==='mend')) score-=c.value*1.0;
      if(state.round>16 && (c.type==='defense'||c.type==='mend')) score-=100;
      /* 凑诗期寻句加分 */
      if(c.type==='seek' && protecting.size) score+=1.2;
      /* 裂甲只在对方有甲时有价值 */
      if(c.type==='shred') score += foe.armor>0 ? Math.min(c.value,foe.armor)*0.7 : -c.value*0.3;
    }
    /* 手满压力：奖励长链清手，腾出抽牌空间 */
    if(me.hand.length>=handCapOf(me)) score+=ch.length*1.2;
    /* 4.5 诗人绝艺的粗略估值 */
    if(me.poet==='李白' && ch.length>=CHAIN_CAP) score+=1.8;
    if(me.poet==='白居易' && new Set(ch.map(c=>c.poet+'|'+c.poem)).size>=2) score+=1.1;
    if(me.poet==='高适' && ch.length>=2 && ch.some(c=>c.type==='attack'||c.type==='chainatk')) score+=1.0;
    if(lateGame) score+=atk*(0.6+Math.min(1.8,(state.round-9)*0.25));
    if(atk>=foeLife) score+=200;
    if(score>bestScore){ bestScore=score; best=ch; }
  }
  if(best && best.length) return best;
  return [];
}
function enemyTurn(){
  if(checkEnd()) { render(); return; }
  state.turn='enemy'; $('#enemyAction').textContent='思考中…'; render();
  setTimeout(()=>{
    const chosen = enemyChoose();
    if(!chosen.length){
      const discard=[...state.enemy.hand].sort((a,b)=>aiVal(a)-aiVal(b))[0];
      if(discard) discardForMiss(state.enemy,discard.id);
    }else{
      playCards(state.enemy, chosen);
      resolveCards(state.enemy,state.player,chosen);
      updatePoemThread(chosen,state.player);
    }
    $('#enemyAction').textContent=''; render();
    if(checkEnd()){ render(); return; }
    setTimeout(()=>finishTurn('enemy'), 850);
  }, 900);
}
function discardForMiss(actor,id){
  const card=actor.hand.find(c=>c.id===id);
  if(!card) return;
  actor.hand=actor.hand.filter(c=>c.id!==id); actor.grave.push(card); actor.played=[card];
  log(`<b>${actor.name}</b>无牌可接，弃置一张手牌。诗脉不变。`);
  Sfx.unpick();
}
function updatePoemThread(cards,nextSide){
  const last=cards.at(-1); state.currentCard=last;
  const fourth=last.lineNo===last.maxLine;
  const normalFree=!last.accept||!last.accept.length;
  const noReply=nextSide&&!nextSide.hand.some(c=>canConnect(last,c));
  state.freeLead=normalFree||(fourth&&noReply);
  if(state.freeLead) log(fourth&&noReply?'<b>第四句封章：</b>对手没有可接牌，获得自由起句权。':'<b>诗脉收束：</b>下一位可任意起句。');
}
function finishTurn(who){
  if(checkEnd()){ render(); return; }
  const next=who==='player'?'enemy':'player';
  state[who].played=[];
  if(next==='player') state.round++;
  const n=draw(state[next],state[next].stats.drawPerTurn);
  log(`<b>${next==='player'?'我方':'对方'}回合</b>：补入${n}张牌。`);
  state.turn=next; state.selected=[]; Sfx.draw(); render();
  if(next==='enemy') setTimeout(enemyTurn,300);
}
function passTurn(){
  if(!state||state.over||state.turn!=='player') return;
  if(hasLegalCard(state.player)){ toast('本回合有牌可接，必须至少打出一张'); return; }
  if(state.selected.length!==1){ toast('请选择一张手牌作为弃牌'); return; }
  discardForMiss(state.player,state.selected[0]); state.selected=[]; render();
  setTimeout(()=>finishTurn('player'),420);
}

/* ===== 构筑状态（选将+藏诗阁） ===== */
let build = { poet:null, heroId:null, alloc:{initHand:0,drawPerTurn:0,maxPoems:0,handCap:0}, picked:{} };
try{ const b=JSON.parse(localStorage.getItem('诗战4.7构筑')||'null'); if(b&&b.poet&&config[b.poet]) build=Object.assign(build,b); }catch(e){}
function saveBuild(){ try{ localStorage.setItem('诗战4.7构筑', JSON.stringify(build)); }catch(e){} }
function currentHero(){ const list=heroesFor(build.poet); return list.find(h=>h.id===build.heroId) || list[0] || null; }
function heroStats(){
  const h=currentHero(); const s={...DEF_STATS};
  if(h) for(const k in h.base) s[k]=h.base[k];
  for(const k in build.alloc) s[k]=(s[k]||0)+build.alloc[k];
  return s;
}
function heroPointsUsed(){ return Object.values(build.alloc).reduce((a,b)=>a+b,0); }
function heroPointsLeft(){ return HERO_POINTS - heroPointsUsed(); }
function pickedTitles(){ return (build.picked[build.poet]||[]).slice(); }
function setPicked(arr){ build.picked[build.poet]=arr; saveBuild(); }
const MIN_POEMS = 2;
function validCurrentBuild(){
  const t=pickedTitles();
  return build.poet && t.length>=MIN_POEMS && t.length<=heroStats().maxPoems;
}

/* ===== 对局启动 ===== */
function startSoloGame(){
  hideEndOverlay();
  if(!validCurrentBuild()){ toast('请先在藏诗阁完成构筑（≥2首）'); Pages.show('deck'); return; }
  const poets=Object.keys(config).filter(p=>p!==build.poet);
  const ePoet=poets[Math.floor(Math.random()*poets.length)]||build.poet;
  const eList=heroesFor(ePoet);
  const eHero=eList[Math.floor(Math.random()*eList.length)]||null;
  const eStats={...DEF_STATS, ...(eHero?eHero.base:{})};
  const eTitles=autoPick(ePoet, eStats.maxPoems, eStats);
  state={player:newPlayer('我方', build.poet, pickedTitles(), heroStats(), build.heroId||build.poet),
         enemy:newPlayer('对方', ePoet, eTitles, eStats, eHero&&eHero.id),
         round:1, turn:'player', selected:[], over:false, result:'', outcome:'', netlog:[], currentCard:null, freeLead:true};
  $('#log').innerHTML='';
  log(`<b>诗牌5.8开战：</b>双方生命${BASE_HP}。我方【${build.heroId||build.poet}】对阵 <b>${ePoet}</b>；首回合可自由起句。`);
  draw(state.player, state.player.stats.initHand); draw(state.enemy, state.enemy.stats.initHand);
  log(`双方抽起始手牌：我方 ${state.player.stats.initHand} 张、对方 ${state.enemy.stats.initHand} 张。`);
  Pages.show('battle'); render();
}
/* 一键成军：意境重合 + 按英雄形态倾向选诗（快攻带锋、厚重带盾） */
function autoPick(poet, maxN, stats){
  const poems=(config[poet]||{}).poems||[];
  if(!poems.length) return [];
  const cnt={};
  poems.forEach(pm=>pm.tags.forEach(t=>cnt[t]=(cnt[t]||0)+1));
  const st=stats||DEF_STATS;
  const rush=(st.drawPerTurn||2)>=3, slow=(st.drawPerTurn||2)<=1;
  function bias(pm){
    let atk=0, sus=0;
    for(const ln of pm.lines){
      if(ln.type==='attack'||ln.type==='pierce'||ln.type==='chainatk'||ln.type==='shred') atk+=ln.value;
      if(ln.type==='seek') atk+=ln.value*2;   // 快攻=快速凑整诗，寻句是加速器
      if(ln.type==='defense'||ln.type==='mend') sus+=ln.value;
    }
    for(const op of pm.full.ops||[]){
      if(op.type==='attack'||op.type==='pierce'||op.type==='chainatk') atk+=op.value*0.5;
      if(op.type==='defense'||op.type==='mend') sus+=op.value*0.5;
    }
    if(rush) return atk*0.9;   // 快攻不指望共鸣，火力优先
    if(slow) return sus*0.5;
    return 0;
  }
  const scored=poems.map(pm=>{
    let tagTerm=pm.tags.reduce((a,t)=>a+(cnt[t]||0),0) + (pm.full.resonanceTag?1.5:0);
    if(rush) tagTerm*=0.3;   // 快局用不上共鸣，火力优先
    return {t:pm.title, s:tagTerm + bias(pm) + Math.random()*.6};
  });
  scored.sort((a,b)=>b.s-a.s);
  return scored.slice(0, maxN).map(x=>x.t);
}

/* ================================================================
   联机（PeerJS 房主权威 · 双方暗置同时亮牌 —— 协议与2.0一致）
   ================================================================ */
const NET={on:false,host:false,pending:false,peer:null,conn:null,foeBuild:null,code:'',
  send(o){ try{ if(this.conn&&this.conn.open) this.conn.send(o); }catch(e){} }};
let onlineMyBuild=null;
function badge(){ const b=$('#netBadge'); if(!b)return; if(NET.on){ b.classList.remove('off'); b.textContent=(NET.host?'房主':'访客')+' · 已联机'+(NET.code?' · '+NET.code:''); } else { b.classList.add('off'); b.textContent='未联机'; } }
function netStatus(h){ const el=$('#netStatus'); if(el)el.innerHTML=h; badge(); }
function sanitizeCode(c){ return (c||'').trim().toLowerCase().replace(/[^a-z0-9_-]/g,'').slice(0,24); }
function currentBuild(){ return {poet:build.poet, titles:pickedTitles(), heroId:build.heroId, stats:heroStats()}; }
function validBuild(b){ return !!(b&&b.poet&&b.titles&&b.titles.length>=MIN_POEMS&&b.titles.length<=(b.stats?b.stats.maxPoems:99)); }
function cleanupNet(){ try{NET.conn&&NET.conn.close();}catch(e){} try{NET.peer&&NET.peer.destroy();}catch(e){} NET.peer=NET.conn=null; NET.on=false; NET.pending=false; badge(); }
function serStateForGuest(){
  const o=JSON.parse(JSON.stringify(state));
  o.player.hand=o.player.hand.map(()=>({hidden:true}));
  o.player.deck=o.player.deck.map(()=>({hidden:true}));
  o.enemy.deck=o.enemy.deck.map(()=>({hidden:true}));
  if(!(state.player.submitted&&state.enemy.submitted)) o.player.played=[];
  return JSON.stringify(o);
}
function broadcastState(){ if(NET.on&&NET.host&&state) NET.send({type:'state',st:serStateForGuest()}); }
function applyNetState(str){
  const o=JSON.parse(str);
  const me=o.enemy, foe=o.player;
  state=Object.assign({},o,{player:me,enemy:foe});
  NET.pending=false;
  if(state.over){
    const meDead=state.player.deck.length===0&&state.player.hand.length===0;
    const foeDead=state.enemy.deck.length===0&&state.enemy.hand.length===0;
    state.outcome=(meDead&&foeDead)?'draw':foeDead?'win':'lose';
    state.result=state.outcome==='draw'?'双方同时无牌，平局。':state.outcome==='win'?'对方牌库与手牌归零，我方胜利！':'我方牌库与手牌归零，对方胜利。';
  }
  if(Pages.cur!=='battle') Pages.show('battle');
  if(state.netlog) $('#log').innerHTML=state.netlog.map(h=>`<p>${h}</p>`).join('');
  render();
  if(state.over) showEndOverlay(); else hideEndOverlay();
}
function submitSide(side, cards){ playCards(side, cards); side.submitted=true; }
function submitPass(side){ side.played=[]; side.submitted=true; }
function maybeResolve(){
  if(!NET.host||!state) return;
  if(state.player.submitted&&state.enemy.submitted&&!state.revealing){
    state.revealing=true; render();
    setTimeout(onlineResolve, 950);
  }
}
function onlineResolve(){
  if(!state||!NET.host) return;
  resolveCards(state.player,state.enemy,state.player.played);
  resolveCards(state.enemy,state.player,state.enemy.played);
  state.player.played=[]; state.enemy.played=[];
  state.player.submitted=false; state.enemy.submitted=false; state.revealing=false;
  if(checkEnd()){ render(); return; }
  state.round++;
  const p=draw(state.player,state.player.stats.drawPerTurn), e=draw(state.enemy,state.enemy.stats.drawPerTurn);
  log(`<b>第${state.round}轮</b>：我方抽${p}张，对方抽${e}张。`);
  if(checkEnd()){ render(); return; }
  state.turn='player'; render();
}
function applyGuestSubmit(ids){
  if(!state||state.over||state.enemy.submitted||state.revealing) return;
  const cards=state.enemy.hand.filter(c=>ids.includes(c.id));
  const ana=analyzeCards(cards);
  if(!ana.ok){ broadcastState(); return; }
  submitSide(state.enemy, ana.cards); render(); maybeResolve();
}
function applyGuestPass(){
  if(!state||state.over||state.enemy.submitted||state.revealing) return;
  submitPass(state.enemy); render(); maybeResolve();
}
function startOnlineGame(){
  hideEndOverlay();
  const hb=onlineMyBuild, gb=NET.foeBuild;
  state={ player:newPlayer('我方',hb.poet,hb.titles,hb.stats,hb.heroId),
          enemy:newPlayer('对方',gb.poet,gb.titles,gb.stats,gb.heroId),
          round:1, turn:'player', selected:[], over:false, result:'', outcome:'', netlog:[] };
  state.player.submitted=false; state.enemy.submitted=false; state.revealing=false;
  $('#log').innerHTML='';
  log(`<b>联机开始：</b>我方【${hb.heroId||hb.poet}】(起手${hb.stats.initHand}/回抽${hb.stats.drawPerTurn}) vs 对方【${gb.heroId||gb.poet}】(起手${gb.stats.initHand}/回抽${gb.stats.drawPerTurn})。`);
  draw(state.player,hb.stats.initHand); draw(state.enemy,gb.stats.initHand);
  log(`双方抽起始手牌：我方 ${hb.stats.initHand} 张、对方 ${gb.stats.initHand} 张。`);
  Pages.show('battle'); render();
}
function onNetData(m){
  try{
    if(NET.host){
      if(m.type==='hello'){ NET.foeBuild=m.build; netStatus('<b>对方已加入（'+(m.build.heroId||m.build.poet)+'）！</b>开始对战。'); startOnlineGame(); }
      else if(m.type==='submit'){ applyGuestSubmit(m.ids); }
      else if(m.type==='pass'){ applyGuestPass(); }
    }else{
      if(m.type==='state'){ applyNetState(m.st); }
      else if(m.type==='fx' && m.cine){
        const c=m.cine;
        _cineQueue.push({cards:c.cards, skillName:c.skillName,
          actorName: c.actorSide==='host' ? '对方' : '我方', resoTag:c.resoTag});
        runCine();
      }
    }
  }catch(e){ if(state) log('网络数据异常：'+e.message); }
}
function setupConn(c){
  c.on('open',()=>{ NET.on=true; badge();
    if(NET.host) netStatus('<b>对方已连接！</b>等待对方卡组…');
    else { netStatus('<b>已连上房主！</b>发送我的卡组…'); NET.send({type:'hello',build:onlineMyBuild}); }
  });
  c.on('data',onNetData);
  c.on('close',()=>{ NET.on=false; badge(); netStatus('<span class="warn">连接已断开。</span>'); if(state&&!state.over){ state.over=true; log('<b>⚠ 对方断开连接，对战中止。</b>'); render(); } });
  c.on('error',()=>{});
}
function hostRoom(){
  let code=sanitizeCode($('#roomCode').value); if(!code){ code='shi'+Math.floor(Math.random()*9000+1000); $('#roomCode').value=code; }
  if(typeof Peer==='undefined'){ netStatus('<span class="warn">PeerJS 未能加载（需联网）。</span>'); return; }
  const b=currentBuild(); if(!validBuild(b)){ netStatus('<span class="warn">请先去「选将→藏诗阁」备好卡组（≥'+MIN_POEMS+'首），再创建房间。</span>'); return; }
  onlineMyBuild=b; cleanupNet(); NET.host=true; NET.code=code;
  netStatus('创建房间中… 房号 <b>'+code+'</b>');
  NET.peer=new Peer('szy-'+code);
  NET.peer.on('open',()=>netStatus('✅ 房间已就绪：房号 <b>'+code+'</b>。把它告诉对方，等待加入…'));
  NET.peer.on('connection',c=>{ NET.conn=c; setupConn(c); });
  NET.peer.on('error',e=>netStatus('<span class="warn">错误：'+e.type+'（房号可能被占用，换一个更独特的）</span>'));
}
function joinRoom(){
  const code=sanitizeCode($('#roomCode').value);
  if(!code){ netStatus('<span class="warn">请输入房号。</span>'); return; }
  if(typeof Peer==='undefined'){ netStatus('<span class="warn">PeerJS 未能加载（需联网）。</span>'); return; }
  const b=currentBuild(); if(!validBuild(b)){ netStatus('<span class="warn">请先去「选将→藏诗阁」备好卡组（≥'+MIN_POEMS+'首），再加入房间。</span>'); return; }
  onlineMyBuild=b; cleanupNet(); NET.host=false; NET.code=code;
  netStatus('连接房间 <b>'+code+'</b> 中…');
  NET.peer=new Peer();
  NET.peer.on('open',()=>{ const c=NET.peer.connect('szy-'+code,{reliable:true}); NET.conn=c; setupConn(c); });
  NET.peer.on('error',e=>netStatus('<span class="warn">错误：'+e.type+'（房号不存在 / 网络受限）</span>'));
}

/* ================================================================
   表现层：卡面 / 渲染 / 页面 / 特效 / 音效
   ================================================================ */
/* —— 卡图：诗画引擎，每句诗一幅独立SVG —— */
function artFor(poet, title){ return poemArt(poet, title); }
function heroArt(poet){ return heroArtGen(poet); }

const CN_NUM=['一','二','三','四','五','六','七','八'];
function cardHTML(c, mini=false){
  if(c.hidden) return '';
  const own = colorHex[c.color] || '#d9a314';
  const m=FX_META[c.type]||{ico:'',name:c.type,color:'#ffe9b5'};
  const art=verseArt(c.poet, c.verse, c.color);
  let acceptBar;
  if(!c.accept || !c.accept.length)
    acceptBar=`<div class="acceptBar none" data-kw="accept"><em>止</em></div>`;
  else
    acceptBar=`<div class="acceptBar" data-kw="accept"><em>接</em>${c.accept.map(a=>`<i style="--c:${colorHex[a]}" title="${a}">${a}</i>`).join('')}</div>`;
  const tagsHtml=(c.tags&&c.tags.length&&!mini)?`<div class="tagChip" data-kw="reso">${c.tags.map(t=>`<i>${t}</i>`).join('')}</div>`:'';
  return `<div class="card ${mini?'miniCard':''} ${c.lineNo===c.maxLine?'finisher':''} ${state?.selected?.includes(c.id)?'selected':''}" data-id="${c.id}" style="--own:${own};">
    <div class="cardArt" style="background-image:url('${art}')"></div>
    <div class="cardShade"></div>
    <div class="cardFrame"></div>
    <div class="cornerTL"></div><div class="cornerTR"></div><div class="cornerBL"></div><div class="cornerBR"></div>
    <div class="cardTitle"><span>${c.poem}</span></div>
    <div class="verseWrap"><div class="verse ${c.verse.length>=10?'v10':c.verse.length>=8?'v8':''}">${c.verse}</div></div>
    <div class="medal own" data-kw="wuxing"><span>${c.color}</span></div>
    <div class="seal">${(c.poet||'诗')[0]}</div>
    <div class="lineNo">${CN_NUM[c.lineNo-1]||c.lineNo}／${CN_NUM[c.maxLine-1]||c.maxLine}</div>
    ${tagsHtml}
    ${acceptBar}
    <div class="effectBar" style="--fxc:${m.color}"><i>${m.ico}</i><span class="kw" data-kw="${c.type}">${m.name}</span><b>${c.value}</b></div>
    <div class="cardGloss"></div>
  </div>`;
}
function statHTML(p, enemy=false){
  const k=enemy?'e':'p';
  const hp=Math.max(0,p.hp), mx=Math.max(1,p.maxHp||BASE_HP);
  const pct=Math.max(0,Math.min(100,hp/mx*100));
  const hue= pct>55?'ok':pct>28?'mid':'low';
  const prev=_prevStats[k+'pct']!==undefined?_prevStats[k+'pct']:pct;
  return `
  <div class="hpBlock">
    <div class="hpNum ${hue}" data-k="${k}hp" data-kw="life">${hp}</div>
    <div class="hpBody">
      <div class="hpTop"><span class="hpTitle" data-kw="life">生命 <i>独立于牌库</i></span><span class="hpMax">${hp} / ${mx}</span></div>
      <div class="hpBarWrap">
        <div class="hpGhost" data-k="${k}gh" style="width:${prev}%"></div>
        <div class="hpBar ${hue}" data-k="${k}bar" style="width:${prev}%"></div>
        <div class="hpTicks">${Array.from({length:Math.min(mx,24)-1},(_,i)=>`<i style="left:${(i+1)*100/Math.min(mx,24)}%"></i>`).join('')}</div>
      </div>
      <div class="subStats">
        <span class="chip gold" data-k="${k}d" data-kw="life">库<b>${p.deck.length}</b></span>
        <span class="chip red ${p.hand.length>=handCapOf(p)?'full':''}" data-k="${k}h" data-kw="handcap">手<b>${p.hand.length}</b><i class="capT">/${handCapOf(p)}</i></span>
        <span class="chip" data-k="${k}g" data-kw="grave">墓<b>${p.grave.length}</b></span>
      </div>
    </div>
    <span class="armorWrap"><div class="armorChip ${p.armor?'':'zero'}" data-k="${k}a" data-kw="armor"><s>⛨</s><b>${p.armor}</b></div></span>
  </div>`;
}
const _prevStats={};
function animateHpBars(){
  [['p',state.player],['e',state.enemy]].forEach(([k,p])=>{
    const hp=Math.max(0,p.hp), mx=Math.max(1,p.maxHp||BASE_HP), pct=Math.max(0,Math.min(100,hp/mx*100));
    const bar=document.querySelector(`[data-k="${k}bar"]`), gh=document.querySelector(`[data-k="${k}gh"]`);
    if(bar&&gh){ requestAnimationFrame(()=>{ bar.style.width=pct+'%'; gh.style.width=pct+'%'; }); }
    _prevStats[k+'pct']=pct;
  });
}
function bumpStats(){
  $$('[data-k]').forEach(el=>{
    const k=el.dataset.k;
    if(k.endsWith('bar')||k.endsWith('gh')) return;
    const b=el.querySelector('b');
    const v=Number((b||el).textContent.replace(/[^0-9]/g,''));
    if(isNaN(v)) return;
    if(_prevStats[k]!==undefined && _prevStats[k]!==v){
      el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump');
      if(k.endsWith('hp') && v<_prevStats[k]){ el.classList.remove('hurt'); void el.offsetWidth; el.classList.add('hurt'); }
      if(k.endsWith('hp') && v>_prevStats[k]){ el.classList.remove('heal'); void el.offsetWidth; el.classList.add('heal'); }
    }
    _prevStats[k]=v;
  });
}
function render(){
  if(!state){ return; }
  $('#enemyStats').innerHTML = statHTML(state.enemy,true);
  $('#playerStats').innerHTML = statHTML(state.player,false);
  $('#enemyPortrait').style.backgroundImage=`url('${heroArt(state.enemy.poet)}')`;
  $('#playerPortrait').style.backgroundImage=`url('${heroArt(state.player.poet)}')`;
  $('#enemyName').textContent=(state.enemy.hero||state.enemy.poet);
  $('#playerName').textContent=(state.player.hero||state.player.poet);
  const pasTag=p=>{ const s=POET_PASSIVE[p]; return s?` · <u class="kw pasB" data-kw="pas_${p}">✦${s.name}</u>`:''; };
  $('#enemySub').innerHTML=`${state.enemy.poet} · 回抽${state.enemy.stats.drawPerTurn}${pasTag(state.enemy.poet)}`;
  $('#playerSub').innerHTML=`${state.player.poet} · 回抽${state.player.stats.drawPerTurn}${pasTag(state.player.poet)}`;
  const handView = window.__handSortOn
    ? [...state.player.hand].sort((a,b)=>(a.poet+a.poem).localeCompare(b.poet+b.poem)||a.lineNo-b.lineNo)
    : state.player.hand;   // 理牌只作用于显示层，不触碰引擎手牌顺序
  $('#hand').innerHTML = handView.map(c=>cardHTML(c,false)).join('');
  $('#playerPlayed').innerHTML = state.player.played.map(c=>cardHTML(c,true)).join('') || '<div class="hint">我方本回合尚未出牌。</div>';
  const bothIn = state.player.submitted && state.enemy.submitted;
  const hideEnemyPlay = NET.on && !bothIn;
  $('#enemyPlayed').innerHTML = hideEnemyPlay
    ? (state.enemy.submitted ? '<div class="hint">对方已提交，暗置中……（双方都提交后同时亮牌）</div>' : '<div class="hint">对方本轮还没有出牌。</div>')
    : (state.enemy.played.map(c=>cardHTML(c,true)).join('') || '<div class="hint">对方本回合尚未出牌。</div>');
  const thread=$('#threadCard'), threadZone=$('#threadZone'), threadRule=$('#threadRule');
  if(thread) thread.innerHTML=state.currentCard?cardHTML(state.currentCard,true):'<div class="hint">尚未起句</div>';
  if(threadZone) threadZone.classList.toggle('free',!!state.freeLead);
  if(threadRule) threadRule.textContent=state.freeLead?'自由起句 · 任意属性':`需接 ${state.currentCard?.accept?.join('／')||'无'}`;
  $('#graveList').innerHTML = state.player.grave.slice(-14).reverse().map(c=>`<div class="mini"><b>${c.poet}《${c.poem}》</b><br>${c.verse}</div>`).join('') || '<div class="hint">暂无弃牌。</div>';
  $('#resList').innerHTML =
    (state.player.fullDone||[]).map(p=>`<span class="resDone">《${p.title}》${(p.tags||[]).join('·')}</span>`).join('') +
    ((state.enemy.fullDone||[]).length?`<span class="hint" style="width:100%">对方：${(state.enemy.fullDone||[]).map(p=>`《${p.title}》`).join(' ')}</span>`:'') ||
    '<span class="hint">完整打出一首诗后记录在此；同意境诗可触发共鸣。</span>';
  const canAct = !NET.on && state.turn==='player' && !state.over;
  $('#playBtn').disabled = !canAct;
  const hasMove=hasLegalCard(state.player);
  $('#endBtn').disabled = !canAct || hasMove;
  $('#playBtn').textContent=hasMove?'打出诗句':'弃置选中牌';
  $('#endBtn').textContent='弃置选中牌';
  const combo = analyzeSelection(); $('#comboInfo').textContent = combo.cards.length ? combo.message : '';
  $('#message').textContent = state.over ? state.result
    : (NET.on ? (state.revealing ? '双方亮牌，结算中……'
        : ((state.player.submitted||NET.pending) ? '已提交，等待对方出牌……'
          : '联机出牌：选牌后「打出选中诗句」，或「不出牌」。双方都提交后同时结算。'))
      : (state.turn==='player' ? (hasMove?'我方回合：必须至少打出一张；可继续连出，第一张须接公共诗脉。':'我方没有可接牌：选择一张手牌弃置。') : '对方正在接续诗脉……'));
  $$('#hand .card').forEach(el=> el.onclick=()=>toggleSelect(el.dataset.id));
  if(canAct){
    const orderMap={}; combo.cards.forEach((c,i)=> orderMap[c.id]=i+1);
    $$('#hand .card').forEach(el=>{
      const id=el.dataset.id;
      if(orderMap[id]){
        const b=document.createElement('div'); b.className='chainBadge'; b.textContent=orderMap[id];
        el.appendChild(b);
      }else if(!state.selected.includes(id)){
        const c=state.player.hand.find(x=>x.id===id);
        /* 用引擎自身判定：加入这张牌后是否仍能连成合法链（含前插/中插） */
        if(!hasMove){
          el.classList.add('discardable');
          const tip=document.createElement('div'); tip.className='linkTip discardTip'; tip.textContent='可弃';
          el.appendChild(tip); return;
        }
        const fits = c && analyzeCards([...selectedCards(), c]).ok;
        if(fits){
          el.classList.add('canlink');
          const tip=document.createElement('div'); tip.className='linkTip'; tip.innerHTML='可接<i>▸</i>';
          el.appendChild(tip);
        }
        else el.classList.add('dimmed');
      }
    });
  }
  const rb=$('#roundBadge'); if(rb) rb.innerHTML=`<b>${state.round}</b><span>巡</span>`;
  bumpStats();
  animateHpBars();
  if(window.__kwTipHide) window.__kwTipHide();
  if(NET.on && NET.host) broadcastState();
}

/* ===== 页面路由 ===== */
const Pages={
  cur:'home',
  show(id){
    if(!document.getElementById('page-'+id)) return;
    const wipe=$('#inkWipe'); wipe.classList.remove('go'); void wipe.offsetWidth; wipe.classList.add('go');
    setTimeout(()=>{
      this.cur=id;
      $$('.page').forEach(p=>p.classList.toggle('show', p.id==='page-'+id));
      $$('#nav .navBtn').forEach(b=>b.classList.toggle('active', b.dataset.page===id));
      const bg=pageBg(id); if(bg) $('#bgArt').style.backgroundImage=`url('${bg}')`;
      const hooks={hero:renderHeroPage, deck:renderDeckPage, codex:renderCodex, forge:renderForge, online:renderOnlinePage, home:renderHome};
      if(hooks[id]) hooks[id]();
      window.scrollTo({top:0});
    }, 250);
  }
};
$$('#nav .navBtn, #nav .brand, [data-page]').forEach(el=>{
  if(el.dataset.page) el.addEventListener('click', ()=>Pages.show(el.dataset.page));
});

/* ===== 首页 ===== */
function renderHome(){
  $('#homePoets').innerHTML = Object.keys(config).map(p=>{
    const id=(config[p].identity||'').split('。')[0].split('·')[1]||'';
    return `<div class="homePoet" data-poet="${p}" style="background-image:url('${heroArt(p)}')"><i>${id.slice(0,6)}</i><span>${p}</span></div>`;
  }).join('');
  $$('#homePoets .homePoet').forEach(el=>el.onclick=()=>{ selectPoet(el.dataset.poet); Pages.show('hero'); });
}
$('#homeSolo').onclick=()=>Pages.show('hero');
$('#homeOnline').onclick=()=>Pages.show(validCurrentBuild()?'online':'hero');
$('#homeGuide').onclick=()=>Pages.show('guide');
$('#homeCodex').onclick=()=>Pages.show('codex');
$('#guideStart').onclick=()=>Pages.show('hero');

/* ===== 选将页 ===== */
function selectPoet(p){
  if(build.poet!==p){ build.poet=p; build.heroId=(heroesFor(p)[0]||{}).id||null; build.alloc={initHand:0,drawPerTurn:0,maxPoems:0}; saveBuild(); }
}
function renderHeroPage(){
  if(!build.poet) selectPoet(Object.keys(config)[0]);
  $('#poetGrid').innerHTML = Object.keys(config).map(p=>{
    const idt=(config[p].identity||'').split('。')[0];
    return `<div class="poetCard ${p===build.poet?'sel':''}" data-poet="${p}" style="background-image:url('${heroArt(p)}')">
      <div class="pcSel">${p===build.poet?'✓':''}</div>
      <div class="pcName">${p}</div><div class="pcId">${escAttr(idt.slice(0,26))}</div>
    </div>`;
  }).join('');
  $$('#poetGrid .poetCard').forEach(el=>el.onclick=()=>{ selectPoet(el.dataset.poet); Sfx.pluck('金'); renderHeroPage(); });
  const list=heroesFor(build.poet);
  if(!list.find(h=>h.id===build.heroId)) build.heroId=(list[0]||{}).id||null;
  const stats=heroStats();
  const PAS=POET_PASSIVE[build.poet];
  $('#heroForms').innerHTML = (PAS?`<div class="pasCard" data-kw="pas_${build.poet}"><b>✦ ${PAS.name}</b><span>${PAS.desc}</span></div>`:'') + list.map(h=>`
    <div class="heroCard ${h.id===build.heroId?'sel':''}" data-hero="${escAttr(h.id)}">
      <div class="hcName">${h.name}</div>
      <div class="hcFlavor">${h.flavor}</div>
      <div class="hcBase"><span>手牌<b>${h.base.initHand}</b></span><span>回抽<b>${h.base.drawPerTurn}</b></span><span>携诗<b>${h.base.maxPoems}</b></span><span data-kw="handcap">手上限<b>${h.base.handCap||HAND_CAP_DEF}</b></span></div>
    </div>`).join('');
  $$('#heroForms .heroCard').forEach(el=>el.onclick=()=>{ build.heroId=el.dataset.hero; build.alloc={initHand:0,drawPerTurn:0,maxPoems:0}; saveBuild(); Sfx.pluck('木'); renderHeroPage(); });
  const rows=STAT_META.map(m=>{
    const val=stats[m.key], add=build.alloc[m.key];
    const minusOff=add<=0?'off':'';
    const plusOff=(heroPointsLeft()<=0||val>=m.max)?'off':'';
    return `<div class="statRow">
      <div><div class="statLabel">${m.label}</div><div class="statDesc">${m.desc}</div></div>
      <div class="statCtl">
        <button class="statBtn ${minusOff}" data-stat="${m.key}" data-d="-1">−</button>
        <div class="statVal">${val}${add>0?`<span class="statAdd">+${add}</span>`:''}</div>
        <button class="statBtn ${plusOff}" data-stat="${m.key}" data-d="1">＋</button>
      </div>
    </div>`;
  }).join('');
  $('#heroAlloc').innerHTML=`<div class="allocHead">自由加点 · 剩余 <b>${heroPointsLeft()}</b>/${HERO_POINTS} 点</div>${rows}`;
  $$('#heroAlloc .statBtn').forEach(el=>el.onclick=()=>{
    const key=el.dataset.stat, d=+el.dataset.d;
    const meta=STAT_META.find(m=>m.key===key); if(!meta) return;
    const base=(currentHero()&&currentHero().base[key])||DEF_STATS[key];
    const cur=base+build.alloc[key];
    if(d>0){ if(heroPointsLeft()<=0||cur>=meta.max) return; build.alloc[key]++; }
    else{ if(build.alloc[key]<=0) return; build.alloc[key]--; }
    saveBuild(); Sfx.draw(); renderHeroPage();
  });
}
$('#heroToDeck').onclick=()=>Pages.show('deck');

/* ===== 藏诗阁 ===== */
function renderDeckPage(){
  if(!build.poet) selectPoet(Object.keys(config)[0]);
  const poet=build.poet;
  $('#deckPoetName').textContent=poet;
  const pc=config[poet];
  const maxP=heroStats().maxPoems;
  let picked=pickedTitles().filter(t=>pc.poems.some(pm=>pm.title===t));
  if(picked.length>maxP) picked=picked.slice(0,maxP);
  setPicked(picked);
  /* 意境统计条 */
  const tagCnt={};
  picked.forEach(t=>{ const pm=pc.poems.find(p=>p.title===t); if(pm) pm.tags.forEach(tg=>tagCnt[tg]=(tagCnt[tg]||0)+1); });
  $('#synergyBar').innerHTML = Object.keys(tagCnt).length
    ? Object.entries(tagCnt).map(([t,n])=>`<span class="synTag ${n>=2?'hot':''}" data-kw="reso">${t} <b>×${n}</b>${n>=2?' 可共鸣':''}</span>`).join('')
    : '<span class="hint">选诗后这里显示意境分布：同意境≥2首即可互相点亮<u class="kw" data-kw="reso">共鸣</u>。</span>';
  $('#deckPoemGrid').innerHTML = pc.poems.map(pm=>{
    const idx=picked.indexOf(pm.title);
    const isPicked=idx>=0;
    const locked=!isPicked && picked.length>=maxP;
    const art=artFor(poet, pm.title);
    const lines=pm.lines.map(ln=>{
      const m=FX_META[ln.type]||{name:ln.type};
      const extra=(ln.extraAccept&&ln.extraAccept.length)?`+${ln.extraAccept.join('')}`:'';
      return `<div class="pLine"><span><i class="dot" style="background:${colorHex[ln.color]};color:${colorHex[ln.color]}"></i>${ln.verse}</span><span class="pEff"><b class="kw" data-kw="${ln.type}">${m.name}</b>${ln.value}${extra}</span></div>`;
    }).join('');
    const reso=pm.full.resonanceTag?`<div class="pRes"><b class="kw" data-kw="reso">✦ 共鸣·${pm.full.resonanceTag}</b>：${opsTextKw(pm.full.resonanceOps)}</div>`:'';
    return `<div class="poemPick ${isPicked?'picked':''} ${locked?'locked':''}" data-title="${escAttr(pm.title)}">
      <div class="pickMark">${isPicked?idx+1:'+'}</div>
      <div class="pArt" style="background-image:url('${art}')"></div>
      <div class="pTags">${pm.tags.map(t=>`<i>${t}</i>`).join('')}</div>
      <div class="pTitle">《${pm.title}》</div>
      <div class="pInner">
        ${lines}
        <div class="pFull"><b class="kw" data-kw="full">❖ ${escAttr(pm.full.name||'')}</b><span>${opsTextKw(pm.full.ops)}</span></div>
        ${reso}
      </div>
    </div>`;
  }).join('');
  $$('#deckPoemGrid .poemPick').forEach(el=>el.onclick=()=>{
    const t=el.dataset.title;
    let arr=pickedTitles();
    const i=arr.indexOf(t);
    if(i>=0){ arr.splice(i,1); Sfx.unpick(); }
    else{ if(arr.length>=heroStats().maxPoems){ toast('已达携带上限'); return; } arr.push(t); Sfx.pluck('金'); }
    setPicked(arr); renderDeckPage();
  });
  const n=picked.length, ok=n>=MIN_POEMS&&n<=maxP;
  const tip=n<MIN_POEMS?` <span class="warn">（至少${MIN_POEMS}首）</span>`:n>=maxP?` <span class="warn">（已满）</span>`:'';
  const meta=`英雄 <b>${build.heroId||poet}</b> · 已选 <b>${n}</b>/${maxP} 首 · <b>${n*4}</b> 张牌${tip}`;
  $('#deckCount').innerHTML=meta; $('#deckCount2').innerHTML=meta;
  $('#deckBattle').disabled=!ok; $('#deckBattle2').disabled=!ok;
}
$('#deckAuto').onclick=()=>{ setPicked(autoPick(build.poet, heroStats().maxPoems, heroStats())); Sfx.play(3); renderDeckPage(); };
$('#deckBattle').onclick=startSoloGame;
$('#deckBattle2').onclick=startSoloGame;
$('#quitBtn').onclick=()=>{
  if(state&&!state.over&&!confirm('对局尚未结束，确定离开？')) return;
  if(NET.on) { cleanupNet(); netStatus('已断开。'); }
  state=null; hideEndOverlay(); Pages.show('home');
};

/* ===== 联机页 ===== */
function renderOnlinePage(){
  const b=currentBuild();
  $('#myBuildSum').innerHTML = validBuild(b)
    ? `<div class="portrait" style="background-image:url('${heroArt(b.poet)}')"></div>
       <div>我的卡组：<b style="color:#ffe27a">${b.heroId||b.poet}</b> · 携 ${b.titles.length} 首 · 起手${b.stats.initHand} / 回抽${b.stats.drawPerTurn}<br>
       <span class="hint">${b.titles.map(t=>`《${t}》`).join('')}</span></div>`
    : `<span class="warn" style="color:#f0a24a">尚未完成构筑 —— 请先到「选将 → 藏诗阁」备好卡组（≥${MIN_POEMS}首）。</span>`;
  $('#hostBtn').disabled=true; $('#joinBtn').disabled=true;
  netStatus('5.8交替回合联机协议迁移中；本版单机规则可完整游玩。');
}
$('#hostBtn').onclick=()=>toast('5.8联机协议迁移中');
$('#joinBtn').onclick=()=>toast('5.8联机协议迁移中');
$('#netDiscBtn').onclick=()=>{ cleanupNet(); netStatus('已断开。'); };

/* ===== 图鉴 ===== */
let codexPoet=null;
function renderCodex(){
  if(!codexPoet) codexPoet=Object.keys(config)[0];
  $('#codexTabs').innerHTML=Object.keys(config).map(p=>`<div class="ct ${p===codexPoet?'sel':''}" data-poet="${p}">${p}</div>`).join('');
  $$('#codexTabs .ct').forEach(el=>el.onclick=()=>{ codexPoet=el.dataset.poet; renderCodex(); });
  const pc=config[codexPoet];
  const heroLis=(pc.heroes||[]).map(h=>`<div class="chForm"><b>${h.name}</b>｜${h.flavor}<br>手牌${h.base.initHand} · 回抽${h.base.drawPerTurn} · 携诗${h.base.maxPoems}</div>`).join('');
  const cPAS=POET_PASSIVE[codexPoet];
  $('#codexHero').innerHTML=`
    <div class="chArt" style="background-image:url('${heroArt(codexPoet)}')"></div>
    <div class="chInfo"><h3>${codexPoet}</h3>
      ${cPAS?`<div class="chPas" data-kw="pas_${codexPoet}"><b>✦ ${cPAS.name}</b>｜${cPAS.desc}</div>`:''}
      <div class="ident">${escAttr(pc.identity||'')}</div><div class="chForms">${heroLis}</div></div>`;
  $('#codexGrid').innerHTML=pc.poems.map((pm,pi)=>{
    const c={poet:codexPoet, poem:pm.title, lineNo:1, maxLine:pm.lines.length, verse:pm.lines[0].verse,
      color:pm.lines[0].color, accept:pm.lines.length>1?[pm.lines[1].color]:[], type:pm.lines[0].type,
      value:pm.lines[0].value, tags:pm.tags, id:'cx'+pi};
    return `<div style="position:relative" class="cxWrap" data-title="${escAttr(pm.title)}">${cardHTML(c)}</div>`;
  }).join('');
  $$('#codexGrid .cxWrap').forEach(el=>el.onclick=()=>openZoom(codexPoet, el.dataset.title));
}
function openZoom(poet, title){
  const pm=config[poet].poems.find(p=>p.title===title); if(!pm) return;
  const cards=pm.lines.map((ln,i)=>({poet, poem:title, lineNo:i+1, maxLine:pm.lines.length, verse:ln.verse,
    color:ln.color, accept:i<pm.lines.length-1?[pm.lines[i+1].color,...(ln.extraAccept||[])]:(ln.extraAccept||[]), type:ln.type, value:ln.value, tags:pm.tags, id:'z'+i}));
  const reso=pm.full.resonanceTag?`<p>✦ <b class="kw" data-kw="reso">共鸣·${pm.full.resonanceTag}</b>：本局已完整打出过其他【${pm.full.resonanceTag}】诗时追加 —— ${opsTextKw(pm.full.resonanceOps)}</p>`:'';
  $('#zoomBox').innerHTML=`
    <div style="display:flex;gap:14px;flex-wrap:wrap;justify-content:center">${cards.map(c=>cardHTML(c)).join('')}</div>
    <div class="cardZoomInfo">
      <h3>《${title}》· ${poet}</h3>
      <p>${pm.tags.map(t=>`【${t}】`).join('')}</p>
      <p><b class="kw" data-kw="full">❖ ${escAttr(pm.full.name||'')}</b>（凑齐四句一次打出触发）：${opsTextKw(pm.full.ops)}</p>
      ${reso}
      <p class="hint">点击任意处关闭</p>
    </div>`;
  $('#zoomOverlay').classList.add('show');
}
$('#zoomOverlay').onclick=()=>$('#zoomOverlay').classList.remove('show');

/* ===== 工坊（字段化编辑器） ===== */
let forgePoet=null, forgeCfg=null;
function renderForge(){
  if(!forgeCfg) forgeCfg=clone(config);
  if(!forgePoet) forgePoet=Object.keys(forgeCfg)[0];
  $('#forgeNav').innerHTML=Object.keys(forgeCfg).map(p=>`
    <div class="fp ${p===forgePoet?'sel':''}" data-poet="${p}"><div class="ava" style="background-image:url('${heroArt(p)}')"></div><b>${p}</b><span class="hint">${forgeCfg[p].poems.length}首</span></div>`).join('');
  $$('#forgeNav .fp').forEach(el=>el.onclick=()=>{ forgePoet=el.dataset.poet; renderForge(); });
  renderForgeBody();
}
function colorSel(sel){ return `<select data-f="color">${WUXING.map(c=>`<option ${c===sel?'selected':''}>${c}</option>`).join('')}</select>`; }
function typeSel(sel){ return `<select data-f="type">${Object.keys(FX_META).map(t=>`<option value="${t}" ${t===sel?'selected':''}>${FX_META[t].name}</option>`).join('')}</select>`; }
function opRow(op, kind, pi, oi){
  return `<div class="fOp" data-kind="${kind}" data-pi="${pi}" data-oi="${oi}">
    ${typeSel(op.type).replace('data-f="type"','data-f="opType"')}
    <input type="number" data-f="opValue" value="${op.value}" min="0" max="20">
    <button class="secondary fDel" data-act="delOp" data-kind="${kind}" data-pi="${pi}" data-oi="${oi}">✕</button>
  </div>`;
}
function renderForgeBody(){
  const pc=forgeCfg[forgePoet];
  const heroRows=(pc.heroes||[]).map((h,hi)=>`
    <div class="fHeroRow" data-hi="${hi}">
      <input type="text" data-f="hName" value="${escAttr(h.name)}" placeholder="形态名">
      <input type="text" class="fFlavor" data-f="hFlavor" value="${escAttr(h.flavor)}" placeholder="描述">
      <label>手牌<input type="number" data-f="hInit" value="${h.base.initHand}" min="3" max="7"></label>
      <label>回抽<input type="number" data-f="hDraw" value="${h.base.drawPerTurn}" min="1" max="4"></label>
      <label>携诗<input type="number" data-f="hMax" value="${h.base.maxPoems}" min="2" max="4"></label>
      <label>手上限<input type="number" data-f="hCap" value="${h.base.handCap||HAND_CAP_DEF}" min="5" max="9"></label>
    </div>`).join('');
  const poemsHtml=pc.poems.map((pm,pi)=>{
    const tags=ALL_TAGS.map(t=>`<span class="fTag ${pm.tags.includes(t)?'on':''}" data-act="tag" data-pi="${pi}" data-tag="${t}">${t}</span>`).join('');
    const lines=pm.lines.map((ln,li)=>{
      const acc=WUXING.map(c=>`<i class="${(ln.extraAccept||[]).includes(c)?'on':''}" style="background:${colorHex[c]};color:${colorHex[c]}" data-act="acc" data-pi="${pi}" data-li="${li}" data-c="${c}">${c}</i>`).join('');
      return `<div class="fLine" data-pi="${pi}" data-li="${li}">
        <span class="no">${li+1}</span>
        <input class="fVerse" data-f="verse" value="${escAttr(ln.verse)}" placeholder="诗句">
        ${colorSel(ln.color)}
        ${typeSel(ln.type)}
        <input class="fVal" type="number" data-f="value" value="${ln.value}" min="0" max="9">
        <span class="fAccept" title="额外可接色">${acc}</span>
        <button class="secondary fDel" data-act="delLine" data-pi="${pi}" data-li="${li}">✕</button>
      </div>`;
    }).join('');
    const fullOps=(pm.full.ops||[]).map((op,oi)=>opRow(op,'full',pi,oi)).join('');
    const resoOps=(pm.full.resonanceOps||[]).map((op,oi)=>opRow(op,'reso',pi,oi)).join('');
    const resoTagSel=`<select data-f="resoTag" data-pi="${pi}"><option value="">无共鸣</option>${ALL_TAGS.map(t=>`<option ${pm.full.resonanceTag===t?'selected':''}>${t}</option>`).join('')}</select>`;
    return `<div class="fPoem" data-pi="${pi}">
      <div class="fPoemHead">
        <input class="fTitle" data-f="title" value="${escAttr(pm.title)}" placeholder="诗名">
        <div class="fTags">${tags}</div>
        <button class="secondary" data-act="addLine" data-pi="${pi}">＋句</button>
        <button class="secondary fDel" data-act="delPoem" data-pi="${pi}">删诗</button>
      </div>
      ${lines}
      <div class="fFull">
        <label>❖ 整诗绝技</label>
        <input type="text" data-f="fullName" data-pi="${pi}" value="${escAttr(pm.full.name||'')}" style="width:110px" placeholder="技能名">
        <div class="fOps">${fullOps}<button class="secondary" data-act="addOp" data-kind="full" data-pi="${pi}">＋效果</button></div>
      </div>
      <div class="fFull">
        <label>✦ 共鸣</label>
        ${resoTagSel}
        <div class="fOps">${resoOps}<button class="secondary" data-act="addOp" data-kind="reso" data-pi="${pi}">＋效果</button></div>
      </div>
    </div>`;
  }).join('');
  $('#forgeBody').innerHTML=`<div class="fHeroes"><b style="font-family:var(--kai);color:#ffe9b8">英雄三形态</b>${heroRows}</div>${poemsHtml}`;
  bindForge();
}
function bindForge(){
  const pc=forgeCfg[forgePoet];
  /* 输入类 */
  $$('#forgeBody .fHeroRow').forEach(row=>{
    const hi=+row.dataset.hi, h=pc.heroes[hi];
    row.querySelector('[data-f=hName]').oninput=e=>{h.name=e.target.value; h.id=e.target.value;};
    row.querySelector('[data-f=hFlavor]').oninput=e=>h.flavor=e.target.value;
    row.querySelector('[data-f=hInit]').oninput=e=>h.base.initHand=+e.target.value||5;
    row.querySelector('[data-f=hDraw]').oninput=e=>h.base.drawPerTurn=+e.target.value||2;
    row.querySelector('[data-f=hMax]').oninput=e=>h.base.maxPoems=Math.min(4,+e.target.value||3);
    row.querySelector('[data-f=hCap]').oninput=e=>h.base.handCap=+e.target.value||HAND_CAP_DEF;
  });
  $$('#forgeBody .fPoem').forEach(pe=>{
    const pi=+pe.dataset.pi, pm=pc.poems[pi];
    pe.querySelector('[data-f=title]').oninput=e=>pm.title=e.target.value;
    const fn=pe.querySelector('[data-f=fullName]'); if(fn) fn.oninput=e=>pm.full.name=e.target.value;
    const rt=pe.querySelector('[data-f=resoTag]'); if(rt) rt.onchange=e=>{
      pm.full.resonanceTag=e.target.value||undefined;
      if(pm.full.resonanceTag && !(pm.full.resonanceOps||[]).length) pm.full.resonanceOps=[{type:'draw',value:1}];
      if(!pm.full.resonanceTag) delete pm.full.resonanceOps;
      renderForgeBody();
    };
    pe.querySelectorAll('.fLine').forEach(le=>{
      const li=+le.dataset.li, ln=pm.lines[li];
      le.querySelector('[data-f=verse]').oninput=e=>ln.verse=e.target.value;
      le.querySelector('[data-f=color]').onchange=e=>{ln.color=e.target.value;};
      le.querySelector('[data-f=type]').onchange=e=>{ln.type=e.target.value;};
      le.querySelector('[data-f=value]').oninput=e=>ln.value=+e.target.value||0;
    });
    pe.querySelectorAll('.fOp').forEach(oe=>{
      const kind=oe.dataset.kind, oi=+oe.dataset.oi;
      const arr=kind==='full'?pm.full.ops:(pm.full.resonanceOps||[]);
      const op=arr[oi]; if(!op) return;
      oe.querySelector('[data-f=opType]').onchange=e=>op.type=e.target.value;
      oe.querySelector('[data-f=opValue]').oninput=e=>op.value=+e.target.value||0;
    });
  });
  /* 动作类 */
  $$('#forgeBody [data-act]').forEach(b=>{
    b.onclick=()=>{
      const a=b.dataset.act, pi=+b.dataset.pi;
      const pm=pc.poems[pi];
      if(a==='tag'){ const t=b.dataset.tag;
        const i=pm.tags.indexOf(t);
        if(i>=0) pm.tags.splice(i,1); else{ if(pm.tags.length>=2) pm.tags.shift(); pm.tags.push(t); }
        renderForgeBody(); return; }
      if(a==='acc'){ const li=+b.dataset.li, c=b.dataset.c, ln=pm.lines[li];
        ln.extraAccept=ln.extraAccept||[];
        const i=ln.extraAccept.indexOf(c);
        if(i>=0) ln.extraAccept.splice(i,1); else ln.extraAccept.push(c);
        renderForgeBody(); return; }
      if(a==='addLine'){ pm.lines.push({verse:'新的诗句', color:'金', type:'attack', value:1, extraAccept:[]}); renderForgeBody(); return; }
      if(a==='delLine'){ if(pm.lines.length<=2){ toast('每首诗至少2句'); return; } pm.lines.splice(+b.dataset.li,1); renderForgeBody(); return; }
      if(a==='delPoem'){ if(pc.poems.length<=2){ toast('每位诗人至少保留2首'); return; } pc.poems.splice(pi,1); renderForgeBody(); return; }
      if(a==='addOp'){ const kind=b.dataset.kind;
        if(kind==='full') pm.full.ops.push({type:'attack',value:1});
        else{ pm.full.resonanceOps=pm.full.resonanceOps||[]; pm.full.resonanceOps.push({type:'draw',value:1}); }
        renderForgeBody(); return; }
      if(a==='delOp'){ const kind=b.dataset.kind, oi=+b.dataset.oi;
        if(kind==='full') pm.full.ops.splice(oi,1); else (pm.full.resonanceOps||[]).splice(oi,1);
        renderForgeBody(); return; }
    };
  });
}
$('#forgeAddPoem').onclick=()=>{
  if(!forgeCfg) return;
  forgeCfg[forgePoet].poems.push({title:'新诗', tags:['思'],
    full:{name:'新绝技', ops:[{type:'attack',value:5}]},
    lines:[{verse:'第一句，',color:'金',type:'attack',value:2,extraAccept:[]},
           {verse:'第二句。',color:'木',type:'draw',value:1,extraAccept:[]},
           {verse:'第三句，',color:'水',type:'defense',value:2,extraAccept:[]},
           {verse:'第四句。',color:'火',type:'attack',value:2,extraAccept:[]}]});
  renderForgeBody(); toast('已添加新诗（记得应用保存）');
};
$('#forgeApply').onclick=()=>{
  for(const poet of Object.keys(forgeCfg)){
    for(const pm of forgeCfg[poet].poems){
      if(!pm.title.trim()){ toast(poet+'有未命名的诗'); return; }
      if(pm.lines.length<2){ toast('《'+pm.title+'》至少2句'); return; }
    }
  }
  config=normalizeConfig(clone(forgeCfg)); saveConfig();
  toast('已应用保存 · 下一局生效');
};
$('#forgeExport').onclick=()=>{
  const data=JSON.stringify(forgeCfg||config,null,1);
  const blob=new Blob([data],{type:'application/json'});
  const url=URL.createObjectURL(blob);
  const a=document.createElement('a'); a.href=url; a.download='诗战3.0卡池.json'; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
  toast('已导出 JSON');
};
$('#forgeImport').onclick=()=>{
  const inp=document.createElement('input'); inp.type='file'; inp.accept='.json,application/json';
  inp.onchange=()=>{ const f=inp.files&&inp.files[0]; if(!f) return; const rd=new FileReader();
    rd.onload=()=>{ try{ const cfg=JSON.parse(rd.result); if(!cfg||typeof cfg!=='object') throw 0;
      forgeCfg=normalizeConfig(cfg); renderForge(); toast('已载入，点「应用保存」生效'); }catch(e){ toast('导入失败：JSON格式不正确'); } };
    rd.readAsText(f); };
  inp.click();
};
$('#forgeReset').onclick=()=>{ if(confirm('恢复默认卡池？你的全部修改将丢失。')){ forgeCfg=clone(DEFAULT_CONFIG); renderForge(); toast('已载入默认，点「应用保存」生效'); } };

/* ===== 音效 ===== */
const Sfx={
  on: localStorage.getItem('szySfx')!=='0',
  ctx:null,
  ens(){ if(!this.ctx){ try{ this.ctx=new (window.AudioContext||window.webkitAudioContext)(); }catch(e){} }
    if(this.ctx && this.ctx.state==='suspended') this.ctx.resume(); return this.ctx; },
  tone(freq, o={}){
    const {dur=.4,type='triangle',gain=.16,delay=0,slide=0}=o;
    const c=this.ens(); if(!c||!this.on) return;
    const t=c.currentTime+delay;
    const osc=c.createOscillator(), g=c.createGain();
    osc.type=type; osc.frequency.setValueAtTime(freq,t);
    if(slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30,freq+slide), t+dur);
    g.gain.setValueAtTime(0,t); g.gain.linearRampToValueAtTime(gain,t+.012); g.gain.exponentialRampToValueAtTime(.0001,t+dur);
    osc.connect(g).connect(c.destination); osc.start(t); osc.stop(t+dur+.05);
  },
  noise(o={}){
    const {dur=.2,gain=.1,delay=0,freq=800}=o;
    const c=this.ens(); if(!c||!this.on) return;
    const t=c.currentTime+delay, len=Math.floor(c.sampleRate*dur);
    const buf=c.createBuffer(1,len,c.sampleRate), d=buf.getChannelData(0);
    for(let i=0;i<len;i++) d[i]=(Math.random()*2-1)*(1-i/len);
    const s=c.createBufferSource(); s.buffer=buf;
    const f=c.createBiquadFilter(); f.type='bandpass'; f.frequency.value=freq;
    const g=c.createGain(); g.gain.setValueAtTime(gain,t); g.gain.exponentialRampToValueAtTime(.0001,t+dur);
    s.connect(f); f.connect(g); g.connect(c.destination); s.start(t);
  },
  WU:{金:293.66, 木:329.63, 水:440.0, 火:392.0, 土:261.63},
  pluck(color){ const f=this.WU[color]||330; this.tone(f,{dur:.5,gain:.18}); this.tone(f*2,{dur:.26,type:'sine',gain:.05}); },
  unpick(){ this.tone(210,{dur:.13,gain:.07}); },
  play(n){ for(let i=0;i<Math.min(n,5);i++) this.tone(262*Math.pow(1.1225,i*2),{dur:.4,gain:.13,delay:i*.08}); this.noise({dur:.2,gain:.06,freq:1400}); },
  hit(){ this.tone(88,{dur:.32,type:'sine',gain:.3,slide:-42}); this.noise({dur:.22,gain:.18,freq:280}); },
  armor(){ this.tone(660,{dur:.5,type:'sine',gain:.1}); this.tone(990,{dur:.4,type:'sine',gain:.05,delay:.04}); },
  draw(){ this.noise({dur:.13,gain:.08,freq:2100}); },
  mend(){ this.tone(392,{dur:.5,type:'sine',gain:.1}); this.tone(523,{dur:.5,type:'sine',gain:.08,delay:.1}); },
  seek(){ this.tone(587,{dur:.3,type:'triangle',gain:.1}); this.tone(880,{dur:.3,type:'sine',gain:.06,delay:.08}); },
  burst(){ [262,330,392,523,660].forEach((f,i)=>this.tone(f,{dur:.62,gain:.15,delay:i*.07})); this.tone(65,{dur:1.2,type:'sine',gain:.3,delay:.12}); this.noise({dur:.7,gain:.13,freq:620,delay:.06}); },
  reso(){ [440,554,659,880].forEach((f,i)=>this.tone(f,{dur:.8,type:'sine',gain:.11,delay:i*.1})); },
  win(){ [523,659,784,1047].forEach((f,i)=>this.tone(f,{dur:.95,gain:.14,delay:i*.14})); },
  lose(){ this.tone(150,{dur:1.4,type:'sine',gain:.24,slide:-72}); this.tone(101,{dur:1.6,type:'sine',gain:.16,delay:.16,slide:-40}); },
};

/* ===== 特效 ===== */
function sideOf(obj){ return (state && obj===state.enemy) ? 'enemy' : 'player'; }
function fxAnchor(obj){ return sideOf(obj)==='enemy' ? $('#enemyStats') : $('#playerStats'); }
function floatFX(obj,text,cls){
  const el=fxAnchor(obj); if(!el) return;
  const r=el.getBoundingClientRect();
  if(!r.width) return;
  const n=document.createElement('div');
  n.className='floatFX '+(cls||'');
  n.textContent=text;
  n.style.left=(r.left + r.width/2 + (Math.random()*80-40))+'px';
  n.style.top=(r.top + r.height/2 - 6)+'px';
  document.body.appendChild(n);
  setTimeout(()=>n.remove(),1200);
  if((cls||'').includes('def')) Sfx.armor();
  if((cls||'').includes('draw')) Sfx.draw();
  if((cls||'').includes('mend')) Sfx.mend();
  if((cls||'').includes('seek')) Sfx.seek();
}
function flashHit(obj){
  const el=fxAnchor(obj);
  if(el){ el.classList.remove('hitFlash'); void el.offsetWidth; el.classList.add('hitFlash'); }
  const b=$('#arena'); if(b){ b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake'); }
  const sf=$('#screenFlash'); if(sf){ sf.classList.remove('on'); void sf.offsetWidth; sf.classList.add('on'); }
  Sfx.hit();
}
function burstFX(obj){
  const el=fxAnchor(obj); if(!el) return;
  const r=el.getBoundingClientRect();
  if(!r.width) return;
  const cx=r.left+r.width/2, cy=r.top+r.height/2;
  const b=document.createElement('div'); b.className='burstFX';
  b.style.left=cx+'px'; b.style.top=cy+'px';
  document.body.appendChild(b); setTimeout(()=>b.remove(),720);
  for(let i=0;i<14;i++){
    const s=document.createElement('div'); s.className='sparkFX';
    s.style.left=cx+'px'; s.style.top=cy+'px';
    document.body.appendChild(s);
    const ang=Math.random()*Math.PI*2, dist=70+Math.random()*130;
    s.animate([
      {transform:'translate(0,0) scale(1)', opacity:1},
      {transform:`translate(${Math.cos(ang)*dist}px,${Math.sin(ang)*dist}px) scale(.2)`, opacity:0}
    ],{duration:600+Math.random()*350, easing:'cubic-bezier(.1,.7,.3,1)'});
    setTimeout(()=>s.remove(),980);
  }
  Sfx.burst();
}
function resoFX(obj, text){
  const el=fxAnchor(obj); if(!el) return;
  const r=el.getBoundingClientRect();
  const n=document.createElement('div');
  n.className='resoFX'; n.textContent=text;
  n.style.left=(innerWidth/2)+'px'; n.style.top=(r.top + r.height/2)+'px';
  document.body.appendChild(n);
  setTimeout(()=>n.remove(),1550);
  Sfx.reso();
}
/* —— 4.0 逐效果特效 —— */
function anchorRect(obj){ const el=fxAnchor(obj); if(!el) return null; const r=el.getBoundingClientRect(); return r.width?r:null; }
function pasFX(obj, name){
  const r=anchorRect(obj); if(!r) return;
  const s=document.createElement('div'); s.className='pasFXBanner';
  s.innerHTML=`✦ ${name}`;
  s.style.left=(r.left+r.width/2)+'px'; s.style.top=(r.top+2)+'px';
  document.body.appendChild(s);
  setTimeout(()=>s.remove(),1050);
}
function shredFX(obj){
  const r=anchorRect(obj); if(!r) return;
  const cx=r.left+r.width/2, cy=r.top+r.height/2;
  const s=document.createElement('div'); s.className='shredFX'; s.textContent='⛨';
  s.style.left=cx+'px'; s.style.top=cy+'px';
  document.body.appendChild(s);
  setTimeout(()=>s.remove(),620);
  for(let i=0;i<7;i++){
    const p=document.createElement('div'); p.className='sparkFX'; p.style.background='#9fc8e8';
    p.style.left=cx+'px'; p.style.top=cy+'px';
    document.body.appendChild(p);
    const ang=Math.random()*Math.PI*2, d2=26+Math.random()*46;
    p.animate([{transform:'translate(0,0) rotate(0)',opacity:1},{transform:`translate(${Math.cos(ang)*d2}px,${Math.sin(ang)*d2+18}px) rotate(120deg)`,opacity:0}],{duration:520,easing:'ease-out'});
    setTimeout(()=>p.remove(),540);
  }
}
function slashFX(obj,big){
  const r=anchorRect(obj); if(!r) return;
  const cx=r.left+r.width/2, cy=r.top+r.height/2;
  for(let i=0;i<(big?2:1);i++){
    const s=document.createElement('div'); s.className='slashFX'+(big?' big':'');
    s.style.left=cx+'px'; s.style.top=cy+'px';
    s.style.setProperty('--ang',(-52+Math.random()*30+(i?66:0))+'deg');
    document.body.appendChild(s);
    setTimeout(()=>s.remove(),480);
  }
}
function shieldFX(obj){
  const r=anchorRect(obj); if(!r) return;
  const s=document.createElement('div'); s.className='shieldFX';
  s.innerHTML='<u></u><b>⛨</b>';
  s.style.left=(r.left+r.width/2)+'px'; s.style.top=(r.top+r.height/2)+'px';
  document.body.appendChild(s);
  setTimeout(()=>s.remove(),820);
}
function drawFX(obj,n){
  const r=anchorRect(obj); if(!r||!n) return;
  const toHand = sideOf(obj)==='player' ? $('#hand') : null;
  const tr = toHand ? toHand.getBoundingClientRect() : null;
  for(let i=0;i<Math.min(n,4);i++){
    const g=document.createElement('div'); g.className='ghostCard';
    const x0=r.left+r.width*0.2, y0=r.top+r.height/2;
    g.style.left=x0+'px'; g.style.top=y0+'px';
    document.body.appendChild(g);
    const x1=tr&&tr.width? tr.left+tr.width*(0.3+Math.random()*0.4) : x0+60+Math.random()*40;
    const y1=tr&&tr.width? tr.top+30 : y0+40;
    g.animate([
      {transform:'translate(-50%,-50%) rotate(-8deg) scale(.5)', opacity:0},
      {transform:'translate(-50%,-50%) rotate(0deg) scale(1)', opacity:1, offset:.3},
      {transform:`translate(${x1-x0-20}px,${y1-y0}px) rotate(10deg) scale(.7)`, opacity:0}
    ],{duration:620+i*90, delay:i*70, easing:'cubic-bezier(.3,.7,.3,1)'});
    setTimeout(()=>g.remove(), 900+i*160);
  }
}
function pierceFX(obj){
  const r=anchorRect(obj); if(!r) return;
  const cx=r.left+r.width/2, cy=r.top+r.height/2;
  const s=document.createElement('div'); s.className='pierceFX';
  s.innerHTML='<svg viewBox="0 0 60 120" width="60" height="120"><path d="M34,2 L20,52 L32,50 L14,118 L44,44 L30,48 L48,2 Z" fill="#ffd873" stroke="#ff9d3c" stroke-width="2"/></svg>';
  s.style.left=cx+'px'; s.style.top=(cy-30)+'px';
  document.body.appendChild(s);
  setTimeout(()=>s.remove(),560);
  for(let i=0;i<6;i++){
    const p=document.createElement('div'); p.className='sparkFX'; p.style.background='#ffb066';
    p.style.left=cx+'px'; p.style.top=(cy+16)+'px';
    document.body.appendChild(p);
    const ang=Math.PI*(1.15+Math.random()*0.7), d2=30+Math.random()*50;
    p.animate([{transform:'translate(0,0)',opacity:1},{transform:`translate(${Math.cos(ang)*d2}px,${-Math.abs(Math.sin(ang))*d2}px)`,opacity:0}],{duration:480,easing:'ease-out'});
    setTimeout(()=>p.remove(),500);
  }
}
function mendFX(obj,n){
  const r=anchorRect(obj); if(!r) return;
  for(let i=0;i<Math.min(Math.max(n,1),4);i++){
    const g=document.createElement('div'); g.className='mendGlyph'; g.textContent='卷';
    g.style.left=(r.left+r.width*(0.25+Math.random()*0.5))+'px';
    g.style.top=(r.top+r.height)+'px';
    document.body.appendChild(g);
    g.animate([
      {transform:'translate(-50%,0) rotate(-6deg)', opacity:0},
      {transform:'translate(-50%,-30px) rotate(0deg)', opacity:1, offset:.35},
      {transform:'translate(-50%,-72px) rotate(6deg)', opacity:0}
    ],{duration:900, delay:i*140, easing:'ease-out'});
    setTimeout(()=>g.remove(),1100+i*140);
  }
}
function seekFX(obj){
  if(sideOf(obj)!=='player') { const r=anchorRect(obj); if(!r) return;
    const s=document.createElement('div'); s.className='seekBeam'; s.style.left=r.left+'px'; s.style.top=r.top+'px';
    s.style.width=r.width+'px'; s.style.height=r.height+'px';
    document.body.appendChild(s); setTimeout(()=>s.remove(),700); return; }
  const hand=$('#hand'); if(!hand) return;
  const hr=hand.getBoundingClientRect(); if(!hr.width) return;
  const s=document.createElement('div'); s.className='seekBeam';
  s.style.left=hr.left+'px'; s.style.top=hr.top+'px';
  s.style.width=hr.width+'px'; s.style.height=hr.height+'px';
  document.body.appendChild(s);
  setTimeout(()=>s.remove(),700);
}
function chainFX(obj,len){
  const r=anchorRect(obj); if(!r) return;
  const s=document.createElement('div'); s.className='chainFXBanner';
  s.innerHTML=`连携<b>×${len}</b>`;
  s.style.left=(r.left+r.width/2)+'px'; s.style.top=(r.top-8)+'px';
  document.body.appendChild(s);
  setTimeout(()=>s.remove(),950);
  for(let i=0;i<Math.min(len,6);i++){
    const l2=document.createElement('div'); l2.className='speedLine';
    l2.style.left=(r.left-40)+'px'; l2.style.top=(r.top+r.height*(0.2+0.6*Math.random()))+'px';
    document.body.appendChild(l2);
    l2.animate([{transform:'translateX(0) scaleX(.3)',opacity:0},{transform:`translateX(${r.width*0.5}px) scaleX(1)`,opacity:1,offset:.4},{transform:`translateX(${r.width+70}px) scaleX(.4)`,opacity:0}],{duration:420+i*60,delay:i*50,easing:'ease-in'});
    setTimeout(()=>l2.remove(),600+i*110);
  }
}

/* —— 4.0 字段悬停说明 —— */
const KW_DB={
  attack:  {ico:'⚔', c:'#ffb3a4', t:'攻击 N', d:'对敌方造成 N 点伤害：先扣对方护甲，余下扣除生命。', x:'护甲挡掉的部分不伤生命。'},
  defense: {ico:'⛨', c:'#a8cdff', t:'护甲 N', d:'为自己叠加 N 点护甲（上限15）。受攻击时护甲优先抵挡，不随回合消失。', x:'「破军」无视护甲，「裂甲」直接击碎。'},
  draw:    {ico:'✎', c:'#ffd873', t:'抽 N', d:'从自己牌库顶抽 N 张入手；牌库空时回收墓地。', x:'用手牌选择换取更长的接句。'},
  pierce:  {ico:'⚡', c:'#ffb066', t:'破军 N', d:'无视护甲，直接扣除对方 N 点生命。', x:'专克高护甲守御流。'},
  mend:    {ico:'♻', c:'#8fe3b0', t:'归卷 N', d:'恢复自己 N 点生命，不超过24点。', x:'用于维持生命线。'},
  seek:    {ico:'☌', c:'#c9a6ff', t:'寻句 N', d:'从牌库检索本诗的 N 张其他诗句加入手牌。', x:'凑「整诗爆发」的神器。'},
  chainatk:{ico:'❋', c:'#ff8fb3', t:'势 N', d:'造成伤害 = 本次连携张数 × N。', x:'四张链打出即 4×N，链越长越痛。'},
  shred:   {ico:'⛏', c:'#9fc8e8', t:'裂甲 N', d:'击碎对方 N 点护甲（只碎甲，不伤牌库）。', x:'专拆护甲高墙，配合攻击最疼。'},
  chaincap:{ico:'✋', c:'#ffd873', t:'连携上限', d:'一次最多同时打出 4 张牌（整诗恰好4句）。', x:'超过4张无法出牌。'},
  light:   {ico:'⚡', c:'#c9f0dd', t:'轻装锐气', d:'携诗少于4首时，每少一首开局获得4点护甲。', x:'少带的命换成先手护势——轻舟快马，先声夺人。'},
  handcap: {ico:'✋', c:'#ffd873', t:'手牌上限', d:'手牌达到上限（默认7张）后，抽牌与寻句不再入手，牌留在牌库。', x:'别囤牌，抽了要用。'},
  pas_李白:  {ico:'✦', c:'#ffb3a4', t:'诗人绝艺 · 酒剑豪情', d:'李白打出满4张的连携时，追加攻击2。', x:'凑满四张链就是赚。'},
  pas_杜甫:  {ico:'✦', c:'#a8cdff', t:'诗人绝艺 · 沉郁顿挫', d:'杜甫的每次护甲效果额外+1。', x:'积甲如城，愈战愈厚。'},
  pas_王维:  {ico:'✦', c:'#9fc0a8', t:'诗人绝艺 · 辋川心印', d:'王维的整诗绝技每项效果+1。', x:'整诗爆发是他的胜负手。'},
  pas_白居易:{ico:'✦', c:'#ffd873', t:'诗人绝艺 · 歌行流转', d:'白居易打出含≥2首不同诗的连携时，抽1张。', x:'跨诗编链，越叙越长。'},
  pas_贾岛:  {ico:'✦', c:'#c9a6ff', t:'诗人绝艺 · 苦吟推敲', d:'贾岛的每次寻句额外+1张。', x:'两句三年得，句句寻得回。'},
  pas_高适:  {ico:'✦', c:'#ffb066', t:'诗人绝艺 · 边塞铁马', d:'高适打出含攻击或势的连携（≥2张）后，追加破军2。', x:'铁蹄踏库，无视护甲。'},
  full:    {ico:'❖', c:'#ffd873', t:'整诗绝技', d:'同一首诗的4句凑齐一次打出时触发：4句基础效果照常结算，再额外结算绝技。每首诗的绝技一局只触发一次。', x:'用「寻句」加速凑齐。'},
  reso:    {ico:'✦', c:'#9fe0b0', t:'意境共鸣', d:'整诗爆发时，若本局已完整打出过带相同意境标签的其他诗，则追加共鸣效果。', x:'构筑时同标签≥2首才可能触发。'},
  wuxing:  {ico:'◉', c:'#f4d089', t:'五行 · 自身色', d:'此牌的五行属性。上一张牌的「可接」包含此色，即可连在其后一起打出。', x:'金白 木青 水蓝 火赤 土黄。'},
  accept:  {ico:'◎', c:'#9fe0b0', t:'可接色', d:'此牌后面能连接的五行颜色。链可以跨诗、无长度上限。', x:'「止」表示后面接不了牌。'},
  life:    {ico:'♥', c:'#ff8b7d', t:'独立生命', d:'双方各有24点生命；普通攻击先扣护甲再扣生命，生命归零即败。', x:'牌库不再承担生命值。'},
  armor:   {ico:'⛨', c:'#a8cdff', t:'护甲', d:'受攻击时优先抵挡的护盾，可以叠加，不随回合消失，上限15点。', x:'「破军」无视护甲，「裂甲」直接击碎。'},
  grave:   {ico:'⌂', c:'#d7c79b', t:'墓地', d:'打出的牌与被削的牌都进墓地。', x:'「归卷」可从墓地捞回牌库底。'},
};
(function initKwTip(){
  if(typeof document==='undefined'||!document.body||!document.addEventListener) return;
  let tip=null, cur=null;
  function ensure(){ if(!tip){ tip=document.createElement('div'); tip.id='kwTip'; document.body.appendChild(tip); } return tip; }
  function show(el){
    const id=el.dataset.kw, db=KW_DB[id]; if(!db) return;
    cur=el;
    const t2=ensure();
    t2.innerHTML=`<div class="kwHead" style="color:${db.c}"><i>${db.ico}</i>${db.t}</div><div class="kwBody">${db.d}</div><div class="kwX">${db.x}</div>`;
    t2.classList.add('show');
    const r=el.getBoundingClientRect(), tw=t2.offsetWidth, th=t2.offsetHeight;
    let x=r.left+r.width/2-tw/2, y=r.top-th-10;
    if(y<8) y=r.bottom+10;
    x=Math.max(8,Math.min(innerWidth-tw-8,x));
    t2.style.left=x+'px'; t2.style.top=y+'px';
  }
  function hide(){ cur=null; if(tip) tip.classList.remove('show'); }
  window.__kwTipHide=hide;   // render 重绘后清除残留提示
  document.addEventListener('mouseover',e=>{
    const el=e.target.closest ? e.target.closest('[data-kw]') : null;
    if(el){ if(el!==cur) show(el); }
    else if(cur) hide();
  });
  document.addEventListener('scroll',hide,true);
})();
function flyFX(els, targetEl, cb){
  if(!els.length || !targetEl){ cb(); return; }
  const tr=targetEl.getBoundingClientRect();
  els.forEach((el,i)=>{
    const r=el.getBoundingClientRect();
    const ghost=el.cloneNode(true);
    ghost.classList.add('flyCard');
    ghost.style.left=r.left+'px'; ghost.style.top=r.top+'px';
    ghost.style.width=r.width+'px'; ghost.style.height=r.height+'px'; ghost.style.margin='0';
    document.body.appendChild(ghost);
    el.style.opacity='0.15';
    requestAnimationFrame(()=>{
      ghost.style.left=(tr.left + 30 + i*40)+'px';
      ghost.style.top=(tr.top + tr.height/2 - r.height*0.35)+'px';
      ghost.style.transform='scale(.72) rotate('+(Math.random()*8-4)+'deg)';
      ghost.style.opacity='.9';
    });
    setTimeout(()=>ghost.remove(), 470);
  });
  setTimeout(cb, 340);
}
const _cineQueue=[]; let _cineBusy=false;
function poemCinematic(cards, skillName, actor, resoTag){
  _cineQueue.push({cards:[...cards], skillName, actorName:(actor&&actor.name)||'', resoTag});
  runCine();
  /* 联机：房主把整诗过场同步给访客（表现层消息，不涉及规则） */
  if(NET.on && NET.host){
    NET.send({type:'fx', cine:{
      cards: cards.map(c=>({poem:c.poem, poet:c.poet, verse:c.verse, lineNo:c.lineNo})),
      skillName, resoTag,
      actorSide: (state && actor===state.player) ? 'host' : 'guest'
    }});
  }
}
function runCine(){
  if(_cineBusy || !_cineQueue.length) return;
  _cineBusy=true;
  const {cards, skillName, actorName, resoTag}=_cineQueue.shift();
  const o=$('#cineOverlay');
  const c0=cards[0]||{};
  $('#cineArt').style.backgroundImage=`url('${artFor(c0.poet,c0.poem)}')`;
  $('#cineTitle').textContent=`《${c0.poem||''}》· ${c0.poet||''}`;
  $('#cineVerses').innerHTML=sortedPoem(cards).map((c,i)=>`<span style="animation-delay:${.12+i*.14}s">${c.verse}</span>`).join('');
  $('#cineSkill').textContent=skillName||'整诗爆发';
  $('#cineSkill').style.animationDelay='.75s';
  const rs=$('#cineReso');
  if(resoTag){ rs.style.display='block'; rs.textContent='✦ 共鸣 · '+resoTag+' ✦'; rs.style.animationDelay='1.05s'; }
  else rs.style.display='none';
  $('#cineActor').textContent=`${actorName} · 整诗爆发`;
  o.classList.add('show');
  const close=()=>{ o.classList.remove('show'); o.onclick=null; _cineBusy=false; setTimeout(runCine,150); };
  o.onclick=close;
  setTimeout(close, 2400);
}
function showEndOverlay(){
  const o=$('#endOverlay'); if(!o) return;
  o.classList.remove('win','lose','draw');
  o.classList.add(state.outcome||'draw');
  $('#endSeal').textContent = state.outcome==='win'?'勝':state.outcome==='lose'?'負':'和';
  $('#endTitle').textContent = state.outcome==='win'?'胜 利':state.outcome==='lose'?'败 北':'平 局';
  $('#endSub').textContent = state.result||'';
  o.classList.add('show');
  if(state.outcome==='win') Sfx.win(); else if(state.outcome==='lose') Sfx.lose();
}
function hideEndOverlay(){ const o=$('#endOverlay'); if(o) o.classList.remove('show'); }
$('#endRestart').onclick=()=>{ hideEndOverlay(); if(NET.on&&NET.host&&NET.foeBuild){ startOnlineGame(); } else if(!NET.on){ Pages.show('deck'); } };
$('#endClose').onclick=hideEndOverlay;
function toast(msg){ const t=$('#toast'); t.textContent=msg; t.classList.add('show'); clearTimeout(toast._t); toast._t=setTimeout(()=>t.classList.remove('show'),1900); }

/* ===== 氛围粒子 ===== */
(function ambient(){
  const cv=$('#fxCanvas'); if(!cv) return;
  const ctx=cv.getContext('2d');
  let W,H; const P=[];
  function sz(){ W=cv.width=innerWidth; H=cv.height=innerHeight; }
  sz(); addEventListener('resize',sz);
  for(let i=0;i<26;i++){
    P.push({x:Math.random()*innerWidth, y:Math.random()*innerHeight,
      r:1+Math.random()*2.6, vx:.12+Math.random()*.3, vy:.18+Math.random()*.45,
      a:.06+Math.random()*.2, ph:Math.random()*Math.PI*2, gold:Math.random()<.55});
  }
  (function tick(){
    requestAnimationFrame(tick);
    if(document.hidden) return;
    ctx.clearRect(0,0,W,H);
    for(const p of P){
      p.ph+=.008; p.x+=p.vx+Math.sin(p.ph)*.25; p.y+=p.vy;
      if(p.y>H+10||p.x>W+10){ p.x=Math.random()*W*.6-30; p.y=-8; }
      ctx.globalAlpha=p.a*(0.75+0.25*Math.sin(p.ph*3));
      ctx.beginPath();
      if(p.gold){ ctx.fillStyle='#f4d089'; ctx.arc(p.x,p.y,p.r*.8,0,7); }
      else{ ctx.fillStyle='#d8a0a8'; ctx.ellipse(p.x,p.y,p.r*1.4,p.r*.7,p.ph,0,7); }
      ctx.fill();
    }
    ctx.globalAlpha=1;
  })();
})();

/* ===== 手牌滚动 / 对战按钮 ===== */
function scrollHand(dir){ const hand=$('#hand'); if(hand) hand.scrollBy({left:dir*320, behavior:'smooth'}); }
$('#handLeft').onclick=()=>scrollHand(-1);
$('#handRight').onclick=()=>scrollHand(1);
window.__handSortOn = localStorage.getItem('szy4理牌')==='1';
(function(){ const b=$('#handSort'); if(b) b.classList.toggle('secondary', !window.__handSortOn); })();
$('#handSort').onclick=()=>{
  window.__handSortOn=!window.__handSortOn;
  try{ localStorage.setItem('szy4理牌', window.__handSortOn?'1':'0'); }catch(e){}
  const b=$('#handSort'); if(b) b.classList.toggle('secondary', !window.__handSortOn);
  Sfx.draw(); if(state) render();
};
$('#hand').addEventListener('wheel',(e)=>{ if(Math.abs(e.deltaY)>Math.abs(e.deltaX)){ e.preventDefault(); $('#hand').scrollLeft+=e.deltaY; } },{passive:false});
$('#playBtn').onclick=playerPlay;
$('#endBtn').onclick=passTurn;

/* ===== 音效开关（导航区） ===== */
(function(){
  const b=document.createElement('button');
  b.className='navBtn'; b.id='sfxBtn'; b.textContent=Sfx.on?'♪':'♪̸';
  b.title='音效开关';
  b.onclick=()=>{ Sfx.on=!Sfx.on; localStorage.setItem('szySfx',Sfx.on?'1':'0'); b.textContent=Sfx.on?'♪':'♪̸'; if(Sfx.on)Sfx.pluck('金'); };
  $('#nav').insertBefore(b, $('#netBadge'));
})();

/* ===== 初始化 ===== */
renderHome();
Pages.show('home');
