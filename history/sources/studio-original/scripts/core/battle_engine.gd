class_name BattleEngine
extends RefCounted

signal changed
signal battle_ended(outcome: String, result: String)
signal effect_requested(effect_type: String, target_name: String, amount: int, details: Dictionary)
signal cards_revealed(side_name: String, cards: Array)

const HAND_CAP_DEFAULT := 7

var state: Dictionary = {}
var logs: Array[String] = []


func setup_solo(player_build: Dictionary) -> void:
	var others := GameDB.poets().filter(func(poet): return poet != player_build.get("poet", ""))
	var enemy_poet: String = others.pick_random() if not others.is_empty() else player_build.get("poet", "")
	var enemy_heroes := GameDB.heroes_for(enemy_poet)
	var enemy_hero: Dictionary = enemy_heroes.pick_random() if not enemy_heroes.is_empty() else {}
	var enemy_stats := {"initHand": 5, "drawPerTurn": 2, "maxPoems": 4, "handCap": 7}
	for key in enemy_hero.get("base", {}):
		enemy_stats[key] = int(enemy_hero["base"][key])
	var enemy_titles := auto_pick(enemy_poet, int(enemy_stats["maxPoems"]), enemy_stats)
	setup_match(player_build, {
		"poet": enemy_poet,
		"hero_id": enemy_hero.get("id", enemy_poet),
		"heroId": enemy_hero.get("id", enemy_poet),
		"titles": enemy_titles,
		"stats": enemy_stats
	})
	log_event("曲水对令开宴：我方【%s】对阵【%s】。" % [
		player_build.get("hero_id", player_build.get("poet", "")),
		enemy_hero.get("id", enemy_poet)
	])


func setup_online(host_build: Dictionary, guest_build: Dictionary) -> void:
	setup_match(host_build, guest_build)
	state["online"] = true
	state["phase"] = "online_submit"
	state["player"]["submitted"] = false
	state["enemy"]["submitted"] = false
	state["revealing"] = false
	log_event("联机对令开始：双方暗置诗句，由房主统一校验与结算。")


func setup_match(player_build: Dictionary, enemy_build: Dictionary) -> void:
	logs.clear()
	state = {
		"player": new_player("我方", player_build),
		"enemy": new_player("对方", enemy_build),
		"round": 1,
		"turn": "player",
		"phase": "player_action",
		"selected": [],
		"center_card": {},
		"pending_enemy_cards": [],
		"enemy_chain_cards": [],
		"enemy_chain_resolved": [],
		"enemy_chain_interrupted": false,
		"enemy_auto_triggered": false,
		"response_target": {},
		"response_used": false,
		"free_start": {"player": false, "enemy": false},
		"turns_taken": {"player": 0, "enemy": 0},
		"topic": GameDB.topic_for_round(1),
		"over": false,
		"outcome": "",
		"result": "",
		"online": false,
		"revealing": false
	}
	var p_drawn := draw_cards(state["player"], int(state["player"]["stats"]["initHand"]))
	var e_drawn := draw_cards(state["enemy"], int(state["enemy"]["stats"]["initHand"]))
	log_event("双方文心%d，起手我方%d张、对方%d张；首巡雅题【%s】。" % [
		int(GameDB.rule("startMind", 12)), p_drawn, e_drawn, state["topic"]
	])
	changed.emit()


func new_player(display_name: String, player_build: Dictionary) -> Dictionary:
	var poet: String = player_build.get("poet", "")
	var titles: Array = player_build.get("titles", [])
	var stats: Dictionary = GameDB.hero_stats(player_build).duplicate(true)
	var wind_cap := int(GameDB.rule("windCap", 3))
	var light_wind := clampi(4 - titles.size(), 0, wind_cap)
	var deck := GameDB.make_deck(poet, titles)
	var max_mind := int(GameDB.rule("maxMind", 12))
	return {
		"name": display_name,
		"poet": poet,
		"hero": player_build.get("hero_id", player_build.get("heroId", poet)),
		"stats": stats,
		"deck": deck,
		"hand": [],
		"grave": [],
		"mind": int(GameDB.rule("startMind", 12)),
		"mindMax": max_mind,
		"armor": light_wind,
		"elegance": int(GameDB.rule("startElegance", 1)),
		"played": [],
		"fullDone": [],
		"submitted": false,
		"topicClaimRound": 0,
		"harmonyRound": 0,
		"battleStats": {
			"played": 0,
			"full": 0,
			"harmony": 0,
			"refute": 0,
			"autoChapter": 0,
			"autoFromDeck": 0,
			"autoFailed": 0
		},
		"hpMax": max_mind
	}


func hand_cap(player: Dictionary) -> int:
	return int(player.get("stats", {}).get("handCap", HAND_CAP_DEFAULT))


func draw_cards(player: Dictionary, amount: int) -> int:
	var count := 0
	while amount > 0 and not player["deck"].is_empty() and player["hand"].size() < hand_cap(player):
		player["hand"].append(player["deck"].pop_front())
		amount -= 1
		count += 1
	return count


func heal_mind(player: Dictionary, amount: int) -> int:
	var before := int(player.get("mind", 0))
	player["mind"] = mini(int(player.get("mindMax", GameDB.rule("maxMind", 12))), before + amount)
	return int(player["mind"]) - before


func damage(target: Dictionary, amount: int, ignore_wind := false) -> Dictionary:
	var left := maxi(0, amount)
	var blocked := 0
	if not ignore_wind:
		blocked = mini(int(target.get("armor", 0)), left)
		target["armor"] = int(target.get("armor", 0)) - blocked
		left -= blocked
	var mind_lost := mini(int(target.get("mind", 0)), left)
	target["mind"] = maxi(0, int(target.get("mind", 0)) - left)
	return {"blocked": blocked, "mindLost": mind_lost}


func can_connect(first: Dictionary, second: Dictionary) -> bool:
	return second.get("color", "") in first.get("accept", [])


func is_complete_poem(cards: Array) -> bool:
	if cards.size() != int(GameDB.rule("completePoemCap", 4)):
		return false
	var first: Dictionary = cards[0]
	if cards.size() != int(first.get("maxLine", 0)):
		return false
	for index in cards.size():
		var card: Dictionary = cards[index]
		if card.get("poem", "") != first.get("poem", "") or card.get("poet", "") != first.get("poet", ""):
			return false
		if int(card.get("lineNo", 0)) != index + 1:
			return false
	return true


func is_opening_triplet(cards: Array) -> bool:
	if not bool(GameDB.rule("autoChapterEnabled", true)):
		return false
	var required := int(GameDB.rule("autoChapterAt", 3))
	if cards.size() != required or required < 1:
		return false
	var first: Dictionary = cards[0]
	for index in cards.size():
		var card: Dictionary = cards[index]
		if card.get("poem", "") != first.get("poem", "") or card.get("poet", "") != first.get("poet", ""):
			return false
		if int(card.get("lineNo", 0)) != index + 1:
			return false
	return true


