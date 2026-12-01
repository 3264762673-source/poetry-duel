class_name BattleEngine
extends RefCounted

signal changed
signal battle_ended(outcome: String, result: String)
signal effect_requested(effect_type: String, target_name: String, amount: int, details: Dictionary)
signal cards_revealed(side_name: String, cards: Array)

const HAND_CAP_DEFAULT := 8

var state: Dictionary = {}
var logs: Array[String] = []


func setup_solo(player_build: Dictionary) -> void:
	var others := GameDB.poets().filter(func(poet): return poet != player_build.get("poet", ""))
	var enemy_poet: String = others.pick_random() if not others.is_empty() else player_build.get("poet", "")
	var enemy_heroes := GameDB.heroes_for(enemy_poet)
	var enemy_hero: Dictionary = enemy_heroes.pick_random() if not enemy_heroes.is_empty() else {}
	var enemy_stats := GameDB.standard_stats()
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
		# Round 1 starts from the shared six-card opening hand. Subsequent round
		# draws happen once, together, before the player acts.
		"drawn_round": 1,
		"topic": GameDB.topic_for_round(1),
		"over": false,
		"outcome": "",
		"result": "",
		"online": false,
		"revealing": false
	}
	var p_drawn := draw_cards(state["player"], int(state["player"]["stats"]["initHand"]))
	var e_drawn := draw_cards(state["enemy"], int(state["enemy"]["stats"]["initHand"]))
	log_event("5.15开宴：双方文心%d、护势上限%d；起手我方%d张、对方%d张；首巡雅题【%s】。" % [
		int(GameDB.rule("startMind", 18)), int(GameDB.rule("armorCap", 6)), p_drawn, e_drawn, state["topic"]
	])
	changed.emit()


