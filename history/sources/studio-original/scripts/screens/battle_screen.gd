extends Control

const CARD_VIEW := preload("res://scenes/components/card_view.tscn")

var engine: BattleEngine
var enemy_stats: Label
var player_stats: Label
var round_label: Label
var message: Label
var center_status: Label
var enemy_hand: HBoxContainer
var enemy_played: HBoxContainer
var player_played: HBoxContainer
var enemy_chain_slots: HBoxContainer
var player_chain_slots: HBoxContainer
var player_hand: HBoxContainer
var chain_guide: RichTextLabel
var log_box: RichTextLabel
var play_button: InkButton
var pass_button: InkButton
var exchange_button: InkButton
var harmony_button: InkButton
var refute_button: InkButton
var leave_dialog: ConfirmationDialog
var guest_pending := false


func _ready() -> void:
	engine = AppState.battle_engine
	if engine == null:
		return
	_build_ui()
	engine.changed.connect(_render)
	engine.effect_requested.connect(_on_battle_effect)
	engine.cards_revealed.connect(_on_cards_revealed)
	if AppState.battle_mode == "online":
		NetworkManager.packet_received.connect(_on_network_packet)
		NetworkManager.disconnected.connect(_on_disconnected)
	_render()


func _build_ui() -> void:
	var root := HBoxContainer.new()
	root.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	root.add_theme_constant_override("separation", 12)
	add_child(root)
	var battlefield := VBoxContainer.new()
	battlefield.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	battlefield.add_theme_constant_override("separation", 8)
	root.add_child(battlefield)
	var top_frame := UIFactory.panel("crimson")
	battlefield.add_child(top_frame)
	var top := HBoxContainer.new()
	top_frame.add_child(top)
	enemy_stats = UIFactory.label("", 17)
	enemy_stats.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	top.add_child(enemy_stats)
	round_label = UIFactory.title("", 23)
	round_label.custom_minimum_size.x = 190
	top.add_child(round_label)
	top.add_child(UIFactory.button("离开对局", _request_leave, "danger"))
	enemy_hand = HBoxContainer.new()
	enemy_hand.alignment = BoxContainer.ALIGNMENT_CENTER
	enemy_hand.custom_minimum_size.y = 104
	battlefield.add_child(enemy_hand)
	var arena := HBoxContainer.new()
	arena.add_theme_constant_override("separation", 12)
	arena.size_flags_vertical = Control.SIZE_EXPAND_FILL
	battlefield.add_child(arena)
	var enemy_panel := UIFactory.panel("crimson")
	enemy_panel.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	arena.add_child(enemy_panel)
	var enemy_box := VBoxContainer.new()
	enemy_panel.add_child(enemy_box)
	enemy_box.add_child(UIFactory.title("对方亮牌", 18))
	enemy_chain_slots = HBoxContainer.new()
	enemy_chain_slots.alignment = BoxContainer.ALIGNMENT_CENTER
	enemy_chain_slots.add_theme_constant_override("separation", 5)
	enemy_box.add_child(enemy_chain_slots)
	enemy_played = HBoxContainer.new()
	enemy_played.alignment = BoxContainer.ALIGNMENT_CENTER
	enemy_box.add_child(enemy_played)
	var duel_center := VBoxContainer.new()
	duel_center.custom_minimum_size.x = 238
	duel_center.alignment = BoxContainer.ALIGNMENT_CENTER
	duel_center.add_theme_constant_override("separation", 8)
	arena.add_child(duel_center)
	var duel_badge := UIFactory.badge("⚔", Color("#f0c66f"))
	duel_badge.custom_minimum_size = Vector2(54, 54)
	duel_center.add_child(duel_badge)
	center_status = UIFactory.label("首句可自由起韵", 15, Color("#f4d089"))
	center_status.custom_minimum_size = Vector2(220, 92)
	center_status.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	center_status.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	center_status.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	duel_center.add_child(center_status)
	var player_panel := UIFactory.panel("jade")
	player_panel.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	arena.add_child(player_panel)
	var player_box := VBoxContainer.new()
	player_panel.add_child(player_box)
	player_box.add_child(UIFactory.title("我方亮牌", 18))
	player_chain_slots = HBoxContainer.new()
	player_chain_slots.alignment = BoxContainer.ALIGNMENT_CENTER
	player_chain_slots.add_theme_constant_override("separation", 5)
	player_box.add_child(player_chain_slots)
	player_played = HBoxContainer.new()
	player_played.alignment = BoxContainer.ALIGNMENT_CENTER
	player_box.add_child(player_played)
	var player_status_frame := UIFactory.panel("jade")
	battlefield.add_child(player_status_frame)
	player_stats = UIFactory.label("", 17)
	player_stats.tooltip_text = "5.10采用固定文心。锋芒先扣风骨，再扣文心；雅兴用于驳句。三句引章会统计来源；六巡结束按文心、成章、雅兴依次判胜。"
	player_stats.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	player_status_frame.add_child(player_stats)
	var hand_scroll := ScrollContainer.new()
	hand_scroll.custom_minimum_size.y = 290
	battlefield.add_child(hand_scroll)
	player_hand = HBoxContainer.new()
	player_hand.add_theme_constant_override("separation", 8)
	hand_scroll.add_child(player_hand)
	var prompt_panel := UIFactory.panel("raised")
	battlefield.add_child(prompt_panel)
	var prompt_content := VBoxContainer.new()
	prompt_content.add_theme_constant_override("separation", 2)
	prompt_panel.add_child(prompt_content)
	chain_guide = RichTextLabel.new()
	chain_guide.bbcode_enabled = true
	chain_guide.fit_content = true
	chain_guide.scroll_active = false
	chain_guide.custom_minimum_size.y = 28
	chain_guide.mouse_filter = Control.MOUSE_FILTER_IGNORE
	chain_guide.add_theme_font_size_override("normal_font_size", 14)
	prompt_content.add_child(chain_guide)
	message = UIFactory.label("", 16, Color("#f0dfb9"))
	message.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	message.custom_minimum_size.y = 38
	prompt_content.add_child(message)
	var actions := HBoxContainer.new()
	actions.alignment = BoxContainer.ALIGNMENT_CENTER
	battlefield.add_child(actions)
	actions.add_child(UIFactory.button("理牌", _sort_hand, "ghost"))
	exchange_button = UIFactory.button("换韵 · 弃1摸1", _exchange, "secondary")
	exchange_button.custom_minimum_size = Vector2(164, 50)
	actions.add_child(exchange_button)
	play_button = UIFactory.button("打出选中诗句", _play, "jade")
	play_button.custom_minimum_size = Vector2(210, 50)
	actions.add_child(play_button)
	harmony_button = UIFactory.button("和 · 同色唱和", func(): _respond("harmony"), "jade")
	harmony_button.custom_minimum_size = Vector2(176, 50)
	actions.add_child(harmony_button)
	refute_button = UIFactory.button("驳 · 相克截断", func(): _respond("refute"), "danger")
	refute_button.custom_minimum_size = Vector2(176, 50)
	actions.add_child(refute_button)
	pass_button = UIFactory.button("不应 · 让句落定", _pass, "secondary")
	pass_button.custom_minimum_size = Vector2(176, 50)
	actions.add_child(pass_button)
	var log_panel := UIFactory.panel("raised")
	log_panel.custom_minimum_size.x = 390
	root.add_child(log_panel)
	var log_root := VBoxContainer.new()
	log_panel.add_child(log_root)
	log_root.add_child(UIFactory.title("战局纪事", 21))
	log_box = RichTextLabel.new()
	log_box.bbcode_enabled = true
	log_box.fit_content = false
	log_box.scroll_following = true
	log_box.size_flags_vertical = Control.SIZE_EXPAND_FILL
	log_box.add_theme_font_size_override("normal_font_size", 14)
	log_root.add_child(log_box)
	leave_dialog = ConfirmationDialog.new()
	leave_dialog.title = "离开当前战局？"
	leave_dialog.dialog_text = "当前对局尚未结束，离开后本局进度不会保留。"
	leave_dialog.ok_button_text = "确认离开"
	leave_dialog.cancel_button_text = "继续对局"
	leave_dialog.confirmed.connect(func(): _go("home"))
	add_child(leave_dialog)


