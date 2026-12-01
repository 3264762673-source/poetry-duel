class_name UIFactory
extends RefCounted

const BUTTON_SCENE := preload("res://scenes/components/ink_button.tscn")
const GOLD := Color("#e7bd69")
const GOLD_BRIGHT := Color("#ffe0a0")
const INK := Color("#09101a")
const INK_SOFT := Color("#111b28")


static func button(text: String, callback: Callable, variant := "gold") -> InkButton:
	var result: InkButton = BUTTON_SCENE.instantiate()
	result.text = text
	result.variant = variant
	if callback.is_valid():
		result.pressed.connect(callback)
	return result


static func label(text: String, size := 16, color := Color("#f2e7cd")) -> Label:
	var result := Label.new()
	result.text = text
	result.add_theme_font_size_override("font_size", size)
	result.add_theme_color_override("font_color", color)
	result.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	return result


static func title(text: String, size := 28) -> Label:
	var result := label(text, size, Color("#f4d089"))
	result.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	result.add_theme_color_override("font_shadow_color", Color(0, 0, 0, 0.9))
	result.add_theme_constant_override("shadow_offset_x", 2)
	result.add_theme_constant_override("shadow_offset_y", 3)
	return result


static func frame_style(variant := "default") -> StyleBoxFlat:
	var style := StyleBoxFlat.new()
	style.bg_color = Color(0.025, 0.043, 0.068, 0.96)
	style.border_color = Color(0.84, 0.62, 0.28, 0.72)
	style.border_width_left = 2
	style.border_width_top = 2
	style.border_width_right = 2
	style.border_width_bottom = 4
	style.corner_radius_top_left = 14
	style.corner_radius_top_right = 14
	style.corner_radius_bottom_left = 14
	style.corner_radius_bottom_right = 14
	style.corner_detail = 7
	style.content_margin_left = 20
	style.content_margin_right = 20
	style.content_margin_top = 17
	style.content_margin_bottom = 19
	style.shadow_color = Color(0, 0, 0, 0.62)
	style.shadow_size = 18
	style.shadow_offset = Vector2(0, 7)
	match variant:
		"raised":
			style.bg_color = Color(0.052, 0.068, 0.096, 0.98)
			style.border_color = Color(0.96, 0.76, 0.4, 0.86)
			style.shadow_color = Color(0.72, 0.43, 0.12, 0.18)
			style.shadow_size = 24
		"portrait":
			style.bg_color = Color(0.035, 0.045, 0.065, 0.97)
			style.border_color = Color(0.78, 0.58, 0.3, 0.78)
			style.corner_radius_top_left = 8
			style.corner_radius_top_right = 8
			style.corner_radius_bottom_left = 12
			style.corner_radius_bottom_right = 12
			style.content_margin_left = 8
			style.content_margin_right = 8
			style.content_margin_top = 8
			style.content_margin_bottom = 10
		"battle":
			style.bg_color = Color(0.018, 0.03, 0.045, 0.94)
			style.border_color = Color(0.57, 0.43, 0.23, 0.82)
			style.border_width_bottom = 3
			style.shadow_size = 12
		"jade":
			style.bg_color = Color(0.025, 0.09, 0.075, 0.96)
			style.border_color = Color(0.38, 0.82, 0.62, 0.78)
		"crimson":
			style.bg_color = Color(0.12, 0.035, 0.035, 0.96)
			style.border_color = Color(0.88, 0.34, 0.27, 0.8)
	return style


static func panel(variant := "default") -> PanelContainer:
	var result := PanelContainer.new()
	result.add_theme_stylebox_override("panel", frame_style(variant))
	return result


static func separator() -> HSeparator:
	var result := HSeparator.new()
	result.modulate = Color(0.94, 0.72, 0.36, 0.58)
	result.custom_minimum_size.y = 8
	return result


static func screen_header(title_text: String, subtitle_text := "") -> PanelContainer:
	var panel_result := panel("raised")
	panel_result.custom_minimum_size.y = 72
	var row := HBoxContainer.new()
	row.add_theme_constant_override("separation", 18)
	panel_result.add_child(row)
	var crest := Label.new()
	crest.text = "◆"
	crest.custom_minimum_size.x = 36
	crest.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	crest.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	crest.add_theme_color_override("font_color", GOLD_BRIGHT)
	crest.add_theme_font_size_override("font_size", 22)
	row.add_child(crest)
	var texts := VBoxContainer.new()
	texts.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	texts.add_theme_constant_override("separation", 0)
	row.add_child(texts)
	var heading := title(title_text, 27)
	heading.horizontal_alignment = HORIZONTAL_ALIGNMENT_LEFT
	texts.add_child(heading)
	if not subtitle_text.is_empty():
		var sub := label(subtitle_text, 13, Color("#aeb9c8"))
		texts.add_child(sub)
	return panel_result


