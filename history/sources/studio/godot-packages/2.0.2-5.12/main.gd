extends Control

const WEB_FILES := [
	"index.html", "styles.css", "vfx.css", "game-data.js",
	"engine.js", "netcode.js", "vfx.js", "app.js", "README.md",
	"guidance.js"
]

@onready var status: Label = $Panel/Status
@onready var launch_button: Button = $Panel/Launch

var index_path := ""


func _ready() -> void:
	launch_button.pressed.connect(_launch)
	prepare_web_game()


func prepare_web_game() -> void:
	var target_dir := "user://web-5.12"
	DirAccess.make_dir_recursive_absolute(ProjectSettings.globalize_path(target_dir))
	for file_name in WEB_FILES:
		var source: String = "res://web-5.12/" + file_name
		var target: String = target_dir + "/" + file_name
		var bytes := FileAccess.get_file_as_bytes(source)
		if bytes.is_empty() and FileAccess.get_file_as_string(source).is_empty():
			status.text = "资源准备失败：" + file_name
			return
		var output := FileAccess.open(target, FileAccess.WRITE)
		if output == null:
			status.text = "无法写入本地游戏资源。"
			return
		output.store_buffer(bytes)
	index_path = ProjectSettings.globalize_path(target_dir + "/index.html")
	status.text = "内置资源已就绪。点击下方按钮开始游戏。"
	launch_button.disabled = false
	if "--smoke-test" in OS.get_cmdline_user_args():
		print("SMOKE 2.0.2 PASS: 5.12 web resources extracted")
		get_tree().quit()
		return
	_launch()


func _launch() -> void:
	if index_path.is_empty():
		return
	OS.shell_open(index_path)
