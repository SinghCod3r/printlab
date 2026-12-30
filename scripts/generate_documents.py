import pathlib

OUTPUT_DIR = pathlib.Path(__file__).resolve().parent.parent / "tests" / "documents"
A4 = (595, 842)
LETTER = (612, 792)


class PdfBuilder:
    def __init__(self):
        self.objects = []

    def add(self, body):
        object_id = len(self.objects) + 1
        self.objects.append(body)
        return object_id

    def build(self, catalog_id):
        chunks = [b"%PDF-1.4\n%\xe2\xe3\xcf\xd3\n"]
        offsets = [0]
        for index, body in enumerate(self.objects, start=1):
            offsets.append(sum(len(chunk) for chunk in chunks))
            payload = body.encode("latin-1") if isinstance(body, str) else body
            chunks.append(f"{index} 0 obj\n".encode("ascii") + payload + b"\nendobj\n")
        xref_offset = sum(len(chunk) for chunk in chunks)
        chunks.append(f"xref\n0 {len(self.objects) + 1}\n".encode("ascii"))
        chunks.append(b"0000000000 65535 f \n")
        for offset in offsets[1:]:
            chunks.append(f"{offset:010d} 00000 n \n".encode("ascii"))
        chunks.append(
            f"trailer\n<< /Size {len(self.objects) + 1} /Root {catalog_id} 0 R >>\nstartxref\n{xref_offset}\n%%EOF\n".encode("ascii")
        )
        return b"".join(chunks)


def make_pdf(pages, extra_resources=None):
    pdf = PdfBuilder()
    font_id = pdf.add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>")
    bold_font_id = pdf.add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>")
    pages_id = pdf.add("")
    page_ids = []

    for media_box, stream, page_resources in pages:
        encoded = stream.encode("latin-1")
        content_id = pdf.add(f"<< /Length {len(encoded)} >>\nstream\n{stream}\nendstream")
        resources = [f"/Font << /F1 {font_id} 0 R /F2 {bold_font_id} 0 R >>"]
        if extra_resources:
            resources.extend(extra_resources(pdf))
        if page_resources:
            resources.extend(page_resources(pdf))
        res_dict = "<< " + " ".join(resources) + " >>"
        w, h = media_box
        page_ids.append(
            pdf.add(
                f"<< /Type /Page /Parent {pages_id} 0 R /MediaBox [0 0 {w} {h}] /Resources {res_dict} /Contents {content_id} 0 R >>"
            )
        )

    kids = " ".join(f"{pid} 0 R" for pid in page_ids)
    pdf.objects[pages_id - 1] = f"<< /Type /Pages /Kids [{kids}] /Count {len(page_ids)} >>"
    catalog_id = pdf.add(f"<< /Type /Catalog /Pages {pages_id} 0 R >>")
    return pdf.build(catalog_id)


def circle_path(cx, cy, r):
    k = 0.5522847498 * r
    return (
        f"{cx + r:.2f} {cy:.2f} m "
        f"{cx + r:.2f} {cy + k:.2f} {cx + k:.2f} {cy + r:.2f} {cx:.2f} {cy + r:.2f} c "
        f"{cx - k:.2f} {cy + r:.2f} {cx - r:.2f} {cy + k:.2f} {cx - r:.2f} {cy:.2f} c "
        f"{cx - r:.2f} {cy - k:.2f} {cx - k:.2f} {cy - r:.2f} {cx:.2f} {cy - r:.2f} c "
        f"{cx + k:.2f} {cy - r:.2f} {cx + r:.2f} {cy - k:.2f} {cx + r:.2f} {cy:.2f} c h"
    )