static func badge(text: String, color := Color("#e7bd69")) -> PanelContainer:
	var result := PanelContainer.new()
	var style := StyleBoxFlat.new()
	style.bg_color = Color(color.r * 0.16, color.g * 0.16, color.b * 0.16, 0.94)
	style.border_color = Color(color.r, color.g, color.b, 0.76)
	style.set_border_width_all(1)
	style.set_corner_radius_all(12)
	style.content_margin_left = 12
	style.content_margin_right = 12
	style.content_margin_top = 5
	style.content_margin_bottom = 5
	result.add_theme_stylebox_override("panel", style)
	var badge_label := label(text, 13, color)
	badge_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	result.add_child(badge_label)
	return result


static func style_input(control: Control) -> Control:
	var normal := StyleBoxFlat.new()
	normal.bg_color = Color(0.018, 0.03, 0.05, 0.96)
	normal.border_color = Color(0.52, 0.42, 0.27, 0.9)
	normal.border_width_left = 2
	normal.border_width_top = 2
	normal.border_width_right = 2
	normal.border_width_bottom = 3
	normal.set_corner_radius_all(8)
	normal.content_margin_left = 12
	normal.content_margin_right = 12
	normal.content_margin_top = 9
	normal.content_margin_bottom = 10
	var focus := normal.duplicate()
	focus.border_color = GOLD_BRIGHT
	focus.shadow_color = Color(0.9, 0.65, 0.25, 0.28)
	focus.shadow_size = 10
	control.add_theme_stylebox_override("normal", normal)
	control.add_theme_stylebox_override("focus", focus)
	control.add_theme_stylebox_override("read_only", normal)
	control.add_theme_color_override("font_color", Color("#f2e7cd"))
	control.add_theme_color_override("font_placeholder_color", Color("#7f8997"))
	control.add_theme_font_size_override("font_size", 15)
	return control


