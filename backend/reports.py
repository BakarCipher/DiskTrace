import csv, io, html, platform
from datetime import datetime, timezone
from importlib.metadata import version, PackageNotFoundError
from collections import Counter
from pathlib import Path
from reportlab.platypus import (
    SimpleDocTemplate,
    Paragraph,
    Spacer,
    Table,
    TableStyle,
    PageBreak,
)
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from .db import serialize, now

REPORT_TYPES = {
    "investigation",
    "disk",
    "recovery",
    "metadata",
    "integrity",
    "custody",
    "timeline",
}


def report_rows(kind, records, logs):
    mapping = {
        "disk": {"image", "partition", "file"},
        "recovery": {"recovered", "carved"},
        "metadata": {"metadata"},
        "integrity": {"hash", "evidence"},
        "investigation": {"image", "evidence", "recovered", "carved", "note"},
    }
    if kind in ("custody", "timeline"):
        rows = [
            {"time": l.created, "actor": l.actor_id, "action": l.action}
            for l in logs
            if kind == "timeline" or l.kind == "custody"
        ]
        if kind == "timeline":
            for r in records:
                if r.kind != "file":
                    continue
                for key, label in [
                    ("crtime", "Created"),
                    ("mtime", "Modified"),
                    ("atime", "Accessed"),
                    ("ctime", "Metadata changed"),
                ]:
                    if not r.details.get(key):
                        continue
                    try:
                        rows.append(
                            {
                                "time": datetime.fromtimestamp(
                                    r.details[key], timezone.utc
                                ).isoformat(),
                                "actor": "Source filesystem",
                                "action": label + ": " + r.details["full_path"],
                            }
                        )
                    except (ValueError, OverflowError, OSError):
                        pass
        return sorted(rows, key=lambda r: r["time"])
    return [
        {
            "name": r.name,
            "type": r.kind,
            "status": r.status,
            "size": r.size,
            "sha256": r.sha256 or "",
            "details": str(r.details),
        }
        for r in records
        if r.kind in mapping[kind]
    ]


def generate(path, case, user, kind, fmt, records, logs):
    rows = report_rows(kind, records, logs)
    if fmt == "csv":
        with open(path, "w", newline="", encoding="utf-8-sig") as f:
            keys = list(rows[0]) if rows else ["result"]
            w = csv.DictWriter(f, fieldnames=keys)
            w.writeheader()
            for row in rows:
                w.writerow(
                    {
                        k: (
                            "'" + str(v)
                            if str(v).startswith(("=", "+", "-", "@", "\t", "\r"))
                            else v
                        )
                        for k, v in row.items()
                    }
                )
        return
    styles = getSampleStyleSheet()
    styles["Title"].textColor = colors.HexColor("#102820")

    def p(t, style="BodyText"):
        return Paragraph(html.escape(str(t)).replace("\n", "<br/>"), styles[style])

    story = [
        Spacer(1, 90),
        p("BAKARCIPHER", "Title"),
        p("DISKTRACE", "Title"),
        p("Uncover. Recover. Reconstruct.", "Heading2"),
        Spacer(1, 40),
        p(kind.title() + " forensic report", "Title"),
        p(case.title, "Heading1"),
        p("Case " + case.id),
        p("Prepared by " + user.name + " · " + user.email),
        p(now()),
        PageBreak(),
        p("Contents", "Heading1"),
    ]
    for text in (
        "1. Scope and case information",
        "2. Methodology and tools",
        "3. Findings and evidence",
        "4. Limitations and conclusion",
    ):
        story.append(p(text))
    story.extend(
        [
            Spacer(1, 24),
            p("1. Scope and case information", "Heading1"),
            p(case.description or "No case description recorded."),
            p("Objectives: " + (case.objectives or "Not recorded")),
            p("Priority: " + case.priority + " · Status: " + case.status),
            p("2. Methodology and tools", "Heading1"),
            p(
                "Read-only source analysis using pytsk3 / The Sleuth Kit when available. Incremental SHA-256 is the primary evidence hash. Extracted artifacts are stored separately. All source epoch timestamps are interpreted in UTC."
            ),
            p(
                "Python "
                + platform.python_version()
                + "; BakarCipher DiskTrace 1.0; SQLAlchemy; ReportLab; Pillow."
            ),
            p("3. Findings and evidence", "Heading1"),
            p(
                f"{len(rows)} stored records in this report. Empty results indicate no recorded findings, not absence of evidence."
            ),
        ]
    )
    versions = []
    for package in ("pytsk3", "SQLAlchemy", "ReportLab", "Pillow"):
        try:
            versions.append(package + " " + version(package))
        except PackageNotFoundError:
            versions.append(package + " unavailable")
    story.append(p("Installed versions: " + "; ".join(versions)))
    summary = Counter(r.kind for r in records)
    if summary:
        table = Table(
            [["Recorded artifact type", "Count"]]
            + [[k, str(v)] for k, v in sorted(summary.items())],
            colWidths=[350, 100],
        )
        table.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#102820")),
                    ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                    (
                        "ROWBACKGROUNDS",
                        (0, 1),
                        (-1, -1),
                        [colors.HexColor("#f1f5f4"), colors.white],
                    ),
                    ("BOTTOMPADDING", (0, 0), (-1, -1), 8),
                    ("TOPPADDING", (0, 0), (-1, -1), 8),
                ]
            )
        )
        story.extend([Spacer(1, 15), table, Spacer(1, 15)])
        from reportlab.graphics.shapes import Drawing
        from reportlab.graphics.charts.barcharts import VerticalBarChart

        drawing = Drawing(450, 170)
        bar = VerticalBarChart()
        bar.x = 35
        bar.y = 30
        bar.width = 390
        bar.height = 120
        bar.data = [list(summary.values())]
        bar.categoryAxis.categoryNames = list(summary)
        bar.categoryAxis.labels.fontSize = 7
        bar.valueAxis.valueMin = 0
        bar.bars[0].fillColor = colors.HexColor("#059669")
        drawing.add(bar)
        story.append(drawing)
    for row in rows:
        story.append(Spacer(1, 8))
        for key, val in row.items():
            story.append(p(f"{key}: {val}"))
    story.extend(
        [
            p("4. Limitations and conclusion", "Heading1"),
            p(
                "Findings reflect stored application records at report generation. Deleted-file extraction does not prove unchanged original content. Missing metadata is not inferred. Signature candidates may be incomplete or false positives. Encrypted, damaged, unsupported or partially analyzed images require specialist review. This report makes no claim of legal admissibility or certified compliance."
            ),
            p(
                "Conclusion: Review the findings and source evidence within the documented investigation scope."
            ),
        ]
    )

    def footer(canvas, doc):
        canvas.setFont("Helvetica", 8)
        canvas.setFillColor(colors.HexColor("#527065"))
        canvas.drawString(
            36, 24, "BAKARCIPHER DISKTRACE · Confidential investigation material"
        )
        canvas.drawRightString(A4[0] - 36, 24, str(doc.page))

    SimpleDocTemplate(
        str(path),
        pagesize=A4,
        rightMargin=40,
        leftMargin=40,
        topMargin=40,
        bottomMargin=45,
    ).build(story, onFirstPage=footer, onLaterPages=footer)
