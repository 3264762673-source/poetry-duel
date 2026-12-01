from __future__ import annotations

from pathlib import Path
from typing import Iterable, Sequence

from docx import Document
from docx.enum.section import WD_SECTION
from docx.enum.table import WD_ALIGN_VERTICAL, WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_BREAK
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Inches, Pt, RGBColor


ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "规则书_DOCX"

# Preset: compact_reference_guide.
# Exact base tokens: Letter portrait, 1in margins, 0.492in header/footer,
# Calibri 11pt body, after 6pt, 1.25 line; H1 16/18/10, H2 13/14/7,
# H3 12/10/5; lists 0.187/0.375/0.188in; tables 9360 DXA,
# indent 120 DXA, cell margins 80/80/120/120.
# Named overrides: Chinese East-Asia fonts (Microsoft YaHei / SimSun),
# editorial-cover first page, and version-specific accent/fill colors.


def rgb(value: str) -> RGBColor:
    value = value.lstrip("#")
    return RGBColor(int(value[0:2], 16), int(value[2:4], 16), int(value[4:6], 16))


def set_run_font(run, size: float | None = None, bold: bool | None = None,
                 color: str | None = None, italic: bool | None = None,
                 east_asia: str = "Microsoft YaHei", latin: str = "Calibri"):
    run.font.name = latin
    rpr = run._element.get_or_add_rPr()
    fonts = rpr.rFonts
    if fonts is None:
        fonts = OxmlElement("w:rFonts")
        rpr.insert(0, fonts)
    fonts.set(qn("w:ascii"), latin)
    fonts.set(qn("w:hAnsi"), latin)
    fonts.set(qn("w:eastAsia"), east_asia)
    if size is not None:
        run.font.size = Pt(size)
    if bold is not None:
        run.bold = bold
    if italic is not None:
        run.italic = italic
    if color:
        run.font.color.rgb = rgb(color)


def set_cell_shading(cell, fill: str):
    tc_pr = cell._tc.get_or_add_tcPr()
    shd = tc_pr.find(qn("w:shd"))
    if shd is None:
        shd = OxmlElement("w:shd")
        tc_pr.append(shd)
    shd.set(qn("w:fill"), fill.lstrip("#"))


def set_paragraph_shading(paragraph, fill: str, border: str | None = None):
    ppr = paragraph._p.get_or_add_pPr()
    shd = ppr.find(qn("w:shd"))
    if shd is None:
        shd = OxmlElement("w:shd")
        ppr.append(shd)
    shd.set(qn("w:fill"), fill.lstrip("#"))
    if border:
        pbdr = ppr.find(qn("w:pBdr"))
        if pbdr is None:
            pbdr = OxmlElement("w:pBdr")
            ppr.append(pbdr)
        left = OxmlElement("w:left")
        left.set(qn("w:val"), "single")
        left.set(qn("w:sz"), "18")
        left.set(qn("w:space"), "8")
        left.set(qn("w:color"), border.lstrip("#"))
        pbdr.append(left)


def set_repeat_table_header(row):
    tr_pr = row._tr.get_or_add_trPr()
    tbl_header = OxmlElement("w:tblHeader")
    tbl_header.set(qn("w:val"), "true")
    tr_pr.append(tbl_header)


def configure_table_geometry(table, widths_dxa: Sequence[int], indent_dxa: int = 120):
    total = sum(widths_dxa)
    table.alignment = WD_TABLE_ALIGNMENT.LEFT
    table.autofit = False
    tbl_pr = table._tbl.tblPr
    for tag, attrs in (
        ("w:tblW", {"w:w": str(total), "w:type": "dxa"}),
        ("w:tblInd", {"w:w": str(indent_dxa), "w:type": "dxa"}),
        ("w:tblLayout", {"w:type": "fixed"}),
    ):
        old = tbl_pr.find(qn(tag))
        if old is not None:
            tbl_pr.remove(old)
        node = OxmlElement(tag)
        for key, val in attrs.items():
            node.set(qn(key), val)
        tbl_pr.append(node)
    grid = table._tbl.tblGrid
    for child in list(grid):
        grid.remove(child)
    for width in widths_dxa:
        col = OxmlElement("w:gridCol")
        col.set(qn("w:w"), str(width))
        grid.append(col)
    for row in table.rows:
        for idx, cell in enumerate(row.cells):
            tc_pr = cell._tc.get_or_add_tcPr()
            tc_w = tc_pr.find(qn("w:tcW"))
            if tc_w is None:
                tc_w = OxmlElement("w:tcW")
                tc_pr.append(tc_w)
            tc_w.set(qn("w:w"), str(widths_dxa[idx]))
            tc_w.set(qn("w:type"), "dxa")
            cell.width = Inches(widths_dxa[idx] / 1440)
            mar = tc_pr.find(qn("w:tcMar"))
            if mar is None:
                mar = OxmlElement("w:tcMar")
                tc_pr.append(mar)
            for side, value in (("top", 80), ("bottom", 80), ("start", 120), ("end", 120)):
                node = mar.find(qn(f"w:{side}"))
                if node is None:
                    node = OxmlElement(f"w:{side}")
                    mar.append(node)
                node.set(qn("w:w"), str(value))
                node.set(qn("w:type"), "dxa")


def add_page_field(paragraph):
    run = paragraph.add_run()
    fld_begin = OxmlElement("w:fldChar")
    fld_begin.set(qn("w:fldCharType"), "begin")
    instr = OxmlElement("w:instrText")
    instr.set(qn("xml:space"), "preserve")
    instr.text = " PAGE "
    fld_sep = OxmlElement("w:fldChar")
    fld_sep.set(qn("w:fldCharType"), "separate")
    text = OxmlElement("w:t")
    text.text = "1"
    fld_end = OxmlElement("w:fldChar")
    fld_end.set(qn("w:fldCharType"), "end")
    for node in (fld_begin, instr, fld_sep, text, fld_end):
        run._r.append(node)
    set_run_font(run, size=9, color="#74716B")


