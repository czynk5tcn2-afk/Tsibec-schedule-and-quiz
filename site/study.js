/* 复习资料页（r12 起）
   数据：/study-data/index.json 和每科一个 JSON（由项目文件夹 tools/build-study.js 生成，不要手改）。
   做题记录、错题、背会的题只存在本机 localStorage（study:prefs、study:<科目>、study:<科目>:exam），读写都包 try/catch。
   离线包：同学同意后才通知 sw.js 缓存本页和全部数据（STUDY_OFFLINE 消息）。 */
(() => {
  'use strict';
  const V = document.documentElement.dataset.v || '';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  // calm：系统要求减少动态效果，或者页脚里点了“动画少一点”（q13，prefs.calm）。用到的地方都现读这个变量
  const sysCalm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let calm = sysCalm;
  const L5 = 'ABCDE';
  /* 多选 / 不定项（q56）：ans 是下标数组，作答记录 a[0] 也存数组；全对才算对。单选照旧是一个下标 */
  const isMulti = q => Array.isArray(q.ans);
  const isKey = (q, i) => isMulti(q) ? q.ans.includes(i) : i === q.ans;
  const ansL = (q, x = q.ans) => Array.isArray(x) ? x.map(i => L5[i]).join('') : (L5[x] || '—');
  const judge = (q, x) => isMulti(q) ? Array.isArray(x) && x.length === q.ans.length && x.every(i => q.ans.includes(i)) : x === q.ans;
  // 作答后每个选项的样子：单选 right / wrong / dim；多选多一种 miss（该选没选）
  const optCls = (q, i, pick) => { const p = Array.isArray(pick) ? pick.includes(i) : i === pick; return isKey(q, i) ? (isMulti(q) && !p ? 'miss' : 'right') : p ? 'wrong' : 'dim'; };
  const OPT_TAG = { right: '选对', miss: '漏选', wrong: '错选' };
  const optTag = (q, c) => isMulti(q) && OPT_TAG[c] ? `<span class="tag">${OPT_TAG[c]}</span>` : '';
  const multiDiff = (q, pick) => { const miss = q.ans.filter(i => !pick.includes(i)), extra = pick.filter(i => !q.ans.includes(i)); return [miss.length && `漏选 ${miss.map(i => L5[i]).join('、')}`, extra.length && `错选 ${extra.map(i => L5[i]).join('、')}`].filter(Boolean).join('，'); };
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const icon = (id, extra = '') => `<svg class="i" ${extra}><use href="#i-${id}"/></svg>`;
  const plain = html => String(html).replace(/<[^>]+>/g, '');
  const AUTHOR = '小克';
  const CONTACT = '告诉整理题目的人';
  const FONT = '/fonts/fredoka-num.woff2';
  const NYA = '/study-img/nya-cry.jpg';

  /* ───── 本机存储（失败时静默降级） ───── */
  let storeWarned = false;
  const rawCache = new Map();
  const store = {
    get(k, d) {
      try {
        let v = rawCache.get(k);
        if (v === undefined) { v = localStorage.getItem(k); if (v != null) rawCache.set(k, v); }
        return v == null ? d : JSON.parse(v);
      } catch (_) { return d; }
    },
    set(k, v) {
      try {
        const s = JSON.stringify(v);
        rawCache.set(k, s);
        localStorage.setItem(k, s);
        onSave?.(k);
        return true;
      } catch (_) {
        if (!storeWarned) { storeWarned = true; setTimeout(() => toast('这次的做题记录没保存成功 😢 可能是无痕模式或手机空间满了，刷新后会丢。', { ms: 6000 }), 0); }
        return false;
      }
    },
    del(k) { rawCache.delete(k); try { localStorage.removeItem(k); onSave?.(k); } catch (_) {} },
  };
  const ss = {
    get(k) { try { return sessionStorage.getItem(k); } catch (_) { return null; } },
    set(k, v) { try { sessionStorage.setItem(k, v); } catch (_) {} },
  };
  // auto：答对自动下一题；cloze：考点卡挖空；tipX：“长按划掉选项”提示过没有（q11）
  const prefs = Object.assign({ welcomed: false, offline: '', offlineV: '', big: false, auto: false, cloze: false, tipX: false, calm: false, sfx: false }, store.get('study:prefs', {}));
  const savePrefs = () => store.set('study:prefs', prefs);
  calm = sysCalm || !!prefs.calm;

  /* ───── 动效（q13 ①）：模拟一个弹簧，均匀取点写成 CSS linear()；不支持 linear() 的浏览器用 study.css 里的 cubic-bezier ───── */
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
  // 播一段 WAAPI 动画；动画少一点 / 浏览器不支持时什么都不做
  const anim = (el, kf, o) => (!el || calm || !el.animate) ? null : el.animate(kf, Object.assign({ easing: POP.e, duration: POP.d }, o));
  /* 音效和震动（q14 ⑬）：默认关，开关在刷题筛选和页脚（prefs.sfx）。声音在浏览器里现场合成，不用音频文件；iPhone 不支持震动 */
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
    toast(prefs.sfx ? '音效和震动打开了 🔔 答对答错、揭晓成绩都有声音（iPhone 不会震）。' : '音效和震动关掉了 🔕', { bottom: true, ms: 2600 });
  }
  // 电脑宽屏（≥960，刷题左右分栏）：对错卡不浮在底部，贴在题目那一列下面（q14 ⑧）
  const wideMQ = matchMedia('(min-width:960px)'), wide = () => wideMQ.matches;
  const progressKey = slug => 'study:' + slug;
  // fav / mem：考点卡收藏、记住了（r16，存卡片键 “章:编号”）
  // due / log：错题复习安排、每天的刷题记录（r20，见下面“错题隔天再出”“每天的记录”）
  const loadProgress = slug => {
    // miss：每题错过几次（q11 顽固错题）；cdue：考点卡复习安排，同 due（q11 抽卡自评）；sp / sdue：主观题勾了哪几条要点、哪天再背（q11）
    const p = Object.assign({ a: {}, h: [], best: 0, wrong: [], got: [], tab: 0, last: '', f: null, exam: null, fav: [], mem: [], due: {}, log: {}, miss: {}, cdue: {}, sp: {}, sdue: {} }, store.get(progressKey(slug), {}));
    for (const id of p.wrong) if (!p.due[id]) p.due[id] = [0, 0]; // r20 以前的错题：今天就能复习
    return p;
  };

  /* ───── 日子怎么算（r20）：凌晨 4 点前还算前一天，熬夜刷的题记在当天 ───── */
  const SHIFT = 4 * 3600e3;
  const pad2 = n => String(n).padStart(2, '0');
  function dayBase(t = Date.now()) { const d = new Date(t - SHIFT); d.setHours(0, 0, 0, 0); return d; }
  const fmtDay = d => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  const dayKey = t => fmtDay(dayBase(t));
  const inDays = n => { const d = dayBase(); d.setDate(d.getDate() + n); return d.getTime() + SHIFT; };

  /* ───── 错题隔天再出（r20）：做错的题第二天出现在“今日复习”；复习时答对，再隔 3 天、7 天各出一次，都对就毕业。
     复习时又错了，从头来（明天再出）。due[题号] = [第几轮, 哪天起该复习]。 ───── */
  const GAPS = [1, 3, 7];
  // 考点卡按艾宾浩斯遗忘曲线排（q21）：记住后隔 1、2、4、7、15 天各再抽一次，即第 2、4、8、15、30 天
  const CGAPS = [1, 2, 4, 7, 15];
  const isDue = (p, id) => !!p.due[id] && p.due[id][1] <= Date.now();
  function schedWrong(p, id) { p.due[id] = [0, inDays(1)]; }
  function schedRight(p, id) {
    if (!isDue(p, id)) return; // 还没到复习的日子，先不动
    const st = p.due[id][0] + 1;
    if (st >= GAPS.length) delete p.due[id]; else p.due[id] = [st, inDays(GAPS[st])];
  }
  // 题库更正过答案（q16 起），按现在的标答重算旧作答：改对的移出错题本，改错的放进错题本今天复习；
  // 改成不计分的题保留作答，但移出错题本和复习安排（否则首页今日复习一直数着它）。返回 [重判几道, 是否有改动]
  function regrade(p, qMap, merged) {
    let n = 0, dirty = false;
    // 真题去重合并掉的题（q51）：作答、错题本、复习安排、错过次数挪到留下的那道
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
  // 主观题按 1、3、7 天复习（q11），考点卡按 CGAPS（q21）：cdue[卡片键] / sdue[题号] = [第几轮, 哪天起该复习]
  // 考前排期（q24）：有考试日期的科目，复习都要赶在考试前。due 第三位：2 = 为赶考试缩短或提前了，1 = 考前没空再排（考完才到期），3 = 考前回顾
  const examLeft = slug => { const n = daysToExam(slug); return n == null || n < 0 ? null : n; };
  const hashKey = k => { let h = 0; for (const ch of String(k)) h = (h * 31 + ch.charCodeAt(0)) | 0; return Math.abs(h); };
  // 考前 3 天里给这张卡挑一天（按卡分散，免得全堆在考前一天）；from 是最早从第几天起（0 今天、1 明天），没得挑返回 null
  function capFor(slug, key, from) {
    const n = examLeft(slug); if (!n) return null;
    const lo = Math.max(from, n - 3), hi = n - 1; if (lo > hi) return null;
    return inDays(lo + hashKey(key) % (hi - lo + 1));
  }
  // 下一次复习：离考试近就缩短间隔（不超过剩余天数的一半，保证考前还能再过一遍），落到考试当天或之后的提前到考前 3 天
  function nextDue(slug, key, g, st) {
    const n = examLeft(slug); if (!n) return [st, inDays(g)];
    const g2 = Math.min(g, Math.max(1, Math.floor((n - 1) / 2)));
    if (g2 < n) return g2 < g ? [st, inDays(g2), 2] : [st, inDays(g)];
    const c = capFor(slug, key, 1); return c ? [st, c, 2] : [st, inDays(g), 1];
  }
  // 实际哪天复习：q24 之前排到考试之后的，显示和统计时自动提前到考前 3 天
  function dueAt(obj, k, slug = S?.slug) {
    const v = obj[k]; if (!v) return Infinity;
    const n = examLeft(slug); if (v[2] || n == null || v[1] < inDays(n)) return v[1];
    return capFor(slug, k, 0) ?? v[1];
  }
  // 到期的（考完的科目不再提醒）
  const dueKeys = (obj, slug = S?.slug) => examDone(slug) ? [] : Object.keys(obj || {}).filter(k => dueAt(obj, k, slug) <= Date.now());
  // 三级打分（q22，考点卡和背诵共用）：k 0 没想起来 / 1 有点模糊 / 2 记住了；due 是复习安排，list 是“已记住 / 已背会”。
  // 记住了：没排过的从明天排起，到期的进下一轮（全过就毕业），还没到期的不动；模糊和没想起来：明天重来，移出 list。返回 list 增减（给 logDay）
  // q24：间隔按考试日期压缩（nextDue）；离考试 3 天以上毕业的，考前 3 天再排一次考前回顾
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
    const n = examLeft(slug); due[key] = n != null && n <= 1 ? [0, inDays(0)] : nextDue(slug, key, 1, 0); // 考前一天还没记住的，今天接着复习
    const i = list.indexOf(key); if (i < 0) return 0;
    list.splice(i, 1); return -1;
  }
  const dayText = t => t <= inDays(0) ? '今天' : t === inDays(1) ? '明天' : t === inDays(2) ? '后天' : (d => `${d.getMonth() + 1}/${d.getDate()} `)(dayBase(t));
  // 卡片上的记忆状态（q22）：背到第几轮、哪天复习；q24 加考前提前、考前回顾、考前已复习完
  function memTag(due, list, key, slug = S?.slug) {
    const d = due[key], has = list.includes(key);
    if (!d || examDone(slug)) return has ? '<span class="mtag m-ok">✓ 已记牢</span>' : '';
    const t = dueAt(due, key, slug);
    if (t <= Date.now()) return `<span class="mtag m-due">📅 今天该${d[2] === 3 ? '考前回顾' : '复习'}</span>`;
    if (d[2] === 1) return `<span class="mtag m-ok">✓ 考前已复习完</span>`;
    if (d[2] === 3) return `<span class="mtag m-on">🎯 考前回顾 · ${dayText(t)}</span>`;
    const early = d[2] === 2 || t !== d[1] ? '⏰ 考前提前到' : '';
    return has ? `<span class="mtag m-on">✅ 第 ${d[0] + 1}/${CGAPS.length} 轮 · ${early}${dayText(t)}复习</span>` : `<span class="mtag m-re">🤔 ${early}${dayText(t)}再来</span>`;
  }
  // 提示里说哪天再来（考前没空再排的说“考前已复习完”）
  const againText = (v, verb) => v[2] === 1 ? '考前已经复习完了 ✓' : v[2] === 3 ? `五轮都过了，考前${dayText(v[1])}再回顾一次 🎯` : `${dayText(v[1])}${verb}`;
  const miniRateHTML = attrs => `<span class="mini-rate" role="group" aria-label="给自己打分"><button class="mr r0" type="button" data-r="0" ${attrs}>😵 没想起来</button><button class="mr r1" type="button" data-r="1" ${attrs}>🤔 模糊</button><button class="mr r2" type="button" data-r="2" ${attrs}>✅ 记住了</button></span>`;
  const mix = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  // 一轮抽完的小结（q22）：各几张，明天要复习几张
  function deckEndHTML(D, unit, due) {
    const [miss, fuzzy, got] = D.n, tmr = inDays(1), nT = examDone(S.slug) ? 0 : Object.keys(due).filter(k => dueAt(due, k) <= tmr).length;
    return `<div class="empty deck-end">${ART.deck}<b class="h">这一轮 ${D.keys.length} ${unit}抽完了！</b>${miss + fuzzy + got ? `记住了 ${got} ${unit}，有点模糊 ${fuzzy} ${unit}，没想起来 ${miss} ${unit}。` : ''}${nT ? `<br>📅 明天要复习 <b class="num">${nT}</b> ${unit}，已经按遗忘曲线排好了` : ''}<br>
        <button class="btn btn-b" type="button" id="deckAgain">再洗一轮 🎲</button></div>`;
  }
  // 每科「考点卡怎么看」「这些题怎么背」末尾统一加的复习方法（q23，所有科目共用，新接的科目自动带上；原则见 复习机制.md）
  const HOW_EBB = `<p><b>🧠 按遗忘曲线复习</b>：刚背会的东西过一两天最容易忘，所以背过的要隔几天再拿出来过一遍。</p>
    <ul><li>每张卡、每道题背完给自己打分：<b>😵 没想起来</b> / <b>🤔 有点模糊</b> / <b>✅ 记住了</b>（抽卡时和列表里都能打）。</li>
    <li>✅ 记住的会在第 <b>2、4、8、15、30</b> 天各再叫你复习一次，五轮都记得就算记牢了；复习时模糊或没想起来，就从明天重新排。</li>
    <li>每天先点上面的 <b>📅 今天该复习</b> 把到期的过一遍，再背新的；首页「今日任务」也会列出各科要复习的。</li>
    <li>卡片上写着背到第几轮、哪天复习。</li>
    <li><b>⏰ 离考试近了会自动加密</b>：间隔不会超过离考试剩下天数的一半，排到考试之后的提前到考前 3 天（分散开，不堆在一天）；五轮都过了的，考前 3 天再来一次 <b>🎯 考前回顾</b>。考前 3 天抽卡多一个「⚡ 该复习的 + 不熟的」，先过这些；考完这科就不再提醒。</li></ul>`;
  const HOW_CARD = `${HOW_EBB}<p><b>🎲 乱序抽卡</b>：先看标题回想内容，再翻开对照打分；没想起来的这一轮最后会再抽一次。</p>`;
  const HOW_SUBJ = `${HOW_EBB}<p><b>🎲 乱序抽题</b>：先在心里（或纸上）把答案背一遍，再翻开对答案，写出来的要点点一下打勾：全勾上算记住了，勾了一部分算有点模糊，一条没勾算没想起来。</p>`;
  const deckRender = () => (S.deck.kind === 'subj' ? renderSDeck : renderDeck)($('#panel'));
  // 抽卡在哪一栏：考点卡在考点栏，背诵抽题在背诵栏，救急里开的核心速背抽题留在救急栏（D.sos）
  const deckTab = D => D.kind === 'subj' ? (D.sos ? 4 : 3) : 0;

  /* ───── 每天的记录（r20）：log[日期] = { n 做题, r 答对, rv 复习过关, mem 记住的卡, got 背会的主观题, ex 模拟卷 [得分, 满分] }，留 60 天 ───── */
  function logDay(p, k, by = 1) {
    const key = dayKey(), L = p.log[key] || (p.log[key] = {});
    L[k] = Math.max(0, (L[k] || 0) + by);
    const keys = Object.keys(p.log).sort(); while (keys.length > 60) delete p.log[keys.shift()];
  }

  /* ───── 全局浮层 ───── */
  document.body.insertAdjacentHTML('beforeend', `
    <div class="scrim" id="scrim"></div>
    <div class="sheet" id="sheet" role="dialog" aria-modal="true" aria-labelledby="sheetTitle"></div>
    <div class="verdict" id="verdict" role="status" aria-live="polite"><div class="v-card" id="verdictIn"></div></div>
    <div class="exam" id="exam" role="dialog" aria-modal="true" aria-label="自主期末测试"></div>
    <div class="cheer" id="cheer" role="dialog" aria-modal="true" aria-labelledby="cheerT"><div class="cheer-card" id="cheerCard">
      <div class="cheer-big num" id="cheerBig"></div><h2 id="cheerT"></h2><p id="cheerP"></p>
      <button class="btn btn-b" type="button" id="cheerOk">继续冲</button></div></div>
    <div class="toast" id="toast" role="status"><span id="toastText"></span><button type="button" id="toastBtn" hidden></button></div>
    <canvas id="cf" aria-hidden="true"></canvas>
    <button class="to-top" id="toTop" type="button" aria-label="回到顶部" hidden>${icon('up')}</button>`);
  // 对错卡在手机上挂在 body 下（底部浮起）；电脑宽屏挪进题目那一列。页面重画会把它一起删掉，所以留着引用，用的时候再放回去
  const VERD = $('#verdict');
  function placeVerdict() {
    const nav = wide() && $('#quiz') && $('#qnav'); // 宽屏：放在题目和“上一题 / 下一题”之间
    if (nav) { if (VERD.nextElementSibling !== nav) nav.before(VERD); }
    else if (VERD.parentElement !== document.body) document.body.append(VERD);
  }
  wideMQ.addEventListener?.('change', () => { if (!VERD.isConnected || VERD.parentElement === document.body || $('#quiz')) placeVerdict(); });
  if (prefs.big) document.body.classList.add('big');
  if (prefs.calm) document.body.classList.add('calm');
  if (prefs.cloze) document.body.classList.add('cloze');

  const scrim = $('#scrim'), sheet = $('#sheet');

  /* 手机返回键：弹层、测试、庆祝卡打开时占一条历史记录，按返回先关它们，不直接退出这一科（r15） */
  let ignorePop = false;
  const anyLayer = () => sheet.classList.contains('on') || $('#exam').classList.contains('on') || $('#cheer').classList.contains('on');
  function pushLayer() { if (!history.state?.studyLayer) try { history.pushState({ studyLayer: 1 }, ''); } catch (_) {} }
  // 稍等一拍再退：关一个弹层紧接着开另一个时（比如“接着做”），共用同一条记录
  // ignorePop 为真表示已经在退了，同一拍里关两个弹层（先离开测试）不会退两次
  // 全部弹层都关掉后，键盘焦点回到打开前的地方（q7）；原来的按钮被重画了就按 id 找新的
  function releaseLayer() { setTimeout(() => { if (anyLayer()) return; restoreFocus(); if (!ignorePop && history.state?.studyLayer) selfBack(); }, 0); }
  let returnFocus = null;
  // 从一个弹层直接换到另一个时（焦点还在刚关的那层里），保留最早记下的位置
  function rememberFocus() { if (!anyLayer() && !document.activeElement?.closest('#sheet,#exam,#cheer')) returnFocus = document.activeElement; }
  function restoreFocus() {
    const el = returnFocus; returnFocus = null;
    if (!el || el === document.body) return;
    (el.isConnected ? el : el.id && document.getElementById(el.id))?.focus({ preventScroll: true });
  }
  addEventListener('popstate', () => {
    if (ignorePop) { ignorePop = false; syncHistory(); const f = afterPop; afterPop = null; setTimeout(() => { history.scrollRestoration = 'auto'; f?.(); }); return; } // 自己退的那一步：退完再把网址对一遍（q40）
    if ($('#cheer').classList.contains('on')) closeCheer();
    else if (sheet.classList.contains('on')) closeSheet();
    else if ($('#exam').classList.contains('on')) askLeaveExam();
    else if (document.body.classList.contains('focus') && !history.state?.studyFocus) leaveFocus(true); // 全屏做题时按返回：先退出全屏
    if (anyLayer()) pushLayer();
  });
  /* 网址跟着栏目走（q40，2026-11-26 底部标签栏）：#科目 是概览，#科目/栏目 是各栏目。
     概览 → 栏目记一条历史（按返回回概览），栏目之间互换只替换不加；直接打开某栏目的网址时前面补一条概览；
     做题、抽卡全屏时再记一条（按返回先退出全屏）。弹层正在退历史（ignorePop）时先不动，退完再对一次 */
  const TAB_SLUG = ['kaodian', 'gaopin', 'shuati', 'beisong', 'jiuji'];
  const TAB_NAME = ['考点', '高频', '刷题', '背诵', '救急'];
  const tabOf = sub => TAB_SLUG.indexOf(sub || '');
  const hashFor = (slug, tab) => '#' + slug + (tab >= 0 ? '/' + TAB_SLUG[tab] : '');
  let histT = 0;
  // 自己退历史（退出全屏、回概览）时别让浏览器恢复旧的滚动位置：从救急 60 题跳到考点卡，定位会被它盖回顶部（q44）
  function selfBack() { ignorePop = true; history.scrollRestoration = 'manual'; history.back(); }
  // 换栏目后要滚到某处（跳考点卡、章、背诵题）：等网址那一步退完再滚，不然平滑滚动刚起步就被后退打断（q44）
  let afterPop = null;
  function whenSettled(fn) { setTimeout(() => { if (ignorePop) afterPop = fn; else fn(); }, 0); }
  function syncHistory() { if (!histT) histT = setTimeout(runHistory, 0); }
  function runHistory() {
    histT = 0;
    if (!S || !$('#tabbar') || ignorePop) return; // 正在退的那一步完成后，popstate 会再叫一次
    const st = history.state || {};
    if (st.studyLayer && anyLayer()) return; // 弹层开着：关掉时会退回来，再对（刷新前留下的弹层记录不算，下面直接换掉）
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
    sheet.onclick = null; // 上一个弹层挂的点击处理不留到下一个
    sheet.innerHTML = '<div class="grip"></div><button class="sheet-x" type="button" data-close aria-label="关闭">' + icon('x') + '</button>' + html;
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
    else if (document.body.classList.contains('has-verdict')) $('#vClose')?.click(); // 先收起对错卡
    else if (document.body.classList.contains('focus') && !$('#exam').classList.contains('on')) leaveFocus(false);
  });

  let toastTimer;
  function toast(text, opt = {}) {
    const t = $('#toast'), b = $('#toastBtn');
    $('#toastText').textContent = text;
    t.classList.toggle('y', !!opt.y);
    t.classList.toggle('bt', !!opt.bottom);
    if (opt.action) { b.hidden = false; b.textContent = opt.action[0]; b.onclick = () => { t.classList.remove('on'); opt.action[1](); }; }
    else { b.hidden = false; b.textContent = '知道了'; b.onclick = () => t.classList.remove('on'); }
    t.classList.remove('on'); void t.offsetWidth; t.classList.add('on');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('on'), opt.ms || 3200);
  }

  const COLS = ['#FFD43B', '#FF6B6B', '#38D9A9', '#4DABF7', '#9775FA', '#FF9F43'];
  const GOLD = ['#FFD43B', '#F0B000', '#FFE066', '#FCC419', '#FFF3BF'];
  /* 几何彩纸（q13 ③）：一张画布，形状用站里的圆点、圆角方块、圆环、四角星、三角，像纸片一样翻面落下 */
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
  // 原来的调用口：spread 是散开的像素宽度，换算成喷射角度和速度
  const confetti = (x, y, n, spread, cols = COLS) => CF.burst(x, y, n, { cols, spread: Math.min(3, 1.2 + spread / 200), speed: 420 + spread * .6 });
  const rain = (cols) => CF.rain(80, cols || COLS);
  const cheer = $('#cheer');
  function showCheer(big, title, text, c1 = 'var(--y)', c2 = 'var(--c)', party = true, btn = '继续冲 🚀') {
    $('#cheerBig').innerHTML = big; $('#cheerT').textContent = title; $('#cheerP').textContent = text; $('#cheerOk').textContent = btn;
    const card = $('#cheerCard'); card.style.setProperty('--cc', c1); card.style.setProperty('--cc2', c2);
    rememberFocus(); cheer.classList.add('on'); pushLayer(); if (party) { rain(); sfx.party(); }
    setTimeout(() => $('#cheerOk').focus({ preventScroll: true }), 80);
  }
  function closeCheer() { if (!cheer.classList.contains('on')) return; cheer.classList.remove('on'); releaseLayer(); }

  // 弹层开着时，Tab 只在最上面那一层里转，不跑到后面的页面上（q7）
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

  // 栏目内容从页面最上面开始，顶上贴着一行栏目标题（#vh，q40）；原来要滚过大色块，现在就是 0
  const barTop = () => 0;
  const vhH = () => $('#vh')?.offsetHeight || 0;
  // 题目顶到栏目标题下面（题号那一行在最上面），筛选区滚到上面去；来 10 题时连同上面那排格子（q12）
  const quizTop = () => { const el = $('#cells') || $('#quiz'); return el ? Math.max(0, el.getBoundingClientRect().top + scrollY - vhH() - 6) : 0; };
  const quizTopPx = () => vhH() + 6; // 贴顶那一行占的高度
  const toQuiz = smooth => { const t = quizTop(); if (Math.abs(scrollY - t) > 4) scrollTo({ top: t, behavior: smooth && !calm ? 'smooth' : 'auto' }); };

  // 回到顶部
  const toTop = $('#toTop');
  toTop.onclick = () => scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' });
  addEventListener('scroll', () => {
    toTop.hidden = scrollY < 1400;
    const vh = $('#vh'); if (vh) vh.classList.toggle('stuck', scrollY > 4);
  }, { passive: true });

  // 宽表格左右还能划时，那一侧边缘渐隐（--fl / --fr 是渐隐宽度，划到头归零）
  function tblFade(el) {
    const l = el.scrollLeft > 2, r = el.scrollLeft + el.clientWidth < el.scrollWidth - 2;
    el.style.setProperty('--fl', l ? '28px' : '0px'); el.style.setProperty('--fr', r ? '28px' : '0px');
  }
  const tblFadeAll = (root = document) => root.querySelectorAll?.('.tbl').forEach(tblFade);
  let tblRsz = 0;
  document.addEventListener('scroll', e => { if (e.target.classList?.contains('tbl')) tblFade(e.target); }, { capture: true, passive: true });
  addEventListener('resize', () => { clearTimeout(tblRsz); tblRsz = setTimeout(() => tblFadeAll(), 80); });

  /* ───── 数据 ───── */
  const cache = {};
  // 校园网偶尔掉线：网络出错时隔 0.6 秒、1.2 秒左右各再试一次（带随机抖动），404 之类服务器明确回复的不重试
  // 同一份资料正在下载时（按下科目卡就开始预取）不再重复请求
  const inflight = {};
  function getJSON(path) {
    if (cache[path]) return Promise.resolve(cache[path]);
    return inflight[path] ||= fetchJSON(path).finally(() => { delete inflight[path]; });
  }
  /* 各科题库按内容指纹取（q42）：index.json 里每科带指纹 h，网址用 ?h=指纹，_headers 给题库设了一年缓存，
     内容没变手机就直接用存着的，不再联网核对；发版只改页面时也不用重下。index.json 和其他文件仍按版本号 ?v=。
     取到后核对一次指纹：对不上（发版那一刻新旧版本混着）就绕过缓存重取一次 */
  const dataHash = path => INDEX?.subjects?.find(s => `/study-data/${s.slug}.json` === path)?.h || '';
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
  // 加载时的骨架屏（q11）：先画出页面的大致轮子，代替转圈的三个点
  const skelHTML = (kind, text) => `<div class="wrap skel" role="status"><span class="sr">${esc(text)}</span>${kind === 'subject'
    ? '<div class="sk-top"><i class="sk w30"></i><i class="sk w20"></i></div><div class="sk-head"><i class="sk sk-hero"></i><div class="sk-tiles"><i class="sk"></i><i class="sk"></i><i class="sk"></i></div></div><div class="sk-tabs"><i class="sk"></i><i class="sk"></i><i class="sk"></i><i class="sk"></i></div><i class="sk sk-row"></i><i class="sk sk-row"></i>'
    : '<div class="sk-top"><i class="sk w20"></i></div><i class="sk sk-hero"></i><i class="sk sk-search"></i><div class="sk-subs"><i class="sk sk-row"></i><i class="sk sk-row"></i><i class="sk sk-row"></i><i class="sk sk-row"></i></div>'}</div>`;
  let INDEX = null;

  /* ───── 欢迎和免责声明 ───── */
  // 离线包大小：各科数据加起来，再加页面本身约 0.1 MB，四舍五入到整数 MB
  const offlineSize = () => {
    const b = (INDEX?.subjects || []).reduce((n, x) => n + (x.size || 0), 0);
    return b ? `约 ${Math.max(1, Math.round(b / 1e6 + .1))} MB` : '几 MB 左右';
  };
  const DISCLAIMER = `<div class="fine"><b>先说清楚几件事：</b><ol>
    <li>网站和题目都由<b>小克</b>整理，仅供参考，不是老师出的题。</li>
    <li>题目大多是往届同学回忆的，答案是资料整理的，<b>不是官方答案</b>，可能有错字、缺选项或答案不对。拿不准的以课件和老师的说法为准；题目旁边的“看条件”“未核实”“不计分”标签就是在提醒你。</li>
    <li>发现题目或答案有问题，或者有什么建议，<b>和微信发朋友圈那小子说</b>就行。</li>
    <li>做题记录只存在你这台手机上，别人看不到；换手机或清理浏览器数据会清空。</li></ol></div>`;
  function showWelcome(first) {
    const canOffline = 'serviceWorker' in navigator && prefs.offline !== 'yes';
    openSheet(`<div class="art"><i></i><i></i><i></i></div>
      <h2 id="sheetTitle">${first ? '嗨，欢迎来刷题！(ﾉ≧∀≦)ﾉ' : '关于这些资料 📒'}</h2>
      <p>这里放了示例科目的考点卡、高频速览、练习题、主观题背诵与模拟卷，手机上随时刷 📱 所有题目均为公开演示示例 🐱</p>
      ${DISCLAIMER}
      ${first && canOffline ? `<p>顺手下个离线包？下好以后没网也能刷（${offlineSize()}）✈️</p>` : ''}
      <div class="acts">${first && canOffline
        ? `<button class="btn btn-b" type="button" id="wOff" data-focus>下载离线包，开刷 🚀</button><button class="btn btn-ghost" type="button" id="wGo">先不下载，直接开刷</button>`
        : `<button class="btn btn-b" type="button" data-close data-focus>知道啦 👌</button>`}</div>`,
      () => { if (!prefs.welcomed) { prefs.welcomed = true; prefs.news = NEWS.id; savePrefs(); } });
    $('#wOff')?.addEventListener('click', () => { prefs.welcomed = true; prefs.news = NEWS.id; savePrefs(); closeSheet(); enableOffline(); });
    $('#wGo')?.addEventListener('click', () => { prefs.welcomed = true; prefs.news = NEWS.id; if (!prefs.offline) prefs.offline = 'no'; savePrefs(); closeSheet(); toast('好嘞～想要离线包的话，页面最下面随时能下 (｡•̀ᴗ-)✧', { ms: 3600, bottom: true }); });
  }

  function showWeChatWarn(after) {
    openSheet(`<h2 id="sheetTitle">在微信里刷，记录可能会丢 ⚠️</h2>
      <p>微信会不打招呼清掉网页存的东西，已经有同学每天在刷、做题记录还是整份没了，找不回来。</p>
      <p><b>换到手机浏览器里刷</b>：点右上角“···”→“在浏览器打开”。OPPO 手机自带的浏览器大概率打不开，别用，复制网址到 Chrome、Edge 这类浏览器里打开。</p>
      <p class="tip">浏览器和微信的记录是分开存的。微信里已经刷过的，先点“导出现有记录”复制成文字，到浏览器里点页面最下面的“导入记录”粘进去，就能接着刷。</p>
      <div class="acts">
        <button class="btn btn-b" type="button" id="wxCopy" data-focus>复制网址</button>
        <button class="btn btn-ghost" type="button" id="wxExport">导出现有记录</button>
        <button class="btn btn-ghost" type="button" data-close>知道了</button>
      </div>`, after);
    $('#wxExport').onclick = () => { sheetClose = null; closeSheet(); showExport(); };
    $('#wxCopy').onclick = async () => { const ok = await copyText(location.origin + '/'); toast(ok ? '网址复制好了 📋 去浏览器里粘贴打开吧。' : '没复制成功 (｡•́︿•̀｡) 请手动复制当前网址到浏览器打开。', { ms: 4200 }); };
  }

  /* ───── 离线包 ───── */
  function offlineUrls() {
    const v = encodeURIComponent(V);
    return ['/', `/study.css?v=${v}`, `/study.js?v=${v}`, `/study-data/index.json?v=${v}`,
      ...(INDEX?.subjects || []).filter(s => !s.pending).map(s => dataURL(`/study-data/${s.slug}.json`)),
      '/icons/favicon-v3.svg', NYA, FONT];
  }
  async function swPost(msg) {
    const reg = await navigator.serviceWorker.register('/sw.js');
    const sw = reg.active || (await navigator.serviceWorker.ready).active;
    return new Promise((resolve, reject) => {
      const ch = new MessageChannel();
      const t = setTimeout(() => reject(new Error('timeout')), 60000);
      ch.port1.onmessage = e => { clearTimeout(t); e.data?.ok ? resolve(e.data) : reject(new Error(e.data?.error || 'fail')); };
      sw.postMessage(msg, [ch.port2]);
    });
  }
  async function enableOffline(quiet) {
    if (!('serviceWorker' in navigator)) { toast('这个浏览器不支持离线包 (´･_･｀) 换 Safari 或 Chrome 试试。'); return; }
    if (!quiet) toast('离线包下载中，别关页面哦… ⏳', { ms: 20000 });
    try {
      await swPost({ type: 'STUDY_OFFLINE', urls: offlineUrls() });
      prefs.offline = 'yes'; prefs.offlineV = V; savePrefs();
      if (!quiet) toast('离线包下好了！没网也能刷 ✌️', { y: true });
      refreshFoot();
    } catch (_) {
      if (!quiet) toast('离线包没下成功 (｡•́︿•̀｡) 可能网不太好，等会儿在页面最下面再点一次。', { ms: 4200 });
    }
  }
  async function disableOffline() {
    try { await swPost({ type: 'STUDY_OFFLINE_OFF' }); } catch (_) {}
    prefs.offline = 'no'; savePrefs(); refreshFoot(); toast('离线包删掉了，手机空间回来了一点 🧹');
  }

  /* ───── 页脚 ───── */
  let xkTaps = 0, xkTimer;
  function footHTML(slug) {
    return `<footer class="foot" id="foot">
      <span class="who" id="who">网站和题目都由小克整理，仅供参考 🙏</span>答案不是官方的，可能有错，以课件和老师的说法为准。发现问题，和微信发朋友圈那小子说就行。
      <div class="tools">
        <button type="button" id="fAbout">关于这些资料</button>
        ${'serviceWorker' in navigator ? `<button type="button" id="fOff"></button>` : ''}
        <button type="button" id="fBig"></button>
        ${sysCalm ? '' : '<button type="button" id="fCalm"></button>'}
        <button type="button" id="fSfx" data-sfx></button>
        <button type="button" id="fExport">导出做题记录</button>
        <button type="button" id="fImport">导入记录</button>
        ${slug ? `<button type="button" id="fReset">清空这科的记录</button>` : ''}
      </div></footer>`;
  }
  function refreshFoot() {
    const o = $('#fOff'); if (o) o.textContent = prefs.offline === 'yes' ? '离线包：已下好 ✅（点我删除）' : `下载离线包（${offlineSize()}）`;
    const b = $('#fBig'); if (b) b.textContent = prefs.big ? '字号：大 🔍' : '字号：标准';
    const c = $('#fCalm'); if (c) c.textContent = prefs.calm ? '动画：少一点 🐢' : '动画：正常';
    const x = $('#fSfx'); if (x) x.textContent = prefs.sfx ? '音效和震动：开 🔔' : '音效和震动：关';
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
      confirmSheet('真要删掉离线包吗？🥺', '<p>删掉以后没网就打不开这里了，做题记录不受影响。</p>', '删掉', 'btn-c', '留着留着', disableOffline);
    };
    $('#fSfx').onclick = toggleSfx;
    const fc = $('#fCalm'); if (fc) fc.onclick = () => {
      prefs.calm = !prefs.calm; savePrefs(); calm = sysCalm || prefs.calm; document.body.classList.toggle('calm', prefs.calm); refreshFoot();
      toast(prefs.calm ? '动画少一点了 🐢 只留颜色变化，不撒彩纸、不滑动。' : '动画恢复正常 ✨');
    };
    $('#fBig').onclick = () => { prefs.big = !prefs.big; savePrefs(); document.body.classList.toggle('big', prefs.big); refreshFoot(); toast(prefs.big ? '字号调大了，眼睛舒服点 👀' : '字号恢复标准啦'); };
    const r = $('#fReset'); if (r) r.onclick = () => {
      confirmSheet('清空这科的做题记录？😱', '<p>已做的题、错题本、背会的标记、连对纪录都会清空，没法恢复。</p>', '清空，从头再来', 'btn-c', '手滑了，不清 🙈', () => {
        store.del(progressKey(slug)); store.del(progressKey(slug) + ':exam'); toast('清空了，一切从零开始 (ง •̀_•́)ง'); renderSubject(slug, true);
      });
    };
    $('#who').onclick = () => {
      xkTaps++; clearTimeout(xkTimer); xkTimer = setTimeout(() => xkTaps = 0, 2500);
      if (xkTaps >= 5) { xkTaps = 0; showCheer('🍀', '小克祝你逢考必过', '会的全对，蒙的也对 (๑•̀ㅂ•́)و✧ 考完记得回来报喜！', 'var(--m)', 'var(--y)', true, '借你吉言'); }
    };
  }

  /* ───── 导出 / 导入做题记录（r20）：换手机、清浏览器前先导出。
     存成文件，或者复制成一段文字（微信里存不了文件，就发到“文件传输助手”）。
     导入时只认 study:<科目>、study:<科目>:exam 这两种键，导入的科目整科替换本机记录。 ───── */
  const PACK = 'dopamine-study';
  const inWeChat = /MicroMessenger/i.test(navigator.userAgent);
  const okKey = k => { const m = /^study:([a-z]+)(:exam)?$/.exec(k); return !!m && (INDEX?.subjects || []).some(x => x.slug === m[1] && !x.pending); };
  function packData() {
    const data = {};
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && okKey(k)) { const v = JSON.parse(localStorage.getItem(k)); if (v && typeof v === 'object') data[k] = v; }
      }
    } catch (_) {}
    return data;
  }
  // 每科一句：做了几道题、几道错题
  function packSummary(data) {
    return (INDEX?.subjects || []).filter(x => data['study:' + x.slug] || data['study:' + x.slug + ':exam']).map(x => {
      const p = data['study:' + x.slug] || {};
      const n = Object.keys(p.a || {}).length, w = (p.wrong || []).length;
      return `${x.name}：做了 ${n} 道${w ? `，错题 ${w} 道` : ''}${data['study:' + x.slug + ':exam'] ? '，有模拟卷记录' : ''}`;
    });
  }
  async function copyText(text) {
    try { await navigator.clipboard.writeText(text); return true; } catch (_) {
      try { const t = document.createElement('textarea'); t.value = text; t.style.cssText = 'position:fixed;opacity:0'; document.body.append(t); t.select(); const ok = document.execCommand('copy'); t.remove(); return ok; } catch (_) { return false; }
    }
  }
  function showExport() {
    const data = packData(), sum = packSummary(data);
    if (!sum.length) { toast('还没有做题记录可以导出 (・_・;) 先去刷几道吧。'); return; }
    const text = JSON.stringify({ app: PACK, ver: 1, at: Date.now(), site: V, data });
    const name = `复习记录-${dayKey().replace(/-/g, '')}.json`;
    openSheet(`<h2 id="sheetTitle">导出做题记录 📦</h2>
      <p>换手机、清理浏览器之前先导出一份，到新手机上点“导入记录”就能接着刷。</p>
      <div class="fine"><b>这次会导出：</b><ul class="sum">${sum.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>
      ${inWeChat ? '<p class="tip">在微信里打开的话存不了文件，用“复制成文字”，发给自己的“文件传输助手”存着。</p>' : ''}
      <div class="acts">
        <button class="btn btn-b" type="button" id="exFile" data-focus>存成文件</button>
        <button class="btn btn-ghost" type="button" id="exCopy">复制成文字（${Math.max(1, Math.round(text.length / 1024))} KB）</button>
      </div>`);
    $('#exFile').onclick = async () => {
      const blob = new Blob([text], { type: 'application/json' });
      // 手机上优先用系统分享（能直接存到“文件”或发微信），不行再走下载
      try {
        const file = new File([blob], name, { type: 'application/json' });
        if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], title: name }); closeSheet(); toast('导出好了 📦', { y: true }); return; }
      } catch (e) { if (e?.name === 'AbortError') return; }
      try {
        const url = URL.createObjectURL(blob), a = document.createElement('a');
        a.href = url; a.download = name; document.body.append(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 10000);
        closeSheet(); toast(`存好了：${name} 📦 在下载文件夹里找。`, { y: true, ms: 4200 });
      } catch (_) { toast('存文件没成功 (｡•́︿•̀｡) 试试“复制成文字”。', { ms: 4200 }); }
    };
    $('#exCopy').onclick = async () => {
      if (await copyText(text)) { closeSheet(); toast('复制好了 📋 粘贴到备忘录或微信“文件传输助手”存着，导入时整段粘回来。', { y: true, ms: 5200 }); }
      else toast('没复制成功 (｡•́︿•̀｡) 试试“存成文件”。', { ms: 4200 });
    };
  }
  function showImport() {
    openSheet(`<h2 id="sheetTitle">导入做题记录 📥</h2>
      <p>选之前导出的文件，或者把复制的那段文字粘贴到下面。</p>
      <div class="acts"><label class="btn btn-b file-btn">选文件<input type="file" id="imFile" accept=".json,application/json,text/plain"></label></div>
      <textarea class="paste" id="imText" rows="4" placeholder="或者把复制的文字粘贴到这里" aria-label="粘贴导出的文字"></textarea>
      <div class="acts"><button class="btn btn-ghost" type="button" id="imGo">导入粘贴的文字</button></div>`);
    $('#imFile').onchange = async e => {
      const f = e.target.files?.[0]; if (!f) return;
      try { readPack(await f.text()); } catch (_) { toast('这个文件读不出来 (・_・;)'); }
    };
    $('#imGo').onclick = () => { const t = $('#imText').value.trim(); if (!t) { toast('先粘贴导出的那段文字 📋'); return; } readPack(t); };
  }
  function readPack(text) {
    let pack;
    try { pack = JSON.parse(text); } catch (_) { toast('这不像是导出的记录 (・_・;) 文字要整段复制，别漏了开头结尾。', { ms: 4200 }); return; }
    const data = {};
    if (pack && pack.app === PACK && pack.data && typeof pack.data === 'object')
      for (const [k, v] of Object.entries(pack.data)) if (okKey(k) && v && typeof v === 'object' && !Array.isArray(v)) data[k] = v;
    const sum = packSummary(data);
    if (!sum.length) { toast('这份记录里没有能导入的科目 (・_・;)', { ms: 3600 }); return; }
    const when = pack.at ? new Date(pack.at) : null;
    openSheet(`<h2 id="sheetTitle">导入这份记录？</h2>
      <p>${when ? `这是 ${when.getMonth() + 1} 月 ${when.getDate()} 日 ${pad2(when.getHours())}:${pad2(when.getMinutes())} 导出的。` : ''}下面这几科会<b>换成</b>文件里的记录，这台手机上这几科原来的记录会被替换掉；别的科不动。</p>
      <div class="fine"><ul class="sum">${sum.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>
      <div class="acts"><button class="btn btn-b" type="button" id="imYes">导入</button><button class="btn btn-ghost" type="button" data-close data-focus>先不了</button></div>`);
    $('#imYes').onclick = () => {
      const slugs = new Set(Object.keys(data).map(k => k.split(':')[1]));
      let ok = true;
      for (const sl of slugs) { store.del('study:' + sl); store.del('study:' + sl + ':exam'); }
      for (const [k, v] of Object.entries(data)) ok = store.set(k, v) && ok;
      closeSheet();
      toast(ok ? `导入好了 ✅ ${slugs.size} 科的记录都回来了。` : '有一部分没存进去 (｡•́︿•̀｡) 可能手机空间不够。', { y: ok, ms: 4200 });
      route();
    };
  }

  /* ───── 今日收工卡（r20）：今天各科刷了多少、对了几成、复习了几道，适合截图 ───── */
  const WEEK = '日一二三四五六';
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
    const say = !any ? pick(['今天还没开刷，来几道再收工？(・ω・)', '先刷 10 道，再心安理得地收工 😌'])
      : n >= 100 ? pick(['今天刷了一百多道，手指头辛苦了 🫡', '这个量，期末稳了 💪'])
      : rate != null && rate >= 85 ? pick(['正确率这么高，明天可以挑点难的 😎', '又快又准，今天状态很好 ✨'])
      : rate != null && rate < 60 ? pick(['错得多不要紧，错过的明天会再来找你 📅', '今天错的就是明天能拿的分 🫂'])
      : pick(['今天的份做完了，早点睡 🌙', '积少成多，明天接着来 🌱', '辛苦了，去喝口水 🥤']);
    const COLOR = Object.fromEntries(Object.entries(SUBJ_COLOR).map(([sl, c]) => [sl, c[0]]));
    const active = rows.filter(x => x.L.n || x.L.ex || x.L.mem || x.L.got);
    // 最近 30 天的格子（q11）：每天做题 + 记卡 + 背题的量，越多颜色越深
    const logs = INDEX.subjects.filter(x => !x.pending).map(x => progs[x.slug].log);
    const cells = Array.from({ length: 30 }, (_, i) => {
      const d = dayBase(); d.setDate(d.getDate() - 29 + i);
      const key = fmtDay(d), v = logs.reduce((n, L) => { const x = L[key] || {}; return n + (x.n || 0) + (x.mem || 0) + (x.got || 0) + (x.cr || 0) + (x.ex ? 10 : 0); }, 0);
      const lv = !v ? 0 : v < 20 ? 1 : v < 60 ? 2 : v < 120 ? 3 : 4;
      return `<i class="lv${lv}${i === 29 ? ' td' : ''}" title="${d.getMonth() + 1}/${d.getDate()}：${v}"></i>`;
    }).join('');
    openSheet(`<h2 id="sheetTitle" class="sr">今日收工</h2>
      <div class="daycard" id="dayCard">
        <div class="dc-head"><span class="num">${base.getMonth() + 1} 月 ${base.getDate()} 日 · 周${WEEK[base.getDay()]}</span><span>今日收工 🌙</span></div>
        ${any ? `<div class="dc-big"><strong class="num">${n}</strong><span>道题${rate != null ? `<br>正确率 <b class="num">${rate}%</b>` : ''}</span></div>` : '<div class="dc-big none">今天还没刷题</div>'}
        <div class="dc-days"><div class="dc-grid" role="img" aria-label="最近 30 天的学习格子，学得越多颜色越深">${cells}</div><div class="dc-cap"><span>30 天前</span><span>今天</span></div></div>
        <div class="dc-tiles">
          <div><strong class="num">${rv}</strong><small>复习过关</small></div>
          <div><strong class="num">${mem}</strong><small>记住考点卡</small></div>
          <div><strong class="num">${got}</strong><small>背会主观题</small></div>
          <div><strong class="num">${streak}</strong><small>连续学习天数</small></div>
        </div>
        ${active.length ? `<div class="dc-subj">${active.map(x => `<div><i style="background:${COLOR[x.x.slug] || 'var(--y)'}"></i><b>${esc(x.x.name)}</b><span class="num">${[
          x.L.n ? `${x.L.n} 道 · 对 ${Math.round((x.L.r || 0) / x.L.n * 100)}%` : '',
          x.L.ex ? `模拟卷 ${x.L.ex[0]}/${x.L.ex[1]}` : '',
          !x.L.n && !x.L.ex ? [x.L.mem ? `记住 ${x.L.mem} 张卡` : '', x.L.got ? `背会 ${x.L.got} 道` : ''].filter(Boolean).join('，') : ''].filter(Boolean).join('，')}</span></div>`).join('')}</div>` : ''}
        <p class="dc-say">${say}</p>
        ${soon ? `<p class="dc-next">明天要复习 <b class="num">${soon}</b> 道错题 📅</p>` : ''}
      </div>
      <div class="acts">${any ? '<button class="btn btn-b" type="button" data-close data-focus>收工 😴</button>' : '<button class="btn btn-b" type="button" data-close data-focus>好，去刷几道 ✏️</button>'}</div>
      ${any ? '<p class="dc-tip">想留个纪念就截个图 📸</p>' : ''}`);
    if (any && n >= 30) { const c = $('#dayCard').getBoundingClientRect(); setTimeout(() => confetti(c.left + c.width / 2, c.top + 40, 24, 300), 250); }
  }

  /* ───── 夜里打开 ───── */
  function nightCheck() {
    const h = new Date().getHours();
    if ((h >= 23 || h < 5) && !ss.get('study:night')) { ss.set('study:night', '1'); setTimeout(() => toast('夜深了 🌙 刷完这几题就去睡吧，明天的你会感谢现在的你。', { y: true, ms: 6000, action: ['收工卡', showDayCard] }), 1200); }
  }

  /* ═════════════ 首页：科目列表 ═════════════ */
  const SUBJ_DOT = {};
  const SUBJ_COLOR = { weishengfa: ['var(--y)', '#1E1E24'], binglishengli: ['var(--m)', '#0B3D2E'], yaoli: ['var(--b)', '#0B2540'], yixuexinli: ['var(--p)', '#1F1240'], bingli: ['var(--c)', '#3D0A0A'], shenjingshengwu: ['var(--p)', '#1F1240'] };
  // 考试时间（取自课程表 calendar.ics），首页按它从上到下排；考完的那天过后收进“已考完”（2026-10-30）
  const EXAM_DAY = { weishengfa: '2026-10-29', yixuexinli: '2026-11-11', shenjingshengwu: '2026-11-21', binglishengli: '2026-11-28', yaoli: '2026-12-29', bingli: '2026-12-31' };
  // 考试结束时刻（同取自 calendar.ics）：交卷后当场收进“已考完”，不用等到半夜（q34）
  const EXAM_END = { weishengfa: '19:30', yixuexinli: '19:30', shenjingshengwu: '11:00', binglishengli: '15:30', yaoli: '15:30', bingli: '11:00' };
  const examDone = slug => EXAM_DAY[slug] && new Date(`${EXAM_DAY[slug]}T${EXAM_END[slug] || '23:59'}:00+08:00`) < new Date();
  function greeting() {
    const h = new Date().getHours();
    return h < 5 ? '这么晚还在学，佩服 🦉' : h < 9 ? '早上好 ☀️ 脑子最清醒的时候' : h < 12 ? '上午好，来几道？✏️' : h < 14 ? '中午好，吃饱了再刷 🍚' : h < 18 ? '下午好，犯困就刷题 ☕' : h < 23 ? '晚上好，今天刷了吗 (・ω・)' : '夜深了，刷几题就睡 🌙';
  }
  let pendingTaps = 0;
  // 首页“接着刷”：最近动过的一科（旧记录没有时间，就挑做题最多的）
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
    '医学生的三大错觉：这个肯定不考、我好像会了、明天再背也来得及 🙃',
    '记不住的知识点就像阑尾：平时没感觉，考试时突然发作 😵',
    '背书和吃药一个道理：按时按量，不能一次吞完 💊',
    '高等数学：从入门到“我刚才看懂了” 📐',
    '程序员的两大难题：缓存失效和命名 ⌨️',
    '红细胞没有细胞核，所以它从来不“核”你计较 ❤️',
    '神经元之间为什么老是误会？因为中间隔着一道“突触” 🧠',
    '肝：你熬的每一个夜，我都记着呢 😮‍💨',
    '白细胞人缘为什么好？见谁都想抱一抱（吞噬的那种）🤗',
    '心肌细胞从不请假，它说停一下就要出大事 💓',
    '老师说“这个了解一下就行”，往往就是考试的大题 📝',
    '血压问我最近压力大不大，我说不大，也就 140/90 🩺',
  ];
  let jokeAt = -1;
  // 科目小图标（q11）：线条画，颜色跟着字色走；没有图标的科目照旧显示一个字
  const SUBJ_ICON = {
    weishengfa: '<path d="M12 4v16M8 20h8M5 7h14"/><path d="M5 7l-2.6 5.5a2.6 2.6 0 005.2 0zM19 7l-2.6 5.5a2.6 2.6 0 005.2 0z"/>',
    binglishengli: '<path d="M2.5 12.5h4.2l2.1-5.5 4.2 11 2.3-5.5h6.2"/>',
    bingli: '<circle cx="12" cy="12" r="8.5"/><circle cx="13.2" cy="10.8" r="2.8"/><path d="M8 15.4h.01M15.8 16.2h.01M8.4 8.6h.01"/>',
    yaoli: '<g transform="rotate(-40 12 12)"><rect x="3" y="8.3" width="18" height="7.4" rx="3.7"/><path d="M12 8.3v7.4"/></g>',
    yixuexinli: '<path d="M4 4.5h16v11.5H9.5L4 20.5z"/><path d="M12 13.4s-3.2-1.9-3.2-3.8a1.7 1.7 0 013.2-.8 1.7 1.7 0 013.2.8c0 1.9-3.2 3.8-3.2 3.8z"/>',
    shenjingshengwu: '<circle cx="8.5" cy="8.5" r="3.2"/><path d="M8.5 5.3V2.5M5.6 7.2L3 5.8M5.7 10.3L3.2 12M10.8 10.8L20 20M16.5 20.3H20v-3.5M14.6 14.6l1.2-2.8M17.3 17.3l2.9-.8"/>',
  };
  // 离考试还有几天（考试当天是 0）；没录考试时间返回 null
  const daysToExam = slug => { const d = EXAM_DAY[slug]; if (!d) return null; const [y, m, dd] = d.split('-').map(Number); return Math.round((new Date(y, m - 1, dd) - dayBase()) / 864e5); };
  function planHTML(s, fresh) {
    const n = daysToExam(s.slug); if (n == null || n < 0) return '';
    const t = n === 0 ? '今天考试，加油 💪' : !fresh ? `还有 <b class="num">${n}</b> 天考 · 题都刷过一遍了，回头看错题` : `还有 <b class="num">${n}</b> 天考 · 每天 <b class="num">${Math.ceil(fresh / n)}</b> 道能刷完`;
    return `<span class="plan${n <= 3 ? ' near' : ''}">${t}</span>`;
  }
  function subjectHTML(s, p) {
    const [bg, fg] = SUBJ_COLOR[s.slug] || ['var(--y)', '#1E1E24'];
    const dot = SUBJ_DOT[s.slug] || s.name[0];
    if (s.pending) return `<button class="subject pending" type="button" data-pending="${esc(s.name)}"><span class="dot">${esc(dot)}</span><span class="t"><strong>${esc(s.name)}</strong><small>没买书没找到电子版也没找到资料喵，等着吧喵</small></span><img class="nya-mini" src="${NYA}" alt="" width="48" height="46"></button>`;
    const cut = new Set(s.cut || []), done = Object.keys((p || loadProgress(s.slug)).a).filter(id => !cut.has(id)).length, total = s.scored || s.quiz, pct = total ? Math.min(100, Math.round(done / total * 100)) : 0;
    const ico = SUBJ_ICON[s.slug] ? `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${SUBJ_ICON[s.slug]}</svg>` : esc(dot);
    return `<a class="subject" href="#${s.slug}"><span class="dot${SUBJ_ICON[s.slug] ? ' pic' : dot.length > 1 ? ' two' : ''}" style="background:${bg};color:${fg}">${ico}</span><span class="t"><strong>${esc(s.name)}</strong><small>考点卡 ${s.cards} 张，选择题 ${total} 道${done ? `，已刷 ${pct}%` : ''}</small><span class="bar"><i style="width:${pct}%;background:${bg}"></i></span>${examDone(s.slug) ? '' : planHTML(s, Math.max(0, total - done))}</span>${icon('right', 'style="color:var(--muted)"')}</a>`;
  }
  function renderHome() {
    document.body.dataset.subject = ''; document.body.dataset.tab = ''; document.body.dataset.focus = '';
    document.body.classList.remove('focus');
    document.title = '复习资料';
    const day = s => EXAM_DAY[s.slug] || '9999';
    const all = INDEX.subjects.slice().sort((a, b) => day(a) < day(b) ? -1 : day(a) > day(b) ? 1 : 0);
    const progs = Object.fromEntries(all.filter(s => !s.pending).map(s => [s.slug, loadProgress(s.slug)]));
    const resume = lastStudied(progs);
    const subs = all.filter(s => !examDone(s.slug)), past = all.filter(s => examDone(s.slug));
    const dueOf = list => list.filter(x => !x.pending).map(x => [x, dueIds(progs[x.slug]).length]).filter(x => x[1]);
    const pastDues = dueOf(past);
    // 今日任务（q11）：没考完的科目里，今天到期的错题、考点卡、主观题，按考试先后排
    const tasks = subs.filter(x => !x.pending).map(x => { const p = progs[x.slug]; return { x, q: dueIds(p).length, c: dueKeys(p.cdue, x.slug).length, j: dueKeys(p.sdue, x.slug).length }; }).filter(t => t.q + t.c + t.j);
    const taskN = tasks.reduce((n, t) => n + t.q + t.c + t.j, 0);
    const dueBtns = list => list.map(([x, n]) => `<button class="rh-btn" type="button" data-due="${esc(x.slug)}">${esc(x.name)} <b class="num">${n}</b></button>`).join('');
    app.innerHTML = `<div class="wrap">
      <div class="top"><a class="back" href="/">${icon('back')}课程表</a></div>
      <section class="home-hero"><span class="s1"></span><span class="s2"></span><span class="s3"></span>
        <small>${greeting()}</small><h1>复习资料</h1><p>往届题、考点卡、模拟卷都理好了，挑一科开刷！💪</p></section>
      ${resume ? `<button class="resume" type="button" id="resume"><span class="ico">${icon('play')}</span><span class="t"><small>接着刷 · 上次停在 <span class="num">${esc(resume.p.last)}</span></small><strong>${esc(resume.s.name)}</strong></span>${icon('right')}</button>` : ''}
      <div class="search gsearch">${icon('search')}<input id="gq" type="search" enterkeyhint="search" placeholder="搜所有科目的考点和题" aria-label="搜索所有科目的考点卡和题"><button class="clear" type="button" id="gqClear" aria-label="清空搜索" hidden>${icon('x')}</button></div>
      <div id="gres" aria-live="polite"></div>
      ${tasks.length ? `<div class="review-home task-home"><div class="rh-t"><span class="ico">📋</span><span><strong>今日任务 <span class="num">${taskN}</span> 项</strong><small>到期的错题、考点卡和主观题，做完一样少一样</small></span></div>
        <div class="task-list">${tasks.map(t => `<button class="task" type="button" data-task="${esc(t.x.slug)}"><i style="background:${(SUBJ_COLOR[t.x.slug] || ['var(--y)'])[0]}"></i><b>${esc(t.x.name)}</b><span>${[t.q ? `错题 <b class="num">${t.q}</b>` : '', t.c ? `卡片 <b class="num">${t.c}</b>` : '', t.j ? `背诵 <b class="num">${t.j}</b>` : ''].filter(Boolean).join(' · ')}</span>${icon('right')}</button>`).join('')}</div></div>` : ''}
      <div class="subjects">${subs.map(s => subjectHTML(s, progs[s.slug])).join('')}</div>
      ${past.length ? `<details class="past"><summary><span>🎓 已考完 <span class="num">${past.length}</span> 科</span><small>${esc(past.map(s => s.name).join('、'))}</small>${icon('chev', 'class="i chev"')}</summary>
        ${pastDues.length ? `<div class="past-due"><small>到期错题</small><div class="rh-list">${dueBtns(pastDues)}</div></div>` : ''}
        <div class="subjects">${past.map(s => subjectHTML(s, progs[s.slug])).join('')}</div></details>` : ''}
      <button class="dayend-cta" type="button" id="dayEnd"><span class="ico">🌙</span><span class="t"><strong>今日收工</strong><small>看看今天刷了多少，截图留念</small></span>${icon('right')}</button>
      ${footHTML('')}</div>`;
    bindFoot('');
    $('#dayEnd').onclick = showDayCard;
    $$('[data-due]').forEach(b => b.onclick = () => {
      const p = loadProgress(b.dataset.due); p.f = { ch: '', src: '', mode: 'due', stop: false, rand: p.f?.rand || 0 }; store.set(progressKey(b.dataset.due), p);
      location.hash = b.dataset.due + '/shuati';
    });
    // 今日任务：先错题，再卡片，再背诵；进科目页后由 runArrival 接着打开
    $$('[data-task]').forEach(b => b.onclick = () => {
      const t = tasks.find(x => x.x.slug === b.dataset.task); if (!t) return;
      const p = loadProgress(t.x.slug);
      if (t.q) { p.f = { ch: '', src: '', mode: 'due', stop: false, rand: p.f?.rand || 0 }; store.set(progressKey(t.x.slug), p); }
      else ss.set('study:go', JSON.stringify({ t: t.c ? 'deckDue' : 'subjDue' }));
      location.hash = t.x.slug + (t.q ? '/shuati' : t.c ? '/kaodian' : '/beisong');
    });
    bindGlobalSearch();
    $('#resume')?.addEventListener('click', () => { location.hash = resume.s.slug + '/shuati'; });
    // 待整理科目：每次点都出哭哭图
    $$('[data-pending]').forEach(b => b.onclick = () => {
      pendingTaps++;
      showNya();
      const msgs = ['催也没用，书还没买喵 (｡•́︿•̀｡)', '在找了在找了……🫠', '真的没有资料喵！(╯°□°)╯', '再催小克就要掉头发了 👨‍🦲', '好吧，催更收到了喵，继续找资料中 🏃💨'];
      if (pendingTaps >= 2) toast(`${b.dataset.pending}：${msgs[Math.min(pendingTaps - 2, msgs.length - 1)]}`);
      if (pendingTaps === 6) { const r = b.getBoundingClientRect(); confetti(r.left + r.width / 2, r.top, 20, 260); }
    });
    bindHomeHero();
  }

  /* 跨科目搜索（q11）：第一次搜才把各科资料都下载下来（约 2 MB，离线包里有就不用下），搜考点卡和选择题。
     点结果跳到那一科，进页面后由 runArrival 打开对应的卡或题。 */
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
      if (!subs.every(x => cache[`/study-data/${x.slug}.json`])) res.innerHTML = '<p class="found">正在加载各科资料… 📚</p>';
      let datas;
      try { datas = await Promise.all(subs.map(x => getJSON(`/study-data/${x.slug}.json`))); }
      catch (_) { if (my === tok) res.innerHTML = '<p class="found">没连上网，搜不了全部科目 (；′⌒｀)</p>'; return; }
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
        return `<section class="gr"><h3><i style="background:${color}"></i>${esc(x.name)}<small>考点卡 ${cards.length} · 题 ${qs.length}</small></h3>
          ${cards.slice(0, 5).map(r => `<button class="gr-item" type="button" data-gs="${esc(x.slug)}" ${r.k.no ? `data-card="${esc(r.k.no)}"` : `data-chap="${esc(r.c.id)}"`}><span class="k">卡${r.k.no ? ' ' + esc(r.k.no) : ''}</span><span class="tx"><b>${esc(r.k.title)}</b>${snippet(r.t.slice(r.k.title.length + 1), q)}</span></button>`).join('')}
          ${qs.slice(0, 5).map(r => `<button class="gr-item" type="button" data-gs="${esc(x.slug)}" data-q="${esc(r.x.id)}"><span class="k q">题</span><span class="tx">${snippet(r.t, q)}</span></button>`).join('')}
          ${cards.length > 5 || qs.length > 5 ? `<button class="gr-more" type="button" data-gs="${esc(x.slug)}" data-more="1">还有 ${Math.max(0, cards.length - 5) + Math.max(0, qs.length - 5)} 条，进${esc(x.name)}里搜 →</button>` : ''}</section>`;
      }).join('');
      res.innerHTML = total ? `<p class="found">找到 ${total} 条 ✨</p>${groups}` : `<div class="empty sm">${ART.search}<b class="h">哪科都没搜到</b>换个说法试试，比如只搜关键的两三个字。</div>`;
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

  /* 首页色块：点一下方块转圈；1.5 秒内接着连点，5 下几何块乱弹并讲个冷笑话，15 下几何块全掉下去，2 秒后飞回来（r15） */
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
        toast('你把首页拆了 (ﾟДﾟ;)', { ms: 2600 });
        const fall = calm ? null : shapes.map((el, i) => el.animate([{ transform: base[i] }, { transform: `translateY(-14px) rotate(-20deg) ${base[i] === 'none' ? '' : base[i]}`, offset: .2 }, { transform: `translateY(${innerHeight}px) rotate(${200 + i * 60}deg)`, opacity: 0 }], { duration: 1300, delay: i * 120, easing: 'cubic-bezier(.5,0,.9,.4)', fill: 'forwards' }));
        if (calm) shapes.forEach(el => el.style.visibility = 'hidden');
        setTimeout(() => {
          if (calm) shapes.forEach(el => el.style.visibility = '');
          else shapes.forEach((el, i) => { fall[i].cancel(); el.animate([{ transform: `translateY(-260px) rotate(-90deg)`, opacity: 0 }, { transform: base[i], opacity: 1 }], { duration: 900, delay: i * 90, easing: 'cubic-bezier(.3,1.5,.5,1)', fill: 'backwards' }); });
          toast('……它们自己飞回来了 🛠️', { y: true });
          broken = false;
        }, (calm ? 0 : 1300) + 2000);
      }
    };
  }

  /* 待整理科目的哭哭图：点图会抖一下、掉眼泪 */
  function showNya() {
    if (sheet.classList.contains('on')) return;
    openSheet(`<h2 id="sheetTitle">还在整理中 😭</h2>
      <button class="nya" type="button" id="nya" aria-label="哭哭图，点一下"><img src="${NYA}" alt="哭着的粉发小女孩" width="480" height="464"></button>
      <p class="nya-say">没买书没找到电子版也没找到资料喵，等着吧喵</p>
      <div class="acts"><button class="btn btn-ghost" type="button" data-close data-focus>好吧，等着 🫡</button></div>`);
    let n = 0;
    $('#nya').onclick = () => {
      n++;
      const img = $('#nya img');
      if (!calm) { img.classList.remove('sob'); void img.offsetWidth; img.classList.add('sob'); }
      const r = img.getBoundingClientRect();
      confetti(r.left + r.width / 2, r.top + r.height * .55, 14, 200, ['#74C0FC', '#A5D8FF', '#4DABF7', '#D0EBFF']);
      if (n === 5) toast('别戳了喵，眼泪要流干了 💧');
      if (n === 12) toast('……(｡ŏ_ŏ) 小克去找资料了，真的。');
    };
  }

  /* ═════════════ 科目页 ═════════════ */
  let S = null; // 当前科目状态
  let visit = 0; // 每换一次页面加 1；答题后的延时提示核对它，页面已经换了就不再弹（r16）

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
    // 不计分的题和选做常考册题不算进总数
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
    $('#streakT').innerHTML = s.streak ? `连对 <span class="num">${s.streak}</span> 题` : (s.done ? '从这题开始连对 💪' : '答对一题点亮连对 🔥');
    $('#meter').style.width = pct + '%';
    $('#pct').textContent = pct;
    $('#doneN').textContent = s.done;
    $('#tDone').textContent = s.done;
    $('#tRate').innerHTML = s.rate == null ? '—' : `${s.rate}<em>%</em>`;
    $('#tWrong').textContent = s.wrong;
    $('#wrongN').textContent = $('#miniWrongN').textContent = s.wrong;
    paintFire(s.streak);
    $('#ringFg').style.strokeDasharray = `${RING * (s.rate || 0) / 100} ${RING}`; $('#ringFg').style.opacity = s.rate ? 1 : 0; // 0% 时圆头会画出一个点
    paintFill(pct);
    S.statTok = (S.statTok || 0) + 1;
    if (pop && !calm) { const el = $('#streak'); el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); }
    return s;
  }

  /* 连对火苗（q13 ④）：贴顶那一行，连对越多越大，颜色黄→橙→红→紫；答错灭成一缕烟 */
  const fireLv = n => n <= 0 ? 0 : n < 3 ? 1 : n < 6 ? 2 : n < 10 ? 3 : 4;
  function paintFire(now) {
    const fl = $('#fire'), box = $('#fireN'); if (!fl) return;
    const prev = S.fireN; S.fireN = now;
    fl.dataset.lv = fireLv(now);
    if (prev == null || prev === now || calm || !fl.animate) { box.innerHTML = `<span>${now}</span>`; return; }
    // 数字滚动：旧的往上走，新的从下面上来
    [...box.children].slice(0, -1).forEach(x => x.remove());
    const old = box.firstElementChild, nu = document.createElement('span'); nu.textContent = now; box.append(nu);
    if (old) { old.animate([{ transform: 'none', opacity: 1 }, { transform: 'translateY(-100%)', opacity: 0 }], { duration: 220, easing: IN, fill: 'forwards' }); setTimeout(() => old.remove(), 240); }
    nu.animate([{ transform: 'translateY(100%)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: POP.d, easing: POP.e });
    const svg = fl.querySelector('svg');
    if (now > prev) svg.animate([{ transform: 'scale(1) rotate(0)' }, { transform: 'scale(1.5) rotate(-8deg)', offset: .35 }, { transform: '' }], { duration: 560, easing: OUT });
    else if (prev > 0) { // 熄灭：缩小变灰，冒一缕烟
      sfx.puff();
      svg.animate([{ transform: 'scale(1.2)' }, { transform: 'scale(.55) translateY(3px)', offset: .5 }, { transform: '' }], { duration: 600, easing: OUT });
      for (let k = 0; k < 3; k++) {
        const sm = document.createElement('i'); sm.className = 'smoke'; fl.append(sm);
        sm.animate([{ transform: 'translate(0,0) scale(.6)', opacity: .7 }, { transform: `translate(${(k - 1) * 7}px,-26px) scale(1.8)`, opacity: 0 }], { duration: 700 + k * 120, delay: 80 + k * 70, easing: OUT, fill: 'both' });
        setTimeout(() => sm.remove(), 1200);
      }
    }
  }

  /* 页头水位：刷得越多水越高，涨的时候水面晃一下；过 1/4、一半、3/4、刷完冒个泡（q10） */
  const RING = 2 * Math.PI * 30;
  const MILES = [[25, '刷过 1/4 了'], [50, '过半啦'], [75, '只剩 1/4'], [100, '全刷完了 🎉']];
  function paintFill(pct) {
    const fill = $('#fill'), hero = $('#hero'), prev = S.fillPct;
    S.fillPct = pct; fill.style.height = pct + '%'; fill.classList.toggle('dry', !pct);
    if (prev == null || pct <= prev || calm) return;
    hero.classList.remove('slosh'); void hero.offsetWidth; hero.classList.add('slosh');
    const hit = MILES.filter(m => prev < m[0] && pct >= m[0]).pop();
    if (hit) { const b = document.createElement('span'); b.className = 'bubble'; b.textContent = hit[1]; hero.appendChild(b); setTimeout(() => b.remove(), 1900); }
  }
  // 刚进科目页：数字从 0 滚上去，圆环和水位一起涨（只在进页面时播一次）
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
    if (!reload || !S || S.slug !== slug) app.innerHTML = skelHTML('subject', `正在翻开${meta.name}… 📖`);
    let d;
    try { d = await getJSON(`/study-data/${slug}.json`); }
    catch (_) {
      app.innerHTML = `<div class="wrap"><div class="top"><a class="back" href="#">${icon('back')}全部科目</a></div>
        <div class="empty"><big>📡</big>没连上网 (；′⌒｀) ${esc(meta.name)}的资料没加载出来。<br>${prefs.offline === 'yes' ? '离线包里也没找到这科，联网后再打开一次就好。' : '下次可以先下载离线包，没网也能刷。'}<br><br><button class="btn btn-b" type="button" id="retry">再试一次</button></div></div>`;
      $('#retry').onclick = () => renderSubject(slug, false, tab);
      return;
    }
    flushSave();
    d.chapters.sort((a, b) => !!b.appendix - !!a.appendix); // 速记表（附录）放在考点卡最上面
    const idx = d._idx ||= buildIdx(d);
    S = { slug, d, idx, p: loadProgress(slug), pos: {}, list: [], cur: 0, search: '', star: 0, cardView: '', deck: null, open: new Set(), qMap: idx.qMap };
    S.p.tab = -1; // 打开一科先在概览（q40）；要去的栏目由网址决定，最后 setTab
    document.body.classList.remove('focus'); document.body.dataset.focus = '';
    if (!S.p.f) S.p.f = { ch: '', src: '', mode: '', stop: false };
    // 心理学 2026-11-03 老师划重点后，刷题默认只刷重点相关的题（只设一次，点掉后不再自动打开）
    if (slug === 'yixuexinli' && !S.p.zd1) { S.p.f.zd = true; S.p.zd1 = 1; store.set(progressKey(slug), S.p); }
    const [fixed, dirty] = regrade(S.p, S.qMap, S.d.merged);
    if (dirty) save();
    // 第一次进心理学弹「背诵分三档」（q25，2026-11-05，只弹一次，记 prefs.tier1）
    if (slug === 'yixuexinli' && !prefs.tier1) setTimeout(() => {
      if (S?.slug !== 'yixuexinli' || anyLayer()) return;
      prefs.tier1 = 1; savePrefs();
      openSheet(`<h2 id="sheetTitle">背诵分成三档啦 📌</h2>
        <p>56 道全背太多了，按老师划重点的说法、一院课本版标的「大题/选择」和往届真题分了档：</p>
        <div class="fine"><ol>
          <li><span class="tier t-A">A 必背</span> 17 道：大题主要从这里出，<b>全文背熟</b></li>
          <li><span class="tier t-B">B 背条目</span> 24 道：只背每条的<b>名称</b>，各带一句解释</li>
          <li><span class="tier t-C">C 认得就行</span> 15 道：多半出选择，<b>不用背答案</b>，刷题时能认出来就行</li></ol></div>
        <p>建议：先把 A 背熟，再过 B 的条目，C 穿插在刷题里；考前一天只看 A。背诵栏顶上和「🎲 乱序抽题」都能按档挑。分档是推断的，不是老师说的必考～</p>
        <div class="acts"><button class="btn btn-ghost" type="button" data-close>知道啦</button><button class="btn btn-b" type="button" id="tierGo" data-focus>去背 A 档</button></div>`);
      $('#tierGo').onclick = () => { closeSheet(); S.p.sjt = 'A'; S.deck = null; setTab(3, true); scrollTo({ top: barTop(), behavior: calm ? 'auto' : 'smooth' }); };
    }, 500);
    if (fixed) { setTimeout(() => toast(`有 ${fixed} 道题更正了答案，你以前的作答已按新答案重新判过 ✏️`, { bottom: true, ms: 3200 }), 600); }
    document.body.dataset.subject = slug;
    document.title = `${d.name} · 复习资料`;
    const chars = [...d.name].map((c, i) => `<span class="ch" style="--i:${i}">${esc(c)}</span>`).join('');
    const ex = d.exam, last = S.p.examLast, hide = new Set(d.hide || []);
    // 底部标签栏（q40）：概览 + 考点 / 高频或救急 / 刷题 / 背诵；考点、刷题、背诵带今天到期的红点
    const TB = [[-1, 'home', '概览'], [0, 'cards', '考点'], ...(hide.has('hot') ? [] : [[1, 'hot', '高频']]), [2, 'quiz', '刷题'], [3, 'recite', '背诵'], ...(d.sos || hide.has('hot') ? [[4, 'sos', '救急']] : [])];
    app.innerHTML = `<div class="wrap" id="ov">
      <div class="top"><a class="back" href="#">${icon('back')}全部科目</a>
        <span class="top-r"><button class="pill-btn end-btn" type="button" id="endBtn">🌙 收工</button>
        <button class="pill-btn wrong-btn" type="button" id="wrongBtn">${icon('book', 'style="width:16px;height:16px"')}错题本 <span class="num" id="wrongN">0</span></button></span></div>
      <div class="subj-head"><section class="hero" id="hero">
        <span class="blob1"></span><span class="blob2"></span><span class="fill" id="fill"></span><span class="blob3" id="blob3"></span>
        <div class="term">110 期期末复习</div>
        <h1 id="title" aria-label="${esc(d.name)}">${chars}</h1>
        <button class="streak" type="button" id="streak"><span class="flame"></span><span id="streakT"></span></button>
        <div class="meter"><i id="meter"></i></div>
        <div class="meter-cap"><span>已刷 <span class="num" id="pct">0</span>%</span><span class="num"><span id="doneN">0</span> / ${idx.scoredIds.size}</span></div>
      </section>
      <div class="subj-side"><div class="tiles">
        <div class="tile t-b"><small>已做</small><strong class="num" id="tDone">0</strong></div>
        <div class="tile t-m"><small>正确率</small><div class="ring"><svg viewBox="0 0 70 70" aria-hidden="true"><circle class="rbg" cx="35" cy="35" r="30"/><circle class="rfg" id="ringFg" cx="35" cy="35" r="30"/></svg><strong class="num" id="tRate">—</strong></div></div>
        <button class="tile t-c" type="button" id="wrongTile"><small>错题 ›</small><strong class="num" id="tWrong">0</strong></button>
      </div>
      ${hide.has('exam') ? '' : `<button class="cta" type="button" id="openExam">
        <span class="ico">${icon('play')}</span>
        <div><strong>自主期末测试</strong><small>${esc(examSummary(ex))}${last ? `，上次单选 ${last.score}/${last.total}` : ''}</small></div>
        ${ex.minutes ? `<span class="time">${ex.minutes}<small> 分钟</small></span>` : ''}
      </button>`}${d.ya ? `<button class="cta ya-cta" type="button" id="openYa"><span class="ico">🎯</span><div><strong>押题包</strong><small>简答 ${d.ya.n.sjd} 道 · 名解 ${d.ya.n.mj} 个 · 填空 ${d.ya.n.fill} 句</small></div>${icon('right')}</button>` : ''}${d.hzDoc ? `<button class="cta hz-cta" type="button" id="openHz"><span class="ico">🎙️</span><div><strong>考法说明</strong><small>题型分值 · 不考什么 · 总论、传出、中枢重点</small></div>${icon('right')}</button>` : ''}</div></div>
      <section class="today" id="today" aria-label="今天先做这些"></section>
      ${footHTML(slug)}</div>
    <div id="tabv" hidden>
      <header class="vh" id="vh"><div class="wrap vh-in">
        <button class="vh-x" type="button" id="fxBtn" aria-label="退出，回到列表">${icon('x')}</button>
        <span class="vh-t"><small><i></i>${esc(d.name)}</small><b id="vhT"></b></span>
        <span class="vh-l"><b id="vhL"></b><small id="redoNote"></small></span>
        <span class="sp"></span>
        <span class="fire" id="fire" data-lv="0" title="连对" aria-hidden="true"><svg viewBox="0 0 24 24"><path class="fo" d="M12 1.8c1.1 3.6 5.9 5.8 5.9 11.4a5.9 5.9 0 0 1-11.8 0c0-2.8 1.4-4.6 2.8-6 .2 1.9 1.2 3.2 2.6 3.8C11.2 8.6 10.6 5 12 1.8z"/><path class="fi" d="M12 11.2c.5 1.7 2.6 2.7 2.6 5a2.6 2.6 0 0 1-5.2 0c0-1.3.6-2.2 1.3-2.8.1.9.5 1.4 1.1 1.7-.2-1.3-.3-2.6.2-3.9z"/></svg><span class="n num" id="fireN"><span>0</span></span></span>
        <button class="pill-btn wrong-btn" type="button" id="miniWrong">${icon('book', 'style="width:16px;height:16px"')}错题本 <span class="num" id="miniWrongN">0</span></button>
      </div></header>
      <main class="wrap"><div id="panel" role="region" aria-labelledby="vhT"></div></main>
    </div>
    <nav class="tabbar" id="tabbar" aria-label="栏目"><div class="tb-in">${TB.map(([i, ic, t]) => `<button type="button" data-go="${i}"${i === 4 ? ' class="sos"' : ''}><span class="ic">${icon(ic)}${[0, 2, 3].includes(i) ? '<span class="bdg num" hidden></span>' : ''}</span>${t}</button>`).join('')}</div></nav>`;
    const s0 = paintStats(false);
    if (!reload) introStats(s0);
    bindFoot(slug);
    bindHeroEggs();
    $('#tabbar').onclick = e => {
      const b = e.target.closest('[data-go]'); if (!b) return;
      const i = +b.dataset.go;
      if (i === S.p.tab) { scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' }); return; } // 再点一下当前这格：回到这一栏最上面
      setTab(i, true);
    };
    $('#fxBtn').onclick = () => leaveFocus(false);
    $('#today').onclick = e => {
      const b = e.target.closest('[data-td]'); if (!b) return;
      if (b.dataset.td === 'c') { S.deck = null; setTab(0, true); startDeck('due'); }
      else if (b.dataset.td === 's') { S.deck = null; S.subjDue = true; setTab(3, true); }
      else startDue();
    };
    // 错题本：切到刷题栏的错题本，闪一下再弹个提示，免得以为没点上（r15）
    $('#wrongBtn').onclick = $('#wrongTile').onclick = $('#miniWrong').onclick = () => {
      const n = stats().wrong;
      if (!n) { toast('错题本空空的，目前为止全对，太强了！🏆', { y: true }); return; }
      S.round = null; S.p.f = { ch: '', src: '', mode: 'wrong', stop: false, rand: S.p.f.rand || 0 }; setTab(2, true);
      scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' });
      flash($('#quiz'));
      toast(`打开错题本：${n} 道错题 📕 答对一道就移出去一道。`, { bottom: true });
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
  // 从首页搜索、今日任务进来：打开对应的卡、题、抽卡或背诵（q11）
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
    const parts = ex.parts.map(p => `${p.title.replace(/（.*$/, '')} ${p.qs.length} 题`);
    return parts.join('，');
  }

  function flash(el) { if (!el || calm) return; el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); }
  /* 换栏目（q40）：-1 概览，0 考点 1 高频 2 刷题 3 背诵 4 救急。每栏记住看到哪儿，切回来回到原处；网址跟着改（syncHistory） */
  function setTab(i, fade) {
    if (i >= 0 && !$(`#tabbar [data-go="${i}"]`)) i = -1; // 这科没有这个栏目，回到概览
    const prev = S.p.tab, panel = $('#panel');
    if (prev !== i) S.pos[prev] = scrollY;
    // 救急栏不用「来 10 题」：进救急先把刷题栏进行中的那一轮收起来，回刷题再接上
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
  // 底部标签栏的红点：今天到期的考点卡、错题、背诵
  const sjDue = () => dueKeys(S.p.sdue).filter(id => S.idx.subjIdSet.has(id));
  function paintBadges() {
    const bar = $('#tabbar'); if (!bar || !S) return;
    [[0, cardDue().length], [2, dueIds(S.p, S.qMap).length], [3, sjDue().length]].forEach(([i, n]) => {
      const el = $(`[data-go="${i}"] .bdg`, bar); if (!el) return;
      el.textContent = n > 99 ? '99+' : n; el.hidden = !n;
    });
  }
  // 概览「今天先做这些」（q40）：到期的考点卡、背诵、错题，点一下直接开始
  function paintToday() {
    const box = $('#today'); if (!box) return;
    const nC = cardDue().length, nS = sjDue().length, nQ = dueIds(S.p, S.qMap).length, s = stats();
    const row = (k, cls, ico, b, sm) => `<button class="td-row" type="button" data-td="${k}"><span class="td-i ${cls}">${icon(ico)}</span><span class="t"><b>${b}</b><small>${sm}</small></span>${icon('right', 'class="i go"')}</button>`;
    const rows = [nC && row('c', 'td-b', 'cards', `<span class="num">${nC}</span> 张考点卡该复习`, '按遗忘曲线排到今天的，抽卡过一遍'),
      nS && row('s', 'td-p', 'recite', `<span class="num">${nS}</span> 道背诵到期`, '背会过的，今天再背一遍'),
      nQ && row('q', 'td-c', 'book', `<span class="num">${nQ}</span> 道错题该复习`, '以前做错的，隔几天再考一次')].filter(Boolean);
    const plan = examDone(S.slug) ? '' : planHTML(S, Math.max(0, s.total - s.done));
    box.innerHTML = `${plan ? `<p class="td-plan">${plan}</p>` : ''}<h2 class="td-h">今天先做这些</h2>
      ${rows.length ? `<div class="td-list">${rows.join('')}</div>` : '<p class="td-none">今天没有到期要复习的 ✓ 去刷几道新题吧。</p>'}`;
  }

  /* ───── 做题、抽卡全屏（q40）：来 10 题、再做一遍、救急 60 题、抽卡、乱序抽题时，底栏和栏目标题收起，
     顶上换成 × 和这一轮是什么，「上一题 / 下一题」贴在底部。状态一变就由各栏目的 render 叫 syncFocus 对一遍 ───── */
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
    if (L && m) L.textContent = m === 'round' ? `⚡ 来 ${S.round.ids.length} 题` : m === 'redo' ? '🔁 再做一遍' : m === 'deck' ? (S.deck.kind === 'subj' ? '🎲 乱序抽题' : '🎲 抽卡复习') : `🚑 大杂烩 ${S.d.sos.n} 题`;
    const rn = $('#redoNote'); if (rn && m !== 'redo') rn.textContent = '';
    if (m !== was) { syncHistory(); if (m && !was) scrollTo(0, 0); }
  }
  // 退出全屏：× 和 Esc 直接退；按返回时这一轮还没做完先问一句（ask）。来 10 题中途退出的留着，回刷题能接着做
  function leaveFocus(ask) {
    const m = focusMode(), panel = $('#panel'); if (!m) return;
    hideVerdict();
    if (m === 'round') {
      const R = S.round, done = R.ids.filter(id => R.res[id] != null).length, left = R.ids.length - done;
      if (!R.done && done && left) {
        if (ask) {
          openSheet(`<h2 id="sheetTitle">这一轮还没做完</h2><p>还剩 <b class="num">${left}</b> 题。先退出的话，回刷题能接着做。</p>
            <div class="acts"><button class="btn btn-b" type="button" data-close data-focus>接着做</button><button class="btn btn-ghost" type="button" id="fqLeave">先退出</button></div>`, syncHistory);
          $('#fqLeave').onclick = () => { closeSheet(); leaveFocus(false); };
          return;
        }
        S.roundHold = R;
        toast(`这一轮还剩 ${left} 题，先放着 👌 回刷题点「接着做」`, { bottom: true, ms: 2600 });
      }
      S.round = null; panel.className = 'quiz-panel'; renderQuiz(panel);
    } else if (m === 'redo') {
      const fin = S.round.done; S.round = null;
      if (fin) S.p.redo = undefined; else toast('进度存好了，下次点“再做一遍”接着做 👌', { bottom: true, ms: 2600 });
      save(); panel.className = 'quiz-panel'; renderQuiz(panel);
    } else if (m === 'deck') { S.deck = null; if (S.p.tab === 2) { panel.className = 'quiz-panel'; renderQuiz(panel); } else (S.p.tab === 0 ? renderCards : S.p.tab === 4 ? renderSos : renderSubj)(panel); }
    else { S.dzGo = false; renderSos(panel); }
    scrollTo(0, S.focusY || 0);
  }

  /* ───── 页头彩蛋 ───── */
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
        toast(pal ? `解锁隐藏配色 ${pal}/${PAL.length - 1} 🎨` : '换回本来的颜色啦');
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
      if (bt === 4) toast('别戳了，它有点晕…… @_@');
      if (bt >= 7) { bt = -999; const b = $('#blob3'); if (calm) b.hidden = true; else b.classList.add('fall'); setTimeout(() => toast('它掉下去了……(ﾟДﾟ;) 刷新一下会回来。'), 700); }
    });
    $('#streak').onclick = () => {
      const s = stats();
      toast(S.p.best ? `你的最高纪录：连对 ${S.p.best} 题 🔥${s.streak >= S.p.best && s.streak ? ' 现在就在纪录上！' : ''}` : '还没开始连对，去刷题区试试！(・ω・)ノ');
    };
  }

  /* ═════════════ 考点速览 ═════════════ */
  /* 考点卡收藏 / 记住了 / 乱序抽卡（r16）
     卡片键 = “章号:卡号”（没有卡号的用序号），存在 S.p.fav、S.p.mem。
     “记住了”的卡在列表里默认收起，点“已记住的”能找回；搜索时照样能搜到。 */
  const cardKey = (c, k, ki) => `${c.id}:${k.no || ki}`;
  const favSet = () => new Set(S.p.fav), memSet = () => new Set(S.p.mem);
  const allCards = () => S.idx.allCards;
  const deckShellHTML = (backText, D, body) => `<div class="deck">
    <div class="deck-top"><button class="btn btn-ghost sm" type="button" id="deckExit">${icon('back', 'style="width:16px;height:16px"')}${backText}</button>
      <span class="deck-pos"><span class="num">${Math.min(D.i + 1, D.keys.length)} / ${D.keys.length}</span><small>${esc(D.label)}</small></span></div>
    <div class="qprog"><i style="width:${Math.min(D.i, D.keys.length) / D.keys.length * 100}%"></i></div>
    ${body}</div>`;
  const rateBtnsHTML = () => '<div class="rate" role="group" aria-label="给自己打分"><button class="r0" type="button" data-rate="0"><span>😵</span><b>没想起来</b></button><button class="r1" type="button" data-rate="1"><span>🤔</span><b>有点模糊</b></button><button class="r2" type="button" data-rate="2"><span>✅</span><b>记住了</b></button></div>';
  const deckNavHTML = (D, unit, skipText) => D.open
    ? `${rateBtnsHTML()}<div class="qnav"><button class="btn btn-ghost" type="button" id="deckPrev" ${D.i ? '' : 'disabled'}>上一${unit}</button><span class="kbd-hint">键盘：1 / 2 / 3 打分</span></div>`
    : `<div class="qnav"><button class="btn btn-ghost" type="button" id="deckPrev" ${D.i ? '' : 'disabled'}>上一${unit}</button><button class="btn btn-b" type="button" id="deckNext">${skipText}</button></div>`;
  const starsHTML = n => n ? `<span class="stars" aria-label="${n} 星">${'★'.repeat(n)}<i aria-hidden="true">${'★'.repeat(3 - n)}</i></span>` : '';
  function refsHTML(k) {
    if (!k.refs.length) return '';
    return `<div class="refs"><span>对应题</span>${k.refs.map(id => {
      const q = S.qMap[id]; if (!q) return '';
      const a = S.p.a[id]; const cls = q.st === 'stop' ? ' off' : a ? (a[1] ? ' done' : ' miss') : '';
      return `<button class="ref num${cls}" type="button" data-q="${esc(id)}" title="${q.st === 'stop' ? '这题不计分' : '去做这道题'}">${esc(id)}</button>`;
    }).join('')}</div>`;
  }
  // q22：卡片底下除了收藏，还有三级打分和记忆状态（抽卡里的卡有大的打分按钮，只留收藏）
  function cardActsHTML(key, inDeck) {
    const fav = S.p.fav.includes(key), k = `data-cardact="rate" data-key="${esc(key)}"`;
    return `<div class="card-acts">
      <button class="cact${fav ? ' on' : ''}" type="button" data-cardact="fav" data-key="${esc(key)}" aria-pressed="${fav}">${fav ? '⭐ 已收藏' : '☆ 收藏'}</button>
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
    toast(on ? (S.deck ? '收藏了 ⭐' : '收藏了 ⭐ 点“只看收藏”能把它们挑出来。') : '取消收藏了', { bottom: true, ms: S.deck ? 1800 : 2400 });
  }
  // 列表里直接打分（q22）：记住了的卡收起来，按遗忘曲线排；模糊、没想起来的明天再复习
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
    toast(k === 2 ? (nd ? `记住了 ✓ 先收起来，${againText(nd, '再复习一次')}` : '五轮都过了，这张记牢了 🎓') : `${againText(nd, '再复习这张 📅')}`, { bottom: true, ms: 3600, action: ['撤销', undo] });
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
      ${d.hzDoc ? `<details class="hint hz-doc" id="hzDoc"><summary><b>🎙️ 考法说明（110 期口径）</b></summary><div class="md">${d.hzDoc.html}</div></details>` : ''}
      <details class="hint"><summary><b>考点卡怎么看？</b></summary><div class="md">${d.intro || ''}${HOW_CARD}</div></details>
      ${nCardDue ? `<button class="review-cta" type="button" id="cardDueGo"><span class="ico">📅</span><span class="t"><strong>今天该复习 <span class="num">${nCardDue}</span> 张卡</strong><small>按遗忘曲线排的：记住的卡隔 1、2、4、7、15 天各抽一次，模糊的明天重来</small></span>${icon('right')}</button>` : ''}
      <button class="deck-cta" type="button" id="deckBtn"><span class="ico">🎲</span><span class="t"><strong>乱序抽卡</strong><small>一张一张抽，先回想再翻开，抽哪些可以挑</small></span>${icon('right')}</button>
      <div class="search">${icon('search')}<input id="q" type="search" enterkeyhint="search" placeholder="搜考点，比如“24 小时”" value="${esc(S.search)}" aria-label="搜索考点"><button class="clear" type="button" id="qClear" aria-label="清空搜索" ${S.search ? '' : 'hidden'}>${icon('x')}</button></div>
      <div class="filters wrapf" id="starF">
        ${[[0, '全部'], [3, '★★★ 必背'], [2, '★★ 应会'], [1, '★ 有空再看']].map(([n, t]) => `<button class="chip" type="button" data-s="${n}" aria-pressed="${S.star === n}">${t} <span class="n num">${starCount(n)}</span></button>`).join('')}
      </div>
      <div class="filters wrapf" id="viewF">
        <button class="chip" type="button" data-view="fav" aria-pressed="${S.cardView === 'fav'}">⭐ 只看收藏 <span class="n num" id="nFav">${S.p.fav.length}</span></button>
        <button class="chip" type="button" data-view="mem" aria-pressed="${S.cardView === 'mem'}">✓ 已记住的 <span class="n num" id="nMem">${S.p.mem.length}</span></button>
        <button class="chip" type="button" id="clozeBtn" aria-pressed="${!!prefs.cloze}">🙈 挖空</button>
      </div>
      <p class="found" id="found" hidden></p>
      <button class="btn btn-ghost sm expand-all" type="button" id="expandAll">全部展开</button>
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
      toast(prefs.cloze ? '挖空了 🙈 加粗的关键词变成灰条，先想再点开；点卡片标题一次全显示。' : '关掉挖空了，关键词都露出来了', { bottom: true, ms: 3600 });
    };
    $('#expandAll').onclick = () => {
      const all = $$('.chapter', panel).filter(c => !c.hidden), opening = all.some(c => !c.classList.contains('open'));
      all.forEach(c => setChapter(c, opening)); $('#expandAll').textContent = opening ? '全部收起' : '全部展开';
    };
    let tm;
    const q = $('#q');
    // 拼音还没选字时（isComposing）不搜，免得拿“zhong”这种半截字母去筛；选完字由 compositionend 补一次
    const runSearch = () => { clearTimeout(tm); tm = setTimeout(() => { S.search = q.value.trim(); $('#qClear').hidden = !S.search; applyCardFilter(); searchEgg(S.search); }, 180); };
    q.addEventListener('input', e => { if (!e.isComposing) runSearch(); });
    q.addEventListener('compositionend', runSearch);
    $('#qClear').onclick = () => { q.value = ''; S.search = ''; $('#qClear').hidden = true; applyCardFilter(); q.focus(); };
    // 用 onclick 覆盖，不用 addEventListener：#panel 换栏目时不重建，叠加的处理会让点击生效好几次（r16）
    panel.onclick = e => {
      if (clozeTap(e)) return;
      const r = e.target.closest('.ref[data-q]'); if (r) { goQuiz(r.dataset.q); return; }
      const b = e.target.closest('[data-cardact]'); if (b) cardAct(b);
    };
    tblFadeAll(panel);
    applyCardFilter();
  }
  // 挖空模式：点灰条露出这个词；点卡片标题，整张卡的词一次全露出来
  function clozeTap(e) {
    if (!prefs.cloze) return false;
    const b = e.target.closest('.card .md b'); if (b) { b.classList.toggle('shown'); return true; }
    const h = e.target.closest('.card h3'); if (h) { const all = $$('.md b', h.closest('.card')), on = all.some(x => !x.classList.contains('shown')); all.forEach(x => x.classList.toggle('shown', on)); return true; }
    return false;
  }
  // 冲刺期（q24）：离考试 3 天以内，抽卡默认只抽该复习的和打过模糊/没想起来的，不推新卡
  const crunch = () => { const n = examLeft(S.slug); return n != null && n <= 3; };
  const crunchHint = () => { const n = examLeft(S.slug); return `<p class="tip">⚡ ${n ? `还有 ${n} 天考` : '今天考试'}，冲刺期先抽「该复习 + 不熟的」，新内容少碰。</p>`; };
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
      <button class="ch-head" type="button" aria-expanded="${open}"><span class="ch-no num">${c.appendix ? '速' : esc(c.id)}</span><span class="ch-t"><strong>${esc(c.title)}</strong><small>${starsHTML(c.stars)}${c.stars ? '　' : ''}${c.cards.length ? `${c.cards.length} 张卡` : '速记表'}</small></span>${c.appendix ? '' : chRing(c.id)}${icon('chev', 'class="i chev"')}</button>
      <div class="ch-body"${open ? '' : ' data-lazy="1"'}>${open ? chapterCardsHTML(c) : ''}</div></article>`;
  }
  // 章头小圆环（q11）：这章的题做了几成，颜色按正确率（红 60 以下、黄 60–79、绿 80 以上）
  const CH_R = 2 * Math.PI * 12;
  function chRing(id) {
    const x = (S.chStats || {})[id]; if (!x || !x.total) return '';
    const pct = Math.round(x.done / x.total * 100);
    return `<span class="ch-ring ${rateCls(x.rate)}" title="这章的题做了 ${x.done} / ${x.total}${x.rate == null ? '' : `，对了 ${x.rate}%`}" aria-label="这章的题做了 ${pct}%"><svg viewBox="0 0 30 30" aria-hidden="true"><circle class="rbg" cx="15" cy="15" r="12"/><circle class="rfg" cx="15" cy="15" r="12" style="stroke-dasharray:${CH_R * pct / 100} ${CH_R}${pct ? '' : ';opacity:0'}"/></svg><b class="num">${pct}</b></span>`;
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
    const msg = view === 'fav' ? `收藏的卡 ${found} 张 ⭐` : view === 'mem' ? `已记住的卡 ${found} 张，打“模糊”能放回去` : `找到 ${found} 张卡 ✨`;
    f.hidden = !(filtering && found) && !hiddenMem;
    f.textContent = (filtering && found ? msg : '') + (hiddenMem && !view ? `${filtering && found ? '；' : ''}记住了的 ${hiddenMem} 张先收起来了，点“已记住的”能找回` : '');
    const empty = $('#noCard');
    empty.hidden = !filtering || found > 0;
    empty.innerHTML = view === 'fav' ? `${ART.star}<b class="h">还没有收藏的卡</b>看到想多看几遍的卡，点卡片底下的“收藏”。` : view === 'mem' ? `${ART.deck}<b class="h">还没有标“记住了”的卡</b>抽卡时翻开打“记住了”，或者点卡片底下的“✅ 记住了”。` : `${ART.search}<b class="h">没搜到 (・_・;)</b>换个说法试试，比如只搜关键词。`;
  }

  /* ───── 乱序抽卡 ─────
     q11：翻开后自己打分——没想起来（这一轮最后再抽一次，明天再抽）、有点模糊（明天再抽）、记住了（复习中的卡进下一轮，否则收进“已记住”）。
     q21：新记住的卡也排进复习，按 CGAPS 隔 1、2、4、7、15 天再抽；复习时模糊或没想起来就从明天重新排。
     抽哪些可以挑：按上面的筛选、今天该复习的、错题对应的、某一章。去做对应题再回来，这一轮接着抽。 */
  function deckPool() {
    const fav = favSet(), mem = memSet();
    return allCards().filter(x => (!S.star || x.k.stars === S.star) && (S.cardView === 'fav' ? fav.has(x.key) : S.cardView === 'mem' ? mem.has(x.key) : !mem.has(x.key)));
  }
  const filterScope = () => [S.star ? '★'.repeat(S.star) : '', S.cardView === 'fav' ? '只抽收藏' : S.cardView === 'mem' ? '只抽已记住' : '跳过已记住'].filter(Boolean).join(' · ');
  function wrongCards() { const w = new Set(S.p.wrong); return allCards().filter(x => x.k.refs.some(id => w.has(id))); }
  function openDeckPick() {
    const nAll = deckPool().length, nDue = cardDue().length, nW = wrongCards().length, cr = crunch(), nWeak = cr ? weakKeys(S.p.cdue, S.p.mem).filter(k => S.idx.cardKeySet.has(k)).length : 0;
    const chs = S.d.chapters.filter(c => !c.appendix && c.cards.length);
    openSheet(`<h2 id="sheetTitle">抽哪些卡？🎲</h2><p>抽到的卡先回想，再翻开给自己打分：记住的按遗忘曲线隔几天再抽，没想起来的明天再抽。</p>${cr ? crunchHint() : ''}
      <div class="pick-list">
        ${nWeak ? `<button class="pick" type="button" data-dk="weak" data-focus><b>⚡ 该复习的 + 不熟的</b><small>${nWeak} 张</small></button>` : ''}
        <button class="pick" type="button" data-dk="all" ${nWeak ? '' : 'data-focus'} ${nAll ? '' : 'disabled'}><b>按上面的筛选抽</b><small>${esc(filterScope())}，${nAll} 张</small></button>
        ${nDue ? `<button class="pick" type="button" data-dk="due"><b>今天该复习的</b><small>${nDue} 张</small></button>` : ''}
        <button class="pick" type="button" data-dk="wrong" ${nW ? '' : 'disabled'}><b>只抽我错题对应的卡</b><small>${nW ? `${nW} 张` : '错题本空的，没有对应的卡'}</small></button>
        <div class="pick pick-ch"><b>只抽一章</b><span class="sel"><select id="dkCh" aria-label="选一章">${chs.map(c => `<option value="${esc(c.id)}">${esc(c.id)} ${esc(c.title)}（${c.cards.length}）</option>`).join('')}</select></span><button class="btn btn-y sm" type="button" data-dk="ch">抽这章</button></div>
      </div>`);
    sheet.onclick = e => { const b = e.target.closest('[data-dk]'); if (!b || b.disabled) return; const k = b.dataset.dk, ch = $('#dkCh')?.value; closeSheet(); startDeck(k, ch); };
  }
  function startDeck(mode = 'all', ch) {
    const all = allCards(), mem = memSet();
    const list = mode === 'due' ? (() => { const due = new Set(cardDue()); return all.filter(x => due.has(x.key)); })()
      : mode === 'weak' ? (() => { const w = new Set(weakKeys(S.p.cdue, S.p.mem)); return all.filter(x => w.has(x.key)); })()
      : mode === 'wrong' ? wrongCards() : mode === 'ch' ? all.filter(x => x.c.id === ch && !mem.has(x.key)) : deckPool();
    const pool = list.map(x => x.key);
    if (!pool.length) { toast(mode === 'ch' ? '这一章的卡都标了“记住了” ✓ 在“已记住的”里能找回。' : S.cardView === 'fav' && mode === 'all' ? '还没有收藏的卡，先收藏几张再来抽 ⭐' : '这个范围没有卡可以抽 (・_・;)'); return; }
    mix(pool);
    const chT = mode === 'ch' ? S.d.chapters.find(c => c.id === ch) : null;
    const label = mode === 'due' ? '今天该复习的' : mode === 'weak' ? '该复习的 + 不熟的' : mode === 'wrong' ? '错题对应的卡' : chT ? `第 ${chT.id} 章` : filterScope();
    S.deck = { kind: 'card', keys: pool, i: 0, open: false, n: [0, 0, 0], again: {}, label, mode, ch };
    renderDeck($('#panel'));
    scrollTo({ top: barTop(), behavior: calm ? 'auto' : 'smooth' });
  }
  // 换卡：往后翻时当前这张飞出去，下一张从卡堆里升上来；往前翻从左边滑回来（q11）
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
    if (D.i >= D.keys.length) body = deckEndHTML(D, '张', S.p.cdue);
    else {
      const x = map.get(D.keys[D.i]), left = D.keys.length - D.i, again = D.again[x.key];
      body = `<div class="deck-stack${left > 1 ? ' l1' : ''}${left > 2 ? ' l2' : ''}"><article class="card deck-card${D.open ? ' open' : ''}${S.p.fav.includes(x.key) ? ' fav' : ''}" data-key="${esc(x.key)}" data-s="${x.k.stars}">
        <small class="deck-ch">${esc(x.c.id)} ${esc(x.c.title)}${again ? '　<span class="again">刚才没想起来，再来一次</span>' : ''}${memTag(S.p.cdue, S.p.mem, x.key)}</small>
        <h3>${x.k.no ? `<span class="no num">${esc(x.k.no)}</span>` : ''}<span class="t">${esc(x.k.title)}</span>${starsHTML(x.k.stars)}</h3>
        ${D.open ? `<div class="md">${x.k.html}</div>${refsHTML(x.k)}` : `<button class="deck-flip" type="button" id="deckFlip">先想想这张讲了什么 🤔<b>点我翻开</b></button>`}
        ${cardActsHTML(x.key, true)}
      </article></div>${deckNavHTML(D, '张', '跳过这张')}`;
    }
    panel.innerHTML = deckShellHTML('回到列表', D, body);
    tblFadeAll(panel);
    $('#deckExit').onclick = () => { S.deck = null; renderCards(panel); };
    $('#deckAgain')?.addEventListener('click', () => D.mode === 'due' && !cardDue().length ? openDeckPick() : startDeck(D.mode, D.ch));
    $('#deckFlip')?.addEventListener('click', flipDeck);
    $('#deckPrev')?.addEventListener('click', () => deckMove(-1));
    $('#deckNext')?.addEventListener('click', () => deckMove(1));
    panel.onclick = e => {
      if (clozeTap(e)) return;
      const rt = e.target.closest('[data-rate]'); if (rt) { rateCard(+rt.dataset.rate); return; }
      // 去做对应题时这一轮抽卡留着，回“考点”栏目接着抽（q11）
      const r = e.target.closest('.ref[data-q]'); if (r) { goQuiz(r.dataset.q); toast('做完点上面的“考点”，回到刚才那张卡接着抽 🎲', { bottom: true, ms: 3200 }); return; }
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
    if (/^小克$/.test(q)) { toast('被你找到了！小克就在这儿 👋', { y: true }); confetti(innerWidth / 2, 160, 30, 360); }
    else if (/^(考试|期末)?必过$|^逢考必过$/.test(q)) { toast('必过！这句搜索已经替你许好愿了 🙏', { y: true }); }
    else if (/^喵+$/.test(q)) { $('#q')?.blur(); showNya(); }
    else if (/^摸鱼$/.test(q)) { toast('被抓到了，刷 10 题再摸 🐟', { y: true }); }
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
    card.hidden = false; card.closest('.chapter').hidden = false; // 标了“记住了”的卡也要显示出来
    whenSettled(() => { card.scrollIntoView({ block: 'start', behavior: calm ? 'auto' : 'smooth' }); flash(card); });
  }

  /* ═════════════ 高频题 ═════════════ */
  function renderHot(panel) {
    panel.innerHTML = `<p class="found">题号、卡片编号、章号都能点，直接跳过去 👆</p><div class="md" id="hotMd">${S.d.hot}</div>`;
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
  // 把高频页里的编号换成按钮：选择题号、主观题号到处都认；卡片编号只认“卡片”那一列，章号只认“章”那一列（别的数字不动）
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
        const kind = /卡/.test(h) ? 'card' : h === '章' ? 'chap' : '';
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

  /* ═════════════ 刷题 ═════════════ */
  function buildList() {
    if (S.p.tab === 4) { // 救急 60 题：按原文 1～60 的顺序，不分上下卷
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
  // 随机顺序（r15）：每道题按“题号 + 种子”算一个固定的随机数排序。筛掉一部分题后，剩下的题相对顺序不变；
  // 来回切换栏目、刷新页面顺序都不变，重新打开开关才换一种顺序
  function shuffle(arr, seed) {
    const h = id => { let x = seed >>> 0; for (const c of id) x = Math.imul(x ^ c.charCodeAt(0), 2654435761) >>> 0; x ^= x >>> 15; return Math.imul(x, 2246822519) >>> 0; };
    const k = new Map(arr.map(id => [id, h(id)]));
    return arr.sort((a, b) => k.get(a) - k.get(b));
  }
  /* 来 10 题：从当前筛选范围里抽 10 道，优先没做过的，不够再补做错的、做过的。只在这次打开期间有效，不存本机 */
  function startRound() {
    const keepRound = S.round; S.round = null; buildList(); S.round = keepRound;
    const pool = S.list.map(id => S.qMap[id]).filter(q => q.st !== 'stop');
    const wrong = new Set(S.p.wrong);
    const fresh = mix(pool.filter(q => !S.p.a[q.id])), miss = mix(pool.filter(q => S.p.a[q.id] && wrong.has(q.id))), rest = mix(pool.filter(q => S.p.a[q.id] && !wrong.has(q.id)));
    const ids = [...fresh, ...miss, ...rest].slice(0, 10).map(q => q.id);
    if (!ids.length) { toast('这个范围没有能做的题，换个筛选试试 (・_・;)'); return; }
    beginRound(ids);
  }
  function beginRound(ids, extra) {
    S.roundHold = null; // 新开一轮，中途放下的那轮不要了
    S.round = { ids, res: {}, skip: new Set(), done: false, t0: Date.now(), ...extra };
    S.list = ids.slice(); S.cur = 0; // 从第 1 道开始（buildList 会沿用当前位置）
    $('#panel').className = '';
    renderQuiz($('#panel'));
    toQuiz(true);
  }
  /* 再做一遍（q26）：当前筛选范围的题不管对错全部重做。这一遍的作答只存在 S.p.redo（中途退出能接着做），
     不写 p.a / wrong / due / miss / h / log / streak / last，所以错题本、复习安排、进度、正确率都不变。
     进行中 S.round 和 S.p.redo 是同一个对象，靠 R.redo 区分；题可能多，不用来 10 题的格子和小画 */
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
  // 接着做：题库更新后，改成不计分或删掉的题移出，旧作答按现在的标答重算对错
  function redoResume() {
    const R = S.p.redo, valid = id => S.qMap[id] && S.qMap[id].st !== 'stop';
    R.ids = R.ids.filter(valid); R.all = R.all.filter(valid);
    if (!R.ids.length) { delete S.p.redo; save(); toast('上次那一遍的题都不算分了，重新开始吧', { bottom: true }); return; }
    const a = {}, res = {};
    for (const id of R.ids) if (R.a[id]) { const ok = judge(S.qMap[id], R.a[id][0]) ? 1 : 0; a[id] = [R.a[id][0], ok]; res[id] = ok; }
    R.a = a; R.res = res;
    redoEnter();
  }
  function redoChoose() {
    const ids = redoPool();
    if (!ids.length) { toast('这个范围没有能做的题，换个筛选试试 (・_・;)'); return; }
    const f = S.p.f, ch = f.ch && S.d.chapters.find(c => c.id === f.ch), mode = { fresh: '没做过的', wrong: '错题本', hard: '顽固错题', due: '今日复习' }[f.mode];
    openSheet(`<h2 id="sheetTitle">🔁 再做一遍</h2><p><b>${ch ? esc(ch.id + ' ' + ch.title) : '全部章节'}${mode ? ' · ' + mode : ''}</b>，共 <b class="num">${ids.length}</b> 道，不管上次对错都重新做。</p>
      <p>这一遍的对错不进错题本，也不改复习安排、进度和正确率。中途退出会存档，下次接着做。</p>
      <div class="redo-opts"><button class="chip" type="button" id="redoRand" aria-pressed="${!!f.rand}">🎲 打乱题目顺序</button></div>
      <button class="btn btn-b" type="button" id="redoGoNow" style="width:100%" data-focus>开始</button>`);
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
    openSheet(`<h2 id="sheetTitle">上次的还没做完</h2><p>上次这一遍有 <b class="num">${R.ids.length}</b> 道，已经答了 <b class="num">${Object.keys(R.a).length}</b> 道。</p>
      <div class="acts redo-acts"><button class="btn btn-b" type="button" id="redoCont" data-focus>接着做</button><button class="btn btn-ghost" type="button" id="redoNew">放弃，按现在的范围重新开始</button></div>`);
    $('#redoCont').onclick = () => { closeSheet(); redoResume(); };
    $('#redoNew').onclick = () => { closeSheet(); delete S.p.redo; save(); paintRedoCta(); redoChoose(); };
  }
  function paintRedoCta() {
    const el = $('#redoSub'); if (!el) return;
    const R = S.p.redo;
    el.textContent = R ? (R.done ? '上一遍做完了，点开看成绩' : `接着做：第 ${Math.min((R.cur || 0) + 1, R.ids.length)} / ${R.ids.length} 道`) : `这个范围 ${S.list.filter(id => S.qMap[id].st !== 'stop').length} 道，不管对错都重做，错题本不变`;
  }
  function paintRedoTop() {
    const el = $('#redoNote'), R = S.round; if (!el || !R?.redo) return;
    const right = Object.values(R.res).filter(x => x === 1).length, miss = Object.values(R.res).filter(x => x === 0).length;
    el.textContent = `这一遍：对 ${right} · 错 ${miss} · 还有 ${R.ids.length - right - miss} 道 · 错题本不变`;
  }
  function redoEnd(panel) {
    const R = S.round, n = R.ids.length, right = R.ids.filter(id => R.res[id] === 1).length, missed = R.ids.filter(id => R.res[id] === 0), skipped = n - right - missed.length;
    const first = !R.shown; R.shown = true; save();
    hideVerdict();
    const msg = right === n ? '全对！这一遍完美 💯' : right >= n * .8 ? '很稳 😎 错的再看看。' : right >= n * .6 ? '还不错 🙂 把错的弄懂就行。' : '这遍当热身 🫂 错的看一眼解析再来。';
    panel.innerHTML = `<div class="round-end" id="roundEnd"><span class="re-b r1" aria-hidden="true"></span><span class="re-b r2" aria-hidden="true"></span>
      <div class="re-score"><b class="num">${right}</b><small class="num"> / ${n}</small></div>
      <h2>${msg}</h2><p>${skipped ? `跳过 ${skipped} 道。` : ''}错题本和复习安排都没变。</p>
      ${missed.length ? `<p>这一遍错的（点题号看解析）：</p><div class="refs">${missed.map(id => `<button class="ref num miss" type="button" data-q="${esc(id)}">${esc(id)}</button>`).join('')}</div>` : ''}
      <div class="acts">${missed.length ? `<button class="btn btn-b" type="button" id="redoMiss">只重做错的 ${missed.length} 道</button>` : ''}<button class="btn ${missed.length ? 'btn-ghost' : 'btn-b'}" type="button" id="redoAll">整遍重来（${R.all.length} 道）</button><button class="btn btn-ghost" type="button" id="redoExit">回到刷题</button></div></div>`;
    const again = ids => { const all = R.all; S.p.redo = { all }; redoStart(ids); };
    $('#redoMiss')?.addEventListener('click', () => again(missed.slice()));
    $('#redoAll').onclick = () => again(R.all.slice());
    $('#redoExit').onclick = () => { delete S.p.redo; S.round = null; save(); panel.className = 'quiz-panel'; renderQuiz(panel); };
    panel.onclick = e => { const r = e.target.closest('.ref[data-q]'); if (r) redoPeek(r.dataset.q); };
    if (first && right >= n * .8) { const rc = $('#roundEnd').getBoundingClientRect(); CF.burst(rc.left + rc.width / 2, rc.top + 40, 46, { speed: 760 }); sfx.party(); }
  }
  // 成绩页点错题的题号：弹层里看题、这一遍选的和解析，不离开成绩页
  function redoPeek(id) {
    const q = S.qMap[id], a = S.round?.a?.[id]; if (!q || !a) return;
    openSheet(`<h2 id="sheetTitle" class="num">${esc(id)}</h2><p class="stem">${q.stem}</p><div class="opts">${q.opts.map((o, i) => { const c = optCls(q, i, a[0]); return o ? `<button class="opt ${c}${isMulti(q) ? ' multi' : ''}" type="button" disabled><span class="ink"></span><span class="k"><b>${L5[i]}</b>${CK_SVG}</span><span class="tx">${o}</span>${optTag(q, c)}</button>` : ''; }).join('')}</div>${isMulti(q) ? `<p class="mdiff">${multiDiff(q, a[0])}</p>` : ''}${explainHTML(q, false, true)}`);
    negHL($('.stem', sheet));
    bindPeek(sheet);
    sheet.onclick = e => { if (e.target.closest('[data-card]')) closeSheet(); }; // “到考点卡里看整章”会跳走，弹层跟着关
  }
  /* 来 10 题结算（q14 ⑨）：格子一个个翻开，分数滚上去，盖个印章，最后出一张这一轮的几何小画。
     动画只在第一次显示时放；切栏目回来、动画少一点时直接显示结果。等待都用 setTimeout（页面在后台时动画帧会暂停） */
  function roundEnd(panel) {
    const R = S.round, n = R.ids.length, right = R.ids.filter(id => R.res[id] === 1).length, missed = R.ids.filter(id => R.res[id] === 0), skipped = R.ids.filter(id => R.res[id] == null).length;
    R.t1 = R.t1 || Date.now();
    const sec = Math.max(1, Math.round((R.t1 - R.t0) / 1000));
    const st = right === n ? ['完美', 'var(--ok-edge)', '全对！这一轮完美 💯'] : right >= n * .8 ? ['很稳', 'var(--b-edge)', '很稳 😎 错的几道看看考点卡。'] : right >= n * .6 ? ['不错', 'var(--y-edge)', '还不错 🙂 把错的弄懂就行。'] : ['热身', 'var(--c-edge)', '这轮当热身 🫂 错的看一眼解析再来。'];
    const res = R.ids.map(id => R.res[id] === 1 ? 1 : R.res[id] === 0 ? 0 : -1);
    const quiet = calm || R.shown; R.shown = true;
    hideVerdict();
    panel.innerHTML = `<div class="round-end" id="roundEnd"><span class="re-b r1" aria-hidden="true"></span><span class="re-b r2" aria-hidden="true"></span>
      <div class="re-cells" id="reCells" style="--n:${n > 15 ? Math.ceil(n / 2) : n}" aria-hidden="true">${res.map(() => '<i></i>').join('')}</div>
      <div class="re-score"><b class="num" id="reN">${quiet ? right : 0}</b><small class="num"> / ${n}</small><span class="stamp" id="stamp" style="--sc:${st[1]}${quiet ? ';opacity:1' : ''}">${st[0]}</span></div>
      <h2>${st[2]}</h2><p>用时 <span class="num">${sec >= 60 ? `${Math.floor(sec / 60)} 分 ` : ''}${sec % 60} 秒</span>${skipped ? `，跳过 ${skipped} 道` : ''}</p>
      ${missed.length ? `<p>这轮错的（点题号再看一遍）：</p><div class="refs">${missed.map(id => `<button class="ref num miss" type="button" data-q="${esc(id)}">${esc(id)}</button>`).join('')}</div>` : ''}
      ${n <= 12 ? '<figure class="re-art"><img id="reArt" alt="这一轮的几何小画：答对的题是实心形状，错的是虚线"><figcaption>这一轮的小画 · 手机长按、电脑右键可以保存</figcaption></figure>' : ''}
      <div class="acts"><button class="btn btn-b" type="button" id="roundAgain">再来 10 题 ⚡</button><button class="btn btn-ghost" type="button" id="roundExit">回到刷题</button></div></div>`;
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
  /* 几何小画：一道题一个形状，对的实心（软胶高光）、错的红色虚线、跳过的灰色点线；位置按日期和这轮对错固定随机 */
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
  /* 手机筛选区收成一行范围条（q14 ⑫）：平时只显示“范围 · 几道 · 开了哪些开关”，点开才是全部筛选；电脑宽屏左栏照常全显示 */
  function rangeText() {
    const f = S.p.f, ch = f.ch && S.d.chapters.find(c => c.id === f.ch);
    const mode = { fresh: '没做过的', wrong: '错题本', hard: '🧱 顽固错题', due: '📅 今日复习' }[f.mode] || '';
    const st = { ok: '有依据', q: '未核实', warn: '看条件' }[f.stt];
    return [`<b>${ch ? esc(ch.id + ' ' + ch.title) : '全部章节'}</b>`, (mode ? mode + ' ' : '') + `<span class="num">${S.list.length}</span> 道`, f.src && esc(f.src), st && '只看' + st,
      f.zd && '🎯 重点', f.hz && '🎙️ 考法重点', f.cut && '含常考册选做', f.stop && '含不计分', f.rand && '🎲 随机', prefs.auto && '⏩ 自动下一题', prefs.sfx && '🔔'].filter(Boolean).join(' · ');
  }
  function paintRange() { const t = $('#rangeT'); if (t) t.innerHTML = rangeText(); paintRedoCta(); }
  function syncRange() {
    const b = $('#rangeBtn'), body = $('#rangeBody'); if (!b) return;
    b.setAttribute('aria-expanded', !!S.rangeOpen); body.classList.toggle('open', !!S.rangeOpen);
    body.inert = !S.rangeOpen && !wide(); // 收起来时里面的开关不让 Tab 到
  }
  wideMQ.addEventListener?.('change', () => S && syncRange());
  // 来 10 题的格子（q14 ⑨）：对的绿、错的红、跳过的灰，当前这道描边
  function paintCells(pulse) {
    const R = S.round, box = $('#cells'); if (!R || !box) return;
    [...box.children].forEach((c, k) => { const id = R.ids[k], x = R.res[id]; c.className = (x === 1 ? 'r' : x === 0 ? 'w' : R.skip.has(id) ? 's' : '') + (k === S.cur ? ' cur' : ''); });
    if (pulse) anim(box.children[S.cur], [{ transform: 'scale(1.5,1.8)' }, { transform: 'none' }], {});
  }
  function renderQuiz(panel) {
    const d = S.d, f = S.p.f;
    panel.onclick = null;
    syncFocus();
    // 来 10 题、再做一遍是全屏（q40）：退出用顶上的 ×（leaveFocus），这里只放格子、题和上一题 / 下一题
    if (S.round?.redo) {
      if (S.round.done) { redoEnd(panel); return; }
      panel.innerHTML = `<div id="quiz"></div>
        <div class="qnav" id="qnav"><button class="btn btn-ghost" type="button" id="prevQ">上一题</button><button class="btn btn-b" type="button" id="nextQ">下一题</button></div>`;
      $('#prevQ').onclick = prevQuestion;
      $('#nextQ').onclick = nextQuestion;
      buildList(); paintQuestion(); return;
    }
    if (S.round) {
      if (S.round.done) { roundEnd(panel); return; }
      panel.innerHTML = `<div class="cells" id="cells" style="--n:${S.round.ids.length > 15 ? Math.ceil(S.round.ids.length / 2) : S.round.ids.length}" aria-hidden="true">${'<i></i>'.repeat(S.round.ids.length)}</div>
        <div id="quiz"></div>
        <div class="qnav" id="qnav"><button class="btn btn-ghost" type="button" id="prevQ">上一题</button><button class="btn btn-b" type="button" id="nextQ">下一题</button></div>`;
      $('#prevQ').onclick = prevQuestion;
      $('#nextQ').onclick = nextQuestion;
      buildList(); paintQuestion(); return;
    }
    const H = S.roundHold, hLeft = H ? H.ids.filter(id => H.res[id] == null).length : 0;
    const inPool = q => f.cut || !q.cut;
    const chs = d.chapters.filter(c => !c.appendix).map(c => [c.id, c.title, d.quiz.filter(q => q.ch === c.id && (f.stop || q.st !== 'stop') && inPool(q)).length]).filter(c => c[2]);
    const srcs = [...new Set(d.quiz.map(q => q.src))];
    const sts = [['ok', '只看有依据'], ['q', '只看未核实'], ['warn', '只看看条件']].map(([k, t]) => [k, t, d.quiz.filter(q => q.st === k).length]).filter(x => x[2]);
    const nDue = dueIds(S.p, S.qMap).length, nHard = hardIds().length;
    panel.innerHTML = `<div class="qside">
      ${nDue && f.mode !== 'due' ? `<button class="review-cta" type="button" id="dueGo"><span class="ico">📅</span><span class="t"><strong>今日复习 <span class="num">${nDue}</span> 道</strong><small>以前做错的题，隔 1、3、7 天各考一次</small></span>${icon('right')}</button>` : ''}
      <button class="range" type="button" id="rangeBtn" aria-expanded="${!!S.rangeOpen}" aria-controls="rangeBody"><span class="ri" aria-hidden="true">🔎</span><span class="t"><span class="sr">筛选范围：</span><span id="rangeT"></span></span>${icon('chev', 'class="i chev"')}</button>
      <div class="range-body${S.rangeOpen ? ' open' : ''}" id="rangeBody"><div><div class="fbox">
        <span class="sel"><select id="fCh" aria-label="按章节筛选"><option value="">全部章节</option>${chs.map(([id, t, n]) => `<option value="${esc(id)}"${f.ch === id ? ' selected' : ''}>${esc(id)} ${esc(t)}（${n}）</option>`).join('')}</select></span>
        <div class="seg" role="group" aria-label="做哪些题">${[['', '全部'], ['fresh', '没做过'], ['wrong', '错题本'], ['due', '今日复习', nDue, 'nDue'], ['hard', '顽固', nHard]].map(([k, t, n, nid]) => `<button type="button" data-mode="${k}" aria-pressed="${(f.mode || '') === k}">${t}${n != null ? `<span class="n num"${nid ? ` id="${nid}"` : ''}>${n || ''}</span>` : ''}</button>`).join('')}</div>
        ${(() => {
          // 少用的筛选收进「更多筛选」（q51，用户 2026-11-28 选方案 B，样图 设计稿/筛选整理样图.html）
          const g1 = (d.quiz.some(q => q.zd) ? `<button class="chip" type="button" id="fZd" aria-pressed="${!!f.zd}">🎯 老师重点</button>` : '') + (d.quiz.some(q => q.hz) ? `<button class="chip" type="button" id="fHz" aria-pressed="${!!f.hz}">🎙️ 考法重点</button>` : '');
          const g2 = (srcs.length > 1 ? `<span class="sel"><select id="fSrc" aria-label="按来源筛选"><option value="">全部来源</option>${srcs.map(s => `<option${f.src === s ? ' selected' : ''}>${esc(s)}</option>`).join('')}</select></span>` : '')
            + (sts.length > 1 ? `<span class="sel"><select id="fSt" aria-label="按可信度筛选"><option value="">全部可信度</option>${sts.map(([k, t, n]) => `<option value="${k}"${f.stt === k ? ' selected' : ''}>${t}（${n}）</option>`).join('')}</select></span>` : '');
          const g3 = (d.quiz.some(q => q.cut) ? `<button class="chip" type="button" id="fCut" aria-pressed="${!!f.cut}">＋常考册选做 <span class="n num">${d.quiz.filter(q => q.cut).length}</span></button>` : '')
            + `<button class="chip" type="button" id="fStop" aria-pressed="${!!f.stop}">不计分题</button>`;
          const grp = (t, h) => h ? `<div class="grp">${t}</div><div class="frow">${h}</div>` : '';
          return `<details class="more" id="moreF"${S.moreOpen ? ' open' : ''}><summary>更多筛选<span class="cnt num" id="moreN"></span><span class="chev">${icon('chev')}</span></summary><div class="in">
            ${grp('只看', g1)}${grp('题目来源', g2)}${grp('加上平时不出的题', g3)}</div></details>`;
        })()}
        <div class="fprefs"><span>做题时</span>
          <button class="ib" type="button" id="fRand" aria-pressed="${!!f.rand}">🎲 随机</button>
          <button class="ib" type="button" id="fAuto" aria-pressed="${!!prefs.auto}">⏩ 自动下一题</button>
          <button class="ib" type="button" data-sfx aria-pressed="${!!prefs.sfx}">🔔 音效</button>
        </div>
      </div></div></div>
      ${hLeft ? `<button class="round-cta hold-cta" type="button" id="holdGo"><span class="ico">⏯️</span><span class="t"><strong>接着做这一轮</strong><small>${H.ids.length} 题还剩 ${hLeft} 题，做完看成绩</small></span>${icon('right')}</button>` : ''}
      <button class="round-cta" type="button" id="roundGo"><span class="ico">⚡</span><span class="t"><strong>${hLeft ? '重新来 10 题' : '来 10 题'}</strong><small>从上面这个范围抽 10 道，先抽没做过的</small></span>${icon('right')}</button>
      <button class="round-cta redo-cta" type="button" id="redoGo"><span class="ico">🔁</span><span class="t"><strong>再做一遍</strong><small id="redoSub"></small></span>${icon('right')}</button>
      <div class="side-btns"><button class="btn btn-ghost sm" type="button" id="weakGo">📊 哪几章最弱？</button><button class="btn btn-ghost sm" type="button" id="printGo">🖨️ 错题速查单</button></div>
      </div><div class="qmain">
      <div id="quiz"></div>
      <div class="qnav" id="qnav">
        <button class="btn btn-ghost" type="button" id="prevQ">上一题</button>
        <button class="btn btn-b" type="button" id="nextQ">下一题</button>
      </div></div>`;
    $('#roundGo').onclick = startRound;
    // 接着做中途退出的那一轮（q40）：从第一道没答的接上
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
    $('#fAuto').onclick = e => { prefs.auto = !prefs.auto; savePrefs(); e.currentTarget.setAttribute('aria-pressed', prefs.auto); paintRange(); toast(prefs.auto ? '答对后 1 秒多自动跳下一题 ⏩ 答错的还是停下来给你看解析。' : '关掉了，答完自己点“继续”', { bottom: true, ms: 3000 }); };
    $('#dueGo')?.addEventListener('click', () => startDue());
    const refilter = () => { S.p.last = S.list[S.cur] || S.p.last; save(); buildList(); paintQuestion(); paintMore(); };
    // 开关「选做」「不计分」会改每章题数，章节下拉里的数字跟着改（q50）
    const recount = () => $$('#fCh option', panel).forEach(o => { if (!o.value) return; const n = d.quiz.filter(q => q.ch === o.value && (f.stop || q.st !== 'stop') && inPool(q)).length; o.textContent = o.textContent.replace(/（\d+）$/, `（${n}）`); });
    $('#fCh').onchange = e => { f.ch = e.target.value; refilter(); };
    $('#fSrc') && ($('#fSrc').onchange = e => { f.src = e.target.value; refilter(); });
    $('#fSt') && ($('#fSt').onchange = e => { f.stt = e.target.value; refilter(); toast(`${e.target.selectedOptions[0].textContent.replace(/（\d+）/, '')}：${S.list.length} 道`, { bottom: true, ms: 2200 }); flash($('#quiz')); });
    // 「更多筛选」角上的数字：里面开了几个；折叠状态本次打开期间记住
    const paintMore = () => { const n = [f.zd, f.hz, f.src, f.stt, f.cut, f.stop].filter(Boolean).length, el = $('#moreN'); if (el) el.textContent = n || ''; };
    paintMore();
    if ($('#moreF')) $('#moreF').ontoggle = e => { S.moreOpen = e.currentTarget.open; };
    // 做题模式是分段按钮，一次只选一个（q51）
    $$('[data-mode]', panel).forEach(b => b.onclick = () => {
      f.mode = b.dataset.mode;
      $$('[data-mode]', panel).forEach(x => x.setAttribute('aria-pressed', f.mode === x.dataset.mode)); refilter();
      // 当前题可能没变，只有题数变了，提示一下筛出来多少道
      toast(f.mode === 'wrong' ? `只看错题：${S.list.length} 道 📕` : f.mode === 'hard' ? `顽固错题：${S.list.length} 道 🧱 错过两次以上的，考前重点看。` : f.mode === 'due' ? `今日复习：${S.list.length} 道 📅 做完一道少一道。` : f.mode === 'fresh' ? `只看没做过的：${S.list.length} 道 ✏️` : `现在这个范围：${S.list.length} 道`, { bottom: true, ms: 2200 });
      flash($('#quiz'));
    });
    $('#fZd') && ($('#fZd').onclick = e => { f.zd = !f.zd; e.currentTarget.setAttribute('aria-pressed', f.zd); refilter(); toast(f.zd ? `老师划的重点相关：${S.list.length} 道 🎯` : `现在这个范围：${S.list.length} 道`, { bottom: true, ms: 2200 }); flash($('#quiz')); });
    $('#fHz') && ($('#fHz').onclick = e => { f.hz = !f.hz; e.currentTarget.setAttribute('aria-pressed', f.hz); refilter(); toast(f.hz ? `考法讲到的考点：${S.list.length} 道 🎙️` : `现在这个范围：${S.list.length} 道`, { bottom: true, ms: 2200 }); flash($('#quiz')); });
    $('#fCut') && ($('#fCut').onclick = e => { f.cut = !f.cut; e.currentTarget.setAttribute('aria-pressed', f.cut); refilter(); recount(); toast(f.cut ? `加上了筛掉的常考册题，现在 ${S.list.length} 道。这些是冷门或重复的，时间够再做 📦` : `现在这个范围：${S.list.length} 道`, { bottom: true, ms: 3200 }); flash($('#quiz')); });
    if ($('#fStop')) $('#fStop').onclick = e => { f.stop = !f.stop; e.currentTarget.setAttribute('aria-pressed', f.stop); refilter(); recount(); if (f.stop) toast('不计分的题，题目本身有问题，看看相关知识就好，不算对错 🤔', { ms: 4200 }); };
    $('#fRand').onclick = e => {
      f.rand = f.rand ? 0 : (Math.floor(Math.random() * 2147483646) + 1);
      e.currentTarget.setAttribute('aria-pressed', !!f.rand);
      buildList(); S.cur = 0; paintQuestion();
      toast(f.rand ? '题目顺序打乱了 🎲 做过的记录都还在。' : '换回原来的顺序了');
    };
    $('#prevQ').onclick = prevQuestion;
    $('#nextQ').onclick = nextQuestion;
    buildList();
    paintQuestion();
    if (!prefs.tipX && matchMedia('(pointer:coarse)').matches) { prefs.tipX = true; savePrefs(); setTimeout(() => toast('小技巧：长按选项能把它划掉，做排除法 ✂️', { bottom: true, ms: 3600 }), 900); }
  }

  /* 电脑键盘（q11）：刷题 1–5 / A–E 选答案，空格、回车下一题，左右键换题；抽卡空格翻开，1 / 2 / 3 打分。
     在输入框里打字、开着弹层时不管；焦点在按钮上按空格回车，交给按钮自己 */
  addEventListener('keydown', e => {
    if (!S || !$('#panel') || e.metaKey || e.ctrlKey || e.altKey || e.isComposing) return;
    if (e.target.closest?.('input,textarea,select,[contenteditable]') || anyLayer()) return;
    const k = e.key, onBtn = !!e.target.closest?.('button,a'), go = (el, ev = true) => { if (!el || el.disabled) return; if (ev) e.preventDefault(); el.click(); };
    if ((S.p.tab === 2 || S.p.tab === 4) && $('#quiz')) {
      const i = k.length === 1 ? ('12345'.includes(k) ? +k - 1 : 'abcde'.indexOf(k.toLowerCase())) : -1;
      // 键盘选的先亮一下再提交（q14 ⑧）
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

  /* 错题速查单（q11）：这科的错题按章排好，后面附上对应的考点卡，用浏览器打印（能存成 PDF） */
  function showPrint() {
    const order = Object.fromEntries(S.d.chapters.map((c, i) => [c.id, i]));
    const qs = S.p.wrong.map(id => S.qMap[id]).filter(q => q && q.st !== 'stop').sort((a, b) => (order[a.ch] ?? 99) - (order[b.ch] ?? 99) || (S.p.miss[b.id] || 0) - (S.p.miss[a.id] || 0));
    if (!qs.length) { toast('错题本空空的，没有可以打印的 🏆', { y: true }); return; }
    const nos = [...new Set(qs.map(q => q.card).filter(Boolean))], cards = nos.map(cardByNo).filter(Boolean);
    openSheet(`<h2 id="sheetTitle">错题速查单 🖨️</h2>
      <p>把${esc(S.d.name)}的 <b>${qs.length}</b> 道错题（附答案和解析）和对应的 <b>${cards.length}</b> 张考点卡排成几页，考前翻一遍。</p>
      <p class="tip">${inWeChat ? '微信里打印不了：点右上角“在浏览器打开”再来。' : '点下面的按钮会打开打印；不想打印纸质的，在打印里选“存储为 PDF”就行。'}</p>
      <div class="acts"><button class="btn btn-b" type="button" id="doPrint" data-focus>打印 / 存成 PDF</button><button class="btn btn-ghost" type="button" data-close>先不了</button></div>`);
    $('#doPrint').onclick = () => {
      closeSheet();
      $('#printSheet')?.remove();
      const d = dayBase();
      document.body.insertAdjacentHTML('beforeend', `<div id="printSheet"><h1>${esc(S.d.name)} · 错题速查单</h1>
        <p class="pmeta">${d.getMonth() + 1} 月 ${d.getDate()} 日 · 错题 ${qs.length} 道 · 考点卡 ${cards.length} 张 · 小克整理，仅供参考</p>
        <h2>错题</h2>${qs.map((q, n) => `<div class="pq"><div class="pq-h"><b class="num">${n + 1}.</b> <span class="pid">${esc(q.id)}</span>${S.p.miss[q.id] >= 2 ? ` <span class="pmiss">错过 ${S.p.miss[q.id]} 次</span>` : ''}</div>
          <div class="pstem">${q.stem}</div><ol class="popts">${q.opts.map((o, i) => `<li class="${isKey(q, i) ? 'ans' : ''}"><b>${L5[i]}</b> ${o || '（缺）'}</li>`).join('')}</ol>
          <div class="pex"><b>答案 ${ansL(q)}</b>${q.card ? ` · 考点卡 ${esc(q.card)}` : ''}${q.ex ? `　${q.ex}` : ''}</div></div>`).join('')}
        ${cards.length ? `<h2>对应考点卡</h2>${cards.map(x => `<div class="pc"><h3><span class="pid">${esc(x.k.no)}</span> ${esc(x.k.title)}</h3><div class="md">${x.k.html}</div></div>`).join('')}` : ''}</div>`);
      setTimeout(() => { try { print(); } catch (_) { toast('这个浏览器打印不了 (・_・;) 换 Safari 或 Chrome 试试。'); } }, 80);
    };
  }
  addEventListener('afterprint', () => $('#printSheet')?.remove());
  /* 换题过渡：滑出用 setTimeout 等（页面在后台时动画帧会暂停），连续快速点击时取消旧定时立刻切题 */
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
    if (S.round && !S.round.redo && S.round.res[S.list[S.cur]] == null) S.round.skip.add(S.list[S.cur]); // 没答就往后走，算跳过
    hideVerdict();
    if (!$('#tabbar') || !$('#quiz')) return; // 已经离开科目页
    if (S.round && S.cur + 1 >= S.list.length) { S.round.done = true; renderQuiz($('#panel')); toQuiz(); return; }
    swapOut(1, () => {
      if (S.round) {
        if (S.cur + 1 >= S.list.length) { S.round.done = true; renderQuiz($('#panel')); }
        else { S.cur++; S.qdir = 1; paintQuestion(); }
        toQuiz();
        return;
      }
      const f = qf();
      if (f.mode === 'fresh' || f.mode === 'wrong' || f.mode === 'due') { // 顽固错题答对了也留在列表里，照常往下走
        // 这几个模式下做过 / 做对 / 复习过的题会离开列表，重算后停在原位置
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
  // 其余空状态的插画（q11）：跟错题本那张同一套几何块，描边跟着亮暗模式走
  const ART_BG = '<circle cx="40" cy="38" r="22" fill="#FFD43B"/><rect x="148" y="94" width="36" height="36" rx="10" fill="#4DABF7" transform="rotate(18 166 112)"/><circle cx="172" cy="30" r="9" fill="#FF6B6B" stroke="#1E1E24" stroke-width="3.5"/>';
  const ART = {
    search: `<svg class="art" viewBox="0 0 200 150" aria-hidden="true">${ART_BG}<path d="M120 98l26 26" stroke="#1E1E24" stroke-width="13" stroke-linecap="round"/><circle class="shadow" cx="96" cy="72" r="38"/><circle class="paper" cx="92" cy="66" r="38" stroke-width="5"/><path d="M80 56a12 12 0 1 1 17 11c-4 2-5 4.5-5 9" fill="none" stroke="#FF6B6B" stroke-width="7" stroke-linecap="round"/><circle cx="92" cy="88" r="4.5" fill="#FF6B6B"/></svg>`,
    cal: `<svg class="art" viewBox="0 0 200 150" aria-hidden="true">${ART_BG}<rect class="shadow" x="58" y="30" width="88" height="104" rx="14"/><rect class="paper" x="54" y="24" width="88" height="104" rx="14" stroke-width="4"/><path d="M56 52V38a12 12 0 0 1 12-12h60a12 12 0 0 1 12 12v14z" fill="#FF6B6B"/><path d="M78 16v18M118 16v18" stroke="#1E1E24" stroke-width="6" stroke-linecap="round"/><path class="lines" d="M70 70h14M92 70h14M114 70h14M70 88h14M92 88h14" stroke-width="7" stroke-linecap="round"/><circle cx="126" cy="106" r="22" fill="#38D9A9" stroke="#1E1E24" stroke-width="4"/><path d="M115 106l8 8 14-15" fill="none" stroke="#0B3D2E" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    trophy: `<svg class="art" viewBox="0 0 200 150" aria-hidden="true">${ART_BG}<path d="M72 40H56a14 14 0 0 0 16 24M128 40h16a14 14 0 0 1-16 24" fill="none" stroke="#1E1E24" stroke-width="5"/><path d="M70 28h60v30a30 30 0 0 1-60 0z" fill="#FFD43B" stroke="#1E1E24" stroke-width="5" stroke-linejoin="round"/><path d="M100 38l4 8 9 1.3-6.5 6.3 1.5 9-8-4.2-8 4.2 1.5-9-6.5-6.3 9-1.3z" fill="#fff"/><path d="M92 88h16v16H92z" fill="#1E1E24"/><rect x="74" y="104" width="52" height="16" rx="6" fill="#9775FA" stroke="#1E1E24" stroke-width="4"/></svg>`,
    deck: `<svg class="art" viewBox="0 0 200 150" aria-hidden="true">${ART_BG}<rect x="58" y="34" width="70" height="92" rx="12" fill="#4DABF7" stroke="#1E1E24" stroke-width="4" transform="rotate(-14 93 80)"/><rect x="68" y="30" width="70" height="92" rx="12" fill="#FF6B6B" stroke="#1E1E24" stroke-width="4" transform="rotate(-2 103 76)"/><rect class="paper" x="78" y="28" width="70" height="92" rx="12" stroke-width="4" transform="rotate(10 113 74)"/><path class="lines" d="M96 56h34M94 70h28M92 84h32" stroke-width="6" stroke-linecap="round" transform="rotate(10 113 74)"/><path d="M152 46l3 7 7 3-7 3-3 7-3-7-7-3 7-3z" fill="#FFD43B" stroke="#1E1E24" stroke-width="2.5" stroke-linejoin="round"/></svg>`,
    star: `<svg class="art" viewBox="0 0 200 150" aria-hidden="true">${ART_BG}<path class="shadow" d="M104 22l17 34 37 5-27 26 7 37-34-18-34 18 7-37-27-26 37-5z"/><path class="paper" d="M100 16l17 34 37 5-27 26 7 37-34-18-34 18 7-37-27-26 37-5z" stroke-width="5" stroke-linejoin="round"/><circle cx="100" cy="72" r="13" fill="#FFD43B" stroke="#1E1E24" stroke-width="4"/></svg>`,
  };
  // 错题本空的插画（q10）：本子 + 绿勾，配色跟着亮暗模式走
  const EMPTY_ART = `<svg class="art" viewBox="0 0 200 150" aria-hidden="true"><circle cx="40" cy="38" r="22" fill="#FFD43B"/><rect x="146" y="92" width="38" height="38" rx="11" fill="#4DABF7" transform="rotate(18 165 111)"/><circle cx="170" cy="30" r="9" fill="#FF6B6B" stroke="#1E1E24" stroke-width="3.5"/><rect class="shadow" x="56" y="28" width="92" height="110" rx="14"/><rect class="paper" x="52" y="22" width="92" height="110" rx="14" stroke-width="4"/><rect x="66" y="24" width="10" height="106" fill="#FFE8E8"/><path class="lines" d="M84 52h44M84 66h36M84 80h40" stroke-width="6" stroke-linecap="round"/><circle cx="126" cy="106" r="22" fill="#38D9A9" stroke="#1E1E24" stroke-width="4"/><path d="M115 106l8 8 14-15" fill="none" stroke="#0B3D2E" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  function emptyQuiz() {
    const f = qf();
    if (f.mode === 'wrong') return `<div class="empty">${EMPTY_ART}<b class="h">错题本是空的</b>${f.ch || f.src ? '这个范围里没有错题。' : '答错的题会自动收进来，隔天再出一遍。'}<br><button class="btn btn-y" type="button" id="emptyGo">去刷没做过的</button></div>`;
    if (f.mode === 'due') { const n = Object.keys(S.p.due).length; return `<div class="empty">${ART.cal}<b class="h">今天该复习的题都过完了！</b>${n ? `还有 ${n} 道排在后面几天，到时候会出现在这里。` : '以后做错的题，第二天会出现在这里。'}</div>`; }
    if (f.mode === 'fresh') return `<div class="empty">${ART.trophy}<b class="h">这个范围的题都做过一遍了！</b>去错题本把错的再过一遍吧。</div>`;
    if (f.mode === 'hard') return `<div class="empty">${ART.trophy}<b class="h">没有顽固错题</b>${f.ch || f.src ? '这个范围里' : ''}没有错过两次以上的题，继续保持。</div>`;
    return `<div class="empty">${ART.search}<b class="h">这个范围没有题</b>换个筛选试试 (・_・;)</div>`;
  }
  const STATUS = { ok: ['b-ok', '有依据'], q: ['b-q', '未核实'], warn: ['b-warn', '看条件'], stop: ['b-stop', '不计分'] };
  const CK_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="ck" pathLength="1" d="M5 12.5l4.5 4.5L19 7.5"/><path class="cx" pathLength="1" d="M7 7l10 10M17 7L7 17"/></svg>';
  function paintQuestion(justAnswered) {
    const box = $('#quiz'); if (!box) return;
    const dir = S.qdir || 0; S.qdir = 0;
    const nav = $('#qnav');
    if (!S.list.length) {
      box.innerHTML = emptyQuiz(); nav.hidden = true; paintRange();
      $('#emptyGo')?.addEventListener('click', () => {
        const b = $('[data-mode="fresh"],[data-fz="fresh"]');
        if (b) b.click(); else { qf().mode = 'fresh'; save(); if (S.p.tab === 4) renderSos($('#panel')); } // 救急全屏里没有范围按钮
      });
      return;
    }
    nav.hidden = false;
    if (S.cur >= S.list.length) S.cur = 0;
    const q = S.qMap[S.list[S.cur]];
    const RD = S.round?.redo ? S.round : null; // 再做一遍（q26）：看这一遍的作答，位置也记在这一遍里
    if (RD) RD.cur = S.cur; else if (S.p.tab === 4) S.p.lastZ = q.id; else S.p.last = q.id;
    saveSoft();
    // 错题本里显示“上次答对”的题（模拟卷做错收进来的），直接按没做过显示，能马上重答（r16）
    // 今日复习里的题也按没做过显示（r20）
    const a0 = S.p.tab === 4 && q.dz ? dzA()[q.id] : S.p.a[q.id], a = RD ? (RD.a[q.id] || null) : S.round ? (S.round.res[q.id] != null ? a0 : null) : ((qf().mode === 'wrong' && a0 && a0[1]) || qf().mode === 'due') && !justAnswered ? null : a0;
    const done = !!a || q.st === 'stop', b = STATUS[q.st], miss = S.p.miss[q.id] || 0;
    if (S.strikeQ !== q.id) { S.strikeQ = q.id; S.strike = new Set(); S.mp = new Set(); }
    const M = isMulti(q);
    let h = `<div class="qcard" id="qcard" data-q="${esc(q.id)}"><div class="qhead"><span class="qid num">${esc(q.id)}</span><span class="src">${esc(q.src)}</span>${q.also ? `<span class="src also">${q.also.join('、')} 期也考过</span>` : ''}<span class="badge ${b[0]}">${b[1]}</span>${q.cut ? '<span class="badge b-cut">选做</span>' : ''}${q.type ? `<span class="badge b-${q.type}">${q.type === 'indef' ? '不定项' : '多选'}</span>` : ''}${miss >= 2 ? `<span class="badge b-miss">错过 ${miss} 次</span>` : ''}
      <button class="pos num" type="button" id="posBtn" aria-label="打开题号列表">${S.cur + 1} / ${S.list.length} ${icon('grid', 'style="width:16px;height:16px"')}</button></div>
      ${S.round && !RD ? '' : `<div class="qprog"><i style="width:${(S.cur + 1) / S.list.length * 100}%"></i></div>`}
      <p class="stem">${q.stem}</p>${M && !done ? `<p class="mhint">${q.type === 'indef' ? '不定项：可能 1 个，也可能几个正确' : '多选：至少 2 个正确'}，选好点「确定」</p>` : ''}<div class="opts">`;
    q.opts.forEach((o, i) => {
      let c = '';
      if (a && q.st !== 'stop') c = optCls(q, i, a[0]);
      const lack = !o;
      h += `<button class="opt qo ${c}${M ? ' multi' : ''}${!done && M && S.mp.has(i) ? ' picked' : ''}${lack ? ' lack' : ''}${!done && S.strike.has(i) ? ' x' : ''}" type="button" data-i="${i}" ${done || lack ? 'disabled' : ''}><span class="ink"></span><span class="k"><b>${L5[i]}</b>${CK_SVG}</span><span class="tx">${lack ? '（原题缺这个选项）' : o}</span>${a && q.st !== 'stop' ? optTag(q, c) : ''}</button>`;
    });
    h += '</div>';
    if (M && !done) h += `<button class="btn btn-b mok" type="button" id="mOk" ${S.mp.size ? '' : 'disabled'}>${S.mp.size ? `确定（已选 ${S.mp.size} 个）` : '先选答案'}</button>`;
    if (q.st === 'stop') {
      h += `<div class="stop"><b>这道题本身有问题，不计分。</b>${q.orig ? `资料原答 ${esc(q.orig)}，仅供参考。` : ''}${q.note ? ' ' + q.note : ''}${q.ex ? `<br>可以学的：${q.ex}` : ''}${q.card ? `<br><button class="link" type="button" data-card="${esc(q.card)}">去看考点卡 ${esc(q.card)}</button>` : ''}</div>`;
    } else if (a && !justAnswered) {
      h += `<div class="done-note"><span>${RD ? (a[1] ? '这一遍答对了 ✓' : `这一遍选了 ${ansL(q, a[0])}，正确答案 ${ansL(q)}`) : a[1] ? '上次答对了 ✓' : `上次选了 ${ansL(q, a[0])}，正确答案 ${ansL(q)}`}</span><button class="btn btn-ghost sm" type="button" id="redo">${icon('redo', 'style="width:16px;height:16px"')}重做</button></div>`;
      h += explainHTML(q, a[1], true);
    }
    h += `<div class="qfoot"><span class="kbd-hint">键盘：1–5 选答案，空格下一题，右键划掉选项</span><button class="link" type="button" id="copyQ">📋 题目有问题？复制给小克</button></div></div>`;
    box.innerHTML = h;
    if (S.round) paintCells(!!dir); else paintRange();
    paintSosSeg();
    paintRedoTop();
    negHL($('.stem', box));
    $('#copyQ').onclick = () => copyQuestion(q);
    $('#nextQ').textContent = S.round && S.cur + 1 >= S.list.length ? '看成绩 🏁' : a || q.st === 'stop' ? '下一题' : '跳过这题';
    $('#prevQ').disabled = S.cur === 0;
    $$('.opt:not([disabled])', box).forEach(o => {
      o.onclick = e => {
        if (o.dataset.held) { delete o.dataset.held; return; } // 刚长按划掉，不算点选
        if (o.classList.contains('x')) { strikeOpt(o); return; } // 点划掉的选项是取消划掉
        if (M) { togglePick(o); return; } // 多选：点一下勾上、再点取消，选好按「确定」
        answer(q, +o.dataset.i, e.detail ? { x: e.clientX, y: e.clientY } : null); // 键盘选的（detail 为 0）从选项中间漫开
      };
      bindStrike(o);
    });
    $('#mOk')?.addEventListener('click', () => { if (S.mp.size) answer(q, [...S.mp].sort((x, y) => x - y), null); });
    $('#redo')?.addEventListener('click', () => {
      if (RD) { delete RD.a[q.id]; delete RD.res[q.id]; save(); paintQuestion(); return; } // 再做一遍里只清这一遍的作答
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
  /* 作答编排（q13 ②）：不重画整道题，在原来的选项上改。颜色从点的位置漫开，字母格画出 ✓/✕，其余选项依次变淡；
     答错时错项先抖，正确项再亮起、外圈一道光 */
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
    $('#nextQ').textContent = S.round && S.cur + 1 >= S.list.length ? '看成绩 🏁' : '下一题';
    setTimeout(paintSosSeg); // 作答记录在 answer() 里随后写入，等它写完再刷新救急顶部计数
    return el;
  }
  /* 多选作答（q56）：勾选只改样子；按确定后一次判完，选对绿、漏选绿虚线、错选红，每项右边写一个字 */
  function togglePick(o) {
    const i = +o.dataset.i, on = !S.mp.has(i);
    on ? S.mp.add(i) : S.mp.delete(i);
    o.classList.toggle('picked', on);
    if (on && !calm && o.animate) o.animate([{ transform: 'scale(.97)' }, { transform: 'none' }], { duration: 160 });
    sfx.tick?.(S.mp.size);
    paintMOk();
  }
  function paintMOk() { const b = $('#mOk'); if (!b) return; b.disabled = !S.mp.size; b.textContent = S.mp.size ? `确定（已选 ${S.mp.size} 个）` : '先选答案'; }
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
    $('#nextQ').textContent = S.round && S.cur + 1 >= S.list.length ? '看成绩 🏁' : '下一题';
    setTimeout(paintSosSeg);
    return null;
  }
  /* 划掉选项（q11）：手机长按、电脑右键，做排除法；再点一下划掉的选项就恢复。只在这道题上有效，换题清空 */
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
  // 题干里反着问的词标红（q11）：“不是”“错误的是”“除外”这类，最容易看漏
  const NEG = /(不是|不属于|不包括|不正确|不符合|不恰当|不合理|不能|不会|不应|不宜|不需要|不必|不对|不见于|不出现|不引起|不伴有|不参与|不含|不存在|不影响|不常见|错误|除外|例外|无关)/;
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
  /* 原地看考点卡（q11）：对错条和解析里的“看考点卡”就地展开卡片内容，不跳走；要看整章再点“到考点卡里看” */
  const cardByNo = no => S.idx.cardByNo.get(no) || null;
  function bindPeek(root) {
    root.querySelectorAll('[data-peek]').forEach(b => b.onclick = () => {
      stopAuto();
      const host = b.closest('.src'), next = host.nextElementSibling;
      if (next?.classList.contains('peek')) { next.remove(); b.textContent = `看考点卡 ${b.dataset.peek} ↓`; return; }
      const x = cardByNo(b.dataset.peek); if (!x) { goCard(b.dataset.peek); return; }
      host.insertAdjacentHTML('afterend', `<div class="peek"><h4><span class="no num">${esc(x.k.no)}</span>${esc(x.k.title)}${starsHTML(x.k.stars)}</h4><div class="md">${x.k.html}</div><button class="link" type="button" data-card="${esc(x.k.no)}">到考点卡里看整章 →</button></div>`);
      b.textContent = `收起考点卡 ${b.dataset.peek} ↑`;
      const pk = host.nextElementSibling;
      pk.querySelector('[data-card]').onclick = () => goCard(x.k.no);
      if (!calm && pk.animate) pk.animate([{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 220, easing: 'ease-out' });
    });
  }
  // 复制题目信息，同学微信发给小克，题号、题干、答案一次带全（r16）
  async function copyQuestion(q) {
    const text = `【复习资料反馈】${S.d.name} ${q.id}（${q.src}，${STATUS[q.st][1]}）\n${plain(q.stem)}\n` +
      q.opts.map((o, i) => `${L5[i]}. ${plain(o) || '（缺）'}`).join('\n') +
      `\n网页答案：${q.st === 'stop' ? '不计分' : ansL(q)}\n版本：${V}\n我觉得的问题：`;
    const ok = await copyText(text);
    toast(ok ? '复制好了 📋 粘贴到微信发给小克，后面写上你觉得哪里不对就行。' : '没复制成功 (｡•́︿•̀｡) 截个图发给小克也行。', { ms: 4200 });
  }
  function explainHTML(q, ok, inline) {
    const notes = [];
    const key = !ok && !q.ex ? `<p><b>${isMulti(q) ? q.ans.map(i => `${L5[i]}　${q.opts[i]}`).join('<br>') : `${L5[q.ans]}　${q.opts[q.ans]}`}</b></p>` : '';
    if (q.st === 'q') notes.push(/常考册/.test(q.src) ? '常考册是资料方题库，答案没有逐题核实，仅供参考。' : '这是资料答案，课件里没找到直接依据。');
    if (q.st === 'warn') notes.push(q.note || '这道题要看条件，答案仅供参考。');
    else if (q.note) notes.push(q.note);
    const body = `${key}${q.ex ? `<p>${q.ex}</p>` : ''}${notes.map(n => `<div class="warn">${n}</div>`).join('')}
      <div class="src">${q.card ? `<button type="button" data-peek="${esc(q.card)}">看考点卡 ${esc(q.card)} ↓</button>` : ''}${!ok && !S.round?.redo ? '<span>已收进错题本 📕</span>' : ''}</div>`;
    return inline ? `<div class="hint" style="margin-top:12px">${body}</div>` : body;
  }

  const STREAK = { 3: ['手感来了 🔥', '连着答对 3 题，保持这个节奏。'], 5: ['状态正好 ✨', '连对 5 题！这一章快拿下了。'], 10: ['稳稳的 😎', '连对 10 题，可以去试试模拟卷了。'], 20: ['停不下来 🚀', '连对 20 题，今天的你很能打。'], 30: ['传说级连对 👑', '连对 30 题！截图发给同学炫耀一下。'], 50: ['你是怎么做到的 (⊙o⊙)', '连对 50 题，小克也服了。'] };
  const QUART = { 25: ['刷完四分之一 🎯', '继续，后面的题会越来越眼熟。'], 50: ['过半了！🎉', '一半的题都见过了，错题本记得翻。'], 75: ['还剩四分之一 🏃', '冲刺阶段，把错题再刷一遍。'], 100: ['全部刷完！🏆', '每道题都做过一遍了，去做模拟卷检验一下。'] };
  // 里程碑分级（q13 ⑤）：连对 3、5 和进度过 1/4、3/4 是对错卡里的黄条；连对 10/20/30/50、进度过半和刷完、今日复习做完才弹庆祝卡
  const STREAK_BAN = { 3: ['🔥 手感来了', '连对 3 题'], 5: ['✨ 状态正好', '连对 5 题'] };
  const QUART_BAN = { 25: ['🎯 这科刷过 1/4 了', '后面的题会越来越眼熟'], 75: ['🏃 只剩 1/4', '冲刺阶段，把错题再刷一遍'] };
  function answer(q, i, pt) {
    const ok = judge(q, i);
    const RD = S.round?.redo ? S.round : null; // 再做一遍（q26）：只记在这一遍里，下面那些记录都不碰；连对也单算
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
    // 里程碑：小的进对错卡，大的弹庆祝卡
    const b4 = before.done / before.total * 100, af = s.done / s.total * 100;
    const quarts = [25, 50, 75, 100].filter(m => b4 < m && af >= m);
    let banner = ok && STREAK_BAN[s.streak] || null, big = null;
    for (const m of quarts) { if (QUART_BAN[m]) banner = banner || QUART_BAN[m]; else big = () => showCheer(`${m}<small>%</small>`, QUART[m][0], QUART[m][1], 'var(--m)', 'var(--p)', true); }
    if (ok && STREAK[s.streak] && s.streak >= 10) big = big || (() => showCheer(`${s.streak}<small>连对</small>`, STREAK[s.streak][0], STREAK[s.streak][1], 'var(--y)', 'var(--c)', true));
    if (wasDue && !nDue && S.p.f.mode === 'due' && !S.round) big = () => showCheer('📅', '今日复习完成！', '以前错过的题今天又过了一遍，明天见。', 'var(--b)', 'var(--y)', true, '收工 / 接着刷');
    // 对错卡
    const lucky = ok && Math.random() < 1 / 40;
    const hr = new Date().getHours(), owl = ok && !lucky && hr >= 3 && hr < 6 && Math.random() < 1 / 3;
    const head = lucky ? ['幸运题！🍀', '★'] : owl ? ['夜猫子加成 🦉', null] : ok ? [pick(['答对了！', '漂亮！✨', '稳！😎', '就是这个！👍', '对啦！(๑•̀ㅂ•́)و', '好耶！🎉']), null] : [`正确答案是 ${ansL(q)}`, null];
    const ico = head[1] ? `<b>${head[1]}</b>` : `<svg viewBox="0 0 24 24" aria-hidden="true"><path pathLength="1" d="${ok ? 'M5 12.5l4.5 4.5L19 7.5' : 'M7 7l10 10M17 7L7 17'}"/></svg>`;
    placeVerdict();
    $('#verdictIn').innerHTML = `<button class="v-x" type="button" id="vClose" aria-label="收起对错卡">${icon('x')}</button><div class="head"><i>${ico}</i><span class="ht">${head[0]}</span></div>
      ${banner ? `<div class="v-banner">${banner[0]} <small>${banner[1]}</small></div>` : ''}
      ${lucky ? '<p>这题被你抽中了隐藏的好运 🍀 下一题也会对的。</p>' : ''}${isMulti(q) && !ok ? `<p class="mdiff">${multiDiff(q, i)}，全对才得分。</p>` : ''}${explainHTML(q, ok, false)}
      ${ok && wasWrong ? '<div class="warn vgood" style="color:var(--ok)">这题拿下了 💪 已经移出错题本。</div>' : ''}
      ${ok && wasDue ? `<div class="warn vgood" style="color:var(--ok)">${S.p.due[q.id] ? `复习过关 📅 ${GAPS[S.p.due[q.id][0]]} 天后再考你一次。` : '这题隔天复习全过了，毕业 🎓'}</div>` : !ok && !RD ? '<div class="warn">明天它会出现在“今日复习”里 📅</div>' : ''}
      <div class="v-acts">${ok && !RD ? '<button class="btn btn-ghost guess" type="button" id="guessBtn">🤞 其实是蒙的</button>' : ''}<button class="btn ${lucky ? 'btn-y' : ok ? 'btn-ok' : 'btn-c'}" type="button" id="goNext">${S.round && S.cur + 1 >= S.list.length ? '看成绩 🏁' : '继续'}</button></div>`;
    $('#verdictIn').scrollTop = 0;
    $$('#verdictIn [data-card]').forEach(x => x.onclick = () => goCard(x.dataset.card));
    bindPeek($('#verdictIn'));
    // 蒙对的（q11）：照样算答对，但收回错题本，明天再出
    $('#guessBtn')?.addEventListener('click', e => {
      stopAuto();
      if (!S.p.wrong.includes(q.id)) S.p.wrong.push(q.id);
      schedWrong(S.p, q.id); save(); paintStats(false);
      const b = e.currentTarget; b.disabled = true; b.textContent = '📕 明天再考';
      $$('#verdictIn .vgood').forEach(x => x.remove());
      toast('好，这题明天再考你一次 📅', { bottom: true, ms: 2200 });
    });
    const v = VERD; v.className = 'verdict ' + (lucky ? 'lucky' : ok ? 'ok' : 'no');
    // 答对自动下一题（q11，开关在筛选里）：中途点了蒙的、看考点卡，或者弹了庆祝卡，就不跳
    stopAuto();
    if (ok && prefs.auto && !lucky && !big) {
      v.classList.add('auto');
      S.autoT = setTimeout(() => { S.autoT = null; v.classList.remove('auto'); if (visit === v0 && !anyLayer() && document.body.classList.contains('has-verdict') && S.list[S.cur] === q.id) nextQuestion(); }, 1400);
    }
    document.body.classList.add('has-verdict');
    $('#goNext').onclick = nextQuestion;
    // 收起对错卡（q45）：卡片盖住题目时可以关掉，解析和「看考点卡」挪到题目下面，下一题用底下的按钮
    $('#vClose').onclick = () => {
      hideVerdict();
      const card = $('#qcard'); if (!card || card.dataset.q !== q.id || card.querySelector('.explain-in')) return;
      card.querySelector('.qfoot').insertAdjacentHTML('beforebegin', `<div class="explain-in">${explainHTML(q, ok, true)}</div>`);
      const box = card.querySelector('.explain-in');
      bindPeek(box); $$('[data-card]', box).forEach(x => x.onclick = () => goCard(x.dataset.card));
    };
    const qtop = quizTop(), far = wide() ? scrollY > qtop + 80 : scrollY < qtop - 40 || scrollY > qtop + 80;
    if (far) scrollTo({ top: qtop, behavior: calm ? 'auto' : 'smooth' });
    // 选项的编排先走一拍，再弹对错卡；这期间已经换题、换页就不弹
    const showV = () => {
      if (!document.body.classList.contains('has-verdict') || S.list[S.cur] !== q.id) return;
      v.classList.add('on');
      // 宽屏的对错卡在题目下面，露不全就往下滚一点（q14 ⑧）
      // 最多滚到题干贴着栏目条，题干不滚出去
      if (wide()) setTimeout(() => { const r = v.getBoundingClientRect(), stem = $('#qcard .stem'); if (r.bottom > innerHeight - 8 && stem) { const dy = Math.min(r.bottom - innerHeight + 16, stem.getBoundingClientRect().top - quizTopPx()); if (dy > 4) scrollBy({ top: dy, behavior: calm ? 'auto' : 'smooth' }); } }, 60);
    };
    if (calm) requestAnimationFrame(showV); else later(showV, far ? 160 : 80);
    later(() => $('#goNext')?.focus({ preventScroll: true }), 220);
    if (ok) {
      // 几何彩纸从点的选项喷出：连对越多越多，幸运题金色
      later(() => {
        // 按选项现在的位置算（作答后页面可能滚过），点的位置记在 _pt 里
        const rc = (optEl || $('#verdict .head i')).getBoundingClientRect(), off = optEl?._pt;
        const x = rc.left + (off ? off[0] : Math.min(rc.width * .3, 60)), y = rc.top + (off ? off[1] : rc.height / 2);
        CF.burst(x, y, lucky ? 34 : 10 + Math.min(s.streak, 10) * 2, { cols: lucky ? GOLD : COLS, speed: 520 + Math.min(s.streak, 10) * 25 });
      }, far ? 180 : 50);
      if (newBest && s.streak >= 5 && s.streak > before.streak && !STREAK[s.streak] && !big) later(() => toast(`新纪录！连对 ${s.streak} 题 🔥`, { y: true }), 700);
    }
    if (big) later(big, 750);
    if (s.done > before.done && s.done % 100 === 0) later(() => toast(`这是你在${S.d.name}刷的第 ${s.done} 道题 💯`, { y: true, ms: 4200 }), 900);
  }
  const pick = arr => arr[Math.floor(Math.random() * arr.length)];
  function hideVerdict() { stopAuto(); VERD.classList.remove('on'); document.body.classList.remove('has-verdict'); }
  function stopAuto() { if (S?.autoT) { clearTimeout(S.autoT); S.autoT = null; } VERD.classList.remove('auto'); }
  const hardIds = () => Object.keys(S.p.miss).filter(id => S.p.miss[id] >= 2 && S.qMap[id] && S.qMap[id].st !== 'stop');
  function openGrid() {
    const btns = S.list.map((id, n) => {
      const q = S.qMap[id], a = S.round?.redo ? S.round.a[id] : S.p.tab === 4 && q.dz ? dzA()[id] : S.p.a[id];
      const c = q.st === 'stop' ? 's' : a ? (a[1] ? 'r' : 'w') : '';
      return `<button type="button" class="num ${c}${n === S.cur ? ' cur' : ''}" data-n="${n}" aria-label="第 ${n + 1} 题">${n + 1}</button>`;
    }).join('');
    openSheet(`<h2 id="sheetTitle">题号列表 🗂️</h2><p>点题号直接跳过去。现在这个范围有 ${S.list.length} 道题。</p>
      <div class="legend"><span><i style="background:var(--ok)"></i>答对</span><span><i style="background:var(--c)"></i>答错</span><span><i style="border:2px solid var(--line)"></i>没做</span><span><i style="border:2px dashed var(--line)"></i>不计分</span></div>
      <div class="qgrid">${btns}</div>`);
    sheet.querySelector('.qgrid').onclick = e => { const b = e.target.closest('[data-n]'); if (!b) return; S.cur = +b.dataset.n; closeSheet(); hideVerdict(); paintQuestion(); };
    sheet.querySelector('.cur')?.scrollIntoView({ block: 'center' });
  }
  // 今日复习（r20）：刷题区切到“今日复习”，范围筛选清空，免得有题被筛掉
  function startDue() {
    const n = dueIds(S.p, S.qMap).length;
    if (!n) { toast('今天没有要复习的错题 🎉', { y: true }); return; }
    S.round = null;
    S.p.f = { ch: '', src: '', mode: 'due', stop: false, rand: S.p.f.rand || 0 };
    setTab(2, false, true);
    toQuiz(true);
    flash($('#quiz'));
    toast(`今日复习：${n} 道 📅 做完一道少一道。`, { bottom: true });
  }

  /* ───── 章节弱项表（r20）：按章算做了几道、对了几成；做满 5 道的章才排“最该补” ───── */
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
        <span class="wk-t"><strong>${esc(x.c.title)}</strong><small>${x.done ? `做了 ${x.done} / ${x.total}，对了 ${x.right}` : `${x.total} 道，还没做`}</small>
          <span class="wk-bar"><i class="${rateCls(x.rate)}" style="width:${x.rate ?? 0}%"></i></span></span>
        <span class="wk-rate num ${rateCls(x.rate)}">${x.rate == null ? '—' : x.rate + '<em>%</em>'}</span></button>`;
    openSheet(`<h2 id="sheetTitle">哪几章最弱？📊</h2>
      <p>${!enough ? '每章做满 5 道才排得出来，先多刷几道再来看 (・ω・)' : weak.length ? '这几章错得最多，先补它们最划算：' : '做过 5 道以上的章正确率都过 80% 了，很稳 😎'}</p>
      ${weak.length ? `<div class="wk-top">${weak.map(x => `<div class="wk-pick"><span><b>${esc(x.c.id)} ${esc(x.c.title)}</b><small>正确率 ${x.rate}%（${x.done} 道）</small></span>
        <span class="wk-acts"><button class="btn btn-b sm" type="button" data-ch="${esc(x.c.id)}">刷这章</button><button class="btn btn-ghost sm" type="button" data-chap="${esc(x.c.id)}">看考点</button></span></div>`).join('')}</div>` : ''}
      <h3 class="grid-part">全部章节<small>　点一章只刷这章</small></h3>
      <div class="wk-list">${rows.map(rowHTML).join('')}</div>
      <div class="legend"><span><i style="background:var(--c)"></i>60% 以下</span><span><i style="background:var(--y)"></i>60–79%</span><span><i style="background:var(--ok)"></i>80% 以上</span></div>`);
    sheet.onclick = e => {
      const b = e.target.closest('[data-ch],[data-chap]'); if (!b) return;
      closeSheet();
      if (b.dataset.chap) { goChapter(b.dataset.chap); return; }
      S.round = null;
      S.p.f = { ch: b.dataset.ch, src: '', mode: '', stop: false, rand: S.p.f.rand || 0 };
      setTab(2, false, true);
      toQuiz(true);
      flash($('#quiz'));
      toast(`只刷第 ${b.dataset.ch} 章：${S.list.length} 道 ✏️ 换回全部章节在上面的下拉框里。`, { bottom: true, ms: 3600 });
    };
  }

  function goQuiz(id) {
    const q = S.d.quiz.find(x => x.id === id); if (!q) return;
    if (S.round?.redo) S.round = null; // 从考点卡跳题：先离开再做一遍，进度留在 S.p.redo
    const f = S.p.f;
    const fits =(f.stop || q.st !== 'stop') && (f.cut || !q.cut) && (!f.ch || q.ch === f.ch) && (!f.src || q.src === f.src) && (!f.stt || q.st === f.stt) && (!f.zd || q.zd) && (!f.hz || q.hz) && !f.mode;
    if (!fits) S.p.f = { ch: '', src: '', mode: '', stop: q.st === 'stop' || f.stop, cut: !!q.cut || !!f.cut, rand: f.rand || 0 };
    S.p.last = id; save();
    setTab(2, false);
    toQuiz();
    flash($('#quiz'));
  }

  // 从模拟卷解析跳到背诵栏的某道题，并展开答案（r16）
  function goSubj(id) {
    closeExam(); closeSheet();
    setTab(3, false);
    const sq = $(`.sq[data-id="${CSS.escape(id)}"]`); if (!sq) return;
    sq.classList.add('open');
    whenSettled(() => { sq.scrollIntoView({ block: 'start', behavior: calm ? 'auto' : 'smooth' }); flash(sq); });
  }

  /* ═════════════ 补充栏目 ═════════════
     仅当数据包含补充栏目字段时启用。
     60 题就是 d.quiz 里带 dz 的题，作答、错题本、复习跟刷题栏共用；救急里的位置记 S.p.lastZ，筛选记 S.p.fz。
     核心速背直接用背诵栏 renderSubj（S.p.tab === 4 时只出 core 题，档位记 S.p.sjz） */
  // 救急这一遍的作答（S.p.za，q41）：「全部重做」只清这里，错题本、复习安排、刷题进度和正确率都不动。
  // 在哪一栏答的都记（作答同时写 S.p.a）；第一次用时从总作答里抄一份
  function dzA() { return S.p.za ||= Object.fromEntries(S.idx.dzList.filter(q => S.p.a[q.id]).map(q => [q.id, S.p.a[q.id]])); }
  function sosCounts() {
    const za = dzA(), dz = S.idx.dzList, core = S.idx.coreItems;
    return { n: dz.length, done: dz.filter(q => za[q.id]).length, right: dz.filter(q => za[q.id]?.[1]).length, core: core.length, got: core.filter(i => S.p.got.includes(i.key)).length };
  }
  const sosSub = c => [`已做 ${c.done} / ${c.n}${c.done ? ` · 对 ${c.right}` : ''}`, `背会 ${c.got} / ${c.core} 个条目`];
  function paintSosSeg() {
    if (S?.p.tab !== 4) return;
    const t = sosSub(sosCounts());
    $$('.sos-seg small').forEach((el, k) => el.textContent = t[k]);
  }
  function renderSos(panel) {
    panel.onclick = null;
    syncFocus();
    // 还没放救急内容的科：先留一句话
    if (!S.d.sos && !S.d.core) { panel.innerHTML = `<div class="empty">${ART.deck}<b class="h">救急箱还空着 🚑</b>说明现在还不急。先去刷题、背诵打底，<br>快考的时候小克会往这里塞急救包～</div>`; return; }
    // 只有核心速背、没有 60 题的科（药理、病理，2026-11-28）：不出上面的两块切换，直接是速背
    const sub = !S.d.sos || S.p.sos === 'core' ? 'core' : 'dz';
    if (sub === 'core' && S.deck?.kind === 'subj' && S.deck.sos) { renderSDeck(panel); return; } // 核心速背抽题中：整栏给抽题
    const c = sosCounts(), t = sosSub(c);
    panel.innerHTML = `${S.d.sos ? `<div class="sos-seg" role="group" aria-label="救急里的两块">
        <button class="sos-b" type="button" data-sos="dz" aria-pressed="${sub === 'dz'}"><b>📝 ${c.n} 道选择题</b><small>${t[0]}</small></button>
        <button class="sos-b" type="button" data-sos="core" aria-pressed="${sub === 'core'}"><b>⚡ ${S.d.core ? S.d.core.n : ''} 道核心速背</b><small>${t[1]}</small></button></div>` : ''}
      <div id="sosBody"></div>`;
    $$('[data-sos]', panel).forEach(b => b.onclick = () => {
      if (b.dataset.sos === sub) return;
      S.p.sos = b.dataset.sos; S.dzGo = false; save(); hideVerdict(); renderSos(panel);
      scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' });
    });
    const box = $('#sosBody');
    if (sub === 'core') { renderSubj(box); return; }
    const f = qf();
    // 做题是全屏（q40，S.dzGo）：只放题和上一题 / 下一题，退出用顶上的 ×
    if (S.dzGo) {
      box.innerHTML = `<div id="quiz"></div>
        <div class="qnav" id="qnav"><button class="btn btn-ghost" type="button" id="prevQ">上一题</button><button class="btn btn-b" type="button" id="nextQ">下一题</button></div>`;
      $('#prevQ').onclick = prevQuestion;
      $('#nextQ').onclick = nextQuestion;
      buildList(); paintQuestion(); return;
    }
    // 平时：说明 + 范围 + 「接着做」+ 60 格（对的绿、错的红，点哪格从哪题开始）
    buildList();
    const all = S.idx.dzList, at = S.qMap[S.list[S.cur]];
    const go = !S.list.length ? ['这个范围没有题', '换个范围试试'] : c.done && at ? [`接着做第 ${at.dz} 题`, `这个范围 ${S.list.length} 道 · ${t[0]}`] : ['从第 1 题开始', `这个范围 ${S.list.length} 道，按 1～${c.n} 的顺序`];
    box.innerHTML = `<div class="filters wrapf sos-f" role="group" aria-label="救急选择题范围">${[['', `全部 ${c.n} 道`], ['fresh', '没做过的'], ['wrong', '做错的']].map(([k, l]) => `<button class="chip" type="button" data-fz="${k}" aria-pressed="${(f.mode || '') === k}">${l}</button>`).join('')}<button class="chip" type="button" id="fzAuto" aria-pressed="${!!prefs.auto}">⏩ 答对自动下一题</button>${c.done ? '<button class="chip" type="button" id="fzReset">🔁 全部重做</button>' : ''}</div>
      <button class="round-cta dz-go" type="button" id="dzGo" ${S.list.length ? '' : 'disabled'}><span class="ico">🚑</span><span class="t"><strong>${go[0]}</strong><small>${go[1]}</small></span>${icon('right')}</button>
      <div class="dz-grid" role="group" aria-label="${c.n} 道题，点哪道从哪道开始">${all.map(q => { const a = dzA()[q.id]; return `<button type="button" class="num${a ? (a[1] ? ' r' : ' w') : ''}${q.id === at?.id ? ' cur' : ''}" data-dz="${esc(q.id)}" aria-label="第 ${q.dz} 题${a ? (a[1] ? '，答对' : '，答错') : ''}">${q.dz}</button>`; }).join('')}</div>
      <details class="hint sos-intro"><summary><b>📘 题库介绍与使用说明</b></summary><div class="md">${S.d.sos.intro}</div></details>`;
    $$('[data-fz]', box).forEach(b => b.onclick = () => {
      f.mode = b.dataset.fz; save(); renderSos(panel);
      toast(f.mode === 'wrong' ? `救急里做错的：${S.list.length} 道 📕` : f.mode === 'fresh' ? `还没做的：${S.list.length} 道 ✏️` : `全部 ${S.list.length} 道，按 1～60 的顺序`, { bottom: true, ms: 2200 });
    });
    $('#fzAuto').onclick = e => { prefs.auto = !prefs.auto; savePrefs(); e.currentTarget.setAttribute('aria-pressed', prefs.auto); toast(prefs.auto ? '答对后 1 秒多自动跳下一题 ⏩ 答错的还是停下来给你看解析。' : '关掉了，答完自己点“继续”', { bottom: true, ms: 3000 }); };
    $('#dzGo').onclick = () => { S.dzGo = true; renderSos(panel); toQuiz(); };
    $('#fzReset')?.addEventListener('click', () => {
      confirmSheet(`${c.n} 道全部重做？🔁`, '<p>格子清空，从第 1 题开始重新做。</p><p>只清救急里这一遍的对错：错题本、复习安排、刷题栏的进度和正确率都不变。</p>', '清空，重新做', 'btn-c', '算了', () => {
        S.p.za = {}; S.p.lastZ = ''; f.mode = ''; save(); renderSos(panel); toast(`清空了，${c.n} 道从头来 💪`, { bottom: true, ms: 2200 });
      });
    });
    $('.dz-grid', box).onclick = e => {
      const b = e.target.closest('[data-dz]'); if (!b) return;
      S.p.lastZ = b.dataset.dz; if (f.mode) f.mode = ''; // 点的那题可能不在当前范围里，换回全部
      S.dzGo = true; save(); renderSos(panel); toQuiz();
    };
  }

  /* ═════════════ 主观题（背诵） ═════════════ */
  /* 背诵（q11 加要点打勾）：答案里第一层编号的每一条是一个要点，背完翻开对答案，写出来的就勾上。
     全勾上算背会；只勾了一部分，明天再出现在“今天该再背”里（再背时勾选清空重来），复习全勾上就进下一轮。
     q22：跟考点卡一样三级打分、按 CGAPS 遗忘曲线排（1、2、4、7、15 天），另有乱序抽题。 */
  /* 三档优先级（q25，2026-11-05 心理学）：题目带 tier A/B/C；S.p.sjt 是背诵栏和乱序抽题共用的范围（'' 全部、'A'、'AB'、'C'） */
  const TIER = { A: 'A 必背', B: 'B 背条目', C: 'C 认得就行' };
  const TIER_SCOPE = [['', '全部'], ['A', 'A 必背'], ['AB', 'A + B'], ['C', '只看 C']];
  /* 押题包（q32，2026-11-20 神经）：数据带 d.ya，题目带 ya Y 押题 / S 顺带 / B 备胎；同样用 S.p.sjt，'Y' = 只看押题 */
  const YA = { Y: '🎯 押题', S: '🎯 顺带', B: '备胎' };
  const YA_SCOPE = [['', '全部'], ['Y', '🎯 只看押题']];
  /* 核心速背：数据带 d.core，题目带 core SL / SJ / A；同样用 S.p.sjt */
  // 档名取自速背文件的标题（d.core.names，病理第一档是「S级病例」）：'S级病例' → 'S·病例'
  const coreName = k => (S.d.core?.names?.[k] || { SL: 'S级论述', SJ: 'S级简答', A: 'A级精选' }[k]).replace('级', '·');
  const CORE_SCOPE = () => [['', '全部'], ['C', `⚡ ${S.d.core ? S.d.core.n : ''}道核心速背`], ['SL', coreName('SL')], ['SJ', coreName('SJ')], ['A', coreName('A')]];
  const hasYa = () => !!S.d.ya;
  const hasCore = () => !!S.d.core;
  const hasTier = () => hasYa() || hasCore() || S.d.subjective.groups.some(g => g.items.some(i => i.tier));
  const scopes = () => S.p.tab === 4 ? CORE_SCOPE().slice(1) : hasYa() ? YA_SCOPE : hasCore() ? CORE_SCOPE() : TIER_SCOPE;
  const curScope = () => S.p.tab === 4 ? (S.p.sjz || 'C') : S.p.sjt;
  const inScope = (it, v) => !v || (v === 'Y' ? !!it.ya : v === 'C' ? !!it.core : hasCore() ? it.core === v : !it.tier || v.includes(it.tier));
  const inTier = it => !hasTier() || inScope(it, curScope());
  const tierTag = it => (it.tier ? `<span class="tier t-${it.tier}">${TIER[it.tier]}</span>` : '') + (it.ya ? `<span class="tier ya-${it.ya}">${YA[it.ya]}</span>` : '') + (it.core ? `<span class="tier core-${it.core}">⚡ ${coreName(it.core)}</span>` : '');
  const tierChips = (id, items) => hasTier() ? `<div class="filters wrapf tier-f" id="${id}" role="group" aria-label="按优先级挑">${scopes().map(([v, l]) => `<button class="chip" type="button" data-t="${v}" aria-pressed="${(curScope() || '') === v}">${l} <span class="n num">${items.filter(it => inScope(it, v)).length}</span></button>`).join('')}</div>` : '';
  // 核心速背的说明（顶部介绍、各组说明）：第一次进来展开，之后默认收起；这次打开期间点开 / 收起的状态记在 S.coreOpen
  function coreFold() {
    if (S.coreOpen === undefined) { S.coreOpen = !prefs.coreSeen; if (!prefs.coreSeen) { prefs.coreSeen = true; savePrefs(); } }
    return S.coreOpen;
  }
  function coreHTML(allIt, got, due) {
    const all = allIt.filter(i => i.core), sl = all.filter(i => i.core === 'SL'), sj = all.filter(i => i.core === 'SJ'), a = all.filter(i => i.core === 'A');
    const n = arr => arr.filter(i => got.has(i.id)).length;
    const dueN = all.filter(i => due.has(i.id)).length;
    return `<section class="ya-box"><details class="fold core-intro"${coreFold() ? ' open' : ''}><summary><b>⚡ 核心速背说明</b></summary><div class="md">${S.d.core.intro}</div></details>
      <div class="ya-prog"><span>${coreName('SL').replace('·', '级')} <b class="num">${n(sl)} / ${sl.length}</b></span><span>S级简答 <b class="num">${n(sj)} / ${sj.length}</b></span><span>A级精选 <b class="num">${n(a)} / ${a.length}</b></span><span>合计 <b class="num">${n(all)} / ${all.length}</b></span>${dueN ? `<span>今日待复习 <b class="num">${dueN}</b></span>` : ''}</div></section>`;
  }
  // 押题包顶部：说明 + 押题背会进度 + 填空 20 句（加粗词遮住，点一下露出）
  function yaHTML(allIt, got) {
    const ya = S.d.ya, core = allIt.filter(i => i.ya === 'Y'), sjd = core.filter(i => /^S/.test(i.id)), mj = core.filter(i => !/^S/.test(i.id));
    const n = a => a.filter(i => got.has(i.id)).length;
    return `<section class="ya-box"><div class="md">${ya.intro}</div>
      <div class="ya-prog"><span>简答押题 背会 <b class="num">${n(sjd)} / ${sjd.length}</b></span><span>名解押题 背会 <b class="num">${n(mj)} / ${mj.length}</b></span></div>
      <details class="ya-fill" open><summary><b>✍️ 填空押题 ${ya.n.fill} 句</b><small>灰条是要填的词，先想再点开</small></summary>
        <div class="acts"><button class="btn btn-ghost sm" type="button" id="yaShow">全部露出</button></div><div class="md">${ya.fill}</div></details></section>`;
  }
  function renderSubj(panel) {
    syncFocus();
    if (S.deck?.kind === 'subj' && S.p.tab === deckTab(S.deck)) { renderSDeck(panel); return; }
    const sj = S.d.subjective, got = new Set(S.p.got), sos = S.p.tab === 4;
    const mine = i => i.id && (!sos || i.core); // 救急栏：只要核心速背
    const allIt = sj.groups.flatMap(g => g.items.filter(mine));
    const all = allIt.map(i => i.id);
    const n = all.filter(id => got.has(id)).length;
    const ids = new Set(all), due = new Set(dueKeys(S.p.sdue).filter(id => ids.has(id)));
    if (!due.size) S.subjDue = false;
    const only = S.subjDue;
    const groups = sj.groups.map(g => ({ g, items: g.items.filter(it => (!sos || it.core) && (!only || due.has(it.id)) && (only || inTier(it))) })).filter(x => x.items.length);
    const coreV = !only && hasCore() && ['C', 'SL', 'SJ', 'A'].includes(curScope());
    panel.innerHTML = `
      ${due.size ? `<button class="review-cta" type="button" id="sjDue" aria-pressed="${only}"><span class="ico">📅</span><span class="t"><strong>${only ? '正在看：' : ''}今天该再背 <span class="num">${due.size}</span> 道</strong><small>${only ? '点这里回到全部题目' : '按遗忘曲线排的：背会的隔 1、2、4、7、15 天再背，模糊的明天重来'}</small></span>${icon('right')}</button>` : ''}
      ${only ? '' : `<button class="deck-cta" type="button" id="sDeckBtn"><span class="ico">🎲</span><span class="t"><strong>乱序抽题</strong><small>一道一道抽，先背一遍再对答案，按勾的要点打分</small></span>${icon('right')}</button>`}
      <div class="subj-top"><span class="got">已背会 <span class="num" id="gotN">${n}</span> / ${all.length}</span><button class="btn btn-ghost sm" type="button" id="openAll">答案全部展开</button></div>
      ${only ? '' : tierChips('tierF', allIt)}
      ${!only && hasYa() && S.p.sjt === 'Y' ? yaHTML(allIt, got) : ''}
      ${coreV ? coreHTML(allIt, got, due) : ''}
      ${only ? '' : `<details class="hint"><summary><b>这些题怎么背？</b></summary><div class="md">${sj.intro || ''}${HOW_SUBJ}</div></details>`}
      ${groups.map(({ g, items }) => `<h2 class="group-title">${esc(g.title)}</h2>${g.note && !only ? (coreV ? `<details class="fold group-note"${coreFold() ? ' open' : ''}><summary><b>本组说明</b></summary><div class="md">${g.note}</div></details>` : `<div class="group-note md">${g.note}</div>`) : ''}
        <div class="sq-list">${items.map(it => `<article class="sq${got.has(it.id) ? ' got' : ''}${due.has(it.id) ? ' due' : ''}" data-id="${esc(it.id)}">
          ${it.id ? `<span class="sid num">${esc(it.id)}</span>` : ''}${due.has(it.id) ? '<span class="badge b-warn">今天再背</span>' : ''}<span class="mslot">${it.id && !due.has(it.id) ? memTag(S.p.sdue, S.p.got, it.id) : ''}</span>${tierTag(it)}${hasCore() && it.freq ? `<span class="badge">考过 ${it.freq} 期</span>` : ''}<h3>${esc(it.title)}</h3>
          ${it.q ? `<div class="md sq-q">${it.q}</div>` : ''}
          <button class="btn btn-ghost reveal" type="button">${icon('eye')}先背一遍，再点开看答案</button>
          <div class="ans"><div class="md">${it.html}</div>
            <div class="acts"><button class="btn btn-ghost sm" type="button" data-fold>收起答案</button>${it.id ? `${miniRateHTML('data-sr')}<span class="pt-n" hidden></span>` : ''}</div></div>
        </article>`).join('')}</div>`).join('')}`;
    // 给要点编号、恢复上次勾的
    $$('.sq', panel).forEach(sq => {
      const id = sq.dataset.id, pts = $$(':scope > .ans > .md > ol > li:not(.flag-li)', sq);
      if (!id || pts.length < 2) return;
      const on = new Set(S.p.sp[id] || []);
      pts.forEach((li, i) => { li.classList.add('pt'); li.dataset.pt = i; li.classList.toggle('ck', on.has(i)); li.setAttribute('role', 'checkbox'); li.setAttribute('aria-checked', on.has(i)); li.tabIndex = 0; });
      sq.classList.add('has-pt'); paintPt(sq);
    });
    $$('details.fold', panel).forEach(d => d.addEventListener('toggle', () => S.coreOpen = d.open));
    let allOpen = false;
    $('#openAll').onclick = () => { allOpen = !allOpen; $$('.sq', panel).forEach(s => s.classList.toggle('open', allOpen)); $('#openAll').textContent = allOpen ? '答案全部收起' : '答案全部展开'; };
    $('#sjDue')?.addEventListener('click', () => { S.subjDue = !S.subjDue; renderSubj(panel); scrollTo({ top: barTop() }); });
    // 救急栏的乱序抽题就在救急栏里抽，范围用救急里选的档位（S.p.sjz）
    $('#sDeckBtn')?.addEventListener('click', openSDeckPick);
    $$('#tierF .chip', panel).forEach(c => c.onclick = () => { if (sos) S.p.sjz = c.dataset.t; else S.p.sjt = c.dataset.t; save(); renderSubj(panel); paintSosSeg(); scrollTo({ top: barTop() }); });
    const yf = $('.ya-fill', panel);
    if (yf) {
      yf.addEventListener('click', e => { const b = e.target.closest('.md b'); if (b) b.classList.toggle('shown'); });
      $('#yaShow').onclick = e => { const on = e.currentTarget.textContent === '全部露出'; $$('.md b', yf).forEach(b => b.classList.toggle('shown', on)); e.currentTarget.textContent = on ? '重新遮住' : '全部露出'; };
    }
    const paintSq = sq => {
      const id = sq.dataset.id, on = S.p.got.includes(id);
      sq.classList.toggle('got', on);
      const due = sq.classList.contains('due') && dueAt(S.p.sdue, id) <= Date.now();
      $('.mslot', sq).innerHTML = due ? '' : memTag(S.p.sdue, S.p.got, id);
      $('#gotN').textContent = all.filter(x => S.p.got.includes(x)).length;
    };
    // 三级打分（q22）：quiet 是要点全勾上自动算的，不另弹撤销
    const sjRate = (sq, k, btn, quiet) => {
      const id = sq.dataset.id, before = [S.p.sdue[id]?.slice(), S.p.got.includes(id)];
      const d = rateMem(S.p.sdue, S.p.got, id, k); if (d) logDay(S.p, 'got', d);
      save(); paintSq(sq);
      const nd = S.p.sdue[id], n = all.filter(x => S.p.got.includes(x)).length;
      if (d > 0) {
        const r = (btn || sq).getBoundingClientRect(); confetti(r.left + r.width / 2, r.top, 12, 160);
        if (n === all.length) setTimeout(() => showCheer('🎓', '全部背会了！', `${all.length} 道主观题都过了一遍，考场上写出来就是分。`, 'var(--p)', 'var(--y)', true), 400);
        else if (n % 10 === 0) { toast(`已经背会 ${n} 道了，记忆力满分 🧠`, { y: true }); return; }
      }
      const msg = k === 2 ? (nd ? `${quiet ? '要点全勾上了 ✓ ' : '背会了 ✓ '}${againText(nd, '再背一次')}` : '五轮都过了，这题背牢了 🎓') : `${againText(nd, '再背这题 📅')}`;
      if (quiet) { toast(msg, { bottom: true, ms: 2400 }); return; }
      toast(msg, { bottom: true, ms: 3600, action: ['撤销', () => {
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
      // 按翻开前的复习安排算（一条条勾的中途不算数）：全勾上——到期的进下一轮，没排过的不用排；勾了一部分——明天再背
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
        // 到了该再背的日子：勾选清空，重新对一遍
        if (sq.classList.contains('due') && S.p.sp[sq.dataset.id]?.length) { S.p.sp[sq.dataset.id] = []; $$('.pt', sq).forEach(x => { x.classList.remove('ck'); x.setAttribute('aria-checked', false); }); save(); paintPt(sq); }
        sq.classList.add('open');
      }
      // 收起：点“收起答案”，或者答案开着时点卡片上半部分（题号、标题、题干；选字的时候不算）
      else if (e.target.closest('[data-fold]') || (sq.classList.contains('open') && !e.target.closest('.ans, a, button') && !String(getSelection())))
        { sq.classList.remove('open'); if (sq.getBoundingClientRect().top < 0) sq.scrollIntoView({ block: 'start' }); }
      else if (e.target.closest('[data-sr]')) { const b = e.target.closest('[data-sr]'); sjRate(sq, +b.dataset.r, b); }
    };
    panel.onkeydown = e => { const li = e.target.closest?.('li.pt'); if (li && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); togglePt(li); } };
    tblFadeAll(panel);
  }
  /* ───── 背诵乱序抽题（q22）：同考点抽卡——先看题背一遍，翻开对答案勾要点，按勾的条数打分（全勾 = 记住了，勾一部分 = 模糊，一条没勾 = 没想起来）───── */
  const sjItems = () => S.idx.subjItems;
  function openSDeckPick() {
    const items = sjItems().filter(x => inTier(x.it)), got = new Set(S.p.got), ids = new Set(items.map(x => x.key));
    const nDue = dueKeys(S.p.sdue).filter(id => ids.has(id)).length, nNot = items.filter(x => !got.has(x.key)).length;
    const gs = S.d.subjective.groups.map((g, gi) => [g, gi, g.items.filter(i => i.id && inTier(i)).length]).filter(x => x[2]);
    const nWeak = crunch() ? weakKeys(S.p.sdue, S.p.got).filter(id => ids.has(id)).length : 0;
    openSheet(`<h2 id="sheetTitle">抽哪些题？🎲</h2><p>先看题目背一遍，再翻开对答案：写出来的要点勾上，按勾的条数打分，背会的按遗忘曲线隔几天再抽。</p>${crunch() ? crunchHint() : ''}
      ${hasTier() ? `<p class="tier-l">先挑档位：</p>${tierChips('dkTier', sjItems().map(x => x.it))}` : ''}
      <div class="pick-list">
        ${nWeak ? `<button class="pick" type="button" data-dk="weak" data-focus><b>⚡ 该再背的 + 不熟的</b><small>${nWeak} 道</small></button>` : ''}
        ${nDue ? `<button class="pick" type="button" data-dk="due" ${nWeak ? '' : 'data-focus'}><b>今天该再背的</b><small>${nDue} 道</small></button>` : ''}
        <button class="pick" type="button" data-dk="not" ${nDue ? '' : 'data-focus'} ${nNot ? '' : 'disabled'}><b>还没背会的</b><small>${nNot ? `${nNot} 道` : '全都背会了 🎓'}</small></button>
        <button class="pick" type="button" data-dk="all"><b>全部</b><small>${items.length} 道</small></button>
        ${gs.length > 1 ? `<div class="pick pick-ch"><b>只抽一组</b><span class="sel"><select id="dkCh" aria-label="选一组">${gs.map(([g, gi, n]) => `<option value="${gi}">${esc(g.title)}（${n}）</option>`).join('')}</select></span><button class="btn btn-y sm" type="button" data-dk="ch">抽这组</button></div>` : ''}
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
    if (!list.length) { toast('这个范围没有题可以抽 (・_・;)'); return; }
    const g = mode === 'ch' ? S.d.subjective.groups[+gi] : null;
    S.deck = { kind: 'subj', sos: S.p.tab === 4, keys: mix(list.map(x => x.key)), i: 0, open: false, n: [0, 0, 0], again: {}, ck: [], mode, ch: gi,
      label: (mode === 'due' ? '今天该再背的' : mode === 'weak' ? '该再背的 + 不熟的' : mode === 'all' ? '全部' : g ? g.title : '还没背会的') + (hasTier() && curScope() ? ` · ${scopes().find(x => x[0] === curScope())?.[1] || ''}` : '') };
    renderSDeck($('#panel'));
    scrollTo({ top: barTop(), behavior: calm ? 'auto' : 'smooth' });
  }
  const sugLevel = (k, n) => k === n ? 2 : k ? 1 : 0;
  function paintSug() {
    const D = S.deck, b = $('#sugGo'); if (!b) return;
    const n = $$('.deck-card .pt').length, k = D.ck.length, lv = sugLevel(k, n);
    b.innerHTML = [`一条没勾 → 😵 没想起来`, `勾了 <span class="num">${k} / ${n}</span> 条 → 🤔 有点模糊`, `全勾上了 → ✅ 记住了`][lv];
    b.className = `btn sug-go s${lv}`; b.dataset.r = lv;
  }
  function renderSDeck(panel) {
    syncFocus();
    const D = S.deck, map = S.idx.subjByKey;
    D.keys = D.keys.filter(k => map.has(k));
    let body;
    if (D.i >= D.keys.length) body = deckEndHTML(D, '道', S.p.sdue);
    else {
      const x = map.get(D.keys[D.i]), left = D.keys.length - D.i, again = D.again[x.key];
      body = `<div class="deck-stack${left > 1 ? ' l1' : ''}${left > 2 ? ' l2' : ''}"><article class="sq deck-card${D.open ? ' open' : ''}" data-id="${esc(x.key)}">
        <small class="deck-ch">${esc(x.g.title)}${again ? '　<span class="again">刚才没想起来，再来一次</span>' : ''}</small>
        <span class="sid num">${esc(x.key)}</span>${memTag(S.p.sdue, S.p.got, x.key)}${tierTag(x.it)}<h3>${esc(x.it.title)}</h3>
        ${x.it.q ? `<div class="md sq-q">${x.it.q}</div>` : ''}
        ${D.open ? `<div class="ans"><div class="md">${x.it.html}</div></div>` : `<button class="deck-flip" type="button" id="deckFlip">先在心里背一遍 🤔<b>点我对答案</b></button>`}
      </article></div>
      ${D.open ? '<button class="btn sug-go" type="button" id="sugGo" hidden></button>' : ''}${deckNavHTML(D, '道', '跳过这道')}`;
    }
    panel.innerHTML = deckShellHTML('回到题目列表', D, body);
    tblFadeAll(panel);
    // 要点编号：有两条以上要点的，勾选后按勾的条数给建议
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
    if ($$('.deck-card .pt').length) S.p.sp[id] = D.ck.slice(); // 列表里也看得到这次勾了哪几条
    const d = rateMem(S.p.sdue, S.p.got, id, k); if (d) logDay(S.p, 'got', d);
    if (k === 0 && (D.again[id] || 0) < 2) { D.again[id] = (D.again[id] || 0) + 1; D.keys.push(id); }
    D.n[k]++; save();
    deckMove(1);
  }
  function paintPt(sq) {
    const pts = $$('.pt', sq), k = pts.filter(x => x.classList.contains('ck')).length, el = $('.pt-n', sq);
    if (!el || !pts.length) return;
    el.hidden = false; el.innerHTML = `勾了 <b class="num">${k}</b> / ${pts.length} 条`;
    el.classList.toggle('full', k === pts.length);
  }

  /* ═════════════ 自主期末测试 ═════════════ */
  const examEl = $('#exam');
  let E = null; // 当前测试
  const examKey = () => progressKey(S.slug) + ':exam' + (S.d?.exam?.ver ? ':' + S.d.exam.ver : ''); // 卷子改过题号就换 ver，旧作答不套用
  function choiceQs(ex) { return ex.parts.flatMap(p => p.qs.filter(q => q.opts.length).map(q => ({ q, score: p.score || 1 }))); }
  function openExamStart() {
    hideVerdict();
    const ex = S.d.exam, saved = store.get(examKey(), null);
    const nChoice = choiceQs(ex).length;
    const unfinished = saved && !saved.sub, answered = unfinished ? Object.keys(saved.ans || {}).length : 0;
    openSheet(`<h2 id="sheetTitle">${esc(ex.title || '自主期末测试')}</h2>
      <div class="exam-intro"><div class="md">${ex.intro}</div></div>
      <p>单选做完交卷自动判分；主观题写在草稿纸上，交卷后对照参考答案自己估分，这里不算分。${ex.minutes ? `建议 ${ex.minutes} 分钟，到点会提醒你 ⏰ 但不会强行收卷。` : ''}</p>
      <div class="acts">${unfinished
        ? `<button class="btn btn-p" type="button" id="exResume" data-focus>接着做（已答 ${answered} / ${nChoice}）</button><button class="btn btn-ghost" type="button" id="exNew">重新开始</button>`
        : `<button class="btn btn-p" type="button" id="exNew" data-focus>开始答题 ✍️</button>${saved && saved.sub ? `<button class="btn btn-ghost" type="button" id="exLast">看上次的结果（单选 ${S.p.examLast ? `${S.p.examLast.score}/${S.p.examLast.total}` : ''}）</button>` : `<button class="btn btn-ghost" type="button" data-close>再准备一下</button>`}`}</div>`);
    const fresh = () => startExam({ ans: {}, start: Date.now(), sub: false, alarmed: false });
    $('#exResume')?.addEventListener('click', () => { closeSheet(); startExam(saved); });
    $('#exLast')?.addEventListener('click', () => { closeSheet(); startExam(saved); });
    $('#exNew').onclick = () => {
      // 没交卷又答过题，重新开始前再确认一次（r16）
      if (!answered) { closeSheet(); fresh(); return; }
      openSheet(`<h2 id="sheetTitle">真的重新开始？🤔</h2><p>上次已经答了 ${answered} 道，重新开始会清掉这些作答。</p><div class="acts"><button class="btn btn-c" type="button" id="exWipe">清掉，重新开始</button><button class="btn btn-ghost" type="button" id="exBack" data-focus>不了，接着做</button></div>`);
      $('#exWipe').onclick = () => { closeSheet(); fresh(); };
      $('#exBack').onclick = () => { closeSheet(); startExam(saved); };
    };
  }
  function resumeExamIfNeeded() {
    const saved = store.get(examKey(), null);
    if (saved && !saved.sub && Object.keys(saved.ans || {}).length && !ss.get('study:examAsk:' + S.slug)) {
      ss.set('study:examAsk:' + S.slug, '1');
      setTimeout(() => toast('上次的模拟卷还没交 📝 要接着做吗？', { action: ['接着做', () => startExam(saved)], ms: 7000 }), 900);
    }
  }
  const fmt = s => `${String(Math.floor(Math.abs(s) / 60)).padStart(2, '0')}:${String(Math.abs(s) % 60).padStart(2, '0')}`;
  function startExam(state) {
    const ex = S.d.exam;
    E = Object.assign({ ans: {}, start: Date.now(), sub: false, alarmed: false }, state);
    store.set(examKey(), strip(E));
    examEl.innerHTML = `<div class="etop"><div class="wrap">
        <button class="icon-btn" type="button" id="exClose" aria-label="离开测试">${icon('x')}</button>
        <div class="prog"><i id="exProg"></i></div>
        <span class="timer num" id="timer" role="timer">${fmt((ex.minutes || 0) * 60)}</span></div></div>
      <div class="ebody" id="ebody"><div class="wrap" id="exBody"></div></div>
      <div class="efoot" id="exFoot"><div class="wrap">
        <button class="btn btn-ghost" type="button" id="exGrid">${icon('grid')}答题卡</button>
        <button class="btn btn-p" type="button" id="exSubmit">交卷</button></div></div>`;
    rememberFocus(); examEl.classList.add('on'); document.body.style.overflow = 'hidden'; pushLayer();
    paintExam();
    // 回到上次看到的位置；滚动时记下来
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
    openSheet(`<h2 id="sheetTitle">先离开一下？🚪</h2><p>作答会保存在这台手机上，回来可以接着做。计时不会暂停哦 ⏱️</p><div class="acts"><button class="btn btn-p" type="button" data-close data-focus>继续答题</button><button class="btn btn-ghost" type="button" id="exLeave">先离开</button></div>`);
    $('#exLeave').onclick = () => { closeSheet(); closeExam(); };
  }
  function closeExam() { if (!examEl.classList.contains('on')) return; clearInterval(E?.tmr); examEl.classList.remove('on'); document.body.style.overflow = ''; if (S) renderSubjectCta(); releaseLayer(); }
  function renderSubjectCta() {
    const last = S.p.examLast, small = $('#openExam small');
    if (small) small.textContent = examSummary(S.d.exam) + (last ? `，上次单选 ${last.score}/${last.total}` : '');
  }
  function tick() {
    if (!E || E.sub) return;
    const ex = S.d.exam, left = (ex.minutes || 0) * 60 - Math.floor((Date.now() - E.start) / 1000);
    const t = $('#timer'); if (!t) return;
    if (!ex.minutes) { t.textContent = fmt(Math.floor((Date.now() - E.start) / 1000)); return; }
    t.textContent = (left < 0 ? '+' : '') + fmt(left);
    t.classList.toggle('over', left < 0);
    if (left <= 0 && !E.alarmed) { E.alarmed = true; store.set(examKey(), strip(E)); toast(`建议用时 ${ex.minutes} 分钟到了 ⏰ 没做完可以接着做，做完再交卷。`, { y: true, ms: 7000 }); }
  }
  // top：在卷子里看到哪儿了；end / added：交卷时间和收进错题本的题数（交卷后整份留着，能回看，r16）
  const strip = e => ({ ans: e.ans, start: e.start, sub: e.sub, alarmed: e.alarmed, top: e.top || 0, end: e.end, added: e.added });
  function paintExam() {
    const ex = S.d.exam, cq = choiceQs(ex);
    let h = '';
    if (E.sub) {
      const right = cq.filter(({ q }) => E.ans[q.n] === q.ans), wrong = cq.filter(({ q }) => E.ans[q.n] != null && E.ans[q.n] !== q.ans);
      const score = right.reduce((n, x) => n + x.score, 0), total = cq.reduce((n, x) => n + x.score, 0);
      const used = Math.floor(((E.end || Date.now()) - E.start) / 1000);
      h += `<div class="result"><small>单选得分</small><div class="big"><strong class="num">${+score.toFixed(1)}</strong><span class="num">/ ${+total.toFixed(1)}</span></div>
        <div class="row"><span>答对 ${right.length}</span><span>答错 ${wrong.length}</span><span>没做 ${cq.length - right.length - wrong.length}</span><span>用时 ${fmt(used)}</span></div>
        <p>${ex.parts.some(p => p.qs.some(q => !q.opts.length)) ? '主观题请对照下面的参考答案自己估分，这里不算分。' : ''}${E.added ? `做错的 ${E.added} 道真题已经收进错题本。` : ''}</p></div>`;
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
          if (E.sub) h += `<div class="exp"><b>${a === q.ans ? '答对了' : a == null ? '没做' : '答错了'}，正确答案 ${L5[q.ans]}。</b>${q.ex || ''}${q.src ? `<span class="src">${q.src}</span>` : ''}</div>`;
        } else {
          h += E.sub ? `<div class="exp"><b>参考答案${q.ref ? ' ' + q.ref : ''}：</b>${q.ex || '见背诵栏目。'}${q.src ? `<span class="src">${q.src}</span>` : ''}</div>`
            : `<div class="draft">写在草稿纸上，交卷后对照参考答案。</div>`;
        }
        h += '</article>';
      }
    }
    if (E.sub && ex.tip) h += `<div class="hint md">${ex.tip}</div><button class="btn btn-p" type="button" id="exAgain" style="width:100%;margin-top:6px">再做一遍</button>`;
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
    if (E.sub) { clearInterval(E.tmr); $('#timer').textContent = '已交卷'; $('#timer').classList.remove('over'); }
  }
  function examGrid() {
    const cq = choiceQs(S.d.exam);
    // 按部分列出全部题号，主观题也能直接跳过去（r16）
    openSheet(`<h2 id="sheetTitle">答题卡</h2><p>单选已答 ${Object.keys(E.ans).length} / ${cq.length}，点题号跳过去。</p>
      <div id="egrid">${S.d.exam.parts.map(p => `<h3 class="grid-part">${esc(p.title.replace(/（.*$/, ''))}</h3><div class="qgrid">${p.qs.map(q => `<button type="button" class="num ${!q.opts.length ? 's' : E.ans[q.n] != null ? 'd' : ''}" data-n="${q.n}">${q.n}</button>`).join('')}</div>`).join('')}</div>`);
    sheet.querySelector('#egrid').onclick = e => { const b = e.target.closest('[data-n]'); if (!b) return; closeSheet(); $('#eq' + b.dataset.n)?.scrollIntoView({ block: 'start' }); };
  }
  function trySubmit() {
    const cq = choiceQs(S.d.exam), left = cq.length - Object.keys(E.ans).length;
    if (left > 0) confirmSheet(`还有 ${left} 道单选没做 👀`, '<p>没做的按错算。要先回去补完吗？</p>', '就这样交卷', 'btn-ghost', '回去补完', submitExam);
    else submitExam();
  }
  function submitExam() {
    E.sub = true; E.end = Date.now();
    const cq = choiceQs(S.d.exam);
    const right = cq.filter(({ q }) => E.ans[q.n] === q.ans);
    const score = right.reduce((n, x) => n + x.score, 0), total = cq.reduce((n, x) => n + x.score, 0);
    S.p.examLast = { score: +score.toFixed(1), total: +total.toFixed(1), at: Date.now() };
    // 做错的真题收进刷题区的错题本（测试卷里的改编题没有对应题号，不收）
    let added = 0;
    for (const { q } of cq) {
      if (E.ans[q.n] == null) continue; // 没做的题不算做错，不收进错题本（r17）
      const right = E.ans[q.n] === q.ans;
      for (const tok of plain(q.src || '').match(/[A-Z]*\d*-?[A-Z]?\d+(?:-[A-Z]?\d+)?/g) || []) {
        if (!S.qMap[tok] || S.qMap[tok].st === 'stop') continue;
        if (right) { S.p.wrong = S.p.wrong.filter(x => x !== tok); schedRight(S.p, tok); } // 模拟卷里做对了，也移出错题本（r16）
        else { schedWrong(S.p, tok); S.p.miss[tok] = (S.p.miss[tok] || 0) + 1; if (!S.p.wrong.includes(tok)) { S.p.wrong.push(tok); added++; } } // 做错的明天进今日复习（r20）
        break;
      }
    }
    E.added = added;
    logDay(S.p, 'n', 0); S.p.log[dayKey()].ex = [S.p.examLast.score, S.p.examLast.total]; // 收工卡上写一笔（r20）
    save(); store.set(examKey(), strip(E));
    paintExam(); paintStats(false); $('#ebody').scrollTop = 0;
    const pct = total ? Math.round(score / total * 100) : 0;
    const m = pct === 100 ? ['满分！💯', '一道没错，这一套已经完全拿下了。', 'var(--y)', 'var(--p)', true]
      : pct >= 90 ? ['学霸本霸 😎', '只错了零星几道，看完解析就是满分。', 'var(--y)', 'var(--p)', true]
      : pct >= 80 ? ['稳了 👍', '大部分都会了，错的几道再看一眼解析。', 'var(--m)', 'var(--y)', true]
      : pct >= 60 ? ['及格了 🙂', '基础已经打好，把错题弄懂还能再涨一截。', 'var(--b)', 'var(--y)', false]
      : ['先别慌 🫂', '这次就当摸底，看完解析，下一遍会好很多。', 'var(--c)', 'var(--b)', false];
    setTimeout(() => showCheer(`${pct}<small>分</small>`, m[0], `单选折合百分制。${m[1]}`, m[2], m[3], m[4], '看解析'), 350);
  }

  /* ═════════════ 启动 ═════════════ */
  // 首页科目卡 ↔ 科目页大色块：用浏览器自带的页面过渡，卡片变形成色块、科目名飞过去（q10）
  let vtFrom = null;
  document.addEventListener('click', e => { vtFrom = e.target.closest?.('a.subject') || null; }, true);
  // 按下科目卡就先下载这科资料，抬手时多半已经到了
  const subjJSON = slug => `/study-data/${slug}.json`;
  document.addEventListener('pointerdown', e => {
    const a = e.target.closest?.('a.subject');
    if (a) getJSON(subjJSON(decodeURIComponent(a.getAttribute('href').slice(1)))).catch(() => {});
  }, true);
  let homeY = 0; // 首页滚到哪儿，从科目回来时回到原处
  const vtName = (box, title) => { if (box) box.style.viewTransitionName = 'subj-card'; if (title) title.style.viewTransitionName = 'subj-title'; };
  async function route() {
        // 网址 #科目/栏目（q40）：同一科里只是换栏目（按返回、前进），不重画整页
    const [slug, sub] = decodeURIComponent(location.hash.slice(1)).split('/'), tab = tabOf(sub);
    const prev = document.body.dataset.subject || '';
    if (slug && slug === prev && S?.slug === slug && $('#tabbar')) { hideVerdict(); if (tab !== S.p.tab) setTab(tab, true); return; }
    closeSheet(); closeCheer(); hideVerdict(); const v = ++visit;
    if (examEl.classList.contains('on')) closeExam();
    if (slug && !prev) homeY = scrollY;
    const go = () => slug ? renderSubject(slug, false, tab) : (renderHome(), scrollTo(0, homeY));
    // 大色块只在概览里（q40）：直接进某个栏目、或从栏目回首页时没有色块可变形，照常直接跳
    const from = vtFrom, fromHome = slug && !prev && from?.isConnected && tab < 0, toHome = !slug && prev && $('#hero') && !$('#ov')?.hidden;
    vtFrom = null;
    if (calm || !document.startViewTransition || (!fromHome && !toHome)) { go(); return; }
    // 第一次点开某科时资料还没下载：先等资料到了再起过渡。过渡期间页面是冻住的，
    // 在里面等下载会卡住、还只能变形成骨架屏（看着就是没动画）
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
    try { INDEX = await getJSON('/study-data/index.json'); }
    catch (_) {
      app.innerHTML = `<div class="wrap"><div class="empty"><big>📡</big>没连上网 (；′⌒｀) 复习资料没加载出来。<br>联网后刷新一下就好。<br><br><button class="btn btn-b" type="button" onclick="location.reload()">刷新试试</button></div></div>`;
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
