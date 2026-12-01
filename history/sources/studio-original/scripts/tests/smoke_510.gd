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
	_check_rules_and_data()
	_check_chain_rules()
	_check_auto_chapter_helpers()
	_check_auto_chapter_resolution()
	_check_auto_chapter_boundaries()
	_check_solo_loop()
	_check_online_compatibility()
	_check_online_auto_chapter()
	await _check_bidirectional_guidance()
	await _check_screens()
	_check_sfx()
	if failures.is_empty():
		print("SMOKE 5.10 PASS: 8 poets, 24 heroes, 80 poems, 320 cards, 全量卡图, 承/和/驳/三句引章/换韵/六巡, 8 screens")
		get_tree().quit(0)
	else:
		for message in failures:
			push_error(message)
		get_tree().quit(1)


func _check_rules_and_data() -> void:
	if GameDB.poets().size() != 8:
		failures.append("诗人数量应为8，实际%d" % GameDB.poets().size())
	var hero_count := 0
	var poem_count := 0
	var card_count := 0
	var poem_png_count := 0
	var poem_svg_count := 0
	var verse_png_count := 0
	var verse_svg_count := 0
	for poet_value in GameDB.poets():
		var poet := String(poet_value)
		hero_count += GameDB.heroes_for(poet).size()
		poem_count += GameDB.poems_for(poet).size()
		for poem in GameDB.poems_for(poet):
			var poem_title := String(poem.get("title", ""))
			var poem_art := GameDB.poem_art_path(poet, poem_title)
			if poem_art.is_empty() or not ResourceLoader.exists(poem_art):
				failures.append("整诗卡图未接入：%s《%s》" % [poet, poem_title])
			elif poem_art.ends_with(".png"):
				poem_png_count += 1
			elif poem_art.ends_with(".svg"):
				poem_svg_count += 1
			var poem_lines: Array = poem.get("lines", [])
			for line_index in poem_lines.size():
				var line: Dictionary = poem_lines[line_index]
				card_count += 1
				var line_no := line_index + 1
				var verse_art := GameDB.verse_art_path(poet, poem_title, line_no)
				if verse_art.is_empty() or not ResourceLoader.exists(verse_art):
					failures.append("诗句卡图未接入：%s《%s》第%d句" % [poet, poem_title, line_no])
				elif verse_art.ends_with(".png"):
					verse_png_count += 1
				elif verse_art.ends_with(".svg"):
					verse_svg_count += 1
	if hero_count != 24:
		failures.append("人生形态应为24，实际%d" % hero_count)
	if poem_count != 80 or card_count != 320:
		failures.append("数据规模应为80诗/320句，实际%d诗/%d句" % [poem_count, card_count])
	if poem_png_count != 4 or poem_svg_count != 76:
		failures.append("整诗卡图优先级应为4张重点PNG/76张SVG，实际%d/%d" % [poem_png_count, poem_svg_count])
	if verse_png_count != 16 or verse_svg_count != 304:
		failures.append("诗句卡图优先级应为16张重点PNG引用/304张SVG，实际%d/%d" % [verse_png_count, verse_svg_count])
	for poet in ["苏轼", "李清照"]:
		if GameDB.poems_for(poet).size() < 4 or GameDB.heroes_for(poet).size() != 3:
			failures.append("%s扩展数据不完整" % poet)
		if not ResourceLoader.exists(GameDB.portrait_path(poet)):
			failures.append("%s新立绘未接入" % poet)
	for featured in [["苏轼", "水调歌头"], ["苏轼", "念奴娇·赤壁怀古"], ["李清照", "声声慢"], ["李清照", "如梦令·常记溪亭日暮"]]:
		if not ResourceLoader.exists(GameDB.featured_card_art_path(featured[0], featured[1])):
			failures.append("代表卡图未接入：%s《%s》" % [featured[0], featured[1]])
	if int(GameDB.rule("startMind", 0)) != 12 or int(GameDB.rule("maxRounds", 0)) != 6:
		failures.append("5.10集中规则配置未加载")
	if not bool(GameDB.rule("autoChapterEnabled", false)) or int(GameDB.rule("autoChapterAt", 0)) != 3:
		failures.append("R13 A三句引章集中配置未加载")
	if bool(GameDB.rule("autoChapterFourthRefutable", true)) or not bool(GameDB.rule("autoChapterFourthHarmony", false)):
		failures.append("R13 A第四句应不可驳但可和")
	var expected := {"金": "木", "木": "土", "土": "水", "水": "火", "火": "金"}
	for source in expected:
		if not GameDB.counters(source, expected[source]):
			failures.append("五行相克表错误：%s应克%s" % [source, expected[source]])


