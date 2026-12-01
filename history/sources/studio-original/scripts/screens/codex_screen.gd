extends Control

var selected_poet := ""
var body: HBoxContainer
var tab_buttons: Dictionary = {}


func _ready() -> void:
	selected_poet = GameDB.build.get("poet", GameDB.poets()[0] if not GameDB.poets().is_empty() else "")
	var root := VBoxContainer.new()
	root.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	root.add_theme_constant_override("separation", 10)
	add_child(root)
	root.add_child(UIFactory.screen_header("诗人图鉴 · 八家风骨", "八家诗门、三种人生、名篇卡池与5.10专属绝艺"))
	var tabs := HBoxContainer.new()
	tabs.alignment = BoxContainer.ALIGNMENT_CENTER
	root.add_child(tabs)
	for poet in GameDB.poets():
		var tab := UIFactory.button(poet, func(p = poet): _select(p), "jade" if poet == selected_poet else "nav")
		tab.custom_minimum_size.x = 138
		tabs.add_child(tab)
		tab_buttons[poet] = tab
	body = HBoxContainer.new()
	body.size_flags_vertical = Control.SIZE_EXPAND_FILL
	body.add_theme_constant_override("separation", 12)
	root.add_child(body)
	_render()


func _select(poet: String) -> void:
	selected_poet = poet
	_render()


func _render() -> void:
	UIFactory.clear(body)
	for poet in tab_buttons:
		tab_buttons[poet].variant = "jade" if poet == selected_poet else "nav"
	var portrait_panel := UIFactory.panel("portrait")
	portrait_panel.custom_minimum_size = Vector2(360, 0)
	body.add_child(portrait_panel)
	var portrait_box := VBoxContainer.new()
	portrait_panel.add_child(portrait_box)
	var portrait_path := GameDB.portrait_path(selected_poet)
	portrait_box.add_child(
		UIFactory.poet_sigil(selected_poet, GameDB.poet_data(selected_poet).get("identity", ""), Vector2(330, 510))
		if portrait_path.is_empty() else UIFactory.texture(portrait_path, Vector2(330, 510))
	)
	portrait_box.add_child(UIFactory.title(selected_poet, 34))
	var passive := GameDB.passive_for(selected_poet)
	portrait_box.add_child(UIFactory.label("绝艺 · %s\n%s" % [passive.get("name", ""), passive.get("desc", "")], 16, Color("#f4d089")))
	var info_panel := UIFactory.panel("raised")
	info_panel.custom_minimum_size = Vector2(390, 0)
	info_panel.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	body.add_child(info_panel)
	var info_scroll := ScrollContainer.new()
	info_panel.add_child(info_scroll)
	var info := VBoxContainer.new()
	info.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	info_scroll.add_child(info)
	info.add_child(UIFactory.title("诗门定位", 22))
	info.add_child(UIFactory.label(GameDB.poet_data(selected_poet).get("identity", ""), 15))
	info.add_child(UIFactory.separator())
	info.add_child(UIFactory.title("人生三形态", 22))
	for hero in GameDB.heroes_for(selected_poet):
		info.add_child(UIFactory.label("%s\n%s\n起手%d · 回抽%d · 携诗%d · 手牌%d" % [
			hero.get("name", ""), hero.get("flavor", ""),
			hero.get("base", {}).get("initHand", 5),
			hero.get("base", {}).get("drawPerTurn", 2),
			hero.get("base", {}).get("maxPoems", 4),
			hero.get("base", {}).get("handCap", 7)
		], 15, Color("#d8cdb7")))
		info.add_child(UIFactory.separator())
	var poem_panel := UIFactory.panel("battle")
	poem_panel.custom_minimum_size = Vector2(520, 0)
	poem_panel.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	body.add_child(poem_panel)
	var poem_scroll := ScrollContainer.new()
	poem_panel.add_child(poem_scroll)
	var poems := VBoxContainer.new()
	poems.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	poem_scroll.add_child(poems)
	poems.add_child(UIFactory.title("%d首名篇" % GameDB.poems_for(selected_poet).size(), 22))
	for poem in GameDB.poems_for(selected_poet):
		var full: Dictionary = poem.get("full", {})
		var ops := PackedStringArray()
		for op in full.get("ops", []):
			ops.append("%s%d" % [GameDB.fx_meta(op.get("type", "")).get("name", op.get("type", "")), op.get("value", 0)])
		var resonance := ""
		if not String(full.get("resonanceTag", "")).is_empty():
			resonance = "\n共鸣·%s" % full.get("resonanceTag", "")
		poems.add_child(UIFactory.label("《%s》  %s\n绝技「%s」：%s%s" % [
			poem.get("title", ""), " / ".join(poem.get("tags", [])),
			full.get("name", "整诗爆发"), "，".join(ops), resonance
		], 14, Color("#eee1c4")))
		poems.add_child(UIFactory.separator())
