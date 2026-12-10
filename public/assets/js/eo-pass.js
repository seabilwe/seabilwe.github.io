/* Home hero: a satellite track sweeps across the contour map and leaves the
   land-cover map behind, holds it, then lets it fade back. One slow loop.
   Without JavaScript, or with reduced motion, the finished land-cover map shows. */
(function () {
  var stage = document.querySelector(".eo-stage");
  if (!stage || !window.matchMedia || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  var reveal = stage.querySelector(".eo-reveal"), img = stage.querySelector(".eo-lc"),
      swath = stage.querySelector(".eo-swath"), band = stage.querySelector(".eo-band"),
      edges = stage.querySelectorAll(".eo-edge"), sat = stage.querySelector(".eo-sat");
  var LOOP = 13000, SWEEP = 7000, HOLD = 3500, W = 70, FROM = -200, TO = 720;
  var onScreen = true, t0 = null, last = 0;
  stage.classList.add("eo-live");
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function (e) { onScreen = e[0].isIntersecting; }).observe(stage);
  }
  function at(x) {
    band.setAttribute("x", x);
    edges[0].setAttribute("x1", x); edges[0].setAttribute("x2", x);
    edges[1].setAttribute("x1", x + W); edges[1].setAttribute("x2", x + W);
    sat.setAttribute("transform", "translate(" + x + " 40)");
  }
  function frame(ts) {
    if (!onScreen || document.hidden) { t0 = null; requestAnimationFrame(frame); return; }
    if (t0 === null) t0 = ts - last;
    var t = (ts - t0) % LOOP; last = t;
    if (t < SWEEP) {
      var x = FROM + (t / SWEEP) * (TO - FROM);
      reveal.setAttribute("width", x + 200 + W / 2);
      img.style.opacity = "";
      swath.style.opacity = 1;
      at(x);
    } else if (t < SWEEP + HOLD) {
      reveal.setAttribute("width", 1000);
      swath.style.opacity = Math.max(0, 1 - (t - SWEEP) / 700);
    } else {
      var u = (t - SWEEP - HOLD) / (LOOP - SWEEP - HOLD);
      img.style.opacity = String(0.92 * (1 - u));
      swath.style.opacity = 0;
    }
    requestAnimationFrame(frame);
  }
  reveal.setAttribute("width", 0);
  requestAnimationFrame(frame);
})();
