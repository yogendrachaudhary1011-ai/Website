/* Real-data social proof for /segment-zero/ only.
   1. Recent purchases toast: real Gumroad sales from /api/recent (country + product + time, nothing else).
   2. Live viewers: real open tabs via /api/presence; the server only returns a number when it is >= 20.
   No cookies. The tab id is random and lives only in this tab's memory. sessionStorage remembers "×". */
(function () {
  'use strict';
  var pricing = document.getElementById('pricing');
  if (!pricing || navigator.webdriver) return;

  var reduce = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  var NAMES = { a: 'The Skill', b: 'Skill + Guide', c: '1:1 Coaching Call' };
  var finalCta = document.getElementById('final');

  function onScreen(el) {
    if (!el) return false;
    var r = el.getBoundingClientRect();
    return r.top < innerHeight && r.bottom > 0;
  }
  function busy() { // never over the checkout area, a modal, or a hidden tab
    return document.hidden || onScreen(pricing) || onScreen(finalCta) || !!document.querySelector('dialog[open]');
  }

  /* ---------- 1. Recent purchases ---------- */
  var OFF = 'cs_toast_off';
  function toastsOff() { try { return sessionStorage.getItem(OFF) === '1'; } catch (e) { return false; } }

  function ago(min) {
    if (min < 2) return 'just now';
    if (min < 60) return min + ' min ago';
    if (min < 1440) { var h = Math.floor(min / 60); return h + (h === 1 ? ' hour ago' : ' hours ago'); }
    if (min < 2880) return 'yesterday';
    return Math.floor(min / 1440) + ' days ago';
  }

  function startToasts(items, fetchedAt) {
    var queue = items.slice(0, 5), shown = 0, hideT = null, el = null;

    function build() {
      el = document.createElement('div');
      el.className = 'toast' + (reduce ? ' toast-still' : '');
      el.setAttribute('aria-live', 'off');
      el.innerHTML = '<span class="toast-dot" aria-hidden="true"></span><p class="toast-text"><span class="toast-main"></span><span class="toast-time"></span></p>' +
        '<button type="button" class="toast-x" aria-label="Hide purchase notifications">×</button>';
      el.querySelector('.toast-x').addEventListener('click', function () {
        try { sessionStorage.setItem(OFF, '1'); } catch (e) {}
        hide(); queue = [];
      });
      document.body.appendChild(el);
    }
    function hide() { if (el) el.classList.remove('is-on'); if (hideT) clearTimeout(hideT); }
    function place() { // above the sticky bar when it is showing (phones), else the corner
      var st = document.querySelector('.sticky.show');
      var off = st && innerWidth < 900 ? st.getBoundingClientRect().height + 10 : 14;
      el.style.setProperty('--toast-b', off + 'px');
    }
    function showNext() {
      if (!queue.length || toastsOff()) return;
      if (busy()) { setTimeout(showNext, 4000); return; } // wait for a free moment, don't skip the sale
      var it = queue.shift();
      if (!el) build();
      var min = it.m + Math.round((Date.now() - fetchedAt) / 60000);
      el.querySelector('.toast-main').textContent = (it.c ? 'Someone from ' + it.c : 'Someone') + ' got ' + NAMES[it.p];
      el.querySelector('.toast-time').textContent = ago(min);
      place();
      el.classList.add('is-on');
      shown++;
      hideT = setTimeout(hide, 5000);
      if (queue.length && shown < 5) setTimeout(showNext, 20000 + Math.random() * 10000);
    }
    window.addEventListener('scroll', function () { if (el && el.classList.contains('is-on') && busy()) hide(); }, { passive: true });
    setTimeout(showNext, Math.max(0, 8000 - (Date.now() - t0)));
  }

  var t0 = Date.now();
  if (!toastsOff()) {
    setTimeout(function () {
      fetch('/api/recent', { credentials: 'omit' })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (d) {
          var items = d && Array.isArray(d.items) ? d.items.filter(function (i) { return NAMES[i.p] && typeof i.m === 'number'; }) : [];
          if (items.length) startToasts(items, Date.now());
        })
        .catch(function () {});
    }, 5000);
  }

  /* ---------- 2. Live viewers (shown only at 20+) ---------- */
  var badge = document.querySelector('[data-viewers]');
  if (!badge || !window.fetch || !window.crypto || !crypto.getRandomValues) return;
  var bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  var tab = Array.prototype.map.call(bytes, function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
  var stopAt = Date.now() + 20 * 60 * 1000, timer = null, stopped = false;

  function render(n) {
    if (typeof n === 'number' && n >= 20) {
      badge.querySelector('[data-viewers-n]').textContent = String(n);
      badge.hidden = false;
    } else badge.hidden = true;
  }
  function beat() {
    if (stopped) return;
    if (Date.now() > stopAt) { stopped = true; render(null); clearInterval(timer); return; }
    if (document.hidden) return;
    fetch('/api/presence', {
      method: 'POST', credentials: 'omit',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ tab: tab, path: location.pathname })
    })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        if (d && d.off) { stopped = true; clearInterval(timer); render(null); return; }
        render(d && d.n);
      })
      .catch(function () { render(null); });
  }
  setTimeout(function () { beat(); timer = setInterval(beat, 25000); }, 2000);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) beat(); });
})();
