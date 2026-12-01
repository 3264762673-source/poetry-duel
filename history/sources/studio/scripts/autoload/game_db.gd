extends Node

signal config_changed
signal build_changed

const DATA_PATH := "res://data/game_data.json"
const RULES_PATH := "res://data/rules_5_15.json"
# Keep 5.10 editor/build saves intact. Their variable hero attributes and partial
# decks are not legal under the fixed 5.15 standard contract.
const CONFIG_PATH := "user://poemfight_config_515.json"
const BUILD_PATH := "user://poemfight_build_515.json"

var source_data: Dictionary = {}
var rules: Dictionary = {}
var config: Dictionary = {}
var build: Dictionary = {
	"poet": "",
	"hero_id": "",
	"alloc": {"initHand": 0, "drawPerTurn": 0, "maxPoems": 0, "handCap": 0},
	"picked": {}
}
var _uid_counter := 0


func _ready() -> void:
	load_all()


func load_all() -> void:
	source_data = _read_json(DATA_PATH)
	rules = _read_json(RULES_PATH)
	config = normalize_config(_default_config())
	if FileAccess.file_exists(CONFIG_PATH):
		var saved := _read_json(CONFIG_PATH)
		if not saved.is_empty():
			config = normalize_config(saved)
	if FileAccess.file_exists(BUILD_PATH):
		var saved_build := _read_json(BUILD_PATH)
		if not saved_build.is_empty():
			for key in saved_build:
				build[key] = saved_build[key]
	ensure_build()

func _read_json(path: String) -> Dictionary:
	var file := FileAccess.open(path, FileAccess.READ)
	if file == null:
		push_error("无法读取 JSON：" + path)
		return {}
	var parsed = JSON.parse_string(file.get_as_text())
	return parsed if parsed is Dictionary else {}


func _write_json(path: String, value: Variant) -> bool:
	var file := FileAccess.open(path, FileAccess.WRITE)
	if file == null:
		return false
	file.store_string(JSON.stringify(value, "\t", false))
	return true


func _default_config() -> Dictionary:
	var out: Dictionary = {}
	for pool in source_data.get("pools", []):
		var poet: String = pool.get("poet", "")
		var poems: Array = []
		for poem in pool.get("poems", []):
			var lines: Array = []
			for card in poem.get("cards", []):
				lines.append({
					"verse": card.get("verse", ""),
					"color": card.get("color", "金"),
					"type": card.get("type", "attack"),
					"value": int(card.get("value", 0)),
					"extraAccept": card.get("extraAccept", []).duplicate(true)
				})
			poems.append({
				"title": poem.get("title", ""),
				"tags": poem.get("tags", []).duplicate(true),
				"full": poem.get("full", {}).duplicate(true),
				"lines": lines
			})
		out[poet] = {
			"identity": pool.get("identity", ""),
			"heroes": pool.get("heroes", []).duplicate(true),
			"poems": poems
		}
	return out


func normalize_config(candidate: Dictionary) -> Dictionary:
	var defaults := _default_config()
	# 只接纳当前基础卡池中的六位诗人，旧存档里的扩展角色不会重新渗回运行数据。
	var result: Dictionary = {}
	for poet in defaults:
		if candidate.has(poet) and candidate[poet] is Dictionary:
			result[poet] = candidate[poet].duplicate(true)
		else:
			result[poet] = defaults[poet].duplicate(true)
		var pc: Dictionary = result[poet]
		if pc.get("heroes", []).is_empty():
			pc["heroes"] = defaults[poet]["heroes"].duplicate(true)
		if String(pc.get("identity", "")).is_empty():
			pc["identity"] = defaults[poet]["identity"]
		var clean_poems: Array = []
		for poem in pc.get("poems", []):
			if not poem is Dictionary or poem.get("lines", []).size() != int(rule("cardsPerPoem", 4)):
				continue
			poem["tags"] = poem.get("tags", []).slice(0, 2)
			if not poem.has("full"):
				poem["full"] = {"name": "整诗爆发", "ops": [{"type": "attack", "value": 5}]}
			for line in poem.get("lines", []):
				if not source_data.get("fxMeta", {}).has(line.get("type", "")):
					line["type"] = "attack"
				line["value"] = int(line.get("value", 0))
				line["extraAccept"] = line.get("extraAccept", []).filter(
					func(color): return color in source_data.get("wuxing", [])
				)
			clean_poems.append(poem)
		pc["poems"] = clean_poems if clean_poems.size() == defaults[poet]["poems"].size() else defaults[poet]["poems"].duplicate(true)
		for hero_value in pc.get("heroes", []):
			if not hero_value is Dictionary:
				continue
			var hero: Dictionary = hero_value
			hero["base"] = standard_stats()
	return result


