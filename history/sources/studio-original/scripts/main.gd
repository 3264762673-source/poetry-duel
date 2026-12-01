extends Control

const SCREEN_PATHS := {
	"home": "res://scenes/screens/home_screen.tscn",
	"hero": "res://scenes/screens/hero_screen.tscn",
	"deck": "res://scenes/screens/deck_screen.tscn",
	"battle": "res://scenes/screens/battle_screen.tscn",
	"online": "res://scenes/screens/online_screen.tscn",
	"codex": "res://scenes/screens/codex_screen.tscn",
	"forge": "res://scenes/screens/forge_screen.tscn",
	"guide": "res://scenes/screens/guide_screen.tscn"
}
const NAV_ITEMS := [
	["home", "首页"],
	["hero", "选将"],
	["deck", "藏诗阁"],
	["battle", "对战"],
	["online", "联机"],
	["codex", "图鉴"],
	["forge", "工坊"],
	["guide", "教学"]
]
const CONTEXT_GUIDES := {
	"home": [
		["欢迎赴宴", "先选择一位诗人。八位诗人围绕长吟、风骨、成章、跨诗、换韵、驳句、和句与雅题形成不同节奏。"],
		["完整流程", "选将决定起手、采思、携诗与手牌上限；藏诗阁决定16张左右的实体牌组。准备好后即可赴曲水对令。"]
	],
	"hero": [
		["诗人三生", "每位诗人都有三种人生形态。起手、回抽、携诗上限和手牌上限各有取舍。"],
		["三点加点", "右侧可自由分配 3 点。减号可撤回，超过属性边界或点数用尽时不会生效。"],
		["轻装风骨", "实际携诗少于4首时，每少一首开局获得1点风骨，上限3；少带牌更集中，但可用诗句更少。"]
	],
	"deck": [
		["整首携带", "每首诗固定包含四张诗句卡。至少选 2 首，最多不超过当前形态的携诗上限。"],
		["意境共鸣", "优先搭配带相同标签的诗。相同意境达到 2 首后，整诗爆发有机会追加共鸣。"],
		["选择顺序", "诗卡左上角数字表示入选顺序；达到上限后未选诗会锁定，仍可取消已选诗。"],
		["确认构筑", "点击“确认构筑”会显示诗人、形态、卡组、属性、轻装风骨、雅题覆盖和可共鸣标签，确认后才开战。"]
	],
	"battle": [
		["承 · 和 · 驳", "承：按中央诗脉可承色出句。对方连吟会逐句落下，整回合最多响应一次；和：以同色唱和，双方句效都结算；驳：花1雅兴，以相克五行取消当前句并截断后续。"],
		["顺序由你", "按点击顺序吟1–3句，不再自动排序。绿光表示能承或能响应；普通连吟最多3句。"],
		["三句引章", "同一回合按序打出同诗第1、2、3句且三句均成功，系统会自动补第4句：优先取手牌，没有时从诗囊取出并洗匀诗囊。任一句被驳会取消引章，被和不会。"],
		["第四句边界", "自动补出的第4句正常发动句效，不可被驳但可被和；同一次四句流程只成章一次。弃牌区与桌面牌无效，前三句已致胜则不补。直接按序打出四句仍可成章且不会重复触发。"],
		["六巡定胜", "锋芒先扣风骨再扣固定文心。六巡后依次比较文心、成章数和雅兴；无牌可承时弃1摸1换韵。"]
	],
	"online": [
		["房主权威", "双方暗置诗句、同时亮牌；房主校验构筑、阶段序号、出牌与按【不应】成立的三句引章。Godot当前网络兼容层尚未同步逐句和/驳响应。"],
		["中继地址", "本机测试填写 ws://127.0.0.1:8787；公网部署后填写服务商提供的 wss:// 地址。"]
	],
	"forge": [
		["全字段编辑", "诗人定位、人生形态、逐句五行与效果、额外可接色、绝技及共鸣均可修改。"],
		["保存边界", "“应用保存”写入本机用户数据；JSON 导入只载入草稿，确认应用后才会影响下一局。"]
	]
}

var current_screen := ""
var current_node: Control
var nav_buttons: Dictionary = {}
var _toast_tween: Tween
var _guide_screen := ""
var _guide_index := 0
var _guide_seen := ConfigFile.new()


func _ready() -> void:
	get_window().title = "诗战 5.10 · 曲水对令"
	if DisplayServer.get_name() != "headless":
		get_window().mode = Window.MODE_FULLSCREEN
	theme = UIFactory.game_theme()
	add_to_group("app_router")
	_style_overlays()
	_build_navigation()
	_build_guide_buttons()
	_guide_seen.load("user://tutorial_state.cfg")
	AppState.battle_started.connect(func(_mode): show_screen("battle"))
	AppState.toast_requested.connect(show_toast)
	NetworkManager.status_changed.connect(_set_network_status)
	NetworkManager.connected.connect(func(role, code): _set_network_status(("%s · %s" % [role, code])))
	NetworkManager.disconnected.connect(func(_reason): _set_network_status("未联机"))
	show_screen("home")


