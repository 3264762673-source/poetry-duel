extends Node

signal battle_started(mode: String)
signal toast_requested(message: String)

var battle_engine: BattleEngine
var battle_mode := "solo"
var online_role := ""
var return_screen := "home"


func start_solo() -> void:
	battle_mode = "solo"
	online_role = ""
	battle_engine = BattleEngine.new()
	battle_engine.setup_solo(GameDB.get_current_build())
	battle_started.emit(battle_mode)


func start_online_host(my_build: Dictionary, foe_build: Dictionary) -> void:
	battle_mode = "online"
	online_role = "host"
	battle_engine = BattleEngine.new()
	battle_engine.setup_online(my_build, foe_build)
	battle_started.emit(battle_mode)


func start_online_guest() -> void:
	battle_mode = "online"
	online_role = "guest"
	battle_engine = BattleEngine.new()
	battle_started.emit(battle_mode)


func toast(message: String) -> void:
	toast_requested.emit(message)
