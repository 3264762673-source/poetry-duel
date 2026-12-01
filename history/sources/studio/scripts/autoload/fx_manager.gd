extends CanvasLayer

var _root: Control
var _cinematic: PanelContainer
var _cine_title: Label
var _cine_poem: Label
var _cine_skill: Label


func _ready() -> void:
	layer = 100
	_root = Control.new()
	_root.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_root.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(_root)
	_build_cinematic()


func page_wipe() -> void:
	var wipe := ColorRect.new()
	wipe.color = Color(0.015, 0.02, 0.028, 0.0)
	wipe.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	wipe.mouse_filter = Control.MOUSE_FILTER_IGNORE
	wipe.pivot_offset = get_viewport().get_visible_rect().size * 0.5
	wipe.scale = Vector2(0.08, 0.08)
	_root.add_child(wipe)
	var tween := create_tween()
	tween.set_parallel(true)
	tween.tween_property(wipe, "scale", Vector2(2.4, 2.4), 0.62).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_IN_OUT)
	tween.tween_property(wipe, "color:a", 0.82, 0.26)
	tween.chain().tween_property(wipe, "color:a", 0.0, 0.34)
	tween.chain().tween_callback(wipe.queue_free)


func flash(color := Color(0.76, 0.2, 0.14, 0.34), duration := 0.48) -> void:
	var rect := ColorRect.new()
	rect.color = Color(color.r, color.g, color.b, 0.0)
	rect.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	rect.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_root.add_child(rect)
	var tween := create_tween()
	tween.tween_property(rect, "color:a", color.a, duration * 0.28)
	tween.tween_property(rect, "color:a", 0.0, duration * 0.72)
	tween.tween_callback(rect.queue_free)


func floating_text(anchor: Control, text: String, color: Color, big := false) -> void:
	if not is_instance_valid(anchor):
		return
	var label := Label.new()
	label.text = text
	label.add_theme_color_override("font_color", color)
	label.add_theme_color_override("font_shadow_color", Color(0, 0, 0, 0.85))
	label.add_theme_constant_override("shadow_offset_x", 2)
	label.add_theme_constant_override("shadow_offset_y", 3)
	label.add_theme_font_size_override("font_size", 30 if big else 22)
	label.position = anchor.get_global_rect().get_center() - Vector2(70, 12)
	label.size = Vector2(140, 44)
	label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	label.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_root.add_child(label)
	label.scale = Vector2(0.55, 0.55)
	label.pivot_offset = label.size * 0.5
	var tween := create_tween()
	tween.set_parallel(true)
	tween.tween_property(label, "position:y", label.position.y - 92.0, 1.05).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_OUT)
	tween.tween_property(label, "scale", Vector2.ONE * (1.18 if big else 1.0), 0.22).set_trans(Tween.TRANS_BACK)
	tween.tween_property(label, "modulate:a", 0.0, 1.05).set_delay(0.38)
	tween.chain().tween_callback(label.queue_free)


func hit(anchor: Control, amount: int, big := false) -> void:
	if not is_instance_valid(anchor):
		return
	flash()
	floating_text(anchor, "−%d" % amount, Color("#ff8c78"), big)
	_shake(anchor)
	_slash(anchor, big)
	Sfx.hit()


func shield(anchor: Control, amount: int) -> void:
	floating_text(anchor, "⛨ +%d" % amount, Color("#a8cdff"))
	_ring(anchor, Color("#86c1ff"))
	_glyph(anchor, "⛨", Color("#86c1ff"), 54)
	Sfx.armor()


func draw_cards(anchor: Control, amount: int) -> void:
	floating_text(anchor, "抽牌 +%d" % amount, Color("#ffd873"))
	_ghost_cards(anchor, mini(amount, 4))
	Sfx.draw()


func mend(anchor: Control, amount: int) -> void:
	floating_text(anchor, "文心 +%d" % amount, Color("#8fe3b0"))
	_glyph(anchor, "心", Color("#8fe3b0"), 42)
	Sfx.mend()


func seek(anchor: Control, amount: int) -> void:
	floating_text(anchor, "寻句 +%d" % amount, Color("#c9a6ff"))
	_sweep(anchor)
	Sfx.seek()


