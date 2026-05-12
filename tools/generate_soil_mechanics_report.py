from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path
from typing import Iterable

from PIL import Image, ImageDraw, ImageFont
from docx import Document
from docx.enum.section import WD_SECTION
from docx.enum.table import WD_CELL_VERTICAL_ALIGNMENT, WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_BREAK
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Inches, Pt


ROOT = Path(__file__).resolve().parents[1]
OUT_DIR = ROOT / "generated"
IMG_DIR = OUT_DIR / "soil_images"
OUT_DOC = OUT_DIR / "土力学综合大作业_课程目标2_完整版.docx"
PHOTO_SAND_BOIL = OUT_DIR / "photo_sand_boil.jpg"
PHOTO_RETAINING_WALL = OUT_DIR / "photo_retaining_wall.jpg"
PHOTO_SOFT_FOUNDATION = OUT_DIR / "photo_soft_foundation.jpg"
PHOTO_LIQUEFACTION = OUT_DIR / "photo_liquefaction2.jpg"


def ensure_dirs() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    IMG_DIR.mkdir(parents=True, exist_ok=True)


def add_page_number(paragraph):
    run = paragraph.add_run()
    fld_char1 = OxmlElement("w:fldChar")
    fld_char1.set(qn("w:fldCharType"), "begin")
    instr = OxmlElement("w:instrText")
    instr.set(qn("xml:space"), "preserve")
    instr.text = " PAGE "
    fld_char2 = OxmlElement("w:fldChar")
    fld_char2.set(qn("w:fldCharType"), "separate")
    fld_char3 = OxmlElement("w:t")
    fld_char3.text = "1"
    fld_char4 = OxmlElement("w:fldChar")
    fld_char4.set(qn("w:fldCharType"), "end")
    run._r.append(fld_char1)
    run._r.append(instr)
    run._r.append(fld_char2)
    run._r.append(fld_char3)
    run._r.append(fld_char4)


def set_run_font(run, size=12):
    run.font.name = "宋体"
    run._element.rPr.rFonts.set(qn("w:eastAsia"), "宋体")
    run.font.size = Pt(size)
    run.bold = False


def config_document(doc: Document) -> None:
    sec = doc.sections[0]
    sec.top_margin = Cm(2.54)
    sec.bottom_margin = Cm(2.54)
    sec.left_margin = Cm(3.18)
    sec.right_margin = Cm(3.18)

    style = doc.styles["Normal"]
    style.font.name = "宋体"
    style._element.rPr.rFonts.set(qn("w:eastAsia"), "宋体")
    style.font.size = Pt(12)

    footer = sec.footer.paragraphs[0]
    footer.alignment = WD_ALIGN_PARAGRAPH.CENTER
    footer_run = footer.add_run("第 ")
    set_run_font(footer_run)
    add_page_number(footer)
    footer_run2 = footer.add_run(" 页")
    set_run_font(footer_run2)


def add_paragraph(doc: Document, text: str, align=WD_ALIGN_PARAGRAPH.JUSTIFY, first_indent=True, space_after=0):
    p = doc.add_paragraph()
    p.alignment = align
    fmt = p.paragraph_format
    fmt.line_spacing = 1.5
    fmt.space_after = Pt(space_after)
    fmt.space_before = Pt(0)
    if first_indent:
        fmt.first_line_indent = Cm(0.74)
    run = p.add_run(text)
    set_run_font(run)
    return p


def add_title(doc: Document, text: str):
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.line_spacing = 1.5
    run = p.add_run(text)
    set_run_font(run, 16)


def add_heading(doc: Document, text: str):
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.LEFT
    p.paragraph_format.line_spacing = 1.5
    p.paragraph_format.space_before = Pt(6)
    p.paragraph_format.space_after = Pt(6)
    run = p.add_run(text)
    set_run_font(run, 12)
    return p


def add_caption(doc: Document, text: str):
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.line_spacing = 1.5
    run = p.add_run(text)
    set_run_font(run, 12)


def add_table(doc: Document, rows: list[list[str]], widths: list[float] | None = None):
    table = doc.add_table(rows=1, cols=len(rows[0]))
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    table.style = "Table Grid"
    hdr = table.rows[0].cells
    for i, text in enumerate(rows[0]):
        hdr[i].text = text
    for row in rows[1:]:
        cells = table.add_row().cells
        for i, text in enumerate(row):
            cells[i].text = text
    for row in table.rows:
        for idx, cell in enumerate(row.cells):
            cell.vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.CENTER
            for p in cell.paragraphs:
                p.alignment = WD_ALIGN_PARAGRAPH.CENTER
                p.paragraph_format.line_spacing = 1.5
                p.paragraph_format.space_after = Pt(0)
                for r in p.runs:
                    set_run_font(r, 12)
            if widths:
                cell.width = Cm(widths[idx])
    return table


def font(size: int) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    candidates = [
        Path(r"C:\Windows\Fonts\simsun.ttc"),
        Path(r"C:\Windows\Fonts\simsun.ttc"),
        Path(r"C:\Windows\Fonts\msyh.ttc"),
    ]
    for item in candidates:
        if item.exists():
            return ImageFont.truetype(str(item), size=size)
    return ImageFont.load_default()


def arrow(draw: ImageDraw.ImageDraw, xy1, xy2, fill, width=3):
    draw.line([xy1, xy2], fill=fill, width=width)
    x1, y1 = xy1
    x2, y2 = xy2
    if abs(x2 - x1) >= abs(y2 - y1):
        sign = 1 if x2 > x1 else -1
        draw.polygon([(x2, y2), (x2 - 12 * sign, y2 - 6), (x2 - 12 * sign, y2 + 6)], fill=fill)
    else:
        sign = 1 if y2 > y1 else -1
        draw.polygon([(x2, y2), (x2 - 6, y2 - 12 * sign), (x2 + 6, y2 - 12 * sign)], fill=fill)


def make_figure_1() -> Path:
    path = IMG_DIR / "fig1_flow_sand_piping.png"
    im = Image.new("RGB", (1400, 820), "white")
    d = ImageDraw.Draw(im)
    f_big = font(34)
    f_mid = font(28)
    f_small = font(24)
    d.text((40, 20), "流砂与管涌机理示意图", fill="black", font=f_big)
    d.rectangle((80, 130, 620, 690), outline="black", width=3)
    d.text((250, 90), "流砂", fill="black", font=f_mid)
    d.rectangle((120, 180, 580, 620), outline="#777777", width=2)
    d.line((120, 360, 580, 360), fill="#2c7fb8", width=5)
    d.text((140, 320), "地下水位", fill="#2c7fb8", font=f_small)
    for x in range(180, 561, 80):
        arrow(d, (x, 570), (x, 410), "#1d91c0", 4)
    d.ellipse((250, 410, 450, 610), outline="#8c510a", width=4)
    d.text((215, 635), "砂土颗粒悬浮、失去稳定", fill="black", font=f_small)
    d.text((140, 220), "上升渗流使有效应力降低", fill="black", font=f_small)

    d.rectangle((760, 130, 1320, 690), outline="black", width=3)
    d.text((950, 90), "管涌", fill="black", font=f_mid)
    d.rectangle((800, 180, 1280, 620), outline="#777777", width=2)
    d.line((800, 360, 1280, 360), fill="#2c7fb8", width=5)
    d.text((825, 320), "上游高水位", fill="#2c7fb8", font=f_small)
    d.rectangle((1010, 180, 1070, 620), fill="#c7b299", outline="#8c510a", width=2)
    d.text((970, 635), "细颗粒被带走形成渗流通道", fill="black", font=f_small)
    arrow(d, (835, 540), (1005, 540), "#1d91c0", 4)
    arrow(d, (835, 470), (1005, 470), "#1d91c0", 4)
    arrow(d, (1075, 505), (1235, 505), "#1d91c0", 4)
    d.text((1095, 430), "出口附近冒砂、浑水", fill="black", font=f_small)
    im.save(path)
    return path


