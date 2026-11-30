#!/usr/bin/env python3
"""Build Forget It promo, contact and privacy pages in the Happy Five locales."""

from __future__ import annotations

import copy
import html
import importlib
import json
import re
import sys
from pathlib import Path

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
    "title", "description", "alt", "lead",
    "f1t", "f1b", "f2t", "f2b", "f3t", "f3b", "f4t", "f4b",
    "why", "w1", "w2", "w3", "w4", "w5",
]
CONTACT_KEYS = [
    "description", "lead", "include_h", "include_p1", "include_p2", "subject",
]
PRIVACY_KEYS = [
    "description", "hero", "intro", "important_label", "important",
    "h_data", "p_data", "d1", "d2", "d3", "d4", "d5", "p_use",
    "h_store", "h_local", "p_local", "h_cloud", "p_cloud", "p_cloud2",
    "h_not", "p_not", "n1", "n2", "n3", "n4", "n5", "n6",
    "h_notif", "p_notif", "p_notif2",
    "h_sup", "p_sup", "p_sup2",
    "h_crash", "p_crash", "p_crash2",
    "h_ret", "p_ret", "p_ret2",
    "h_del", "p_del", "del1", "del2", "del3", "del4",
    "h_sec", "p_sec", "p_sec2",
    "h_child", "p_child",
    "h_chg", "p_chg",
    "h_ctc", "p_ctc", "link", "updated",
]


def load_copy() -> dict:
    data: dict = {}
    for name in (
        "fi_west", "fi_es", "fi_pt", "fi_nordic",
        "fi_slav1", "fi_slav2", "fi_east", "fi_east2",
        "fi_cjk", "fi_rtl", "fi_sea",
        "fi_indic_a", "fi_indic_b", "fi_indic_c", "fi_indic_d", "fi_indic_e",
    ):
        mod = importlib.import_module(name)
        overlap = set(data) & set(mod.STRINGS)
        if overlap:
            raise SystemExit(f"Duplicate languages in {name}: {sorted(overlap)}")
        data.update(mod.STRINGS)
    base = json.loads((TMP / "fi_base.json").read_text(encoding="utf-8"))
    overlap = set(data) & set(base)
    if overlap:
        raise SystemExit(f"Base languages also translated: {sorted(overlap)}")
    data.update(base)
    expand_english(data)
    missing = [lang for lang in LANGS if lang not in data]
    extra = [lang for lang in data if lang not in LANGS]
    if missing or extra:
        raise SystemExit(f"Language mismatch. missing={missing} extra={extra}")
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
        updated = pack["privacy"]["updated"]
        if "2026" not in updated and "২০২৬" not in updated:
            raise SystemExit(f"{lang} privacy date missing year: {updated}")
        if not re.search(r"30|３０|三十|๓๐|๓0|৩০", updated):
            raise SystemExit(f"{lang} privacy date is not the 30th: {updated}")
        if "@@MAIL@@" not in pack["contact"]["lead"]:
            raise SystemExit(f"{lang} contact lead missing @@MAIL@@")
    return data


def expand_english(data: dict) -> None:
    us = data["en-us"]
    variants = {
        "en-gb": ("Last updated: 30 November 2026", True, "straight away"),
        "en-au": ("Last updated: 30 November 2026", True, "straight away"),
        "en-ca": ("Last updated: November 30, 2026", False, "right away"),
    }
    for code, (date, ise, away) in variants.items():
        pack = copy.deepcopy(us)
        for section in pack.values():
            for key, value in list(section.items()):
                text = value
                if ise:
                    text = re.sub(r"\borganized\b", "organised", text)
                    text = re.sub(r"\borganize\b", "organise", text)
                text = text.replace("right away", away)
                section[key] = text
        pack["privacy"]["updated"] = date
        data[code] = pack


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
    promo = (ROOT / "forget-it" / "index.html").read_text(encoding="utf-8")
    happy = (ROOT / "happy-five" / "index.html").read_text(encoding="utf-8")
    options = re.search(
        r'<select id="app-select" aria-label="App">(.*?)</select>',
        promo,
        re.S,
    ).group(1)
    happy_option = re.search(r'<option value="/happy-five/".*?</option>', happy).group(0)
    happy_option = happy_option.replace(" selected", "", 1)
    options = re.sub(
        r'<option value="/happy-five/".*?</option>',
        happy_option,
        options,
        count=1,
    )
    labels = " ".join(f'data-label-{lang}="Forget It"' for lang in LANGS + ["en"])
    forget_option = f'<option value="/forget-it/" selected {labels}>Forget It</option>'
    options = re.sub(
        r'<option value="/forget-it/".*?</option>',
        forget_option,
        options,
        count=1,
    )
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


