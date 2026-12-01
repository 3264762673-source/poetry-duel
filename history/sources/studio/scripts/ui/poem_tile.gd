class_name PoemTile
extends Button

signal poem_toggled(title: String)

var poet := ""
var poem: Dictionary = {}
var selected := false
var locked := false
var order := 0


func _ready() -> void:
	pressed.connect(func(): poem_toggled.emit(poem.get("title", "")))
	mouse_entered.connect(_hover_in)
	mouse_exited.connect(_hover_out)
	_apply_style()
	_play_entry()


func setup(poet_name: String, value: Dictionary, is_selected: bool, selected_order := 0, is_locked := false) -> void:
	poet = poet_name
	poem = value
	selected = is_selected
	order = selected_order
	locked = is_locked
	$Title.text = value.get("title", "")
	$Meta.text = "%s · %s" % [
		"/".join(value.get("tags", [])),
		value.get("full", {}).get("name", "整诗爆发")
	]
	var path := GameDB.poem_art_path(poet, value.get("title", ""))
	$Art.texture = load(path) if ResourceLoader.exists(path) else null
	var lines: Array = value.get("lines", [])
	var line_text := PackedStringArray()
	for index in lines.size():
		var line: Dictionary = lines[index]
		var accepts: Array = []
		if index < lines.size() - 1:
			accepts.append(lines[index + 1].get("color", "金"))
		for extra in line.get("extraAccept", []):
			if extra not in accepts:
				accepts.append(extra)
		var effect := GameDB.fx_meta(line.get("type", ""))
		line_text.append("%s〔承%s／克%s〕· %s · %s%d" % [
			line.get("color", ""), "/".join(accepts) if not accepts.is_empty() else "止",
			GameDB.counter_hint(line.get("color", "")), line.get("verse", ""),
			effect.get("name", line.get("type", "")), int(line.get("value", 0))
		])
	$Lines.text = "\n".join(line_text)
	$PickMark.visible = selected
	$PickMark.text = str(order)
	$Lock.visible = locked
	disabled = locked
	tooltip_text = "《%s》\n意境：%s\n整诗绝技：%s\n%s%s" % [
		value.get("title", ""), " / ".join(value.get("tags", [])),
		value.get("full", {}).get("name", "整诗爆发"),
		"\n".join(line_text),
		"\n共鸣：" + String(value.get("full", {}).get("resonanceTag", ""))
		if not String(value.get("full", {}).get("resonanceTag", "")).is_empty() else ""
	]
	if is_inside_tree():
		_apply_style()


func _apply_style() -> void:
	var style := StyleBoxFlat.new()
	var hue := float(abs(hash(poet + String(poem.get("title", "")))) % 1000) / 1000.0
	var poem_color := Color.from_hsv(hue, 0.28, 0.42)
	style.bg_color = Color(poem_color.r * 0.23, poem_color.g * 0.23, poem_color.b * 0.23, 1.0)
	style.border_color = Color("#7b6540") if not selected else Color("#7effa7")
	style.border_width_left = 3 if not selected else 4
	style.border_width_top = 3 if not selected else 4
	style.border_width_right = 3 if not selected else 4
	style.border_width_bottom = 6 if not selected else 5
	style.set_corner_radius_all(14)
	style.corner_detail = 8
	style.shadow_color = Color(0, 0, 0, 0.68)
	style.shadow_size = 12
	style.shadow_offset = Vector2(0, 6)
	if selected:
		style.shadow_color = Color(0.3, 1.0, 0.55, 0.38)
		style.shadow_size = 12
	if locked:
		modulate = Color(0.42, 0.44, 0.48, 0.72)
	else:
		modulate = Color.WHITE
	add_theme_stylebox_override("normal", style)
	var hover := style.duplicate()
	hover.border_color = Color("#f4d089")
	hover.shadow_color = Color(0.95, 0.75, 0.32, 0.36)
	hover.shadow_size = 12
	add_theme_stylebox_override("hover", hover)
	add_theme_stylebox_override("pressed", hover)
	add_theme_stylebox_override("focus", hover)
	var pick_style := StyleBoxFlat.new()
	pick_style.bg_color = Color("#69d493")
	pick_style.border_color = Color("#d8ffe6")
	pick_style.set_border_width_all(2)
	pick_style.set_corner_radius_all(18)
	$PickMark.add_theme_stylebox_override("normal", pick_style)
	var lock_style := StyleBoxFlat.new()
	lock_style.bg_color = Color(0.05, 0.06, 0.08, 0.92)
	lock_style.border_color = Color(0.55, 0.5, 0.42, 0.82)
	lock_style.set_border_width_all(1)
	lock_style.set_corner_radius_all(10)
	$Lock.add_theme_stylebox_override("normal", lock_style)


func _play_entry() -> void:
	pivot_offset = size * 0.5
	scale = Vector2(0.94, 0.94)
	modulate.a = 0.0
	var tween := create_tween()
	tween.set_parallel(true)
	tween.tween_property(self, "scale", Vector2.ONE, 0.28).set_trans(Tween.TRANS_BACK)
	tween.tween_property(self, "modulate:a", 0.72 if locked else 1.0, 0.24)


func _hover_in() -> void:
	if locked:
		return
	pivot_offset = size * 0.5
	var tween := create_tween()
	tween.tween_property(self, "scale", Vector2(1.025, 1.025), 0.15)


func _hover_out() -> void:
	var tween := create_tween()
	tween.tween_property(self, "scale", Vector2.ONE, 0.15)