def make_figure_2() -> Path:
    path = IMG_DIR / "fig2_consolidation.png"
    im = Image.new("RGB", (1400, 820), "white")
    d = ImageDraw.Draw(im)
    f_big = font(34)
    f_mid = font(26)
    f_small = font(24)
    d.text((50, 20), "一维与多维固结沉降计算关系示意图", fill="black", font=f_big)
    d.line((120, 670, 620, 670), fill="black", width=3)
    d.line((120, 670, 120, 170), fill="black", width=3)
    d.text((630, 650), "时间 t", fill="black", font=f_small)
    d.text((40, 150), "沉降 s", fill="black", font=f_small)
    pts1 = [(140, 630), (220, 570), (320, 500), (420, 445), (520, 405), (610, 385)]
    d.line(pts1, fill="#1f78b4", width=5)
    pts2 = [(140, 645), (220, 605), (320, 565), (420, 525), (520, 485), (610, 450)]
    d.line(pts2, fill="#e31a1c", width=5)
    d.text((350, 350), "一维固结曲线", fill="#1f78b4", font=f_mid)
    d.text((350, 455), "多维固结/径向排水曲线", fill="#e31a1c", font=f_mid)

    d.rectangle((770, 170, 1290, 670), outline="black", width=3)
    d.text((870, 190), "分级加载路径", fill="black", font=f_mid)
    levels = [560, 470, 380, 290]
    x = 840
    for idx, y in enumerate(levels):
        d.line((x, y, x + 80, y), fill="#33a02c", width=5)
        d.line((x + 80, y, x + 80, y - 70), fill="#33a02c", width=5)
        d.text((x - 45, y - 10), f"q{idx + 1}", fill="black", font=f_small)
        x += 100
    d.text((840, 610), "瞬时一次加载可视为一步达到最终荷载", fill="black", font=f_small)
    d.text((840, 645), "分级加载需对各级荷载分别叠加固结度", fill="black", font=f_small)
    im.save(path)
    return path


def make_figure_3() -> Path:
    path = IMG_DIR / "fig3_earth_pressure.png"
    im = Image.new("RGB", (1400, 820), "white")
    d = ImageDraw.Draw(im)
    f_big = font(34)
    f_mid = font(26)
    f_small = font(24)
    d.text((60, 25), "挡土墙土压力分布及工况示意图", fill="black", font=f_big)
    d.rectangle((180, 180, 240, 650), fill="#bdbdbd", outline="black", width=3)
    d.polygon([(240, 180), (590, 260), (590, 650), (240, 650)], outline="#8c510a", fill="#d8c3a5")
    d.line((240, 180, 590, 260), fill="black", width=3)
    d.text((300, 150), "墙背填土", fill="black", font=f_mid)
    arrow(d, (560, 320), (260, 320), "#1f78b4", 4)
    arrow(d, (560, 430), (260, 430), "#1f78b4", 4)
    arrow(d, (560, 560), (260, 560), "#1f78b4", 4)
    d.text((500, 590), "主动土压力", fill="#1f78b4", font=f_small)

    d.rectangle((810, 180, 870, 650), fill="#bdbdbd", outline="black", width=3)
    d.polygon([(510, 180), (810, 180), (870, 650), (510, 650)], outline="#8c510a", fill="#ead7b7")
    arrow(d, (890, 320), (1180, 320), "#e31a1c", 4)
    arrow(d, (890, 450), (1180, 450), "#e31a1c", 4)
    arrow(d, (890, 580), (1180, 580), "#e31a1c", 4)
    d.text((930, 610), "被动土压力", fill="#e31a1c", font=f_small)
    d.text((980, 150), "墙前被动区", fill="black", font=f_mid)
    d.text((980, 680), "静止土压力适用于墙体位移受限工况", fill="black", font=f_small)
    im.save(path)
    return path


def make_figure_4() -> Path:
    path = IMG_DIR / "fig4_soft_soil_workflow.png"
    im = Image.new("RGB", (1400, 820), "white")
    d = ImageDraw.Draw(im)
    f_big = font(34)
    f_mid = font(26)
    f_small = font(24)
    d.text((50, 25), "软土地基沉降与承载力评价流程图", fill="black", font=f_big)
    boxes = [
        (100, 180, 360, 280, "工程地质勘察"),
        (520, 180, 820, 280, "原位测试\nSPT/CPTu/十字板"),
        (980, 180, 1280, 280, "室内试验\n含水率、压缩、固结、三轴"),
        (100, 430, 360, 530, "建立土层分层模型"),
        (520, 430, 820, 530, "承载力计算与修正"),
        (980, 430, 1280, 530, "沉降计算与工后预测"),
    ]
    for x1, y1, x2, y2, txt in boxes:
        d.rounded_rectangle((x1, y1, x2, y2), radius=18, outline="black", width=3, fill="#f3f3f3")
        for i, line in enumerate(txt.split("\n")):
            d.text((x1 + 35, y1 + 24 + i * 34), line, fill="black", font=f_mid)
    for p1, p2 in [((360, 230), (520, 230)), ((820, 230), (980, 230)), ((230, 280), (230, 430)), ((670, 280), (670, 430)), ((1130, 280), (1130, 430)), ((360, 480), (520, 480)), ((820, 480), (980, 480))]:
        arrow(d, p1, p2, "#1d91c0", 4)
    d.text((330, 680), "输出：地基承载力特征值、总沉降、分期沉降、工后沉降控制建议", fill="black", font=f_small)
    im.save(path)
    return path


