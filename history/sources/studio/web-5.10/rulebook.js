/* 诗牌5.10内置完整规则书。独立于对局逻辑，可作为浮层或内嵌页面挂载。 */
(function poem510RulebookUmd(root, factory) {
  "use strict";
  const api = factory(root);
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.POEM510_RULEBOOK = api;
}(typeof window !== "undefined" ? window : globalThis, function poem510RulebookFactory(root) {
  "use strict";

  const CONSTANTS = {
    maxHeart: 12,
    maxGuard: 3,
    initialElegance: 1,
    maxElegance: 2,
    initialHand: 5,
    drawPerTurn: 1,
    handCap: 7,
    chainCap: 3,
    completeCap: 4,
    autoChapterAt: 3,
    roundCap: 6,
    responsePerTurn: 1,
    talentPoints: 3,
    talentCap: 2,
  };

  const COUNTERS = { 金: "木", 木: "土", 土: "水", 水: "火", 火: "金" };
  const VICTORY_ORDER = ["heart", "fullCount", "elegance", "draw"];

  const EFFECT_FAMILIES = {
    edge: {
      label: "锋芒", mark: "锋", originalTypes: ["attack", "pierce", "chainatk", "shred", "edge"],
      sentence: "削减对手文心；伤害先由风骨抵挡。第1–3句为1，第4句为2。",
      completeValue: 2,
    },
    guard: {
      label: "风骨", mark: "守", originalTypes: ["defense", "shield", "guard"],
      sentence: "获得风骨，不能超过3。第1–3句为1，第4句为2。",
      completeValue: 2,
    },
    inspire: {
      label: "采思", mark: "采", originalTypes: ["draw", "seek", "inspire"],
      sentence: "从诗囊补牌，受7张手牌上限限制。第1–3句为1，第4句为2。",
      completeValue: 1,
    },
    heal: {
      label: "养气", mark: "养", originalTypes: ["mend", "healing", "heal"],
      sentence: "恢复文心，不能超过12。第1–3句为1，第4句为2。",
      completeValue: 2,
    },
  };

  const STYLE_RULES = {
    attack: { name: "锋形", desc: "每巡首次锋句伤害+1。", rule: "每巡第一次结算锋芒句效时，伤害+1。" },
    guard: { name: "守形", desc: "开局获得1风骨。", rule: "开局额外获得1风骨，仍受3点上限限制。" },
    response: { name: "和形", desc: "每局第一次成功和句后额外摸1张。", rule: "本局第一次成功和句后，额外摸1张。" },
  };

  const PROFILE_LIST = [
    {
      poet: "李白", role: "长吟夺势 · 爆发",
      passive: { name: "酒剑豪情", desc: "每回合连至3句，获得1雅兴并追加1点锋芒。" },
      ruling: "自己的连携未被驳且实际结算至少3句时触发；雅兴最多2，额外1点伤害照常先由风骨抵挡。",
      forms: [
        { name: "青莲剑侠", style: "attack", flavor: "首个锋句更凌厉" },
        { name: "翰林谪仙", style: "response", flavor: "唱和更善补牌" },
        { name: "捉月狂客", style: "guard", flavor: "开局风骨更稳" },
      ],
    },
    {
      poet: "杜甫", role: "风骨叠守 · 反击",
      passive: { name: "广厦沉吟", desc: "开局风骨+1；每回合首次守额外+1并养气1。" },
      ruling: "诗人加成、守形与持正共同计算开局风骨但总计不超过3。每个行动回合中第一次结算守句时，守值+1并恢复1文心。和句发生在对手回合，也可触发该回合的首次守。",
      forms: [
        { name: "裘马少年", style: "attack", flavor: "以锋芒先声夺人" },
        { name: "困守长安", style: "guard", flavor: "开局建立风骨" },
        { name: "草堂诗圣", style: "response", flavor: "唱和积蓄诗思" },
      ],
    },
    {
      poet: "王维", role: "换韵控场 · 容错",
      passive: { name: "行到水穷", desc: "每局一次无牌可承时免弃，自由起句并获得1风骨。" },
      ruling: "在自己的回合开始检查承接合法性；首次没有合法承牌时自动发动，不弃牌，直接进入自由起句并获得1风骨。",
      forms: [
        { name: "少年游侠", style: "attack", flavor: "锋句先发" },
        { name: "辋川居士", style: "guard", flavor: "风骨护心" },
        { name: "诗佛", style: "response", flavor: "唱和得灵犀" },
      ],
    },
    {
      poet: "白居易", role: "跨诗流转 · 资源",
      passive: { name: "歌行流转", desc: "跨诗连携后摸1张；本局首次跨诗再获得1风骨。" },
      ruling: "一组未被驳的连携中含至少两首不同诗即为跨诗；整组结算后摸1张，本局第一次如此结算时再得1风骨。",
      forms: [
        { name: "长安才子", style: "attack", flavor: "锋辞明快" },
        { name: "江州司马", style: "response", flavor: "听弦唱和" },
        { name: "香山居士", style: "guard", flavor: "守中有进" },
      ],
    },
    {
      poet: "贾岛", role: "精确联句 · 成章",
      passive: { name: "一字推敲", desc: "首次同诗相邻句追加2伤；否则连至3句追加2伤。" },
      ruling: "每个自己的行动回合至多触发一次：若连携内先出现同诗且句序相邻的一对，立刻追加2伤；若未出现而整组未被驳且结算至少3句，则收句时追加2伤。",
      forms: [
        { name: "十年磨剑", style: "attack", flavor: "首锋如刃" },
        { name: "推敲行者", style: "response", flavor: "和句觅字" },
        { name: "云房无本", style: "guard", flavor: "寂守风骨" },
      ],
    },
    {
      poet: "高适", role: "驳句抢攻 · 压制",
      passive: { name: "边塞铁马", desc: "每局前两次成功驳句，令对手额外失去2文心。" },
      ruling: "只在成功支付雅兴并完成驳句后计数；前两次各造成2点冲击，仍先由对手风骨抵挡。",
      forms: [
        { name: "蓟门从军", style: "attack", flavor: "锋势破阵" },
        { name: "梁宋浪游", style: "response", flavor: "对令如流" },
        { name: "渤海县侯", style: "guard", flavor: "持重守局" },
      ],
    },
    {
      poet: "苏轼", role: "唱和补牌 · 旷达",
      passive: { name: "一蓑烟雨", desc: "每巡首次和句获得1风骨；每局首次再摸1并养气1。" },
      ruling: "每巡自己的第一次成功和句获得1风骨；整局第一次成功和句还额外摸1张并恢复1文心。各项都受资源上限限制。",
      forms: [
        { name: "凤翔签判", style: "attack", flavor: "少年锐气" },
        { name: "东坡居士", style: "response", flavor: "唱和从容" },
        { name: "赤壁词宗", style: "guard", flavor: "江海风骨" },
      ],
    },
    {
      poet: "李清照", role: "护句留韵 · 后发",
      passive: { name: "雁字回时", desc: "每局首次被驳时摸1，获得1风骨、1雅兴并养气2。" },
      ruling: "自己的诗句本局第一次被成功驳回时触发。被驳的目标仍取消并结束连携，但立即摸1、得1风骨、得1雅兴并恢复至多2文心。",
      forms: [
        { name: "闺中词秀", style: "response", flavor: "灵犀唱和" },
        { name: "易安居士", style: "guard", flavor: "留韵自守" },
        { name: "南渡词宗", style: "attack", flavor: "哀而不伤" },
      ],
    },
  ];

  const KEYWORDS = [
    { id: "heart", term: "文心", aliases: ["生命", "Heart"], category: "资源", definition: "玩家的核心生命值，初始与上限均为12。降至0即触发即时败北。", ruling: "只有锋芒及明确写出的额外伤害会降低文心；风骨先抵挡伤害。诗囊耗尽不会直接失败。" },
    { id: "guard", term: "风骨", aliases: ["守", "Guard"], category: "资源", definition: "抵挡下一次或之后的冲击，最多保有3点。", ruling: "受到伤害时先逐点消耗风骨，再扣文心；溢出的获得量不保留。" },
    { id: "elegance", term: "雅兴", aliases: ["反制资源", "Elegance"], category: "资源", definition: "驳句的支付资源，初始1、上限2。", ruling: "每巡首次命中雅题、成功成章和部分诗人被动可获得；每次驳句支付1。命中雅题的驳牌可以在支付后重新获得1。" },
    { id: "deck", term: "诗囊", aliases: ["牌库", "Deck"], category: "区域", definition: "构筑完成后洗切的16张诗句牌。起手和摸牌从诗囊取得。", ruling: "诗囊耗尽不构成失败；本版本不会自动把弃牌洗回诗囊。" },
    { id: "hand", term: "手牌", aliases: ["Hand"], category: "区域", definition: "玩家当前可选择、连携或用于响应的诗句牌。", ruling: "上限7；常规摸牌、采思与和形补牌都受上限限制。" },
    { id: "discard", term: "弃牌", aliases: ["弃牌区", "Discard"], category: "区域", definition: "已用毕、被驳回或换韵弃置的牌所在区域。", ruling: "除寻句的回手规则外，弃牌不会在本局重新进入手牌或诗囊。" },
    { id: "table", term: "公共题句", aliases: ["公共诗脉", "桌面牌", "题句"], category: "牌桌", definition: "桌面中央最新成功落下的诗句，是下一位玩家第一句承接的起点。", ruling: "新的普通诗句结算后替换旧题句；驳牌会直接夺取题句位置。" },
    { id: "color", term: "诗印", aliases: ["属性", "五行", "自身色"], category: "卡面", definition: "每张诗句牌的金、木、水、火、土之一。用于承、和、驳三种交互。", ruling: "承看上一句的可接诗印；和看双方诗印相同；驳看响应牌是否克制目标诗印。" },
    { id: "accept", term: "可接诗印", aliases: ["接色", "accept"], category: "卡面", definition: "卡面右下角列出的后继诗印。下一张牌的自身诗印被包含时，才能承接。", ruling: "判断方向始终是“上一句.accept 包含 下一句.color”，不是比较两张牌的可接列表。" },
    { id: "connect", term: "承", aliases: ["承接", "Connect"], category: "行动", definition: "按公共题句或前一句的可接诗印，合法打出下一句。", ruling: "一组连携中的第一句承公共题句，之后每句承前一句；自由起句时第一句免检。" },
    { id: "free-start", term: "自由起句", aliases: ["Free Start"], category: "行动", definition: "第一句不受公共题句可接诗印限制，可选择任意手牌起句。", ruling: "开局桌面为空时自动获得；换韵后获得；王维发动行到水穷时获得。只豁免本次连携第一句。" },
    { id: "chain", term: "连携", aliases: ["连吟", "Chain"], category: "行动", definition: "同一行动回合中按顺序一次提交多张能够互相承接的诗句。", ruling: "可以只出1句；普通连携最多3句。唯一的第4格例外是同诗第1至第4句完整提交。" },
    { id: "momentum", term: "文势", aliases: ["两句文势", "Momentum"], category: "结算", definition: "一次连携至少成功结算2句且全程未被驳，收句时追加1点冲击。", ruling: "无论成功结算2、3还是4句，基础文势都只追加1次；被驳则整组不获得。" },
    { id: "resolve", term: "逐句结算", aliases: ["Resolve"], category: "结算", definition: "提交连携后，系统按选择顺序一次处理一张，而非同时处理整组。", ruling: "每句先给对手响应机会；未被驳才结算句效、雅题与相关被动，再成为公共题句。" },
    { id: "response-window", term: "响应窗口", aliases: ["Response Window"], category: "响应", definition: "对手每落下一句时，防守方可选择和、驳或不响应。", ruling: "防守方在对手整个行动回合中最多成功响应1次；选择不响应不会消耗机会，可留给后续句。" },
    { id: "harmony", term: "和", aliases: ["和句", "唱和", "Harmony"], category: "响应", definition: "用与目标句同诗印的手牌并声回应，不消耗雅兴。", ruling: "和牌先结算自己的句效与雅题，然后进入弃牌；目标句仍继续结算，连携不断，公共题句仍由主动方的目标句更新。" },
    { id: "refute", term: "驳", aliases: ["驳句", "截句", "Refute"], category: "响应", definition: "支付1雅兴，用克制目标五行的牌取消该句。", ruling: "目标句效取消、整组连携立即中断；尚未落下的牌退回主动方手牌，超过7张的部分进弃牌；驳牌不结算自身句效，但可命中雅题并成为新的公共题句。第4句不能被驳。" },
    { id: "counter", term: "五行相克", aliases: ["克制", "Counter"], category: "响应", definition: "金克木、木克土、土克水、水克火、火克金。", ruling: "判断“响应牌克目标牌”，例如目标为木时，需要金牌驳；相克只直接用于驳句，不会自动增加普通伤害。" },
    { id: "exchange", term: "换韵", aliases: ["弃牌换韵", "Exchange"], category: "行动", definition: "回合开始后，若手牌没有任何牌能承公共题句，弃1张牌并自由起句。", ruling: "换韵不扣文心，也不会额外摸牌；王维每局第一次可免弃并获得1风骨。" },
    { id: "topic", term: "雅题", aliases: ["Topic"], category: "巡", definition: "每巡公开的一个意境主题，从月、酒、剑等标签中随机产生。", ruling: "每位玩家每巡第一次打出或响应一张含该标签的牌，获得1雅兴；每方每巡最多领取一次，和牌和驳牌也能命中。" },
    { id: "tag", term: "意境标签", aliases: ["标签", "tags"], category: "卡面", definition: "一首诗共享的主题标记，例如月、酒、山、思、雨。", ruling: "用于判断是否命中本巡雅题；不是诗印，也不参与承、和、驳的颜色判断。" },
    { id: "round", term: "巡", aliases: ["Round"], category: "时间", definition: "双方各完成一个行动回合构成一巡，整局最多6巡。", ruling: "雅题与双方的雅题领取状态在新巡开始时刷新；锋形和苏轼的“每巡”效果也按巡刷新。" },
    { id: "turn", term: "行动回合", aliases: ["回合", "Turn"], category: "时间", definition: "一名玩家摸牌、选择并结算一组诗句的完整行动。", ruling: "杜甫的“每回合首次守”和防守方的一次响应机会按当前行动回合判断。" },
    { id: "opening-triplet", term: "三句引章", aliases: ["引章", "3+1", "Auto Chapter"], category: "成章", definition: "一次提交同一首诗严格第1、2、3句；三句都未被驳后，系统自动引出第4句。", ruling: "先查手牌，再查诗囊。第4句在弃牌或公共题句时引章失败；引出的牌不算摸牌且不受手牌上限影响。" },
    { id: "complete", term: "成章", aliases: ["完整诗", "Full Poem"], category: "成章", definition: "同一诗人的同一首诗按第1至第4句全部成功结算。", ruling: "可以从手牌直接提交完整四句，也可以三句引章。成功后记录1次成章、获得1雅兴并发动整诗绝技。" },
    { id: "auto-fourth", term: "引出的第四句", aliases: ["末句自来", "Auto Fourth"], category: "成章", definition: "三句引章成功后由手牌或诗囊自动加入结算队列的末句。", ruling: "正常结算2点句效并触发成章；不能被驳，但若防守方尚未用过响应机会，仍可用同色牌和句。" },
    { id: "full-effect", term: "整诗绝技", aliases: ["成章绝技", "full.ops"], category: "成章", definition: "完整四句结算后，按该诗保留的4.7整诗数据发动的额外奖励。", ruling: "从full.ops依次取前两个不重复的归一化效果，最多两项：锋2、守2、采1、养2；若没有有效项，则使用末句的效果族。" },
    { id: "edge", term: "锋芒", aliases: ["锋", "攻击", "edge"], category: "句效", definition: "对敌造成冲击，先破风骨再扣文心。", ruling: "第1–3句基础1，第4句基础2；旧攻击、破军、势、裂甲在5.10都归入锋芒。" },
    { id: "guard-effect", term: "守", aliases: ["获得风骨", "guard"], category: "句效", definition: "获得风骨。", ruling: "第1–3句基础1，第4句基础2；结算后总风骨不能超过3。" },
    { id: "inspire", term: "采思", aliases: ["采", "抽牌", "inspire"], category: "句效", definition: "从诗囊把牌补入手牌。", ruling: "第1–3句基础摸1，第4句基础摸2；不能超过7张手牌，也不能从空诗囊摸牌。" },
    { id: "heal", term: "养气", aliases: ["养", "治疗", "heal"], category: "句效", definition: "恢复文心。", ruling: "第1–3句基础恢复1，第4句基础恢复2；不能超过12文心。" },
    { id: "seek", term: "寻句", aliases: ["seek"], category: "特殊句效", definition: "5.10中归入采思，但保留旧牌池的定向检索特性。", ruling: "结算时优先从诗囊寻找同诗牌，再用普通摸牌补足；当这张寻句牌作为公共题句被下一句承接替换时，若手牌未满，它回到原持有者手中，否则进入弃牌。" },
    { id: "normalization", term: "旧词条归一", aliases: ["效果族", "Effect Family"], category: "句效", definition: "把4.7卡池的多种旧效果统一为5.10的锋、守、采、养四族。", ruling: "attack/pierce/chainatk/shred→锋；defense/shield→守；draw/seek→采；mend→养。除寻句外，旧词条不再保留原4.7额外行为。" },
    { id: "form", term: "形态", aliases: ["锋形", "守形", "和形", "Form"], category: "构筑", definition: "每位诗人三选一的局内修正。", ruling: "形态名称与外观随诗人不同，但规则统一为锋形、守形、和形三类。" },
    { id: "talent", term: "研习", aliases: ["加点", "Talent"], category: "构筑", definition: "构筑时在锐意、持正、灵犀三系分配的3点。", ruling: "必须恰好投入3点，任一系最多2点。次数型研习在整局内消耗，不会每巡刷新。" },
    { id: "sharp", term: "锐意", aliases: ["edge talent"], category: "研习", definition: "前N次结算锋句时，各使该次伤害+1。", ruling: "N等于投入点数；0点不触发，最多2次。" },
    { id: "steadfast", term: "持正", aliases: ["guard talent"], category: "研习", definition: "开局获得N点风骨。", ruling: "与守形、杜甫开局加成合计后仍不能超过3。" },
    { id: "insight", term: "灵犀", aliases: ["harmony talent"], category: "研习", definition: "前N次成功和句后，各额外摸1张。", ruling: "N等于投入点数；受诗囊余量与7张手牌上限限制。" },
    { id: "passive", term: "诗人被动", aliases: ["天赋", "Passive"], category: "构筑", definition: "每位诗人独有、自动生效的规则能力。", ruling: "被动与形态、研习独立叠加；若多项改变同一资源，最终仍受文心、风骨、雅兴、手牌上限限制。" },
    { id: "score", term: "封笔判定", aliases: ["六巡结算", "Score"], category: "胜负", definition: "第6巡双方回合都结束且无人文心归零时进行的逐级比较。", ruling: "先比剩余文心，再比成章数，最后比当前雅兴；不是把三项相加。三项全同才平局。" },
  ];

  const PROFILES = Object.fromEntries(PROFILE_LIST.map((profile) => [profile.poet, profile]));

  const VISIBLE_FIELDS = [
    ["诗人", "构筑、卡组与战斗HUD", "该牌所属的作者", "与诗名共同确定同一首完整诗；也决定诗人被动。"],
    ["自身诗印（自身色）", "卡面左上", "金／木／水／火／土之一", "用于和句同色、驳句相克，也供上一句的可接诗印检查。"],
    ["句序", "卡面右上", "01 / 04 至 04 / 04", "同诗严格1→2→3构成引章；严格1→2→3→4构成成章。"],
    ["诗名", "卡面上部", "该句所属诗篇", "跨诗判定、寻句检索和完整诗身份都使用诗名与诗人。"],
    ["诗句", "卡面中央", "本张牌的正文", "只作牌面识别，不额外改变数值。"],
    ["意境标签", "卡面下部", "通常显示前两个主题", "完整标签集合用于命中本巡雅题。"],
    ["句效", "卡面左下", "锋／守／采／养", "决定削减文心、获得风骨、摸牌或恢复文心。"],
    ["数值", "句效标记旁", "第1–3句为1，第4句为2", "表示本张牌的5.10基础句效值。"],
    ["可接诗印（可接色）", "卡面右下“接”", "允许跟在此句之后的颜色", "下一句自身诗印出现在这里，才算成功承接。"],
  ];

  const DATA_FIELDS = [
    ["id", "运行时卡牌唯一标识", "字符串", "防止同一实体牌被重复选择；每局重新生成。"],
    ["owner", "牌的所属方", "player / enemy", "决定题句离场时进入谁的弃牌或手牌。"],
    ["poet", "诗人名", "字符串", "与poem共同构成完整诗身份。"],
    ["poem", "诗名", "字符串", "用于跨诗、相邻句、寻句、引章和成章判断。"],
    ["poemIndex", "诗在诗人池中的序号", "整数", "数据定位字段，不直接改变战斗结算。"],
    ["lineNo / maxLine", "句序 / 总句数", "1–4 / 4", "第4句句效为2且不能被驳。"],
    ["verse", "诗句正文", "字符串", "用于卡面显示。"],
    ["color", "自身诗印", "金木水火土", "承、和、驳的核心比较字段。"],
    ["accept", "可接诗印", "字符串数组", "上一句accept包含下一句color时可承。由下一句颜色与extraAccept生成。"],
    ["type", "当前旧效果类型", "字符串", "通过effectMap归入锋、守、采、养。"],
    ["value", "源诗句的4.7效果数值", "数字", "制卡源字段，保留以便编辑；5.10运行时基础句效改由句序统一。"],
    ["originalType", "原始4.7效果类型", "字符串", "用于识别seek的定向检索与回手规则。"],
    ["originalValue", "原始4.7数值", "数字", "作为保留数据；5.10基础句效实际按句序统一为1或2。"],
    ["tags", "意境标签", "字符串数组", "判断雅题命中。"],
    ["full.name", "整诗绝技名称", "字符串", "成章演出与战斗记录使用。"],
    ["full.ops[]", "整诗效果操作", "对象数组", "依序提取前两个不重复效果族，并使用5.10固定奖励值。"],
    ["full.resonanceTag", "原整诗共鸣标签", "字符串", "作为4.7原始数据保留；5.10雅题判定实际读取cards.tags。"],
    ["extraAccept", "原诗句额外接色", "字符串数组", "仅存在于源数据；生成运行时卡牌时合并进accept。"],
  ];

  const STATE_FIELDS = [
    ["round", "当前巡数，1至6。"], ["active", "当前主动方。"], ["phase", "ready / drawing / select / exchange / response / resolving / between / over。"],
    ["freeStart", "本次第一句是否免除承接检查。"], ["table", "当前公共题句。"], ["selected", "玩家按顺序选择的手牌id。"],
    ["queue / current", "尚待结算的句队列 / 正在开放响应的句。"], ["responseUsed", "防守方在当前行动回合是否已经和或驳。"],
    ["topic / topicClaimed", "本巡雅题 / 双方本巡是否已领取雅题奖励。"], ["turnPlan.resolved", "本组已成功结算的诗句。"],
    ["turnPlan.interrupted", "本组是否被驳；为真时不结算文势及收句型被动。"], ["turnPlan.complete", "是否以完整四句为目标并最终成章。"],
    ["turnPlan.autoFourthEligible", "提交内容是否为同诗严格1–3句。"], ["heart / guard / elegance", "一方当前文心、风骨、雅兴。"],
    ["deck / hand / discard", "一方当前诗囊、手牌、弃牌。"], ["stats.full / stats.autoChapter", "成功成章次数 / 其中由三句引章完成的次数。"],
    ["over / winner / resultReason", "对局结束标记、胜者与结算说明。"],
  ];

  const BUILD_FIELDS = [
    ["form", "所选形态id。"], ["talents", "研习分配对象。"], ["edge", "锐意点数，0–2。"],
    ["guard", "持正点数，0–2。"], ["harmony", "灵犀点数，0–2。"], ["poems", "所选四首诗名。"],
  ];

  const BATTLE_FIELDS = [
    ["heart", "当前文心。"], ["elegance", "当前雅兴。"], ["hand", "手牌数组。"], ["deck", "诗囊数组。"],
    ["round", "当前巡数。"], ["topic", "本巡雅题。"], ["tableCard", "面向规则书与联机视图的公共题句字段；本地权威状态对应table。"],
    ["fullCount", "封笔比较使用的成章次数；本地统计对应stats.full。"],
  ];

  const ROOT_DATA_FIELDS = [
    ["version", "数据规则版本", "5.10", "生效：联机版本与规则书标识"],
    ["sourceVersion", "基础卡池来源版本", "4.7", "说明字段，不直接结算"],
    ["wuxing", "五行诗印列表", "[金, 木, 水, 火, 土]", "生效：制卡与展示"],
    ["colorHex", "五行视觉色值", "对象", "仅表现，不参与合法性"],
    ["allTags", "雅题候选池", "17个标签", "生效：每巡随机雅题"],
    ["fxMeta", "4.7旧效果显示元数据", "对象", "兼容字段：5.10战斗不直接读取"],
    ["effectMap", "旧type至四效果族映射", "对象", "生效：归一为锋守采养"],
    ["styleMeta", "锋形／守形／和形说明", "对象", "生效：构筑展示与形态规则"],
    ["profiles", "8位诗人的角色、被动与形态模板", "对象", "生效"],
    ["pools", "8位诗人的诗池与可选形态", "数组", "生效：构筑、制牌与AI"],
  ];

  const POEM_DATA_FIELDS = [
    ["title", "诗名", "字符串", "生效：完整诗身份与构筑选择"],
    ["tags", "全诗共享意境标签", "字符串数组", "生效：雅题命中"],
    ["cards", "四句源卡数据", "长度4数组", "生效：生成运行时诗句牌"],
    ["cards[].verse", "诗句正文", "字符串", "生效：卡面显示"],
    ["cards[].color", "自身诗印", "五行", "生效：承和驳"],
    ["cards[].type", "4.7原效果类型", "字符串", "生效：经effectMap归一"],
    ["cards[].value", "4.7原效果数值", "数字", "保留兼容：5.10句效数值改按句序"],
    ["cards[].extraAccept", "额外可接色", "可选数组", "生效：生成accept时合并"],
    ["full.name", "整诗绝技名称", "字符串", "生效：成章演出与记录"],
    ["full.ops", "4.7整诗效果操作", "对象数组", "生效：取前两种不重复归一效果"],
    ["full.resonanceTag", "4.7共鸣标签", "字符串", "保留兼容：5.10不独立生效；雅题读取tags"],
    ["full.resonanceOps", "4.7共鸣追加操作", "对象数组", "保留兼容：5.10不生效"],
  ];

  const POOL_PROFILE_FIELDS = [
    ["pool.poet", "诗人名", "字符串", "生效：构筑与卡牌owner身份"],
    ["pool.identity", "4.7诗人定位文案", "字符串", "保留兼容：5.10界面主要显示profile.role"],
    ["pool.heroes", "4.7三英雄形态", "数组", "保留兼容：5.10不生效，改用pool.forms"],
    ["heroes[].id / name / flavor", "旧英雄标识、名称与文案", "字符串", "保留兼容：5.10不生效"],
    ["heroes[].base.style", "旧英雄风格", "attack/guard/response", "保留兼容：5.10不直接读取"],
    ["pool.poems", "该诗人的诗篇", "数组", "生效：选择4首并生成16张"],
    ["pool.profile", "复制到诗池的5.10角色档案", "对象", "生效：HUD与被动说明"],
    ["pool.forms", "三种可选形态", "数组", "生效：构筑与开局"],
    ["profile.role", "5.10玩法定位", "字符串", "生效：界面说明"],
    ["profile.passive.name / desc / key", "被动名、原样说明、程序键", "字符串", "name/desc用于展示；实际分支按诗人名执行，key保留扩展"],
    ["profile.forms", "形态生成模板", "[名称, style, 风味]数组", "生效：game-data生成pool.forms"],
    ["form.id", "形态唯一标识", "字符串", "生效：存档与联机构筑校验"],
    ["form.name / style / flavor", "名称、类型与风味", "字符串", "生效"],
    ["form.effect", "对应styleMeta对象", "对象", "生效：构筑说明；实际规则按style执行"],
  ];

  const SIDE_FIELDS = [
    ["key", "本地阵营键", "player / enemy", "生效"], ["poet", "诗人名", "字符串", "生效"],
    ["profile / form / talents", "角色档案、形态与研习快照", "对象", "生效"], ["heart / maxHeart", "当前／上限文心", "数字", "生效"],
    ["guard", "当前风骨", "0–3", "生效"], ["elegance", "当前雅兴", "0–2", "生效"],
    ["deck / hand / discard", "诗囊／手牌／弃牌", "卡牌数组", "生效"], ["talentEdgeLeft", "剩余锐意触发次数", "数字", "生效"],
    ["talentHarmonyLeft", "剩余灵犀触发次数", "数字", "生效"], ["flags", "一次性与刷新标志", "对象", "生效，见下表"],
    ["stats", "结果统计", "对象", "部分用于胜负与结算页，见下表"],
    ["autoFourthAvailablePoems", "客方仍可能引出第四句的诗名", "字符串数组", "仅联机客方快照生效；隐藏牌权威提示"],
  ];

  const FLAG_FIELDS = [
    ["attackFormRound", "锋形上次触发巡", "每巡刷新判断"], ["duGuardTurn", "杜甫首次守上次触发turnToken", "每行动回合判断"],
    ["wangUsed", "王维行到水穷已用次数", "每局最多1"], ["baiGuardGame", "白居易首次跨诗风骨是否已触发", "每局一次"],
    ["jiaTurn", "贾岛推敲上次触发turnToken", "每个自己的行动回合最多一次"], ["gaoRefuteCount", "高适已强化的驳句数", "前2次"],
    ["formHarmony", "和形首次和句是否已触发", "每局一次"], ["suHarmonyRound", "苏轼首次和句上次触发巡", "每巡一次"],
    ["suHarmonyGame", "苏轼整局首次和句是否已触发", "每局一次"], ["liRefuteGame", "李清照雁字回时是否已触发", "每局一次"],
  ];

  const STAT_FIELDS = [
    ["played", "打出诗句总数，含和／驳与自动第四句", "结算页显示"], ["damage", "实际削减对手文心总数", "统计，不含被风骨抵挡部分"],
    ["blocked", "己方风骨抵挡总数", "统计"], ["healed", "实际恢复文心总数", "统计"],
    ["full", "成功成章数", "生效：六巡后第二级胜负比较"], ["harmony", "成功和句数", "结算页显示，不直接判胜"],
    ["refute", "成功驳句数", "结算页显示，不直接判胜"], ["topics", "命中雅题次数", "统计，不直接判胜"],
    ["exchanged", "换韵弃牌次数", "统计"], ["autoChapter", "三句引章成功次数", "结算页显示；同时计入full"],
    ["autoFromDeck", "从诗囊而非手牌引出第四句次数", "统计"],
  ];

  const TURN_PLAN_FIELDS = [
    ["actorKey", "本组连携主动方", "player / enemy", "生效"], ["cards", "最初提交及自动加入的全部牌", "数组", "生效"],
    ["resolved", "已成功结算的牌", "数组", "生效：引章、文势、被动"], ["complete", "是否已成为完整四句目标", "布尔", "生效：第四句后成章"],
    ["mixed", "提交是否至少跨两首诗", "布尔", "生效：白居易"], ["interrupted", "是否已被驳", "布尔", "生效：阻断引章、文势与收句被动"],
    ["autoFourthEligible", "最初是否同诗严格1–3", "布尔", "生效：三句引章"], ["autoFourthTriggered", "本次是否已经尝试引第四句", "布尔", "生效：防止重复查找"],
  ];

  const GAME_FIELDS = [
    ["id", "对局唯一标识"], ["round", "当前巡，1–6"], ["active", "当前主动方"], ["phase", "对局阶段状态机"],
    ["over / paused / locked", "结束／暂停／输入锁定"], ["freeStart", "当前第一句可自由起句"], ["selected", "本地选中卡牌id"],
    ["queue / current", "待结算队列／当前响应目标"], ["table", "公共题句"], ["history", "最近离场题句，最多4"],
    ["logs", "战斗记录，最多48"], ["responseUsed", "本行动回合防守方已用响应"], ["responseSeconds / responseDeadline / responseInterval", "响应倒计时显示、权威截止与本地计时器"],
    ["topic / topicClaimed", "本巡雅题／双方领取锁"], ["turnPlan", "当前连携结算计划"], ["turnToken", "递增行动回合令牌，防止过期联机指令"],
    ["timers", "本地动画与流程定时器集合；不进入JSON快照"], ["startedAt / finishedAt", "开局／结束时间戳"],
    ["winner / resultReason", "胜者与结算说明"], ["netHost / netGuest", "房主权威／客方视图标志"], ["player / enemy", "双方side状态"],
  ];

  const NET_STATE_FIELDS = [
    ["client", "RelayClient实例"], ["role / room / status", "host或guest、房间号、连接状态"], ["remoteBuild", "已校验的对手构筑"],
    ["stateSeq", "房主发出的权威快照递增序号"], ["lastSnapshotSeq", "客方最后接受的快照序号；拒绝旧快照"],
    ["lastCommandSeq", "房主最后接受的客方指令序号；拒绝重放"], ["outgoingCommandSeq", "客方发出指令的递增序号"],
    ["snapshotTimer", "合并同一事件循环内的快照广播"], ["lastResponseKey / autoPassKey", "客方响应窗去重／无选项自动过的去重键"],
    ["pending", "客方已有指令等待权威快照"], ["resultShownFor", "结算弹窗去重键"],
  ];

  const NETWORK_MESSAGE_FIELDS = [
    ["create / join", "type, room, protocol, gameVersion", "建立或加入中继房间"],
    ["relay envelope", "type, protocol, room, seq, payload", "中继封包；seq由每端递增"],
    ["payload common", "gameVersion, sentAt", "版本校验与发送时间"],
    ["hello", "role, build, ready", "交换并校验构筑"], ["ready", "build", "确认构筑准备完成"],
    ["state", "stateSeq, snapshot", "房主向客方发送隐藏私有牌后的权威视图"],
    ["command", "action, commandSeq, turnToken", "客方操作基字段"],
    ["command.commit", "ids", "按顺序提交1–4张手牌id"], ["command.exchange", "cardId", "提交换韵牌"],
    ["command.response", "kind, cardId", "kind为harmony或refute"], ["command.pass_response", "无附加字段", "略过当前句但保留本回合机会"],
    ["command_error", "reason, stateSeq", "房主拒绝指令并促使状态回正"], ["reject", "reason", "版本或构筑不兼容"],
    ["abort", "reason", "对方离开；远端暂停，不直接判负"], ["rematch_request", "无附加字段", "请求权威房主重开"],
    ["ping / pong", "sent_at", "心跳与延迟估算"], ["created / joined", "token", "中继建房／入房确认"],
    ["peer_joined / peer_disconnected", "类型字段", "对手加入／断开；断开只暂停"], ["error", "message", "中继错误"],
  ];

  const ALL_DATA_FIELDS = {
    card: DATA_FIELDS, build: BUILD_FIELDS, battle: BATTLE_FIELDS, rootData: ROOT_DATA_FIELDS,
    poem: POEM_DATA_FIELDS, poolProfileForm: POOL_PROFILE_FIELDS, side: SIDE_FIELDS, flags: FLAG_FIELDS,
    stats: STAT_FIELDS, turnPlan: TURN_PLAN_FIELDS, game: GAME_FIELDS, netState: NET_STATE_FIELDS, networkMessages: NETWORK_MESSAGE_FIELDS,
  };

  const RULES = {
    setup: [
      "每位玩家选择1位诗人、该诗人的1种形态、3点研习和4首诗。",
      "每首诗固定4张，组成16张诗囊并洗切；双方文心12、雅兴1。",
      "按守形、持正、杜甫被动合计开局风骨，最终不超过3。",
      "双方各摸5张。首巡雅题随机公开，桌面为空，先手自由起句。",
    ],
    turn: [
      "回合开始摸1张，手牌不超过7。",
      "若没有牌能承公共题句，弃1张换韵并自由起句；王维首次可免弃。",
      "按顺序选择1至3句合法连携，或同诗严格1至4句完整诗。",
      "提交后逐句开放响应并结算。整组未被驳且成功至少2句，追加1文势伤害。",
      "最后成功落下的句成为公共题句，换对手行动。双方行动结束后进入下一巡。",
    ],
    response: [
      "防守方在对手整个行动回合最多成功响应1次。",
      "同色可和：和牌效果和雅题先结算，目标句随后照常结算。",
      "相克可驳：支付1雅兴；目标句取消、后续句退回、整组中断、驳牌夺取公共题句。",
      "选择不响应不消耗机会。第4句不能被驳，但仍可以被和。",
    ],
    chapter: [
      "提交同诗严格第1、2、3句并全部通过驳句检查，系统优先从手牌、其次从诗囊引出第4句。",
      "若第4句在弃牌或公共题句，三句仍正常结算，但引章失败。",
      "完整第4句结算后：记录1成章、雅兴+1、触发该诗至多两项整诗奖励。",
    ],
    victory: [
      "任何玩家文心降至0：对手立即获胜。",
      "若第6巡双方行动结束仍无人败北，依次比较剩余文心、成章数、当前雅兴。",
      "第一项不同的比较项决定胜负；三项全部相同则平局。",
      "诗囊为空、手牌为空、总伤害、和驳次数或引章次数都不是独立胜利条件。",
    ],
  };

  const SECTIONS = [
    {
      id: "quickstart", nav: "零、规则总览", title: "三分钟读懂曲水对令", kicker: "START HERE / 00",
      summary: "你只需记住：按可接色“承”，同色“和”，相克花雅兴“驳”；同诗前三句不断，末句自动“成章”。",
      blocks: [
        { type: "stats", items: [["12", "初始文心"], ["5 / 7", "起手 / 手牌上限"], ["3+1", "普通连携 / 引章"], ["6", "巡数上限"]] },
        { type: "steps", title: "第一局只看这六步", items: [
          ["01", "摸一句", "自己的行动回合开始摸1张。"],
          ["02", "看中央", "读取公共题句右下角的可接诗印。"],
          ["03", "按序连吟", "从手牌选1–3句，每句自身诗印都要接上前一句。"],
          ["04", "等待对令", "对手可在整回合一次同色和句，或花1雅兴相克驳句。"],
          ["05", "争取成章", "同诗第1–3句不断，系统从手牌或诗囊引出第4句。"],
          ["06", "守住文心", "文心归零立即败；六巡后按文心、成章、雅兴逐级比较。"],
        ] },
        { type: "callout", tone: "gold", title: "最容易记错", text: "普通连携上限是3，不是每回合必须出3张；可以只出1句。第4格只属于完整同诗四句，或三句成功后的自动引章。" },
      ],
    },
    {
      id: "setup", nav: "一、准备与构筑", title: "开局准备", kicker: "SETUP / 01",
      summary: "双方以16张诗囊、12文心和1雅兴开局；诗人、形态、研习与四首诗都会实际改变对局。",
      blocks: [
        { type: "list", title: "构筑检查单", ordered: true, items: RULES.setup },
        { type: "table", title: "硬性构筑字段", columns: ["选择", "数量", "限制", "进入对局"], rows: [
          ["诗人", "1", "8位中选择", "独有被动与可选诗池"],
          ["形态", "1", "该诗人的3种形态中选择", "锋形／守形／和形规则"],
          ["研习", "3点", "单系最多2点，必须恰好用完", "锐意／持正／灵犀"],
          ["诗篇", "4首", "必须来自所选诗人", "每首4张，共16张"],
        ] },
        { type: "callout", tone: "blue", title: "先手与首句", text: "对局开始时桌面没有公共题句，因此先手第一组连携的第一句可以任意诗印自由起句；组内后续句仍必须承接。" },
      ],
    },
    {
      id: "card", nav: "二、读懂卡牌", title: "卡面七个字段", kicker: "CARD ANATOMY / 02",
      summary: "卡面已经给出连接、响应、成章和雅题判断所需的全部公开信息。",
      blocks: [
        { type: "anatomy" },
        { type: "table", title: "可见字段逐项说明", columns: ["字段", "位置", "内容", "规则用途"], rows: VISIBLE_FIELDS },
        { type: "callout", tone: "red", title: "承接方向", text: "看的是上一句的“可接诗印”能否包含下一句的“自身诗印”。例如上一句写“接 水／木”，下一句自身为水或木才可打出。" },
      ],
    },
    {
      id: "turn", nav: "三、巡与回合", title: "完整行动流程", kicker: "TURN SEQUENCE / 03",
      summary: "一巡包含双方各一个行动回合；第6巡双方行动完成后封笔判定。",
      blocks: [
        { type: "steps", title: "行动回合的结算顺序", items: [
          ["A", "回合重置", "清空本回合选牌；防守方的响应机会重新可用；检查桌面是否为空。"],
          ["B", "摸牌", "主动方摸1张，手牌最多7。"],
          ["C", "承接检查", "有合法牌则选句；无牌可承则进入换韵。"],
          ["D", "提交连携", "提交1–3句，或同诗严格1–4句。"],
          ["E", "逐句对令", "每句依次：响应窗口→句效→雅题→被动→更新题句。"],
          ["F", "收句", "未被驳且至少2句，文势追加1；再结算李白、白居易、贾岛等收句被动。"],
          ["G", "换人／换巡", "先手结束后后手行动；后手结束后巡数+1并更换雅题。"],
        ] },
        { type: "list", title: "规则原文", ordered: false, items: RULES.turn },
      ],
    },
    {
      id: "connect", nav: "四、承与连携", title: "如何合法出牌", kicker: "CONNECT / 04",
      summary: "第一句承公共题句，之后每句承前一句；自由起句只豁免第一句。",
      blocks: [
        { type: "steps", title: "合法性逐层检查", items: [
          ["1", "第一句", "若非自由起句，公共题句.accept必须包含第一句.color。"],
          ["2", "后续句", "前一句.accept必须包含下一句.color。"],
          ["3", "张数", "普通1–3句均合法；4句必须是同诗严格第1、2、3、4句。"],
          ["4", "实体唯一", "同一张实体牌不能在同一连携中重复。"],
        ] },
        { type: "formula", label: "承接公式", value: "上一句.accept  ⊇  下一句.color" },
        { type: "callout", tone: "gold", title: "文势不是每句加伤", text: "整组至少成功2句并且没有任何一句被驳，才在收句时统一造成1点文势冲击；3句或4句仍只触发一次。" },
      ],
    },
    {
      id: "response", nav: "五、和与驳", title: "一次机会，如何回应", kicker: "RESPONSE / 05",
      summary: "防守方在对手整个行动回合只能成功响应一次，但可以略过前句，把机会留给后句。",
      blocks: [
        { type: "compare", title: "和句与驳句对照", columns: ["规则点", "和", "驳"], rows: [
          ["合法条件", "响应牌与目标同诗印", "响应牌克制目标诗印"],
          ["费用", "无", "1雅兴"],
          ["响应牌句效", "正常结算", "不结算"],
          ["目标句效", "正常结算", "取消"],
          ["连携", "继续", "立即中断"],
          ["响应牌去向", "结算后进入弃牌", "成为新的公共题句"],
          ["雅题", "可以命中", "可以命中；支付后可能回补雅兴"],
          ["第4句", "可以和", "不能驳"],
        ] },
        { type: "counter" },
        { type: "list", title: "驳句后的完整处理", ordered: true, items: [
          "防守方支付1雅兴并把驳牌计为打出。",
          "目标句取消，不结算其句效、雅题或落句被动，目标进入主动方弃牌；本组此前已经结算的诗句与效果不会回滚。",
          "尚未落下的后续牌依序退回主动方手牌；超过7张的牌进入弃牌。",
          "旧公共题句离场，驳牌成为新的公共题句；驳牌本身不发动锋、守、采、养。",
          "整组标记为中断，立即结束主动方回合，不获得文势与未触发的收句奖励。",
        ] },
      ],
    },
    {
      id: "chapter", nav: "六、引章与成章", title: "三句不断，末句自来", kicker: "AUTO CHAPTER / 06",
      summary: "5.10的核心记忆点：同诗严格前三句全部通过反制，系统从手牌或诗囊自动引出第四句。",
      blocks: [
        { type: "steps", title: "三句引章精确流程", items: [
          ["01", "提交前三句", "必须同一诗人、同一首诗、严格第1→2→3句，且整组承接合法。"],
          ["02", "逐句开放响应", "前三句每一句都可以被和或驳；任一句被驳，整组立刻中断。"],
          ["03", "寻找第四句", "前三句成功后先查主动方手牌，再查诗囊；弃牌和公共题句不参与查找。"],
          ["04", "自动落笔", "找到后加入队列，不算摸牌、不受手牌上限影响，并记1次引章。"],
          ["05", "末句结算", "第4句不能被驳但仍可被和；先结算2点基础句效，再触发整诗绝技。"],
        ] },
        { type: "table", title: "成章获得什么", columns: ["项目", "数值／处理", "是否受上限"], rows: [
          ["成章记录", "+1", "用于六巡后的第二级比较"],
          ["雅兴", "+1", "最多2"],
          ["第4句句效", "锋2／守2／采2／养2", "按对应资源上限"],
          ["整诗绝技", "至多两种：锋2、守2、采1、养2", "按对应资源上限"],
          ["文势", "整组未被驳且至少2句时另+1冲击", "风骨可以抵挡"],
        ] },
        { type: "callout", tone: "red", title: "引章失败不等于连携失败", text: "若第四句已经在弃牌或桌面，前三句仍按普通三句完整结算，也能获得文势与诗人被动；只是本次不计成章。" },
      ],
    },
    {
      id: "effects", nav: "七、句效与资源", title: "锋、守、采、养", kicker: "VERSE EFFECT / 07",
      summary: "5.10把4.7旧牌池统一为四类易读句效；第4句基础值固定为2，其余句固定为1。",
      blocks: [
        { type: "effects" },
        { type: "table", title: "旧词条归一表", columns: ["5.10效果族", "纳入的原字段", "保留的特殊行为"], rows: [
          ["锋芒 edge", "attack / pierce / chainatk / shred / edge", "均按普通锋芒；不再分别穿甲、按链增伤或碎甲"],
          ["风骨 guard", "defense / shield / guard", "无额外差异"],
          ["采思 inspire", "draw / seek / inspire", "seek仍优先找同诗，并在题句被承接后回手"],
          ["养气 heal", "mend / healing / heal", "按恢复文心处理，不再把弃牌洗回诗囊"],
        ] },
        { type: "callout", tone: "blue", title: "数值字段的取值", text: "originalValue作为4.7原始数据完整保留，但5.10的基础句效由句序决定：第1–3句为1，第4句为2。整诗绝技另用固定值。" },
      ],
    },
    {
      id: "topic", nav: "八、雅题与换韵", title: "让每一巡改变牌序", kicker: "TOPIC & EXCHANGE / 08",
      summary: "雅题奖励围绕意境标签展开；换韵保证接不上时仍能行动，不会因牌序直接掉血。",
      blocks: [
        { type: "compare", title: "两个轻规则", columns: ["机制", "触发", "结果", "次数"], rows: [
          ["雅题", "打出、和或驳的牌含本巡雅题标签", "雅兴+1", "每位玩家每巡首次"],
          ["换韵", "回合开始没有任何手牌能承公共题句", "弃1张，然后自由起句", "满足条件即执行"],
          ["行到水穷", "王维本局首次需要换韵", "免弃、自由起句、风骨+1", "每局一次"],
        ] },
        { type: "list", title: "雅题池", ordered: false, compact: true, items: ["月", "酒", "剑", "山", "水", "花", "雪", "风", "雁", "舟", "思", "禅", "军", "情", "春", "秋", "雨"] },
        { type: "callout", tone: "gold", title: "雅兴已满也算命中过", text: "一方本巡第一次命中雅题后，本巡领取机会即消耗；即使当时雅兴已经达到2，也不能用同巡后续标签牌再次领取。" },
      ],
    },
    {
      id: "build", nav: "九、形态与研习", title: "构筑中的可拓展层", kicker: "LOADOUT / 09",
      summary: "形态改变一条稳定规则，研习把3点分给爆发、防守或响应；二者与诗人被动独立叠加。",
      blocks: [
        { type: "table", title: "三种形态", columns: ["形态", "精确规则", "刷新频率"], rows: Object.values(STYLE_RULES).map((item) => [item.name, item.rule, item.name === "锋形" ? "每巡" : item.name === "守形" ? "开局" : "每局一次"]) },
        { type: "table", title: "三系研习", columns: ["研习", "每点效果", "最多投入", "消耗方式"], rows: [
          ["锐意", "前N次锋句伤害+1", "2", "每次触发消耗1次，整局不刷新"],
          ["持正", "开局风骨+N", "2", "开局一次结算"],
          ["灵犀", "前N次和句后额外摸1", "2", "每次触发消耗1次，整局不刷新"],
        ] },
        { type: "formula", label: "研习分配", value: "锐意 + 持正 + 灵犀 = 3　且　任一项 ≤ 2" },
      ],
    },
    {
      id: "poets", nav: "十、八位诗人", title: "诗人被动精确释义", kicker: "POET PROFILES / 10",
      summary: "以下不是风格概述，而是按5.10实际结算时点拆开的规则文本。",
      blocks: [{ type: "profiles" }],
    },
    {
      id: "settlement", nav: "十一、结算优先级", title: "一张牌到底怎么结算", kicker: "RESOLUTION / 11",
      summary: "响应牌、目标句、雅题、被动与成章有固定先后；理解它就能处理绝大多数边界情况。",
      blocks: [
        { type: "steps", title: "没有被驳的目标句", items: [
          ["1", "开启响应", "若防守方仍有机会且手中存在合法和／驳牌，等待其选择。"],
          ["2", "先结算和牌", "若选择和：和牌句效→和牌雅题→灵犀／和形／苏轼等和句触发→和牌进弃牌。"],
          ["3", "结算目标句", "目标句锋／守／采／养→目标句雅题→贾岛相邻句判断。"],
          ["4", "更新桌面", "旧公共题句离场；目标句成为新题句；寻句旧题句可能回手。"],
          ["5", "检查成章", "若完整四句全部落定，结算成章雅兴与整诗绝技。"],
          ["6", "继续／收句", "还有队列则处理下一句；否则处理引章、文势与收句被动。"],
        ] },
        { type: "steps", title: "被驳时改走的分支", items: [
          ["R1", "支付并验色", "防守方支付1雅兴；第4句直接排除驳选项。"],
          ["R2", "取消目标", "不结算目标句效、目标雅题和目标落句被动。"],
          ["R3", "清退队列", "后续未落句退手，溢出进弃牌；引章候选也随中断失效。"],
          ["R4", "结算驳相关", "驳牌可以命中雅题；高适或被驳方李清照在此处理。"],
          ["R5", "驳牌夺题", "驳牌成为公共题句，不结算自身普通句效，然后结束主动方回合。"],
        ] },
      ],
    },
    {
      id: "victory", nav: "十二、胜利条件", title: "胜负判定逐层拆解", kicker: "VICTORY / 12",
      summary: "只有即时文心归零与六巡封笔两条结束路径；封笔比较是严格的字典序，而不是总分。",
      blocks: [
        { type: "victory" },
        { type: "formula", label: "封笔比较元组", value: "（剩余文心，成章数，当前雅兴）　逐项从左到右比较" },
        { type: "table", title: "判例", columns: ["甲方", "乙方", "结果", "原因"], rows: [
          ["文心7／成章0／雅兴0", "文心6／成章4／雅兴2", "甲胜", "先比文心，后两项不再比较"],
          ["文心7／成章1／雅兴0", "文心7／成章0／雅兴2", "甲胜", "文心相同后，成章优先于雅兴"],
          ["文心7／成章1／雅兴2", "文心7／成章1／雅兴1", "甲胜", "前两项相同，比较当前雅兴"],
          ["文心7／成章1／雅兴2", "文心7／成章1／雅兴2", "平局", "三项完全相同"],
        ] },
        { type: "callout", tone: "red", title: "不属于胜利条件", text: "诗囊耗尽、手牌耗尽、总伤害、风骨、和句数、驳句数、命中雅题次数、引章次数和弃牌数量都不会单独决定胜负。引章只有在成功成章后才计入“成章数”。" },
      ],
    },
    {
      id: "online", nav: "十三、联机附录", title: "远程对局规则一致性", kicker: "ONLINE / 13",
      summary: "联机不改变牌面规则；房主负责权威结算，客方提交经过校验的操作。",
      blocks: [
        { type: "list", title: "协议层约定", ordered: false, items: [
          "双方必须使用5.10版本并各自完成合法构筑；房主创建房间，客方加入同一房间号。",
          "客方只提交落句、换韵、和／驳与略过指令；房主复核回合令牌、牌权、连接和响应合法性。",
          "三句引章只由房主从权威手牌／诗囊生成，客方不能伪造第四句。",
          "客方45秒未提交行动时由托管策略接手；远程响应窗口12秒后自动略过。",
          "连接中断时权威对局暂停，避免双方局面继续分叉。HTTPS页面必须搭配wss中继。",
          "断线、主动退出、行动托管或响应超时本身都不直接判负；超时只会托管行动或自动略过响应。",
        ] },
        { type: "table", title: "联机与本地计时", columns: ["计时", "时长", "到时处理"], rows: [
          ["单机／房主本机响应", "8秒", "当前句自动不响应；响应机会仍可留给后续句"],
          ["WebSocket首次连接", "10秒", "仍未连接则关闭并报告连接超时"],
          ["中继心跳发送", "每8秒", "发送ping并更新延迟"],
          ["无pong心跳", "25秒", "关闭连接；正在进行的权威对局暂停"],
          ["客方行动", "45秒", "房主启用托管策略完成该回合，不直接判负"],
          ["客方远程响应", "12秒", "房主按不响应继续结算，不直接判负"],
        ] },
        { type: "callout", tone: "red", title: "退出与断线的局面处理", text: "主动点击场内退出：退出方本地销毁当前对局，并向对端发送abort；对端收到后只暂停现有对局，不判胜负。意外断线或peer_disconnected同样只暂停，等待外部处理。" },
        { type: "callout", tone: "blue", title: "计时不是卡牌规则", text: "计时只负责联机托管和自动略过，不改变合法出牌、响应次数、结算顺序或胜利条件。" },
      ],
    },
    {
      id: "fields", nav: "十四、数据字段", title: "可编辑数据字典", kicker: "DATA SCHEMA / 14",
      summary: "供制卡、扩展诗人、联机校验与二次开发使用。字段说明以5.10运行时实际读取方式为准。",
      blocks: [
        { type: "table", title: "诗句牌运行时字段", columns: ["字段", "含义", "类型／取值", "5.10规则用途"], rows: DATA_FIELDS },
        { type: "table", title: "核心对局状态字段", columns: ["字段", "含义"], rows: STATE_FIELDS },
        { type: "table", title: "构筑存档字段", columns: ["字段", "内容", "校验"], rows: [
          ["build.poet", "诗人名", "必须存在于8位profiles"],
          ["build.form", "所选形态id", "必须属于所选诗人"],
          ["build.talents.edge", "锐意点数", "整数0–2"],
          ["build.talents.guard", "持正点数", "整数0–2"],
          ["build.talents.harmony", "灵犀点数", "整数0–2"],
          ["build.poems", "4个诗名", "必须属于所选诗人，合计16张"],
        ] },
        { type: "detailsTable", title: "根数据 POEM510_DATA", summary: "版本、颜色、雅题、归一映射与诗池入口", columns: ["字段", "含义", "类型／取值", "状态"], rows: ROOT_DATA_FIELDS, open: true },
        { type: "detailsTable", title: "诗篇与源诗句 poem / cards / full", summary: "含4.7兼容字段与5.10是否实际生效的标记", columns: ["字段", "含义", "类型", "状态／用途"], rows: POEM_DATA_FIELDS },
        { type: "detailsTable", title: "诗池、档案、旧英雄与新形态", summary: "pool / profile / heroes / forms完整兼容关系", columns: ["字段", "含义", "类型", "状态／用途"], rows: POOL_PROFILE_FIELDS },
        { type: "detailsTable", title: "一方状态 side", summary: "资源、区域、研习余次与客方隐藏牌提示", columns: ["字段", "含义", "类型", "状态／用途"], rows: SIDE_FIELDS },
        { type: "detailsTable", title: "诗人和形态标志 flags", summary: "每巡、每回合或每局一次效果的去重字段", columns: ["字段", "含义", "刷新／上限"], rows: FLAG_FIELDS },
        { type: "detailsTable", title: "结果统计 stats", summary: "哪些只显示，哪些真正参与封笔判定", columns: ["字段", "含义", "用途"], rows: STAT_FIELDS },
        { type: "detailsTable", title: "连携计划 turnPlan", summary: "逐句结算、驳句中断和三句引章的权威状态", columns: ["字段", "含义", "类型", "状态／用途"], rows: TURN_PLAN_FIELDS },
        { type: "detailsTable", title: "对局根状态 game", summary: "完整状态机、计时、公共区与胜者字段", columns: ["字段", "含义"], rows: GAME_FIELDS },
        { type: "detailsTable", title: "联机客户端状态 state.net", summary: "权威快照、指令序号、响应去重与待确认状态", columns: ["字段", "含义"], rows: NET_STATE_FIELDS },
        { type: "detailsTable", title: "联机消息与序号字段", summary: "协议2的建房、心跳、构筑、快照和客方指令", columns: ["消息", "字段", "用途"], rows: NETWORK_MESSAGE_FIELDS },
      ],
    },
    {
      id: "glossary", nav: "十五、关键词词典", title: "全部关键词索引", kicker: "GLOSSARY / 15",
      summary: "按术语、英文别名、分类或规则描述搜索；点击词条可回到对应专题。",
      blocks: [{ type: "keywords" }],
    },
  ];

  const VICTORY_STEPS = [
    { rank: "即时", key: "heart", label: "文心归零", value: "0", detail: "任一方文心降至0，对手获胜；无需等待当前巡结束。" },
    { rank: "封笔 1", key: "heart", label: "比较剩余文心", value: "高者胜", detail: "仅当第6巡双方行动均完成且无人归零时进入。不同则立即定胜负。" },
    { rank: "封笔 2", key: "fullCount", label: "比较成章数", value: "高者胜", detail: "只在剩余文心相同后比较；直接四句与三句引章完成的成章同值。" },
    { rank: "封笔 3", key: "elegance", label: "比较当前雅兴", value: "高者胜", detail: "只在文心、成章均相同后比较；看结算时剩余值，不看累计获得量。" },
    { rank: "封笔 4", key: "draw", label: "平分秋色", value: "平局", detail: "文心、成章、雅兴三项全部相同。" },
  ];

  const DATA = {
    title: "诗牌5.10 · 曲水对令完整规则书",
    version: "5.10",
    sourceVersion: "4.7",
    auditedSources: ["web-5.10/engine.js", "web-5.10/game-data.js", "web-5.10/app.js", "web-5.10/netcode.js"],
    constants: CONSTANTS,
    counters: COUNTERS,
    effectFamilies: EFFECT_FAMILIES,
    styleRules: STYLE_RULES,
    rules: RULES,
    profiles: PROFILES,
    keywords: KEYWORDS,
    visibleFields: VISIBLE_FIELDS,
    dataFields: ALL_DATA_FIELDS,
    stateFields: STATE_FIELDS,
    victoryOrder: VICTORY_ORDER,
    victorySteps: VICTORY_STEPS,
    sections: SECTIONS,
  };

  function deepFreeze(value) {
    if (!value || typeof value !== "object" || Object.isFrozen(value)) return value;
    Object.values(value).forEach(deepFreeze);
    return Object.freeze(value);
  }
  deepFreeze(DATA);

  const ui = {
    node: null,
    mode: "overlay",
    section: "quickstart",
    query: "",
    previousFocus: null,
    options: {},
    listenersBound: false,
    printing: false,
  };

  const htmlEscape = (value) => String(value == null ? "" : value).replace(/[&<>'"]/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;",
  })[character]);

  function renderStats(items) {
    return `<div class="p510rb-stats">${items.map(([value, label]) => `<div><b>${htmlEscape(value)}</b><span>${htmlEscape(label)}</span></div>`).join("")}</div>`;
  }

  function renderTable(block) {
    return `<section class="p510rb-block p510rb-table-block"><h3>${htmlEscape(block.title)}</h3><div class="p510rb-table-wrap"><table><thead><tr>${block.columns.map((column) => `<th>${htmlEscape(column)}</th>`).join("")}</tr></thead><tbody>${block.rows.map((row) => `<tr>${row.map((cell, index) => `<td${index === 0 ? ' class="is-key"' : ""}>${htmlEscape(cell)}</td>`).join("")}</tr>`).join("")}</tbody></table></div></section>`;
  }

  function renderDetailsTable(block) {
    return `<details class="p510rb-details p510rb-table-block"${block.open ? " open" : ""}><summary><div><b>${htmlEscape(block.title)}</b><span>${htmlEscape(block.summary || "点击展开字段表")}</span></div><i>＋</i></summary><div class="p510rb-table-wrap"><table><thead><tr>${block.columns.map((column) => `<th>${htmlEscape(column)}</th>`).join("")}</tr></thead><tbody>${block.rows.map((row) => `<tr>${row.map((cell, index) => `<td${index === 0 ? ' class="is-key"' : ""}>${htmlEscape(cell)}</td>`).join("")}</tr>`).join("")}</tbody></table></div></details>`;
  }

  function renderList(block) {
    const tag = block.ordered ? "ol" : "ul";
    return `<section class="p510rb-block"><h3>${htmlEscape(block.title)}</h3><${tag} class="p510rb-list${block.compact ? " is-compact" : ""}">${block.items.map((item) => `<li>${htmlEscape(item)}</li>`).join("")}</${tag}></section>`;
  }

  function renderSteps(block) {
    return `<section class="p510rb-block"><h3>${htmlEscape(block.title)}</h3><div class="p510rb-steps">${block.items.map(([index, title, text]) => `<article><i>${htmlEscape(index)}</i><div><b>${htmlEscape(title)}</b><p>${htmlEscape(text)}</p></div></article>`).join("")}</div></section>`;
  }

  function renderAnatomy() {
    return `<section class="p510rb-anatomy" aria-label="诗句牌字段示意"><div class="p510rb-card-demo"><div class="p510rb-card-demo__head"><b>水</b><span>03 / 04</span></div><small>静夜思</small><p>举头望明月</p><em>月 · 思</em><footer><strong>采 1</strong><span>接　土　／　水</span></footer></div><ol><li><b>01 自身诗印</b><span>承／和／驳的颜色</span></li><li><b>02 句序</b><span>引章与成章顺序</span></li><li><b>03 诗名</b><span>完整诗身份</span></li><li><b>04 诗句正文</b><span>卡牌识别文本</span></li><li><b>05 意境标签</b><span>命中本巡雅题</span></li><li><b>06 句效</b><span>锋守采养与数值</span></li><li><b>07 可接诗印</b><span>限制下一张牌</span></li></ol></section>`;
  }

  function renderEffects() {
    return `<div class="p510rb-effects">${Object.entries(EFFECT_FAMILIES).map(([key, effect]) => `<article data-effect="${htmlEscape(key)}"><i>${htmlEscape(effect.mark)}</i><div><h3>${htmlEscape(effect.label)}</h3><p>${htmlEscape(effect.sentence)}</p><small>成章奖励 ${htmlEscape(effect.mark)}${htmlEscape(effect.completeValue)}</small></div></article>`).join("")}</div>`;
  }

  function renderCounter() {
    return `<section class="p510rb-block"><h3>五行驳句方向</h3><div class="p510rb-counter">${Object.entries(COUNTERS).map(([from, to]) => `<div data-color="${htmlEscape(from)}"><b>${htmlEscape(from)}</b><span>克</span><strong>${htmlEscape(to)}</strong></div>`).join("")}</div><p class="p510rb-caption">箭头方向表示“用左侧诗印的牌，驳右侧诗印的目标”。例如金克木：用金牌驳木牌。</p></section>`;
  }

  function renderProfiles() {
    return `<div class="p510rb-profiles">${PROFILE_LIST.map((profile, index) => `<article><header><i>${String(index + 1).padStart(2, "0")}</i><div><h3>${htmlEscape(profile.poet)}</h3><span>${htmlEscape(profile.role)}</span></div></header><div class="p510rb-passive"><b>${htmlEscape(profile.passive.name)}</b><p>${htmlEscape(profile.passive.desc)}</p><small>${htmlEscape(profile.ruling)}</small></div><div class="p510rb-forms">${profile.forms.map((form) => `<div><b>${htmlEscape(form.name)}</b><span>${htmlEscape(STYLE_RULES[form.style].name)} · ${htmlEscape(form.flavor)}</span><small>${htmlEscape(STYLE_RULES[form.style].rule)}</small></div>`).join("")}</div></article>`).join("")}</div>`;
  }

  function keywordSectionFor(keyword) {
    const map = {
      资源: "effects", 区域: "card", 牌桌: "connect", 卡面: "card", 行动: "connect", 结算: "settlement",
      响应: "response", 巡: "topic", 时间: "turn", 成章: "chapter", 句效: "effects", 特殊句效: "effects",
      构筑: "build", 研习: "build", 胜负: "victory",
    };
    return map[keyword.category] || "glossary";
  }

  function renderKeywords() {
    const groups = [...new Set(KEYWORDS.map((item) => item.category))];
    return `<div class="p510rb-glossary">${groups.map((group) => `<section><h3>${htmlEscape(group)}</h3><div>${KEYWORDS.filter((item) => item.category === group).map((item) => `<article id="p510rb-term-${htmlEscape(item.id)}"><header><b>${htmlEscape(item.term)}</b><span>${htmlEscape(item.aliases.join(" / "))}</span></header><p>${htmlEscape(item.definition)}</p><small>${htmlEscape(item.ruling)}</small><button type="button" data-rulebook-section="${htmlEscape(keywordSectionFor(item))}">查看专题</button></article>`).join("")}</div></section>`).join("")}</div>`;
  }

  function renderVictory() {
    return `<div class="p510rb-victory">${VICTORY_STEPS.map((step, index) => `<article data-victory="${htmlEscape(step.key)}"><i>${String(index + 1).padStart(2, "0")}</i><span>${htmlEscape(step.rank)}</span><div><h3>${htmlEscape(step.label)}</h3><p>${htmlEscape(step.detail)}</p></div><b>${htmlEscape(step.value)}</b></article>`).join("")}</div>`;
  }

  function renderBlock(block) {
    if (block.type === "stats") return renderStats(block.items);
    if (block.type === "steps") return renderSteps(block);
    if (block.type === "list") return renderList(block);
    if (block.type === "table" || block.type === "compare") return renderTable(block);
    if (block.type === "detailsTable") return renderDetailsTable(block);
    if (block.type === "anatomy") return renderAnatomy();
    if (block.type === "effects") return renderEffects();
    if (block.type === "counter") return renderCounter();
    if (block.type === "profiles") return renderProfiles();
    if (block.type === "keywords") return renderKeywords();
    if (block.type === "victory") return renderVictory();
    if (block.type === "formula") return `<div class="p510rb-formula"><span>${htmlEscape(block.label)}</span><b>${htmlEscape(block.value)}</b></div>`;
    if (block.type === "callout") return `<aside class="p510rb-callout" data-tone="${htmlEscape(block.tone || "gold")}"><i>!</i><div><b>${htmlEscape(block.title)}</b><p>${htmlEscape(block.text)}</p></div></aside>`;
    return "";
  }

  function renderSectionMarkup(section, nested = false) {
    return `<article class="p510rb-section${nested ? " is-print-section" : ""}" data-section-id="${htmlEscape(section.id)}"><header class="p510rb-section-head"><p>${htmlEscape(section.kicker)}</p><h2>${htmlEscape(section.title)}</h2><span>${htmlEscape(section.summary)}</span></header>${section.blocks.map(renderBlock).join("")}<footer><span>诗牌 5.10 / RULEBOOK</span><b>${htmlEscape(section.nav)}</b></footer></article>`;
  }

  function searchableText(value) {
    if (Array.isArray(value)) return value.map(searchableText).join(" ");
    if (value && typeof value === "object") return Object.values(value).map(searchableText).join(" ");
    return String(value == null ? "" : value);
  }

  const SEARCH_INDEX = (() => {
    const entries = SECTIONS.map((section) => ({ kind: "章节", title: section.title, sectionId: section.id, text: searchableText(section) }));
    KEYWORDS.forEach((item) => entries.push({ kind: item.category, title: item.term, sectionId: keywordSectionFor(item), anchor: `p510rb-term-${item.id}`, text: searchableText(item) }));
    DATA_FIELDS.forEach((row) => entries.push({ kind: "数据字段", title: row[0], sectionId: "fields", text: row.join(" ") }));
    VISIBLE_FIELDS.forEach((row) => entries.push({ kind: "卡面字段", title: row[0], sectionId: "card", text: row.join(" ") }));
    PROFILE_LIST.forEach((item) => entries.push({ kind: "诗人", title: `${item.poet} · ${item.passive.name}`, sectionId: "poets", text: searchableText(item) }));
    return entries;
  })();

  function excerpt(text, query) {
    const normalized = String(text).replace(/\s+/g, " ").trim();
    const index = normalized.toLocaleLowerCase("zh-CN").indexOf(query.toLocaleLowerCase("zh-CN"));
    const start = Math.max(0, index < 0 ? 0 : index - 34);
    const output = normalized.slice(start, start + 150);
    return `${start > 0 ? "…" : ""}${output}${start + 150 < normalized.length ? "…" : ""}`;
  }

  function getSearchResults(query) {
    const value = String(query == null ? "" : query).trim();
    if (!value) return [];
    const needle = value.toLocaleLowerCase("zh-CN");
    return SEARCH_INDEX.filter((entry) => `${entry.title} ${entry.text}`.toLocaleLowerCase("zh-CN").includes(needle)).map((entry) => ({
      kind: entry.kind,
      title: entry.title,
      sectionId: entry.sectionId,
      anchor: entry.anchor || "",
      excerpt: excerpt(entry.text, value),
    })).slice(0, 80);
  }

  function markQuery(text, query) {
    const source = String(text);
    if (!query) return htmlEscape(source);
    const escaped = String(query).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const pieces = source.split(new RegExp(`(${escaped})`, "ig"));
    return pieces.map((piece, index) => index % 2 ? `<mark>${htmlEscape(piece)}</mark>` : htmlEscape(piece)).join("");
  }

  function shellMarkup(mode) {
    return `<div class="p510rb-shade" data-rulebook-action="close" aria-hidden="true"></div><section class="p510rb-manual" role="dialog" aria-modal="${mode === "overlay"}" aria-labelledby="p510rb-title"><header class="p510rb-top"><div class="p510rb-brand"><i>令</i><div><span>FIELD MANUAL / COMPLETE</span><h1 id="p510rb-title">诗牌 <b>5.10</b> 完整规则书</h1></div></div><label class="p510rb-search"><span>搜索关键词、字段或诗人</span><input type="search" data-rulebook-search autocomplete="off" spellcheck="false" placeholder="例如：驳、引章、accept、李清照"><kbd>⌘ K</kbd></label><div class="p510rb-tools"><button type="button" data-rulebook-action="print" title="打印规则书">打印</button><button type="button" data-rulebook-action="close" aria-label="关闭规则书">×</button></div></header><div class="p510rb-body"><aside class="p510rb-sidebar"><header><span>TABLE OF CONTENTS</span><b>规则目录</b></header><nav aria-label="规则书章节">${SECTIONS.map((section) => `<button type="button" data-rulebook-section="${htmlEscape(section.id)}"><span>${htmlEscape(section.nav)}</span><i>›</i></button>`).join("")}</nav><footer><b>RULESET 5.10</b><span>8诗人 · 80诗 · 320句</span><small>规则源：engine / app / data</small></footer></aside><main class="p510rb-content" tabindex="-1"><div class="p510rb-content-inner"></div></main></div></section>`;
  }

  function resolveDocument() {
    return root && root.document ? root.document : typeof document !== "undefined" ? document : null;
  }

  function resolveMountArguments(target, options) {
    const doc = resolveDocument();
    let actualTarget = target;
    let actualOptions = options || {};
    if (target && typeof target === "object" && !target.nodeType && !Array.isArray(target)) {
      actualOptions = target;
      actualTarget = target.target;
    }
    if (typeof actualTarget === "string" && doc) actualTarget = doc.querySelector(actualTarget);
    const mode = actualOptions.mode || (actualTarget ? "inline" : "overlay");
    return { target: actualTarget || (doc && doc.body), options: actualOptions, mode };
  }

  function mount(target, options) {
    const doc = resolveDocument();
    if (!doc) throw new Error("POEM510_RULEBOOK.mount需要浏览器DOM环境。");
    if (ui.node && ui.node.isConnected) return ui.node;
    const resolved = resolveMountArguments(target, options);
    if (!resolved.target) throw new Error("规则书挂载目标不存在。");
    ui.mode = resolved.mode === "inline" ? "inline" : "overlay";
    ui.options = resolved.options;
    const node = doc.createElement("div");
    node.className = `rulebook510 poem510-rulebook-root is-${ui.mode}`;
    node.id = resolved.options.id || "poem510Rulebook";
    node.dataset.mode = ui.mode;
    node.setAttribute("aria-hidden", ui.mode === "overlay" ? "true" : "false");
    if (ui.mode === "overlay") node.hidden = true;
    node.innerHTML = shellMarkup(ui.mode);
    resolved.target.appendChild(node);
    ui.node = node;
    bindEvents();
    showSection(ui.section);
    if (ui.mode === "inline") node.classList.add("is-open");
    return node;
  }

  function contentNode() {
    return ui.node && ui.node.querySelector(".p510rb-content-inner");
  }

  function updateActiveNav() {
    if (!ui.node) return;
    ui.node.querySelectorAll("[data-rulebook-section]").forEach((button) => {
      const active = button.dataset.rulebookSection === ui.section;
      button.classList.toggle("is-active", active);
      if (button.closest(".p510rb-sidebar")) button.setAttribute("aria-current", active ? "page" : "false");
    });
  }

  function showSection(id) {
    const section = SECTIONS.find((item) => item.id === id) || SECTIONS[0];
    ui.section = section.id;
    ui.query = "";
    if (!ui.node) return section;
    const input = ui.node.querySelector("[data-rulebook-search]");
    if (input) input.value = "";
    const content = contentNode();
    if (content) content.innerHTML = renderSectionMarkup(section);
    updateActiveNav();
    const scroller = ui.node.querySelector(".p510rb-content");
    if (scroller) scroller.scrollTop = 0;
    if (typeof ui.options.onSectionChange === "function") ui.options.onSectionChange(section.id, section);
    return section;
  }

  function renderSearchResults(results, query) {
    const content = contentNode();
    if (!content) return;
    content.innerHTML = `<article class="p510rb-search-page"><header class="p510rb-section-head"><p>SEARCH / ${String(results.length).padStart(2, "0")}</p><h2>“${htmlEscape(query)}”的检索结果</h2><span>${results.length ? "点击结果进入对应规则章节。" : "没有找到完全匹配；可以尝试诗印、词条简称或英文字段名。"}</span></header><div class="p510rb-results">${results.map((result) => `<button type="button" data-rulebook-result="${htmlEscape(result.sectionId)}" data-rulebook-anchor="${htmlEscape(result.anchor)}"><i>${htmlEscape(result.kind)}</i><div><b>${markQuery(result.title, query)}</b><p>${markQuery(result.excerpt, query)}</p></div><span>›</span></button>`).join("") || '<div class="p510rb-empty"><b>未检索到条目</b><span>试试“承”“雅兴”“full.ops”或诗人名。</span></div>'}</div></article>`;
    ui.node.querySelectorAll(".p510rb-sidebar [data-rulebook-section]").forEach((button) => button.classList.remove("is-active"));
    const scroller = ui.node.querySelector(".p510rb-content");
    if (scroller) scroller.scrollTop = 0;
  }

  function search(query) {
    ui.query = String(query == null ? "" : query).trim();
    const results = getSearchResults(ui.query);
    if (!ui.node) return results;
    if (!ui.query) showSection(ui.section);
    else renderSearchResults(results, ui.query);
    return results;
  }

  function open(sectionId) {
    const doc = resolveDocument();
    if (!ui.node) mount();
    if (sectionId) showSection(sectionId);
    if (ui.mode === "overlay") {
      ui.previousFocus = doc && doc.activeElement;
      ui.node.hidden = false;
      ui.node.setAttribute("aria-hidden", "false");
      ui.node.classList.add("is-open");
      if (doc) doc.body.classList.add("poem510-rulebook-open");
      const focusTarget = ui.node.querySelector("[data-rulebook-search]") || ui.node.querySelector("button");
      if (focusTarget) setTimeout(() => focusTarget.focus(), 20);
    } else {
      ui.node.hidden = false;
      ui.node.setAttribute("aria-hidden", "false");
      ui.node.classList.add("is-open");
    }
    if (typeof ui.options.onOpen === "function") ui.options.onOpen();
    if (doc && typeof doc.dispatchEvent === "function" && root && typeof root.CustomEvent === "function") {
      doc.dispatchEvent(new root.CustomEvent("poem510:rulebook-open", { detail: { sectionId: ui.section, mode: ui.mode } }));
    }
    return ui.node;
  }

  function close() {
    const doc = resolveDocument();
    if (!ui.node) return false;
    ui.node.classList.remove("is-open");
    ui.node.setAttribute("aria-hidden", "true");
    ui.node.hidden = true;
    if (doc) doc.body.classList.remove("poem510-rulebook-open");
    if (ui.previousFocus && typeof ui.previousFocus.focus === "function") ui.previousFocus.focus();
    ui.previousFocus = null;
    if (typeof ui.options.onClose === "function") ui.options.onClose();
    if (doc && typeof doc.dispatchEvent === "function" && root && typeof root.CustomEvent === "function") {
      doc.dispatchEvent(new root.CustomEvent("poem510:rulebook-close", { detail: { sectionId: ui.section, mode: ui.mode } }));
    }
    return true;
  }

  function printRulebook() {
    if (!ui.node || !root || typeof root.print !== "function") return;
    const content = contentNode();
    if (!content) return;
    const previous = content.innerHTML;
    ui.printing = true;
    content.innerHTML = SECTIONS.map((section) => renderSectionMarkup(section, true)).join("");
    ui.node.classList.add("is-printing");
    const restore = () => {
      if (!ui.printing) return;
      ui.printing = false;
      ui.node.classList.remove("is-printing");
      content.innerHTML = previous;
      if (root.removeEventListener) root.removeEventListener("afterprint", restore);
    };
    if (root.addEventListener) root.addEventListener("afterprint", restore, { once: true });
    root.print();
    setTimeout(restore, 1000);
  }

  function focusTrap(event) {
    if (event.key !== "Tab" || !ui.node || ui.mode !== "overlay" || ui.node.hidden) return;
    const focusable = [...ui.node.querySelectorAll('button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])')].filter((item) => item.offsetParent !== null);
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    const doc = resolveDocument();
    if (event.shiftKey && doc.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && doc.activeElement === last) { event.preventDefault(); first.focus(); }
  }

  function bindEvents() {
    if (!ui.node) return;
    ui.node.addEventListener("click", (event) => {
      const action = event.target.closest("[data-rulebook-action]");
      if (action) {
        if (action.dataset.rulebookAction === "close") close();
        if (action.dataset.rulebookAction === "print") printRulebook();
        return;
      }
      const sectionButton = event.target.closest("[data-rulebook-section]");
      if (sectionButton) { showSection(sectionButton.dataset.rulebookSection); return; }
      const result = event.target.closest("[data-rulebook-result]");
      if (result) {
        showSection(result.dataset.rulebookResult);
        const anchor = result.dataset.rulebookAnchor;
        if (anchor) setTimeout(() => ui.node.querySelector(`#${anchor}`)?.scrollIntoView({ block: "center" }), 20);
      }
    });
    const input = ui.node.querySelector("[data-rulebook-search]");
    if (input) input.addEventListener("input", (event) => search(event.target.value));
    if (!ui.listenersBound) {
      const doc = resolveDocument();
      doc.addEventListener("keydown", (event) => {
        if (!ui.node || ui.node.hidden) return;
        if (event.key === "Escape" && ui.mode === "overlay") { event.preventDefault(); close(); return; }
        if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
          event.preventDefault();
          ui.node.querySelector("[data-rulebook-search]")?.focus();
        }
        focusTrap(event);
      });
      ui.listenersBound = true;
    }
  }

  function bindExternalLaunchers() {
    const doc = resolveDocument();
    if (!doc || typeof doc.addEventListener !== "function") return;
    doc.addEventListener("click", (event) => {
      const launcher = event.target && typeof event.target.closest === "function" ? event.target.closest("[data-rulebook-open]") : null;
      if (!launcher) return;
      event.preventDefault();
      open(launcher.dataset.rulebookOpen || "quickstart");
    });
  }

  const api = {
    mount,
    open,
    close,
    search,
    showSection,
    data: DATA,
    sections: DATA.sections,
    keywords: DATA.keywords,
    rules: DATA.rules,
    profiles: DATA.profiles,
    victoryOrder: DATA.victoryOrder,
  };
  bindExternalLaunchers();
  return Object.freeze(api);
}));
