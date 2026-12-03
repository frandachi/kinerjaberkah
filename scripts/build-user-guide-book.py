#!/usr/bin/env python3
"""Bangun docs/Buku-Panduan-Pengguna-Kinerja-Berkah.docx dari docs/buku-panduan/*.md.

Jalankan dari root repo (butuh pandoc dan python-docx):
  .venv-docs/bin/python scripts/build-user-guide-book.py
"""
import re
import shutil
import subprocess
import sys
import tempfile
import zipfile
from pathlib import Path

from docx import Document
from docx.enum.style import WD_STYLE_TYPE
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import parse_xml
from docx.oxml.ns import nsdecls, qn
from docx.shared import Cm, Pt, RGBColor

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "docs" / "buku-panduan"
OUT = ROOT / "docs" / "Buku-Panduan-Pengguna-Kinerja-Berkah.docx"

NAVY = "1E4C81"
BLUE = "2F75B5"
FONT = "Calibri"

PPR_ORDER = [
    "pStyle", "keepNext", "keepLines", "pageBreakBefore", "framePr", "widowControl", "numPr",
    "suppressLineNumbers", "pBdr", "shd", "tabs", "suppressAutoHyphens", "kinsoku", "wordWrap",
    "overflowPunct", "topLinePunct", "autoSpaceDE", "autoSpaceDN", "bidi", "adjustRightInd",
    "snapToGrid", "spacing", "ind", "contextualSpacing", "mirrorIndents", "suppressOverlap", "jc",
    "textDirection", "textAlignment", "textboxTightWrap", "outlineLvl", "divId", "cnfStyle",
    "rPr", "sectPr", "pPrChange",
]


def insert_ppr(ppr, element):
    """Sisipkan elemen pPr sesuai urutan skema agar Word tidak menolak berkas."""
    name = element.tag.split("}")[1]
    idx = PPR_ORDER.index(name)
    for existing in list(ppr):
        ename = existing.tag.split("}")[1]
        if ename == name:
            ppr.remove(existing)
    for child in ppr:
        cname = child.tag.split("}")[1]
        if cname in PPR_ORDER and PPR_ORDER.index(cname) > idx:
            child.addprevious(element)
            return
    ppr.append(element)


def set_font(style, size=None, bold=None, color=None, italic=None):
    rpr = style.element.get_or_add_rPr()
    for old in rpr.findall(qn("w:rFonts")):
        rpr.remove(old)
    style.font.name = FONT
    fonts = rpr.find(qn("w:rFonts"))
    for attr in ("w:cs", "w:eastAsia"):
        fonts.set(qn(attr), FONT)
    if size is not None:
        style.font.size = Pt(size)
    if bold is not None:
        style.font.bold = bold
    if italic is not None:
        style.font.italic = italic
    if color:
        style.font.color.rgb = RGBColor.from_string(color)
        color_el = rpr.find(qn("w:color"))
        for attr in ("w:themeColor", "w:themeShade", "w:themeTint"):
            if color_el is not None and color_el.get(qn(attr)) is not None:
                del color_el.attrib[qn(attr)]


def border(side, color, size=8, space=4):
    return f'<w:{side} w:val="single" w:sz="{size}" w:space="{space}" w:color="{color}"/>'


def add_callout(doc, name, color, fill):
    style = doc.styles.add_style(name, WD_STYLE_TYPE.PARAGRAPH)
    style.base_style = doc.styles["Body Text"]
    set_font(style, size=10.5)
    pf = style.paragraph_format
    pf.space_before = Pt(8)
    pf.space_after = Pt(8)
    pf.left_indent = Cm(0.3)
    pf.right_indent = Cm(0.3)
    pf.keep_together = True
    ppr = style.element.get_or_add_pPr()
    insert_ppr(ppr, parse_xml(f'<w:pBdr {nsdecls("w")}>{border("left", color, 24, 8)}</w:pBdr>'))
    insert_ppr(ppr, parse_xml(f'<w:shd {nsdecls("w")} w:val="clear" w:color="auto" w:fill="{fill}"/>'))


TABLE_STYLE = f"""
<w:style {nsdecls("w")} w:type="table" w:default="1" w:styleId="Table">
  <w:name w:val="Table"/>
  <w:basedOn w:val="TableNormal"/>
  <w:semiHidden/>
  <w:unhideWhenUsed/>
  <w:qFormat/>
  <w:tblPr>
    <w:tblInd w:w="0" w:type="dxa"/>
    <w:tblBorders>
      <w:top w:val="single" w:sz="8" w:space="0" w:color="{NAVY}"/>
      <w:bottom w:val="single" w:sz="8" w:space="0" w:color="{NAVY}"/>
      <w:insideH w:val="single" w:sz="4" w:space="0" w:color="CBD5E1"/>
    </w:tblBorders>
    <w:tblCellMar>
      <w:top w:w="50" w:type="dxa"/>
      <w:left w:w="100" w:type="dxa"/>
      <w:bottom w:w="50" w:type="dxa"/>
      <w:right w:w="100" w:type="dxa"/>
    </w:tblCellMar>
  </w:tblPr>
  <w:tblStylePr w:type="firstRow">
    <w:rPr><w:b/><w:color w:val="FFFFFF"/></w:rPr>
    <w:tcPr>
      <w:shd w:val="clear" w:color="auto" w:fill="{NAVY}"/>
      <w:vAlign w:val="center"/>
    </w:tcPr>
  </w:tblStylePr>
</w:style>
"""