def duplex_tumble_pdf():
    page1 = "\n".join([
        "0.1 g 36 740 523 66 re f",
        "1 g BT /F2 22 Tf 52 764 Td (SHORT-EDGE DUPLEX - PAGE 1 FRONT) Tj ET",
        "0 g BT /F2 18 Tf 52 680 Td (TOP EDGE MARKER) Tj ET",
        "0.25 g 52 640 180 28 re f",
        "0 g 1 w 36 36 523 680 re S",
        "0 g 2 w 297.5 140 m 297.5 520 l S",
        "0 g 275 495 m 297.5 525 l 320 495 l S",
        "0 g BT /F1 14 Tf 52 60 Td (BOTTOM EDGE MARKER - FLIP ON SHORT EDGE) Tj ET",
    ])
    page2 = "\n".join([
        "0.85 g 36 740 523 66 re f",
        "0 g BT /F2 22 Tf 52 764 Td (SHORT-EDGE DUPLEX - PAGE 2 BACK) Tj ET",
        "0 g 1 w 36 36 523 680 re S",
        "0.4 g 363 640 180 28 re f",
        "0 g 1.5 w 180 300 235 160 re S",
        "0 g BT /F2 20 Tf 220 375 Td (BACK SIDE OK) Tj ET",
        "0 g BT /F1 14 Tf 52 60 Td (BOTTOM - SHOULD ALIGN AFTER TUMBLE) Tj ET",
    ])
    return make_pdf([(A4, page1, None), (A4, page2, None)])


def landscape_pdf():
    content = "\n".join([
        "0.12 0.30 0.68 rg 24 520 794 50 re f",
        "1 1 1 rg BT /F2 20 Tf 40 538 Td (PRINTLAB LANDSCAPE ORIENTATION TEST - 842 x 595 PT) Tj ET",
        "0.1 0.1 0.1 RG 2 w 24 24 794 480 re S",
        "0.85 0.25 0.20 rg 48 340 220 120 re f",
        "1 1 1 rg BT /F2 18 Tf 82 394 Td (LEFT / TOP) Tj ET",
        "0.10 0.62 0.42 rg 574 48 220 120 re f",
        "1 1 1 rg BT /F2 18 Tf 604 102 Td (RIGHT / BOTTOM) Tj ET",
        "0.1 0.1 0.1 RG 3 w 320 260 m 520 260 l S 495 280 m 520 260 l 495 240 l S",
        "0.1 0.1 0.1 rg BT /F1 14 Tf 340 225 Td (READING DIRECTION ->) Tj ET",
    ])
    return make_pdf([((842, 595), content, None)])


def letter_pdf():
    content = "\n".join([
        "0.0 g 1.5 w 24 24 564 744 re S",
        "0.0 g 0.75 w 42 42 528 708 re S",
        "0.15 g 42 690 528 60 re f",
        "1 g BT /F2 20 Tf 60 714 Td (US LETTER REGISTRATION TEST 612 x 792) Tj ET",
        "0 g 18 774 m 42 774 l 30 762 m 30 786 l S",
        "0 g 570 774 m 594 774 l 582 762 m 582 786 l S",
        "0 g 18 18 m 42 18 l 30 6 m 30 30 l S",
        "0 g 570 18 m 594 18 l 582 6 m 582 30 l S",
        "0 g BT /F1 13 Tf 60 400 Td (All four corner crosshairs and double frame must stay unclipped.) Tj ET",
        "0.5 g 60 120 492 200 re f",
        "1 g BT /F2 16 Tf 220 212 Td (LETTER 8.5 x 11 IN) Tj ET",
    ])
    return make_pdf([(LETTER, content, None)])


def transparency_pdf():
    def page_resources(pdf):
        gs_normal = pdf.add("<< /Type /ExtGState /ca 0.55 /CA 0.80 /BM /Normal >>")
        gs_mult = pdf.add("<< /Type /ExtGState /ca 0.75 /CA 0.75 /BM /Multiply >>")
        gs_screen = pdf.add("<< /Type /ExtGState /ca 0.70 /CA 0.70 /BM /Screen >>")
        return [f"/ExtGState << /GS1 {gs_normal} 0 R /GS2 {gs_mult} 0 R /GS3 {gs_screen} 0 R >>"]

    content = "\n".join([
        "0.08 0.08 0.12 rg BT /F2 20 Tf 48 780 Td (ALPHA TRANSPARENCY & BLEND MODES) Tj ET",
        "0.92 0.92 0.94 rg 48 500 500 240 re f",
        "0.12 0.12 0.12 rg 48 560 500 28 re f",
        "q /GS1 gs 0.90 0.15 0.15 rg " + circle_path(220, 620, 95) + " f Q",
        "q /GS1 gs 0.10 0.45 0.95 rg " + circle_path(315, 620, 95) + " f Q",
        "q /GS1 gs 0.15 0.78 0.35 rg " + circle_path(267, 565, 95) + " f Q",
        "0.1 0.1 0.1 rg BT /F1 12 Tf 48 470 Td (Top: Normal alpha ca=0.55 over light and dark bars) Tj ET",
        "0.15 0.25 0.40 rg 48 210 230 220 re f",
        "q /GS2 gs 0.98 0.78 0.10 rg " + circle_path(135, 320, 72) + " f Q",
        "q /GS2 gs 0.95 0.20 0.55 rg " + circle_path(190, 320, 72) + " f Q",
        "0.15 0.25 0.40 rg 318 210 230 220 re f",
        "q /GS3 gs 0.98 0.78 0.10 rg " + circle_path(405, 320, 72) + " f Q",
        "q /GS3 gs 0.20 0.85 0.95 rg " + circle_path(460, 320, 72) + " f Q",
        "0.1 0.1 0.1 rg BT /F1 12 Tf 48 185 Td (Bottom Left: Multiply   Bottom Right: Screen) Tj ET",
    ])
    return make_pdf([(A4, content, page_resources)])