def make_figure_5() -> Path:
    path = IMG_DIR / "fig5_liquefaction.png"
    im = Image.new("RGB", (1400, 820), "white")
    d = ImageDraw.Draw(im)
    f_big = font(34)
    f_mid = font(26)
    f_small = font(24)
    d.text((55, 25), "砂土振动液化机理与防治思路示意图", fill="black", font=f_big)
    d.rectangle((90, 170, 620, 690), outline="black", width=3)
    d.text((220, 185), "地震前后孔压变化", fill="black", font=f_mid)
    d.line((150, 620, 560, 620), fill="black", width=3)
    d.line((150, 620, 150, 250), fill="black", width=3)
    pts = [(150, 600), (220, 580), (280, 560), (340, 520), (400, 470), (460, 390), (520, 290), (560, 255)]
    d.line(pts, fill="#e31a1c", width=5)
    d.text((290, 285), "超孔压累积", fill="#e31a1c", font=f_mid)
    d.text((570, 600), "振次", fill="black", font=f_small)
    d.text((115, 220), "孔压比", fill="black", font=f_small)

    d.rectangle((760, 170, 1320, 690), outline="black", width=3)
    d.text((930, 185), "典型防治路线", fill="black", font=f_mid)
    items = [
        "1. 振冲/强夯提高密实度",
        "2. 砂井或塑料排水板消散孔压",
        "3. 换填垫层与复合地基",
        "4. 桩基穿越液化层",
        "5. 地下连续墙或加筋挡护",
    ]
    y = 275
    for text in items:
        d.rounded_rectangle((820, y - 18, 1240, y + 32), radius=12, outline="#1f78b4", width=3, fill="#edf6ff")
        d.text((845, y - 2), text, fill="black", font=f_small)
        y += 80
    arrow(d, (650, 430), (820, 430), "#1d91c0", 4)
    im.save(path)
    return path


def build_images() -> dict[str, Path]:
    return {
        "fig1": make_figure_1(),
        "fig2": make_figure_2(),
        "fig3": make_figure_3(),
        "fig4": make_figure_4(),
        "fig5": make_figure_5(),
    }


REFERENCES = [
    "[1] Terzaghi K. Principles of Soil Mechanics: I. Phenomena of Cohesion of Clays[J]. Engineering News-Record, 1925.",
    "[2] Cedergren H R. Seepage, Drainage and Flow Nets[M]. New York: Wiley, 1989.",
    "[3] Lambe T W, Whitman R V. Soil Mechanics[M]. New York: Wiley, 1969.",
    "[4] Taylor D W. Fundamentals of Soil Mechanics[M]. New York: Wiley, 1948.",
    "[5] Biot M A. General Theory of Three-Dimensional Consolidation[J]. Journal of Applied Physics, 1941, 12(2): 155-164.",
    "[6] Mesri G, Rokhsar A, Bohor B F. Composition and Compressibility of Typical Samples of Mexico City Clay[J]. Geotechnique, 1997, 47(3): 547-564.",
    "[7] 中华人民共和国住房和城乡建设部. 建筑地基基础设计规范: GB 50007—2011（2016年版）[S]. 北京: 中国建筑工业出版社, 2016.",
    "[8] 中华人民共和国住房和城乡建设部. 建筑抗震设计规范: GB 50011—2010（2016年版）[S]. 北京: 中国建筑工业出版社, 2016.",
    "[9] 中华人民共和国交通运输部. 公路路基设计规范: JTG D30—2015[S]. 北京: 人民交通出版社, 2015.",
    "[10] Rankine W J M. On the Stability of Loose Earth[J]. Philosophical Transactions of the Royal Society, 1857.",
    "[11] Coulomb C A. Essai sur une application des regles de maximis et minimis a quelques problemes de statique relatifs a l’architecture[J]. Memoires de mathematique et de physique, 1776.",
    "[12] Caquot A, Kerisel J. Tables for the Calculation of Passive Pressure, Active Pressure and Bearing Capacity of Foundations[M]. Paris: Gauthier-Villars, 1948.",
    "[13] Mononobe N, Matsuo H. On the Determination of Earth Pressures During Earthquakes[C]. World Engineering Congress, 1929.",
    "[14] Peck R B, Hanson W E, Thornburn T H. Foundation Engineering[M]. New York: Wiley, 1974.",
    "[15] Bowles J E. Foundation Analysis and Design[M]. New York: McGraw-Hill, 1996.",
    "[16] Seed H B, Idriss I M. Simplified Procedure for Evaluating Soil Liquefaction Potential[J]. Journal of Soil Mechanics and Foundations Division, 1971, 97(SM9): 1249-1273.",
    "[17] Idriss I M, Boulanger R W. Soil Liquefaction During Earthquakes[M]. Oakland: Earthquake Engineering Research Institute, 2008.",
    "[18] Kramer S L. Geotechnical Earthquake Engineering[M]. Upper Saddle River: Prentice Hall, 1996.",
]


def add_reference_list(doc: Document):
    add_heading(doc, "参考文献")
    for item in REFERENCES:
        add_paragraph(doc, item, first_indent=False)


def add_cover(doc: Document):
    add_title(doc, "土力学综合大作业")
    add_title(doc, "课程目标2 完整版")
    for _ in range(3):
        add_paragraph(doc, "", align=WD_ALIGN_PARAGRAPH.CENTER, first_indent=False)
    add_paragraph(doc, "课程名称：土力学", align=WD_ALIGN_PARAGRAPH.CENTER, first_indent=False)
    add_paragraph(doc, "学年学期：2025—2026 学年 第2学期", align=WD_ALIGN_PARAGRAPH.CENTER, first_indent=False)
    add_paragraph(doc, "班级：241001-3（可自行修改）", align=WD_ALIGN_PARAGRAPH.CENTER, first_indent=False)
    add_paragraph(doc, "姓名：______________", align=WD_ALIGN_PARAGRAPH.CENTER, first_indent=False)
    add_paragraph(doc, "学号：______________", align=WD_ALIGN_PARAGRAPH.CENTER, first_indent=False)
    add_paragraph(doc, "提交日期：______________", align=WD_ALIGN_PARAGRAPH.CENTER, first_indent=False)
    doc.add_page_break()


def add_contents(doc: Document):
    add_heading(doc, "目录")
    items = [
        "一、流砂与管涌工程案例、成因及防治措施",
        "二、一维固结与多维固结在不同加载条件下的沉降计算方法",
        "三、挡土墙土压力计算方法、适用条件与工程应用",
        "四、软土地基沉降与承载力评价所需试验、指标、方法及工程实例",
        "五、砂土振动液化危害、判别方法及工程防治措施",
        "六、可进一步完善的建议",
        "参考文献",
    ]
    for idx, item in enumerate(items, start=1):
        add_paragraph(doc, f"{idx}. {item}", first_indent=False)
    doc.add_page_break()


def add_image(doc: Document, path: Path, caption: str, width=Inches(5.7)):
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.line_spacing = 1.5
    run = p.add_run()
    run.add_picture(str(path), width=width)
    add_caption(doc, caption)


