(() => {
  "use strict";

  const DATA = window.POEM_CARD_DATA;
  const ENGINE = window.POEM59_ENGINE;
  if (!DATA || !Array.isArray(DATA.pools)) throw new Error("诗牌数据未加载。");
  if (!ENGINE) throw new Error("诗牌 5.9 规则引擎未加载。");

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const clone = (value) => JSON.parse(JSON.stringify(value));
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const unique = (values) => [...new Set(values)];
  const shuffle = (values) => {
    const result = [...values];
    for (let index = result.length - 1; index > 0; index -= 1) {
      const other = Math.floor(Math.random() * (index + 1));
      [result[index], result[other]] = [result[other], result[index]];
    }
    return result;
  };
  const escapeHtml = (value) => String(value ?? "").replace(/[&<>'"]/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;",
  })[char]);
  let uidCounter = 0;
  const uid = (prefix = "card") => `${prefix}-${Date.now().toString(36)}-${(uidCounter += 1).toString(36)}`;

  const MODES = {
    quick: {
      id: "quick", icon: "疾", name: "线上速战", duration: "约5分钟",
      description: "20秒思考 · 紧凑演出 · 适合快速对决",
      hp: 15, poems: 5, initialHand: 6, draw: 2, handCap: 7, shieldCap: 3,
      chainCap: 4, roundLimit: 6, turnSeconds: 20, aiDelay: 520,
    },
    standard: {
      id: "standard", icon: "雅", name: "线下雅集", duration: "约10分钟",
      description: "从容阅读 · 完整演出 · 适合围桌教学",
      hp: 15, poems: 5, initialHand: 6, draw: 2, handCap: 7, shieldCap: 3,
      chainCap: 4, roundLimit: 6, turnSeconds: 0, aiDelay: 1050,
    },
  };

  const POET_ROLES = {
    李白: "豪放连击 · 新手推荐",
    杜甫: "护盾续航 · 稳健防守",
    王维: "安全换韵 · 容错起手",
    白居易: "跨诗连牌 · 手牌循环",
    贾岛: "精确联句 · 成诗爆发",
    高适: "锋势压制 · 快速抢攻",
  };

  const PASSIVES = {
    李白: { name: "酒剑豪情", desc: "一次连出4张时，额外造成2点伤害。" },
    杜甫: { name: "广厦沉吟", desc: "每回合第一次触发“守”时，额外获得1点护盾。" },
    王维: { name: "行到水穷", desc: "每局第一次断句时，免弃牌、免失生命，直接自由起句。" },
    白居易: { name: "歌行流转", desc: "一次连牌包含至少两首诗时，结算后抽1张。" },
    贾岛: { name: "一字推敲", desc: "联句或成诗的伤害奖励额外+1。" },
    高适: { name: "边塞铁马", desc: "连出至少2张且其中有“锋”时，额外造成1点伤害。" },
  };

  const EFFECT_VIEW = {
    edge: { icon: "锋", name: "锋", color: "#ff9a88", short: "本回合伤害 +1；第四句改为 +2" },
    guard: { icon: "守", name: "守", color: "#a9d3ff", short: "获得1点护盾；第四句改为2点" },
    inspire: { icon: "灵", name: "灵", color: "#f6d26f", short: "结算时抽1张；第四句改为2张" },
    heal: { icon: "愈", name: "愈", color: "#83ddb0", short: "恢复1点生命；第四句改为2点" },
  };

  const TUTORIAL = [
    {
      title: "看右下角，接左上角",
      text: "公共诗牌右下角写着可接诗印。你下一张牌左上角的自身诗印只要在其中，就能打出。绿色发光就是可接。",
      demo: "上一张可接 <b>水／木</b> → 你可以打出自身诗印为 <b>水</b> 或 <b>木</b> 的诗牌。",
    },
    {
      title: "连几张，由你决定",
      text: "按点击顺序选择一至四张。每张都必须接住前一张；你可以继续积累声势，也可以提前收句，把更难接的诗印留给对手。",
      demo: "连牌不是自动排序。槽位中的 <b>① → ② → ③ → ④</b>，就是实际出牌顺序。",
    },
    {
      title: "每张牌都有一声势",
      text: "每出一张造成1点基础伤害。锋追加伤害，守获得护盾，灵抽牌，愈恢复生命；第四句的句效由1变为2。",
      demo: "打出三张，其中一张是锋：<b>基础3 + 锋1 = 4点伤害</b>。护盾会优先抵挡伤害。",
    },
    {
      title: "接不上，也不会空过",
      text: "回合抽牌后仍没有合法牌，就进入断句换韵：自选弃一张、失去1点生命，然后立即自由起句，照常连出一至四张。",
      demo: "第四句若让对手无牌可接，对手会 <b>安全自由起句</b>，无需弃牌也不失生命。",
    },
    {
      title: "联句成诗，一锤定音",
      text: "同回合依次打出同一首诗的相邻句，触发联句+1伤害；完整打出一二三四句则触发成诗+2，并播放这首诗的专属绝技名。",
      demo: "让对手生命归零即可获胜；六轮后仍未分胜负，则比较双方剩余生命。现在你已经可以开局了。",
    },
  ];

  const app = {
    route: "home",
    setup: { mode: "quick", poet: "李白", poems: [] },
    setupRestored: false,
    sortHand: false,
    tutorialIndex: 0,
    tutorialAfter: "setup",
    focusBeforeModal: null,
    game: null,
  };

  try {
    const saved = JSON.parse(localStorage.getItem("poem-card-5.9-setup-v2") || "null");
    if (saved && MODES[saved.mode] && DATA.pools.some((pool) => pool.poet === saved.poet)) {
      app.setup = { mode: saved.mode, poet: saved.poet, poems: Array.isArray(saved.poems) ? saved.poems : [] };
      app.setupRestored = true;
    }
    app.sortHand = localStorage.getItem("poem-card-5.9-sort") === "1";
  } catch (_) {
    // 本地偏好不可用时采用默认值。
  }

  function saveSetup() {
    try { localStorage.setItem("poem-card-5.9-setup-v2", JSON.stringify(app.setup)); } catch (_) {}
  }

  function poolFor(poet) {
    return DATA.pools.find((pool) => pool.poet === poet) || DATA.pools[0];
  }

  function safeFileName(title) {
    return String(title).replaceAll("·", "_").replaceAll("/", "_");
  }

  function encodedPath(...segments) {
    return segments.map((segment) => encodeURIComponent(segment)).join("/");
  }

  function verseArtPath(card) {
    const file = `${safeFileName(card.poem)}_${String(card.lineNo).padStart(2, "0")}.svg`;
    return `../assets/art/verses/${encodedPath(card.poet, file)}`;
  }

  function poemArtPath(poet, title) {
    return `../assets/art/poems/${encodedPath(poet, `${safeFileName(title)}.svg`)}`;
  }

  function portraitPath(poet) {
    return `../assets/portraits/${encodeURIComponent(poet)}.png`;
  }

  function effectView(card) {
    return EFFECT_VIEW[ENGINE.effectFamily(card.type)] || EFFECT_VIEW.edge;
  }

  function makeCardHTML(card, options = {}) {
    const effect = effectView(card);
    const effectValue = ENGINE.effectValue(card);
    const classes = ["poem-card"];
    if (options.playable) classes.push("is-playable");
    if (options.selected) classes.push("is-selected");
    if (options.dim) classes.push("is-dim");
    if (options.discardable) classes.push("is-discardable");
    const accept = card.accept?.length
      ? card.accept.map((color) => `<i style="--accept-color:${DATA.colorHex[color] || "#777"}">${escapeHtml(color)}</i>`).join("")
      : "<span>任意</span>";
    const badge = options.order ? `<span class="poem-card__badge">${options.order}</span>` : "";
    const finisher = card.lineNo === card.maxLine ? '<span class="poem-card__finisher">点睛 ×2</span>' : "";
    const interaction = options.interactive
      ? ` role="button" tabindex="0" aria-pressed="${Boolean(options.selected)}" aria-label="${escapeHtml(card.poem)}第${card.lineNo}句，${escapeHtml(card.verse)}"`
      : "";
    return `<article class="${classes.join(" ")}" data-card-id="${escapeHtml(card.id)}"${interaction} style="--card-color:${DATA.colorHex[card.color] || "#d9a84f"};--effect-color:${effect.color}">
      <div class="poem-card__art" style="background-image:url('${verseArtPath(card)}')"></div>
      <div class="poem-card__shade"></div>
      <div class="poem-card__title">${escapeHtml(card.poem)}</div>
      <div class="poem-card__color" title="自身诗印：${escapeHtml(card.color)}">${escapeHtml(card.color)}</div>
      <div class="poem-card__line">${card.lineNo}/${card.maxLine}</div>
      <div class="poem-card__verse">${escapeHtml(card.verse)}</div>
      <div class="poem-card__tags">${(card.tags || []).slice(0, 2).map((tag) => `<i>${escapeHtml(tag)}</i>`).join("")}</div>
      <div class="poem-card__accept" title="可接诗印">接 ${accept}</div>
      <div class="poem-card__effect"><i>${effect.icon}</i><span>${effect.name}</span><b>${effectValue}</b></div>
      ${finisher}${badge}
    </article>`;
  }

  function normalizedPoemCards(poet, poem, poemIndex = 0, owner = "preview") {
    return poem.cards.map((line, index) => {
      const nextColors = index < poem.cards.length - 1 ? [poem.cards[index + 1].color] : [];
      const accepts = unique([...nextColors, ...(line.extraAccept || [])]);
      if (!accepts.length) accepts.push(poem.cards[0]?.color || line.color);
      return {
        id: uid(owner), owner, poet, poem: poem.title, poemIndex, lineNo: index + 1, maxLine: poem.cards.length,
        verse: line.verse, color: line.color, accept: accepts, type: line.type,
        originalValue: Number(line.value) || 0, tags: [...(poem.tags || [])], full: clone(poem.full || {}),
      };
    });
  }

  function showToast(message) {
    const toast = $("#toast");
    toast.textContent = message;
    toast.classList.add("is-visible");
    clearTimeout(showToast.timer);
    showToast.timer = setTimeout(() => toast.classList.remove("is-visible"), 1900);
  }

  function centerCallout(message) {
    const callout = $("#centerCallout");
    callout.textContent = message;
    callout.classList.remove("is-showing");
    void callout.offsetWidth;
    callout.classList.add("is-showing");
  }

  function routeTo(route) {
    if (route === "battle" && !app.game) return;
    app.route = route;
    $$(".screen").forEach((screen) => screen.classList.toggle("is-active", screen.dataset.screen === route));
    $$(".nav__item").forEach((button) => {
      const active = button.dataset.route === route;
      button.classList.toggle("is-active", active);
      if (active) button.setAttribute("aria-current", "page");
      else button.removeAttribute("aria-current");
    });
    if (route === "setup") renderSetup();
    if (route === "battle") renderBattle();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function renderHome() {
    const samplePool = poolFor("李白");
    const samplePoems = [samplePool.poems[0], samplePool.poems[2], samplePool.poems[10]].filter(Boolean);
    [$("#showcaseLeft"), $("#showcaseMain"), $("#showcaseRight")].forEach((target, index) => {
      const poem = samplePoems[index] || samplePool.poems[index];
      const cards = normalizedPoemCards(samplePool.poet, poem, index);
      target.innerHTML = makeCardHTML(cards[index === 1 ? Math.min(3, cards.length - 1) : 0]);
    });
  }

  function renderRules() {
    $("#effectGrid").innerHTML = Object.values(EFFECT_VIEW).map((effect) => `<article class="effect-item" style="--effect-color:${effect.color}"><i>${effect.icon}</i><div><b>${effect.name}</b><small>${effect.short}</small></div></article>`).join("");
  }

  function recommendedPoems(poet, count) {
    const poems = poolFor(poet).poems;
    const tagFrequency = {};
    poems.forEach((poem) => poem.tags.forEach((tag) => { tagFrequency[tag] = (tagFrequency[tag] || 0) + 1; }));
    return [...poems]
      .map((poem, index) => ({
        title: poem.title,
        score: poem.tags.reduce((total, tag) => total + (tagFrequency[tag] || 0), 0)
          + poem.cards.reduce((total, card) => total + (["attack", "pierce", "chainatk", "shred"].includes(card.type) ? 1 : .45), 0)
          - index * .01,
      }))
      .sort((left, right) => right.score - left.score)
      .slice(0, count)
      .map((entry) => entry.title);
  }

  function ensureValidSetup(fillRecommended = false) {
    const mode = MODES[app.setup.mode];
    const validTitles = new Set(poolFor(app.setup.poet).poems.map((poem) => poem.title));
    app.setup.poems = app.setup.poems.filter((title) => validTitles.has(title)).slice(0, mode.poems);
    if (fillRecommended && app.setup.poems.length !== mode.poems) app.setup.poems = recommendedPoems(app.setup.poet, mode.poems);
    saveSetup();
  }

  function renderSetup() {
    ensureValidSetup();
    const mode = MODES[app.setup.mode];
    const pool = poolFor(app.setup.poet);
    $("#modeGrid").innerHTML = Object.values(MODES).map((item) => `<button type="button" class="mode-card ${item.id === mode.id ? "is-selected" : ""}" data-mode="${item.id}" aria-pressed="${item.id === mode.id}">
      <span class="mode-card__icon">${item.icon}</span><span><b>${item.name} · ${item.duration}</b><small>${item.description}</small></span>
      <span class="mode-card__meta"><i>${item.hp}生命</i><i>${item.chainCap}连上限</i><i>${item.roundLimit}轮决胜</i></span></button>`).join("");
    $("#poetGrid").innerHTML = DATA.pools.map((item) => `<button type="button" class="poet-choice ${item.poet === pool.poet ? "is-selected" : ""}" data-poet="${escapeHtml(item.poet)}" aria-pressed="${item.poet === pool.poet}">
      <span class="poet-choice__art" style="background-image:url('${portraitPath(item.poet)}')"></span><b>${escapeHtml(item.poet)}</b><small>${escapeHtml(POET_ROLES[item.poet] || "诗意流派")}</small></button>`).join("");
    const selected = new Set(app.setup.poems);
    $("#poemPickGrid").innerHTML = pool.poems.map((poem) => {
      const chosen = selected.has(poem.title);
      const disabled = !chosen && selected.size >= mode.poems;
      return `<button type="button" class="poem-choice ${chosen ? "is-selected" : ""} ${disabled ? "is-disabled" : ""}" data-poem="${escapeHtml(poem.title)}" aria-pressed="${chosen}" ${disabled ? "disabled" : ""}>
        <span class="poem-choice__art" style="background-image:url('${poemArtPath(pool.poet, poem.title)}')"></span>
        <b>《${escapeHtml(poem.title)}》</b><small>${poem.tags.map((tag) => `#${escapeHtml(tag)}`).join(" ")} · ${escapeHtml(poem.full?.name || "整诗绝技")}</small></button>`;
    }).join("");
    const tagCounts = {};
    pool.poems.filter((poem) => selected.has(poem.title)).forEach((poem) => poem.tags.forEach((tag) => { tagCounts[tag] = (tagCounts[tag] || 0) + 1; }));
    $("#deckCounter").innerHTML = `已选 <b>${selected.size}/${mode.poems}</b> 首 · ${selected.size * 4}张牌`;
    $("#tagSummary").innerHTML = Object.entries(tagCounts).map(([tag, count]) => `<span class="tag-pill ${count >= 2 ? "is-linked" : ""}">${escapeHtml(tag)} ×${count}</span>`).join("");
    $("#loadoutPortrait").style.backgroundImage = `url('${portraitPath(pool.poet)}')`;
    $("#loadoutName").textContent = pool.poet;
    $("#loadoutRole").textContent = POET_ROLES[pool.poet] || "诗意流派";
    const passive = PASSIVES[pool.poet];
    $("#loadoutSkill").innerHTML = `<b>✦ ${escapeHtml(passive.name)}</b>${escapeHtml(passive.desc)}`;
    $("#loadoutStats").innerHTML = `<div><b>${mode.hp}</b><small>生命</small></div><div><b>${mode.chainCap}</b><small>连牌上限</small></div><div><b>${mode.roundLimit}</b><small>轮数上限</small></div>`;
    $("#loadoutPoems").innerHTML = `<b>携带诗篇</b><br>${app.setup.poems.map((title) => `《${escapeHtml(title)}》`).join(" · ")}`;
    $("#startDuel").disabled = selected.size !== mode.poems;
    $("#setupSummary").textContent = `${mode.name} · ${mode.duration} · ${pool.poet} · ${selected.size}/${mode.poems}首诗`;
    bindSetupInteractions();
  }

  function bindSetupInteractions() {
    $$("[data-mode]").forEach((button) => button.addEventListener("click", () => {
      app.setup.mode = button.dataset.mode;
      app.setup.poems = recommendedPoems(app.setup.poet, MODES[app.setup.mode].poems);
      saveSetup(); renderSetup(); playUiTone(420);
    }));
    $$("[data-poet]").forEach((button) => button.addEventListener("click", () => {
      app.setup.poet = button.dataset.poet;
      app.setup.poems = recommendedPoems(app.setup.poet, MODES[app.setup.mode].poems);
      saveSetup(); renderSetup(); playUiTone(510);
    }));
    $$("[data-poem]").forEach((button) => button.addEventListener("click", () => {
      const title = button.dataset.poem;
      const current = new Set(app.setup.poems);
      if (current.has(title)) current.delete(title);
      else if (current.size < MODES[app.setup.mode].poems) current.add(title);
      app.setup.poems = [...current]; saveSetup(); renderSetup(); playUiTone(590);
    }));
  }

  let audioContext = null;
  let soundEnabled = true;
  try { soundEnabled = localStorage.getItem("poem-card-5.9-sound") !== "0"; } catch (_) {}
  function playUiTone(frequency = 440, duration = .08, gainValue = .035) {
    if (!soundEnabled) return;
    try {
      audioContext ||= new (window.AudioContext || window.webkitAudioContext)();
      const now = audioContext.currentTime;
      const oscillator = audioContext.createOscillator();
      const gain = audioContext.createGain();
      oscillator.type = "triangle";
      oscillator.frequency.setValueAtTime(frequency, now);
      gain.gain.setValueAtTime(gainValue, now);
      gain.gain.exponentialRampToValueAtTime(.0001, now + duration);
      oscillator.connect(gain).connect(audioContext.destination);
      oscillator.start(now); oscillator.stop(now + duration);
    } catch (_) {}
  }

  function playBattleTone(kind) {
    const notes = kind === "hit" ? [150, 110] : kind === "full" ? [392, 523, 659] : kind === "guard" ? [280, 360] : [440];
    notes.forEach((note, index) => setTimeout(() => playUiTone(note, .13, .045), index * 75));
  }

  function setPageInert(inert) {
    const main = $("#app");
    const topbar = $(".topbar");
    if (main) main.inert = inert;
    if (topbar) topbar.inert = inert;
    document.body?.classList.toggle("has-modal", inert);
  }

  function activateModal(primarySelector) {
    app.focusBeforeModal = document.activeElement || null;
    setPageInert(true);
    setTimeout(() => $(primarySelector)?.focus?.(), 0);
  }

  function releaseModalFocus() {
    if (!$("#tutorial").hidden || !$("#resultModal").hidden) return;
    setPageInert(false);
    const previous = app.focusBeforeModal;
    app.focusBeforeModal = null;
    if (previous?.isConnected) previous.focus?.();
  }

  function openTutorial(startAt = 0, after = "setup") {
    app.tutorialIndex = clamp(startAt, 0, TUTORIAL.length - 1);
    app.tutorialAfter = after;
    if (app.game) app.game.modalPause = true;
    $("#tutorial").hidden = false;
    renderTutorial();
    activateModal("#tutorialNext");
  }

  function closeTutorial(complete = false) {
    $("#tutorial").hidden = true;
    if (complete) {
      try { localStorage.setItem("poem-card-5.9-tutorial-v2", "1"); } catch (_) {}
    }
    if (app.game) {
      app.game.modalPause = false;
    }
    releaseModalFocus();
  }

  function renderTutorial() {
    const page = TUTORIAL[app.tutorialIndex];
    $("#tutorialStep").textContent = `新手引导 ${app.tutorialIndex + 1}/${TUTORIAL.length}`;
    $("#tutorialTitle").textContent = page.title;
    $("#tutorialText").textContent = page.text;
    $("#tutorialDemo").innerHTML = page.demo;
    $("#tutorialDots").innerHTML = TUTORIAL.map((_, index) => `<i class="${index === app.tutorialIndex ? "is-active" : ""}"></i>`).join("");
    $("#tutorialNext").textContent = app.tutorialIndex === TUTORIAL.length - 1 ? (app.tutorialAfter === "battle" ? "继续对决" : "开始备战") : "下一步";
    const pool = DATA.pools[app.tutorialIndex % DATA.pools.length];
    const poem = pool.poems[app.tutorialIndex % pool.poems.length];
    $("#tutorialArt").style.backgroundImage = `linear-gradient(180deg,transparent,rgba(8,12,17,.82)),url('${poemArtPath(pool.poet, poem.title)}')`;
  }

  function buildDeck(owner, poet, titles) {
    const pool = poolFor(poet);
    return shuffle(pool.poems.filter((poem) => titles.includes(poem.title)).flatMap((poem) => normalizedPoemCards(poet, poem, pool.poems.indexOf(poem), owner)));
  }

  function createSide(key, poet, titles, mode) {
    return {
      key, poet, hp: mode.hp, maxHp: mode.hp, shield: 0,
      deck: buildDeck(key, poet, titles), hand: [], discard: [], resolving: [],
      wangUsed: false,
      stats: { cards: 0, damage: 0, blocked: 0, healed: 0, full: 0, linked: 0, exchanges: 0, drawn: 0 },
    };
  }

  function cancelGameTimers(game = app.game) {
    if (!game?.timers) return;
    game.timers.forEach((timer) => clearTimeout(timer));
    game.timers.clear();
  }

  function schedule(callback, delay, pauseAware = true) {
    const game = app.game;
    if (!game) return null;
    const matchId = game.id;
    const timer = setTimeout(() => {
      game.timers.delete(timer);
      if (!app.game || app.game.id !== matchId || app.game.over) return;
      if (pauseAware && app.game.modalPause) {
        schedule(callback, 150, true);
        return;
      }
      callback();
    }, delay);
    game.timers.add(timer);
    return timer;
  }

  function addLog(message, type = "") {
    const game = app.game;
    if (!game) return;
    game.logs.unshift({ message, type });
    game.logs = game.logs.slice(0, 36);
  }

  function recycleDeck(side) {
    if (side.deck.length || !side.discard.length) return;
    side.deck = shuffle(side.discard.splice(0));
    addLog(`${side.poet}将弃牌洗回牌库。`);
  }

  function drawCards(side, count) {
    let drawn = 0;
    while (drawn < count && side.hand.length < app.game.mode.handCap) {
      recycleDeck(side);
      if (!side.deck.length) break;
      side.hand.push(side.deck.pop());
      side.stats.drawn += 1;
      drawn += 1;
    }
    return drawn;
  }

  function canConnect(previous, card, freeStart = false) {
    return ENGINE.canConnect(previous, card, freeStart);
  }

  function tableRequirement(card) {
    if (!card) return "自由起句 · 任意诗印";
    return `可接 ${card.accept.join("／")}`;
  }

  function selectedCards() {
    const game = app.game;
    if (!game) return [];
    return game.selected.map((id) => game.player.hand.find((card) => card.id === id)).filter(Boolean);
  }

  function cardIsPlayable(card) {
    const game = app.game;
    if (!game || game.locked || game.active !== "player" || game.phase !== "select") return false;
    if (game.selected.includes(card.id)) return game.selected.at(-1) === card.id;
    if (game.selected.length >= game.mode.chainCap) return false;
    const chain = selectedCards();
    const previous = chain.at(-1) || game.table;
    return canConnect(previous, card, !chain.length && game.freeStart);
  }

  function renderHud(side, target, active) {
    const passive = PASSIVES[side.poet];
    const hpPercent = clamp((side.hp / side.maxHp) * 100, 0, 100);
    target.innerHTML = `<div class="fighter__portrait" style="background-image:url('${portraitPath(side.poet)}')"></div>
      <div class="fighter__identity"><h2>${escapeHtml(side.poet)}</h2><p>${active ? "正在续诗" : POET_ROLES[side.poet]}</p><span class="fighter__skill">${escapeHtml(passive.name)} · ${escapeHtml(passive.desc)}</span></div>
      <div class="fighter__vitals"><div class="health"><div class="health__text"><b>${side.hp}</b><span>/ ${side.maxHp} 生命</span></div><div class="health__bar"><i style="--hp:${hpPercent}%"></i></div>
      <div class="resource-chips"><span>手牌 <b>${side.hand.length}</b></span><span>牌库 <b>${side.deck.length}</b></span><span>弃牌 <b>${side.discard.length}</b></span></div></div><div class="armor-value">盾 <b>${side.shield}</b></div></div>`;
    target.classList.toggle("is-active", active);
  }

  function currentTurnInfo() {
    const cards = selectedCards();
    return cards.length ? ENGINE.calculateTurn(cards, app.game.player.poet) : { totalDamage: 0, linked: false, complete: false };
  }

  function renderRoundTrack() {
    const game = app.game;
    if (!game) return;
    const timer = game.mode.turnSeconds && game.active === "player" && !game.over ? ` · <span class="${game.secondsLeft <= 5 ? "danger" : ""}">${game.secondsLeft}s</span>` : "";
    $("#roundTrack").innerHTML = `第 <b>${game.round}</b> / ${game.mode.roundLimit} 轮${timer}`;
  }

  function renderProgress(cards, info) {
    const slots = Array.from({ length: app.game.mode.chainCap }, (_, index) => cards[index]);
    $("#poemProgress").innerHTML = `<article class="progress-item"><div class="progress-item__top"><b>${info.complete ? `成诗 · ${escapeHtml(info.fullName || cards[0]?.poem || "")}` : info.linked ? "联句已成" : "等待联句"}</b><span>${cards.length}/${app.game.mode.chainCap}</span></div>
      <div class="progress-pips">${slots.map((card) => `<i class="${card ? "is-done" : ""}" title="${card ? escapeHtml(card.verse) : "空槽"}"></i>`).join("")}</div></article>
      <article class="progress-item"><div class="progress-item__top"><b>预计声势</b><span>${info.totalDamage || 0}伤害</span></div><div class="progress-pips">${Array.from({ length: 4 }, (_, index) => `<i class="${index < Math.min(info.totalDamage || 0, 4) ? "is-done" : ""}"></i>`).join("")}</div></article>`;
  }

  function turnBannerText() {
    const game = app.game;
    if (game.phase === "resolving") return "正在结算诗句效果";
    if (game.active === "enemy") return game.phase === "exchange" ? "对手正在断句换韵" : "对手正在续诗……";
    if (game.phase === "exchange") return "无牌可接 · 请选择一张弃置";
    if (game.selected.length) return `连牌 ${game.selected.length}/${game.mode.chainCap} · 可继续或收句`;
    return game.freeStart ? "轮到你 · 自由起句" : "轮到你 · 从亮起的诗牌开始";
  }

  function renderBattle() {
    const game = app.game;
    if (!game) return;
    renderHud(game.enemy, $("#enemyHud"), game.active === "enemy");
    renderHud(game.player, $("#playerHud"), game.active === "player");
    renderRoundTrack();
    $("#turnBanner").textContent = turnBannerText();

    const chain = selectedCards();
    const activeTop = chain.at(-1) || game.table;
    $("#threadRequirement").textContent = chain.length ? `下一张 · ${tableRequirement(activeTop)}` : (game.freeStart ? "自由起句 · 任意诗印" : tableRequirement(game.table));
    const visibleThread = [...game.history.slice(-2), ...(game.table ? [game.table] : [])];
    $("#threadLane").innerHTML = visibleThread.length
      ? visibleThread.map((card) => `<div class="thread-card-wrap">${makeCardHTML(card)}</div>`).join("")
      : '<div class="thread-empty">等待第一句<small>任意诗印都可起句</small></div>';

    const slots = Array.from({ length: game.mode.chainCap }, (_, index) => chain[index]);
    $("#chainPreview").innerHTML = `<div class="chain-slots">${slots.map((card, index) => `<span class="${card ? "is-filled" : ""}"><b>${index + 1}</b>${card ? escapeHtml(card.verse.replace(/[，。！？；]/g, "")) : "待选"}</span>`).join("")}</div>`;
    const info = currentTurnInfo();
    $("#pressureMeter span").textContent = `声势 ${info.totalDamage || 0}`;
    $("#pressureMeter").classList.toggle("is-hot", (info.totalDamage || 0) >= 5);
    renderProgress(chain, info);

    let hand = [...game.player.hand];
    if (app.sortHand) hand.sort((left, right) => left.poem.localeCompare(right.poem, "zh-CN") || left.lineNo - right.lineNo);
    $("#playerHand").innerHTML = hand.map((card) => {
      const order = game.selected.indexOf(card.id) + 1;
      const playable = cardIsPlayable(card);
      const discardable = game.active === "player" && game.phase === "exchange" && !game.locked;
      return makeCardHTML(card, {
        interactive: true, selected: order > 0, order, playable,
        discardable, dim: !playable && !discardable && order === 0,
      });
    }).join("");

    const playerCanAct = game.active === "player" && !game.locked && !game.over;
    const exchangeSelected = game.phase === "exchange" ? chain[0] : null;
    $("#playButton").disabled = !playerCanAct || game.phase !== "select" || !chain.length;
    $("#playButton").textContent = chain.length ? `打出 ${chain.length} 张 · ${info.totalDamage}声势` : "打出 0 张";
    $("#clearSelection").disabled = !playerCanAct || !chain.length;
    $("#exchangeButton").disabled = !playerCanAct || game.phase !== "exchange" || !exchangeSelected;
    $("#exchangeButton").textContent = exchangeSelected ? `弃置《${exchangeSelected.poem}》并换韵` : "断句换韵";
    if (game.active !== "player") $("#actionMessage").textContent = "对手正在思考诗脉……";
    else if (game.phase === "exchange") $("#actionMessage").textContent = exchangeSelected ? "将失去1点生命，然后自由起句" : "选择一张红光手牌弃置";
    else if (chain.length) $("#actionMessage").textContent = info.complete ? `成诗！预计造成 ${info.totalDamage} 点伤害` : `已排入 ${chain.length} 张；可继续，也可现在收句`;
    else $("#actionMessage").textContent = game.freeStart ? "自由起句：任意诗牌都能作为第一张" : "请选择一张亮起的诗牌";
    $("#handHint").textContent = game.phase === "exchange" ? "红光牌可弃置；弃牌后本回合仍能正常出牌" : "亮起的牌可以接句；点击顺序就是出牌顺序";
    $("#sortHand").textContent = app.sortHand ? "恢复原顺序" : "按诗分组";
    $("#battleLog").innerHTML = game.logs.map((entry) => `<p class="${entry.type ? `is-${entry.type}` : ""}">${escapeHtml(entry.message)}</p>`).join("");
  }

  function selectHandCard(cardId) {
    const game = app.game;
    if (!game || game.active !== "player" || game.locked || game.over) return;
    const card = game.player.hand.find((item) => item.id === cardId);
    if (!card) return;
    const selectedIndex = game.selected.indexOf(cardId);
    if (selectedIndex >= 0) {
      if (selectedIndex !== game.selected.length - 1) {
        showToast("请从连牌队尾依次撤回。 ");
        return;
      }
      game.selected.pop();
      playUiTone(320);
      renderBattle();
      return;
    }
    if (game.phase === "exchange") {
      game.selected = [cardId];
      playUiTone(260);
      renderBattle();
      return;
    }
    if (game.phase !== "select") return;
    if (!cardIsPlayable(card)) {
      const previous = selectedCards().at(-1) || game.table;
      showToast(previous ? `接不上：当前需要 ${previous.accept.join("／")} 诗印。` : "现在不能选择这张牌。 ");
      return;
    }
    game.selected.push(cardId);
    playUiTone(500 + game.selected.length * 70);
    if (!game.coach.selected) {
      game.coach.selected = true;
      centerCallout("已排入连牌槽 · 可继续或收句");
    }
    renderBattle();
  }

  function validateChain(cards, actorKey) {
    const game = app.game;
    const analysis = ENGINE.analyzeChain(cards, game.table, game.freeStart, game.mode.chainCap);
    return analysis.ok && cards.every((card) => card.owner === actorKey);
  }

  function applyTurnDamage(target, amount) {
    const blocked = Math.min(target.shield, amount);
    target.shield -= blocked;
    target.stats.blocked += blocked;
    const healthDamage = Math.max(0, amount - blocked);
    target.hp = Math.max(0, target.hp - healthDamage);
    return { blocked, healthDamage };
  }

  function battleBurst(kind = "ink") {
    const layer = $("#fxLayer");
    const burst = document.createElement("i");
    burst.className = `fx-burst fx-burst--${kind}`;
    layer.appendChild(burst);
    setTimeout(() => burst.remove(), 900);
    if (kind === "hit") {
      const field = $("#battleField");
      field.classList.remove("is-shaking");
      void field.offsetWidth;
      field.classList.add("is-shaking");
    }
  }

  function commitChain(actorKey, cardIds) {
    const game = app.game;
    if (!game || game.over || game.active !== actorKey || game.phase !== "select" || game.locked) return;
    const actor = game[actorKey];
    const target = game[actorKey === "player" ? "enemy" : "player"];
    const cards = cardIds.map((id) => actor.hand.find((card) => card.id === id)).filter(Boolean);
    if (!validateChain(cards, actorKey)) {
      if (actorKey === "player") showToast("连牌顺序已经变化，请重新选择。 ");
      return;
    }

    game.locked = true;
    game.phase = "resolving";
    stopTurnClock();
    game.turnToken += 1;
    game.selected = [];
    actor.resolving = cards;
    const cardIdSet = new Set(cards.map((card) => card.id));
    actor.hand = actor.hand.filter((card) => !cardIdSet.has(card.id));
    renderBattle();

    const info = ENGINE.calculateTurn(cards, actor.poet);
    actor.stats.cards += cards.length;
    if (info.linked) actor.stats.linked += 1;
    if (info.complete) actor.stats.full += 1;
    actor.shield = clamp(actor.shield + info.guard, 0, game.mode.shieldCap);
    const beforeHeal = actor.hp;
    actor.hp = clamp(actor.hp + info.heal, 0, actor.maxHp);
    actor.stats.healed += actor.hp - beforeHeal;
    const drawn = drawCards(actor, info.draw);
    const damage = applyTurnDamage(target, info.totalDamage);
    actor.stats.damage += damage.healthDamage;

    if (game.table) {
      game.history.push(clone(game.table));
      game.history = game.history.slice(-4);
      game[game.table.owner].discard.push(game.table);
    }
    cards.slice(0, -1).forEach((card) => actor.discard.push(card));
    game.table = cards.at(-1);
    actor.resolving = [];
    game.freeStart = false;

    const subject = actorKey === "player" ? "你" : "对手";
    const linkLabel = info.complete ? `，成诗“${info.fullName || cards[0].poem}”` : info.linked ? "，触发联句" : "";
    addLog(`${subject}连出${cards.length}张${linkLabel}，形成${info.totalDamage}点声势（护盾抵挡${damage.blocked}，生命-${damage.healthDamage}）。`, damage.healthDamage ? "hit" : "good");
    if (info.guard) addLog(`${subject}获得${info.guard}点护盾，当前护盾${actor.shield}。`, "good");
    if (info.heal) addLog(`${subject}恢复${actor.hp - beforeHeal}点生命。`, "good");
    if (drawn) addLog(`${subject}因灵感补入${drawn}张牌。`);

    if (info.complete) {
      centerCallout(`${info.fullName || cards[0].poem} · 成诗！`);
      playBattleTone("full"); battleBurst("gold");
    } else if (info.linked) {
      centerCallout("联句 · 声势 +1");
      playBattleTone("guard"); battleBurst("jade");
    } else {
      playBattleTone("hit"); battleBurst("hit");
    }
    renderBattle();

    if (target.hp <= 0) {
      schedule(() => finishGame(actorKey, `${subject}以诗势击破了最后一点生命。`), 760);
      return;
    }
    schedule(() => finishTurn(actorKey), game.mode.aiDelay + (info.complete ? 650 : 240));
  }

  function performExchange(actorKey, cardId) {
    const game = app.game;
    if (!game || game.active !== actorKey || game.phase !== "exchange" || game.locked) return;
    const actor = game[actorKey];
    const index = actor.hand.findIndex((card) => card.id === cardId);
    if (index < 0) return;
    game.locked = true;
    stopTurnClock();
    game.turnToken += 1;
    const [discarded] = actor.hand.splice(index, 1);
    actor.discard.push(discarded);
    actor.hp = Math.max(0, actor.hp - 1);
    actor.stats.exchanges += 1;
    const subject = actorKey === "player" ? "你" : "对手";
    addLog(`${subject}弃置《${discarded.poem}》一张并失去1点生命，获得自由起句。`, "hit");
    centerCallout("断句换韵 · 自由起句");
    playBattleTone("guard");
    game.selected = [];
    if (!actor.hand.length) drawCards(actor, 1);
    game.freeStart = true;
    game.phase = "select";
    game.locked = false;
    if (actor.hp <= 0) {
      finishGame(actorKey === "player" ? "enemy" : "player", `${subject}在断句换韵时耗尽了生命。`);
      return;
    }
    renderBattle();
    if (actorKey === "enemy") schedule(runAiTurn, game.mode.aiDelay);
    else {
      game.secondsLeft = Math.max(game.secondsLeft, 8);
      startTurnClock();
    }
  }

  function hasLegalCard(side) {
    return side.hand.some((card) => canConnect(app.game.table, card, app.game.freeStart));
  }

  function beginTurn(actorKey, drawAtStart = true) {
    const game = app.game;
    if (!game || game.over) return;
    stopTurnClock();
    game.active = actorKey;
    game.selected = [];
    game.locked = true;
    game.phase = "drawing";
    game.freeStart = !game.table;
    game.turnToken += 1;
    const actor = game[actorKey];
    if (drawAtStart) drawCards(actor, game.mode.draw);
    if (!actor.hand.length) drawCards(actor, 1);

    const legal = hasLegalCard(actor);
    if (!legal && game.table?.lineNo === game.table?.maxLine) {
      game.freeStart = true;
      game.phase = "select";
      addLog(`${actorKey === "player" ? "你" : "对手"}被第四句封章，安全获得自由起句。`, "good");
      centerCallout("封章 · 安全自由起句");
    } else if (!legal && actor.poet === "王维" && !actor.wangUsed) {
      actor.wangUsed = true;
      game.freeStart = true;
      game.phase = "select";
      addLog(`${actorKey === "player" ? "你" : "对手"}触发“行到水穷”，免除本次断句代价。`, "good");
      centerCallout("行到水穷 · 自由起句");
    } else if (!legal) {
      game.phase = "exchange";
      addLog(`${actorKey === "player" ? "你" : "对手"}无牌可接，必须断句换韵。`);
    } else {
      game.phase = "select";
    }
    game.locked = false;
    game.secondsLeft = game.mode.turnSeconds;
    renderBattle();
    if (actorKey === "player") {
      startTurnClock();
      if (!game.coach.turn) {
        game.coach.turn = true;
        schedule(() => centerCallout(game.freeStart ? "自由起句 · 任选一张" : `请接 ${game.table.accept.join("／")} 诗印`), 300);
      }
    } else {
      schedule(runAiTurn, game.mode.aiDelay);
    }
  }

  function finishTurn(actorKey) {
    const game = app.game;
    if (!game || game.over || game.active !== actorKey) return;
    game.locked = true;
    game.phase = "between";
    game.turnToken += 1;
    if (actorKey === "player") {
      beginTurn("enemy", true);
      return;
    }
    if (game.round >= game.mode.roundLimit) {
      finishByScore();
      return;
    }
    game.round += 1;
    beginTurn("player", true);
  }

  function enumeratePaths(hand, table, freeStart, cap) {
    if (typeof ENGINE.findLegalPaths === "function") return ENGINE.findLegalPaths(hand, table, freeStart, cap);
    const paths = [];
    const walk = (path, remaining, previous, free) => {
      if (path.length) paths.push(path);
      if (path.length >= cap) return;
      remaining.forEach((card, index) => {
        if (!canConnect(previous, card, free)) return;
        walk([...path, card], [...remaining.slice(0, index), ...remaining.slice(index + 1)], card, false);
      });
    };
    walk([], hand, table, freeStart);
    return paths;
  }

  function chooseAiPath() {
    const game = app.game;
    const side = game.enemy;
    const paths = enumeratePaths(side.hand, game.table, game.freeStart, game.mode.chainCap);
    if (!paths.length) return [];
    return paths.map((cards) => {
      const info = ENGINE.calculateTurn(cards, side.poet);
      const last = cards.at(-1);
      const replies = game.player.hand.filter((card) => canConnect(last, card, false)).length;
      const pressure = (game.player.hand.length - replies) * .65;
      const survival = info.heal * (side.hp <= 7 ? 1.4 : .25) + info.guard * (side.hp <= 8 ? 1.05 : .3);
      const reserve = cards.length * .28;
      return { cards, score: info.totalDamage * 1.8 + pressure + survival + (info.complete ? 2.2 : info.linked ? .7 : 0) - reserve + Math.random() * .25 };
    }).sort((left, right) => right.score - left.score)[0].cards;
  }

  function chooseAiDiscard() {
    const side = app.game.enemy;
    return [...side.hand].sort((left, right) => {
      const leftScore = ENGINE.effectValue(left) + (left.lineNo === 4 ? 2 : 0);
      const rightScore = ENGINE.effectValue(right) + (right.lineNo === 4 ? 2 : 0);
      return leftScore - rightScore;
    })[0];
  }

  function runAiTurn() {
    const game = app.game;
    if (!game || game.over || game.active !== "enemy" || game.locked || game.modalPause) return;
    if (game.phase === "exchange") {
      const discard = chooseAiDiscard();
      if (discard) performExchange("enemy", discard.id);
      else finishTurn("enemy");
      return;
    }
    if (game.phase !== "select") return;
    const path = chooseAiPath();
    if (!path.length) {
      // 提交前再次验证；AI 只有确实无合法牌时才能换韵。
      if (!hasLegalCard(game.enemy)) {
        game.phase = "exchange";
        renderBattle();
        schedule(runAiTurn, 240);
      }
      return;
    }
    commitChain("enemy", path.map((card) => card.id));
  }

  function startTurnClock() {
    const game = app.game;
    if (!game || game.over || game.active !== "player" || !game.mode.turnSeconds) return;
    if (game.clockTimer) return;
    const token = game.turnToken;
    game.clockTimer = schedule(() => {
      if (!app.game || app.game.turnToken !== token || app.game.active !== "player" || app.game.over) return;
      app.game.clockTimer = null;
      if (app.game.modalPause) {
        startTurnClock();
        return;
      }
      app.game.secondsLeft = Math.max(0, app.game.secondsLeft - 1);
      renderRoundTrack();
      if (app.game.secondsLeft > 0) {
        startTurnClock();
        return;
      }
      const gameNow = app.game;
      if (gameNow.phase === "exchange") {
        const card = selectedCards()[0] || gameNow.player.hand[0];
        if (card) performExchange("player", card.id);
      } else if (gameNow.phase === "select") {
        let cards = selectedCards();
        if (!cards.length) {
          const first = gameNow.player.hand.find(cardIsPlayable);
          if (first) cards = [first];
        }
        if (cards.length) commitChain("player", cards.map((card) => card.id));
      }
      showToast("思考时间结束，系统已完成当前选择。 ");
    }, 1000, false);
  }

  function stopTurnClock() {
    const game = app.game;
    if (!game?.clockTimer) return;
    clearTimeout(game.clockTimer);
    game.timers.delete(game.clockTimer);
    game.clockTimer = null;
  }

  function finishByScore() {
    const game = app.game;
    if (game.player.hp > game.enemy.hp) finishGame("player", `六轮结束，你以 ${game.player.hp}:${game.enemy.hp} 的生命优势获胜。`);
    else if (game.enemy.hp > game.player.hp) finishGame("enemy", `六轮结束，对手以 ${game.enemy.hp}:${game.player.hp} 的生命优势获胜。`);
    else finishGame("draw", `六轮结束，双方均剩 ${game.player.hp} 点生命，本局平分秋色。`);
  }

  function finishGame(winner, reason) {
    const game = app.game;
    if (!game || game.over) return;
    game.over = true;
    game.phase = "over";
    game.locked = true;
    game.finishedAt = Date.now();
    cancelGameTimers(game);
    renderBattle();
    const won = winner === "player";
    const draw = winner === "draw";
    $("#resultSeal").textContent = draw ? "和" : won ? "胜" : "负";
    $("#resultTitle").textContent = draw ? "平分秋色" : won ? "诗成千秋" : "再整诗囊";
    $("#resultText").textContent = reason;
    const seconds = Math.max(1, Math.round((game.finishedAt - game.startedAt) / 1000));
    $("#resultStats").innerHTML = `<div><b>${game.player.stats.cards}</b><small>打出诗牌</small></div><div><b>${game.player.stats.damage}</b><small>生命伤害</small></div><div><b>${game.player.stats.full}</b><small>完整成诗</small></div><div><b>${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}</b><small>对局用时</small></div>`;
    $("#resultModal").hidden = false;
    activateModal("#resultRematch");
    centerCallout(draw ? "平分秋色" : won ? "胜 · 一脉千秋" : "负 · 再整诗囊");
    playBattleTone(won ? "full" : "hit");
  }

  function abandonGame() {
    if (!app.game) return;
    cancelGameTimers(app.game);
    app.game.over = true;
    app.game = null;
    $("#navBattle").disabled = true;
    $("#resultModal").hidden = true;
    releaseModalFocus();
  }

  function startGame() {
    ensureValidSetup();
    if (app.game) cancelGameTimers(app.game);
    const mode = MODES[app.setup.mode];
    const enemyPools = DATA.pools.filter((pool) => pool.poet !== app.setup.poet);
    const enemyPool = enemyPools[Math.floor(Math.random() * enemyPools.length)];
    const enemyPoems = recommendedPoems(enemyPool.poet, mode.poems);
    const game = {
      id: uid("match"), mode, round: 1, active: "player", phase: "ready", locked: true,
      freeStart: true, selected: [], table: null, history: [], logs: [], timers: new Set(),
      turnToken: 0, secondsLeft: mode.turnSeconds, over: false, modalPause: false,
      clockTimer: null,
      startedAt: Date.now(), finishedAt: null, coach: { turn: false, selected: false },
      player: createSide("player", app.setup.poet, app.setup.poems, mode),
      enemy: createSide("enemy", enemyPool.poet, enemyPoems, mode),
    };
    app.game = game;
    drawCards(game.player, mode.initialHand);
    drawCards(game.enemy, mode.initialHand);
    addLog(`对决开始：${game.player.poet} 对阵 ${game.enemy.poet}。`);
    addLog("每张牌形成1点基础声势，按顺序最多连出4张。", "good");
    $("#navBattle").disabled = false;
    $("#resultModal").hidden = true;
    releaseModalFocus();
    routeTo("battle");
    beginTurn("player", false);
    let tutorialSeen = false;
    try { tutorialSeen = localStorage.getItem("poem-card-5.9-tutorial-v2") === "1"; } catch (_) {}
    if (!tutorialSeen) schedule(() => openTutorial(0, "battle"), 450);
  }

  function bindGlobalEvents() {
    document.addEventListener("click", (event) => {
      const routeButton = event.target.closest("[data-route]");
      if (!routeButton || routeButton.disabled) return;
      const targetRoute = routeButton.dataset.route;
      if (app.game && app.route === "battle" && targetRoute !== "battle") {
        if (!app.game.over && !window.confirm("离开将结束当前对局，确定继续吗？")) return;
        abandonGame();
      }
      routeTo(targetRoute);
    });
    $("#homeTutorial").addEventListener("click", () => openTutorial(0, "setup"));
    $("#rulesTutorial").addEventListener("click", () => openTutorial(0, "setup"));
    $("#openRuleQuick").addEventListener("click", () => openTutorial(0, "battle"));
    $("#tutorialSkip").addEventListener("click", () => {
      const after = app.tutorialAfter;
      closeTutorial(true);
      if (after === "setup") routeTo("setup");
    });
    $("#tutorialNext").addEventListener("click", () => {
      if (app.tutorialIndex < TUTORIAL.length - 1) {
        app.tutorialIndex += 1; renderTutorial(); playUiTone(560); return;
      }
      const after = app.tutorialAfter;
      closeTutorial(true);
      if (after === "setup") routeTo("setup");
    });
    $("#autoDeck").addEventListener("click", () => {
      app.setup.poems = recommendedPoems(app.setup.poet, MODES[app.setup.mode].poems);
      saveSetup(); renderSetup(); showToast("已换成推荐牌组。 ");
    });
    $("#startDuel").addEventListener("click", startGame);
    $("#playerHand").addEventListener("click", (event) => {
      const card = event.target.closest("[data-card-id]");
      if (card) selectHandCard(card.dataset.cardId);
    });
    $("#playerHand").addEventListener("keydown", (event) => {
      if (!['Enter', ' '].includes(event.key)) return;
      const card = event.target.closest("[data-card-id]");
      if (!card) return;
      event.preventDefault(); selectHandCard(card.dataset.cardId);
    });
    $("#playButton").addEventListener("click", () => commitChain("player", [...app.game.selected]));
    $("#exchangeButton").addEventListener("click", () => {
      const card = selectedCards()[0];
      if (card) performExchange("player", card.id);
    });
    $("#clearSelection").addEventListener("click", () => {
      if (!app.game || app.game.locked) return;
      app.game.selected = []; renderBattle(); playUiTone(300);
    });
    $("#sortHand").addEventListener("click", () => {
      app.sortHand = !app.sortHand;
      try { localStorage.setItem("poem-card-5.9-sort", app.sortHand ? "1" : "0"); } catch (_) {}
      renderBattle();
    });
    $("#toggleLog").addEventListener("click", () => {
      const log = $("#battleLog");
      log.hidden = !log.hidden;
      $("#toggleLog").textContent = log.hidden ? "展开" : "收起";
    });
    $("#leaveBattle").addEventListener("click", () => {
      if (app.game && !app.game.over && !window.confirm("确定退出当前对局吗？本局进度不会保留。")) return;
      abandonGame(); routeTo("setup");
    });
    $("#resultSetup").addEventListener("click", () => { abandonGame(); routeTo("setup"); });
    $("#resultRematch").addEventListener("click", startGame);
    $("#soundToggle").addEventListener("click", () => {
      soundEnabled = !soundEnabled;
      try { localStorage.setItem("poem-card-5.9-sound", soundEnabled ? "1" : "0"); } catch (_) {}
      $("#soundToggle").textContent = soundEnabled ? "♫" : "♩";
      $("#soundToggle").classList.toggle("is-muted", !soundEnabled);
      if (soundEnabled) playUiTone(520);
    });
    $("#fullscreenToggle").addEventListener("click", async () => {
      try {
        if (!document.fullscreenElement) await document.documentElement.requestFullscreen();
        else await document.exitFullscreen();
      } catch (_) { showToast("当前浏览器未允许全屏。 "); }
    });
    document.addEventListener("keydown", (event) => {
      const openModal = !$("#tutorial").hidden ? $("#tutorial") : (!$("#resultModal").hidden ? $("#resultModal") : null);
      if (openModal && event.key === "Tab") {
        const focusable = $$("button:not(:disabled)", openModal).filter((item) => !item.hidden);
        if (focusable.length) {
          const first = focusable[0];
          const last = focusable.at(-1);
          if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
          else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
        }
        return;
      }
      if (event.key !== "Escape") return;
      if (!$("#tutorial").hidden) { closeTutorial(false); return; }
      if (app.game && app.route === "battle" && !app.game.locked) {
        app.game.selected = []; renderBattle();
      }
    });
  }

  renderHome();
  renderRules();
  ensureValidSetup(!app.setupRestored);
  renderSetup();
  bindGlobalEvents();
  $("#soundToggle").textContent = soundEnabled ? "♫" : "♩";
  window.POEM59_APP_DEBUG = Object.freeze({
    MODES, PASSIVES, normalizedPoemCards, recommendedPoems,
    startGame,
    renderSetup,
    openTutorial,
    closeTutorial,
    beginTurn,
    selectHandCard,
    commitChain,
    performExchange,
    getSetup: () => app.setup,
    getGame: () => app.game,
  });
})();
