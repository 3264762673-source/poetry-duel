extends Control

const POEM_TILE := preload("res://scenes/components/poem_tile.tscn")

var grid: GridContainer
var status: Label
var synergy: Label
var selection_summary: Label
var confirm_button: InkButton
var confirm_dialog: ConfirmationDialog


func _ready() -> void:
	var root := VBoxContainer.new()
	root.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	root.add_theme_constant_override("separation", 10)
	add_child(root)
	var header_frame := UIFactory.panel("raised")
	root.add_child(header_frame)
	var header := HBoxContainer.new()
	header_frame.add_child(header)
	var header_title := UIFactory.title("藏诗阁 · 5.10实体构筑", 30)
	header_title.custom_minimum_size.x = 340
	header_title.horizontal_alignment = HORIZONTAL_ALIGNMENT_LEFT
	header.add_child(header_title)
	status = UIFactory.label("", 16, Color("#f4d089"))
	status.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	status.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	header.add_child(status)
	var summary_panel := UIFactory.panel("jade")
	root.add_child(summary_panel)
	var summary_row := HBoxContainer.new()
	summary_panel.add_child(summary_row)
	selection_summary = UIFactory.label("", 15, Color("#eee1c4"))
	selection_summary.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	summary_row.add_child(selection_summary)
	synergy = UIFactory.label("", 14, Color("#9fe0b0"))
	synergy.custom_minimum_size.x = 520
	synergy.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	summary_row.add_child(synergy)
	var scroll := ScrollContainer.new()
	scroll.size_flags_vertical = Control.SIZE_EXPAND_FILL
	root.add_child(scroll)
	grid = GridContainer.new()
	grid.columns = 4
	grid.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	grid.add_theme_constant_override("h_separation", 12)
	grid.add_theme_constant_override("v_separation", 12)
	scroll.add_child(grid)
	var bottom_frame := UIFactory.panel("battle")
	root.add_child(bottom_frame)
	var bottom := HBoxContainer.new()
	bottom.alignment = BoxContainer.ALIGNMENT_END
	bottom_frame.add_child(bottom)
	bottom.add_child(UIFactory.button("← 换英雄", func(): _go("hero"), "ghost"))
	bottom.add_child(UIFactory.button("一键成军", _auto_pick, "secondary"))
	bottom.add_child(UIFactory.button("清空选择", _clear_picks, "ghost"))
	confirm_button = UIFactory.button("确认构筑 →", _open_confirmation)
	confirm_button.custom_minimum_size = Vector2(178, 50)
	bottom.add_child(confirm_button)
	confirm_dialog = ConfirmationDialog.new()
	confirm_dialog.title = "确认构筑"
	confirm_dialog.ok_button_text = "确认并开战"
	confirm_dialog.cancel_button_text = "返回调整"
	confirm_dialog.min_size = Vector2i(720, 560)
	confirm_dialog.confirmed.connect(_start_battle)
	add_child(confirm_dialog)
	_render()


func _render() -> void:
	UIFactory.clear(grid)
	var poet := String(GameDB.build.get("poet", ""))
	var picked := GameDB.picked_titles()
	var max_poems := int(GameDB.hero_stats().get("maxPoems", 4))
	var valid := picked.size() >= 2 and picked.size() <= max_poems
	status.text = "%s · 已选 %d / %d 首 · %d 张牌%s" % [
		poet, picked.size(), max_poems, picked.size() * 4,
		" · 可以确认" if valid else " · 至少选择 2 首"
	]
	var tag_counts: Dictionary = {}
	for poem in GameDB.poems_for(poet):
		if poem.get("title", "") in picked:
			for tag in poem.get("tags", []):
				tag_counts[tag] = int(tag_counts.get(tag, 0)) + 1
	var tag_parts := PackedStringArray()
	for tag in tag_counts:
		var count := int(tag_counts[tag])
		tag_parts.append("%s ×%d%s" % [tag, count, " 可共鸣" if count >= 2 else ""])
	var covered_topics := tag_counts.keys().filter(func(tag): return tag in GameDB.rule("topics", []))
	synergy.text = "雅题覆盖%d种 · 意境：%s" % [
		covered_topics.size(), "　".join(tag_parts) if not tag_parts.is_empty() else "尚未形成"
	]
	selection_summary.text = "英雄【%s】　%s" % [
		GameDB.current_hero().get("name", poet),
		" → ".join(picked.map(func(title): return "《%s》" % title))
		if not picked.is_empty() else "点击诗卡加入构筑"
	]
	confirm_button.disabled = not valid
	for poem in GameDB.poems_for(poet):
		var title := String(poem.get("title", ""))
		var selected_order := picked.find(title) + 1
		var locked := selected_order <= 0 and picked.size() >= max_poems
		var tile: PoemTile = POEM_TILE.instantiate()
		tile.setup(poet, poem, selected_order > 0, selected_order, locked)
		tile.poem_toggled.connect(_toggle_poem)
		grid.add_child(tile)


