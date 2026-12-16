/* Where? with Abi: likes, the readers' map, comments and the inbox.
   Talks to /api/ (worker/api.js). Visitors stay anonymous: the browser keeps a
   random id so a like counts once, and nothing else about them is stored. */
(function () {
  'use strict';

  var VKEY = 'where-visitor';
  function visitor() {
    var v = null;
    try { v = localStorage.getItem(VKEY); } catch (e) {}
    if (!v || !/^[a-zA-Z0-9-]{16,64}$/.test(v)) {
      v = (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : (Date.now().toString(36) + Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2)).slice(0, 32);
      try { localStorage.setItem(VKEY, v); } catch (e) {}
    }
    return v;
  }

  function api(path, opts) {
    opts = opts || {};
    var init = { method: opts.method || 'GET', headers: {}, credentials: 'same-origin' };
    if (opts.body) { init.headers['Content-Type'] = 'application/json'; init.body = JSON.stringify(opts.body); }
    return fetch(path, init).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (data) {
        if (!r.ok) { var err = new Error(data.error || 'Request failed'); err.status = r.status; throw err; }
        return data;
      });
    });
  }

  function $(root, sel) { return root.querySelector(sel); }
  function $$(root, sel) { return Array.prototype.slice.call(root.querySelectorAll(sel)); }
  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }

  /* ---------------------------------------------------------- likes */
  function likes() {
    var buttons = $$(document, '[data-like]');
    if (!buttons.length) return;
    var keys = [];
    buttons.forEach(function (b) { if (keys.indexOf(b.dataset.like) < 0) keys.push(b.dataset.like); });
    function paint(key, n, mine) {
      buttons.forEach(function (b) {
        if (b.dataset.like !== key) return;
        b.setAttribute('aria-pressed', mine ? 'true' : 'false');
        var c = $(b, '.like-n'); if (c) c.textContent = String(n);
        b.dataset.n = String(n);
      });
    }
    api('/api/likes?keys=' + encodeURIComponent(keys.join(',')) + '&visitor=' + encodeURIComponent(visitor()))
      .then(function (data) { Object.keys(data).forEach(function (k) { paint(k, data[k].n, data[k].mine); }); })
      .catch(function () {});
    buttons.forEach(function (b) {
      b.addEventListener('click', function () {
        var on = b.getAttribute('aria-pressed') !== 'true';
        var n = Number(b.dataset.n || 0) + (on ? 1 : -1);
        paint(b.dataset.like, Math.max(0, n), on);
        api('/api/likes', { method: 'POST', body: { key: b.dataset.like, visitor: visitor(), on: on } })
          .then(function (d) { paint(d.key, d.n, d.mine); })
          .catch(function () { paint(b.dataset.like, Math.max(0, n + (on ? -1 : 1)), !on); });
      });
    });
  }

  /* ---------------------------------------------------------- map positions */
  // Equal Earth centred on 20° E, fitted to the 1000 × 487 world map (same as src/journal.ts).
  function mapPos(lat, lon) {
    var A1 = 1.340264, A2 = -0.081106, A3 = 0.000893, A4 = 0.003796, M = Math.sqrt(3) / 2;
    var lam = (((lon - 20 + 540) % 360) - 180) * Math.PI / 180, phi = lat * Math.PI / 180;
    var l = Math.asin(M * Math.sin(phi)), l2 = l * l, l6 = l2 * l2 * l2;
    var x = lam * Math.cos(l) / (M * (A1 + 3 * A2 * l2 + l6 * (7 * A3 + 9 * A4 * l2)));
    var y = l * (A1 + A2 * l2 + l6 * (A3 + A4 * l2));
    var k = 184.73156767339816;
    return { left: (500 + k * x) / 10, top: (243.5 - k * y) / 4.87 };
  }

  /* ---------------------------------------------------------- readers' map */
  function readers() {
    var root = $(document, '[data-readers-map]');
    if (!root) return;
    var dots = $(root, '[data-dots]'), total = $(root, '[data-total]'), top = $(root, '[data-top]'), msg = $(root, '[data-pin-msg]');
    function step(name) { $$(root, '[data-pin-step]').forEach(function (s) { s.hidden = s.dataset.pinStep !== name; }); }
    function city(name) { $$(root, '[data-pin-city]').forEach(function (c) { c.textContent = name; }); }
    function load() {
      return api('/api/pins?visitor=' + encodeURIComponent(visitor())).then(function (d) {
        dots.textContent = '';
        var max = d.places.reduce(function (m, p) { return Math.max(m, p.n); }, 1);
        d.places.forEach(function (p) {
          var pos = mapPos(p.lat, p.lon), dot = el('span', 'rm-dot');
          var size = 12 + Math.round(18 * Math.sqrt(p.n / max));
          dot.style.left = pos.left + '%'; dot.style.top = pos.top + '%';
          dot.style.width = dot.style.height = size + 'px';
          dot.title = p.city + ': ' + p.n + (p.n === 1 ? ' reader' : ' readers');
          dots.appendChild(dot);
        });
        total.textContent = d.total === 0 ? 'No readers on the map yet.' : d.total + (d.total === 1 ? ' reader' : ' readers') + ' on the map, in ' + d.places.length + (d.places.length === 1 ? ' city' : ' cities') + '.';
        top.textContent = '';
        if (!d.places.length) { top.appendChild(el('li', 'rm-empty', 'No pins yet. Be the first.')); }
        d.places.slice(0, 5).forEach(function (p) {
          var li = el('li'); li.appendChild(el('span', '', p.city)); li.appendChild(el('strong', '', String(p.n))); top.appendChild(li);
        });
        if (d.mine) { city(d.mine.city); step('done'); }
      }).catch(function () { total.textContent = 'The map could not load just now.'; });
    }
    $(root, '[data-pin-find]').addEventListener('click', function () {
      msg.textContent = '';
      api('/api/pins/here').then(function (d) {
        if (!d.found) { msg.textContent = 'We couldn’t tell your city from your connection, so no pin this time.'; return; }
        city(d.city); step('confirm');
      }).catch(function () { msg.textContent = 'Something went wrong. Please try again.'; });
    });
    $(root, '[data-pin-yes]').addEventListener('click', function () {
      api('/api/pins', { method: 'POST', body: { visitor: visitor() } }).then(function (d) {
        city(d.city); step('done'); load();
      }).catch(function (e) { msg.textContent = e.message; });
    });
    $(root, '[data-pin-no]').addEventListener('click', function () { step('start'); });
    $(root, '[data-pin-remove]').addEventListener('click', function () {
      api('/api/pins', { method: 'POST', body: { visitor: visitor(), remove: true } }).then(function () { step('start'); load(); });
    });
    load();
  }

  /* ---------------------------------------------------------- places (Where I've been) */
  function places() {
    var root = $(document, '[data-places]');
    if (!root) return;
    var pins = $$(root, '[data-place]');
    pins.forEach(function (p) {
      p.addEventListener('click', function () {
        pins.forEach(function (q) { q.setAttribute('aria-pressed', q === p ? 'true' : 'false'); });
        $$(root, '.pm-card').forEach(function (c) { c.hidden = c.id !== 'place-' + p.dataset.place; });
      });
    });
  }

  /* ---------------------------------------------------------- comments */
  function when(s) {
    var d = new Date(String(s).replace(' ', 'T') + 'Z');
    return isNaN(d) ? '' : d.toLocaleDateString('en-ZA', { day: 'numeric', month: 'short', year: 'numeric' });
  }
  function commentItem(c, pending) {
    var li = el('li', 'cm-item');
    var head = el('div', 'cm-head');
    head.appendChild(el('strong', '', c.name || 'A reader'));
    head.appendChild(el('span', 'tag', c.kind === 'question' ? 'Question' : 'Comment'));
    if (pending) head.appendChild(el('span', 'tag tag-warm', 'Waiting for Abi to read it'));
    else if (c.created_at) head.appendChild(el('span', 'cm-date', when(c.created_at)));
    li.appendChild(head);
    li.appendChild(el('p', '', c.body));
    if (c.reply) {
      var r = el('div', 'cm-reply');
      r.appendChild(el('strong', '', 'Abi answered'));
      r.appendChild(el('p', '', c.reply));
      li.appendChild(r);
    }
    return li;
  }
  function comments() {
    var root = $(document, '[data-comments]');
    if (!root) return;
    var entry = root.dataset.comments, form = $(root, '[data-comment-form]'), list = $(root, '[data-list]'), msg = $(root, '[data-msg]');
    var opened = Date.now(), kind = 'comment';
    api('/api/comments?entry=' + encodeURIComponent(entry)).then(function (d) {
      d.items.forEach(function (c) { list.appendChild(commentItem(c)); });
    }).catch(function () {});
    $$(form, '[data-kind]').forEach(function (b) {
      b.addEventListener('click', function () {
        kind = b.dataset.kind;
        $$(form, '[data-kind]').forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
        $(form, '[data-text-label]').textContent = kind === 'question' ? 'Your question about this entry' : 'Your comment';
        $(form, '[data-submit]').textContent = kind === 'question' ? 'Send my question' : 'Post comment';
      });
    });
    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var text = form.elements.text.value.trim();
      if (text.length < 2) { msg.textContent = 'Please write a little more.'; return; }
      var data = { entry: entry, kind: kind, name: form.elements.name.value, text: text, website: form.elements.website.value, opened: opened };
      msg.textContent = 'Sending…';
      api('/api/comments', { method: 'POST', body: data }).then(function () {
        msg.textContent = 'Thank you! It shows here once I’ve read it.';
        list.appendChild(commentItem({ name: data.name.trim() || 'You', kind: kind, body: text }, true));
        form.elements.text.value = '';
      }).catch(function (e) { msg.textContent = e.message; });
    });
  }

  /* ---------------------------------------------------------- copy link */
  function copyLinks() {
    $$(document, '[data-copy]').forEach(function (b) {
      b.addEventListener('click', function () {
        var done = function () { b.textContent = 'Link copied'; };
        if (navigator.clipboard) navigator.clipboard.writeText(b.dataset.copy).then(done, function () {});
      });
    });
  }

  /* ---------------------------------------------------------- inbox */
  function inbox() {
    var root = $(document, '[data-inbox]');
    if (!root) return;
    var list = $(root, '[data-list]'), msg = $(root, '[data-msg]'), status = 'waiting';
    function load() {
      msg.textContent = 'Loading…';
      api('/api/admin/comments?status=' + status).then(function (d) {
        ['waiting', 'published', 'hidden', 'spam'].forEach(function (s) {
          var n = (d.counts[s] || 0) + (s === 'waiting' ? (d.counts.held || 0) : 0);
          $(root, '[data-count="' + s + '"]').textContent = String(n);
        });
        list.textContent = '';
        msg.textContent = d.items.length ? '' : (status === 'waiting' ? 'All caught up. Nothing waiting.' : 'Nothing here.');
        d.items.forEach(function (c) { list.appendChild(card(c)); });
      }).catch(function (e) {
        msg.textContent = e.status === 503 ? 'The inbox is not switched on yet: it needs Cloudflare Access in front of it.' : e.status === 401 ? 'Please sign in again.' : 'The inbox could not load.';
      });
    }
    function act(id, action, reply) {
      return api('/api/admin/comments', { method: 'POST', body: { id: id, action: action, reply: reply } }).then(load);
    }
    function card(c) {
      var li = el('li', 'ib-card');
      var head = el('div', 'cm-head');
      head.appendChild(el('span', 'tag' + (c.kind === 'question' ? ' tag-warm' : ''), c.kind === 'question' ? 'Question' : 'Comment'));
      if (c.status === 'held') head.appendChild(el('span', 'tag tag-warm', 'Has a link'));
      var on = el('span', '', 'on '); var a = el('a', '', c.entry); a.href = '/where/' + c.entry + '/'; on.appendChild(a); head.appendChild(on);
      head.appendChild(el('span', 'cm-date', (c.name || 'No name given') + ' · ' + when(c.created_at)));
      li.appendChild(head);
      li.appendChild(el('p', '', c.body));
      var reply = null;
      if (c.kind === 'question') {
        var lab = el('label', 'ib-reply'); lab.appendChild(el('span', '', 'Your answer (shown under the question)'));
        reply = el('textarea'); reply.rows = 2; reply.value = c.reply || ''; lab.appendChild(reply); li.appendChild(lab);
      }
      var row = el('div', 'ib-actions');
      function btn(label, action, solid) {
        var b = el('button', 'btn' + (solid ? ' btn-solid' : ''), label); b.type = 'button';
        b.addEventListener('click', function () { act(c.id, action, reply ? reply.value : null); });
        row.appendChild(b);
      }
      if (c.status !== 'published') btn(c.kind === 'question' ? 'Publish with answer' : 'Publish', 'publish', true);
      else if (reply) btn('Update answer', 'publish', true);
      if (c.status !== 'hidden') btn('Hide', 'hide');
      if (c.status !== 'spam') btn('Spam', 'spam');
      if (c.status === 'hidden' || c.status === 'spam') btn('Back to waiting', 'restore');
      li.appendChild(row);
      return li;
    }
    $$(root, '[data-status]').forEach(function (b) {
      b.addEventListener('click', function () {
        status = b.dataset.status;
        $$(root, '[data-status]').forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
        load();
      });
    });
    api('/api/admin/settings').then(function (s) {
      $(root, '[data-hold-links]').checked = s.hold_links === '1';
      $(root, '[data-blocked]').value = s.blocked_words || '';
    }).catch(function () {});
    $(root, '[data-save-settings]').addEventListener('click', function () {
      api('/api/admin/settings', { method: 'POST', body: { hold_links: $(root, '[data-hold-links]').checked, blocked_words: $(root, '[data-blocked]').value } })
        .then(function () { msg.textContent = 'Saved.'; }).catch(function () { msg.textContent = 'Could not save.'; });
    });
    load();
  }

  function start() { likes(); readers(); places(); comments(); copyLinks(); inbox(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
