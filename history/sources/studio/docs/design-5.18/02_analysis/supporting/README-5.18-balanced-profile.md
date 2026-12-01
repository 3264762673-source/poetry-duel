# 5.18 Balanced Profile

`5.18-balanced-profile.json` 是构建工具可直接消费的最终数值包，只含固定 4 首 / 16 张的 5.18-B 改动；不含已否决的 12 张方案，也不含 5/6 首候选或模拟数据。

每条改动都有唯一、稳定排序的 `target`、`old`、`next`；系统项额外给出唯一的 `sourceNeedle` 和 `expectedOccurrences: 1`。构建工具应先比对 `old`（及系统项的 needle）与源文件、再写入 `next`，并拒绝 source hash、shape hash 或 self-check 不匹配的输入。

复算并重写全部派生文件（生成时会执行内置自校验）：

```powershell
node pure_numeric_balance_model.mjs
```

只验证已写出的 profile：

```powershell
node verify_5.18_balanced_profile.mjs
```

校验包括 schema/version/edition、三个改动数组各自唯一且稳定排序、三数组合并后的全局唯一、计数、固定 4 首约束、源 diff SHA-256 与 payload SHA-256。`payloadSha256` 按 profile 去除 `selfCheck` 后的递归键排序 JSON（数组顺序保留）计算。
