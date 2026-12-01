extends Node

const SAMPLE_RATE := 22050
const PLAYER_COUNT := 10
const WUXING_FREQ := {
	"金": 293.66,
	"木": 329.63,
	"水": 440.0,
	"火": 392.0,
	"土": 261.63
}

var enabled := true
var _players: Array[AudioStreamPlayer] = []
var _cache: Dictionary = {}
var _cursor := 0


func _ready() -> void:
	var settings := ConfigFile.new()
	if settings.load("user://settings.cfg") == OK:
		enabled = bool(settings.get_value("audio", "sfx", true))
	for _index in PLAYER_COUNT:
		var player := AudioStreamPlayer.new()
		player.bus = "Master"
		add_child(player)
		_players.append(player)


func toggle() -> bool:
	enabled = not enabled
	var settings := ConfigFile.new()
	settings.load("user://settings.cfg")
	settings.set_value("audio", "sfx", enabled)
	settings.save("user://settings.cfg")
	if enabled:
		ui()
	return enabled


func ui() -> void:
	_tone("ui", 520.0, 0.09, 0.11, "triangle", 80.0)


func pick(color: String = "金") -> void:
	var frequency := float(WUXING_FREQ.get(color, 330.0))
	_tone("pick_%s" % color, frequency, 0.22, 0.16, "sine", frequency * 0.35)


func unpick() -> void:
	_tone("unpick", 245.0, 0.13, 0.11, "triangle", -75.0)


func confirm() -> void:
	_tone("confirm_a", 392.0, 0.22, 0.15, "triangle", 120.0)
	_tone("confirm_b", 587.0, 0.28, 0.10, "sine", 95.0)


func hit() -> void:
	_tone("hit", 105.0, 0.28, 0.25, "noise", -42.0)


func armor() -> void:
	_tone("armor", 720.0, 0.38, 0.12, "sine", 260.0)


func draw() -> void:
	_tone("draw", 1260.0, 0.15, 0.08, "noise", 520.0)


func mend() -> void:
	_tone("mend", 392.0, 0.42, 0.12, "sine", 150.0)


func seek() -> void:
	_tone("seek", 587.0, 0.34, 0.11, "triangle", 310.0)


func burst() -> void:
	_tone("burst_low", 82.0, 0.82, 0.24, "sine", 54.0)
	_tone("burst_high", 523.0, 0.64, 0.13, "triangle", 260.0)


func resonance() -> void:
	_tone("resonance_a", 440.0, 0.72, 0.10, "sine", 220.0)
	_tone("resonance_b", 659.0, 0.78, 0.08, "sine", 260.0)


func harmony() -> void:
	_tone("harmony_low", 392.0, 0.34, 0.10, "sine", 110.0)
	_tone("harmony_high", 587.0, 0.42, 0.08, "triangle", 80.0)


func refute() -> void:
	_tone("refute_cut", 132.0, 0.24, 0.22, "noise", -54.0)
	_tone("refute_seal", 740.0, 0.19, 0.09, "triangle", -260.0)


func exchange() -> void:
	_tone("exchange", 330.0, 0.28, 0.10, "triangle", -115.0)


func topic() -> void:
	_tone("topic", 659.0, 0.34, 0.09, "sine", 165.0)


func win() -> void:
	_tone("win_a", 523.0, 0.75, 0.12, "triangle", 270.0)
	_tone("win_b", 784.0, 0.92, 0.09, "sine", 260.0)


func lose() -> void:
	_tone("lose", 160.0, 1.15, 0.18, "sine", -88.0)


func _tone(key: String, frequency: float, duration: float, gain: float, wave: String, slide: float) -> void:
	if not enabled or _players.is_empty():
		return
	var cache_key := "%s_%.0f_%.2f" % [key, frequency, duration]
	if not _cache.has(cache_key):
		_cache[cache_key] = _make_stream(frequency, duration, gain, wave, slide)
	var player := _players[_cursor % _players.size()]
	_cursor += 1
	player.stop()
	player.stream = _cache[cache_key]
	player.play()


func _make_stream(frequency: float, duration: float, gain: float, wave: String, slide: float) -> AudioStreamWAV:
	var sample_count := maxi(1, int(SAMPLE_RATE * duration))
	var bytes := PackedByteArray()
	bytes.resize(sample_count * 2)
	var phase := 0.0
	var noise_seed := 712367
	for index in sample_count:
		var progress := float(index) / float(sample_count)
		var current_frequency := maxf(35.0, frequency + slide * progress)
		phase += TAU * current_frequency / float(SAMPLE_RATE)
		var envelope := minf(1.0, progress / 0.025) * pow(1.0 - progress, 2.25)
		var sample := 0.0
		if wave == "noise":
			noise_seed = int((noise_seed * 1103515245 + 12345) & 0x7fffffff)
			sample = (float(noise_seed % 65536) / 32768.0) - 1.0
			sample *= sin(phase * 0.22) * 0.35 + 0.65
		elif wave == "triangle":
			sample = asin(sin(phase)) * (2.0 / PI)
		else:
			sample = sin(phase) + sin(phase * 2.01) * 0.18
		var pcm := clampi(int(sample * envelope * gain * 32767.0), -32768, 32767)
		bytes.encode_s16(index * 2, pcm)
	var stream := AudioStreamWAV.new()
	stream.format = AudioStreamWAV.FORMAT_16_BITS
	stream.mix_rate = SAMPLE_RATE
	stream.stereo = false
	stream.data = bytes
	return stream
