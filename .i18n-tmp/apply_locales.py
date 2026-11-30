#!/usr/bin/env python3
"""Apply Happy Five locale drafts to promo/contact/privacy pages."""

from __future__ import annotations

import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
TMP = Path(__file__).resolve().parent
PAGES = [
    ROOT / "happy-five" / "index.html",
    ROOT / "happy-five" / "contact" / "index.html",
    ROOT / "happy-five" / "privacy" / "index.html",
]

# Insert after these existing option values (first match wins).
OPTION_AFTER = {
    "en-au": "en-us",
    "en-ca": "en-au",
    "gu": "el",
    "kn": "ja",
    "ml": "ms",
    "mr": "ml",
    "or": "nb",
    "pa": "pt-pt",
    "te": "ta",
    "ur": "uk",
}

OPTION_LABEL = {
    "en-au": "🇦🇺 English (Australia)",
    "en-ca": "🇨🇦 English (Canada)",
    "gu": "🇮🇳 ગુજરાતી",
    "kn": "🇮🇳 ಕನ್ನಡ",
    "ml": "🇮🇳 മലയാളം",
    "mr": "🇮🇳 मराठी",
    "or": "🇮🇳 ଓଡ଼ିଆ",
    "pa": "🇮🇳 ਪੰਜਾਬੀ",
    "te": "🇮🇳 తెలుగు",
    "ur": "🇵🇰 اردو",
}

# Relative order of new langs when splicing into span/attr groups.
NEW_LANGS = ["en-au", "en-ca", "gu", "kn", "ml", "mr", "or", "pa", "te", "ur"]

# Where each new lang should sit among existing langs (insert after this code).
SPAN_AFTER = {
    "en-au": "en-us",
    "en-ca": "en-au",
    "gu": "el",
    "kn": "ja",
    "ml": "ms",
    "mr": "ml",
    "or": "nb",
    "pa": "pt-pt",
    "te": "ta",
    "ur": "uk",
}


def load_drafts() -> dict[str, dict[str, str]]:
    drafts = {}
    for lang in NEW_LANGS:
        path = TMP / f"draft-{lang}.json"
        if not path.exists():
            raise SystemExit(f"Missing {path.name}")
        drafts[lang] = json.loads(path.read_text(encoding="utf-8"))
    src = json.loads((TMP / "source-translate.json").read_text(encoding="utf-8"))
    for lang, draft in drafts.items():
        missing = [k for k in src if k not in draft or not str(draft[k]).strip()]
        if missing:
            raise SystemExit(f"{lang} missing/empty: {missing[:8]}")
        for k, eng in src.items():
            if re.findall(r"<[^>]+>", eng) != re.findall(r"<[^>]+>", draft[k]):
                raise SystemExit(f"{lang} {k} HTML tag mismatch")
    return drafts


def english_lookup(page: str) -> dict[str, str]:
    """Map English en-gb visible/attr text → source id using source-translate + extras."""
    src = json.loads((TMP / "source-translate.json").read_text(encoding="utf-8"))
    # Also include Happy Five brand for spans that keep Latin name in en.
    src = dict(src)
    src["s000"] = "Happy Five"
    src["s032"] = "you@example.com"
    src["s038"] = "Happy Five contact form submission"
    inv = {}
    for sid, text in src.items():
        inv[text] = sid
    return inv


def ensure_language_options(html: str) -> str:
    select_re = re.compile(
        r'(<select id="language-select"[^>]*>)(.*?)(</select>)',
        re.S,
    )

    def repl(match: re.Match[str]) -> str:
        start, body, end = match.group(1), match.group(2), match.group(3)
        for lang in NEW_LANGS:
            if re.search(rf'<option value="{re.escape(lang)}"', body):
                continue
            after = OPTION_AFTER[lang]
            # Prefer matching option that may include selected/attrs.
            pat = re.compile(
                rf'(<option value="{re.escape(after)}"[^>]*>.*?</option>)',
                re.S,
            )
            m = pat.search(body)
            if not m:
                raise SystemExit(f"Cannot find option {after} to insert {lang}")
            insertion = f'\n          <option value="{lang}">{OPTION_LABEL[lang]}</option>'
            body = body[: m.end()] + insertion + body[m.end() :]
        return start + body + end

    out, n = select_re.subn(repl, html, count=1)
    if n != 1:
        raise SystemExit("language-select not found")
    return out


