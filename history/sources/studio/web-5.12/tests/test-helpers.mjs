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
  console.error(`[WAIT] 5.12 主实现尚未齐备：${missing.join(", ")}`);
  console.error("       完成主实现后重新执行：node web-5.12/tests/run-all.mjs");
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

export function browserLikeContext() {
  const storage = new Map();
  const context = vm.createContext({
    console,
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
    localStorage: {
      getItem(key) { return storage.has(key) ? storage.get(key) : null; },
      setItem(key, value) { storage.set(key, String(value)); },
      removeItem(key) { storage.delete(key); },
    },
    document: {
      querySelector() { return null; },
      querySelectorAll() { return []; },
      createElement() { return { style: {}, dataset: {}, appendChild() {} }; },
      head: { appendChild() {} },
    },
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
  const data = context.POEM47_DATA || context.POEM_CARD_DATA || context.POEM512_DATA;
  if (!data) {
    throw new Error("game-data.js 必须导出 window.POEM47_DATA（兼容 POEM_CARD_DATA / POEM512_DATA）");
  }
  return { data: plain(data), rules: plain(context.POEM47_RULES || context.POEM512_RULE_LOCK), context };
}

export function loadEngine() {
  requireTargetFiles(["game-data.js", "engine.js"]);
  const context = browserLikeContext();
  vm.runInContext(readTarget("game-data.js"), context, { filename: targetPath("game-data.js") });
  vm.runInContext(readTarget("engine.js"), context, { filename: targetPath("engine.js") });
  if (!context.POEM47_ENGINE) throw new Error("engine.js 必须导出 window.POEM47_ENGINE");
  return context.POEM47_ENGINE;
}

export function extractInitializer(source, declaration) {
  const needle = `const ${declaration}`;
  const declarationStart = source.indexOf(needle);
  if (declarationStart < 0) throw new Error(`4.7源文件缺少声明：${declaration}`);
  const equals = source.indexOf("=", declarationStart + needle.length);
  if (equals < 0) throw new Error(`4.7源文件缺少赋值：${declaration}`);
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

export function extractOriginalCoreScript(html) {
  const blocks = [...html.matchAll(/<script\b(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)]
    .map((match) => match[1]);
  const core = blocks.find((block) => block.includes("const POOLS =") && block.includes("function resolveCards"));
  if (!core) throw new Error("无法从4.7单文件提取核心规则脚本");
  return core;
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
      console.log(`\n${scope}：${count}组测试全部通过。`);
    },
  };
}