func standard_stats() -> Dictionary:
	return {
		"initHand": int(rule("initialHand", 6)),
		"drawPerTurn": int(rule("drawPerRound", 2)),
		"maxPoems": int(rule("deckPoems", 4)),
		"handCap": int(rule("defaultHandCap", 8))
	}


func save_config() -> bool:
	var ok := _write_json(CONFIG_PATH, config)
	if ok:
		config_changed.emit()
	return ok


func save_build() -> bool:
	var ok := _write_json(BUILD_PATH, build)
	if ok:
		build_changed.emit()
	return ok


func reset_config() -> void:
	config = normalize_config(_default_config())
	save_config()


func export_config(path: String) -> bool:
	return _write_json(path, config)


func import_config(path: String) -> bool:
	var imported := _read_json(path)
	if imported.is_empty():
		return false
	config = normalize_config(imported)
	save_config()
	ensure_build()
	return true


func poets() -> Array:
	return config.keys()


func poet_data(poet: String) -> Dictionary:
	return config.get(poet, {})


func poems_for(poet: String) -> Array:
	return poet_data(poet).get("poems", [])


func heroes_for(poet: String) -> Array:
	return poet_data(poet).get("heroes", [])


func passive_for(poet: String) -> Dictionary:
	var overrides := {
		"李白": {"name": "酒剑豪情", "desc": "每次吟出至少3句后，获得1点雅兴。"},
		"杜甫": {"name": "沉郁顿挫", "desc": "你的每次护势效果额外+1（仍受6点上限限制）。"},
		"王维": {"name": "辋川心印", "desc": "落笔成章时，每项绝技的折算效果额外+1。"},
		"白居易": {"name": "歌行流转", "desc": "一次连吟横跨至少2首诗后，额外摸1张。"},
		"贾岛": {"name": "苦吟推敲", "desc": "寻句额外+1；换韵时额外摸1张。"},
		"高适": {"name": "边塞铁马", "desc": "成功驳句后，无视护势直取1点文心。"}
	}
	return overrides.get(poet, source_data.get("poetPassives", {}).get(poet, {}))


func rule(key: String, fallback: Variant = null) -> Variant:
	return rules.get(key, fallback)


func counters(attacker_color: String, defender_color: String) -> bool:
	return String(rules.get("counter", {}).get(attacker_color, "")) == defender_color


func counter_hint(color: String) -> String:
	return String(rules.get("counter", {}).get(color, ""))


func topic_for_round(round_index: int) -> String:
	var topics: Array = rules.get("topics", [])
	if topics.is_empty():
		return ""
	return String(topics[posmod(round_index - 1, topics.size())])


func balanced_effect_value(effect_type: String, raw_value: int) -> int:
	var tuning: Dictionary = rules.get("effectTuning", {}).get(effect_type, {})
	if tuning.is_empty():
		return maxi(0, raw_value)
	var scaled := ceili(float(raw_value) * float(tuning.get("scale", 1.0)))
	return clampi(scaled, int(tuning.get("min", 0)), int(tuning.get("max", 99)))


func fx_meta(effect_type: String) -> Dictionary:
	var meta: Dictionary = source_data.get("fxMeta", {}).get(effect_type, {"name": effect_type, "ico": "·", "desc": ""}).duplicate(true)
	var names := {
		"attack": ["锋芒", "造成N点锋芒（先抵护势，再扣文心）"],
		"defense": ["护势", "获得N点护势（上限6）"],
		"draw": ["采思", "从诗囊摸N张牌"],
		"pierce": ["直取", "无视护势，直接削减文心"],
		"mend": ["养气", "恢复文心，不超过12"],
		"seek": ["寻句", "从诗囊检索本诗诗句"],
		"chainatk": ["诗势", "随本次连吟句数提升锋芒"],
		"shred": ["削势", "削减对方护势"]
	}
	if names.has(effect_type):
		meta["name"] = names[effect_type][0]
		meta["desc"] = names[effect_type][1]
	return meta


