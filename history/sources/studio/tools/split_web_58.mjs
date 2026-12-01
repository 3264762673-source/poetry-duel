import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const sourcePath = path.join(root, "诗战4.7·千秋诗宴.html");
const outputDir = path.join(root, "web-5.8");
const source = fs.readFileSync(sourcePath, "utf8");

const styleMatch = source.match(/<style>([\s\S]*?)<\/style>/i);
const scriptMatches = [...source.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/gi)];
if (!styleMatch || scriptMatches.length < 2) {
  throw new Error("无法识别 4.7 网页中的样式或主脚本");
}

const mainScript = scriptMatches.at(-1)[1];
let html = source
  .replace(styleMatch[0], '<link rel="stylesheet" href="styles.css" />')
  .replace(scriptMatches.at(-1)[0], '<script src="app.js" defer></script>')
  .replaceAll("诗战4.7", "诗牌5.8")
  .replaceAll("诗战 4.7", "诗牌 5.8");

fs.mkdirSync(outputDir, { recursive: true });
fs.writeFileSync(path.join(outputDir, "index.html"), html, "utf8");
fs.writeFileSync(path.join(outputDir, "styles.css"), styleMatch[1].trimStart(), "utf8");
fs.writeFileSync(path.join(outputDir, "app.js"), mainScript.trimStart(), "utf8");
console.log(`已拆分到 ${outputDir}`);