func _unhandled_key_input(event: InputEvent) -> void:
	if event.is_pressed() and event.keycode == KEY_F11:
		_toggle_fullscreen()


func _build_navigation() -> void:
	var nav: HBoxContainer = $RootVBox/Navigation
	for item in NAV_ITEMS:
		var id: String = item[0]
		var button := UIFactory.button(item[1], func(): show_screen(id), "nav")
		button.custom_minimum_size = Vector2(82, 48)
		nav.add_child(button)
		nav.move_child(button, nav.get_child_count() - 2)
		nav_buttons[id] = button
	var audio_button := UIFactory.button("音效 开" if Sfx.enabled else "音效 关", _toggle_audio, "nav")
	audio_button.name = "AudioToggle"
	audio_button.custom_minimum_size = Vector2(92, 48)
	nav.add_child(audio_button)
	nav.move_child(audio_button, nav.get_child_count() - 1)
	var full_button := UIFactory.button("全屏 F11", _toggle_fullscreen, "nav")
	full_button.custom_minimum_size = Vector2(98, 48)
	nav.add_child(full_button)
	nav.move_child(full_button, nav.get_child_count() - 1)


func show_screen(screen_id: String) -> void:
	if not SCREEN_PATHS.has(screen_id):
		return
	$TutorialOverlay.visible = false
	$TutorialDim.visible = false
	if screen_id == "battle" and AppState.battle_engine == null:
		show_toast("请先完成构筑并开始对战")
		screen_id = "deck"
	if not current_screen.is_empty():
		Fx.page_wipe()
	if is_instance_valid(current_node):
		current_node.queue_free()
	var packed: PackedScene = load(SCREEN_PATHS[screen_id])
	current_node = packed.instantiate()
	$RootVBox/ScreenHost.add_child(current_node)
	current_node.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	current_node.modulate.a = 0.0
	current_node.position.y = 14.0
	var enter_tween := create_tween()
	enter_tween.set_parallel(true)
	enter_tween.tween_property(current_node, "modulate:a", 1.0, 0.38)
	enter_tween.tween_property(current_node, "position:y", 0.0, 0.38).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_OUT)
	current_screen = screen_id
	for id in nav_buttons:
		nav_buttons[id].disabled = false
		nav_buttons[id].variant = "jade" if id == current_screen else "nav"
	_update_background(screen_id)
	_maybe_show_guide(screen_id)


func _update_background(screen_id: String) -> void:
	var path := "res://assets/art/backgrounds/%s.svg" % screen_id
	$BackdropArt.texture = load(path) if ResourceLoader.exists(path) else null
	var colors := {
		"home": Color(0.08, 0.055, 0.11, 0.55),
		"hero": Color(0.07, 0.08, 0.12, 0.58),
		"deck": Color(0.08, 0.055, 0.08, 0.55),
		"battle": Color(0.12, 0.045, 0.04, 0.58),
		"online": Color(0.03, 0.08, 0.13, 0.58),
		"codex": Color(0.035, 0.09, 0.075, 0.58),
		"forge": Color(0.08, 0.055, 0.04, 0.62),
		"guide": Color(0.09, 0.075, 0.04, 0.58)
	}
	$BackdropGlow.color = colors.get(screen_id, Color(0.08, 0.055, 0.11, 0.55))


func _set_network_status(text: String) -> void:
	$RootVBox/Navigation/NetBadge.text = text


func show_toast(message: String) -> void:
	$Toast/Label.text = message
	$Toast.visible = true
	$Toast.modulate.a = 1.0
	$Toast.scale = Vector2(0.88, 0.88)
	$Toast.pivot_offset = $Toast.size * 0.5
	if _toast_tween and _toast_tween.is_valid():
		_toast_tween.kill()
	_toast_tween = create_tween()
	_toast_tween.tween_property($Toast, "scale", Vector2.ONE, 0.18).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	_toast_tween.tween_interval(2.2)
	_toast_tween.set_parallel(true)
	_toast_tween.tween_property($Toast, "modulate:a", 0.0, 0.35)
	_toast_tween.tween_property($Toast, "scale", Vector2(1.04, 1.04), 0.35)
	_toast_tween.chain().tween_callback(func(): $Toast.visible = false)