def spans(values: dict[str, str], token: str | None = None, replacement: str | None = None) -> str:
    parts = []
    for lang in LANGS:
        text = esc(values[lang])
        if token:
            text = text.replace(token, replacement or "")
        parts.append(f'<span class="{lang}">{text}</span>')
    return "".join(parts)


def attrs(prefix: str, values: dict[str, str]) -> str:
    return " ".join(f'{prefix}{lang}="{attr(values[lang])}"' for lang in LANGS)


def policy_html(text: dict[str, str]) -> str:
    e = esc
    items = lambda *keys: "".join(f"<li>{e(text[key])}</li>" for key in keys)
    return (
        f'<p><strong>Forget It</strong> {e(text["intro"])}</p>'
        f'<p><strong>{e(text["important_label"])}</strong> {e(text["important"])}</p>'
        f'<h2>{e(text["h_data"])}</h2>'
        f'<p>{e(text["p_data"])}</p>'
        f'<ul>{items("d1","d2","d3","d4","d5")}</ul>'
        f'<p>{e(text["p_use"])}</p>'
        f'<h2>{e(text["h_store"])}</h2>'
        f'<h3>{e(text["h_local"])}</h3>'
        f'<p>{e(text["p_local"])}</p>'
        f'<h3>{e(text["h_cloud"])}</h3>'
        f'<p>{e(text["p_cloud"])}</p>'
        f'<p>{e(text["p_cloud2"])}</p>'
        f'<h2>{e(text["h_not"])}</h2>'
        f'<p>{e(text["p_not"])}</p>'
        f'<ul>{items("n1","n2","n3","n4","n5","n6")}</ul>'
        f'<h2>{e(text["h_notif"])}</h2>'
        f'<p>{e(text["p_notif"])}</p>'
        f'<p>{e(text["p_notif2"])}</p>'
        f'<h2>{e(text["h_sup"])}</h2>'
        f'<p>{e(text["p_sup"])}</p>'
        f'<p>{e(text["p_sup2"])}</p>'
        f'<h2>{e(text["h_crash"])}</h2>'
        f'<p>{e(text["p_crash"])}</p>'
        f'<p>{e(text["p_crash2"])}</p>'
        f'<h2>{e(text["h_ret"])}</h2>'
        f'<p>{e(text["p_ret"])}</p>'
        f'<p>{e(text["p_ret2"])}</p>'
        f'<h2>{e(text["h_del"])}</h2>'
        f'<p>{e(text["p_del"])}</p>'
        f'<ul>{items("del1","del2","del3","del4")}</ul>'
        f'<h2>{e(text["h_sec"])}</h2>'
        f'<p>{e(text["p_sec"])}</p>'
        f'<p>{e(text["p_sec2"])}</p>'
        f'<h2>{e(text["h_child"])}</h2>'
        f'<p>{e(text["p_child"])}</p>'
        f'<h2>{e(text["h_chg"])}</h2>'
        f'<p>{e(text["p_chg"])}</p>'
        f'<h2>{e(text["h_ctc"])}</h2>'
        f'<p>{e(text["p_ctc"])}</p>'
        f'<p><a href="/forget-it/contact/">{e(text["link"])}</a></p>'
        f'<p class="meta">{e(text["updated"])}</p>'
    )


def header(title: str, description: str, titles: dict, descriptions: dict, options: str, language: str) -> str:
    return f"""<!DOCTYPE html>
<html lang="nl" style="background-color:#e8f0fa;color-scheme:light" {attrs("data-title-", titles)} {attrs("data-description-", descriptions)}>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>{esc(title)}</title>
  <meta name="description" content="{attr(description)}">
  <meta name="theme-color" content="#e8f0fa">
  <link rel="icon" type="image/png" href="/assets/forget-it/app-icon.png">
  <link rel="stylesheet" href="/assets/site.css?v=22">
</head>
<body class="tone-forget">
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


def footer(labels: dict) -> str:
    return f"""  <footer class="container">
    <div class="footer">
      <div>© 2026 <a href="/">Hakketjak</a> · Forget It</div>
      <nav class="links" aria-label="Forget It">
        <a href="/forget-it/">Forget It</a>
        <a href="/forget-it/privacy/">{spans(labels["Privacy"])}</a>
        <a href="/forget-it/contact/">{spans(labels["Contact"])}</a>
      </nav>
    </div>
  </footer>
