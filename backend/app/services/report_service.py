"""Rapports telechargeables (Markdown et PDF) pour une analyse ou une revue de Pull Request.

Une seule description du rapport (liste de "blocs") est produite, puis rendue en Markdown ou en PDF:
les deux formats contiennent donc exactement les memes informations.
"""
import re
import textwrap
import unicodedata
from datetime import datetime, timezone
from io import BytesIO
from xml.sax.saxutils import escape

from app.models.analysis import Analysis
from app.schemas.analysis import AnalysisDetail
from app.schemas.review import PullRequestReviewOut, ReviewFileResult
from app.services import analysis_service

Block = tuple

SEVERITY_LABEL = {"Critical": "Critique", "High": "Élevée", "Medium": "Moyenne", "Low": "Faible"}
SEVERITY_ORDER = ("Critical", "High", "Medium", "Low")
CATEGORY_LABEL = {
    "security": "Sécurité", "quality": "Qualité", "performance": "Performance", "bug-risk": "Risque de bug",
    "syntax": "Syntaxe", "best-practice": "Bonnes pratiques", "duplication": "Duplication",
}
CONFIDENCE_LABEL = {"High": "élevée", "Medium": "moyenne", "Low": "faible"}
LANGUAGE_LABEL = {"python": "Python", "javascript": "JavaScript", "typescript": "TypeScript", "java": "Java"}
SOURCE_LABEL = {
    "paste": "Code collé", "upload": "Fichier importé", "github_file": "Fichier GitHub", "github_pr": "Pull Request GitHub",
}
MODE_LABEL = {
    "live": "IA active", "demo": "Mode démo (recommandations prédéfinies)", "disabled": "Analyse statique seulement",
    "failed": "IA indisponible", "skipped_too_large": "IA ignorée (code trop long)",
}
TOOL_LABEL = {"ruff": "Ruff", "bandit": "Bandit"}
MAX_CODE_LINES = 120


# ------------------------------------------------------------------ utilitaires
def _one_line(text: str | None) -> str:
    return " ".join((text or "").split())


def _fmt_date(value: datetime) -> str:
    if value.tzinfo is None:
        value = value.replace(tzinfo=timezone.utc)
    return value.astimezone(timezone.utc).strftime("%d/%m/%Y à %H:%M UTC")


def _score(value: float | None) -> str:
    return "—" if value is None else f"{round(value)} / 100"


def safe_filename(base: str, extension: str) -> str:
    """Nom de fichier ASCII sur (pas de chemin, pas de caracteres speciaux)."""
    ascii_base = unicodedata.normalize("NFKD", base).encode("ascii", "ignore").decode("ascii")
    slug = re.sub(r"[^A-Za-z0-9]+", "-", ascii_base).strip("-").lower()[:60] or "rapport"
    return f"{slug}.{extension}"


def _source_label(source: str, rule_id: str | None, confidence: str | None) -> str:
    if source == "ai":
        return "Suggestion de l'IA (potentielle, non confirmée par un outil statique)"
    return f"Outil statique ({TOOL_LABEL.get(source, source)})"


def _finding_block(f, number: int, language: str | None = None) -> Block:
    return (
        "finding",
        {
            "number": number,
            "title": _one_line(f.title),
            "severity": f.severity,
            "severity_label": SEVERITY_LABEL.get(f.severity, f.severity),
            "source_label": _source_label(f.source, f.rule_id, f.confidence),
            "category": CATEGORY_LABEL.get(f.category, f.category),
            "line": f.line_number,
            "rule": f.rule_id,
            "confidence": CONFIDENCE_LABEL.get(f.confidence or "", f.confidence),
            "confidence_from_ai": f.source == "ai",
            "description": (f.description or "").strip(),
            "recommendation": (f.recommendation or "").strip() or None,
            "original": f.original_code,
            "corrected": f.corrected_code,
            "in_diff": getattr(f, "in_diff", None),
            "language": language,
        },
    )


def _severity_table(counts: dict[str, int]) -> Block:
    return ("table", ["Gravité", "Nombre"], [[SEVERITY_LABEL[s], str(counts.get(s, 0))] for s in SEVERITY_ORDER])