func _render() -> void:
	if engine == null or engine.state.is_empty():
		return
	var state := engine.state
	var player: Dictionary = state["player"]
	var enemy: Dictionary = state["enemy"]
	round_label.text = "第 %d / %d 巡 · 雅题【%s】%s" % [
		state.get("round", 1),
		int(GameDB.rule("maxRounds", 6)), state.get("topic", ""),
		" · 同时亮牌" if AppState.battle_mode == "online" else ""
	]
	player_stats.text = _stats_text(player, "我方")
	enemy_stats.text = _stats_text(enemy, "对方")
	_render_hidden_hand(enemy_hand, enemy.get("hand", []).size())
	_render_cards(enemy_played, enemy.get("played", []), false, true)
	_render_cards(player_played, player.get("played", []), false, true)
	_render_cards(player_hand, player.get("hand", []), true, false)
	var selected_cards: Array = engine.cards_from_ids(player, state.get("selected", []))
	var analysis: Dictionary = engine.analyze_cards(selected_cards)
	var phase := String(state.get("phase", "player_action"))
	var center: Dictionary = state.get("center_card", {})
	var player_slot_cards: Array = [] if phase == "player_response" else selected_cards.duplicate()
	if AppState.battle_mode == "online" and player.get("submitted", false):
		player_slot_cards = player.get("played", []).duplicate()
	var enemy_slot_cards: Array = []
	if not state.get("enemy_chain_cards", []).is_empty():
		enemy_slot_cards = state.get("enemy_chain_resolved", []).duplicate()
		if not state.get("response_target", {}).is_empty():
			enemy_slot_cards.append(state.get("response_target", {}))
		enemy_slot_cards.append_array(state.get("pending_enemy_cards", []))
	elif AppState.battle_mode == "online":
		enemy_slot_cards = enemy.get("played", []).duplicate()
	var player_auto_state := _auto_slot_state(player, player_slot_cards) if analysis.get("ok", false) else ""
	if AppState.battle_mode == "online" and AppState.online_role == "guest" and player_auto_state == "blocked":
		player_auto_state = "authority"
	var enemy_auto_state := _auto_slot_state(enemy, enemy_slot_cards.slice(0, mini(3, enemy_slot_cards.size()))) if AppState.battle_mode == "solo" else ""
	_render_chain_slots(player_chain_slots, player_slot_cards, player_auto_state, false)
	_render_chain_slots(
		enemy_chain_slots, enemy_slot_cards, enemy_auto_state, true,
		state.get("enemy_chain_resolved", []).size(), not state.get("response_target", {}).is_empty()
	)
	var center_text: String = (
		"中央诗脉\n首句可自由起韵" if center.is_empty()
		else "中央诗脉 · %s\n%s\n可承：%s" % [center.get("color", ""), center.get("verse", ""), "/".join(center.get("accept", []))]
	)
	if player_auto_state == "ready":
		var source := String(engine.auto_fourth_info(player, player_slot_cards).get("zone", ""))
		center_text += "\n\n引章就绪 · 第4句来自%s" % ("手牌" if source == "hand" else "诗囊")
	elif player_auto_state == "authority":
		center_text += "\n\n引章候选 · 第4句由房主校验区域"
	elif player_auto_state == "blocked":
		center_text += "\n\n引章缺句 · 第4句不在手牌/诗囊"
	elif enemy_auto_state == "ready":
		center_text += "\n\n对方三句成势 · 可在前三句驳断"
	center_status.text = center_text
	if AppState.battle_mode == "online":
		var online_analysis := String(analysis.get("message", ""))
		if player_auto_state == "authority":
			online_analysis = "三句引章：前三句按【不应】成功后，由房主在手牌/诗囊校验并引出第4句"
		message.text = (
			"5.10联机兼容模式：房主权威校验并支持按【不应】完成引章；远程承/和/驳尚未完整同步。%s" %
			("　" + online_analysis if not selected_cards.is_empty() else "")
		)
	elif phase == "player_response":
		var target: Dictionary = state.get("response_target", {})
		var response_help := (
			"引出的第4句正常生效且不可驳；同色仍可和，也可不应。"
			if int(target.get("lineNo", 0)) == int(GameDB.rule("completePoemCap", 4))
			else "同色可和；以%s可驳（耗1雅兴），任一句被驳都会截断引章；也可不应。" % _counter_sources(target.get("color", ""))
		)
		message.text = analysis.get("message", "") if not selected_cards.is_empty() else "对方落下《%s》第%d句【%s】：%s" % [
			target.get("poem", ""), target.get("lineNo", 0), target.get("color", ""), response_help
		]
	elif engine.needs_exchange("player"):
		message.text = "当前无牌可承：选择1张手牌并点击【换韵】，随后可任意起句。"
	else:
		message.text = analysis.get("message", "") if not selected_cards.is_empty() else "按顺序吟1–3句；同诗前三句均成功会自动引第4句，也可直接按序打出四句。"
	_apply_chain_hints(selected_cards, analysis)
	_update_chain_guide(selected_cards, analysis)
	var disabled: bool = state.get("over", false) or guest_pending
	if AppState.battle_mode == "online":
		disabled = disabled or player.get("submitted", false) or state.get("revealing", false)
	var is_response := phase == "player_response" and AppState.battle_mode == "solo"
	play_button.visible = not is_response
	exchange_button.visible = not is_response and AppState.battle_mode == "solo"
	harmony_button.visible = is_response
	refute_button.visible = is_response
	pass_button.visible = is_response or AppState.battle_mode == "online"
	play_button.disabled = disabled or (AppState.battle_mode == "solo" and phase != "player_action")
	exchange_button.disabled = disabled or not engine.needs_exchange("player") or selected_cards.size() != 1
	var response_kinds: Array = analysis.get("responseKinds", [])
	harmony_button.disabled = disabled or "和" not in response_kinds
	refute_button.disabled = disabled or "驳" not in response_kinds
	pass_button.disabled = disabled
	if state.get("over", false):
		message.text = state.get("result", "对局结束")
		play_button.text = "对局已结束"
	else:
		play_button.text = "等待房主…" if guest_pending else (
			"三句引章 · 提交" if player_auto_state in ["ready", "authority"] else ("四句成章 · 提交" if analysis.get("complete", false) else "打出选中诗句")
		)
	var bb := PackedStringArray()
	for line in engine.logs:
		bb.append("• " + _escape_bbcode(line))
	log_box.text = "\n\n".join(bb)


