extends Control

const PAGES := [
	{
		"title": "一 · 六巡曲水对令",
		"body": "双方各有12点文心、最多3点风骨与2点雅兴。锋芒先由风骨抵挡，再扣文心；文心归零立即落败。\n\n一局最多6巡，每巡双方各吟一次。宴毕依次比较文心、落笔成章次数、剩余雅兴，通常10—15分钟结束。"
	},
	{
		"title": "二 · 承：把诗脉接下去",
		"body": "中央最后一句是当前诗脉。你的第一张牌自身色必须在它的“可承色”中；之后每张也要承接前一句。\n\n点击顺序就是吟诵顺序，系统不再替你排序。普通连吟最多3句；如果手中完全没有可承牌，选择1张弃掉并摸1张，即可换韵自由起句。"
	},
	{
		"title": "三 · 和：同声相应",
		"body": "对方连吟会逐句落下，每一句都可能开启响应窗口，但你在对方这一回合最多响应一次。打出与当前句同色的牌，就是“和句”。\n\n当前句与后续连吟照常成立，你的和句句效也会结算。和不会抢走中央诗脉，也不会取消三句引章；苏轼尤其擅长唱和。"
	},
	{
		"title": "四 · 驳：五行相克",
		"body": "花费1点雅兴，打出克制对方当前句的属性：金克木、木克土、土克水、水克火、火克金。\n\n驳会取消当前句效果、收回尚未落下的后续句、截断连吟，并让你的驳牌成为新的中央诗脉。前三句中任一句被驳都会取消引章；第四句不可驳，但仍可被和。"
	},
	{
		"title": "五 · 三句引章与落笔成章",
		"body": "同一回合按顺序打出同一首诗的第1、2、3句，且前三句都成功后，系统自动补出第4句：优先取手牌中的第4句，没有时才从诗囊取出，并在取后洗匀诗囊。任一句被驳都会取消引章；被和不会取消。\n\n补出的第4句正常发动句效，不可被驳但可以被和；同一次四句流程只触发一次成章。弃牌区与桌面上的诗句不参与引章；若前三句已令对手落败，不再补第4句。手中直接按序打出四句仍然有效，也不会重复成章。"
	},
	{
		"title": "六 · 八位诗人与构筑",
		"body": "李白长吟得雅兴；杜甫强化风骨；王维强化成章；白居易跨诗采思；贾岛换韵与寻句；高适驳句进攻；苏轼和句养气；李清照追逐雅题。\n\n每位诗人有三种人生形态并可分配3点属性。至少选2首、通常选4首组成16张实体牌组。联机保留房主权威暗置协议；当前兼容层将和/驳按“不应”结算，完整响应优先在单机与实体规则体验。"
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
