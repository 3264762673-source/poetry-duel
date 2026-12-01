import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

export const TEST_DIR = path.resolve(import.meta.dirname);
export const WEB_DIR = path.resolve(TEST_DIR, "..");
export const ROOT_DIR = path.resolve(WEB_DIR, "..");

export function targetPath(...parts) {
  return path.join(WEB_DIR, ...parts);
}

export function rootPath(...parts) {
  return path.join(ROOT_DIR, ...parts);
}

export function requireTargetFiles(names) {
  const missing = names.filter((name) => !fs.existsSync(targetPath(name)));
  if (!missing.length) return;
  console.error(`[WAIT] 5.13 主实现尚未齐备：${missing.join(", ")}`);
  console.error("       完成主实现后重新执行：node web-5.13/tests/run-all.mjs");
  process.exit(2);
}

export function readTarget(name) {
  return fs.readFileSync(targetPath(name), "utf8");
}

export function readRoot(name) {
  return fs.readFileSync(rootPath(name), "utf8");
}

export function sha256(value) {
  return crypto.createHash("sha256").update(value).digest("hex").toUpperCase();
}

export function plain(value) {
  return JSON.parse(JSON.stringify(value));
}

function fakeElement() {
  return {
    innerHTML: "",
    textContent: "",
    value: "",
    disabled: false,
    style: {},
    dataset: {},
    classList: {
      add() {},
      remove() {},
      toggle() { return false; },
      contains() { return false; },
    },
    append() {},
    appendChild() {},
    remove() {},
    addEventListener() {},
    querySelector() { return null; },
    querySelectorAll() { return []; },
    getBoundingClientRect() { return { left: 0, top: 0, width: 0, height: 0 }; },
  };
}

export function browserLikeContext() {
  const storage = new Map();
  const nodes = new Map();
  const nodeFor = (selector) => {
    if (!nodes.has(selector)) nodes.set(selector, fakeElement());
    return nodes.get(selector);
  };
  const noop = () => {};
  const context = vm.createContext({
    console,
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
    CustomEvent: class CustomEvent {
      constructor(type, init = {}) { this.type = type; this.detail = init.detail; }
    },
    localStorage: {
      getItem(key) { return storage.has(key) ? storage.get(key) : null; },
      setItem(key, value) { storage.set(key, String(value)); },
      removeItem(key) { storage.delete(key); },
    },
    document: {
      querySelector(selector) { return nodeFor(selector); },
      querySelectorAll() { return []; },
      createElement() { return fakeElement(); },
      head: { appendChild() {} },
      body: fakeElement(),
    },
    flashHit: noop,
    slashFX: noop,
    floatFX: noop,
    shieldFX: noop,
    shredFX: noop,
    drawFX: noop,
    pierceFX: noop,
    mendFX: noop,
    seekFX: noop,
    chainFX: noop,
    pasFX: noop,
    poemCinematic: noop,
    burstFX: noop,
    resoFX: noop,
    showEndOverlay: noop,
    hideEndOverlay: noop,
    render: noop,
    toast: noop,
    Sfx: { draw: noop, click: noop, card: noop, attack: noop },
    Pages: { cur: "battle", show: noop },
    _cineQueue: [],
    runCine: noop,
  });
  context.window = context;
  context.globalThis = context;
  context.addEventListener = () => {};
  context.dispatchEvent = () => true;
  return context;
}

export function loadBrowserData() {
  requireTargetFiles(["game-data.js"]);
  const context = browserLikeContext();
  vm.runInContext(readTarget("game-data.js"), context, { filename: targetPath("game-data.js") });
  const data = context.POEM513_DATA;
  const rules = context.POEM513_RULES;
  if (!data || !rules) {
    throw new Error("game-data.js 必须导出 window.POEM513_DATA 与 window.POEM513_RULES");
  }
  return { data: plain(data), rules: plain(rules), context };
}