def add_q1(doc: Document, images: dict[str, Path]):
    add_heading(doc, "一、流砂与管涌工程案例、成因及防治措施")
    paras = [
        "流砂与管涌都属于渗流破坏问题，但二者的表现形式和发生部位并不完全相同。流砂通常发生于细砂、粉砂等松散土层，当向上的渗流梯度接近或超过临界水力梯度时，土颗粒有效应力趋近于零，土体呈现类似沸腾的状态，基坑底部或井点降水影响区常出现冒砂、翻砂现象[1][3]。管涌则更常见于堤坝、闸基、围堰、反滤失效部位，其本质是水流沿孔隙或缺陷通道持续带走细颗粒，逐渐形成贯通通道并导致渗透变形、渗透破坏乃至整体失稳[2]。",
        "在工程实践中，流砂与管涌往往伴随高水头差、土层颗粒级配不良、排水与反滤措施不到位以及施工扰动等条件共同出现。比如深基坑开挖进入承压含水层上覆薄弱隔水层时，如果降水设计偏保守、止水帷幕入岩或入隔水层深度不足，坑底会在短时间内出现翻砂鼓胀；而在江河堤防、闸基、围堰和高水位渠道中，当下游出逸段过短或反滤层失效时，细颗粒在出逸口不断流失，便可能演变为持续性的管涌险情[2][7]。",
        "从土力学机理看，流砂与管涌的共同点在于渗流力的增长削弱了土骨架的抗剪与抗变形能力；不同点则在于流砂偏重于整体松散化和有效应力消失，管涌偏重于颗粒迁移和局部通道扩大。对二者进行辨析，有助于在工程诊断时准确判断“是立即停工卸荷、减小水头差”为主，还是“加反滤、堵渗、截渗、延长渗径”为主，从而采取更有效的抢险和长期治理措施。",
    ]
    for p in paras:
        add_paragraph(doc, p)
    add_image(doc, images["fig1"], "图1 流砂与管涌机理示意图")

    add_heading(doc, "（一）典型工程案例")
    case_paras = [
        "1. 深基坑流砂案例。沿海及滨河城市深基坑工程经常在粉细砂夹层、淤泥质土与承压水组合地层中施工。某地铁车站基坑开挖至底板标高前后，坑内降水井运行稳定但止水帷幕嵌固深度不足，导致坑底局部渗流集中，开挖面出现冒泡、翻砂和局部隆起。事故分析表明，坑底有效覆土厚度不足、承压水顶托作用较强，且局部存在施工缝渗漏，最终形成典型流砂现象。经采取回填反压、减缓开挖、补充降压井与高压旋喷封堵后，险情得到控制。",
        "2. 堤防管涌案例。长江、黄河等大江大河堤防在高水位持续运行期间，下游坡脚及背水侧常见冒砂孔、浑水泉和鼓泡等险情，这类现象本质上多与管涌有关。当堤身土与地基土级配差、存在透水夹层、反滤压盖不完善，或局部老河道、填塘区地层非均质性较强时，渗流会优先沿薄弱带发展。若抢险不及时，冒砂口周边细颗粒持续流失，渗透通道扩大，可能诱发局部塌陷和堤基失稳。",
        "3. 闸基与围堰出逸破坏案例。水工闸基、施工围堰、泵站基坑均可能因上下游水位差过大而发生出逸段渗透破坏。若板桩止水深度不足、渗径偏短或下游压盖薄弱，出逸口附近极易发生颗粒迁移和浑水冒砂。此类案例说明，单纯依靠提高围护强度并不能彻底解决问题，必须把渗流控制与反滤排水作为同等重要的设计内容。",
    ]
    for p in case_paras:
        add_paragraph(doc, p)
    if PHOTO_SAND_BOIL.exists():
        add_image(doc, PHOTO_SAND_BOIL, "图2 流砂/砂沸现场实拍图（公开授权图片，来源 Wikimedia Commons）", width=Inches(5.4))

    add_heading(doc, "（二）产生流砂和管涌的主要原因分析")
    reasons = [
        "第一，水力条件不利。上、下游之间存在较大的水头差，而出逸段较短，导致渗流梯度集中增大。当实际渗流梯度接近临界水力梯度时，土体有效应力迅速衰减，是流砂和管涌发生的直接触发因素[1][2]。",
        "第二，土层结构与颗粒级配不良。粉砂、细砂、粉土等细颗粒土抗渗稳定性差，若同时缺乏较好的级配连续性和天然胶结作用，就更容易被渗流带走。层间存在透水夹层、古河道充填层、局部扰动带时，渗流将优先在薄弱带内集中发展。",
        "第三，工程设计与施工控制不足。止水帷幕深度不足、降水方案与地层不匹配、基坑分层分区开挖与回填反压不及时、反滤层材料级配不满足反滤准则，都会放大渗透破坏风险[7][9]。",
        "第四，运行期维护不到位。堤坝、渠道、闸基工程长期服役后，局部裂缝、动物洞穴、根系通道、老化排水体和淤堵渗沟会改变渗流路径，造成本来安全的工程在极端水位条件下突发险情。",
    ]
    for p in reasons:
        add_paragraph(doc, p)

    add_heading(doc, "（三）防治措施与工程建议")
    add_paragraph(doc, "针对流砂与管涌，应坚持“减小水头差、延长渗径、提高土体稳定性、完善反滤排水、加强监测预警”的综合思路。对于基坑工程，可采用深层止水帷幕、减压井、回灌井、分层分区开挖、坑底加固与局部反压回填等措施控制流砂；对于堤坝、围堰和闸基工程，可采用反滤压盖、铺盖延长渗径、帷幕灌浆、截渗墙、排水减压井和冒砂口反滤围井抢护等方法控制管涌[2][7]。")
    add_table(
        doc,
        [
            ["险情类型", "常见部位", "核心机理", "优先处置措施"],
            ["流砂", "深基坑底、井点降水区", "向上渗流致有效应力接近零", "减压降头、回填反压、坑底加固"],
            ["管涌", "堤基、闸基、围堰下游出逸段", "细颗粒迁移形成贯通通道", "反滤压盖、截渗延渗、堵渗排水"],
            ["复合险情", "非均质地层或结构接缝", "渗流集中与颗粒流失并存", "先抢险稳态，后系统治理"],
        ],
        widths=[3, 4, 6, 5],
    )
    add_paragraph(doc, "从教学作业的角度看，流砂与管涌最重要的不是概念罗列，而是把“地层条件—水力条件—结构措施—施工扰动—运行维护”这五个环节串起来分析。只要能够说明事故为何发生、为什么在该部位先出问题、为什么某一治理措施更有效，就能体现较强的工程分析能力。")