func pierce(anchor: Control, amount: int) -> void:
	floating_text(anchor, "⚡ 文心 −%d" % amount, Color("#ffb066"), true)
	_glyph(anchor, "⚡", Color("#ffd873"), 58)
	_shake(anchor)
	Sfx.hit()


func shred(anchor: Control, amount: int) -> void:
	floating_text(anchor, "破风骨 −%d" % amount, Color("#9fc8e8"))
	_glyph(anchor, "⛏", Color("#9fc8e8"), 50)
	Sfx.hit()


func chain_banner(anchor: Control, length: int) -> void:
	_banner(anchor, "连携 ×%d" % length, Color("#ffd873"), Color("#3b2608"))
	_speed_lines(anchor)


func passive_banner(anchor: Control, name: String) -> void:
	_banner(anchor, "✦ %s" % name, Color("#ffdf9c"), Color("#651d14"))


func relation_banner(anchor: Control, text: String, color: Color) -> void:
	_banner(anchor, text, color, Color(color.r * 0.14, color.g * 0.14, color.b * 0.14))
	flash(Color(color.r, color.g, color.b, 0.12), 0.55)
	if text.begins_with("和"):
		Sfx.harmony()
	elif text.begins_with("驳"):
		Sfx.refute()
	elif text.begins_with("换韵"):
		Sfx.exchange()
	else:
		Sfx.topic()


func full_poem(poem: String, skill: String, actor: String) -> void:
	_cine_title.text = "整 诗 爆 发"
	_cine_poem.text = "《%s》" % poem
	_cine_skill.text = "%s\n%s" % [skill, actor]
	_cinematic.visible = true
	_cinematic.modulate.a = 0.0
	_cinematic.scale = Vector2(1.12, 1.12)
	_cinematic.pivot_offset = get_viewport().get_visible_rect().size * 0.5
	var tween := create_tween()
	tween.set_parallel(true)
	tween.tween_property(_cinematic, "modulate:a", 1.0, 0.22)
	tween.tween_property(_cinematic, "scale", Vector2.ONE, 0.72).set_trans(Tween.TRANS_QUAD)
	tween.chain().tween_interval(0.62)
	tween.chain().tween_property(_cinematic, "modulate:a", 0.0, 0.38)
	tween.chain().tween_callback(func(): _cinematic.visible = false)
	Sfx.burst()


func resonance(anchor: Control, tag: String) -> void:
	_banner(anchor, "✦ 意境共鸣 · %s" % tag, Color("#9fe0b0"), Color("#123b2a"))
	flash(Color(0.25, 0.75, 0.5, 0.18), 0.9)
	Sfx.resonance()


func outcome(text: String, won: bool) -> void:
	var center := Control.new()
	center.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	center.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_root.add_child(center)
	var label := Label.new()
	label.text = text
	label.add_theme_color_override("font_color", Color("#f4d089") if won else Color("#c6cbd7"))
	label.add_theme_color_override("font_shadow_color", Color(0, 0, 0, 0.9))
	label.add_theme_font_size_override("font_size", 54)
	label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	label.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	label.set_anchors_and_offsets_preset(Control.PRESET_CENTER)
	label.position = Vector2(-330, -60)
	label.size = Vector2(660, 120)
	center.add_child(label)
	label.scale = Vector2(1.8, 1.8)
	label.pivot_offset = label.size * 0.5
	var tween := create_tween()
	tween.set_parallel(true)
	tween.tween_property(label, "scale", Vector2.ONE, 0.5).set_trans(Tween.TRANS_BACK)
	tween.tween_property(label, "modulate:a", 0.0, 1.8).set_delay(1.15)
	tween.chain().tween_callback(center.queue_free)
	if won:
		Sfx.win()
	else:
		Sfx.lose()


