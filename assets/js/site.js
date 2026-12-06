/* ejendomsvurdering.dk — menu, lead-formular, beregner */
(function () {
  'use strict';

  /* Hvor leads sendes hen: BV Leads-plugin'et på boligvurderinger.dk */
  var LEAD_ENDPOINT = 'https://boligvurderinger.dk/wp-json/bv/v1/lead';

  /* Adressevælgeren (Klimadatastyrelsen, Danmarks Adresseregister). Skift til dit eget gratis token fra dataforsyningen.dk */
  var AV_TOKEN = 'adressevaelger123';
  var AV_URL = 'https://adressevaelger.dk/adresser/soeg';

  /* Eksempler til den "levende" adressetekst i feltet */
  var DEMO = ['Vestergade 12, 8000 Aarhus C', 'Strandvejen 45, 2900 Hellerup', 'Algade 7, 9000 Aalborg',
              'Bøgevej 18, 5000 Odense C', 'Søndergade 3, 7100 Vejle', 'Kongevejen 120, 2830 Virum'];

  /* ---------- mobilmenu ---------- */
  var btn = document.querySelector('.menu-btn');
  var nav = document.getElementById('nav');
  if (btn && nav) {
    btn.addEventListener('click', function () {
      var open = nav.classList.toggle('is-open');
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && nav.classList.contains('is-open')) {
        nav.classList.remove('is-open'); btn.setAttribute('aria-expanded', 'false'); btn.focus();
      }
    });
  }

  /* ---------- "Få salgsvurdering"-links: hop til den formular, der er synlig ---------- */
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href$="#vurdering-s"]');
    if (!a || a.pathname !== location.pathname) return;
    var t = document.getElementById('vurdering-s');
    if (!t || t.offsetParent === null) t = document.getElementById('vurdering-m');
    if (!t) { e.preventDefault(); location.href = '/salgsvurdering/#vurdering-s'; return; }
    e.preventDefault();
    window.scrollTo({ top: t.getBoundingClientRect().top + window.pageYOffset - 90, behavior: 'smooth' });
    var i = t.querySelector('input[name=adresse]'); if (i) setTimeout(function () { try { i.focus({ preventScroll: true }); } catch (x) {} }, 450);
  });

  if (location.hash === '#vurdering-s') {
    var hs = document.getElementById('vurdering-s');
    if (hs && hs.offsetParent === null) { var hm = document.getElementById('vurdering-m'); if (hm) setTimeout(function () { window.scrollTo(0, hm.getBoundingClientRect().top + window.pageYOffset - 90); }, 60); }
  }

  /* ---------- mobil: fast CTA-knap, når ingen formular er synlig ---------- */
  var mcta = document.querySelector('.mcta');
  if (mcta && 'IntersectionObserver' in window) {
    var forms = Array.prototype.slice.call(document.querySelectorAll('[data-lead], .calc, .inline-cta'));
    var vis = new Set(), scrolled = false;
    function upd() { mcta.classList.toggle('on', scrolled && vis.size === 0); }
    var io = new IntersectionObserver(function (es) { es.forEach(function (e) { e.isIntersecting ? vis.add(e.target) : vis.delete(e.target); }); upd(); });
    forms.forEach(function (f) { io.observe(f); });
    window.addEventListener('scroll', function () { var s = window.pageYOffset > 900; if (s !== scrolled) { scrolled = s; upd(); } }, { passive: true });
  }

  /* ---------- kilde (ingen cookies/lagring: læses kun fra den aktuelle side) ---------- */
  var qs = new URLSearchParams(location.search);
  function src(k) { return qs.get(k) || ''; }
  var ref = (document.referrer && document.referrer.indexOf(location.host) === -1) ? document.referrer : '';

  /* ---------- lead-formularer ---------- */
  document.querySelectorAll('[data-lead]').forEach(initLead);

  function initLead(box) {
    var form = box.querySelector('form');
    var t0 = Date.now();
    var steps = box.querySelectorAll('.lead-step');
    var dots = box.querySelectorAll('.steps li');
    var $ = function (n) { return form.elements[n]; };
    var stopDemo = demoPlaceholder($('adresse'));
    initAC(box, $);

    function go(n) {
      steps.forEach(function (s) { s.classList.toggle('on', s.getAttribute('data-step') === String(n)); });
      dots.forEach(function (d, i) { d.classList.toggle('on', i < n); });
      var lbl = box.querySelector('[data-step-lbl]');
      if (lbl) { lbl.textContent = n === 1 ? 'Trin 1 af 2 · Adresse' : 'Trin 2 af 2 · Kontakt'; lbl.hidden = n > 2; }
      var bars = box.querySelector('.steps'); if (bars) bars.hidden = n > 2;
      box.classList.toggle('is-step2', n === 2);
      var first = box.querySelector('.lead-step.on input:not([type=hidden]):not(.hp input), .lead-step.on h2, .lead-step.on .lead-title');
      if (n > 1 && first) { try { first.focus({ preventScroll: true }); } catch (e) {} }
      var r = box.getBoundingClientRect();
      if (r.top < 0 || r.top > window.innerHeight * 0.5) window.scrollTo({ top: r.top + window.pageYOffset - 90, behavior: 'smooth' });
    }

    function bad(el, on, msgId) {
      if (el && el.classList) el.classList.toggle('bad', !!on);
      if (el && el.setAttribute) el.setAttribute('aria-invalid', on ? 'true' : 'false');
      var m = msgId && box.querySelector('[data-err="' + msgId + '"]');
      if (m) m.classList.toggle('on', !!on);
      return !on;
    }

    function v1() {
      var ok = true;
      if (box.classList.contains('ac-on') && !/^\d{4}$/.test($('postnr').value.trim())) {
        if (!/\d/.test($('adresse').value)) { return bad($('adresse'), true, 'adresse'); } /* mangler husnummer: bliv i forslagslisten */
        /* adresse skrevet uden at vælge fra listen: vis postnr./by, så man kan skrive selv */
        box.classList.remove('ac-on'); box.classList.add('pc-on');
      }
      ok = bad($('adresse'), $('adresse').value.trim().length < 4 || !/\d/.test($('adresse').value), 'adresse') && ok;
      ok = bad($('postnr'), !/^\d{4}$/.test($('postnr').value.trim()), 'postnr') && ok;
      return ok;
    }
    function v2() {
      var ok = true;
      ok = bad($('boligtype'), !$('boligtype').value, 'boligtype') && ok;
      ok = bad($('navn'), !/^\S{2,}\s+\S.*$/.test($('navn').value.trim()), 'navn') && ok;
      ok = bad($('email'), !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test($('email').value.trim()), 'email') && ok;
      var tlf = $('telefon').value.replace(/\D/g, '');
      ok = bad($('telefon'), tlf.length < 8, 'telefon') && ok;
      var c = $('samtykke_kontakt');
      ok = bad(c, !c.checked, 'samtykke') && ok;
      if (c.closest('.consent')) c.closest('.consent').classList.toggle('bad', !c.checked);
      return ok;
    }

    var next = box.querySelector('[data-next]');
    if (next) next.addEventListener('click', function () {
      if (!v1()) { var f = box.querySelector('.lead-step.on .bad'); if (f) f.focus(); return; }
      var chip = box.querySelector('[data-chip]');
      if (chip) chip.textContent = $('adresse').value.trim() + ', ' + $('postnr').value.trim() + ' ' + $('by').value.trim();
      if (stopDemo) stopDemo();
      go(2);
    });
    var back = box.querySelector('[data-back]');
    if (back) back.addEventListener('click', function () { go(1); });

    /* Enter i trin 1 går videre i stedet for at sende */
    box.querySelectorAll('.lead-step[data-step="1"] input').forEach(function (i) {
      i.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); next && next.click(); } });
    });
    /* fjern fejl, mens man retter */
    form.addEventListener('input', function (e) { if (e.target.classList.contains('bad')) bad(e.target, false, e.target.name === 'samtykke_kontakt' ? 'samtykke' : e.target.name); });

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (box.querySelector('.lead-step.on').getAttribute('data-step') === '1') { next && next.click(); return; }
      if (!v2()) { var f = box.querySelector('.lead-step.on .bad'); if (f) f.focus(); return; }
      /* simpelt spam-filter: honeypot + mindst 3 sekunder på siden */
      if ($('hp_besked').value || Date.now() - t0 < 3000) { go(3); return; }

      var submit = form.querySelector('[type=submit]');
      submit.disabled = true; var txt = submit.innerHTML; submit.textContent = 'Sender …';
      var errBox = box.querySelector('[data-err="send"]');
      if (errBox) errBox.classList.remove('on');

      var p = new URLSearchParams();
      var navn = $('navn').value.trim().replace(/\s+/g, ' '), sp = navn.indexOf(' ');
      var fn = navn.slice(0, sp), ln = navn.slice(sp + 1);
      p.append('adresse', $('adresse').value.trim() + ', ' + $('postnr').value.trim() + ' ' + $('by').value.trim());
      p.append('postnr', $('postnr').value.trim());
      ['vejnavn', 'husnr', 'etage', 'doer', 'kommunekode', 'adresse_id'].forEach(function (k) { if ($(k) && $(k).value) p.append(k, $(k).value); });
      p.append('by', $('by').value.trim());
      p.append('boligtype', $('boligtype').value);
      p.append('fornavn', fn); p.append('efternavn', ln); p.append('fulde_navn', fn + ' ' + ln);
      p.append('email', $('email').value.trim());
      p.append('landekode', $('landekode').value);
      p.append('telefon', $('telefon').value.replace(/\D/g, ''));
      p.append('samtykke_kontakt', '1');
      p.append('samtykke_tekst', box.querySelector('[data-consent-text]').textContent.replace(/\s+/g, ' ').trim());
      p.append('nyhedsbrev', '0');
      p.append('tidspunkt', new Date().toISOString());
      p.append('side', location.href.split('#')[0]);
      p.append('henvisning', ref);
      ['utm_source', 'utm_medium', 'utm_campaign', 'gclid'].forEach(function (k) { p.append(k, src(k)); });
      if (!src('utm_source')) p.set('utm_source', 'ejendomsvurdering.dk');

      function ok() {
        go(3);
      }
      function fail(msg) {
        submit.disabled = false; submit.innerHTML = txt;
        if (errBox) { errBox.textContent = msg; errBox.classList.add('on'); }
      }

      /* Form-urlencoded = "simple request": ingen CORS-preflight. Endpointet sender CORS-headere, så svaret kan læses.
         Tak vises kun, når serveren har kvitteret. Ved netværksfejl prøves én gang til. */
      var FEJL = 'Vi kunne ikke sende din forespørgsel. Prøv igen om lidt, eller skriv til kontakt@ejendomsvurdering.dk.';
      function send(forsoeg) {
        fetch(LEAD_ENDPOINT, { method: 'POST', body: p, mode: 'cors', credentials: 'omit' })
          .then(function (r) {
            if (r.ok) return ok();
            return r.json().then(function (j) { fail((j && j.message) || FEJL); }, function () { fail(FEJL); });
          })
          .catch(function () {
            if (navigator.onLine === false) return fail('Du ser ud til at være offline. Tjek forbindelsen, og prøv igen.');
            if (forsoeg < 1) return setTimeout(function () { send(forsoeg + 1); }, 1200);
            fail(FEJL);
          });
      }
      send(0);
    });
  }

  /* ---------- levende placeholder: skriver og sletter eksempeladresser ---------- */
  function demoPlaceholder(input) {
    if (!input || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) return function () {};
    var base = input.getAttribute('placeholder'), i = Math.floor(Math.random() * DEMO.length), pos = 0, dir = 1, t = null, stopped = false;
    function tick() {
      if (stopped) return;
      if (document.activeElement === input || input.value) { input.setAttribute('placeholder', base); t = setTimeout(tick, 600); return; }
      var word = DEMO[i], delay;
      pos += dir;
      input.setAttribute('placeholder', 'fx ' + word.slice(0, pos) + (pos < word.length || dir < 0 ? '|' : ''));
      if (dir > 0) delay = 55 + Math.random() * 70;
      else delay = 28;
      if (dir > 0 && pos >= word.length) { dir = -1; delay = 1900; }
      else if (dir < 0 && pos <= 0) { dir = 1; i = (i + 1) % DEMO.length; delay = 450; }
      t = setTimeout(tick, delay);
    }
    t = setTimeout(tick, 900);
    input.addEventListener('focus', function () { input.setAttribute('placeholder', base); });
    return function () { stopped = true; clearTimeout(t); input.setAttribute('placeholder', base); };
  }

  /* Adresse fra Adressevælgeren: vej -> husnummer -> etage/dør, kun rigtige adresser */
  function initAC(box, $) {
    var input = $('adresse'), list = box.querySelector('.ac-list');
    if (!input || !list || !window.fetch) { box.classList.add('pc-on'); return; }
    if (!AV_TOKEN) { box.classList.add('pc-on'); return; }
    box.classList.add('ac-on');
    var items = [], idx = -1, timer = null, ctrl = null, seq = 0, failed = false, touch = false;
    var esc = function (t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };

    var cache = {};
    function soeg(t) {
      if (ctrl) ctrl.abort();
      if (cache[t]) return Promise.resolve(cache[t]);
      ctrl = window.AbortController ? new AbortController() : null;
      var sig = ctrl ? ctrl.signal : undefined;
      function hent(forsoeg) {
        return fetch(AV_URL + '?tekst=' + encodeURIComponent(t) + '&token=' + encodeURIComponent(AV_TOKEN), { signal: sig })
          .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
          .then(function (j) { var f = (j && j.fund) || []; cache[t] = f; return f; })
          .catch(function (e) {
            if ((e && e.name === 'AbortError') || forsoeg >= 2) throw e;
            return new Promise(function (ok) { setTimeout(ok, 500 * (forsoeg + 1)); }).then(function () { return hent(forsoeg + 1); });
          });
      }
      return hent(0);
    }
    function parseTitel(t) {
      var d = String(t).split(',').map(function (x) { return x.trim(); }).filter(Boolean);
      var last = d.pop() || '', m = last.match(/^(\d{4})\s+(.+)$/);
      var first = d.shift() || '', v = first.match(/^(.*?)\s+(\d+\s?[A-Za-zÆØÅæøå]?)$/);
      var unitTxt = d.join(', '), e = unitTxt.match(/^(kl\d*|st|\d{1,3})\.?\s*(.*)$/i);
      return { street: first, vejnavn: v ? v[1] : first, husnr: v ? v[2].replace(/\s/g, '') : '', postnr: m ? m[1] : '', by: m ? m[2] : last,
               unit: unitTxt, etage: e ? e[1] : '', doer: e ? (e[2] || '') : '' };
    }
    function map(x) {
      if (!x || !x.titel) return null;
      if (x.type === 'navngivenvejpostnummer' || x.type === 'vejnavn') {
        return { kind: 'vej', titel: x.titel, vejnavn: x.vejnavn || x.titel, postnr: x.postnr || '', by: x.postdistrikt || '', street: x.vejnavn || x.titel, n: x.antal_husnumre };
      }
      var a = parseTitel(x.titel);
      a.titel = x.titel; a.id = x.id || ''; a.kind = x.type === 'husnummer' ? 'opgang' : 'adr';
      return a.husnr ? a : null;
    }
    function nat(a, b) { return (parseInt(a.husnr, 10) - parseInt(b.husnr, 10)) || a.husnr.localeCompare(b.husnr, 'da') || a.postnr.localeCompare(b.postnr); }

    function close() { list.hidden = true; input.setAttribute('aria-expanded', 'false'); idx = -1; input.removeAttribute('aria-activedescendant'); }
    function msg(t) { list.classList.remove('ac-grid', 'ac-units'); list.innerHTML = '<li class="ac-empty">' + t + '</li>'; list.hidden = false; }
    function render(q, hint, mode) {
      list.classList.toggle('ac-grid', !!mode); list.classList.toggle('ac-units', mode === 'unit');
      var words = (q || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&').split(/[\s,]+/).filter(Boolean);
      var re = words.length ? new RegExp('(' + words.join('|') + ')', 'gi') : null;
      var head = hint ? '<li class="ac-hint" aria-hidden="true">' + hint + '</li>' : '';
      list.innerHTML = head + items.map(function (a, n) {
        var attrs = 'role="option" id="' + list.id + '-' + n + '" data-i="' + n + '"';
        if (mode === 'hus') return '<li ' + attrs + ' aria-label="' + esc(a.titel) + '">' + esc(a.husnr) + '</li>';
        if (mode === 'unit') return '<li ' + attrs + ' aria-label="' + esc(a.titel) + '">' + esc(a.unit || 'Ingen etage/dør') + '</li>';
        var st = esc(a.kind === 'vej' ? a.vejnavn : (a.street + (a.unit ? ', ' + a.unit : ''))); if (re) st = st.replace(re, '<b>$1</b>');
        var tag = a.kind === 'vej' ? '<span class="ac-tag">Vej – vælg og se husnumre</span>' : (a.kind === 'opgang' ? '<span class="ac-tag">Flere boliger – vælg og se lejligheder</span>' : '');
        return '<li ' + attrs + '><span class="ac-st">' + st + '</span><span class="ac-pb">' + esc((a.postnr + ' ' + a.by).trim()) + '</span>' + tag + '</li>';
      }).join('');
      list.hidden = false; input.setAttribute('aria-expanded', 'true');
      if (items.length) mark(0);
      if (mode && touch && document.activeElement === input) input.blur();
    }
    function mark(n) {
      var lis = list.querySelectorAll('[role=option]');
      lis.forEach(function (li, k) { li.classList.toggle('on', k === n); li.setAttribute('aria-selected', k === n ? 'true' : 'false'); });
      idx = n;
      if (lis[n]) { input.setAttribute('aria-activedescendant', lis[n].id); lis[n].scrollIntoView({ block: 'nearest' }); }
    }
    function done(a) {
      input.value = a.street + (a.unit ? ', ' + a.unit : '');
      $('postnr').value = a.postnr; $('by').value = a.by;
      $('vejnavn').value = a.vejnavn; $('husnr').value = a.husnr; $('etage').value = a.etage || ''; $('doer').value = a.doer || '';
      $('kommunekode').value = ''; $('adresse_id').value = a.id || '';
      input.classList.remove('bad'); var em = box.querySelector('[data-err="adresse"]'); if (em) em.classList.remove('on');
      close();
      var nb = box.querySelector('[data-next]'); if (nb) nb.focus();
    }
    function showHouses(v) {
      var my = ++seq;
      input.value = v.vejnavn + ' '; input.focus();
      msg('Henter husnumre på ' + esc(v.vejnavn) + ' …');
      soeg(v.titel).then(function (f) {
        if (my !== seq) return;
        var seen = {};
        items = f.map(map).filter(function (a) { if (!a || a.kind === 'vej' || a.unit || seen[a.titel]) return false; seen[a.titel] = 1; return a.vejnavn === v.vejnavn; }).sort(nat);
        if (!items.length) return msg('Skriv husnummeret på ' + esc(v.vejnavn));
        render('', 'Vælg husnummer – ' + esc(v.vejnavn) + ', ' + esc(v.postnr + ' ' + v.by), 'hus');
      }).catch(function (e) { if (e && e.name !== 'AbortError') msg('Skriv husnummeret på ' + esc(v.vejnavn)); });
    }
    function showUnits(h) {
      var my = ++seq;
      input.value = h.street; input.focus();
      msg('Henter lejligheder i ' + esc(h.street) + ' …');
      soeg(h.titel).then(function (f) {
        if (my !== seq) return;
        var seen = {};
        var u = f.map(map).filter(function (a) { if (!a || a.kind !== 'adr' || seen[a.titel]) return false; seen[a.titel] = 1; return a.street === h.street && a.postnr === h.postnr; });
        if (u.length <= 1) return done(u[0] || h);
        var order = function (a) { var e = (a.etage || '').toLowerCase(); return !a.unit ? -3 : e.indexOf('kl') === 0 ? -2 : e === 'st' ? -1 : parseInt(e, 10) || 0; };
        u.sort(function (a, b) { return order(a) - order(b) || a.doer.localeCompare(b.doer, 'da', { numeric: true }); });
        items = u;
        render('', 'Vælg etage og dør – ' + esc(h.street), 'unit');
      }).catch(function (e) { if (e && e.name !== 'AbortError') done(h); });
    }
    function pick(n) {
      var a = items[n]; if (!a) return;
      if (a.kind === 'vej') return showHouses(a);
      if (a.kind === 'opgang') return showUnits(a);
      done(a);
    }
    function search(q) {
      var my = ++seq;
      soeg(q).then(function (f) {
        if (my !== seq) return;
        var seen = {};
        var res = f.map(map).filter(function (a) { if (!a || seen[a.titel]) return false; seen[a.titel] = 1; return true; });
        var adr = res.filter(function (a) { return a.kind !== 'vej'; }), veje = res.filter(function (a) { return a.kind === 'vej'; });
        items = adr.concat(veje).slice(0, 10);
        if (!items.length) return msg('Ingen adresser fundet. Tjek stavningen – fx “Nørre Voldgade 2”.');
        render(q, adr.length ? '' : 'Vælg vejen – så viser vi husnumrene');
      }).catch(function (e) {
        if (e && e.name === 'AbortError') return;
        if (!failed) { failed = true; close(); box.classList.remove('ac-on'); box.classList.add('pc-on'); }  /* tjenesten svarer ikke: skriv selv */
      });
    }
    input.addEventListener('input', function () {
      ['postnr', 'by', 'adresse_id', 'etage', 'doer', 'husnr', 'vejnavn'].forEach(function (k) { $(k).value = ''; });
      var q = input.value.trim();
      clearTimeout(timer); seq++;
      if (q.length < 2) { close(); return; }
      timer = setTimeout(function () { search(q); }, 160);
    });
    input.addEventListener('focus', function () { if (!list.hidden || !items.length || $('postnr').value) return; list.hidden = false; });
    input.addEventListener('keydown', function (e) {
      if (list.hidden) return;
      var n = list.querySelectorAll('[role=option]').length;
      if (!n) return;
      var grid = list.classList.contains('ac-grid'), step = grid ? 1 : 1;
      if (e.key === 'ArrowDown' || (grid && e.key === 'ArrowRight')) { e.preventDefault(); mark((idx + step) % n); }
      else if (e.key === 'ArrowUp' || (grid && e.key === 'ArrowLeft')) { e.preventDefault(); mark((idx - step + n) % n); }
      else if (e.key === 'Enter' && idx > -1) { e.preventDefault(); e.stopImmediatePropagation(); pick(idx); }
      else if (e.key === 'Escape') { close(); }
    });
    list.addEventListener('mousedown', function (e) { var li = e.target.closest('[data-i]'); if (li) { e.preventDefault(); pick(+li.getAttribute('data-i')); } });
    document.addEventListener('pointerdown', function (e) { if (!list.hidden && !box.querySelector('.ac-wrap').contains(e.target)) close(); });
    input.addEventListener('keydown', function (e) { if (e.key === 'Tab') close(); });
    touch = !!(window.matchMedia && matchMedia('(pointer: coarse)').matches);
    input.addEventListener('focus', function () {
      if (!touch) return;
      setTimeout(function () { var r = input.getBoundingClientRect(); if (r.top > 140) window.scrollTo({ top: r.top + window.pageYOffset - 96, behavior: 'smooth' }); }, 250);
    });
  }

  /* ---------- beregner: ejendomsværdiskat + grundskyld ---------- */
  var calc = document.getElementById('calc');
  if (calc) {
    var cfg = JSON.parse(calc.getAttribute('data-cfg'));
    var fmt = function (n) { return Math.round(n).toLocaleString('da-DK') + ' kr.'; };
    var num = function (el) { return parseFloat(String(el.value).replace(/\./g, '').replace(/\s/g, '').replace(',', '.')) || 0; };
    var out = document.getElementById('calc-out');
    function run() {
      var ev = num(calc.elements.ejendomsvaerdi);
      var gv = num(calc.elements.grundvaerdi);
      var promille = parseFloat(String(calc.elements.promille.value).replace(',', '.')) || 0;
      var pens = calc.elements.pensionist && calc.elements.pensionist.checked;
      var basis = ev * cfg.andel;                       // beregningsgrundlag (80 %)
      var lav = Math.min(basis, cfg.graense);
      var hoj = Math.max(0, basis - cfg.graense);
      var evs = lav * cfg.sats_lav + hoj * cfg.sats_hoj;
      var gs = gv * cfg.andel * promille / 1000;
      if (!ev && !gv) { out.hidden = true; return; }
      out.hidden = false;
      out.querySelector('[data-o="total"]').textContent = fmt(evs + gs);
      out.querySelector('[data-o="md"]').textContent = fmt((evs + gs) / 12);
      out.querySelector('[data-o="basis"]').textContent = fmt(basis);
      out.querySelector('[data-o="evs"]').textContent = fmt(evs);
      out.querySelector('[data-o="gbasis"]').textContent = fmt(gv * cfg.andel);
      out.querySelector('[data-o="gs"]').textContent = fmt(gs);
      var pn = out.querySelector('[data-o="pens"]');
      if (pn) pn.hidden = !pens;
    }
    ['ejendomsvaerdi', 'grundvaerdi'].forEach(function (n) {
      var el = calc.elements[n];
      el.addEventListener('blur', function () { var v = num(el); el.value = v ? Math.round(v).toLocaleString('da-DK') : ''; });
    });
    if (calc.elements.kommune) calc.elements.kommune.addEventListener('change', function () {
      if (this.value) calc.elements.promille.value = String(this.value).replace('.', ',');
      run();
    });
    calc.addEventListener('input', run);
    calc.addEventListener('submit', function (e) { e.preventDefault(); run(); });
  }
})();
