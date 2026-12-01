extends Control

var poet_option: OptionButton
var poem_option: OptionButton
var identity_edit: TextEdit
var title_edit: LineEdit
var tags_edit: LineEdit
var full_name_edit: LineEdit
var full_ops_edit: TextEdit
var resonance_tag_edit: LineEdit
var resonance_ops_edit: TextEdit
var lines_box: VBoxContainer
var heroes_box: VBoxContainer
var line_controls: Array[Dictionary] = []
var hero_controls: Array[Dictionary] = []
var current_poet := ""
var current_poem_index := 0
var loading := false
var poem_loaded := false


func _ready() -> void:
	_build_ui()
	_fill_poets()
	_load_poet(0)


func _build_ui() -> void:
	var root := VBoxContainer.new()
	root.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	root.add_theme_constant_override("separation", 8)
	add_child(root)
	var header_frame := UIFactory.panel("raised")
	root.add_child(header_frame)
	var header := HBoxContainer.new()
	header_frame.add_child(header)
	var header_title := UIFactory.title("诗坊 · 全字段编辑器", 28)
	header_title.custom_minimum_size.x = 340
	header_title.horizontal_alignment = HORIZONTAL_ALIGNMENT_LEFT
	header.add_child(header_title)
	var header_spacer := Control.new()
	header_spacer.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	header.add_child(header_spacer)
	for action in [
		UIFactory.button("应用保存", func(): _save_current(true)),
		UIFactory.button("导出 JSON", _export, "secondary"),
		UIFactory.button("导入 JSON", _import, "secondary"),
		UIFactory.button("恢复默认", _confirm_reset, "danger")
	]:
		action.custom_minimum_size = Vector2(116, 46)
		header.add_child(action)
	var selector_frame := UIFactory.panel("battle")
	root.add_child(selector_frame)
	var selectors := HBoxContainer.new()
	selector_frame.add_child(selectors)
	var poet_label := UIFactory.label("诗人", 16)
	poet_label.custom_minimum_size.x = 42
	selectors.add_child(poet_label)
	poet_option = OptionButton.new()
	poet_option.custom_minimum_size.x = 180
	poet_option.item_selected.connect(_load_poet)
	selectors.add_child(poet_option)
	var poem_label := UIFactory.label("诗作", 16)
	poem_label.custom_minimum_size.x = 42
	selectors.add_child(poem_label)
	poem_option = OptionButton.new()
	poem_option.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	poem_option.item_selected.connect(_load_poem)
	selectors.add_child(poem_option)
	selectors.add_child(UIFactory.button("＋ 新诗", _add_poem, "secondary"))
	selectors.add_child(UIFactory.button("删诗", _delete_poem, "danger"))
	var split := HSplitContainer.new()
	split.size_flags_vertical = Control.SIZE_EXPAND_FILL
	root.add_child(split)
	var left_scroll := ScrollContainer.new()
	left_scroll.custom_minimum_size.x = 475
	split.add_child(left_scroll)
	var left_frame := UIFactory.panel("battle")
	var left := VBoxContainer.new()
	left.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	left.add_theme_constant_override("separation", 8)
	left_frame.add_child(left)
	left_scroll.add_child(left_frame)
	left.add_child(UIFactory.title("诗人与生涯形态", 20))
	left.add_child(UIFactory.label("诗门定位", 14))
	identity_edit = TextEdit.new()
	identity_edit.custom_minimum_size.y = 130
	identity_edit.wrap_mode = TextEdit.LINE_WRAPPING_BOUNDARY
	left.add_child(identity_edit)
	left.add_child(UIFactory.label("三形态基础数值", 14))
	heroes_box = VBoxContainer.new()
	left.add_child(heroes_box)
	var right_scroll := ScrollContainer.new()
	right_scroll.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	right_scroll.size_flags_vertical = Control.SIZE_EXPAND_FILL
	split.add_child(right_scroll)
	var right_frame := UIFactory.panel("battle")
	right_frame.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	var right := VBoxContainer.new()
	right.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	right.add_theme_constant_override("separation", 8)
	right_frame.add_child(right)
	right_scroll.add_child(right_frame)
	right.add_child(UIFactory.title("诗作、诗句、整诗绝技", 20))
	var title_row := HBoxContainer.new()
	right.add_child(title_row)
	var title_label := UIFactory.label("诗题", 14)
	title_label.custom_minimum_size.x = 34
	title_row.add_child(title_label)
	title_edit = LineEdit.new()
	title_edit.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	title_row.add_child(title_edit)
	var tags_label := UIFactory.label("标签（逗号分隔）", 14)
	tags_label.custom_minimum_size.x = 126
	title_row.add_child(tags_label)
	tags_edit = LineEdit.new()
	tags_edit.custom_minimum_size.x = 220
	title_row.add_child(tags_edit)
	lines_box = VBoxContainer.new()
	lines_box.add_theme_constant_override("separation", 6)
	right.add_child(lines_box)
	right.add_child(UIFactory.button("＋ 诗句", _add_line, "secondary"))
	var full_row := HBoxContainer.new()
	right.add_child(full_row)
	var full_name_label := UIFactory.label("绝技名", 14)
	full_name_label.custom_minimum_size.x = 52
	full_row.add_child(full_name_label)
	full_name_edit = LineEdit.new()
	full_name_edit.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	full_row.add_child(full_name_edit)
	var resonance_label := UIFactory.label("共鸣标签", 14)
	resonance_label.custom_minimum_size.x = 68
	full_row.add_child(resonance_label)
	resonance_tag_edit = LineEdit.new()
	resonance_tag_edit.custom_minimum_size.x = 130
	full_row.add_child(resonance_tag_edit)
	right.add_child(UIFactory.label("绝技效果 JSON（示例：[ {\"type\":\"attack\",\"value\":5} ]）", 13))
	full_ops_edit = TextEdit.new()
	full_ops_edit.custom_minimum_size.y = 90
	right.add_child(full_ops_edit)
	right.add_child(UIFactory.label("共鸣效果 JSON", 13))
	resonance_ops_edit = TextEdit.new()
	resonance_ops_edit.custom_minimum_size.y = 80
	right.add_child(resonance_ops_edit)
	var export_dialog := FileDialog.new()
	export_dialog.name = "ExportDialog"
	export_dialog.file_mode = FileDialog.FILE_MODE_SAVE_FILE
	export_dialog.access = FileDialog.ACCESS_FILESYSTEM
	export_dialog.filters = PackedStringArray(["*.json ; JSON"])
	export_dialog.file_selected.connect(func(path): _on_export_path(path))
	add_child(export_dialog)
	var import_dialog := FileDialog.new()
	import_dialog.name = "ImportDialog"
	import_dialog.file_mode = FileDialog.FILE_MODE_OPEN_FILE
	import_dialog.access = FileDialog.ACCESS_FILESYSTEM
	import_dialog.filters = PackedStringArray(["*.json ; JSON"])
	import_dialog.file_selected.connect(func(path): _on_import_path(path))
	add_child(import_dialog)
	var confirm := ConfirmationDialog.new()
	confirm.name = "ResetConfirm"
	confirm.dialog_text = "恢复默认会覆盖当前工坊数据，确认继续？"
	confirm.confirmed.connect(_reset)
	add_child(confirm)


