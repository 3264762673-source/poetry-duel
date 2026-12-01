import { spawnSync } from "node:child_process";
import { requireTargetFiles, targetPath } from "./test-helpers.mjs";

const required = ["index.html", "styles.css", "vfx.css", "game-data.js", "engine.js", "netcode.js", "app.js", "guidance.js", "vfx.js"];
requireTargetFiles(required);

const tests = [
  "data-parity.test.mjs",
  "rules-parity.test.mjs",
  "source-parity.test.mjs",
  "guidance.test.mjs",
];

for (const test of tests) {
  console.log(`\n=== ${test} ===`);
  const result = spawnSync(process.execPath, [targetPath("tests", test)], {
    cwd: targetPath(".."),
    stdio: "inherit",
  });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}

for (const file of ["game-data.js", "engine.js", "netcode.js", "app.js", "guidance.js", "vfx.js"]) {
  const result = spawnSync(process.execPath, ["--check", targetPath(file)], { stdio: "pipe", encoding: "utf8" });
  if (result.status !== 0) {
    process.stderr.write(result.stderr || result.stdout);
    process.exit(result.status ?? 1);
  }
  console.log(`✓ ${file} 语法检查`);
}

console.log("\nRULE LOCK 5.12 PASS：4.7数据、核心规则、构筑边界、胜负与PeerJS协议均未改变。 ");
