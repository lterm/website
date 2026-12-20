#!/usr/bin/env python3
"""Génère toutes les pages du site, en français (racine) et en anglais (dossier en/).

Usage : python3 build.py

Le contenu des séries (titres, sous-titres, photos, légendes) est dans
content/series.json. Le texte de la page à propos et les libellés de
l'interface sont dans ce fichier, dans TEXT et ABOUT.
Ne modifiez pas les fichiers .html à la main : ils sont écrasés à chaque génération.
"""
import hashlib
import json
import os
import shutil
import struct
import subprocess

ROOT = os.path.dirname(os.path.abspath(__file__))
INSTAGRAM = "https://www.instagram.com/lucie_tmgn/"
def version(name):
    """Empreinte courte du fichier : change à chaque modification, ce qui force
    les navigateurs à recharger style.css et script.js au lieu de garder l'ancien en cache."""
    with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), name), "rb") as f:
        return hashlib.md5(f.read()).hexdigest()[:8]


MAIL = "rf.egnaro@nongimreteicul"  # adresse e-mail écrite à l'envers, remise à l'endroit par script.js

LANGS = {
    "fr": {"dir": "", "prefix": ""},
    "en": {"dir": "en", "prefix": "../"},
}

TEXT = {
    "fr": {
        "tagline": "travaux argentiques",
        "index": "index",
        "about": "à propos",
        "sky": "constellation",
        "sky_title": "Constellation",
        "sky_desc": "Photographies argentiques de Lucie Termignon, disposées comme une carte du ciel : villes, portraits, montagne, mer, essais.",
        "sky_noscript": "Cette vue a besoin de JavaScript. Retrouvez les séries sur la page",
        "sky_label": "Carte des photographies : chaque thème est une constellation, ses branches des lieux ou des catégories, chaque photo une étoile.",
        "sky_help": "Choisissez un thème puis une branche pour vous rapprocher. Échap revient en arrière.",
        "sky_crumbs": "Position dans la constellation",
        "legend": "appareil",
        "legend_title": "Appareil",
        "series_btn": "séries",
        "explore": "explorer par",
        "index_intro": "Toutes les photos, série par série, puis les lieux. Chaque vignette ouvre la photo en grand.",
        "sheet_places": "Lieux",
        "explore_hint": "Parcourez la constellation par série, par lieu ou par appareil.",
        "close_hint": "Fermer l’aide",
        "places_btn": "lieu",
        "places_title": "Lieu",
        "places_home": "France",
        "series_hint": "Chaque série relie ses photos sur la carte.",
        "legend_items": [("nikon", "Nikon FM2"), ("leica", "Leica M3"), ("lomo", "Lomo"), ("yashica", "Yashica"),
                         ("olympus", "Olympus XA4"), ("couleur", "photos en couleur")],
        "series": "Séries",
        "image": "image",
        "images": "images",
        "photo": "photographie",
        "close": "fermer",
        "see_series": "voir la série",
        "prev_photo": "photo précédente",
        "next_photo": "photo suivante",
        "dark": "sombre",
        "light": "clair",
        "theme_label": "Changer de thème",
        "other_lang": "EN",
        "other_lang_label": "EN — English version",
        "rights": "tous droits réservés",
        "email": "e-mail",
        "nav_label": "Navigation principale",
        "home_desc": "Séries photographiques argentiques de Lucie Termignon : villes, portraits, montagne, mer, essais.",
        "about_desc": "La démarche photographique de Lucie Termignon : noir et blanc, montagne, littoral, ville.",
        "series_desc": "{title} : {subtitle}. Série de Lucie Termignon.",
    },
    "en": {
        "tagline": "film photography",
        "index": "index",
        "about": "about",
        "sky": "constellation",
        "sky_title": "Constellation",
        "sky_desc": "Film photographs by Lucie Termignon, laid out like a sky chart: cities, portraits, mountains, sea, experiments.",
        "sky_noscript": "This view needs JavaScript. Browse the series on the",
        "sky_label": "Map of the photographs: each theme is a constellation, its branches places or categories, each photo a star.",
        "sky_help": "Choose a theme, then a branch, to zoom in. Escape goes back.",
        "sky_crumbs": "Position in the constellation",
        "legend": "camera",
        "legend_title": "Camera",
        "series_btn": "series",
        "explore": "browse by",
        "index_intro": "Every photo, series by series, then the places. Each frame opens the photo full size.",
        "sheet_places": "Places",
        "explore_hint": "Browse the constellation by series, place or camera.",
        "close_hint": "Close the tip",
        "places_btn": "place",
        "places_title": "Place",
        "places_home": "France",
        "series_hint": "Each series links its photos on the map.",
        "legend_items": [("nikon", "Nikon FM2"), ("leica", "Leica M3"), ("lomo", "Lomo"), ("yashica", "Yashica"),
                         ("olympus", "Olympus XA4"), ("couleur", "colour photos")],
        "series": "Series",
        "image": "image",
        "images": "images",
        "photo": "photograph",
        "close": "close",
        "see_series": "see the series",
        "prev_photo": "previous photo",
        "next_photo": "next photo",
        "dark": "dark",
        "light": "light",
        "theme_label": "Switch theme",
        "other_lang": "FR",
        "other_lang_label": "FR — version française",
        "rights": "all rights reserved",
        "email": "e-mail",
        "nav_label": "Main navigation",
        "home_desc": "Film photography series by Lucie Termignon: cities, portraits, mountains, sea, experiments.",
        "about_desc": "Lucie Termignon’s photographic practice: black and white, mountains, coastline, cities.",
        "series_desc": "{title}: {subtitle}. A series by Lucie Termignon.",
    },
}