func auto_fourth_info(side: Dictionary, opening_cards: Array) -> Dictionary:
	if not is_opening_triplet(opening_cards):
		return {}
	var first: Dictionary = opening_cards[0]
	var fourth_line := int(GameDB.rule("completePoemCap", 4))
	var zones: Array[String] = []
	if bool(GameDB.rule("autoChapterFromHand", true)):
		zones.append("hand")
	if bool(GameDB.rule("autoChapterFromDeck", true)):
		zones.append("deck")
	for zone in zones:
		var values: Array = side.get(zone, [])
		var index := values.find_custom(func(card):
			return card.get("poem", "") == first.get("poem", "") \
				and card.get("poet", "") == first.get("poet", "") \
				and int(card.get("lineNo", 0)) == fourth_line
		)
		if index >= 0:
			return {"zone": zone, "index": index, "card": values[index]}
	return {}


func extract_auto_fourth(side: Dictionary, opening_cards: Array) -> Dictionary:
	var located := auto_fourth_info(side, opening_cards)
	if located.is_empty():
		_increment_battle_stat(side, "autoFailed")
		return {}
	var zone := String(located.get("zone", ""))
	var card: Dictionary = side[zone].pop_at(int(located.get("index", -1)))
	if zone == "deck" and bool(GameDB.rule("autoChapterShuffleDeck", true)):
		side["deck"].shuffle()
	side["grave"].append(card)
	if not side.get("played", []).any(func(item): return item.get("id", "") == card.get("id", "")):
		side["played"].append(card)
	_increment_battle_stat(side, "played")
	_increment_battle_stat(side, "autoChapter")
	if zone == "deck":
		_increment_battle_stat(side, "autoFromDeck")
	return {"zone": zone, "card": card}


func _increment_battle_stat(side: Dictionary, key: String, amount := 1) -> void:
	var stats: Dictionary = side.get("battleStats", {})
	stats[key] = int(stats.get(key, 0)) + amount
	side["battleStats"] = stats


func sorted_poem(cards: Array) -> Array:
	var ordered := cards.duplicate()
	ordered.sort_custom(func(a, b): return int(a.get("lineNo", 0)) < int(b.get("lineNo", 0)))
	return ordered


func find_color_chain(cards: Array) -> Array:
	for index in cards.size() - 1:
		if not can_connect(cards[index], cards[index + 1]):
			return []
	return cards.duplicate()


func analyze_cards(cards: Array, side_name := "player", ignore_center := false) -> Dictionary:
	if cards.is_empty():
		return {"ok": false, "cards": cards, "message": "未选择诗句"}
	var seen_ids: Dictionary = {}
	for card in cards:
		var card_id := String(card.get("id", ""))
		if not card_id.is_empty() and seen_ids.has(card_id):
			return {"ok": false, "cards": cards, "message": "同一张诗句不能重复提交"}
		seen_ids[card_id] = true
	if state.get("phase", "") == "player_response" and side_name == "player" and not ignore_center:
		if cards.size() != 1:
			return {"ok": false, "cards": cards, "message": "响应阶段只能选择1张诗句"}
		var kinds := response_kinds_for_card(cards[0], side_name)
		return {
			"ok": not kinds.is_empty(), "cards": cards, "responseKinds": kinds,
			"message": "可%s" % " / ".join(kinds) if not kinds.is_empty() else "该句不能和，也不能驳"
		}
	var normal_cap := int(GameDB.rule("normalChainCap", 3))
	var complete_cap := int(GameDB.rule("completePoemCap", 4))
	var complete := is_complete_poem(cards)
	var opening_triplet := is_opening_triplet(cards)
	if cards.size() > normal_cap and not (cards.size() == complete_cap and complete):
		return {"ok": false, "cards": cards, "message": "普通连吟最多%d句；同诗顺序完整才可落第4句" % normal_cap}
	for index in cards.size() - 1:
		if not can_connect(cards[index], cards[index + 1]):
			return {"ok": false, "cards": cards, "message": "第%d句不能承接第%d句" % [index + 2, index + 1]}
	var center: Dictionary = state.get("center_card", {})
	var has_free_start := bool(state.get("free_start", {}).get(side_name, false))
	if not ignore_center and not center.is_empty() and not has_free_start and not can_connect(center, cards[0]):
		return {
			"ok": false, "cards": cards,
			"message": "需承【%s】的可接色 %s；无牌可承时先换韵" % [
				center.get("color", ""), "/".join(center.get("accept", []))
			]
		}
	var colors := PackedStringArray()
	for card in cards:
		colors.append(card.get("color", ""))
	var prefix := "落笔成章" if complete else ("三句引章" if opening_triplet else ("连吟成立" if cards.size() > 1 else ("自由起句" if center.is_empty() or has_free_start else "承句成立")))
	var message := "%s：%s" % [prefix, " → ".join(colors)]
	if opening_triplet and state.has(side_name):
		var located := auto_fourth_info(state[side_name], cards)
		message += "；前三句均成功后%s" % (
			"优先从%s自动引第4句" % ("手牌" if located.get("zone", "") == "hand" else "诗囊")
			if not located.is_empty() else "第4句不在手牌或诗囊，本次不能成章"
		)
	return {
		"ok": true,
		"cards": cards.duplicate(),
		"complete": complete,
		"openingTriplet": opening_triplet,
		"message": message
	}


func cards_from_ids(side: Dictionary, ids: Array) -> Array:
	var cards: Array = []
	for card_id in ids:
		var index: int = side.get("hand", []).find_custom(func(card): return card.get("id", "") == card_id)
		if index >= 0:
			cards.append(side["hand"][index])
	return cards


func select_card(card_id: String, prepend := false) -> Dictionary:
	if state.is_empty() or state.get("over", false):
		return {"ok": false, "message": "对局已结束"}
	if state.get("online", false) == false and state.get("phase", "") not in ["player_action", "player_response"]:
		return {"ok": false, "message": "当前不是我方选择阶段"}
	var selected: Array = state["selected"]
	if card_id in selected:
		selected.erase(card_id)
	else:
		var cap := 1 if state.get("phase", "") == "player_response" else int(GameDB.rule("completePoemCap", 4))
		if selected.size() >= cap:
			return {"ok": false, "message": "当前最多选择%d张" % cap}
		if prepend:
			selected.push_front(card_id)
		else:
			selected.append(card_id)
	changed.emit()
	return analyze_cards(cards_from_ids(state["player"], selected))


func play_selected_solo() -> Dictionary:
	if state.get("phase", "") != "player_action":
		return {"ok": false, "message": "请先完成当前响应"}
	var cards := cards_from_ids(state["player"], state["selected"])
	var analysis := analyze_cards(cards, "player")
	if not analysis.get("ok", false):
		return analysis
	play_cards(state["player"], cards)
	state["free_start"]["player"] = false
	state["selected"] = []
	cards_revealed.emit(state["player"].get("name", ""), cards.duplicate(true))
	_resolve_player_chain(cards)
	_finish_side_turn("player")
	if not check_end():
		_begin_enemy_turn()
	changed.emit()
	return analysis


