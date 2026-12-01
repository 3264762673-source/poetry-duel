import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const profileFile = process.argv[2] || path.join(here, "5.18-balanced-profile.json");
const profile = JSON.parse(fs.readFileSync(profileFile, "utf8"));

function textCompare(a, b) { return a < b ? -1 : a > b ? 1 : 0; }
function stableJson(value) {
  if (Array.isArray(value)) return `[${value.map(stableJson).join(",")}]`;
  if (value && typeof value === "object") {
    return `{${Object.keys(value).sort(textCompare).map((key) => `${JSON.stringify(key)}:${stableJson(value[key])}`).join(",")}}`;
  }
  return JSON.stringify(value);
}
function sha256(value) { return crypto.createHash("sha256").update(value, "utf8").digest("hex"); }
function requireCondition(condition, message) { if (!condition) throw new Error(message); }
function assertSortedUnique(label, entries) {
  const targets = entries.map((entry) => entry.target);
  requireCondition(targets.every(Boolean), `${label} 含空 target`);
  requireCondition(new Set(targets).size === targets.length, `${label} target 不唯一`);
  requireCondition(targets.every((target, index) => index === 0 || targets[index - 1] <= target), `${label} 未稳定排序`);
}
function assertUnique(label, entries) {
  const targets = entries.map((entry) => entry.target);
  requireCondition(targets.every(Boolean), `${label} 含空 target`);
  requireCondition(new Set(targets).size === targets.length, `${label} target 不唯一`);
}

requireCondition(profile.schema === "godotpoemfight.balance-profile/v1", "schema 不匹配");
requireCondition(profile.version === "5.18" && profile.edition === "5.18-balanced", "version/edition 不匹配");
requireCondition(profile.shapeHash && profile.source && profile.sourceHashes, "缺少 source hashes 或 shape hash");
assertSortedUnique("systemChanges", profile.systemChanges);
assertSortedUnique("heroChanges", profile.heroChanges);
assertSortedUnique("poolNumericChanges", profile.poolNumericChanges);
assertUnique("全部 changes", [...profile.systemChanges, ...profile.heroChanges, ...profile.poolNumericChanges]);

const { selfCheck, ...payload } = profile;
requireCondition(selfCheck && selfCheck.uniqueTargets === true, "selfCheck.uniqueTargets 不为 true");
requireCondition(selfCheck.counts.systemChanges === profile.systemChanges.length, "systemChanges count 不匹配");
requireCondition(selfCheck.counts.heroChanges === profile.heroChanges.length, "heroChanges count 不匹配");
requireCondition(selfCheck.counts.poolNumericChanges === profile.poolNumericChanges.length, "poolNumericChanges count 不匹配");
requireCondition(selfCheck.counts.totalChanges === profile.systemChanges.length + profile.heroChanges.length + profile.poolNumericChanges.length, "totalChanges count 不匹配");
requireCondition(selfCheck.payloadSha256 === sha256(stableJson(payload)), "payloadSha256 不匹配");

const minPoems = profile.systemChanges.find((change) => change.target === "engine.js:MIN_POEMS");
requireCondition(minPoems && minPoems.old === 2 && minPoems.next === 4, "profile 不是固定 4 首版本");
requireCondition(profile.heroChanges.every((change) => !change.target.endsWith(".base.maxPoems") || change.next === 4), "profile 含非 4 首英雄携诗上限");

const diffPath = path.join(path.dirname(profileFile), profile.source.diffFile);
if (fs.existsSync(diffPath)) requireCondition(profile.source.diffSha256 === sha256(fs.readFileSync(diffPath, "utf8")), "源 numeric-only diff 哈希不匹配");

console.log(JSON.stringify({
  valid: true,
  profileFile: path.resolve(profileFile),
  payloadSha256: selfCheck.payloadSha256,
  counts: selfCheck.counts,
}, null, 2));
