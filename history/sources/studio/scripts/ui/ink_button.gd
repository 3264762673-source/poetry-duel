class_name InkButton
extends Button

@export_enum("gold", "secondary", "ghost", "danger", "nav", "jade") var variant := "gold":
	set(value):
		variant = value
		_apply_style()


func _ready() -> void:
	_apply_style()
	resized.connect(_update_pivot)
	pressed.connect(Sfx.ui)
	mouse_entered.connect(_hover_in)
	mouse_exited.connect(_hover_out)
	_update_pivot()


func _hover_in() -> void:
	var tween := create_tween()
	tween.tween_property(self, "scale", Vector2(1.035, 1.035), 0.12).set_trans(Tween.TRANS_QUAD)


func _hover_out() -> void:
	var tween := create_tween()
	tween.tween_property(self, "scale", Vector2.ONE, 0.12).set_trans(Tween.TRANS_QUAD)


func _update_pivot() -> void:
	pivot_offset = size * 0.5


func _apply_style() -> void:
	if not is_inside_tree():
		return
	var normal := StyleBoxFlat.new()
	var hover := StyleBoxFlat.new()
	var pressed := StyleBoxFlat.new()
	var disabled_style := StyleBoxFlat.new()
	var focus := StyleBoxFlat.new()
	for style in [normal, hover, pressed, disabled_style]:
		style.corner_radius_top_left = 8
		style.corner_radius_top_right = 8
		style.corner_radius_bottom_left = 10
		style.corner_radius_bottom_right = 10
		style.corner_detail = 6
		style.content_margin_left = 18
		style.content_margin_right = 18
		style.content_margin_top = 10
		style.content_margin_bottom = 12
		style.border_width_left = 2
		style.border_width_top = 2
		style.border_width_right = 2
		style.border_width_bottom = 4
	match variant:
		"secondary":
			normal.bg_color = Color("#172231")
			normal.border_color = Color("#8d7040")
			hover.bg_color = Color("#26364a")
			hover.border_color = Color("#f6ce7b")
			pressed.bg_color = Color("#0b111a")
			pressed.border_color = Color("#b38845")
			add_theme_color_override("font_color", Color("#f2d28b"))
		"ghost":
			normal.bg_color = Color(0.035, 0.05, 0.075, 0.78)
			normal.border_color = Color(0.47, 0.4, 0.29, 0.78)
			hover.bg_color = Color(0.18, 0.18, 0.16, 0.92)
			hover.border_color = Color(0.91, 0.72, 0.38, 0.9)
			pressed.bg_color = Color(0.025, 0.035, 0.05, 0.94)
			pressed.border_color = Color(0.62, 0.48, 0.27, 0.88)
			add_theme_color_override("font_color", Color("#d9d3c5"))
		"danger":
			normal.bg_color = Color("#66251f")
			normal.border_color = Color("#c65b4d")
			hover.bg_color = Color("#9d382e")
			hover.border_color = Color("#ffac91")
			pressed.bg_color = Color("#401714")
			pressed.border_color = Color("#8f3b33")
			add_theme_color_override("font_color", Color("#ffe9dd"))
		"nav":
			normal.bg_color = Color(0.035, 0.05, 0.075, 0.9)
			normal.border_color = Color(0.42, 0.34, 0.22, 0.86)
			hover.bg_color = Color("#252634")
			hover.border_color = Color("#ddb464")
			pressed.bg_color = Color("#0c111a")
			pressed.border_color = Color("#8b6b35")
			add_theme_color_override("font_color", Color("#d7d2c5"))
		"jade":
			normal.bg_color = Color("#174b3b")
			normal.border_color = Color("#5ebc8b")
			hover.bg_color = Color("#23735a")
			hover.border_color = Color("#a2edc5")
			pressed.bg_color = Color("#0d3026")
			pressed.border_color = Color("#3f8d6b")
			add_theme_color_override("font_color", Color("#e0ffed"))
		_:
			normal.bg_color = Color("#7b4e20")
			normal.border_color = Color("#e8b95f")
			hover.bg_color = Color("#a66c2c")
			hover.border_color = Color("#ffe3a0")
			pressed.bg_color = Color("#4b2e14")
			pressed.border_color = Color("#b67b35")
			add_theme_color_override("font_color", Color("#fff0c9"))
	for style in [normal, hover]:
		style.shadow_color = Color(0, 0, 0, 0.68)
		style.shadow_size = 10
		style.shadow_offset = Vector2(0, 5)
	hover.shadow_color = Color(0.95, 0.68, 0.25, 0.26)
	hover.shadow_size = 14
	pressed.border_width_top = 4
	pressed.border_width_bottom = 2
	disabled_style.bg_color = normal.bg_color.darkened(0.45)
	disabled_style.border_color = normal.border_color.darkened(0.45)
	disabled_style.shadow_size = 0
	focus = hover.duplicate()
	focus.border_color = Color("#fff0bd")
	focus.shadow_color = Color(1.0, 0.78, 0.36, 0.4)
	focus.shadow_size = 16
	add_theme_stylebox_override("normal", normal)
	add_theme_stylebox_override("hover", hover)
	add_theme_stylebox_override("pressed", pressed)
	add_theme_stylebox_override("disabled", disabled_style)
	add_theme_stylebox_override("focus", focus)
	add_theme_color_override("font_hover_color", Color("#fff4d4"))
	add_theme_color_override("font_pressed_color", Color("#e5c98d"))
	add_theme_color_override("font_disabled_color", Color("#77746c"))
	add_theme_font_size_override("font_size", 16 if variant != "nav" else 15)
