/* Layout and accessible public-state feedback for the moonlit table. */
(() => {
  "use strict";
  const byId = id => document.getElementById(id);
  const root = byId("tableExperience");
  const bridge = window.PoemTableBridge;
  if (!bridge || !root) return;

  const tools = root.querySelector(".table-view-tools");
  const notice = byId("tableStatus");
  const updateStatus = () => {
    notice.dataset.ready = String(notice.textContent.startsWith("Blender 模型已加载"));
  };
  new MutationObserver(updateStatus).observe(notice, {childList: true, characterData: true, subtree: true});
  updateStatus();
  for (const label of root.querySelectorAll(".table-world-label")) {
    if (label.textContent === "对方吟咏") label.dataset.seat = "enemy";
    if (label.textContent === "我方吟咏") label.dataset.seat = "player";
  }
  const goals = byId("poemGoals");
  const goalToggle = document.createElement("button");
  goalToggle.type = "button";
  goalToggle.textContent = "留诗";
  goalToggle.className = "yy-goal-toggle";
  goalToggle.setAttribute("aria-controls", "poemGoals");
  goalToggle.setAttribute("aria-expanded", "false");
  tools.prepend(goalToggle);
  const closeGoals = () => {
    root.classList.remove("yy-open-goals");
    goalToggle.setAttribute("aria-expanded", "false");
  };
  goalToggle.addEventListener("click", () => {
    const open = !root.classList.contains("yy-open-goals");
    if (open && !byId("tableInspector").hidden) window.PoemTable?.closeInspector();
    root.classList.toggle("yy-open-goals", open);
    goalToggle.setAttribute("aria-expanded", String(open));
    if (open) goals.querySelector("details").open = true;
  });
  byId("table2D").addEventListener("click", closeGoals);
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && root.classList.contains("yy-open-goals")) {
      closeGoals();
      goalToggle.focus();
    }
  });
  goals.addEventListener("toggle", () => {
    if (!goals.querySelector("details").open) closeGoals();
  }, true);
  if (document.body.classList.contains("table-failed")) {
    const arena = byId("arena");
    arena.prepend(byId("enemyStrip"));
    arena.insertBefore(byId("playerPortrait").closest(".sideStrip"), arena.querySelector(".handWrap"));
    byId("table2D").hidden = true;
  }

  const chain = document.createElement("div");
  chain.className = "yy-chain";
  chain.setAttribute("role", "status");
  chain.setAttribute("aria-live", "polite");
  const chainCount = document.createElement("b");
  const chainText = document.createElement("span");
  chain.append(chainCount, chainText);
  root.append(chain);
  const flatStart = document.createElement("button");
  flatStart.type = "button";
  flatStart.className = "yy-flat-start";
  flatStart.textContent = "入席对弈";
  flatStart.onclick = () => bridge.quickStart();
  root.querySelector(".table-top > div").append(flatStart);
  const hand = byId("tableHandFan");
  if (hand) hand.setAttribute("aria-label", "我的手牌");
  byId("tableWelcome").querySelector("h1").textContent = "月下对弈";
  root.querySelector(".table-top b").textContent = "月下诗席";
  root.querySelector(".table-top .table-edition").textContent = "6.5";
  function sync() {
    const snapshot = bridge.getPublicState();
    root.dataset.seated = String(Boolean(snapshot));
    goalToggle.disabled = !snapshot;
    if (!snapshot) {
      closeGoals();
      return;
    }
    const {selected, selection} = snapshot;
    for(const seat of ["player","enemy"]){
      const p=snapshot[seat],fraction=p.life/Math.max(1,p.initialLife);
      byId("arena").dataset[seat+"Wear"]=String(fraction<=.25?2:fraction<=.5?1:0);
    }
    const count = selected.length;
    root.dataset.turn = snapshot.over ? "over" : snapshot.canAct ? "player" : "wait";
    chainCount.textContent = `连携　${count} / 4`;
    chain.dataset.valid = String(count > 0 && selection.ok);
    if (!count) {
      chainText.textContent = snapshot.over ? "诗宴已终" : snapshot.canAct ? "选一句起笔" : byId("tableTurn").textContent;
    } else {
      chainText.textContent = selection.ok ? (selection.complete ? "整诗已齐，可出牌" : "可出牌 · 金框可接") : "无法连携，再点已选牌可撤回";
    }
    chain.title = selection.message;
  }
  new MutationObserver(() => {
    if (!byId("tableInspector").hidden) closeGoals();
  }).observe(byId("tableInspector"), {attributes: true, attributeFilter: ["hidden"]});
  bridge.subscribe(sync);
  sync();
})();