def add_numbering(doc: Document, ordered: bool) -> int:
    numbering = doc.part.numbering_part.element
    abstract_ids = [int(x.get(qn("w:abstractNumId"))) for x in numbering.findall(qn("w:abstractNum"))]
    num_ids = [int(x.get(qn("w:numId"))) for x in numbering.findall(qn("w:num"))]
    abstract_id = max(abstract_ids, default=-1) + 1
    num_id = max(num_ids, default=0) + 1
    abstract = OxmlElement("w:abstractNum")
    abstract.set(qn("w:abstractNumId"), str(abstract_id))
    multi = OxmlElement("w:multiLevelType")
    multi.set(qn("w:val"), "singleLevel")
    abstract.append(multi)
    lvl = OxmlElement("w:lvl")
    lvl.set(qn("w:ilvl"), "0")
    start = OxmlElement("w:start")
    start.set(qn("w:val"), "1")
    num_fmt = OxmlElement("w:numFmt")
    num_fmt.set(qn("w:val"), "decimal" if ordered else "bullet")
    lvl_text = OxmlElement("w:lvlText")
    lvl_text.set(qn("w:val"), "%1." if ordered else "•")
    suff = OxmlElement("w:suff")
    suff.set(qn("w:val"), "tab")
    ppr = OxmlElement("w:pPr")
    tabs = OxmlElement("w:tabs")
    tab = OxmlElement("w:tab")
    tab.set(qn("w:val"), "num")
    tab.set(qn("w:pos"), "540")
    tabs.append(tab)
    ind = OxmlElement("w:ind")
    ind.set(qn("w:left"), "540")
    ind.set(qn("w:hanging"), "270")
    spacing = OxmlElement("w:spacing")
    spacing.set(qn("w:after"), "80")
    spacing.set(qn("w:line"), "300")
    spacing.set(qn("w:lineRule"), "auto")
    ppr.extend([tabs, ind, spacing])
    lvl.extend([start, num_fmt, lvl_text, suff, ppr])
    abstract.append(lvl)
    numbering.append(abstract)
    num = OxmlElement("w:num")
    num.set(qn("w:numId"), str(num_id))
    abstract_ref = OxmlElement("w:abstractNumId")
    abstract_ref.set(qn("w:val"), str(abstract_id))
    num.append(abstract_ref)
    numbering.append(num)
    return num_id