func new_player(display_name: String, player_build: Dictionary) -> Dictionary:
	var poet: String = player_build.get("poet", "")
	var titles: Array = player_build.get("titles", [])
	var valid_titles := titles.size() == int(GameDB.rule("deckPoems", 4))
	var seen_titles: Dictionary = {}
	var available_titles: Array = GameDB.poems_for(poet).map(func(poem): return poem.get("title", ""))
	for title in titles:
		if title not in available_titles or seen_titles.has(title):
			valid_titles = false
			break
		seen_titles[title] = true
	if not valid_titles:
		titles = GameDB.poems_for(poet).slice(0, int(GameDB.rule("deckPoems", 4))).map(
			func(poem): return poem.get("title", "")
		)
	var stats: Dictionary = GameDB.standard_stats()
	var deck := GameDB.make_deck(poet, titles)
	var max_mind := int(GameDB.rule("maxMind", 18))
	return {
		"name": display_name,
		"poet": poet,
		"hero": player_build.get("hero_id", player_build.get("heroId", poet)),
		"stats": stats,
		"deck": deck,
		"hand": [],
		"grave": [],
		"mind": int(GameDB.rule("startMind", 18)),
		"mindMax": max_mind,
		"armor": 0,
		"elegance": int(GameDB.rule("startElegance", 1)),
		"played": [],
		"fullDone": [],
		# A manuscript is keyed by poem title and deliberately survives turn and
		# round transitions. Chapters are resolved from unique recorded lines.
		"manuscripts": {},
		"formFlags": {},
		"damageTaken": 0,
		"submitted": false,
		"topicClaimRound": 0,
		"harmonyRound": 0,
		"battleStats": {
			"played": 0,
			"full": 0,
			"harmony": 0,
			"refute": 0,
			"manuscriptFetch": 0,
			"chapter": 0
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
	player["mind"] = mini(int(player.get("mindMax", GameDB.rule("maxMind", 18))), before + amount)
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
	target["damageTaken"] = int(target.get("damageTaken", 0)) + mind_lost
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
	var required := int(GameDB.rule("manuscript", {}).get("introFetchAtUniqueLines", 3))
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
	# Kept only for 5.10 save/API compatibility. 5.15 never takes a fourth
	# line from any zone automatically; the manuscript contract handles fetches.
	return {}


func extract_auto_fourth(side: Dictionary, opening_cards: Array) -> Dictionary:
	return {}


func ensure_manuscript(actor: Dictionary, card: Dictionary) -> Dictionary:
	var poem := String(card.get("poem", ""))
	if poem.is_empty():
		return {}
	if not actor.has("manuscripts") or not actor["manuscripts"] is Dictionary:
		actor["manuscripts"] = {}
	var manuscripts: Dictionary = actor["manuscripts"]
	if not manuscripts.has(poem):
		manuscripts[poem] = {
			"title": poem,
			"tags": card.get("tags", []).duplicate(true),
			"max": int(card.get("maxLine", GameDB.rule("cardsPerPoem", 4))),
			"lines": [],
			"thirdFetched": false,
			"complete": false
		}
	return manuscripts[poem]


func manuscript_line_count(actor: Dictionary, poem: String) -> int:
	var record: Dictionary = actor.get("manuscripts", {}).get(poem, {})
	return record.get("lines", []).size()


func manuscript_total(actor: Dictionary) -> int:
	var total := 0
	for record_value in actor.get("manuscripts", {}).values():
		if record_value is Dictionary:
			total += record_value.get("lines", []).size()
	return total


func fetch_missing_line(actor: Dictionary, card: Dictionary, amount := 1) -> Array:
	var record := ensure_manuscript(actor, card)
	if record.is_empty():
		return []
	var in_hand: Dictionary = {}
	for hand_card in actor.get("hand", []):
		if hand_card.get("poem", "") == card.get("poem", ""):
			in_hand[int(hand_card.get("lineNo", 0))] = true
	var missing: Dictionary = {}
	for line_no in int(record.get("max", 4)):
		var line := line_no + 1
		if line not in record.get("lines", []) and not in_hand.has(line):
			missing[line] = true
	var fetched: Array = []
	while fetched.size() < amount and actor.get("hand", []).size() < hand_cap(actor) and not missing.is_empty():
		var index: int = actor.get("deck", []).find_custom(func(candidate):
			return candidate.get("poem", "") == card.get("poem", "") \
				and missing.has(int(candidate.get("lineNo", 0)))
		)
		if index < 0:
			break
		var found: Dictionary = actor["deck"].pop_at(index)
		actor["hand"].append(found)
		fetched.append(found)
		missing.erase(int(found.get("lineNo", 0)))
	return fetched


func _record_manuscript_line(actor: Dictionary, target: Dictionary, card: Dictionary, context: Dictionary = {}) -> Dictionary:
	var record := ensure_manuscript(actor, card)
	if record.is_empty():
		return {"added": false, "record": {}}
	var lines: Array = record.get("lines", [])
	var line_no := int(card.get("lineNo", 0))
	var before := lines.size()
	if line_no < 1 or line_no in lines:
		return {"added": false, "record": record, "before": before, "after": before, "completed": false}
	lines.append(line_no)
	lines.sort()
	record["lines"] = lines
	var after := lines.size()
	var events: Array[String] = []
	var fetch_at := int(GameDB.rule("manuscript", {}).get("introFetchAtUniqueLines", 3))
	if after >= fetch_at and not bool(record.get("thirdFetched", false)):
		record["thirdFetched"] = true
		var fetched := fetch_missing_line(actor, card, int(GameDB.rule("manuscript", {}).get("introFetchAmount", 1)))
		_increment_battle_stat(actor, "manuscriptFetch", fetched.size())
		effect_requested.emit("seek", actor.get("name", ""), fetched.size(), {"poem": card.get("poem", ""), "source": "manuscript"})
		if fetched.is_empty():
			events.append("三句诗稿：缺句不在诗囊或手牌已满，未检索到诗句。")
		else:
			events.append("三句诗稿：将《%s》第%d句检索入手（不会自动打出）。" % [
				card.get("poem", ""), int(fetched[0].get("lineNo", 0))
			])
	var completed := after >= int(record.get("max", GameDB.rule("cardsPerPoem", 4))) and not bool(record.get("complete", false))
	if completed:
		record["complete"] = true
	return {
		"added": true,
		"record": record,
		"before": before,
		"after": after,
		"completed": completed,
		"events": events
	}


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
	var normal_cap := int(GameDB.rule("normalChainCap", 4))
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
	var prefix := "整诗连携" if complete else ("三句入稿" if opening_triplet else ("连吟成立" if cards.size() > 1 else ("自由起句" if center.is_empty() or has_free_start else "承句成立")))
	var message := "%s：%s" % [prefix, " → ".join(colors)]
	if opening_triplet:
		message += "；诗稿累计到三句时仅检索缺句入手，仍须在后续行动自行打出。"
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
	if card.get("color", "") == target.get("color", ""):
		kinds.append("和")
	if int(state[side_name].get("elegance", 0)) > 0:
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
		log_event("我方以%s克%s【驳句】；取消《%s》第%d句并截断连吟。" % [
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
			log_event("对方以%s克%s【驳句】，取消《%s》第%d句；后续诗句收回。" % [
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
	if not interrupted:
		_finalize_resolved_chain(actor, target, resolved)


func _begin_player_turn() -> void:
	state["turn"] = "player"
	state["phase"] = "player_action"
	state["free_start"]["player"] = false
	state["selected"] = []
	_draw_round_refill_if_needed()
	log_event("第%d巡·我方吟：雅题【%s】。" % [state["round"], state["topic"]])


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
	log_event("第%d巡·对方吟。" % [state["round"]])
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
	log_event("对方提交%d句连吟。" % cards.size())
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
	# 5.15 的 16 张诗组不在抽空时自动洗回；只有卡牌效果可以移动牌区。
	return


func _draw_round_refill_if_needed() -> void:
	var round_index := int(state.get("round", 1))
	if int(state.get("drawn_round", 1)) >= round_index:
		return
	for side_name in ["player", "enemy"]:
		_refill_if_empty(state[side_name])
	var amount := int(GameDB.rule("drawPerRound", 2))
	var player_draw := draw_cards(state["player"], amount)
	var enemy_draw := draw_cards(state["enemy"], amount)
	state["drawn_round"] = round_index
	log_event("第%d巡准备：双方同时摸牌；我方%d张、对方%d张。" % [round_index, player_draw, enemy_draw])


func _finish_side_turn(side_name: String) -> void:
	state["turns_taken"][side_name] = int(state["turns_taken"].get(side_name, 0)) + 1
	state[side_name]["played"] = []


func _settle_verse(actor: Dictionary, target: Dictionary, card: Dictionary, chain_len: int) -> void:
	var text := apply_op(actor, target, {"type": card.get("type", ""), "value": card.get("value", 0)}, {
		"chainLen": maxi(1, chain_len), "card": card, "keepPlayed": true, "round": state.get("round", 1)
	})
	log_event("　《%s》第%d句「%s」→ %s" % [
		card.get("poem", ""), card.get("lineNo", 0), card.get("verse", ""), text
	])
	_claim_topic(actor, [card])
	var progress := _record_manuscript_line(actor, target, card, {"chainLen": maxi(1, chain_len), "round": state.get("round", 1)})
	if progress.get("added", false):
		var record: Dictionary = progress.get("record", {})
		log_event("　诗稿《%s》：%d/%d句。" % [
			card.get("poem", ""), progress.get("after", 0), record.get("max", 4)
		])
		for event_text in progress.get("events", []):
			log_event("　　%s" % event_text)
		if progress.get("completed", false):
			_resolve_full_poem(actor, target, [card])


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
		_settle_verse(actor, target, card, resolved_count)
	_apply_chain_passives(actor, target, resolved_cards)


func _apply_response_card(actor: Dictionary, target: Dictionary, card: Dictionary) -> void:
	if card.is_empty():
		return
	log_event("　和句「%s」落定。" % card.get("verse", ""))
	_settle_verse(actor, target, card, 1)


func _resolve_full_poem(actor: Dictionary, target: Dictionary, cards: Array) -> void:
	var card0: Dictionary = cards[0]
	var already_done: bool = actor.get("fullDone", []).any(func(item): return item.get("title", "") == card0.get("poem", ""))
	if already_done:
		log_event("《%s》已经成章；专属绝技一局只发动一次。" % card0.get("poem", ""))
		return
	_increment_battle_stat(actor, "full")
	_increment_battle_stat(actor, "chapter")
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
			return "锋芒%d（护势挡%d/文心-%d）" % [value, result["blocked"], result["mindLost"]]
		"defense":
			var gain := ceili(float(value) / 2.0) + (1 if actor.get("poet", "") == "杜甫" else 0)
			var before := int(actor.get("armor", 0))
			actor["armor"] = mini(int(GameDB.rule("armorCap", 6)), before + gain)
			var actual := int(actor["armor"]) - before
			effect_requested.emit("defense", actor.get("name", ""), actual, {})
			return "护势+%d%s" % [actual, "〔沉郁顿挫〕" if actor.get("poet", "") == "杜甫" else ""]
		"shred":
			var broken := mini(int(target.get("armor", 0)), value)
			target["armor"] = int(target.get("armor", 0)) - broken
			effect_requested.emit("shred", target.get("name", ""), broken, {})
			return "削护势%d" % broken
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
			var card: Dictionary = context.get("card", {})
			var got := fetch_missing_line(actor, card, seek_count)
			effect_requested.emit("seek", actor.get("name", ""), got.size(), {})
			return "寻句%d（仅检索尚未写入诗稿的缺句）%s" % [
				got.size(), "〔苦吟推敲〕" if actor.get("poet", "") == "贾岛" else ""
			]
		"chainatk":
			var total := GameDB.balanced_effect_value("chainatk", int(context.get("chainLen", 1)) * maxi(1, raw_value))
			var result := damage(target, total)
			effect_requested.emit("attack", target.get("name", ""), total, {"big": true})
			return "诗势%d（护势挡%d/文心-%d）" % [total, result["blocked"], result["mindLost"]]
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
			var counters: Array = enemy.get("hand", []).filter(
				func(card): return GameDB.counters(card.get("color", ""), target.get("color", ""))
			)
			if counters.is_empty():
				continue
			var threat := float(index)
			if target.get("type", "") in ["attack", "pierce", "chainatk", "shred"]:
				threat += 4.0
			if is_complete_poem(cards) and index < 3:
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
		var harmonies: Array = enemy.get("hand", []).filter(func(card): return card.get("color", "") == target.get("color", ""))
		if harmonies.is_empty():
			continue
		var harmony_score := float(index)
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
	var chapter_target := int(GameDB.rule("chapterWinCount", 2))
	var player_chapter: bool = state["player"].get("fullDone", []).size() >= chapter_target
	var enemy_chapter: bool = state["enemy"].get("fullDone", []).size() >= chapter_target
	if not player_dead and not enemy_dead and not player_chapter and not enemy_chapter:
		return false
	if (player_dead and enemy_dead) or (player_chapter and enemy_chapter):
		var delta := int(state["player"].get("mind", 0)) - int(state["enemy"].get("mind", 0))
		if delta == 0:
			_end_battle("draw", "双方同时达成终局条件且文心相同，平局。")
		elif delta > 0:
			_end_battle("win", "双方同时达成终局条件，文心较高，我方胜利！")
		else:
			_end_battle("lose", "双方同时达成终局条件，对方文心较高。")
	elif enemy_dead or player_chapter:
		_end_battle("win", "我方率先成就双章，胜利！" if player_chapter else "对方文心归零，我方胜利！")
	else:
		_end_battle("lose", "对方率先成就双章，我方落败。" if enemy_chapter else "我方文心归零，对方胜利。")
	return true


func _finish_by_round_limit() -> void:
	var player: Dictionary = state["player"]
	var enemy: Dictionary = state["enemy"]
	# 5.15 六轮裁决：成章 → 文心 → 吟破 → 伤害 → 诗稿 → 护势。
	var p_score := [
		player.get("fullDone", []).size(), int(player.get("mind", 0)),
		int(player.get("battleStats", {}).get("refute", 0)), int(enemy.get("damageTaken", 0)),
		manuscript_total(player), int(player.get("armor", 0))
	]
	var e_score := [
		enemy.get("fullDone", []).size(), int(enemy.get("mind", 0)),
		int(enemy.get("battleStats", {}).get("refute", 0)), int(player.get("damageTaken", 0)),
		manuscript_total(enemy), int(enemy.get("armor", 0))
	]
	var outcome := "draw"
	for index in p_score.size():
		if p_score[index] == e_score[index]:
			continue
		outcome = "win" if p_score[index] > e_score[index] else "lose"
		break
	var text := "六巡宴毕：我方 成章%d/文心%d/吟破%d/伤害%d/诗稿%d/护势%d；对方 成章%d/文心%d/吟破%d/伤害%d/诗稿%d/护势%d。%s" % [
		p_score[0], p_score[1], p_score[2], p_score[3], p_score[4], p_score[5],
		e_score[0], e_score[1], e_score[2], e_score[3], e_score[4], e_score[5],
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
	return "结算：我方 成章%d / 诗稿检索%d；对方 成章%d / 诗稿检索%d。" % [
		player_stats.get("chapter", player_stats.get("full", 0)), player_stats.get("manuscriptFetch", 0),
		enemy_stats.get("chapter", enemy_stats.get("full", 0)), enemy_stats.get("manuscriptFetch", 0)
	]


# Online compatibility keeps the established host-authoritative dark-submit transport.
# Reactions are intentionally resolved as "不应" in this fallback path; solo/tabletop
# retains the full 承 / 和 / 驳 / 换韵 response flow.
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
	_draw_round_refill_if_needed()
	log_event("第%d巡：双方同步准备，雅题【%s】。" % [state["round"], state["topic"]])
	changed.emit()


func _resolve_online_submission(actor: Dictionary, target: Dictionary, cards: Array) -> Dictionary:
	resolve_cards(actor, target, cards)
	return cards.back().duplicate(true)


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