# Noms de lieux traduits dans les légendes anglaises
PLACES_EN = {
    "Londres": "London",
    "15 avril 2019": "15 April 2019",
    "Hambourg": "Hamburg",
    "Pyrénées": "Pyrenees",
    "Îles Éoliennes": "Aeolian Islands",
    "Projet Berio": "Berio Project",
    "La Muse endormie II": "Sleeping Muse II",
}

ABOUT = {
    "fr": {
        "title": "À propos",
        "lead": "Je photographie à l’argentique, en 35mm et en moyen format, surtout en noir et blanc&nbsp;: "
                "<span class=\"muted\">des contrastes francs, des ombres marquées, des silhouettes et des architectures graphiques.</span>",
        "rows": [
            ("Montagne", "Du GR20 à Bessans, de Chamonix aux Pyrénées&nbsp;: des sentiers, des crêtes enneigées, l’hiver."),
            ("Littoral", "La Côte d’Opale, des côtes rocheuses et leur phare, des horizons de mer réduits à une ligne."),
            ("Ville", "New York, Boston, Londres, Paris. Une photographie de rue, de passage."),
            ("Présences", "Des corps qui dansent, éclairés sur fond noir. Des concerts, un piano. Des proches, des intérieurs, la lumière d’une fenêtre."),
            ("Dates", "Certaines images portent leur moment&nbsp;: le Paris vide et masqué du confinement, l’Arc de Triomphe empaqueté par Christo en 2021."),
            ("Couleur et essais", "La couleur arrive avec les appareils Lomo et l’Olympus XA4. Ailleurs, l’expérimentation prend le dessus&nbsp;: "
                                  "traitement croisé aux tons bleutés, fuites de lumière, ombres qui deviennent abstraites."),
        ],
        "contact": "Contact",
        "contact_text": "Pour en savoir plus ou commander un tirage&nbsp;:",
        "mail_link": "m’écrire un e-mail",
        "instagram": "sur Instagram",
    },
    "en": {
        "title": "About",
        "lead": "I shoot film, in 35mm and medium format, mostly in black and white: "
                "<span class=\"muted\">strong contrasts, deep shadows, silhouettes and graphic architecture.</span>",
        "rows": [
            ("Mountains", "From the GR20 to Bessans, from Chamonix to the Pyrenees: trails, snowy ridges, winter."),
            ("Coastline", "The Côte d’Opale, rocky shores and their lighthouse, sea horizons reduced to a single line."),
            ("Cities", "New York, Boston, London, Paris. Street photography, in passing."),
            ("Presences", "Dancing bodies lit against black. Concerts, a piano. Close ones, interiors, the light from a window."),
            ("Dates", "Some images carry their moment: Paris empty and masked during lockdown, the Arc de Triomphe wrapped by Christo in 2021."),
            ("Colour and experiments", "Colour comes with the Lomo cameras and the Olympus XA4. Elsewhere, experimentation takes over: "
                                       "bluish cross-processing, light leaks, shadows turning abstract."),
        ],
        "contact": "Contact",
        "contact_text": "To find out more or to order a print:",
        "mail_link": "send me an e-mail",
        "instagram": "on Instagram",
    },
}