func pass_solo() -> void:
	if state.get("phase", "") == "player_response":
		respond_to_enemy("pass")
	else:
		log_event("本模式每回合必须吟出至少一句；无牌可承时请换韵。")
		changed.emit()


func play_cards(actor: Dictionary, cards: Array) -> void:
	var ids := cards.map(func(card): return card.get("id", ""))
	actor["played"] = cards.duplicate()
	actor["hand"] = actor["hand"].filter(func(card): return card.get("id", "") not in ids)
	for card in cards:
		actor["grave"].append(card)
	_increment_battle_stat(actor, "played", cards.size())


func needs_exchange(side_name: String) -> bool:
	if state.get("center_card", {}).is_empty() or bool(state.get("free_start", {}).get(side_name, false)):
		return false
	var side: Dictionary = state[side_name]
	if side.get("hand", []).is_empty():
		return false
	for card in side.get("hand", []):
		if can_connect(state["center_card"], card):
			return false
	return true


func exchange_rhyme(side_name: String, card_id: String) -> Dictionary:
	if not state.has(side_name) or state.get("over", false):
		return {"ok": false, "message": "当前不能换韵"}
	if side_name == "player" and state.get("phase", "") != "player_action":
		return {"ok": false, "message": "只可在我方吟诗阶段换韵"}
	if not needs_exchange(side_name):
		return {"ok": false, "message": "手中仍有可承诗句，无需换韵"}
	var side: Dictionary = state[side_name]
	var index: int = side.get("hand", []).find_custom(func(card): return card.get("id", "") == card_id)
	if index < 0:
		return {"ok": false, "message": "请选择1张手牌作为换韵代价"}
	var discarded: Dictionary = side["hand"].pop_at(index)
	side["grave"].append(discarded)
	var draw_amount := int(GameDB.rule("exchangeDraw", 1)) + (1 if side.get("poet", "") == "贾岛" else 0)
	var drawn := draw_cards(side, draw_amount)
	state["free_start"][side_name] = true
	if side_name == "player":
		state["selected"] = []
	log_event("%s换韵：弃《%s》一句，摸%d张；本次可自由起句。%s" % [
		side.get("name", ""), discarded.get("poem", ""), drawn,
		"〔苦吟推敲额外摸1〕" if side.get("poet", "") == "贾岛" else ""
	])
	effect_requested.emit("exchange", side.get("name", ""), drawn, {})
	changed.emit()
	return {"ok": true, "message": "换韵成功，本次可任意起句"}


func response_kinds_for_card(card: Dictionary, side_name := "player") -> Array[String]:
	var kinds: Array[String] = []
	var target: Dictionary = state.get("response_target", {})
	if target.is_empty() or bool(state.get("response_used", false)):
		return kinds
	var is_fourth := int(target.get("lineNo", 0)) == int(GameDB.rule("completePoemCap", 4))
	if card.get("color", "") == target.get("color", "") and (not is_fourth or bool(GameDB.rule("autoChapterFourthHarmony", true))):
		kinds.append("和")
	var fourth_refutable := bool(GameDB.rule("autoChapterFourthRefutable", false))
	if int(state[side_name].get("elegance", 0)) > 0 and (not is_fourth or fourth_refutable):
		if GameDB.counters(card.get("color", ""), target.get("color", "")):
			kinds.append("驳")
	return kinds


func respond_to_enemy(kind: String, card_id := "") -> Dictionary:
	if state.get("phase", "") != "player_response":
		return {"ok": false, "message": "当前没有可响应的诗句"}
	var target_card: Dictionary = state.get("response_target", {})
	if target_card.is_empty():
		return {"ok": false, "message": "对方尚未出句"}
	var response_card: Dictionary = {}
	if kind != "pass":
		var selected_cards := cards_from_ids(state["player"], [card_id])
		if selected_cards.is_empty():
			return {"ok": false, "message": "请选择1张响应牌"}
		response_card = selected_cards[0]
		var legal_kinds := response_kinds_for_card(response_card)
		var display_kind := "和" if kind == "harmony" else "驳"
		if display_kind not in legal_kinds:
			return {"ok": false, "message": "该牌不能%s当前诗句" % display_kind}
		play_cards(state["player"], [response_card])
	if kind == "harmony":
		state["response_used"] = true
		_increment_battle_stat(state["player"], "harmony")
		_settle_verse(state["enemy"], state["player"], target_card, state.get("enemy_chain_cards", []).size())
		_apply_response_card(state["player"], state["enemy"], response_card)
		_apply_response_passive(state["player"], state["enemy"], "harmony")
		state["center_card"] = target_card.duplicate(true)
		state["enemy_chain_resolved"].append(target_card)
		log_event("我方以%s【和句】；双方句效均结算。" % response_card.get("color", ""))
		effect_requested.emit("harmony", state["player"].get("name", ""), 1, {"color": response_card.get("color", "")})
	elif kind == "refute":
		state["response_used"] = true
		_increment_battle_stat(state["player"], "refute")
		state["player"]["elegance"] = maxi(0, int(state["player"].get("elegance", 0)) - 1)
		_claim_topic(state["player"], [response_card])
		_apply_response_passive(state["player"], state["enemy"], "refute")
		state["center_card"] = response_card.duplicate(true)
		state["enemy_chain_interrupted"] = true
		_restore_queued_cards(state["enemy"], state.get("pending_enemy_cards", []))
		state["pending_enemy_cards"] = []
		log_event("我方以%s克%s【驳句】；取消《%s》第%d句，截断连吟与引章。" % [
			response_card.get("color", ""), target_card.get("color", ""),
			target_card.get("poem", ""), target_card.get("lineNo", 0)
		])
		effect_requested.emit("refute", state["enemy"].get("name", ""), 1, {"color": response_card.get("color", "")})
	else:
		_settle_verse(state["enemy"], state["player"], target_card, state.get("enemy_chain_cards", []).size())
		state["center_card"] = target_card.duplicate(true)
		state["enemy_chain_resolved"].append(target_card)
		log_event("我方不应，《%s》第%d句落定。" % [target_card.get("poem", ""), target_card.get("lineNo", 0)])
	state["response_target"] = {}
	state["selected"] = []
	if kind == "refute" or int(state["player"].get("mind", 0)) <= 0 or int(state["enemy"].get("mind", 0)) <= 0:
		_finalize_enemy_chain()
	else:
		_advance_enemy_chain()
	changed.emit()
	return {"ok": true, "message": "对令已结算"}