def splice_lang_into_group(group: str, kind: str, translations: dict[str, str]) -> str:
    """Insert missing lang pieces into a consecutive group of spans or attrs."""
    if kind == "span":
        piece_re = re.compile(r'<span class="([a-z0-9-]+)">(.*?)</span>', re.S)
    elif kind == "attr":
        # data-title-xx="..." etc — handled elsewhere
        return group
    else:
        return group

    parts = list(piece_re.finditer(group))
    if not parts:
        return group
    present = {m.group(1): m for m in parts}
    if "en-gb" not in present and "en-us" not in present:
        return group

    # Build ordered list of (lang, content)
    order = [m.group(1) for m in parts]
    content = {m.group(1): m.group(2) for m in parts}

    for lang in NEW_LANGS:
        if lang in content:
            continue
        if lang not in translations:
            continue
        # Find insertion index: after SPAN_AFTER[lang] if present, else at end
        after = SPAN_AFTER[lang]
        if after in order:
            idx = order.index(after) + 1
        elif "en-us" in order:
            idx = order.index("en-us") + 1
        else:
            idx = len(order)
        order.insert(idx, lang)
        content[lang] = translations[lang]

    rebuilt = "".join(f'<span class="{lang}">{content[lang]}</span>' for lang in order)
    return rebuilt


def apply_spans(html: str, eng_to_id: dict[str, str], drafts: dict[str, dict[str, str]]) -> str:
    # Replace maximal runs of language spans
    span_run = re.compile(r'(?:<span class="[a-z0-9-]+">.*?</span>)+', re.S)

    def repl(match: re.Match[str]) -> str:
        group = match.group(0)
        pieces = re.findall(r'<span class="([a-z0-9-]+)">(.*?)</span>', group, re.S)
        by_lang = {lang: text for lang, text in pieces}
        eng = by_lang.get("en-gb") or by_lang.get("en-us")
        if eng is None:
            return group
        sid = eng_to_id.get(eng)
        # Soft match: strip trivial whitespace diffs
        if sid is None:
            for key, value in eng_to_id.items():
                if key.replace("\u2019", "'") == eng.replace("\u2019", "'"):
                    sid = value
                    break
        translations = {}
        if sid:
            for lang in NEW_LANGS:
                if sid in drafts[lang]:
                    translations[lang] = drafts[lang][sid]
        else:
            # Fallback: clone English into en-au/en-ca only
            for lang in ("en-au", "en-ca"):
                text = eng
                if lang == "en-ca":
                    text = text.replace("mail app", "email app")
                translations[lang] = text
        # For brand name Happy Five in en when localized apps use local name:
        if eng == "Happy Five":
            for lang in NEW_LANGS:
                if lang in ("en-au", "en-ca"):
                    translations[lang] = "Happy Five"
                else:
                    # Prefer s000-equivalent from draft title pieces if present
                    name = drafts[lang].get("s017", "").split(" — ")[0].strip()
                    if not name:
                        name = drafts[lang].get("s041", "").replace(" Privacy", "").replace("Privacy", "").strip()
                    translations[lang] = name or "Happy Five"
        return splice_lang_into_group(group, "span", translations)

    return span_run.sub(repl, html)


def apply_data_attrs(html: str, eng_to_id: dict[str, str], drafts: dict[str, dict[str, str]], prefixes: list[str]) -> str:
    for prefix in prefixes:
        # Collect existing attrs for this prefix on the same opening tag by processing whole file occurrences.
        pattern = re.compile(
            rf'((?:{re.escape(prefix)}[a-z0-9-]+="[^"]*"\s*)+)',
            re.S,
        )

        def repl(match: re.Match[str]) -> str:
            block = match.group(1)
            attrs = re.findall(rf'{re.escape(prefix)}([a-z0-9-]+)="([^"]*)"', block)
            by_lang = {lang: val for lang, val in attrs}
            eng = by_lang.get("en-gb") or by_lang.get("en-us")
            if eng is None:
                return block
            sid = eng_to_id.get(eng)
            if sid is None:
                for key, value in eng_to_id.items():
                    if key.replace("\u2019", "'") == eng.replace("\u2019", "'"):
                        sid = value
                        break
            order = [lang for lang, _ in attrs]
            values = dict(by_lang)
            for lang in NEW_LANGS:
                if lang in values:
                    continue
                if sid and sid in drafts[lang]:
                    values[lang] = drafts[lang][sid]
                elif lang in ("en-au", "en-ca"):
                    text = eng
                    if lang == "en-ca":
                        text = text.replace("mail app", "email app")
                    values[lang] = text
                else:
                    continue
                after = SPAN_AFTER[lang]
                if after in order:
                    order.insert(order.index(after) + 1, lang)
                elif "en-us" in order:
                    order.insert(order.index("en-us") + 1, lang)
                else:
                    order.append(lang)
            return "".join(f'{prefix}{lang}="{values[lang]}" ' for lang in order)

        html = pattern.sub(repl, html)
    return html