# Appliqué avant l'affichage pour éviter un flash de la mauvaise couleur
HEAD_SCRIPT = (
    "<script>(function(){var d=document.documentElement;d.classList.add(\"js\");"
    "try{var t=localStorage.getItem(\"theme\");if(t===\"dark\"||t===\"light\")d.setAttribute(\"data-theme\",t);}catch(e){}})();</script>"
)


def esc(s):
    return s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace('"', "&quot;")


def translate_caption(caption, lang):
    if lang == "fr":
        return caption
    for fr, en in PLACES_EN.items():
        caption = caption.replace(fr, en)
    return caption


def head(lang, page, title, desc):
    p = LANGS[lang]["prefix"]
    fr_href = ("" if lang == "fr" else "../") + page
    en_href = ("en/" if lang == "fr" else "") + page
    return f'''<!DOCTYPE html>
<html lang="{lang}">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>{esc(title)}</title>
    <meta name="description" content="{esc(desc)}">
    <meta name="color-scheme" content="dark light">
    <link rel="alternate" hreflang="fr" href="{fr_href}">
    <link rel="alternate" hreflang="en" href="{en_href}">
    <link rel="stylesheet" href="{p}style.css?v={version("style.css")}">
    {HEAD_SCRIPT}
    <script src="{p}script.js?v={version("script.js")}" defer></script>
</head>
<body>
'''


def header(lang, page, current):
    t = TEXT[lang]
    other = ("en/" if lang == "fr" else "../") + page
    other_lang = "en" if lang == "fr" else "fr"
    cur = lambda name: ' aria-current="page"' if current == name else ""
    return f'''    <header class="site-header">
        <a class="site-title" href="index.html">
            <span>Lucie Termignon</span>
            <span class="muted">{t["tagline"]}</span>
        </a>
        <nav class="site-nav" aria-label="{t["nav_label"]}">
            <a href="index.html"{cur("sky")}>{t["sky"]}</a>
            <a href="liste.html"{cur("index")}>{t["index"]}</a>
            <a href="a-propos.html"{cur("about")}>{t["about"]}</a>
            <a class="nav-end" href="{INSTAGRAM}" rel="me">instagram</a>
            <a href="{other}" hreflang="{other_lang}" lang="{other_lang}" aria-label="{t["other_lang_label"]}">{t["other_lang"]}</a>
            <button type="button" class="theme-toggle" hidden aria-label="{t["theme_label"]}" data-dark="{t["dark"]}" data-light="{t["light"]}"></button>
        </nav>
    </header>
'''


def footer(lang):
    t = TEXT[lang]
    return f'''    <footer class="site-footer">
        <span>&copy; 2026 Lucie Termignon — {t["rights"]}</span>
        <span class="footer-links">
            <a class="js-mail" href="a-propos.html" data-m="{MAIL}">{t["email"]}</a>
            <a href="{INSTAGRAM}" rel="me">instagram</a>
        </span>
    </footer>
</body>
</html>
'''


THUMBS = os.path.join("images", "thumbs")  # vignettes de la planche contact (index)
SRGB = "/System/Library/ColorSync/Profiles/sRGB Profile.icc"
THUMB_PX = 180  # plus grand côté des vignettes ; après un changement, effacez images/thumbs/


def jpeg_size(path):
    """Largeur et hauteur d'un JPEG, lues dans son en-tête (sans bibliothèque)."""
    with open(path, "rb") as f:
        f.read(2)
        while True:
            _, kind, length = struct.unpack(">BBH", f.read(4))
            if kind in (0xC0, 0xC1, 0xC2):
                h, w = struct.unpack(">xHH", f.read(5))
                return w, h
            f.seek(length - 2, 1)