func _resolve_player_chain(cards: Array) -> void:
	var actor: Dictionary = state["player"]
	var target: Dictionary = state["enemy"]
	var response := _ai_choose_response(cards)
	var kind := String(response.get("kind", "pass"))
	var response_card: Dictionary = response.get("card", {})
	var response_index := int(response.get("index", -1))
	var resolved: Array = []
	var interrupted := false
	var response_used := kind != "pass"
	log_event("%s打出：%s" % [actor.get("name", ""), " → ".join(cards.map(func(card): return card.get("verse", "")))])
	for index in cards.size():
		var card: Dictionary = cards[index]
		if response_index == index and kind == "refute":
			play_cards(target, [response_card])
			target["elegance"] = maxi(0, int(target.get("elegance", 0)) - 1)
			_increment_battle_stat(target, "refute")
			_claim_topic(target, [response_card])
			_apply_response_passive(target, actor, "refute")
			state["center_card"] = response_card.duplicate(true)
			_restore_queued_cards(actor, cards.slice(index + 1))
			log_event("对方以%s克%s【驳句】，取消《%s》第%d句；后续诗句收回，三句引章失效。" % [
				response_card.get("color", ""), card.get("color", ""), card.get("poem", ""), card.get("lineNo", 0)
			])
			effect_requested.emit("refute", actor.get("name", ""), 1, {"color": response_card.get("color", "")})
			interrupted = true
			break
		_settle_verse(actor, target, card, cards.size())
		resolved.append(card)
		state["center_card"] = card.duplicate(true)
		if response_index == index and kind == "harmony":
			play_cards(target, [response_card])
			_increment_battle_stat(target, "harmony")
			_apply_response_card(target, actor, response_card)
			_apply_response_passive(target, actor, "harmony")
			log_event("对方以%s【和句】；双方句效均结算，连吟继续。" % response_card.get("color", ""))
			effect_requested.emit("harmony", target.get("name", ""), 1, {"color": response_card.get("color", "")})
		if int(target.get("mind", 0)) <= 0 or int(actor.get("mind", 0)) <= 0:
			break
	if not interrupted and int(target.get("mind", 0)) > 0 and int(actor.get("mind", 0)) > 0 and is_opening_triplet(cards) and is_opening_triplet(resolved):
		var extracted := extract_auto_fourth(actor, resolved)
		if extracted.is_empty():
			log_event("%s前三句均成功，但第4句不在手牌或诗囊，三句引章失败。" % actor.get("name", ""))
		else:
			var fourth: Dictionary = extracted.get("card", {})
			var source_name := "手牌" if extracted.get("zone", "") == "hand" else "诗囊"
			log_event("三句引章：%s优先从%s引出《%s》第4句%s。" % [
				actor.get("name", ""), source_name, fourth.get("poem", ""),
				"，并洗匀余下诗囊" if extracted.get("zone", "") == "deck" else ""
			])
			cards_revealed.emit(actor.get("name", ""), [fourth.duplicate(true)])
			effect_requested.emit("auto_chapter", actor.get("name", ""), 1, {"poem": fourth.get("poem", ""), "source": extracted.get("zone", "")})
			var fourth_response := {"kind": "pass", "index": -1}
			if not response_used:
				fourth_response = _ai_choose_response([fourth])
			_settle_verse(actor, target, fourth, int(GameDB.rule("completePoemCap", 4)))
			resolved.append(fourth)
			state["center_card"] = fourth.duplicate(true)
			if fourth_response.get("kind", "pass") == "harmony":
				var harmony_card: Dictionary = fourth_response.get("card", {})
				play_cards(target, [harmony_card])
				_increment_battle_stat(target, "harmony")
				_apply_response_card(target, actor, harmony_card)
				_apply_response_passive(target, actor, "harmony")
				log_event("对方以%s【和】引出的第4句；第4句仍正常生效。" % harmony_card.get("color", ""))
				effect_requested.emit("harmony", target.get("name", ""), 1, {"color": harmony_card.get("color", "")})
	if not interrupted:
		_finalize_resolved_chain(actor, target, resolved)


func _begin_player_turn() -> void:
	state["turn"] = "player"
	state["phase"] = "player_action"
	state["free_start"]["player"] = false
	state["selected"] = []
	_refill_if_empty(state["player"])
	var amount := int(state["player"].get("stats", {}).get("drawPerTurn", GameDB.rule("drawPerTurnFallback", 1)))
	var drawn := draw_cards(state["player"], amount)
	log_event("第%d巡·我方吟：摸%d张，雅题【%s】。" % [state["round"], drawn, state["topic"]])


func _begin_enemy_turn() -> void:
	state["turn"] = "enemy"
	state["phase"] = "enemy_thinking"
	state["free_start"]["enemy"] = false
	state["response_used"] = false
	state["response_target"] = {}
	state["enemy_chain_cards"] = []
	state["enemy_chain_resolved"] = []
	state["enemy_chain_interrupted"] = false
	state["enemy_auto_triggered"] = false
	_refill_if_empty(state["enemy"])
	var amount := int(state["enemy"].get("stats", {}).get("drawPerTurn", GameDB.rule("drawPerTurnFallback", 1)))
	var drawn := draw_cards(state["enemy"], amount)
	log_event("第%d巡·对方吟：摸%d张。" % [state["round"], drawn])
	if needs_exchange("enemy"):
		var discard: Dictionary = state["enemy"]["hand"][0]
		exchange_rhyme("enemy", discard.get("id", ""))
	var cards := enemy_choose()
	if cards.is_empty():
		log_event("对方诗囊暂空，本巡略过。")
		_finish_side_turn("enemy")
		if int(state["round"]) >= int(GameDB.rule("maxRounds", 6)):
			_finish_by_round_limit()
			return
		state["round"] = int(state["round"]) + 1
		state["topic"] = GameDB.topic_for_round(int(state["round"]))
		_begin_player_turn()
		return
	play_cards(state["enemy"], cards)
	state["free_start"]["enemy"] = false
	state["pending_enemy_cards"] = cards.duplicate()
	state["enemy_chain_cards"] = cards.duplicate()
	state["selected"] = []
	log_event("对方提交%d句连吟%s。" % [cards.size(), "，尝试三句引章" if is_opening_triplet(cards) else ""])
	_advance_enemy_chain()