func _check_chain_rules() -> void:
	var build := _build_for("苏轼")
	var engine := BattleEngine.new()
	engine.setup_match(build, _build_for("李清照"))
	var deck: Array = GameDB.make_deck("苏轼", ["题西林壁"])
	deck.sort_custom(func(a, b): return int(a.get("lineNo", 0)) < int(b.get("lineNo", 0)))
	var complete := engine.analyze_cards(deck, "player", true)
	if not complete.get("ok", false) or not complete.get("complete", false):
		failures.append("同诗顺序四句未能落笔成章：" + String(complete.get("message", "")))
	var mixed := GameDB.make_deck("苏轼", ["题西林壁", "定风波"]).slice(0, 4)
	if engine.analyze_cards(mixed, "player", true).get("ok", false):
		failures.append("普通混合连吟错误地允许4句")
	engine.state["center_card"] = {"color": "金", "accept": ["水"], "verse": "测试题句"}
	var water_card := deck.filter(func(card): return card.get("color", "") == "水")
	if not water_card.is_empty() and not engine.analyze_cards([water_card[0]], "player").get("ok", false):
		failures.append("承句判定未接受中央可承色")


func _check_auto_chapter_helpers() -> void:
	var engine := BattleEngine.new()
	engine.setup_match(_build_for("苏轼"), _build_for("李清照"))
	var cards := _r13_cards("helper")
	if not engine.is_opening_triplet(cards.slice(0, 3)):
		failures.append("同诗第1/2/3句未识别为三句引章")
	var mixed := cards.slice(0, 3)
	mixed[2] = _r13_cards("mixed", "另一首")[2]
	if engine.is_opening_triplet(mixed):
		failures.append("混诗前三句错误触发三句引章")
	var actor: Dictionary = engine.state["player"]
	actor["hand"] = [cards[3]]
	var duplicate_fourth: Dictionary = cards[3].duplicate(true)
	duplicate_fourth["id"] = "helper-deck-fourth"
	actor["deck"] = [duplicate_fourth]
	var located := engine.auto_fourth_info(actor, cards.slice(0, 3))
	if located.get("zone", "") != "hand":
		failures.append("引章未优先使用手牌第4句")
	actor["hand"] = []
	actor["deck"] = [cards[3]]
	if engine.auto_fourth_info(actor, cards.slice(0, 3)).get("zone", "") != "deck":
		failures.append("手牌无第4句时未回退到诗囊")
	var spare_cards: Array = []
	for index in 7:
		spare_cards.append(_response_card("shuffle-spare-%d" % index, ["金", "木", "水", "火", "土"][index % 5]))
	actor["deck"] = [cards[3]] + spare_cards
	var original_order := spare_cards.map(func(card): return card.get("id", ""))
	seed(51013)
	var shuffled := engine.extract_auto_fourth(actor, cards.slice(0, 3))
	var shuffled_order: Array = actor["deck"].map(func(card): return card.get("id", ""))
	if shuffled.get("zone", "") != "deck" or shuffled_order == original_order:
		failures.append("从诗囊引第4句后未随机化余牌")
	actor["deck"] = []
	actor["grave"] = [cards[3]]
	engine.state["center_card"] = cards[3]
	if not engine.auto_fourth_info(actor, cards.slice(0, 3)).is_empty():
		failures.append("第4句在弃牌/桌面时错误触发引章")
	engine.state["response_target"] = cards[3]
	engine.state["response_used"] = false
	actor["elegance"] = 2
	var counter := _response_card("fourth-counter", "水")
	var harmony := _response_card("fourth-harmony", cards[3].get("color", ""))
	if "驳" in engine.response_kinds_for_card(counter):
		failures.append("引出的第4句错误地允许驳句")
	if "和" not in engine.response_kinds_for_card(harmony):
		failures.append("引出的第4句未允许同色和句")