func _stats_text(side: Dictionary, label: String) -> String:
	var battle_stats: Dictionary = side.get("battleStats", {})
	return "%s【%s · %s】 文心 %d/%d · 风骨 %d/%d · 雅兴 %d/%d · 手牌 %d · 诗囊 %d · 成章 %d / 引章 %d" % [
		label, side.get("poet", ""), side.get("hero", ""),
		side.get("mind", 0), side.get("mindMax", GameDB.rule("maxMind", 12)),
		side.get("armor", 0), GameDB.rule("windCap", 3),
		side.get("elegance", 0), GameDB.rule("eleganceCap", 2),
		side.get("hand", []).size(), side.get("deck", []).size(),
		battle_stats.get("full", 0), battle_stats.get("autoChapter", 0)
	]


func _render_hidden_hand(container: HBoxContainer, count: int) -> void:
	UIFactory.clear(container)
	for i in mini(count, 12):
		var back := Panel.new()
		back.custom_minimum_size = Vector2(62, 92)
		var style := StyleBoxFlat.new()
		style.bg_color = Color("#111b2a")
		style.border_color = Color("#d8ab5a")
		style.border_width_left = 3
		style.border_width_top = 3
		style.border_width_right = 3
		style.border_width_bottom = 5
		style.set_corner_radius_all(8)
		style.shadow_color = Color(0, 0, 0, 0.65)
		style.shadow_size = 8
		back.add_theme_stylebox_override("panel", style)
		var seal := Label.new()
		seal.text = "诗"
		seal.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
		seal.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		seal.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
		seal.add_theme_color_override("font_color", Color(0.9, 0.7, 0.35, 0.72))
		seal.add_theme_font_size_override("font_size", 20)
		back.add_child(seal)
		container.add_child(back)
	if count > 12:
		container.add_child(UIFactory.label("×%d" % count, 16))


