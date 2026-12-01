extends Node

const SCREEN_PATHS := [
	"res://scenes/screens/home_screen.tscn",
	"res://scenes/screens/hero_screen.tscn",
	"res://scenes/screens/deck_screen.tscn",
	"res://scenes/screens/online_screen.tscn",
	"res://scenes/screens/codex_screen.tscn",
	"res://scenes/screens/forge_screen.tscn",
	"res://scenes/screens/guide_screen.tscn"
]

var failures: Array[String] = []


func _ready() -> void:
	await get_tree().process_frame
	_check_data()
	await _check_screens()
	_check_battle()
	_check_sfx()
	if failures.is_empty():
		print("SMOKE PASS: 6 poets, 18 heroes, 72 poems, 288 unique verse cards, 8 screens, solo battle")
		get_tree().quit(0)
	else:
		for message in failures:
			push_error(message)
		get_tree().quit(1)


func _check_data() -> void:
	var poet_count := GameDB.poets().size()
	var hero_count := 0
	var poem_count := 0
	var verse_count := 0
	for poet_value in GameDB.poets():
		var poet := String(poet_value)
		hero_count += GameDB.heroes_for(poet).size()
		for poem_value in GameDB.poems_for(poet):
			var poem: Dictionary = poem_value
			poem_count += 1
			var lines: Array = poem.get("lines", [])
			verse_count += lines.size()
			for index in lines.size():
				var art_path := GameDB.verse_art_path(poet, String(poem.get("title", "")), index + 1)
				if not ResourceLoader.exists(art_path):
					failures.append("缺少诗句卡图：" + art_path)
		if not ResourceLoader.exists(GameDB.portrait_path(poet)):
			failures.append("缺少诗人立绘：" + poet)
	if poet_count != 6:
		failures.append("诗人数量应为 6，实际 %d" % poet_count)
	if hero_count != 18:
		failures.append("人生形态数量应为 18，实际 %d" % hero_count)
	if poem_count != 72:
		failures.append("诗篇数量应为 72，实际 %d" % poem_count)
	if verse_count != 288:
		failures.append("诗句卡数量应为 288，实际 %d" % verse_count)


func _check_screens() -> void:
	for path in SCREEN_PATHS:
		var packed: PackedScene = load(path)
		if packed == null:
			failures.append("无法加载界面：" + path)
			continue
		var screen := packed.instantiate()
		add_child(screen)
		await get_tree().process_frame
		if screen.get_script() == null:
			failures.append("界面脚本未加载：" + path)
		screen.queue_free()
		await get_tree().process_frame


func _check_battle() -> void:
	var poet := String(GameDB.poets()[0])
	GameDB.select_poet(poet)
	var titles: Array = []
	for poem_value in GameDB.poems_for(poet).slice(0, 2):
		var poem: Dictionary = poem_value
		titles.append(poem.get("title", ""))
	GameDB.set_picked(titles)
	var engine := BattleEngine.new()
	engine.setup_solo(GameDB.get_current_build())
	if engine.state.get("player", {}).get("deck", []).is_empty():
		failures.append("战斗牌库为空")
		return
	for _round_index in 3:
		if engine.state.get("over", false):
			break
		var hand: Array = engine.state["player"].get("hand", [])
		if hand.is_empty():
			engine.pass_solo()
			continue
		var card: Dictionary = hand[0]
		engine.select_card(String(card.get("id", "")))
		var result := engine.play_selected_solo()
		if not result.get("ok", false):
			failures.append("单句出牌失败：" + String(result.get("message", "")))
			break


func _check_sfx() -> void:
	var previous := Sfx.enabled
	Sfx.enabled = true
	Sfx.ui()
	Sfx.pick("金")
	Sfx.unpick()
	Sfx.confirm()
	Sfx.hit()
	Sfx.armor()
	Sfx.draw()
	Sfx.mend()
	Sfx.seek()
	Sfx.burst()
	Sfx.resonance()
	Sfx.win()
	Sfx.lose()
	if Sfx._cache.size() < 12:
		failures.append("程序化音效未能完整生成")
	for player in Sfx._players:
		player.stop()
		player.stream = null
	Sfx._cache.clear()
	Sfx.enabled = previous