func _fill_poets() -> void:
	poet_option.clear()
	for poet in GameDB.poets():
		poet_option.add_item(poet)


func _load_poet(index: int) -> void:
	if loading:
		return
	if poem_loaded and not current_poet.is_empty():
		_save_current(false)
	loading = true
	poem_loaded = false
	current_poet = poet_option.get_item_text(index)
	current_poem_index = 0
	poem_option.clear()
	for poem in GameDB.poems_for(current_poet):
		poem_option.add_item(poem.get("title", "未命名"))
	identity_edit.text = GameDB.poet_data(current_poet).get("identity", "")
	_build_heroes()
	loading = false
	_load_poem(0)


func _load_poem(index: int) -> void:
	if loading:
		return
	if poem_loaded and not current_poet.is_empty() and current_poem_index < GameDB.poems_for(current_poet).size():
		_save_current(false)
	loading = true
	current_poem_index = index
	var poems := GameDB.poems_for(current_poet)
	if poems.is_empty():
		_clear_poem_fields()
		loading = false
		return
	current_poem_index = clampi(index, 0, poems.size() - 1)
	var poem: Dictionary = poems[current_poem_index]
	title_edit.text = poem.get("title", "")
	tags_edit.text = ",".join(poem.get("tags", []))
	var full: Dictionary = poem.get("full", {})
	full_name_edit.text = full.get("name", "整诗爆发")
	full_ops_edit.text = JSON.stringify(full.get("ops", []), "\t", false)
	resonance_tag_edit.text = full.get("resonanceTag", "")
	resonance_ops_edit.text = JSON.stringify(full.get("resonanceOps", []), "\t", false)
	_rebuild_lines(poem.get("lines", []))
	poem_loaded = true
	loading = false