func ensure_build() -> void:
	var poet_list := poets()
	if poet_list.is_empty():
		return
	if not config.has(build.get("poet", "")):
		build["poet"] = poet_list[0]
	var heroes := heroes_for(build["poet"])
	if heroes.is_empty():
		build["hero_id"] = ""
	elif not heroes.any(func(h): return h.get("id", "") == build.get("hero_id", "")):
		build["hero_id"] = heroes[0].get("id", "")
	if not build.has("alloc") or not build["alloc"] is Dictionary:
		build["alloc"] = {"initHand": 0, "drawPerTurn": 0, "maxPoems": 0, "handCap": 0}
	if not build.has("picked") or not build["picked"] is Dictionary:
		build["picked"] = {}
	var clean_picked: Dictionary = {}
	for available_poet in config:
		var available_titles: Array = poems_for(available_poet).map(func(poem): return poem.get("title", ""))
		clean_picked[available_poet] = build["picked"].get(available_poet, []).filter(
			func(title): return title in available_titles
		)
	build["picked"] = clean_picked
	if not build["picked"].has(build["poet"]):
		build["picked"][build["poet"]] = []


func select_poet(poet: String) -> void:
	if not config.has(poet):
		return
	build["poet"] = poet
	build["alloc"] = {"initHand": 0, "drawPerTurn": 0, "maxPoems": 0, "handCap": 0}
	var heroes := heroes_for(poet)
	build["hero_id"] = heroes[0].get("id", "") if not heroes.is_empty() else ""
	if not build["picked"].has(poet):
		build["picked"][poet] = []
	save_build()


func select_hero(hero_id: String) -> void:
	if heroes_for(build.get("poet", "")).any(func(h): return h.get("id", "") == hero_id):
		build["hero_id"] = hero_id
		build["alloc"] = {"initHand": 0, "drawPerTurn": 0, "maxPoems": 0, "handCap": 0}
		save_build()


func current_hero() -> Dictionary:
	for hero in heroes_for(build.get("poet", "")):
		if hero.get("id", "") == build.get("hero_id", ""):
			return hero
	return {}


func hero_stats(custom_build: Dictionary = {}) -> Dictionary:
	# 5.15 removes attribute-point stat variance: both sides always use 6/2/4/8.
	return standard_stats()


func points_used() -> int:
	var total := 0
	for value in build.get("alloc", {}).values():
		total += int(value)
	return total


func adjust_alloc(stat: String, delta: int) -> bool:
	# Kept as a compatibility surface for the old forge screen. Standard stats are
	# intentionally non-adjustable in 5.15.
	return false


func picked_titles(poet: String = "") -> Array:
	var p := poet if not poet.is_empty() else String(build.get("poet", ""))
	return build.get("picked", {}).get(p, []).duplicate()


func set_picked(titles: Array) -> void:
	build["picked"][build["poet"]] = titles.duplicate()
	save_build()


func valid_build(candidate: Dictionary = {}) -> bool:
	var target := get_current_build() if candidate.is_empty() else candidate
	var poet := String(target.get("poet", ""))
	if not config.has(poet):
		return false
	var hero_id := String(target.get("hero_id", target.get("heroId", "")))
	if not heroes_for(poet).any(func(hero): return hero.get("id", "") == hero_id):
		return false
	var alloc: Dictionary = target.get("alloc", {})
	var allowed_stats := ["initHand", "drawPerTurn", "maxPoems", "handCap"]
	var spent := 0
	for key in alloc:
		if key not in allowed_stats:
			return false
		var amount := int(alloc[key])
		if amount < 0 or amount > 3:
			return false
		spent += amount
	if spent > int(source_data.get("limits", {}).get("heroPoints", 3)):
		return false
	var titles: Array = target.get("titles", [])
	var unique_titles: Dictionary = {}
	var available_titles: Array = poems_for(poet).map(func(poem): return poem.get("title", ""))
	for title in titles:
		if title not in available_titles or unique_titles.has(title):
			return false
		unique_titles[title] = true
	var stats: Dictionary = hero_stats(target)
	for meta in source_data.get("statMeta", []):
		var key := String(meta.get("key", ""))
		var value := int(stats.get(key, 0))
		if value < int(meta.get("min", 0)) or value > int(meta.get("max", 99)):
			return false
	return titles.size() == int(rule("deckPoems", 4)) and titles.size() == int(stats.get("maxPoems", 4))


