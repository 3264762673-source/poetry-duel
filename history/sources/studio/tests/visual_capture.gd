extends Node

const OUTPUT_DIR := "res://analysis/screenshots"
const SCREENS := ["home", "hero", "deck", "online", "codex", "forge", "guide", "battle"]


func _ready() -> void:
	DirAccess.make_dir_recursive_absolute(ProjectSettings.globalize_path(OUTPUT_DIR))
	var tutorial_state := ConfigFile.new()
	for screen_id in ["home", "hero", "deck", "battle", "online", "forge"]:
		tutorial_state.set_value("seen", screen_id, true)
	tutorial_state.save("user://tutorial_state.cfg")
	var packed: PackedScene = load("res://scenes/main.tscn")
	var app: Control = packed.instantiate()
	add_child(app)
	await get_tree().process_frame
	await get_tree().process_frame
	for screen_id in SCREENS:
		if screen_id == "battle":
			_prepare_battle()
		app.show_screen(screen_id)
		await get_tree().process_frame
		await get_tree().process_frame
		await get_tree().create_timer(0.72).timeout
		RenderingServer.force_draw()
		await get_tree().process_frame
		var texture := get_viewport().get_texture()
		if texture == null:
			push_error("当前渲染驱动不支持截图")
			get_tree().quit(1)
			return
		var image := texture.get_image()
		if image == null:
			push_error("无法读取视口图像")
			get_tree().quit(1)
			return
		var output_path := "%s/%s.png" % [OUTPUT_DIR, screen_id]
		var error := image.save_png(output_path)
		if error != OK:
			push_error("截图保存失败：" + output_path)
	print("VISUAL CAPTURE PASS: " + ", ".join(SCREENS))
	get_tree().quit()


func _prepare_battle() -> void:
	var poet := String(GameDB.build.get("poet", GameDB.poets()[0]))
	var titles: Array = GameDB.picked_titles(poet)
	if titles.size() < 2:
		for poem_value in GameDB.poems_for(poet).slice(0, 2):
			var poem: Dictionary = poem_value
			titles.append(poem.get("title", ""))
		GameDB.set_picked(titles)
	AppState.battle_engine = BattleEngine.new()
	AppState.battle_engine.setup_solo(GameDB.get_current_build())
	AppState.battle_mode = "solo"