# ------------------------------------------------------------------ blocs: analyse
def analysis_blocks(analysis: Analysis) -> tuple[list[Block], str]:
    detail: AnalysisDetail = analysis_service.to_detail(analysis)
    blocks: list[Block] = [
        ("title", "Rapport de revue de code"),
        ("subtitle", _one_line(detail.project_name)),
        ("h2", "Informations"),
        ("meta", [
            ("Projet", _one_line(detail.project_name)),
            ("Langage", LANGUAGE_LABEL.get(detail.language, detail.language)),
            ("Date de l'analyse", _fmt_date(detail.created_at)),
            ("Source", SOURCE_LABEL.get(detail.source_type, detail.source_type)),
            ("Mode d'analyse", MODE_LABEL.get(detail.ai_mode, detail.ai_mode)),
        ]),
        ("h2", "Synthèse"),
        ("meta", [
            ("Score de qualité global", _score(detail.quality_score)),
            ("Score de sécurité", _score(detail.security_score)),
            ("Problèmes détectés", str(detail.total_issues)),
        ]),
        _severity_table(detail.severity_counts),
    ]
    for notice in detail.notices:
        blocks.append(("note", notice))
    if detail.summary:
        blocks += [("h2", "Résumé de l'IA"), ("p", detail.summary)]

    security = [f for f in detail.findings if f.category == "security"]
    others = [f for f in detail.findings if f.category != "security"]
    blocks.append(("h2", f"Résultats de sécurité ({len(security)})"))
    if security:
        blocks += [_finding_block(f, i) for i, f in enumerate(security, 1)]
    else:
        blocks.append(("p", "Aucun problème de sécurité détecté."))
    blocks.append(("h2", f"Autres problèmes détectés ({len(others)})"))
    if others:
        blocks += [_finding_block(f, i) for i, f in enumerate(others, 1)]
    else:
        blocks.append(("p", "Aucun autre problème détecté."))
    blocks.append((
        "note",
        "Les problèmes d'origine « outil statique » sont issus de Ruff et Bandit. Les suggestions de l'IA sont "
        "potentielles : vérifie-les avant de modifier ton code. Le code d'origine n'est jamais modifié automatiquement.",
    ))
    return blocks, detail.language


# ------------------------------------------------------------------ blocs: Pull Request
def _file_blocks(f: ReviewFileResult) -> list[Block]:
    title = f"{f.filename} — {f.status}"
    if f.outcome != "analyzed":
        label = "ignoré" if f.outcome == "skipped" else "en échec"
        return [("bullets", [f"{f.filename} : {label}. {f.reason or ''}".strip()])]
    blocks: list[Block] = [("h3", title)]
    blocks.append(("meta", [
        ("Score de qualité", _score(f.quality_score)),
        ("Problèmes", f"{f.total_issues} au total, dont {f.issues_in_diff} sur des lignes ajoutées"),
    ]))
    if not f.diff_available:
        blocks.append(("note", "Le diff de ce fichier est indisponible : les remarques ne sont pas classées."))
    in_diff = [x for x in f.findings if x.in_diff]
    before = [x for x in f.findings if not x.in_diff]
    if in_diff:
        blocks += [_finding_block(x, i, f.language) for i, x in enumerate(in_diff, 1)]
    elif f.diff_available:
        blocks.append(("p", "Aucun problème sur les lignes ajoutées par la Pull Request."))
    if before:
        blocks.append(("p", "Autres remarques sur ce fichier (hors lignes ajoutées par la Pull Request) :"))
        blocks.append(("bullets", [
            f"[{SEVERITY_LABEL.get(x.severity, x.severity)}] {_one_line(x.title)}"
            + (f" (ligne {x.line_number})" if x.line_number else "")
            for x in before
        ]))
    return blocks