func _check_auto_chapter_resolution() -> void:
	var hand_engine := _fresh_r13_engine()
	var hand_cards := _r13_cards("hand")
	hand_engine.state["player"]["hand"] = hand_cards.duplicate()
	hand_engine.state["player"]["deck"] = [_response_card("hand-spare", "金")]
	hand_engine.play_cards(hand_engine.state["player"], hand_cards.slice(0, 3))
	hand_engine._resolve_player_chain(hand_cards.slice(0, 3))
	var hand_stats: Dictionary = hand_engine.state["player"]["battleStats"]
	if int(hand_stats.get("autoChapter", 0)) != 1 or int(hand_stats.get("autoFromDeck", 0)) != 0:
		failures.append("手牌三句引章统计错误")
	if int(hand_engine.state["center_card"].get("lineNo", 0)) != 4 or hand_engine.state["player"].get("fullDone", []).size() != 1:
		failures.append("手牌第4句未正常结算并仅成章一次")

	var deck_engine := _fresh_r13_engine()
	var deck_cards := _r13_cards("deck")
	deck_engine.state["player"]["hand"] = deck_cards.slice(0, 3)
	deck_engine.state["player"]["deck"] = [
		_response_card("deck-spare-a", "金"), deck_cards[3], _response_card("deck-spare-b", "土")
	]
	deck_engine.play_cards(deck_engine.state["player"], deck_cards.slice(0, 3))
	deck_engine._resolve_player_chain(deck_cards.slice(0, 3))
	var deck_stats: Dictionary = deck_engine.state["player"]["battleStats"]
	if int(deck_stats.get("autoChapter", 0)) != 1 or int(deck_stats.get("autoFromDeck", 0)) != 1:
		failures.append("诗囊三句引章来源统计错误")
	if deck_engine.state["player"]["deck"].any(func(card): return card.get("id", "") == deck_cards[3].get("id", "")):
		failures.append("诗囊引出的第4句未从余牌中移除")
	if deck_engine.state["player"]["deck"].size() != 2:
		failures.append("诗囊引章后的余牌数量错误")


