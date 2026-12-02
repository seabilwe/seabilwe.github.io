/* Shared behaviour for every page: current-page nav, footer year,
   photo carousel and the Formspree contact form. */
(function () {
  var page = location.pathname.split("/").pop() || "index.html";
  var here = page;
  // Sub-pages light up their section: models and model collections under Models, map pages under Writing & maps
  if (/^models?-/.test(here)) here = "models.html";
  else if (/^map-/.test(here) || here === "maps.html") here = "blogs.html";
  document.querySelectorAll(".nav a").forEach(function (a) {
    if (a.getAttribute("href") === here) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  });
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
    var url = "https://seabilwe.github.io/" + page;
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
      '<a href="license.html">Usage and licence</a></p>' +
      (soft ? "" : "<p class=\"cite-note\">Republishing the maps, commercial use, or adapting the work for a client needs my permission first. " +
      '<a href="contact.html">Ask here</a>.</p>');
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
})();