func _build_heroes() -> void:
	UIFactory.clear(heroes_box)
	hero_controls.clear()
	for hero in GameDB.heroes_for(current_poet):
		var panel := UIFactory.panel()
		heroes_box.add_child(panel)
		var box := VBoxContainer.new()
		panel.add_child(box)
		box.add_child(UIFactory.label("%s · %s" % [hero.get("name", ""), hero.get("flavor", "")], 14, Color("#f4d089")))
		var controls := {"hero": hero}
		var row := HBoxContainer.new()
		box.add_child(row)
		for key in ["initHand", "drawPerTurn", "maxPoems", "handCap"]:
			var col := VBoxContainer.new()
			col.size_flags_horizontal = Control.SIZE_EXPAND_FILL
			col.add_child(UIFactory.label(key, 11))
			var spin := SpinBox.new()
			spin.min_value = 1
			spin.max_value = 9
			spin.value = hero.get("base", {}).get(key, 1)
			col.add_child(spin)
			row.add_child(col)
			controls[key] = spin
		hero_controls.append(controls)


func _rebuild_lines(lines: Array) -> void:
	UIFactory.clear(lines_box)
	line_controls.clear()
	for line in lines:
		_append_line_control(line)


func _append_line_control(line: Dictionary) -> void:
	var panel := UIFactory.panel()
	lines_box.add_child(panel)
	var row := HBoxContainer.new()
	panel.add_child(row)
	var verse := LineEdit.new()
	verse.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	verse.text = line.get("verse", "")
	row.add_child(verse)
	var color := OptionButton.new()
	for item in GameDB.source_data.get("wuxing", []):
		color.add_item(item)
	color.select(maxi(0, GameDB.source_data.get("wuxing", []).find(line.get("color", "金"))))
	row.add_child(color)
	var effect := OptionButton.new()
	for key in GameDB.source_data.get("fxMeta", {}).keys():
		effect.add_item(key)
		if key == line.get("type", "attack"):
			effect.select(effect.item_count - 1)
	row.add_child(effect)
	var value := SpinBox.new()
	value.min_value = 0
	value.max_value = 20
	value.value = line.get("value", 0)
	row.add_child(value)
	var extra := LineEdit.new()
	extra.custom_minimum_size.x = 125
	extra.placeholder_text = "额外可接色"
	extra.text = ",".join(line.get("extraAccept", []))
	row.add_child(extra)
	var controls := {"panel": panel, "verse": verse, "color": color, "effect": effect, "value": value, "extra": extra}
	row.add_child(UIFactory.button("✕", func(c = controls): _remove_line(c), "danger"))
	line_controls.append(controls)


func _add_line() -> void:
	_append_line_control({"verse": "新诗句。", "color": "金", "type": "attack", "value": 1, "extraAccept": []})


func _remove_line(controls: Dictionary) -> void:
	if line_controls.size() <= 2:
		AppState.toast("每首诗至少保留 2 句")
		return
	line_controls.erase(controls)
	controls["panel"].queue_free()


func _add_poem() -> void:
	_save_current(false)
	var poems: Array = GameDB.poet_data(current_poet).get("poems", [])
	poems.append({
		"title": "新诗",
		"tags": ["情"],
		"lines": [
			{"verse": "新诗第一句，", "color": "金", "type": "draw", "value": 1, "extraAccept": []},
			{"verse": "新诗第二句。", "color": "水", "type": "attack", "value": 2, "extraAccept": []},
			{"verse": "新诗第三句，", "color": "木", "type": "defense", "value": 4, "extraAccept": []},
			{"verse": "新诗第四句。", "color": "火", "type": "mend", "value": 3, "extraAccept": []}
		],
		"full": {"name": "整诗爆发", "ops": [{"type": "attack", "value": 5}]}
	})
	_refresh_poem_selector(poems.size() - 1)