def review_blocks(review: PullRequestReviewOut) -> list[Block]:
    pr = review.pull_request
    verdict = (
        "À examiner en priorité : au moins un problème critique ou élevé porte sur une ligne ajoutée par la Pull Request."
        if review.needs_attention
        else "Aucun problème critique ou élevé sur les lignes ajoutées par la Pull Request."
    )
    blocks: list[Block] = [
        ("title", "Rapport de revue de Pull Request"),
        ("subtitle", f"{review.repository} #{pr.number} : {_one_line(pr.title)}"),
        ("h2", "Informations"),
        ("meta", [
            ("Dépôt", review.repository),
            ("Pull Request", f"#{pr.number} ({pr.state}{', brouillon' if pr.draft else ''})"),
            ("Lien", pr.html_url),
            ("Auteur", pr.author or "—"),
            ("Branches", f"{pr.head_ref or '?'} vers {pr.base_ref or '?'}"),
            ("Date de la revue", _fmt_date(review.created_at)),
            ("Mode d'analyse", MODE_LABEL.get(review.ai_mode, review.ai_mode)),
        ]),
        ("h2", "Synthèse"),
        ("note", verdict),
        ("meta", [
            ("Fichiers analysés", str(review.totals.files_analyzed)),
            ("Fichiers ignorés ou en échec", f"{review.totals.files_skipped} ignorés, {review.totals.files_failed} en échec"),
            ("Problèmes au total", str(review.totals.total_issues)),
            ("Problèmes sur les lignes ajoutées", str(review.totals.issues_in_diff)),
        ]),
        _severity_table(review.totals.severity_in_diff),
    ]
    for notice in review.notices:
        blocks.append(("note", notice))
    blocks.append(("h2", "Détail par fichier"))
    for f in review.files:
        blocks += _file_blocks(f)
    return blocks


# ------------------------------------------------------------------ rendu Markdown
def _fence(code: str) -> str:
    longest = max((len(m) for m in re.findall(r"`+", code)), default=0)
    return "`" * max(3, longest + 1)


def _code_md(code: str, language: str) -> str:
    lines = code.rstrip("\n").split("\n")
    if len(lines) > MAX_CODE_LINES:
        lines = lines[:MAX_CODE_LINES] + ["… (tronqué)"]
    body = "\n".join(lines)
    fence = _fence(body)
    return f"{fence}{language}\n{body}\n{fence}"


def render_markdown(blocks: list[Block], language: str = "") -> str:
    out: list[str] = []
    for block in blocks:
        kind = block[0]
        if kind == "title":
            out.append(f"# {block[1]}")
        elif kind == "subtitle":
            out.append(f"**{block[1]}**")
        elif kind == "h2":
            out.append(f"## {block[1]}")
        elif kind == "h3":
            out.append(f"### {block[1]}")
        elif kind == "p":
            out.append(block[1])
        elif kind == "note":
            out.append("\n".join(f"> {line}" if line.strip() else ">" for line in block[1].split("\n")))
        elif kind == "meta":
            out.append("\n".join(f"- **{k}** : {v}" for k, v in block[1]))
        elif kind == "bullets":
            out.append("\n".join(f"- {item}" for item in block[1]))
        elif kind == "table":
            _, header, rows = block
            lines = ["| " + " | ".join(header) + " |", "|" + "|".join(" --- " for _ in header) + "|"]
            lines += ["| " + " | ".join(row) + " |" for row in rows]
            out.append("\n".join(lines))
        elif kind == "finding":
            f = block[1]
            lines = [f"#### {f['number']}. [{f['severity_label']}] {f['title']}"]
            facts = [f"**Origine** : {f['source_label']}", f"**Catégorie** : {f['category']}"]
            if f["line"]:
                facts.append(f"**Ligne** : {f['line']}")
            if f["rule"]:
                facts.append(f"**Règle** : {f['rule']}")
            if f["confidence"]:
                who = "estimée par l'IA" if f["confidence_from_ai"] else "de l'outil"
                facts.append(f"**Confiance** ({who}) : {f['confidence']}")
            if f["in_diff"] is not None:
                facts.append("**Sur une ligne ajoutée par la PR** : " + ("oui" if f["in_diff"] else "non"))
            lines.append("\n".join(f"- {x}" for x in facts))
            if f["description"]:
                lines.append(f["description"])
            if f["recommendation"]:
                lines.append(f"**Recommandation** : {f['recommendation']}")
            if f["original"]:
                lines.append("**Code original**\n\n" + _code_md(f["original"], f.get("language") or language))
            if f["corrected"]:
                lines.append("**Code corrigé suggéré**\n\n" + _code_md(f["corrected"], f.get("language") or language))
            out.append("\n\n".join(lines))
    footer = "---\n\n*Rapport généré par CodeGuard AI.*"
    return "\n\n".join(out) + "\n\n" + footer + "\n"


