extends Node


func _ready() -> void:
	var heroes := GameDB.heroes_for("李白")
	var titles: Array = []
	for poem in GameDB.poems_for("李白").slice(0, 4):
		titles.append(poem.get("title", ""))
	var build := {
		"poet": "李白",
		"hero_id": heroes[0].get("id", "青莲剑侠"),
		"heroId": heroes[0].get("id", "青莲剑侠"),
		"titles": titles,
		"alloc": {"initHand": 0, "drawPerTurn": 0, "maxPoems": 0, "handCap": 0}
	}
	AppState.battle_engine = BattleEngine.new()
	AppState.battle_engine.setup_solo(build)
	AppState.battle_mode = "solo"
	for card in AppState.battle_engine.state["player"].get("hand", []):
		if AppState.battle_engine.analyze_cards([card]).get("ok", false):
			AppState.battle_engine.select_card(card.get("id", ""))
			AppState.battle_engine.play_selected_solo()
			break
	var app: Control = load("res://scenes/main.tscn").instantiate()
	add_child(app)
	await get_tree().process_frame
	app.show_screen("battle")
	await get_tree().process_frame
	if app.has_node("TutorialOverlay"):
		app.get_node("TutorialOverlay").visible = false
	if app.has_node("TutorialDim"):
		app.get_node("TutorialDim").visible = false
	await get_tree().create_timer(1.15).timeout
	RenderingServer.force_draw()
	await get_tree().process_frame
	var output := "user://poemfight_514_scroll_preview.png"
	var viewport_texture := get_viewport().get_texture()
	if viewport_texture == null:
		push_error("当前渲染驱动没有可读纹理；请使用OpenGL图形驱动运行视觉捕获")
		get_tree().quit(2)
		return
	var image := viewport_texture.get_image()
	if image == null:
		push_error("当前渲染驱动无法读取视口图像")
		get_tree().quit(2)
		return
	var error := image.save_png(output)
	if error == OK:
		print("CAPTURE 5.15 PASS: " + ProjectSettings.globalize_path(output))
		get_tree().quit(0)
	else:
		push_error("5.15预览截图失败")
		get_tree().quit(1)