def apply_contact_js(html: str, drafts: dict[str, dict[str, str]]) -> str:
    m = re.search(r"var copy = (\{.*?\});", html, re.S)
    if not m:
        return html
    copy = json.loads(m.group(1))
    mapping = {
        "sending": "s035",
        "success": "s036",
        "error": "s037",
        "subject": "s038",
        "tooBig": "s039",
    }
    # s038 was removed from source-translate; synthesize from drafts/en
    for lang in NEW_LANGS:
        if lang in copy:
            continue
        pack = {}
        for key, sid in mapping.items():
            if sid == "s038":
                if lang in ("en-au", "en-ca"):
                    pack[key] = "Happy Five contact form submission"
                else:
                    # Localized subject using app name
                    name = drafts[lang].get("s017", "Happy Five").split(" — ")[0].strip()
                    pack[key] = f"Contact form ({name} / info@hakketjak.com)"
            else:
                pack[key] = drafts[lang][sid]
        copy[lang] = pack
    # Keep stable-ish key order: existing then new
    dumped = json.dumps(copy, ensure_ascii=False, separators=(",", ":"))
    return html[: m.start(1)] + dumped + html[m.end(1) :]


def apply_privacy_blocks(html: str, drafts: dict[str, dict[str, str]]) -> str:
    # Build English block lines from source ids s043-s086
    src = json.loads((TMP / "source-translate.json").read_text(encoding="utf-8"))
    privacy_ids = [f"s{i:03d}" for i in range(43, 87)]
    eng_block = "\n".join("          " + src[i] for i in privacy_ids if i in src)

    def block_for(lang: str) -> str:
        lines = []
        for sid in privacy_ids:
            if sid not in src:
                continue
            lines.append("          " + drafts[lang][sid])
        body = "\n".join(lines)
        return f'        <div class="{lang}">\n{body}\n        </div>\n'

    # Insert each missing privacy div after the SPAN_AFTER language's div
    for lang in NEW_LANGS:
        if re.search(rf'\n        <div class="{lang}">', html):
            continue
        after = SPAN_AFTER[lang]
        # walk: en-ca may need en-au present first
        marker = rf'(\n        <div class="{after}">.*?\n        </div>\n)'
        m = re.search(marker, html, re.S)
        if not m:
            # try falling back along chain
            for fallback in ("en-us", "en-gb", "vi"):
                marker = rf'(\n        <div class="{fallback}">.*?\n        </div>\n)'
                m = re.search(marker, html, re.S)
                if m:
                    break
        if not m:
            raise SystemExit(f"No anchor for privacy block {lang}")
        html = html[: m.end()] + block_for(lang) + html[m.end() :]
    return html


def process_page(path: Path, drafts: dict[str, dict[str, str]]) -> None:
    html = path.read_text(encoding="utf-8")
    eng_to_id = english_lookup(str(path))
    html = ensure_language_options(html)
    html = apply_data_attrs(
        html,
        eng_to_id,
        drafts,
        [
            "data-title-",
            "data-description-",
            "data-label-",
            "data-alt-",
            "data-placeholder-",
            "data-aria-label-",
        ],
    )
    html = apply_spans(html, eng_to_id, drafts)
    if path.name == "index.html" and path.parent.name == "contact":
        html = apply_contact_js(html, drafts)
    if path.parent.name == "privacy":
        html = apply_privacy_blocks(html, drafts)
    path.write_text(html, encoding="utf-8")
    print(f"updated {path.relative_to(ROOT)}")


def main() -> None:
    drafts = load_drafts()
    for page in PAGES:
        process_page(page, drafts)
    print("done")


if __name__ == "__main__":
    main()