def thumb(src):
    """Chemin (depuis la racine) et taille de la vignette d'une photo.
    La vignette est créée avec sips (macOS) si elle manque ou si la photo a changé ;
    sans sips, on retombe sur la photo en taille réelle."""
    full = os.path.join(ROOT, "images", src)
    small = os.path.join(ROOT, THUMBS, src)
    if not os.path.exists(small) or os.path.getmtime(small) < os.path.getmtime(full):
        if not shutil.which("sips"):
            return "images/" + src, jpeg_size(full)
        os.makedirs(os.path.dirname(small), exist_ok=True)
        # conversion en sRGB : remplace les profils de scanner (jusqu'à 700 Ko) par un profil léger
        subprocess.run(["sips", "-Z", str(THUMB_PX), "-m", SRGB, "-s", "format", "jpeg", "-s", "formatOptions", "55",
                        full, "--out", small], check=True, capture_output=True)
    return THUMBS + "/" + src, jpeg_size(small)


def prune_thumbs(series):
    """Efface les vignettes des photos retirées du site."""
    keep = {os.path.normpath(os.path.join(ROOT, THUMBS, img["src"])) for s in series for img in s["images"]}
    for folder, _, files in os.walk(os.path.join(ROOT, THUMBS)):
        for name in files:
            path = os.path.normpath(os.path.join(folder, name))
            if path not in keep:
                os.remove(path)


def frame_html(p, img, href, lang):
    src, (w, h) = thumb(img["src"])
    alt = esc(translate_caption(img["caption"], lang))
    return (f'<li><a href="{href}"><img src="{p}{src}" width="{w}" height="{h}" alt="{alt}" '
            f'loading="lazy" decoding="async"></a></li>')


def build_index(lang, series):
    """Index : chaque série sur une planche contact (toutes ses photos en petites vignettes),
    puis les lieux. Une vignette ouvre la photo dans la visionneuse, un lieu son filtre."""
    t = TEXT[lang]
    p = LANGS[lang]["prefix"]
    with open(os.path.join(ROOT, "content", "constellation.json"), encoding="utf-8") as f:
        constellation = json.load(f)

    sheets = []
    for s in series:
        if not s["images"]:
            continue
        txt, slug = s[lang], s["slug"]
        frames = "\n".join("                    " + frame_html(p, img, f"index.html#serie/{slug}/{k}", lang)
                           for k, img in enumerate(s["images"], 1))
        sheets.append(f'''        <section class="sheet" aria-labelledby="se-{slug}">
            <div class="sheet-head">
                <h3 class="sheet-title" id="se-{slug}"><a href="{slug}.html">{esc(txt["title"])}</a></h3>
                <span class="sheet-sub">{esc(txt["subtitle"])} · {count_label(len(s["images"]), t)}</span>
            </div>
            <ul class="sheet-frames">
{frames}
            </ul>
        </section>''')

    def chip(href, label, n):
        return f'<li><a href="index.html#{href}">{esc(label)} <span class="sheet-n">{n}</span></a></li>'

    def chips(items):
        return '<ul class="sheet-chips">\n' + "\n".join("            " + x for x in items) + "\n        </ul>"

    # lieux : les pays d'abord, puis la France lieu par lieu, comme dans la constellation
    places = constellation.get("places", [])
    per_place = {}
    for s in series:
        for img in s["images"]:
            if img.get("place"):
                per_place[img["place"]] = per_place.get(img["place"], 0) + 1
    abroad = []
    for c in constellation.get("countries", []):
        n = sum(per_place.get(pl["id"], 0) for pl in places if pl.get("country") == c["id"])
        if n:
            abroad.append(chip("lieu/" + c["id"], c[lang], n))
    home = [chip("lieu/" + pl["id"], pl[lang], per_place[pl["id"]])
            for pl in places if not pl.get("country") and per_place.get(pl["id"])]

    sheets = "\n".join(sheets)
    return (head(lang, "liste.html", "Index — Lucie Termignon", t["home_desc"])
            + header(lang, "liste.html", "index")
            + f'''    <main class="page sheet-page">
        <h1 class="visually-hidden">Index</h1>
        <p class="sheet-intro">{t["index_intro"]}</p>
        <h2 class="section-label" id="series">{t["series"]}</h2>
{sheets}
        <h2 class="section-label section-label--spaced" id="lieux">{t["sheet_places"]}</h2>
        {chips(abroad)}
        <p class="sheet-chips-label">{t["places_home"]}</p>
        {chips(home)}
    </main>
'''
            + footer(lang))