func _delete_poem() -> void:
	var poems: Array = GameDB.poet_data(current_poet).get("poems", [])
	if poems.is_empty():
		return
	poems.remove_at(current_poem_index)
	_refresh_poem_selector(clampi(current_poem_index, 0, maxi(0, poems.size() - 1)))


func _refresh_poem_selector(select_index: int) -> void:
	loading = true
	poem_option.clear()
	for poem in GameDB.poems_for(current_poet):
		poem_option.add_item(poem.get("title", "未命名"))
	if poem_option.item_count:
		poem_option.select(select_index)
	loading = false
	_load_poem(select_index)


func _save_current(show_notice: bool) -> bool:
	if loading or current_poet.is_empty():
		return true
	var poems: Array = GameDB.poems_for(current_poet)
	if poems.is_empty() or current_poem_index >= poems.size():
		return true
	var ops = JSON.parse_string(full_ops_edit.text)
	var resonance_ops = JSON.parse_string(resonance_ops_edit.text)
	if not ops is Array or not resonance_ops is Array:
		if show_notice:
			AppState.toast("绝技或共鸣效果 JSON 格式错误")
		return false
	var lines: Array = []
	for controls in line_controls:
		var extra: Array = []
		for color in controls["extra"].text.split(",", false):
			var trimmed: String = color.strip_edges()
			if trimmed in GameDB.source_data.get("wuxing", []) and trimmed not in extra:
				extra.append(trimmed)
		lines.append({
			"verse": controls["verse"].text,
			"color": controls["color"].get_item_text(controls["color"].selected),
			"type": controls["effect"].get_item_text(controls["effect"].selected),
			"value": int(controls["value"].value),
			"extraAccept": extra
		})
	var poem: Dictionary = poems[current_poem_index]
	poem["title"] = title_edit.text.strip_edges()
	poem["tags"] = Array(tags_edit.text.split(",", false)).map(func(tag): return String(tag).strip_edges()).slice(0, 2)
	poem["lines"] = lines
	poem["full"] = {
		"name": full_name_edit.text.strip_edges(),
		"ops": ops,
		"resonanceTag": resonance_tag_edit.text.strip_edges(),
		"resonanceOps": resonance_ops
	}
	GameDB.poet_data(current_poet)["identity"] = identity_edit.text
	for controls in hero_controls:
		var hero: Dictionary = controls["hero"]
		for key in ["initHand", "drawPerTurn", "maxPoems", "handCap"]:
			hero["base"][key] = int(controls[key].value)
	if show_notice:
		GameDB.config = GameDB.normalize_config(GameDB.config)
		if GameDB.save_config():
			AppState.toast("工坊数据已保存")
			_refresh_poem_selector(current_poem_index)
	return true


func _clear_poem_fields() -> void:
	title_edit.text = ""
	tags_edit.text = ""
	full_name_edit.text = ""
	full_ops_edit.text = "[]"
	resonance_tag_edit.text = ""
	resonance_ops_edit.text = "[]"
	_rebuild_lines([])


func _export() -> void:
	if _save_current(true):
		$ExportDialog.current_file = "诗战4.7卡池.json"
		$ExportDialog.popup_centered_ratio(0.72)


func _import() -> void:
	$ImportDialog.popup_centered_ratio(0.72)


func _on_export_path(path: String) -> void:
	if GameDB.export_config(path):
		AppState.toast("已导出：" + path)
	else:
		AppState.toast("导出失败")


func _on_import_path(path: String) -> void:
	if GameDB.import_config(path):
		AppState.toast("导入成功")
		_fill_poets()
		_load_poet(0)
	else:
		AppState.toast("导入失败：请检查 JSON")


func _confirm_reset() -> void:
	$ResetConfirm.popup_centered()


func _reset() -> void:
	GameDB.reset_config()
	_fill_poets()
	_load_poet(0)
	AppState.toast("已恢复 4.7 默认数据")
