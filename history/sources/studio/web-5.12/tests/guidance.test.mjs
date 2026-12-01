import assert from "node:assert/strict";
import vm from "node:vm";
import { readTarget, requireTargetFiles, targetPath, testReporter } from "./test-helpers.mjs";

requireTargetFiles(["guidance.js"]);
const report = testReporter("5.12前后连接视觉引导");
const context = vm.createContext({ console });
context.globalThis = context;
vm.runInContext(readTarget("guidance.js"), context, { filename: targetPath("guidance.js") });
const { classifyCandidate } = context.POEM512_GUIDANCE;
const card = (color, accept = []) => ({ color, accept });
const canConnect = (left, right) => left.accept.includes(right.color);

report.test("区分接前、接后与两端均可", () => {
  const chain = [card("火", ["水"]), card("水", ["木"])];
  assert.equal(classifyCandidate(card("金", ["火"]), chain, [card("金"), ...chain], canConnect).kind, "front");
  assert.equal(classifyCandidate(card("木"), chain, [...chain, card("木")], canConnect).kind, "back");
  assert.equal(classifyCandidate(card("木", ["火"]), chain, [card("木"), ...chain], canConnect).kind, "both");
});

report.test("能识别中插与由4.7自动重排形成的合法链", () => {
  const first = card("火", ["水", "土"]);
  const last = card("水", ["金"]);
  const middle = card("土", ["水"]);
  assert.equal(classifyCandidate(middle, [first, last], [first, middle, last], canConnect).kind, "insert");
  const reorder = card("木", ["金"]);
  assert.equal(classifyCandidate(reorder, [first, last], [last, reorder, first], canConnect).kind, "reorder");
});

report.test("非法原因同时说明链首需求与链尾开放色", () => {
  const chain = [card("火", ["水"]), card("水", ["木"] )];
  const result = classifyCandidate(card("土", ["金"]), chain, null, canConnect);
  assert.equal(result.kind, "invalid");
  assert.equal(result.legal, false);
  assert.match(result.detail, /需包含 火/);
  assert.match(result.detail, /链尾可接 木/);
  assert.match(result.detail, /此牌为 土/);
});

report.test("达到4张上限时只给调整提示，不另立出牌规则", () => {
  const chain = [card("金"), card("水"), card("木"), card("火")];
  const result = classifyCandidate(card("土"), chain, chain, canConnect, true);
  assert.equal(result.kind, "cap");
  assert.match(result.detail, /先取消一张/);
});

report.done();
