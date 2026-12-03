#!/usr/bin/env python3
"""Build Dino Time promo, contact and privacy pages in the Happy Five locales.

The public name is not baked into the translations. Copy uses @@APP@@.
Change the name in dt_name.json and run this script again.

dt_name.json:
  "name": used in every language, and in mailto subjects.
  "names": optional per-language overrides, if a future name is translated.
"""

from __future__ import annotations

import copy
import html
import importlib
import json
import re
import sys
from pathlib import Path
from urllib.parse import quote

ROOT = Path(__file__).resolve().parents[1]
TMP = Path(__file__).resolve().parent
sys.path.insert(0, str(TMP))

LANGS = [
    "ar", "bn", "ca", "zh-hans", "zh-hant", "hr", "cs", "da", "nl",
    "en-gb", "en-us", "en-au", "en-ca", "fil", "fi", "fr", "fr-ca", "de",
    "el", "gu", "he", "hi", "hu", "id", "it", "ja", "kn", "ko", "ms", "ml",
    "mr", "nb", "or", "pl", "pt-br", "pt-pt", "pa", "ro", "ru", "sr", "sk",
    "sl", "es-mx", "es-es", "sv", "ta", "te", "th", "tr", "uk", "ur", "vi",
]

PROMO_KEYS = [
    "title", "description", "alt", "lead", "play",
    "f1t", "f1b", "f2t", "f2b", "f3t", "f3b", "f4t", "f4b",
    "why", "w1", "w2", "w3", "w4",
]
CONTACT_KEYS = [
    "description", "lead", "include_h", "include_p1", "include_p2", "subject",
]
PRIVACY_KEYS = [
    "description", "hero",
    "h_pub", "p_pub",
    "h_data", "p_account", "p_local", "p_icloud", "p_gc", "p_manifest",
    "h_use", "p_use",
    "h_share", "p_share", "s_icloud", "s_gc", "s_support",
    "h_ret", "r_delete", "r_icloud", "r_gc",
    "h_child", "p_child", "p_gate", "p_parents",
    "h_ads", "p_ads", "p_change",
    "h_ask", "p_ask", "page", "updated",
]

MODULES = (
    "dt_west", "dt_iberian", "dt_north", "dt_central", "dt_slav2", "dt_east", "dt_cjk", "dt_sea", "dt_rtl", "dt_indic", "dt_indic2",
)


def load_naming() -> tuple[str, dict[str, str]]:
    raw = json.loads((TMP / "dt_name.json").read_text(encoding="utf-8"))
    name = str(raw.get("name", "")).strip()
    if not name:
        raise SystemExit("dt_name.json needs a non-empty name")
    names = {code: str(value).strip() for code, value in raw.get("names", {}).items()}
    unknown = [code for code in names if code not in LANGS]
    if unknown:
        raise SystemExit(f"dt_name.json has unknown languages: {unknown}")
    empty = [code for code, value in names.items() if not value]
    if empty:
        raise SystemExit(f"dt_name.json has empty names: {empty}")
    return name, names


APP_NAME, APP_NAMES = load_naming()


def name_for(lang: str) -> str:
    return APP_NAMES.get(lang, APP_NAME)


def load_copy() -> dict:
    data: dict = {}
    for name in MODULES:
        mod = importlib.import_module(name)
        overlap = set(data) & set(mod.STRINGS)
        if overlap:
            raise SystemExit(f"Duplicate languages in {name}: {sorted(overlap)}")
        data.update(mod.STRINGS)
    base = json.loads((TMP / "dt_base.json").read_text(encoding="utf-8"))
    overlap = set(data) & set(base)
    if overlap:
        raise SystemExit(f"Base languages also translated: {sorted(overlap)}")
    data.update(base)
    expand_english(data)
    missing = [lang for lang in LANGS if lang not in data]
    extra = [lang for lang in data if lang not in LANGS]
    if missing or extra:
        raise SystemExit(f"Language mismatch. missing={missing} extra={extra}")
    reference = data["en-gb"]
    for lang, pack in data.items():
        for section, keys in (
            ("promo", PROMO_KEYS),
            ("contact", CONTACT_KEYS),
            ("privacy", PRIVACY_KEYS),
        ):
            got = pack.get(section)
            if not isinstance(got, dict):
                raise SystemExit(f"{lang} missing section {section}")
            absent = [key for key in keys if key not in got or not str(got[key]).strip()]
            unknown = [key for key in got if key not in keys]
            if absent or unknown:
                raise SystemExit(f"{lang} {section} absent={absent} unknown={unknown}")
            for key in keys:
                if got[key].count("@@APP@@") != reference[section][key].count("@@APP@@"):
                    raise SystemExit(
                        f"{lang} {section}.{key} @@APP@@ count "
                        f"{got[key].count('@@APP@@')} != {reference[section][key].count('@@APP@@')}"
                    )
        if "@@MAIL@@" not in pack["contact"]["lead"]:
            raise SystemExit(f"{lang} contact lead missing @@MAIL@@")
        ask = pack["privacy"]["p_ask"]
        if "@@MAIL@@" not in ask or "@@PAGE@@" not in ask:
            raise SystemExit(f"{lang} privacy question missing @@MAIL@@ or @@PAGE@@")
        updated = pack["privacy"]["updated"]
        if "2026" not in updated:
            raise SystemExit(f"{lang} privacy date missing year: {updated}")
        if not re.search(r"(?<!\d)3(?!\d)", updated):
            raise SystemExit(f"{lang} privacy date is not the 3rd: {updated}")
    return data