static func game_theme() -> Theme:
	var result := Theme.new()
	result.default_font_size = 15
	var button_normal := StyleBoxFlat.new()
	button_normal.bg_color = Color("#172231")
	button_normal.border_color = Color("#8d7040")
	button_normal.border_width_left = 2
	button_normal.border_width_top = 2
	button_normal.border_width_right = 2
	button_normal.border_width_bottom = 4
	button_normal.set_corner_radius_all(8)
	button_normal.content_margin_left = 16
	button_normal.content_margin_right = 16
	button_normal.content_margin_top = 9
	button_normal.content_margin_bottom = 11
	var button_hover := button_normal.duplicate()
	button_hover.bg_color = Color("#2a3a4f")
	button_hover.border_color = GOLD_BRIGHT
	button_hover.shadow_color = Color(0.92, 0.68, 0.28, 0.3)
	button_hover.shadow_size = 10
	var button_pressed := button_normal.duplicate()
	button_pressed.bg_color = Color("#0b111a")
	button_pressed.border_width_top = 4
	button_pressed.border_width_bottom = 2
	for state in ["normal", "disabled"]:
		result.set_stylebox(state, "Button", button_normal)
	result.set_stylebox("hover", "Button", button_hover)
	result.set_stylebox("pressed", "Button", button_pressed)
	result.set_stylebox("focus", "Button", button_hover)
	result.set_color("font_color", "Button", Color("#ead8b3"))
	result.set_color("font_hover_color", "Button", Color("#fff2ca"))
	result.set_color("font_pressed_color", "Button", Color("#d7bb81"))
	result.set_color("font_disabled_color", "Button", Color("#77746c"))
	result.set_font_size("font_size", "Button", 15)
	var input_normal := StyleBoxFlat.new()
	input_normal.bg_color = Color(0.016, 0.028, 0.046, 0.97)
	input_normal.border_color = Color(0.48, 0.39, 0.25, 0.92)
	input_normal.border_width_left = 2
	input_normal.border_width_top = 2
	input_normal.border_width_right = 2
	input_normal.border_width_bottom = 3
	input_normal.set_corner_radius_all(8)
	input_normal.content_margin_left = 12
	input_normal.content_margin_right = 12
	input_normal.content_margin_top = 8
	input_normal.content_margin_bottom = 10
	var input_focus := input_normal.duplicate()
	input_focus.border_color = GOLD_BRIGHT
	input_focus.shadow_color = Color(0.92, 0.67, 0.28, 0.28)
	input_focus.shadow_size = 10
	for type_name in ["LineEdit", "TextEdit"]:
		result.set_stylebox("normal", type_name, input_normal)
		result.set_stylebox("focus", type_name, input_focus)
		result.set_stylebox("read_only", type_name, input_normal)
		result.set_color("font_color", type_name, Color("#f2e7cd"))
		result.set_color("font_placeholder_color", type_name, Color("#778291"))
		result.set_color("caret_color", type_name, GOLD_BRIGHT)
		result.set_font_size("font_size", type_name, 15)
	var option_normal := input_normal.duplicate()
	option_normal.bg_color = Color("#132030")
	var option_hover := option_normal.duplicate()
	option_hover.bg_color = Color("#26364a")
	option_hover.border_color = GOLD_BRIGHT
	for type_name in ["OptionButton", "SpinBox"]:
		result.set_stylebox("normal", type_name, option_normal)
		result.set_stylebox("hover", type_name, option_hover)
		result.set_stylebox("pressed", type_name, input_focus)
		result.set_stylebox("focus", type_name, input_focus)
		result.set_color("font_color", type_name, Color("#edd9ac"))
		result.set_color("font_hover_color", type_name, Color("#fff1c8"))
		result.set_font_size("font_size", type_name, 15)
	var scroll_bg := StyleBoxFlat.new()
	scroll_bg.bg_color = Color(0.015, 0.025, 0.04, 0.55)
	scroll_bg.set_corner_radius_all(5)
	var scroll_grab := StyleBoxFlat.new()
	scroll_grab.bg_color = Color("#6f5833")
	scroll_grab.border_color = Color("#c59b51")
	scroll_grab.set_border_width_all(1)
	scroll_grab.set_corner_radius_all(5)
	for type_name in ["VScrollBar", "HScrollBar"]:
		result.set_stylebox("scroll", type_name, scroll_bg)
		result.set_stylebox("grabber", type_name, scroll_grab)
		result.set_stylebox("grabber_highlight", type_name, scroll_grab)
	var tooltip_style := frame_style("raised")
	tooltip_style.bg_color = Color(0.012, 0.022, 0.038, 0.99)
	tooltip_style.border_color = GOLD_BRIGHT
	tooltip_style.content_margin_left = 16
	tooltip_style.content_margin_right = 16
	tooltip_style.content_margin_top = 12
	tooltip_style.content_margin_bottom = 14
	result.set_stylebox("panel", "TooltipPanel", tooltip_style)
	result.set_color("font_color", "TooltipLabel", Color("#f3e7ce"))
	result.set_font_size("font_size", "TooltipLabel", 14)
	return result


static func texture(path: String, min_size := Vector2(220, 300)) -> TextureRect:
	var result := TextureRect.new()
	result.custom_minimum_size = min_size
	result.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	result.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_COVERED
	if ResourceLoader.exists(path):
		result.texture = load(path)
	return result


static func poet_sigil(poet: String, identity: String, min_size := Vector2(220, 300)) -> PanelContainer:
	var result := PanelContainer.new()
	result.custom_minimum_size = min_size
	var style := frame_style("portrait")
	var hue := float(abs(hash(poet)) % 1000) / 1000.0
	var accent := Color.from_hsv(hue, 0.34, 0.82)
	style.bg_color = Color(accent.r * 0.11, accent.g * 0.11, accent.b * 0.11, 0.98)
	style.border_color = Color(accent.r, accent.g, accent.b, 0.88)
	style.shadow_color = Color(accent.r, accent.g, accent.b, 0.24)
	result.add_theme_stylebox_override("panel", style)
	var box := VBoxContainer.new()
	box.alignment = BoxContainer.ALIGNMENT_CENTER
	result.add_child(box)
	var seal := title(poet.left(1), 58)
	seal.add_theme_color_override("font_color", accent.lightened(0.22))
	box.add_child(seal)
	var name := title(poet, 24)
	box.add_child(name)
	var hint := label(identity.left(28), 11, Color("#c9c2b4"))
	hint.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	hint.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	box.add_child(hint)
	return result


static func clear(node: Node) -> void:
	for child in node.get_children():
		child.queue_free()