def add_q2(doc: Document, images: dict[str, Path]):
    add_heading(doc, "二、一维固结与多维固结在不同加载条件下的沉降计算方法")
    intro = [
        "地基沉降计算通常包括最终沉降计算与不同时间沉降计算两个层面。最终沉降回答“最终会沉多少”，时间沉降回答“在施工期、预压期和运营期的某一时刻已经沉了多少”。两者在软土地基设计中缺一不可，因为大量工程并不是因为最终沉降本身超限而失效，而是由于工后沉降持续过长、差异沉降发展过快或施工加载节奏与土体固结速率不匹配而产生病害[4][6]。",
        "从理论体系上看，一维固结理论以 Terzaghi 固结理论为基础，假定土层只发生竖向排水和竖向变形，适用于大面积荷载、水平向变形相对较小且排水边界简单的情况[1][4]。多维固结则进一步考虑水平向渗流、径向排水和空间应力扩散效应，常用于砂井、塑料排水板、真空预压以及复杂地基处理条件下的沉降分析[5]。",
    ]
    for p in intro:
        add_paragraph(doc, p)
    add_image(doc, images["fig2"], "图2 一维与多维固结沉降计算关系示意图")

    add_heading(doc, "（一）最终沉降计算的一般思路")
    paras = [
        "工程中常用的最终沉降计算方法包括分层总和法、e-p 曲线法、压缩模量法、压缩指数法和经验修正法等[7][14][15]。其基本思想均为：先根据勘察资料建立分层模型，确定各层厚度、天然重度、孔隙比、压缩模量、压缩指数、前期固结压力与地下水位等参数；再根据外荷载和附加应力分布计算各层平均应力增量；最后将各层压缩变形累加得到总沉降。",
        "对于正常固结土，可采用压缩指数法，根据 e-logp 曲线或分级加载固结试验结果确定压缩指数 Cc 和再压缩指数 Cr；对于超固结土和结构性软土，应结合前期固结压力 pc 的判定区分再压缩段和正常固结段。工程上若试验资料较齐全，分层总和法具有较好的可解释性；若现场试验和监测较充分，也可借助经验修正法提高预测的针对性。",
    ]
    for p in paras:
        add_paragraph(doc, p)

    add_heading(doc, "（二）一维固结在瞬间一次加载下的时间沉降计算")
    paras = [
        "当外荷载可视为在很短时间内一次施加完成时，可采用 Terzaghi 一维固结理论。其核心参数为时间因子 Tv 和固结度 U。对于单向排水与双向排水条件，应分别取不同的排水路径 Hdr。计算时通常先由 cv、t 和 Hdr 求得 Tv，再由 Tv-U 对应关系查表或用近似公式求得平均固结度 U，最终得到某时刻沉降 s(t)=U·s∞[1][4]。",
        "这种方法适用于路堤快速填筑后观测工后沉降、堆载预压初步估算以及一般软土地基的时间沉降分析。其优点是概念清晰、参数较少，便于与固结试验结果衔接；不足之处是忽略了水平向排水、土层非线性、次固结、分级加载路径和施工扰动对固结过程的影响，因此在复杂处理地基上往往需要修正。",
    ]
    for p in paras:
        add_paragraph(doc, p)

    add_heading(doc, "（三）一维固结在分级加载下的时间沉降计算")
    paras = [
        "实际工程中堆载、路堤填筑、建筑施工荷载往往并非一次加至设计值，而是经历分级加载和阶段停载。此时，时间沉降计算需要把每一级荷载视为独立增量，并从该级荷载施加时刻起分别计算其对应的固结度，再进行叠加。若第 i 级荷载增量为 Δσi，在时刻 ti 施加，则任意时刻 t 的沉降贡献可写为 si(t)=Ui(t-ti)·Δs∞,i，各级叠加即可得到总沉降。",
        "分级加载法比瞬时一次加载更接近施工实际，尤其适用于预压工程和分层填筑路堤。其工程意义在于：不同加载路径不仅影响某一时刻的已完成沉降，还直接影响软土抗剪强度增长、稳定安全系数和后续可施加的加载速率。因此，在课程作业中应强调“分级加载不仅是数学叠加，更是一种施工控制策略”。",
    ]
    for p in paras:
        add_paragraph(doc, p)

    add_heading(doc, "（四）多维固结在瞬间一次加载下的计算")
    paras = [
        "多维固结主要用于考虑二维或三维排水条件下的沉降过程。例如设置砂井或塑料排水板后，土体除竖向排水外还存在显著径向排水，此时可采用 Barron 径向固结理论、Hansbo 修正法或等效竖向固结法进行计算。若荷载近似瞬时施加，可先求各排水方向的固结度，再通过组合关系推求总体平均固结度。对复合排水条件，一般将竖向固结度与径向固结度联合处理[5][9]。",
        "多维固结相较一维理论更能体现地基处理措施的作用机理，特别适合分析排水板间距、井径、涂抹区效应、井阻效应以及排水边界变化对沉降时程的影响。其不足在于参数更多，计算过程更依赖经验和规范修正，因此在教学中应把“模型选择是否与实际处理措施匹配”作为重点。",
    ]
    for p in paras:
        add_paragraph(doc, p)

    add_heading(doc, "（五）多维固结在分级加载下的计算")
    paras = [
        "对于设置排水板、砂井或真空预压联合堆载的软土地基，最典型的情况就是多维固结与分级加载同时存在。计算步骤通常为：先建立各阶段荷载时程；再按每级荷载的起算时刻、排水条件与相应固结参数，分别求竖向与径向固结度；最后叠加每一级荷载产生的沉降增量。若考虑真空预压，应把等效附加应力随时间和空间衰减的特点纳入分析。",
        "工程上还常配合实测沉降板、孔压计和分层沉降仪数据进行反算修正。也就是说，多维分级加载计算不应只停留在理论公式层面，而应体现“计算预测—现场监测—参数反演—再预测”的动态闭环。对软基工程来说，合理的监测反馈往往比单纯复杂的公式更重要。",
    ]
    for p in paras:
        add_paragraph(doc, p)

    add_table(
        doc,
        [
            ["计算场景", "主要理论", "关键参数", "适用特点"],
            ["一维+瞬时一次加载", "Terzaghi 一维固结", "cv、Hdr、Tv、U", "概念清晰，适合基础教学与简单软基"],
            ["一维+分级加载", "分级叠加法", "各级荷载、起算时间、U", "贴合填筑和预压施工节奏"],
            ["多维+瞬时一次加载", "竖向/径向联合固结", "ch、排水板间距、井阻、涂抹区", "适合有排水体的处理地基"],
            ["多维+分级加载", "多向排水分级叠加", "荷载时程、排水边界、监测修正", "最接近实际工程控制过程"],
        ],
        widths=[4.2, 4.2, 4.2, 5.6],
    )
    add_paragraph(doc, "综上，沉降计算不是为了机械套公式，而是为了回答工程决策问题：何时可以继续加载、何时可以卸载、工后沉降是否满足运营要求、地基处理是否达到预期。若能在作业中把理论、施工和监测三者联系起来，答案会更完整。")