def americanize(text: str) -> str:
    text = text.replace("colourful", "colorful")
    text = text.replace("colours", "colors")
    text = text.replace("colour", "color")
    text = text.replace("Practise", "Practice")
    text = text.replace("practise", "practice")
    text = text.replace("analogue", "analog")
    text = text.replace("customise", "customize")
    return text


def expand_english(data: dict) -> None:
    gb = data["en-gb"]
    us = copy.deepcopy(gb)
    for section in us.values():
        for key, value in list(section.items()):
            section[key] = americanize(value)
    us["privacy"]["updated"] = "Last updated: December 3, 2026"
    data["en-us"] = us

    au = copy.deepcopy(gb)
    data["en-au"] = au

    ca = copy.deepcopy(gb)
    for section in ca.values():
        for key, value in list(section.items()):
            section[key] = value.replace("Practise", "Practice").replace("practise", "practice")
    ca["privacy"]["updated"] = "Last updated: December 3, 2026"
    data["en-ca"] = ca


def chrome() -> dict:
    raw = json.loads((TMP / "hf-chrome.json").read_text(encoding="utf-8"))
    labels = raw["chrome"]
    form = raw["form"]
    placeholders = raw["placeholders"]
    for group in list(labels.values()) + list(placeholders.values()) + [form]:
        absent = [lang for lang in LANGS if lang not in group]
        if absent:
            raise SystemExit(f"Happy Five chrome missing {absent}")
    return {"labels": labels, "form": form, "placeholders": placeholders}


def shell() -> tuple[str, str]:
    happy = (ROOT / "happy-five" / "index.html").read_text(encoding="utf-8")
    options = re.search(
        r'<select id="app-select" aria-label="App">(.*?)</select>',
        happy,
        re.S,
    ).group(1)
    options = options.replace(
        '<option value="/happy-five/" selected',
        '<option value="/happy-five/"',
        1,
    )
    labels = " ".join(
        f'data-label-{lang}="{attr(name_for(lang))}"' for lang in LANGS + ["en"]
    )
    dino = f'<option value="/dino-time/" selected {labels}>{esc(name_for("nl"))}</option>'
    options, count = re.subn(
        r'<option value="/dino-time/".*?</option>',
        dino,
        options,
        count=1,
        flags=re.S,
    )
    if count != 1:
        raise SystemExit("dino-time option missing from the Happy Five app menu")
    language = re.search(
        r'<select id="language-select" aria-label="Taal">.*?</select>',
        happy,
        re.S,
    ).group(0)
    return options, language


def esc(value: str) -> str:
    return html.escape(value, quote=False)


def attr(value: str) -> str:
    return html.escape(value, quote=True)


def apply_name(text: str, lang: str) -> str:
    return text.replace("@@APP@@", name_for(lang))


def render(text: str, lang: str, mail: str | None = None, page: str | None = None) -> str:
    parts = re.split(r"(@@APP@@|@@MAIL@@|@@PAGE@@)", text)
    out = []
    for part in parts:
        if part == "@@APP@@":
            out.append(esc(name_for(lang)))
        elif part == "@@MAIL@@":
            if mail is None:
                raise SystemExit(f"{lang} has @@MAIL@@ outside a mail field")
            out.append(mail)
        elif part == "@@PAGE@@":
            if page is None:
                raise SystemExit(f"{lang} has @@PAGE@@ outside the privacy question")
            out.append(page)
        else:
            out.append(esc(part))
    return "".join(out)