func _check_auto_chapter_boundaries() -> void:
	var failed_engine := _fresh_r13_engine()
	var failed_cards := _r13_cards("failed")
	failed_engine.state["player"]["hand"] = failed_cards.slice(0, 3)
	failed_engine.state["player"]["deck"] = []
	failed_engine.state["player"]["grave"] = [failed_cards[3]]
	failed_engine.play_cards(failed_engine.state["player"], failed_cards.slice(0, 3))
	failed_engine._resolve_player_chain(failed_cards.slice(0, 3))
	if int(failed_engine.state["player"]["battleStats"].get("autoChapter", 0)) != 0 \
		or int(failed_engine.state["player"]["battleStats"].get("autoFailed", 0)) != 1:
		failures.append("第4句在弃牌时没有正确记录引章失败")

	var refute_engine := _fresh_r13_engine()
	var refute_cards := _r13_cards("refute")
	refute_engine.state["player"]["hand"] = refute_cards.duplicate()
	refute_engine.state["enemy"]["hand"] = [_response_card("early-refute", "金")]
	refute_engine.play_cards(refute_engine.state["player"], refute_cards.slice(0, 3))
	refute_engine._resolve_player_chain(refute_cards.slice(0, 3))
	if int(refute_engine.state["player"]["battleStats"].get("autoChapter", 0)) != 0:
		failures.append("前三句任一句被驳后仍错误触发引章")
	if not refute_engine.state["player"]["hand"].any(func(card): return int(card.get("lineNo", 0)) == 2):
		failures.append("较早诗句被驳后，后续尚未落句没有收回")

	var harmony_engine := _fresh_r13_engine()
	var harmony_cards := _r13_cards("harmony")
	harmony_engine.state["player"]["hand"] = harmony_cards.duplicate()
	harmony_engine.state["enemy"]["hand"] = [_response_card("triplet-harmony", harmony_cards[2].get("color", ""))]
	harmony_engine.play_cards(harmony_engine.state["player"], harmony_cards.slice(0, 3))
	harmony_engine._resolve_player_chain(harmony_cards.slice(0, 3))
	if int(harmony_engine.state["player"]["battleStats"].get("autoChapter", 0)) != 1:
		failures.append("前三句被和后错误取消引章")

	var lethal_engine := _fresh_r13_engine()
	var lethal_cards := _r13_cards("lethal")
	lethal_cards[0]["type"] = "attack"
	lethal_cards[0]["value"] = 8
	lethal_engine.state["player"]["hand"] = lethal_cards.duplicate()
	lethal_engine.state["enemy"]["mind"] = 1
	lethal_engine.state["enemy"]["armor"] = 0
	lethal_engine.play_cards(lethal_engine.state["player"], lethal_cards.slice(0, 3))
	lethal_engine._resolve_player_chain(lethal_cards.slice(0, 3))
	if int(lethal_engine.state["player"]["battleStats"].get("autoChapter", 0)) != 0:
		failures.append("前三句已致胜后仍错误补出第4句")
	if not lethal_engine.state["player"]["hand"].any(func(card): return int(card.get("lineNo", 0)) == 4):
		failures.append("前三句致胜时第4句未留在原区域")

	var direct_engine := _fresh_r13_engine()
	var direct_cards := _r13_cards("direct")
	direct_engine.state["player"]["hand"] = direct_cards.duplicate()
	direct_engine.play_cards(direct_engine.state["player"], direct_cards)
	direct_engine._resolve_player_chain(direct_cards)
	direct_engine._resolve_full_poem(direct_engine.state["player"], direct_engine.state["enemy"], direct_cards)
	var ids: Dictionary = {}
	for card in direct_engine.state["player"]["grave"]:
		ids[card.get("id", "")] = true
	if int(direct_engine.state["player"]["battleStats"].get("autoChapter", 0)) != 0 or ids.size() != 4:
		failures.append("直接四句错误重复补牌")
	if int(direct_engine.state["player"]["battleStats"].get("full", 0)) != 1:
		failures.append("直接四句重复触发成章")

	var enemy_engine := _fresh_r13_engine()
	var enemy_cards := _r13_cards("enemy-early")
	enemy_engine.state["enemy"]["hand"] = enemy_cards.duplicate()
	enemy_engine.state["player"]["hand"] = [_response_card("player-early-refute", "金")]
	enemy_engine.play_cards(enemy_engine.state["enemy"], enemy_cards.slice(0, 3))
	enemy_engine.state["pending_enemy_cards"] = enemy_cards.slice(0, 3)
	enemy_engine.state["enemy_chain_cards"] = enemy_cards.slice(0, 3)
	enemy_engine.state["enemy_chain_resolved"] = []
	enemy_engine.state["response_used"] = false
	enemy_engine.state["enemy_chain_interrupted"] = false
	enemy_engine.state["enemy_auto_triggered"] = false
	enemy_engine._advance_enemy_chain()
	if int(enemy_engine.state.get("response_target", {}).get("lineNo", 0)) != 1:
		failures.append("对方前三句未逐句开放较早响应窗口")
	else:
		var early := enemy_engine.respond_to_enemy("refute", "player-early-refute")
		if not early.get("ok", false) or int(enemy_engine.state["enemy"]["battleStats"].get("autoChapter", 0)) != 0:
			failures.append("较早诗句被玩家驳回后仍触发引章")


func _check_solo_loop() -> void:
	var engine := BattleEngine.new()
	engine.setup_solo(_build_for("苏轼"))
	if int(engine.state["player"].get("mind", 0)) != 12 or int(engine.state["player"].get("armor", 0)) > 3:
		failures.append("固定文心或风骨上限错误")
	var guard := 0
	while not engine.state.get("over", false) and guard < 60:
		guard += 1
		var phase := String(engine.state.get("phase", ""))
		if phase == "player_action":
			if engine.needs_exchange("player"):
				var discard: Dictionary = engine.state["player"]["hand"][0]
				var exchange := engine.exchange_rhyme("player", discard.get("id", ""))
				if not exchange.get("ok", false):
					failures.append("换韵失败：" + String(exchange.get("message", "")))
					break
			var playable: Dictionary = {}
			for card in engine.state["player"].get("hand", []):
				if engine.analyze_cards([card]).get("ok", false):
					playable = card
					break
			if playable.is_empty():
				failures.append("强制出句阶段没有可出牌，也无法换韵")
				break
			engine.select_card(playable.get("id", ""))
			var result := engine.play_selected_solo()
			if not result.get("ok", false):
				failures.append("单机出句失败：" + String(result.get("message", "")))
				break
		elif phase == "player_response":
			var responded := false
			for card in engine.state["player"].get("hand", []):
				var kinds := engine.response_kinds_for_card(card)
				if "驳" in kinds:
					var response := engine.respond_to_enemy("refute", card.get("id", ""))
					if not response.get("ok", false):
						failures.append("驳句失败：" + String(response.get("message", "")))
					responded = true
					break
				if "和" in kinds:
					var response := engine.respond_to_enemy("harmony", card.get("id", ""))
					if not response.get("ok", false):
						failures.append("和句失败：" + String(response.get("message", "")))
					responded = true
					break
			if not responded:
				engine.respond_to_enemy("pass")
		else:
			failures.append("单机状态机停在未知阶段：" + phase)
			break
	if guard >= 60 or not engine.state.get("over", false):
		failures.append("单机对局未能在六巡边界内结束")
	if int(engine.state.get("turns_taken", {}).get("player", 0)) > 6 or int(engine.state.get("turns_taken", {}).get("enemy", 0)) > 6:
		failures.append("对局超过六巡上限")


