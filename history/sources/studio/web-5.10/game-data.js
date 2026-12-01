/*
 * 诗牌 5.10 数据扩展层。
 * 先加载 ../web-5.9/game-data.js 取得4.7完整卡池，本文件只追加新诗人与5.10配置。
 */
(() => {
  "use strict";

  const base = window.POEM_CARD_DATA;
  if (!base || !Array.isArray(base.pools)) {
    throw new Error("未找到4.7诗牌数据，请先加载 web-5.9/game-data.js。");
  }

  const clone = (value) => JSON.parse(JSON.stringify(value));

  const poem = (title, tags, fullName, cards) => ({
    title,
    tags,
    cards: cards.map(([verse, color, type, value = 1, extraAccept = []]) => ({
      verse, color, type, value, extraAccept,
    })),
    full: {
      name: fullName,
      ops: [
        { type: cards[0][2], value: 2 },
        { type: cards[3][2], value: 2 },
      ],
      resonanceTag: tags[0],
    },
  });

  const NEW_POOLS = [
    {
      poet: "苏轼",
      identity: "东坡居士·旷达唱和流。擅长用和句补充手牌，在攻守之间从容换韵。",
      heroes: [
        { id: "凤翔签判", name: "凤翔签判", flavor: "初入仕途，意气纵横。", base: { style: "attack" } },
        { id: "东坡居士", name: "东坡居士", flavor: "一蓑烟雨任平生。", base: { style: "response" } },
        { id: "赤壁词宗", name: "赤壁词宗", flavor: "大江东去，淘尽风流。", base: { style: "guard" } },
      ],
      poems: [
        poem("水调歌头·节选", ["月", "酒", "思"], "把酒问月", [
          ["明月几时有？把酒问青天。", "金", "draw", 1],
          ["不知天上宫阙，今夕是何年。", "水", "defense", 4],
          ["我欲乘风归去，又恐琼楼玉宇。", "木", "mend", 3],
          ["起舞弄清影，何似在人间。", "火", "attack", 2, ["金"]],
        ]),
        poem("念奴娇·赤壁怀古·节选", ["水", "军", "思"], "大江东去", [
          ["大江东去，浪淘尽，千古风流人物。", "水", "attack", 2],
          ["故垒西边，人道是，三国周郎赤壁。", "土", "defense", 4],
          ["乱石穿空，惊涛拍岸，卷起千堆雪。", "金", "pierce", 2],
          ["江山如画，一时多少豪杰。", "火", "attack", 3, ["水"]],
        ]),
        poem("题西林壁", ["山", "禅"], "不识庐山", [
          ["横看成岭侧成峰，", "土", "seek", 2],
          ["远近高低各不同。", "金", "defense", 4],
          ["不识庐山真面目，", "水", "draw", 1],
          ["只缘身在此山中。", "木", "draw", 1, ["土"]],
        ]),
        poem("饮湖上初晴后雨", ["水", "山", "雨"], "淡妆浓抹", [
          ["水光潋滟晴方好，", "水", "draw", 1],
          ["山色空蒙雨亦奇。", "土", "draw", 1],
          ["欲把西湖比西子，", "木", "seek", 2],
          ["淡妆浓抹总相宜。", "金", "seek", 2, ["水"]],
        ]),
      ],
    },
    {
      poet: "李清照",
      identity: "易安居士·留韵回锋流。被驳时能护住关键诗句，擅长以柔制刚。",
      heroes: [
        { id: "闺中词秀", name: "闺中词秀", flavor: "兴尽晚回舟，误入藕花深处。", base: { style: "response" } },
        { id: "易安居士", name: "易安居士", flavor: "赌书消得泼茶香。", base: { style: "guard" } },
        { id: "南渡词宗", name: "南渡词宗", flavor: "物是人非事事休。", base: { style: "attack" } },
      ],
      poems: [
        poem("如梦令·常记溪亭日暮", ["舟", "酒", "花"], "惊起鸥鹭", [
          ["常记溪亭日暮，沉醉不知归路。", "火", "draw", 1],
          ["兴尽晚回舟，误入藕花深处。", "水", "seek", 2],
          ["争渡，争渡，", "木", "chainatk", 1],
          ["惊起一滩鸥鹭。", "金", "defense", 4, ["火"]],
        ]),
        poem("一剪梅·节选", ["花", "舟", "思"], "一种相思", [
          ["红藕香残玉簟秋。", "木", "draw", 1],
          ["轻解罗裳，独上兰舟。", "水", "draw", 1],
          ["云中谁寄锦书来？雁字回时，月满西楼。", "金", "seek", 2],
          ["此情无计可消除，才下眉头，却上心头。", "土", "draw", 1, ["木"]],
        ]),
        poem("声声慢·节选", ["秋", "思", "酒"], "梧桐细雨", [
          ["寻寻觅觅，冷冷清清，凄凄惨惨戚戚。", "水", "seek", 2],
          ["乍暖还寒时候，最难将息。", "土", "seek", 2],
          ["三杯两盏淡酒，怎敌他、晚来风急？", "火", "mend", 3],
          ["梧桐更兼细雨，到黄昏、点点滴滴。", "木", "attack", 2, ["水"]],
        ]),
        poem("夏日绝句", ["军", "剑", "思"], "鬼雄渡江", [
          ["生当作人杰，", "火", "attack", 2],
          ["死亦为鬼雄。", "金", "defense", 4],
          ["至今思项羽，", "土", "seek", 2],
          ["不肯过江东。", "水", "pierce", 3, ["火"]],
        ]),
      ],
    },
  ];

  const PROFILES = {
    李白: {
      role: "长吟夺势 · 爆发",
      passive: { name: "酒剑豪情", desc: "每回合连至3句，获得1雅兴并追加1点锋芒。", key: "li_bai" },
      forms: [["青莲剑侠", "attack", "首个锋句更凌厉"], ["翰林谪仙", "response", "唱和更善补牌"], ["捉月狂客", "guard", "开局风骨更稳"]],
    },
    杜甫: {
      role: "风骨叠守 · 反击",
      passive: { name: "广厦沉吟", desc: "开局风骨+1；每回合首次守额外+1并养气1。", key: "du_fu" },
      forms: [["裘马少年", "attack", "以锋芒先声夺人"], ["困守长安", "guard", "开局建立风骨"], ["草堂诗圣", "response", "唱和积蓄诗思"]],
    },
    王维: {
      role: "换韵控场 · 容错",
      passive: { name: "行到水穷", desc: "每局一次无牌可承时免弃，自由起句并获得1风骨。", key: "wang_wei" },
      forms: [["少年游侠", "attack", "锋句先发"], ["辋川居士", "guard", "风骨护心"], ["诗佛", "response", "唱和得灵犀"]],
    },
    白居易: {
      role: "跨诗流转 · 资源",
      passive: { name: "歌行流转", desc: "跨诗连携后摸1张；本局首次跨诗再获得1风骨。", key: "bai_ju_yi" },
      forms: [["长安才子", "attack", "锋辞明快"], ["江州司马", "response", "听弦唱和"], ["香山居士", "guard", "守中有进"]],
    },
    贾岛: {
      role: "精确联句 · 成章",
      passive: { name: "一字推敲", desc: "首次同诗相邻句追加2伤；否则连至3句追加2伤。", key: "jia_dao" },
      forms: [["十年磨剑", "attack", "首锋如刃"], ["推敲行者", "response", "和句觅字"], ["云房无本", "guard", "寂守风骨"]],
    },
    高适: {
      role: "驳句抢攻 · 压制",
      passive: { name: "边塞铁马", desc: "每局前两次成功驳句，令对手额外失去2文心。", key: "gao_shi" },
      forms: [["蓟门从军", "attack", "锋势破阵"], ["梁宋浪游", "response", "对令如流"], ["渤海县侯", "guard", "持重守局"]],
    },
    苏轼: {
      role: "唱和补牌 · 旷达",
      passive: { name: "一蓑烟雨", desc: "每巡首次和句获得1风骨；每局首次再摸1并养气1。", key: "su_shi" },
      forms: [["凤翔签判", "attack", "少年锐气"], ["东坡居士", "response", "唱和从容"], ["赤壁词宗", "guard", "江海风骨"]],
    },
    李清照: {
      role: "护句留韵 · 后发",
      passive: { name: "雁字回时", desc: "每局首次被驳时摸1，获得1风骨、1雅兴并养气2。", key: "li_qing_zhao" },
      forms: [["闺中词秀", "response", "灵犀唱和"], ["易安居士", "guard", "留韵自守"], ["南渡词宗", "attack", "哀而不伤"]],
    },
  };

  const STYLE_META = {
    attack: { name: "锋形", desc: "每巡首次锋句伤害+1。" },
    guard: { name: "守形", desc: "开局获得1风骨。" },
    response: { name: "和形", desc: "每局第一次成功和句后额外摸1张。" },
  };

  const pools = clone(base.pools);
  NEW_POOLS.forEach((item) => pools.push(item));
  pools.forEach((pool) => {
    const profile = PROFILES[pool.poet];
    pool.profile = clone(profile);
    pool.forms = profile.forms.map(([name, style, flavor], index) => ({
      id: `${pool.poet}-${index + 1}`,
      name,
      style,
      flavor,
      effect: STYLE_META[style],
    }));
  });

  window.POEM510_DATA = Object.freeze({
    version: "5.10",
    sourceVersion: "4.7",
    wuxing: clone(base.wuxing),
    colorHex: clone(base.colorHex),
    allTags: [...new Set([...base.allTags, "雨"])],
    fxMeta: clone(base.fxMeta),
    effectMap: {
      attack: "edge", pierce: "edge", chainatk: "edge", shred: "edge", edge: "edge",
      defense: "guard", shield: "guard", guard: "guard",
      draw: "inspire", seek: "inspire", inspire: "inspire",
      mend: "heal", healing: "heal", heal: "heal",
    },
    styleMeta: STYLE_META,
    profiles: PROFILES,
    pools,
  });
})();