def spans(values: dict[str, str], mail: str | None = None, mail_for=None) -> str:
    parts = []
    for lang in LANGS:
        link = mail_for(lang) if mail_for else mail
        parts.append(f'<span class="{lang}">{render(values[lang], lang, mail=link)}</span>')
    return "".join(parts)


def attrs(prefix: str, values: dict[str, str]) -> str:
    return " ".join(
        f'{prefix}{lang}="{attr(apply_name(values[lang], lang))}"' for lang in LANGS
    )


def mail_anchor(subject: str) -> str:
    href = "mailto:info@hakketjak.com?subject=" + quote(subject)
    return f'<a class="mail" href="{href}">info@hakketjak.com</a>'


def page_anchor(label: str) -> str:
    return f'<a href="/dino-time/contact/">{esc(label)}</a>'


def policy_html(text: dict[str, str], lang: str) -> str:
    mail = mail_anchor(f"{name_for(lang)} privacy")
    page = page_anchor(apply_name(text["page"], lang))

    def p(key: str) -> str:
        return render(text[key], lang, mail=mail, page=page)

    return (
        f'<h2>{p("h_pub")}</h2>'
        f'<p>{p("p_pub")}</p>'
        f'<h2>{p("h_data")}</h2>'
        f'<p>{p("p_account")}</p>'
        f'<p>{p("p_local")}</p>'
        f'<p>{p("p_icloud")}</p>'
        f'<p>{p("p_gc")}</p>'
        f'<p>{p("p_manifest")}</p>'
        f'<h2>{p("h_use")}</h2>'
        f'<p>{p("p_use")}</p>'
        f'<h2>{p("h_share")}</h2>'
        f'<p>{p("p_share")}</p>'
        f'<ul><li>{p("s_icloud")}</li><li>{p("s_gc")}</li><li>{p("s_support")}</li></ul>'
        f'<h2>{p("h_ret")}</h2>'
        f'<ul><li>{p("r_delete")}</li><li>{p("r_icloud")}</li><li>{p("r_gc")}</li></ul>'
        f'<h2>{p("h_child")}</h2>'
        f'<p>{p("p_child")}</p>'
        f'<p>{p("p_gate")}</p>'
        f'<p>{p("p_parents")}</p>'
        f'<h2>{p("h_ads")}</h2>'
        f'<p>{p("p_ads")}</p>'
        f'<p>{p("p_change")}</p>'
        f'<h2>{p("h_ask")}</h2>'
        f'<p>{p("p_ask")}</p>'
        f'<p class="meta">{p("updated")}</p>'
    )


def header(title: str, description: str, titles: dict, descriptions: dict, options: str, language: str) -> str:
    return f"""<!DOCTYPE html>
<html lang="nl" style="background-color:#f0f9e8;color-scheme:light" {attrs("data-title-", titles)} {attrs("data-description-", descriptions)}>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>{esc(title)}</title>
  <meta name="description" content="{attr(description)}">
  <meta name="theme-color" content="#6ccf2f">
  <link rel="icon" type="image/png" href="/assets/dino-time/app-icon-for-promo.png">
  <link rel="stylesheet" href="/assets/site.css?v=23">
</head>
<body>
  <div class="language-shell">
    <div class="language-control">
      <div class="language-select-wrap">
        <select id="app-select" aria-label="App">{options}</select>
      </div>
      <div class="language-select-wrap">
        {language}
      </div>
    </div>
  </div>
"""


def brand_spans() -> str:
    return "".join(f'<span class="{lang}">{esc(name_for(lang))}</span>' for lang in LANGS)


def brand_aria() -> str:
    labels = " ".join(
        f'data-aria-label-{lang}="{attr(name_for(lang))}"' for lang in LANGS
    )
    return f'aria-label="{attr(name_for("nl"))}" {labels}'


def footer(labels: dict) -> str:
    brand = brand_spans()
    return f"""  <footer class="container">
    <div class="footer">
      <div>© 2026 <a href="/">Hakketjak</a> · {brand}</div>
      <nav class="links" {brand_aria()}>
        <a href="/dino-time/">{brand}</a>
        <a href="/dino-time/privacy/">{spans(labels["Privacy"])}</a>
        <a href="/dino-time/contact/">{spans(labels["Contact"])}</a>
      </nav>
    </div>
  </footer>
"""


def icon(alts: dict) -> str:
    return (
        f'<img src="/assets/dino-time/app-icon-for-promo.png" width="1024" height="1024" alt="{attr(apply_name(alts["nl"], "nl"))}" '
        f'{attrs("data-alt-", alts)}>'
    )