func _banner(anchor: Control, text: String, color: Color, background: Color) -> void:
	if not is_instance_valid(anchor):
		return
	var panel := PanelContainer.new()
	var style := StyleBoxFlat.new()
	style.bg_color = Color(background.r, background.g, background.b, 0.94)
	style.border_color = color
	style.set_border_width_all(1)
	style.set_corner_radius_all(18)
	style.content_margin_left = 18
	style.content_margin_right = 18
	style.content_margin_top = 7
	style.content_margin_bottom = 7
	style.shadow_color = Color(color.r, color.g, color.b, 0.35)
	style.shadow_size = 14
	panel.add_theme_stylebox_override("panel", style)
	var label := Label.new()
	label.text = text
	label.add_theme_color_override("font_color", color)
	label.add_theme_font_size_override("font_size", 19)
	panel.add_child(label)
	_root.add_child(panel)
	panel.reset_size()
	panel.position = anchor.get_global_rect().get_center() - Vector2(panel.size.x * 0.5, 58)
	panel.scale = Vector2(0.55, 0.55)
	panel.pivot_offset = panel.size * 0.5
	var tween := create_tween()
	tween.set_parallel(true)
	tween.tween_property(panel, "position:y", panel.position.y - 54.0, 0.92).set_trans(Tween.TRANS_QUAD)
	tween.tween_property(panel, "scale", Vector2.ONE, 0.22).set_trans(Tween.TRANS_BACK)
	tween.tween_property(panel, "modulate:a", 0.0, 0.92).set_delay(0.55)
	tween.chain().tween_callback(panel.queue_free)


func _shake(anchor: Control) -> void:
	var origin := anchor.position
	var tween := create_tween()
	for offset in [Vector2(-9, 0), Vector2(8, 0), Vector2(-5, 0), Vector2(3, 0), Vector2.ZERO]:
		tween.tween_property(anchor, "position", origin + offset, 0.065)


func _slash(anchor: Control, big: bool) -> void:
	var line := ColorRect.new()
	line.color = Color("#ffd6a1")
	line.size = Vector2(230 if big else 160, 7 if big else 4)
	line.position = anchor.get_global_rect().get_center() - line.size * 0.5
	line.rotation = deg_to_rad(-42.0)
	line.pivot_offset = line.size * 0.5
	line.scale.x = 0.08
	line.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_root.add_child(line)
	var tween := create_tween()
	tween.set_parallel(true)
	tween.tween_property(line, "scale:x", 1.15, 0.34).set_trans(Tween.TRANS_QUAD)
	tween.tween_property(line, "modulate:a", 0.0, 0.44).set_delay(0.13)
	tween.chain().tween_callback(line.queue_free)


func _glyph(anchor: Control, glyph: String, color: Color, size: int) -> void:
	if not is_instance_valid(anchor):
		return
	var label := Label.new()
	label.text = glyph
	label.add_theme_color_override("font_color", color)
	label.add_theme_font_size_override("font_size", size)
	label.position = anchor.get_global_rect().get_center() - Vector2(40, 40)
	label.size = Vector2(80, 80)
	label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	label.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	label.scale = Vector2(0.25, 0.25)
	label.pivot_offset = label.size * 0.5
	_root.add_child(label)
	var tween := create_tween()
	tween.set_parallel(true)
	tween.tween_property(label, "scale", Vector2(1.25, 1.25), 0.24).set_trans(Tween.TRANS_BACK)
	tween.tween_property(label, "modulate:a", 0.0, 0.72).set_delay(0.34)
	tween.chain().tween_callback(label.queue_free)


func _ring(anchor: Control, color: Color) -> void:
	if not is_instance_valid(anchor):
		return
	var ring := Panel.new()
	var diameter := maxf(92.0, anchor.size.y * 2.0)
	ring.size = Vector2(diameter, diameter)
	ring.position = anchor.get_global_rect().get_center() - ring.size * 0.5
	ring.pivot_offset = ring.size * 0.5
	ring.scale = Vector2(0.22, 0.22)
	ring.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var style := StyleBoxFlat.new()
	style.bg_color = Color(0, 0, 0, 0)
	style.border_color = color
	style.set_border_width_all(4)
	style.set_corner_radius_all(int(diameter * 0.5))
	style.shadow_color = Color(color.r, color.g, color.b, 0.38)
	style.shadow_size = 18
	ring.add_theme_stylebox_override("panel", style)
	_root.add_child(ring)
	var tween := create_tween()
	tween.set_parallel(true)
	tween.tween_property(ring, "scale", Vector2(1.35, 1.35), 0.62).set_trans(Tween.TRANS_QUAD)
	tween.tween_property(ring, "modulate:a", 0.0, 0.62).set_delay(0.24)
	tween.chain().tween_callback(ring.queue_free)