func _advance_enemy_chain() -> void:
	if state.get("over", false):
		return
	var actor: Dictionary = state["enemy"]
	var target: Dictionary = state["player"]
	while not state.get("pending_enemy_cards", []).is_empty():
		var card: Dictionary = state["pending_enemy_cards"].pop_front()
		state["response_target"] = card.duplicate(true)
		cards_revealed.emit(actor.get("name", ""), [card.duplicate(true)])
		if bool(state.get("response_used", false)) or not _player_has_response(card):
			_settle_verse(actor, target, card, state.get("enemy_chain_cards", []).size())
			state["enemy_chain_resolved"].append(card)
			state["center_card"] = card.duplicate(true)
			state["response_target"] = {}
			log_event("《%s》第%d句无可应，直接落定。" % [card.get("poem", ""), card.get("lineNo", 0)])
			if int(target.get("mind", 0)) <= 0 or int(actor.get("mind", 0)) <= 0:
				_finalize_enemy_chain()
				return
			continue
		state["phase"] = "player_response"
		state["selected"] = []
		log_event("对方落下《%s》第%d句。请选择【和】【驳】或【不应】。" % [card.get("poem", ""), card.get("lineNo", 0)])
		return
	if not bool(state.get("enemy_chain_interrupted", false)) and not bool(state.get("enemy_auto_triggered", false)) \
		and int(target.get("mind", 0)) > 0 and int(actor.get("mind", 0)) > 0 \
		and is_opening_triplet(state.get("enemy_chain_cards", [])) and is_opening_triplet(state.get("enemy_chain_resolved", [])):
		state["enemy_auto_triggered"] = true
		var extracted := extract_auto_fourth(actor, state["enemy_chain_resolved"])
		if extracted.is_empty():
			log_event("对方前三句均成功，但第4句不在手牌或诗囊，三句引章失败。")
		else:
			var fourth: Dictionary = extracted.get("card", {})
			state["enemy_chain_cards"].append(fourth)
			state["pending_enemy_cards"].append(fourth)
			var source_name := "手牌" if extracted.get("zone", "") == "hand" else "诗囊"
			log_event("三句引章：对方从%s引出《%s》第4句%s。" % [
				source_name, fourth.get("poem", ""),
				"，并洗匀余下诗囊" if extracted.get("zone", "") == "deck" else ""
			])
			effect_requested.emit("auto_chapter", actor.get("name", ""), 1, {"poem": fourth.get("poem", ""), "source": extracted.get("zone", "")})
			_advance_enemy_chain()
			return
	_finalize_enemy_chain()


func _player_has_response(card: Dictionary) -> bool:
	if bool(state.get("response_used", false)):
		return false
	for response_card in state["player"].get("hand", []):
		if not response_kinds_for_card(response_card, "player").is_empty():
			return true
	return false


func _finalize_enemy_chain() -> void:
	var actor: Dictionary = state["enemy"]
	var target: Dictionary = state["player"]
	var resolved: Array = state.get("enemy_chain_resolved", []).duplicate()
	if not bool(state.get("enemy_chain_interrupted", false)):
		_finalize_resolved_chain(actor, target, resolved)
	state["pending_enemy_cards"] = []
	state["response_target"] = {}
	state["selected"] = []
	_finish_side_turn("enemy")
	if check_end():
		return
	if int(state["round"]) >= int(GameDB.rule("maxRounds", 6)):
		_finish_by_round_limit()
		return
	state["round"] = int(state["round"]) + 1
	state["topic"] = GameDB.topic_for_round(int(state["round"]))
	_begin_player_turn()


func _refill_if_empty(side: Dictionary) -> void:
	if not side.get("hand", []).is_empty() or not side.get("deck", []).is_empty() or side.get("grave", []).is_empty():
		return
	side["deck"] = side["grave"].duplicate()
	side["grave"] = []
	side["deck"].shuffle()
	log_event("%s诗囊用尽，将弃句洗回诗囊。" % side.get("name", ""))


func _finish_side_turn(side_name: String) -> void:
	state["turns_taken"][side_name] = int(state["turns_taken"].get(side_name, 0)) + 1
	state[side_name]["played"] = []


func _settle_verse(actor: Dictionary, target: Dictionary, card: Dictionary, chain_len: int) -> void:
	var text := apply_op(actor, target, {"type": card.get("type", ""), "value": card.get("value", 0)}, {
		"chainLen": maxi(1, chain_len), "card": card, "keepPlayed": true
	})
	log_event("　《%s》第%d句「%s」→ %s" % [
		card.get("poem", ""), card.get("lineNo", 0), card.get("verse", ""), text
	])
	_claim_topic(actor, [card])


func _restore_queued_cards(actor: Dictionary, cards: Array) -> void:
	if cards.is_empty():
		return
	var restored := 0
	var restored_ids: Dictionary = {}
	for card in cards:
		var card_id := String(card.get("id", ""))
		var grave_index: int = actor.get("grave", []).find_custom(func(item): return item.get("id", "") == card_id)
		if grave_index < 0:
			continue
		if actor.get("hand", []).size() >= hand_cap(actor):
			continue
		actor["hand"].append(actor["grave"].pop_at(grave_index))
		restored_ids[card_id] = true
		restored += 1
	if not restored_ids.is_empty():
		actor["played"] = actor.get("played", []).filter(func(item): return not restored_ids.has(item.get("id", "")))
	log_event("　连吟被截断，%d张尚未落下的诗句收回手牌；手牌已满者留在弃牌。" % restored)


func _finalize_resolved_chain(actor: Dictionary, target: Dictionary, cards: Array) -> void:
	if cards.is_empty():
		return
	if cards.size() >= 2:
		effect_requested.emit("chain", actor.get("name", ""), cards.size(), {})
	_apply_chain_passives(actor, target, cards)
	if is_complete_poem(cards):
		_resolve_full_poem(actor, target, cards)


func resolve_cards(actor: Dictionary, target: Dictionary, cards: Array, cancel_last := false) -> void:
	if cards.is_empty():
		return
	var resolved_count := cards.size() - (1 if cancel_last else 0)
	var verses := PackedStringArray()
	for card in cards:
		verses.append(card.get("verse", ""))
	log_event("%s打出：%s%s" % [actor.get("name", ""), " → ".join(verses), "（末句被驳）" if cancel_last else ""])
	if resolved_count >= 2:
		effect_requested.emit("chain", actor.get("name", ""), resolved_count, {})
	var resolved_cards: Array = cards.slice(0, resolved_count)
	for card in resolved_cards:
		var text := apply_op(actor, target, {"type": card.get("type", ""), "value": card.get("value", 0)}, {
			"chainLen": resolved_count, "card": card, "keepPlayed": true
		})
		log_event("　%s → %s" % [card.get("verse", ""), text])
	_claim_topic(actor, resolved_cards)
	_apply_chain_passives(actor, target, resolved_cards)
	if not cancel_last and is_complete_poem(cards):
		_resolve_full_poem(actor, target, cards)


func _apply_response_card(actor: Dictionary, target: Dictionary, card: Dictionary) -> void:
	if card.is_empty():
		return
	var text := apply_op(actor, target, {"type": card.get("type", ""), "value": card.get("value", 0)}, {
		"chainLen": 1, "card": card, "keepPlayed": true
	})
	log_event("　和句「%s」→ %s" % [card.get("verse", ""), text])
	_claim_topic(actor, [card])


