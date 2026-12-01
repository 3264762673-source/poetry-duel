extends Control

var body: HBoxContainer


func _ready() -> void:
	var root := VBoxContainer.new()
	root.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	root.add_theme_constant_override("separation", 12)
	add_child(root)
	root.add_child(UIFactory.screen_header("选将 · 诗人三生", "第一幕　择诗门、定人生、分配三点天赋"))
	body = HBoxContainer.new()
	body.size_flags_vertical = Control.SIZE_EXPAND_FILL
	body.add_theme_constant_override("separation", 12)
	root.add_child(body)
	var bottom_frame := UIFactory.panel("battle")
	root.add_child(bottom_frame)
	var bottom := HBoxContainer.new()
	bottom.alignment = BoxContainer.ALIGNMENT_END
	bottom_frame.add_child(bottom)
	bottom.add_child(UIFactory.button("返回首页", func(): _go("home"), "ghost"))
	var next_button := UIFactory.button("下一步 · 藏诗阁 →", func(): _go("deck"))
	next_button.custom_minimum_size.x = 190
	bottom.add_child(next_button)
	_render()


func _render() -> void:
	UIFactory.clear(body)
	var poet_panel := UIFactory.panel("battle")
	poet_panel.custom_minimum_size = Vector2(230, 0)
	body.add_child(poet_panel)
	var poet_box := VBoxContainer.new()
	poet_box.add_theme_constant_override("separation", 8)
	poet_panel.add_child(poet_box)
	poet_box.add_child(UIFactory.title("八家诗门", 21))
	for poet in GameDB.poets():
		var button := UIFactory.button(
			("◆ " if poet == GameDB.build.get("poet", "") else "") + poet,
			func(p = poet): _select_poet(p),
			"jade" if poet == GameDB.build.get("poet", "") else "ghost"
		)
		poet_box.add_child(button)
	var poet := String(GameDB.build.get("poet", ""))
	var hero_panel := UIFactory.panel("raised")
	hero_panel.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	body.add_child(hero_panel)
	var hero_box := VBoxContainer.new()
	hero_box.add_theme_constant_override("separation", 10)
	hero_panel.add_child(hero_box)
	var head := HBoxContainer.new()
	hero_box.add_child(head)
	var portrait_path := GameDB.portrait_path(poet)
	head.add_child(
		UIFactory.poet_sigil(poet, GameDB.poet_data(poet).get("identity", ""), Vector2(190, 265))
		if portrait_path.is_empty() else UIFactory.texture(portrait_path, Vector2(190, 265))
	)
	var identity_box := VBoxContainer.new()
	identity_box.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	head.add_child(identity_box)
	identity_box.add_child(UIFactory.title(poet, 32))
	identity_box.add_child(UIFactory.label(GameDB.poet_data(poet).get("identity", ""), 14, Color("#d8cdb7")))
	var passive := GameDB.passive_for(poet)
	identity_box.add_child(UIFactory.label(
		"绝艺 · %s\n%s" % [passive.get("name", ""), passive.get("desc", "")],
		16, Color("#f4d089")
	))
	hero_box.add_child(UIFactory.separator())
	for hero in GameDB.heroes_for(poet):
		var is_selected: bool = hero.get("id", "") == GameDB.build.get("hero_id", "")
		var text := "%s%s\n%s\n起手%d · 回抽%d · 携诗%d · 手牌%d" % [
			"◆ " if is_selected else "", hero.get("name", ""),
			hero.get("flavor", ""),
			hero.get("base", {}).get("initHand", 5), hero.get("base", {}).get("drawPerTurn", 2),
			hero.get("base", {}).get("maxPoems", 4), hero.get("base", {}).get("handCap", 7)
		]
		var button := UIFactory.button(text, func(id = hero.get("id", "")): _select_hero(id), "jade" if is_selected else "ghost")
		button.custom_minimum_size.y = 82
		button.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		hero_box.add_child(button)
	var stat_panel := UIFactory.panel("battle")
	stat_panel.custom_minimum_size = Vector2(390, 0)
	body.add_child(stat_panel)
	var stats_box := VBoxContainer.new()
	stats_box.add_theme_constant_override("separation", 12)
	stat_panel.add_child(stats_box)
	stats_box.add_child(UIFactory.title("三点加点", 21))
	stats_box.add_child(UIFactory.label("剩余点数：%d / 3" % (3 - GameDB.points_used()), 18, Color("#f4d089")))
	var stats := GameDB.hero_stats()
	for meta in GameDB.source_data.get("statMeta", []):
		var row := HBoxContainer.new()
		var label := UIFactory.label("%s\n%s" % [meta.get("label", ""), meta.get("desc", "")], 14)
		label.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		label.custom_minimum_size.x = 170
		row.add_child(label)
		var minus := UIFactory.button("−", func(k = meta.get("key", "")): _adjust(k, -1), "ghost")
		minus.custom_minimum_size = Vector2(44, 44)
		row.add_child(minus)
		var value := UIFactory.label(str(stats.get(meta.get("key", ""), 0)), 22, Color("#f4d089"))
		value.custom_minimum_size.x = 30
		value.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		row.add_child(value)
		var plus := UIFactory.button("＋", func(k = meta.get("key", "")): _adjust(k, 1), "secondary")
		plus.custom_minimum_size = Vector2(44, 44)
		row.add_child(plus)
		stats_box.add_child(row)
	var light_wind := clampi(4 - int(stats.get("maxPoems", 4)), 0, int(GameDB.rule("windCap", 3)))
	stats_box.add_child(UIFactory.separator())
	stats_box.add_child(UIFactory.label(
		"轻装风骨：若实际携诗少于4首，每少1首开局获得1风骨（上限%d）。\n当前形态最多携诗%d首；按上限预览为%d风骨，实际值按藏诗阁选择结算。" % [
			GameDB.rule("windCap", 3), stats.get("maxPoems", 4), light_wind
		],
		14, Color("#a8cdff")
	))


func _select_poet(poet: String) -> void:
	GameDB.select_poet(poet)
	_render()


func _select_hero(hero_id: String) -> void:
	GameDB.select_hero(hero_id)
	_render()


func _adjust(stat: String, delta: int) -> void:
	if not GameDB.adjust_alloc(stat, delta):
		AppState.toast("该属性已到边界，或三点已经用完")
	_render()


func _go(screen: String) -> void:
	get_tree().call_group("app_router", "show_screen", screen)
