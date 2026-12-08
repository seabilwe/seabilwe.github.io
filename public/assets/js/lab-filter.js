/* Spatial Lab filters: subject and type buttons, kept in the address bar
   (?area=water&type=story) so a filtered view can be shared. Without
   JavaScript every project shows, grouped by subject. */
(function () {
  var bar = document.querySelector("[data-lab-filters]");
  if (!bar) return;
  bar.hidden = false;
  var state = { area: "", type: "" };
  var q = new URLSearchParams(location.search);
  if (q.get("area")) state.area = q.get("area");
  if (q.get("type")) state.type = q.get("type");
  var sections = document.querySelectorAll(".lab-area");
  var empty = document.querySelector(".lab-empty");
  var count = bar.querySelector(".lab-count");

  function apply(push) {
    var shown = 0;
    sections.forEach(function (s) {
      var inArea = !state.area || s.getAttribute("data-area") === state.area;
      var visible = 0;
      s.querySelectorAll("li[data-type]").forEach(function (li) {
        var ok = inArea && (!state.type || li.getAttribute("data-type") === state.type);
        li.hidden = !ok;
        if (ok) visible++;
      });
      s.hidden = visible === 0;
      shown += visible;
    });
    bar.querySelectorAll("button[data-filter]").forEach(function (b) {
      b.setAttribute("aria-pressed", String(state[b.getAttribute("data-filter")] === b.getAttribute("data-value")));
    });
    count.textContent = shown + (shown === 1 ? " project" : " projects");
    empty.hidden = shown !== 0;
    if (push && history.replaceState) {
      var p = new URLSearchParams();
      if (state.area) p.set("area", state.area);
      if (state.type) p.set("type", state.type);
      history.replaceState(null, "", location.pathname + (p.toString() ? "?" + p : ""));
    }
  }
  bar.addEventListener("click", function (e) {
    var b = e.target.closest("button[data-filter]");
    if (!b) return;
    state[b.getAttribute("data-filter")] = b.getAttribute("data-value");
    apply(true);
  });
  document.querySelector("[data-lab-reset]").addEventListener("click", function () {
    state = { area: "", type: "" };
    apply(true);
  });
  apply(false);
})();