func _resolve_full_poem(actor: Dictionary, target: Dictionary, cards: Array) -> void:
	var card0: Dictionary = cards[0]
	var already_done: bool = actor.get("fullDone", []).any(func(item): return item.get("title", "") == card0.get("poem", ""))
	if already_done:
		log_event("《%s》已经成章；专属绝技一局只发动一次。" % card0.get("poem", ""))
		return
	_increment_battle_stat(actor, "full")
	var resonance_hit := false
	var resonance_tag: String = card0.get("resonanceTag", "")
	if not resonance_tag.is_empty():
		resonance_hit = actor.get("fullDone", []).any(
			func(item): return item.get("title", "") != card0.get("poem", "") and resonance_tag in item.get("tags", [])
		)
	effect_requested.emit("full", actor.get("name", ""), 0, {
		"poem": card0.get("poem", ""), "skill": card0.get("fullName", "落笔成章")
	})
	var parts := PackedStringArray()
	for op_value in card0.get("fullOps", []):
		var op: Dictionary = op_value.duplicate()
		parts.append(apply_op(actor, target, op, {
			"chainLen": cards.size(), "card": card0, "full": true,
			"poetBoost": 1 if actor.get("poet", "") == "王维" else 0
		}))
	log_event("落笔成章：《%s》「%s」→ %s" % [card0.get("poem", ""), card0.get("fullName", "成章"), "，".join(parts)])
	if resonance_hit and not card0.get("resonanceOps", []).is_empty():
		var resonance_parts := PackedStringArray()
		for op in card0.get("resonanceOps", []):
			resonance_parts.append(apply_op(actor, target, op, {"chainLen": cards.size(), "card": card0, "full": true}))
		effect_requested.emit("resonance", actor.get("name", ""), 0, {"tag": resonance_tag})
		log_event("✦ 意境共鸣·%s → %s" % [resonance_tag, "，".join(resonance_parts)])
	actor["fullDone"].append({"title": card0.get("poem", ""), "tags": card0.get("tags", []).duplicate()})


func _apply_chain_passives(actor: Dictionary, target: Dictionary, cards: Array) -> void:
	if cards.is_empty():
		return
	var poet := String(actor.get("poet", ""))
	if poet == "李白" and cards.size() >= 3:
		var gained := _gain_elegance(actor, 1)
		if gained > 0:
			effect_requested.emit("passive", actor.get("name", ""), 0, {"name": "酒剑豪情"})
			log_event("　〖酒剑豪情〗三句长吟，雅兴+%d。" % gained)
	if poet == "白居易":
		var poems_seen: Dictionary = {}
		for card in cards:
			poems_seen[card.get("poem", "")] = true
		if poems_seen.size() >= 2:
			var drawn := draw_cards(actor, 1)
			effect_requested.emit("passive", actor.get("name", ""), 0, {"name": "歌行流转"})
			log_event("　〖歌行流转〗跨诗连吟，摸%d张。" % drawn)


func _apply_response_passive(actor: Dictionary, target: Dictionary, kind: String) -> void:
	var poet := String(actor.get("poet", ""))
	if poet == "苏轼" and kind == "harmony" and int(actor.get("harmonyRound", 0)) != int(state.get("round", 1)):
		actor["harmonyRound"] = int(state.get("round", 1))
		var healed := heal_mind(actor, 1)
		effect_requested.emit("passive", actor.get("name", ""), 0, {"name": "一蓑烟雨"})
		if healed > 0:
			effect_requested.emit("mend", actor.get("name", ""), healed, {})
		log_event("　〖一蓑烟雨〗本巡首次和句，文心+%d。" % healed)
	if poet == "高适" and kind == "refute":
		var result := damage(target, 1, true)
		effect_requested.emit("passive", actor.get("name", ""), 0, {"name": "边塞铁马"})
		effect_requested.emit("pierce", target.get("name", ""), result["mindLost"], {})
		log_event("　〖边塞铁马〗驳句后直取文心%d。" % result["mindLost"])


func _claim_topic(actor: Dictionary, cards: Array) -> void:
	if int(actor.get("topicClaimRound", 0)) == int(state.get("round", 1)):
		return
	var topic := String(state.get("topic", ""))
	if topic.is_empty() or not cards.any(func(card): return topic in card.get("tags", [])):
		return
	actor["topicClaimRound"] = int(state.get("round", 1))
	var gained := _gain_elegance(actor, 1)
	log_event("　%s命中雅题【%s】，雅兴+%d。" % [actor.get("name", ""), topic, gained])
	effect_requested.emit("topic", actor.get("name", ""), gained, {"topic": topic})
	if actor.get("poet", "") == "李清照":
		var drawn := draw_cards(actor, 1)
		effect_requested.emit("passive", actor.get("name", ""), 0, {"name": "漱玉词心"})
		log_event("　〖漱玉词心〗首次命中雅题，额外摸%d张。" % drawn)


func _gain_elegance(actor: Dictionary, amount: int) -> int:
	var before := int(actor.get("elegance", 0))
	actor["elegance"] = mini(int(GameDB.rule("eleganceCap", 2)), before + amount)
	return int(actor["elegance"]) - before


func apply_op(actor: Dictionary, target: Dictionary, op: Dictionary, context: Dictionary) -> String:
	var effect_type := String(op.get("type", ""))
	var raw_value := int(op.get("value", 0))
	var value := GameDB.balanced_effect_value(effect_type, raw_value)
	value += int(context.get("poetBoost", 0))
	match effect_type:
		"attack":
			var result := damage(target, value)
			effect_requested.emit("attack", target.get("name", ""), value, {"big": context.get("chainLen", 1) >= 3})
			return "锋芒%d（风骨挡%d/文心-%d）" % [value, result["blocked"], result["mindLost"]]
		"defense":
			var gain := value + (1 if actor.get("poet", "") == "杜甫" else 0)
			var before := int(actor.get("armor", 0))
			actor["armor"] = mini(int(GameDB.rule("windCap", 3)), before + gain)
			var actual := int(actor["armor"]) - before
			effect_requested.emit("defense", actor.get("name", ""), actual, {})
			return "风骨+%d%s" % [actual, "〔沉郁顿挫〕" if actor.get("poet", "") == "杜甫" else ""]
		"shred":
			var broken := mini(int(target.get("armor", 0)), value)
			target["armor"] = int(target.get("armor", 0)) - broken
			effect_requested.emit("shred", target.get("name", ""), broken, {})
			return "破风骨%d" % broken
		"draw":
			var drawn := draw_cards(actor, value)
			effect_requested.emit("draw", actor.get("name", ""), drawn, {})
			return "采思%d张" % drawn
		"pierce":
			var result := damage(target, value, true)
			effect_requested.emit("pierce", target.get("name", ""), result["mindLost"], {})
			return "直取文心%d" % result["mindLost"]
		"mend":
			var healed := heal_mind(actor, value)
			effect_requested.emit("mend", actor.get("name", ""), healed, {})
			return "养气%d" % healed
		"seek":
			var seek_count := value + (1 if actor.get("poet", "") == "贾岛" else 0)
			var got := 0
			var card: Dictionary = context.get("card", {})
			while got < seek_count and actor["hand"].size() < hand_cap(actor):
				var index: int = actor["deck"].find_custom(
					func(item): return item.get("poet", "") == card.get("poet", "") and item.get("poem", "") == card.get("poem", "")
				)
				if index < 0:
					break
				actor["hand"].append(actor["deck"].pop_at(index))
				got += 1
			effect_requested.emit("seek", actor.get("name", ""), got, {})
			return "寻句%d%s" % [got, "〔苦吟推敲〕" if actor.get("poet", "") == "贾岛" else ""]
		"chainatk":
			var total := GameDB.balanced_effect_value("chainatk", int(context.get("chainLen", 1)) * maxi(1, raw_value))
			var result := damage(target, total)
			effect_requested.emit("attack", target.get("name", ""), total, {"big": true})
			return "诗势%d（风骨挡%d/文心-%d）" % [total, result["blocked"], result["mindLost"]]
	return "无效果"