func _style_overlays() -> void:
	var top_style := UIFactory.frame_style("raised")
	top_style.bg_color = Color(0.018, 0.026, 0.042, 0.96)
	top_style.content_margin_left = 12
	top_style.content_margin_right = 12
	top_style.content_margin_top = 7
	top_style.content_margin_bottom = 9
	$TopBarFrame.add_theme_stylebox_override("panel", top_style)
	var toast_style := UIFactory.frame_style("raised")
	toast_style.bg_color = Color(0.025, 0.04, 0.065, 0.99)
	toast_style.border_color = Color("#f0c66f")
	toast_style.border_width_left = 3
	toast_style.border_width_top = 3
	toast_style.border_width_right = 3
	toast_style.border_width_bottom = 5
	toast_style.content_margin_left = 28
	toast_style.content_margin_right = 28
	toast_style.content_margin_top = 20
	toast_style.content_margin_bottom = 22
	$Toast.add_theme_stylebox_override("panel", toast_style)
	var guide_style := toast_style.duplicate()
	guide_style.bg_color = Color(0.018, 0.032, 0.055, 0.995)
	guide_style.shadow_color = Color(0, 0, 0, 0.65)
	guide_style.shadow_size = 32
	guide_style.content_margin_left = 30
	guide_style.content_margin_right = 30
	guide_style.content_margin_top = 26
	guide_style.content_margin_bottom = 26
	$TutorialOverlay.add_theme_stylebox_override("panel", guide_style)
	var badge_style := StyleBoxFlat.new()
	badge_style.bg_color = Color(0.05, 0.14, 0.11, 0.86)
	badge_style.border_color = Color(0.38, 0.82, 0.62, 0.72)
	badge_style.set_border_width_all(1)
	badge_style.set_corner_radius_all(12)
	badge_style.content_margin_left = 10
	badge_style.content_margin_right = 10
	$RootVBox/Navigation/NetBadge.add_theme_stylebox_override("normal", badge_style)


func _build_guide_buttons() -> void:
	var actions: HBoxContainer = $TutorialOverlay/VBox/Actions
	var skip := UIFactory.button("不再提示", _close_guide, "ghost")
	skip.custom_minimum_size = Vector2(112, 38)
	actions.add_child(skip)
	var next := UIFactory.button("下一条 →", _next_guide, "secondary")
	next.name = "NextGuide"
	next.custom_minimum_size = Vector2(112, 38)
	actions.add_child(next)


func _maybe_show_guide(screen_id: String) -> void:
	if not CONTEXT_GUIDES.has(screen_id):
		return
	if bool(_guide_seen.get_value("seen", screen_id, false)):
		return
	_guide_screen = screen_id
	_guide_index = 0
	call_deferred("_render_guide")


func _render_guide() -> void:
	if not CONTEXT_GUIDES.has(_guide_screen):
		return
	var pages: Array = CONTEXT_GUIDES[_guide_screen]
	var item: Array = pages[_guide_index]
	$TutorialOverlay/VBox/Title.text = "引导 · " + String(item[0])
	$TutorialOverlay/VBox/Body.text = String(item[1])
	$TutorialOverlay/VBox/Counter.text = "%d / %d" % [_guide_index + 1, pages.size()]
	$TutorialOverlay/VBox/Actions/NextGuide.text = "完成" if _guide_index == pages.size() - 1 else "下一条 →"
	$TutorialDim.visible = true
	$TutorialOverlay.visible = true
	$TutorialOverlay.modulate.a = 0.0
	$TutorialOverlay.scale = Vector2(0.92, 0.92)
	$TutorialOverlay.pivot_offset = $TutorialOverlay.size * 0.5
	var tween := create_tween()
	tween.set_parallel(true)
	tween.tween_property($TutorialOverlay, "modulate:a", 1.0, 0.24)
	tween.tween_property($TutorialOverlay, "scale", Vector2.ONE, 0.24).set_trans(Tween.TRANS_BACK)


func _next_guide() -> void:
	var pages: Array = CONTEXT_GUIDES.get(_guide_screen, [])
	if _guide_index + 1 < pages.size():
		_guide_index += 1
		_render_guide()
	else:
		_close_guide()


func _close_guide() -> void:
	$TutorialOverlay.visible = false
	$TutorialDim.visible = false
	if not _guide_screen.is_empty():
		_guide_seen.set_value("seen", _guide_screen, true)
		_guide_seen.save("user://tutorial_state.cfg")


func _toggle_audio() -> void:
	var active := Sfx.toggle()
	$RootVBox/Navigation/AudioToggle.text = "音效 开" if active else "音效 关"
	show_toast("轻音效已开启" if active else "轻音效已关闭")


func _toggle_fullscreen() -> void:
	var mode := DisplayServer.window_get_mode()
	DisplayServer.window_set_mode(
		DisplayServer.WINDOW_MODE_WINDOWED
		if mode in [DisplayServer.WINDOW_MODE_FULLSCREEN, DisplayServer.WINDOW_MODE_EXCLUSIVE_FULLSCREEN]
		else DisplayServer.WINDOW_MODE_FULLSCREEN
	)
