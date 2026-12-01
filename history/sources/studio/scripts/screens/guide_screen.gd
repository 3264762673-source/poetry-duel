extends Control

const PAGES := [
	{
		"title": "一 · 六巡曲水对令",
		"body": "双方各有18点文心、最多6点护势与2点雅兴。锋芒先由护势抵挡，再扣文心；文心归零立即落败。\n\n标准牌组固定4首诗、16张牌；双方起手6张，从第2巡起每巡同步抽2张，手牌上限8。一局最多6巡。"
	},
	{
		"title": "二 · 承：把诗脉接下去",
		"body": "中央最后一句是当前诗脉。你的第一张牌自身色必须在它的“可承色”中；之后每张也要承接前一句。\n\n点击顺序就是吟诵顺序，系统不再替你排序。普通连吟最多3句；如果手中完全没有可承牌，选择1张弃掉并摸1张，即可换韵自由起句。"
	},
	{
		"title": "三 · 和：同声相应",
		"body": "对方连吟会逐句落下，每一句都可能开启响应窗口，但你在对方这一回合最多响应一次。打出与当前句同色的牌，就是“和句”。\n\n当前句与后续连吟照常成立，你的和句句效也会结算。和不会抢走中央诗脉，也不会抹去已写入的诗稿。"
	},
	{
		"title": "四 · 驳：五行相克",
		"body": "花费1点雅兴，打出克制对方当前句的属性：金克木、木克土、土克水、水克火、火克金。\n\n驳会取消当前句效果、收回尚未落下的后续句、截断连吟，并让你的驳牌成为新的中央诗脉。未落定的句不会写入诗稿；普通第四句也和其他句一样可以被和或被驳。"
	},
	{
		"title": "五 · 跨轮诗稿与落笔成章",
		"body": "每首诗的唯一诗句会跨轮写入诗稿；重复写入不会重复计数。诗稿累计3句时，系统只从诗囊检索一张尚未写入、且当前不在手中的缺句到手牌。检索受手牌上限和诗囊实际存牌限制，且绝不会自动打出。\n\n当诗稿累计到第4个唯一诗句时，整诗立即成章一次并发动专属绝技。直接四句连携与分散多巡落句都适用；同一首诗不会重复成章。先完成两首诗即达成双章胜利。"
	},
	{
		"title": "六 · 六位诗人与构筑",
		"body": "李白长吟得雅兴；杜甫强化护势；王维强化成章；白居易跨诗采思；贾岛换韵与寻句；高适驳句进攻。\n\n每位诗人有三种人生形态，但标准对局属性固定为起手6、每巡抽2、携诗4、手牌8。恰好选4首组成16张实体牌组。联机保留房主权威暗置协议；当前兼容层将和/驳按“不应”结算，完整响应优先在单机与实体规则体验。"
	}
]

var index := 0
var content_title: Label
var content_body: Label
var page_label: Label


func _ready() -> void:
	var center := CenterContainer.new()
	center.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	add_child(center)
	var panel := UIFactory.panel("raised")
	panel.custom_minimum_size = Vector2(1050, 650)
	center.add_child(panel)
	var root := VBoxContainer.new()
	root.add_theme_constant_override("separation", 18)
	panel.add_child(root)
	root.add_child(UIFactory.screen_header("上手教学 · 六页图解", "牢记承、和、驳、成章，三分钟掌握曲水对令"))
	var content_panel := UIFactory.panel("battle")
	content_panel.size_flags_vertical = Control.SIZE_EXPAND_FILL
	root.add_child(content_panel)
	var content_box := VBoxContainer.new()
	content_box.add_theme_constant_override("separation", 14)
	content_panel.add_child(content_box)
	content_title = UIFactory.title("", 25)
	content_box.add_child(content_title)
	content_body = UIFactory.label("", 18, Color("#eee1c4"))
	content_body.size_flags_vertical = Control.SIZE_EXPAND_FILL
	content_body.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	content_box.add_child(content_body)
	page_label = UIFactory.label("", 15, Color("#d8cdb7"))
	page_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	root.add_child(page_label)
	var actions := HBoxContainer.new()
	actions.alignment = BoxContainer.ALIGNMENT_CENTER
	root.add_child(actions)
	actions.add_child(UIFactory.button("← 上一页", _previous, "ghost"))
	actions.add_child(UIFactory.button("下一页 →", _next, "jade"))
	actions.add_child(UIFactory.button("这就开战", func(): _go("hero")))
	_render()


func _previous() -> void:
	index = posmod(index - 1, PAGES.size())
	_render()


func _next() -> void:
	index = (index + 1) % PAGES.size()
	_render()


func _render() -> void:
	content_title.text = PAGES[index]["title"]
	content_body.text = PAGES[index]["body"]
	page_label.text = "%d / %d" % [index + 1, PAGES.size()]


func _go(screen: String) -> void:
	get_tree().call_group("app_router", "show_screen", screen)