func _ai_choose_response(cards: Array) -> Dictionary:
	if cards.is_empty():
		return {"kind": "pass"}
	var enemy: Dictionary = state["enemy"]
	var best_refute: Dictionary = {}
	var best_refute_score := -INF
	if int(enemy.get("elegance", 0)) > 0:
		for index in cards.size():
			var target: Dictionary = cards[index]
			var is_fourth := int(target.get("lineNo", 0)) == int(GameDB.rule("completePoemCap", 4))
			if is_fourth and not bool(GameDB.rule("autoChapterFourthRefutable", false)):
				continue
			var counters: Array = enemy.get("hand", []).filter(
				func(card): return GameDB.counters(card.get("color", ""), target.get("color", ""))
			)
			if counters.is_empty():
				continue
			var threat := float(index)
			if target.get("type", "") in ["attack", "pierce", "chainatk", "shred"]:
				threat += 4.0
			if (is_opening_triplet(cards) or is_complete_poem(cards)) and index < 3:
				threat += 9.0 if index == 2 else 3.0
			if threat > best_refute_score:
				best_refute_score = threat
				best_refute = {"kind": "refute", "card": counters[0], "index": index}
	if not best_refute.is_empty() and (cards.size() >= 2 or best_refute_score >= 4.0):
		return best_refute
	var best_harmony: Dictionary = {}
	var best_harmony_score := -INF
	for index in cards.size():
		var target: Dictionary = cards[index]
		var is_fourth := int(target.get("lineNo", 0)) == int(GameDB.rule("completePoemCap", 4))
		if is_fourth and not bool(GameDB.rule("autoChapterFourthHarmony", true)):
			continue
		var harmonies: Array = enemy.get("hand", []).filter(func(card): return card.get("color", "") == target.get("color", ""))
		if harmonies.is_empty():
			continue
		var harmony_score := float(index) + (4.0 if is_fourth else 0.0)
		if harmony_score > best_harmony_score:
			best_harmony_score = harmony_score
			best_harmony = {"kind": "harmony", "card": harmonies[0], "index": index}
	if not best_harmony.is_empty():
		return best_harmony
	return {"kind": "pass"}


func enemy_choose() -> Array:
	var hand: Array = state["enemy"].get("hand", []).duplicate()
	if hand.is_empty():
		return []
	var starts := hand
	if not state.get("center_card", {}).is_empty() and not bool(state.get("free_start", {}).get("enemy", false)):
		starts = hand.filter(func(card): return can_connect(state["center_card"], card))
	if starts.is_empty():
		return []
	for poem_title in hand.map(func(card): return card.get("poem", "")):
		var poem_cards := hand.filter(func(card): return card.get("poem", "") == poem_title)
		if poem_cards.size() == int(GameDB.rule("completePoemCap", 4)):
			var ordered := sorted_poem(poem_cards)
			if is_complete_poem(ordered) and ordered[0] in starts and not find_color_chain(ordered).is_empty():
				return ordered
		var opening := sorted_poem(poem_cards.filter(func(card): return int(card.get("lineNo", 0)) <= int(GameDB.rule("autoChapterAt", 3))))
		if is_opening_triplet(opening) and opening[0] in starts and not find_color_chain(opening).is_empty() \
			and not auto_fourth_info(state["enemy"], opening).is_empty():
			return opening
	var candidates: Array = []
	_collect_chains(hand, [], {}, candidates)
	var best: Array = []
	var best_score := -INF
	for chain in candidates:
		if chain[0] not in starts:
			continue
		var score := float(chain.size()) * 1.25
		for card in chain:
			score += ai_value(card)
		if score > best_score:
			best_score = score
			best = chain
	return best if not best.is_empty() else [starts[0]]


func _collect_chains(hand: Array, path: Array, used: Dictionary, out: Array) -> void:
	if not path.is_empty():
		out.append(path.duplicate())
	if path.size() >= int(GameDB.rule("normalChainCap", 3)):
		return
	for card in hand:
		var id := String(card.get("id", ""))
		if used.has(id) or (not path.is_empty() and not can_connect(path.back(), card)):
			continue
		used[id] = true
		path.append(card)
		_collect_chains(hand, path, used, out)
		path.pop_back()
		used.erase(id)


func ai_value(card: Dictionary) -> float:
	var value := float(GameDB.balanced_effect_value(card.get("type", ""), int(card.get("value", 0))))
	match card.get("type", ""):
		"attack": return value * 1.15
		"pierce": return value * 1.3
		"defense": return value
		"draw": return value * 0.85
		"mend": return value * 0.9
		"seek": return value * 1.1
		"chainatk": return value * 1.35
		"shred": return value * 0.75
	return value


func check_end() -> bool:
	if state.is_empty() or state.get("over", false):
		return bool(state.get("over", false))
	var player_dead := int(state["player"].get("mind", 0)) <= 0
	var enemy_dead := int(state["enemy"].get("mind", 0)) <= 0
	if not player_dead and not enemy_dead:
		return false
	if player_dead and enemy_dead:
		_end_battle("draw", "双方文心同时归零，曲水宴平局。")
	elif enemy_dead:
		_end_battle("win", "对方文心归零，我方胜利！")
	else:
		_end_battle("lose", "我方文心归零，对方胜利。")
	return true


func _finish_by_round_limit() -> void:
	var player: Dictionary = state["player"]
	var enemy: Dictionary = state["enemy"]
	var p_score := [int(player.get("mind", 0)), player.get("fullDone", []).size(), int(player.get("elegance", 0))]
	var e_score := [int(enemy.get("mind", 0)), enemy.get("fullDone", []).size(), int(enemy.get("elegance", 0))]
	var outcome := "draw"
	if p_score[0] > e_score[0] or (p_score[0] == e_score[0] and p_score[1] > e_score[1]) or (p_score.slice(0, 2) == e_score.slice(0, 2) and p_score[2] > e_score[2]):
		outcome = "win"
	elif e_score[0] > p_score[0] or (e_score[0] == p_score[0] and e_score[1] > p_score[1]) or (p_score.slice(0, 2) == e_score.slice(0, 2) and e_score[2] > p_score[2]):
		outcome = "lose"
	var text := "六巡宴毕：我方 文心%d/成章%d/雅兴%d；对方 文心%d/成章%d/雅兴%d。%s" % [
		p_score[0], p_score[1], p_score[2], e_score[0], e_score[1], e_score[2],
		"我方胜！" if outcome == "win" else ("对方胜。" if outcome == "lose" else "平局。")
	]
	_end_battle(outcome, text)


