extends Node

signal status_changed(text: String)
signal connected(role: String, room_code: String)
signal disconnected(reason: String)
signal packet_received(payload: Dictionary)
signal peer_joined

const PROTOCOL_VERSION := 2
const DEFAULT_SERVER := "ws://127.0.0.1:8787"

var socket := WebSocketPeer.new()
var server_url := DEFAULT_SERVER
var room_code := ""
var role := ""
var is_online := false
var is_connecting := false
var _pending_action := ""
var _outbox: Array[Dictionary] = []
var _sequence := 0
var _last_receive_ms := 0
var _last_ping_ms := 0
var reconnect_token := ""


func _process(_delta: float) -> void:
	if not is_connecting and not is_online:
		return
	socket.poll()
	var state := socket.get_ready_state()
	if state == WebSocketPeer.STATE_OPEN:
		if is_connecting:
			is_connecting = false
			is_online = true
			_last_receive_ms = Time.get_ticks_msec()
			_send_control(_pending_action)
			connected.emit(role, room_code)
		while not _outbox.is_empty():
			_send_now(_outbox.pop_front())
		while socket.get_available_packet_count() > 0:
			_receive_packet(socket.get_packet().get_string_from_utf8())
		var now := Time.get_ticks_msec()
		if now - _last_ping_ms > 5000:
			_last_ping_ms = now
			_send_now({"type": "ping", "sent_at": now})
		if now - _last_receive_ms > 20000:
			close("连接超时")
	elif state == WebSocketPeer.STATE_CLOSED:
		var reason := socket.get_close_reason()
		var was_active := is_connecting or is_online
		is_connecting = false
		is_online = false
		if was_active:
			disconnected.emit(reason if not reason.is_empty() else "连接已关闭")


func host(url: String, code: String) -> Error:
	return _connect(url, code, "host", "create")


func join(url: String, code: String) -> Error:
	return _connect(url, code, "guest", "join")


func _connect(url: String, code: String, target_role: String, action: String) -> Error:
	close("")
	server_url = url.strip_edges() if not url.strip_edges().is_empty() else DEFAULT_SERVER
	room_code = sanitize_code(code)
	role = target_role
	_pending_action = action
	if room_code.is_empty():
		return ERR_INVALID_PARAMETER
	socket = WebSocketPeer.new()
	socket.handshake_headers = PackedStringArray(["X-PoemFight-Version: %s" % PROTOCOL_VERSION])
	var err := socket.connect_to_url(server_url)
	if err == OK:
		is_connecting = true
		status_changed.emit("正在连接联机中继…")
	return err


func sanitize_code(code: String) -> String:
	var regex := RegEx.new()
	regex.compile("[^a-z0-9_-]")
	return regex.sub(code.strip_edges().to_lower(), "", true).left(24)


func _send_control(action: String) -> void:
	_send_now({
		"type": action,
		"room": room_code,
		"protocol": PROTOCOL_VERSION,
		"token": reconnect_token
	})


func send_payload(payload: Dictionary) -> void:
	_sequence += 1
	var envelope := {
		"type": "relay",
		"room": room_code,
		"seq": _sequence,
		"payload": payload
	}
	if is_online and socket.get_ready_state() == WebSocketPeer.STATE_OPEN:
		_send_now(envelope)
	else:
		_outbox.append(envelope)
		if _outbox.size() > 32:
			_outbox.pop_front()


func _send_now(message: Dictionary) -> void:
	socket.send_text(JSON.stringify(message))


func _receive_packet(text: String) -> void:
	_last_receive_ms = Time.get_ticks_msec()
	var message = JSON.parse_string(text)
	if not message is Dictionary:
		return
	match message.get("type", ""):
		"created":
			reconnect_token = message.get("token", "")
			status_changed.emit("房间已创建，等待对方加入")
		"joined":
			reconnect_token = message.get("token", "")
			status_changed.emit("已加入房间")
		"peer_joined":
			status_changed.emit("对方已连接")
			peer_joined.emit()
		"relay":
			var payload = message.get("payload", {})
			if payload is Dictionary:
				packet_received.emit(payload)
		"pong":
			pass
		"error":
			status_changed.emit("联机错误：" + String(message.get("message", "未知错误")))


func close(reason: String = "主动断开") -> void:
	if socket.get_ready_state() == WebSocketPeer.STATE_OPEN:
		socket.close(1000, reason)
	is_online = false
	is_connecting = false
	_pending_action = ""
	_outbox.clear()
	if not reason.is_empty():
		disconnected.emit(reason)
