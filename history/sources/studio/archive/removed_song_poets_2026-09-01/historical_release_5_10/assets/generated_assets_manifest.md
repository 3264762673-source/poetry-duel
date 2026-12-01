# 5.10 生成式美术资产清单

生成方式：Codex 内置 `image_gen`（默认模式），2026-08-09。

所有人物均按面向初高中生及年轻群体的 SFW 标准生成；本地参考图只用于统一画面密度、光影和构图，不复制人物、标识或商业素材。

除下列重点 PNG 外，320 张网页版诗句牌均有可编辑 SVG 水墨底图：旧版288张原样保留，新增两位诗人的32张由 `tools/generate_web510_art.js` 按诗名、诗句、五行色、句序和确定性种子生成；同一首诗保持统一母题，四句仍有独立构图。脚本还为 Godot 数据中标题不同的诗篇补建别名底图；运行 `node tools/generate_web510_art.js` 可无损重建新增资产。Godot 会优先显示下列重点 PNG，再回退到对应 SVG。

## 诗人立绘

### `portraits/苏轼.png`

```text
Use case: stylized-concept
Asset type: premium full-body game character portrait for a Chinese poetry card game
Input images: Image 1 (李白.png) is a style and quality reference only; do not edit or reproduce the same character
Primary request: create a gender-swapped adult female interpretation of Song dynasty poet 苏轼, conveying expansive optimism, wit, resilience, and love of rivers and mountains
Scene/backdrop: moonlit Red Cliff-inspired river landscape, distant cliffs, drifting ink-clouds, a small wine cup and calligraphy brush as restrained narrative props
Subject: one clearly adult Chinese woman, age about 28–35, confident open posture, warm intelligent expression, fully clothed in layered Song-inspired hanfu with broad sleeves, dark vermilion, charcoal ink, muted gold details; dignified and heroic rather than sexualized
Style/medium: cinematic Chinese fantasy game key art, semi-realistic painterly rendering with refined 3D-like material depth, cohesive with Image 1 in finish and lighting but original
Composition/framing: vertical 9:16, full body visible, centered heroic silhouette, ornate but readable frame-like environmental motifs, generous safe crop around head and feet
Lighting/mood: dramatic moon rim light, warm lantern accent, subtle volumetric mist, luminous ink particles
Constraints: SFW and age-appropriate for middle-school audiences; fully covered torso and legs; anatomically natural hands; no text, no logo, no watermark, no UI, no copied trademark motifs, no resemblance to a real modern person
Avoid: cleavage, lingerie, bare thighs, fetish styling, pin-up pose, modern clothing, extra people, extra limbs, illegible calligraphy
```

### `portraits/李清照.png`

```text
Use case: stylized-concept
Asset type: premium full-body game character portrait for a Chinese poetry card game
Input images: Image 1 (王维.png) is a style and quality reference only; do not edit or reproduce the same character
Primary request: create an adult female heroic interpretation of Song dynasty poet 李清照, conveying lyrical precision, quiet intelligence, memory, loss, and inner resolve
Scene/backdrop: rain-washed Song garden and lakeside pavilion at dusk, lotus leaves, bronze incense vessel, scattered manuscript pages held by a gentle breeze
Subject: one clearly adult Chinese woman, age about 26–34, poised standing posture, observant calm expression, fully clothed in elegant layered Song-inspired hanfu, pale jade, celadon, smoky blue and restrained silver embroidery; refined scholar accessories and a small manuscript scroll
Style/medium: cinematic Chinese fantasy game key art, semi-realistic painterly rendering with refined 3D-like material depth, cohesive with Image 1 in finish and lighting but original
Composition/framing: vertical 9:16, full body visible, centered elegant silhouette with asymmetric flowing sleeves, generous safe crop around head and feet
Lighting/mood: cool rain atmosphere, soft jade lantern glow, silver rim light, delicate mist and floating ink motes, melancholic but strong
Constraints: SFW and age-appropriate for middle-school audiences; fully covered torso and legs; anatomically natural hands; no text, no logo, no watermark, no UI, no copied trademark motifs, no resemblance to a real modern person
Avoid: cleavage, lingerie, bare thighs, fetish styling, pin-up pose, modern clothing, extra people, extra limbs, illegible calligraphy
```