func _render_cards(container: HBoxContainer, cards: Array, selectable: bool, mini: bool) -> void:
	UIFactory.clear(container)
	if cards.is_empty():
		container.add_child(UIFactory.label("—", 20, Color("#8e8575")))
		return
	for card in cards:
		var view: CardView = CARD_VIEW.instantiate()
		view.custom_minimum_size = Vector2(142, 204) if mini else Vector2(192, 276)
		view.setup(card, card.get("id", "") in engine.state.get("selected", []))
		view.set_compact_mode(mini)
		if selectable and not card.get("hidden", false):
			view.card_chosen.connect(_toggle_card)
		else:
			view.disabled = true
		container.add_child(view)


func _auto_slot_state(side: Dictionary, cards: Array) -> String:
	if not engine.is_opening_triplet(cards):
		return ""
	return "ready" if not engine.auto_fourth_info(side, cards).is_empty() else "blocked"


func _render_chain_slots(container: HBoxContainer, cards: Array, auto_state: String, enemy_side: bool, resolved_count := -1, has_current := false) -> void:
	UIFactory.clear(container)
	for index in int(GameDB.rule("completePoemCap", 4)):
		var card: Dictionary = cards[index] if index < cards.size() else {}
		if index > 0:
			var previous: Dictionary = cards[index - 1] if index - 1 < cards.size() else {}
			var arrow := UIFactory.label("→", 18, Color("#5f6874"))
			arrow.custom_minimum_size.x = 21
			arrow.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
			if not previous.is_empty() and not card.is_empty():
				var linked := engine.can_connect(previous, card)
				arrow.add_theme_color_override("font_color", Color("#8be8b2") if linked else Color("#e77868"))
				arrow.tooltip_text = "承接成立" if linked else "此处不能承接"
			container.add_child(arrow)
		var slot := PanelContainer.new()
		slot.custom_minimum_size = Vector2(101, 52)
		var style := UIFactory.frame_style("battle")
		style.content_margin_left = 6
		style.content_margin_right = 6
		style.content_margin_top = 5
		style.content_margin_bottom = 6
		style.set_corner_radius_all(7)
		if not card.is_empty():
			style.bg_color = Color(0.035, 0.12, 0.095, 0.96) if not enemy_side else Color(0.14, 0.045, 0.045, 0.96)
			style.border_color = Color("#70d6a1") if not enemy_side else Color("#e77868")
		elif index == 3 and auto_state in ["ready", "authority"]:
			style.bg_color = Color(0.16, 0.115, 0.025, 0.98)
			style.border_color = Color("#f4d089")
			style.shadow_color = Color(0.95, 0.68, 0.2, 0.28)
			style.shadow_size = 12
		elif index == 3 and auto_state == "blocked":
			style.bg_color = Color(0.12, 0.035, 0.04, 0.96)
			style.border_color = Color("#c95c58")
		slot.add_theme_stylebox_override("panel", style)
		var label := UIFactory.label("", 11, Color("#f4d089") if index == 3 and auto_state in ["ready", "authority"] else Color("#d9d2c4"))
		label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		label.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
		if not card.is_empty():
			var state_text := "已选"
			if enemy_side:
				state_text = "已落句" if index < resolved_count else ("待响应" if has_current and index == resolved_count else "已提交")
			elif cards.size() == 1:
				state_text = "◂ 链首/尾 ▸"
			elif index == 0:
				state_text = "◂ 链首"
			elif index == cards.size() - 1:
				state_text = "链尾 ▸"
			label.text = "%d · %s\n%s" % [index + 1, state_text, String(card.get("poem", "诗句")).left(8)]
			label.tooltip_text = "%s\n%s" % [card.get("poem", ""), card.get("verse", "")]
		elif index == 3 and auto_state == "ready":
			label.text = "4 · 引章就绪\n成功后自动落笔"
		elif index == 3 and auto_state == "authority":
			label.text = "4 · 引章候选\n等待房主校验"
		elif index == 3 and auto_state == "blocked":
			label.text = "4 · 引章缺句\n手牌/诗囊均无"
		else:
			label.text = "%d · 等待落句" % (index + 1)
		slot.add_child(label)
		container.add_child(slot)