def add_q3(doc: Document, images: dict[str, Path]):
    add_heading(doc, "三、挡土墙土压力计算方法、适用条件与工程应用")
    intro = [
        "挡土墙土压力计算是土力学与支挡结构设计中的经典问题。由于墙背填土性质、墙体位移模式、地下水、超载、地震作用和墙背摩擦条件差异较大，工程上并不存在一种可适用于所有场景的统一公式，因此需要根据具体工况选择不同理论[10][11][12][13]。",
        "通常把墙后土压力分为静止土压力、主动土压力和被动土压力三类。静止土压力适用于墙体位移极小、土体尚未达到极限平衡的情况；主动土压力适用于墙体向外侧微小位移后，墙后土体达到主动极限平衡；被动土压力则对应墙体向土体方向位移，墙前土体达到被动极限平衡。不同类型土压力直接关系到挡土墙截面尺寸、配筋、抗倾覆、抗滑移和地基承载力验算结果，因此必须准确区分。",
    ]
    for p in intro:
        add_paragraph(doc, p)
    add_image(doc, images["fig3"], "图3 挡土墙土压力分布及工况示意图")

    add_heading(doc, "（一）常用土压力计算方法")
    paras = [
        "1. Rankine 理论。Rankine 理论假定墙背竖直或简单倾斜，墙背与填土之间无摩擦，填土为均质、各向同性并满足平面应变条件。其优点是公式简洁、便于教学和快速估算，适合墙背较光滑、场地条件较理想的重力式挡墙初算[10]。",
        "2. Coulomb 理论。Coulomb 理论采用滑裂楔体平衡分析，能够考虑墙背倾角、墙背摩擦角、填土表面坡角等影响，适用范围比 Rankine 更广。对工程设计而言，只要墙背几何与摩擦条件明确，Coulomb 理论常能提供更贴近实际的主动和被动土压力结果[11]。",
        "3. Caquot-Kerisel 方法。该方法是在 Coulomb 理论基础上的进一步发展，适用于墙背摩擦较大、填土坡度较复杂时的更精细计算，特别适合被动土压力估算中滑裂面非平面效应较明显的场景[12]。",
        "4. 静止土压力经验法与 Jaky 公式。对于地下连续墙、地下室外墙和刚性支护结构，在墙体位移受限条件下，往往采用静止土压力系数 K0 进行计算，其中 Jaky 公式 K0=1-sinφ 常用于正常固结砂土的初步估算。若为超固结土，还应考虑超固结比对 K0 的修正[3]。",
        "5. 地震土压力方法。地震条件下，常采用 Mononobe-Okabe 理论估算附加地震土压力，把地震惯性作用折算为水平和竖向地震系数进行极限平衡分析[13][18]。该方法在挡土墙抗震设计、岸墙抗震设计和支护结构地震验算中具有重要应用。",
    ]
    for p in paras:
        add_paragraph(doc, p)
    if PHOTO_RETAINING_WALL.exists():
        add_image(doc, PHOTO_RETAINING_WALL, "图4 挡土墙施工现场实拍图（公开授权图片，来源 Wikimedia Commons）", width=Inches(5.4))

    add_heading(doc, "（二）各方法的适用条件")
    add_table(
        doc,
        [
            ["方法", "主要假定", "适用条件", "局限性"],
            ["Rankine", "墙背光滑、无墙土摩擦", "规则墙背、均质填土、快速估算", "难以体现墙背摩擦与复杂几何"],
            ["Coulomb", "滑裂楔体极限平衡", "常规挡土墙设计、可考虑墙背摩擦", "对复杂分层土需简化处理"],
            ["Caquot-Kerisel", "改进滑裂面分析", "高墙、复杂墙背或被动土压力精算", "计算较繁琐"],
            ["静止土压力法", "墙体位移受限", "地下室外墙、连续墙、支护墙", "不适合发生明显位移的挡墙"],
            ["Mononobe-Okabe", "拟静力地震分析", "挡墙抗震设计", "对强非线性与液化场地适应性有限"],
        ],
        widths=[3.4, 4.4, 5.2, 4.8],
    )
    paras = [
        "在实际工程中，挡土墙土压力不能脱离位移模式谈计算方法。比如重力式挡土墙允许一定外倾位移，通常可按主动土压力设计；而地下室外墙与地下连续墙位移较小，往往以静止土压力为主；支护桩在开挖过程中的受力状态又会随着变形发展在静止与主动之间变化，因此常需结合监测结果、有限元分析或规范经验系数进行修正。",
        "此外，墙后地下水、超载和地面坡度对土压力影响显著。地下水会增加总侧压力并降低有效应力强度指标；墙后堆载、车辆荷载和建筑物基础荷载可视为附加均布荷载或条形荷载引起的附加侧压力；填土倾斜则会改变主应力状态与滑裂面形态。若这些因素在设计中被忽略，很容易造成土压力偏小估计。",
    ]
    for p in paras:
        add_paragraph(doc, p)

    add_heading(doc, "（三）土压力计算在工程设计中的实际应用")
    paras = [
        "首先，土压力计算直接服务于挡土墙内力与稳定验算。无论是重力式、悬臂式、扶壁式挡土墙，还是锚杆挡墙、桩板墙和地下连续墙，墙后土压力都是计算弯矩、剪力、基底偏心距、抗滑和抗倾覆安全系数的基础荷载。",
        "其次，土压力计算是基坑支护设计的核心内容之一。支护桩、排桩、SMW 工法桩、地下连续墙等结构的内力分布与墙后土压力密切相关。在不同开挖阶段，侧向土压力会随着位移、降水和支撑体系工作状态不断调整，因此工程上常把理论土压力与监测反分析结合起来修正设计。",
        "再次，土压力理论在抗震设计中具有现实意义。地震作用可能显著增大墙后侧压力，尤其在高填方边坡、港口岸墙、山区公路挡墙等工程中，若忽视附加地震土压力，往往会低估墙体变形和滑移风险[13][18]。",
        "最后，土压力分析还能服务于施工组织和运营维护。例如临时堆载控制、墙后回填顺序安排、排水孔和反滤层布置、地下水降排方案选择，都与墙后土压力变化规律密切相关。对于课程作业而言，能够把“计算公式”进一步落实到“设计和施工中的具体用途”，会明显提升答案完整度。",
    ]
    for p in paras:
        add_paragraph(doc, p)