func _toggle_poem(title: String) -> void:
	var picked := GameDB.picked_titles()
	if title in picked:
		picked.erase(title)
		Sfx.unpick()
	else:
		if picked.size() >= int(GameDB.hero_stats().get("maxPoems", 4)):
			AppState.toast("当前形态最多携带%d首诗" % GameDB.hero_stats().get("maxPoems", 4))
			return
		picked.append(title)
		var poem := GameDB.poems_for(GameDB.build.get("poet", "")).filter(
			func(item): return item.get("title", "") == title
		)
		var first_color := "金"
		if not poem.is_empty() and not poem[0].get("lines", []).is_empty():
			first_color = poem[0]["lines"][0].get("color", "金")
		Sfx.pick(first_color)
	GameDB.set_picked(picked)
	_render()


func _auto_pick() -> void:
	var engine := BattleEngine.new()
	GameDB.set_picked(engine.auto_pick(
		GameDB.build.get("poet", ""),
		int(GameDB.hero_stats().get("maxPoems", 4)),
		GameDB.hero_stats()
	))
	Sfx.confirm()
	_render()


func _clear_picks() -> void:
	GameDB.set_picked([])
	Sfx.unpick()
	_render()


func _open_confirmation() -> void:
	if not GameDB.valid_build():
		AppState.toast("请至少选择 2 首，且不超过携诗上限")
		return
	var poet := String(GameDB.build.get("poet", ""))
	var picked := GameDB.picked_titles()
	var stats := GameDB.hero_stats()
	var tag_counts: Dictionary = {}
	for poem in GameDB.poems_for(poet):
		if poem.get("title", "") in picked:
			for tag in poem.get("tags", []):
				tag_counts[tag] = int(tag_counts.get(tag, 0)) + 1
	var resonance_tags := PackedStringArray()
	for tag in tag_counts:
		if int(tag_counts[tag]) >= 2:
			resonance_tags.append("%s ×%d" % [tag, tag_counts[tag]])
	var light_wind := clampi(4 - picked.size(), 0, int(GameDB.rule("windCap", 3)))
	confirm_dialog.dialog_text = (
		"诗人：%s\n人生形态：%s\n\n携带诗篇（%d 首 / %d 张牌）：\n%s\n\n"
		+ "起手 %d　每回合采思 %d　手牌上限 %d\n固定文心：%d　开局风骨：%d　开局雅兴：%d\n"
		+ "雅题覆盖：%s\n可形成共鸣：%s\n\n确认后立即进入六巡曲水对令。"
	) % [
		poet, GameDB.current_hero().get("name", ""),
		picked.size(), picked.size() * 4,
		"\n".join(picked.map(func(title): return "　• 《%s》" % title)),
		stats.get("initHand", 5), stats.get("drawPerTurn", 2), stats.get("handCap", 7),
		GameDB.rule("startMind", 12), light_wind, GameDB.rule("startElegance", 1),
		"、".join(tag_counts.keys()) if not tag_counts.is_empty() else "暂无",
		"、".join(resonance_tags) if not resonance_tags.is_empty() else "暂无（仍可使用整诗绝技）"
	]
	confirm_dialog.popup_centered()
	Sfx.ui()


func _start_battle() -> void:
	if not GameDB.valid_build():
		return
	Sfx.confirm()
	AppState.start_solo()


func _go(screen: String) -> void:
	get_tree().call_group("app_router", "show_screen", screen)
