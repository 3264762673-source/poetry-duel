"use strict";

const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
global.window = global;
require(path.join(root, "web-5.9", "game-data.js"));
require(path.join(root, "web-5.10", "game-data.js"));

const colors = {
  金: ["#e7b932", "#5b4311"],
  木: ["#62c995", "#173f30"],
  水: ["#59b8db", "#153a4c"],
  火: ["#ec675b", "#5c201c"],
  土: ["#bc8b55", "#493522"],
};
const poetAccent = { 苏轼: "#d06b42", 李清照: "#75bcae" };

function xml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[char]);
}

function safe(value) {
  return String(value).replaceAll("·", "_").replaceAll("/", "_");
}

function safeGodot(value) {
  return String(value).replace(/[\\/:*?"<>|· 。]/g, "_").replaceAll("，", "_");
}

function hash(value) {
  return Number.parseInt(crypto.createHash("sha256").update(value).digest("hex").slice(0, 8), 16) >>> 0;
}

function random(seed) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

function write(target, content) {
  fs.mkdirSync(path.dirname(target), { recursive: true });
  if (!fs.existsSync(target) || fs.readFileSync(target, "utf8") !== content) fs.writeFileSync(target, content, "utf8");
}

function writeMissing(target, content) {
  fs.mkdirSync(path.dirname(target), { recursive: true });
  if (!fs.existsSync(target)) fs.writeFileSync(target, content, "utf8");
}

function ridges(rng, dark) {
  return Array.from({ length: 5 }, (_, layer) => {
    const points = [`0,${440 + layer * 58}`];
    for (let index = 0; index <= 8; index += 1) points.push(`${index * 75},${350 + layer * 62 + Math.round(rng() * 96)}`);
    points.push("600,800", "0,800");
    return `<polygon points="${points.join(" ")}" fill="${dark}" opacity="${(.13 + layer * .085).toFixed(2)}"/>`;
  }).join("");
}

function particles(rng, accent, lineNo) {
  return Array.from({ length: 30 }, (_, index) => {
    const x = Math.round(rng() * 600);
    const y = Math.round(rng() * 620);
    const size = 1 + (index + lineNo) % 3;
    return index % 3
      ? `<circle cx="${x}" cy="${y}" r="${size}" fill="${accent}" opacity=".18"/>`
      : `<path d="M${x} ${y}q${8 + lineNo * 2} ${-5 - size * 2} ${18 + lineNo * 2} 0" fill="none" stroke="${accent}" stroke-width="${size}" opacity=".24"/>`;
  }).join("");
}

function verseSvg(pool, poem, card, lineNo) {
  const seed = hash(`${pool.poet}|${poem.title}|${card.verse}`);
  const rng = random(seed);
  const [accent, dark] = colors[card.color] || colors.金;
  const poetColor = poetAccent[pool.poet] || accent;
  const moonX = 88 + Math.round(rng() * 420);
  const moonY = 90 + Math.round(rng() * 180);
  const tag = poem.tags[(lineNo - 1) % poem.tags.length] || "诗";
  return `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="800" viewBox="0 0 600 800">
<defs>
  <linearGradient id="paper" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#e8e1cf"/><stop offset=".5" stop-color="#c9d0c5"/><stop offset="1" stop-color="#929d93"/></linearGradient>
  <radialGradient id="light"><stop stop-color="${accent}" stop-opacity=".62"/><stop offset="1" stop-color="${accent}" stop-opacity="0"/></radialGradient>
  <filter id="ink"><feTurbulence baseFrequency=".018 .065" numOctaves="3" seed="${seed % 97}"/><feDisplacementMap in="SourceGraphic" scale="9"/></filter>
  <filter id="grain"><feTurbulence baseFrequency=".72" numOctaves="3" seed="${seed % 89}" type="fractalNoise"/><feColorMatrix values="1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 .09 0"/></filter>
</defs>
<rect width="600" height="800" fill="url(#paper)"/>
<rect width="600" height="800" fill="${poetColor}" opacity=".10"/>
<circle cx="${moonX}" cy="${moonY}" r="150" fill="url(#light)"/>
<circle cx="${moonX}" cy="${moonY}" r="${34 + lineNo * 6}" fill="#f4ecd3" opacity=".64"/>
<g filter="url(#ink)">${ridges(rng, dark)}</g>
${particles(rng, accent, lineNo)}
<path d="M42 70Q298 38 558 72M44 70Q28 396 46 724M44 724Q300 760 556 724M556 70Q575 402 554 724" fill="none" stroke="#151a19" stroke-width="5" opacity=".62"/>
<path d="M56 84H544V710H56Z" fill="none" stroke="${accent}" stroke-width="2" opacity=".76"/>
<text x="78" y="130" fill="${dark}" font-size="76" font-family="serif" opacity=".15">${xml(tag)}</text>
<text x="522" y="105" fill="#171b19" font-size="25" font-family="serif" writing-mode="tb">${xml(pool.poet)}</text>
<rect x="62" y="610" width="476" height="104" rx="3" fill="#090e11" opacity=".78"/>
<text x="82" y="650" fill="#f5ead1" font-size="25" font-family="serif">${xml(poem.title)}</text>
<text x="82" y="686" fill="${accent}" font-size="18" font-family="serif">${xml(card.verse.slice(0, 24))}</text>
<text x="82" y="116" fill="${accent}" font-size="23" font-family="monospace">${String(lineNo).padStart(2, "0")} / 04</text>
<rect width="600" height="800" filter="url(#grain)" opacity=".5"/>
</svg>`;
}

function poemSvg(pool, poem) {
  const seed = hash(`${pool.poet}|${poem.title}`);
  const rng = random(seed);
  const accent = poetAccent[pool.poet] || "#d2ad4f";
  const bands = poem.cards.map((card, index) => {
    const [color] = colors[card.color] || colors.金;
    return `<path d="M${54 + index * 14} ${210 + index * 106}Q${250 + Math.round(rng() * 210)} ${120 + index * 112} ${666 - index * 12} ${225 + index * 110}" fill="none" stroke="${color}" stroke-width="${38 - index * 4}" opacity="${(.20 + index * .05).toFixed(2)}"/>`;
  }).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="720" height="960" viewBox="0 0 720 960">
<defs><linearGradient id="paper" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#eee7d4"/><stop offset="1" stop-color="#aeb8ae"/></linearGradient><filter id="grain"><feTurbulence baseFrequency=".65" numOctaves="3" seed="${seed % 91}"/><feColorMatrix values="1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 .10 0"/></filter></defs>
<rect width="720" height="960" fill="url(#paper)"/><rect width="720" height="960" fill="${accent}" opacity=".11"/>
${bands}<circle cx="${140 + seed % 430}" cy="${145 + (seed >>> 8) % 180}" r="86" fill="#f3e6c5" opacity=".58"/>
<path d="M38 42Q350 22 680 44M42 42Q24 475 44 918M40 918Q360 944 680 918M680 42Q704 480 678 920" fill="none" stroke="#171916" stroke-width="7" opacity=".68"/>
<rect x="62" y="676" width="596" height="184" fill="#091013" opacity=".80"/>
<text x="96" y="746" fill="#f4ead3" font-size="46" font-family="serif">${xml(poem.title)}</text>
<text x="98" y="796" fill="${accent}" font-size="25" font-family="serif">${xml(pool.poet)} · ${xml(poem.tags.join(" · "))}</text>
<text x="98" y="838" fill="#d9c8a5" font-size="21" font-family="serif">四句四色 · 一诗一景</text>
<text x="620" y="118" fill="#171916" font-size="31" font-family="serif" writing-mode="tb">${xml(pool.poet)}</text>
<rect width="720" height="960" filter="url(#grain)" opacity=".42"/>
</svg>`;
}

let poems = 0;
let verses = 0;
for (const pool of global.POEM510_DATA.pools.slice(-2)) {
  for (const poem of pool.poems) {
    write(path.join(root, "assets", "art", "poems", pool.poet, `${safe(poem.title)}.svg`), poemSvg(pool, poem));
    poems += 1;
    poem.cards.forEach((card, index) => {
      write(path.join(root, "assets", "art", "verses", pool.poet, `${safe(poem.title)}_${String(index + 1).padStart(2, "0")}.svg`), verseSvg(pool, poem, card, index + 1));
      verses += 1;
    });
  }
}

const godotExpansion = JSON.parse(fs.readFileSync(path.join(root, "data", "expansion_5_10.json"), "utf8"));
let godotAliases = 0;
for (const pool of godotExpansion.pools) {
  for (const poem of pool.poems) {
    const poemTarget = path.join(root, "assets", "art", "poems", safeGodot(pool.poet), `${safeGodot(poem.title)}.svg`);
    const poemExisted = fs.existsSync(poemTarget);
    writeMissing(poemTarget, poemSvg(pool, poem));
    if (!poemExisted) godotAliases += 1;
    poem.cards.forEach((card, index) => {
      const target = path.join(root, "assets", "art", "verses", safeGodot(pool.poet), `${safeGodot(poem.title)}_${String(index + 1).padStart(2, "0")}.svg`);
      writeMissing(target, verseSvg(pool, poem, card, index + 1));
    });
  }
}

console.log(`WEB 5.10 ART PASS: ${poems} new poem panels / ${verses} new verse panels / ${godotAliases} Godot title aliases`);
