/* Coded Shorts: small progressive enhancements. The page works without this file. */
(function () {
  'use strict';
  var doc = document.documentElement;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  /* 1. UTM pass-through: copy utm_* from this URL onto every Gumroad buy link. */
  var utm = [];
  try {
    new URLSearchParams(location.search).forEach(function (v, k) {
      if (/^utm_[a-z]+$/.test(k) && v.length < 120) utm.push([k, v]);
    });
  } catch (e) {}
  function withUtm(href) {
    if (!utm.length || !href) return href;
    try {
      var u = new URL(href);
      utm.forEach(function (p) { if (!u.searchParams.has(p[0])) u.searchParams.set(p[0], p[1]); });
      return u.toString();
    } catch (e) { return href; }
  }
  function refreshBuyLinks() {
    $$('a[data-buy]').forEach(function (a) {
      var tier = a.getAttribute('data-buy');
      var full = doc.classList.contains(tier + '-full');
      var base = full && a.getAttribute('data-href-full') ? a.getAttribute('data-href-full') : a.getAttribute('data-href-launch') || a.getAttribute('href');
      if (doc.classList.contains('region-on') && a.getAttribute('data-href-region')) base = a.getAttribute('data-href-region');
      if (!a.getAttribute('data-href-launch')) a.setAttribute('data-href-launch', a.getAttribute('href'));
      a.setAttribute('href', withUtm(base));
    });
  }

  /* 2. Launch state per tier: full price after the end date or when Gumroad says the code is used up. */
  var launchEnd = Date.parse(doc.getAttribute('data-launch-end') || '');
  function setFull(tier) { doc.classList.add(tier + '-full'); }
  if (!isNaN(launchEnd) && Date.now() > launchEnd) { setFull('a'); setFull('b'); }

  // One countdown to the real end date of the launch codes (LAUNCH_END_ISO): never restarts or extends.
  // Reduced motion: date line only. After the end: "Launch prices have ended." for 7 days, then nothing.
  var clock = $('[data-clock]'), clockLive = $('[data-clock-live]'), clockText = $('[data-clock-text]'), clockOver = $('[data-clock-over]');
  var reduceClock = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  var soldShown = false; // "Launch sold out" block is on screen (then "Launch prices have ended." is not needed)
  function tickCountdown() {
    if (!clock || isNaN(launchEnd)) return;
    var left = launchEnd - Date.now();
    var bothFull = doc.classList.contains('a-full') && doc.classList.contains('b-full');
    if (left <= 0) {
      clock.hidden = true;
      if (clockOver) clockOver.hidden = soldShown || Date.now() - launchEnd > 7 * 864e5;
      setFull('a'); setFull('b');
      return;
    }
    if (bothFull) { clock.hidden = true; return; }
    var d = Math.floor(left / 864e5), h = Math.floor(left % 864e5 / 36e5), m = Math.floor(left % 36e5 / 6e4);
    if (clockText) clockText.textContent = d + 'd ' + h + 'h ' + m + 'm';
    if (clockLive) clockLive.hidden = reduceClock;
    clock.hidden = false;
  }
  tickCountdown();
  setInterval(tickCountdown, 30000);

  /* 2b. Announced price rise (data-rise-end = PRICE_RISE_ISO). One countdown to that fixed moment: it never
     restarts or extends. After it, html.rise-over hides the strip, the rise card and every countdown; the price
     on the page changes only with the next deploy (same moment as Gumroad). Reduced motion: ticks per 30 s,
     the seconds tile is hidden by CSS. No JS: [data-rise-static] shows the plain date instead. */
  var riseEnd = Date.parse(doc.getAttribute('data-rise-end') || '');
  var riseTimer = null, riseLive = false;
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function setText(sel, v) { $$(sel).forEach(function (el) { if (el.textContent !== v) el.textContent = v; }); }
  function tickRise() {
    var left = riseEnd - Date.now();
    if (left <= 0) {
      doc.classList.add('rise-over');
      if (riseTimer) { clearInterval(riseTimer); riseTimer = null; }
      return;
    }
    var d = Math.floor(left / 864e5), h = Math.floor(left % 864e5 / 36e5), m = Math.floor(left % 36e5 / 6e4), s = Math.floor(left % 6e4 / 1e3);
    setText('[data-rise-text]', (d > 0 ? d + 'd ' : '') + h + 'h ' + m + 'm');
    setText('[data-rise-d]', String(d));
    setText('[data-rise-h]', pad2(h));
    setText('[data-rise-m]', pad2(m));
    setText('[data-rise-s]', pad2(s));
    if (!riseLive) {
      riseLive = true;
      $$('[data-rise-live]').forEach(function (el) { el.hidden = false; });
      $$('[data-rise-static]').forEach(function (el) { el.hidden = true; });
    }
  }
  if (!isNaN(riseEnd)) {
    tickRise();
    if (!doc.classList.contains('rise-over')) riseTimer = setInterval(tickRise, reduceClock ? 30000 : 1000);
  }

  function priceNum(s) { return parseFloat(String(s).replace(/[^\d.]/g, '')); }
  function updateGap() {
    var el = $('[data-gap]');
    if (!el) return;
    var b = doc.classList.contains('b-full') ? el.getAttribute('data-b-full') : el.getAttribute('data-b-launch');
    var a = doc.classList.contains('a-full') ? el.getAttribute('data-a-full') : el.getAttribute('data-a-launch');
    var gap = priceNum(b) - priceNum(a);
    if (gap > 0) el.textContent = '€' + (Math.round(gap * 100) / 100).toString().replace(/\.0+$/, '').replace(/(\.\d)$/, '$10');
  }

  /* 3. Honest counters from /api/counters (Gumroad data). Any problem -> counters stay hidden. */
  function showCounter(sel, text, cls) {
    $$(sel).forEach(function (el) {
      el.textContent = text;
      if (cls) el.classList.add(cls);
      el.hidden = false;
    });
  }
  function applyCounters(d) {
    if (!d || typeof d !== 'object') return;
    if (d.mock && !/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) return;
    // "Launch sold out": only when Gumroad says BOTH launch codes are gone. Any doubt -> stays hidden.
    var soldBlock = $('[data-sold-block]');
    if (soldBlock && d.a && d.a.state === 'ended' && d.b && d.b.state === 'ended') {
      soldBlock.hidden = false;
      soldShown = true;
      if (clockOver) clockOver.hidden = true;
    }
    ['a', 'b'].forEach(function (t) {
      var c = d[t];
      if (!c || typeof c !== 'object') return;
      if (c.state === 'ended') {
        setFull(t);
        if (doc.getAttribute('data-phase') === 'launch' && !doc.hasAttribute('data-sold')) $$('[data-ended="' + t + '"]').forEach(function (el) { el.hidden = false; });
      } else if (c.state === 'running' && isFinite(c.left) && isFinite(c.total) && c.left > 0 && !doc.classList.contains(t + '-full')) {
        showCounter('[data-counter="' + t + '"]', c.left + ' of ' + c.total + ' launch spots left');
        $$('[data-counter="' + t + '"]').forEach(function (el) { el.classList.add('has-bar'); el.style.setProperty('--pct', Math.round((c.total - c.left) / c.total * 100) + '%'); /* fills as spots are used */ });
      }
    });
    var c = d.c;
    if (c && isFinite(c.left) && isFinite(c.total) && c.total > 0) {
      if (c.left > 0) {
        showCounter('[data-counter="c"]', c.left + ' of ' + c.total + ' seats left');
        showCounter('[data-counter="sticky-c"]', c.left + ' of ' + c.total + ' call seats left');
      } else {
        showCounter('[data-counter="c"]', 'All ' + c.total + ' seats in this round are taken. A new round will be announced on Instagram.', 'ended');
        $$('a[data-buy="c"]').forEach(function (a) {
          var s = document.createElement('span');
          s.className = 'soldout';
          s.textContent = 'Sold out';
          a.parentNode.replaceChild(s, a);
        });
      }
    }
    refreshBuyLinks();
    updateGap();
    tickCountdown(); // hide the launch clock right away once both tiers are at the full price
  }
  function loadCounters() {
    if (!window.fetch || doc.getAttribute('data-mode') === 'prelaunch') return;
    var ctrl = window.AbortController ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, 5000);
    fetch('/api/counters', { credentials: 'same-origin', signal: ctrl ? ctrl.signal : undefined, headers: { accept: 'application/json' } })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(applyCounters)
      .catch(function () { /* hide on any error: nothing to do, counters start hidden */ })
      .then(function () { clearTimeout(timer); });
  }

  /* 3b. Regional price. /api/region decides by the visitor's country
     (Cloudflare) and answers {} for everyone else. Only with an offer is /assets/region.js loaded; it swaps
     prices and buy links. No codes and no regional prices are in this file or the page. Any error -> regular page. */
  function loadRegion() {
    var src = doc.getAttribute('data-region-js');
    if (!src || !window.fetch || doc.getAttribute('data-mode') === 'prelaunch') return;
    fetch('/api/region', { credentials: 'same-origin', cache: 'no-store', headers: { accept: 'application/json' } })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (d) {
        var o = d && d.offer;
        var code = /^[A-Za-z0-9-]{3,40}$/;
        if (!o || !/^[A-Z]{2}$/.test(o.country) || typeof o.name !== 'string' || !(o.pct > 0 && o.pct < 100) ||
            !o.codes || !code.test(o.codes.a) || !code.test(o.codes.b)) return;
        window.csRegion = { offer: o, setFull: setFull, refreshBuyLinks: refreshBuyLinks, updateGap: updateGap, tickCountdown: tickCountdown };
        var sc = document.createElement('script');
        sc.src = src;
        sc.async = true;
        document.head.appendChild(sc);
      })
      .catch(function () { /* regular page */ });
  }

  /* 4. Motion: reveals, count-ups, videos, sticky steps, compare slider */
  doc.classList.add('js');
  var reduce = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  var IO = 'IntersectionObserver' in window;

  // Reveal on scroll
  var reveals = $$('.reveal');
  if (IO && !reduce) {
    var ro = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); ro.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
    reveals.forEach(function (el) { ro.observe(el); });
  } else reveals.forEach(function (el) { el.classList.add('in'); });

  // Videos: load only when near the screen, play when visible, pause when not.
  function loadVideo(v) {
    if (v.getAttribute('data-loaded')) return;
    if (v.getAttribute('data-src')) v.src = v.getAttribute('data-src');
    $$('source[data-src]', v).forEach(function (s) { s.src = s.getAttribute('data-src'); });
    v.setAttribute('data-loaded', '1');
    v.load();
  }
  function tryPlay(v) {
    var p = v.play();
    if (p && p.catch) p.catch(function () { var f = v.closest('.video-frame'); if (f) f.classList.add('needs-tap'); });
  }
  var vids = $$('video[data-autoplay]');
  var heroBg = $('.hero-bg');
  if (IO) {
    var vo = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        var v = e.target;
        if (e.isIntersecting) { loadVideo(v); if (!reduce && !doc.classList.contains('motion-paused')) tryPlay(v); }
        else if (!v.paused) v.pause();
      });
    }, { rootMargin: '200px 0px', threshold: 0.01 });
    vids.forEach(function (v) { vo.observe(v); });
    if (heroBg && !reduce) {
      // Start the background only after the page has loaded, so it never competes with first paint.
      var startBg = function () { vo.observe(heroBg); };
      if (document.readyState === 'complete') startBg(); else window.addEventListener('load', startBg);
    }
  }
  $$('.video-frame').forEach(function (f) {
    var v = $('video', f), pb = $('.video-play', f), sb = $('.video-btn', f);
    if (!v) return;
    if (reduce) f.classList.add('needs-tap');
    v.addEventListener('playing', function () { f.classList.remove('needs-tap'); });
    if (pb) pb.addEventListener('click', function () { loadVideo(v); v.play(); });
    if (sb) sb.addEventListener('click', function () {
      loadVideo(v); v.muted = !v.muted;
      if (!v.muted) { v.currentTime = 0; v.play(); }
      sb.textContent = v.muted ? 'Tap for sound' : 'Mute';
    });
  });
  if (reduce) $$('.phone video').forEach(function (v) {
    v.addEventListener('click', function () { loadVideo(v); if (v.paused) v.play(); else v.pause(); });
  });

  // How it works: the sticky phone follows the step in view
  var phone = $('.how-phone');
  var steps = $$('.how-steps li[data-step]');
  if (phone && steps.length && IO) {
    var setStep = function (n) {
      $$('.how-layer', phone).forEach(function (l) { l.classList.toggle('is-on', l.getAttribute('data-step') === n); });
      steps.forEach(function (s) { s.classList.toggle('is-active', s.getAttribute('data-step') === n); });
    };
    var so = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) setStep(e.target.getAttribute('data-step')); });
    }, { rootMargin: '-50% 0px -45% 0px', threshold: 0 });
    steps.forEach(function (s) { so.observe(s); });
    setStep('0');
  }

  // 16:9 film: from data-film-switch (= PRICE_RISE_ISO) on, play the version made for the new price. Decided once at
  // page load. The <video> is replaced by an edited copy instead of calling load(): Chrome fetches the whole file on
  // load() even with preload="none", a fresh element waits for the tap like the original.
  $$('video[data-film-switch]').forEach(function (v) {
    var at = Date.parse(v.getAttribute('data-film-switch') || '');
    if (isNaN(at) || Date.now() < at) return;
    var n = v.cloneNode(true), words = v.getAttribute('data-words-after');
    n.setAttribute('poster', v.getAttribute('data-poster-after'));
    $$('source[data-src-after]', n).forEach(function (s) { s.setAttribute('src', s.getAttribute('data-src-after')); });
    n.setAttribute('aria-label', (v.getAttribute('aria-label') || '').replace(/, [^,]*$/, ', ' + words));
    n.removeAttribute('data-film-switch');
    v.parentNode.replaceChild(n, v);
    var w = n.closest('.film-wide'), b = w && $('.film-play', w), t = b && $('.fp-time', b);
    if (b) b.setAttribute('aria-label', 'Play the film with sound, ' + words);
    if (t) t.textContent = v.getAttribute('data-time-after');
  });

  // 16:9 film: big play button starts it with sound (user gesture), native controls after that
  $$('.film-wide').forEach(function (w) {
    var v = $('video', w), b = $('.film-play', w);
    if (!v || !b) return;
    // native controls only once the film plays: before that our button is the only play control (no control bar
    // under it, no second play glyph on iOS). Without JS the markup keeps controls and the button is hidden (CSS).
    v.controls = false;
    b.addEventListener('click', function () { v.muted = false; v.controls = true; w.classList.add('is-playing'); var p = v.play(); if (p && p.catch) p.catch(function () { w.classList.remove('is-playing'); }); v.focus(); });
    v.addEventListener('play', function () { v.controls = true; w.classList.add('is-playing'); });
  });

  // Pause-all control (WCAG 2.2.2): videos and marquee
  $$('.motion-toggle').forEach(function (b) {
    b.addEventListener('click', function () {
      var on = !doc.classList.contains('motion-paused');
      doc.classList.toggle('motion-paused', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      b.setAttribute('aria-label', on ? 'Play moving video and animation' : 'Pause all moving video and animation');
      $$('video').forEach(function (v) { if (on) v.pause(); else if (v.getAttribute('data-loaded') && (v.hasAttribute('data-autoplay') || v.classList.contains('hero-bg'))) { var r = v.getBoundingClientRect(); if (r.bottom > 0 && r.top < innerHeight) tryPlay(v); } });
    });
  });

  // Marquee: tap pauses / resumes
  $$('.marquee').forEach(function (m) {
    m.addEventListener('click', function (e) { if (!e.target.closest('[data-zoom]')) m.classList.toggle('paused'); });
  });

  // Animatic <-> final slider
  $$('.compare').forEach(function (c) {
    var r = $('.cmp-range', c);
    if (!r) return;
    var upd = function () { c.style.setProperty('--pos', r.value + '%'); };
    r.addEventListener('input', upd);
    upd();
  });

  /* 5. Sticky bar: after the hero buttons leave the screen, hidden while pricing is on screen. */
  var sticky = $('.sticky');
  var heroCtas = $('.hero-ctas');
  var pricing = $('#pricing');
  var finalCta = $('#final');
  if (sticky && heroCtas) {
    var onScreen = function (el) {
      if (!el) return false;
      var r = el.getBoundingClientRect();
      return r.top < window.innerHeight && r.bottom > 0;
    };
    var ticking = false;
    var upd = function () {
      ticking = false;
      var heroOut = heroCtas.getBoundingClientRect().bottom < 0;
      sticky.classList.toggle('show', heroOut && !onScreen(pricing) && !onScreen(finalCta) && !onScreen($('.watch-options')));
    };
    var onScroll = function () { if (!ticking) { ticking = true; requestAnimationFrame(upd); } };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    upd();
  }

  /* 6. Tap to zoom on proof screenshots. */
  var dlg = $('dialog.lightbox');
  if (dlg && dlg.showModal) {
    var big = $('img', dlg);
    $$('[data-zoom]').forEach(function (b) {
      b.addEventListener('click', function () {
        big.src = b.getAttribute('data-zoom');
        var cap = $('.lightbox-caption', dlg), ct = b.getAttribute('data-zoom-caption');
        if (cap) { cap.textContent = ct || ''; cap.hidden = !ct; }
        big.alt = ($('img', b) || {}).alt || '';
        dlg.showModal();
      });
    });
    dlg.addEventListener('click', function () { dlg.close(); });
  }

  refreshBuyLinks();
  updateGap();
  loadCounters();
  loadRegion();
})();
