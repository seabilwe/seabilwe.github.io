/* Map Gallery: open a map sheet full screen, page through that project's sheets, download. */
(function () {
  var box, state = { cards: [], i: 0, opener: null };
  function build() {
    box = document.createElement("dialog");
    box.className = "gl-box";
    box.setAttribute("aria-label", "Map sheet");
    box.innerHTML = '<div class="gl-box-in"><div class="gl-box-img"><img alt=""></div>' +
      '<div class="gl-box-foot"><div class="gl-box-cap"><span class="gl-code"></span><h3></h3><p></p></div>' +
      '<div class="gl-box-nav"><button type="button" class="gl-prev" aria-label="Previous sheet">&larr;</button>' +
      '<span class="gl-box-count" aria-live="polite"></span><button type="button" class="gl-next" aria-label="Next sheet">&rarr;</button>' +
      '<a class="gl-dl" download>Download</a><button type="button" class="gl-x" aria-label="Close">&times;</button></div></div></div>';
    document.body.appendChild(box);
    box.querySelector(".gl-x").addEventListener("click", function () { box.close(); });
    box.querySelector(".gl-prev").addEventListener("click", function () { show(state.i - 1); });
    box.querySelector(".gl-next").addEventListener("click", function () { show(state.i + 1); });
    box.addEventListener("keydown", function (e) {
      if (e.key === "ArrowLeft") { e.preventDefault(); show(state.i - 1); }
      if (e.key === "ArrowRight") { e.preventDefault(); show(state.i + 1); }
    });
    box.addEventListener("click", function (e) { if (e.target === box) box.close(); });
    box.addEventListener("close", function () {
      document.documentElement.classList.remove("gl-lock");
      if (state.opener) state.opener.focus();
    });
  }
  function show(n) {
    var c = state.cards, k = (n + c.length) % c.length, d = c[k].dataset;
    state.i = k;
    var img = box.querySelector(".gl-box-img img");
    img.src = d.full; img.alt = "Map sheet " + d.code + ": " + d.title + ". " + (d.text || "");
    box.querySelector(".gl-code").textContent = d.code;
    box.querySelector(".gl-box-cap h3").textContent = d.title;
    box.querySelector(".gl-box-cap p").textContent = d.text || "";
    box.querySelector(".gl-box-count").textContent = (k + 1) + " / " + c.length;
    var dl = box.querySelector(".gl-dl"); dl.href = d.full; dl.setAttribute("download", d.code + ".jpg");
    var solo = c.length < 2;
    ["gl-prev", "gl-next", "gl-box-count"].forEach(function (cls) { box.querySelector("." + cls).hidden = solo; });
  }
  document.querySelectorAll(".gl-carousel").forEach(function (car) {
    var cards = [].slice.call(car.querySelectorAll(".gl-zoom"));
    cards.forEach(function (btn, n) {
      btn.addEventListener("click", function () {
        if (!box) build();
        state.cards = cards; state.opener = btn;
        show(n);
        document.documentElement.classList.add("gl-lock");
        box.showModal();
      });
    });
  });
})();