export function loadEngineContext() {
  requireTargetFiles(["game-data.js", "engine.js"]);
  const context = browserLikeContext();
  vm.runInContext(readTarget("game-data.js"), context, { filename: targetPath("game-data.js") });
  vm.runInContext(readTarget("engine.js"), context, { filename: targetPath("engine.js") });
  if (!context.POEM513_ENGINE) throw new Error("engine.js 必须导出 window.POEM513_ENGINE");
  return {
    Engine: context.POEM513_ENGINE,
    data: plain(context.POEM513_DATA),
    rules: plain(context.POEM513_RULES),
    context,
  };
}

export function loadEngine() {
  return loadEngineContext().Engine;
}

export function loadNetworkApi() {
  requireTargetFiles(["netcode.js"]);
  const context = browserLikeContext();
  vm.runInContext(readTarget("netcode.js"), context, { filename: targetPath("netcode.js") });
  if (!context.POEM513_NET) throw new Error("netcode.js 必须导出 window.POEM513_NET");
  return { api: context.POEM513_NET, context };
}

export function extractNamedFunction(source, name) {
  const signature = new RegExp(`function\\s+${name}\\s*\\([^)]*\\)\\s*\\{`, "m");
  const match = signature.exec(source);
  if (!match) throw new Error(`源文件缺少函数：${name}`);
  const open = source.indexOf("{", match.index);
  let depth = 0;
  let quote = "";
  let escaped = false;
  let lineComment = false;
  let blockComment = false;
  for (let index = open; index < source.length; index += 1) {
    const character = source[index];
    const next = source[index + 1];
    if (lineComment) {
      if (character === "\n") lineComment = false;
      continue;
    }
    if (blockComment) {
      if (character === "*" && next === "/") { blockComment = false; index += 1; }
      continue;
    }
    if (quote) {
      if (escaped) escaped = false;
      else if (character === "\\") escaped = true;
      else if (character === quote) quote = "";
      continue;
    }
    if (character === "/" && next === "/") { lineComment = true; index += 1; continue; }
    if (character === "/" && next === "*") { blockComment = true; index += 1; continue; }
    if (character === "'" || character === "\"" || character === "`") { quote = character; continue; }
    if (character === "{") depth += 1;
    else if (character === "}") {
      depth -= 1;
      if (depth === 0) return source.slice(match.index, index + 1);
    }
  }
  throw new Error(`函数未闭合：${name}`);
}

export function extractInitializer(source, declaration) {
  const needle = `const ${declaration}`;
  const declarationStart = source.indexOf(needle);
  if (declarationStart < 0) throw new Error(`源文件缺少声明：${declaration}`);
  const equals = source.indexOf("=", declarationStart + needle.length);
  if (equals < 0) throw new Error(`源文件缺少赋值：${declaration}`);
  let start = equals + 1;
  while (/\s/.test(source[start])) start += 1;
  const open = source[start];
  const close = open === "{" ? "}" : open === "[" ? "]" : null;
  if (!close) throw new Error(`不支持的初始化表达式：${declaration}`);
  let depth = 0;
  let quote = "";
  let escaped = false;
  for (let index = start; index < source.length; index += 1) {
    const character = source[index];
    if (quote) {
      if (escaped) escaped = false;
      else if (character === "\\") escaped = true;
      else if (character === quote) quote = "";
      continue;
    }
    if (character === "'" || character === "\"" || character === "`") {
      quote = character;
      continue;
    }
    if (character === open) depth += 1;
    else if (character === close) {
      depth -= 1;
      if (depth === 0) return source.slice(start, index + 1);
    }
  }
  throw new Error(`初始化表达式未闭合：${declaration}`);
}

export function testReporter(scope) {
  let count = 0;
  return {
    test(name, callback) {
      callback();
      count += 1;
      console.log(`✓ ${name}`);
    },
    done() {
      console.log(`\n${scope}：${count} 组测试全部通过。`);
    },
  };
}