func _toggle_card(card_id: String) -> void:
	if guest_pending:
		return
	var was_selected: bool = card_id in engine.state.get("selected", [])
	var selected_cards: Array = engine.cards_from_ids(engine.state["player"], engine.state.get("selected", []))
	var chosen_cards: Array = engine.cards_from_ids(engine.state["player"], [card_id])
	var link_direction := ""
	if not was_selected and not selected_cards.is_empty() and not chosen_cards.is_empty() \
		and engine.state.get("phase", "") != "player_response":
		link_direction = _candidate_link_direction(selected_cards, chosen_cards[0])
	var result := engine.select_card(card_id, link_direction == "front")
	if not result.get("ok", true) and result.get("message", "") != "未选择诗句":
		AppState.toast(result.get("message", "无法选择"))
	elif was_selected:
		Sfx.unpick()
	else:
		var card_list := engine.cards_from_ids(engine.state["player"], [card_id])
		if not card_list.is_empty():
			Sfx.pick(card_list[0].get("color", "金"))
	_render()


func _play() -> void:
	var ids: Array = engine.state.get("selected", []).duplicate()
	if ids.is_empty():
		AppState.toast("请先选择诗句")
		return
	await _animate_commit(ids)
	if AppState.battle_mode == "solo":
		var result := engine.play_selected_solo()
		if not result.get("ok", false):
			AppState.toast(result.get("message", "无法出牌"))
	else:
		if AppState.online_role == "host":
			var result := engine.submit_online("player", ids)
			if not result.get("ok", false):
				AppState.toast(result.get("message", "无法提交"))
				return
			engine.state["selected"] = []
			_host_after_submit()
		else:
			var analysis := engine.analyze_cards(engine.cards_from_ids(engine.state["player"], ids), "player", true)
			if not analysis.get("ok", false):
				AppState.toast(analysis.get("message", "无法提交"))
				return
			NetworkManager.send_payload({"type": "submit", "ids": ids})
			guest_pending = true
			_render()