class Manual:
    def __init__(self, title: str, version: str, subtitle: str, accent: str, dark: str, fill: str):
        self.doc = Document()
        self.title = title
        self.version = version
        self.subtitle = subtitle
        self.accent = accent
        self.dark = dark
        self.fill = fill
        self.bullet_id = add_numbering(self.doc, False)
        self.number_id = add_numbering(self.doc, True)
        self._configure()

    def _configure(self):
        sec = self.doc.sections[0]
        sec.page_width = Inches(8.5)
        sec.page_height = Inches(11)
        sec.top_margin = sec.bottom_margin = Inches(1)
        sec.left_margin = sec.right_margin = Inches(1)
        sec.header_distance = sec.footer_distance = Inches(0.492)
        sec.different_first_page_header_footer = True
        normal = self.doc.styles["Normal"]
        normal.font.name = "Calibri"
        normal.font.size = Pt(11)
        normal._element.rPr.rFonts.set(qn("w:eastAsia"), "Microsoft YaHei")
        normal.paragraph_format.space_before = Pt(0)
        normal.paragraph_format.space_after = Pt(6)
        normal.paragraph_format.line_spacing = 1.25
        for name, size, before, after, color in (
            ("Heading 1", 16, 18, 10, self.accent),
            ("Heading 2", 13, 14, 7, self.accent),
            ("Heading 3", 12, 10, 5, self.dark),
        ):
            style = self.doc.styles[name]
            style.font.name = "Calibri"
            style.font.size = Pt(size)
            style.font.bold = True
            style.font.color.rgb = rgb(color)
            style._element.rPr.rFonts.set(qn("w:eastAsia"), "Microsoft YaHei")
            style.paragraph_format.space_before = Pt(before)
            style.paragraph_format.space_after = Pt(after)
            style.paragraph_format.keep_with_next = True
        header = sec.header.paragraphs[0]
        header.alignment = WD_ALIGN_PARAGRAPH.LEFT
        header.paragraph_format.space_after = Pt(0)
        run = header.add_run(f"{self.title}  |  {self.version}")
        set_run_font(run, 8.5, True, "#74716B")
        footer = sec.footer.paragraphs[0]
        footer.alignment = WD_ALIGN_PARAGRAPH.RIGHT
        prefix = footer.add_run("诗牌规则书  ·  ")
        set_run_font(prefix, 8.5, False, "#74716B")
        add_page_field(footer)

    def cover(self, edition_note: str, stats: str):
        p = self.doc.add_paragraph()
        p.paragraph_format.space_before = Pt(108)
        p.paragraph_format.space_after = Pt(18)
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        r = p.add_run("COMPLETE RULEBOOK")
        set_run_font(r, 10, True, self.accent, east_asia="Microsoft YaHei")
        p = self.doc.add_paragraph()
        p.paragraph_format.space_after = Pt(8)
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        r = p.add_run(self.title)
        set_run_font(r, 30, True, self.dark, east_asia="SimSun")
        p = self.doc.add_paragraph()
        p.paragraph_format.space_after = Pt(22)
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        r = p.add_run(self.subtitle)
        set_run_font(r, 15, False, self.accent, east_asia="SimSun")
        p = self.doc.add_paragraph()
        p.paragraph_format.left_indent = Inches(1.1)
        p.paragraph_format.right_indent = Inches(1.1)
        p.paragraph_format.space_before = Pt(12)
        p.paragraph_format.space_after = Pt(14)
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        set_paragraph_shading(p, self.fill, self.accent)
        r = p.add_run(stats)
        set_run_font(r, 11, True, self.dark)
        p = self.doc.add_paragraph()
        p.paragraph_format.space_before = Pt(70)
        p.paragraph_format.space_after = Pt(5)
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        r = p.add_run(edition_note)
        set_run_font(r, 10.5, False, "#55524D")
        p = self.doc.add_paragraph()
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        r = p.add_run("规则审定依据：网页实际数据、引擎与联机代码")
        set_run_font(r, 9, False, "#74716B")
        self.doc.add_page_break()

    def h1(self, text: str):
        return self.doc.add_heading(text, level=1)

    def h2(self, text: str):
        return self.doc.add_heading(text, level=2)

    def h3(self, text: str):
        return self.doc.add_heading(text, level=3)

    def p(self, text: str, bold_lead: str | None = None):
        p = self.doc.add_paragraph()
        if bold_lead and text.startswith(bold_lead):
            r = p.add_run(bold_lead)
            set_run_font(r, 11, True, self.dark)
            r = p.add_run(text[len(bold_lead):])
            set_run_font(r, 11)
        else:
            r = p.add_run(text)
            set_run_font(r, 11)
        return p

    def note(self, label: str, text: str, tone: str | None = None):
        p = self.doc.add_paragraph()
        p.paragraph_format.left_indent = Inches(0.08)
        p.paragraph_format.right_indent = Inches(0.08)
        p.paragraph_format.space_before = Pt(7)
        p.paragraph_format.space_after = Pt(9)
        set_paragraph_shading(p, self.fill, tone or self.accent)
        r = p.add_run(f"{label}  ")
        set_run_font(r, 10.5, True, tone or self.accent)
        r = p.add_run(text)
        set_run_font(r, 10.5, False, self.dark)
        return p

    def list(self, items: Iterable[str], ordered: bool = False):
        num_id = self.number_id if ordered else self.bullet_id
        for item in items:
            p = self.doc.add_paragraph()
            p.paragraph_format.space_after = Pt(4)
            p.paragraph_format.line_spacing = 1.25
            ppr = p._p.get_or_add_pPr()
            num_pr = OxmlElement("w:numPr")
            ilvl = OxmlElement("w:ilvl")
            ilvl.set(qn("w:val"), "0")
            num = OxmlElement("w:numId")
            num.set(qn("w:val"), str(num_id))
            num_pr.extend([ilvl, num])
            ppr.append(num_pr)
            r = p.add_run(item)
            set_run_font(r, 11)

    def table(self, headers: Sequence[str], rows: Sequence[Sequence[str]], widths: Sequence[int]):
        table = self.doc.add_table(rows=1, cols=len(headers))
        table.style = "Table Grid"
        configure_table_geometry(table, widths)
        for idx, text in enumerate(headers):
            cell = table.rows[0].cells[idx]
            cell.vertical_alignment = WD_ALIGN_VERTICAL.CENTER
            set_cell_shading(cell, self.fill)
            p = cell.paragraphs[0]
            p.paragraph_format.space_after = Pt(0)
            r = p.add_run(text)
            set_run_font(r, 9.5, True, self.dark)
        set_repeat_table_header(table.rows[0])
        for row_index, values in enumerate(rows):
            cells = table.add_row().cells
            for idx, value in enumerate(values):
                cells[idx].vertical_alignment = WD_ALIGN_VERTICAL.CENTER
                p = cells[idx].paragraphs[0]
                p.paragraph_format.space_after = Pt(0)
                r = p.add_run(str(value))
                set_run_font(r, 9.2, idx == 0, self.dark if idx == 0 else "#393734")
                if row_index % 2 == 1:
                    set_cell_shading(cells[idx], "FAFAF8")
        spacer = self.doc.add_paragraph()
        spacer.paragraph_format.space_after = Pt(3)
        return table

    def page_break(self):
        self.doc.add_page_break()

    def navigation(self, sections: Sequence[str]):
        self.h1("阅读导航")
        self.note("建议", "第一次阅读先看“30秒上手—完整流程—核心交互—胜利条件”；设计、制卡和联机开发再阅读字段附录。")
        self.list(sections, ordered=True)
        self.page_break()

    def save(self, filename: str):
        OUT.mkdir(parents=True, exist_ok=True)
        path = OUT / filename
        self.doc.core_properties.title = self.title
        self.doc.core_properties.subject = self.subtitle
        self.doc.core_properties.author = "诗牌项目组"
        self.doc.core_properties.keywords = f"诗牌,{self.version},规则书,卡牌游戏"
        self.doc.save(path)
        return path