func _end_battle(outcome: String, text: String) -> void:
	var final_text := "%s\n%s" % [text, _result_stats_summary()]
	state["over"] = true
	state["phase"] = "ended"
	state["outcome"] = outcome
	state["result"] = final_text
	log_event(final_text)
	effect_requested.emit("outcome", state["player"].get("name", ""), 0, {"text": final_text, "won": outcome == "win"})
	battle_ended.emit(outcome, final_text)


func _result_stats_summary() -> String:
	var player_stats: Dictionary = state.get("player", {}).get("battleStats", {})
	var enemy_stats: Dictionary = state.get("enemy", {}).get("battleStats", {})
	return "结算：我方 成章%d / 引章%d（诗囊%d）；对方 成章%d / 引章%d（诗囊%d）。" % [
		player_stats.get("full", 0), player_stats.get("autoChapter", 0), player_stats.get("autoFromDeck", 0),
		enemy_stats.get("full", 0), enemy_stats.get("autoChapter", 0), enemy_stats.get("autoFromDeck", 0)
	]


# Online compatibility keeps the established host-authoritative dark-submit transport.
# Reactions are intentionally resolved as "不应" in this fallback path; the solo/tabletop
# flow above is the complete 5.10 interaction implementation.
func submit_online(side_name: String, ids: Array) -> Dictionary:
	if state.get("over", false) or state.get("revealing", false):
		return {"ok": false, "message": "当前不能提交"}
	var side: Dictionary = state[side_name]
	if side.get("submitted", false):
		return {"ok": false, "message": "已经提交"}
	var cards := cards_from_ids(side, ids)
	var analysis := analyze_cards(cards, side_name, true)
	if not analysis.get("ok", false):
		return analysis
	play_cards(side, cards)
	side["submitted"] = true
	return analysis


func pass_online(side_name: String) -> void:
	var side: Dictionary = state[side_name]
	side["played"] = []
	side["submitted"] = true


func both_submitted() -> bool:
	return state["player"].get("submitted", false) and state["enemy"].get("submitted", false)


func resolve_online_round() -> void:
	if not both_submitted():
		return
	state["revealing"] = true
	var player_cards: Array = state["player"].get("played", [])
	var enemy_cards: Array = state["enemy"].get("played", [])
	if not player_cards.is_empty():
		cards_revealed.emit("我方", player_cards.duplicate(true))
		state["center_card"] = _resolve_online_submission(state["player"], state["enemy"], player_cards)
	if not enemy_cards.is_empty():
		cards_revealed.emit("对方", enemy_cards.duplicate(true))
		state["center_card"] = _resolve_online_submission(state["enemy"], state["player"], enemy_cards)
	state["player"]["played"] = []
	state["enemy"]["played"] = []
	state["player"]["submitted"] = false
	state["enemy"]["submitted"] = false
	state["revealing"] = false
	state["selected"] = []
	if check_end():
		changed.emit()
		return
	if int(state["round"]) >= int(GameDB.rule("maxRounds", 6)):
		_finish_by_round_limit()
		changed.emit()
		return
	state["round"] = int(state["round"]) + 1
	state["topic"] = GameDB.topic_for_round(int(state["round"]))
	var player_draw := draw_cards(state["player"], int(state["player"]["stats"].get("drawPerTurn", 1)))
	var enemy_draw := draw_cards(state["enemy"], int(state["enemy"]["stats"].get("drawPerTurn", 1)))
	log_event("第%d巡：我方摸%d张、对方摸%d张，雅题【%s】。" % [state["round"], player_draw, enemy_draw, state["topic"]])
	changed.emit()


func _resolve_online_submission(actor: Dictionary, target: Dictionary, cards: Array) -> Dictionary:
	var resolved := cards.duplicate()
	resolve_cards(actor, target, cards)
	var center: Dictionary = cards.back().duplicate(true)
	if int(target.get("mind", 0)) <= 0 or not is_opening_triplet(cards):
		return center
	var extracted := extract_auto_fourth(actor, cards)
	if extracted.is_empty():
		log_event("%s前三句均按【不应】落定，但第4句不在手牌或诗囊，未能引章。" % actor.get("name", ""))
		return center
	var fourth: Dictionary = extracted.get("card", {})
	resolved.append(fourth)
	log_event("联机兼容引章：%s从%s引出《%s》第4句；本路径仍按【不应】结算。" % [
		actor.get("name", ""), "手牌" if extracted.get("zone", "") == "hand" else "诗囊", fourth.get("poem", "")
	])
	cards_revealed.emit(actor.get("name", ""), [fourth.duplicate(true)])
	effect_requested.emit("auto_chapter", actor.get("name", ""), 1, {"poem": fourth.get("poem", ""), "source": extracted.get("zone", "")})
	_settle_verse(actor, target, fourth, int(GameDB.rule("completePoemCap", 4)))
	_resolve_full_poem(actor, target, resolved)
	return fourth.duplicate(true)


func guest_state() -> Dictionary:
	var copy: Dictionary = state.duplicate(true)
	copy["player"]["hand"] = _hidden_cards(copy["player"]["hand"].size())
	copy["player"]["deck"] = _hidden_cards(copy["player"]["deck"].size())
	copy["enemy"]["deck"] = _hidden_cards(copy["enemy"]["deck"].size())
	if not both_submitted():
		copy["player"]["played"] = _hidden_cards(copy["player"].get("played", []).size())
	var swapped_player: Dictionary = copy["enemy"]
	var swapped_enemy: Dictionary = copy["player"]
	swapped_player["name"] = "我方"
	swapped_enemy["name"] = "对方"
	copy["player"] = swapped_player
	copy["enemy"] = swapped_enemy
	copy["selected"] = []
	return copy


func apply_guest_state(snapshot: Dictionary) -> void:
	state = snapshot.duplicate(true)
	changed.emit()


func _hidden_cards(count: int) -> Array:
	var result: Array = []
	for index in count:
		result.append({"id": "hidden-%d" % index, "hidden": true})
	return result


func auto_pick(poet: String, max_count: int, stats: Dictionary) -> Array:
	var poems := GameDB.poems_for(poet)
	var tag_counts: Dictionary = {}
	for poem in poems:
		for tag in poem.get("tags", []):
			tag_counts[tag] = int(tag_counts.get(tag, 0)) + 1
	var scored: Array = []
	for poem in poems:
		var score := 0.0
		for tag in poem.get("tags", []):
			score += float(tag_counts.get(tag, 0)) * 0.55
		for line in poem.get("lines", []):
			score += ai_value(line) * 0.18
		if int(stats.get("drawPerTurn", 2)) <= 1:
			score += poem.get("lines", []).filter(func(line): return line.get("type", "") in ["draw", "seek"]).size() * 0.8
		scored.append({"title": poem.get("title", ""), "score": score + randf() * 0.25})
	scored.sort_custom(func(a, b): return a["score"] > b["score"])
	var titles: Array = []
	for item in scored.slice(0, mini(max_count, scored.size())):
		titles.append(item["title"])
	return titles


func log_event(text: String) -> void:
	logs.push_front(text)
	if logs.size() > 120:
		logs.resize(120)
