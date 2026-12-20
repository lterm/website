/* Lucie Termignon — interactions légères, le site reste lisible sans JavaScript. */

/* ---------- Index : aperçu de l'image au survol d'une série ---------- */
(function () {
    var preview = document.querySelector(".preview");
    if (!preview) return;

    var img = preview.querySelector("img");

    document.querySelectorAll("[data-preview]").forEach(function (link) {
        link.addEventListener("mouseenter", function () {
            img.src = link.getAttribute("data-preview");
            preview.classList.add("is-visible");
        });
        link.addEventListener("mouseleave", function () {
            preview.classList.remove("is-visible");
        });
    });

    document.addEventListener("mousemove", function (e) {
        var w = preview.offsetWidth;
        var h = preview.offsetHeight;
        var x = Math.min(e.clientX + 24, window.innerWidth - w - 16);
        var y = Math.min(Math.max(e.clientY - h / 2, 16), window.innerHeight - h - 16);
        preview.style.transform = "translate(" + x + "px," + y + "px)";
    });
})();

/* ---------- Série : une image à la fois, clic / flèches / index ---------- */
(function () {
    var viewer = document.querySelector(".viewer");
    if (!viewer) return;

    var slides = Array.prototype.slice.call(viewer.querySelectorAll(".slide"));
    var counter = document.querySelector(".counter");
    var caption = document.querySelector(".bar-caption");
    var toggle = document.querySelector(".toggle-index");
    var current = 0;

    if (!slides.length) {
        if (toggle) toggle.remove();
        if (counter) counter.remove();
        return;
    }

    function pad(n) {
        return n < 10 ? "0" + n : String(n);
    }

    function show(i, updateHash) {
        current = (i + slides.length) % slides.length;
        slides.forEach(function (s, k) {
            s.classList.toggle("is-active", k === current);
        });
        var cap = slides[current].querySelector("figcaption");
        if (counter) counter.textContent = pad(current + 1) + " / " + pad(slides.length);
        if (caption) caption.textContent = cap ? cap.textContent : "";
        if (updateHash !== false) history.replaceState(null, "", "#" + (current + 1));

        // précharge l'image suivante
        var next = slides[(current + 1) % slides.length].querySelector("img");
        if (next && next.loading === "lazy") next.loading = "eager";
    }

    function setIndex(on) {
        viewer.classList.toggle("is-index", on);
        if (toggle) toggle.textContent = toggle.getAttribute(on ? "data-close" : "data-open");
        window.scrollTo(0, 0);
    }

    viewer.addEventListener("click", function (e) {
        if (viewer.classList.contains("is-index")) {
            var slide = e.target.closest(".slide");
            if (!slide) return;
            setIndex(false);
            show(slides.indexOf(slide));
            return;
        }
        var half = e.clientX < window.innerWidth / 2;
        show(current + (half ? -1 : 1));
    });

    viewer.addEventListener("mousemove", function (e) {
        viewer.classList.toggle("cursor-prev", e.clientX < window.innerWidth / 2);
    });

    document.addEventListener("keydown", function (e) {
        if (e.key === "ArrowRight") show(current + 1);
        else if (e.key === "ArrowLeft") show(current - 1);
        else if (e.key === "Escape") setIndex(false);
    });

    if (toggle) {
        toggle.addEventListener("click", function () {
            setIndex(!viewer.classList.contains("is-index"));
        });
    }

    var start = parseInt(location.hash.slice(1), 10);
    show(start > 0 && start <= slides.length ? start - 1 : 0, false);
})();

/* ---------- E-mail : l'adresse n'apparaît jamais en clair dans le code ---------- */
document.addEventListener("click", function (e) {
    var link = e.target.closest(".js-mail");
    if (!link) return;
    e.preventDefault();
    window.location.href = "mailto:" + link.getAttribute("data-m").split("").reverse().join("");
});

