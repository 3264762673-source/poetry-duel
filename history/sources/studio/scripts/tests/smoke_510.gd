extends Node

const SCREEN_PATHS := [
	"res://scenes/screens/home_screen.tscn",
	"res://scenes/screens/hero_screen.tscn",
	"res://scenes/screens/deck_screen.tscn",
	"res://scenes/screens/online_screen.tscn",
	"res://scenes/screens/codex_screen.tscn",
	"res://scenes/screens/forge_screen.tscn",
	"res://scenes/screens/guide_screen.tscn",
	"res://scenes/screens/battle_screen.tscn"
]

var failures: Array[String] = []


func _ready() -> void:
	await get_tree().process_frame
	_check_data_and_standard_build()
	_check_symmetric_draw_contract()
	_check_cross_round_manuscript_contract()
	_check_dual_chapter_victory()
	_check_solo_response_loop()
	await _check_screens()
	if failures.is_empty():
		print("SMOKE 5.15 PASS: 6 poets, 72 poems, 288 lines, 4 poems/16 cards, 6/2/8, symmetric draw, cross-round manuscripts, dual chapter")
		get_tree().quit(0)
	else:
		for message in failures:
			push_error(message)
		get_tree().quit(1)


func _check_data_and_standard_build() -> void:
	if GameDB.rule("version", "") != "5.15":
		failures.append("未加载 5.15 规则文件")
	if int(GameDB.rule("startMind", 0)) != 18 or int(GameDB.rule("armorCap", 0)) != 6:
		failures.append("18 文心 / 6 护势规则错误")
	if int(GameDB.rule("initialHand", 0)) != 6 or int(GameDB.rule("drawPerRound", 0)) != 2:
		failures.append("6 起手 / 每轮双方抽 2 的规则错误")
	if int(GameDB.rule("deckPoems", 0)) != 4 or int(GameDB.rule("deckSize", 0)) != 16 or int(GameDB.rule("defaultHandCap", 0)) != 8:
		failures.append("4 诗 / 16 卡 / 手牌 8 的规则错误")
	if int(GameDB.rule("chapterWinCount", 0)) != 2 or int(GameDB.rule("maxRounds", 0)) != 6:
		failures.append("双章 / 六轮规则错误")
	if GameDB.poets().size() != 6:
		failures.append("诗人数量应为 6")
	var poems := 0
	var cards := 0
	for poet_value in GameDB.poets():
		var poet := String(poet_value)
		if GameDB.poems_for(poet).size() != 12 or GameDB.heroes_for(poet).size() != 3:
			failures.append("%s 的 12 诗 / 3 形态数据不完整" % poet)
		for poem_value in GameDB.poems_for(poet):
			var poem: Dictionary = poem_value
			poems += 1
			var lines: Array = poem.get("lines", [])
			cards += lines.size()
			if lines.size() != 4:
				failures.append("《%s》不是四句诗组" % poem.get("title", ""))
	if poems != 72 or cards != 288:
		failures.append("数据规模应为 72 诗 / 288 句，实际 %d / %d" % [poems, cards])
	var stats := GameDB.standard_stats()
	if stats != {"initHand": 6, "drawPerTurn": 2, "maxPoems": 4, "handCap": 8}:
		failures.append("标准属性不是固定 6/2/4/8")
	var build := _build_for("李白")
	if not GameDB.valid_build(build):
		failures.append("四诗标准构筑未通过验证")
	build["titles"] = build["titles"].slice(0, 3)
	if GameDB.valid_build(build):
		failures.append("不足四诗的构筑被错误接受")


func _check_symmetric_draw_contract() -> void:
	var engine := BattleEngine.new()
	engine.setup_match(_build_for("李白"), _build_for("杜甫"))
	var player: Dictionary = engine.state["player"]
	var enemy: Dictionary = engine.state["enemy"]
	if player.get("hand", []).size() != 6 or enemy.get("hand", []).size() != 6:
		failures.append("R1 起手不是双方各 6 张")
	if player.get("deck", []).size() != 10 or enemy.get("deck", []).size() != 10:
		failures.append("R1 16 张诗组扣除起手后牌库数量错误")
	if int(engine.state.get("drawn_round", 0)) != 1:
		failures.append("R1 抽牌标记错误，可能导致敌方额外摸牌")
	engine.state["round"] = 2
	engine._draw_round_refill_if_needed()
	if player.get("hand", []).size() != 8 or enemy.get("hand", []).size() != 8:
		failures.append("R2 未让双方对称各摸 2 张")
	if player.get("deck", []).size() != 8 or enemy.get("deck", []).size() != 8:
		failures.append("R2 对称抽牌后的牌库数量错误")
	engine._draw_round_refill_if_needed()
	if player.get("hand", []).size() != 8 or enemy.get("hand", []).size() != 8:
		failures.append("同一轮重复执行了抽牌")