"""


def icon(alts: dict) -> str:
    return (
        f'<img src="/assets/forget-it/app-icon.png" width="1024" height="1024" alt="Forget It" '
        f'{attrs("data-alt-", alts)}>'
    )


MAIL = '<a href="mailto:info@hakketjak.com" class="mail">info@hakketjak.com</a>'


def build_promo(data, ui, options, language) -> str:
    labels = ui["labels"]
    promo = {key: {lang: data[lang]["promo"][key] for lang in LANGS} for key in PROMO_KEYS}
    parts = [
        header(
            promo["title"]["nl"],
            promo["description"]["nl"],
            promo["title"],
            promo["description"],
            options,
            language,
        ),
        f"""  <main class="container">
    <section aria-label="Forget It">
      <article class="card hero-card">
        <div class="hero">
          <div class="icon-wrap">
            {icon(promo["alt"])}
          </div>
          <div>
            <h1>Forget It</h1>
            <p class="lead">{spans(promo["lead"])}</p>
            <div class="cta">
              <a class="btn" href="https://apps.apple.com/us/app/forget-it/id6788163617" target="_blank" rel="noopener noreferrer">App Store</a>
              <a class="btn secondary" href="/forget-it/privacy/">{spans(labels["Privacy"])}</a>
              <a class="btn secondary" href="/forget-it/contact/">{spans(labels["Contact"])}</a>
            </div>
          </div>
        </div>
      </article>
    </section>
    <section class="panel" aria-labelledby="features-title">
      <h2 class="kicker" id="features-title"><span>{spans(labels["Hoe het werkt"])}</span></h2>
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
          <li class="fact">{spans(promo["w5"])}</li>
        </ul>
      </div>
    </section>
  </main>
""",
        footer(labels),
        '  <script src="/assets/site.js?v=6"></script>\n\n</body>\n</html>\n',
    ]
    return "".join(parts)


def build_contact(data, ui, options, language) -> str:
    labels = ui["labels"]
    contact = {key: {lang: data[lang]["contact"][key] for lang in LANGS} for key in CONTACT_KEYS}
    alts = {lang: data[lang]["promo"]["alt"] for lang in LANGS}
    titles = {lang: f'Forget It | {labels["Contact"][lang]}' for lang in LANGS}
    form = copy.deepcopy(ui["form"])
    for lang in LANGS:
        form[lang]["subject"] = contact["subject"][lang]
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
            contact["description"]["nl"],
            titles,
            contact["description"],
            options,
            language,
        ),
        f"""  <main class="container">
    <section aria-label="Forget It">
      <article class="card hero-card">
        <div class="hero">
          <div class="icon-wrap">
            {icon(alts)}
          </div>
          <div>
            <h1>{spans(labels["Contact"])}</h1>
            <p class="lead">{spans(contact["lead"], "@@MAIL@@", MAIL)}</p>
            <div class="cta">
              <a class="btn" href="https://apps.apple.com/us/app/forget-it/id6788163617" target="_blank" rel="noopener noreferrer">App Store</a>
              <a class="btn secondary" href="/forget-it/">{spans(labels["Informatie"])}</a>
              <a class="btn secondary" href="/forget-it/privacy/">{spans(labels["Privacy"])}</a>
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
          <input type="hidden" name="_subject" id="form-subject" value="{attr(contact["subject"]["nl"])}">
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
        f"""  <script src="/assets/site.js?v=6"></script>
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
    titles = {lang: f'Forget It | {labels["Privacy"][lang]}' for lang in LANGS}
    descriptions = {lang: data[lang]["privacy"]["description"] for lang in LANGS}
    alts = {lang: data[lang]["promo"]["alt"] for lang in LANGS}
    blocks = "\n".join(
        f'          <div class="{lang}">{policy_html(data[lang]["privacy"])}</div>'
        for lang in LANGS
    )
    parts = [
        header(
            titles["nl"],
            descriptions["nl"],
            titles,
            descriptions,
            options,
            language,
        ),
        f"""  <main class="container">
    <section aria-label="Forget It">
      <article class="card hero-card">
        <div class="hero">
          <div class="icon-wrap">
            {icon(alts)}
          </div>
          <div>
            <h1>{spans(labels["Privacy"])}</h1>
            <p class="lead">{spans({lang: data[lang]["privacy"]["hero"] for lang in LANGS})}</p>
            <div class="cta">
              <a class="btn" href="https://apps.apple.com/us/app/forget-it/id6788163617" target="_blank" rel="noopener noreferrer">App Store</a>
              <a class="btn secondary" href="/forget-it/">{spans(labels["Informatie"])}</a>
              <a class="btn secondary" href="/forget-it/contact/">{spans(labels["Contact"])}</a>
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
        '  <script src="/assets/site.js?v=6"></script>\n\n</body>\n</html>\n',
    ]
    return "".join(parts)


def main() -> None:
    data = load_copy()
    ui = chrome()
    options, language = shell()
    pages = {
        ROOT / "forget-it" / "index.html": build_promo(data, ui, options, language),
        ROOT / "forget-it" / "contact" / "index.html": build_contact(data, ui, options, language),
        ROOT / "forget-it" / "privacy" / "index.html": build_privacy(data, ui, options, language),
    }
    for path, text in pages.items():
        path.write_text(text, encoding="utf-8")
        print(f"wrote {path.relative_to(ROOT)} ({len(text)} bytes)")


if __name__ == "__main__":
    main()
