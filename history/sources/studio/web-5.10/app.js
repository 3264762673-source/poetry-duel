(() => {
  "use strict";

  const DATA = window.POEM510_DATA;
  const ENGINE = window.POEM510_ENGINE;
  const NET = window.POEM510_NET;
  if (!DATA || !ENGINE || !NET) throw new Error("诗牌5.10数据、规则或联机模块未加载。");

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
  const escapeHtml = (value) => String(value ?? "").replace(/[&<>'"]/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;",
  })[character]);
  const safeFileName = (value) => String(value).replaceAll("·", "_").replaceAll("/", "_");
  const encodedPath = (...parts) => parts.map((part) => encodeURIComponent(part)).join("/");
  let uidIndex = 0;
  const uid = (prefix = "id") => `${prefix}-${Date.now().toString(36)}-${(++uidIndex).toString(36)}`;

  const EFFECT_VIEW = {
    edge: { icon: "锋", name: "锋芒", color: "#ef6259", desc: "削减文心" },
    guard: { icon: "守", name: "风骨", color: "#70bfe3", desc: "获得风骨" },
    inspire: { icon: "采", name: "采思", color: "#f0bb2e", desc: "补入手牌" },
    heal: { icon: "养", name: "养气", color: "#5fc4a7", desc: "恢复文心" },
  };
  const TALENT_META = {
    edge: { icon: "锐", name: "锐意", desc: "前N次锋句伤害+1" },
    guard: { icon: "持", name: "持正", desc: "开局获得N点风骨" },
    harmony: { icon: "犀", name: "灵犀", desc: "前N次和句后摸1张" },
  };
  const TUTORIAL = [
    { icon: "承", title: "先看可接色", text: "中央题句右下角写着可接诗印。你的牌左上角自身诗印只要包含在其中，就能承接打出。", demo: "选牌后会同时预览两边：绿色「后承」可继续点击，蓝色「前引」表示它能排在当前首句之前，金色「双向」表示两边皆通。实际吟诵仍以点击顺序为准。" },
    { icon: "三", title: "普通连携最多三句", text: "只要每句都承接前一句，你可以继续吟诵；连续落下2句且未被驳，收句时追加1点文势。", demo: "普通链最多3张；同诗第一至第三句会点亮第四槽的「引章」提示。" },
    { icon: "章", title: "三句引章，末句自来", text: "同一首诗第一、第二、第三句都成功结算后，系统优先从手牌、再从诗囊自动引出第四句并触发成章。", demo: "前三句仍逐句开放响应，任一句被驳都会取消引章；引出的第四句不可驳。" },
    { icon: "和", title: "同色可以唱和", text: "对手每落下一句，你可以用同色牌和句。和牌效果与目标句效果都正常结算，但不会截断对方。", demo: "每个对手回合只能响应一次：现在唱和，就不能在后面的句子上再驳。" },
    { icon: "驳", title: "相克可以截句", text: "花1雅兴，打出克制目标五行的牌：金克木、木克土、土克水、水克火、火克金。", demo: "驳句取消目标效果、退回尚未落下的后续牌，并把驳牌变成新的公共题句。" },
    { icon: "题", title: "围绕雅题构筑", text: "每巡会出现一个公共雅题。打出带对应意境标签的诗句，可获得1雅兴。六巡后比较文心、成章数与雅兴。", demo: "你已经学会全部基础规则。选择诗人、形态、3点研习和4首诗，即可开始。" },
  ];

  const state = {
    route: "home",
    build: {
      poet: "李白",
      form: "李白-1",
      talents: { edge: 1, guard: 1, harmony: 1 },
      poems: [],
    },
    tutorialIndex: 0,
    tutorialAfter: "build",
    sortHand: false,
    sound: true,
    audio: null,
    game: null,
    net: {
      client: null,
      role: "",
      room: "",
      status: "closed",
      remoteBuild: null,
      stateSeq: 0,
      lastSnapshotSeq: 0,
      lastCommandSeq: 0,
      outgoingCommandSeq: 0,
      snapshotTimer: null,
      lastResponseKey: "",
      autoPassKey: "",
      pending: false,
      resultShownFor: "",
    },
  };

  try {
    const saved = JSON.parse(localStorage.getItem("poem510-build-v1") || "null");
    if (saved && DATA.profiles[saved.poet] && ENGINE.validateTalents(saved.talents).ok) {
      state.build = {
        poet: saved.poet,
        form: saved.form,
        talents: saved.talents,
        poems: Array.isArray(saved.poems) ? saved.poems : [],
      };
    }
    state.sortHand = localStorage.getItem("poem510-sort") === "1";
    state.sound = localStorage.getItem("poem510-sound") !== "0";
  } catch (_) {
    // 隐私模式或本地存储不可用时使用默认值。
  }

  function poolFor(poet) {
    return DATA.pools.find((pool) => pool.poet === poet) || DATA.pools[0];
  }

  function profileFor(poet) {
    return DATA.profiles[poet] || DATA.profiles.李白;
  }

  function formFor(poet, formId) {
    const pool = poolFor(poet);
    return pool.forms.find((form) => form.id === formId) || pool.forms[0];
  }

  function saveBuild() {
    try { localStorage.setItem("poem510-build-v1", JSON.stringify(state.build)); } catch (_) {}
  }

  function recommendedPoems(poet) {
    return poolFor(poet).poems.slice(0, 4).map((poem) => poem.title);
  }

  function ensureBuild() {
    const pool = poolFor(state.build.poet);
    if (!pool.forms.some((form) => form.id === state.build.form)) state.build.form = pool.forms[0].id;
    state.build.poems = state.build.poems.filter((title) => pool.poems.some((poem) => poem.title === title)).slice(0, 4);
    if (!state.build.poems.length) state.build.poems = recommendedPoems(state.build.poet);
    if (!ENGINE.validateTalents(state.build.talents).ok) state.build.talents = { edge: 1, guard: 1, harmony: 1 };
  }

  function portraitPath(poet) {
    return `../assets/portraits/${encodeURIComponent(poet)}.png`;
  }

  function cardArtPath(card) {
    const featured = {
      "苏轼\u0000水调歌头·节选": "../assets/card_art/%E8%8B%8F%E8%BD%BC/%E6%B0%B4%E8%B0%83%E6%AD%8C%E5%A4%B4_%E6%98%8E%E6%9C%88%E5%87%A0%E6%97%B6%E6%9C%89.png",
      "苏轼\u0000念奴娇·赤壁怀古·节选": "../assets/card_art/%E8%8B%8F%E8%BD%BC/%E5%BF%B5%E5%A5%B4%E5%A8%87_%E8%B5%A4%E5%A3%81%E6%80%80%E5%8F%A4.png",
      "李清照\u0000如梦令·常记溪亭日暮": "../assets/card_art/%E6%9D%8E%E6%B8%85%E7%85%A7/%E5%A6%82%E6%A2%A6%E4%BB%A4_%E5%B8%B8%E8%AE%B0%E6%BA%AA%E4%BA%AD%E6%97%A5%E6%9A%AE.png",
      "李清照\u0000声声慢·节选": "../assets/card_art/%E6%9D%8E%E6%B8%85%E7%85%A7/%E5%A3%B0%E5%A3%B0%E6%85%A2_%E5%AF%BB%E5%AF%BB%E8%A7%85%E8%A7%85.png",
    };
    const featuredPath = featured[`${card.poet}\u0000${card.poem}`];
    if (featuredPath) return featuredPath;
    if (!["苏轼", "李清照"].includes(card.poet)) {
      const file = `${safeFileName(card.poem)}_${String(card.lineNo).padStart(2, "0")}.svg`;
      return `../assets/art/verses/${encodedPath(card.poet, file)}`;
    }
    const color = (DATA.colorHex[card.color] || "#d9a84f").replace("#", "%23");
    const tag = encodeURIComponent((card.tags && card.tags[0]) || card.color);
    const line = encodeURIComponent(String(card.lineNo));
    return `data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 600 900'%3E%3Crect width='600' height='900' fill='%230c1014'/%3E%3Ccircle cx='430' cy='250' r='230' fill='${color}' opacity='.18'/%3E%3Cpath d='M-40 650Q140 430 270 600T650 490V920H-40Z' fill='${color}' opacity='.2'/%3E%3Cpath d='M-30 710Q170 510 310 650T670 550' fill='none' stroke='%23d8d4c9' opacity='.22' stroke-width='13'/%3E%3Ctext x='470' y='160' fill='${color}' opacity='.62' font-size='110' font-family='serif'%3E${tag}%3C/text%3E%3Ctext x='70' y='790' fill='%23fff' opacity='.12' font-size='300' font-family='serif'%3E${line}%3C/text%3E%3C/svg%3E`;
  }

  function normalizedPoemCards(poet, poem, owner, poemIndex) {
    return poem.cards.map((line, index) => {
      const next = index < poem.cards.length - 1 ? [poem.cards[index + 1].color] : [];
      const accept = unique([...next, ...(line.extraAccept || [])]);
      if (!accept.length) accept.push(poem.cards[0].color);
      return {
        id: uid(owner), owner, poet, poem: poem.title, poemIndex,
        lineNo: index + 1, maxLine: poem.cards.length,
        verse: line.verse, color: line.color, accept,
        type: line.type, originalType: line.type, originalValue: Number(line.value) || 0,
        tags: [...(poem.tags || [])], full: clone(poem.full || {}),
      };
    });
  }

  function buildDeck(owner, poet, titles) {
    const pool = poolFor(poet);
    return shuffle(pool.poems.filter((poem) => titles.includes(poem.title)).flatMap((poem) => normalizedPoemCards(poet, poem, owner, pool.poems.indexOf(poem))));
  }

  function effectView(card) {
    return EFFECT_VIEW[ENGINE.effectFamily(card)] || EFFECT_VIEW.edge;
  }

  function effectTooltip(card) {
    const value = ENGINE.effectValue(card);
    if (card.originalType === "seek") return `采思${value}：优先从诗囊寻找同诗诗句`;
    if (card.originalType === "pierce") return `锋芒${value}：旧版破军已归入锋`;
    if (card.originalType === "chainatk") return `锋芒${value}：旧版势已归入锋`;
    if (card.originalType === "shred") return `锋芒${value}：旧版裂甲已归入锋`;
    return `${effectView(card).name}${value}：${effectView(card).desc}`;
  }

  function connectionGuideCopy(guide) {
    if (!guide || guide.kind === "none") return null;
    if (guide.freeStart) return { kind: "after", label: "◎ 自由起句", reason: `桌面无连接限制，${guide.candidateColor}诗印可直接起句` };
    const afterReason = `尾句可接${guide.tailAccept.join("／")}，${guide.candidateColor}诗印命中`;
    const beforeReason = `此牌可接${guide.candidateAccept.join("／")}，首句${guide.headColor}诗印命中`;
    if (guide.kind === "both") return { kind: "both", label: "⇄ 双向", reason: `${afterReason}；${beforeReason}` };
    if (guide.kind === "before") return { kind: "before", label: "前引 →", reason: beforeReason };
    return { kind: "after", label: "→ 后承", reason: afterReason };
  }

  function makeCardHTML(card, options = {}) {
    if (!card) return "";
    const view = effectView(card);
    const classes = ["poem-card"];
    ["playable", "selected", "dim", "discardable", "harmony", "refute"].forEach((key) => {
      if (options[key]) classes.push(`is-${key}`);
    });
    const guide = connectionGuideCopy(options.connectionGuide);
    if (guide) classes.push(`is-connect-${guide.kind}`);
    const accept = card.accept.length
      ? card.accept.map((color) => `<i style="--accept-color:${DATA.colorHex[color]}">${escapeHtml(color)}</i>`).join("")
      : "<span>任意</span>";
    const badge = options.order ? `<span class="poem-card__badge">${options.order}</span>` : "";
    const guideBadge = guide ? `<span class="poem-card__guide"><b>${escapeHtml(guide.label)}</b><small>${escapeHtml(guide.reason)}</small></span>` : "";
    const interaction = options.interactive ? ` role="button" tabindex="0" aria-pressed="${Boolean(options.selected)}"` : "";
    const guideAttributes = guide ? ` data-connect-guide="${guide.kind}" title="${escapeHtml(guide.reason)}" aria-label="${escapeHtml(`${card.poem}第${card.lineNo}句，${guide.label}：${guide.reason}`)}"` : "";
    return `<article class="${classes.join(" ")}" data-card-id="${escapeHtml(card.id)}"${interaction}${guideAttributes} style="--card-color:${DATA.colorHex[card.color]};--effect-color:${view.color}">
      <div class="poem-card__art" style="background-image:url('${cardArtPath(card)}')"></div>
      <div class="poem-card__head"><span class="poem-card__color">${escapeHtml(card.color)}</span><span class="poem-card__line">${String(card.lineNo).padStart(2, "0")} / 04</span></div>
      <div class="poem-card__title">${escapeHtml(card.poem)}</div>
      <div class="poem-card__verse">${escapeHtml(card.verse)}</div>
      <span class="poem-card__tag">${escapeHtml((card.tags || []).slice(0, 2).join(" · "))}</span>
      <div class="poem-card__foot"><div class="poem-card__effect" title="${escapeHtml(effectTooltip(card))}">${view.icon}${ENGINE.effectValue(card)}</div><div class="poem-card__accept"><span>接</span>${accept}</div></div>
      ${guideBadge}
      ${badge}
    </article>`;
  }

  function routeTo(route) {
    if (route === "battle" && !state.game) return;
    if (state.game && !state.game.over && (state.game.netHost || state.game.netGuest) && route !== "battle") {
      showToast("远程对局进行中；请使用场内退出按钮结束联机对局。");
      return;
    }
    if (state.game && !state.game.over) state.game.paused = route !== "battle";
    state.route = route;
    $$(".screen").forEach((screen) => screen.classList.toggle("is-active", screen.dataset.screen === route));
    $$(".main-nav [data-route]").forEach((button) => button.classList.toggle("is-active", button.dataset.route === route));
    if (route === "build") renderBuild();
    if (route === "battle") renderBattle();
    window.scrollTo({ top: 0, behavior: "smooth" });
    tone("route");
  }

  function renderBuild() {
    ensureBuild();
    const pool = poolFor(state.build.poet);
    const profile = profileFor(state.build.poet);
    const selectedForm = formFor(state.build.poet, state.build.form);
    const talents = ENGINE.validateTalents(state.build.talents);

    $("#poetGrid").innerHTML = DATA.pools.map((item, index) => `<button type="button" class="poet-option ${item.poet === state.build.poet ? "is-selected" : ""}" data-poet="${escapeHtml(item.poet)}"><i>OP-${String(index + 1).padStart(2, "0")}</i><b>${escapeHtml(item.poet)}</b><span>${escapeHtml(item.profile.role)}</span></button>`).join("");
    $("#formGrid").innerHTML = pool.forms.map((form) => `<button type="button" class="form-option ${form.id === state.build.form ? "is-selected" : ""}" data-form="${escapeHtml(form.id)}"><i>${escapeHtml(DATA.styleMeta[form.style].name[0])}</i><div><b>${escapeHtml(form.name)} · ${escapeHtml(DATA.styleMeta[form.style].name)}</b><span>${escapeHtml(form.flavor)}</span><small>${escapeHtml(form.effect.desc)}</small></div></button>`).join("");
    $("#talentGrid").innerHTML = Object.entries(TALENT_META).map(([key, meta]) => `<article class="talent-node"><i>${meta.icon}</i><div><h3>${meta.name}</h3><p>${meta.desc}</p></div><div class="talent-controls"><b>${state.build.talents[key]}</b><button type="button" data-talent="${key}" data-delta="-1">−</button><button type="button" data-talent="${key}" data-delta="1">＋</button></div></article>`).join("");
    $("#poemGrid").innerHTML = pool.poems.map((item, index) => {
      const selected = state.build.poems.includes(item.title);
      const colors = unique(item.cards.map((card) => card.color));
      return `<button type="button" class="poem-option ${selected ? "is-selected" : ""}" data-poem="${escapeHtml(item.title)}" style="--poem-color:${DATA.colorHex[item.cards[0].color]}"><span>POEM ${String(index + 1).padStart(2, "0")}</span><h3>${escapeHtml(item.title)}</h3><p>${escapeHtml(item.cards[0].verse)}</p><small>${escapeHtml(item.tags.join(" · "))}　/　${escapeHtml(colors.join("→"))}</small></button>`;
    }).join("");
    const tags = unique(pool.poems.filter((poem) => state.build.poems.includes(poem.title)).flatMap((poem) => poem.tags));
    $("#poemCounter").textContent = `${state.build.poems.length} / 4`;
    $("#tagCounter").textContent = tags.length ? `意境覆盖：${tags.join(" · ")}` : "等待选择";

    $("#loadoutPortrait").style.backgroundImage = `linear-gradient(0deg,#0c0f12,transparent 70%),url('${portraitPath(state.build.poet)}')`;
    $("#loadoutPortrait").innerHTML = `<span>${escapeHtml(state.build.poet[0])}</span>`;
    $("#loadoutName").textContent = state.build.poet;
    $("#loadoutRole").textContent = profile.role;
    $("#loadoutPassive").innerHTML = `<b>${escapeHtml(profile.passive.name)}</b><span>${escapeHtml(profile.passive.desc)}</span>`;
    $("#loadoutForm").innerHTML = `<b>${escapeHtml(selectedForm.name)} · ${escapeHtml(DATA.styleMeta[selectedForm.style].name)}</b><span>${escapeHtml(selectedForm.effect.desc)}</span>`;
    $("#loadoutTalents").innerHTML = Object.entries(TALENT_META).map(([key, meta]) => `<span>${meta.name} <b>${state.build.talents[key]}</b></span>`).join("");
    $("#loadoutDeck").innerHTML = state.build.poems.map((title) => `<span>${escapeHtml(title)}</span>`).join("") || "<span>尚未选诗</span>";

    const valid = state.build.poems.length === 4 && talents.ok && selectedForm;
    const progress = [state.build.poet, selectedForm, talents.ok, state.build.poems.length === 4].filter(Boolean).length;
    $("#buildProgress").style.setProperty("--progress", `${progress * 25}%`);
    $("#buildStatus").textContent = valid ? "可以出阵" : `完成 ${progress} / 4`;
    $("#confirmBuild").disabled = !valid;
    saveBuild();
  }

  function changePoet(poet) {
    const pool = poolFor(poet);
    state.build.poet = poet;
    state.build.form = pool.forms[0].id;
    state.build.poems = recommendedPoems(poet);
    tone("select");
    renderBuild();
  }

  function changeTalent(key, delta) {
    const next = { ...state.build.talents, [key]: clamp(state.build.talents[key] + delta, 0, ENGINE.RULES.talentCap) };
    if (Object.values(next).reduce((sum, value) => sum + value, 0) > ENGINE.RULES.talentPoints) {
      showToast("研习点共3点，单系最多2点。");
      return;
    }
    state.build.talents = next;
    tone(delta > 0 ? "select" : "back");
    renderBuild();
  }

  function togglePoem(title) {
    const index = state.build.poems.indexOf(title);
    if (index >= 0) state.build.poems.splice(index, 1);
    else if (state.build.poems.length < 4) state.build.poems.push(title);
    else {
      showToast("诗囊固定选择4首诗；请先取消一首。");
      return;
    }
    tone(index >= 0 ? "back" : "select");
    renderBuild();
  }

  function openConfirm() {
    if (state.build.poems.length !== 4 || !ENGINE.validateTalents(state.build.talents).ok) return;
    const profile = profileFor(state.build.poet);
    const form = formFor(state.build.poet, state.build.form);
    $("#confirmSummary").innerHTML = `<div class="confirm-grid"><div class="confirm-portrait" style="background-image:url('${portraitPath(state.build.poet)}')"></div><div class="confirm-details"><div><span>诗人 / 被动</span><b>${escapeHtml(state.build.poet)} · ${escapeHtml(profile.passive.name)}</b></div><div><span>形态</span><b>${escapeHtml(form.name)} · ${escapeHtml(form.effect.desc)}</b></div><div><span>研习</span><b>锐意${state.build.talents.edge} / 持正${state.build.talents.guard} / 灵犀${state.build.talents.harmony}</b></div><div><span>诗囊 / 16张</span><b>${escapeHtml(state.build.poems.join("、"))}</b></div></div></div>`;
    openModal("#confirmModal");
  }

  function openModal(selector) {
    const modal = $(selector);
    if (!modal) return;
    modal.hidden = false;
    if (state.game && !state.game.netHost && !state.game.netGuest) state.game.paused = true;
    setTimeout(() => $("button:not(:disabled)", modal)?.focus(), 20);
  }

  function closeModal(selector) {
    const modal = $(selector);
    if (!modal) return;
    modal.hidden = true;
    if (state.game && !state.game.netHost && !state.game.netGuest) state.game.paused = false;
  }

  function openTutorial(after = "build") {
    state.tutorialAfter = after;
    state.tutorialIndex = 0;
    renderTutorial();
    openModal("#tutorialModal");
  }

  function renderTutorial() {
    const item = TUTORIAL[state.tutorialIndex];
    $("#tutorialStep").innerHTML = `<i></i> GUIDE ${String(state.tutorialIndex + 1).padStart(2, "0")} / ${String(TUTORIAL.length).padStart(2, "0")}`;
    $("#tutorialTitle").textContent = item.title;
    $("#tutorialText").textContent = item.text;
    $("#tutorialDemo").textContent = item.demo;
    $("#tutorialVisual").innerHTML = `<b>${item.icon}</b><span>${["CONNECT", "CHAIN", "COMPLETE", "HARMONY", "REFUTE", "TOPIC"][state.tutorialIndex]}</span>`;
    $("#tutorialDots").innerHTML = TUTORIAL.map((_, index) => `<i class="${index === state.tutorialIndex ? "is-active" : ""}"></i>`).join("");
    $("#nextTutorial").textContent = state.tutorialIndex === TUTORIAL.length - 1 ? (state.tutorialAfter === "battle" ? "继续对决" : "开始构筑") : "下一步";
  }

  function nextTutorial() {
    if (state.tutorialIndex < TUTORIAL.length - 1) {
      state.tutorialIndex += 1;
      tone("select");
      renderTutorial();
      return;
    }
    closeModal("#tutorialModal");
    if (state.tutorialAfter !== "battle") routeTo("build");
  }

  function currentBuildPacket() {
    ensureBuild();
    return clone({
      poet: state.build.poet,
      form: state.build.form,
      talents: state.build.talents,
      poems: state.build.poems,
    });
  }

  function validateRemoteBuild(candidate) {
    if (!candidate || typeof candidate !== "object") return { ok: false, message: "对方构筑数据缺失。" };
    const pool = DATA.pools.find((item) => item.poet === candidate.poet);
    if (!pool) return { ok: false, message: "对方选择了不存在的诗人。" };
    if (!pool.forms.some((form) => form.id === candidate.form)) return { ok: false, message: "对方形态无效。" };
    const talentResult = ENGINE.validateTalents(candidate.talents);
    if (!talentResult.ok) return { ok: false, message: `对方研习点无效：${talentResult.message}` };
    const poems = Array.isArray(candidate.poems) ? unique(candidate.poems.map(String)) : [];
    if (poems.length !== 4 || poems.some((title) => !pool.poems.some((poem) => poem.title === title))) {
      return { ok: false, message: "对方诗囊必须由该诗人的4首有效诗组成。" };
    }
    return { ok: true, build: { poet: pool.poet, form: candidate.form, talents: clone(candidate.talents), poems } };
  }

  function updateNetworkStatus(info) {
    const status = info?.state || "closed";
    const message = info?.message || "尚未连接。";
    state.net.status = status;
    const online = ["online", "waiting", "handshake", "connecting"].includes(status);
    const button = $("#onlineButton");
    button.dataset.state = status;
    $("#networkLabel").textContent = state.net.role ? `${state.net.role === "host" ? "房主" : "客方"} · ${state.net.room || "联机"}` : "远程联机";
    $("#networkSubLabel").textContent = status === "online" ? `ONLINE${Number.isFinite(info?.latency) ? ` / ${info.latency}MS` : ""}` : status.toUpperCase();
    const panel = $("#onlineStatus");
    panel.dataset.state = status;
    panel.innerHTML = `<i></i><div><b>${escapeHtml(status === "online" ? "双方在线 · 构筑同步完成" : message)}</b><span>${escapeHtml(status === "online" ? `${state.net.role === "host" ? "你是房主，负责权威结算。" : "你是客方，出牌将提交房主校验。"}` : `房间 ${state.net.room || "—"} · 协议${NET.RELAY_PROTOCOL} · 游戏${NET.GAME_VERSION}`)}</span></div>`;
    $("#disconnectNet").disabled = !online && !["error", "timeout", "peer_disconnected"].includes(status);
    $("#hostRoom").disabled = online;
    $("#joinRoom").disabled = online;
    $("#relayUrl").disabled = online;
    $("#roomCode").disabled = online;
  }

  function sendNetworkHello() {
    if (!state.net.client?.connected) return;
    state.net.client.send({ type: "hello", role: state.net.role, build: currentBuildPacket(), ready: true });
  }

  function connectNetwork(role) {
    if (state.game && !state.game.over) {
      showToast("当前对局仍在进行；请先退出后再建立新联机房间。");
      return;
    }
    const local = validateRemoteBuild(currentBuildPacket());
    if (!local.ok) return showToast(local.message);
    const url = $("#relayUrl").value.trim();
    const room = NET.cleanRoom($("#roomCode").value);
    if (!room) return showToast("请输入由字母、数字、下划线或短横线组成的房间号。");
    state.net.role = role;
    state.net.room = room;
    state.net.remoteBuild = null;
    state.net.lastSnapshotSeq = 0;
    state.net.lastCommandSeq = 0;
    state.net.outgoingCommandSeq = 0;
    state.net.pending = false;
    try { localStorage.setItem("poem510-relay", url); localStorage.setItem("poem510-room", room); } catch (_) {}
    try { state.net.client.connect(url, role, room); }
    catch (error) { updateNetworkStatus({ state: "error", message: error.message }); tone("deny"); }
  }

  function disconnectNetwork() {
    state.net.client?.disconnect();
    state.net.remoteBuild = null;
    state.net.pending = false;
    state.net.lastResponseKey = "";
    if (state.game?.netHost || state.game?.netGuest) {
      state.game.paused = true;
      callout("联机已断开 · 对局暂停");
      renderBattle();
    }
  }

  function mapSideKey(key) {
    if (key === "player") return "enemy";
    if (key === "enemy") return "player";
    return key;
  }

  function mapCardForGuest(card) {
    if (!card) return null;
    const result = clone(card);
    result.owner = mapSideKey(result.owner);
    return result;
  }

  function hiddenCardForGuest(card, owner, index, zone) {
    return { id: `hidden-${zone}-${index}-${card?.id || "card"}`, owner, hidden: true };
  }

  function sideSnapshotForGuest(side, guestOwn) {
    const mappedOwner = mapSideKey(side.key);
    return {
      key: mappedOwner,
      poet: side.poet,
      profile: clone(side.profile),
      form: clone(side.form),
      talents: clone(side.talents),
      heart: side.heart,
      maxHeart: side.maxHeart,
      guard: side.guard,
      elegance: side.elegance,
      deck: side.deck.map((card, index) => hiddenCardForGuest(card, mappedOwner, index, "deck")),
      hand: guestOwn ? side.hand.map(mapCardForGuest) : side.hand.map((card, index) => hiddenCardForGuest(card, mappedOwner, index, "hand")),
      discard: side.discard.map((card, index) => hiddenCardForGuest(card, mappedOwner, index, "discard")),
      talentEdgeLeft: side.talentEdgeLeft,
      talentHarmonyLeft: side.talentHarmonyLeft,
      flags: clone(side.flags),
      stats: clone(side.stats),
      autoFourthAvailablePoems: guestOwn ? unique([...side.hand, ...side.deck].filter((card) => card.lineNo === 4).map((card) => card.poem)) : [],
    };
  }

  function snapshotForGuest(game) {
    const actorIsGuest = game.turnPlan?.actorKey === "enemy";
    const publiclyRevealedTriplet = game.turnPlan ? ENGINE.isOpeningTriplet([...game.turnPlan.resolved, ...(game.current ? [game.current] : [])]) : false;
    const mapQueueCard = actorIsGuest ? mapCardForGuest : (card, index) => hiddenCardForGuest(card, "enemy", index, "queue");
    const turnPlan = game.turnPlan ? {
      actorKey: mapSideKey(game.turnPlan.actorKey),
      cards: actorIsGuest ? game.turnPlan.cards.map(mapCardForGuest) : game.turnPlan.cards.map((card, index) => hiddenCardForGuest(card, "enemy", index, "plan")),
      resolved: game.turnPlan.resolved.map(mapCardForGuest),
      complete: game.turnPlan.complete,
      mixed: game.turnPlan.mixed,
      interrupted: game.turnPlan.interrupted,
      autoFourthEligible: Boolean(actorIsGuest ? game.turnPlan.autoFourthEligible : publiclyRevealedTriplet),
      autoFourthTriggered: Boolean(game.turnPlan.autoFourthTriggered),
    } : null;
    return {
      id: game.id,
      round: game.round,
      active: mapSideKey(game.active),
      phase: game.phase,
      over: game.over,
      paused: false,
      locked: game.locked,
      freeStart: game.freeStart,
      selected: [],
      queue: game.queue.map(mapQueueCard),
      current: mapCardForGuest(game.current),
      table: mapCardForGuest(game.table),
      history: game.history.map(mapCardForGuest),
      logs: clone(game.logs),
      responseUsed: game.responseUsed,
      responseSeconds: game.responseSeconds,
      responseDeadline: game.responseDeadline || 0,
      topic: game.topic,
      topicClaimed: { player: game.topicClaimed.enemy, enemy: game.topicClaimed.player },
      turnPlan,
      turnToken: game.turnToken,
      startedAt: game.startedAt,
      finishedAt: game.finishedAt,
      winner: mapSideKey(game.winner),
      resultReason: game.resultReason || "",
      player: sideSnapshotForGuest(game.enemy, true),
      enemy: sideSnapshotForGuest(game.player, false),
      netHost: false,
      netGuest: true,
    };
  }

  function broadcastHostSnapshot() {
    const game = state.game;
    if (!game?.netHost || !state.net.client?.connected) return;
    state.net.stateSeq += 1;
    state.net.client.send({ type: "state", stateSeq: state.net.stateSeq, snapshot: snapshotForGuest(game) });
  }

  function queueHostSnapshot() {
    if (!state.game?.netHost || state.net.snapshotTimer) return;
    state.net.snapshotTimer = setTimeout(() => {
      state.net.snapshotTimer = null;
      broadcastHostSnapshot();
    }, 0);
  }

  function syncGuestResponseDock() {
    const game = state.game;
    const mayRespond = game?.netGuest && game.phase === "response" && game.turnPlan?.actorKey === "enemy" && !game.responseUsed && game.current;
    if (!mayRespond) {
      state.net.lastResponseKey = "";
      closeResponseDock();
      return;
    }
    const key = `${game.id}:${game.turnToken}:${game.current.id}`;
    if (key === state.net.lastResponseKey) return;
    state.net.lastResponseKey = key;
    const options = responseOptions("player", game.current);
    if (options.length) openResponseDock(options);
    else if (state.net.autoPassKey !== key) {
      state.net.autoPassKey = key;
      sendRemoteCommand("pass_response", {});
    }
  }

  function applyGuestSnapshot(packet) {
    const sequence = Number(packet?.stateSeq || 0);
    if (!sequence || sequence <= state.net.lastSnapshotSeq || !packet?.snapshot?.id) return;
    state.net.lastSnapshotSeq = sequence;
    state.net.pending = false;
    if (state.game?.responseInterval) clearInterval(state.game.responseInterval);
    if (state.game?.timers instanceof Set) state.game.timers.forEach((timer) => clearTimeout(timer));
    const game = clone(packet.snapshot);
    game.timers = new Set();
    game.responseInterval = null;
    game.netHost = false;
    game.netGuest = true;
    state.game = game;
    state.net.lastResponseKey = "";
    $("#navBattle").disabled = false;
    if (!$("#resultModal").hidden && !game.over) closeModal("#resultModal");
    if (!$("#onlineModal").hidden) closeModal("#onlineModal");
    if (state.route !== "battle") routeTo("battle");
    else renderBattle();
    syncGuestResponseDock();
    if (game.over && state.net.resultShownFor !== `${game.id}:${game.finishedAt}`) {
      state.net.resultShownFor = `${game.id}:${game.finishedAt}`;
      presentResult(game.winner, game.resultReason || "权威对局已经结束。");
    }
  }

  function sendRemoteCommand(action, details = {}) {
    const game = state.game;
    if (!game?.netGuest || !state.net.client?.connected || state.net.pending) return false;
    state.net.outgoingCommandSeq += 1;
    const sent = state.net.client.send({
      type: "command",
      action,
      commandSeq: state.net.outgoingCommandSeq,
      turnToken: game.turnToken,
      ...details,
    });
    if (sent) {
      state.net.pending = true;
      game.locked = true;
      renderBattle();
    }
    return sent;
  }

  function rejectRemoteCommand(reason) {
    state.net.client?.send({ type: "command_error", reason, stateSeq: state.net.stateSeq });
    broadcastHostSnapshot();
  }

  function handleRemoteCommand(payload) {
    const game = state.game;
    if (state.net.role !== "host" || !game?.netHost || game.over || game.paused) return rejectRemoteCommand("权威对局当前不可操作。");
    const commandSeq = Number(payload.commandSeq || 0);
    if (!commandSeq || commandSeq <= state.net.lastCommandSeq) return;
    state.net.lastCommandSeq = commandSeq;
    if (Number(payload.turnToken) !== game.turnToken) return rejectRemoteCommand("指令已过期，请等待最新局面同步。");
    if (payload.action === "commit") {
      if (game.active !== "enemy" || game.phase !== "select" || game.locked) return rejectRemoteCommand("当前不是客方落句阶段。");
      const ids = Array.isArray(payload.ids) ? payload.ids.map(String) : [];
      if (!ids.length || ids.length > 4 || unique(ids).length !== ids.length) return rejectRemoteCommand("提交的连携数量无效。");
      const cards = ids.map((id) => game.enemy.hand.find((card) => card.id === id));
      if (cards.some((card) => !card)) return rejectRemoteCommand("提交的诗句不在客方手牌中。");
      const analysis = ENGINE.analyzeChain(cards, game.table, game.freeStart);
      if (!analysis.ok || cards.some((card) => card.owner !== "enemy")) return rejectRemoteCommand(analysis.message || "客方连携校验失败。");
      commitSelected("enemy", cards);
      return;
    }
    if (payload.action === "exchange") {
      if (game.active !== "enemy" || game.phase !== "exchange" || game.locked) return rejectRemoteCommand("当前不能换韵。");
      const cardId = String(payload.cardId || "");
      if (!game.enemy.hand.some((card) => card.id === cardId)) return rejectRemoteCommand("换韵牌不在客方手牌中。");
      performExchange("enemy", cardId);
      return;
    }
    if (payload.action === "response") {
      if (game.phase !== "response" || game.turnPlan?.actorKey !== "player") return rejectRemoteCommand("当前没有客方响应窗口。");
      if (!["harmony", "refute"].includes(payload.kind)) return rejectRemoteCommand("响应类型无效。");
      const cardId = String(payload.cardId || "");
      const card = game.enemy.hand.find((item) => item.id === cardId);
      const allowed = payload.kind === "harmony"
        ? ENGINE.canHarmony(card, game.current, game.responseUsed)
        : ENGINE.canRefute(card, game.current, game.enemy.elegance, game.responseUsed);
      if (!allowed) return rejectRemoteCommand("该牌不能用于当前响应。");
      performResponse("enemy", payload.kind, cardId);
      return;
    }
    if (payload.action === "pass_response") {
      if (game.phase !== "response" || game.turnPlan?.actorKey !== "player") return rejectRemoteCommand("当前没有可跳过的响应窗口。");
      addLog("客方选择不响应，保留本回合的对令机会。 ");
      schedule(settleCurrentVerse, 120);
      return;
    }
    rejectRemoteCommand("未知联机指令。");
  }

  function handleNetworkPayload(payload) {
    if (payload.type === "hello") {
      const result = validateRemoteBuild(payload.build);
      if (!result.ok) {
        state.net.client?.send({ type: "reject", reason: result.message });
        updateNetworkStatus({ state: "error", message: result.message });
        return;
      }
      state.net.remoteBuild = result.build;
      updateNetworkStatus({ state: "online", message: `已校验${result.build.poet}的构筑。` });
      state.net.client?.send({ type: "ready", build: currentBuildPacket() });
      if (state.net.role === "host" && (!state.game || state.game.over)) startGame(result.build, { onlineHost: true });
      return;
    }
    if (payload.type === "ready") {
      const result = validateRemoteBuild(payload.build);
      if (result.ok) state.net.remoteBuild = result.build;
      return;
    }
    if (payload.type === "state" && state.net.role === "guest") return applyGuestSnapshot(payload);
    if (payload.type === "command" && state.net.role === "host") return handleRemoteCommand(payload);
    if (payload.type === "command_error" && state.net.role === "guest") {
      state.net.pending = false;
      showToast(payload.reason || "房主拒绝了该指令。");
      tone("deny");
      return;
    }
    if (payload.type === "reject") {
      updateNetworkStatus({ state: "error", message: payload.reason || "对方拒绝连接。" });
      return;
    }
    if (payload.type === "abort" && (state.game?.netHost || state.game?.netGuest)) {
      state.game.paused = true;
      closeResponseDock();
      callout("对方已离开 · 对局暂停");
      showToast(payload.reason || "对方已退出远程对局。");
      renderBattle();
      return;
    }
    if (payload.type === "rematch_request" && state.net.role === "host" && state.game?.over && state.net.remoteBuild) {
      startGame(state.net.remoteBuild, { onlineHost: true });
    }
  }

  function initNetwork() {
    state.net.client = NET.createClient({
      onStatus: (info) => updateNetworkStatus(info),
      onEvent: (event) => {
        if (event.type === "joined" || event.type === "peer_joined") sendNetworkHello();
        if (event.type === "payload") handleNetworkPayload(event.payload);
        if (["disconnected", "peer_disconnected"].includes(event.type) && (state.game?.netHost || state.game?.netGuest)) {
          state.game.paused = true;
          closeResponseDock();
          callout("连接中断 · 权威对局暂停");
          showToast("远程连接已中断；为避免局面分叉，对局已暂停。");
          renderBattle();
        }
      },
    });
    try {
      $("#relayUrl").value = localStorage.getItem("poem510-relay") || $("#relayUrl").value;
      $("#roomCode").value = localStorage.getItem("poem510-room") || $("#roomCode").value;
    } catch (_) {}
    updateNetworkStatus({ state: "closed", message: "尚未连接" });
  }

  function createSide(key, poet, formId, talents, titles) {
    const form = formFor(poet, formId);
    const openingGuard = clamp((form.style === "guard" ? 1 : 0) + talents.guard + (poet === "杜甫" ? 1 : 0), 0, ENGINE.RULES.maxGuard);
    return {
      key, poet, profile: profileFor(poet), form, talents: clone(talents),
      heart: ENGINE.RULES.maxHeart, maxHeart: ENGINE.RULES.maxHeart,
      guard: openingGuard, elegance: ENGINE.RULES.initialElegance,
      deck: buildDeck(key, poet, titles), hand: [], discard: [],
      talentEdgeLeft: talents.edge, talentHarmonyLeft: talents.harmony,
      flags: {},
      stats: { played: 0, damage: 0, blocked: 0, healed: 0, full: 0, harmony: 0, refute: 0, topics: 0, exchanged: 0, autoChapter: 0, autoFromDeck: 0 },
    };
  }

  function pickEnemyBuild() {
    const options = DATA.pools.filter((pool) => pool.poet !== state.build.poet);
    const pool = options[Math.floor(Math.random() * options.length)];
    const form = pool.forms[Math.floor(Math.random() * pool.forms.length)];
    const talentSets = [{ edge: 2, guard: 1, harmony: 0 }, { edge: 1, guard: 1, harmony: 1 }, { edge: 0, guard: 1, harmony: 2 }];
    return { poet: pool.poet, form: form.id, talents: clone(talentSets[Math.floor(Math.random() * talentSets.length)]), poems: recommendedPoems(pool.poet) };
  }

  function startGame(enemyOverride = null, { onlineHost = false } = {}) {
    ensureBuild();
    closeModal("#confirmModal");
    closeModal("#onlineModal");
    if (state.game) cancelTimers(state.game);
    const enemyBuild = enemyOverride || pickEnemyBuild();
    const game = {
      id: uid("match"), round: 1, active: "player", phase: "ready", over: false, paused: false, locked: true,
      freeStart: true, selected: [], queue: [], current: null, table: null, history: [], logs: [],
      responseUsed: false, responseSeconds: 0, responseInterval: null,
      responseDeadline: 0,
      topic: DATA.allTags[Math.floor(Math.random() * DATA.allTags.length)], topicClaimed: { player: false, enemy: false },
      turnPlan: null, turnToken: 0, timers: new Set(), startedAt: Date.now(), finishedAt: null,
      winner: null, resultReason: "", netHost: Boolean(onlineHost), netGuest: false,
      player: createSide("player", state.build.poet, state.build.form, state.build.talents, state.build.poems),
      enemy: createSide("enemy", enemyBuild.poet, enemyBuild.form, enemyBuild.talents, enemyBuild.poems),
    };
    state.game = game;
    state.net.pending = false;
    state.net.lastResponseKey = "";
    state.net.resultShownFor = "";
    drawCards(game.player, ENGINE.RULES.initialHand);
    drawCards(game.enemy, ENGINE.RULES.initialHand);
    addLog(`曲水对令开始：${game.player.poet} 对阵 ${game.enemy.poet}。`, "major");
    addLog(`首巡雅题为「${game.topic}」。`);
    $("#navBattle").disabled = false;
    routeTo("battle");
    callout("对令开始 · 自由起句");
    tone("start");
    schedule(() => beginTurn("player", true), 650);
  }

  function cancelTimers(game = state.game) {
    if (!game) return;
    game.timers.forEach((timer) => clearTimeout(timer));
    game.timers.clear();
    stopResponseClock();
  }

  function schedule(callback, delay) {
    const game = state.game;
    if (!game) return null;
    const matchId = game.id;
    const timer = setTimeout(() => {
      game.timers.delete(timer);
      if (!state.game || state.game.id !== matchId || state.game.over) return;
      if (state.game.paused) {
        schedule(callback, 120);
        return;
      }
      callback();
    }, delay);
    game.timers.add(timer);
    return timer;
  }

  function sideOther(key) {
    return key === "player" ? "enemy" : "player";
  }

  function drawCards(side, count) {
    let drawn = 0;
    while (drawn < count && side.hand.length < ENGINE.RULES.handCap && side.deck.length) {
      side.hand.push(side.deck.pop());
      drawn += 1;
    }
    if (drawn && state.route === "battle") tone("draw");
    return drawn;
  }

  function addLog(message, type = "") {
    if (!state.game) return;
    state.game.logs.unshift({ message, type });
    state.game.logs = state.game.logs.slice(0, 48);
  }

  function selectedCards() {
    const game = state.game;
    if (!game) return [];
    return game.selected.map((id) => game.player.hand.find((card) => card.id === id)).filter(Boolean);
  }

  function autoFourthInfo(side, cards) {
    if (!side || !ENGINE.isOpeningTriplet(cards)) return null;
    const located = ENGINE.locateAutoFourth(cards, side.hand, side.deck);
    if (located) return located;
    if (side.autoFourthAvailablePoems?.includes(cards[0].poem)) return { zone: "authority", index: -1, card: null };
    return null;
  }

  function hasLegalCard(side, freeStart = state.game.freeStart) {
    return side.hand.some((card) => ENGINE.canConnect(state.game.table, card, freeStart));
  }

  function beginTurn(actorKey, drawAtStart = true) {
    const game = state.game;
    if (!game || game.over) return;
    game.active = actorKey;
    game.phase = "drawing";
    game.locked = true;
    game.selected = [];
    game.queue = [];
    game.current = null;
    game.turnPlan = null;
    game.responseUsed = false;
    game.freeStart = !game.table;
    game.turnToken += 1;
    const actor = game[actorKey];
    if (drawAtStart) drawCards(actor, ENGINE.RULES.drawPerTurn);
    if (!actor.hand.length) drawCards(actor, 1);
    const legal = hasLegalCard(actor, game.freeStart);
    if (!legal && actor.poet === "王维" && (actor.flags.wangUsed || 0) < 1) {
      actor.flags.wangUsed = (actor.flags.wangUsed || 0) + 1;
      game.freeStart = true;
      game.phase = "select";
      actor.guard = Math.min(ENGINE.RULES.maxGuard, actor.guard + 1);
      addLog(`${actor.poet}发动「行到水穷」，本局一次免弃牌、自由起句并获得1风骨。`, "good");
      callout("行到水穷 · 自由起句");
    } else if (!legal && game.table) {
      game.phase = "exchange";
      addLog(`${actor.poet}无牌可承，必须弃1张换韵。`);
    } else {
      game.phase = "select";
    }
    game.locked = false;
    renderBattle();
    if (actorKey === "enemy" && game.netHost) {
      const waitingToken = game.turnToken;
      addLog("等待客方提交落句；45秒无操作将由托管策略接手。 ");
      renderBattle();
      schedule(() => {
        if (!state.game || state.game.turnToken !== waitingToken || state.game.active !== "enemy" || !["select", "exchange"].includes(state.game.phase)) return;
        addLog("客方操作超时，本回合由托管策略完成。", "major");
        runAiTurn();
      }, 45000);
    } else if (actorKey === "enemy") schedule(runAiTurn, 700);
    else if (game.phase === "exchange") callout("无牌可承 · 选择一张换韵");
  }

  function cardPlayable(card) {
    const game = state.game;
    if (!game || game.over || game.locked || game.active !== "player" || game.phase !== "select") return false;
    if (game.selected.includes(card.id)) return game.selected.at(-1) === card.id;
    return ENGINE.canExtendChain(selectedCards(), card, game.table, game.freeStart);
  }

  function selectHandCard(cardId) {
    const game = state.game;
    if (!game || game.over || game.locked || game.active !== "player") return;
    const card = game.player.hand.find((item) => item.id === cardId);
    if (!card) return;
    const selectedIndex = game.selected.indexOf(cardId);
    if (selectedIndex >= 0) {
      if (selectedIndex !== game.selected.length - 1) return showToast("请从连携队尾依次撤回。");
      game.selected.pop();
      tone("back");
      renderBattle();
      return;
    }
    if (game.phase === "exchange") {
      game.selected = [cardId];
      tone("back");
      renderBattle();
      return;
    }
    if (!cardPlayable(card)) {
      const previous = selectedCards().at(-1) || game.table;
      showToast(previous ? `接不上：当前需要 ${previous.accept.join("／")} 诗印。` : "当前不能选择这张牌。");
      tone("deny");
      return;
    }
    game.selected.push(cardId);
    tone("select", game.selected.length);
    renderBattle();
    if (game.selected.length === 3 && autoFourthInfo(game.player, selectedCards())) callout("三句齐备 · 成功后自动引章");
    else if (game.selected.length === 4) callout("四句齐备 · 可以成章");
  }

  function performExchange(actorKey, cardId) {
    const game = state.game;
    if (!game || game.phase !== "exchange" || game.active !== actorKey || game.locked) return;
    if (game.netGuest && actorKey === "player") {
      if (!game.player.hand.some((card) => card.id === cardId)) return;
      sendRemoteCommand("exchange", { cardId });
      return;
    }
    const actor = game[actorKey];
    const index = actor.hand.findIndex((card) => card.id === cardId);
    if (index < 0) return;
    const [discarded] = actor.hand.splice(index, 1);
    actor.discard.push(discarded);
    actor.stats.exchanged += 1;
    game.selected = [];
    game.freeStart = true;
    game.phase = "select";
    addLog(`${actor.poet}弃置《${discarded.poem}》一张，换韵自由起句。`);
    callout("换韵 · 自由起句");
    tone("exchange");
    renderBattle();
    if (actorKey === "enemy" && !game.netHost) schedule(runAiTurn, 500);
  }

  function commitSelected(actorKey, cards) {
    const game = state.game;
    if (!game || game.over || game.locked || game.active !== actorKey || game.phase !== "select") return;
    const analysis = ENGINE.analyzeChain(cards, game.table, game.freeStart);
    if (!analysis.ok || cards.some((card) => card.owner !== actorKey)) {
      if (actorKey === "player") showToast(analysis.message || "连携顺序无效。");
      return;
    }
    if (game.netGuest && actorKey === "player") {
      sendRemoteCommand("commit", { ids: cards.map((card) => card.id) });
      return;
    }
    const actor = game[actorKey];
    const ids = new Set(cards.map((card) => card.id));
    actor.hand = actor.hand.filter((card) => !ids.has(card.id));
    game.selected = [];
    game.queue = cards.slice();
    game.phase = "resolving";
    game.locked = true;
    game.turnPlan = {
      actorKey,
      cards: cards.slice(),
      resolved: [],
      complete: analysis.complete,
      mixed: new Set(cards.map((card) => card.poem)).size >= 2,
      interrupted: false,
      autoFourthEligible: analysis.openingTriplet,
      autoFourthTriggered: false,
    };
    actor.stats.played += cards.length;
    const chapterIntent = analysis.complete ? "，目标成章" : analysis.openingTriplet ? "，尝试三句引章" : "";
    addLog(`${actor.poet}提交${cards.length}句连携${chapterIntent}。`, analysis.complete || analysis.openingTriplet ? "major" : "");
    renderBattle();
    schedule(resolveNext, 330);
  }

  function responseOptions(responderKey, targetCard) {
    const game = state.game;
    const side = game[responderKey];
    return side.hand.map((card) => ({
      card,
      harmony: ENGINE.canHarmony(card, targetCard, game.responseUsed),
      refute: ENGINE.canRefute(card, targetCard, side.elegance, game.responseUsed),
    })).filter((option) => option.harmony || option.refute);
  }

  function tryAutoFourth() {
    const game = state.game;
    const plan = game?.turnPlan;
    if (!game || !plan || plan.interrupted || plan.autoFourthTriggered || !ENGINE.isOpeningTriplet(plan.resolved)) return false;
    const actor = game[plan.actorKey];
    const extracted = ENGINE.extractAutoFourth(plan.resolved, actor.hand, actor.deck);
    plan.autoFourthTriggered = true;
    if (!extracted) {
      addLog(`${actor.poet}前三句已成势，但第四句不在手牌或诗囊，未能引章。`);
      renderBattle();
      return false;
    }
    actor.hand = extracted.hand;
    actor.deck = extracted.deck;
    const fourth = extracted.card;
    plan.cards.push(fourth);
    plan.complete = true;
    game.queue.push(fourth);
    actor.stats.played += 1;
    actor.stats.autoChapter = (actor.stats.autoChapter || 0) + 1;
    if (extracted.zone === "deck") actor.stats.autoFromDeck = (actor.stats.autoFromDeck || 0) + 1;
    addLog(`${actor.poet}前三句未被驳，自动从${extracted.zone === "hand" ? "手牌" : "诗囊"}引出《${fourth.poem}》第四句。`, "major");
    callout("三句引章 · 第四句自动落笔");
    battleFx("引", "#f0bb2e", "complete");
    tone("full");
    renderBattle();
    return true;
  }

  function resolveNext() {
    const game = state.game;
    if (!game || game.over || !game.turnPlan) return;
    if (!game.queue.length) {
      if (tryAutoFourth()) return schedule(resolveNext, 720);
      return finalizeTurnPlan();
    }
    game.current = game.queue.shift();
    game.phase = "response";
    game.locked = true;
    renderBattle();
    tone("play");
    const responderKey = sideOther(game.turnPlan.actorKey);
    const options = responseOptions(responderKey, game.current);
    if (!options.length) {
      schedule(settleCurrentVerse, 520);
      return;
    }
    if (responderKey === "enemy" && game.netHost) {
      const waitingToken = game.turnToken;
      const waitingCard = game.current.id;
      game.responseDeadline = Date.now() + 12000;
      addLog("客方响应窗口开启，12秒后自动略过。 ");
      renderBattle();
      schedule(() => {
        if (!state.game || state.game.turnToken !== waitingToken || state.game.phase !== "response" || state.game.current?.id !== waitingCard) return;
        addLog("客方响应超时，按不响应继续结算。 ");
        settleCurrentVerse();
      }, 12000);
    } else if (responderKey === "enemy") schedule(() => decideAiResponse(options), 620);
    else openResponseDock(options);
  }

  function openResponseDock(options) {
    const game = state.game;
    const target = game.current;
    stopResponseClock();
    $("#responseOptions").innerHTML = options.map(({ card, harmony, refute }) => `<article class="response-choice">${makeCardHTML(card, { harmony, refute })}<div class="response-choice__actions">${harmony ? `<button type="button" class="harmony" data-response="harmony" data-card-id="${escapeHtml(card.id)}">和句<br><small>双方生效</small></button>` : ""}${refute ? `<button type="button" class="refute" data-response="refute" data-card-id="${escapeHtml(card.id)}">驳句<br><small>花1雅兴</small></button>` : ""}</div></article>`).join("");
    $("#responsePrompt").textContent = `对手吟出《${target.poem}》第${target.lineNo}句。你本回合仅可响应一次。`;
    $("#responseDock").hidden = false;
    $("#responseSignal").hidden = false;
    game.responseSeconds = game.responseDeadline ? Math.max(1, Math.ceil((game.responseDeadline - Date.now()) / 1000)) : 8;
    $("#responseTimer").textContent = String(game.responseSeconds).padStart(2, "0");
    game.responseInterval = setInterval(() => {
      if (!state.game || state.game.id !== game.id || game.paused) return;
      game.responseSeconds -= 1;
      $("#responseTimer").textContent = String(Math.max(0, game.responseSeconds)).padStart(2, "0");
      if (game.responseSeconds <= 0) passResponse();
    }, 1000);
    tone("window");
  }

  function stopResponseClock() {
    const game = state.game;
    if (game?.responseInterval) clearInterval(game.responseInterval);
    if (game) game.responseInterval = null;
  }

  function closeResponseDock() {
    stopResponseClock();
    $("#responseDock").hidden = true;
    $("#responseSignal").hidden = true;
  }

  function passResponse() {
    const game = state.game;
    if (!game || game.phase !== "response" || game.turnPlan.actorKey !== "enemy") return;
    if (game.netGuest) {
      closeResponseDock();
      sendRemoteCommand("pass_response", {});
      return;
    }
    closeResponseDock();
    addLog("你选择不响应，保留本回合的对令机会。 ");
    tone("back");
    schedule(settleCurrentVerse, 220);
  }

  function decideAiResponse(options) {
    const game = state.game;
    if (!game || game.phase !== "response") return;
    const target = game.current;
    const actor = game[game.turnPlan.actorKey];
    const refutes = options.filter((option) => option.refute);
    const harmonies = options.filter((option) => option.harmony);
    const threat = (ENGINE.effectFamily(target) === "edge" ? 2 : 0)
      + (target.lineNo === 3 && (game.turnPlan.complete || game.turnPlan.autoFourthEligible) ? 4 : 0)
      + (game.turnPlan.autoFourthEligible && target.lineNo < 3 ? 2 : 0)
      + (actor.heart <= 4 ? -1 : 0)
      + game.queue.length;
    if (refutes.length && threat >= 2 && (actor.heart <= 2 || Math.random() < .56)) {
      const choice = refutes.sort((left, right) => aiCardValue(left.card, game.enemy) - aiCardValue(right.card, game.enemy))[0];
      performResponse("enemy", "refute", choice.card.id);
      return;
    }
    if (harmonies.length && game.enemy.hand.length >= 4) {
      const choice = harmonies.sort((left, right) => aiCardValue(right.card, game.enemy) - aiCardValue(left.card, game.enemy))[0];
      performResponse("enemy", "harmony", choice.card.id);
      return;
    }
    schedule(settleCurrentVerse, 180);
  }

  function performResponse(responderKey, kind, cardId) {
    const game = state.game;
    if (!game || game.over || game.phase !== "response" || game.responseUsed) return;
    const responder = game[responderKey];
    const target = game.current;
    const card = responder.hand.find((item) => item.id === cardId);
    const allowed = kind === "harmony"
      ? ENGINE.canHarmony(card, target, game.responseUsed)
      : ENGINE.canRefute(card, target, responder.elegance, game.responseUsed);
    if (!allowed) return;
    if (game.netGuest && responderKey === "player") {
      closeResponseDock();
      sendRemoteCommand("response", { kind, cardId });
      return;
    }
    closeResponseDock();
    game.responseDeadline = 0;
    responder.hand = responder.hand.filter((item) => item.id !== cardId);
    game.responseUsed = true;
    responder.stats.played += 1;
    if (kind === "harmony") {
      responder.stats.harmony += 1;
      applyVerseEffect(responderKey, card, { response: "harmony" });
      claimTopic(responderKey, card);
      responder.discard.push(card);
      if (responder.talentHarmonyLeft > 0) {
        responder.talentHarmonyLeft -= 1;
        const drawn = drawCards(responder, 1);
        if (drawn) addLog(`${responder.poet}的「灵犀」补入1张牌。`, "good");
      }
      if (responder.form.style === "response" && !responder.flags.formHarmony) {
        responder.flags.formHarmony = true;
        drawCards(responder, 1);
        addLog(`${responder.form.name}的和形生效，额外摸1张。`, "good");
      }
      if (responder.poet === "苏轼" && responder.flags.suHarmonyRound !== game.round) {
        responder.flags.suHarmonyRound = game.round;
        responder.guard = Math.min(ENGINE.RULES.maxGuard, responder.guard + 1);
        addLog("苏轼发动「一蓑烟雨」，本巡首次和句获得1风骨。", "good");
      }
      if (responder.poet === "苏轼" && !responder.flags.suHarmonyGame) {
        responder.flags.suHarmonyGame = true;
        drawCards(responder, 1);
        const heartBefore = responder.heart;
        responder.heart = Math.min(responder.maxHeart, responder.heart + 1);
        responder.stats.healed += responder.heart - heartBefore;
        addLog(`苏轼本局首次和句，再摸1张${responder.heart > heartBefore ? "并养气1" : ""}。`, "good");
      }
      addLog(`${responder.poet}以《${card.poem}》同色和句，双方句效均保留。`, "good");
      callout("和 · 并声唱答");
      battleFx("和", "#70bfe3", "harmony");
      tone("harmony");
      renderBattle();
      schedule(settleCurrentVerse, 650);
      return;
    }

    responder.elegance = Math.max(0, responder.elegance - 1);
    responder.stats.refute += 1;
    game.turnPlan.interrupted = true;
    claimTopic(responderKey, card);
    const actorKey = game.turnPlan.actorKey;
    const actor = game[actorKey];
    let softened = false;
    if (actor.poet === "李清照" && !actor.flags.liRefuteGame) {
      actor.flags.liRefuteGame = true;
      actor.discard.push(target);
      drawCards(actor, 1);
      actor.guard = Math.min(ENGINE.RULES.maxGuard, actor.guard + 1);
      actor.elegance = Math.min(ENGINE.RULES.maxElegance, actor.elegance + 1);
      const heartBefore = actor.heart;
      actor.heart = Math.min(actor.maxHeart, actor.heart + 2);
      actor.stats.healed += actor.heart - heartBefore;
      softened = true;
      addLog(`李清照发动「雁字回时」，摸1并获得1风骨、1雅兴、养气${actor.heart - heartBefore}。`, "good");
    } else {
      actor.discard.push(target);
    }
    while (game.queue.length) {
      const queued = game.queue.shift();
      if (actor.hand.length < ENGINE.RULES.handCap) actor.hand.push(queued);
      else {
        actor.discard.push(queued);
        addLog(`${actor.poet}手牌已满，尚未落下的《${queued.poem}》进入弃牌。`);
      }
    }
    moveTableToDiscard();
    game.table = card;
    if (responder.poet === "高适" && (responder.flags.gaoRefuteCount || 0) < 2) {
      responder.flags.gaoRefuteCount = (responder.flags.gaoRefuteCount || 0) + 1;
      dealDamage(actorKey, 2, "边塞铁马");
    }
    addLog(`${responder.poet}花1雅兴以${card.color}克${target.color}，驳回《${target.poem}》第${target.lineNo}句${softened ? "；雁字回时化解损失" : ""}。`, "hit");
    game.current = null;
    game.phase = "resolving";
    callout("驳 · 截句夺权");
    battleFx("驳", "#ef6259", "refute");
    tone("refute");
    renderBattle();
    if (actor.heart <= 0) return schedule(() => finishGame(responderKey, "驳句反击耗尽了对手的文心。"), 700);
    schedule(() => finishTurn(actorKey), 900);
  }

  function moveTableToDiscard() {
    const game = state.game;
    if (!game.table) return;
    const previous = game.table;
    if (game[previous.owner]) {
      const owner = game[previous.owner];
      if (previous.originalType === "seek" && owner.hand.length < ENGINE.RULES.handCap) {
        owner.hand.push(previous);
        addLog(`${owner.poet}的寻句诗牌被承接后回到手中。`, "good");
      } else owner.discard.push(previous);
    }
    game.history.push(clone(previous));
    game.history = game.history.slice(-4);
    game.table = null;
  }

  function settleCurrentVerse() {
    const game = state.game;
    if (!game || game.over || !game.current) return;
    closeResponseDock();
    game.responseDeadline = 0;
    const actorKey = game.turnPlan.actorKey;
    const card = game.current;
    const previousResolved = game.turnPlan.resolved.at(-1);
    const summary = applyVerseEffect(actorKey, card, { response: null });
    claimTopic(actorKey, card);
    if (game[actorKey].poet === "贾岛" && previousResolved && ENGINE.linkedPair(previousResolved, card) && game[actorKey].flags.jiaTurn !== game.turnToken) {
      game[actorKey].flags.jiaTurn = game.turnToken;
      dealDamage(sideOther(actorKey), 2, "一字推敲");
      addLog("贾岛觅得同诗相邻句，「一字推敲」追加2点伤害。", "hit");
    }
    moveTableToDiscard();
    game.table = card;
    game.turnPlan.resolved.push(card);
    game.current = null;
    game.phase = "resolving";
    addLog(`${game[actorKey].poet}落下《${card.poem}》第${card.lineNo}句，${summary}.`);
    if (game.turnPlan.complete && game.turnPlan.resolved.length === 4) triggerFullPoem(actorKey, card);
    renderBattle();
    if (game[sideOther(actorKey)].heart <= 0) return schedule(() => finishGame(actorKey, "诗句锋芒耗尽了对手的文心。"), 600);
    schedule(resolveNext, card.lineNo === 4 ? 900 : 520);
  }

  function applyVerseEffect(actorKey, card, context = {}) {
    const game = state.game;
    const actor = game[actorKey];
    const targetKey = sideOther(actorKey);
    const effect = ENGINE.verseEffect(card);
    const messages = [];
    if (effect.edge) {
      let amount = effect.edge;
      if (actor.form.style === "attack" && actor.flags.attackFormRound !== game.round) {
        actor.flags.attackFormRound = game.round;
        amount += 1;
        messages.push("锋形+1");
      }
      if (actor.talentEdgeLeft > 0) {
        actor.talentEdgeLeft -= 1;
        amount += 1;
        messages.push("锐意+1");
      }
      const damage = dealDamage(targetKey, amount, "锋");
      messages.push(`锋${amount}（挡${damage.blocked}／伤${damage.lost}）`);
      if (damage.lost) {
        battleFx("锋", "#ef6259", "hit");
        tone("hit");
      }
    }
    if (effect.guard) {
      let amount = effect.guard;
      if (actor.poet === "杜甫" && actor.flags.duGuardTurn !== game.turnToken) {
        actor.flags.duGuardTurn = game.turnToken;
        amount += 1;
        messages.push("广厦+1");
        const heartBefore = actor.heart;
        actor.heart = Math.min(actor.maxHeart, actor.heart + 1);
        actor.stats.healed += actor.heart - heartBefore;
        if (actor.heart > heartBefore) messages.push("广厦养1");
      }
      const gained = Math.min(amount, ENGINE.RULES.maxGuard - actor.guard);
      actor.guard += gained;
      messages.push(`守${gained}`);
      tone("guard");
    }
    if (effect.draw) {
      let drawn = 0;
      if (card.originalType === "seek") {
        while (drawn < effect.draw && actor.hand.length < ENGINE.RULES.handCap) {
          const index = actor.deck.findIndex((item) => item.poem === card.poem);
          if (index < 0) break;
          actor.hand.push(actor.deck.splice(index, 1)[0]);
          drawn += 1;
        }
      }
      drawn += drawCards(actor, effect.draw - drawn);
      messages.push(card.originalType === "seek" ? `寻句${drawn}` : `采${drawn}`);
    }
    if (effect.heal) {
      const before = actor.heart;
      actor.heart = Math.min(actor.maxHeart, actor.heart + effect.heal);
      const healed = actor.heart - before;
      actor.stats.healed += healed;
      messages.push(`养${healed}`);
      if (healed) tone("heal");
    }
    return messages.join("，") || "句意落定";
  }

  function dealDamage(targetKey, amount, source) {
    const game = state.game;
    const target = game[targetKey];
    const result = ENGINE.applyDamage({ heart: target.heart, guard: target.guard }, amount);
    target.heart = result.heart;
    target.guard = result.guard;
    target.stats.blocked += result.blocked;
    const actor = game[sideOther(targetKey)];
    if (actor) actor.stats.damage += result.lost;
    if (result.lost) {
      floatNumber(targetKey, `-${result.lost}`, "#ef6259");
      $("#battleShell").classList.remove("is-shaking");
      void $("#battleShell").offsetWidth;
      $("#battleShell").classList.add("is-shaking");
    } else if (result.blocked) floatNumber(targetKey, `挡${result.blocked}`, "#70bfe3");
    if (source && (result.lost || result.blocked)) addLog(`${source}造成${amount}点冲击：风骨抵挡${result.blocked}，文心-${result.lost}。`, result.lost ? "hit" : "good");
    return result;
  }

  function claimTopic(actorKey, card) {
    const game = state.game;
    const actor = game[actorKey];
    if (game.topicClaimed[actorKey] || !(card.tags || []).includes(game.topic)) return false;
    game.topicClaimed[actorKey] = true;
    const before = actor.elegance;
    actor.elegance = Math.min(ENGINE.RULES.maxElegance, actor.elegance + 1);
    actor.stats.topics += 1;
    addLog(`${actor.poet}的诗句命中雅题「${game.topic}」${actor.elegance > before ? "，雅兴+1" : "，但雅兴已满"}。`, "good");
    if (actor.elegance > before) {
      callout(`雅题 · ${game.topic} · 雅兴+1`);
      tone("topic");
    }
    return true;
  }

  function triggerFullPoem(actorKey, card) {
    const game = state.game;
    const actor = game[actorKey];
    actor.stats.full += 1;
    actor.elegance = Math.min(ENGINE.RULES.maxElegance, actor.elegance + 1);
    const effects = ENGINE.fullPoemEffects(card);
    const names = [];
    for (const effect of effects) {
      names.push(EFFECT_VIEW[effect.family].name);
      if (effect.family === "edge") dealDamage(sideOther(actorKey), effect.value, card.full.name || "成章");
      if (effect.family === "guard") actor.guard = Math.min(ENGINE.RULES.maxGuard, actor.guard + effect.value);
      if (effect.family === "inspire") drawCards(actor, effect.value);
      if (effect.family === "heal") {
        const before = actor.heart;
        actor.heart = Math.min(actor.maxHeart, actor.heart + effect.value);
        actor.stats.healed += actor.heart - before;
      }
    }
    addLog(`${actor.poet}完成《${card.poem}》，发动「${card.full.name || "落笔成章"}」：${names.join("、")}，并获得1雅兴。`, "major");
    callout(`${card.full.name || card.poem} · 落笔成章`);
    battleFx("章", "#f0bb2e", "complete");
    tone("full");
    const shell = $("#battleShell");
    shell.classList.remove("is-complete");
    void shell.offsetWidth;
    shell.classList.add("is-complete");
  }

  function finalizeTurnPlan() {
    const game = state.game;
    if (!game || !game.turnPlan) return;
    const { actorKey, resolved, mixed, interrupted } = game.turnPlan;
    const actor = game[actorKey];
    const targetKey = sideOther(actorKey);
    if (!interrupted && resolved.length >= 2) {
      dealDamage(targetKey, 1, "两句文势");
      addLog(`${actor.poet}连吟${resolved.length}句未被截断，文势追加1点冲击。`, "hit");
    }
    if (!interrupted && actor.poet === "李白" && resolved.length >= 3) {
      const before = actor.elegance;
      actor.elegance = Math.min(ENGINE.RULES.maxElegance, actor.elegance + 1);
      if (actor.elegance > before) addLog("李白长吟三句，「酒剑豪情」使雅兴+1。", "good");
      dealDamage(targetKey, 1, "酒剑豪情");
    }
    if (!interrupted && actor.poet === "白居易" && mixed) {
      const drawn = drawCards(actor, 1);
      if (drawn) addLog("白居易跨诗流转，结算后摸1张。", "good");
    }
    if (!interrupted && actor.poet === "白居易" && mixed && !actor.flags.baiGuardGame) {
      actor.flags.baiGuardGame = true;
      actor.guard = Math.min(ENGINE.RULES.maxGuard, actor.guard + 1);
      addLog("白居易本局首次跨诗流转，额外获得1风骨。", "good");
    }
    if (!interrupted && actor.poet === "贾岛" && resolved.length >= 3 && actor.flags.jiaTurn !== game.turnToken) {
      dealDamage(targetKey, 2, "一字推敲");
      addLog("贾岛长吟三句未觅得相邻句，「一字推敲」仍追加2点伤害。", "hit");
    }
    game.turnPlan = null;
    renderBattle();
    if (game[targetKey].heart <= 0) return schedule(() => finishGame(actorKey, "连携文势耗尽了对手的文心。"), 420);
    schedule(() => finishTurn(actorKey), 520);
  }

  function finishTurn(actorKey) {
    const game = state.game;
    if (!game || game.over) return;
    game.current = null;
    game.queue = [];
    game.turnPlan = null;
    game.locked = true;
    game.phase = "between";
    renderBattle();
    if (game.player.heart <= 0) return finishGame("enemy", "你的文心已经归零。 ");
    if (game.enemy.heart <= 0) return finishGame("player", "对手的文心已经归零。 ");
    if (actorKey === "player") return schedule(() => beginTurn("enemy", true), 430);
    if (game.round >= ENGINE.RULES.roundCap) return schedule(finishByScore, 500);
    game.round += 1;
    game.topic = DATA.allTags[Math.floor(Math.random() * DATA.allTags.length)];
    game.topicClaimed = { player: false, enemy: false };
    addLog(`第${game.round}巡开始，雅题更换为「${game.topic}」。`, "major");
    callout(`第${game.round}巡 · 雅题「${game.topic}」`);
    schedule(() => beginTurn("player", true), 650);
  }

  function finishByScore() {
    const game = state.game;
    const winner = ENGINE.winnerByScore(
      { heart: game.player.heart, fullCount: game.player.stats.full, elegance: game.player.elegance },
      { heart: game.enemy.heart, fullCount: game.enemy.stats.full, elegance: game.enemy.elegance },
    );
    const reason = `六巡结束：${game.player.poet}文心${game.player.heart}、成章${game.player.stats.full}、雅兴${game.player.elegance}；${game.enemy.poet}文心${game.enemy.heart}、成章${game.enemy.stats.full}、雅兴${game.enemy.elegance}。`;
    finishGame(winner, reason);
  }

  function presentResult(winner, reason) {
    const game = state.game;
    if (!game) return;
    const won = winner === "player";
    const draw = winner === "draw";
    $("#resultRank").textContent = draw ? "和" : won ? "胜" : "负";
    $("#resultTitle").textContent = draw ? "平分秋色" : won ? "诗成千秋" : "再整诗囊";
    $("#resultReason").textContent = reason;
    const seconds = Math.max(1, Math.round(((game.finishedAt || Date.now()) - game.startedAt) / 1000));
    $("#resultStats").innerHTML = `<div><b>${game.player.stats.played}</b><span>打出诗句</span></div><div><b>${game.player.stats.harmony}/${game.player.stats.refute}</b><span>和 / 驳</span></div><div><b>${game.player.stats.full}/${game.player.stats.autoChapter || 0}</b><span>成章 / 引章</span></div><div><b>${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}</b><span>对局时间</span></div>`;
    openModal("#resultModal");
    battleFx(draw ? "和" : won ? "胜" : "负", draw ? "#70bfe3" : won ? "#f0bb2e" : "#ef6259", "complete");
    tone(draw ? "harmony" : won ? "win" : "lose");
  }

  function finishGame(winner, reason) {
    const game = state.game;
    if (!game || game.over) return;
    game.over = true;
    game.phase = "over";
    game.locked = true;
    game.finishedAt = Date.now();
    game.winner = winner;
    game.resultReason = reason;
    cancelTimers(game);
    renderBattle();
    presentResult(winner, reason);
  }

  function aiCardValue(card, side) {
    const effect = ENGINE.verseEffect(card);
    return effect.edge * 2 + effect.guard * (side.heart < 7 ? 1.5 : .5) + effect.heal * (side.heart < 7 ? 1.7 : .2) + effect.draw * 1.2 + (card.lineNo === 4 ? 1 : 0);
  }

  function chooseAiPath() {
    const game = state.game;
    const side = game.enemy;
    const paths = ENGINE.enumeratePaths(side.hand, game.table, game.freeStart);
    if (!paths.length) return [];
    const player = game.player;
    return paths.map((cards) => {
      const complete = ENGINE.isCompletePoem(cards);
      const autoChapter = Boolean(autoFourthInfo(side, cards));
      const mixed = new Set(cards.map((card) => card.poem)).size > 1;
      const total = cards.reduce((sum, card) => sum + aiCardValue(card, side), 0);
      const responseRisk = cards.filter((card) => card.lineNo !== 4 && responseOptions("player", card).some((option) => option.refute)).length;
      const finishing = complete || autoChapter ? 7 : 0;
      const passive = side.poet === "白居易" && mixed ? 1.5 : side.poet === "李白" && cards.length >= 3 ? 1.2 : 0;
      const defenseNeed = side.heart <= 4 ? cards.reduce((sum, card) => sum + (ENGINE.effectFamily(card) === "guard" || ENGINE.effectFamily(card) === "heal" ? 2 : 0), 0) : 0;
      const pressure = player.heart <= 4 ? cards.reduce((sum, card) => sum + (ENGINE.effectFamily(card) === "edge" ? 2 : 0), 0) : 0;
      const collectionPenalty = complete || autoChapter ? 0 : cards.reduce((penalty, card) => {
        const held = side.hand.filter((item) => item.poem === card.poem).length;
        return penalty + (held >= 3 ? 4 : held === 2 ? .8 : 0);
      }, 0);
      return { cards, score: total + finishing + passive + defenseNeed + pressure - responseRisk * .8 - cards.length * .12 - collectionPenalty + Math.random() * .25 };
    }).sort((left, right) => right.score - left.score)[0].cards;
  }

  function chooseAiDiscard() {
    const side = state.game.enemy;
    const value = (card) => {
      const family = side.hand.filter((item) => item.poem === card.poem);
      let score = aiCardValue(card, side);
      if (family.length >= 2) score += family.length * 3.6;
      if (card.lineNo === 4 && [1, 2, 3].every((lineNo) => family.some((item) => item.lineNo === lineNo))) score += 8;
      return score;
    };
    return [...side.hand].sort((left, right) => value(left) - value(right))[0];
  }

  function runAiTurn() {
    const game = state.game;
    if (!game || game.over || game.active !== "enemy" || game.locked || game.paused) return;
    if (game.phase === "exchange") {
      const card = chooseAiDiscard();
      if (card) performExchange("enemy", card.id);
      return;
    }
    if (game.phase !== "select") return;
    const path = chooseAiPath();
    if (path.length) commitSelected("enemy", path);
  }

  function renderHud(side, root, active) {
    const heartPercent = clamp(side.heart / side.maxHeart * 100, 0, 100);
    root.style.setProperty("--side-color", active ? "#f0bb2e" : "#586268");
    root.innerHTML = `<div class="combatant__portrait" style="background-image:url('${portraitPath(side.poet)}')"></div><div class="combatant__name"><h2>${escapeHtml(side.poet)}</h2><p>${escapeHtml(side.profile.role)}　/　${escapeHtml(side.form.name)}</p><span class="combatant__passive">${escapeHtml(side.profile.passive.name)}：${escapeHtml(side.profile.passive.desc)}</span></div><div class="vitals"><div class="vital-block"><div class="vital-block__head"><span>文心 / HEART</span><b>${side.heart}<small> / ${side.maxHeart}</small></b></div><div class="vital-bar"><i style="--value:${heartPercent}%"></i></div></div><div class="resource-chip resource-chip--guard"><b>${side.guard}</b><span>风骨</span></div><div class="resource-chip resource-chip--elegance"><b>${side.elegance}</b><span>雅兴</span></div><div class="resource-chip"><b>${side.hand.length}</b><span>手牌</span></div><div class="resource-chip"><b>${side.deck.length}</b><span>诗囊</span></div></div>`;
  }

  function tableRequirement() {
    const game = state.game;
    if (game.freeStart && game.phase === "select") return "自由起句 · 任意诗印";
    if (!game.table) return "自由起句";
    return `下一句可接 ${game.table.accept.join("／")}`;
  }

  function turnText() {
    const game = state.game;
    if (game.over) return "对局结束";
    if (game.phase === "response") return game.turnPlan.actorKey === "player" ? "对手判断和／驳" : "你的响应窗口";
    if (game.phase === "resolving") return "逐句结算中";
    if (game.phase === "exchange") return game.active === "player" ? "请选择一张换韵" : "对手正在换韵";
    return game.active === "player" ? "你的吟诵回合" : "对手正在吟诵";
  }

  function renderBattle() {
    const game = state.game;
    if (!game) return;
    renderHud(game.enemy, $("#enemyHud"), game.active === "enemy");
    renderHud(game.player, $("#playerHud"), game.active === "player");
    $("#roundReadout").textContent = `${String(game.round).padStart(2, "0")} / 06`;
    $("#topicReadout").textContent = game.topic;
    $("#turnReadout").textContent = turnText();
    $("#tableRequirement").textContent = tableRequirement();
    $("#tableCard").innerHTML = game.table ? makeCardHTML(game.table) : '<div class="table-empty"><b>起</b><span>任意诗印自由起句</span></div>';
    $("#tableHistory").innerHTML = game.history.slice(-3).map(() => '<i class="history-slip"></i>').join("");
    $("#resolveCard").hidden = !game.current;
    $("#resolveCard").innerHTML = game.current ? makeCardHTML(game.current) : "";
    $("#responseSignal").hidden = game.phase !== "response";

    const selected = selectedCards();
    const selectedOpeningTriplet = ENGINE.isOpeningTriplet(selected);
    const selectedAutoFourth = autoFourthInfo(game.player, selected);
    const playerSlots = game.turnPlan?.actorKey === "player" ? [...game.turnPlan.resolved, ...(game.current ? [game.current] : []), ...game.queue] : selected;
    $("#chainSlots").innerHTML = Array.from({ length: 4 }, (_, index) => {
      const card = playerSlots[index];
      const autoArmed = index === 3 && !card && (selectedAutoFourth || (game.turnPlan?.actorKey === "player" && game.turnPlan.autoFourthEligible && !game.turnPlan.interrupted && !game.turnPlan.autoFourthTriggered));
      const autoBlocked = index === 3 && !card && selectedOpeningTriplet && !selectedAutoFourth;
      const emptyText = index === 3 ? (autoArmed ? "引章就绪 · 三句成功后自动落笔" : autoBlocked ? "引章缺句 · 第四句不在手牌或诗囊" : "完整四句 / 三句引章") : "等待落句";
      return `<div class="chain-slot ${card ? "is-filled" : ""} ${autoArmed ? "is-armed" : ""} ${autoBlocked ? "is-blocked" : ""}"><b>${index + 1}</b><span>${card ? escapeHtml(`${card.poem} · 第${card.lineNo}句`) : emptyText}</span></div>`;
    }).join("");
    const enemySlots = game.turnPlan?.actorKey === "enemy" ? [...game.turnPlan.resolved, ...(game.current ? [game.current] : []), ...game.queue] : [];
    const enemyPublicTriplet = game.turnPlan?.actorKey === "enemy" && ENGINE.isOpeningTriplet([...game.turnPlan.resolved, ...(game.current ? [game.current] : [])]);
    $("#enemyQueue").innerHTML = Array.from({ length: 4 }, (_, index) => {
      const card = enemySlots[index];
      const autoArmed = index === 3 && !card && enemyPublicTriplet && !game.turnPlan.interrupted && !game.turnPlan.autoFourthTriggered;
      return `<div class="chain-slot ${card ? "is-filled" : ""} ${autoArmed ? "is-armed" : ""}"><b>${index + 1}</b><span>${card ? (index < game.turnPlan.resolved.length ? "已落句" : "诗句已提交") : autoArmed ? "引章候选" : "—"}</span></div>`;
    }).join("");

    const playerCanAct = game.active === "player" && !game.locked && !game.over;
    const showConnectionGuides = playerCanAct && game.phase === "select";
    const guideCounts = { after: 0, before: 0, both: 0 };
    let hand = [...game.player.hand];
    if (state.sortHand) hand.sort((left, right) => left.poem.localeCompare(right.poem, "zh-CN") || left.lineNo - right.lineNo);
    $("#playerHand").innerHTML = hand.map((card) => {
      const order = game.selected.indexOf(card.id) + 1;
      const playable = cardPlayable(card);
      const discardable = game.active === "player" && game.phase === "exchange" && !game.locked;
      const connectionGuide = showConnectionGuides && !order ? ENGINE.connectionGuide(selected, card, game.table, game.freeStart) : null;
      const guided = connectionGuide && connectionGuide.kind !== "none";
      if (guided) guideCounts[connectionGuide.kind] += 1;
      return makeCardHTML(card, { interactive: playable || discardable || order > 0, playable, discardable, selected: order > 0, order, connectionGuide, dim: !guided && !playable && !discardable && order === 0 });
    }).join("");
    $("#handCount").textContent = `${game.player.hand.length} / 7`;
    if (game.phase === "exchange") {
      $("#handHint").innerHTML = '<i class="connect-key connect-key--discard">弃</i>红色描边牌可弃置换韵';
    } else if (!showConnectionGuides) {
      $("#handHint").textContent = game.active === "player" ? "等待当前结算完成" : "等待对手落句；准备和句或驳句";
    } else if (!selected.length) {
      $("#handHint").innerHTML = game.freeStart
        ? '<i class="connect-key connect-key--after">◎</i>绿色为自由起句；任意诗印都可点击'
        : `<i class="connect-key connect-key--after">→</i>绿色为承题牌：自身诗印命中 ${escapeHtml(game.table?.accept.join("／") || "任意")}`;
    } else {
      const head = selected[0];
      const tail = selected.at(-1);
      $("#handHint").innerHTML = `<span class="connect-route">链首 ${escapeHtml(head.color)}　·　链尾接 ${escapeHtml(tail.accept.join("／"))}</span><i class="connect-key connect-key--after">→</i>后承 ${guideCounts.after}<i class="connect-key connect-key--before">→</i>前引 ${guideCounts.before}<i class="connect-key connect-key--both">⇄</i>双向 ${guideCounts.both}<em>蓝色仅预览；实际仍按点击顺序吟诵</em>`;
    }
    $("#clearChain").disabled = !playerCanAct || !game.selected.length;
    $("#exchangeCard").disabled = !playerCanAct || game.phase !== "exchange" || !game.selected.length;
    $("#commitChain").disabled = !playerCanAct || game.phase !== "select" || !selected.length;
    $("#commitChain").textContent = selected.length === 4 ? "落笔成章 / COMMIT" : selectedAutoFourth ? "三句引章 / COMMIT" : `落句 ${selected.length || ""} / COMMIT`;
    $("#sortHand").textContent = state.sortHand ? "恢复抽牌顺序" : "按诗分组";
    const objective = state.net.pending ? "指令已提交房主，正在等待权威结算…" : game.phase === "exchange" ? "无牌可承：选择一张手牌弃置，然后自由起句。" : game.phase === "response" ? "响应窗口：选择和句、驳句，或保留机会。" : game.active === "player" ? (selectedAutoFourth ? "三句引章已就绪：前三句均未被驳，第四句会从手牌或诗囊自动落下。" : selectedOpeningTriplet ? "这三句可正常连携，但第四句已不在手牌或诗囊，本次无法引章。" : selected.length ? `已选择${selected.length}句；可继续承接或立即落句。` : tableRequirement()) : "观察对手诗句，准备在关键位置和或驳。";
    $("#objectiveText").textContent = objective;
    $("#actionCopy").innerHTML = selected.length ? `<b>${ENGINE.isCompletePoem(selected) ? "完整诗已齐备" : selectedAutoFourth ? "三句引章已就绪" : selectedOpeningTriplet ? "三句已齐 · 当前缺末句" : `连携 ${selected.length} / 3`}</b><span>${selectedAutoFourth ? "前三句保留反制窗口；通过后自动引出第四句" : selectedOpeningTriplet ? "仍可按普通三句提交，但不会触发成章" : selected.map((card) => card.color).join(" → ")}</span>` : `<b>${turnText()}</b><span>${objective}</span>`;
    $("#battleLog").innerHTML = game.logs.map((entry) => `<p class="${entry.type ? `is-${entry.type}` : ""}">${escapeHtml(entry.message)}</p>`).join("");
    queueHostSnapshot();
  }

  function abandonGame() {
    if (!state.game) return;
    const wasOnline = state.game.netHost || state.game.netGuest;
    if (wasOnline) state.net.client?.send({ type: "abort", reason: "对方已退出本局。" });
    cancelTimers(state.game);
    state.game.over = true;
    state.game = null;
    $("#navBattle").disabled = true;
    closeResponseDock();
    closeModal("#resultModal");
    routeTo("build");
    if (wasOnline) disconnectNetwork();
  }

  function callout(message) {
    const element = $("#centerCallout");
    element.textContent = message;
    element.classList.remove("is-visible");
    void element.offsetWidth;
    element.classList.add("is-visible");
  }

  function showToast(message) {
    const element = $("#toast");
    element.textContent = message;
    element.classList.remove("is-visible");
    void element.offsetWidth;
    element.classList.add("is-visible");
  }

  function battleFx(word, color, kind) {
    const layer = $("#fxLayer");
    const slash = document.createElement("i");
    slash.className = "fx-slash";
    slash.style.setProperty("--fx-color", color);
    slash.style.setProperty("--angle", kind === "harmony" ? "8deg" : "-13deg");
    layer.appendChild(slash);
    const glyph = document.createElement("b");
    glyph.className = "fx-word";
    glyph.textContent = word;
    glyph.style.setProperty("--fx-color", color);
    layer.appendChild(glyph);
    for (let index = 0; index < 20; index += 1) {
      const particle = document.createElement("i");
      particle.className = "fx-particle";
      particle.style.left = `${48 + Math.random() * 6}%`;
      particle.style.top = `${43 + Math.random() * 10}%`;
      particle.style.setProperty("--fx-color", color);
      particle.style.setProperty("--dx", `${(Math.random() - .5) * 480}px`);
      particle.style.setProperty("--dy", `${(Math.random() - .5) * 250}px`);
      layer.appendChild(particle);
      setTimeout(() => particle.remove(), 1000);
    }
    setTimeout(() => { slash.remove(); glyph.remove(); }, 1200);
  }

  function floatNumber(sideKey, text, color) {
    const hud = sideKey === "player" ? $("#playerHud") : $("#enemyHud");
    const rect = hud.getBoundingClientRect();
    const element = document.createElement("b");
    element.className = "float-number";
    element.textContent = text;
    element.style.left = `${rect.right - 250}px`;
    element.style.top = `${rect.top + rect.height / 2}px`;
    element.style.setProperty("--fx-color", color);
    document.body.appendChild(element);
    setTimeout(() => element.remove(), 1200);
  }

  function ensureAudio() {
    if (!state.sound) return null;
    if (!state.audio) {
      const Context = window.AudioContext || window.webkitAudioContext;
      if (!Context) return null;
      state.audio = new Context();
    }
    if (state.audio.state === "suspended") state.audio.resume();
    return state.audio;
  }

  function ping(frequency, time = 0, duration = .07, gainValue = .035, type = "sine") {
    const audio = ensureAudio();
    if (!audio) return;
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, audio.currentTime + time);
    gain.gain.setValueAtTime(.0001, audio.currentTime + time);
    gain.gain.exponentialRampToValueAtTime(gainValue, audio.currentTime + time + .008);
    gain.gain.exponentialRampToValueAtTime(.0001, audio.currentTime + time + duration);
    oscillator.connect(gain).connect(audio.destination);
    oscillator.start(audio.currentTime + time);
    oscillator.stop(audio.currentTime + time + duration + .02);
  }

  function noiseBurst(time = 0, duration = .08, gainValue = .02) {
    const audio = ensureAudio();
    if (!audio) return;
    const buffer = audio.createBuffer(1, Math.floor(audio.sampleRate * duration), audio.sampleRate);
    const data = buffer.getChannelData(0);
    for (let index = 0; index < data.length; index += 1) data[index] = (Math.random() * 2 - 1) * (1 - index / data.length);
    const source = audio.createBufferSource();
    const filter = audio.createBiquadFilter();
    const gain = audio.createGain();
    source.buffer = buffer;
    filter.type = "bandpass";
    filter.frequency.value = 1800;
    gain.gain.value = gainValue;
    source.connect(filter).connect(gain).connect(audio.destination);
    source.start(audio.currentTime + time);
  }

  function tone(kind, order = 1) {
    if (!state.sound) return;
    const tones = {
      route: () => ping(300, 0, .04, .015, "triangle"),
      select: () => { ping(430 + order * 45, 0, .055, .025, "triangle"); ping(720 + order * 30, .035, .045, .014); },
      back: () => ping(280, 0, .05, .018, "triangle"),
      deny: () => { ping(150, 0, .09, .028, "sawtooth"); noiseBurst(0, .05, .012); },
      draw: () => { noiseBurst(0, .055, .012); ping(620, .025, .05, .018); },
      play: () => { noiseBurst(0, .07, .018); ping(360, .025, .06, .025, "triangle"); },
      exchange: () => { noiseBurst(0, .1, .018); ping(230, .02, .08, .022); },
      window: () => { ping(740, 0, .06, .022); ping(930, .075, .06, .016); },
      harmony: () => { ping(523, 0, .12, .025); ping(659, .03, .13, .02); ping(784, .06, .14, .018); },
      refute: () => { noiseBurst(0, .11, .035); ping(185, 0, .13, .04, "sawtooth"); ping(110, .07, .16, .03, "triangle"); },
      hit: () => { noiseBurst(0, .08, .028); ping(125, 0, .1, .025, "square"); },
      guard: () => { ping(470, 0, .08, .02, "triangle"); ping(630, .05, .08, .014); },
      heal: () => { ping(420, 0, .09, .017); ping(560, .05, .1, .016); },
      topic: () => { ping(700, 0, .08, .02); ping(920, .06, .1, .018); },
      full: () => [392,523,659,784].forEach((value,index) => ping(value,index*.06,.16,.025,"triangle")),
      start: () => [220,330,440].forEach((value,index) => ping(value,index*.07,.14,.022,"triangle")),
      win: () => [392,494,587,784].forEach((value,index) => ping(value,index*.09,.24,.03,"triangle")),
      lose: () => [330,247,165].forEach((value,index) => ping(value,index*.11,.2,.025,"triangle")),
    };
    (tones[kind] || tones.route)();
  }

  function initShader() {
    const canvas = $("#shaderCanvas");
    const gl = canvas.getContext("webgl", { alpha: true, antialias: false });
    if (!gl) return;
    const vertex = `attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}`;
    const fragment = `precision mediump float;uniform vec2 r;uniform float t;float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1)),f.x),f.y);}void main(){vec2 uv=gl_FragCoord.xy/r;vec2 p=(uv-.5)*vec2(r.x/r.y,1.);float ink=0.;for(float i=1.;i<5.;i++){ink+=n(p*i*1.7+vec2(t*.008*i,-t*.004))/i;}float glow=exp(-5.5*length(p-vec2(.28,.08*sin(t*.12))));vec3 c=mix(vec3(.025,.035,.045),vec3(.065,.085,.09),ink*.42);c+=vec3(.22,.16,.045)*glow*.14;gl_FragColor=vec4(c,.9);}`;
    const compile = (type, source) => {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      return gl.getShaderParameter(shader, gl.COMPILE_STATUS) ? shader : null;
    };
    const vs = compile(gl.VERTEX_SHADER, vertex);
    const fs = compile(gl.FRAGMENT_SHADER, fragment);
    if (!vs || !fs) return;
    const program = gl.createProgram();
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
    gl.useProgram(program);
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1,1,-1,-1,1,-1,1,1,-1,1,1]), gl.STATIC_DRAW);
    const position = gl.getAttribLocation(program, "p");
    gl.enableVertexAttribArray(position);
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
    const resolution = gl.getUniformLocation(program, "r");
    const time = gl.getUniformLocation(program, "t");
    const resize = () => {
      const scale = Math.min(window.devicePixelRatio || 1, 1.25);
      canvas.width = Math.min(1600, Math.floor(innerWidth * scale));
      canvas.height = Math.min(1000, Math.floor(innerHeight * scale));
      gl.viewport(0, 0, canvas.width, canvas.height);
    };
    resize();
    addEventListener("resize", resize);
    const reduced = matchMedia("(prefers-reduced-motion:reduce)").matches;
    const draw = (stamp) => {
      gl.uniform2f(resolution, canvas.width, canvas.height);
      gl.uniform1f(time, stamp * .001);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      if (!reduced) requestAnimationFrame(draw);
    };
    requestAnimationFrame(draw);
  }

  function bindEvents() {
    document.addEventListener("pointerdown", ensureAudio, { once: true });
    document.addEventListener("poem510:rulebook-open", () => {
      if (state.game && !state.game.netHost && !state.game.netGuest) state.game.paused = true;
    });
    document.addEventListener("poem510:rulebook-close", () => {
      if (state.game && !state.game.netHost && !state.game.netGuest) state.game.paused = false;
    });
    document.addEventListener("click", (event) => {
      const route = event.target.closest("[data-route]");
      if (route && !route.disabled) routeTo(route.dataset.route);
      const poet = event.target.closest("[data-poet]");
      if (poet) changePoet(poet.dataset.poet);
      const form = event.target.closest("[data-form]");
      if (form) { state.build.form = form.dataset.form; tone("select"); renderBuild(); }
      const talent = event.target.closest("[data-talent]");
      if (talent) changeTalent(talent.dataset.talent, Number(talent.dataset.delta));
      const poem = event.target.closest("[data-poem]");
      if (poem) togglePoem(poem.dataset.poem);
      const handCard = event.target.closest("#playerHand [data-card-id]");
      if (handCard) selectHandCard(handCard.dataset.cardId);
      const response = event.target.closest("[data-response]");
      if (response) performResponse("player", response.dataset.response, response.dataset.cardId);
    });
    document.addEventListener("keydown", (event) => {
      if ((event.key === "Enter" || event.key === " ") && event.target.matches("#playerHand [data-card-id]")) {
        event.preventDefault();
        selectHandCard(event.target.dataset.cardId);
      }
      if (event.key === "Escape") {
        if (!$("#onlineModal").hidden) closeModal("#onlineModal");
        else if (!$("#quickRulesModal").hidden) closeModal("#quickRulesModal");
        else if (!$("#tutorialModal").hidden) closeModal("#tutorialModal");
        else if (!$("#confirmModal").hidden) closeModal("#confirmModal");
      }
    });
    $("#homeTutorial").addEventListener("click", () => openTutorial("build"));
    $("#rulesTutorial").addEventListener("click", () => openTutorial("build"));
    $("#resetTalents").addEventListener("click", () => { state.build.talents = { edge: 1, guard: 1, harmony: 1 }; renderBuild(); });
    $("#recommendDeck").addEventListener("click", () => { state.build.poems = recommendedPoems(state.build.poet); tone("select"); renderBuild(); });
    $("#confirmBuild").addEventListener("click", openConfirm);
    $("#cancelConfirm").addEventListener("click", () => closeModal("#confirmModal"));
    $("#startBattle").addEventListener("click", () => startGame());
    $("#skipTutorial").addEventListener("click", () => { closeModal("#tutorialModal"); if (state.tutorialAfter !== "battle") routeTo("build"); });
    $("#nextTutorial").addEventListener("click", nextTutorial);
    $("#clearChain").addEventListener("click", () => { if (state.game) { state.game.selected = []; tone("back"); renderBattle(); } });
    $("#commitChain").addEventListener("click", () => commitSelected("player", selectedCards()));
    $("#exchangeCard").addEventListener("click", () => { const card = selectedCards()[0]; if (card) performExchange("player", card.id); });
    $("#sortHand").addEventListener("click", () => { state.sortHand = !state.sortHand; try { localStorage.setItem("poem510-sort", state.sortHand ? "1" : "0"); } catch (_) {} renderBattle(); });
    $("#passResponse").addEventListener("click", passResponse);
    $("#battleRules").addEventListener("click", () => openModal("#quickRulesModal"));
    $("#openFullRulebook").addEventListener("click", () => closeModal("#quickRulesModal"));
    $("#closeQuickRules").addEventListener("click", () => closeModal("#quickRulesModal"));
    $("#leaveBattle").addEventListener("click", abandonGame);
    $("#backToBuild").addEventListener("click", () => { closeModal("#resultModal"); abandonGame(); });
    $("#rematch").addEventListener("click", () => {
      const game = state.game;
      closeModal("#resultModal");
      if (game?.netHost && state.net.remoteBuild && state.net.client?.connected) {
        startGame(state.net.remoteBuild, { onlineHost: true });
      } else if (game?.netGuest && state.net.client?.connected) {
        state.net.client.send({ type: "rematch_request" });
        showToast("已向房主申请再战，等待权威新局。");
      } else startGame();
    });
    $("#onlineButton").addEventListener("click", () => openModal("#onlineModal"));
    $("#closeOnline").addEventListener("click", () => closeModal("#onlineModal"));
    $("#hostRoom").addEventListener("click", () => connectNetwork("host"));
    $("#joinRoom").addEventListener("click", () => connectNetwork("guest"));
    $("#disconnectNet").addEventListener("click", disconnectNetwork);
    $("#soundToggle").addEventListener("click", () => {
      state.sound = !state.sound;
      $("#soundToggle").classList.toggle("is-on", state.sound);
      try { localStorage.setItem("poem510-sound", state.sound ? "1" : "0"); } catch (_) {}
      if (state.sound) tone("select");
    });
    $("#fullscreenToggle").addEventListener("click", () => {
      if (!document.fullscreenElement) document.documentElement.requestFullscreen?.();
      else document.exitFullscreen?.();
    });
  }

  ensureBuild();
  initNetwork();
  $("#soundToggle").classList.toggle("is-on", state.sound);
  renderBuild();
  bindEvents();
  initShader();
})();
