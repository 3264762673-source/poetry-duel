extends Control


func _ready() -> void:
	var scroll := ScrollContainer.new()
	scroll.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	add_child(scroll)
	var center := CenterContainer.new()
	center.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	center.size_flags_vertical = Control.SIZE_EXPAND_FILL
	scroll.add_child(center)
	var root := VBoxContainer.new()
	root.custom_minimum_size = Vector2(1320, 760)
	root.alignment = BoxContainer.ALIGNMENT_CENTER
	root.add_theme_constant_override("separation", 14)
	center.add_child(root)
	var season := UIFactory.badge("◆  天 地 为 席 · 诗 句 为 兵  ◆", Color("#e7bd69"))
	season.custom_minimum_size = Vector2(420, 34)
	root.add_child(season)
	var title := UIFactory.title("诗 战", 74)
	title.add_theme_color_override("font_shadow_color", Color(0, 0, 0, 0.85))
	title.add_theme_constant_override("shadow_offset_x", 4)
	title.add_theme_constant_override("shadow_offset_y", 6)
	root.add_child(title)
	var subtitle := UIFactory.title("5.10 · 曲 水 对 令 · 原 生 Godot 版", 22)
	subtitle.add_theme_color_override("font_color", Color("#d4c6aa"))
	root.add_child(subtitle)
	var poets := HBoxContainer.new()
	poets.alignment = BoxContainer.ALIGNMENT_CENTER
	poets.add_theme_constant_override("separation", 10)
	var poet_tray := UIFactory.panel("battle")
	poet_tray.add_child(poets)
	root.add_child(poet_tray)
	for poet in GameDB.poets():
		var frame := UIFactory.panel("portrait")
		frame.custom_minimum_size = Vector2(142, 244)
		var box := VBoxContainer.new()
		box.custom_minimum_size = Vector2(126, 226)
		box.add_theme_constant_override("separation", 7)
		frame.add_child(box)
		var portrait_path := GameDB.portrait_path(poet)
		if portrait_path.is_empty():
			var fallback := UIFactory.poet_sigil(poet, GameDB.poet_data(poet).get("identity", ""), Vector2(126, 180))
			box.add_child(fallback)
		else:
			box.add_child(UIFactory.texture(portrait_path, Vector2(126, 180)))
		var choose := UIFactory.button(poet, func(p = poet): _choose_poet(p), "secondary")
		choose.custom_minimum_size = Vector2(126, 44)
		box.add_child(choose)
		poets.add_child(frame)
	var actions := HBoxContainer.new()
	actions.alignment = BoxContainer.ALIGNMENT_CENTER
	actions.add_theme_constant_override("separation", 12)
	root.add_child(actions)
	for action in [
		UIFactory.button("单机对战", func(): _go("hero")),
		UIFactory.button("联机对战", func(): _go("online"), "jade"),
		UIFactory.button("上手教学", func(): _go("guide"), "secondary"),
		UIFactory.button("诗人图鉴", func(): _go("codex"), "ghost")
	]:
		action.custom_minimum_size = Vector2(154, 50)
		actions.add_child(action)
	var poem_count := 0
	var hero_count := 0
	for poet in GameDB.poets():
		poem_count += GameDB.poems_for(poet).size()
		hero_count += GameDB.heroes_for(poet).size()
	var scale_label := UIFactory.label(
		"%d 位诗人 · %d 种人生形态 · %d 首名篇 · %d 张诗句卡 · 承 / 和 / 驳 · 三句引章 · 落笔成章" % [
			GameDB.poets().size(), hero_count, poem_count, poem_count * 4
		],
		15, Color("#d8cdb7")
	)
	scale_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	root.add_child(scale_label)


func _choose_poet(poet: String) -> void:
	GameDB.select_poet(poet)
	_go("hero")


func _go(screen: String) -> void:
	get_tree().call_group("app_router", "show_screen", screen)