## 代表诗篇卡图

### `card_art/苏轼/水调歌头_明月几时有.png`

```text
Use case: stylized-concept
Asset type: vertical card illustration background for a Chinese poetry card game
Primary request: an original scene inspired by 苏轼《水调歌头·明月几时有》, expressing wonder before the moon and distant reunion
Scene/backdrop: vast full moon above a high Song-dynasty terrace, sea of clouds, silver river reflection far below, delicate palace silhouettes suggested inside the clouds
Style/medium: premium cinematic Chinese ink-and-color painting fused with refined game concept art, visible ink wash edges, mineral pigment highlights
Composition/framing: vertical 3:4 card art, strong central moon, layered depth, clear dark lower area and quiet negative space for card UI overlays
Lighting/mood: silver-blue moonlight with restrained warm gold accents, sublime and contemplative
Constraints: scenery only, no visible person, no text, no calligraphy, no logo, no watermark, no modern object, no copied game motifs
```

### `card_art/苏轼/念奴娇_赤壁怀古.png`

```text
Use case: stylized-concept
Asset type: vertical card illustration background for a Chinese poetry card game
Primary request: an original scene inspired by 苏轼《念奴娇·赤壁怀古》, expressing the great river, Red Cliff, ancient grandeur and heroic reflection
Scene/backdrop: immense river surging east beneath towering red-black cliffs, spray like snow, distant ruined banners and bronze glints dissolving into mist
Style/medium: premium cinematic Chinese ink-and-color painting fused with refined game concept art, energetic dry-brush water and mineral red pigment
Composition/framing: vertical 3:4 card art, sweeping diagonal river, monumental cliff silhouette, open center for card text overlay
Lighting/mood: stormy charcoal sky, ember-red sunset fracture, dramatic but not violent
Constraints: scenery only, no visible person, no text, no calligraphy, no logo, no watermark, no modern object, no copied game motifs
```

### `card_art/李清照/如梦令_常记溪亭日暮.png`

```text
Use case: stylized-concept
Asset type: vertical card illustration background for a Chinese poetry card game
Primary request: an original scene inspired by 李清照《如梦令·常记溪亭日暮》, expressing a joyful dusk boat lost among lotus flowers and startled water birds
Scene/backdrop: lotus-filled lake at sunset, a small empty Song-style skiff turning through dense leaves, several white egrets lifting into rose-gold mist, ripples and fallen petals
Style/medium: premium cinematic Chinese ink-and-color painting fused with refined game concept art, soft ink blooms and translucent mineral greens
Composition/framing: vertical 3:4 card art, boat low in frame, birds rising toward light, ample calm center for card UI overlays
Lighting/mood: warm coral dusk, jade greens, playful dreamlike movement
Constraints: scenery only, no visible person, no text, no calligraphy, no logo, no watermark, no modern object, no copied game motifs
```

### `card_art/李清照/声声慢_寻寻觅觅.png`

```text
Use case: stylized-concept
Asset type: vertical card illustration background for a Chinese poetry card game
Primary request: an original scene inspired by 李清照《声声慢·寻寻觅觅》, expressing autumn rain, yellow flowers, returning geese and quiet endurance
Scene/backdrop: rain-dark Song garden courtyard at dusk, sparse yellow chrysanthemums beside wet stone steps, a bronze incense burner cooling, migrating geese high beyond tiled roofs
Style/medium: premium cinematic Chinese ink-and-color painting fused with refined game concept art, layered gray ink washes, delicate celadon and muted gold pigments
Composition/framing: vertical 3:4 card art, foreground flowers and vessel, deep empty corridor, soft negative space for card UI overlays
Lighting/mood: cold blue-gray drizzle with a single warm lantern reflection, restrained melancholy and resilience
Constraints: scenery only, no visible person, no text, no calligraphy, no logo, no watermark, no modern object, no copied game motifs
```
