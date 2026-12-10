/* Shared behaviour for every page: footer year, email links, credit box,
   photo carousel and the Formspree contact form. */
(function () {

  /* Light and dark switch. With no saved choice the site follows the
     device setting, including when it changes while the page is open. */
  (function () {
    var root = document.documentElement;
    var media = window.matchMedia ? matchMedia("(prefers-color-scheme: dark)") : null;
    function saved() { try { return localStorage.getItem("theme"); } catch (e) { return null; } }
    function label() {
      var dark = root.getAttribute("data-theme") === "dark";
      document.querySelectorAll("[data-theme-toggle]").forEach(function (b) {
        b.setAttribute("aria-label", dark ? "Switch to light mode" : "Switch to dark mode");
        b.setAttribute("title", dark ? "Light mode" : "Dark mode");
      });
    }
    function set(t, keep) {
      root.setAttribute("data-theme", t);
      if (keep) { try { localStorage.setItem("theme", t); } catch (e) {} }
      label();
      document.dispatchEvent(new CustomEvent("themechange", { detail: t }));
    }
    document.querySelectorAll("[data-theme-toggle]").forEach(function (b) {
      b.addEventListener("click", function () {
        set(root.getAttribute("data-theme") === "dark" ? "light" : "dark", true);
      });
    });
    if (media && media.addEventListener) {
      media.addEventListener("change", function (e) {
        var s = saved();
        if (s !== "light" && s !== "dark") set(e.matches ? "dark" : "light", false);
      });
    }
    label();
  })();
  // The current menu item is marked when the page is built (src/layouts/Base.astro).
  document.querySelectorAll("[data-year]").forEach(function (el) {
    el.textContent = new Date().getFullYear();
  });

  /* Email: kept out of the HTML so address-harvesting bots that read the
     page source do not find it. Links fall back to the contact page. */
  var mail = ["moc.liamg", "idolitewlibaes"].map(function (p) {
    return p.split("").reverse().join("");
  }).reverse().join("@");
  document.querySelectorAll("[data-mail]").forEach(function (a) {
    a.href = "mailto:" + mail;
    if (a.getAttribute("data-mail") === "text") a.textContent = mail;
  });

  /* "Credit this work" box on map and model pages, built from the page's
     citation_* meta tags so the wording is the same everywhere. */
  var ct = document.querySelector('meta[name="citation_title"]');
  var foot = document.querySelector("main footer");
  if (ct && foot) {
    var kind = (document.querySelector('meta[name="dc.type"]') || {}).content || "Map";
    var year = (document.querySelector('meta[name="citation_publication_date"]') || {}).content || "2026";
    var url = "https://seabilwe.com" + location.pathname;
    var cite = "Tilodi, S.P.L. (" + year + "). " + ct.content + " [" + kind + "]. " + url;
    var box = document.createElement("section");
    box.className = "cite";
    box.setAttribute("aria-labelledby", "cite-h");
    var soft = kind === "Software";
    box.innerHTML =
      '<h2 id="cite-h">Credit this work</h2>' +
      (soft
        ? "<p>The code is open source: keep its licence and copyright notice when you use or adapt it, and cite it in reports, papers and presentations:</p>"
        : "<p>You are welcome to share and reference this " + kind.toLowerCase() +
          " for non-commercial use, with credit. Please use this citation and link back to this page:</p>") +
      '<p class="cite-text"></p>' +
      '<p class="cite-actions"><button type="button" class="btn btn-line cite-copy">Copy citation</button> ' +
      '<a href="/usage/">Usage and licence</a></p>' +
      (soft ? "" : "<p class=\"cite-note\">Republishing the maps, commercial use, or adapting the work for a client needs my permission first. " +
      '<a href="/contact/">Ask here</a>.</p>');
    box.querySelector(".cite-text").textContent = cite;
    foot.parentNode.insertBefore(box, foot);
    box.querySelector(".cite-copy").addEventListener("click", function (e) {
      var b = e.currentTarget, done = function () { b.textContent = "Copied"; setTimeout(function () { b.textContent = "Copy citation"; }, 2000); };
      if (navigator.clipboard) navigator.clipboard.writeText(cite).then(done, function () {});
      else { var r = document.createRange(); r.selectNodeContents(box.querySelector(".cite-text")); getSelection().removeAllRanges(); getSelection().addRange(r); }
    });
  }

  /* Carousel: native scroll-snap (swipe on phones), buttons and arrow keys */
  var still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  document.querySelectorAll("[data-carousel]").forEach(function (c) {
    var track = c.querySelector(".carousel-track"), slides = [].slice.call(track.children),
        cap = c.querySelector(".carousel-cap"), count = c.querySelector(".carousel-count"), i = 0, raf;
    function show() {
      i = Math.max(0, Math.min(slides.length - 1, Math.round(track.scrollLeft / track.clientWidth)));
      cap.textContent = slides[i].getAttribute("data-cap");
      count.textContent = (i + 1) + " / " + slides.length;
      slides.forEach(function (s, k) { s.setAttribute("aria-hidden", k === i ? "false" : "true"); });
    }
    function go(k) {
      k = (k + slides.length) % slides.length;
      track.scrollTo({ left: k * track.clientWidth, behavior: still ? "auto" : "smooth" });
    }
    c.querySelector("[data-prev]").addEventListener("click", function () { go(i - 1); });
    c.querySelector("[data-next]").addEventListener("click", function () { go(i + 1); });
    track.addEventListener("keydown", function (e) {
      if (e.key === "ArrowLeft") { e.preventDefault(); go(i - 1); }
      if (e.key === "ArrowRight") { e.preventDefault(); go(i + 1); }
    });
    track.addEventListener("scroll", function () { cancelAnimationFrame(raf); raf = requestAnimationFrame(show); });
    window.addEventListener("resize", function () { track.scrollLeft = i * track.clientWidth; });
    show();
  });

  /* Flowing contour field behind the hero and every page header.
     Drawn from script so the markup stays clean; purely decorative. */
  (function () {
    var hosts = document.querySelectorAll(".hero,.page-head");
    if (!hosts.length) return;
    var W = 1200, H = 620, d, x, y, i, paths = [];
    for (i = 0; i < 13; i++) {
      var base = -30 + i * 56, amp = 15 + 10 * Math.sin(i * 0.8) + (i % 3) * 5,
          per = 320 + (i % 4) * 90, ph = i * 0.62;
      d = "";
      for (x = -80; x <= W + 80; x += 20) {
        y = base + amp * Math.sin(x / per * Math.PI * 2 + ph) + 9 * Math.sin(x / (per * 2.4) + ph * 1.7);
        d += (d ? "L" : "M") + x + " " + y.toFixed(1);
      }
      paths.push('<path d="' + d + '" style="animation-delay:-' + (i * 1.6).toFixed(1) +
        's;animation-duration:' + (26 + (i % 5) * 4) + 's"/>');
    }
    var svg = '<svg viewBox="0 0 ' + W + " " + H + '" preserveAspectRatio="xMidYMid slice">' + paths.join("") + "</svg>";
    hosts.forEach(function (h) {
      var box = document.createElement("div");
      box.className = "flow";
      box.setAttribute("aria-hidden", "true");
      box.innerHTML = svg;
      h.insertBefore(box, h.firstChild);
    });
  })();

  /* Gentle reveal as blocks come into view. Added from script, so without
     JavaScript nothing is ever hidden. */
  if (!still) {
    var marked = [].slice.call(document.querySelectorAll(
      ".skill,.talk,.project,.case,.slogan,.plain li,.timeline li,.post"));
    marked.forEach(function (el, i) {
      el.classList.add("reveal");
      el.style.transitionDelay = (Math.min(i % 6, 5) * 55) + "ms";
    });
    var ticking = false;
    function sweep() {
      ticking = false;
      for (var i = marked.length - 1; i >= 0; i--) {
        var r = marked[i].getBoundingClientRect();
        if (r.top < window.innerHeight - 40 && r.bottom > 0) {
          marked[i].classList.add("in");
          marked.splice(i, 1);
        }
      }
    }
    function queue() { if (!ticking) { ticking = true; requestAnimationFrame(sweep); } }
    addEventListener("scroll", queue, { passive: true });
    addEventListener("resize", queue);
    addEventListener("load", queue);
    queue();
  }

  /* Contact form: sends to Formspree without leaving the page.
     Without JavaScript the form still posts normally. */
  var form = document.querySelector("form[data-formspree]");
  if (form && window.fetch) {
    var status = form.querySelector(".form-status"), btn = form.querySelector("[type=submit]");
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (!form.reportValidity()) return;
      btn.disabled = true; btn.textContent = "Sending…";
      fetch(form.action, { method: "POST", body: new FormData(form), headers: { Accept: "application/json" } })
        .then(function (r) {
          if (!r.ok) throw 0;
          form.reset();
          status.className = "form-status";
          status.textContent = "Thanks, your message is on its way. I’ll reply within a few days.";
        })
        .catch(function () {
          status.className = "form-status is-error";
          status.innerHTML = 'Something went wrong. Please try again, or email <a href="mailto:' + mail + '">' + mail + '</a>.';
        })
        .finally(function () { status.hidden = false; btn.disabled = false; btn.textContent = "Send message"; status.focus(); });
    });
  }

  /* Map legends: each legend over a map gets a "Legend" button that opens and
     closes it. Legends start closed. Pages whose scripts hide a legend
     (hidden attribute) hide its button too. Styles in minimal.css. */
  var ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><rect x="3.5" y="4.5" width="5" height="4" rx="1"/><rect x="3.5" y="10" width="5" height="4" rx="1"/><rect x="3.5" y="15.5" width="5" height="4" rx="1"/><path d="M11.5 6.5h9M11.5 12h9M11.5 17.5h9"/></svg>';
  function legends() {
    document.querySelectorAll(".ue-legend,.pp-legend,.gr-key,.pop-legend").forEach(function (lg) {
      if (lg.getAttribute("data-toggle")) return;
      lg.setAttribute("data-toggle", "1");
      var cs = getComputedStyle(lg);
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "legend-toggle";
      btn.innerHTML = ICON + "<span>Legend</span>";
      // The corner each kind of legend sits in (computed styles report all four sides).
      var corner = lg.classList.contains("ue-legend") ? ["top", "right"]
        : lg.classList.contains("gr-key") ? ["bottom", "left"] : ["top", "left"];
      if (lg.closest(".leaflet-control-container")) btn.className += " leaflet-control";
      ["mousedown", "dblclick", "wheel", "touchstart"].forEach(function (ev) {
        btn.addEventListener(ev, function (e) { e.stopPropagation(); }, { passive: true });
      });
      if (!lg.closest(".leaflet-control-container") && cs.position === "absolute") {
        btn.style.position = "absolute";
        corner.forEach(function (k) { btn.style[k] = cs[k]; });
        btn.style.zIndex = cs.zIndex === "auto" ? 5 : cs.zIndex;
      }
      lg.classList.add("legend-collapsible", corner[0] === "bottom" ? "legend-up" : "legend-down");
      lg.parentNode.insertBefore(btn, lg);
      function set(open) {
        btn.setAttribute("aria-expanded", String(open));
        btn.querySelector("span").textContent = open ? "Hide legend" : "Legend";
        lg.classList.toggle("legend-closed", !open);
      }
      set(false);
      btn.addEventListener("click", function () { set(btn.getAttribute("aria-expanded") !== "true"); });
      function sync() { btn.hidden = lg.hidden; }
      sync();
      if (window.MutationObserver) new MutationObserver(sync).observe(lg, { attributes: true, attributeFilter: ["hidden"] });
    });
  }
  if (document.readyState === "complete") legends();
  else window.addEventListener("load", legends);
  setTimeout(legends, 2500);
})();

/* Lab project pages: send visitors who came from the Map Gallery back there. */
(function () {
  try {
    var ref = document.referrer ? new URL(document.referrer) : null;
    var fromGallery = /[?&]from=gallery\b/.test(location.search) ||
      (ref && ref.origin === location.origin && ref.pathname.indexOf("/gallery") === 0);
    if (!fromGallery) return;
    document.querySelectorAll("a[data-back]").forEach(function (a) {
      a.href = "/gallery/";
      a.textContent = "Back to the Map Gallery";
    });
  } catch (e) { /* keep the default Lab link */ }
})();
