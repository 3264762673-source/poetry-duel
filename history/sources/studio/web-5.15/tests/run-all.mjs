import { spawnSync } from "node:child_process";
import { requireTargetFiles, targetPath } from "./test-helpers.mjs";

const runtimeFiles = [
  "game-data.js",
  "engine.js",
  "netcode.js",
  "app.js",
  "guidance.js",
  "vfx.js",
];
requireTargetFiles(["index.html", "styles.css", "vfx.css", ...runtimeFiles]);

const tests = [
  "data-5.13.test.mjs",
  "manuscript-5.13.test.mjs",
  "momentum-5.13.test.mjs",
  "balance-closeout-5.13.test.mjs",
  "netcode-5.13.test.mjs",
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

console.log("\n=== JavaScript syntax ===");
for (const file of runtimeFiles) {
  const result = spawnSync(process.execPath, ["--check", targetPath(file)], {
    stdio: "pipe",
    encoding: "utf8",
  });
  if (result.status !== 0) {
    process.stderr.write(result.stderr || result.stdout);
    process.exit(result.status ?? 1);
  }
  console.log(`✓ ${file}`);
}

console.log("\nPOEM 5.15 PASS：四诗十六张、跨轮诗稿/双章、句势六轮、统一终局与房主权威联机契约均通过。\n");
