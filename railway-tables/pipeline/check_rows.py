"""Check the table rows against the PDF's own text.

Every row ID printed on a page should appear the same number of times in the rows
kept from that page. A lost row shows up as an ID the page prints more often than
the rows hold it; a misread one as an ID the rows hold that the page does not print.
Counting per page, not checking that IDs run without gaps, matters here: a lost row
can be the last of its report, and one recommendation can have a row per
organisation that must act.

It needs a text layer, so a scanned page cannot be checked, and it says nothing
about column labels.

Run with no arguments for the self check, or:
    python check_rows.py extraction.json your.pdf [ROW_ID_PATTERN]
"""

import json
import re
import sys
from collections import Counter
from pathlib import Path

import pymupdf

from join_pages import RAIB_ROW_ID, tables


def mismatches(extracted, pdf, row_id=RAIB_ROW_ID, fix=True):
    """(row ID, page, times the page prints it, times the rows hold it) where they differ."""
    rid = re.compile(row_id)
    rows = Counter(
        (m.group(0), r["page"])
        for t in tables(extracted, row_id, fix)
        for r in t
        if (m := rid.search(" ".join(r["cells"])))
    )
    first, last = extracted["page_range"]
    with pymupdf.open(pdf) as doc:
        pages = range(first, min(last, doc.page_count) + 1)  # pages with no table too
        text = Counter(
            (i, p) for p in pages for i in rid.findall(doc[p - 1].get_text())
        )
    return sorted(
        (i, p, text[i, p], rows[i, p])
        for i, p in text.keys() | rows.keys()
        if text[i, p] != rows[i, p]
    )


def demo():
    here = Path(__file__).resolve().parent.parent
    extracted = json.loads(
        (here / "results/extraction-raib-pages-1-4.json").read_text(encoding="utf-8")
    )
    pdf = here / "documents/raib-recommendations-index.pdf"
    without_fix = mismatches(extracted, pdf, fix=False)
    assert without_fix == [
        ("01/2024/04", 3, 1, 0),
        ("07/2023/04", 4, 1, 0),
        ("13/2024/03", 2, 1, 0),
    ], without_fix
    assert mismatches(extracted, pdf) == []
    print("check_rows self check ok: 3 lost rows flagged without the fix, 0 with it")


if __name__ == "__main__":
    if len(sys.argv) == 1:
        demo()
    else:
        ex = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))
        found = mismatches(
            ex, sys.argv[2], sys.argv[3] if len(sys.argv) > 3 else RAIB_ROW_ID
        )
        for i, p, in_text, in_rows in found:
            print(f"{i} page {p}: printed {in_text} times, in the rows {in_rows} times")
        sys.exit(1 if found else 0)
