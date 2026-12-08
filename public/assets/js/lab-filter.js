/* Spatial Lab. With no filter the page shows one card per subject; choosing a
   subject or a type shows the matching projects. The choice is kept in the
   address bar (?area=water&type=story) so a view can be shared. Without
   JavaScript every subject card and every project shows. */
(function () {
  var bar = document.querySelector("[data-lab-filters]");
  if (!bar) return;
  bar.hidden = false;
  var q = new URLSearchParams(location.search);
  var state = { area: q.get("area") || "", type: q.get("type") || "" };
  var subjects = document.querySelector("[data-lab-subjects]");
  var sections = document.querySelectorAll(".lab-area");
  var empty = document.querySelector(".lab-empty");
  var count = bar.querySelector(".lab-count");
  var total = document.querySelectorAll(".lab-area li[data-type]").length;

  function apply(push) {
    var overview = !state.area && !state.type;
    subjects.hidden = !overview;
    var shown = 0;
    sections.forEach(function (s) {
      var inArea = !state.area || s.getAttribute("data-area") === state.area;
      var visible = 0;
      s.querySelectorAll("[data-collection]").forEach(function (c) {
        var n = 0;
        c.querySelectorAll("li[data-type]").forEach(function (li) {
          var ok = !overview && inArea && (!state.type || li.getAttribute("data-type") === state.type);
          li.hidden = !ok;
          if (ok) n++;
        });
        c.hidden = n === 0;
        visible += n;
      });
      s.hidden = visible === 0;
      shown += visible;
    });
    bar.querySelectorAll("button[data-filter]").forEach(function (b) {
      b.setAttribute("aria-pressed", String(state[b.getAttribute("data-filter")] === b.getAttribute("data-value")));
    });
    count.textContent = overview
      ? subjects.querySelectorAll("li").length + " subjects, " + total + " projects"
      : shown + (shown === 1 ? " project" : " projects");
    empty.hidden = overview || shown !== 0;
    if (push && history.replaceState) {
      var p = new URLSearchParams();
      if (state.area) p.set("area", state.area);
      if (state.type) p.set("type", state.type);
      history.replaceState(null, "", location.pathname + (p.toString() ? "?" + p : ""));
    }
  }
  function set(next) {
    state = next;
    apply(true);
    bar.scrollIntoView({ block: "start", behavior: "smooth" });
  }
  bar.addEventListener("click", function (e) {
    var b = e.target.closest("button[data-filter]");
    if (!b) return;
    var next = { area: state.area, type: state.type };
    next[b.getAttribute("data-filter")] = b.getAttribute("data-value");
    state = next;
    apply(true);
  });
  document.addEventListener("click", function (e) {
    var card = e.target.closest("[data-area-link]");
    if (card) { e.preventDefault(); set({ area: card.getAttribute("data-area-link"), type: "" }); return; }
    if (e.target.closest("[data-lab-reset]")) { e.preventDefault(); set({ area: "", type: "" }); }
  });
  apply(false);
})();