func _ghost_cards(anchor: Control, count: int) -> void:
	if not is_instance_valid(anchor):
		return
	var center := anchor.get_global_rect().get_center()
	for index in maxi(1, count):
		var ghost := Panel.new()
		ghost.size = Vector2(44, 64)
		ghost.position = center + Vector2(-60 + index * 24, 34 + index * 4)
		ghost.pivot_offset = ghost.size * 0.5
		ghost.rotation = deg_to_rad(-12.0 + index * 8.0)
		ghost.mouse_filter = Control.MOUSE_FILTER_IGNORE
		var style := StyleBoxFlat.new()
		style.bg_color = Color(0.07, 0.11, 0.18, 0.86)
		style.border_color = Color("#ffd873")
		style.set_border_width_all(2)
		style.set_corner_radius_all(5)
		ghost.add_theme_stylebox_override("panel", style)
		_root.add_child(ghost)
		var tween := create_tween()
		tween.set_parallel(true)
		tween.tween_property(ghost, "position", ghost.position + Vector2(0, -105), 0.7).set_delay(index * 0.045).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_OUT)
		tween.tween_property(ghost, "rotation", 0.0, 0.42).set_delay(index * 0.045)
		tween.tween_property(ghost, "modulate:a", 0.0, 0.7).set_delay(0.3 + index * 0.045)
		tween.chain().tween_callback(ghost.queue_free)


func _speed_lines(anchor: Control) -> void:
	if not is_instance_valid(anchor):
		return
	var center := anchor.get_global_rect().get_center()
	for index in 7:
		var line := ColorRect.new()
		line.color = Color(1.0, 0.82, 0.38, 0.52)
		line.size = Vector2(64 + index * 12, 2)
		line.position = center + Vector2(-190, -42 + index * 14)
		line.mouse_filter = Control.MOUSE_FILTER_IGNORE
		_root.add_child(line)
		var tween := create_tween()
		tween.set_parallel(true)
		tween.tween_property(line, "position:x", line.position.x + 330, 0.46).set_delay(index * 0.018)
		tween.tween_property(line, "modulate:a", 0.0, 0.46).set_delay(0.16 + index * 0.018)
		tween.chain().tween_callback(line.queue_free)


func _sweep(anchor: Control) -> void:
	if not is_instance_valid(anchor):
		return
	var beam := ColorRect.new()
	beam.color = Color(0.78, 0.63, 1.0, 0.3)
	beam.size = Vector2(22, anchor.size.y)
	beam.position = anchor.global_position - Vector2(30, 0)
	beam.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_root.add_child(beam)
	var tween := create_tween()
	tween.set_parallel(true)
	tween.tween_property(beam, "position:x", anchor.global_position.x + anchor.size.x + 20, 0.62)
	tween.tween_property(beam, "modulate:a", 0.0, 0.62).set_delay(0.34)
	tween.chain().tween_callback(beam.queue_free)


func _build_cinematic() -> void:
	_cinematic = PanelContainer.new()
	_cinematic.visible = false
	_cinematic.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_cinematic.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var style := StyleBoxFlat.new()
	style.bg_color = Color(0.018, 0.025, 0.035, 0.94)
	style.border_color = Color(0.88, 0.67, 0.32, 0.55)
	style.border_width_top = 3
	style.border_width_bottom = 3
	_cinematic.add_theme_stylebox_override("panel", style)
	_root.add_child(_cinematic)
	var center := CenterContainer.new()
	_cinematic.add_child(center)
	var box := VBoxContainer.new()
	box.alignment = BoxContainer.ALIGNMENT_CENTER
	box.add_theme_constant_override("separation", 18)
	center.add_child(box)
	_cine_title = UIFactory.title("整 诗 爆 发", 26)
	box.add_child(_cine_title)
	_cine_poem = UIFactory.title("《诗题》", 58)
	box.add_child(_cine_poem)
	_cine_skill = UIFactory.title("绝技", 25)
	_cine_skill.add_theme_color_override("font_color", Color("#9fe0b0"))
	box.add_child(_cine_skill)