def build_510() -> Path:
    m = Manual("诗牌 5.10", "规则集 5.10", "曲水对令 · 承、和、驳与三句引章", "#B8860B", "#2B2A27", "#F4EEDB")
    m.cover("版本日期：2026年8月 · 与 web-5.10 实际规则一致", "8位诗人  ·  80首诗  ·  320张句牌  ·  6巡封笔")
    m.navigation([
        "30秒上手与术语尺度", "构筑与开局", "卡面字段", "回合与逐句结算", "承、和、驳", "三句引章与成章",
        "句效、资源、雅题与换韵", "形态、研习与八位诗人", "胜利条件", "远程联机", "完整字段附录", "速查与常见误解",
    ])

    m.h1("1. 30秒上手")
    m.p("目标：用诗句造成冲击，把对手文心降至0；若六巡结束仍无人归零，就按文心、成章数、雅兴依次比较。", "目标：")
    m.list([
        "承：上一句的“可接诗印”包含你的牌的“自身诗印”，即可接着吟诵。",
        "和：对手落句时，用同色牌回应；和牌与目标牌效果都生效，连携不断。",
        "驳：花1雅兴，用克制目标五行的牌取消该句并截断连携。",
        "章：同一首诗第1、2、3句全部通过反制后，系统自动引出第4句；完整四句触发整诗绝技。",
    ])
    m.note("一句话流程", "摸1 → 选1至3句合法连携（或完整四句）→ 每句开放一次响应窗口 → 逐句结算 → 留下公共题句 → 换边。")
    m.h2("回合、巡、局")
    m.table(["单位", "定义", "刷新内容"], [
        ["行动回合", "一名玩家从摸牌到连携结算结束", "响应机会、杜甫每回合首次守"],
        ["巡", "先手与后手各完成一个行动回合", "雅题、锋形、苏轼每巡首次和"],
        ["局", "从起手到文心归零或第6巡封笔", "次数型研习与多数诗人首次能力"],
    ], [1600, 4200, 3560])

    m.h1("2. 构筑与开局")
    m.h2("合法构筑")
    m.list([
        "选择1位诗人、该诗人的1种形态。",
        "在锐意、持正、灵犀中恰好投入3点；单系0至2点。",
        "选择该诗人的4首不同诗；每首4句，组成固定16张诗囊。",
    ])
    m.h2("开局资源")
    m.table(["资源", "初始", "上限", "作用"], [
        ["文心", "12", "12", "核心生命；归零败北"], ["风骨", "按构筑", "3", "先于文心抵挡冲击"],
        ["雅兴", "1", "2", "支付驳句；由雅题、成章和能力补充"], ["手牌", "5", "7", "先手第一回合仍正常摸1"],
    ], [1400, 1400, 1400, 5160])
    m.p("开局风骨 = 守形1 + 持正点数 + 杜甫额外1，合计最多3。双方洗切诗囊、各摸5张，随机公开首巡雅题。公共题句为空，先手自由起句。")

    m.page_break()
    m.h1("3. 卡面字段")
    m.table(["字段", "位置/数据名", "规则作用"], [
        ["诗人", "poet", "与诗名共同确定完整诗身份；决定被动"], ["诗名", "poem", "用于跨诗、寻句、引章与成章"],
        ["句序", "lineNo（1–4）", "第4句基础值为2且不可被驳"], ["诗句", "verse", "卡牌正文与识别信息"],
        ["自身诗印", "color", "金、木、水、火、土；用于承、和、驳"], ["可接诗印", "accept", "下一张自身色必须包含于此"],
        ["句效", "type/originalType", "归一为锋、守、采、养；seek仍保留寻句差异"], ["意境", "tags", "命中本巡雅题"],
        ["整诗资料", "full.name/full.ops", "完整四句后发动至多两类奖励"],
    ], [1700, 2100, 5560])
    m.note("判断方向", "永远判断“上一句.accept 是否包含下一句.color”。自由起句只豁免本次连携的第一句。")

    m.h1("4. 完整行动与逐句结算")
    m.list([
        "回合开始：清空本回合响应标记；主动方摸1张，手牌最多7。",
        "检查首句：若无牌可承公共题句，王维可自动发动一次免弃；否则必须弃1张换韵并自由起句。",
        "提交：一次提交1至3句，或同诗严格第1至第4句；所有相邻连接都必须合法。不能主动空过。",
        "逐句：当前句进入响应窗口。若和，先结和牌，再结目标；若驳，取消目标并立即截断；若不响应，直接结目标。",
        "目标结算：基础句效 → 雅题 → 贾岛相邻被动 → 旧公共题句离场 → 当前句成为新题句 → 若为第4句则成章。",
        "收句：整组未被驳且成功落下至少2句，追加文势1；再结算李白、白居易、贾岛等收句能力。",
        "终局检查后换对手。后手结束时换巡与雅题；第6巡后手结束改为封笔比分。",
    ], ordered=True)

    m.h1("5. 承、和、驳")
    m.table(["交互", "条件", "消耗", "结果"], [
        ["承", "上一句accept含下一句color", "无", "合法继续连携"],
        ["和", "响应牌与目标同色；本回合未响应", "无", "和牌先结算并弃置；目标照常；不夺题句"],
        ["驳", "响应牌克目标；有1雅兴；目标不是第4句", "1雅兴", "驳牌不发动句效但可中雅题；取消目标、退回后续牌、夺题并截断"],
        ["过", "主动选择不响应", "无", "不消耗本回合响应权，可等待后续句"],
    ], [1100, 2600, 1300, 4360])
    m.p("五行相克：金克木、木克土、土克水、水克火、火克金。相克只直接服务于“驳”，不会自动提升普通伤害。")
    m.note("响应次数", "防守方在对手整个行动回合中最多成功和或驳1次，两者共用次数；第4句可和不可驳。")

    m.page_break()
    m.h1("6. 三句引章与成章")
    m.list([
        "引章前提：一次提交同一诗人的同一首诗，严格第1、2、3句；三句全部成功结算且未被驳。",
        "查找顺序：优先从手牌，其次从诗囊移出第4句。末句在弃牌或公共题句时，引章失败。",
        "自动末句不算摸牌，不受手牌上限；照常开和句窗口、结算2点基础句效，但不能被驳。",
        "完整四句也可直接从手牌提交，但仍需首句承题、句间连接均合法。",
        "第4句基础句效结算后才成章：成章数+1、雅兴+1（最多2）、发动整诗绝技。",
    ])
    m.h2("整诗绝技归一")
    m.p("按 full.ops 的顺序取最多两个不同效果家族；原 op.value 不采用，固定奖励为锋2、守2、采1、养2。若没有有效操作，则使用末句所属家族。")

    m.h1("7. 句效、资源、雅题与换韵")
    m.table(["句效", "基础效果", "第1–3句", "第4句", "旧类型归一"], [
        ["锋", "冲击对手，先风骨后文心", "1", "2", "attack/pierce/chainatk/shred/edge"],
        ["守", "获得风骨，最多3", "1", "2", "defense/shield/guard"],
        ["采", "补牌至手牌，最多7", "1", "2", "draw/seek/inspire"],
        ["养", "恢复文心，最多12", "1", "2", "mend/healing/heal"],
    ], [900, 2850, 1100, 1100, 3410])
    m.p("寻句（seek）属于采，但先从诗囊检索同诗牌，不足再普通摸牌；寻句牌成为公共题句后若被新题句替换，且原所有者手牌未满，则回到手中。")
    m.h2("雅题")
    m.list([
        "每巡随机1个意境标签；每名玩家每巡最多领取1次雅题奖励。",
        "普通句、和牌、驳牌都可命中；雅兴+1但不超过2。",
        "即使雅兴已满，首次命中仍锁定本巡领取资格；之后花费雅兴不能再靠第二张同题补领。",
        "驳先支付雅兴，再判驳牌雅题，因此可能当场补回1。",
    ])
    m.h2("换韵")
    m.p("回合开始若没有任何可承首句，必须弃1张手牌，然后本回合自由起句；不扣文心、不额外摸牌。王维每局第一次可免弃并获得1风骨。")

    m.page_break()
    m.h1("8. 形态与研习")
    m.table(["项目", "规则", "刷新周期"], [
        ["锋形", "每巡首次锋类句效伤害+1；锋牌和句也会消耗", "每巡"],
        ["守形", "开局风骨+1", "仅开局"], ["和形", "本局第一次成功和句后额外摸1", "每局一次"],
        ["锐意N", "每局前N次锋类句效各+1", "用完不刷新"], ["持正N", "开局风骨+N", "仅开局"],
        ["灵犀N", "每局前N次成功和句后各摸1", "用完不刷新"],
    ], [1400, 5900, 2060])
    m.h1("9. 八位诗人")
    poet_rows = [
        ["李白·酒剑豪情", "自己连携未被驳且实际结算至少3句：雅兴+1并追加1冲击。"],
        ["杜甫·广厦沉吟", "开局风骨+1；每个行动回合首次守值+1并养气1，和句时也可触发。"],
        ["王维·行到水穷", "每局一次，无合法承牌时自动免弃、自由起句并获得1风骨。"],
        ["白居易·歌行流转", "自己提交至少两首不同诗且未被驳：收句摸1；本局首次再得1风骨。"],
        ["贾岛·一字推敲", "每回合首次同诗相邻句追加2冲击；若未触发且三句以上未被驳，收句追加2。"],
        ["高适·边塞铁马", "本局前两次成功驳句，各对原出牌者追加2冲击，风骨可挡。"],
        ["苏轼·一蓑烟雨", "每巡首次成功和句+1风骨；本局首次和句另摸1并养气1。"],
        ["李清照·雁字回时", "本局第一次自己的当前句被驳：摸1、风骨+1、雅兴+1、养气2；驳仍成立。"],
    ]
    m.table(["诗人·被动", "精确规则"], poet_rows, [2600, 6760])

    m.h1("10. 胜利条件")
    m.list([
        "即时：结算到终局检查点时，一方文心为0，对手获胜；风骨只挡伤，不计比分。",
        "封笔：第6巡必须等先手、后手都完成行动后才比较。",
        "第一级比较剩余文心；高者胜。相同才进入下一项。",
        "第二级比较成章数；高者胜。相同才进入下一项。",
        "第三级比较当前雅兴；高者胜。三项全同才平局。",
    ], ordered=True)
    m.note("不是失败条件", "诗囊为空、手牌为空、弃牌数量、换韵次数、累计伤害、超时或断线本身都不直接判负；5.10没有疲劳伤害。", "#9A3E32")

    m.page_break()
    m.h1("11. 远程联机")
    m.p("联机不改变战斗规则。房主持有完整权威状态，客方只提交 commit、exchange、response、pass_response 指令；房主重新校验阶段、turnToken、牌权、ID、连接与响应条件。")
    m.table(["项目", "5.10实现"], [
        ["传输", "WebSocket中继，协议2；游戏版本必须为5.10"], ["隐藏信息", "客方只见自己的手牌；双方诗囊与房主手牌隐藏"],
        ["序号", "relay seq、stateSeq、commandSeq递增；turnToken拒绝过期动作"], ["连接", "10秒连接超时；每8秒ping，25秒无pong关闭"],
        ["行动计时", "客方45秒未行动由房主AI托管"], ["响应计时", "远程客方12秒自动过；单机/房主本机8秒自动过"],
        ["断线", "权威局面暂停，不直接判胜负；主动退出者本地销毁并发送abort"],
    ], [1900, 7460])

    m.h1("12. 完整字段附录")
    m.h2("构筑与卡牌")
    m.table(["对象", "字段", "说明"], [
        ["build", "poet / form / talents / poems", "诗人、形态、三系研习、四首诗名"],
        ["card", "id / owner", "每局唯一实体ID与归属方"], ["card", "poet / poem / poemIndex", "完整诗身份与数据序号"],
        ["card", "lineNo / maxLine / verse", "句序、总句数、正文"], ["card", "color / accept", "自身诗印与可接诗印数组"],
        ["card", "type / originalType / originalValue", "旧类型与原值；5.10基础值按句序"], ["card", "tags / full", "雅题标签与整诗资料"],
        ["raw card", "value / extraAccept", "源卡旧数值与额外接色；value保留但基础值不采用"],
    ], [1600, 3000, 4760])
    m.h2("诗、诗池与兼容字段")
    m.table(["字段", "5.10状态"], [
        ["poem.title / tags / cards", "生效"], ["full.name / full.ops", "生效；ops原value忽略，归一奖励"],
        ["full.resonanceTag / resonanceOps", "4.7兼容保留；5.10不触发旧共鸣"], ["pool.poet / poems / profile / forms", "生效"],
        ["pool.identity / heroes / heroes.base", "叙事或4.7兼容；5.10构筑实际使用forms"],
        ["DATA version/sourceVersion/wuxing/colorHex/allTags", "版本、来源、五行、表现色与雅题池"],
        ["DATA fxMeta/effectMap/styleMeta/profiles/pools", "旧显示兼容、效果归一、形态、角色、诗池"],
    ], [3600, 5760])
    m.h2("对局状态与统计")
    m.table(["对象", "字段"], [
        ["game", "id, round, active, phase, over, paused, locked, freeStart, selected, queue, current, table, history, logs"],
        ["响应/雅题", "responseUsed, responseSeconds, responseDeadline, topic, topicClaimed"],
        ["turnPlan", "actorKey, cards, resolved, complete, mixed, interrupted, autoFourthEligible, autoFourthTriggered"],
        ["side", "heart, maxHeart, guard, elegance, deck, hand, discard, talents, talentEdgeLeft, talentHarmonyLeft, flags, stats"],
        ["stats", "played, damage, blocked, healed, full, harmony, refute, topics, exchanged, autoChapter, autoFromDeck"],
        ["终局/联机", "turnToken, startedAt, finishedAt, winner, resultReason, netHost, netGuest"],
    ], [1900, 7460])

    m.page_break()
    m.h1("13. 速查与常见误解")
    m.table(["误解", "正确规则"], [
        ["第四句完全不能响应", "第四句不可驳，但仍可同色和"], ["驳牌也发动锋守采养", "驳牌不发动自身句效，但可命中雅题并夺取公共题句"],
        ["按过就失去响应机会", "过不消耗；成功和或驳才消耗本回合唯一机会"], ["三句引章一定成功", "第4句必须仍在手牌或诗囊，且前三句不能被驳"],
        ["旧value就是5.10数值", "第1–3句统一1，第4句统一2；旧value仅保留"], ["六巡把三项相加", "严格按文心→成章→雅兴逐级比较"],
        ["牌库空就输", "只有文心归零或六巡封笔决定胜负"], ["断线自动判胜", "断线只暂停权威局面"],
    ], [3200, 6160])
    m.note("实体版提示", "从实体诗囊检索第四句或寻句牌后，应重新洗切诗囊；网页由权威牌序直接移出。")
    return m.save("诗牌5.10_曲水对令_完整规则书.docx")


