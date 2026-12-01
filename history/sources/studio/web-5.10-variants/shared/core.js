(function (root, factory) {
  "use strict";
  const api = factory(root && root.POEM_CARD_DATA);
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.PoemVariantCore = api;
}(typeof window !== "undefined" ? window : globalThis, function (source) {
  "use strict";

  const ELEMENTS = ["金", "木", "水", "火", "土"];
  const COLORS = { 金: "#e7b94b", 木: "#69bd82", 水: "#61aee8", 火: "#ef6d5c", 土: "#b48a63" };
  const COUNTERS = { 金: "木", 木: "土", 土: "水", 水: "火", 火: "金" };
  const GENERATES = { 木: "火", 火: "土", 土: "金", 金: "水", 水: "木" };
  const EFFECTS = {
    attack: { icon: "刃", name: "锋", text: "造成伤害" },
    chainatk: { icon: "势", name: "势", text: "连携增伤" },
    pierce: { icon: "破", name: "破", text: "无视风骨" },
    shred: { icon: "裂", name: "裂", text: "削弱风骨" },
    defense: { icon: "守", name: "守", text: "获得风骨" },
    draw: { icon: "采", name: "采", text: "抽取灵感" },
    seek: { icon: "寻", name: "寻", text: "寻找同诗" },
    mend: { icon: "养", name: "养", text: "恢复文心" }
  };

  function flattenData(data) {
    if (!data || !Array.isArray(data.pools)) return [];
    const cards = [];
    data.pools.forEach((pool) => pool.poems.forEach((poem) => {
      poem.cards.forEach((card, index) => {
        const next = poem.cards[(index + 1) % poem.cards.length];
        cards.push({
          id: `${pool.poet}-${poem.title}-${index + 1}`,
          poet: pool.poet,
          poem: poem.title,
          tags: poem.tags.slice(),
          line: index + 1,
          verse: card.verse,
          color: card.color,
          type: card.type,
          value: Number(card.value) || 1,
          accept: Array.from(new Set([next.color].concat(card.extraAccept || []))),
          full: poem.full && poem.full.name ? poem.full.name : "落笔成章"
        });
      });
    }));
    return cards;
  }

  const ALL_CARDS = flattenData(source);

  function clone(card, suffix) {
    return Object.assign({}, card, { uid: `${card.id}-${suffix || Math.random().toString(36).slice(2, 8)}` });
  }

  function shuffle(input, rng) {
    const array = input.slice();
    const random = rng || Math.random;
    for (let index = array.length - 1; index > 0; index -= 1) {
      const target = Math.floor(random() * (index + 1));
      [array[index], array[target]] = [array[target], array[index]];
    }
    return array;
  }

  function buildDeck(options) {
    const config = options || {};
    const count = config.count || 24;
    const poets = config.poets || [];
    let pool = poets.length ? ALL_CARDS.filter((card) => poets.includes(card.poet)) : ALL_CARDS.slice();
    if (!pool.length) pool = ALL_CARDS.slice();
    const selected = [];
    const poems = shuffle(Array.from(new Set(pool.map((card) => `${card.poet}\u0000${card.poem}`))));
    for (const key of poems) {
      const [poet, title] = key.split("\u0000");
      selected.push(...pool.filter((card) => card.poet === poet && card.poem === title));
      if (selected.length >= count) break;
    }
    return shuffle(selected.slice(0, count).map((card, index) => clone(card, index)));
  }

  function draw(state, side, amount) {
    const actor = state[side];
    for (let index = 0; index < amount; index += 1) {
      if (!actor.deck.length) break;
      actor.hand.push(actor.deck.pop());
    }
  }

  function counterOf(targetColor, responseColor) {
    return COUNTERS[responseColor] === targetColor;
  }

  function generates(leftColor, rightColor) {
    return GENERATES[leftColor] === rightColor;
  }

  function connects(left, right) {
    return !left || Boolean(right && left.accept && left.accept.includes(right.color));
  }

  function applyBasicEffect(state, sourceSide, card, scale) {
    const sourceActor = state[sourceSide];
    const targetSide = sourceSide === "player" ? "enemy" : "player";
    const targetActor = state[targetSide];
    const power = Math.max(1, Math.min(3, scale || 1));
    if (["attack", "chainatk"].includes(card.type)) {
      let damage = power;
      const blocked = Math.min(targetActor.guard || 0, damage);
      targetActor.guard = Math.max(0, (targetActor.guard || 0) - blocked);
      targetActor.hp -= damage - blocked;
      return `${card.verse} 锋芒${damage}`;
    }
    if (card.type === "pierce") {
      targetActor.hp -= power;
      return `${card.verse} 穿透${power}`;
    }
    if (card.type === "shred") {
      targetActor.guard = Math.max(0, (targetActor.guard || 0) - power);
      return `${card.verse} 裂解风骨${power}`;
    }
    if (card.type === "defense") {
      sourceActor.guard = Math.min(6, (sourceActor.guard || 0) + power);
      return `${card.verse} 风骨+${power}`;
    }
    if (["draw", "seek"].includes(card.type)) {
      draw(state, sourceSide, power);
      return `${card.verse} 灵感+${power}`;
    }
    sourceActor.hp = Math.min(sourceActor.maxHp || 12, sourceActor.hp + power);
    return `${card.verse} 文心+${power}`;
  }

  function cardHTML(card, options) {
    const config = options || {};
    const effect = EFFECTS[card.type] || EFFECTS.attack;
    const disabled = config.disabled ? " is-disabled" : "";
    const selected = config.selected ? " is-selected" : "";
    const verseLength = Array.from(card.verse || "").length;
    const lengthClass = verseLength > 20 ? " is-very-long" : (verseLength > 14 ? " is-long" : "");
    const fullLabel = `${card.poem} · 第${card.line}句：${card.verse}`;
    return `<button class="poem-card${lengthClass}${disabled}${selected}" data-card="${escapeHTML(card.uid)}" style="--element:${COLORS[card.color] || "#ddd"}" title="${escapeHTML(fullLabel)}" aria-label="${escapeHTML(fullLabel)}" ${config.disabled ? "disabled" : ""}>
      <span class="poem-card__head"><b>${escapeHTML(card.color)}</b><i>${escapeHTML(effect.icon)}</i></span>
      <span class="poem-card__verse">${escapeHTML(card.verse)}</span>
      <span class="poem-card__meta"><em>${escapeHTML(card.poem)} · ${card.line}</em><small>${escapeHTML(effect.name)}</small></span>
      ${config.note ? `<span class="poem-card__note">${escapeHTML(config.note)}</span>` : ""}
    </button>`;
  }

  function escapeHTML(value) {
    return String(value == null ? "" : value).replace(/[&<>'"]/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" }[char]));
  }

  function makeAudio() {
    let enabled = true;
    let context = null;
    function ping(frequency, duration) {
      if (!enabled || typeof AudioContext === "undefined") return;
      context = context || new AudioContext();
      if (context.state === "suspended") context.resume();
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = "sine";
      oscillator.frequency.value = frequency || 520;
      gain.gain.setValueAtTime(0.06, context.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + (duration || 0.08));
      oscillator.connect(gain).connect(context.destination);
      oscillator.start();
      oscillator.stop(context.currentTime + (duration || 0.08));
    }
    return { ping, toggle() { enabled = !enabled; return enabled; }, get enabled() { return enabled; } };
  }

  function chrome(config) {
    const audio = makeAudio();
    const rules = document.getElementById("rulesModal");
    const guide = document.getElementById("guideModal");
    const result = document.getElementById("resultModal");
    const toastNode = document.getElementById("toast");
    const on = (id, event, handler) => {
      const node = document.getElementById(id);
      if (node) node.addEventListener(event || "click", handler);
    };
    on("rulesButton", "click", () => { rules.hidden = false; audio.ping(420); });
    on("closeRules", "click", () => { rules.hidden = true; });
    on("guideButton", "click", () => { guide.hidden = false; audio.ping(620); });
    on("closeGuide", "click", () => { guide.hidden = true; });
    on("soundButton", "click", (event) => {
      event.currentTarget.textContent = audio.toggle() ? "音效：开" : "音效：关";
      audio.ping(720);
    });
    on("restartButton", "click", () => config.restart());
    on("resultRestart", "click", () => { result.hidden = true; config.restart(); });
    function toast(message, tone) {
      if (!toastNode) return;
      toastNode.textContent = message;
      toastNode.className = `toast is-showing ${tone || ""}`;
      clearTimeout(toastNode._timer);
      toastNode._timer = setTimeout(() => { toastNode.className = "toast"; }, 1400);
    }
    function finish(title, text) {
      document.getElementById("resultTitle").textContent = title;
      document.getElementById("resultText").textContent = text;
      result.hidden = false;
      const isDraw = /和局|平局|同章|· 平/.test(title);
      const isLoss = /惜败|暂折|破席|暂歇/.test(title);
      audio.ping(isDraw ? 460 : (isLoss ? 240 : 760), 0.22);
    }
    return { audio, toast, finish };
  }

  function makeActor(name, deck, hp) {
    return { name, hp: hp || 12, maxHp: hp || 12, guard: 0, deck: deck || [], hand: [], discard: [], energy: 0 };
  }

  return {
    ELEMENTS, COLORS, COUNTERS, GENERATES, EFFECTS, ALL_CARDS,
    flattenData, clone, shuffle, buildDeck, draw, counterOf, generates,
    connects, applyBasicEffect, cardHTML, escapeHTML, makeAudio, chrome, makeActor
  };
}));