STORE = "https://apps.apple.com/us/app/dino-time/id6829459682"


def build_promo(data, ui, options, language) -> str:
    labels = ui["labels"]
    promo = {key: {lang: data[lang]["promo"][key] for lang in LANGS} for key in PROMO_KEYS}
    parts = [
        header(
            apply_name(promo["title"]["nl"], "nl"),
            apply_name(promo["description"]["nl"], "nl"),
            promo["title"],
            promo["description"],
            options,
            language,
        ),
        f"""  <main class="container">
    <section {brand_aria()}>
      <article class="card hero-card">
        <div class="hero">
          <div class="icon-wrap">
            {icon(promo["alt"])}
          </div>
          <div>
            <h1>{brand_spans()}</h1>
            <p class="lead">{spans(promo["lead"])}</p>
            <div class="cta">
              <a class="btn" href="{STORE}" target="_blank" rel="noopener noreferrer">App Store</a>
              <a class="btn secondary" href="/dino-time/privacy/">{spans(labels["Privacy"])}</a>
              <a class="btn secondary" href="/dino-time/contact/">{spans(labels["Contact"])}</a>
            </div>
          </div>
        </div>
      </article>
    </section>
    <section class="panel" aria-labelledby="features-title">
      <h2 class="kicker" id="features-title"><span>{spans(promo["play"])}</span></h2>
      <div class="stack">
        <article class="card">
          <div class="title-row"><h3>{spans(promo["f1t"])}</h3></div>
          <p>{spans(promo["f1b"])}</p>
        </article>
        <article class="card">
          <div class="title-row"><h3>{spans(promo["f2t"])}</h3></div>
          <p>{spans(promo["f2b"])}</p>
        </article>
        <article class="card">
          <div class="title-row"><h3>{spans(promo["f3t"])}</h3></div>
          <p>{spans(promo["f3b"])}</p>
        </article>
        <article class="card">
          <div class="title-row"><h3>{spans(promo["f4t"])}</h3></div>
          <p>{spans(promo["f4b"])}</p>
        </article>
      </div>
    </section>
    <section class="panel" aria-labelledby="why-title">
      <h2 class="kicker" id="why-title"><span>{spans(promo["why"])}</span></h2>
      <div class="card">
        <ul class="facts">
          <li class="fact">{spans(promo["w1"])}</li>
          <li class="fact">{spans(promo["w2"])}</li>
          <li class="fact">{spans(promo["w3"])}</li>
          <li class="fact">{spans(promo["w4"])}</li>
        </ul>
      </div>
    </section>
  </main>
""",
        footer(labels),
        '  <script src="/assets/site.js?v=7"></script>\n</body>\n</html>\n',
    ]
    return "".join(parts)