def build_reference(path: Path):
    subprocess.run(
        ["pandoc", "-o", str(path), "--print-default-data-file", "reference.docx"], check=True
    )
    doc = Document(str(path))
    st = doc.styles

    sec = doc.sections[0]
    sec.page_width, sec.page_height = Cm(21.0), Cm(29.7)
    sec.left_margin, sec.right_margin = Cm(3.0), Cm(2.5)
    sec.top_margin, sec.bottom_margin = Cm(2.5), Cm(2.3)
    sec.header_distance = sec.footer_distance = Cm(1.2)
    sec.different_first_page_header_footer = True

    for name in ("Normal", "Body Text", "First Paragraph", "Compact"):
        set_font(st[name], size=11 if name != "Compact" else 10, color="1F2937")
    for name in ("Body Text", "First Paragraph"):
        pf = st[name].paragraph_format
        pf.space_before, pf.space_after = Pt(4), Pt(8)
        pf.line_spacing = 1.15
    st["Compact"].paragraph_format.space_before = Pt(2)
    st["Compact"].paragraph_format.space_after = Pt(2)

    h1 = st["Heading 1"]
    set_font(h1, size=24, bold=True, color=NAVY)
    h1.paragraph_format.page_break_before = True
    h1.paragraph_format.space_before = Pt(0)
    h1.paragraph_format.space_after = Pt(16)
    insert_ppr(h1.element.get_or_add_pPr(), parse_xml(f'<w:pBdr {nsdecls("w")}>{border("bottom", NAVY, 12, 6)}</w:pBdr>'))
    set_font(st["Heading 2"], size=16, bold=True, color=BLUE)
    st["Heading 2"].paragraph_format.space_before = Pt(18)
    st["Heading 2"].paragraph_format.space_after = Pt(6)
    set_font(st["Heading 3"], size=13, bold=True, color="334155")
    st["Heading 3"].paragraph_format.space_before = Pt(12)
    st["Heading 3"].paragraph_format.space_after = Pt(4)
    set_font(st["Heading 4"], size=11.5, bold=True, color="334155")

    toc = st["TOC Heading"]
    set_font(toc, size=24, bold=True, color=NAVY)
    toc.paragraph_format.space_before = Pt(0)
    toc.paragraph_format.page_break_before = False
    toc.paragraph_format.space_after = Pt(16)

    set_font(st["Title"], size=44, bold=True, color=NAVY)
    set_font(st["Subtitle"], size=18, bold=False, color=BLUE)
    set_font(st["Author"], size=14, bold=True, color="334155")
    set_font(st["Date"], size=12, bold=False, color="64748B")
    # Subtitle, Author, dan Date mewarisi Title, jadi jarak atas harus ditetapkan eksplisit.
    spacing = {"Title": (150, 14), "Subtitle": (0, 150), "Author": (0, 6), "Date": (0, 0)}
    for n, (before, after) in spacing.items():
        st[n].paragraph_format.space_before = Pt(before)
        st[n].paragraph_format.space_after = Pt(after)
        st[n].paragraph_format.alignment = WD_ALIGN_PARAGRAPH.CENTER

    tab_pos = 8780  # lebar teks 15,5 cm dalam twips
    for name, indent, before, bold in (("toc 1", 0, 8, True), ("toc 2", 0.6, 0, False)):
        toc_style = st.add_style(name, WD_STYLE_TYPE.PARAGRAPH)
        toc_style.base_style = st["Normal"]
        set_font(toc_style, size=11 if bold else 10.5, bold=bold, color="1F2937")
        toc_style.paragraph_format.space_before = Pt(before)
        toc_style.paragraph_format.space_after = Pt(2)
        toc_style.paragraph_format.left_indent = Cm(indent)
        insert_ppr(
            toc_style.element.get_or_add_pPr(),
            parse_xml(f'<w:tabs {nsdecls("w")}><w:tab w:val="right" w:leader="dot" w:pos="{tab_pos}"/></w:tabs>'),
        )

    for name in ("Title Char", "Subtitle Char", "Heading 1 Char", "Heading 2 Char", "Heading 3 Char", "Body Text Char"):
        if name in [s.name for s in st]:
            set_font(st[name])

    old = st["Table"].element
    old.addprevious(parse_xml(TABLE_STYLE))
    old.getparent().remove(old)

    add_callout(doc, "Catatan", BLUE, "EAF2FB")
    add_callout(doc, "Tips", "2E8B57", "E9F6EE")
    add_callout(doc, "Peringatan", "C0392B", "FDEDEB")
    add_callout(doc, "Contoh", "B7791F", "FFF6E0")

    header = sec.header.paragraphs[0]
    header.text = "Kinerja Berkah — Buku Panduan Pengguna"
    header.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    for run in header.runs:
        run.font.size = Pt(9)
        run.font.name = FONT
        run.font.color.rgb = RGBColor.from_string("64748B")

    footer = sec.footer.paragraphs[0]
    footer.alignment = WD_ALIGN_PARAGRAPH.CENTER
    footer._p.append(
        parse_xml(
            f'<w:fldSimple {nsdecls("w")} w:instr=" PAGE ">'
            '<w:r><w:rPr><w:sz w:val="18"/><w:color w:val="64748B"/></w:rPr><w:t>1</w:t></w:r>'
            "</w:fldSimple>"
        )
    )
    doc.save(str(path))