/* ---------- Thème : sombre par défaut, clair si le visiteur le choisit ---------- */
(function () {
    var button = document.querySelector(".theme-toggle");
    if (!button) return;
    var root = document.documentElement;

    function current() {
        return root.getAttribute("data-theme") || "dark";
    }

    function render() {
        // le bouton affiche le thème vers lequel on bascule
        button.textContent = button.getAttribute(current() === "dark" ? "data-light" : "data-dark");
    }

    button.hidden = false;
    render();

    button.addEventListener("click", function () {
        var next = current() === "dark" ? "light" : "dark";
        root.setAttribute("data-theme", next);
        try { localStorage.setItem("theme", next); } catch (e) {}
        render();
    });

})();

/* ---------- Constellation à plusieurs niveaux ----------
   Niveau 0 : les thèmes. Niveau 1 (#theme) : ses branches. Niveau 2 (#theme/branche) : ses photos.
   Les étoiles gardent leur taille à l'écran : seul l'espace entre elles s'agrandit quand on zoome. */
(function () {
    var sky = document.querySelector(".sky");
    if (!sky) return;

    var data = JSON.parse(document.getElementById("sky-data").textContent);
    var svg = sky.querySelector("svg");
    var preview = document.querySelector(".preview");
    var previewImg = preview && preview.querySelector("img");
    var crumbs = document.querySelector(".sky-crumbs"), info = document.querySelector(".sky-info");
    var NS = "http://www.w3.org/2000/svg";
    var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    // centres des thèmes (paysage), dans l'ordre de content/constellation.json
    // [x, y] en paysage. En portrait, les coordonnées sont transposées,
    // sauf si l'entrée donne une 3e et 4e valeur : la position [x, y] en portrait.
    // Ville, Personnes, Mer, Essais, Montagne : un arc ouvert (Montagne n'est pas reliée à Ville)
    var CENTERS = [[0.2, 0.3], [0.52, 0.2], [0.8, 0.4], [0.62, 0.76], [0.25, 0.72]];

    var W, H, vb, state = { t: -1, b: -1, p: -1, s: -1, c: -1, l: -1 }, floating = [], themeEls = [], branchEls = [], starEls = [], linkEls = [], rampEls = [], pathEls = [];

    function rng(seed) {
        return function () {
            seed |= 0; seed = seed + 0x6D2B79F5 | 0;
            var t = Math.imul(seed ^ seed >>> 15, 1 | seed);
            t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
            return ((t ^ t >>> 14) >>> 0) / 4294967296;
        };
    }

    function el(name, attrs, parent) {
        var e = document.createElementNS(NS, name);
        for (var k in attrs) e.setAttribute(k, attrs[k]);
        if (parent) parent.appendChild(e);
        return e;
    }

    function symbol(g, cam) { // ○ Nikon, × Leica, ⊙ Lomo, ⊗ Yashica, □ Olympus
        if (cam === "olympus") el("rect", { x: -4.6, y: -4.6, width: 9.2, height: 9.2, "class": "sym" }, g);
        else if (cam !== "leica") el("circle", { r: 5.5, "class": "sym" }, g);
        if (cam === "leica" || cam === "yashica") {
            var d = cam === "leica" ? 5.5 : 3.9;
            el("path", { d: "M" + -d + " " + -d + "L" + d + " " + d + "M" + d + " " + -d + "L" + -d + " " + d, "class": "sym" }, g);
        }
        if (cam === "lomo") el("circle", { r: 1.6, "class": "sym-fill" }, g);
        el("circle", { r: 13, "class": "hit" }, g);
    }

    function anchor(parent, x, y, href, text, size, right, cls) {
        var a = el("a", { href: href, "class": "anchor " + cls }, parent);
        var g = el("g", {}, a); // contenu à taille fixe à l'écran
        el("path", { d: "M-7 0h14M0 -7v14", "class": "cross" }, g);
        var label = el("text", { x: right ? -12 : 12, y: -10, "text-anchor": right ? "end" : "start", "font-size": size, "class": "label" }, g);
        label.textContent = text;
        floating.push({ node: g, x: x, y: y });
        return a;
    }

    // Fond : un semis d'étoiles irrégulier (tailles et éclats variés), fixe pendant le zoom
    var bg = document.createElementNS(NS, "svg");
    bg.setAttribute("class", "sky-bg");
    bg.setAttribute("aria-hidden", "true");
    sky.insertBefore(bg, svg);
    function background() {
        while (bg.firstChild) bg.removeChild(bg.firstChild);
        bg.setAttribute("viewBox", "0 0 " + W + " " + H);
        var r = rng(7), n = Math.round(W * H / 1000);
        for (var i = 0; i < n; i++) {
            var big = r() < 0.08; // quelques étoiles plus brillantes
            el("circle", { cx: (r() * W).toFixed(1), cy: (r() * H).toFixed(1),
                           r: (big ? 1.2 + r() * 0.7 : 0.5 + r() * 0.6).toFixed(2),
                           opacity: (big ? 0.55 + r() * 0.3 : 0.18 + r() * 0.35).toFixed(2) }, bg);
        }
    }

    function layout() {
        animId++;
        W = sky.clientWidth; H = sky.clientHeight;
        background();
        var portrait = H > W, unit = Math.min(W, H);
        while (svg.firstChild) svg.removeChild(svg.firstChild);
        floating = []; themeEls = []; branchEls = []; starEls = []; linkEls = []; rampEls = []; pathEls = [];

        var gLinks = el("g", {}, svg), gRamps = el("g", {}, svg), gPaths = el("g", {}, svg), gStars = el("g", {}, svg), gBranches = el("g", {}, svg), gThemes = el("g", {}, svg);
        var rand = rng(5), placed = [];

        // positions des thèmes et des branches
        data.themes.forEach(function (th, i) {
            var c = CENTERS[i % CENTERS.length];
            var px = c.length > 2 ? c[2] : c[1], py = c.length > 2 ? c[3] : c[0]; // position en portrait
            th.x = (portrait ? px : c[0]) * W; th.y = (portrait ? py : c[1]) * H;
            var n = th.branches.length, start = rand() * Math.PI * 2;
            th.branches.forEach(function (br, k) {
                var a = start + k * Math.PI * 2 / n, r = unit * (0.1 + rand() * 0.03);
                br.x = th.x + Math.cos(a) * r; br.y = th.y + Math.sin(a) * r * 0.85;
                placed.push([br.x, br.y]);
            });
            placed.push([th.x, th.y]);
        });

        // ramifications thème → branches (pas de ligne entre les thèmes : chacun est une constellation à part)
        data.themes.forEach(function (th, i) {
            th.branches.forEach(function (br, k) {
                rampEls.push(el("line", { x1: th.x, y1: th.y, x2: br.x, y2: br.y, "class": "ramp", "data-t": i, "data-b": k }, gRamps));
            });
        });

        // étoiles
        var r = rng(11);
        data.photos.forEach(function (p, idx) {
            var th = data.themes[p.t], c = p.b >= 0 ? th.branches[p.b] : th;
            var spread = p.b >= 0 ? [0.018, 0.045] : [0.03, 0.11], x, y, ok = false;
            for (var tries = 0; tries < 80 && !ok; tries++) {
                var a = r() * Math.PI * 2, dist = unit * (spread[0] + r() * (spread[1] - spread[0]));
                x = c.x + Math.cos(a) * dist; y = c.y + Math.sin(a) * dist;
                ok = x > 10 && x < W - 10 && y > 10 && y < H - 10 &&
                     placed.every(function (q) { return Math.hypot(q[0] - x, q[1] - y) > 13; });
            }
            placed.push([x, y]);
            p.x = x; p.y = y;

            if (p.lt >= 0) { // ramification en pointillé vers une autre branche
                var to = p.lb >= 0 ? data.themes[p.lt].branches[p.lb] : data.themes[p.lt];
                linkEls.push(el("line", { x1: x, y1: y, x2: to.x, y2: to.y, "class": "xlink", "data-t": p.t, "data-lt": p.lt, "data-i": idx }, gLinks));
            }

            var a = el("a", { href: p.href, "class": p.col >= 0 ? "star is-color" : "star", "data-t": p.t, "data-b": p.b,
                              "aria-label": p.series + ", " + p.n + (p.cap ? " — " + p.cap : "") }, gStars);
            var g = el("g", {}, a);
            if (p.col >= 0) a.style.setProperty("--h", p.col); // teinte dominante de la photo
            symbol(g, p.cam);
            floating.push({ node: g, x: x, y: y, star: true });
            starEls.push(a);

            var label = p.series + " — " + (p.n < 10 ? "0" : "") + p.n + (p.cap ? " — " + p.cap : "");
            function on() {
                if (info) info.textContent = label;
                linkEls.forEach(function (l) { l.classList.toggle("is-hot", l.getAttribute("data-i") == idx); });
                if (previewImg) { previewImg.src = p.src; preview.classList.add("is-visible"); }
            }
            function off() {
                if (info) info.textContent = "";
                linkEls.forEach(function (l) { l.classList.remove("is-hot"); });
                if (preview) preview.classList.remove("is-visible");
            }
            a.addEventListener("mouseenter", on); a.addEventListener("focus", on);
            a.addEventListener("mouseleave", off); a.addEventListener("blur", off);
            a.addEventListener("click", function (e) {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button) return; // nouvel onglet : page de la série
                e.preventDefault();
                openPhoto(idx); // un seul clic ou toucher ouvre la photo
            });
        });

        // libellés des branches puis des thèmes
        var big = Math.max(15, Math.min(34, unit / 22)), small = Math.max(13, Math.min(17, unit / 45));
        data.themes.forEach(function (th, i) {
            th.branches.forEach(function (br, k) {
                var a = anchor(gBranches, br.x, br.y, "#" + th.id + "/" + br.id, br.title, small, br.x > th.x, "branch");
                a.setAttribute("data-t", i); a.setAttribute("data-b", k);
                branchEls.push(a);
            });
            var a = anchor(gThemes, th.x, th.y, "#" + th.id, th.title, big, th.x > W * 0.6, "theme");
            a.setAttribute("data-t", i);
            themeEls.push(a);
        });

        // chaque série : un tracé qui relie ses photos dans l'ordre de la série ;
        // chaque lieu et chaque appareil : un tracé de proche en proche (leurs photos n'ont pas d'ordre)
        function trace(key, list) {
            var pts = list.map(function (p) { return p.x.toFixed(1) + "," + p.y.toFixed(1); });
            var n = el("polyline", { points: pts.join(" "), "class": "spath" }, gPaths);
            n.key = key;
            pathEls.push(n);
        }
        function nearest(list) {
            if (!list.length) return list;
            var rest = list.slice().sort(function (a, b) { return a.x - b.x; }), out = [rest.shift()];
            while (rest.length) {
                var last = out[out.length - 1], k = 0, best = Infinity;
                rest.forEach(function (p, j) { var d = (p.x - last.x) * (p.x - last.x) + (p.y - last.y) * (p.y - last.y); if (d < best) { best = d; k = j; } });
                out.push(rest.splice(k, 1)[0]);
            }
            return out;
        }
        data.series.forEach(function (se, i) {
            trace("s" + i, data.photos.filter(function (p) { return p.s === i; }).sort(function (a, b) { return a.n - b.n; }));
        });
        data.places.forEach(function (pl, i) {
            trace("l" + i, nearest(data.photos.filter(function (p) { return p.pl === i; })));
        });
        data.cams.forEach(function (c, i) {
            trace("c" + i, nearest(data.photos.filter(function (p) { return c.id === "couleur" ? p.col >= 0 : p.cam === c.id; })));
        });

        apply(false);
    }

    // ---------- zoom ----------
    function target() {
        var pts = [];
        if (filtering()) {
            data.photos.forEach(function (p) { if (inFilter(p)) pts.push([p.x, p.y]); });
        } else {
            if (state.t < 0) return [0, 0, W, H];
            var th = data.themes[state.t];
            data.photos.forEach(function (p) {
                if (p.t === state.t && (state.b < 0 || p.b === state.b)) pts.push([p.x, p.y]);
            });
            if (state.b < 0) { pts.push([th.x, th.y]); th.branches.forEach(function (b) { pts.push([b.x, b.y]); }); }
            else pts.push([th.branches[state.b].x, th.branches[state.b].y]);
        }
        var x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
        pts.forEach(function (q) { x0 = Math.min(x0, q[0]); y0 = Math.min(y0, q[1]); x1 = Math.max(x1, q[0]); y1 = Math.max(y1, q[1]); });
        // Les libellés et les étoiles gardent leur taille à l'écran : la marge qui leur est laissée
        // se compte donc en pixels d'écran, pas en proportion du groupe (sinon, sur téléphone,
        // le zoom reste faible et tout s'entasse au milieu).
        var mx = Math.min(40, W * 0.08), my = Math.min(48, H * 0.08); // les noms s'écrivent vers l'intérieur du groupe
        var z = Math.min((W - 2 * mx) / Math.max(x1 - x0, 1), (H - 2 * my) / Math.max(y1 - y0, 1), 6);
        z = Math.max(z, 1);
        var w = W / z, h = H / z, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
        return [cx - w / 2, cy - h / 2, w, h];
    }

    function draw(box) {
        vb = box;
        svg.setAttribute("viewBox", box.join(" "));
        var k = box[2] / W; // 1 / facteur de zoom
        var ks = k * (state.b >= 0 ? 1.4 : 1); // étoiles un peu plus grandes au niveau le plus proche
        floating.forEach(function (f) {
            f.node.setAttribute("transform", "translate(" + f.x + " " + f.y + ") scale(" + (f.star ? ks : k) + ")");
        });
    }

    var animId = 0; // une nouvelle animation (ou mise en page) interrompt la précédente
    function animate(to) {
        var from = vb || [0, 0, W, H], id = ++animId;
        if (reduced) return draw(to);
        var t0 = performance.now(), dur = 520;
        (function step(now) {
            if (id !== animId) return;
            var u = Math.min(1, (now - t0) / dur), e = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
            draw(from.map(function (v, i) { return v + (to[i] - v) * e; }));
            if (u < 1) requestAnimationFrame(step);
        })(t0);
    }

    function apply(anim) {
        var t = state.t, b = state.b, s = state.s;
        sky.setAttribute("data-level", filtering() ? "serie" : t < 0 ? 0 : b < 0 ? 1 : 2);
        var on = s >= 0 ? "s" + s : state.l >= 0 ? "l" + state.l : state.c >= 0 ? "c" + state.c : "";
        pathEls.forEach(function (n) { n.classList.toggle("is-on", n.key === on); });
        if (filtering()) return applySerie(anim);
        function dim(n, keep) { n.classList.toggle("is-dim", !keep); }
        themeEls.forEach(function (n, i) { dim(n, t < 0 || i === t); });
        branchEls.forEach(function (n) {
            var on = t >= 0 && +n.getAttribute("data-t") === t;
            n.classList.toggle("is-hidden", !on);
            n.setAttribute("tabindex", on ? "0" : "-1");
            n.setAttribute("aria-hidden", on ? "false" : "true");
            dim(n, !on || b < 0 || +n.getAttribute("data-b") === b);
        });
        rampEls.forEach(function (n) { dim(n, t < 0 || +n.getAttribute("data-t") === t); });
        starEls.forEach(function (n) {
            dim(n, t < 0 || (+n.getAttribute("data-t") === t && (b < 0 || +n.getAttribute("data-b") === b)));
        });
        linkEls.forEach(function (n) {
            n.classList.toggle("is-on", t >= 0 && (+n.getAttribute("data-t") === t || +n.getAttribute("data-lt") === t));
        });

        if (crumbs) {
            crumbs.innerHTML = "";
            var parts = [[data.home, "#"]];
            if (t >= 0) parts.push([data.themes[t].title, "#" + data.themes[t].id]);
            if (b >= 0) parts.push([data.themes[t].branches[b].title, "#" + data.themes[t].id + "/" + data.themes[t].branches[b].id]);
            parts.forEach(function (p, i) {
                if (i) crumbs.appendChild(document.createTextNode(" › "));
                var a = document.createElement("a"); a.href = p[1]; a.textContent = p[0];
                if (i === parts.length - 1) a.setAttribute("aria-current", "location");
                crumbs.appendChild(a);
            });
        }
        if (info) info.textContent = t < 0 ? "" : (b < 0 ? data.themes[t].count : data.themes[t].branches[b].count);
        anim ? animate(target()) : draw(target());
    }

    // Série ou appareil choisi : ses photos (et, pour une série, son tracé) ressortent, le reste s'estompe
    function filtering() { return state.s >= 0 || state.c >= 0 || state.l >= 0; }

    function inFilter(p) {
        if (state.s >= 0) return p.s === state.s;
        if (state.l >= 0) return p.pl === state.l;
        if (state.c < 0) return false;
        var id = data.cams[state.c].id;
        return id === "couleur" ? p.col >= 0 : p.cam === id;
    }

    function applySerie(anim) {
        var se = state.s >= 0 ? data.series[state.s] : state.l >= 0 ? data.places[state.l] : data.cams[state.c];
        var label = state.s >= 0 ? data.series_label : state.l >= 0 ? data.places_label : data.cams_label, href = "#" + here();
        themeEls.forEach(function (n) { n.classList.add("is-dim"); });
        branchEls.forEach(function (n) {
            n.classList.add("is-hidden"); n.setAttribute("tabindex", "-1"); n.setAttribute("aria-hidden", "true");
        });
        rampEls.forEach(function (n) { n.classList.add("is-dim"); });
        starEls.forEach(function (n, i) { n.classList.toggle("is-dim", !inFilter(data.photos[i])); });
        linkEls.forEach(function (n) { n.classList.remove("is-on"); });
        if (crumbs) {
            crumbs.innerHTML = "";
            var home = document.createElement("a"); home.href = "#"; home.textContent = data.home;
            var cur = document.createElement("a"); cur.href = href; cur.textContent = label + " : " + se.title;
            cur.setAttribute("aria-current", "location");
            crumbs.appendChild(home); crumbs.appendChild(document.createTextNode(" › ")); crumbs.appendChild(cur);
        }
        if (info) info.textContent = se.count;
        anim ? animate(target()) : draw(target());
    }

    // Adresses : #theme, #theme/branche, #serie/nom, et …/n pour la n-ième photo de ce groupe
    function fromHash() {
        var parts = decodeURIComponent(location.hash.slice(1)).split("/"), t = -1, b = -1, p = -1, s = -1, c = -1, l = -1;
        if (parts.length > 1 && /^\d+$/.test(parts[parts.length - 1])) p = +parts.pop() - 1;
        if (parts[0] === "serie") {
            data.series.forEach(function (se, i) { if (se.id === parts[1]) s = i; });
        } else if (parts[0] === "lieu") {
            data.places.forEach(function (pl, i) { if (pl.id === parts[1]) l = i; });
        } else if (parts[0] === "appareil") {
            data.cams.forEach(function (ca, i) { if (ca.id === parts[1]) c = i; });
        } else {
            data.themes.forEach(function (th, i) { if (th.id === parts[0]) t = i; });
            if (t >= 0 && parts[1]) data.themes[t].branches.forEach(function (br, k) { if (br.id === parts[1]) b = k; });
        }
        state = { t: t, b: b, p: -1, s: s, c: c, l: l };
        if ((t >= 0 || filtering()) && p < current().length) state.p = p;
    }

    function group(t, b) { // indices des photos d'un thème ou d'une branche, dans l'ordre
        var list = [];
        data.photos.forEach(function (q, i) { if (q.t === t && (b < 0 || q.b === b)) list.push(i); });
        return list;
    }

    function current() { // photos du groupe en cours : série (dans son ordre), appareil, branche ou thème
        if (!filtering()) return group(state.t, state.b);
        var list = [];
        data.photos.forEach(function (q, i) { if (inFilter(q)) list.push(i); });
        if (state.s >= 0) list.sort(function (a, b) { return data.photos[a].n - data.photos[b].n; });
        return list;
    }

    function base(t, b) {
        return data.themes[t].id + (b >= 0 ? "/" + data.themes[t].branches[b].id : "");
    }

    function here() {
        if (state.s >= 0) return "serie/" + data.series[state.s].id;
        if (state.c >= 0) return "appareil/" + data.cams[state.c].id;
        if (state.l >= 0) return "lieu/" + data.places[state.l].id;
        return base(state.t, state.b);
    }

    function up() {
        if (state.p >= 0) { location.hash = here(); return; } // ferme la photo
        if (filtering()) { location.hash = ""; return; }
        if (state.t < 0) return;
        location.hash = state.b >= 0 ? data.themes[state.t].id : "";
    }

    // ---------- photo ouverte par-dessus la carte ----------
    var ui = data.ui, lastFocus = null, openedAt = 0;
    var box = document.createElement("div");
    box.className = "sky-photo";
    box.hidden = true;
    box.setAttribute("role", "dialog");
    box.setAttribute("aria-modal", "true");
    box.innerHTML = '<figure class="sky-photo-fig"><img alt=""></figure>' +
        '<div class="bar sky-photo-bar"><a class="sky-photo-series"></a><span class="bar-caption sky-photo-cap"></span>' +
        '<button type="button" class="sky-photo-prev">←</button><span class="counter sky-photo-count"></span>' +
        '<button type="button" class="sky-photo-next">→</button><button type="button" class="sky-photo-close"></button></div>';
    document.body.appendChild(box);
    var fig = box.querySelector("figure"), photo = box.querySelector("img");
    var seriesLink = box.querySelector(".sky-photo-series"), cap = box.querySelector(".sky-photo-cap");
    var count = box.querySelector(".sky-photo-count"), closeBtn = box.querySelector(".sky-photo-close");
    box.querySelector(".sky-photo-prev").setAttribute("aria-label", ui.prev);
    box.querySelector(".sky-photo-next").setAttribute("aria-label", ui.next);
    closeBtn.textContent = ui.close;
    function pad(n) { return (n < 10 ? "0" : "") + n; }

    function openPhoto(idx) {
        var p = data.photos[idx], t = state.t, b = state.b;
        lastFocus = document.activeElement;
        if (filtering() && inFilter(p)) { // dans une série ou un appareil : on le parcourt
            location.hash = here() + "/" + (current().indexOf(idx) + 1);
            return;
        }
        // reste dans le thème ou la branche en cours si la photo en fait partie, sinon prend son thème
        if (t !== p.t || (b >= 0 && b !== p.b)) { t = p.t; b = -1; }
        lastFocus = document.activeElement;
        location.hash = base(t, b) + "/" + (group(t, b).indexOf(idx) + 1);
    }

    function step(d) {
        var n = current().length;
        location.hash = here() + "/" + ((state.p + d + n) % n + 1);
    }

    function showPhoto() {
        if (state.p < 0) {
            if (!box.hidden) {
                box.hidden = true;
                if (lastFocus && document.contains(lastFocus)) lastFocus.focus();
            }
            return;
        }
        var list = current(), p = data.photos[list[state.p]];
        photo.src = p.src;
        photo.alt = p.series + ", " + p.n + (p.cap ? " — " + p.cap : "");
        box.setAttribute("aria-label", photo.alt);
        seriesLink.href = p.href;
        seriesLink.textContent = ui.series + " " + p.series;
        cap.textContent = p.cap || "";
        count.textContent = pad(state.p + 1) + " / " + pad(list.length);
        var next = data.photos[list[(state.p + 1) % list.length]];
        if (next) new Image().src = next.src; // précharge la suivante
        if (box.hidden) { box.hidden = false; openedAt = Date.now(); closeBtn.focus(); }
        if (preview) preview.classList.remove("is-visible");
    }

    fig.addEventListener("click", function (e) {
        if (Date.now() - openedAt < 450) return; // le 2e clic d'un double clic ne fait pas défiler
        var r = fig.getBoundingClientRect();
        step(e.clientX < r.left + r.width / 2 ? -1 : 1);
    });
    fig.addEventListener("mousemove", function (e) {
        var r = fig.getBoundingClientRect();
        fig.classList.toggle("cursor-prev", e.clientX < r.left + r.width / 2);
    });
    box.querySelector(".sky-photo-prev").addEventListener("click", function () { step(-1); });
    box.querySelector(".sky-photo-next").addEventListener("click", function () { step(1); });
    closeBtn.addEventListener("click", up);

    window.addEventListener("hashchange", function () { fromHash(); apply(true); showPhoto(); });
    svg.addEventListener("click", function (e) { if (!e.target.closest("a")) up(); });
    // Panneaux de la barre (séries, légende) : un seul ouvert, fermés par Échap ou un clic à côté
    var panels = [[".sky-series-toggle", "sky-series"], [".sky-places-toggle", "sky-places"], [".sky-legend-toggle", "sky-legend"]].map(function (q) {
        return { btn: document.querySelector(q[0]), box: document.getElementById(q[1]) };
    }).filter(function (p) { return p.btn && p.box; });
    function setPanel(which) {
        panels.forEach(function (p) {
            var open = p === which;
            p.box.hidden = !open;
            p.btn.setAttribute("aria-expanded", open ? "true" : "false");
        });
    }
    // Bulle d'aide : à la première visite, elle montre les boutons séries / lieu / appareil.
    // Elle disparaît dès qu'on en ouvre un ou qu'on la ferme, et ne revient pas ensuite.
    var hint = document.querySelector(".sky-hint"), HINT_KEY = "sky-hint-vu";
    function hintSeen() { try { return localStorage.getItem(HINT_KEY) === "1"; } catch (e) { return false; } }
    function placeHint() {
        if (!hint || hint.hidden || !panels.length) return;
        var first = panels[0].btn.getBoundingClientRect(), last = panels[panels.length - 1].btn.getBoundingClientRect();
        var right = Math.max(12, window.innerWidth - last.right);
        hint.style.right = right + "px";
        hint.style.setProperty("--arrow", Math.max(16, (last.right - first.left) / 2) + "px");
    }
    function dismissHint() {
        if (!hint || hint.hidden) return;
        hint.hidden = true;
        try { localStorage.setItem(HINT_KEY, "1"); } catch (e) { /* stockage indisponible : la bulle reviendra */ }
    }
    if (hint && panels.length && !hintSeen()) {
        setTimeout(function () {
            if (state.p >= 0 || panels.some(function (p) { return !p.box.hidden; })) return;
            hint.hidden = false;
            placeHint();
            setTimeout(function () { hint.hidden = true; }, 12000); // sans interaction : elle s'efface, et reviendra
        }, 1500);
        hint.querySelector(".sky-hint-close").addEventListener("click", dismissHint);
        window.addEventListener("resize", placeHint);
    }

    panels.forEach(function (p) {
        p.btn.addEventListener("click", function () { dismissHint(); setPanel(p.box.hidden ? p : null); });
        p.box.addEventListener("click", function (e) { if (e.target.closest("a")) setPanel(null); });
    });
    document.addEventListener("click", function (e) {
        panels.forEach(function (p) {
            if (!p.box.hidden && !p.box.contains(e.target) && e.target !== p.btn) setPanel(null);
        });
    }, true);

    document.addEventListener("keydown", function (e) {
        if (state.p >= 0 && (e.key === "ArrowLeft" || e.key === "ArrowRight")) { step(e.key === "ArrowLeft" ? -1 : 1); return; }
        if (e.key !== "Escape") return;
        var open = panels.filter(function (p) { return !p.box.hidden; })[0];
        if (open) { setPanel(null); open.btn.focus(); return; }
        up();
    });

    sky.addEventListener("mousemove", function (e) {
        if (preview) {
            var w = preview.offsetWidth, ph = preview.offsetHeight;
            var x = e.clientX + 24 + w > window.innerWidth - 16 ? e.clientX - w - 24 : e.clientX + 24;
            var y = Math.min(Math.max(e.clientY - ph / 2, 16), window.innerHeight - ph - 16);
            preview.style.transform = "translate(" + x + "px," + y + "px)";
        }
    });

    fromHash();
    layout();
    showPhoto();
    var timer;
    window.addEventListener("resize", function () { clearTimeout(timer); timer = setTimeout(layout, 150); });
})();