def add_q4(doc: Document, images: dict[str, Path]):
    add_heading(doc, "四、软土地基沉降与承载力评价所需试验、指标、方法及工程实例")
    intro = [
        "软土地基往往具有高含水率、高压缩性、低强度、低渗透性和显著的流变性与结构性。要同时完成沉降量计算与承载力确定，必须把勘察、室内试验、原位测试和计算分析作为一个整体。也就是说，既要回答“土体会不会压缩、会压多少、压多久”，也要回答“在设计荷载作用下能否安全承载以及是否需要加固”[7][14][15]。",
        "从资料获取路径上，可把工作分为三类：第一类是工程地质与水文地质调查，用于识别软土分布、层序、地下水条件与不良夹层；第二类是原位测试，如标准贯入、静力触探、十字板剪切、旁压和载荷试验；第三类是室内试验，包括含水率、密度、液塑限、颗粒分析、固结试验、直剪试验、三轴试验和无侧限抗压试验等。三类资料相互印证，才能避免仅凭单一指标得出片面结论。",
    ]
    for p in intro:
        add_paragraph(doc, p)
    add_image(doc, images["fig4"], "图4 软土地基沉降与承载力评价流程图")

    add_heading(doc, "（一）应完成的试验项目")
    paras = [
        "1. 基本物理性质试验。包括天然含水率、天然密度、土粒比重、孔隙比、饱和度、液限、塑限和塑性指数等。这些指标用于初步判断软土状态、压缩性和分类特征，是后续力学试验和参数选取的基础。",
        "2. 压缩与固结试验。室内一维固结试验可获得压缩模量、压缩系数、压缩指数、回弹指数、固结系数、前期固结压力等关键参数，是沉降计算的核心试验。对于需研究时间效应和预压效果的工程，该试验尤为重要。",
        "3. 强度试验。包括直剪试验、三轴压缩试验（UU、CU、CD）和无侧限抗压试验，用于确定黏聚力 c、内摩擦角 φ、不排水抗剪强度 cu 等指标。若软土灵敏度高、结构性明显，还应关注扰动前后强度差异。",
        "4. 原位测试。标准贯入试验、静力触探试验和十字板剪切试验在软土地基中应用广泛。静力触探可较连续反映土层变化，十字板试验对测定原状软黏土不排水抗剪强度较有优势，而现场平板载荷试验则可直接反映局部承载性能。",
    ]
    for p in paras:
        add_paragraph(doc, p)
    if PHOTO_SOFT_FOUNDATION.exists():
        add_image(doc, PHOTO_SOFT_FOUNDATION, "图6 软土地基加筋路堤现场图（公开授权图片，来源 Wikimedia Commons）", width=Inches(5.4))

    add_heading(doc, "（二）需确定的物理力学性质指标")
    add_table(
        doc,
        [
            ["指标类别", "代表指标", "在沉降计算中的作用", "在承载力计算中的作用"],
            ["基本状态指标", "w、e、γ、Sr、IL", "反映可压缩性与结构状态", "辅助判断软弱性和地层均匀性"],
            ["固结压缩指标", "Es、av、Cc、Cr、cv、pc", "直接用于最终沉降与时间沉降", "间接反映地基变形控制能力"],
            ["强度指标", "c、φ、cu、敏感度", "影响附加应力扩散与稳定分析", "直接决定极限承载力"],
            ["原位测试指标", "N值、qc、fs、u2", "用于经验沉降校核", "用于承载力经验公式和分层判别"],
        ],
        widths=[3.6, 4.5, 5.1, 4.8],
    )
    paras = [
        "对于沉降问题，最关键的是压缩性与固结性指标；对于承载力问题，最关键的是抗剪强度指标与原位测试反映的地层整体性。但在软土地基中，这两类指标并不是相互独立的。比如预压排水会提高固结度，从而提高不排水抗剪强度；而结构性破坏又会在提高压缩性的同时降低承载力。因此，工程分析应注意二者之间的耦合关系。",
    ]
    for p in paras:
        add_paragraph(doc, p)

    add_heading(doc, "（三）计算沉降量的方法及过程")
    paras = [
        "1. 分层总和法。先根据基础尺寸和荷载计算附加应力在各土层中的分布，再根据各层压缩模量或压缩系数求得压缩变形，最后进行分层累加。该方法步骤清楚、应用广泛，是建筑和路基工程沉降计算最常用的方法之一[7][15]。",
        "2. 压缩指数法。对于正常固结或近正常固结软土，可由 e-logp 曲线确定 Cc，并结合初始孔隙比 e0、有效应力和附加应力计算最终压缩量。若为超固结土，则应分再压缩段和正常固结段分别计算。",
        "3. 经验修正法与监测反演法。对大面积软基处理工程，可先用理论法求初值，再结合现场沉降观测采用双曲线法、 Asaoka 法或经验系数修正法对最终沉降和工后沉降进行反演预测。这类方法的工程实用性很强。",
        "4. 时间沉降计算。根据一维或多维固结理论求平均固结度，并将最终沉降换算为任意时刻沉降。若场地有塑料排水板、砂井或真空预压措施，还需考虑径向排水、井阻和涂抹区影响。",
    ]
    for p in paras:
        add_paragraph(doc, p)

    add_heading(doc, "（四）确定承载力的方法及过程")
    paras = [
        "1. 理论公式法。根据条形基础、矩形基础或圆形基础的极限承载力理论，利用 c、φ、γ 等参数计算极限承载力，再除以相应安全系数或按规范换算为承载力特征值。该方法适用于参数较明确、地层相对均匀的情况[7][14]。",
        "2. 规范经验法。依据勘察规范和设计规范中关于标准贯入、静力触探、十字板剪切等原位测试结果与承载力的对应关系，结合基础埋深、宽度和地下水影响进行修正，得到地基承载力特征值。",
        "3. 现场载荷试验法。通过平板载荷试验或原位基础试验直接获取地基变形与荷载关系，是确定局部承载力最直观的方法，特别适合重要工程、争议较大的软弱地基或加固效果验收。",
        "4. 复合地基与加固地基方法。若天然软土承载力不足，可采用换填、砂石桩、水泥土搅拌桩、CFG 桩、真空预压联合堆载等措施形成复合地基，再按复合地基理论或规范方法计算其承载力与沉降。",
    ]
    for p in paras:
        add_paragraph(doc, p)

    add_heading(doc, "（五）工程实例")
    paras = [
        "实例1：滨海高速公路软基。该类工程常穿越淤泥质软土、吹填土和滩涂沉积层，地基承载力低、工后沉降大。工程上通常通过勘察、固结试验与 CPTu 测试确定压缩性和强度指标，再采用塑料排水板联合堆载预压控制沉降，利用监测资料调整卸载时间与后续路面施工时机。",
        "实例2：城市轨道交通车辆段软基处理。车辆段场地面积大、填土高差复杂，对差异沉降极为敏感。常采用真空预压、堆载预压和局部桩网结构的组合方案，沉降计算需考虑分区加载和长期运营控制，承载力则通过原位测试与试验段观测联合校核。",
        "实例3：港区堆场与仓库基础。沿海港区往往位于深厚软土区，堆场荷载大而均布，沉降与承载力问题并重。若仅关注承载力而忽视工后沉降，会导致道面开裂、设备轨道不平顺和排水不畅。因此，工程中通常要求在地基加固前后均开展室内试验、原位测试和现场监测，以形成闭环评价。",
    ]
    for p in paras:
        add_paragraph(doc, p)
    add_paragraph(doc, "总体来看，软土地基的核心并不是“选一个万能公式”，而是根据勘察深度和工程控制目标，把试验指标、原位测试、理论方法和监测反演合理组合。谁能够把这些信息组织成一个完整的工程判断链条，谁的沉降与承载力分析就更可靠。")