func get_current_build() -> Dictionary:
	return {
		"poet": build.get("poet", ""),
		"hero_id": build.get("hero_id", ""),
		"heroId": build.get("hero_id", ""),
		"alloc": build.get("alloc", {}).duplicate(true),
		"titles": picked_titles(),
		"stats": hero_stats()
	}


func make_deck(poet: String, selected_titles: Array) -> Array:
	var selected := selected_titles
	var cards: Array = []
	var poem_list := poems_for(poet)
	for poem_index in poem_list.size():
		var poem: Dictionary = poem_list[poem_index]
		if not selected.is_empty() and poem.get("title", "") not in selected:
			continue
		var lines: Array = poem.get("lines", [])
		for index in lines.size():
			var line: Dictionary = lines[index]
			var accept: Array = []
			if index < lines.size() - 1:
				accept.append(lines[index + 1].get("color", "金"))
			for extra in line.get("extraAccept", []):
				if extra not in accept:
					accept.append(extra)
			_uid_counter += 1
			var full: Dictionary = poem.get("full", {})
			cards.append({
				"id": "%s-%s-%s" % [Time.get_ticks_usec(), _uid_counter, randi()],
				"poet": poet,
				"poem": poem.get("title", ""),
				"poemIndex": poem_index,
				"lineNo": index + 1,
				"maxLine": lines.size(),
				"verse": line.get("verse", ""),
				"color": line.get("color", "金"),
				"accept": accept,
				"type": line.get("type", "attack"),
				"value": int(line.get("value", 0)),
				"tags": poem.get("tags", []).duplicate(),
				"fullName": full.get("name", "整诗爆发"),
				"fullOps": full.get("ops", []).duplicate(true),
				"resonanceTag": full.get("resonanceTag", ""),
				"resonanceOps": full.get("resonanceOps", []).duplicate(true)
			})
	cards.shuffle()
	return cards


func poem_art_path(poet: String, poem_title: String) -> String:
	var featured := featured_card_art_path(poet, poem_title)
	if not featured.is_empty():
		return featured
	var original := "res://assets/art/poems/%s/%s.svg" % [_safe_name(poet), _safe_name(poem_title)]
	if ResourceLoader.exists(original):
		return original
	return ""


func verse_art_path(poet: String, poem_title: String, line_no: int) -> String:
	# 5.14 起四句共用整诗母图，CardView 根据 line_no 裁切四分之一。
	var poem_scroll := poem_art_path(poet, poem_title)
	if not poem_scroll.is_empty():
		return poem_scroll
	var original := "res://assets/art/verses/%s/%s_%02d.svg" % [_safe_name(poet), _safe_name(poem_title), line_no]
	if ResourceLoader.exists(original):
		return original
	return ""


func featured_card_art_path(poet: String, poem_title: String) -> String:
	var path := "res://assets/art_v2/poems/%s/%s/runtime.webp" % [poet, poem_title]
	return path if FileAccess.file_exists(path) else ""


func portrait_path(poet: String) -> String:
	var v2 := "res://assets/art_v2/portraits/%s.webp" % _safe_name(poet)
	if FileAccess.file_exists(v2):
		return v2
	var png := "res://assets/portraits/%s.png" % _safe_name(poet)
	if ResourceLoader.exists(png):
		return png
	var svg := "res://assets/art/portraits/%s.svg" % _safe_name(poet)
	return svg if ResourceLoader.exists(svg) else ""


func _safe_name(text: String) -> String:
	var out := text
	for ch in ["/", "\\", ":", "*", "?", "\"", "<", ">", "|", "·", " ", "。", "，"]:
		out = out.replace(ch, "_")
	return out
