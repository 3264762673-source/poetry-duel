extends Node

const OUTPUT_PATH := "res://analysis/screenshots/tutorial.png"


func _ready() -> void:
	var tutorial_state := ConfigFile.new()
	for screen_id in ["home", "hero", "deck", "battle", "online", "forge"]:
		tutorial_state.set_value("seen", screen_id, screen_id != "home")
	tutorial_state.save("user://tutorial_state.cfg")
	var app: Control = load("res://scenes/main.tscn").instantiate()
	add_child(app)
	await get_tree().process_frame
	await get_tree().process_frame
	await get_tree().create_timer(0.82).timeout
	RenderingServer.force_draw()
	await get_tree().process_frame
	var image := get_viewport().get_texture().get_image()
	var error := image.save_png(OUTPUT_PATH)
	if error != OK:
		push_error("首次引导截图保存失败")
		get_tree().quit(1)
		return
	print("TUTORIAL CAPTURE PASS")
	get_tree().quit()