func _pass() -> void:
	if AppState.battle_mode == "solo":
		engine.pass_solo()
	elif AppState.online_role == "host":
		engine.pass_online("player")
		engine.state["selected"] = []
		_host_after_submit()
	else:
		NetworkManager.send_payload({"type": "pass"})
		guest_pending = true
		_render()


func _exchange() -> void:
	var ids: Array = engine.state.get("selected", [])
	if ids.size() != 1:
		AppState.toast("换韵前请选择1张要弃掉的手牌")
		return
	var result := engine.exchange_rhyme("player", String(ids[0]))
	if not result.get("ok", false):
		AppState.toast(result.get("message", "无法换韵"))
	else:
		AppState.toast(result.get("message", "换韵成功"))
	_render()


func _respond(kind: String) -> void:
	var ids: Array = engine.state.get("selected", [])
	if ids.size() != 1:
		AppState.toast("请选择1张诗句进行响应")
		return
	await _animate_commit(ids)
	var result := engine.respond_to_enemy(kind, String(ids[0]))
	if not result.get("ok", false):
		AppState.toast(result.get("message", "无法响应"))
	_render()


func _host_after_submit() -> void:
	if engine.both_submitted():
		engine.resolve_online_round()
	_send_guest_state()
	_render()


func _on_network_packet(payload: Dictionary) -> void:
	if AppState.online_role == "host":
		match payload.get("type", ""):
			"submit":
				var result := engine.submit_online("enemy", payload.get("ids", []))
				if not result.get("ok", false):
					AppState.toast("对方提交未通过房主校验")
				_host_after_submit()
			"pass":
				engine.pass_online("enemy")
				_host_after_submit()
	else:
		if payload.get("type", "") == "state":
			engine.apply_guest_state(payload.get("snapshot", {}))
			guest_pending = false
			_render()


func _send_guest_state() -> void:
	NetworkManager.send_payload({"type": "state", "snapshot": engine.guest_state()})


func _sort_hand() -> void:
	engine.state["player"]["hand"].sort_custom(func(a, b):
		var poem_cmp := String(a.get("poem", "")).naturalnocasecmp_to(String(b.get("poem", "")))
		return int(a.get("lineNo", 0)) < int(b.get("lineNo", 0)) if poem_cmp == 0 else poem_cmp < 0
	)
	_render()


