class_name CardView
extends Button

signal card_chosen(card_id: String)

enum ChainState {
	NORMAL,
	SELECTED,
	CAN_LINK,
	CAN_LINK_FRONT,
	CAN_LINK_BACK,
	CAN_LINK_BOTH,
	DIMMED
}

var card: Dictionary = {}
var selected := false
var chain_state := ChainState.NORMAL
var _pulse_tween: Tween
var _hovered := false
var compact_mode := false
var _base_tooltip := ""


func _ready() -> void:
	pressed.connect(func(): card_chosen.emit(card.get("id", "")))
	mouse_entered.connect(_hover_in)
	mouse_exited.connect(_hover_out)
	_refresh_style()
	_play_deal_in()


func setup(value: Dictionary, is_selected := false) -> void:
	card = value
	selected = is_selected
	if value.get("hidden", false):
		$Poem.text = "诗笺"
		$Verse.text = "暗置"
		$Meta.text = "？"
		$Art.texture = null
		disabled = true
	else:
		$Poem.text = "《%s》 · %d/%d" % [value.get("poem", ""), value.get("lineNo", 1), value.get("maxLine", 4)]
		$Verse.text = value.get("verse", "")
		$OwnColor.text = "%s%s" % [_glyph_for(value.get("color", "金")), value.get("color", "金")]
		$OwnColor.add_theme_color_override("font_color", _color_for(value.get("color", "金")))
		var effect := GameDB.fx_meta(value.get("type", ""))
		var accept: Array = value.get("accept", [])
		$Meta.text = "%s · %s%d · %s · 克%s" % [
			value.get("color", ""), effect.get("name", value.get("type", "")),
			int(value.get("value", 0)), "承" + "/".join(accept) if not accept.is_empty() else "止",
			GameDB.counter_hint(value.get("color", ""))
		]
		var line_no := int(value.get("lineNo", 1))
		var path := GameDB.verse_art_path(value.get("poet", ""), value.get("poem", ""), line_no)
		$Art.texture = _scroll_slice_texture(path, line_no) if ResourceLoader.exists(path) else _procedural_card_texture(value)
		_base_tooltip = "《%s》· 第%d句\n%s\n\n自身色：%s（可驳%s）\n可承色：%s\n句效：%s%d\n%s\n\n诗稿四个唯一诗句成章一次：%s%s" % [
			value.get("poem", ""), int(value.get("lineNo", 1)), value.get("verse", ""),
			value.get("color", ""), GameDB.counter_hint(value.get("color", "")), "/".join(accept) if not accept.is_empty() else "止",
			effect.get("name", value.get("type", "")), int(value.get("value", 0)), effect.get("desc", ""),
			value.get("fullName", "整诗爆发"),
			"\n共鸣：" + String(value.get("resonanceTag", "")) if not String(value.get("resonanceTag", "")).is_empty() else ""
		]
		tooltip_text = _base_tooltip
		disabled = false
	set_chain_state(ChainState.SELECTED if is_selected else ChainState.NORMAL)
	if is_inside_tree():
		_refresh_style()


func set_chain_state(value: ChainState, order := 0) -> void:
	chain_state = value
	selected = value == ChainState.SELECTED
	$ChainBadge.visible = selected and order > 0
	$ChainBadge.text = str(order)
	$LinkTip.visible = value in [
		ChainState.CAN_LINK,
		ChainState.CAN_LINK_FRONT,
		ChainState.CAN_LINK_BACK,
		ChainState.CAN_LINK_BOTH
	]
	match value:
		ChainState.CAN_LINK_FRONT:
			$LinkTip.text = "◂ 前接"
			tooltip_text = _base_tooltip + "\n\n连接引导：放到当前诗链最前方。"
		ChainState.CAN_LINK_BACK:
			$LinkTip.text = "后接 ▸"
			tooltip_text = _base_tooltip + "\n\n连接引导：接到当前诗链最后方。"
		ChainState.CAN_LINK_BOTH:
			$LinkTip.text = "◂ 双向 ▸"
			tooltip_text = _base_tooltip + "\n\n连接引导：可放在当前诗链前方或后方；点击默认后接。"
		ChainState.CAN_LINK:
			$LinkTip.text = "可出句"
			tooltip_text = _base_tooltip + "\n\n连接引导：当前可以选择。"
		_:
			tooltip_text = _base_tooltip
	if is_inside_tree():
		_refresh_style()


