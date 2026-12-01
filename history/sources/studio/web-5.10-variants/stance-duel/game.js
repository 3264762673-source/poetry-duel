(function () {
  "use strict";
  const pure = {
    rangeFor(card) { return card.color === "土" ? 1 : (["金", "火"].includes(card.color) ? 0 : 2); },
    canStrike(card, distance) { return this.rangeFor(card) === distance || (card.color === "土" && distance === 1); },
    move(card, distance) { return Math.max(0, Math.min(2, distance + (["水", "木"].includes(card.color) ? 1 : (["火", "金"].includes(card.color) ? -1 : 0)))); },
    smoke() { const fire = { color: "火" }, water = { color: "水" }; return this.canStrike(fire, 0) && !this.canStrike(fire, 2) && this.move(water, 1) === 2; }
  };
  if (typeof module === "object" && module.exports) { module.exports = pure; return; }
  const C = window.PoemVariantCore;
  let state;
  let selected = null;
  let stance = "grace";
  let ui;
  let pendingTimer = null;

  function newState() {
    clearTimeout(pendingTimer);
    const playerDeck = C.buildDeck({ poets: ["李白", "王维"], count: 24 });
    const enemyDeck = C.buildDeck({ poets: ["杜甫", "高适"], count: 24 });
    state = { player: C.makeActor("李白 · 青莲", playerDeck, 12), enemy: C.makeActor("杜甫 · 诗圣", enemyDeck, 12), distance: 1, turn: 1, over: false, busy: false, last: null };
    state.player.rhythm = 0; state.enemy.rhythm = 0; state.player.stance = "雅"; state.enemy.stance = "雅";
    C.draw(state, "player", 5); C.draw(state, "enemy", 5);
    selected = null; stance = "grace"; log("曲水布席，双方相距一丈。", true); render();
  }

  function log(message, reset) {
    const node = document.getElementById("battleLog");
    if (reset) node.innerHTML = "";
    node.insertAdjacentHTML("afterbegin", `<p>${C.escapeHTML(message)}</p>`);
  }

  function hud(side) {
    const actor = state[side];
    const fill = Math.max(0, actor.hp / actor.maxHp * 100);
    return `<div class="combatant__avatar">${actor.name[0]}</div><div class="combatant__main"><div class="combatant__name"><b>${actor.name}</b><span>${actor.stance}势</span></div><div class="meter"><i style="--fill:${fill}%"></i></div><div class="resource-row"><span>文心 <strong>${actor.hp}</strong></span><span>风骨 <strong>${actor.guard}</strong></span><span>韵 <strong>${actor.rhythm}/3</strong></span><span>手牌 <strong>${actor.hand.length}</strong></span></div></div>`;
  }

  function render() {
    document.getElementById("enemyHud").innerHTML = hud("enemy");
    document.getElementById("playerHud").innerHTML = hud("player");
    document.getElementById("distanceTrack").innerHTML = ["近 · 半丈", "中 · 一丈", "远 · 三丈"].map((text, index) => `<div class="distance-step ${state.distance === index ? "is-active" : ""}">${text}</div>`).join("");
    document.getElementById("centerReadout").innerHTML = `<span class="stance-badge">我方 <b>${stance === "grace" ? "雅" : "烈"}</b></span><span class="stance-badge">敌方 <b>${state.enemy.stance}</b></span>`;
    document.getElementById("lastPlay").textContent = state.last ? `${state.last.poet}《${state.last.poem}》：${state.last.verse}` : "尚未起句";
    document.getElementById("playerHand").innerHTML = state.player.hand.map((card) => {
      const blocked = stance === "fierce" && !pure.canStrike(card, state.distance);
      return C.cardHTML(card, { selected: selected === card.uid, disabled: blocked, note: stance === "fierce" ? `射程：${["近", "中", "远"][pure.rangeFor(card)]}` : "雅吟：风骨+1 / 韵+1" });
    }).join("");
    document.querySelectorAll("[data-card]").forEach((node) => node.addEventListener("click", () => { selected = node.dataset.card; ui.audio.ping(540); render(); }));
    document.getElementById("playButton").disabled = !selected || state.over || state.busy;
    document.getElementById("graceStance").classList.toggle("is-active", stance === "grace");
    document.getElementById("fierceStance").classList.toggle("is-active", stance === "fierce");
    document.getElementById("actionHint").textContent = stance === "grace" ? "雅势：句效转为蓄韵与防守" : "烈势：按当前距离发动锋芒";
  }

  function resolve(side, card, mode) {
    const actor = state[side];
    actor.stance = mode === "grace" ? "雅" : "烈";
    if (mode === "grace") {
      actor.guard = Math.min(5, actor.guard + 1); actor.rhythm = Math.min(3, actor.rhythm + 1);
      log(`${actor.name}雅吟“${card.verse}”，风骨与韵各+1。`);
    } else {
      const enemy = side === "player" ? state.enemy : state.player;
      let damage = 1;
      if (actor.rhythm >= 2) { actor.rhythm -= 2; damage += 1; }
      const block = Math.min(enemy.guard, damage); enemy.guard -= block; enemy.hp -= damage - block;
      log(`${actor.name}烈吟“${card.verse}”，锋芒${damage}！`);
    }
    state.distance = pure.move(card, state.distance); state.last = card; actor.discard.push(card);
  }

  function checkEnd() {
    if (state.enemy.hp <= 0 || state.player.hp <= 0 || state.turn > 10) {
      state.over = true;
      const won = state.enemy.hp <= 0 || (state.player.hp > state.enemy.hp && state.turn > 10);
      ui.finish(won ? "问锋得胜" : state.player.hp === state.enemy.hp ? "花间和局" : "诗锋暂折", `历经${Math.min(10, state.turn)}轮，你以${state.player.hp}点文心对${state.enemy.hp}点结束对吟。`);
      return true;
    }
    return false;
  }

  function playerPlay() {
    if (state.busy) return;
    const index = state.player.hand.findIndex((card) => card.uid === selected);
    if (index < 0) return;
    const card = state.player.hand[index];
    if (stance === "fierce" && !pure.canStrike(card, state.distance)) { ui.toast("距离不合，先用雅势调整", "danger"); return; }
    state.busy = true; state.player.hand.splice(index, 1); resolve("player", card, stance); selected = null; ui.audio.ping(stance === "fierce" ? 230 : 660); render();
    if (!checkEnd()) pendingTimer = setTimeout(enemyTurn, 620);
  }

  function enemyTurn() {
    const actor = state.enemy;
    C.draw(state, "enemy", 1);
    let choices = actor.hand.filter((card) => pure.canStrike(card, state.distance));
    const mode = choices.length && (actor.rhythm >= 2 || Math.random() > .45) ? "fierce" : "grace";
    if (mode === "grace") choices = actor.hand;
    const card = choices[Math.floor(Math.random() * choices.length)] || actor.hand[0];
    actor.hand.splice(actor.hand.indexOf(card), 1); resolve("enemy", card, mode); state.turn += 1; C.draw(state, "player", 1); state.busy = false; render(); ui.audio.ping(mode === "fierce" ? 210 : 600);
    checkEnd();
  }

  document.getElementById("graceStance").addEventListener("click", () => { stance = "grace"; selected = null; render(); });
  document.getElementById("fierceStance").addEventListener("click", () => { stance = "fierce"; selected = null; render(); });
  document.getElementById("playButton").addEventListener("click", playerPlay);
  ui = C.chrome({ restart: newState });
  newState();
}());