def build_contact(data, ui, options, language) -> str:
    labels = ui["labels"]
    contact = {key: {lang: data[lang]["contact"][key] for lang in LANGS} for key in CONTACT_KEYS}
    alts = {lang: data[lang]["promo"]["alt"] for lang in LANGS}
    titles = {
        lang: f'{name_for(lang)} | {labels["Contact"][lang]}' for lang in LANGS
    }
    # Titles are already named, so attrs() must not look for @@APP@@.
    # Pass them through apply_name by storing them without the token.
    form = copy.deepcopy(ui["form"])
    for lang in LANGS:
        form[lang]["subject"] = apply_name(contact["subject"][lang], lang)
    form["nl"]["sending"] = "Versturen..."
    form["nl"]["success"] = "Dank je, je bericht is verzonden."
    form["nl"]["error"] = "Er ging iets mis. Mail ons direct via info@hakketjak.com."
    form["nl"]["tooBig"] = "Die screenshot is groter dan 5 MB. Kies een kleinere afbeelding."
    for lang in ("en-gb", "en-us", "en-au", "en-ca"):
        form[lang]["sending"] = "Sending..."
        form[lang]["success"] = "Thanks, your message was sent."
        form[lang]["error"] = "Something went wrong. Please email us directly at info@hakketjak.com."
        form[lang]["tooBig"] = "That screenshot is larger than 5 MB. Choose a smaller image."
    placeholders = copy.deepcopy(ui["placeholders"])
    placeholders["name"]["nl"] = "Hoe mogen we je aanspreken?"
    placeholders["email"]["nl"] = "jij@example.com"
    placeholders["subject"]["nl"] = "Waar gaat het over?"
    placeholders["message"]["nl"] = "Vertel ons wat er speelt"
    for lang in ("en-gb", "en-us", "en-au", "en-ca"):
        placeholders["name"][lang] = "How should we address you?"
        placeholders["email"][lang] = "you@example.com"
        placeholders["subject"][lang] = "What is this about?"
        placeholders["message"][lang] = "Tell us what is on your mind"
    copy_json = json.dumps(
        {lang: form[lang] for lang in LANGS},
        ensure_ascii=False,
        separators=(",", ":"),
    ).replace("<", "\\u003c")
    parts = [
        header(
            titles["nl"],
            apply_name(contact["description"]["nl"], "nl"),
            titles,
            contact["description"],
            options,
            language,
        ),
        f"""  <main class="container">
    <section {brand_aria()}>
      <article class="card hero-card">
        <div class="hero">
          <div class="icon-wrap">
            {icon(alts)}
          </div>
          <div>
            <h1>{spans(labels["Contact"])}</h1>
            <p class="lead">{spans(contact["lead"], mail_for=lambda lang: mail_anchor(name_for(lang)))}</p>
            <div class="cta">
              <a class="btn" href="{STORE}" target="_blank" rel="noopener noreferrer">App Store</a>
              <a class="btn secondary" href="/dino-time/">{spans(labels["Informatie"])}</a>
              <a class="btn secondary" href="/dino-time/privacy/">{spans(labels["Privacy"])}</a>
            </div>
          </div>
        </div>
      </article>
    </section>
    <section class="panel" aria-label="Contact">
      <article class="card page-card contact-card">
        <div class="info">
          <h2 class="kicker"><span>{spans(contact["include_h"])}</span></h2>
          <p>{spans(contact["include_p1"])}</p>
          <p>{spans(contact["include_p2"])}</p>
        </div>
        <form id="contact-form" class="contact-form" action="https://formsubmit.co/ajax/info@hakketjak.com" method="POST">
          <input type="hidden" name="_subject" id="form-subject" value="{attr(apply_name(contact["subject"]["nl"], "nl"))}">
          <input type="hidden" name="_captcha" value="false">
          <input type="hidden" name="Locale" id="form-locale" value="nl">
          <input class="hp" type="text" name="_honey" autocomplete="off" tabindex="-1" aria-hidden="true">
          <div>
            <label for="name"><span>{spans(labels["Je naam"])}</span></label>
            <input id="name" name="Name" type="text" autocomplete="name" required {attrs("data-placeholder-", placeholders["name"])}>
          </div>
          <div>
            <label for="email"><span>{spans(labels["Je e-mailadres"])}</span></label>
            <input id="email" name="Email" type="email" autocomplete="email" required {attrs("data-placeholder-", placeholders["email"])}>
          </div>
          <div>
            <label for="subject"><span>{spans(labels["Onderwerp"])}</span></label>
            <input id="subject" name="Subject" type="text" required {attrs("data-placeholder-", placeholders["subject"])}>
          </div>
          <div>
            <label for="message"><span>{spans(labels["Bericht"])}</span></label>
            <textarea id="message" name="Message" required {attrs("data-placeholder-", placeholders["message"])}></textarea>
          </div>
          <div>
            <label for="screenshot">{spans(labels["Screenshot (optioneel)"])}</label>
            <div class="file-slot">
              <input id="screenshot" name="attachment" type="file" accept="image/*">
              <label class="file-picker" for="screenshot">{spans(labels["Kies een schermafbeelding"])}</label>
            </div>
            <p class="file-name" id="file-name"></p>
            <img class="file-preview" id="file-preview" alt="" hidden>
          </div>
          <button class="btn" type="submit">
            <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" width="20" height="20"><path d="m4 7 8 5 8-5" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"></path><path d="M4 17h16V7H4v10Z" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"></path></svg>
            {spans(labels["Bericht versturen"])}
          </button>
          <p class="status" id="form-status" role="status" aria-live="polite"></p>
        </form>
      </article>
    </section>
  </main>
""",
        footer(labels),
        f"""  <script src="/assets/site.js?v=7"></script>
  <script>
    (function () {{
      var form = document.getElementById("contact-form");
      var statusEl = document.getElementById("form-status");
      if (!form || !statusEl) return;
      var copy = {copy_json};
      function lang() {{ return document.documentElement.lang || "nl"; }}
      function strings() {{ return copy[lang()] || copy["en-gb"] || copy["en-us"] || copy.nl; }}
      function syncHidden() {{
        var locale = lang();
        document.getElementById("form-locale").value = locale;
        document.getElementById("form-subject").value = strings().subject;
      }}
      var select = document.getElementById("language-select");
      if (select) select.addEventListener("change", function () {{ setTimeout(syncHidden, 0); }});
      window.addEventListener("hashchange", function () {{ setTimeout(syncHidden, 0); }});
      syncHidden();
      var fileInput = document.getElementById("screenshot");
      var fileName = document.getElementById("file-name");
      var preview = document.getElementById("file-preview");
      var previewUrl = "";
      function clearPreview() {{
        if (previewUrl) URL.revokeObjectURL(previewUrl);
        previewUrl = "";
        preview.hidden = true;
        preview.removeAttribute("src");
        fileName.textContent = "";
      }}
      fileInput.addEventListener("change", function () {{
        clearPreview();
        var file = fileInput.files && fileInput.files[0];
        if (!file) return;
        if (file.size > 5 * 1024 * 1024) {{
          fileInput.value = "";
          statusEl.textContent = strings().tooBig;
          return;
        }}
        statusEl.textContent = "";
        fileName.textContent = file.name;
        if (file.type.indexOf("image/") === 0) {{
          previewUrl = URL.createObjectURL(file);
          preview.src = previewUrl;
          preview.hidden = false;
        }}
      }});
      form.addEventListener("submit", function (event) {{
        event.preventDefault();
        syncHidden();
        var pack = strings();
        var button = form.querySelector("button");
        statusEl.textContent = pack.sending;
        button.disabled = true;
        fetch(form.action, {{ method: "POST", headers: {{ Accept: "application/json" }}, body: new FormData(form) }})
          .then(function (response) {{
            if (!response.ok) throw new Error("Request failed");
            statusEl.textContent = pack.success;
            form.reset();
            clearPreview();
            syncHidden();
          }})
          .catch(function () {{ statusEl.textContent = pack.error; }})
          .then(function () {{ button.disabled = false; }});
      }});
    }})();
  </script>
</body>
</html>
""",
    ]
    return "".join(parts)