func set_compact_mode(enabled: bool) -> void:
	compact_mode = enabled
	if not enabled:
		return
	$Poem.position = Vector2(8, 7)
	$Poem.size = Vector2(131, 28)
	$Poem.add_theme_font_size_override("font_size", 13)
	$OwnColor.position = Vector2(8, 36)
	$OwnColor.size = Vector2(38, 27)
	$OwnColor.add_theme_font_size_override("font_size", 14)
	$Verse.position = Vector2(8, 132)
	$Verse.size = Vector2(131, 39)
	$Verse.add_theme_font_size_override("font_size", 11)
	$Meta.position = Vector2(8, 174)
	$Meta.size = Vector2(131, 23)
	$Meta.add_theme_font_size_override("font_size", 10)
	$Shade.offset_top = -76.0
	$ChainBadge.position = Vector2(113, 37)
	$ChainBadge.size = Vector2(28, 27)
	$LinkTip.position = Vector2(23, 38)
	$LinkTip.size = Vector2(96, 25)
	$LinkTip.add_theme_font_size_override("font_size", 11)


func _refresh_style() -> void:
	if _pulse_tween and _pulse_tween.is_valid():
		_pulse_tween.kill()
	modulate = Color(1, 1, 1, 1)
	var style := StyleBoxFlat.new()
	style.bg_color = Color("#080f19")
	var element_color := _color_for(card.get("color", "金"))
	var poem_tint := float(abs(hash(card.get("poem", ""))) % 17) / 100.0
	style.border_color = element_color.darkened(0.24 - poem_tint)
	style.border_width_left = 3
	style.border_width_top = 3
	style.border_width_right = 3
	style.border_width_bottom = 6
	style.set_corner_radius_all(13)
	style.corner_detail = 8
	style.shadow_color = Color(0, 0, 0, 0.72)
	style.shadow_size = 12
	style.shadow_offset = Vector2(0, 6)
	match chain_state:
		ChainState.SELECTED:
			style.border_color = Color("#ffe398")
			style.set_border_width_all(4)
			style.shadow_color = Color(1.0, 0.78, 0.28, 0.56)
			style.shadow_size = 18
			_start_pulse(Color(1.12, 1.07, 0.9, 1))
		ChainState.CAN_LINK:
			style.border_color = Color("#8be8b2")
			style.set_border_width_all(4)
			style.shadow_color = Color(0.36, 0.94, 0.63, 0.62)
			style.shadow_size = 20
			_start_pulse(Color(0.82, 1.15, 0.94, 1))
		ChainState.CAN_LINK_FRONT:
			style.border_color = Color("#72cef0")
			style.set_border_width_all(4)
			style.shadow_color = Color(0.28, 0.72, 1.0, 0.68)
			style.shadow_size = 20
			_start_pulse(Color(0.82, 1.06, 1.18, 1))
		ChainState.CAN_LINK_BACK:
			style.border_color = Color("#8be8b2")
			style.set_border_width_all(4)
			style.shadow_color = Color(0.36, 0.94, 0.63, 0.62)
			style.shadow_size = 20
			_start_pulse(Color(0.82, 1.15, 0.94, 1))
		ChainState.CAN_LINK_BOTH:
			style.border_color = Color("#f4d089")
			style.set_border_width_all(4)
			style.shadow_color = Color(1.0, 0.72, 0.24, 0.72)
			style.shadow_size = 22
			_start_pulse(Color(1.14, 1.06, 0.82, 1))
		ChainState.DIMMED:
			modulate = Color(0.48, 0.5, 0.55, 0.72)
	add_theme_stylebox_override("normal", style)
	var hover := style.duplicate()
	hover.border_color = Color("#f4d089")
	hover.shadow_color = Color(0.95, 0.75, 0.32, 0.44)
	hover.shadow_size = 18
	add_theme_stylebox_override("hover", hover)
	add_theme_stylebox_override("pressed", hover)
	add_theme_stylebox_override("focus", hover)
	_style_badges()