func _on_disconnected(reason: String) -> void:
	AppState.toast("联机断开：" + reason)
	if engine and not engine.state.is_empty() and not engine.state.get("over", false):
		engine.state["over"] = true
		engine.state["result"] = "对方断开连接，对战中止。"
		engine.log_event(engine.state["result"])
	_render()


func _escape_bbcode(text: String) -> String:
	return text.replace("[", "\\[").replace("]", "\\]")


func _apply_chain_hints(selected_cards: Array, analysis: Dictionary) -> void:
	var order_map: Dictionary = {}
	var ordered: Array = analysis.get("cards", selected_cards)
	for index in ordered.size():
		order_map[ordered[index].get("id", "")] = index + 1
	for child in player_hand.get_children():
		if not child is CardView:
			continue
		var view: CardView = child
		var card_id := String(view.card.get("id", ""))
		if card_id in engine.state.get("selected", []):
			view.set_chain_state(CardView.ChainState.SELECTED, int(order_map.get(card_id, 0)))
		elif selected_cards.is_empty():
			if engine.state.get("phase", "") == "player_response":
				view.set_chain_state(
					CardView.ChainState.CAN_LINK if not engine.response_kinds_for_card(view.card).is_empty() else CardView.ChainState.DIMMED
				)
			else:
				var probe := engine.analyze_cards([view.card], "player", AppState.battle_mode == "online")
				view.set_chain_state(CardView.ChainState.CAN_LINK if probe.get("ok", false) else CardView.ChainState.DIMMED)
		else:
			match _candidate_link_direction(selected_cards, view.card):
				"front":
					view.set_chain_state(CardView.ChainState.CAN_LINK_FRONT)
				"back":
					view.set_chain_state(CardView.ChainState.CAN_LINK_BACK)
				"both":
					view.set_chain_state(CardView.ChainState.CAN_LINK_BOTH)
				_:
					view.set_chain_state(CardView.ChainState.DIMMED)


func _candidate_link_direction(selected_cards: Array, candidate: Dictionary) -> String:
	if selected_cards.is_empty() or candidate.is_empty():
		return ""
	var ignore_center := AppState.battle_mode == "online"
	var front_cards: Array = [candidate]
	front_cards.append_array(selected_cards)
	var back_cards: Array = selected_cards.duplicate()
	back_cards.append(candidate)
	var can_front := bool(engine.analyze_cards(front_cards, "player", ignore_center).get("ok", false))
	var can_back := bool(engine.analyze_cards(back_cards, "player", ignore_center).get("ok", false))
	if can_front and can_back:
		return "both"
	if can_front:
		return "front"
	if can_back:
		return "back"
	return ""


func _update_chain_guide(selected_cards: Array, analysis: Dictionary) -> void:
	if chain_guide == null:
		return
	var phase := String(engine.state.get("phase", ""))
	if phase == "player_response" and AppState.battle_mode == "solo":
		chain_guide.text = "[center][color=#f4d089]响应引导[/color]　亮起诗句可用；[color=#8be8b2]同色为和[/color]，[color=#e77868]相克为驳[/color][/center]"
		return
	if selected_cards.is_empty():
		var center: Dictionary = engine.state.get("center_card", {})
		var free_start := bool(engine.state.get("free_start", {}).get("player", false))
		if center.is_empty() or free_start or AppState.battle_mode == "online":
			chain_guide.text = "[center][color=#f4d089]起句引导[/color]　亮起的诗句均可选择；选中后显示前接与后接方向[/center]"
		else:
			chain_guide.text = "[center][color=#f4d089]承句引导[/color]　中央【%s】可承 [color=#8be8b2]%s[/color]；亮起诗句可以起链[/center]" % [
				center.get("color", ""), "/".join(center.get("accept", []))
			]
		return
	if not analysis.get("ok", false):
		chain_guide.text = "[center][color=#e77868]诗链尚未连通[/color]　点击已选诗句撤回，再按蓝/绿方向连接[/center]"
		return
	var front_count := 0
	var back_count := 0
	var both_count := 0
	for card in engine.state.get("player", {}).get("hand", []):
		if card.get("id", "") in engine.state.get("selected", []):
			continue
		match _candidate_link_direction(selected_cards, card):
			"front": front_count += 1
			"back": back_count += 1
			"both": both_count += 1
	var colors := PackedStringArray()
	for card in analysis.get("cards", selected_cards):
		colors.append(String(card.get("color", "")))
	chain_guide.text = (
		"[center][color=#d8bf83]当前吟序[/color]　%s　"
		+ "[color=#72cef0]◂ 前接 %d[/color]　"
		+ "[color=#8be8b2]后接 %d ▸[/color]　"
		+ "[color=#f4d089]◂ 双向 %d ▸[/color][/center]"
	) % [" → ".join(colors), front_count, back_count, both_count]


