/* Coded Shorts: regional price view (countries: functions/api/region.js).
   Loaded by site.js ONLY when /api/region returned an offer for the visitor's country.
   This file holds no discount codes and no regional prices: the codes and the percentage come from
   /api/region, the prices are computed from the regular prices on the page (html data-price-*). */
(function () {
  'use strict';
  var R = window.csRegion;
  if (!R || !R.offer) return;
  var o = R.offer;
  var doc = document.documentElement;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var esc = function (t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };

  function num(s) { return parseFloat(String(s || '').replace(/[^\d.]/g, '')); }
  function money(n) { n = Math.round(n * 100) / 100; return '€' + (n % 1 === 0 ? String(n) : n.toFixed(2)); }
  function lower(s) { var n = num(s); return isFinite(n) && n > 0 ? money(n * (100 - o.pct) / 100) : ''; }

  var regular = { a: doc.getAttribute('data-price-a'), b: doc.getAttribute('data-price-b'), bn: doc.getAttribute('data-price-b-next') };
  var price = { a: lower(regular.a), b: lower(regular.b), bn: regular.bn ? lower(regular.bn) : '' };
  if (!price.a || !price.b) return;

  var name = esc(o.name), flag = esc(o.flag || ''), pct = Math.round(o.pct);
  var label = (flag ? flag + ' ' : '') + name + ' price';

  // Announced rise of Skill + Guide (same dates as the regular page, from data-rise-end)
  var rise = false, last = '', lastLong = '', next = '', nextLong = '', time = '';
  var m = String(doc.getAttribute('data-rise-end') || '').match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}:\d{2})/);
  if (m && price.bn) {
    var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    var d1 = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])), d2 = new Date(d1.getTime() + 864e5);
    var short = function (d) { return MON[d.getUTCMonth()] + ' ' + d.getUTCDate(); };
    rise = true;
    last = short(d1); lastLong = last + ', ' + d1.getUTCFullYear(); time = m[4];
    next = short(d2); nextLong = next + ', ' + d2.getUTCFullYear();
  }

  // 1. State: both options at the regional price (it wins over a launch code that may still run)
  R.setFull('a');
  R.setFull('b');
  doc.classList.add('region-on');

  // 2. Buy links: the regular product link plus the regional code (UTM is added by site.js)
  $$('a[data-buy="a"], a[data-buy="b"]').forEach(function (a) {
    var full = a.getAttribute('data-href-full');
    if (!full) return;
    try {
      var u = new URL(full);
      u.pathname = u.pathname.replace(/\/$/, '') + '/' + encodeURIComponent(o.codes[a.getAttribute('data-buy')]);
      a.setAttribute('data-href-region', u.toString());
    } catch (e) {}
  });

  // 3. Prices on the page
  $$('[data-p]').forEach(function (el) { var v = price[el.getAttribute('data-p')]; if (v) el.textContent = v; });
  $$('[data-region-reg]').forEach(function (el) {
    var t = el.getAttribute('data-region-reg');
    var line = document.createElement('p');
    line.className = 'region-reg' + (el.classList.contains('rise-off') ? ' rise-off' : '');
    if (el.getAttribute('data-show')) line.setAttribute('data-show', el.getAttribute('data-show'));
    line.textContent = label + ' · regular ' + regular[t];
    el.parentNode.insertBefore(line, el.nextSibling);
  });
  var gap = $('[data-gap]');
  if (gap) { gap.setAttribute('data-a-full', price.a); gap.setAttribute('data-b-full', price.b); }

  // 4. Green strip on top (stays after the rise date, unlike the yellow one)
  var top = $('header.topbar');
  if (top) {
    var strip = document.createElement('a');
    strip.className = 'rise-strip region-strip';
    strip.href = '#pricing';
    strip.innerHTML = (flag ? '<span aria-hidden="true">' + flag + '</span>' : '') +
      '<span class="rise-long">Special price for ' + name + ': <b>' + pct + '% lower</b> · The Skill <b>' + price.a + '</b> · Skill + Guide <b>' + price.b + '</b></span>' +
      '<span class="rise-short">' + name + ' price: <b>' + pct + '% lower</b> on both options</span>' +
      '<span class="rise-go">See prices →</span>';
    top.parentNode.insertBefore(strip, top);
  }

  // 5. Green card above the rise card (or above the offers)
  var anchor = $('#pricing .rise') || $('#pricing .offers');
  if (anchor) {
    var card = document.createElement('div');
    card.className = 'region';
    card.innerHTML =
      '<div>' +
        '<p class="deal-badge"><span class="deal-badge-l">' + label + '</span><span class="deal-badge-r">' + pct + '% lower</span></p>' +
        '<p class="region-head">Same pack, <em>' + pct + '% less</em> for ' + name + '.</p>' +
        '<p class="region-note">' + esc(regular.a) + ' is a lot of money in ' + name + ', so visitors from ' + name + ' get both options for ' + pct + '% less. The lower price is already in the buy buttons below.</p>' +
      '</div>' +
      '<div class="region-prices">' +
        '<div><span>The Skill</span><b>' + price.a + '</b><small>regular ' + esc(regular.a) + '</small></div>' +
        '<div><span>Skill + Guide</span><b>' + price.b + '</b><small>regular ' + esc(regular.b) + '</small></div>' +
      '</div>';
    anchor.parentNode.insertBefore(card, anchor);
  }

  // 6. Rise card and notes with the regional numbers
  if (rise) {
    var head = $('.rise-head');
    if (head) head.innerHTML = 'Skill + Guide is <em>' + price.b + '</em> for you until ' + last + '.<br>Then it\'s ' + price.bn + '.';
    var stays = $('[data-rise-stays]');
    if (stays) stays.innerHTML = 'In ' + name + ' The Skill stays <b>' + price.a + '</b>.';
    var sr = $('[data-rise-sr]');
    if (sr) sr.textContent = price.b + ' in ' + o.name + ' until ' + lastLong + ', ' + time + ' CET. From ' + nextLong + ' it is ' + price.bn + '.';
    var fin = $('[data-rise-final]');
    if (fin) fin.textContent = ' ' + o.name + ' price: The Skill ' + price.a + ', Skill + Guide ' + price.b + ' until ' + lastLong + ', ' + time + ' CET, then ' + price.bn + '.';
  }
  var note = $('#final .final-note');
  if (note) {
    var plain = document.createElement('span');
    if (rise) plain.className = 'rise-off';
    plain.textContent = ' ' + o.name + ' price: The Skill ' + price.a + ', Skill + Guide ' + price.b + '.';
    var after = $('[data-rise-final]', note);
    note.insertBefore(plain, after ? after.nextSibling : note.firstChild ? note.firstChild.nextSibling : null);
  }

  // 7. Option rows (film section + final section)
  $$('.final-row .meta').forEach(function (meta) {
    var bn = $('[data-p="bn"]', meta), pa = $('[data-p="a"]', meta), pb = $('[data-p="b"]', meta);
    if (bn) bn.parentNode.insertBefore(document.createTextNode(o.name + ' price · '), bn);
    if (pa) pa.insertAdjacentHTML('afterend', ' · <span class="rise-meta">' + name + ' price</span>');
    if (pb) pb.insertAdjacentHTML('afterend', '<span' + (rise ? ' class="rise-off"' : '') + '> · <span class="rise-meta">' + name + ' price</span></span>');
  });

  // 8. Sticky bar on phones
  var st = $('.sticky-text');
  if (st) st.insertAdjacentHTML('afterbegin', '<span class="region-sticky">' + label + ' · from ' + price.a + '<span class="rise-sticky-sub">' + pct + '% lower on both options</span></span>');

  R.refreshBuyLinks();
  R.updateGap();
  R.tickCountdown();
})();