def build_series(lang, s):
    t = TEXT[lang]
    p = LANGS[lang]["prefix"]
    txt = s[lang]
    page = s["slug"] + ".html"
    figs = []
    for i, img in enumerate(s["images"]):
        alt = f'{txt["title"]}, {t["photo"]} {i + 1}'
        figs.append(f'''        <figure class="slide">
            <img src="{p}images/{img["src"]}" alt="{esc(alt)}" loading="{"eager" if i == 0 else "lazy"}" decoding="async">
            <figcaption>{esc(translate_caption(img["caption"], lang))}</figcaption>
        </figure>''')
    figs = "\n".join(figs)
    desc = t["series_desc"].format(title=txt["title"], subtitle=txt["subtitle"])
    return (head(lang, page, f'{txt["title"]} — Lucie Termignon', desc)
            + header(lang, page, None)
            + f'''    <main class="viewer" aria-label="{esc(txt["title"])}">
{figs}
    </main>
    <div class="bar">
        <h1>{esc(txt["title"])}</h1>
        <span class="bar-format">{esc(s["cameras"])}</span>
        <span class="bar-caption"></span>
        <span class="counter no-js-hide"></span>
        <button type="button" class="toggle-index no-js-hide" data-open="{t["index"]}" data-close="{t["close"]}">{t["index"]}</button>
    </div>
</body>
</html>
''')


def build_about(lang):
    t = TEXT[lang]
    a = ABOUT[lang]
    rows = "\n".join(f'''            <div class="about-row">
                <dt>{dt}</dt>
                <dd>{dd}</dd>
            </div>''' for dt, dd in a["rows"])
    return (head(lang, "a-propos.html", f'{a["title"]} — Lucie Termignon', t["about_desc"])
            + header(lang, "a-propos.html", "about")
            + f'''    <main class="page about">
        <h1 class="visually-hidden">{a["title"]}</h1>
        <div class="about-text">
            <p>{a["lead"]}</p>
        </div>

        <dl class="about-rows">
{rows}
            <div class="about-row about-row--contact">
                <dt>{a["contact"]}</dt>
                <dd>{a["contact_text"]}<br>
                    <a class="js-mail" href="#" data-m="{MAIL}">{a["mail_link"]}</a><br>
                    <a href="{INSTAGRAM}" rel="me">@lucie_tmgn</a> {a["instagram"]}</dd>
            </div>
        </dl>
    </main>
''' + footer(lang))


CAMERA_KEYS = [("Nikon", "nikon"), ("Leica", "leica"), ("Lomo", "lomo"), ("Yashica", "yashica"), ("Olympus", "olympus")]


def camera_of(caption, series_cameras):
    for name, key in CAMERA_KEYS:
        if name in caption:
            return key
    for name, key in CAMERA_KEYS:  # pas d'appareil dans la légende : celui de la série
        if series_cameras.startswith(name):
            return key
    return "nikon"


def count_label(n, t):
    return f'{n:02d} {t["image"] if n == 1 else t["images"]}'


LEGEND_SVG = {
    "nikon": '<circle r="5.5"/>',
    "leica": '<path d="M-5.5 -5.5L5.5 5.5M5.5 -5.5L-5.5 5.5"/>',
    "lomo": '<circle r="5.5"/><circle r="1.6" class="fill"/>',
    "yashica": '<circle r="5.5"/><path d="M-3.9 -3.9L3.9 3.9M3.9 -3.9L-3.9 3.9"/>',
    "olympus": '<rect x="-4.6" y="-4.6" width="9.2" height="9.2"/>',
    "couleur": '<circle r="5.5" style="--h:30" class="hue"/>',
}


def series_html(t, items):
    """Liste des séries de la constellation : en choisir une trace ses photos sur la carte."""
    rows = "\n".join(f'''            <li><a href="#serie/{s["id"]}">{esc(s["title"])} <span class="toc-n">{s["n"]}</span></a></li>'''
                     for s in items)
    return f'''    <div class="sky-legend sky-series" id="sky-series" role="dialog" aria-label="{t["series"]}" hidden>
        <p class="sky-legend-title">{t["series_hint"]}</p>
        <ul>
{rows}
        </ul>
    </div>
'''