func _check_online_compatibility() -> void:
	var engine := BattleEngine.new()
	engine.setup_online(_build_for("苏轼"), _build_for("李清照"))
	if engine.state.get("phase", "") != "online_submit" or not engine.state.get("online", false):
		failures.append("联机兼容阶段未初始化")
		return
	var player_card: Dictionary = engine.state["player"].get("hand", [])[0]
	var enemy_card: Dictionary = engine.state["enemy"].get("hand", [])[0]
	var p_submit := engine.submit_online("player", [player_card.get("id", "")])
	var e_submit := engine.submit_online("enemy", [enemy_card.get("id", "")])
	if not p_submit.get("ok", false) or not e_submit.get("ok", false) or not engine.both_submitted():
		failures.append("房主权威暗置提交失败")
		return
	engine.resolve_online_round()
	if int(engine.state.get("round", 0)) != 2 or engine.state["player"].get("submitted", true):
		failures.append("联机兼容结算未推进阶段序号")
	var guest := engine.guest_state()
	if guest.get("enemy", {}).get("hand", []).any(func(card): return not card.get("hidden", false)):
		failures.append("来客快照泄露对方手牌")


func _check_online_auto_chapter() -> void:
	var engine := BattleEngine.new()
	engine.setup_online(_build_for("苏轼"), _build_for("李清照"))
	var cards := _r13_cards("online")
	engine.state["player"]["hand"] = cards.slice(0, 3)
	engine.state["player"]["deck"] = [cards[3], _response_card("online-spare", "金")]
	engine.state["player"]["grave"] = []
	var submit := engine.submit_online("player", cards.slice(0, 3).map(func(card): return card.get("id", "")))
	engine.pass_online("enemy")
	if not submit.get("ok", false):
		failures.append("联机兼容路径未接受三句引章提交")
		return
	engine.resolve_online_round()
	if int(engine.state["player"]["battleStats"].get("autoChapter", 0)) != 1 \
		or int(engine.state["player"]["battleStats"].get("full", 0)) != 1 \
		or int(engine.state["center_card"].get("lineNo", 0)) != 4:
		failures.append("联机按不应兼容路径未由房主完成引章")


func _check_bidirectional_guidance() -> void:
	var engine := BattleEngine.new()
	engine.setup_match(_build_for("苏轼"), _build_for("李清照"))
	var base := _response_card("guide-base", "水")
	base["accept"] = ["火"]
	var front := _response_card("guide-front", "金")
	front["accept"] = ["水"]
	var back := _response_card("guide-back", "火")
	back["accept"] = ["土"]
	var both := _response_card("guide-both", "火")
	both["accept"] = ["水"]
	var dimmed := _response_card("guide-dimmed", "土")
	dimmed["accept"] = ["金"]
	engine.state["player"]["hand"] = [base, front, back, both, dimmed]
	engine.state["selected"] = [base.get("id", "")]
	engine.state["center_card"] = {}
	engine.state["phase"] = "player_action"
	AppState.battle_engine = engine
	AppState.battle_mode = "solo"
	var screen = load("res://scenes/screens/battle_screen.tscn").instantiate()
	add_child(screen)
	await get_tree().process_frame
	var states: Dictionary = {}
	for child in screen.player_hand.get_children():
		if child is CardView:
			states[child.card.get("id", "")] = child.chain_state
	if states.get("guide-front", -1) != CardView.ChainState.CAN_LINK_FRONT:
		failures.append("双向引导未标出仅可前接候选")
	if states.get("guide-back", -1) != CardView.ChainState.CAN_LINK_BACK:
		failures.append("双向引导未标出仅可后接候选")
	if states.get("guide-both", -1) != CardView.ChainState.CAN_LINK_BOTH:
		failures.append("双向引导未标出前后皆可候选")
	if states.get("guide-dimmed", -1) != CardView.ChainState.DIMMED:
		failures.append("双向引导未弱化不可连接候选")
	screen._toggle_card("guide-front")
	if engine.state.get("selected", []).slice(0, 2) != ["guide-front", "guide-base"]:
		failures.append("仅可前接候选点击后未自动排到链首")
	screen.queue_free()
	await get_tree().process_frame