# ------------------------------------------------------------------ rendu PDF
def _latin(text: str) -> str:
    """Les polices PDF standard (Helvetica, Courier) ne gerent que le jeu Windows-1252."""
    return (text or "").encode("cp1252", errors="replace").decode("cp1252")


def _wrap_code(code: str) -> str:
    lines = code.rstrip("\n").split("\n")
    if len(lines) > MAX_CODE_LINES:
        lines = lines[:MAX_CODE_LINES] + ["... (tronque)"]
    wrapped: list[str] = []
    for line in lines:
        line = line.expandtabs(4)
        chunks = textwrap.wrap(line, 92, drop_whitespace=False, replace_whitespace=False) or [""]
        wrapped.append(chunks[0])
        wrapped += ["  " + c for c in chunks[1:]]
    return _latin("\n".join(wrapped))


def render_pdf(blocks: list[Block], footer_label: str = "CodeGuard AI", compress: bool = True) -> bytes:
    from reportlab.lib import colors
    from reportlab.lib.pagesizes import A4
    from reportlab.lib.styles import ParagraphStyle
    from reportlab.lib.units import mm
    from reportlab.platypus import (
        HRFlowable, KeepTogether, Paragraph, Preformatted, SimpleDocTemplate, Spacer, Table, TableStyle,
    )

    INK, MUTED, LINE = colors.HexColor("#1c1b19"), colors.HexColor("#57544c"), colors.HexColor("#e4e1d8")
    ACCENT = colors.HexColor("#0f766e")
    SEV = {"Critical": "#b91c1c", "High": "#c2410c", "Medium": "#b45309", "Low": "#0369a1"}

    def style(name: str, **kw) -> ParagraphStyle:
        base = dict(fontName="Helvetica", fontSize=9.5, leading=13.5, textColor=INK)
        base.update(kw)
        return ParagraphStyle(name, **base)

    S = {
        "title": style("title", fontName="Helvetica-Bold", fontSize=22, leading=26, spaceAfter=2),
        "subtitle": style("subtitle", fontSize=12, leading=16, textColor=MUTED, spaceAfter=10),
        "h2": style("h2", fontName="Helvetica-Bold", fontSize=14, leading=18, spaceBefore=16, spaceAfter=4),
        "h3": style("h3", fontName="Helvetica-Bold", fontSize=11.5, leading=15, spaceBefore=12, spaceAfter=3),
        "p": style("p", spaceAfter=5),
        "small": style("small", fontSize=8.5, leading=12, textColor=MUTED),
        "fhead": style("fhead", fontName="Helvetica-Bold", fontSize=10.5, leading=14, spaceBefore=9),
        "label": style("label", fontName="Helvetica-Bold", fontSize=8.5, leading=12, textColor=MUTED, spaceBefore=4),
        "code": ParagraphStyle(
            "code", fontName="Courier", fontSize=7.8, leading=10, textColor=INK, backColor=colors.HexColor("#f6f5f1"),
            borderPadding=(4, 5, 4, 5), spaceBefore=3, spaceAfter=7, leftIndent=5, rightIndent=5,
        ),
    }

    def para(text: str, st: str = "p") -> Paragraph:
        return Paragraph(escape(_latin(text)).replace("\n", "<br/>"), S[st])

    story: list = []
    for block in blocks:
        kind = block[0]
        if kind in ("title", "subtitle", "h2", "h3", "p"):
            story.append(para(block[1], kind))
            if kind == "h2":
                story.append(HRFlowable(width="100%", thickness=0.6, color=LINE, spaceAfter=4))
            if kind == "title":
                story.append(HRFlowable(width="100%", thickness=2, color=ACCENT, spaceAfter=6))
        elif kind == "note":
            cell = Paragraph(escape(_latin(block[1])).replace("\n", "<br/>"), S["p"])
            t = Table([[cell]], colWidths=[174 * mm])
            t.setStyle(TableStyle([
                ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#f3f2ed")),
                ("LINEBEFORE", (0, 0), (0, -1), 2.5, ACCENT),
                ("LEFTPADDING", (0, 0), (-1, -1), 9), ("RIGHTPADDING", (0, 0), (-1, -1), 8),
                ("TOPPADDING", (0, 0), (-1, -1), 6), ("BOTTOMPADDING", (0, 0), (-1, -1), 2),
            ]))
            story += [Spacer(1, 4), t, Spacer(1, 4)]
        elif kind == "meta":
            rows = [[para(k, "label"), para(v, "p")] for k, v in block[1]]
            t = Table(rows, colWidths=[52 * mm, 122 * mm])
            t.setStyle(TableStyle([
                ("VALIGN", (0, 0), (-1, -1), "TOP"), ("LINEBELOW", (0, 0), (-1, -1), 0.4, LINE),
                ("TOPPADDING", (0, 0), (-1, -1), 3), ("BOTTOMPADDING", (0, 0), (-1, -1), 1),
            ]))
            t.hAlign = "LEFT"
            story += [t, Spacer(1, 6)]
        elif kind == "bullets":
            for item in block[1]:
                story.append(Paragraph("&bull; " + escape(_latin(item)), S["p"]))
        elif kind == "table":
            _, header, rows = block
            data = [[para(h, "label") for h in header]] + [[para(c, "p") for c in r] for r in rows]
            t = Table(data, colWidths=[60 * mm, 30 * mm])
            t.setStyle(TableStyle([
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#f3f2ed")),
                ("LINEBELOW", (0, 0), (-1, -1), 0.4, LINE),
                ("TOPPADDING", (0, 0), (-1, -1), 3), ("BOTTOMPADDING", (0, 0), (-1, -1), 1),
            ]))
            t.hAlign = "LEFT"
            story += [t, Spacer(1, 6)]
        elif kind == "finding":
            f = block[1]
            color = SEV.get(f["severity"], "#334155")
            head = (
                f'<font color="{color}">[{escape(_latin(f["severity_label"]))}]</font> '
                f'{f["number"]}. {escape(_latin(f["title"]))}'
            )
            facts = [f["source_label"], f["category"]]
            if f["line"]:
                facts.append(f"ligne {f['line']}")
            if f["rule"]:
                facts.append(f"règle {f['rule']}")
            if f["confidence"]:
                facts.append(f"confiance {f['confidence']}" + (" (estimée par l'IA)" if f["confidence_from_ai"] else ""))
            if f["in_diff"] is not None:
                facts.append("sur une ligne ajoutée par la PR" if f["in_diff"] else "hors lignes ajoutées par la PR")
            story.append(KeepTogether([Paragraph(head, S["fhead"]), para(" · ".join(facts), "small")]))
            if f["description"]:
                story.append(para(f["description"], "p"))
            if f["recommendation"]:
                story += [para("Recommandation", "label"), para(f["recommendation"], "p")]
            if f["original"]:
                story += [para("Code original", "label"), Preformatted(_wrap_code(f["original"]), S["code"])]
            if f["corrected"]:
                story += [para("Code corrigé suggéré", "label"), Preformatted(_wrap_code(f["corrected"]), S["code"])]

    def decorate(canvas, doc):
        canvas.saveState()
        canvas.setFont("Helvetica", 8)
        canvas.setFillColor(MUTED)
        canvas.drawString(18 * mm, 10 * mm, _latin(f"Rapport généré par {footer_label}"))
        canvas.drawRightString(192 * mm, 10 * mm, f"Page {doc.page}")
        canvas.restoreState()

    buffer = BytesIO()
    doc = SimpleDocTemplate(
        buffer, pagesize=A4, leftMargin=18 * mm, rightMargin=18 * mm, topMargin=16 * mm, bottomMargin=18 * mm,
        title=_latin("Rapport CodeGuard AI"), author="CodeGuard AI", pageCompression=1 if compress else 0,
    )
    doc.build(story, onFirstPage=decorate, onLaterPages=decorate)
    return buffer.getvalue()


# ------------------------------------------------------------------ API publique
def analysis_markdown(analysis: Analysis) -> str:
    blocks, language = analysis_blocks(analysis)
    return render_markdown(blocks, language)


def analysis_pdf(analysis: Analysis, compress: bool = True) -> bytes:
    blocks, _ = analysis_blocks(analysis)
    return render_pdf(blocks, compress=compress)


def review_markdown(review: PullRequestReviewOut) -> str:
    return render_markdown(review_blocks(review), "")


def review_pdf(review: PullRequestReviewOut, compress: bool = True) -> bytes:
    return render_pdf(review_blocks(review), compress=compress)
