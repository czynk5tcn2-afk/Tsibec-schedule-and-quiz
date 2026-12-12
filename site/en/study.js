/* ... */
(() => {
  'use strict';
  const V = document.documentElement.dataset.v || '';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  // ...
  const sysCalm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let calm = sysCalm;
  const L5 = 'ABCDE';
  /* ... */
  const isMulti = q => Array.isArray(q.ans);
  const isKey = (q, i) => isMulti(q) ? q.ans.includes(i) : i === q.ans;
  const ansL = (q, x = q.ans) => Array.isArray(x) ? x.map(i => L5[i]).join('') : (L5[x] || '—');
  const judge = (q, x) => isMulti(q) ? Array.isArray(x) && x.length === q.ans.length && x.every(i => q.ans.includes(i)) : x === q.ans;
  // ...
  const optCls = (q, i, pick) => { const p = Array.isArray(pick) ? pick.includes(i) : i === pick; return isKey(q, i) ? (isMulti(q) && !p ? 'miss' : 'right') : p ? 'wrong' : 'dim'; };
  const OPT_TAG = { right: 'Correct', miss: 'Missed', wrong: 'Wrong' };
  const optTag = (q, c) => isMulti(q) && OPT_TAG[c] ? `<span class="tag">${OPT_TAG[c]}</span>` : '';
  const multiDiff = (q, pick) => { const miss = q.ans.filter(i => !pick.includes(i)), extra = pick.filter(i => !q.ans.includes(i)); return [miss.length && `Missed ${miss.map(i => L5[i]).join(', ')}`, extra.length && `Wrong ${extra.map(i => L5[i]).join(', ')}`].filter(Boolean).join('，'); };
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const icon = (id, extra = '') => `<svg class="i" ${extra}><use href="#i-${id}"/></svg>`;
  const plain = html => String(html).replace(/<[^>]+>/g, '');
  const AUTHOR = 'Tsibec';
  const CONTACT = 'Report an issue on GitHub';
  const FONT = '/fonts/fredoka-num.woff2';
  const NYA = '/study-img/nya-cry.jpg';

  /* ... */
  let storeWarned = false;
  const rawCache = new Map();
  // English edition shares the origin with the Chinese site, so its progress lives under 'en:' keys.
  const LS = k => 'en:' + k;
  const store = {
    get(k, d) {
      try {
        let v = rawCache.get(k);
        if (v === undefined) { v = localStorage.getItem(LS(k)); if (v != null) rawCache.set(k, v); }
        return v == null ? d : JSON.parse(v);
      } catch (_) { return d; }
    },
    set(k, v) {
      try {
        const s = JSON.stringify(v);
        rawCache.set(k, s);
        localStorage.setItem(LS(k), s);
        onSave?.(k);
        return true;
      } catch (_) {
        if (!storeWarned) { storeWarned = true; setTimeout(() => toast('Could not save progress (private browsing or storage full).', { ms: 6000 }), 0); }
        return false;
      }
    },
    del(k) { rawCache.delete(k); try { localStorage.removeItem(LS(k)); onSave?.(k); } catch (_) {} },
  };
  const ss = {
    get(k) { try { return sessionStorage.getItem(k); } catch (_) { return null; } },
    set(k, v) { try { sessionStorage.setItem(k, v); } catch (_) {} },
  };
  // ...
  const prefs = Object.assign({ welcomed: false, offline: '', offlineV: '', big: false, auto: false, cloze: false, tipX: false, calm: false, sfx: false }, store.get('study:prefs', {}));
  const savePrefs = () => store.set('study:prefs', prefs);
  calm = sysCalm || !!prefs.calm;

  /* ... */
  function spring(k, c) {
    let x = 0, v = 0, t = 0; const dt = 1 / 240, xs = [0];
    while (t < 3) { v += (-k * (x - 1) - c * v) * dt; x += v * dt; t += dt; xs.push(x); if (t > .2 && Math.abs(x - 1) < .002 && Math.abs(v) < .02) break; }
    const step = Math.max(1, Math.floor(xs.length / 44)), pts = [];
    for (let i = 0; i < xs.length; i += step) pts.push(+xs[i].toFixed(3));
    pts.push(1);
    return { e: `linear(${pts.join(',')})`, d: Math.round(t * 1000) };
  }
  const HAS_LINEAR = !!window.CSS?.supports?.('animation-timing-function', 'linear(0, 1)');
  const POP = HAS_LINEAR ? spring(300, 15) : { e: 'cubic-bezier(.3,1.4,.5,1)', d: 520 };
  const SOFT = HAS_LINEAR ? spring(230, 27) : { e: 'cubic-bezier(.2,.9,.3,1)', d: 340 };
  const OUT = 'cubic-bezier(.2,.8,.2,1)', IN = 'cubic-bezier(.5,0,.8,.4)';
  { const R = document.documentElement.style; R.setProperty('--pop', POP.e); R.setProperty('--pop-d', POP.d + 'ms'); R.setProperty('--soft', SOFT.e); R.setProperty('--soft-d', SOFT.d + 'ms'); }
  // ...
  const anim = (el, kf, o) => (!el || calm || !el.animate) ? null : el.animate(kf, Object.assign({ easing: POP.e, duration: POP.d }, o));
  /* ... */
  let ac = null;
  function tone(f, dur, type = 'sine', g = .07, when = 0, to) {
    if (!prefs.sfx) return;
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      if (ac.state === 'suspended') ac.resume();
      const t = ac.currentTime + when, o = ac.createOscillator(), v = ac.createGain();
      o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
      v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(g, t + .012); v.gain.exponentialRampToValueAtTime(.0001, t + dur);
      o.connect(v).connect(ac.destination); o.start(t); o.stop(t + dur + .02);
    } catch (_) {}
  }
  const buzz = p => { if (prefs.sfx) try { navigator.vibrate?.(p); } catch (_) {} };
  const sfx = {
    right(n) { const b = 660 * Math.pow(2, Math.min(n, 12) / 12); tone(b, .12); tone(b * 1.5, .2, 'sine', .06, .07); buzz(10); },
    wrong() { tone(200, .24, 'triangle', .12, 0, 105); buzz([18, 40, 18]); },
    tick(k) { tone(1400 + k * 60, .04, 'square', .018); },
    stamp() { tone(140, .16, 'square', .05, 0, 60); buzz(25); },
    party() { [523, 659, 784, 1047].forEach((f, i) => tone(f, .22, 'triangle', .06, i * .08)); },
    puff() { tone(420, .18, 'sine', .04, 0, 160); },
  };
  function toggleSfx() {
    prefs.sfx = !prefs.sfx; savePrefs();
    $$('[data-sfx]').forEach(b => b.setAttribute('aria-pressed', prefs.sfx)); refreshFoot();
    if (prefs.sfx) { sfx.right(0); buzz(10); }
    toast(prefs.sfx ? 'Sound & haptics enabled 🔔' : 'Sound & haptics muted 🔕', { bottom: true, ms: 2600 });
  }
  // ...
  const wideMQ = matchMedia('(min-width:960px)'), wide = () => wideMQ.matches;
  const progressKey = slug => 'study:' + slug;
  // ...
  // ...
  const loadProgress = slug => {
    // ...
    const p = Object.assign({ a: {}, h: [], best: 0, wrong: [], got: [], tab: 0, last: '', f: null, exam: null, fav: [], mem: [], due: {}, log: {}, miss: {}, cdue: {}, sp: {}, sdue: {} }, store.get(progressKey(slug), {}));
    for (const id of p.wrong) if (!p.due[id]) p.due[id] = [0, 0]; // Legacy missed items: schedule for today
    return p;
  };

  /* ... */
  const SHIFT = 4 * 3600e3;
  const pad2 = n => String(n).padStart(2, '0');
  function dayBase(t = Date.now()) { const d = new Date(t - SHIFT); d.setHours(0, 0, 0, 0); return d; }
  const fmtDay = d => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  const dayKey = t => fmtDay(dayBase(t));
  const inDays = n => { const d = dayBase(); d.setDate(d.getDate() + n); return d.getTime() + SHIFT; };

  /* ... */
  const GAPS = [1, 3, 7];
  // ...
  const CGAPS = [1, 2, 4, 7, 15];
  const isDue = (p, id) => !!p.due[id] && p.due[id][1] <= Date.now();
  function schedWrong(p, id) { p.due[id] = [0, inDays(1)]; }
  function schedRight(p, id) {
    if (!isDue(p, id)) return; // Not yet due for review
    const st = p.due[id][0] + 1;
    if (st >= GAPS.length) delete p.due[id]; else p.due[id] = [st, inDays(GAPS[st])];
  }
  // ...
  // ...
  function regrade(p, qMap, merged) {
    let n = 0, dirty = false;
    // ...
    for (const [old, id] of Object.entries(merged || {})) {
      if (p.a[old] && !p.a[id]) { p.a[id] = p.a[old]; dirty = true; }
      if (p.wrong.includes(old)) { p.wrong = p.wrong.filter(x => x !== old); if (!p.wrong.includes(id)) p.wrong.push(id); dirty = true; }
      if (p.due[old]) { if (!p.due[id]) p.due[id] = p.due[old]; delete p.due[old]; dirty = true; }
      if (p.miss && p.miss[old]) { p.miss[id] = Math.max(p.miss[id] || 0, p.miss[old]); delete p.miss[old]; dirty = true; }
    }
    for (const id of Object.keys(qMap)) if (qMap[id].st === 'stop' && (p.due[id] || p.wrong.includes(id))) { delete p.due[id]; p.wrong = p.wrong.filter(x => x !== id); dirty = true; }
    for (const [id, a] of Object.entries(p.a)) {
      const q = qMap[id];
      if (!q || q.st === 'stop' || !Array.isArray(a)) continue;
      const ok = judge(q, a[0]) ? 1 : 0;
      if (a[1] === ok) continue;
      a[1] = ok; n++;
      if (ok) { p.wrong = p.wrong.filter(x => x !== id); delete p.due[id]; }
      else { if (!p.wrong.includes(id)) p.wrong.push(id); p.due[id] = [0, 0]; }
    }
    return [n, dirty || n > 0];
  }
  const dueIds = (p, qMap) => Object.keys(p.due).filter(id => isDue(p, id) && (!qMap || (qMap[id] && qMap[id].st !== 'stop')));
  // ...
  // ...
  const examLeft = slug => { const n = daysToExam(slug); return n == null || n < 0 ? null : n; };
  const hashKey = k => { let h = 0; for (const ch of String(k)) h = (h * 31 + ch.charCodeAt(0)) | 0; return Math.abs(h); };
  // ...
  function capFor(slug, key, from) {
    const n = examLeft(slug); if (!n) return null;
    const lo = Math.max(from, n - 3), hi = n - 1; if (lo > hi) return null;
    return inDays(lo + hashKey(key) % (hi - lo + 1));
  }
  // ...
  function nextDue(slug, key, g, st) {
    const n = examLeft(slug); if (!n) return [st, inDays(g)];
    const g2 = Math.min(g, Math.max(1, Math.floor((n - 1) / 2)));
    if (g2 < n) return g2 < g ? [st, inDays(g2), 2] : [st, inDays(g)];
    const c = capFor(slug, key, 1); return c ? [st, c, 2] : [st, inDays(g), 1];
  }
  // ...
  function dueAt(obj, k, slug = S?.slug) {
    const v = obj[k]; if (!v) return Infinity;
    const n = examLeft(slug); if (v[2] || n == null || v[1] < inDays(n)) return v[1];
    return capFor(slug, k, 0) ?? v[1];
  }
  // ...
  const dueKeys = (obj, slug = S?.slug) => examDone(slug) ? [] : Object.keys(obj || {}).filter(k => dueAt(obj, k, slug) <= Date.now());
  // ...
  // ...
  // ...
  function rateMem(due, list, key, k, slug = S.slug) {
    if (k === 2) {
      const v = due[key];
      if (!v) due[key] = nextDue(slug, key, CGAPS[0], 0);
      else if (dueAt(due, key, slug) <= Date.now()) {
        const st = v[0] + 1, c = st === CGAPS.length && examLeft(slug) > 3 ? capFor(slug, key, 1) : null;
        if (st < CGAPS.length) due[key] = nextDue(slug, key, CGAPS[st], st); else if (c) due[key] = [st, c, 3]; else delete due[key];
      }
      if (list.includes(key)) return 0;
      list.push(key); return 1;
    }
    const n = examLeft(slug); due[key] = n != null && n <= 1 ? [0, inDays(0)] : nextDue(slug, key, 1, 0); // Keep due today if exam is tomorrow
    const i = list.indexOf(key); if (i < 0) return 0;
    list.splice(i, 1); return -1;
  }
  const dayText = t => t <= inDays(0) ? 'Today' : t === inDays(1) ? 'Tomorrow' : t === inDays(2) ? 'In 2d' : (d => `${d.getMonth() + 1}/${d.getDate()} `)(dayBase(t));
  // ...
  function memTag(due, list, key, slug = S?.slug) {
    const d = due[key], has = list.includes(key);
    if (!d || examDone(slug)) return has ? '<span class="mtag m-ok">✓ Mastered</span>' : '';
    const t = dueAt(due, key, slug);
    if (t <= Date.now()) return `<span class="mtag m-due">📅 Due ${d[2] === 3 ? 'Pre-Exam' : 'Today'}</span>`;
    if (d[2] === 1) return `<span class="mtag m-ok">✓ Reviewed before exam</span>`;
    if (d[2] === 3) return `<span class="mtag m-on">🎯 Pre-exam · ${dayText(t)}</span>`;
    const early = d[2] === 2 || t !== d[1] ? '⏰ ' : '';
    return has ? `<span class="mtag m-on">✅ R${d[0] + 1}/${CGAPS.length} · ${early}${dayText(t)}</span>` : `<span class="mtag m-re">🤔 ${early}${dayText(t)}</span>`;
  }
  // ...
  const againText = (v, verb) => v[2] === 1 ? 'Pre-exam review done ✓' : v[2] === 3 ? `All 5 rounds done; pre-exam on ${dayText(v[1])} 🎯` : `${verb} ${dayText(v[1])}`;
  const miniRateHTML = attrs => `<span class="mini-rate" role="group" aria-label="Rate recall"><button class="mr r0" type="button" data-r="0" ${attrs}>😵 Forgot</button><button class="mr r1" type="button" data-r="1" ${attrs}>🤔 Fuzzy</button><button class="mr r2" type="button" data-r="2" ${attrs}>✅ Got it</button></span>`;
  const mix = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  // ...
  function deckEndHTML(D, unit, due) {
    const [miss, fuzzy, got] = D.n, tmr = inDays(1), nT = examDone(S.slug) ? 0 : Object.keys(due).filter(k => dueAt(due, k) <= tmr).length;
    return `<div class="empty deck-end">${ART.deck}<b class="h">Finished ${D.keys.length} ${unit}!</b>${miss + fuzzy + got ? ` Got ${got}, Fuzzy ${fuzzy}, Forgot ${miss}.` : ''}${nT ? `<br>📅 <b class="num">${nT}</b> ${unit} scheduled for tomorrow.` : ''}<br>
        <button class="btn btn-b" type="button" id="deckAgain">Shuffle Again 🎲</button></div>`;
  }
  // ...
  const HOW_EBB = `<p><b>🧠 Spaced Repetition</b>: Items are scheduled on days <b>2, 4, 8, 15, 30</b>, and compressed automatically as your exam approaches.</p>
    <ul><li>Rate each item: <b>😵 Forgot</b> / <b>🤔 Fuzzy</b> / <b>✅ Got it</b>.</li></ul>`;
  const HOW_CARD = `${HOW_EBB}<p><b>🎲 Shuffled Flashcards</b>: Recall before flipping; missed cards return at the end of the deck.</p>`;
  const HOW_SUBJ = `${HOW_EBB}<p><b>🎲 Shuffled Recitation</b>: Recite key points, reveal, and tap points you remembered.</p>`;
  const deckRender = () => (S.deck.kind === 'subj' ? renderSDeck : renderDeck)($('#panel'));
  // ...
  const deckTab = D => D.kind === 'subj' ? (D.sos ? 4 : 3) : 0;

  /* ... */
  function logDay(p, k, by = 1) {
    const key = dayKey(), L = p.log[key] || (p.log[key] = {});
    L[k] = Math.max(0, (L[k] || 0) + by);
    const keys = Object.keys(p.log).sort(); while (keys.length > 60) delete p.log[keys.shift()];
  }

  /* ... */
  document.body.insertAdjacentHTML('beforeend', `
    <div class="scrim" id="scrim"></div>
    <div class="sheet" id="sheet" role="dialog" aria-modal="true" aria-labelledby="sheetTitle"></div>
    <div class="verdict" id="verdict" role="status" aria-live="polite"><div class="v-card" id="verdictIn"></div></div>
    <div class="exam" id="exam" role="dialog" aria-modal="true" aria-label="Self-Test Exam"></div>
    <div class="cheer" id="cheer" role="dialog" aria-modal="true" aria-labelledby="cheerT"><div class="cheer-card" id="cheerCard">
      <div class="cheer-big num" id="cheerBig"></div><h2 id="cheerT"></h2><p id="cheerP"></p>
      <button class="btn btn-b" type="button" id="cheerOk">Keep Going</button></div></div>
    <div class="toast" id="toast" role="status"><span id="toastText"></span><button type="button" id="toastBtn" hidden></button></div>
    <canvas id="cf" aria-hidden="true"></canvas>
    <button class="to-top" id="toTop" type="button" aria-label="Back to top" hidden>${icon('up')}</button>`);
  // ...
  const VERD = $('#verdict');
  function placeVerdict() {
    const nav = wide() && $('#quiz') && $('#qnav'); // Wide layout: place between prompt and Prev/Next
    if (nav) { if (VERD.nextElementSibling !== nav) nav.before(VERD); }
    else if (VERD.parentElement !== document.body) document.body.append(VERD);
  }
  wideMQ.addEventListener?.('change', () => { if (!VERD.isConnected || VERD.parentElement === document.body || $('#quiz')) placeVerdict(); });
  if (prefs.big) document.body.classList.add('big');
  if (prefs.calm) document.body.classList.add('calm');
  if (prefs.cloze) document.body.classList.add('cloze');

  const scrim = $('#scrim'), sheet = $('#sheet');

  /* ... */
  let ignorePop = false;
  const anyLayer = () => sheet.classList.contains('on') || $('#exam').classList.contains('on') || $('#cheer').classList.contains('on');
  function pushLayer() { if (!history.state?.studyLayer) try { history.pushState({ studyLayer: 1 }, ''); } catch (_) {} }
  // ...
  // ...
  // ...
  function releaseLayer() { setTimeout(() => { if (anyLayer()) return; restoreFocus(); if (!ignorePop && history.state?.studyLayer) selfBack(); }, 0); }
  let returnFocus = null;
  // ...
  function rememberFocus() { if (!anyLayer() && !document.activeElement?.closest('#sheet,#exam,#cheer')) returnFocus = document.activeElement; }
  function restoreFocus() {
    const el = returnFocus; returnFocus = null;
    if (!el || el === document.body) return;
    (el.isConnected ? el : el.id && document.getElementById(el.id))?.focus({ preventScroll: true });
  }
  addEventListener('popstate', () => {
    if (ignorePop) { ignorePop = false; syncHistory(); const f = afterPop; afterPop = null; setTimeout(() => { history.scrollRestoration = 'auto'; f?.(); }); return; } // Programmatic back step: resync URL after pop
    if ($('#cheer').classList.contains('on')) closeCheer();
    else if (sheet.classList.contains('on')) closeSheet();
    else if ($('#exam').classList.contains('on')) askLeaveExam();
    else if (document.body.classList.contains('focus') && !history.state?.studyFocus) leaveFocus(true); // Back button during focus mode leaves focus first
    if (anyLayer()) pushLayer();
  });
  /* ... */
  const TAB_SLUG = ['kaodian', 'gaopin', 'shuati', 'beisong', 'jiuji'];
  const TAB_NAME = ['Cards', 'High-Yield', 'Quiz', 'Recite', 'Cram'];
  const tabOf = sub => TAB_SLUG.indexOf(sub || '');
  const hashFor = (slug, tab) => '#' + slug + (tab >= 0 ? '/' + TAB_SLUG[tab] : '');
  let histT = 0;
  // ...
  function selfBack() { ignorePop = true; history.scrollRestoration = 'manual'; history.back(); }
  // ...
  let afterPop = null;
  function whenSettled(fn) { setTimeout(() => { if (ignorePop) afterPop = fn; else fn(); }, 0); }
  function syncHistory() { if (!histT) histT = setTimeout(runHistory, 0); }
  function runHistory() {
    histT = 0;
    if (!S || !$('#tabbar') || ignorePop) return; // popstate fires again after programmatic back
    const st = history.state || {};
    if (st.studyLayer && anyLayer()) return; // Keep sheet history while a layer is open
    const focus = document.body.classList.contains('focus');
    if (st.studyFocus && !focus) { selfBack(); return; }
    const want = hashFor(S.slug, S.p.tab), cur = location.hash;
    if (cur !== want) {
      if (S.p.tab < 0 && st.sub) { selfBack(); return; }
      if (S.p.tab >= 0 && cur === hashFor(S.slug, -1)) history.pushState({ sub: 1 }, '', want);
      else history.replaceState(st.sub ? { sub: 1 } : null, '', want);
    } else if (S.p.tab >= 0 && !st.sub) { history.replaceState(null, '', hashFor(S.slug, -1)); history.pushState({ sub: 1 }, '', want); }
    if (focus && !history.state?.studyFocus) history.pushState({ sub: 1, studyFocus: 1 }, '', want);
  }

  let sheetClose = null;
  function openSheet(html, onClose) {
    rememberFocus(); pushLayer();
    sheet.onclick = null; // Clear click handler from previous sheet
    sheet.innerHTML = '<div class="grip"></div><button class="sheet-x" type="button" data-close aria-label="Close">' + icon('x') + '</button>' + html;
    scrim.classList.add('on'); sheet.classList.add('on'); sheet.scrollTop = 0;
    sheetClose = onClose || null;
    tblFadeAll(sheet);
    setTimeout(() => (sheet.querySelector('[data-focus]') || sheet.querySelector('button'))?.focus({ preventScroll: true }), 60);
  }
  function confirmSheet(title, body, okText, okCls, cancelText, onOk) {
    openSheet(`<h2 id="sheetTitle">${title}</h2>${body}<div class="acts"><button class="btn ${okCls}" type="button" id="cfOk">${okText}</button><button class="btn btn-ghost" type="button" data-close data-focus>${cancelText}</button></div>`);
    $('#cfOk').onclick = () => { closeSheet(); onOk(); };
  }
  function closeSheet() {
    if (!sheet.classList.contains('on')) return;
    scrim.classList.remove('on'); sheet.classList.remove('on');
    const f = sheetClose; sheetClose = null; f && f();
    releaseLayer();
  }
  scrim.addEventListener('click', closeSheet);
  sheet.addEventListener('click', e => { if (e.target.closest('[data-close]')) closeSheet(); });
  addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    if ($('#cheer').classList.contains('on')) closeCheer();
    else if (sheet.classList.contains('on')) closeSheet();
    else if (document.body.classList.contains('has-verdict')) $('#vClose')?.click(); // Close verdict sheet first
    else if (document.body.classList.contains('focus') && !$('#exam').classList.contains('on')) leaveFocus(false);
  });

  let toastTimer;
  function toast(text, opt = {}) {
    const t = $('#toast'), b = $('#toastBtn');
    $('#toastText').textContent = text;
    t.classList.toggle('y', !!opt.y);
    t.classList.toggle('bt', !!opt.bottom);
    if (opt.action) { b.hidden = false; b.textContent = opt.action[0]; b.onclick = () => { t.classList.remove('on'); opt.action[1](); }; }
    else { b.hidden = false; b.textContent = 'Got it'; b.onclick = () => t.classList.remove('on'); }
    t.classList.remove('on'); void t.offsetWidth; t.classList.add('on');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('on'), opt.ms || 3200);
  }

  const COLS = ['#FFD43B', '#FF6B6B', '#38D9A9', '#4DABF7', '#9775FA', '#FF9F43'];
  const GOLD = ['#FFD43B', '#F0B000', '#FFE066', '#FCC419', '#FFF3BF'];
  /* ... */
  const BACK = { '#FFD43B': '#E0B21A', '#FF6B6B': '#D94848', '#38D9A9': '#1FAF85', '#4DABF7': '#2B86CF', '#9775FA': '#7452D6', '#FF9F43': '#D97E26', '#F0B000': '#C48F00', '#FFE066': '#E5C23E', '#FCC419': '#D9A300', '#FFF3BF': '#E8D893' };
  const CF = (() => {
    const cv = $('#cf'), ctx = cv.getContext && cv.getContext('2d'); let W = 0, H = 0, parts = [], running = false, last = 0;
    if (!ctx) return { burst() {}, rain() {} };
    const size = () => { const d = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight; cv.width = W * d; cv.height = H * d; cv.style.width = W + 'px'; cv.style.height = H + 'px'; ctx.setTransform(d, 0, 0, d, 0, 0); };
    addEventListener('resize', size); size();
    const SH = ['dot', 'sq', 'ring', 'star', 'tri', 'dot', 'sq'];
    function add(x, y, o) {
      const a = o.angle ?? (-Math.PI / 2 + (Math.random() - .5) * o.spread), sp = o.speed * (.5 + Math.random() * .7);
      parts.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: o.g || 1400, s: 7 + Math.random() * 7, sh: SH[Math.random() * SH.length | 0], col: o.cols[Math.random() * o.cols.length | 0],
        rot: Math.random() * 6.28, vr: (Math.random() - .5) * 9, fl: Math.random() * 6.28, vf: 5 + Math.random() * 9, sway: (Math.random() - .5) * 60, life: -(o.delay || 0), max: 1.4 + Math.random() * .8, line: Math.random() < .4 });
    }
    function shape(p) {
      const s = p.s, h = s / 2; ctx.beginPath();
      if (p.sh === 'dot') ctx.arc(0, 0, h, 0, 6.283);
      else if (p.sh === 'sq') { if (ctx.roundRect) ctx.roundRect(-h, -h, s, s, s * .3); else ctx.rect(-h, -h, s, s); }
      else if (p.sh === 'ring') { ctx.arc(0, 0, h, 0, 6.283); ctx.moveTo(h * .45, 0); ctx.arc(0, 0, h * .45, 0, 6.283, true); }
      else if (p.sh === 'star') { for (let i = 0; i < 8; i++) { const r = i % 2 ? h * .38 : h * 1.15, a = i * Math.PI / 4; ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } ctx.closePath(); }
      else { ctx.moveTo(0, -h); ctx.lineTo(h, h * .8); ctx.lineTo(-h, h * .8); ctx.closePath(); }
    }
    function frame(t) {
      const dt = Math.min(.033, (t - last) / 1000 || .016); last = t;
      ctx.clearRect(0, 0, W, H);
      parts = parts.filter(p => p.life < p.max && p.y < H + 40);
      for (const p of parts) {
        p.life += dt; if (p.life < 0) continue;
        p.vx *= Math.exp(-2.4 * dt); p.vy += p.g * dt; p.vy *= Math.exp(-1.2 * dt); if (p.vy > 300) p.vy = 300;
        p.x += (p.vx + Math.sin(p.fl) * p.sway * .4) * dt; p.y += p.vy * dt; p.rot += p.vr * dt; p.fl += p.vf * dt;
        const f = Math.cos(p.fl);
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.scale(1, Math.max(.08, Math.abs(f)));
        ctx.globalAlpha = Math.max(0, Math.min(1, (p.max - p.life) / .35));
        shape(p); ctx.fillStyle = f < 0 ? (BACK[p.col] || p.col) : p.col; ctx.fill('evenodd');
        if (p.line) { ctx.lineWidth = 1.8; ctx.strokeStyle = '#1E1E24'; ctx.stroke(); }
        ctx.restore();
      }
      if (parts.length) requestAnimationFrame(frame); else { running = false; ctx.clearRect(0, 0, W, H); cv.classList.remove('on'); }
    }
    const go = () => { if (parts.length > 400) parts.splice(0, parts.length - 400); if (!running) { running = true; cv.classList.add('on'); last = performance.now(); requestAnimationFrame(frame); } };
    return {
      burst(x, y, n = 14, o = {}) { if (calm) return; for (let k = 0; k < n; k++) add(x, y, { speed: o.speed || 560, spread: o.spread ?? 2.4, cols: o.cols || COLS }); go(); },
      rain(n = 80, cols = COLS) { if (calm) return; for (let k = 0; k < n; k++) add(Math.random() * W, -20 - Math.random() * 40, { angle: Math.PI / 2 + (Math.random() - .5) * .8, speed: 120 + Math.random() * 160, cols, g: 500, delay: Math.random() * .7 }); go(); },
    };
  })();
  // ...
  const confetti = (x, y, n, spread, cols = COLS) => CF.burst(x, y, n, { cols, spread: Math.min(3, 1.2 + spread / 200), speed: 420 + spread * .6 });
  const rain = (cols) => CF.rain(80, cols || COLS);
  const cheer = $('#cheer');
  function showCheer(big, title, text, c1 = 'var(--y)', c2 = 'var(--c)', party = true, btn = 'Keep Going 🚀') {
    $('#cheerBig').innerHTML = big; $('#cheerT').textContent = title; $('#cheerP').textContent = text; $('#cheerOk').textContent = btn;
    const card = $('#cheerCard'); card.style.setProperty('--cc', c1); card.style.setProperty('--cc2', c2);
    rememberFocus(); cheer.classList.add('on'); pushLayer(); if (party) { rain(); sfx.party(); }
    setTimeout(() => $('#cheerOk').focus({ preventScroll: true }), 80);
  }
  function closeCheer() { if (!cheer.classList.contains('on')) return; cheer.classList.remove('on'); releaseLayer(); }

  // ...
  addEventListener('keydown', e => {
    if (e.key !== 'Tab') return;
    const top = [cheer, sheet, $('#exam')].find(el => el.classList.contains('on'));
    if (!top) return;
    const f = [...top.querySelectorAll('button,a[href],input,select,textarea,[tabindex]:not([tabindex="-1"])')].filter(x => !x.disabled && x.offsetParent !== null);
    if (!f.length) return;
    const i = f.indexOf(document.activeElement);
    if (e.shiftKey ? i <= 0 : i < 0 || i === f.length - 1) { e.preventDefault(); f[e.shiftKey ? f.length - 1 : 0].focus(); }
  });
  $('#cheerOk').onclick = closeCheer;
  cheer.addEventListener('click', e => { if (e.target === cheer) closeCheer(); });

  // ...
  const barTop = () => 0;
  const vhH = () => $('#vh')?.offsetHeight || 0;
  // ...
  const quizTop = () => { const el = $('#cells') || $('#quiz'); return el ? Math.max(0, el.getBoundingClientRect().top + scrollY - vhH() - 6) : 0; };
  const quizTopPx = () => vhH() + 6; // Height of sticky top bar
  const toQuiz = smooth => { const t = quizTop(); if (Math.abs(scrollY - t) > 4) scrollTo({ top: t, behavior: smooth && !calm ? 'smooth' : 'auto' }); };

  // ...
  const toTop = $('#toTop');
  toTop.onclick = () => scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' });
  addEventListener('scroll', () => {
    toTop.hidden = scrollY < 1400;
    const vh = $('#vh'); if (vh) vh.classList.toggle('stuck', scrollY > 4);
  }, { passive: true });

  // ...
  function tblFade(el) {
    const l = el.scrollLeft > 2, r = el.scrollLeft + el.clientWidth < el.scrollWidth - 2;
    el.style.setProperty('--fl', l ? '28px' : '0px'); el.style.setProperty('--fr', r ? '28px' : '0px');
  }
  const tblFadeAll = (root = document) => root.querySelectorAll?.('.tbl').forEach(tblFade);
  let tblRsz = 0;
  document.addEventListener('scroll', e => { if (e.target.classList?.contains('tbl')) tblFade(e.target); }, { capture: true, passive: true });
  addEventListener('resize', () => { clearTimeout(tblRsz); tblRsz = setTimeout(() => tblFadeAll(), 80); });

  /* ... */
  const cache = {};
  // ...
  // ...
  const inflight = {};
  function getJSON(path) {
    if (cache[path]) return Promise.resolve(cache[path]);
    return inflight[path] ||= fetchJSON(path).finally(() => { delete inflight[path]; });
  }
  /* ... */
  const dataHash = path => INDEX?.subjects?.find(s => `/en/study-data/${s.slug}.json` === path)?.h || '';
  const dataURL = path => { const h = dataHash(path); return h ? `${path}?h=${h}` : `${path}?v=${encodeURIComponent(V)}`; };
  const sha12 = async txt => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(txt)))].map(x => x.toString(16).padStart(2, '0')).join('').slice(0, 12);
  async function fetchJSON(path) {
    const h = dataHash(path), url = dataURL(path);
    let fresh = false;
    for (let n = 0; ; n++) {
      let res;
      try { res = await fetch(url, fresh ? { cache: 'reload' } : {}); }
      catch (e) { if (n >= 2) throw e; await new Promise(r => setTimeout(r, 600 * 2 ** n * (.75 + Math.random() * .5))); continue; }
      if (!res.ok) throw new Error(res.status);
      const txt = await res.text();
      if (h && !fresh && globalThis.crypto?.subtle && await sha12(txt) !== h) { fresh = true; n = -1; continue; }
      return (cache[path] = JSON.parse(txt));
    }
  }
  const app = $('#app');
  // ...
  const skelHTML = (kind, text) => `<div class="wrap skel" role="status"><span class="sr">${esc(text)}</span>${kind === 'subject'
    ? '<div class="sk-top"><i class="sk w30"></i><i class="sk w20"></i></div><div class="sk-head"><i class="sk sk-hero"></i><div class="sk-tiles"><i class="sk"></i><i class="sk"></i><i class="sk"></i></div></div><div class="sk-tabs"><i class="sk"></i><i class="sk"></i><i class="sk"></i><i class="sk"></i></div><i class="sk sk-row"></i><i class="sk sk-row"></i>'
    : '<div class="sk-top"><i class="sk w20"></i></div><i class="sk sk-hero"></i><i class="sk sk-search"></i><div class="sk-subs"><i class="sk sk-row"></i><i class="sk sk-row"></i><i class="sk sk-row"></i><i class="sk sk-row"></i></div>'}</div>`;
  let INDEX = null;

  /* ... */
  // ...
  const offlineSize = () => {
    const b = (INDEX?.subjects || []).reduce((n, x) => n + (x.size || 0), 0);
    return b ? `~${Math.max(1, Math.round(b / 1e6 + .1))} MB` : '~1 MB';
  };
  const DISCLAIMER = `<div class="fine"><b>Notes:</b><ol>
    <li>All cards, quizzes, and mock exams here are open-source demonstration samples.</li>
    <li>Progress is stored locally in your browser (<code>localStorage</code>). Use Export/Import to back up or transfer between devices.</li></ol></div>`;
  function showWelcome(first) {
    const canOffline = 'serviceWorker' in navigator && prefs.offline !== 'yes';
    openSheet(`<div class="art"><i></i><i></i><i></i></div>
      <h2 id="sheetTitle">${first ? 'Welcome to Study Studio!' : 'About This Studio 📒'}</h2>
      <p>Explore sample flashcards, high-yield sheets, quizzes, recitation prompts, and timed self-tests 📱</p>
      ${DISCLAIMER}
      ${first && canOffline ? `<p>Download offline cache (${offlineSize()}) to study without internet ✈️</p>` : ''}
      <div class="acts">${first && canOffline
        ? `<button class="btn btn-b" type="button" id="wOff" data-focus>Cache Offline & Start 🚀</button><button class="btn btn-ghost" type="button" id="wGo">Start Online</button>`
        : `<button class="btn btn-b" type="button" data-close data-focus>Got it 👌</button>`}</div>`,
      () => { if (!prefs.welcomed) { prefs.welcomed = true; prefs.news = NEWS.id; savePrefs(); } });
    $('#wOff')?.addEventListener('click', () => { prefs.welcomed = true; prefs.news = NEWS.id; savePrefs(); closeSheet(); enableOffline(); });
    $('#wGo')?.addEventListener('click', () => { prefs.welcomed = true; prefs.news = NEWS.id; if (!prefs.offline) prefs.offline = 'no'; savePrefs(); closeSheet(); toast('Got it — you can enable offline caching anytime in the footer.', { ms: 3600, bottom: true }); });
  }

  function showWeChatWarn(after) {
    openSheet(`<h2 id="sheetTitle">In-app browsers may drop progress ⚠️</h2>
      <p>Built-in in-app browsers often clear local storage without warning, causing study progress to disappear.</p>
      <p><b>Switch to a standard mobile browser</b>: open the menu and choose "Open in Browser", or copy the URL into Chrome, Safari, or Edge.</p>
      <p class="tip">Storage is separate per browser. Tap "Export Current Progress" below to copy your text backup, then paste it into "Import Progress" in your main browser.</p>
      <div class="acts">
        <button class="btn btn-b" type="button" id="wxCopy" data-focus>Copy URL</button>
        <button class="btn btn-ghost" type="button" id="wxExport">Export Current Progress</button>
        <button class="btn btn-ghost" type="button" data-close>Got it</button>
      </div>`, after);
    $('#wxExport').onclick = () => { sheetClose = null; closeSheet(); showExport(); };
    $('#wxCopy').onclick = async () => { const ok = await copyText(location.origin + '/en/'); toast(ok ? 'URL copied 📋' : 'Copy failed — please copy URL manually.', { ms: 4200 }); };
  }

  /* ... */
  function offlineUrls() {
    const v = encodeURIComponent(V);
    return ['/en/', `/en/study.css?v=${v}`, `/en/study.js?v=${v}`, `/en/study-data/index.json?v=${v}`,
      ...(INDEX?.subjects || []).filter(s => !s.pending).map(s => dataURL(`/en/study-data/${s.slug}.json`)),
      '/icons/favicon-v3.svg', NYA, FONT];
  }
  async function swPost(msg) {
    const reg = await navigator.serviceWorker.register('/en/sw.js', { scope: '/en/' });
    const sw = reg.active || (await navigator.serviceWorker.ready).active;
    return new Promise((resolve, reject) => {
      const ch = new MessageChannel();
      const t = setTimeout(() => reject(new Error('timeout')), 60000);
      ch.port1.onmessage = e => { clearTimeout(t); e.data?.ok ? resolve(e.data) : reject(new Error(e.data?.error || 'fail')); };
      sw.postMessage(msg, [ch.port2]);
    });
  }
  async function enableOffline(quiet) {
    if (!('serviceWorker' in navigator)) { toast('Offline caching is not supported in this browser.'); return; }
    if (!quiet) toast('Caching offline assets… ⏳', { ms: 20000 });
    try {
      await swPost({ type: 'STUDY_OFFLINE', urls: offlineUrls() });
      prefs.offline = 'yes'; prefs.offlineV = V; savePrefs();
      if (!quiet) toast('Offline cache ready! ✌️', { y: true });
      refreshFoot();
    } catch (_) {
      if (!quiet) toast('Offline cache failed; try again later.', { ms: 4200 });
    }
  }
  async function disableOffline() {
    try { await swPost({ type: 'STUDY_OFFLINE_OFF' }); } catch (_) {}
    prefs.offline = 'no'; savePrefs(); refreshFoot(); toast('Offline cache cleared 🧹');
  }

  /* ... */
  let xkTaps = 0, xkTimer;
  function footHTML(slug) {
    return `<footer class="foot" id="foot">
      <span class="who" id="who">Study Studio · Sample Demo</span>Progress is saved locally in your browser.
      <div class="tools">
        <button type="button" id="fAbout">About</button>
        ${'serviceWorker' in navigator ? `<button type="button" id="fOff"></button>` : ''}
        <button type="button" id="fBig"></button>
        ${sysCalm ? '' : '<button type="button" id="fCalm"></button>'}
        <button type="button" id="fSfx" data-sfx></button>
        <button type="button" id="fExport">Export Progress</button>
        <button type="button" id="fImport">Import Progress</button>
        ${slug ? `<button type="button" id="fReset">Reset Subject</button>` : ''}
      </div></footer>`;
  }
  function refreshFoot() {
    const o = $('#fOff'); if (o) o.textContent = prefs.offline === 'yes' ? 'Offline: Ready ✅ (Tap to remove)' : `Cache Offline (${offlineSize()})`;
    const b = $('#fBig'); if (b) b.textContent = prefs.big ? 'Text: Large 🔍' : 'Text: Standard';
    const c = $('#fCalm'); if (c) c.textContent = prefs.calm ? 'Motion: Reduced 🐢' : 'Motion: Normal';
    const x = $('#fSfx'); if (x) x.textContent = prefs.sfx ? 'Sound: ON 🔔' : 'Sound: OFF';
  }
  function bindFoot(slug) {
    refreshFoot();
    $('#fAbout').onclick = () => showWelcome(false);
    $('#fExport').onclick = showExport;
    $('#fImport').onclick = showImport;
    const fs = $('#fSync'); if (fs) fs.onclick = showSync;
    const o = $('#fOff');
    if (o) o.onclick = () => {
      if (prefs.offline !== 'yes') { enableOffline(); return; }
      confirmSheet('Remove offline cache?', '<p>Your study progress will not be affected.</p>', 'Remove', 'btn-c', 'Keep', disableOffline);
    };
    $('#fSfx').onclick = toggleSfx;
    const fc = $('#fCalm'); if (fc) fc.onclick = () => {
      prefs.calm = !prefs.calm; savePrefs(); calm = sysCalm || prefs.calm; document.body.classList.toggle('calm', prefs.calm); refreshFoot();
      toast(prefs.calm ? 'Reduced motion enabled 🐢' : 'Normal motion restored ✨');
    };
    $('#fBig').onclick = () => { prefs.big = !prefs.big; savePrefs(); document.body.classList.toggle('big', prefs.big); refreshFoot(); toast(prefs.big ? 'Large text enabled 👀' : 'Standard text restored'); };
    const r = $('#fReset'); if (r) r.onclick = () => {
      confirmSheet('Reset this subject?', '<p>All answers, wrong list, and spaced-repetition state will be cleared.</p>', 'Reset', 'btn-c', 'Cancel', () => {
        store.del(progressKey(slug)); store.del(progressKey(slug) + ':exam'); toast('Subject progress reset.'); renderSubject(slug, true);
      });
    };
    $('#who').onclick = () => {
      xkTaps++; clearTimeout(xkTimer); xkTimer = setTimeout(() => xkTaps = 0, 2500);
      if (xkTaps >= 5) { xkTaps = 0; showCheer('🍀', 'Good Luck!', 'May every educated guess land cleanly!', 'var(--m)', 'var(--y)', true, 'Thanks!'); }
    };
  }

  /* ... */
  const PACK = 'dopamine-study';
  const inWeChat = /MicroMessenger/i.test(navigator.userAgent);
  const okKey = k => { const m = /^study:([a-z]+)(:exam)?$/.exec(k); return !!m && (INDEX?.subjects || []).some(x => x.slug === m[1] && !x.pending); };
  function packData() {
    const data = {};
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const lk = localStorage.key(i), k = lk && lk.startsWith('en:') ? lk.slice(3) : '';
        if (k && okKey(k)) { const v = JSON.parse(localStorage.getItem(lk)); if (v && typeof v === 'object') data[k] = v; }
      }
    } catch (_) {}
    return data;
  }
  // ...
  function packSummary(data) {
    return (INDEX?.subjects || []).filter(x => data['study:' + x.slug] || data['study:' + x.slug + ':exam']).map(x => {
      const p = data['study:' + x.slug] || {};
      const n = Object.keys(p.a || {}).length, w = (p.wrong || []).length;
      return `${x.name}: ${n} answered${w ? `, ${w} wrong` : ''}${data['study:' + x.slug + ':exam'] ? ', exam saved' : ''}`;
    });
  }
  async function copyText(text) {
    try { await navigator.clipboard.writeText(text); return true; } catch (_) {
      try { const t = document.createElement('textarea'); t.value = text; t.style.cssText = 'position:fixed;opacity:0'; document.body.append(t); t.select(); const ok = document.execCommand('copy'); t.remove(); return ok; } catch (_) { return false; }
    }
  }
  function showExport() {
    const data = packData(), sum = packSummary(data);
    if (!sum.length) { toast('No study progress to export yet.'); return; }
    const text = JSON.stringify({ app: PACK, ver: 1, at: Date.now(), site: V, data });
    const name = `study-backup-${dayKey().replace(/-/g, '')}.json`;
    openSheet(`<h2 id="sheetTitle">Export Study Progress 📦</h2>
      <p>Back up your progress before switching devices or clearing browser data.</p>
      <div class="fine"><b>Included in this export:</b><ul class="sum">${sum.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>
      ${inWeChat ? '<p class="tip">File downloads may be blocked inside in-app browsers; use "Copy as Text" instead.</p>' : ''}
      <div class="acts">
        <button class="btn btn-b" type="button" id="exFile" data-focus>Save as File</button>
        <button class="btn btn-ghost" type="button" id="exCopy">Copy as Text (${Math.max(1, Math.round(text.length / 1024))} KB)</button>
      </div>`);
    $('#exFile').onclick = async () => {
      const blob = new Blob([text], { type: 'application/json' });
      // ...
      try {
        const file = new File([blob], name, { type: 'application/json' });
        if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], title: name }); closeSheet(); toast('Exported 📦', { y: true }); return; }
      } catch (e) { if (e?.name === 'AbortError') return; }
      try {
        const url = URL.createObjectURL(blob), a = document.createElement('a');
        a.href = url; a.download = name; document.body.append(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 10000);
        closeSheet(); toast(`Saved ${name} 📦`, { y: true, ms: 4200 });
      } catch (_) { toast('File save failed; try Copy JSON.', { ms: 4200 }); }
    };
    $('#exCopy').onclick = async () => {
      if (await copyText(text)) { closeSheet(); toast('Copied JSON backup to clipboard 📋', { y: true, ms: 5200 }); }
      else toast('Copy failed; try Save JSON File.', { ms: 4200 });
    };
  }
  function showImport() {
    openSheet(`<h2 id="sheetTitle">Import Progress 📥</h2>
      <p>Choose a backup JSON file or paste exported JSON below.</p>
      <div class="acts"><label class="btn btn-b file-btn">Choose File<input type="file" id="imFile" accept=".json,application/json,text/plain"></label></div>
      <textarea class="paste" id="imText" rows="4" placeholder="Or paste exported JSON here" aria-label="Paste exported JSON"></textarea>
      <div class="acts"><button class="btn btn-ghost" type="button" id="imGo">Import Pasted JSON</button></div>`);
    $('#imFile').onchange = async e => {
      const f = e.target.files?.[0]; if (!f) return;
      try { readPack(await f.text()); } catch (_) { toast('Could not read that file'); }
    };
    $('#imGo').onclick = () => { const t = $('#imText').value.trim(); if (!t) { toast('Paste exported JSON first 📋'); return; } readPack(t); };
  }
  function readPack(text) {
    let pack;
    try { pack = JSON.parse(text); } catch (_) { toast('Invalid JSON backup format', { ms: 4200 }); return; }
    const data = {};
    if (pack && pack.app === PACK && pack.data && typeof pack.data === 'object')
      for (const [k, v] of Object.entries(pack.data)) if (okKey(k) && v && typeof v === 'object' && !Array.isArray(v)) data[k] = v;
    const sum = packSummary(data);
    if (!sum.length) { toast('No matching subjects found in backup', { ms: 3600 }); return; }
    const when = pack.at ? new Date(pack.at) : null;
    openSheet(`<h2 id="sheetTitle">Import This Backup?</h2>
      <p>${when ? `Exported on ${when.getMonth() + 1}/${when.getDate()} at ${pad2(when.getHours())}:${pad2(when.getMinutes())}. ` : ''}The subjects below will be <b>replaced</b> with the backup; other subjects stay untouched.</p>
      <div class="fine"><ul class="sum">${sum.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>
      <div class="acts"><button class="btn btn-b" type="button" id="imYes">Import</button><button class="btn btn-ghost" type="button" data-close data-focus>Cancel</button></div>`);
    $('#imYes').onclick = () => {
      const slugs = new Set(Object.keys(data).map(k => k.split(':')[1]));
      let ok = true;
      for (const sl of slugs) { store.del('study:' + sl); store.del('study:' + sl + ':exam'); }
      for (const [k, v] of Object.entries(data)) ok = store.set(k, v) && ok;
      closeSheet();
      toast(ok ? `Imported ${slugs.size} subjects ✅` : 'Some items failed to save (storage full?)', { y: ok, ms: 4200 });
      route();
    };
  }

  /* ... */
  const WEEK = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
  function studyDays(progs) {
    const days = new Set();
    for (const x of INDEX.subjects) if (!x.pending) for (const [d, L] of Object.entries((progs?.[x.slug] || loadProgress(x.slug)).log)) if (L.n || L.mem || L.got || L.ex || L.cr) days.add(d);
    return days;
  }
  function showDayCard() {
    const k = dayKey(), base = dayBase(), tmr = inDays(1);
    const progs = Object.fromEntries(INDEX.subjects.filter(x => !x.pending).map(x => [x.slug, loadProgress(x.slug)]));
    const rows = INDEX.subjects.filter(x => !x.pending).map(x => {
      const p = progs[x.slug];
      return { x, L: p.log[k] || {}, soon: Object.values(p.due).filter(d => d[1] <= tmr).length };
    });
    const sum = f => rows.reduce((n, r) => n + (r.L[f] || 0), 0);
    const n = sum('n'), r = sum('r'), rv = sum('rv'), mem = sum('mem'), got = sum('got'), soon = rows.reduce((t, x) => t + x.soon, 0);
    const exams = rows.filter(x => x.L.ex);
    const any = n || mem || got || exams.length;
    const days = studyDays(progs), d = dayBase(); if (!days.has(k)) d.setDate(d.getDate() - 1);
    let streak = 0; while (days.has(fmtDay(d))) { streak++; d.setDate(d.getDate() - 1); }
    const rate = n ? Math.round(r / n * 100) : null;
    const say = !any ? pick(['No questions answered yet — try a quick 10-question round!', 'Do 10 questions before wrapping up 😌'])
      : n >= 100 ? pick(['Over 100 questions today — impressive! 🫡', 'Exam-ready pace 💪'])
      : rate != null && rate >= 85 ? pick(['Sharp accuracy today 😎', 'Fast and accurate ✨'])
      : rate != null && rate < 60 ? pick(['Missed questions return tomorrow for review 📅', 'Mistakes today become points tomorrow 🫂'])
      : pick(['Good session today — rest up 🌙', 'Steady progress 🌱', 'Take a water break 🥤']);
    const COLOR = Object.fromEntries(Object.entries(SUBJ_COLOR).map(([sl, c]) => [sl, c[0]]));
    const active = rows.filter(x => x.L.n || x.L.ex || x.L.mem || x.L.got);
    // ...
    const logs = INDEX.subjects.filter(x => !x.pending).map(x => progs[x.slug].log);
    const cells = Array.from({ length: 30 }, (_, i) => {
      const d = dayBase(); d.setDate(d.getDate() - 29 + i);
      const key = fmtDay(d), v = logs.reduce((n, L) => { const x = L[key] || {}; return n + (x.n || 0) + (x.mem || 0) + (x.got || 0) + (x.cr || 0) + (x.ex ? 10 : 0); }, 0);
      const lv = !v ? 0 : v < 20 ? 1 : v < 60 ? 2 : v < 120 ? 3 : 4;
      return `<i class="lv${lv}${i === 29 ? ' td' : ''}" title="${d.getMonth() + 1}/${d.getDate()}：${v}"></i>`;
    }).join('');
    openSheet(`<h2 id="sheetTitle" class="sr">Daily Wrap-Up</h2>
      <div class="daycard" id="dayCard">
        <div class="dc-head"><span class="num">${base.getMonth() + 1}/${base.getDate()} · ${WEEK[base.getDay()]}</span><span>Daily Wrap-Up 🌙</span></div>
        ${any ? `<div class="dc-big"><strong class="num">${n}</strong><span>questions${rate != null ? `<br>Accuracy <b class="num">${rate}%</b>` : ''}</span></div>` : '<div class="dc-big none">No questions today</div>'}
        <div class="dc-days"><div class="dc-grid" role="img" aria-label="30-day activity heatmap">${cells}</div><div class="dc-cap"><span>30d ago</span><span>Today</span></div></div>
        <div class="dc-tiles">
          <div><strong class="num">${rv}</strong><small>Reviewed</small></div>
          <div><strong class="num">${mem}</strong><small>Cards</small></div>
          <div><strong class="num">${got}</strong><small>Recited</small></div>
          <div><strong class="num">${streak}</strong><small>Streak</small></div>
        </div>
        ${active.length ? `<div class="dc-subj">${active.map(x => `<div><i style="background:${COLOR[x.x.slug] || 'var(--y)'}"></i><b>${esc(x.x.name)}</b><span class="num">${[
          x.L.n ? `${x.L.n} Q · ${Math.round((x.L.r || 0) / x.L.n * 100)}%` : '',
          x.L.ex ? `Exam ${x.L.ex[0]}/${x.L.ex[1]}` : '',
          !x.L.n && !x.L.ex ? [x.L.mem ? `${x.L.mem} cards` : '', x.L.got ? `${x.L.got} recited` : ''].filter(Boolean).join('，') : ''].filter(Boolean).join('，')}</span></div>`).join('')}</div>` : ''}
        <p class="dc-say">${say}</p>
        ${soon ? `<p class="dc-next"><b class="num">${soon}</b> missed questions due tomorrow 📅</p>` : ''}
      </div>
      <div class="acts">${any ? '<button class="btn btn-b" type="button" data-close data-focus>Done 😴</button>' : '<button class="btn btn-b" type="button" data-close data-focus>Start Practicing ✏️</button>'}</div>
      ${any ? '<p class="dc-tip">Screenshot to save your daily summary 📸</p>' : ''}`);
    if (any && n >= 30) { const c = $('#dayCard').getBoundingClientRect(); setTimeout(() => confetti(c.left + c.width / 2, c.top + 40, 24, 300), 250); }
  }

  /* ... */
  function nightCheck() {
    const h = new Date().getHours();
    if ((h >= 23 || h < 5) && !ss.get('study:night')) { ss.set('study:night', '1'); setTimeout(() => toast('Late night 🌙 Wrap up soon and get some rest.', { y: true, ms: 6000, action: ['Summary', showDayCard] }), 1200); }
  }

  /* ... */
  const SUBJ_DOT = {};
  const SUBJ_COLOR = { weishengfa: ['var(--y)', '#1E1E24'], binglishengli: ['var(--m)', '#0B3D2E'], yaoli: ['var(--b)', '#0B2540'], yixuexinli: ['var(--p)', '#1F1240'], bingli: ['var(--c)', '#3D0A0A'], shenjingshengwu: ['var(--p)', '#1F1240'] };
  // ...
  const EXAM_DAY = { weishengfa: '2026-10-29', yixuexinli: '2026-11-11', shenjingshengwu: '2026-11-21', binglishengli: '2026-11-28', yaoli: '2026-12-29', bingli: '2026-12-31' };
  // ...
  const EXAM_END = { weishengfa: '19:30', yixuexinli: '19:30', shenjingshengwu: '11:00', binglishengli: '15:30', yaoli: '15:30', bingli: '11:00' };
  const examDone = slug => EXAM_DAY[slug] && new Date(`${EXAM_DAY[slug]}T${EXAM_END[slug] || '23:59'}:00+08:00`) < new Date();
  function greeting() {
    const h = new Date().getHours();
    return h < 5 ? 'Burning the midnight oil 🦉' : h < 9 ? 'Good morning ☀️' : h < 12 ? 'Ready for a quick set? ✏️' : h < 14 ? 'Good afternoon 🍚' : h < 18 ? 'Afternoon focus ☕' : h < 23 ? 'Good evening ✨' : 'Late night study 🌙';
  }
  let pendingTaps = 0;
  // ...
  function lastStudied(progs) {
    let best = null;
    for (const s of INDEX.subjects) {
      if (s.pending || examDone(s.slug)) continue;
      const p = progs?.[s.slug] || loadProgress(s.slug), n = Object.keys(p.a).length;
      if (!n || !p.last) continue;
      const k = [p.at || 0, n];
      if (!best || k[0] > best.k[0] || (k[0] === best.k[0] && k[1] > best.k[1])) best = { s, p, k };
    }
    return best;
  }
  const JOKES = [
    'Three classic illusions: not on the test, I know this, I will memorize it tomorrow 🙃',
    'Unreviewed facts are like an appendix: quiet until exam day 😵',
    'Spaced repetition works like medicine: steady doses beat cramming 💊',
    'Calculus: from "I get it" to "wait what happened" 📐',
    'Two hard things in CS: cache invalidation and naming things ⌨️',
    'Red blood cells have no nucleus — zero drama ❤️',
    'Neurons communicate across a tiny synaptic gap 🧠',
    'The liver remembers every late night 😮‍💨',
    'Phagocytes love hugging strangers 🤗',
    'Cardiac myocytes never take a day off 💓',
    '"Just skim this slide" usually means it is on the exam 📝',
    'BP check before finals: 140/90 🩺',
  ];
  let jokeAt = -1;
  // ...
  const SUBJ_ICON = {
    weishengfa: '<path d="M12 4v16M8 20h8M5 7h14"/><path d="M5 7l-2.6 5.5a2.6 2.6 0 005.2 0zM19 7l-2.6 5.5a2.6 2.6 0 005.2 0z"/>',
    binglishengli: '<path d="M2.5 12.5h4.2l2.1-5.5 4.2 11 2.3-5.5h6.2"/>',
    bingli: '<circle cx="12" cy="12" r="8.5"/><circle cx="13.2" cy="10.8" r="2.8"/><path d="M8 15.4h.01M15.8 16.2h.01M8.4 8.6h.01"/>',
    yaoli: '<g transform="rotate(-40 12 12)"><rect x="3" y="8.3" width="18" height="7.4" rx="3.7"/><path d="M12 8.3v7.4"/></g>',
    yixuexinli: '<path d="M4 4.5h16v11.5H9.5L4 20.5z"/><path d="M12 13.4s-3.2-1.9-3.2-3.8a1.7 1.7 0 013.2-.8 1.7 1.7 0 013.2.8c0 1.9-3.2 3.8-3.2 3.8z"/>',
    shenjingshengwu: '<circle cx="8.5" cy="8.5" r="3.2"/><path d="M8.5 5.3V2.5M5.6 7.2L3 5.8M5.7 10.3L3.2 12M10.8 10.8L20 20M16.5 20.3H20v-3.5M14.6 14.6l1.2-2.8M17.3 17.3l2.9-.8"/>',
  };
  // ...
  const daysToExam = slug => { const d = EXAM_DAY[slug]; if (!d) return null; const [y, m, dd] = d.split('-').map(Number); return Math.round((new Date(y, m - 1, dd) - dayBase()) / 864e5); };
  function planHTML(s, fresh) {
    const n = daysToExam(s.slug); if (n == null || n < 0) return '';
    const t = n === 0 ? 'Exam today! 💪' : !fresh ? `<b class="num">${n}</b>d to exam · Review missed items` : `<b class="num">${n}</b>d to exam · <b class="num">${Math.ceil(fresh / n)}</b> Q/day`;
    return `<span class="plan${n <= 3 ? ' near' : ''}">${t}</span>`;
  }
  function subjectHTML(s, p) {
    const [bg, fg] = SUBJ_COLOR[s.slug] || ['var(--y)', '#1E1E24'];
    const dot = SUBJ_DOT[s.slug] || s.name[0];
    if (s.pending) return `<button class="subject pending" type="button" data-pending="${esc(s.name)}"><span class="dot">${esc(dot)}</span><span class="t"><strong>${esc(s.name)}</strong><small>Coming soon — subject materials not compiled yet.</small></span><img class="nya-mini" src="${NYA}" alt="" width="48" height="46"></button>`;
    const cut = new Set(s.cut || []), done = Object.keys((p || loadProgress(s.slug)).a).filter(id => !cut.has(id)).length, total = s.scored || s.quiz, pct = total ? Math.min(100, Math.round(done / total * 100)) : 0;
    const ico = SUBJ_ICON[s.slug] ? `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${SUBJ_ICON[s.slug]}</svg>` : esc(dot);
    return `<a class="subject" href="#${s.slug}"><span class="dot${SUBJ_ICON[s.slug] ? ' pic' : dot.length > 1 ? ' two' : ''}" style="background:${bg};color:${fg}">${ico}</span><span class="t"><strong>${esc(s.name)}</strong><small>${s.cards} cards, ${total} MCQs${done ? ` · ${pct}% done` : ''}</small><span class="bar"><i style="width:${pct}%;background:${bg}"></i></span>${examDone(s.slug) ? '' : planHTML(s, Math.max(0, total - done))}</span>${icon('right', 'style="color:var(--muted)"')}</a>`;
  }
  function renderHome() {
    document.body.dataset.subject = ''; document.body.dataset.tab = ''; document.body.dataset.focus = '';
    document.body.classList.remove('focus');
    document.title = 'Study Studio';
    const day = s => EXAM_DAY[s.slug] || '9999';
    const all = INDEX.subjects.slice().sort((a, b) => day(a) < day(b) ? -1 : day(a) > day(b) ? 1 : 0);
    const progs = Object.fromEntries(all.filter(s => !s.pending).map(s => [s.slug, loadProgress(s.slug)]));
    const resume = lastStudied(progs);
    const subs = all.filter(s => !examDone(s.slug)), past = all.filter(s => examDone(s.slug));
    const dueOf = list => list.filter(x => !x.pending).map(x => [x, dueIds(progs[x.slug]).length]).filter(x => x[1]);
    const pastDues = dueOf(past);
    // ...
    const tasks = subs.filter(x => !x.pending).map(x => { const p = progs[x.slug]; return { x, q: dueIds(p).length, c: dueKeys(p.cdue, x.slug).length, j: dueKeys(p.sdue, x.slug).length }; }).filter(t => t.q + t.c + t.j);
    const taskN = tasks.reduce((n, t) => n + t.q + t.c + t.j, 0);
    const dueBtns = list => list.map(([x, n]) => `<button class="rh-btn" type="button" data-due="${esc(x.slug)}">${esc(x.name)} <b class="num">${n}</b></button>`).join('');
    app.innerHTML = `<div class="wrap">
      <div class="top"><a class="back" href="/en/">${icon('back')}Timetable</a></div>
      <section class="home-hero"><span class="s1"></span><span class="s2"></span><span class="s3"></span>
        <small>${greeting()}</small><h1>Study Studio</h1><p>Flashcards, quizzes, and mock exams organized by subject. 💪</p></section>
      ${resume ? `<button class="resume" type="button" id="resume"><span class="ico">${icon('play')}</span><span class="t"><small>Resume · Last at <span class="num">${esc(resume.p.last)}</span></small><strong>${esc(resume.s.name)}</strong></span>${icon('right')}</button>` : ''}
      <div class="search gsearch">${icon('search')}<input id="gq" type="search" enterkeyhint="search" placeholder="Search cards & questions across all subjects" aria-label="Search all subjects"><button class="clear" type="button" id="gqClear" aria-label="Clear search" hidden>${icon('x')}</button></div>
      <div id="gres" aria-live="polite"></div>
      ${tasks.length ? `<div class="review-home task-home"><div class="rh-t"><span class="ico">📋</span><span><strong>Today's Queue <span class="num">${taskN}</span></strong><small>Due reviews across all subjects</small></span></div>
        <div class="task-list">${tasks.map(t => `<button class="task" type="button" data-task="${esc(t.x.slug)}"><i style="background:${(SUBJ_COLOR[t.x.slug] || ['var(--y)'])[0]}"></i><b>${esc(t.x.name)}</b><span>${[t.q ? `Quiz <b class="num">${t.q}</b>` : '', t.c ? `Cards <b class="num">${t.c}</b>` : '', t.j ? `Recite <b class="num">${t.j}</b>` : ''].filter(Boolean).join(' · ')}</span>${icon('right')}</button>`).join('')}</div></div>` : ''}
      <div class="subjects">${subs.map(s => subjectHTML(s, progs[s.slug])).join('')}</div>
      ${past.length ? `<details class="past"><summary><span>🎓 Completed <span class="num">${past.length}</span></span><small>${esc(past.map(s => s.name).join('、'))}</small>${icon('chev', 'class="i chev"')}</summary>
        ${pastDues.length ? `<div class="past-due"><small>Due reviews</small><div class="rh-list">${dueBtns(pastDues)}</div></div>` : ''}
        <div class="subjects">${past.map(s => subjectHTML(s, progs[s.slug])).join('')}</div></details>` : ''}
      <button class="dayend-cta" type="button" id="dayEnd"><span class="ico">🌙</span><span class="t"><strong>Daily Wrap-Up</strong><small>See today's totals and save a recap card</small></span>${icon('right')}</button>
      ${footHTML('')}</div>`;
    bindFoot('');
    $('#dayEnd').onclick = showDayCard;
    $$('[data-due]').forEach(b => b.onclick = () => {
      const p = loadProgress(b.dataset.due); p.f = { ch: '', src: '', mode: 'due', stop: false, rand: p.f?.rand || 0 }; store.set(progressKey(b.dataset.due), p);
      location.hash = b.dataset.due + '/shuati';
    });
    // ...
    $$('[data-task]').forEach(b => b.onclick = () => {
      const t = tasks.find(x => x.x.slug === b.dataset.task); if (!t) return;
      const p = loadProgress(t.x.slug);
      if (t.q) { p.f = { ch: '', src: '', mode: 'due', stop: false, rand: p.f?.rand || 0 }; store.set(progressKey(t.x.slug), p); }
      else ss.set('study:go', JSON.stringify({ t: t.c ? 'deckDue' : 'subjDue' }));
      location.hash = t.x.slug + (t.q ? '/shuati' : t.c ? '/kaodian' : '/beisong');
    });
    bindGlobalSearch();
    $('#resume')?.addEventListener('click', () => { location.hash = resume.s.slug + '/shuati'; });
    // ...
    $$('[data-pending]').forEach(b => b.onclick = () => {
      pendingTaps++;
      showNya();
      const msgs = ['Still compiling this subject!', 'Working on it… 🫠', 'No materials yet!', 'Request noted 🏃💨'];
      if (pendingTaps >= 2) toast(`${b.dataset.pending}：${msgs[Math.min(pendingTaps - 2, msgs.length - 1)]}`);
      if (pendingTaps === 6) { const r = b.getBoundingClientRect(); confetti(r.left + r.width / 2, r.top, 20, 260); }
    });
    bindHomeHero();
  }

  /* ... */
  function snippet(text, q, width = 26) {
    const i = text.toLowerCase().indexOf(q.toLowerCase()); if (i < 0) return esc(text.slice(0, width * 2));
    const a = Math.max(0, i - width), b = Math.min(text.length, i + q.length + width);
    return (a ? '…' : '') + esc(text.slice(a, i)) + '<mark>' + esc(text.slice(i, i + q.length)) + '</mark>' + esc(text.slice(i + q.length, b)) + (b < text.length ? '…' : '');
  }
  function bindGlobalSearch() {
    const inp = $('#gq'), res = $('#gres'), clr = $('#gqClear');
    let tm, tok = 0;
    const run = async () => {
      const q = inp.value.trim(), my = ++tok;
      clr.hidden = !q;
      if (!q) { res.innerHTML = ''; return; }
      const subs = INDEX.subjects.filter(x => !x.pending);
      if (!subs.every(x => cache[`/en/study-data/${x.slug}.json`])) res.innerHTML = '<p class="found">Loading subjects… 📚</p>';
      let datas;
      try { datas = await Promise.all(subs.map(x => getJSON(`/en/study-data/${x.slug}.json`))); }
      catch (_) { if (my === tok) res.innerHTML = '<p class="found">Offline — cannot search uncached subjects</p>'; return; }
      if (my !== tok) return;
      const lq = q.toLowerCase();
      let total = 0;
      const groups = subs.map((x, n) => {
        const d = datas[n];
        if (!d._srch) {
          const cards = [], qs = [];
          d.chapters.forEach(c => c.cards.forEach(k => { const t = k.title + ' ' + plain(k.html); cards.push({ c, k, t, lt: t.toLowerCase() }); }));
          d.quiz.forEach(x2 => { if (x2.st === 'stop') return; const t = plain(x2.stem) + ' ' + x2.opts.map(o => plain(o || '')).join(' '); qs.push({ x: x2, t, lt: t.toLowerCase() }); });
          d._srch = { cards, qs };
        }
        const cards = d._srch.cards.filter(r => r.lt.includes(lq)), qs = d._srch.qs.filter(r => r.lt.includes(lq));
        total += cards.length + qs.length;
        if (!cards.length && !qs.length) return '';
        const color = (SUBJ_COLOR[x.slug] || ['var(--y)'])[0];
        return `<section class="gr"><h3><i style="background:${color}"></i>${esc(x.name)}<small>${cards.length} cards · ${qs.length} Qs</small></h3>
          ${cards.slice(0, 5).map(r => `<button class="gr-item" type="button" data-gs="${esc(x.slug)}" ${r.k.no ? `data-card="${esc(r.k.no)}"` : `data-chap="${esc(r.c.id)}"`}><span class="k">Card${r.k.no ? ' ' + esc(r.k.no) : ''}</span><span class="tx"><b>${esc(r.k.title)}</b>${snippet(r.t.slice(r.k.title.length + 1), q)}</span></button>`).join('')}
          ${qs.slice(0, 5).map(r => `<button class="gr-item" type="button" data-gs="${esc(x.slug)}" data-q="${esc(r.x.id)}"><span class="k q">Q</span><span class="tx">${snippet(r.t, q)}</span></button>`).join('')}
          ${cards.length > 5 || qs.length > 5 ? `<button class="gr-more" type="button" data-gs="${esc(x.slug)}" data-more="1">${Math.max(0, cards.length - 5) + Math.max(0, qs.length - 5)} more in ${esc(x.name)} →</button>` : ''}</section>`;
      }).join('');
      res.innerHTML = total ? `<p class="found">Found ${total} matches ✨</p>${groups}` : `<div class="empty sm">${ART.search}<b class="h">No matches</b>Try a shorter keyword.</div>`;
    };
    inp.addEventListener('input', e => { if (e.isComposing) return; clearTimeout(tm); tm = setTimeout(run, 220); });
    inp.addEventListener('compositionend', () => { clearTimeout(tm); tm = setTimeout(run, 220); });
    clr.onclick = () => { inp.value = ''; run(); inp.focus(); };
    res.onclick = e => {
      const b = e.target.closest('[data-gs]'); if (!b) return;
      const go = b.dataset.card ? { t: 'card', v: b.dataset.card } : b.dataset.chap ? { t: 'chap', v: b.dataset.chap } : b.dataset.q ? { t: 'q', v: b.dataset.q } : { t: 'search', v: inp.value.trim() };
      ss.set('study:go', JSON.stringify(go));
      location.hash = b.dataset.gs + (go.t === 'q' ? '/shuati' : '/kaodian');
    };
  }

  /* ... */
  function bindHomeHero() {
    const hero = $('.home-hero'), shapes = ['.s1', '.s2', '.s3'].map(c => hero.querySelector(c));
    const base = ['none', 'rotate(18deg)', 'none'];
    let taps = 0, timer, broken = false;
    hero.onclick = () => {
      if (broken) return;
      shapes[1].animate?.([{ transform: 'rotate(18deg)' }, { transform: 'rotate(378deg)' }], { duration: calm ? 0 : 800, easing: 'cubic-bezier(.3,1.4,.5,1)' });
      taps++; clearTimeout(timer); timer = setTimeout(() => taps = 0, 1500);
      if (taps === 5) {
        if (!calm) shapes.forEach((el, i) => {
          const dx = (Math.random() - .5) * 160, dy = (Math.random() - .5) * 90, r = (Math.random() - .5) * 240;
          el.animate([{ transform: base[i] }, { transform: `translate(${dx}px,${dy}px) rotate(${r}deg) ${base[i] === 'none' ? '' : base[i]}`, offset: .4 }, { transform: base[i] }], { duration: 1100, easing: 'cubic-bezier(.3,1.5,.5,1)' });
        });
        let k; do k = Math.floor(Math.random() * JOKES.length); while (k === jokeAt && JOKES.length > 1);
        jokeAt = k; toast(JOKES[k], { y: true, ms: 5200 });
      }
      if (taps >= 15) {
        taps = 0; broken = true;
        toast('You broke the home page! (ﾟДﾟ;)', { ms: 2600 });
        const fall = calm ? null : shapes.map((el, i) => el.animate([{ transform: base[i] }, { transform: `translateY(-14px) rotate(-20deg) ${base[i] === 'none' ? '' : base[i]}`, offset: .2 }, { transform: `translateY(${innerHeight}px) rotate(${200 + i * 60}deg)`, opacity: 0 }], { duration: 1300, delay: i * 120, easing: 'cubic-bezier(.5,0,.9,.4)', fill: 'forwards' }));
        if (calm) shapes.forEach(el => el.style.visibility = 'hidden');
        setTimeout(() => {
          if (calm) shapes.forEach(el => el.style.visibility = '');
          else shapes.forEach((el, i) => { fall[i].cancel(); el.animate([{ transform: `translateY(-260px) rotate(-90deg)`, opacity: 0 }, { transform: base[i], opacity: 1 }], { duration: 900, delay: i * 90, easing: 'cubic-bezier(.3,1.5,.5,1)', fill: 'backwards' }); });
          toast('…Fixed itself 🛠️', { y: true });
          broken = false;
        }, (calm ? 0 : 1300) + 2000);
      }
    };
  }

  /* ... */
  function showNya() {
    if (sheet.classList.contains('on')) return;
    openSheet(`<h2 id="sheetTitle">Coming Soon 😭</h2>
      <button class="nya" type="button" id="nya" aria-label="Cute character"><img src="${NYA}" alt="Character" width="480" height="464"></button>
      <p class="nya-say">Coming soon — subject materials not compiled yet.</p>
      <div class="acts"><button class="btn btn-ghost" type="button" data-close data-focus>Okay 🫡</button></div>`);
    let n = 0;
    $('#nya').onclick = () => {
      n++;
      const img = $('#nya img');
      if (!calm) { img.classList.remove('sob'); void img.offsetWidth; img.classList.add('sob'); }
      const r = img.getBoundingClientRect();
      confetti(r.left + r.width / 2, r.top + r.height * .55, 14, 200, ['#74C0FC', '#A5D8FF', '#4DABF7', '#D0EBFF']);
      if (n === 5) toast('Stop poking! 💧');
      if (n === 12) toast('Looking for materials…');
    };
  }

  /* ... */
  let S = null; // Active subject state
  let visit = 0; // Incremented on view changes to cancel stale timers

  let saveT = 0, savePending = false;
  function save(soft = false) {
    if (!S) return;
    S.p.at = Date.now();
    if (!soft) {
      clearTimeout(saveT); saveT = 0; savePending = false;
      store.set(progressKey(S.slug), S.p);
      paintBadges();
      return;
    }
    savePending = true;
    clearTimeout(saveT);
    saveT = setTimeout(() => { saveT = 0; savePending = false; if (S) store.set(progressKey(S.slug), S.p); }, 300);
  }
  const saveSoft = () => save(true);
  function flushSave() {
    if (!savePending || !S) return;
    clearTimeout(saveT); saveT = 0; savePending = false;
    store.set(progressKey(S.slug), S.p);
  }
  function buildIdx(d) {
    const qMap = Object.fromEntries(d.quiz.map(q => [q.id, q]));
    const scoredIds = new Set(), quizByCh = new Map(), dzList = [];
    for (const q of d.quiz) {
      if (q.st !== 'stop' && !q.cut) scoredIds.add(q.id);
      if (q.ch && q.st !== 'stop') { let a = quizByCh.get(q.ch); if (!a) quizByCh.set(q.ch, a = []); a.push(q); }
      if (q.dz) dzList.push(q);
    }
    dzList.sort((a, b) => a.dz - b.dz);
    const allCards = [], cardKeySet = new Set(), cardByNo = new Map(), cardByKey = new Map();
    d.chapters.forEach((c, ci) => c.cards.forEach((k, ki) => {
      const key = `${c.id}:${k.no || ki}`;
      const st = (k.no + ' ' + k.title + ' ' + plain(k.html)).toLowerCase();
      const item = { key, c, k, ci, ki, st };
      if (!c.appendix) { allCards.push(item); cardKeySet.add(key); }
      cardByKey.set(key, item);
      if (k.no) cardByNo.set(k.no, item);
    }));
    const subjItems = [], subjIdSet = new Set(), subjByKey = new Map(), coreItems = [];
    d.subjective.groups.forEach((g, gi) => g.items.forEach(it => {
      if (!it.id) return;
      const item = { key: it.id, g, gi, it };
      subjItems.push(item); subjIdSet.add(it.id); subjByKey.set(it.id, item);
      if (it.core) coreItems.push(item);
    }));
    return { qMap, scoredIds, quizByCh, dzList, allCards, cardKeySet, cardByNo, cardByKey, subjItems, subjIdSet, subjByKey, coreItems };
  }
  function stats() {
    // ...
    const ids = S.idx.scoredIds;
    let done = 0, right = 0, wrong = 0;
    for (const [id, v] of Object.entries(S.p.a)) if (ids.has(id)) { done++; if (v[1]) right++; }
    for (const id of S.p.wrong) if (ids.has(id)) wrong++;
    let streak = S.p.streak;
    if (streak == null) { streak = 0; for (let k = S.p.h.length - 1; k >= 0 && S.p.h[k]; k--) streak++; }
    return { done, right, total: ids.size, rate: done ? Math.round(right / done * 100) : null, wrong, streak };
  }
  function paintStats(pop, s = stats()) {
    const pct = s.total ? Math.round(s.done / s.total * 100) : 0;
    $('#streakT').innerHTML = s.streak ? `Streak <span class="num">${s.streak}</span>` : (s.done ? 'Start a streak 💪' : 'Answer 1 right to start 🔥');
    $('#meter').style.width = pct + '%';
    $('#pct').textContent = pct;
    $('#doneN').textContent = s.done;
    $('#tDone').textContent = s.done;
    $('#tRate').innerHTML = s.rate == null ? '—' : `${s.rate}<em>%</em>`;
    $('#tWrong').textContent = s.wrong;
    $('#wrongN').textContent = $('#miniWrongN').textContent = s.wrong;
    paintFire(s.streak);
    $('#ringFg').style.strokeDasharray = `${RING * (s.rate || 0) / 100} ${RING}`; $('#ringFg').style.opacity = s.rate ? 1 : 0; // Hide stroke at 0% so round linecap does not draw a dot
    paintFill(pct);
    S.statTok = (S.statTok || 0) + 1;
    if (pop && !calm) { const el = $('#streak'); el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); }
    return s;
  }

  /* ... */
  const fireLv = n => n <= 0 ? 0 : n < 3 ? 1 : n < 6 ? 2 : n < 10 ? 3 : 4;
  function paintFire(now) {
    const fl = $('#fire'), box = $('#fireN'); if (!fl) return;
    const prev = S.fireN; S.fireN = now;
    fl.dataset.lv = fireLv(now);
    if (prev == null || prev === now || calm || !fl.animate) { box.innerHTML = `<span>${now}</span>`; return; }
    // ...
    [...box.children].slice(0, -1).forEach(x => x.remove());
    const old = box.firstElementChild, nu = document.createElement('span'); nu.textContent = now; box.append(nu);
    if (old) { old.animate([{ transform: 'none', opacity: 1 }, { transform: 'translateY(-100%)', opacity: 0 }], { duration: 220, easing: IN, fill: 'forwards' }); setTimeout(() => old.remove(), 240); }
    nu.animate([{ transform: 'translateY(100%)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: POP.d, easing: POP.e });
    const svg = fl.querySelector('svg');
    if (now > prev) svg.animate([{ transform: 'scale(1) rotate(0)' }, { transform: 'scale(1.5) rotate(-8deg)', offset: .35 }, { transform: '' }], { duration: 560, easing: OUT });
    else if (prev > 0) { // Extinguish animation when streak drops to 0
      sfx.puff();
      svg.animate([{ transform: 'scale(1.2)' }, { transform: 'scale(.55) translateY(3px)', offset: .5 }, { transform: '' }], { duration: 600, easing: OUT });
      for (let k = 0; k < 3; k++) {
        const sm = document.createElement('i'); sm.className = 'smoke'; fl.append(sm);
        sm.animate([{ transform: 'translate(0,0) scale(.6)', opacity: .7 }, { transform: `translate(${(k - 1) * 7}px,-26px) scale(1.8)`, opacity: 0 }], { duration: 700 + k * 120, delay: 80 + k * 70, easing: OUT, fill: 'both' });
        setTimeout(() => sm.remove(), 1200);
      }
    }
  }

  /* ... */
  const RING = 2 * Math.PI * 30;
  const MILES = [[25, '25% Complete'], [50, 'Halfway There'], [75, '75% Complete'], [100, '100% Complete 🎉']];
  function paintFill(pct) {
    const fill = $('#fill'), hero = $('#hero'), prev = S.fillPct;
    S.fillPct = pct; fill.style.height = pct + '%'; fill.classList.toggle('dry', !pct);
    if (prev == null || pct <= prev || calm) return;
    hero.classList.remove('slosh'); void hero.offsetWidth; hero.classList.add('slosh');
    const hit = MILES.filter(m => prev < m[0] && pct >= m[0]).pop();
    if (hit) { const b = document.createElement('span'); b.className = 'bubble'; b.textContent = hit[1]; hero.appendChild(b); setTimeout(() => b.remove(), 1900); }
  }
  // ...
  function introStats(s) {
    if (calm) return;
    const tok = S.statTok, fill = $('#fill'), ring = $('#ringFg');
    const toRing = ring.style.strokeDasharray, toFill = fill.style.height;
    fill.style.transition = ring.style.transition = 'none'; fill.style.height = '0%'; ring.style.strokeDasharray = `0 ${RING}`;
    void fill.offsetWidth;
    fill.style.transition = ring.style.transition = '';
    requestAnimationFrame(() => { if (S.statTok !== tok) return; fill.style.height = toFill; ring.style.strokeDasharray = toRing; });
    const count = (el, to, tail = '') => {
      const t0 = performance.now();
      const step = now => { if (S.statTok !== tok) return; const k = Math.min(1, (now - t0) / 800); el.innerHTML = Math.round(to * (1 - (1 - k) ** 3)) + tail; if (k < 1) requestAnimationFrame(step); };
      requestAnimationFrame(step);
    };
    count($('#tDone'), s.done); count($('#tWrong'), s.wrong);
    if (s.rate != null) count($('#tRate'), s.rate, '<em>%</em>');
  }

  async function renderSubject(slug, reload, tab = -1) {
    const meta = INDEX.subjects.find(s => s.slug === slug && !s.pending);
    if (!meta) { location.hash = ''; return; }
    hideVerdict();
    if (!reload || !S || S.slug !== slug) app.innerHTML = skelHTML('subject', `Opening ${meta.name}… 📖`);
    let d;
    try { d = await getJSON(`/en/study-data/${slug}.json`); }
    catch (_) {
      app.innerHTML = `<div class="wrap"><div class="top"><a class="back" href="#">${icon('back')}All Subjects</a></div>
        <div class="empty"><big>📡</big>Offline — could not load ${esc(meta.name)}.<br><br><button class="btn btn-b" type="button" id="retry">Retry</button></div></div>`;
      $('#retry').onclick = () => renderSubject(slug, false, tab);
      return;
    }
    flushSave();
    d.chapters.sort((a, b) => !!b.appendix - !!a.appendix); // Pin appendix cheat sheets at the top
    const idx = d._idx ||= buildIdx(d);
    S = { slug, d, idx, p: loadProgress(slug), pos: {}, list: [], cur: 0, search: '', star: 0, cardView: '', deck: null, open: new Set(), qMap: idx.qMap };
    S.p.tab = -1; // Start at overview; URL query selects target tab
    document.body.classList.remove('focus'); document.body.dataset.focus = '';
    if (!S.p.f) S.p.f = { ch: '', src: '', mode: '', stop: false };
    // ...
    if (slug === 'yixuexinli' && !S.p.zd1) { S.p.f.zd = true; S.p.zd1 = 1; store.set(progressKey(slug), S.p); }
    const [fixed, dirty] = regrade(S.p, S.qMap, S.d.merged);
    if (dirty) save();
    // ...
    if (slug === 'yixuexinli' && !prefs.tier1) setTimeout(() => {
      if (S?.slug !== 'yixuexinli' || anyLayer()) return;
      prefs.tier1 = 1; savePrefs();
      openSheet(`<h2 id="sheetTitle">Three Memory Tiers 📌</h2>
        <p>Items are grouped into three priority tiers based on exam weight and past papers:</p>
        <div class="fine"><ol>
          <li><span class="tier t-A">Tier A · Must Know</span> 17 items: core essay targets — <b>memorize fully</b></li>
          <li><span class="tier t-B">Tier B · Key Terms</span> 24 items: memorize <b>headings</b> and one-line summaries</li>
          <li><span class="tier t-C">Tier C · Recognition</span> 15 items: mostly multiple-choice — <b>recognize on sight</b></li></ol></div>
        <p>Tip: master Tier A first, skim Tier B headings, and mix Tier C into practice quizzes.</p>
        <div class="acts"><button class="btn btn-ghost" type="button" data-close>Got it</button><button class="btn btn-b" type="button" id="tierGo" data-focus>Study Tier A</button></div>`);
      $('#tierGo').onclick = () => { closeSheet(); S.p.sjt = 'A'; S.deck = null; setTab(3, true); scrollTo({ top: barTop(), behavior: calm ? 'auto' : 'smooth' }); };
    }, 500);
    if (fixed) { setTimeout(() => toast(`${fixed} answer keys updated ✏️`, { bottom: true, ms: 3200 }), 600); }
    document.body.dataset.subject = slug;
    document.title = `${d.name} · Study Studio`;
    const chars = [...d.name].map((c, i) => `<span class="ch" style="--i:${i}">${esc(c)}</span>`).join('');
    const ex = d.exam, last = S.p.examLast, hide = new Set(d.hide || []);
    // ...
    const TB = [[-1, 'home', 'Home'], [0, 'cards', 'Cards'], ...(hide.has('hot') ? [] : [[1, 'hot', 'Hot']]), [2, 'quiz', 'Quiz'], [3, 'recite', 'Recite'], ...(d.sos || hide.has('hot') ? [[4, 'sos', 'Cram']] : [])];
    app.innerHTML = `<div class="wrap" id="ov">
      <div class="top"><a class="back" href="#">${icon('back')}All Subjects</a>
        <span class="top-r"><button class="pill-btn end-btn" type="button" id="endBtn">🌙 Wrap Up</button>
        <button class="pill-btn wrong-btn" type="button" id="wrongBtn">${icon('book', 'style="width:16px;height:16px"')}Wrong <span class="num" id="wrongN">0</span></button></span></div>
      <div class="subj-head"><section class="hero" id="hero">
        <span class="blob1"></span><span class="blob2"></span><span class="fill" id="fill"></span><span class="blob3" id="blob3"></span>
        <div class="term">Final Review (Sample)</div>
        <h1 id="title" aria-label="${esc(d.name)}">${chars}</h1>
        <button class="streak" type="button" id="streak"><span class="flame"></span><span id="streakT"></span></button>
        <div class="meter"><i id="meter"></i></div>
        <div class="meter-cap"><span><span class="num" id="pct">0</span>% done</span><span class="num"><span id="doneN">0</span> / ${idx.scoredIds.size}</span></div>
      </section>
      <div class="subj-side"><div class="tiles">
        <div class="tile t-b"><small>Done</small><strong class="num" id="tDone">0</strong></div>
        <div class="tile t-m"><small>Accuracy</small><div class="ring"><svg viewBox="0 0 70 70" aria-hidden="true"><circle class="rbg" cx="35" cy="35" r="30"/><circle class="rfg" id="ringFg" cx="35" cy="35" r="30"/></svg><strong class="num" id="tRate">—</strong></div></div>
        <button class="tile t-c" type="button" id="wrongTile"><small>Wrong ›</small><strong class="num" id="tWrong">0</strong></button>
      </div>
      ${hide.has('exam') ? '' : `<button class="cta" type="button" id="openExam">
        <span class="ico">${icon('play')}</span>
        <div><strong>Self-Test Exam</strong><small>${esc(examSummary(ex))}${last ? `，Last: ${last.score}/${last.total}` : ''}</small></div>
        ${ex.minutes ? `<span class="time">${ex.minutes}<small> min</small></span>` : ''}
      </button>`}${d.ya ? `<button class="cta ya-cta" type="button" id="openYa"><span class="ico">🎯</span><div><strong>Rapid Pack</strong><small>${d.ya.n.sjd} Essays · ${d.ya.n.mj} Terms · ${d.ya.n.fill} Blanks</small></div>${icon('right')}</button>` : ''}${d.hzDoc ? `<button class="cta hz-cta" type="button" id="openHz"><span class="ico">🎙️</span><div><strong>Exam Guide</strong><small>Format · Scope · High-yield topics</small></div>${icon('right')}</button>` : ''}</div></div>
      <section class="today" id="today" aria-label="Today's Queue"></section>
      ${footHTML(slug)}</div>
    <div id="tabv" hidden>
      <header class="vh" id="vh"><div class="wrap vh-in">
        <button class="vh-x" type="button" id="fxBtn" aria-label="Exit to list">${icon('x')}</button>
        <span class="vh-t"><small><i></i>${esc(d.name)}</small><b id="vhT"></b></span>
        <span class="vh-l"><b id="vhL"></b><small id="redoNote"></small></span>
        <span class="sp"></span>
        <span class="fire" id="fire" data-lv="0" title="Streak" aria-hidden="true"><svg viewBox="0 0 24 24"><path class="fo" d="M12 1.8c1.1 3.6 5.9 5.8 5.9 11.4a5.9 5.9 0 0 1-11.8 0c0-2.8 1.4-4.6 2.8-6 .2 1.9 1.2 3.2 2.6 3.8C11.2 8.6 10.6 5 12 1.8z"/><path class="fi" d="M12 11.2c.5 1.7 2.6 2.7 2.6 5a2.6 2.6 0 0 1-5.2 0c0-1.3.6-2.2 1.3-2.8.1.9.5 1.4 1.1 1.7-.2-1.3-.3-2.6.2-3.9z"/></svg><span class="n num" id="fireN"><span>0</span></span></span>
        <button class="pill-btn wrong-btn" type="button" id="miniWrong">${icon('book', 'style="width:16px;height:16px"')}Wrong <span class="num" id="miniWrongN">0</span></button>
      </div></header>
      <main class="wrap"><div id="panel" role="region" aria-labelledby="vhT"></div></main>
    </div>
    <nav class="tabbar" id="tabbar" aria-label="Tabs"><div class="tb-in">${TB.map(([i, ic, t]) => `<button type="button" data-go="${i}"${i === 4 ? ' class="sos"' : ''}><span class="ic">${icon(ic)}${[0, 2, 3].includes(i) ? '<span class="bdg num" hidden></span>' : ''}</span>${t}</button>`).join('')}</div></nav>`;
    const s0 = paintStats(false);
    if (!reload) introStats(s0);
    bindFoot(slug);
    bindHeroEggs();
    $('#tabbar').onclick = e => {
      const b = e.target.closest('[data-go]'); if (!b) return;
      const i = +b.dataset.go;
      if (i === S.p.tab) { scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' }); return; } // Tapping the active tab scrolls back to top
      setTab(i, true);
    };
    $('#fxBtn').onclick = () => leaveFocus(false);
    $('#today').onclick = e => {
      const b = e.target.closest('[data-td]'); if (!b) return;
      if (b.dataset.td === 'c') { S.deck = null; setTab(0, true); startDeck('due'); }
      else if (b.dataset.td === 's') { S.deck = null; S.subjDue = true; setTab(3, true); }
      else startDue();
    };
    // ...
    $('#wrongBtn').onclick = $('#wrongTile').onclick = $('#miniWrong').onclick = () => {
      const n = stats().wrong;
      if (!n) { toast('Wrong list is empty — 100% clean! 🏆', { y: true }); return; }
      S.round = null; S.p.f = { ch: '', src: '', mode: 'wrong', stop: false, rand: S.p.f.rand || 0 }; setTab(2, true);
      scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' });
      flash($('#quiz'));
      toast(`Wrong list: ${n} questions 📕`, { bottom: true });
    };
    $('#openExam')?.addEventListener('click', openExamStart);
    $('#openYa')?.addEventListener('click', () => { S.p.sjt = 'Y'; S.deck = null; S.subjDue = false; setTab(3, true); scrollTo({ top: 0 }); });
    $('#openHz')?.addEventListener('click', () => {
      S.deck = null; setTab(0, true);
      const el = $('#hzDoc'); if (!el) return;
      el.open = true; scrollTo({ top: 0 }); flash(el);
    });
    $('#endBtn').onclick = showDayCard;
    setTab(tab, false);
    if (!reload) scrollTo(0, 0);
    if (!hide.has('exam')) resumeExamIfNeeded();
    runArrival();
  }
  // ...
  function runArrival() {
    const raw = ss.get('study:go'); if (!raw) return;
    ss.set('study:go', '');
    let g; try { g = JSON.parse(raw); } catch (_) { return; }
    setTimeout(() => {
      if (g.t === 'card') goCard(g.v);
      else if (g.t === 'chap') goChapter(g.v);
      else if (g.t === 'q') goQuiz(g.v);
      else if (g.t === 'search') { S.search = g.v; S.deck = null; setTab(0, false); scrollTo({ top: barTop() }); }
      else if (g.t === 'deckDue') { setTab(0, false); startDeck('due'); }
      else if (g.t === 'subjDue') { S.subjDue = true; setTab(3, false); scrollTo({ top: barTop() }); }
    }, 60);
  }
  function examSummary(ex) {
    const parts = ex.parts.map(p => `${p.title.replace(/\(.*$/, '')} (${p.qs.length})`);
    return parts.join('，');
  }

  function flash(el) { if (!el || calm) return; el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); }
  /* ... */
  function setTab(i, fade) {
    if (i >= 0 && !$(`#tabbar [data-go="${i}"]`)) i = -1; // Fallback to overview if subject lacks this tab
    const prev = S.p.tab, panel = $('#panel');
    if (prev !== i) S.pos[prev] = scrollY;
    // ...
    if (i === 4 && S.round) { S.roundKeep = S.round; S.round = null; }
    else if (i !== 4 && S.roundKeep) { S.round = S.roundKeep; S.roundKeep = null; }
    S.p.tab = i; saveSoft();
    hideVerdict();
    document.body.dataset.tab = i;
    $$('#tabbar [data-go]').forEach(b => b.setAttribute('aria-current', +b.dataset.go === i ? 'page' : 'false'));
    $('#ov').hidden = i >= 0; $('#tabv').hidden = i < 0;
    if (i < 0) paintToday();
    else {
      $('#vhT').textContent = TAB_NAME[i];
      panel.className = i === 2 && !S.round ? 'quiz-panel' : '';
      if (i === 0) renderCards(panel);
      else if (i === 1) renderHot(panel);
      else if (i === 2) renderQuiz(panel);
      else if (i === 3) renderSubj(panel);
      else renderSos(panel);
    }
    syncFocus(); syncHistory();
    if (prev !== i) {
      scrollTo(0, focusMode() ? 0 : S.pos[i] || 0);
      if (fade) anim(i < 0 ? $('#ov') : panel, [{ opacity: 0 }, { opacity: 1 }], { duration: 180, easing: 'ease-out' });
    }
  }
  // ...
  const sjDue = () => dueKeys(S.p.sdue).filter(id => S.idx.subjIdSet.has(id));
  function paintBadges() {
    const bar = $('#tabbar'); if (!bar || !S) return;
    [[0, cardDue().length], [2, dueIds(S.p, S.qMap).length], [3, sjDue().length]].forEach(([i, n]) => {
      const el = $(`[data-go="${i}"] .bdg`, bar); if (!el) return;
      el.textContent = n > 99 ? '99+' : n; el.hidden = !n;
    });
  }
  // ...
  function paintToday() {
    const box = $('#today'); if (!box) return;
    const nC = cardDue().length, nS = sjDue().length, nQ = dueIds(S.p, S.qMap).length, s = stats();
    const row = (k, cls, ico, b, sm) => `<button class="td-row" type="button" data-td="${k}"><span class="td-i ${cls}">${icon(ico)}</span><span class="t"><b>${b}</b><small>${sm}</small></span>${icon('right', 'class="i go"')}</button>`;
    const rows = [nC && row('c', 'td-b', 'cards', `<span class="num">${nC}</span> cards due`, 'Scheduled by spaced repetition'),
      nS && row('s', 'td-p', 'recite', `<span class="num">${nS}</span> recitations due`, 'Review memorized prompts'),
      nQ && row('q', 'td-c', 'book', `<span class="num">${nQ}</span> missed Qs due`, 'Retry past mistakes')].filter(Boolean);
    const plan = examDone(S.slug) ? '' : planHTML(S, Math.max(0, s.total - s.done));
    box.innerHTML = `${plan ? `<p class="td-plan">${plan}</p>` : ''}<h2 class="td-h">Today's Queue</h2>
      ${rows.length ? `<div class="td-list">${rows.join('')}</div>` : '<p class="td-none">All caught up for today ✓</p>'}`;
  }

  /* ... */
  const focusMode = () => {
    if (!S || !$('#panel') || S.p.tab < 0) return '';
    if (S.p.tab === 2 && S.round) return S.round.redo ? 'redo' : 'round';
    if (S.deck && S.p.tab === deckTab(S.deck)) return 'deck';
    if (S.p.tab === 4 && S.dzGo && S.p.sos !== 'core' && S.d.sos) return 'dz';
    return '';
  };
  function syncFocus() {
    const m = focusMode(), was = document.body.dataset.focus || '';
    if (m && !was) S.focusY = scrollY;
    document.body.dataset.focus = m; document.body.classList.toggle('focus', !!m);
    const L = $('#vhL');
    if (L && m) L.textContent = m === 'round' ? `⚡ Quick ${S.round.ids.length}` : m === 'redo' ? '🔁 Redo' : m === 'deck' ? (S.deck.kind === 'subj' ? '🎲 Recite Deck' : '🎲 Card Deck') : `🚑 Cram ${S.d.sos.n}`;
    const rn = $('#redoNote'); if (rn && m !== 'redo') rn.textContent = '';
    if (m !== was) { syncHistory(); if (m && !was) scrollTo(0, 0); }
  }
  // ...
  function leaveFocus(ask) {
    const m = focusMode(), panel = $('#panel'); if (!m) return;
    hideVerdict();
    if (m === 'round') {
      const R = S.round, done = R.ids.filter(id => R.res[id] != null).length, left = R.ids.length - done;
      if (!R.done && done && left) {
        if (ask) {
          openSheet(`<h2 id="sheetTitle">Round in Progress</h2><p><b class="num">${left}</b> questions left.</p>
            <div class="acts"><button class="btn btn-b" type="button" data-close data-focus>Continue</button><button class="btn btn-ghost" type="button" id="fqLeave">Leave</button></div>`, syncHistory);
          $('#fqLeave').onclick = () => { closeSheet(); leaveFocus(false); };
          return;
        }
        S.roundHold = R;
        toast(`${left} questions saved for later 👌`, { bottom: true, ms: 2600 });
      }
      S.round = null; panel.className = 'quiz-panel'; renderQuiz(panel);
    } else if (m === 'redo') {
      const fin = S.round.done; S.round = null;
      if (fin) S.p.redo = undefined; else toast('Redo progress saved 👌', { bottom: true, ms: 2600 });
      save(); panel.className = 'quiz-panel'; renderQuiz(panel);
    } else if (m === 'deck') { S.deck = null; if (S.p.tab === 2) { panel.className = 'quiz-panel'; renderQuiz(panel); } else (S.p.tab === 0 ? renderCards : S.p.tab === 4 ? renderSos : renderSubj)(panel); }
    else { S.dzGo = false; renderSos(panel); }
    scrollTo(0, S.focusY || 0);
  }

  /* ... */
  function bindHeroEggs() {
    const hero = $('#hero');
    const PAL = [null, ['var(--c)', 'var(--y)', 'var(--b)', 'var(--m)', '#3D0A0A'], ['var(--m)', 'var(--p)', 'var(--y)', 'var(--c)', '#0B3D2E'], ['var(--b)', 'var(--y)', 'var(--c)', 'var(--y)', '#0B2540'], ['var(--y)', 'var(--c)', 'var(--b)', 'var(--m)', '#1E1E24'], ['var(--p)', 'var(--m)', 'var(--y)', 'var(--c)', '#1F1240']];
    let pal = 0, taps = [];
    hero.addEventListener('click', e => {
      if (e.target.closest('#title,#streak,#blob3')) return;
      if (!calm) { hero.classList.remove('spin'); void hero.offsetWidth; hero.classList.add('spin'); }
      const t = Date.now(); taps = taps.filter(x => t - x < 3000); taps.push(t);
      if (taps.length >= 5) {
        taps = []; pal = (pal + 1) % PAL.length; const p = PAL[pal];
        ['--hero', '--k1', '--k2', '--k3', '--on-hero'].forEach((k, n) => p ? hero.style.setProperty(k, p[n]) : hero.style.removeProperty(k));
        const r = hero.getBoundingClientRect(); confetti(r.left + r.width / 2, r.top + r.height / 2, 26, 360);
        toast(pal ? `Theme ${pal}/${PAL.length - 1} 🎨` : 'Default theme restored');
      }
    });
    let tt = 0, ttTimer;
    $('#title').addEventListener('click', () => {
      tt++; clearTimeout(ttTimer); ttTimer = setTimeout(() => tt = 0, 1500);
      if (tt >= 3 && !calm) { tt = 0; const h = $('#title'); h.classList.remove('wave'); void h.offsetWidth; h.classList.add('wave'); }
    });
    let bt = 0;
    $('#blob3').addEventListener('click', e => {
      e.stopPropagation(); bt++;
      if (bt === 4) toast('Dizzy… @_@');
      if (bt >= 7) { bt = -999; const b = $('#blob3'); if (calm) b.hidden = true; else b.classList.add('fall'); setTimeout(() => toast('It fell off! Refresh to restore.'), 700); }
    });
    $('#streak').onclick = () => {
      const s = stats();
      toast(S.p.best ? `Best streak: ${S.p.best} 🔥` : 'Answer a question right to start a streak!');
    };
  }

  /* ... */
  /* ... */
  const cardKey = (c, k, ki) => `${c.id}:${k.no || ki}`;
  const favSet = () => new Set(S.p.fav), memSet = () => new Set(S.p.mem);
  const allCards = () => S.idx.allCards;
  const deckShellHTML = (backText, D, body) => `<div class="deck">
    <div class="deck-top"><button class="btn btn-ghost sm" type="button" id="deckExit">${icon('back', 'style="width:16px;height:16px"')}${backText}</button>
      <span class="deck-pos"><span class="num">${Math.min(D.i + 1, D.keys.length)} / ${D.keys.length}</span><small>${esc(D.label)}</small></span></div>
    <div class="qprog"><i style="width:${Math.min(D.i, D.keys.length) / D.keys.length * 100}%"></i></div>
    ${body}</div>`;
  const rateBtnsHTML = () => '<div class="rate" role="group" aria-label="Rate recall"><button class="r0" type="button" data-rate="0"><span>😵</span><b>Forgot</b></button><button class="r1" type="button" data-rate="1"><span>🤔</span><b>Fuzzy</b></button><button class="r2" type="button" data-rate="2"><span>✅</span><b>Got it</b></button></div>';
  const deckNavHTML = (D, unit, skipText) => D.open
    ? `${rateBtnsHTML()}<div class="qnav"><button class="btn btn-ghost" type="button" id="deckPrev" ${D.i ? '' : 'disabled'}>Prev</button><span class="kbd-hint">Keys: 1 / 2 / 3 to rate</span></div>`
    : `<div class="qnav"><button class="btn btn-ghost" type="button" id="deckPrev" ${D.i ? '' : 'disabled'}>Prev</button><button class="btn btn-b" type="button" id="deckNext">${skipText}</button></div>`;
  const starsHTML = n => n ? `<span class="stars" aria-label="${n} stars">${'★'.repeat(n)}<i aria-hidden="true">${'★'.repeat(3 - n)}</i></span>` : '';
  function refsHTML(k) {
    if (!k.refs.length) return '';
    return `<div class="refs"><span>Questions</span>${k.refs.map(id => {
      const q = S.qMap[id]; if (!q) return '';
      const a = S.p.a[id]; const cls = q.st === 'stop' ? ' off' : a ? (a[1] ? ' done' : ' miss') : '';
      return `<button class="ref num${cls}" type="button" data-q="${esc(id)}" title="${q.st === 'stop' ? 'Ungraded' : 'Open question'}">${esc(id)}</button>`;
    }).join('')}</div>`;
  }
  // ...
  function cardActsHTML(key, inDeck) {
    const fav = S.p.fav.includes(key), k = `data-cardact="rate" data-key="${esc(key)}"`;
    return `<div class="card-acts">
      <button class="cact${fav ? ' on' : ''}" type="button" data-cardact="fav" data-key="${esc(key)}" aria-pressed="${fav}">${fav ? '⭐ Starred' : '☆ Star'}</button>
      ${inDeck ? '' : miniRateHTML(k) + memTag(S.p.cdue, S.p.mem, key)}</div>`;
  }
  function paintCardMem(card, key) {
    if (!card) return;
    card.classList.toggle('mem', S.p.mem.includes(key)); card.classList.toggle('fav', S.p.fav.includes(key));
    const acts = card.querySelector('.card-acts'); if (acts) acts.outerHTML = cardActsHTML(key, card.classList.contains('deck-card'));
  }
  function cardAct(b) {
    const key = b.dataset.key, card = b.closest('.card');
    if (b.dataset.cardact === 'rate') { cardRate(key, +b.dataset.r, card); return; }
    const on = !S.p.fav.includes(key);
    S.p.fav = on ? [...S.p.fav, key] : S.p.fav.filter(x => x !== key);
    save(); paintCardMem(card, key); paintCardChips();
    toast(on ? 'Starred ⭐' : 'Unstarred', { bottom: true, ms: S.deck ? 1800 : 2400 });
  }
  // ...
  function cardRate(key, k, card) {
    const before = [S.p.cdue[key]?.slice(), S.p.mem.includes(key)];
    const d = rateMem(S.p.cdue, S.p.mem, key, k); if (d) logDay(S.p, 'mem', d);
    save(); paintCardMem(card, key); paintCardChips();
    const undo = () => {
      if (before[0]) S.p.cdue[key] = before[0]; else delete S.p.cdue[key];
      S.p.mem = S.p.mem.filter(x => x !== key); if (before[1]) S.p.mem.push(key);
      if (d) logDay(S.p, 'mem', -d);
      save(); paintCardMem(card, key); paintCardChips(); applyCardFilter();
    };
    const nd = S.p.cdue[key];
    toast(k === 2 ? (nd ? `Got it ✓ ${againText(nd, 'Review')}` : 'Mastered! 🎓') : `${againText(nd, 'Review 📅')}`, { bottom: true, ms: 3600, action: ['Undo', undo] });
    if (S.cardView === 'mem' || (k === 2 && !S.search)) applyCardFilter();
  }
  function paintCardChips() {
    const f = $('#nFav'), m = $('#nMem');
    if (f) f.textContent = S.p.fav.length; if (m) m.textContent = S.p.mem.length;
  }

  function renderCards(panel) {
    const d = S.d;
    syncFocus();
    if (S.deck?.kind === 'card') { renderDeck(panel); return; }
    const starCount = n => d.chapters.reduce((k, c) => k + c.cards.filter(x => !n || x.stars === n).length, 0);
    S.chStats = Object.fromEntries(chapterStats().map(x => [x.c.id, x]));
    const nCardDue = cardDue().length;
    panel.innerHTML = `
      ${d.hzDoc ? `<details class="hint hz-doc" id="hzDoc"><summary><b>🎙️ Exam Guide</b></summary><div class="md">${d.hzDoc.html}</div></details>` : ''}
      <details class="hint"><summary><b>How to Use Cards</b></summary><div class="md">${d.intro || ''}${HOW_CARD}</div></details>
      ${nCardDue ? `<button class="review-cta" type="button" id="cardDueGo"><span class="ico">📅</span><span class="t"><strong><span class="num">${nCardDue}</span> Cards Due Today</strong><small>Scheduled by spaced repetition</small></span>${icon('right')}</button>` : ''}
      <button class="deck-cta" type="button" id="deckBtn"><span class="ico">🎲</span><span class="t"><strong>Shuffle Flashcards</strong><small>Recall before flipping</small></span>${icon('right')}</button>
      <div class="search">${icon('search')}<input id="q" type="search" enterkeyhint="search" placeholder="Search cards…" value="${esc(S.search)}" aria-label="Search cards"><button class="clear" type="button" id="qClear" aria-label="Clear search" ${S.search ? '' : 'hidden'}>${icon('x')}</button></div>
      <div class="filters wrapf" id="starF">
        ${[[0, 'All'], [3, '★★★ Must'], [2, '★★ Core'], [1, '★ Bonus']].map(([n, t]) => `<button class="chip" type="button" data-s="${n}" aria-pressed="${S.star === n}">${t} <span class="n num">${starCount(n)}</span></button>`).join('')}
      </div>
      <div class="filters wrapf" id="viewF">
        <button class="chip" type="button" data-view="fav" aria-pressed="${S.cardView === 'fav'}">⭐ Starred <span class="n num" id="nFav">${S.p.fav.length}</span></button>
        <button class="chip" type="button" data-view="mem" aria-pressed="${S.cardView === 'mem'}">✓ Mastered <span class="n num" id="nMem">${S.p.mem.length}</span></button>
        <button class="chip" type="button" id="clozeBtn" aria-pressed="${!!prefs.cloze}">🙈 Cloze</button>
      </div>
      <p class="found" id="found" hidden></p>
      <button class="btn btn-ghost sm expand-all" type="button" id="expandAll">Expand All</button>
      <div id="chapters">${d.chapters.map((c, ci) => chapterHTML(c, ci)).join('')}</div>
      <div class="empty" id="noCard" hidden></div>`;
    $$('.ch-head', panel).forEach(h => h.onclick = () => toggleChapter(h.parentElement));
    $$('#starF .chip', panel).forEach(c => c.onclick = () => { S.star = +c.dataset.s; $$('#starF .chip').forEach(x => x.setAttribute('aria-pressed', x === c)); applyCardFilter(); });
    $$('#viewF .chip', panel).forEach(c => c.onclick = () => {
      S.cardView = S.cardView === c.dataset.view ? '' : c.dataset.view;
      $$('#viewF .chip').forEach(x => x.setAttribute('aria-pressed', S.cardView === x.dataset.view));
      applyCardFilter();
      if (S.cardView) { const f = $('#found'); if (!f.hidden) { f.scrollIntoView({ block: 'center', behavior: calm ? 'auto' : 'smooth' }); } }
    });
    $('#deckBtn').onclick = openDeckPick;
    $('#cardDueGo')?.addEventListener('click', () => startDeck('due'));
    $('#clozeBtn').onclick = e => {
      prefs.cloze = !prefs.cloze; savePrefs(); document.body.classList.toggle('cloze', prefs.cloze);
      e.currentTarget.setAttribute('aria-pressed', prefs.cloze);
      $$('.md b.shown').forEach(b => b.classList.remove('shown'));
      toast(prefs.cloze ? 'Cloze mode ON 🙈 Tap masked terms to reveal.' : 'Cloze mode OFF', { bottom: true, ms: 3600 });
    };
    $('#expandAll').onclick = () => {
      const all = $$('.chapter', panel).filter(c => !c.hidden), opening = all.some(c => !c.classList.contains('open'));
      all.forEach(c => setChapter(c, opening)); $('#expandAll').textContent = opening ? 'Collapse All' : 'Expand All';
    };
    let tm;
    const q = $('#q');
    // ...
    const runSearch = () => { clearTimeout(tm); tm = setTimeout(() => { S.search = q.value.trim(); $('#qClear').hidden = !S.search; applyCardFilter(); searchEgg(S.search); }, 180); };
    q.addEventListener('input', e => { if (!e.isComposing) runSearch(); });
    q.addEventListener('compositionend', runSearch);
    $('#qClear').onclick = () => { q.value = ''; S.search = ''; $('#qClear').hidden = true; applyCardFilter(); q.focus(); };
    // ...
    panel.onclick = e => {
      if (clozeTap(e)) return;
      const r = e.target.closest('.ref[data-q]'); if (r) { goQuiz(r.dataset.q); return; }
      const b = e.target.closest('[data-cardact]'); if (b) cardAct(b);
    };
    tblFadeAll(panel);
    applyCardFilter();
  }
  // ...
  function clozeTap(e) {
    if (!prefs.cloze) return false;
    const b = e.target.closest('.card .md b'); if (b) { b.classList.toggle('shown'); return true; }
    const h = e.target.closest('.card h3'); if (h) { const all = $$('.md b', h.closest('.card')), on = all.some(x => !x.classList.contains('shown')); all.forEach(x => x.classList.toggle('shown', on)); return true; }
    return false;
  }
  // ...
  const crunch = () => { const n = examLeft(S.slug); return n != null && n <= 3; };
  const crunchHint = () => { const n = examLeft(S.slug); return `<p class="tip">⚡ ${n ? `${n}d to exam` : 'Exam today'} — focus on due & weak items.</p>`; };
  const weakKeys = (due, list) => { const now = new Set(dueKeys(due)), got = new Set(list); return Object.keys(due).filter(k => now.has(k) || !got.has(k)); };
  const cardDue = () => dueKeys(S.p.cdue).filter(k => S.idx.cardKeySet.has(k));
  function chapterCardsHTML(c, fav = favSet(), mem = memSet()) {
    return (c.intro ? `<div class="ch-intro md">${c.intro}</div>` : '') + c.cards.map((k, ki) => {
      const key = cardKey(c, k, ki);
      return `<div class="card${fav.has(key) ? ' fav' : ''}${mem.has(key) ? ' mem' : ''}" data-s="${k.stars}" data-no="${esc(k.no)}" data-ki="${ki}" data-key="${esc(key)}">
        <h3>${k.no ? `<span class="no num">${esc(k.no)}</span>` : ''}<span class="t">${esc(k.title)}</span>${starsHTML(k.stars)}</h3>
        <div class="md">${k.html}</div>
        ${refsHTML(k)}${c.appendix ? '' : cardActsHTML(key)}
      </div>`;
    }).join('');
  }
  function hydrateChapter(el) {
    const body = $('.ch-body', el);
    if (!body || !body.dataset.lazy) return;
    delete body.dataset.lazy;
    body.innerHTML = chapterCardsHTML(S.d.chapters[+el.dataset.ci]);
    tblFadeAll(body);
  }
  function chapterHTML(c, ci) {
    const open = S.open.has(ci);
    return `<article class="chapter${c.appendix ? ' fu' : ''}${open ? ' open' : ''}" data-ci="${ci}">
      <button class="ch-head" type="button" aria-expanded="${open}"><span class="ch-no num">${c.appendix ? 'A' : esc(c.id)}</span><span class="ch-t"><strong>${esc(c.title)}</strong><small>${starsHTML(c.stars)}${c.stars ? '　' : ''}${c.cards.length ? `${c.cards.length} cards` : 'Summary'}</small></span>${c.appendix ? '' : chRing(c.id)}${icon('chev', 'class="i chev"')}</button>
      <div class="ch-body"${open ? '' : ' data-lazy="1"'}>${open ? chapterCardsHTML(c) : ''}</div></article>`;
  }
  // ...
  const CH_R = 2 * Math.PI * 12;
  function chRing(id) {
    const x = (S.chStats || {})[id]; if (!x || !x.total) return '';
    const pct = Math.round(x.done / x.total * 100);
    return `<span class="ch-ring ${rateCls(x.rate)}" title="${x.done}/${x.total} done" aria-label="${pct}% done"><svg viewBox="0 0 30 30" aria-hidden="true"><circle class="rbg" cx="15" cy="15" r="12"/><circle class="rfg" cx="15" cy="15" r="12" style="stroke-dasharray:${CH_R * pct / 100} ${CH_R}${pct ? '' : ';opacity:0'}"/></svg><b class="num">${pct}</b></span>`;
  }
  function setChapter(el, open) {
    if (open) hydrateChapter(el);
    el.classList.toggle('open', open); $('.ch-head', el).setAttribute('aria-expanded', open);
    const ci = +el.dataset.ci; open ? S.open.add(ci) : S.open.delete(ci);
  }
  function toggleChapter(el) { setChapter(el, !el.classList.contains('open')); }
  function applyCardFilter() {
    const q = S.search.toLowerCase(), star = S.star, view = S.cardView || '', filtering = !!(q || star || view);
    const fav = favSet(), mem = memSet();
    let found = 0, hiddenMem = 0;
    const chAny = new Map();
    for (const item of allCards()) {
      const { c, k, key, st } = item;
      const viewOk = view === 'fav' ? fav.has(key) : view === 'mem' ? mem.has(key) : (q || !mem.has(key));
      const base = (!star || k.stars === star) && (!q || st.includes(q));
      if (base && !viewOk && !view && mem.has(key)) hiddenMem++;
      const ok = base && viewOk;
      if (ok) { found++; chAny.set(c.id, true); }
    }
    for (const ch of $$('.chapter')) {
      const ci = +ch.dataset.ci, c = S.d.chapters[ci], any = !!chAny.get(c.id);
      ch.hidden = filtering ? !any : (c.cards.length > 0 && !any);
      if (q && any) setChapter(ch, true);
      const body = $('.ch-body', ch);
      if (body && !body.dataset.lazy) {
        for (const card of $$('.card', body)) {
          const k = c.cards[+card.dataset.ki], key = card.dataset.key;
          const md = $('.md', card); if (q || md.querySelector('mark')) md.innerHTML = k.html;
          const viewOk = view === 'fav' ? fav.has(key) : view === 'mem' ? mem.has(key) : (q || !mem.has(key));
          const ok = (!star || k.stars === star) && (!q || S.idx.cardByKey.get(key).st.includes(q)) && viewOk;
          card.hidden = !ok;
          if (ok && q) highlight(card, S.search);
        }
      }
    }
    const f = $('#found');
    const msg = view === 'fav' ? `${found} starred ⭐` : view === 'mem' ? `${found} mastered` : `${found} cards ✨`;
    f.hidden = !(filtering && found) && !hiddenMem;
    f.textContent = (filtering && found ? msg : '') + (hiddenMem && !view ? `${filtering && found ? ' · ' : ''}${hiddenMem} mastered hidden` : '');
    const empty = $('#noCard');
    empty.hidden = !filtering || found > 0;
    empty.innerHTML = view === 'fav' ? `${ART.star}<b class="h">No starred cards</b>Tap ☆ Star on any card.` : view === 'mem' ? `${ART.deck}<b class="h">No mastered cards yet</b>Rate cards "Got it".` : `${ART.search}<b class="h">No matches</b>Try another keyword.`;
  }

  /* ... */
  function deckPool() {
    const fav = favSet(), mem = memSet();
    return allCards().filter(x => (!S.star || x.k.stars === S.star) && (S.cardView === 'fav' ? fav.has(x.key) : S.cardView === 'mem' ? mem.has(x.key) : !mem.has(x.key)));
  }
  const filterScope = () => [S.star ? '★'.repeat(S.star) : '', S.cardView === 'fav' ? 'Starred' : S.cardView === 'mem' ? 'Mastered' : 'Active'].filter(Boolean).join(' · ');
  function wrongCards() { const w = new Set(S.p.wrong); return allCards().filter(x => x.k.refs.some(id => w.has(id))); }
  function openDeckPick() {
    const nAll = deckPool().length, nDue = cardDue().length, nW = wrongCards().length, cr = crunch(), nWeak = cr ? weakKeys(S.p.cdue, S.p.mem).filter(k => S.idx.cardKeySet.has(k)).length : 0;
    const chs = S.d.chapters.filter(c => !c.appendix && c.cards.length);
    openSheet(`<h2 id="sheetTitle">Choose Cards 🎲</h2><p>Recall each card before flipping and rating.</p>${cr ? crunchHint() : ''}
      <div class="pick-list">
        ${nWeak ? `<button class="pick" type="button" data-dk="weak" data-focus><b>⚡ Due + Weak</b><small>${nWeak} cards</small></button>` : ''}
        <button class="pick" type="button" data-dk="all" ${nWeak ? '' : 'data-focus'} ${nAll ? '' : 'disabled'}><b>Current Filter</b><small>${esc(filterScope())} · ${nAll} cards</small></button>
        ${nDue ? `<button class="pick" type="button" data-dk="due"><b>Due Today</b><small>${nDue} cards</small></button>` : ''}
        <button class="pick" type="button" data-dk="wrong" ${nW ? '' : 'disabled'}><b>Cards for Missed Qs</b><small>${nW ? `${nW} cards` : 'No missed Qs'}</small></button>
        <div class="pick pick-ch"><b>Single Chapter</b><span class="sel"><select id="dkCh" aria-label="Chapter">${chs.map(c => `<option value="${esc(c.id)}">${esc(c.id)} ${esc(c.title)} (${c.cards.length})</option>`).join('')}</select></span><button class="btn btn-y sm" type="button" data-dk="ch">Draw</button></div>
      </div>`);
    sheet.onclick = e => { const b = e.target.closest('[data-dk]'); if (!b || b.disabled) return; const k = b.dataset.dk, ch = $('#dkCh')?.value; closeSheet(); startDeck(k, ch); };
  }
  function startDeck(mode = 'all', ch) {
    const all = allCards(), mem = memSet();
    const list = mode === 'due' ? (() => { const due = new Set(cardDue()); return all.filter(x => due.has(x.key)); })()
      : mode === 'weak' ? (() => { const w = new Set(weakKeys(S.p.cdue, S.p.mem)); return all.filter(x => w.has(x.key)); })()
      : mode === 'wrong' ? wrongCards() : mode === 'ch' ? all.filter(x => x.c.id === ch && !mem.has(x.key)) : deckPool();
    const pool = list.map(x => x.key);
    if (!pool.length) { toast('No cards in this selection'); return; }
    mix(pool);
    const chT = mode === 'ch' ? S.d.chapters.find(c => c.id === ch) : null;
    const label = mode === 'due' ? 'Due Today' : mode === 'weak' ? 'Due + Weak' : mode === 'wrong' ? 'Missed Qs' : chT ? `Ch ${chT.id}` : filterScope();
    S.deck = { kind: 'card', keys: pool, i: 0, open: false, n: [0, 0, 0], again: {}, label, mode, ch };
    renderDeck($('#panel'));
    scrollTo({ top: barTop(), behavior: calm ? 'auto' : 'smooth' });
  }
  // ...
  function deckMove(step) {
    const D = S.deck; if (!D) return;
    const go = () => {
      D.i = Math.max(0, Math.min(D.keys.length, D.i + step)); D.open = false; D.ck = [];
      deckRender();
      const top = barTop(); if (scrollY > top) scrollTo({ top });
      const c = $('.deck-card');
      if (c && !calm && c.animate) c.animate(step > 0 ? [{ transform: 'translateY(14px) scale(.95)', opacity: .6 }, { transform: 'none', opacity: 1 }] : [{ transform: 'translateX(-30%) rotate(-6deg)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 280, easing: 'cubic-bezier(.3,1.2,.5,1)' });
    };
    const cur = $('.deck-card');
    if (step > 0 && cur && !calm && cur.animate) cur.animate([{ transform: 'none' }, { transform: 'translateX(115%) rotate(14deg)', opacity: 0 }], { duration: 230, easing: 'cubic-bezier(.5,0,.8,.4)', fill: 'forwards' }).finished.then(go);
    else go();
  }
  function rateCard(k) {
    const D = S.deck; if (!D || !D.open || D.i >= D.keys.length) return;
    const key = D.keys[D.i];
    const d = rateMem(S.p.cdue, S.p.mem, key, k); if (d) logDay(S.p, 'mem', d);
    if (k === 0 && (D.again[key] || 0) < 2) { D.again[key] = (D.again[key] || 0) + 1; D.keys.push(key); }
    D.n[k]++; logDay(S.p, 'cr'); save();
    deckMove(1);
  }
  function renderDeck(panel) {
    syncFocus();
    const D = S.deck, map = S.idx.cardByKey;
    D.keys = D.keys.filter(k => map.has(k));
    let body;
    if (D.i >= D.keys.length) body = deckEndHTML(D, 'cards', S.p.cdue);
    else {
      const x = map.get(D.keys[D.i]), left = D.keys.length - D.i, again = D.again[x.key];
      body = `<div class="deck-stack${left > 1 ? ' l1' : ''}${left > 2 ? ' l2' : ''}"><article class="card deck-card${D.open ? ' open' : ''}${S.p.fav.includes(x.key) ? ' fav' : ''}" data-key="${esc(x.key)}" data-s="${x.k.stars}">
        <small class="deck-ch">${esc(x.c.id)} ${esc(x.c.title)}${again ? '　<span class="again">Missed earlier — try again</span>' : ''}${memTag(S.p.cdue, S.p.mem, x.key)}</small>
        <h3>${x.k.no ? `<span class="no num">${esc(x.k.no)}</span>` : ''}<span class="t">${esc(x.k.title)}</span>${starsHTML(x.k.stars)}</h3>
        ${D.open ? `<div class="md">${x.k.html}</div>${refsHTML(x.k)}` : `<button class="deck-flip" type="button" id="deckFlip">Recall first 🤔<b>Tap to flip</b></button>`}
        ${cardActsHTML(x.key, true)}
      </article></div>${deckNavHTML(D, 'cards', 'Skip')}`;
    }
    panel.innerHTML = deckShellHTML('Back to Cards', D, body);
    tblFadeAll(panel);
    $('#deckExit').onclick = () => { S.deck = null; renderCards(panel); };
    $('#deckAgain')?.addEventListener('click', () => D.mode === 'due' && !cardDue().length ? openDeckPick() : startDeck(D.mode, D.ch));
    $('#deckFlip')?.addEventListener('click', flipDeck);
    $('#deckPrev')?.addEventListener('click', () => deckMove(-1));
    $('#deckNext')?.addEventListener('click', () => deckMove(1));
    panel.onclick = e => {
      if (clozeTap(e)) return;
      const rt = e.target.closest('[data-rate]'); if (rt) { rateCard(+rt.dataset.rate); return; }
      // ...
      const r = e.target.closest('.ref[data-q]'); if (r) { goQuiz(r.dataset.q); toast('Switch back to Cards when done 🎲', { bottom: true, ms: 3200 }); return; }
      const b = e.target.closest('[data-cardact]'); if (b) cardAct(b);
    };
  }
  function flipDeck() {
    const D = S.deck, panel = $('#panel'), card = $('.deck-card', panel);
    if (!D || D.open || !card) return;
    if (calm || !card.animate) { D.open = true; deckRender(); return; }
    card.animate([{ transform: 'perspective(1000px) rotateY(0)' }, { transform: 'perspective(1000px) rotateY(90deg)' }], { duration: 170, easing: 'ease-in' }).finished.then(() => {
      D.open = true; deckRender();
      $('.deck-card', panel)?.animate([{ transform: 'perspective(1000px) rotateY(-90deg)' }, { transform: 'perspective(1000px) rotateY(0)' }], { duration: 380, easing: 'cubic-bezier(.3,1.3,.5,1)' });
    });
  }
  function highlight(root, q) {
    if (!q) return;
    const lq = q.toLowerCase();
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const nodes = []; while (walker.nextNode()) nodes.push(walker.currentNode);
    for (const n of nodes) {
      const i = n.data.toLowerCase().indexOf(lq); if (i < 0) continue;
      const m = document.createElement('mark'); const after = n.splitText(i); after.splitText(q.length);
      m.textContent = after.data; after.replaceWith(m);
    }
  }
  function searchEgg(q) {
    
    
    
    
  }
  function goCard(no) {
    hideVerdict();
    S.search = ''; S.star = 0; S.cardView = ''; S.deck = null;
    const ci = S.d.chapters.findIndex(c => c.cards.some(k => k.no === no));
    if (ci < 0) return;
    S.open.add(ci);
    setTab(0, false);
    const card = $(`.card[data-no="${CSS.escape(no)}"]`);
    if (!card) return;
    card.hidden = false; card.closest('.chapter').hidden = false; // Reveal mastered cards when jumped to directly
    whenSettled(() => { card.scrollIntoView({ block: 'start', behavior: calm ? 'auto' : 'smooth' }); flash(card); });
  }

  /* ... */
  function renderHot(panel) {
    panel.innerHTML = `<p class="found">Tap any question, card, or chapter link to jump straight there 👆</p><div class="md" id="hotMd">${S.d.hot}</div>`;
    linkHot($('#hotMd'));
    tblFadeAll(panel);
    panel.onclick = e => {
      const b = e.target.closest('.hl'); if (!b) return;
      if (b.dataset.q) goQuiz(b.dataset.q);
      else if (b.dataset.subj) goSubj(b.dataset.subj);
      else if (b.dataset.card) goCard(b.dataset.card);
      else if (b.dataset.chap) goChapter(b.dataset.chap);
    };
  }
  // ...
  function linkHot(root) {
    const qIds = S.qMap, sIds = S.idx.subjIdSet, cardNos = S.idx.cardByNo;
    const chIds = new Set(S.d.chapters.filter(c => !c.appendix).map(c => c.id));
    const btn = (attr, val) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'hl num'; b.dataset[attr] = val; b.textContent = val; return b; };
    const swap = (node, re, make) => {
      const t = node.data; let m, last = 0; const frag = document.createDocumentFragment(); let hit = false;
      re.lastIndex = 0;
      while ((m = re.exec(t))) {
        const el = make(m[0]); if (!el) continue;
        hit = true; frag.append(t.slice(last, m.index), el); last = m.index + m[0].length;
      }
      if (!hit) return; frag.append(t.slice(last)); node.replaceWith(frag);
    };
    const texts = el => { const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); const res = []; while (w.nextNode()) if (!w.currentNode.parentElement.closest('button')) res.push(w.currentNode); return res; };
    for (const tbl of root.querySelectorAll('table')) {
      const heads = [...tbl.querySelectorAll('thead th')].map(th => th.textContent.trim());
      heads.forEach((h, col) => {
        const kind = /Card/i.test(h) ? 'card' : h === 'Ch' ? 'chap' : '';
        if (!kind) return;
        for (const tr of tbl.querySelectorAll('tbody tr')) {
          const td = tr.children[col]; if (!td) continue;
          for (const n of texts(td)) swap(n, kind === 'card' ? /\d+-\d+/g : /\d{2}/g, v => (kind === 'card' ? cardNos : chIds).has(v) ? btn(kind, v) : null);
        }
      });
    }
    for (const n of texts(root)) swap(n, /[A-Za-z0-9][A-Za-z0-9_-]*[A-Za-z0-9]/g, v => qIds[v] ? btn('q', v) : sIds.has(v) ? btn('subj', v) : null);
  }
  function goChapter(id) {
    S.search = ''; S.star = 0; S.cardView = ''; S.deck = null;
    const ci = S.d.chapters.findIndex(c => c.id === id); if (ci < 0) return;
    S.open.add(ci); setTab(0, false);
    const ch = $(`.chapter[data-ci="${ci}"]`);
    if (ch) whenSettled(() => { ch.scrollIntoView({ block: 'start', behavior: calm ? 'auto' : 'smooth' }); flash(ch); });
  }

  /* ... */
  function buildList() {
    if (S.p.tab === 4) { // Keep sequential 1-60 order in Cram mode
      const fz = qf(), za = dzA();
      S.list = S.idx.dzList.filter(q => (fz.mode !== 'wrong' || za[q.id]?.[1] === 0) && (fz.mode !== 'fresh' || !za[q.id])).map(q => q.id);
      const i = S.list.indexOf(S.p.lastZ); S.cur = i < 0 ? 0 : i; return;
    }
    if (S.round) { const i = S.round.ids.indexOf(S.list[S.cur]); S.list = S.round.ids.slice(); S.cur = i < 0 ? 0 : i; return; }
    const f = S.p.f, wrong = new Set(S.p.wrong), due = new Set(f.mode === 'due' ? dueIds(S.p, S.qMap) : []);
    S.list = S.d.quiz.filter(q => (f.stop || q.st !== 'stop') && (!f.ch || q.ch === f.ch)
      && (f.cut || !q.cut) && (!f.src || q.src === f.src) && (!f.stt || q.st === f.stt) && (!f.zd || q.zd) && (!f.hz || q.hz)
      && (f.mode !== 'wrong' || wrong.has(q.id)) && (f.mode !== 'hard' || (S.p.miss[q.id] || 0) >= 2) && (f.mode !== 'fresh' || !S.p.a[q.id]) && (f.mode !== 'due' || due.has(q.id))).map(q => q.id);
    if (f.rand) shuffle(S.list, f.rand);
    const i = S.list.indexOf(S.p.last);
    S.cur = i < 0 ? 0 : i;
  }
  // ...
  // ...
  function shuffle(arr, seed) {
    const h = id => { let x = seed >>> 0; for (const c of id) x = Math.imul(x ^ c.charCodeAt(0), 2654435761) >>> 0; x ^= x >>> 15; return Math.imul(x, 2246822519) >>> 0; };
    const k = new Map(arr.map(id => [id, h(id)]));
    return arr.sort((a, b) => k.get(a) - k.get(b));
  }
  /* ... */
  function startRound() {
    const keepRound = S.round; S.round = null; buildList(); S.round = keepRound;
    const pool = S.list.map(id => S.qMap[id]).filter(q => q.st !== 'stop');
    const wrong = new Set(S.p.wrong);
    const fresh = mix(pool.filter(q => !S.p.a[q.id])), miss = mix(pool.filter(q => S.p.a[q.id] && wrong.has(q.id))), rest = mix(pool.filter(q => S.p.a[q.id] && !wrong.has(q.id)));
    const ids = [...fresh, ...miss, ...rest].slice(0, 10).map(q => q.id);
    if (!ids.length) { toast('No questions in this filter'); return; }
    beginRound(ids);
  }
  function beginRound(ids, extra) {
    S.roundHold = null; // Discard paused round when starting a new one
    S.round = { ids, res: {}, skip: new Set(), done: false, t0: Date.now(), ...extra };
    S.list = ids.slice(); S.cur = 0; // Start from item 1
    $('#panel').className = '';
    renderQuiz($('#panel'));
    toQuiz(true);
  }
  /* ... */
  function redoPool() {
    const keep = S.round; S.round = null; buildList(); S.round = keep;
    return S.list.filter(id => S.qMap[id].st !== 'stop');
  }
  function redoStart(ids) {
    S.p.redo = { redo: true, ids, all: S.p.redo?.all || ids, a: {}, res: {}, cur: 0, done: false, streak: 0 };
    save(); redoEnter();
  }
  function redoEnter() {
    const R = S.p.redo;
    S.round = R; S.list = R.ids.slice(); S.cur = Math.min(R.cur || 0, R.ids.length - 1);
    $('#panel').className = '';
    renderQuiz($('#panel'));
    toQuiz(true);
  }
  // ...
  function redoResume() {
    const R = S.p.redo, valid = id => S.qMap[id] && S.qMap[id].st !== 'stop';
    R.ids = R.ids.filter(valid); R.all = R.all.filter(valid);
    if (!R.ids.length) { delete S.p.redo; save(); toast('Previous redo expired; starting fresh', { bottom: true }); return; }
    const a = {}, res = {};
    for (const id of R.ids) if (R.a[id]) { const ok = judge(S.qMap[id], R.a[id][0]) ? 1 : 0; a[id] = [R.a[id][0], ok]; res[id] = ok; }
    R.a = a; R.res = res;
    redoEnter();
  }
  function redoChoose() {
    const ids = redoPool();
    if (!ids.length) { toast('No questions in this filter'); return; }
    const f = S.p.f, ch = f.ch && S.d.chapters.find(c => c.id === f.ch), mode = { fresh: 'Unseen', wrong: 'Wrong', hard: 'Stubborn', due: 'Due Today' }[f.mode];
    openSheet(`<h2 id="sheetTitle">🔁 Redo Set</h2><p><b>${ch ? esc(ch.id + ' ' + ch.title) : 'All Chapters'}${mode ? ' · ' + mode : ''}</b> (<b class="num">${ids.length}</b> Qs). Does not affect stats or wrong list.</p>
      <div class="redo-opts"><button class="chip" type="button" id="redoRand" aria-pressed="${!!f.rand}">🎲 Shuffle</button></div>
      <button class="btn btn-b" type="button" id="redoGoNow" style="width:100%" data-focus>Start</button>`);
    $('#redoRand').onclick = e => e.currentTarget.setAttribute('aria-pressed', e.currentTarget.getAttribute('aria-pressed') !== 'true');
    $('#redoGoNow').onclick = () => {
      const pos = new Map(S.d.quiz.map((q, k) => [q.id, k]));
      const list = $('#redoRand').getAttribute('aria-pressed') === 'true' ? mix(ids.slice()) : ids.slice().sort((x, y) => pos.get(x) - pos.get(y));
      closeSheet(); delete S.p.redo; redoStart(list);
    };
  }
  function openRedo() {
    const R = S.p.redo;
    if (!R) { redoChoose(); return; }
    if (R.done) { redoResume(); return; }
    openSheet(`<h2 id="sheetTitle">Resume Redo?</h2><p>Answered <b class="num">${Object.keys(R.a).length}</b> / <b class="num">${R.ids.length}</b>.</p>
      <div class="acts redo-acts"><button class="btn btn-b" type="button" id="redoCont" data-focus>Resume</button><button class="btn btn-ghost" type="button" id="redoNew">Start New</button></div>`);
    $('#redoCont').onclick = () => { closeSheet(); redoResume(); };
    $('#redoNew').onclick = () => { closeSheet(); delete S.p.redo; save(); paintRedoCta(); redoChoose(); };
  }
  function paintRedoCta() {
    const el = $('#redoSub'); if (!el) return;
    const R = S.p.redo;
    el.textContent = R ? (R.done ? 'Last redo complete — view score' : `Resume #${Math.min((R.cur || 0) + 1, R.ids.length)} / ${R.ids.length}`) : `${S.list.filter(id => S.qMap[id].st !== 'stop').length} Qs · Stats unchanged`;
  }
  function paintRedoTop() {
    const el = $('#redoNote'), R = S.round; if (!el || !R?.redo) return;
    const right = Object.values(R.res).filter(x => x === 1).length, miss = Object.values(R.res).filter(x => x === 0).length;
    el.textContent = `Redo: ${right} right · ${miss} wrong · ${R.ids.length - right - miss} left`;
  }
  function redoEnd(panel) {
    const R = S.round, n = R.ids.length, right = R.ids.filter(id => R.res[id] === 1).length, missed = R.ids.filter(id => R.res[id] === 0), skipped = n - right - missed.length;
    const first = !R.shown; R.shown = true; save();
    hideVerdict();
    const msg = right === n ? 'Perfect! 💯' : right >= n * .8 ? 'Solid! 😎' : right >= n * .6 ? 'Good effort 🙂' : 'Warm-up complete 🫂';
    panel.innerHTML = `<div class="round-end" id="roundEnd"><span class="re-b r1" aria-hidden="true"></span><span class="re-b r2" aria-hidden="true"></span>
      <div class="re-score"><b class="num">${right}</b><small class="num"> / ${n}</small></div>
      <h2>${msg}</h2><p>${skipped ? `Skipped ${skipped}.` : ''}Stats and wrong list unchanged.</p>
      ${missed.length ? `<p>Missed in this redo:</p><div class="refs">${missed.map(id => `<button class="ref num miss" type="button" data-q="${esc(id)}">${esc(id)}</button>`).join('')}</div>` : ''}
      <div class="acts">${missed.length ? `<button class="btn btn-b" type="button" id="redoMiss">Redo ${missed.length} Missed</button>` : ''}<button class="btn ${missed.length ? 'btn-ghost' : 'btn-b'}" type="button" id="redoAll">Redo All (${R.all.length})</button><button class="btn btn-ghost" type="button" id="redoExit">Back to Quiz</button></div></div>`;
    const again = ids => { const all = R.all; S.p.redo = { all }; redoStart(ids); };
    $('#redoMiss')?.addEventListener('click', () => again(missed.slice()));
    $('#redoAll').onclick = () => again(R.all.slice());
    $('#redoExit').onclick = () => { delete S.p.redo; S.round = null; save(); panel.className = 'quiz-panel'; renderQuiz(panel); };
    panel.onclick = e => { const r = e.target.closest('.ref[data-q]'); if (r) redoPeek(r.dataset.q); };
    if (first && right >= n * .8) { const rc = $('#roundEnd').getBoundingClientRect(); CF.burst(rc.left + rc.width / 2, rc.top + 40, 46, { speed: 760 }); sfx.party(); }
  }
  // ...
  function redoPeek(id) {
    const q = S.qMap[id], a = S.round?.a?.[id]; if (!q || !a) return;
    openSheet(`<h2 id="sheetTitle" class="num">${esc(id)}</h2><p class="stem">${q.stem}</p><div class="opts">${q.opts.map((o, i) => { const c = optCls(q, i, a[0]); return o ? `<button class="opt ${c}${isMulti(q) ? ' multi' : ''}" type="button" disabled><span class="ink"></span><span class="k"><b>${L5[i]}</b>${CK_SVG}</span><span class="tx">${o}</span>${optTag(q, c)}</button>` : ''; }).join('')}</div>${isMulti(q) ? `<p class="mdiff">${multiDiff(q, a[0])}</p>` : ''}${explainHTML(q, false, true)}`);
    negHL($('.stem', sheet));
    bindPeek(sheet);
    sheet.onclick = e => { if (e.target.closest('[data-card]')) closeSheet(); }; // Close sheet when jumping to full chapter
  }
  /* ... */
  function roundEnd(panel) {
    const R = S.round, n = R.ids.length, right = R.ids.filter(id => R.res[id] === 1).length, missed = R.ids.filter(id => R.res[id] === 0), skipped = R.ids.filter(id => R.res[id] == null).length;
    R.t1 = R.t1 || Date.now();
    const sec = Math.max(1, Math.round((R.t1 - R.t0) / 1000));
    const st = right === n ? ['Perfect', 'var(--ok-edge)', '100% Perfect! 💯'] : right >= n * .8 ? ['Solid', 'var(--b-edge)', 'Great round! 😎'] : right >= n * .6 ? ['Good', 'var(--y-edge)', 'Nice work 🙂'] : ['Warm-up', 'var(--c-edge)', 'Good warm-up 🫂'];
    const res = R.ids.map(id => R.res[id] === 1 ? 1 : R.res[id] === 0 ? 0 : -1);
    const quiet = calm || R.shown; R.shown = true;
    hideVerdict();
    panel.innerHTML = `<div class="round-end" id="roundEnd"><span class="re-b r1" aria-hidden="true"></span><span class="re-b r2" aria-hidden="true"></span>
      <div class="re-cells" id="reCells" style="--n:${n > 15 ? Math.ceil(n / 2) : n}" aria-hidden="true">${res.map(() => '<i></i>').join('')}</div>
      <div class="re-score"><b class="num" id="reN">${quiet ? right : 0}</b><small class="num"> / ${n}</small><span class="stamp" id="stamp" style="--sc:${st[1]}${quiet ? ';opacity:1' : ''}">${st[0]}</span></div>
      <h2>${st[2]}</h2><p>Time <span class="num">${sec >= 60 ? `${Math.floor(sec / 60)}m ` : ''}${sec % 60}s</span>${skipped ? ` · ${skipped} skipped` : ''}</p>
      ${missed.length ? `<p>Missed this round:</p><div class="refs">${missed.map(id => `<button class="ref num miss" type="button" data-q="${esc(id)}">${esc(id)}</button>`).join('')}</div>` : ''}
      ${n <= 12 ? '<figure class="re-art"><img id="reArt" alt="Round art"><figcaption>Round summary art</figcaption></figure>' : ''}
      <div class="acts"><button class="btn btn-b" type="button" id="roundAgain">Another 10 ⚡</button><button class="btn btn-ghost" type="button" id="roundExit">Back to Quiz</button></div></div>`;
    $('#roundAgain')?.addEventListener('click', startRound);
    $('#roundExit').onclick = () => { S.round = null; panel.className = 'quiz-panel'; renderQuiz(panel); };
    panel.onclick = e => { const r = e.target.closest('.ref[data-q]'); if (r) { S.round = null; goQuiz(r.dataset.q); } };
    const card = $('#roundEnd'), cells = $$('#reCells i'), img = $('#reArt');
    const flip = (c, k) => { const x = res[k]; c.className = x === 1 ? 'r' : x === 0 ? 'w' : 's'; c.textContent = x === 1 ? '✓' : x === 0 ? '✕' : '–'; };
    const setArt = () => { if (card.isConnected && img) img.src = makeArt(res, S.d.name); };
    const art = () => document.fonts?.load ? document.fonts.load('700 30px Fredoka', '0123456789/').then(setArt, setArt) : setArt();
    if (quiet) { cells.forEach(flip); if (img) img.style.opacity = 1; art(); return; }
    const later = (fn, ms) => setTimeout(() => { if (card.isConnected) fn(); }, ms);
    cells.forEach((c, k) => later(() => {
      anim(c, [{ transform: 'rotateY(0)' }, { transform: 'rotateY(90deg)' }], { duration: 110, easing: IN });
      later(() => { flip(c, k); anim(c, [{ transform: 'rotateY(-90deg)' }, { transform: 'none' }], {}); }, 110);
      sfx.tick(k);
    }, 250 + k * 90));
    const num = $('#reN'), t0 = performance.now() + 300, dur = 900;
    const step = now => { if (!num.isConnected) return; const k = Math.max(0, Math.min(1, (now - t0) / dur)); num.textContent = Math.round(right * (1 - (1 - k) ** 3)); if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
    later(() => { num.textContent = right; }, 300 + dur + 50);
    later(() => {
      const sp = $('#stamp'); sp.style.opacity = 1;
      anim(sp, [{ transform: 'scale(2.6) rotate(-24deg)', opacity: 0 }, { transform: 'scale(.92) rotate(-12deg)', opacity: 1, offset: .55 }, { transform: 'rotate(-12deg)' }], { duration: 520, easing: OUT });
      anim(card, [{ transform: 'none' }, { transform: 'translateY(3px)', offset: .3 }, { transform: 'none' }], { duration: 260, delay: 230, easing: OUT });
      sfx.stamp();
      if (right >= n * .8) later(() => { const rc = num.getBoundingClientRect(); CF.burst(rc.left + rc.width / 2, rc.top + 20, 46, { speed: 760 }); sfx.party(); }, 260);
      art(); if (img) img.style.opacity = 1;
      anim(img, [{ opacity: 0, transform: 'translateY(10px) rotate(-3deg) scale(.96)' }, { opacity: 1, transform: 'none' }], { delay: 300, fill: 'backwards' });
    }, 250 + n * 90 + 250);
  }
  /* ... */
  function makeArt(res, name) {
    const W = 600, cv = document.createElement('canvas'); cv.width = cv.height = W; const g = cv.getContext('2d');
    const dark = matchMedia('(prefers-color-scheme: dark)').matches, ink = dark ? '#F4F4F7' : '#1E1E24';
    let seed = res.reduce((h, x, k) => Math.imul(h ^ ((x + 2) * (k + 7)), 2654435761) >>> 0, new Date().getDate() * 97 + 13);
    const rnd = () => { seed = (seed + 0x6D2B79F5) >>> 0; let t = seed; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    g.fillStyle = dark ? '#1F1F27' : '#FFF9EC'; g.fillRect(0, 0, W, W);
    const cols = ['#FFD43B', '#FF6B6B', '#38D9A9', '#4DABF7', '#9775FA'];
    const spots = []; for (let y = 0; y < 3; y++) for (let x = 0; x < 4; x++) spots.push([x, y]);
    for (let i = spots.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [spots[i], spots[j]] = [spots[j], spots[i]]; }
    const rr = (x, y, w, h, r) => { if (g.roundRect) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h); };
    res.forEach((x, k) => {
      const [cx, cy] = spots[k], px = 90 + cx * 140 + (rnd() - .5) * 60, py = 110 + cy * 160 + (rnd() - .5) * 60, sz = 70 + rnd() * 70, rot = rnd() * Math.PI;
      const col = cols[(k + Math.floor(rnd() * 5)) % 5], sh = ['dot', 'sq', 'ring', 'half', 'star', 'tri'][Math.floor(rnd() * 6)];
      g.save(); g.translate(px, py); g.rotate(rot);
      g.beginPath(); const h = sz / 2;
      if (sh === 'dot') g.arc(0, 0, h, 0, 6.283);
      else if (sh === 'sq') rr(-h, -h, sz, sz, sz * .26);
      else if (sh === 'ring') { g.arc(0, 0, h, 0, 6.283); g.moveTo(h * .5, 0); g.arc(0, 0, h * .5, 0, 6.283, true); }
      else if (sh === 'half') g.arc(0, 0, h, 0, Math.PI);
      else if (sh === 'star') { for (let i = 0; i < 8; i++) { const r = i % 2 ? h * .4 : h, a = i * Math.PI / 4; g[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); }
      else { g.moveTo(0, -h); g.lineTo(h, h * .8); g.lineTo(-h, h * .8); g.closePath(); }
      if (x === 1) {
        g.shadowColor = '#0000004d'; g.shadowBlur = 16; g.shadowOffsetY = 8;
        const gr = g.createRadialGradient(-h * .35, -h * .4, 2, 0, 0, h * 1.1); gr.addColorStop(0, '#ffffffcc'); gr.addColorStop(.35, col); gr.addColorStop(1, col);
        g.fillStyle = gr; g.fill('evenodd');
      } else { g.setLineDash(x === 0 ? [10, 9] : [2, 10]); g.lineWidth = 6; g.lineCap = 'round'; g.strokeStyle = x === 0 ? '#FF6B6B' : (dark ? '#6C6C78' : '#ADB5BD'); g.stroke(); }
      g.restore();
    });
    for (let k = 0; k < 14; k++) { g.fillStyle = ink; g.globalAlpha = .8; g.beginPath(); g.arc(30 + rnd() * 540, 30 + rnd() * 500, 2 + rnd() * 4, 0, 6.283); g.fill(); }
    g.globalAlpha = 1;
    const day = dayBase(), right = res.filter(x => x === 1).length;
    g.fillStyle = ink; g.font = '700 30px Fredoka, ui-rounded, sans-serif'; g.fillText(`${day.getMonth() + 1}/${day.getDate()}  ${right}/${res.length}`, 34, W - 36);
    g.font = '900 26px ui-rounded, "PingFang SC", "Microsoft YaHei", sans-serif'; g.textAlign = 'right'; g.fillText(name || '', W - 34, W - 38);
    try { return cv.toDataURL('image/png'); } catch (_) { return ''; }
  }
  /* ... */
  function rangeText() {
    const f = S.p.f, ch = f.ch && S.d.chapters.find(c => c.id === f.ch);
    const mode = { fresh: 'Unseen', wrong: 'Wrong', hard: '🧱 Stubborn', due: '📅 Due Today' }[f.mode] || '';
    const st = { ok: 'Verified', q: 'Unverified', warn: 'Conditional' }[f.stt];
    return [`<b>${ch ? esc(ch.id + ' ' + ch.title) : 'All Chapters'}</b>`, (mode ? mode + ' ' : '') + `<span class="num">${S.list.length}</span> Qs`, f.src && esc(f.src), st,
      f.zd && '🎯 Key', f.hz && '🎙️ Focus', f.cut && '+Optional', f.stop && '+Ungraded', f.rand && '🎲 Shuffle', prefs.auto && '⏩ Auto-next', prefs.sfx && '🔔'].filter(Boolean).join(' · ');
  }
  function paintRange() { const t = $('#rangeT'); if (t) t.innerHTML = rangeText(); paintRedoCta(); }
  function syncRange() {
    const b = $('#rangeBtn'), body = $('#rangeBody'); if (!b) return;
    b.setAttribute('aria-expanded', !!S.rangeOpen); body.classList.toggle('open', !!S.rangeOpen);
    body.inert = !S.rangeOpen && !wide(); // Prevent tab focus while range drawer is collapsed
  }
  wideMQ.addEventListener?.('change', () => S && syncRange());
  // ...
  function paintCells(pulse) {
    const R = S.round, box = $('#cells'); if (!R || !box) return;
    [...box.children].forEach((c, k) => { const id = R.ids[k], x = R.res[id]; c.className = (x === 1 ? 'r' : x === 0 ? 'w' : R.skip.has(id) ? 's' : '') + (k === S.cur ? ' cur' : ''); });
    if (pulse) anim(box.children[S.cur], [{ transform: 'scale(1.5,1.8)' }, { transform: 'none' }], {});
  }
  function renderQuiz(panel) {
    const d = S.d, f = S.p.f;
    panel.onclick = null;
    syncFocus();
    // ...
    if (S.round?.redo) {
      if (S.round.done) { redoEnd(panel); return; }
      panel.innerHTML = `<div id="quiz"></div>
        <div class="qnav" id="qnav"><button class="btn btn-ghost" type="button" id="prevQ">Prev</button><button class="btn btn-b" type="button" id="nextQ">Next</button></div>`;
      $('#prevQ').onclick = prevQuestion;
      $('#nextQ').onclick = nextQuestion;
      buildList(); paintQuestion(); return;
    }
    if (S.round) {
      if (S.round.done) { roundEnd(panel); return; }
      panel.innerHTML = `<div class="cells" id="cells" style="--n:${S.round.ids.length > 15 ? Math.ceil(S.round.ids.length / 2) : S.round.ids.length}" aria-hidden="true">${'<i></i>'.repeat(S.round.ids.length)}</div>
        <div id="quiz"></div>
        <div class="qnav" id="qnav"><button class="btn btn-ghost" type="button" id="prevQ">Prev</button><button class="btn btn-b" type="button" id="nextQ">Next</button></div>`;
      $('#prevQ').onclick = prevQuestion;
      $('#nextQ').onclick = nextQuestion;
      buildList(); paintQuestion(); return;
    }
    const H = S.roundHold, hLeft = H ? H.ids.filter(id => H.res[id] == null).length : 0;
    const inPool = q => f.cut || !q.cut;
    const chs = d.chapters.filter(c => !c.appendix).map(c => [c.id, c.title, d.quiz.filter(q => q.ch === c.id && (f.stop || q.st !== 'stop') && inPool(q)).length]).filter(c => c[2]);
    const srcs = [...new Set(d.quiz.map(q => q.src))];
    const sts = [['ok', 'Verified only'], ['q', 'Unverified only'], ['warn', 'Conditional only']].map(([k, t]) => [k, t, d.quiz.filter(q => q.st === k).length]).filter(x => x[2]);
    const nDue = dueIds(S.p, S.qMap).length, nHard = hardIds().length;
    panel.innerHTML = `<div class="qside">
      ${nDue && f.mode !== 'due' ? `<button class="review-cta" type="button" id="dueGo"><span class="ico">📅</span><span class="t"><strong>Due Today: <span class="num">${nDue}</span></strong><small>Missed questions scheduled for review</small></span>${icon('right')}</button>` : ''}
      <button class="range" type="button" id="rangeBtn" aria-expanded="${!!S.rangeOpen}" aria-controls="rangeBody"><span class="ri" aria-hidden="true">🔎</span><span class="t"><span class="sr">Filter: </span><span id="rangeT"></span></span>${icon('chev', 'class="i chev"')}</button>
      <div class="range-body${S.rangeOpen ? ' open' : ''}" id="rangeBody"><div><div class="fbox">
        <span class="sel"><select id="fCh" aria-label="Filter by chapter"><option value="">All Chapters</option>${chs.map(([id, t, n]) => `<option value="${esc(id)}"${f.ch === id ? ' selected' : ''}>${esc(id)} ${esc(t)} (${n})</option>`).join('')}</select></span>
        <div class="seg" role="group" aria-label="Question pool">${[['', 'All'], ['fresh', 'Unseen'], ['wrong', 'Wrong'], ['due', 'Due', nDue, 'nDue'], ['hard', 'Stubborn', nHard]].map(([k, t, n, nid]) => `<button type="button" data-mode="${k}" aria-pressed="${(f.mode || '') === k}">${t}${n != null ? `<span class="n num"${nid ? ` id="${nid}"` : ''}>${n || ''}</span>` : ''}</button>`).join('')}</div>
        ${(() => {
          // ...
          const g1 = (d.quiz.some(q => q.zd) ? `<button class="chip" type="button" id="fZd" aria-pressed="${!!f.zd}">🎯 Key</button>` : '') + (d.quiz.some(q => q.hz) ? `<button class="chip" type="button" id="fHz" aria-pressed="${!!f.hz}">🎙️ Focus</button>` : '');
          const g2 = (srcs.length > 1 ? `<span class="sel"><select id="fSrc" aria-label="Source"><option value="">All Sources</option>${srcs.map(s => `<option${f.src === s ? ' selected' : ''}>${esc(s)}</option>`).join('')}</select></span>` : '')
            + (sts.length > 1 ? `<span class="sel"><select id="fSt" aria-label="Status"><option value="">All Statuses</option>${sts.map(([k, t, n]) => `<option value="${k}"${f.stt === k ? ' selected' : ''}>${t} (${n})</option>`).join('')}</select></span>` : '');
          const g3 = (d.quiz.some(q => q.cut) ? `<button class="chip" type="button" id="fCut" aria-pressed="${!!f.cut}">+Optional <span class="n num">${d.quiz.filter(q => q.cut).length}</span></button>` : '')
            + `<button class="chip" type="button" id="fStop" aria-pressed="${!!f.stop}">Ungraded</button>`;
          const grp = (t, h) => h ? `<div class="grp">${t}</div><div class="frow">${h}</div>` : '';
          return `<details class="more" id="moreF"${S.moreOpen ? ' open' : ''}><summary>More Filters<span class="cnt num" id="moreN"></span><span class="chev">${icon('chev')}</span></summary><div class="in">
            ${grp('Tags', g1)}${grp('Source & Status', g2)}${grp('Extra', g3)}</div></details>`;
        })()}
        <div class="fprefs"><span>Options</span>
          <button class="ib" type="button" id="fRand" aria-pressed="${!!f.rand}">🎲 Shuffle</button>
          <button class="ib" type="button" id="fAuto" aria-pressed="${!!prefs.auto}">⏩ Auto-next</button>
          <button class="ib" type="button" data-sfx aria-pressed="${!!prefs.sfx}">🔔 Sound</button>
        </div>
      </div></div></div>
      ${hLeft ? `<button class="round-cta hold-cta" type="button" id="holdGo"><span class="ico">⏯️</span><span class="t"><strong>Resume Round</strong><small>${hLeft}/${H.ids.length} left</small></span>${icon('right')}</button>` : ''}
      <button class="round-cta" type="button" id="roundGo"><span class="ico">⚡</span><span class="t"><strong>${hLeft ? 'New 10-Q Round' : 'Quick 10'}</strong><small>10 questions from current filter</small></span>${icon('right')}</button>
      <button class="round-cta redo-cta" type="button" id="redoGo"><span class="ico">🔁</span><span class="t"><strong>Redo Set</strong><small id="redoSub"></small></span>${icon('right')}</button>
      <div class="side-btns"><button class="btn btn-ghost sm" type="button" id="weakGo">📊 Weak Chapters</button><button class="btn btn-ghost sm" type="button" id="printGo">🖨️ Print Missed</button></div>
      </div><div class="qmain">
      <div id="quiz"></div>
      <div class="qnav" id="qnav">
        <button class="btn btn-ghost" type="button" id="prevQ">Prev</button>
        <button class="btn btn-b" type="button" id="nextQ">Next</button>
      </div></div>`;
    $('#roundGo').onclick = startRound;
    // ...
    $('#holdGo')?.addEventListener('click', () => {
      const R = S.roundHold; S.roundHold = null; S.round = R;
      S.list = R.ids.slice(); S.cur = Math.max(0, R.ids.findIndex(id => R.res[id] == null));
      panel.className = ''; renderQuiz(panel); toQuiz(true);
    });
    $('#redoGo').onclick = openRedo;
    $('#weakGo').onclick = showWeak;
    $('#printGo').onclick = showPrint;
    $('#rangeBtn').onclick = () => { S.rangeOpen = !S.rangeOpen; syncRange(); };
    syncRange();
    $('[data-sfx]', panel).onclick = () => { toggleSfx(); paintRange(); };
    $('#fAuto').onclick = e => { prefs.auto = !prefs.auto; savePrefs(); e.currentTarget.setAttribute('aria-pressed', prefs.auto); paintRange(); toast(prefs.auto ? 'Auto-advance ON ⏩' : 'Auto-advance OFF', { bottom: true, ms: 3000 }); };
    $('#dueGo')?.addEventListener('click', () => startDue());
    const refilter = () => { S.p.last = S.list[S.cur] || S.p.last; save(); buildList(); paintQuestion(); paintMore(); };
    // ...
    const recount = () => $$('#fCh option', panel).forEach(o => { if (!o.value) return; const n = d.quiz.filter(q => q.ch === o.value && (f.stop || q.st !== 'stop') && inPool(q)).length; o.textContent = o.textContent.replace(/（\d+）$/, `（${n}）`); });
    $('#fCh').onchange = e => { f.ch = e.target.value; refilter(); };
    $('#fSrc') && ($('#fSrc').onchange = e => { f.src = e.target.value; refilter(); });
    $('#fSt') && ($('#fSt').onchange = e => { f.stt = e.target.value; refilter(); toast(`${e.target.selectedOptions[0].textContent.replace(/\(\d+\)/, '')}: ${S.list.length} Qs`, { bottom: true, ms: 2200 }); flash($('#quiz')); });
    // ...
    const paintMore = () => { const n = [f.zd, f.hz, f.src, f.stt, f.cut, f.stop].filter(Boolean).length, el = $('#moreN'); if (el) el.textContent = n || ''; };
    paintMore();
    if ($('#moreF')) $('#moreF').ontoggle = e => { S.moreOpen = e.currentTarget.open; };
    // ...
    $$('[data-mode]', panel).forEach(b => b.onclick = () => {
      f.mode = b.dataset.mode;
      $$('[data-mode]', panel).forEach(x => x.setAttribute('aria-pressed', f.mode === x.dataset.mode)); refilter();
      // ...
      toast(`${S.list.length} questions in current filter`, { bottom: true, ms: 2200 });
      flash($('#quiz'));
    });
    $('#fZd') && ($('#fZd').onclick = e => { f.zd = !f.zd; e.currentTarget.setAttribute('aria-pressed', f.zd); refilter(); toast(`${S.list.length} questions`, { bottom: true, ms: 2200 }); flash($('#quiz')); });
    $('#fHz') && ($('#fHz').onclick = e => { f.hz = !f.hz; e.currentTarget.setAttribute('aria-pressed', f.hz); refilter(); toast(`${S.list.length} questions`, { bottom: true, ms: 2200 }); flash($('#quiz')); });
    $('#fCut') && ($('#fCut').onclick = e => { f.cut = !f.cut; e.currentTarget.setAttribute('aria-pressed', f.cut); refilter(); recount(); toast(`${S.list.length} questions`, { bottom: true, ms: 3200 }); flash($('#quiz')); });
    if ($('#fStop')) $('#fStop').onclick = e => { f.stop = !f.stop; e.currentTarget.setAttribute('aria-pressed', f.stop); refilter(); recount(); if (f.stop) toast('Including ungraded sample items 🤔', { ms: 4200 }); };
    $('#fRand').onclick = e => {
      f.rand = f.rand ? 0 : (Math.floor(Math.random() * 2147483646) + 1);
      e.currentTarget.setAttribute('aria-pressed', !!f.rand);
      buildList(); S.cur = 0; paintQuestion();
      toast(f.rand ? 'Shuffled 🎲' : 'Original order restored');
    };
    $('#prevQ').onclick = prevQuestion;
    $('#nextQ').onclick = nextQuestion;
    buildList();
    paintQuestion();
    if (!prefs.tipX && matchMedia('(pointer:coarse)').matches) { prefs.tipX = true; savePrefs(); setTimeout(() => toast('Tip: Long-press an option to cross it out ✂️', { bottom: true, ms: 3600 }), 900); }
  }

  /* ... */
  addEventListener('keydown', e => {
    if (!S || !$('#panel') || e.metaKey || e.ctrlKey || e.altKey || e.isComposing) return;
    if (e.target.closest?.('input,textarea,select,[contenteditable]') || anyLayer()) return;
    const k = e.key, onBtn = !!e.target.closest?.('button,a'), go = (el, ev = true) => { if (!el || el.disabled) return; if (ev) e.preventDefault(); el.click(); };
    if ((S.p.tab === 2 || S.p.tab === 4) && $('#quiz')) {
      const i = k.length === 1 ? ('12345'.includes(k) ? +k - 1 : 'abcde'.indexOf(k.toLowerCase())) : -1;
      // ...
      if (i >= 0) { const o = $(`#quiz .opt[data-i="${i}"]:not([disabled])`); if (o && !o.classList.contains('x') && !o.classList.contains('kbd')) { e.preventDefault(); o.classList.add('kbd'); setTimeout(() => { o.classList.remove('kbd'); if (o.isConnected && !o.disabled) o.click(); }, calm ? 0 : 65); } return; }
      const mOk = $('#mOk');
      if ((k === 'Enter' || k === ' ') && !onBtn) go(VERD.classList.contains('on') ? $('#goNext') : mOk && !mOk.disabled ? mOk : $('#nextQ'));
      else if (k === 'ArrowRight') go(VERD.classList.contains('on') ? $('#goNext') : $('#nextQ'));
      else if (k === 'ArrowLeft') { hideVerdict(); go($('#prevQ')); }
    } else if (S.deck && S.p.tab === deckTab(S.deck)) {
      const D = S.deck;
      if ((k === ' ' || k === 'Enter') && !onBtn && !D.open) { e.preventDefault(); flipDeck(); }
      else if (k === 'Enter' && !onBtn && D.open) go($('#sugGo'));
      else if ('123'.includes(k) && k.length === 1 && D.open) { e.preventDefault(); (D.kind === 'subj' ? rateSubj : rateCard)(+k - 1); }
      else if (k === 'ArrowRight' && !D.open) go($('#deckNext'));
      else if (k === 'ArrowLeft') go($('#deckPrev'));
    }
  });

  /* ... */
  function showPrint() {
    const order = Object.fromEntries(S.d.chapters.map((c, i) => [c.id, i]));
    const qs = S.p.wrong.map(id => S.qMap[id]).filter(q => q && q.st !== 'stop').sort((a, b) => (order[a.ch] ?? 99) - (order[b.ch] ?? 99) || (S.p.miss[b.id] || 0) - (S.p.miss[a.id] || 0));
    if (!qs.length) { toast('Wrong list is empty 🏆', { y: true }); return; }
    const nos = [...new Set(qs.map(q => q.card).filter(Boolean))], cards = nos.map(cardByNo).filter(Boolean);
    openSheet(`<h2 id="sheetTitle">Print Missed Questions 🖨️</h2>
      <p>Print or save as PDF: <b>${qs.length}</b> missed questions and <b>${cards.length}</b> related cards.</p>
      <div class="acts"><button class="btn btn-b" type="button" id="doPrint" data-focus>Print / Save PDF</button><button class="btn btn-ghost" type="button" data-close>Cancel</button></div>`);
    $('#doPrint').onclick = () => {
      closeSheet();
      $('#printSheet')?.remove();
      const d = dayBase();
      document.body.insertAdjacentHTML('beforeend', `<div id="printSheet"><h1>${esc(S.d.name)} · Missed Review</h1>
        <p class="pmeta">${d.getMonth() + 1}/${d.getDate()} · ${qs.length} questions · ${cards.length} cards</p>
        <h2>Missed Questions</h2>${qs.map((q, n) => `<div class="pq"><div class="pq-h"><b class="num">${n + 1}.</b> <span class="pid">${esc(q.id)}</span>${S.p.miss[q.id] >= 2 ? ` <span class="pmiss">Missed ${S.p.miss[q.id]}x</span>` : ''}</div>
          <div class="pstem">${q.stem}</div><ol class="popts">${q.opts.map((o, i) => `<li class="${isKey(q, i) ? 'ans' : ''}"><b>${L5[i]}</b> ${o || '(missing)'}</li>`).join('')}</ol>
          <div class="pex"><b>Answer ${ansL(q)}</b>${q.card ? ` · Card ${esc(q.card)}` : ''}${q.ex ? ` · ${q.ex}` : ''}</div></div>`).join('')}
        ${cards.length ? `<h2>Related Cards</h2>${cards.map(x => `<div class="pc"><h3><span class="pid">${esc(x.k.no)}</span> ${esc(x.k.title)}</h3><div class="md">${x.k.html}</div></div>`).join('')}` : ''}</div>`);
      setTimeout(() => { try { print(); } catch (_) { toast('Print not supported in this browser.'); } }, 80);
    };
  }
  addEventListener('afterprint', () => $('#printSheet')?.remove());
  /* ... */
  let swapT = 0;
  function swapOut(dir, fn) {
    const card = $('#qcard');
    if (calm || !card || !card.animate) { fn(); return; }
    if (S.swapping) { clearTimeout(swapT); S.swapping = false; fn(); return; }
    S.swapping = true;
    const v0 = visit, s0 = S;
    card.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: `translateX(${dir > 0 ? -36 : 36}px)` }], { duration: 70, easing: IN, fill: 'forwards' });
    swapT = setTimeout(() => { s0.swapping = false; if (visit !== v0 || S !== s0 || !$('#quiz')) return; fn(); }, 65);
  }
  function prevQuestion() {
    if (S.cur <= 0) return;
    hideVerdict();
    swapOut(-1, () => { if (S.cur <= 0) return; S.cur--; S.qdir = -1; paintQuestion(); toQuiz(); });
  }
  const qf = () => S.p.tab === 4 ? (S.p.fz ||= { mode: '' }) : S.p.f;
  function nextQuestion() {
    if (S.round && !S.round.redo && S.round.res[S.list[S.cur]] == null) S.round.skip.add(S.list[S.cur]); // Advancing without answering marks item skipped
    hideVerdict();
    if (!$('#tabbar') || !$('#quiz')) return; // Already left subject view
    if (S.round && S.cur + 1 >= S.list.length) { S.round.done = true; renderQuiz($('#panel')); toQuiz(); return; }
    swapOut(1, () => {
      if (S.round) {
        if (S.cur + 1 >= S.list.length) { S.round.done = true; renderQuiz($('#panel')); }
        else { S.cur++; S.qdir = 1; paintQuestion(); }
        toQuiz();
        return;
      }
      const f = qf();
      if (f.mode === 'fresh' || f.mode === 'wrong' || f.mode === 'due') { // Keep repeated misses in list after one correct answer
        // ...
        const curId = S.list[S.cur]; const keep = S.cur;
        buildList();
        const still = S.list.indexOf(curId);
        S.cur = still >= 0 ? still + 1 : keep;
        if (S.cur >= S.list.length) S.cur = 0;
      } else S.cur = (S.cur + 1) % Math.max(1, S.list.length);
      S.qdir = 1;
      paintQuestion();
      toQuiz();
    });
  }
  // ...
  const ART_BG = '<circle cx="40" cy="38" r="22" fill="#FFD43B"/><rect x="148" y="94" width="36" height="36" rx="10" fill="#4DABF7" transform="rotate(18 166 112)"/><circle cx="172" cy="30" r="9" fill="#FF6B6B" stroke="#1E1E24" stroke-width="3.5"/>';
  const ART = {
    search: `<svg class="art" viewBox="0 0 200 150" aria-hidden="true">${ART_BG}<path d="M120 98l26 26" stroke="#1E1E24" stroke-width="13" stroke-linecap="round"/><circle class="shadow" cx="96" cy="72" r="38"/><circle class="paper" cx="92" cy="66" r="38" stroke-width="5"/><path d="M80 56a12 12 0 1 1 17 11c-4 2-5 4.5-5 9" fill="none" stroke="#FF6B6B" stroke-width="7" stroke-linecap="round"/><circle cx="92" cy="88" r="4.5" fill="#FF6B6B"/></svg>`,
    cal: `<svg class="art" viewBox="0 0 200 150" aria-hidden="true">${ART_BG}<rect class="shadow" x="58" y="30" width="88" height="104" rx="14"/><rect class="paper" x="54" y="24" width="88" height="104" rx="14" stroke-width="4"/><path d="M56 52V38a12 12 0 0 1 12-12h60a12 12 0 0 1 12 12v14z" fill="#FF6B6B"/><path d="M78 16v18M118 16v18" stroke="#1E1E24" stroke-width="6" stroke-linecap="round"/><path class="lines" d="M70 70h14M92 70h14M114 70h14M70 88h14M92 88h14" stroke-width="7" stroke-linecap="round"/><circle cx="126" cy="106" r="22" fill="#38D9A9" stroke="#1E1E24" stroke-width="4"/><path d="M115 106l8 8 14-15" fill="none" stroke="#0B3D2E" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    trophy: `<svg class="art" viewBox="0 0 200 150" aria-hidden="true">${ART_BG}<path d="M72 40H56a14 14 0 0 0 16 24M128 40h16a14 14 0 0 1-16 24" fill="none" stroke="#1E1E24" stroke-width="5"/><path d="M70 28h60v30a30 30 0 0 1-60 0z" fill="#FFD43B" stroke="#1E1E24" stroke-width="5" stroke-linejoin="round"/><path d="M100 38l4 8 9 1.3-6.5 6.3 1.5 9-8-4.2-8 4.2 1.5-9-6.5-6.3 9-1.3z" fill="#fff"/><path d="M92 88h16v16H92z" fill="#1E1E24"/><rect x="74" y="104" width="52" height="16" rx="6" fill="#9775FA" stroke="#1E1E24" stroke-width="4"/></svg>`,
    deck: `<svg class="art" viewBox="0 0 200 150" aria-hidden="true">${ART_BG}<rect x="58" y="34" width="70" height="92" rx="12" fill="#4DABF7" stroke="#1E1E24" stroke-width="4" transform="rotate(-14 93 80)"/><rect x="68" y="30" width="70" height="92" rx="12" fill="#FF6B6B" stroke="#1E1E24" stroke-width="4" transform="rotate(-2 103 76)"/><rect class="paper" x="78" y="28" width="70" height="92" rx="12" stroke-width="4" transform="rotate(10 113 74)"/><path class="lines" d="M96 56h34M94 70h28M92 84h32" stroke-width="6" stroke-linecap="round" transform="rotate(10 113 74)"/><path d="M152 46l3 7 7 3-7 3-3 7-3-7-7-3 7-3z" fill="#FFD43B" stroke="#1E1E24" stroke-width="2.5" stroke-linejoin="round"/></svg>`,
    star: `<svg class="art" viewBox="0 0 200 150" aria-hidden="true">${ART_BG}<path class="shadow" d="M104 22l17 34 37 5-27 26 7 37-34-18-34 18 7-37-27-26 37-5z"/><path class="paper" d="M100 16l17 34 37 5-27 26 7 37-34-18-34 18 7-37-27-26 37-5z" stroke-width="5" stroke-linejoin="round"/><circle cx="100" cy="72" r="13" fill="#FFD43B" stroke="#1E1E24" stroke-width="4"/></svg>`,
  };
  // ...
  const EMPTY_ART = `<svg class="art" viewBox="0 0 200 150" aria-hidden="true"><circle cx="40" cy="38" r="22" fill="#FFD43B"/><rect x="146" y="92" width="38" height="38" rx="11" fill="#4DABF7" transform="rotate(18 165 111)"/><circle cx="170" cy="30" r="9" fill="#FF6B6B" stroke="#1E1E24" stroke-width="3.5"/><rect class="shadow" x="56" y="28" width="92" height="110" rx="14"/><rect class="paper" x="52" y="22" width="92" height="110" rx="14" stroke-width="4"/><rect x="66" y="24" width="10" height="106" fill="#FFE8E8"/><path class="lines" d="M84 52h44M84 66h36M84 80h40" stroke-width="6" stroke-linecap="round"/><circle cx="126" cy="106" r="22" fill="#38D9A9" stroke="#1E1E24" stroke-width="4"/><path d="M115 106l8 8 14-15" fill="none" stroke="#0B3D2E" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  function emptyQuiz() {
    const f = qf();
    if (f.mode === 'wrong') return `<div class="empty">${EMPTY_ART}<b class="h">Wrong list is empty</b>${f.ch || f.src ? 'No missed questions in this filter.' : 'Missed questions appear here automatically.'}<br><button class="btn btn-y" type="button" id="emptyGo">Practice Unseen</button></div>`;
    if (f.mode === 'due') { const n = Object.keys(S.p.due).length; return `<div class="empty">${ART.cal}<b class="h">All due reviews done!</b>${n ? `${n} more scheduled for upcoming days.` : ''}</div>`; }
    if (f.mode === 'fresh') return `<div class="empty">${ART.trophy}<b class="h">All unseen questions completed!</b></div>`;
    if (f.mode === 'hard') return `<div class="empty">${ART.trophy}<b class="h">No stubborn misses</b>Keep it up!</div>`;
    return `<div class="empty">${ART.search}<b class="h">No questions match</b>Try another filter.</div>`;
  }
  const STATUS = { ok: ['b-ok', 'Verified'], q: ['b-q', 'Unverified'], warn: ['b-warn', 'Conditional'], stop: ['b-stop', 'Ungraded'] };
  const CK_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="ck" pathLength="1" d="M5 12.5l4.5 4.5L19 7.5"/><path class="cx" pathLength="1" d="M7 7l10 10M17 7L7 17"/></svg>';
  function paintQuestion(justAnswered) {
    const box = $('#quiz'); if (!box) return;
    const dir = S.qdir || 0; S.qdir = 0;
    const nav = $('#qnav');
    if (!S.list.length) {
      box.innerHTML = emptyQuiz(); nav.hidden = true; paintRange();
      $('#emptyGo')?.addEventListener('click', () => {
        const b = $('[data-mode="fresh"],[data-fz="fresh"]');
        if (b) b.click(); else { qf().mode = 'fresh'; save(); if (S.p.tab === 4) renderSos($('#panel')); } // Cram fullscreen has no range button
      });
      return;
    }
    nav.hidden = false;
    if (S.cur >= S.list.length) S.cur = 0;
    const q = S.qMap[S.list[S.cur]];
    const RD = S.round?.redo ? S.round : null; // Redo round stores its own answers and cursor
    if (RD) RD.cur = S.cur; else if (S.p.tab === 4) S.p.lastZ = q.id; else S.p.last = q.id;
    saveSoft();
    // ...
    // ...
    const a0 = S.p.tab === 4 && q.dz ? dzA()[q.id] : S.p.a[q.id], a = RD ? (RD.a[q.id] || null) : S.round ? (S.round.res[q.id] != null ? a0 : null) : ((qf().mode === 'wrong' && a0 && a0[1]) || qf().mode === 'due') && !justAnswered ? null : a0;
    const done = !!a || q.st === 'stop', b = STATUS[q.st], miss = S.p.miss[q.id] || 0;
    if (S.strikeQ !== q.id) { S.strikeQ = q.id; S.strike = new Set(); S.mp = new Set(); }
    const M = isMulti(q);
    let h = `<div class="qcard" id="qcard" data-q="${esc(q.id)}"><div class="qhead"><span class="qid num">${esc(q.id)}</span><span class="src">${esc(q.src)}</span>${q.also ? `<span class="src also">Also in ${q.also.join(', ')}</span>` : ''}<span class="badge ${b[0]}">${b[1]}</span>${q.cut ? '<span class="badge b-cut">Optional</span>' : ''}${q.type ? `<span class="badge b-${q.type}">${q.type === 'indef' ? 'Multi-Select' : 'Multiple'}</span>` : ''}${miss >= 2 ? `<span class="badge b-miss">Missed ${miss}x</span>` : ''}
      <button class="pos num" type="button" id="posBtn" aria-label="Question navigator">${S.cur + 1} / ${S.list.length} ${icon('grid', 'style="width:16px;height:16px"')}</button></div>
      ${S.round && !RD ? '' : `<div class="qprog"><i style="width:${(S.cur + 1) / S.list.length * 100}%"></i></div>`}
      <p class="stem">${q.stem}</p>${M && !done ? `<p class="mhint">${q.type === 'indef' ? 'Select one or more' : 'Select 2 or more'}, then Confirm</p>` : ''}<div class="opts">`;
    q.opts.forEach((o, i) => {
      let c = '';
      if (a && q.st !== 'stop') c = optCls(q, i, a[0]);
      const lack = !o;
      h += `<button class="opt qo ${c}${M ? ' multi' : ''}${!done && M && S.mp.has(i) ? ' picked' : ''}${lack ? ' lack' : ''}${!done && S.strike.has(i) ? ' x' : ''}" type="button" data-i="${i}" ${done || lack ? 'disabled' : ''}><span class="ink"></span><span class="k"><b>${L5[i]}</b>${CK_SVG}</span><span class="tx">${lack ? '(Missing option)' : o}</span>${a && q.st !== 'stop' ? optTag(q, c) : ''}</button>`;
    });
    h += '</div>';
    if (M && !done) h += `<button class="btn btn-b mok" type="button" id="mOk" ${S.mp.size ? '' : 'disabled'}>${S.mp.size ? `Confirm (${S.mp.size} selected)` : 'Select an answer'}</button>`;
    if (q.st === 'stop') {
      h += `<div class="stop"><b>Ungraded item.</b>${q.orig ? ` Original key: ${esc(q.orig)}.` : ''}${q.note ? ' ' + q.note : ''}${q.ex ? `<br>Note: ${q.ex}` : ''}${q.card ? `<br><button class="link" type="button" data-card="${esc(q.card)}">View Card ${esc(q.card)}</button>` : ''}</div>`;
    } else if (a && !justAnswered) {
      h += `<div class="done-note"><span>${RD ? (a[1] ? 'Correct ✓' : `Picked ${ansL(q, a[0])}; answer ${ansL(q)}`) : a[1] ? 'Answered correctly ✓' : `Picked ${ansL(q, a[0])}; answer ${ansL(q)}`}</span><button class="btn btn-ghost sm" type="button" id="redo">${icon('redo', 'style="width:16px;height:16px"')}Redo</button></div>`;
      h += explainHTML(q, a[1], true);
    }
    h += `<div class="qfoot"><span class="kbd-hint">Keys: 1–5 answer · Space next · Right-click cross out</span><button class="link" type="button" id="copyQ">📋 Copy Question</button></div></div>`;
    box.innerHTML = h;
    if (S.round) paintCells(!!dir); else paintRange();
    paintSosSeg();
    paintRedoTop();
    negHL($('.stem', box));
    $('#copyQ').onclick = () => copyQuestion(q);
    $('#nextQ').textContent = S.round && S.cur + 1 >= S.list.length ? 'Results 🏁' : a || q.st === 'stop' ? 'Next' : 'Skip';
    $('#prevQ').disabled = S.cur === 0;
    $$('.opt:not([disabled])', box).forEach(o => {
      o.onclick = e => {
        if (o.dataset.held) { delete o.dataset.held; return; } // Ignore click right after long-press strikethrough
        if (o.classList.contains('x')) { strikeOpt(o); return; } // Clicking a struck option unstrikes it
        if (M) { togglePick(o); return; } // Multi-select toggles selection before Submit
        answer(q, +o.dataset.i, e.detail ? { x: e.clientX, y: e.clientY } : null); // Keyboard selection ripples from option center
      };
      bindStrike(o);
    });
    $('#mOk')?.addEventListener('click', () => { if (S.mp.size) answer(q, [...S.mp].sort((x, y) => x - y), null); });
    $('#redo')?.addEventListener('click', () => {
      if (RD) { delete RD.a[q.id]; delete RD.res[q.id]; save(); paintQuestion(); return; } // Only clear current redo-round answer
      delete S.p.a[q.id]; if (S.p.za) delete S.p.za[q.id]; save(); paintQuestion(); paintStats(false);
    });
    $('#posBtn').onclick = openGrid;
    box.querySelectorAll('[data-card]').forEach(x => x.onclick = () => goCard(x.dataset.card));
    bindPeek(box);
    if (dir && !calm) {
      const dx = dir > 0 ? 28 : -28;
      anim($('.qhead', box), [{ opacity: 0, transform: `translateX(${dx * .6}px)` }, { opacity: 1, transform: 'none' }], { duration: SOFT.d, easing: SOFT.e });
      anim($('.stem', box), [{ opacity: 0, transform: `translateX(${dx}px)` }, { opacity: 1, transform: 'none' }], { delay: 10, fill: 'backwards' });
      $$('.opt', box).forEach((o, k) => anim(o, [{ opacity: 0, transform: 'translateY(10px) scale(.98)' }, { opacity: 1, transform: 'none' }], { delay: 25 + k * 20, fill: 'backwards' }));
    }
  }
  /* ... */
  function markAnswer(q, i, pt) {
    const card = $('#qcard');
    if (!card || card.dataset.q !== q.id || !card.querySelector('.opt.qo')) { paintQuestion(true); return null; }
    const opts = $$('.opt', card), el = opts[i], cor = opts[q.ans], ok = i === q.ans;
    const origin = (o, p) => { const rc = o.getBoundingClientRect(); o.style.setProperty('--ix', (p ? p.x - rc.left : rc.width / 2) + 'px'); o.style.setProperty('--iy', (p ? p.y - rc.top : rc.height / 2) + 'px'); if (o === el && p) o._pt = [p.x - rc.left, p.y - rc.top]; };
    opts.forEach(o => { o.getAnimations?.().forEach(a => a.finish()); o.disabled = true; o.classList.remove('x', 'kbd'); });
    origin(el, pt);
    el.classList.add(ok ? 'right' : 'wrong');
    let n = 0; opts.forEach(o => { if (o !== el && o !== cor) { o.style.setProperty('--n', n++); o.classList.add('dim'); } });
    if (ok) anim(el, [{ transform: 'scale(.97)' }, { transform: 'scale(1.015)', offset: .4 }, { transform: 'none' }], { duration: 420, easing: OUT });
    else {
      anim(el, [{ transform: 'none' }, { transform: 'translateX(-7px)' }, { transform: 'translateX(7px)' }, { transform: 'translateX(-5px)' }, { transform: 'translateX(4px)' }, { transform: 'none' }], { duration: 400, easing: 'ease-in-out' });
      const show = () => { if (!cor || !cor.isConnected) return; origin(cor); cor.classList.add('right', 'reveal'); anim(cor, [{ transform: 'scale(1)' }, { transform: 'scale(1.03)', offset: .35 }, { transform: 'none' }], { duration: POP.d, easing: OUT }); };
      calm ? show() : setTimeout(show, 150);
    }
    $('#nextQ').textContent = S.round && S.cur + 1 >= S.list.length ? 'Results 🏁' : 'Next';
    setTimeout(paintSosSeg); // Wait for answer() write before refreshing Cram bar
    return el;
  }
  /* ... */
  function togglePick(o) {
    const i = +o.dataset.i, on = !S.mp.has(i);
    on ? S.mp.add(i) : S.mp.delete(i);
    o.classList.toggle('picked', on);
    if (on && !calm && o.animate) o.animate([{ transform: 'scale(.97)' }, { transform: 'none' }], { duration: 160 });
    sfx.tick?.(S.mp.size);
    paintMOk();
  }
  function paintMOk() { const b = $('#mOk'); if (!b) return; b.disabled = !S.mp.size; b.textContent = S.mp.size ? `Confirm (${S.mp.size} selected)` : 'Select an answer'; }
  function markMulti(q, pick) {
    const card = $('#qcard');
    if (!card || card.dataset.q !== q.id || !card.querySelector('.opt.qo')) { paintQuestion(true); return null; }
    $('#mOk')?.remove(); $('.mhint', card)?.remove();
    let n = 0;
    $$('.opt', card).forEach((o, k) => {
      o.getAnimations?.().forEach(a => a.finish()); o.disabled = true; o.classList.remove('x', 'kbd', 'picked');
      const c = optCls(q, k, pick); o.classList.add(c);
      if (c === 'dim') o.style.setProperty('--n', n++); else o.insertAdjacentHTML('beforeend', optTag(q, c));
      if (c === 'wrong') anim(o, [{ transform: 'none' }, { transform: 'translateX(-6px)' }, { transform: 'translateX(6px)' }, { transform: 'none' }], { duration: 360, easing: 'ease-in-out' });
    });
    $('#nextQ').textContent = S.round && S.cur + 1 >= S.list.length ? 'Results 🏁' : 'Next';
    setTimeout(paintSosSeg);
    return null;
  }
  /* ... */
  function strikeOpt(o) {
    const i = +o.dataset.i, on = !S.strike.has(i);
    on ? S.strike.add(i) : S.strike.delete(i);
    o.classList.toggle('x', on);
    if (on && S.mp?.delete(i)) { o.classList.remove('picked'); paintMOk(); }
    if (on && !calm && o.animate) o.animate([{ transform: 'scale(.97)' }, { transform: 'none' }], { duration: 200 });
  }
  function bindStrike(o) {
    let t = null, x0 = 0, y0 = 0;
    const cancel = () => { clearTimeout(t); t = null; };
    o.addEventListener('contextmenu', e => { e.preventDefault(); if (t === 'fired') { t = null; return; } cancel(); strikeOpt(o); });
    o.addEventListener('pointerdown', e => {
      if (e.pointerType === 'mouse') return;
      x0 = e.clientX; y0 = e.clientY; cancel(); delete o.dataset.held;
      t = setTimeout(() => { t = 'fired'; o.dataset.held = '1'; strikeOpt(o); navigator.vibrate?.(12); }, 480);
    });
    o.addEventListener('pointermove', e => { if (typeof t === 'number' && Math.hypot(e.clientX - x0, e.clientY - y0) > 10) cancel(); });
    o.addEventListener('pointerup', () => { if (typeof t === 'number') cancel(); });
    o.addEventListener('pointercancel', cancel);
  }
  // ...
  const NEG = /(\bNOT\b|\bEXCEPT\b|\bFALSE\b|\bINCORRECT\b|\bLEAST\b|\bUNLIKELY\b)/;
  function negHL(el) {
    if (!el) return;
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), nodes = [];
    while (w.nextNode()) nodes.push(w.currentNode);
    for (const n of nodes) {
      const parts = n.data.split(NEG); if (parts.length < 2) continue;
      const frag = document.createDocumentFragment();
      parts.forEach((t, i) => { if (!t) return; if (i % 2) { const m = document.createElement('em'); m.className = 'neg'; m.textContent = t; frag.append(m); } else frag.append(t); });
      n.replaceWith(frag);
    }
  }
  /* ... */
  const cardByNo = no => S.idx.cardByNo.get(no) || null;
  function bindPeek(root) {
    root.querySelectorAll('[data-peek]').forEach(b => b.onclick = () => {
      stopAuto();
      const host = b.closest('.src'), next = host.nextElementSibling;
      if (next?.classList.contains('peek')) { next.remove(); b.textContent = `Card ${b.dataset.peek} ↓`; return; }
      const x = cardByNo(b.dataset.peek); if (!x) { goCard(b.dataset.peek); return; }
      host.insertAdjacentHTML('afterend', `<div class="peek"><h4><span class="no num">${esc(x.k.no)}</span>${esc(x.k.title)}${starsHTML(x.k.stars)}</h4><div class="md">${x.k.html}</div><button class="link" type="button" data-card="${esc(x.k.no)}">Open Chapter in Cards →</button></div>`);
      b.textContent = `Hide Card ${b.dataset.peek} ↑`;
      const pk = host.nextElementSibling;
      pk.querySelector('[data-card]').onclick = () => goCard(x.k.no);
      if (!calm && pk.animate) pk.animate([{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 220, easing: 'ease-out' });
    });
  }
  // ...
  async function copyQuestion(q) {
    const text = `[${S.d.name} ${q.id}]\n${plain(q.stem)}\n` + q.opts.map((o, i) => `${L5[i]}. ${plain(o) || '(missing)'}`).join('\n') + `\nAnswer: ${q.st === 'stop' ? 'Ungraded' : ansL(q)}`;
    const ok = await copyText(text);
    toast(ok ? 'Copied question to clipboard 📋' : 'Copy failed', { ms: 4200 });
  }
  function explainHTML(q, ok, inline) {
    const notes = [];
    const key = !ok && !q.ex ? `<p><b>${isMulti(q) ? q.ans.map(i => `${L5[i]}　${q.opts[i]}`).join('<br>') : `${L5[q.ans]}　${q.opts[q.ans]}`}</b></p>` : '';
    if (q.st === 'q') notes.push('Unverified sample key — double-check with reference.');
    if (q.st === 'warn') notes.push(q.note || 'Check conditions carefully.');
    else if (q.note) notes.push(q.note);
    const body = `${key}${q.ex ? `<p>${q.ex}</p>` : ''}${notes.map(n => `<div class="warn">${n}</div>`).join('')}
      <div class="src">${q.card ? `<button type="button" data-peek="${esc(q.card)}">Card ${esc(q.card)} ↓</button>` : ''}${!ok && !S.round?.redo ? '<span>Added to Wrong List 📕</span>' : ''}</div>`;
    return inline ? `<div class="hint" style="margin-top:12px">${body}</div>` : body;
  }

  const STREAK = { 3: ['Heating Up 🔥', '3 in a row!'], 5: ['In the Zone ✨', '5 in a row!'], 10: ['Unstoppable 😎', '10 in a row!'], 20: ['On Fire 🚀', '20 in a row!'], 30: ['Legendary 👑', '30 in a row!'], 50: ['Unreal (⊙o⊙)', '50 in a row!'] };
  const QUART = { 25: ['25% Done 🎯', 'Keep rolling!'], 50: ['Halfway! 🎉', '50% of questions seen.'], 75: ['75% Done 🏃', 'Final quarter ahead!'], 100: ['100% Complete 🏆', 'Try the Self-Test Exam!'] };
  // ...
  const STREAK_BAN = { 3: ['🔥 Streak', '3 in a row'], 5: ['✨ Hot', '5 in a row'] };
  const QUART_BAN = { 25: ['🎯 25% Done', 'Keep going'], 75: ['🏃 75% Done', 'Final stretch'] };
  function answer(q, i, pt) {
    const ok = judge(q, i);
    const RD = S.round?.redo ? S.round : null; // Redo round isolates its stats from global progress
    const before = RD ? { ...stats(), streak: RD.streak || 0 } : stats();
    const v0 = visit, later = (fn, ms) => setTimeout(() => { if (visit === v0 && $('#quiz')) fn(); }, ms);
    const wasWrong = !RD && S.p.wrong.includes(q.id), wasDue = !RD && isDue(S.p, q.id);
    if (S.round) S.round.res[q.id] = ok ? 1 : 0;
    if (RD) {
      RD.a[q.id] = [i, ok ? 1 : 0];
      RD.streak = ok ? before.streak + 1 : 0;
    } else {
      S.p.a[q.id] = [i, ok ? 1 : 0];
      if (q.dz) dzA()[q.id] = S.p.a[q.id];
      if (ok) schedRight(S.p, q.id); else schedWrong(S.p, q.id);
      logDay(S.p, 'n'); if (ok) logDay(S.p, 'r'); if (ok && wasDue) logDay(S.p, 'rv');
      S.p.h.push(ok ? 1 : 0); if (S.p.h.length > 400) S.p.h = S.p.h.slice(-400);
      S.p.streak = ok ? before.streak + 1 : 0;
      if (!ok) S.p.miss[q.id] = (S.p.miss[q.id] || 0) + 1;
      if (ok) S.p.wrong = S.p.wrong.filter(x => x !== q.id); else if (!wasWrong) S.p.wrong.push(q.id);
    }
    const s = RD ? { ...stats(), streak: RD.streak } : stats();
    const newBest = !RD && s.streak > (S.p.best || 0);
    if (newBest) S.p.best = s.streak;
    save();
    const optEl = isMulti(q) ? markMulti(q, i) : markAnswer(q, i, pt);
    if (ok) sfx.right(s.streak); else sfx.wrong();
    paintCells(true);
    const nDue = dueIds(S.p, S.qMap).length, nd = $('#nDue'); if (nd) nd.textContent = nDue;
    paintStats(ok && !RD, s);
    paintRedoTop();
    // ...
    const b4 = before.done / before.total * 100, af = s.done / s.total * 100;
    const quarts = [25, 50, 75, 100].filter(m => b4 < m && af >= m);
    let banner = ok && STREAK_BAN[s.streak] || null, big = null;
    for (const m of quarts) { if (QUART_BAN[m]) banner = banner || QUART_BAN[m]; else big = () => showCheer(`${m}<small>%</small>`, QUART[m][0], QUART[m][1], 'var(--m)', 'var(--p)', true); }
    if (ok && STREAK[s.streak] && s.streak >= 10) big = big || (() => showCheer(`${s.streak}<small>streak</small>`, STREAK[s.streak][0], STREAK[s.streak][1], 'var(--y)', 'var(--c)', true));
    if (wasDue && !nDue && S.p.f.mode === 'due' && !S.round) big = () => showCheer('📅', 'Daily Review Complete!', 'All due items reviewed for today.', 'var(--b)', 'var(--y)', true, 'Done');
    // ...
    const lucky = ok && Math.random() < 1 / 40;
    const hr = new Date().getHours(), owl = ok && !lucky && hr >= 3 && hr < 6 && Math.random() < 1 / 3;
    const head = lucky ? ['Lucky Question! 🍀', '★'] : owl ? ['Night Owl Bonus 🦉', null] : ok ? [pick(['Correct!', 'Nice! ✨', 'Spot on! 😎', 'Exactly! 👍', 'Right! 🎉']), null] : [`Answer: ${ansL(q)}`, null];
    const ico = head[1] ? `<b>${head[1]}</b>` : `<svg viewBox="0 0 24 24" aria-hidden="true"><path pathLength="1" d="${ok ? 'M5 12.5l4.5 4.5L19 7.5' : 'M7 7l10 10M17 7L7 17'}"/></svg>`;
    placeVerdict();
    $('#verdictIn').innerHTML = `<button class="v-x" type="button" id="vClose" aria-label="Close verdict">${icon('x')}</button><div class="head"><i>${ico}</i><span class="ht">${head[0]}</span></div>
      ${banner ? `<div class="v-banner">${banner[0]} <small>${banner[1]}</small></div>` : ''}
      ${lucky ? '<p>Lucky draw 🍀</p>' : ''}${isMulti(q) && !ok ? `<p class="mdiff">${multiDiff(q, i)} — all correct options required.</p>` : ''}${explainHTML(q, ok, false)}
      ${ok && wasWrong ? '<div class="warn vgood" style="color:var(--ok)">Mastered 💪 Removed from wrong list.</div>' : ''}
      ${ok && wasDue ? `<div class="warn vgood" style="color:var(--ok)">${S.p.due[q.id] ? `Reviewed 📅 Next in ${GAPS[S.p.due[q.id][0]]}d.` : 'Fully mastered 🎓'}</div>` : !ok && !RD ? '<div class="warn">Scheduled for tomorrow\'s review 📅</div>' : ''}
      <div class="v-acts">${ok && !RD ? '<button class="btn btn-ghost guess" type="button" id="guessBtn">🤞 Lucky guess</button>' : ''}<button class="btn ${lucky ? 'btn-y' : ok ? 'btn-ok' : 'btn-c'}" type="button" id="goNext">${S.round && S.cur + 1 >= S.list.length ? 'Results 🏁' : 'Continue'}</button></div>`;
    $('#verdictIn').scrollTop = 0;
    $$('#verdictIn [data-card]').forEach(x => x.onclick = () => goCard(x.dataset.card));
    bindPeek($('#verdictIn'));
    // ...
    $('#guessBtn')?.addEventListener('click', e => {
      stopAuto();
      if (!S.p.wrong.includes(q.id)) S.p.wrong.push(q.id);
      schedWrong(S.p, q.id); save(); paintStats(false);
      const b = e.currentTarget; b.disabled = true; b.textContent = '📕 Review Tomorrow';
      $$('#verdictIn .vgood').forEach(x => x.remove());
      toast('Scheduled for tomorrow 📅', { bottom: true, ms: 2200 });
    });
    const v = VERD; v.className = 'verdict ' + (lucky ? 'lucky' : ok ? 'ok' : 'no');
    // ...
    stopAuto();
    if (ok && prefs.auto && !lucky && !big) {
      v.classList.add('auto');
      S.autoT = setTimeout(() => { S.autoT = null; v.classList.remove('auto'); if (visit === v0 && !anyLayer() && document.body.classList.contains('has-verdict') && S.list[S.cur] === q.id) nextQuestion(); }, 1400);
    }
    document.body.classList.add('has-verdict');
    $('#goNext').onclick = nextQuestion;
    // ...
    $('#vClose').onclick = () => {
      hideVerdict();
      const card = $('#qcard'); if (!card || card.dataset.q !== q.id || card.querySelector('.explain-in')) return;
      card.querySelector('.qfoot').insertAdjacentHTML('beforebegin', `<div class="explain-in">${explainHTML(q, ok, true)}</div>`);
      const box = card.querySelector('.explain-in');
      bindPeek(box); $$('[data-card]', box).forEach(x => x.onclick = () => goCard(x.dataset.card));
    };
    const qtop = quizTop(), far = wide() ? scrollY > qtop + 80 : scrollY < qtop - 40 || scrollY > qtop + 80;
    if (far) scrollTo({ top: qtop, behavior: calm ? 'auto' : 'smooth' });
    // ...
    const showV = () => {
      if (!document.body.classList.contains('has-verdict') || S.list[S.cur] !== q.id) return;
      v.classList.add('on');
      // ...
      // ...
      if (wide()) setTimeout(() => { const r = v.getBoundingClientRect(), stem = $('#qcard .stem'); if (r.bottom > innerHeight - 8 && stem) { const dy = Math.min(r.bottom - innerHeight + 16, stem.getBoundingClientRect().top - quizTopPx()); if (dy > 4) scrollBy({ top: dy, behavior: calm ? 'auto' : 'smooth' }); } }, 60);
    };
    if (calm) requestAnimationFrame(showV); else later(showV, far ? 160 : 80);
    later(() => $('#goNext')?.focus({ preventScroll: true }), 220);
    if (ok) {
      // ...
      later(() => {
        // ...
        const rc = (optEl || $('#verdict .head i')).getBoundingClientRect(), off = optEl?._pt;
        const x = rc.left + (off ? off[0] : Math.min(rc.width * .3, 60)), y = rc.top + (off ? off[1] : rc.height / 2);
        CF.burst(x, y, lucky ? 34 : 10 + Math.min(s.streak, 10) * 2, { cols: lucky ? GOLD : COLS, speed: 520 + Math.min(s.streak, 10) * 25 });
      }, far ? 180 : 50);
      if (newBest && s.streak >= 5 && s.streak > before.streak && !STREAK[s.streak] && !big) later(() => toast(`New best streak: ${s.streak} 🔥`, { y: true }), 700);
    }
    if (big) later(big, 750);
    if (s.done > before.done && s.done % 100 === 0) later(() => toast(`${s.done} questions completed in ${S.d.name} 💯`, { y: true, ms: 4200 }), 900);
  }
  const pick = arr => arr[Math.floor(Math.random() * arr.length)];
  function hideVerdict() { stopAuto(); VERD.classList.remove('on'); document.body.classList.remove('has-verdict'); }
  function stopAuto() { if (S?.autoT) { clearTimeout(S.autoT); S.autoT = null; } VERD.classList.remove('auto'); }
  const hardIds = () => Object.keys(S.p.miss).filter(id => S.p.miss[id] >= 2 && S.qMap[id] && S.qMap[id].st !== 'stop');
  function openGrid() {
    const btns = S.list.map((id, n) => {
      const q = S.qMap[id], a = S.round?.redo ? S.round.a[id] : S.p.tab === 4 && q.dz ? dzA()[id] : S.p.a[id];
      const c = q.st === 'stop' ? 's' : a ? (a[1] ? 'r' : 'w') : '';
      return `<button type="button" class="num ${c}${n === S.cur ? ' cur' : ''}" data-n="${n}" aria-label="Question ${n + 1}">${n + 1}</button>`;
    }).join('');
    openSheet(`<h2 id="sheetTitle">Questions 🗂️</h2><p>Jump to any of ${S.list.length} questions.</p>
      <div class="legend"><span><i style="background:var(--ok)"></i>Right</span><span><i style="background:var(--c)"></i>Wrong</span><span><i style="border:2px solid var(--line)"></i>Unseen</span><span><i style="border:2px dashed var(--line)"></i>Ungraded</span></div>
      <div class="qgrid">${btns}</div>`);
    sheet.querySelector('.qgrid').onclick = e => { const b = e.target.closest('[data-n]'); if (!b) return; S.cur = +b.dataset.n; closeSheet(); hideVerdict(); paintQuestion(); };
    sheet.querySelector('.cur')?.scrollIntoView({ block: 'center' });
  }
  // ...
  function startDue() {
    const n = dueIds(S.p, S.qMap).length;
    if (!n) { toast('No due reviews today 🎉', { y: true }); return; }
    S.round = null;
    S.p.f = { ch: '', src: '', mode: 'due', stop: false, rand: S.p.f.rand || 0 };
    setTab(2, false, true);
    toQuiz(true);
    flash($('#quiz'));
    toast(`Due today: ${n} Qs 📅`, { bottom: true });
  }

  /* ... */
  function chapterStats() {
    return S.d.chapters.filter(c => !c.appendix).map(c => {
      const qs = S.idx.quizByCh.get(c.id) || [];
      let done = 0, right = 0;
      for (const q of qs) { const a = S.p.a[q.id]; if (a) { done++; if (a[1]) right++; } }
      return { c, total: qs.length, done, right, rate: done ? Math.round(right / done * 100) : null };
    }).filter(x => x.total);
  }
  const rateCls = r => r == null ? 'none' : r < 60 ? 'bad' : r < 80 ? 'mid' : 'good';
  function showWeak() {
    const rows = chapterStats();
    const weak = rows.filter(x => x.done >= 5 && x.rate < 80).sort((a, b) => a.rate - b.rate || b.done - a.done).slice(0, 3);
    const enough = rows.some(x => x.done >= 5);
    const rowHTML = x => `<button class="wk-row" type="button" data-ch="${esc(x.c.id)}">
        <span class="wk-no num">${esc(x.c.id)}</span>
        <span class="wk-t"><strong>${esc(x.c.title)}</strong><small>${x.done ? `${x.done}/${x.total} done · ${x.right} right` : `${x.total} Qs · unseen`}</small>
          <span class="wk-bar"><i class="${rateCls(x.rate)}" style="width:${x.rate ?? 0}%"></i></span></span>
        <span class="wk-rate num ${rateCls(x.rate)}">${x.rate == null ? '—' : x.rate + '<em>%</em>'}</span></button>`;
    openSheet(`<h2 id="sheetTitle">Weakest Chapters 📊</h2>
      <p>${!enough ? 'Complete at least 5 questions in a chapter to rank weak spots.' : weak.length ? 'Highest error-rate chapters to review first:' : 'Every chapter with 5+ questions is above 80% accuracy! 😎'}</p>
      ${weak.length ? `<div class="wk-top">${weak.map(x => `<div class="wk-pick"><span><b>${esc(x.c.id)} ${esc(x.c.title)}</b><small>${x.rate}% accuracy (${x.done} done)</small></span>
        <span class="wk-acts"><button class="btn btn-b sm" type="button" data-ch="${esc(x.c.id)}">Practice</button><button class="btn btn-ghost sm" type="button" data-chap="${esc(x.c.id)}">Notes</button></span></div>`).join('')}</div>` : ''}
      <h3 class="grid-part">All Chapters<small> · tap to practice</small></h3>
      <div class="wk-list">${rows.map(rowHTML).join('')}</div>
      <div class="legend"><span><i style="background:var(--c)"></i>&lt; 60%</span><span><i style="background:var(--y)"></i>60–79%</span><span><i style="background:var(--ok)"></i>80%+</span></div>`);
    sheet.onclick = e => {
      const b = e.target.closest('[data-ch],[data-chap]'); if (!b) return;
      closeSheet();
      if (b.dataset.chap) { goChapter(b.dataset.chap); return; }
      S.round = null;
      S.p.f = { ch: b.dataset.ch, src: '', mode: '', stop: false, rand: S.p.f.rand || 0 };
      setTab(2, false, true);
      toQuiz(true);
      flash($('#quiz'));
      toast(`Chapter ${b.dataset.ch}: ${S.list.length} Qs ✏️`, { bottom: true, ms: 3600 });
    };
  }

  function goQuiz(id) {
    const q = S.d.quiz.find(x => x.id === id); if (!q) return;
    if (S.round?.redo) S.round = null; // Exit redo view cleanly while keeping S.p.redo
    const f = S.p.f;
    const fits =(f.stop || q.st !== 'stop') && (f.cut || !q.cut) && (!f.ch || q.ch === f.ch) && (!f.src || q.src === f.src) && (!f.stt || q.st === f.stt) && (!f.zd || q.zd) && (!f.hz || q.hz) && !f.mode;
    if (!fits) S.p.f = { ch: '', src: '', mode: '', stop: q.st === 'stop' || f.stop, cut: !!q.cut || !!f.cut, rand: f.rand || 0 };
    S.p.last = id; save();
    setTab(2, false);
    toQuiz();
    flash($('#quiz'));
  }

  // ...
  function goSubj(id) {
    closeExam(); closeSheet();
    setTab(3, false);
    const sq = $(`.sq[data-id="${CSS.escape(id)}"]`); if (!sq) return;
    sq.classList.add('open');
    whenSettled(() => { sq.scrollIntoView({ block: 'start', behavior: calm ? 'auto' : 'smooth' }); flash(sq); });
  }

  /* ... */
  // ...
  // ...
  function dzA() { return S.p.za ||= Object.fromEntries(S.idx.dzList.filter(q => S.p.a[q.id]).map(q => [q.id, S.p.a[q.id]])); }
  function sosCounts() {
    const za = dzA(), dz = S.idx.dzList, core = S.idx.coreItems;
    return { n: dz.length, done: dz.filter(q => za[q.id]).length, right: dz.filter(q => za[q.id]?.[1]).length, core: core.length, got: core.filter(i => S.p.got.includes(i.key)).length };
  }
  const sosSub = c => [`${c.done}/${c.n} done`, `${c.got}/${c.core} memorized`];
  function paintSosSeg() {
    if (S?.p.tab !== 4) return;
    const t = sosSub(sosCounts());
    $$('.sos-seg small').forEach((el, k) => el.textContent = t[k]);
  }
  function renderSos(panel) {
    panel.onclick = null;
    syncFocus();
    // ...
    if (!S.d.sos && !S.d.core) { panel.innerHTML = `<div class="empty">${ART.deck}<b class="h">Cram Kit Empty 🚑</b>Practice Cards & Quiz first.</div>`; return; }
    // ...
    const sub = !S.d.sos || S.p.sos === 'core' ? 'core' : 'dz';
    if (sub === 'core' && S.deck?.kind === 'subj' && S.deck.sos) { renderSDeck(panel); return; } // Core deck quiz owns the panel
    const c = sosCounts(), t = sosSub(c);
    panel.innerHTML = `${S.d.sos ? `<div class="sos-seg" role="group" aria-label="Cram modes">
        <button class="sos-b" type="button" data-sos="dz" aria-pressed="${sub === 'dz'}"><b>📝 ${c.n} MCQs</b><small>${t[0]}</small></button>
        <button class="sos-b" type="button" data-sos="core" aria-pressed="${sub === 'core'}"><b>⚡ ${S.d.core ? S.d.core.n : ''} Rapid Prompts</b><small>${t[1]}</small></button></div>` : ''}
      <div id="sosBody"></div>`;
    $$('[data-sos]', panel).forEach(b => b.onclick = () => {
      if (b.dataset.sos === sub) return;
      S.p.sos = b.dataset.sos; S.dzGo = false; save(); hideVerdict(); renderSos(panel);
      scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' });
    });
    const box = $('#sosBody');
    if (sub === 'core') { renderSubj(box); return; }
    const f = qf();
    // ...
    if (S.dzGo) {
      box.innerHTML = `<div id="quiz"></div>
        <div class="qnav" id="qnav"><button class="btn btn-ghost" type="button" id="prevQ">Prev</button><button class="btn btn-b" type="button" id="nextQ">Next</button></div>`;
      $('#prevQ').onclick = prevQuestion;
      $('#nextQ').onclick = nextQuestion;
      buildList(); paintQuestion(); return;
    }
    // ...
    buildList();
    const all = S.idx.dzList, at = S.qMap[S.list[S.cur]];
    const go = !S.list.length ? ['No questions', 'Try another filter'] : c.done && at ? [`Resume #${at.dz}`, `${S.list.length} Qs · ${t[0]}`] : ['Start from #1', `${S.list.length} Qs in order`];
    box.innerHTML = `<div class="filters wrapf sos-f" role="group" aria-label="Cram filter">${[['', `All ${c.n}`], ['fresh', 'Unseen'], ['wrong', 'Wrong']].map(([k, l]) => `<button class="chip" type="button" data-fz="${k}" aria-pressed="${(f.mode || '') === k}">${l}</button>`).join('')}<button class="chip" type="button" id="fzAuto" aria-pressed="${!!prefs.auto}">⏩ Auto-next</button>${c.done ? '<button class="chip" type="button" id="fzReset">🔁 Reset</button>' : ''}</div>
      <button class="round-cta dz-go" type="button" id="dzGo" ${S.list.length ? '' : 'disabled'}><span class="ico">🚑</span><span class="t"><strong>${go[0]}</strong><small>${go[1]}</small></span>${icon('right')}</button>
      <div class="dz-grid" role="group" aria-label="${c.n} questions">${all.map(q => { const a = dzA()[q.id]; return `<button type="button" class="num${a ? (a[1] ? ' r' : ' w') : ''}${q.id === at?.id ? ' cur' : ''}" data-dz="${esc(q.id)}" aria-label="Question ${q.dz}">${q.dz}</button>`; }).join('')}</div>
      <details class="hint sos-intro"><summary><b>📘 Cram Guide</b></summary><div class="md">${S.d.sos.intro}</div></details>`;
    $$('[data-fz]', box).forEach(b => b.onclick = () => {
      f.mode = b.dataset.fz; save(); renderSos(panel);
      toast(`${S.list.length} cram questions`, { bottom: true, ms: 2200 });
    });
    $('#fzAuto').onclick = e => { prefs.auto = !prefs.auto; savePrefs(); e.currentTarget.setAttribute('aria-pressed', prefs.auto); toast(prefs.auto ? 'Auto-advance ON ⏩' : 'Auto-advance OFF', { bottom: true, ms: 3000 }); };
    $('#dzGo').onclick = () => { S.dzGo = true; renderSos(panel); toQuiz(); };
    $('#fzReset')?.addEventListener('click', () => {
      confirmSheet(`Reset all ${c.n}? 🔁`, '<p>Clears cram answers only.</p>', 'Reset', 'btn-c', 'Cancel', () => {
        S.p.za = {}; S.p.lastZ = ''; f.mode = ''; save(); renderSos(panel); toast(`Reset ${c.n} cram questions 💪`, { bottom: true, ms: 2200 });
      });
    });
    $('.dz-grid', box).onclick = e => {
      const b = e.target.closest('[data-dz]'); if (!b) return;
      S.p.lastZ = b.dataset.dz; if (f.mode) f.mode = ''; // Reset filter if target question is outside current range
      S.dzGo = true; save(); renderSos(panel); toQuiz();
    };
  }

  /* ... */
  /* ... */
  /* ... */
  const TIER = { A: 'A Must', B: 'B Core', C: 'C Recognize' };
  const TIER_SCOPE = [['', 'All'], ['A', 'A Must'], ['AB', 'A + B'], ['C', 'C Only']];
  /* ... */
  const YA = { Y: '🎯 Likely', S: '🎯 Related', B: 'Backup' };
  const YA_SCOPE = [['', 'All'], ['Y', '🎯 Likely Only']];
  /* ... */
  // ...
  const coreName = k => (S.d.core?.names?.[k] || { SL: 'S·Essay', SJ: 'S·Short', A: 'A·Core' }[k]);
  const CORE_SCOPE = () => [['', 'All'], ['C', `⚡ ${S.d.core ? S.d.core.n : ''} Core`], ['SL', coreName('SL')], ['SJ', coreName('SJ')], ['A', coreName('A')]];
  const hasYa = () => !!S.d.ya;
  const hasCore = () => !!S.d.core;
  const hasTier = () => hasYa() || hasCore() || S.d.subjective.groups.some(g => g.items.some(i => i.tier));
  const scopes = () => S.p.tab === 4 ? CORE_SCOPE().slice(1) : hasYa() ? YA_SCOPE : hasCore() ? CORE_SCOPE() : TIER_SCOPE;
  const curScope = () => S.p.tab === 4 ? (S.p.sjz || 'C') : S.p.sjt;
  const inScope = (it, v) => !v || (v === 'Y' ? !!it.ya : v === 'C' ? !!it.core : hasCore() ? it.core === v : !it.tier || v.includes(it.tier));
  const inTier = it => !hasTier() || inScope(it, curScope());
  const tierTag = it => (it.tier ? `<span class="tier t-${it.tier}">${TIER[it.tier]}</span>` : '') + (it.ya ? `<span class="tier ya-${it.ya}">${YA[it.ya]}</span>` : '') + (it.core ? `<span class="tier core-${it.core}">⚡ ${coreName(it.core)}</span>` : '');
  const tierChips = (id, items) => hasTier() ? `<div class="filters wrapf tier-f" id="${id}" role="group" aria-label="Filter by tier">${scopes().map(([v, l]) => `<button class="chip" type="button" data-t="${v}" aria-pressed="${(curScope() || '') === v}">${l} <span class="n num">${items.filter(it => inScope(it, v)).length}</span></button>`).join('')}</div>` : '';
  // ...
  function coreFold() {
    if (S.coreOpen === undefined) { S.coreOpen = !prefs.coreSeen; if (!prefs.coreSeen) { prefs.coreSeen = true; savePrefs(); } }
    return S.coreOpen;
  }
  function coreHTML(allIt, got, due) {
    const all = allIt.filter(i => i.core), sl = all.filter(i => i.core === 'SL'), sj = all.filter(i => i.core === 'SJ'), a = all.filter(i => i.core === 'A');
    const n = arr => arr.filter(i => got.has(i.id)).length;
    const dueN = all.filter(i => due.has(i.id)).length;
    return `<section class="ya-box"><details class="fold core-intro"${coreFold() ? ' open' : ''}><summary><b>⚡ Rapid Core Guide</b></summary><div class="md">${S.d.core.intro}</div></details>
      <div class="ya-prog"><span>${coreName('SL')} <b class="num">${n(sl)}/${sl.length}</b></span><span>${coreName('SJ')} <b class="num">${n(sj)}/${sj.length}</b></span><span>${coreName('A')} <b class="num">${n(a)}/${a.length}</b></span><span>Total <b class="num">${n(all)}/${all.length}</b></span>${dueN ? `<span>Due <b class="num">${dueN}</b></span>` : ''}</div></section>`;
  }
  // ...
  function yaHTML(allIt, got) {
    const ya = S.d.ya, core = allIt.filter(i => i.ya === 'Y'), sjd = core.filter(i => /^S/.test(i.id)), mj = core.filter(i => !/^S/.test(i.id));
    const n = a => a.filter(i => got.has(i.id)).length;
    return `<section class="ya-box"><div class="md">${ya.intro}</div>
      <div class="ya-prog"><span>Short <b class="num">${n(sjd)}/${sjd.length}</b></span><span>Terms <b class="num">${n(mj)}/${mj.length}</b></span></div>
      <details class="ya-fill" open><summary><b>✍️ Fill-in-Blank (${ya.n.fill})</b><small>Tap masked terms to reveal</small></summary>
        <div class="acts"><button class="btn btn-ghost sm" type="button" id="yaShow">Reveal All</button></div><div class="md">${ya.fill}</div></details></section>`;
  }
  function renderSubj(panel) {
    syncFocus();
    if (S.deck?.kind === 'subj' && S.p.tab === deckTab(S.deck)) { renderSDeck(panel); return; }
    const sj = S.d.subjective, got = new Set(S.p.got), sos = S.p.tab === 4;
    const mine = i => i.id && (!sos || i.core); // Cram mode only includes core cards
    const allIt = sj.groups.flatMap(g => g.items.filter(mine));
    const all = allIt.map(i => i.id);
    const n = all.filter(id => got.has(id)).length;
    const ids = new Set(all), due = new Set(dueKeys(S.p.sdue).filter(id => ids.has(id)));
    if (!due.size) S.subjDue = false;
    const only = S.subjDue;
    const groups = sj.groups.map(g => ({ g, items: g.items.filter(it => (!sos || it.core) && (!only || due.has(it.id)) && (only || inTier(it))) })).filter(x => x.items.length);
    const coreV = !only && hasCore() && ['C', 'SL', 'SJ', 'A'].includes(curScope());
    panel.innerHTML = `
      ${due.size ? `<button class="review-cta" type="button" id="sjDue" aria-pressed="${only}"><span class="ico">📅</span><span class="t"><strong>${only ? 'Viewing: ' : ''}<span class="num">${due.size}</span> Recitations Due</strong><small>${only ? 'Tap to show all' : 'Scheduled by spaced repetition'}</small></span>${icon('right')}</button>` : ''}
      ${only ? '' : `<button class="deck-cta" type="button" id="sDeckBtn"><span class="ico">🎲</span><span class="t"><strong>Shuffle Recitation</strong><small>Recite key points before revealing</small></span>${icon('right')}</button>`}
      <div class="subj-top"><span class="got">Mastered <span class="num" id="gotN">${n}</span> / ${all.length}</span><button class="btn btn-ghost sm" type="button" id="openAll">Expand All</button></div>
      ${only ? '' : tierChips('tierF', allIt)}
      ${!only && hasYa() && S.p.sjt === 'Y' ? yaHTML(allIt, got) : ''}
      ${coreV ? coreHTML(allIt, got, due) : ''}
      ${only ? '' : `<details class="hint"><summary><b>How to Recite</b></summary><div class="md">${sj.intro || ''}${HOW_SUBJ}</div></details>`}
      ${groups.map(({ g, items }) => `<h2 class="group-title">${esc(g.title)}</h2>${g.note && !only ? (coreV ? `<details class="fold group-note"${coreFold() ? ' open' : ''}><summary><b>Group Note</b></summary><div class="md">${g.note}</div></details>` : `<div class="group-note md">${g.note}</div>`) : ''}
        <div class="sq-list">${items.map(it => `<article class="sq${got.has(it.id) ? ' got' : ''}${due.has(it.id) ? ' due' : ''}" data-id="${esc(it.id)}">
          ${it.id ? `<span class="sid num">${esc(it.id)}</span>` : ''}${due.has(it.id) ? '<span class="badge b-warn">Due</span>' : ''}<span class="mslot">${it.id && !due.has(it.id) ? memTag(S.p.sdue, S.p.got, it.id) : ''}</span>${tierTag(it)}${hasCore() && it.freq ? `<span class="badge">Freq ${it.freq}</span>` : ''}<h3>${esc(it.title)}</h3>
          ${it.q ? `<div class="md sq-q">${it.q}</div>` : ''}
          <button class="btn btn-ghost reveal" type="button">${icon('eye')}Recite first, then reveal</button>
          <div class="ans"><div class="md">${it.html}</div>
            <div class="acts"><button class="btn btn-ghost sm" type="button" data-fold>Hide</button>${it.id ? `${miniRateHTML('data-sr')}<span class="pt-n" hidden></span>` : ''}</div></div>
        </article>`).join('')}</div>`).join('')}`;
    // ...
    $$('.sq', panel).forEach(sq => {
      const id = sq.dataset.id, pts = $$(':scope > .ans > .md > ol > li:not(.flag-li)', sq);
      if (!id || pts.length < 2) return;
      const on = new Set(S.p.sp[id] || []);
      pts.forEach((li, i) => { li.classList.add('pt'); li.dataset.pt = i; li.classList.toggle('ck', on.has(i)); li.setAttribute('role', 'checkbox'); li.setAttribute('aria-checked', on.has(i)); li.tabIndex = 0; });
      sq.classList.add('has-pt'); paintPt(sq);
    });
    $$('details.fold', panel).forEach(d => d.addEventListener('toggle', () => S.coreOpen = d.open));
    let allOpen = false;
    $('#openAll').onclick = () => { allOpen = !allOpen; $$('.sq', panel).forEach(s => s.classList.toggle('open', allOpen)); $('#openAll').textContent = allOpen ? 'Collapse All' : 'Expand All'; };
    $('#sjDue')?.addEventListener('click', () => { S.subjDue = !S.subjDue; renderSubj(panel); scrollTo({ top: barTop() }); });
    // ...
    $('#sDeckBtn')?.addEventListener('click', openSDeckPick);
    $$('#tierF .chip', panel).forEach(c => c.onclick = () => { if (sos) S.p.sjz = c.dataset.t; else S.p.sjt = c.dataset.t; save(); renderSubj(panel); paintSosSeg(); scrollTo({ top: barTop() }); });
    const yf = $('.ya-fill', panel);
    if (yf) {
      yf.addEventListener('click', e => { const b = e.target.closest('.md b'); if (b) b.classList.toggle('shown'); });
      $('#yaShow').onclick = e => { const on = e.currentTarget.textContent === 'Reveal All'; $$('.md b', yf).forEach(b => b.classList.toggle('shown', on)); e.currentTarget.textContent = on ? 'Mask All' : 'Reveal All'; };
    }
    const paintSq = sq => {
      const id = sq.dataset.id, on = S.p.got.includes(id);
      sq.classList.toggle('got', on);
      const due = sq.classList.contains('due') && dueAt(S.p.sdue, id) <= Date.now();
      $('.mslot', sq).innerHTML = due ? '' : memTag(S.p.sdue, S.p.got, id);
      $('#gotN').textContent = all.filter(x => S.p.got.includes(x)).length;
    };
    // ...
    const sjRate = (sq, k, btn, quiet) => {
      const id = sq.dataset.id, before = [S.p.sdue[id]?.slice(), S.p.got.includes(id)];
      const d = rateMem(S.p.sdue, S.p.got, id, k); if (d) logDay(S.p, 'got', d);
      save(); paintSq(sq);
      const nd = S.p.sdue[id], n = all.filter(x => S.p.got.includes(x)).length;
      if (d > 0) {
        const r = (btn || sq).getBoundingClientRect(); confetti(r.left + r.width / 2, r.top, 12, 160);
        if (n === all.length) setTimeout(() => showCheer('🎓', 'All Memorized!', `All ${all.length} prompts reviewed.`, 'var(--p)', 'var(--y)', true), 400);
        else if (n % 10 === 0) { toast(`${n} prompts memorized 🧠`, { y: true }); return; }
      }
      const msg = k === 2 ? (nd ? `Got it ✓ ${againText(nd, 'Review')}` : 'Mastered! 🎓') : `${againText(nd, 'Review 📅')}`;
      if (quiet) { toast(msg, { bottom: true, ms: 2400 }); return; }
      toast(msg, { bottom: true, ms: 3600, action: ['Undo', () => {
        if (before[0]) S.p.sdue[id] = before[0]; else delete S.p.sdue[id];
        S.p.got = S.p.got.filter(x => x !== id); if (before[1]) S.p.got.push(id);
        if (d) logDay(S.p, 'got', -d); save(); paintSq(sq);
      }] });
    };
    const sjBase = {};
    const togglePt = li => {
      const sq = li.closest('.sq'), id = sq.dataset.id, pts = $$('.pt', sq);
      li.classList.toggle('ck'); li.setAttribute('aria-checked', li.classList.contains('ck'));
      const on = pts.filter(x => x.classList.contains('ck')).map(x => +x.dataset.pt);
      S.p.sp[id] = on;
      // ...
      const base = sjBase[id] === undefined ? (sjBase[id] = S.p.sdue[id] ? S.p.sdue[id].slice() : null) : sjBase[id];
      const restore = () => { if (base) S.p.sdue[id] = base.slice(); else delete S.p.sdue[id]; };
      if (on.length === pts.length) { restore(); sjRate(sq, 2, li, true); }
      else {
        if (on.length) S.p.sdue[id] = nextDue(S.slug, id, 1, 0); else restore();
        save();
      }
      paintPt(sq);
    };
    panel.onclick = e => {
      const sq = e.target.closest('.sq'); if (!sq) return;
      const li = e.target.closest('li.pt'); if (li && sq.classList.contains('open')) { togglePt(li); return; }
      if (e.target.closest('.reveal')) {
        // ...
        if (sq.classList.contains('due') && S.p.sp[sq.dataset.id]?.length) { S.p.sp[sq.dataset.id] = []; $$('.pt', sq).forEach(x => { x.classList.remove('ck'); x.setAttribute('aria-checked', false); }); save(); paintPt(sq); }
        sq.classList.add('open');
      }
      // ...
      else if (e.target.closest('[data-fold]') || (sq.classList.contains('open') && !e.target.closest('.ans, a, button') && !String(getSelection())))
        { sq.classList.remove('open'); if (sq.getBoundingClientRect().top < 0) sq.scrollIntoView({ block: 'start' }); }
      else if (e.target.closest('[data-sr]')) { const b = e.target.closest('[data-sr]'); sjRate(sq, +b.dataset.r, b); }
    };
    panel.onkeydown = e => { const li = e.target.closest?.('li.pt'); if (li && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); togglePt(li); } };
    tblFadeAll(panel);
  }
  /* ... */
  const sjItems = () => S.idx.subjItems;
  function openSDeckPick() {
    const items = sjItems().filter(x => inTier(x.it)), got = new Set(S.p.got), ids = new Set(items.map(x => x.key));
    const nDue = dueKeys(S.p.sdue).filter(id => ids.has(id)).length, nNot = items.filter(x => !got.has(x.key)).length;
    const gs = S.d.subjective.groups.map((g, gi) => [g, gi, g.items.filter(i => i.id && inTier(i)).length]).filter(x => x[2]);
    const nWeak = crunch() ? weakKeys(S.p.sdue, S.p.got).filter(id => ids.has(id)).length : 0;
    openSheet(`<h2 id="sheetTitle">Choose Prompts 🎲</h2><p>Recite before revealing and checking off key points.</p>${crunch() ? crunchHint() : ''}
      ${hasTier() ? `<p class="tier-l">Tier:</p>${tierChips('dkTier', sjItems().map(x => x.it))}` : ''}
      <div class="pick-list">
        ${nWeak ? `<button class="pick" type="button" data-dk="weak" data-focus><b>⚡ Due + Weak</b><small>${nWeak} prompts</small></button>` : ''}
        ${nDue ? `<button class="pick" type="button" data-dk="due" ${nWeak ? '' : 'data-focus'}><b>Due Today</b><small>${nDue} prompts</small></button>` : ''}
        <button class="pick" type="button" data-dk="not" ${nDue ? '' : 'data-focus'} ${nNot ? '' : 'disabled'}><b>Not Memorized Yet</b><small>${nNot ? `${nNot} prompts` : 'All memorized 🎓'}</small></button>
        <button class="pick" type="button" data-dk="all"><b>All</b><small>${items.length} prompts</small></button>
        ${gs.length > 1 ? `<div class="pick pick-ch"><b>Single Group</b><span class="sel"><select id="dkCh" aria-label="Group">${gs.map(([g, gi, n]) => `<option value="${gi}">${esc(g.title)} (${n})</option>`).join('')}</select></span><button class="btn btn-y sm" type="button" data-dk="ch">Draw</button></div>` : ''}
      </div>`);
    sheet.onclick = e => {
      const tc = e.target.closest('#dkTier .chip'); if (tc) { if (S.p.tab === 4) S.p.sjz = tc.dataset.t; else S.p.sjt = tc.dataset.t; save(); openSDeckPick(); return; }
      const b = e.target.closest('[data-dk]'); if (!b || b.disabled) return; const k = b.dataset.dk, ch = $('#dkCh')?.value; closeSheet(); startSDeck(k, ch);
    };
  }
  function startSDeck(mode = 'not', gi) {
    const all = sjItems().filter(x => inTier(x.it)), got = new Set(S.p.got), due = new Set(dueKeys(S.p.sdue));
    const weak = mode === 'weak' ? new Set(weakKeys(S.p.sdue, S.p.got)) : null;
    const list = mode === 'due' ? all.filter(x => due.has(x.key)) : weak ? all.filter(x => weak.has(x.key)) : mode === 'all' ? all : mode === 'ch' ? all.filter(x => x.gi === +gi) : all.filter(x => !got.has(x.key));
    if (!list.length) { toast('No prompts in this selection'); return; }
    const g = mode === 'ch' ? S.d.subjective.groups[+gi] : null;
    S.deck = { kind: 'subj', sos: S.p.tab === 4, keys: mix(list.map(x => x.key)), i: 0, open: false, n: [0, 0, 0], again: {}, ck: [], mode, ch: gi,
      label: (mode === 'due' ? 'Due Today' : mode === 'weak' ? 'Due + Weak' : mode === 'all' ? 'All' : g ? g.title : 'Unmemorized') + (hasTier() && curScope() ? ` · ${scopes().find(x => x[0] === curScope())?.[1] || ''}` : '') };
    renderSDeck($('#panel'));
    scrollTo({ top: barTop(), behavior: calm ? 'auto' : 'smooth' });
  }
  const sugLevel = (k, n) => k === n ? 2 : k ? 1 : 0;
  function paintSug() {
    const D = S.deck, b = $('#sugGo'); if (!b) return;
    const n = $$('.deck-card .pt').length, k = D.ck.length, lv = sugLevel(k, n);
    b.innerHTML = [`0 checked → 😵 Forgot`, `<span class="num">${k}/${n}</span> checked → 🤔 Fuzzy`, `All checked → ✅ Got it`][lv];
    b.className = `btn sug-go s${lv}`; b.dataset.r = lv;
  }
  function renderSDeck(panel) {
    syncFocus();
    const D = S.deck, map = S.idx.subjByKey;
    D.keys = D.keys.filter(k => map.has(k));
    let body;
    if (D.i >= D.keys.length) body = deckEndHTML(D, 'prompts', S.p.sdue);
    else {
      const x = map.get(D.keys[D.i]), left = D.keys.length - D.i, again = D.again[x.key];
      body = `<div class="deck-stack${left > 1 ? ' l1' : ''}${left > 2 ? ' l2' : ''}"><article class="sq deck-card${D.open ? ' open' : ''}" data-id="${esc(x.key)}">
        <small class="deck-ch">${esc(x.g.title)}${again ? '　<span class="again">Missed earlier — try again</span>' : ''}</small>
        <span class="sid num">${esc(x.key)}</span>${memTag(S.p.sdue, S.p.got, x.key)}${tierTag(x.it)}<h3>${esc(x.it.title)}</h3>
        ${x.it.q ? `<div class="md sq-q">${x.it.q}</div>` : ''}
        ${D.open ? `<div class="ans"><div class="md">${x.it.html}</div></div>` : `<button class="deck-flip" type="button" id="deckFlip">Recite first 🤔<b>Tap to reveal</b></button>`}
      </article></div>
      ${D.open ? '<button class="btn sug-go" type="button" id="sugGo" hidden></button>' : ''}${deckNavHTML(D, 'prompts', 'Skip')}`;
    }
    panel.innerHTML = deckShellHTML('Back to Recite', D, body);
    tblFadeAll(panel);
    // ...
    const card = $('.deck-card', panel), pts = D.open && card ? $$(':scope > .ans > .md > ol > li:not(.flag-li)', card) : [];
    if (pts.length >= 2) {
      card.classList.add('has-pt');
      pts.forEach((li, i) => { li.classList.add('pt'); li.dataset.pt = i; li.classList.toggle('ck', D.ck.includes(i)); li.setAttribute('role', 'checkbox'); li.setAttribute('aria-checked', D.ck.includes(i)); li.tabIndex = 0; });
      $('#sugGo').hidden = false; paintSug();
    } else $('#sugGo')?.remove();
    const tick = li => { const i = +li.dataset.pt; D.ck = D.ck.includes(i) ? D.ck.filter(x => x !== i) : [...D.ck, i]; li.classList.toggle('ck'); li.setAttribute('aria-checked', li.classList.contains('ck')); paintSug(); };
    $('#deckExit').onclick = () => { S.deck = null; (D.sos ? renderSos : renderSubj)(panel); };
    $('#deckAgain')?.addEventListener('click', () => D.mode === 'due' && !dueKeys(S.p.sdue).length ? openSDeckPick() : startSDeck(D.mode, D.ch));
    $('#deckFlip')?.addEventListener('click', flipDeck);
    $('#deckPrev')?.addEventListener('click', () => deckMove(-1));
    $('#deckNext')?.addEventListener('click', () => deckMove(1));
    panel.onclick = e => {
      const li = e.target.closest('li.pt'); if (li) { tick(li); return; }
      const rt = e.target.closest('[data-rate],#sugGo'); if (rt) rateSubj(+(rt.dataset.rate ?? rt.dataset.r));
    };
    panel.onkeydown = e => { const li = e.target.closest?.('li.pt'); if (li && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); e.stopPropagation(); tick(li); } };
  }
  function rateSubj(k) {
    const D = S.deck; if (!D || !D.open || D.i >= D.keys.length) return;
    const id = D.keys[D.i];
    if ($$('.deck-card .pt').length) S.p.sp[id] = D.ck.slice(); // Mirror deck checkmarks back to list view
    const d = rateMem(S.p.sdue, S.p.got, id, k); if (d) logDay(S.p, 'got', d);
    if (k === 0 && (D.again[id] || 0) < 2) { D.again[id] = (D.again[id] || 0) + 1; D.keys.push(id); }
    D.n[k]++; save();
    deckMove(1);
  }
  function paintPt(sq) {
    const pts = $$('.pt', sq), k = pts.filter(x => x.classList.contains('ck')).length, el = $('.pt-n', sq);
    if (!el || !pts.length) return;
    el.hidden = false; el.innerHTML = `${k}/${pts.length} checked`;
    el.classList.toggle('full', k === pts.length);
  }

  /* ... */
  const examEl = $('#exam');
  let E = null; // Active mock exam state
  const examKey = () => progressKey(S.slug) + ':exam' + (S.d?.exam?.ver ? ':' + S.d.exam.ver : ''); // Version exam storage key if paper schema changes
  function choiceQs(ex) { return ex.parts.flatMap(p => p.qs.filter(q => q.opts.length).map(q => ({ q, score: p.score || 1 }))); }
  function openExamStart() {
    hideVerdict();
    const ex = S.d.exam, saved = store.get(examKey(), null);
    const nChoice = choiceQs(ex).length;
    const unfinished = saved && !saved.sub, answered = unfinished ? Object.keys(saved.ans || {}).length : 0;
    openSheet(`<h2 id="sheetTitle">${esc(ex.title || 'Self-Test Exam')}</h2>
      <div class="exam-intro"><div class="md">${ex.intro}</div></div>
      <p>Multiple-choice questions are auto-graded on submit; compare short answers against the key. ${ex.minutes ? `Suggested time: ${ex.minutes} min.` : ''}</p>
      <div class="acts">${unfinished
        ? `<button class="btn btn-p" type="button" id="exResume" data-focus>Resume (${answered}/${nChoice})</button><button class="btn btn-ghost" type="button" id="exNew">Start Over</button>`
        : `<button class="btn btn-p" type="button" id="exNew" data-focus>Start Exam ✍️</button>${saved && saved.sub ? `<button class="btn btn-ghost" type="button" id="exLast">View Last Result (${S.p.examLast ? `${S.p.examLast.score}/${S.p.examLast.total}` : ''})</button>` : `<button class="btn btn-ghost" type="button" data-close>Cancel</button>`}`}</div>`);
    const fresh = () => startExam({ ans: {}, start: Date.now(), sub: false, alarmed: false });
    $('#exResume')?.addEventListener('click', () => { closeSheet(); startExam(saved); });
    $('#exLast')?.addEventListener('click', () => { closeSheet(); startExam(saved); });
    $('#exNew').onclick = () => {
      // ...
      if (!answered) { closeSheet(); fresh(); return; }
      openSheet(`<h2 id="sheetTitle">Restart Mock Exam? 🤔</h2><p>You already answered ${answered} questions. Restarting will clear them.</p><div class="acts"><button class="btn btn-c" type="button" id="exWipe">Clear & Restart</button><button class="btn btn-ghost" type="button" id="exBack" data-focus>Keep Going</button></div>`);
      $('#exWipe').onclick = () => { closeSheet(); fresh(); };
      $('#exBack').onclick = () => { closeSheet(); startExam(saved); };
    };
  }
  function resumeExamIfNeeded() {
    const saved = store.get(examKey(), null);
    if (saved && !saved.sub && Object.keys(saved.ans || {}).length && !ss.get('study:examAsk:' + S.slug)) {
      ss.set('study:examAsk:' + S.slug, '1');
      setTimeout(() => toast('Unfinished exam found 📝', { action: ['Resume', () => startExam(saved)], ms: 7000 }), 900);
    }
  }
  const fmt = s => `${String(Math.floor(Math.abs(s) / 60)).padStart(2, '0')}:${String(Math.abs(s) % 60).padStart(2, '0')}`;
  function startExam(state) {
    const ex = S.d.exam;
    E = Object.assign({ ans: {}, start: Date.now(), sub: false, alarmed: false }, state);
    store.set(examKey(), strip(E));
    examEl.innerHTML = `<div class="etop"><div class="wrap">
        <button class="icon-btn" type="button" id="exClose" aria-label="Leave exam">${icon('x')}</button>
        <div class="prog"><i id="exProg"></i></div>
        <span class="timer num" id="timer" role="timer">${fmt((ex.minutes || 0) * 60)}</span></div></div>
      <div class="ebody" id="ebody"><div class="wrap" id="exBody"></div></div>
      <div class="efoot" id="exFoot"><div class="wrap">
        <button class="btn btn-ghost" type="button" id="exGrid">${icon('grid')}Grid</button>
        <button class="btn btn-p" type="button" id="exSubmit">Submit</button></div></div>`;
    rememberFocus(); examEl.classList.add('on'); document.body.style.overflow = 'hidden'; pushLayer();
    paintExam();
    // ...
    const eb = $('#ebody');
    if (!E.sub && E.top) setTimeout(() => { eb.scrollTop = E.top; }, 0);
    let st; eb.onscroll = () => { if (E.sub) return; clearTimeout(st); st = setTimeout(() => { E.top = eb.scrollTop; store.set(examKey(), strip(E)); }, 400); };
    $('#exClose').onclick = askLeaveExam;
    $('#exGrid').onclick = examGrid;
    $('#exSubmit').onclick = trySubmit;
    clearInterval(E.tmr); E.tmr = setInterval(tick, 1000); tick();
  }
  function askLeaveExam() {
    if (!E || E.sub) { closeExam(); return; }
    openSheet(`<h2 id="sheetTitle">Leave Exam? 🚪</h2><p>Answers are saved locally; timer keeps running ⏱️</p><div class="acts"><button class="btn btn-p" type="button" data-close data-focus>Keep Going</button><button class="btn btn-ghost" type="button" id="exLeave">Leave</button></div>`);
    $('#exLeave').onclick = () => { closeSheet(); closeExam(); };
  }
  function closeExam() { if (!examEl.classList.contains('on')) return; clearInterval(E?.tmr); examEl.classList.remove('on'); document.body.style.overflow = ''; if (S) renderSubjectCta(); releaseLayer(); }
  function renderSubjectCta() {
    const last = S.p.examLast, small = $('#openExam small');
    if (small) small.textContent = examSummary(S.d.exam) + (last ? `，Last: ${last.score}/${last.total}` : '');
  }
  function tick() {
    if (!E || E.sub) return;
    const ex = S.d.exam, left = (ex.minutes || 0) * 60 - Math.floor((Date.now() - E.start) / 1000);
    const t = $('#timer'); if (!t) return;
    if (!ex.minutes) { t.textContent = fmt(Math.floor((Date.now() - E.start) / 1000)); return; }
    t.textContent = (left < 0 ? '+' : '') + fmt(left);
    t.classList.toggle('over', left < 0);
    if (left <= 0 && !E.alarmed) { E.alarmed = true; store.set(examKey(), strip(E)); toast(`${ex.minutes} min elapsed ⏰ Finish up and submit when ready.`, { y: true, ms: 7000 }); }
  }
  // ...
  const strip = e => ({ ans: e.ans, start: e.start, sub: e.sub, alarmed: e.alarmed, top: e.top || 0, end: e.end, added: e.added });
  function paintExam() {
    const ex = S.d.exam, cq = choiceQs(ex);
    let h = '';
    if (E.sub) {
      const right = cq.filter(({ q }) => E.ans[q.n] === q.ans), wrong = cq.filter(({ q }) => E.ans[q.n] != null && E.ans[q.n] !== q.ans);
      const score = right.reduce((n, x) => n + x.score, 0), total = cq.reduce((n, x) => n + x.score, 0);
      const used = Math.floor(((E.end || Date.now()) - E.start) / 1000);
      h += `<div class="result"><small>MCQ Score</small><div class="big"><strong class="num">${+score.toFixed(1)}</strong><span class="num">/ ${+total.toFixed(1)}</span></div>
        <div class="row"><span>Right ${right.length}</span><span>Wrong ${wrong.length}</span><span>Blank ${cq.length - right.length - wrong.length}</span><span>Time ${fmt(used)}</span></div>
        <p>${ex.parts.some(p => p.qs.some(q => !q.opts.length)) ? 'Self-grade short answers below.' : ''}${E.added ? `${E.added} missed Qs added to Wrong List.` : ''}</p></div>`;
    }
    for (const p of ex.parts) {
      h += `<div class="part">${esc(p.title)}</div>`;
      for (const q of p.qs) {
        const a = E.ans[q.n];
        h += `<article class="eq" id="eq${q.n}"><p class="stem"><span class="n num">${q.n}</span>${q.stem}</p>`;
        if (q.opts.length) {
          h += '<div class="opts">' + q.opts.map((o, i) => {
            let c = ''; if (E.sub) c = i === q.ans ? 'right' : i === a ? 'wrong' : 'dim'; else if (i === a) c = 'picked';
            return `<button class="opt ${c}" type="button" data-n="${q.n}" data-i="${i}" ${E.sub ? 'disabled' : ''}><span class="k">${L5[i]}</span><span class="tx">${o}</span></button>`;
          }).join('') + '</div>';
          if (E.sub) h += `<div class="exp"><b>${a === q.ans ? 'Correct' : a == null ? 'Blank' : 'Wrong'} · Answer ${L5[q.ans]}. </b>${q.ex || ''}${q.src ? `<span class="src">${q.src}</span>` : ''}</div>`;
        } else {
          h += E.sub ? `<div class="exp"><b>Key${q.ref ? ' (' + q.ref + ')' : ''}: </b>${q.ex || 'See Recite tab.'}${q.src ? `<span class="src">${q.src}</span>` : ''}</div>`
            : `<div class="draft">Draft your answer on paper; reveal key after submitting.</div>`;
        }
        h += '</article>';
      }
    }
    if (E.sub && ex.tip) h += `<div class="hint md">${ex.tip}</div><button class="btn btn-p" type="button" id="exAgain" style="width:100%;margin-top:6px">Retake Exam</button>`;
    $('#exBody').innerHTML = h;
    $('#exFoot').hidden = E.sub;
    $('#exProg').style.width = (E.sub ? 100 : Object.keys(E.ans).length / Math.max(1, cq.length) * 100) + '%';
    $$('#exBody .opt:not([disabled])').forEach(o => o.onclick = () => {
      E.ans[o.dataset.n] = +o.dataset.i; store.set(examKey(), strip(E));
      const art = o.closest('.eq'); $$('.opt', art).forEach(x => x.classList.toggle('picked', x === o));
      $('#exProg').style.width = Object.keys(E.ans).length / cq.length * 100 + '%';
    });
    $('#exAgain')?.addEventListener('click', () => startExam({ ans: {}, start: Date.now(), sub: false, alarmed: false }));
    $$('#exBody [data-subj]').forEach(b => b.onclick = () => goSubj(b.dataset.subj));
    if (E.sub) { clearInterval(E.tmr); $('#timer').textContent = 'Submitted'; $('#timer').classList.remove('over'); }
  }
  function examGrid() {
    const cq = choiceQs(S.d.exam);
    // ...
    openSheet(`<h2 id="sheetTitle">Answer Sheet</h2><p>${Object.keys(E.ans).length}/${cq.length} answered.</p>
      <div id="egrid">${S.d.exam.parts.map(p => `<h3 class="grid-part">${esc(p.title.replace(/（.*$/, ''))}</h3><div class="qgrid">${p.qs.map(q => `<button type="button" class="num ${!q.opts.length ? 's' : E.ans[q.n] != null ? 'd' : ''}" data-n="${q.n}">${q.n}</button>`).join('')}</div>`).join('')}</div>`);
    sheet.querySelector('#egrid').onclick = e => { const b = e.target.closest('[data-n]'); if (!b) return; closeSheet(); $('#eq' + b.dataset.n)?.scrollIntoView({ block: 'start' }); };
  }
  function trySubmit() {
    const cq = choiceQs(S.d.exam), left = cq.length - Object.keys(E.ans).length;
    if (left > 0) confirmSheet(`${left} unanswered 👀`, '<p>Blank questions count as 0. Submit anyway?</p>', 'Submit', 'btn-ghost', 'Go Back', submitExam);
    else submitExam();
  }
  function submitExam() {
    E.sub = true; E.end = Date.now();
    const cq = choiceQs(S.d.exam);
    const right = cq.filter(({ q }) => E.ans[q.n] === q.ans);
    const score = right.reduce((n, x) => n + x.score, 0), total = cq.reduce((n, x) => n + x.score, 0);
    S.p.examLast = { score: +score.toFixed(1), total: +total.toFixed(1), at: Date.now() };
    // ...
    let added = 0;
    for (const { q } of cq) {
      if (E.ans[q.n] == null) continue; // Unanswered items are not added to missed bank
      const right = E.ans[q.n] === q.ans;
      for (const tok of plain(q.src || '').match(/[A-Z]*\d*-?[A-Z]?\d+(?:-[A-Z]?\d+)?/g) || []) {
        if (!S.qMap[tok] || S.qMap[tok].st === 'stop') continue;
        if (right) { S.p.wrong = S.p.wrong.filter(x => x !== tok); schedRight(S.p, tok); } // Correct mock answers clear missed status
        else { schedWrong(S.p, tok); S.p.miss[tok] = (S.p.miss[tok] || 0) + 1; if (!S.p.wrong.includes(tok)) { S.p.wrong.push(tok); added++; } } // Wrong mock answers schedule for tomorrow
        break;
      }
    }
    E.added = added;
    logDay(S.p, 'n', 0); S.p.log[dayKey()].ex = [S.p.examLast.score, S.p.examLast.total]; // Record mock exam result in daily log
    save(); store.set(examKey(), strip(E));
    paintExam(); paintStats(false); $('#ebody').scrollTop = 0;
    const pct = total ? Math.round(score / total * 100) : 0;
    const m = pct === 100 ? ['100%! 💯', 'Clean sweep!', 'var(--y)', 'var(--p)', true]
      : pct >= 90 ? ['Strong! 😎', 'Almost perfect.', 'var(--y)', 'var(--p)', true]
      : pct >= 80 ? ['Solid 👍', 'Review the missed ones.', 'var(--m)', 'var(--y)', true]
      : pct >= 60 ? ['Passed 🙂', 'Good foundation.', 'var(--b)', 'var(--y)', false]
      : ['Keep Going 🫂', 'Review explanations and retake.', 'var(--c)', 'var(--b)', false];
    setTimeout(() => showCheer(`${pct}<small>%</small>`, m[0], m[1], m[2], m[3], m[4], 'Review'), 350);
  }

  /* ... */
  // ...
  let vtFrom = null;
  document.addEventListener('click', e => { vtFrom = e.target.closest?.('a.subject') || null; }, true);
  // ...
  const subjJSON = slug => `/en/study-data/${slug}.json`;
  document.addEventListener('pointerdown', e => {
    const a = e.target.closest?.('a.subject');
    if (a) getJSON(subjJSON(decodeURIComponent(a.getAttribute('href').slice(1)))).catch(() => {});
  }, true);
  let homeY = 0; // Saved home scroll position
  const vtName = (box, title) => { if (box) box.style.viewTransitionName = 'subj-card'; if (title) title.style.viewTransitionName = 'subj-title'; };
  async function route() {
        // ...
    const [slug, sub] = decodeURIComponent(location.hash.slice(1)).split('/'), tab = tabOf(sub);
    const prev = document.body.dataset.subject || '';
    if (slug && slug === prev && S?.slug === slug && $('#tabbar')) { hideVerdict(); if (tab !== S.p.tab) setTab(tab, true); return; }
    closeSheet(); closeCheer(); hideVerdict(); const v = ++visit;
    if (examEl.classList.contains('on')) closeExam();
    if (slug && !prev) homeY = scrollY;
    const go = () => slug ? renderSubject(slug, false, tab) : (renderHome(), scrollTo(0, homeY));
    // ...
    const from = vtFrom, fromHome = slug && !prev && from?.isConnected && tab < 0, toHome = !slug && prev && $('#hero') && !$('#ov')?.hidden;
    vtFrom = null;
    if (calm || !document.startViewTransition || (!fromHome && !toHome)) { go(); return; }
    // ...
    // ...
    if (fromHome && !cache[subjJSON(slug)]) {
      from.classList.add('opening');
      const ok = await Promise.race([getJSON(subjJSON(slug)).then(() => true, () => false), new Promise(r => setTimeout(r, 2500, false))]);
      from.classList.remove('opening');
      if (v !== visit) return;
      if (!ok) { go(); return; }
    }
    if (fromHome) vtName(from, $('strong', from));
    else vtName($('#hero'), $('#title'));
    const t = document.startViewTransition(async () => {
      if (fromHome) { await Promise.race([go(), new Promise(r => setTimeout(r, 900))]); vtName($('#hero'), $('#title')); }
      else { go(); const a = $$('a.subject').find(x => x.getAttribute('href') === '#' + prev); vtName(a, a && $('strong', a)); }
    });
    t.finished.finally(() => $$('[style*="view-transition-name"]').forEach(el => el.style.viewTransitionName = ''));
  }
  (async () => {
    try { INDEX = await getJSON('/en/study-data/index.json'); }
    catch (_) {
      app.innerHTML = `<div class="wrap"><div class="empty"><big>📡</big>Offline — could not load Study Studio.<br><br><button class="btn btn-b" type="button" onclick="location.reload()">Reload</button></div></div>`;
      return;
    }
    addEventListener('hashchange', route);
    route();
    if (!navigator.connection?.saveData) {
      const idle = window.requestIdleCallback || (f => setTimeout(f, 300));
      const warm = INDEX.subjects.filter(s => !s.pending && !examDone(s.slug)).map(s => subjJSON(s.slug));
      const next = () => { const p = warm.shift(); if (p) idle(() => getJSON(p).catch(() => {}).finally(next), { timeout: 1500 }); };
      idle(next, { timeout: 1500 });
    }
    const pending = !prefs.welcomed ? () => showWelcome(true) : null;
    if (inWeChat) setTimeout(() => showWeChatWarn(pending), 500);
    else if (pending) setTimeout(pending, 500);
    else nightCheck();
    if (prefs.offline === 'yes' && prefs.offlineV !== V) enableOffline(true);
  })();
})();
