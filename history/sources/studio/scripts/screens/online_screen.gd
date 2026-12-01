extends Control

var server_input: LineEdit
var room_input: LineEdit
var status_label: Label
var role := ""


func _ready() -> void:
	var center := CenterContainer.new()
	center.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	add_child(center)
	var panel := UIFactory.panel("raised")
	panel.custom_minimum_size = Vector2(880, 630)
	center.add_child(panel)
	var root := VBoxContainer.new()
	root.add_theme_constant_override("separation", 14)
	panel.add_child(root)
	root.add_child(UIFactory.title("远程联机 · 房主权威同步", 30))
	root.add_child(UIFactory.label(
		"双方暗置诗句、同时亮牌；房主负责规则结算。原版 PeerJS 已升级为可自托管 WebSocket 中继，"
		+ "加入协议版本、顺序号、心跳、断线检测、房主提交校验和状态快照，减少丢包与不同步。",
		15, Color("#d8cdb7")
	))
	var build_panel := UIFactory.panel()
	root.add_child(build_panel)
	var build_label := UIFactory.label("", 16)
	var current := GameDB.get_current_build()
	build_label.text = "当前构筑：%s · %s\n携诗：%s\n起手%d / 每巡双方抽%d / 手牌上限%d" % [
		current.get("poet", ""), current.get("hero_id", ""),
		"、".join(current.get("titles", [])),
		current.get("stats", {}).get("initHand", 6),
		current.get("stats", {}).get("drawPerTurn", 2),
		current.get("stats", {}).get("handCap", 8)
	]
	build_panel.add_child(build_label)
	var server_row := HBoxContainer.new()
	root.add_child(server_row)
	var server_label := UIFactory.label("中继地址", 16)
	server_label.custom_minimum_size.x = 88
	server_row.add_child(server_label)
	server_input = LineEdit.new()
	UIFactory.style_input(server_input)
	server_input.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	server_input.text = NetworkManager.server_url
	server_input.placeholder_text = "wss://你的服务器/ 或 ws://127.0.0.1:8787"
	server_row.add_child(server_input)
	var room_row := HBoxContainer.new()
	root.add_child(room_row)
	var room_label := UIFactory.label("房间号", 16)
	room_label.custom_minimum_size.x = 88
	room_row.add_child(room_label)
	room_input = LineEdit.new()
	UIFactory.style_input(room_input)
	room_input.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	room_input.placeholder_text = "仅限 a-z / 0-9 / _ / -"
	room_input.text = "shi%d" % randi_range(1000, 9999)
	room_row.add_child(room_input)
	var actions := HBoxContainer.new()
	actions.alignment = BoxContainer.ALIGNMENT_CENTER
	root.add_child(actions)
	actions.add_child(UIFactory.button("创建房间", _host))
	actions.add_child(UIFactory.button("加入房间", _join, "jade"))
	actions.add_child(UIFactory.button("断开", func(): NetworkManager.close(), "danger"))
	actions.add_child(UIFactory.button("返回构筑", func(): _go("deck"), "ghost"))
	status_label = UIFactory.label("未连接", 17, Color("#9fe0b0"))
	status_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	root.add_child(status_label)
	root.add_child(UIFactory.separator())
	root.add_child(UIFactory.label(
		"部署提示：仓库内 server/relay_server.mjs 是联机中继。开发时可本机启动；公网游玩时将它部署到支持 WebSocket 的 Node 服务并在此填写 wss 地址。",
		14, Color("#a8cdff")
	))
	NetworkManager.status_changed.connect(_set_status)
	NetworkManager.peer_joined.connect(_on_peer_joined)
	NetworkManager.packet_received.connect(_on_packet)
	NetworkManager.disconnected.connect(func(reason): _set_status("已断开：" + reason))


func _host() -> void:
	if not _validate():
		return
	role = "host"
	var err := NetworkManager.host(server_input.text, room_input.text)
	if err != OK:
		_set_status("连接失败：%s" % error_string(err))


func _join() -> void:
	if not _validate():
		return
	role = "guest"
	var err := NetworkManager.join(server_input.text, room_input.text)
	if err != OK:
		_set_status("连接失败：%s" % error_string(err))


func _validate() -> bool:
	if not GameDB.valid_build():
		AppState.toast("请先在选将与藏诗阁备好至少 2 首诗")
		return false
	if NetworkManager.sanitize_code(room_input.text).is_empty():
		AppState.toast("请输入有效房间号")
		return false
	return true


func _on_peer_joined() -> void:
	if role == "guest":
		NetworkManager.send_payload({"type": "hello", "build": GameDB.get_current_build()})
		_set_status("已连接房主，正在发送构筑…")
	else:
		_set_status("对方已加入，等待其构筑…")


func _on_packet(payload: Dictionary) -> void:
	if role == "host" and payload.get("type", "") == "hello":
		var foe_build: Dictionary = payload.get("build", {})
		if not GameDB.valid_build(foe_build):
			NetworkManager.send_payload({"type": "error", "message": "构筑不合法"})
			return
		AppState.start_online_host(GameDB.get_current_build(), foe_build)
		NetworkManager.send_payload({"type": "state", "snapshot": AppState.battle_engine.guest_state()})
	elif role == "guest" and payload.get("type", "") == "state":
		AppState.start_online_guest()
		AppState.battle_engine.apply_guest_state(payload.get("snapshot", {}))


func _set_status(text: String) -> void:
	status_label.text = text


func _go(screen: String) -> void:
	get_tree().call_group("app_router", "show_screen", screen)