def places_html(t, places):
    """Panneau « Lieu » : chaque lieu allume ses photos, à travers les thèmes.
    Les pays d'abord, puis la France, détaillée lieu par lieu sous son intitulé."""
    rows = []
    for abroad, label in ((True, None), (False, t["places_home"])):
        items = [pl for pl in places if pl["n"] and pl["abroad"] == abroad]
        if items:
            if label:
                rows.append(f'''            <li class="sky-legend-group">{label}</li>''')
            rows += [f'''            <li><a href="#lieu/{pl["id"]}">{esc(pl["title"])} <span class="toc-n">{pl["n"]}</span></a></li>'''
                     for pl in items]
    rows = "\n".join(rows)
    return f'''    <div class="sky-legend sky-places" id="sky-places" role="dialog" aria-label="{t["places_title"]}" hidden>
        <p class="sky-legend-title">{t["places_title"]}</p>
        <ul>
{rows}
        </ul>
    </div>
'''


def legend_html(t, counts):
    """Panneau « Appareil » : chaque appareil (et les photos en couleur) s'allume sur la carte."""
    items = "\n".join(f'''            <li><a href="#appareil/{k}"><svg class="legend-sym" viewBox="-8 -8 16 16" width="16" height="16" aria-hidden="true">{LEGEND_SVG[k]}</svg>{esc(label)} <span class="toc-n">{counts.get(k, 0)}</span></a></li>'''
                      for k, label in t["legend_items"] if counts.get(k))
    return f'''    <div class="sky-legend" id="sky-legend" role="dialog" aria-label="{t["legend_title"]}" hidden>
        <p class="sky-legend-title">{t["legend_title"]}</p>
        <ul>
{items}
        </ul>
    </div>
'''