def add_q5(doc: Document, images: dict[str, Path]):
    add_heading(doc, "五、砂土振动液化危害、判别方法及工程防治措施")
    intro = [
        "砂土振动液化是地震工程中的重要问题。饱和疏松砂土或粉细砂在强震反复剪切作用下，超静孔隙水压力迅速积累，有效应力显著降低甚至接近于零，土体短时失去抗剪强度和刚度，表现为喷砂冒水、地面沉陷、侧向流动和基础失稳等现象[16][17][18]。",
        "液化并不仅仅发生在滨海填土地基。河漫滩、冲洪积平原、旧河道回填区、人工吹填区和地下水位较浅的砂土场地，若同时满足地震动强、土体疏松和排水条件不利等特征，均存在液化风险。由于液化具有突发性和大范围影响，一旦低估其风险，就可能对建筑、桥梁、港工和地下管线造成系统性破坏。",
    ]
    for p in intro:
        add_paragraph(doc, p)
    add_image(doc, images["fig5"], "图5 砂土振动液化机理与防治思路示意图")

    add_heading(doc, "（一）砂土液化的典型危害及实例")
    paras = [
        "1. 建筑物不均匀沉陷与倾斜。液化后地基刚度和强度大幅下降，上部结构可能整体下沉、局部沉陷甚至倾斜。历史地震中大量浅基础房屋因下伏砂层液化而出现明显倾覆和失稳。",
        "2. 路基、堤岸和码头侧向位移。河岸、海堤、重力式码头和填海场地在液化时易发生大范围侧向流动，导致挡墙外鼓、桩基弯折、路堤开裂和岸线位移。这类危害对交通和港航工程尤为敏感。",
        "3. 地下构筑物与管线破坏。液化引起的地面开裂、差异沉降和土体浮托效应会使管线接头脱开、检查井上浮、地下室周边土体松弛，严重时影响生命线系统运行。",
        "4. 典型实例。1976 年唐山地震、2008 年汶川地震部分河谷地带以及 2011 年日本东日本大地震沿海填海区，都出现了明显喷砂冒水、地基沉陷和港口设施破坏现象。这些案例说明，液化危害常常兼具“强度丧失”和“变形放大”两重后果。",
    ]
    for p in paras:
        add_paragraph(doc, p)
    if PHOTO_LIQUEFACTION.exists():
        add_image(doc, PHOTO_LIQUEFACTION, "图8 地震液化与侧向扩展现场图（公开授权图片，来源 Wikimedia Commons）", width=Inches(5.4))

    add_heading(doc, "（二）规范中的液化判别方法")
    paras = [
        "按照《建筑抗震设计规范》GB 50011 的思路，液化判别通常分初步判别与进一步判别两个层次[8]。初步判别主要结合地层时代、地下水位、土类、埋深和地震设防烈度等条件，筛除不需要进行深入液化验算的场地；进一步判别则针对可能液化的饱和砂土、粉土层，利用标准贯入试验击数等指标，结合埋深修正和地震影响修正，判断各层是否液化及液化等级。",
        "在工程实践中，标准贯入法因资料获取方便而应用最广，但对于细砂、粉砂和夹层复杂场地，仅凭单一 SPT 指标可能不足。此时可结合静力触探法、剪切波速法、场地反应分析或 Seed-Idriss 简化法对液化潜势进行综合判断[16][17]。",
        "Seed-Idriss 简化法的基本思想是比较地震诱发循环应力比 CSR 与土层抗液化能力 CRR。当 CSR 大于 CRR 时，液化风险较高；反之则较低。该方法可以较好地把地震动强度、埋深覆盖应力和土层密实程度联系起来，是国际上应用很广的工程方法[16]。",
    ]
    for p in paras:
        add_paragraph(doc, p)

    add_heading(doc, "（三）工程防治措施")
    add_table(
        doc,
        [
            ["防治路线", "主要做法", "适用场景", "作用机理"],
            ["提高密实度", "振冲、强夯、爆破挤密", "浅层或中浅层疏松砂土", "提高相对密度，增强抗液化能力"],
            ["加快排水消压", "砂井、碎石桩、排水板", "饱和砂土或粉砂层", "降低超孔压积聚速度"],
            ["换填与复合地基", "换填垫层、CFG桩、搅拌桩", "局部基础或中等液化场地", "减弱液化影响并提高整体刚度"],
            ["采用深基础", "桩基础穿越液化层", "重要建筑、桥梁和码头", "把荷载传至稳定土层"],
            ["构造与抗震措施", "地下连续墙、加筋、柔性接头", "岸墙、地下管线和地下结构", "控制变形与附属结构破坏"],
        ],
        widths=[3.6, 4.8, 4.6, 5.0],
    )
    paras = [
        "液化防治不能只追求“完全不液化”，而应结合工程重要性、震后功能要求和经济性确定控制目标。对一般工业与民用建筑，可通过场地换填、夯实和基础形式调整降低风险；对桥梁、港口、油气管线和生命线工程，则通常需要兼顾抗液化和控制震后变形两方面要求。",
        "值得注意的是，液化判别和防治必须与场地地震反应分析相结合。若场地存在厚覆盖层、局部饱和夹层或填海回填区，地震动放大、排水条件差和土体非均匀性都可能导致局部高风险区。此时即使整体场地液化等级不高，局部构筑物也可能需要更严格的处理措施。",
        "因此，在课程作业中写液化问题时，最好按照“危害表现—判别思路—规范方法—工程措施—适用对象”的顺序展开，这样既符合规范逻辑，也更容易体现对工程防灾的理解。"
    ]
    for p in paras:
        add_paragraph(doc, p)


def add_suggestions(doc: Document):
    add_heading(doc, "六、可进一步完善的建议")
    paras = [
        "从完成课程大作业的角度看，若后续还有时间，可进一步从三个方向提升质量。第一，补充 1 至 2 个更贴近本地区或本专业方向的工程案例，比如辽宁地区软土地基、公路挡墙或滨水基坑案例，使案例与课程教学背景更加贴合。第二，可在沉降计算与液化判别部分增加一页“常用公式与参数说明”，将变量含义集中整理，便于老师快速查看关键技术点。第三，若条件允许，可以补充一张“不同问题之间的联系图”，例如把渗流、固结、土压力与液化统一放在“有效应力变化”这条主线上解释，这会使整份作业的整体逻辑更强。",
        "此外，正式提交前建议再进行一次细节核对，包括：学生信息是否补全；图号和表号是否连续；参考文献编号与正文引用是否一致；个别长段落是否需要适当拆分；以及 Word 打开后目录、分页和图片位置是否稳定。对于课程作业而言，这些看似细小的排版与校核工作，往往正是决定最终观感和得分的重要环节。",
    ]
    for p in paras:
        add_paragraph(doc, p)


def build_doc() -> Path:
    ensure_dirs()
    images = build_images()
    doc = Document()
    config_document(doc)
    add_cover(doc)
    add_contents(doc)
    add_q1(doc, images)
    doc.add_page_break()
    add_q2(doc, images)
    doc.add_page_break()
    add_q3(doc, images)
    doc.add_page_break()
    add_q4(doc, images)
    doc.add_page_break()
    add_q5(doc, images)
    doc.add_page_break()
    add_suggestions(doc)
    doc.add_page_break()
    add_reference_list(doc)
    doc.save(OUT_DOC)
    return OUT_DOC


if __name__ == "__main__":
    out = build_doc()
    print(out)