def add_static_toc(docx_path: Path):
    """Isi daftar isi dengan judul bab sebagai cadangan; Word memperbarui bidang ini saat dibuka."""
    with zipfile.ZipFile(docx_path) as zin:
        items = {n: zin.read(n) for n in zin.namelist()}
        infos = {i.filename: i for i in zin.infolist()}
    doc = items["word/document.xml"].decode("utf-8")
    styles = items["word/styles.xml"].decode("utf-8")
    toc_ids = {}
    for level in (1, 2):
        m = re.search(r'<w:style [^>]*w:styleId="([^"]+)"[^>]*>\s*<w:name w:val="toc %d"' % level, styles)
        toc_ids[level] = m.group(1) if m else None

    sdt_end = doc.find("</w:sdt>")
    body = doc[sdt_end:]
    entries = []
    for m in re.finditer(r'<w:p><w:pPr><w:pStyle w:val="Heading([12])" ?/></w:pPr>(.*?)</w:p>', body, re.S):
        level = int(m.group(1))
        runs = m.group(2).replace("<w:tab />", "<w:t> </w:t>").replace("<w:tab/>", "<w:t> </w:t>")
        text = "  ".join(t.strip() for t in re.findall(r"<w:t[^>]*>(.*?)</w:t>", runs, re.S) if t.strip())
        if text:
            entries.append((level, text))
    if not entries:
        return

    def para(level, text, first=False, last=False):
        style = f'<w:pStyle w:val="{toc_ids[level]}"/>' if toc_ids.get(level) else ""
        pre = (
            '<w:r><w:fldChar w:fldCharType="begin" w:dirty="true"/></w:r>'
            '<w:r><w:instrText xml:space="preserve"> TOC \\o "1-2" \\h \\z \\u </w:instrText></w:r>'
            '<w:r><w:fldChar w:fldCharType="separate"/></w:r>'
        ) if first else ""
        post = '<w:r><w:fldChar w:fldCharType="end"/></w:r>' if last else ""
        return f'<w:p><w:pPr>{style}</w:pPr>{pre}<w:r><w:t xml:space="preserve">{text}</w:t></w:r>{post}</w:p>'

    last_idx = len(entries) - 1
    toc_xml = "".join(
        para(level, text, first=(i == 0), last=(i == last_idx))
        for i, (level, text) in enumerate(entries)
    )
    pattern = re.compile(r'<w:p><w:r><w:fldChar w:fldCharType="begin" w:dirty="true" />.*?</w:p>(?=</w:sdtContent>)', re.S)
    new_doc, count = pattern.subn(lambda _: toc_xml, doc, count=1)
    if count != 1:
        raise RuntimeError("Bidang daftar isi pandoc tidak ditemukan")
    # Sampul diakhiri pemisah halaman eksplisit agar daftar isi selalu mulai di halaman baru.
    new_doc, n_break = re.subn(
        r'(<w:pStyle w:val="Date" ?/>.*?)(</w:p>)',
        lambda m: m.group(1) + '<w:r><w:br w:type="page"/></w:r>' + m.group(2),
        new_doc,
        count=1,
        flags=re.S,
    )
    if n_break != 1:
        raise RuntimeError("Paragraf tanggal sampul tidak ditemukan")
    items["word/document.xml"] = new_doc.encode("utf-8")

    tmp = docx_path.with_suffix(".tmp")
    with zipfile.ZipFile(tmp, "w", zipfile.ZIP_DEFLATED) as zout:
        for name, data in items.items():
            zout.writestr(infos[name], data, zipfile.ZIP_DEFLATED)
    shutil.move(str(tmp), str(docx_path))


def main():
    chapters = sorted(SRC.glob("[0-9][0-9]-*.md"))
    if not chapters:
        sys.exit("Tidak ada berkas bab di docs/buku-panduan")
    with tempfile.TemporaryDirectory() as tmp:
        ref = Path(tmp) / "reference.docx"
        build_reference(ref)
        cmd = [
            "pandoc", str(SRC / "metadata.yaml"), *map(str, chapters),
            "-f", "markdown+pipe_tables+fenced_divs+header_attributes",
            "-o", str(OUT),
            f"--reference-doc={ref}",
            "--toc", "--toc-depth=2", "--number-sections",
        ]
        subprocess.run(cmd, check=True, cwd=str(ROOT))
    add_static_toc(OUT)
    print(f"OK: {OUT} ({OUT.stat().st_size} bytes)")


if __name__ == "__main__":
    main()