def vectors_gradients_pdf():
    def page_resources(pdf):
        func_id = pdf.add("<< /FunctionType 2 /Domain [0 1] /C0 [0.05 0.25 0.82] /C1 [0.96 0.62 0.04] /N 1 >>")
        shading_id = pdf.add(f"<< /ShadingType 2 /ColorSpace /DeviceRGB /Coords [48 0 547 0] /Function {func_id} 0 R /Extend [true true] >>")
        return [f"/Shading << /Sh1 {shading_id} 0 R >>"]

    lines = [
        "0.08 0.08 0.12 rg BT /F2 20 Tf 48 780 Td (HAIRLINE VECTORS & AXIAL GRADIENT) Tj ET",
    ]
    for index, width in enumerate([0.25, 0.5, 1.0, 2.0, 4.0]):
        y = 730 - index * 28
        lines.append(f"0.1 0.1 0.1 RG {width:.2f} w 48 {y} m 460 {y} l S")
        lines.append(f"0.1 0.1 0.1 rg BT /F1 11 Tf 472 {y - 4} Td ({width:.2f} pt) Tj ET")

    lines.extend([
        "0.8 0.1 0.1 RG 1.2 w [6 3] 0 d 48 560 m 547 560 l S [] 0 d",
        "0.1 0.45 0.85 RG 1.5 w [10 4 2 4] 0 d 48 532 m 547 532 l S [] 0 d",
        "0.05 0.55 0.35 RG 2.0 w 48 420 m 190 520 380 320 547 450 c S",
        "0.60 0.15 0.72 RG 1.0 w 48 390 m 220 490 360 290 547 420 c S",
        "q 48 160 499 170 re W n /Sh1 sh Q",
        "0.1 0.1 0.1 RG 1 w 48 160 499 170 re S",
        "0.1 0.1 0.1 rg BT /F1 12 Tf 48 138 Td (ShadingType 2 DeviceRGB axial gradient: blue to amber) Tj ET",
    ])
    return make_pdf([(A4, "\n".join(lines), page_resources)])


def multipage_order_pdf():
    pages = []
    for number in range(1, 5):
        shade = 0.15 + (number - 1) * 0.18
        corner_x = 48 if number % 2 == 1 else 427
        corner_y = 690 if number <= 2 else 90
        content = "\n".join([
            f"{shade:.2f} g 48 760 499 40 re f",
            f"{1.0 - shade:.2f} g BT /F2 18 Tf 64 774 Td (MULTIPAGE ORDER TEST - SHEET {number} OF 4) Tj ET",
            "0 g 1.5 w 36 36 523 770 re S",
            f"0.1 g {corner_x} {corner_y} 120 50 re f",
            f"0 g BT /F2 180 Tf 245 360 Td ({number}) Tj ET",
        ])
        pages.append((A4, content, None))
    return make_pdf(pages)


DOCUMENTS = {
    "duplex-tumble.pdf": duplex_tumble_pdf,
    "landscape.pdf": landscape_pdf,
    "letter.pdf": letter_pdf,
    "transparency.pdf": transparency_pdf,
    "vectors-gradients.pdf": vectors_gradients_pdf,
    "multipage-order.pdf": multipage_order_pdf,
}


def main():
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    for filename, builder in DOCUMENTS.items():
        (OUTPUT_DIR / filename).write_bytes(builder())
        print(f"Wrote {filename}")


if __name__ == "__main__":
    main()