func _animate_commit(ids: Array) -> void:
	var delay := 0.0
	for child in player_hand.get_children():
		if not child is CardView or child.card.get("id", "") not in ids:
			continue
		var tween := create_tween()
		tween.set_parallel(true)
		tween.tween_property(child, "scale", Vector2(1.16, 1.16), 0.18).set_delay(delay)
		tween.tween_property(child, "modulate:a", 0.0, 0.22).set_delay(delay)
		tween.tween_property(child, "rotation", deg_to_rad(4.0), 0.22).set_delay(delay)
		delay += 0.035
	await get_tree().create_timer(0.24 + delay).timeout


func _on_cards_revealed(side_name: String, cards: Array) -> void:
	call_deferred("_show_revealed_cards", side_name, cards)


func _show_revealed_cards(side_name: String, cards: Array) -> void:
	var target := player_played if side_name == "我方" else enemy_played
	_render_cards(target, cards, false, true)
	await get_tree().create_timer(1.15).timeout
	if is_instance_valid(target):
		if target == enemy_played and engine.state.get("phase", "") == "player_response":
			return
		UIFactory.clear(target)
		target.add_child(UIFactory.label("—", 20, Color("#8e8575")))


func _on_battle_effect(effect_type: String, target_name: String, amount: int, details: Dictionary) -> void:
	var anchor := player_stats if target_name == "我方" else enemy_stats
	match effect_type:
		"attack":
			Fx.hit(anchor, amount, bool(details.get("big", false)))
		"defense":
			Fx.shield(anchor, amount)
		"draw":
			Fx.draw_cards(anchor, amount)
		"mend":
			Fx.mend(anchor, amount)
		"seek":
			Fx.seek(anchor, amount)
		"pierce":
			Fx.pierce(anchor, amount)
		"shred":
			Fx.shred(anchor, amount)
		"chain":
			Fx.chain_banner(anchor, amount)
		"passive":
			Fx.passive_banner(anchor, String(details.get("name", "诗人绝艺")))
		"full":
			Fx.full_poem(
				String(details.get("poem", "")),
				String(details.get("skill", "整诗爆发")),
				target_name
			)
		"resonance":
			Fx.resonance(anchor, String(details.get("tag", "")))
		"outcome":
			Fx.outcome(String(details.get("text", "对局结束")), bool(details.get("won", false)))
		"harmony":
			Fx.relation_banner(anchor, "和 · 同声相应", Color("#75e3b0"))
		"refute":
			Fx.relation_banner(anchor, "驳 · 五行相克", Color("#ff806f"))
		"topic":
			Fx.relation_banner(anchor, "雅题命中 · %s" % details.get("topic", ""), Color("#f2cf72"))
		"exchange":
			Fx.relation_banner(anchor, "换韵 · 自由起句", Color("#8cc9ff"))
		"auto_chapter":
			Fx.relation_banner(anchor, "三句引章 · 第四句自来", Color("#f4d089"))
			Fx.flash(Color(0.95, 0.68, 0.2, 0.18), 0.82)
			Sfx.burst()


func _counter_sources(target_color: String) -> String:
	for source in GameDB.rule("counter", {}):
		if GameDB.counters(source, target_color):
			return String(source)
	return "相克属性"


func _request_leave() -> void:
	if engine == null or engine.state.is_empty() or engine.state.get("over", false):
		_go("home")
		return
	leave_dialog.popup_centered(Vector2i(520, 210))


func _go(screen: String) -> void:
	if AppState.battle_mode == "online":
		NetworkManager.close("离开对局")
	get_tree().call_group("app_router", "show_screen", screen)