def build_privacy(data, ui, options, language) -> str:
    labels = ui["labels"]
    titles = {lang: f'{name_for(lang)} | {labels["Privacy"][lang]}' for lang in LANGS}
    descriptions = {lang: data[lang]["privacy"]["description"] for lang in LANGS}
    alts = {lang: data[lang]["promo"]["alt"] for lang in LANGS}
    blocks = "\n".join(
        f'        <div class="{lang}">{policy_html(data[lang]["privacy"], lang)}</div>'
        for lang in LANGS
    )
    parts = [
        header(
            titles["nl"],
            apply_name(descriptions["nl"], "nl"),
            titles,
            descriptions,
            options,
            language,
        ),
        f"""  <main class="container">
    <section {brand_aria()}>
      <article class="card hero-card">
        <div class="hero">
          <div class="icon-wrap">
            {icon(alts)}
          </div>
          <div>
            <h1>{spans(labels["Privacy"])}</h1>
            <p class="lead">{spans({lang: data[lang]["privacy"]["hero"] for lang in LANGS})}</p>
            <div class="cta">
              <a class="btn" href="{STORE}" target="_blank" rel="noopener noreferrer">App Store</a>
              <a class="btn secondary" href="/dino-time/">{spans(labels["Informatie"])}</a>
              <a class="btn secondary" href="/dino-time/contact/">{spans(labels["Contact"])}</a>
            </div>
          </div>
        </div>
      </article>
    </section>
    <section class="panel" aria-label="Privacy">
      <article class="card policy">
{blocks}
      </article>
    </section>
  </main>
""",
        footer(labels),
        '  <script src="/assets/site.js?v=7"></script>\n</body>\n</html>\n',
    ]
    return "".join(parts)


def main() -> None:
    data = load_copy()
    ui = chrome()
    options, language = shell()
    pages = {
        ROOT / "dino-time" / "index.html": build_promo(data, ui, options, language),
        ROOT / "dino-time" / "contact" / "index.html": build_contact(data, ui, options, language),
        ROOT / "dino-time" / "privacy" / "index.html": build_privacy(data, ui, options, language),
    }
    for path, text in pages.items():
        if "@@APP@@" in text or "@@MAIL@@" in text or "@@PAGE@@" in text:
            raise SystemExit(f"Unreplaced token in {path}")
        path.write_text(text, encoding="utf-8")
        print(f"wrote {path.relative_to(ROOT)} ({len(text)} bytes)")


if __name__ == "__main__":
    main()