def build_512() -> Path:
    m = Manual("诗战 5.12", "4.7规则锁定", "千秋诗宴 · 4.7视觉重制版", "#9A3E32", "#242220", "#F5E8E4")
    m.cover("版本日期：2026年8月 · 5.12仅重制表现层，不改变4.7规则", "6位诗人  ·  18种形态  ·  72首诗  ·  288张句牌")
    m.navigation([
        "版本定位与30秒上手", "构筑、形态与轻装锐气", "卡面和连接字段", "轮次、提交与结算", "八类句牌效果",
        "伤害、牌库生命与胜负", "整诗绝技与共鸣", "六位诗人被动", "PeerJS远程联机", "工坊与本地数据", "字段附录", "速查与版本辨析",
    ])

    m.h1("1. 版本定位与30秒上手")
    m.note("规则锁", "5.12是4.7视觉重制版：UI、Shader、转场、音效、卡牌反馈和居中提示全部升级，但卡池、数值、构筑、AI、胜负、工坊和PeerJS协议不变。")
    m.p("目标：通过句牌效果消耗对手的“命”。命不是独立血条，而是牌库与手牌的合计存量；两者同时为空时败北。", "目标：")
    m.list([
        "每轮玩家和对手分别暗置0至4张牌；可以直接空过。",
        "多张牌必须能重新排列成一条合法颜色链：上一张可接色包含下一张自身色。",
        "双方提交后依次结算每张句牌；护甲、抽牌、破军、归卷、寻句、势、裂甲各保留独立规则。",
        "一次齐出同诗1至4句且形成合法链，才触发该诗整诗绝技；每首诗每局仅一次。",
    ])
    m.note("与5.10最重要的区别", "5.12没有公共题句、承/和/驳响应、雅兴、文心12或六巡封笔。它是双方暗置提交、牌库即生命的4.7规则。", "#9A3E32")

    m.h1("2. 构筑、形态与轻装锐气")
    m.h2("规模与选择")
    m.list([
        "6位诗人，每人3种形态、12首诗；全池72首诗、288张句牌。",
        "选择1位诗人、1种形态；自由分配3点属性；至少携带2首诗，不超过当前携诗上限。",
        "每首诗4张，因此常见牌库为8、12或16张。工坊可编辑默认卡池，但不会改变规则结构。",
    ])
    m.h2("三类基础形态")
    m.table(["形态档", "起手", "每轮回抽", "携诗上限", "手牌上限", "特点"], [
        ["迅捷型", "6", "3", "3", "7", "起手与回抽多，牌库较薄"],
        ["均衡型", "5", "2", "4", "7", "资源与诗池平衡"],
        ["厚积型", "4", "1", "4", "9", "回抽慢，手牌容量高"],
    ], [1500, 1050, 1500, 1500, 1350, 2460])
    m.h2("自由加点")
    m.table(["属性", "允许范围", "含义"], [
        ["起手", "3–7", "第1轮开始时抽取数量"], ["回抽", "1–4", "每轮双方结算后抽牌数量"],
        ["携诗", "2–4", "可选择的诗篇数量"], ["手牌上限", "5–9", "抽牌、寻句等进入手牌的容量"],
    ], [1800, 1800, 5760])
    m.note("兼容修复", "4.7切换诗人/形态时会漏掉handCap加点字段，5.12只在点击前把缺失值补为0；3点总额、范围和战斗规则没有改变。")
    m.h2("轻装锐气")
    m.p("开局护甲 =（4 − 实际携诗数）× 4。携2首得8甲，携3首得4甲，携4首得0甲。少带诗意味着牌库更薄，但获得开局护甲补偿。")

    m.page_break()
    m.h1("3. 诗人形态一览")
    form_rows = [
        ["李白", "青莲剑侠", "翰林谪仙", "捉月狂客"], ["杜甫", "裘马少年", "困守长安", "草堂诗圣"],
        ["王维", "少年及第", "亦官亦隐", "辋川居士"], ["白居易", "长安居易", "江州司马", "醉吟先生"],
        ["贾岛", "云房无本", "推敲行者", "长江主簿"], ["高适", "梁宋浪游", "蓟门从军", "渤海县侯"],
    ]
    m.table(["诗人", "迅捷型 6/3/3/7", "均衡型 5/2/4/7", "厚积型 4/1/4/9"], form_rows, [1300, 2680, 2680, 2700])

    m.h1("4. 卡面和连接字段")
    m.table(["字段", "数据名", "规则作用"], [
        ["诗人", "poet", "与诗名共同确定整诗身份"], ["诗名", "title/poem", "同诗四句、整诗、共鸣与诗人能力"],
        ["句序", "line/order", "同诗第1至4句；整诗必须四句齐备"], ["正文", "verse", "卡面识别"],
        ["自身色", "color", "金、木、水、火、土"], ["可接色", "accept", "下一张自身色必须被上一张包含"],
        ["效果", "type/value", "八类效果及数值"], ["意境", "tags", "已完成诗为后续共鸣提供标签"],
        ["整诗", "full.name/full.ops", "每首诗每局首次完整打出时执行"], ["共鸣", "resonanceTag/resonanceOps", "此前完成诗含所需标签时追加"],
    ], [1600, 2100, 5660])
    m.h2("连接规则")
    m.list([
        "一次可提交1至4张；单张永远不需要内部连接。",
        "提交多张时，系统可自动重排；只要存在一条覆盖全部所选牌的合法连接链，即为合法。",
        "连接条件是上一张accept包含下一张color；本诗下一句颜色会自动进入accept，再并入extraAccept。",
        "不需要承接上一轮桌面末牌。没有“不能接就弃牌/扣血”的规则。",
    ])

    m.h1("5. 轮次、提交与结算")
    m.list([
        "第1轮：双方按形态与加点抽起手。",
        "选择阶段：玩家暗选0至4张；单机AI随后选择。联机双方都提交后才公开。",
        "合法性：多张选择自动寻找可接顺序；找不到覆盖全部牌的链则不能提交。",
        "结算顺序：单机固定我方后敌方；联机固定房主方后访客方。每方内部按连接链逐张结算。",
        "整诗检查：句牌效果全部结算后，再检查本次是否含某首诗完整四句并触发绝技/共鸣。",
        "轮末：双方都结算后轮数+1，各按drawPerTurn回抽；没有固定轮数上限。",
        "玩家可直接空过；空过不受伤、不弃牌，只失去本轮主动效果。",
    ], ordered=True)

    m.page_break()
    m.h1("6. 八类句牌效果")
    m.table(["类型", "显示名", "完整结算"], [
        ["attack", "攻击N", "造成N点普通伤害：护甲 → 牌库顶 → 手牌首"],
        ["defense", "护甲N", "护甲+N，最多15；杜甫每次额外+1"],
        ["draw", "抽N", "从牌库顶抽入手牌，受手牌上限"],
        ["pierce", "破军N", "无视护甲，只削牌库顶；不足时不会继续削手牌"],
        ["mend", "归卷N", "从墓地头部取N张放到牌库底；排除本次刚打出的牌"],
        ["seek", "寻句N", "从牌库检索当前诗的句牌入手；贾岛每次额外+1"],
        ["chainatk", "势N", "普通伤害 = 本次连携张数 × N，仍先破护甲"],
        ["shred", "裂甲N", "只减少护甲，不伤牌库或手牌"],
    ], [1500, 1500, 6360])
    m.note("默认卡池分布", "抽66、护甲53、寻句46、归卷43、攻击45、破军21、势10、裂甲4。数量用于理解构筑倾向，不是额外限制。")

    m.h1("7. 伤害、牌库生命与胜负")
    m.h2("普通伤害")
    m.p("普通攻击与势伤害逐点处理：先消耗护甲；仍有余量时从牌库顶部移除；牌库空后才移除手牌首部。护甲上限15。")
    m.h2("破军与裂甲")
    m.list([
        "破军忽略护甲，只移除牌库牌；牌库不足时剩余数值不会转伤手牌。",
        "裂甲只减少护甲；护甲不足时不会溢出到牌库或手牌。",
    ])
    m.h2("胜负")
    m.list([
        "一方牌库和手牌同时为0：该方败北。",
        "双方在同一终局检查时都满足空库空手：平局。",
        "没有固定轮数封顶，也不比较护甲、整诗数或累计伤害。",
    ])
    m.note("命的含义", "界面上的“命”是牌库+手牌的总量，不是单独的HP字段。归卷与抽牌会改变牌在区域间的位置，因此也影响生存节奏。")

    m.page_break()
    m.h1("8. 整诗绝技与共鸣")
    m.list([
        "同一诗人的同一首诗第1至4句必须在一次提交中全部出现，并能形成合法颜色链。",
        "四张句牌先逐张执行各自type/value，之后才执行full.ops。",
        "每首诗每局只触发一次整诗绝技；再次齐出时四句仍正常生效，但不再触发绝技或共鸣。",
        "系统把已触发整诗的诗名和tags记录在fullDone。",
        "当前诗有resonanceTag，且此前已完成的另一首诗tags包含该标签时，执行当前诗resonanceOps。共鸣有方向性。",
    ])
    m.note("王维", "王维只让整诗的每一个基础fullOps数值+1，不增强resonanceOps。")

    m.h1("9. 六位诗人被动")
    m.table(["诗人·能力", "规则"], [
        ["李白·酒剑豪情", "本次连携打满4张后，追加攻击2。"],
        ["杜甫·沉郁顿挫", "每次defense护甲效果额外+1。"],
        ["王维·辋川心印", "整诗每个基础fullOps数值+1；共鸣不加。"],
        ["白居易·歌行流转", "一次连携含至少2首不同诗时抽1。"],
        ["贾岛·苦吟推敲", "每次seek寻句额外检索1张。"],
        ["高适·边塞铁马", "连携至少2张且含attack或chainatk时，追加破军2。"],
    ], [2700, 6660])

    m.h1("10. PeerJS远程联机")
    m.table(["项目", "4.7 / 5.12规则"], [
        ["传输", "PeerJS 1.5.4 / WebRTC；房主权威"], ["房主ID", "szy-房号；房号转小写，只留a-z0-9_-，最长24"],
        ["消息", "hello / submit / pass / state / fx"], ["揭牌", "房主等待双方submitted后才亮牌并结算"],
        ["结算顺序", "房主方 → 访客方"], ["隐藏", "未双提交时隐藏房主手牌、双方牌库和房主已出牌"],
        ["断线", "中止对局；没有5.10中继协议、序号、心跳或恢复流程"],
    ], [2100, 7260])
    m.note("不要混用", "server/relay_server.mjs是5.10中继实现，不是4.7/5.12联机协议来源。")

    m.page_break()
    m.h1("11. 工坊与本地数据")
    m.list([
        "工坊可编辑卡池与形态数据，默认配置保存在“诗战4.7卡池v1”。",
        "构筑保存在“诗战4.7构筑”；5.12继续兼容旧存档。",
        "工坊修改会改变实际卡面数据与对局，但规则结构、效果类型和胜负判定不因视觉重制改变。",
        "恢复默认配置时应明确确认，避免覆盖已编辑的本地卡池。",
    ])

    m.h1("12. 字段附录")
    m.h2("根数据与诗池")
    m.table(["对象", "字段", "用途"], [
        ["POEM47_DATA", "version / counts / pools / scenes", "版本、数量、诗池与诗画场景"],
        ["pool", "poet / identity / heroes / poems", "诗人定位、三形态与十二首诗"],
        ["hero", "id / name / flavor / base", "形态信息与起手、回抽、携诗、手限基础值"],
        ["poem", "title / tags / cards / full", "诗名、意境、四句与整诗资料"],
        ["raw card", "verse / color / type / value / extraAccept", "正文、颜色、效果值与额外接色"],
        ["full", "name / ops / resonanceTag / resonanceOps", "整诗名称、基础操作与方向性共鸣"],
    ], [1800, 3400, 4160])
    m.h2("构筑与战局")
    m.table(["对象", "核心字段"], [
        ["build", "poet, hero, alloc{initHand,drawPerTurn,maxPoems,handCap}, poems"],
        ["player/enemy", "deck, hand, grave/discard, armor, fullDone, submitted, played"],
        ["card", "id, poet, poem, line, verse, color, accept, type, value, tags, full"],
        ["game", "round, phase, player, enemy, winner/result, online role/state"],
        ["联机包", "hello{build}, submit{ids}, pass, state{serialized game}, fx{full poem presentation}"],
    ], [2100, 7260])

    m.h1("13. 速查与版本辨析")
    m.table(["问题", "5.12正确答案"], [
        ["一轮最多几张？", "0至4张；可以空过；多张可自动重排"], ["要接桌面牌吗？", "不需要；只检查本次多张之间的连接"],
        ["不能接怎么办？", "可改单张、换组合或空过；不弃牌、不扣血"], ["命是什么？", "牌库+手牌；两者同时为空才败"],
        ["整诗能重复触发吗？", "同诗每局绝技/共鸣只触发一次，句牌效果仍可再次结算"], ["有雅兴、和、驳吗？", "没有；这些属于5.10"],
        ["有六巡封笔吗？", "没有固定轮数；打到一方空库空手"], ["远程用中继服吗？", "不用5.10中继；使用PeerJS房主权威"],
    ], [3000, 6360])
    return m.save("诗战5.12_4.7视觉重制版_完整规则书.docx")


if __name__ == "__main__":
    p1 = build_510()
    p2 = build_512()
    print(p1)
    print(p2)