def build_sky(lang, series):
    """Page d'accueil : la constellation à plusieurs niveaux (thèmes > branches > photos)."""
    t = TEXT[lang]
    p = LANGS[lang]["prefix"]
    with open(os.path.join(ROOT, "content", "constellation.json"), encoding="utf-8") as f:
        constellation = json.load(f)
    tree = constellation["themes"]
    # onglet « lieu » : les autres pays d'abord (dans l'ordre de la liste countries),
    # puis les lieux en France un par un
    all_places = constellation.get("places", [])
    filter_of = {pl["id"]: pl.get("country") or pl["id"] for pl in all_places}  # lieu -> filtre
    place_filters = [{"id": c["id"], "title": c[lang], "abroad": True}
                     for c in constellation.get("countries", []) if c["id"] in filter_of.values()]
    place_filters += [{"id": pl["id"], "title": pl[lang], "abroad": False} for pl in all_places if not pl.get("country")]
    filter_ids = [x["id"] for x in place_filters]
    place_group = {k: filter_ids.index(v) for k, v in filter_of.items()}
    index = {}  # "theme/branche" -> (indice du thème, indice de la branche ou -1)
    themes = []
    for i, th in enumerate(tree):
        index[th["id"]] = (i, -1)
        for k, br in enumerate(th["branches"]):
            index[th["id"] + "/" + br["id"]] = (i, k)
        themes.append({"id": th["id"], "title": th[lang], "count": 0,
                       "branches": [{"id": br["id"], "title": br[lang], "count": 0} for br in th["branches"]]})
    photos = []
    sky_series = []
    for s in series:
        if s["images"]:
            sky_series.append({"id": s["slug"], "title": s[lang]["title"], "href": s["slug"] + ".html",
                               "n": len(s["images"]), "count": count_label(len(s["images"]), t)})
        for k, img in enumerate(s["images"]):
            ti, bi = index[img["branch"]]  # une branche inconnue fait échouer la génération
            lt, lb = index[img["link"]] if img.get("link") else (-1, -1)
            themes[ti]["count"] += 1
            if bi >= 0:
                themes[ti]["branches"][bi]["count"] += 1
            photos.append({"t": ti, "b": bi, "lt": lt, "lb": lb, "n": k + 1, "s": len(sky_series) - 1,
                           "pl": place_group.get(img.get("place"), -1),
                           "series": s[lang]["title"], "href": s["slug"] + ".html#" + str(k + 1),
                           "src": p + "images/" + img["src"],
                           "cap": translate_caption(img["caption"], lang),
                           "cam": camera_of(img["caption"], s["cameras"]),
                           "col": img.get("color", -1)})  # teinte dominante, -1 = noir et blanc
    for th in themes:
        th["count"] = count_label(th["count"], t)
        for br in th["branches"]:
            br["count"] = count_label(br["count"], t)
    counts = {}
    for ph in photos:
        counts[ph["cam"]] = counts.get(ph["cam"], 0) + 1
        if ph["col"] >= 0:
            counts["couleur"] = counts.get("couleur", 0) + 1
    cams = [{"id": k, "title": label, "count": count_label(counts[k], t)} for k, label in t["legend_items"] if counts.get(k)]
    places = []
    for i, pl in enumerate(place_filters):
        n = sum(1 for ph in photos if ph["pl"] == i)
        places.append({"id": pl["id"], "title": pl["title"], "abroad": pl["abroad"], "n": n, "count": count_label(n, t)})
    data = {"home": t["sky_title"], "themes": themes, "photos": photos, "series": sky_series, "series_label": t["series"],
            "cams": cams, "cams_label": t["legend_title"], "places": places, "places_label": t["places_title"],
            "ui": {"close": t["close"], "series": t["see_series"], "prev": t["prev_photo"], "next": t["next_photo"]}}
    payload = json.dumps(data, ensure_ascii=False).replace("</", "<\\/")
    return (head(lang, "index.html", "Lucie Termignon — " + t["tagline"], t["sky_desc"])
            + header(lang, "index.html", "sky")
            + f'''    <main>
        <h1 class="visually-hidden">{t["sky_title"]}</h1>
        <p class="visually-hidden">{t["sky_help"]}</p>
        <div class="sky" data-level="0">
            <svg role="group" aria-label="{esc(t["sky_label"])}"></svg>
            <noscript><p class="sky-noscript">{t["sky_noscript"]} <a href="liste.html">{t["index"]}</a>.</p></noscript>
        </div>
    </main>
    <script type="application/json" id="sky-data">{payload}</script>
    <div class="preview" aria-hidden="true"><img src="" alt=""></div>
{series_html(t, sky_series)}{places_html(t, places)}{legend_html(t, counts)}    <div class="bar">
        <nav class="sky-crumbs" aria-label="{t["sky_crumbs"]}"></nav>
        <span class="sky-info" aria-live="polite"></span>
        <span class="sky-explore no-js-hide" aria-hidden="true">{t["explore"]}</span>
        <button type="button" class="sky-toggle sky-series-toggle no-js-hide" aria-expanded="false" aria-controls="sky-series">{t["series_btn"]}</button>
        <button type="button" class="sky-toggle sky-places-toggle no-js-hide" aria-expanded="false" aria-controls="sky-places">{t["places_btn"]}</button>
        <button type="button" class="sky-toggle sky-legend-toggle no-js-hide" aria-expanded="false" aria-controls="sky-legend">{t["legend"]}</button>
        <span class="sky-total">{len(photos)} {t["images"]}</span>
    </div>
    <div class="sky-hint" role="status" hidden>
        <p>{t["explore_hint"]}</p>
        <button type="button" class="sky-hint-close" aria-label="{t["close_hint"]}">×</button>
    </div>
</body>
</html>
''')


def write(lang, name, content):
    folder = os.path.join(ROOT, LANGS[lang]["dir"])
    os.makedirs(folder, exist_ok=True)
    with open(os.path.join(folder, name), "w", encoding="utf-8") as f:
        f.write(content)


def main():
    with open(os.path.join(ROOT, "content", "series.json"), encoding="utf-8") as f:
        series = json.load(f)
    for s in series:  # "hidden": true retire une photo du site sans effacer sa fiche
        s["images"] = [img for img in s["images"] if not img.get("hidden")]
    prune_thumbs(series)
    for lang in LANGS:
        write(lang, "liste.html", build_index(lang, series))
        write(lang, "a-propos.html", build_about(lang))
        write(lang, "index.html", build_sky(lang, series))  # la constellation est la page d'accueil
        for s in series:
            write(lang, s["slug"] + ".html", build_series(lang, s))
    print(f"{len(series)} séries, {2 * (len(series) + 3)} pages générées.")


if __name__ == "__main__":
    main()