func _check_cross_round_manuscript_contract() -> void:
	var engine := BattleEngine.new()
	engine.setup_match(_build_for("李白"), _build_for("杜甫"))
	var cards := _poem_cards("稿契约")
	var actor: Dictionary = engine.state["player"]
	var target: Dictionary = engine.state["enemy"]
	actor["hand"] = cards.slice(0, 3)
	actor["deck"] = [cards[3]]
	actor["grave"] = []
	engine.state["round"] = 1
	engine._settle_verse(actor, target, cards[0], 1)
	engine.state["round"] = 2
	engine._settle_verse(actor, target, cards[1], 1)
	engine.state["round"] = 3
	engine._settle_verse(actor, target, cards[2], 1)
	var record: Dictionary = actor.get("manuscripts", {}).get("稿契约", {})
	if record.get("lines", []) != [1, 2, 3]:
		failures.append("诗稿没有跨轮保存三个唯一诗句")
	if actor.get("hand", []).find_custom(func(card): return card.get("id", "") == cards[3].get("id", "")) < 0:
		failures.append("三句诗稿没有把缺句检索入手")
	if actor.get("deck", []).any(func(card): return card.get("id", "") == cards[3].get("id", "")):
		failures.append("检索后缺句仍留在诗囊")
	if not actor.get("fullDone", []).is_empty() or actor.get("played", []).any(func(card): return card.get("id", "") == cards[3].get("id", "")):
		failures.append("三句诗稿错误地自动打出或自动成章")
	engine.state["round"] = 4
	engine.play_cards(actor, [cards[3]])
	engine._settle_verse(actor, target, cards[3], 1)
	if actor.get("fullDone", []).size() != 1 or int(actor.get("battleStats", {}).get("chapter", 0)) != 1:
		failures.append("第四个唯一诗句未恰好成章一次")
	engine._settle_verse(actor, target, cards[3], 1)
	if actor.get("fullDone", []).size() != 1 or int(actor.get("battleStats", {}).get("chapter", 0)) != 1:
		failures.append("重复诗句错误地重复成章")


func _check_dual_chapter_victory() -> void:
	var engine := BattleEngine.new()
	engine.setup_match(_build_for("李白"), _build_for("杜甫"))
	var actor: Dictionary = engine.state["player"]
	var target: Dictionary = engine.state["enemy"]
	for poem_title in ["双章甲", "双章乙"]:
		var cards := _poem_cards(poem_title)
		for card in cards:
			engine._settle_verse(actor, target, card, 1)
	if actor.get("fullDone", []).size() != 2:
		failures.append("双章测试未完成两首诗")
	elif not engine.check_end() or engine.state.get("outcome", "") != "win":
		failures.append("完成双章后未立即获胜")


func _check_solo_response_loop() -> void:
	var engine := BattleEngine.new()
	engine.setup_solo(_build_for("李白"))
	var guard := 0
	while not engine.state.get("over", false) and guard < 72:
		guard += 1
		var phase := String(engine.state.get("phase", ""))
		if phase == "player_action":
			if engine.needs_exchange("player"):
				var discard: Dictionary = engine.state["player"].get("hand", [])[0]
				var exchange := engine.exchange_rhyme("player", String(discard.get("id", "")))
				if not exchange.get("ok", false):
					failures.append("5.15 换韵失败：%s" % exchange.get("message", ""))
					return
			var playable: Dictionary = {}
			for card in engine.state["player"].get("hand", []):
				if engine.analyze_cards([card], "player").get("ok", false):
					playable = card
					break
			if playable.is_empty():
				failures.append("单机循环中没有可打诗句")
				return
			engine.select_card(String(playable.get("id", "")))
			var played := engine.play_selected_solo()
			if not played.get("ok", false):
				failures.append("单机出句失败：%s" % played.get("message", ""))
				return
		elif phase == "player_response":
			var responded := false
			for card in engine.state["player"].get("hand", []):
				var kinds := engine.response_kinds_for_card(card)
				if "驳" in kinds:
					engine.respond_to_enemy("refute", String(card.get("id", "")))
					responded = true
					break
				if "和" in kinds:
					engine.respond_to_enemy("harmony", String(card.get("id", "")))
					responded = true
					break
			if not responded:
				engine.respond_to_enemy("pass")
		else:
			failures.append("单机循环停在未知阶段：%s" % phase)
			return
	if guard >= 72 or not engine.state.get("over", false):
		failures.append("单机对局未在六巡边界内结束")
	if int(engine.state.get("turns_taken", {}).get("player", 0)) > 6 or int(engine.state.get("turns_taken", {}).get("enemy", 0)) > 6:
		failures.append("单机对局超过六巡上限")


func _check_screens() -> void:
	AppState.battle_engine = BattleEngine.new()
	AppState.battle_engine.setup_solo(_build_for("李白"))
	AppState.battle_mode = "solo"
	for path in SCREEN_PATHS:
		var packed: PackedScene = load(path)
		if packed == null:
			failures.append("无法加载界面：%s" % path)
			continue
		var screen := packed.instantiate()
		add_child(screen)
		await get_tree().process_frame
		if screen.get_script() == null:
			failures.append("界面脚本未加载：%s" % path)
		screen.queue_free()
		await get_tree().process_frame


func _poem_cards(title: String) -> Array:
	var colors := ["金", "木", "土", "水"]
	var accepts := [["木"], ["土"], ["水"], ["金"]]
	var cards: Array = []
	for index in 4:
		cards.append({
			"id": "%s-%d" % [title, index + 1],
			"poet": "测试诗人",
			"poem": title,
			"verse": "%s第%d句" % [title, index + 1],
			"lineNo": index + 1,
			"maxLine": 4,
			"color": colors[index],
			"accept": accepts[index],
			"type": "defense",
			"value": 0,
			"tags": [],
			"fullName": "测试成章",
			"fullOps": [],
			"resonanceTag": "",
			"resonanceOps": []
		})
	return cards


func _build_for(poet: String) -> Dictionary:
	var heroes := GameDB.heroes_for(poet)
	var titles: Array = GameDB.poems_for(poet).slice(0, 4).map(func(poem): return poem.get("title", ""))
	return {
		"poet": poet,
		"hero_id": heroes[0].get("id", poet) if not heroes.is_empty() else poet,
		"heroId": heroes[0].get("id", poet) if not heroes.is_empty() else poet,
		"titles": titles,
		"alloc": {"initHand": 0, "drawPerTurn": 0, "maxPoems": 0, "handCap": 0}
	}