func _style_badges() -> void:
	var chain_style := StyleBoxFlat.new()
	chain_style.bg_color = Color("#e7bd69")
	chain_style.border_color = Color("#fff0bd")
	chain_style.set_border_width_all(2)
	chain_style.set_corner_radius_all(16)
	$ChainBadge.add_theme_stylebox_override("normal", chain_style)
	var link_style := StyleBoxFlat.new()
	var link_bg := Color("#3d9b68")
	var link_border := Color("#a2edc5")
	var link_text := Color("#0d2d1c")
	match chain_state:
		ChainState.CAN_LINK_FRONT:
			link_bg = Color("#3b8fae")
			link_border = Color("#b5edff")
			link_text = Color("#071d28")
		ChainState.CAN_LINK_BOTH:
			link_bg = Color("#c8993f")
			link_border = Color("#ffe7a5")
			link_text = Color("#2b1b04")
	link_style.bg_color = link_bg
	link_style.border_color = link_border
	link_style.set_border_width_all(2)
	link_style.set_corner_radius_all(12)
	$LinkTip.add_theme_stylebox_override("normal", link_style)
	$LinkTip.add_theme_color_override("font_color", link_text)


func _start_pulse(high_color: Color) -> void:
	_pulse_tween = create_tween().set_loops()
	_pulse_tween.tween_property(self, "modulate", high_color, 0.58).set_trans(Tween.TRANS_SINE)
	_pulse_tween.tween_property(self, "modulate", Color.WHITE, 0.58).set_trans(Tween.TRANS_SINE)


func _play_deal_in() -> void:
	pivot_offset = size * 0.5
	scale = Vector2(0.86, 0.86)
	modulate.a = 0.0
	rotation = deg_to_rad(-2.5)
	var tween := create_tween()
	tween.set_parallel(true)
	tween.tween_property(self, "scale", Vector2.ONE, 0.34).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	tween.tween_property(self, "modulate:a", 1.0, 0.26)
	tween.tween_property(self, "rotation", 0.0, 0.32)


func _hover_in() -> void:
	if chain_state == ChainState.DIMMED:
		modulate = Color(0.76, 0.78, 0.82, 0.9)
	_hovered = true
	pivot_offset = size * 0.5
	var tween := create_tween()
	tween.tween_property(self, "scale", Vector2(1.045, 1.045), 0.16).set_trans(Tween.TRANS_QUAD)


func _hover_out() -> void:
	_hovered = false
	var tween := create_tween()
	tween.tween_property(self, "scale", Vector2.ONE, 0.16).set_trans(Tween.TRANS_QUAD)
	if chain_state == ChainState.DIMMED:
		modulate = Color(0.48, 0.5, 0.55, 0.72)


func _color_for(color_name: String) -> Color:
	return {
		"金": Color("#f1d180"),
		"木": Color("#7ed39d"),
		"水": Color("#73bdf0"),
		"火": Color("#ef7566"),
		"土": Color("#c69a62")
	}.get(color_name, Color("#f1d180"))


func _glyph_for(color_name: String) -> String:
	return {
		"金": "◇",
		"木": "♧",
		"水": "≋",
		"火": "△",
		"土": "▰"
	}.get(color_name, "◆")


func _scroll_slice_texture(path: String, line_no: int) -> Texture2D:
	var source := load(path) as Texture2D
	if source == null or source.get_width() <= 0 or source.get_height() <= 0:
		return source
	var slice := AtlasTexture.new()
	slice.atlas = source
	var quarter := float(source.get_width()) / 4.0
	slice.region = Rect2(quarter * clampi(line_no - 1, 0, 3), 0.0, quarter, float(source.get_height()))
	slice.filter_clip = true
	return slice


func _procedural_card_texture(value: Dictionary) -> GradientTexture2D:
	var element := _color_for(value.get("color", "金"))
	var hue_shift := float(abs(hash(value.get("poem", ""))) % 19) / 100.0
	var poem_color := Color.from_hsv(fposmod(element.h + hue_shift, 1.0), 0.38, 0.72)
	var gradient := Gradient.new()
	gradient.offsets = PackedFloat32Array([0.0, 0.38, 0.72, 1.0])
	gradient.colors = PackedColorArray([
		poem_color.lightened(0.16),
		Color(poem_color.r * 0.48, poem_color.g * 0.48, poem_color.b * 0.48, 1.0),
		Color(0.035, 0.055, 0.075, 1.0),
		Color(0.012, 0.018, 0.028, 1.0)
	])
	var texture := GradientTexture2D.new()
	texture.gradient = gradient
	texture.width = 384
	texture.height = 512
	texture.fill = GradientTexture2D.FILL_RADIAL
	texture.fill_from = Vector2(0.28 + float(int(value.get("lineNo", 1)) - 1) * 0.12, 0.24)
	texture.fill_to = Vector2(0.9, 1.0)
	return texture