func _check_screens() -> void:
	AppState.battle_engine = BattleEngine.new()
	AppState.battle_engine.setup_solo(_build_for("苏轼"))
	AppState.battle_mode = "solo"
	for path in SCREEN_PATHS:
		var packed: PackedScene = load(path)
		if packed == null:
			failures.append("无法加载界面：" + path)
			continue
		var screen := packed.instantiate()
		add_child(screen)
		await get_tree().process_frame
		if screen.get_script() == null:
			failures.append("界面脚本未加载：" + path)
		screen.queue_free()
		await get_tree().process_frame


func _check_sfx() -> void:
	var previous := Sfx.enabled
	Sfx.enabled = true
	Sfx.harmony()
	Sfx.refute()
	Sfx.exchange()
	Sfx.topic()
	if Sfx._cache.size() < 5:
		failures.append("5.10程序化音效未生成")
	for player in Sfx._players:
		player.stop()
		player.stream = null
	Sfx._cache.clear()
	Sfx.enabled = previous


func _fresh_r13_engine() -> BattleEngine:
	var engine := BattleEngine.new()
	engine.setup_match(_build_for("苏轼"), _build_for("李清照"))
	for side_name in ["player", "enemy"]:
		engine.state[side_name]["hand"] = []
		engine.state[side_name]["deck"] = []
		engine.state[side_name]["grave"] = []
		engine.state[side_name]["played"] = []
		engine.state[side_name]["armor"] = 0
	engine.state["enemy"]["elegance"] = 2
	engine.state["center_card"] = {}
	engine.state["phase"] = "player_action"
	engine.state["selected"] = []
	return engine


func _r13_cards(prefix: String, poem_title := "") -> Array:
	if poem_title.is_empty():
		poem_title = "测试引章-%s" % prefix
	var colors := ["木", "土", "水", "火"]
	var accepts := [["土"], ["水"], ["火"], ["金"]]
	var cards: Array = []
	for index in 4:
		cards.append({
			"id": "%s-%d" % [prefix, index + 1],
			"poet": "测试诗人",
			"poem": poem_title,
			"verse": "测试诗第%d句" % (index + 1),
			"lineNo": index + 1,
			"maxLine": 4,
			"color": colors[index],
			"accept": accepts[index],
			"type": "defense",
			"value": 2,
			"tags": ["测试"],
			"fullName": "测试成章",
			"fullOps": [],
			"resonanceTag": "",
			"resonanceOps": []
		})
	return cards


func _response_card(card_id: String, color: String) -> Dictionary:
	return {
		"id": card_id,
		"poet": "响应诗人",
		"poem": "测试响应",
		"verse": "测试响应句",
		"lineNo": 1,
		"maxLine": 4,
		"color": color,
		"accept": ["金", "木", "水", "火", "土"],
		"type": "defense",
		"value": 2,
		"tags": []
	}


func _build_for(poet: String) -> Dictionary:
	var heroes := GameDB.heroes_for(poet)
	var titles: Array = []
	for poem in GameDB.poems_for(poet).slice(0, 4):
		titles.append(poem.get("title", ""))
	return {
		"poet": poet,
		"hero_id": heroes[0].get("id", poet) if not heroes.is_empty() else poet,
		"heroId": heroes[0].get("id", poet) if not heroes.is_empty() else poet,
		"titles": titles,
		"alloc": {"initHand": 0, "drawPerTurn": 0, "maxPoems": 0, "handCap": 0}
	}
