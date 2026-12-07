(() => {
const $ = s => document.querySelector(s), app = $('#app');
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d } catch { return d } }, set(k, v) { localStorage.setItem(k, JSON.stringify(v)) } };
const esc = s => s.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
let catalog = null; const cache = {};
async function j(u) { const r = await fetch(u); if (!r.ok) throw new Error(u); return r.json() }
async function course(id) { return cache[id] ??= await j(`c-${id}.json`) }
const prog = () => store.get('progress', {});
const doneCount = (id, n) => (prog()[id] || []).length / Math.max(n, 1);

document.documentElement.dataset.theme = store.get('theme', 'dark');
$('#themeBtn').onclick = () => { const t = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'; document.documentElement.dataset.theme = t; store.set('theme', t) };

async function home() {
  const total = catalog.courses.reduce((a, c) => a + c.lessons, 0);
  const done = Object.values(prog()).reduce((a, l) => a + l.length, 0);
  app.innerHTML = `<section class="hero"><h1>تعلّم الكهرباء من الصفر للاحتراف</h1>
  <p>مسارات عملية تفاعلية: من الكهرباء المنزلية إلى الكلاسيك كنترول والـ PLC والـ KNX والمنازل الذكية والكهرباء البحرية. كل درس فيه شرح وتجربة واختبار.</p></section>
  <div class="stats"><div class="stat"><b>${catalog.courses.length}</b>دورات</div><div class="stat"><b>${total}</b>دروس</div><div class="stat"><b>${done}</b>دروس أنجزتها</div></div>
  <div class="grid">${catalog.courses.map(c => `<a class="card" href="#/c/${c.id}"><div class="ic">${c.icon}</div><h3>${c.title}</h3><p>${c.summary}</p><span class="tag">${c.level}</span> <span class="tag">${c.lessons} دروس</span><div class="bar"><i style="width:${Math.round(doneCount(c.id, c.lessons) * 100)}%"></i></div></a>`).join('')}</div>`;
}

function block(b, i) {
  if (b.t === 'h') return `<h3>${b.x}</h3>`;
  if (b.t === 'p') return `<p>${b.x}</p>`;
  if (b.t === 'list') return `<ul>${b.x.map(x => `<li>${x}</li>`).join('')}</ul>`;
  if (b.t === 'note') return `<div class="note">💡 ${b.x}</div>`;
  if (b.t === 'warn') return `<div class="warn">⚠️ ${b.x}</div>`;
  if (b.t === 'widget') return `<div class="widget" data-w="${b.x}"></div>`;
  return '';
}

const widgets = {
  ohm(el) {
    el.innerHTML = `<b>حاسبة قانون أوم</b><br>
    <label>الجهد V <input id="wv" type="number" value="230"></label>
    <label>المقاومة Ω <input id="wr" type="number" value="46"></label>
    <p id="wo"></p>`;
    const up = () => { const v = +$('#wv').value, r = +$('#wr').value; $('#wo').innerHTML = r > 0 ? `التيار I = ${(v / r).toFixed(2)} A &nbsp;|&nbsp; القدرة P = ${(v * v / r).toFixed(0)} W` : 'أدخل مقاومة أكبر من صفر' };
    el.oninput = up; up();
  },
  seal(el) {
    let run = false, stop = false;
    el.innerHTML = `<b>محاكاة دائرة Start / Stop بالتثبيت الذاتي</b><p>اضغط Start ثم اتركه: الكونتاكتور يفضل شغّال بسبب كونتاكت التثبيت (Seal-in) الموازي لزر Start.</p>
    <span class="lamp" id="lm"></span><span id="st"></span>
    <div class="row"><button class="btn" id="bs">Start (NO)</button><button class="btn alt" id="bp">Stop (NC)</button><button class="btn alt" id="ol">فصل الأوفرلود (OL)</button></div>`;
    const draw = () => { $('#lm').classList.toggle('on', run); $('#st').textContent = run ? 'الملف مغذّى: الكونتاكتور شغّال والتثبيت مقفول' : 'الملف مفصول' };
    $('#bs').onclick = () => { run = true; draw() }; $('#bp').onclick = () => { run = false; draw() }; $('#ol').onclick = () => { run = false; draw() }; draw();
  },
  vdrop(el) {
    el.innerHTML = `<b>تقدير هبوط الجهد (تيار مستمر / أحادي الطور)</b><br>
    <label>التيار A <input id="a" type="number" value="16"></label><label>الطول (اتجاه واحد) م <input id="l" type="number" value="30"></label><label>المقطع mm² <input id="s" type="number" value="2.5"></label><label>الجهد V <input id="v" type="number" value="230"></label><p id="o"></p>
    <small>للتعلّم فقط: نحسب بالنحاس ρ≈0.0225 Ω·mm²/m عند حرارة التشغيل تقريبًا. التصميم الفعلي يتم بجداول الكود.</small>`;
    const up = () => { const A = +$('#a').value, L = +$('#l').value, S = +$('#s').value, V = +$('#v').value; if (!(S > 0 && V > 0)) return; const d = 2 * 0.0225 * L * A / S; $('#o').innerHTML = `الهبوط ≈ ${d.toFixed(2)} V = ${(d / V * 100).toFixed(1)}% ${d / V > 0.03 ? '<b style="color:var(--bad)">(كبير، فكّر في مقطع أكبر)</b>' : '<b style="color:var(--acc2)">(مقبول كتقدير مبدئي)</b>'}` };
    el.oninput = up; up();
  }
};

async function coursePage(id, li) {
  const c = await course(id); const p = prog(); const done = p[id] || [];
  const quiz = li === 'quiz', idx = quiz ? -1 : (+li || 0);
  const side = `<aside class="side">${c.lessons.map((l, i) => `<a class="${i === idx ? 'on' : ''} ${done.includes(i) ? 'done' : ''}" href="#/c/${id}/${i}">${i + 1}. ${l.title}</a>`).join('')}<a class="${quiz ? 'on' : ''}" href="#/c/${id}/quiz">📝 اختبار نهاية الدورة</a></aside>`;
  let body = '';
  if (quiz) body = quizView(c);
  else {
    const l = c.lessons[idx]; if (!l) return notFound();
    body = `<article class="lesson"><h2>${l.title}</h2>${l.body.map(block).join('')}
    <div class="row"><button class="btn" id="mark">${done.includes(idx) ? '✓ تم' : 'علّم كمنجز'}</button>
    ${idx > 0 ? `<a class="btn alt" href="#/c/${id}/${idx - 1}">السابق</a>` : ''}
    <a class="btn alt" href="#/c/${id}/${idx + 1 < c.lessons.length ? idx + 1 : 'quiz'}">${idx + 1 < c.lessons.length ? 'التالي' : 'الاختبار'}</a></div></article>`;
  }
  app.innerHTML = `<div class="crumbs"><a href="#/">الدورات</a> / ${c.title}</div><div class="layout">${side}<div>${body}</div></div>`;
  document.querySelectorAll('.widget').forEach(w => widgets[w.dataset.w]?.(w));
  const m = $('#mark'); if (m) m.onclick = () => { const q = prog(); q[id] = [...new Set([...(q[id] || []), idx])]; store.set('progress', q); coursePage(id, li) };
}

function quizView(c) {
  const qs = c.quiz; setTimeout(() => {
    let score = 0, answered = 0;
    document.querySelectorAll('.q').forEach((el, qi) => el.querySelectorAll('.opt').forEach((b, oi) => b.onclick = () => {
      if (el.dataset.d) return; el.dataset.d = 1; answered++;
      const ok = oi === qs[qi].a; if (ok) score++;
      b.classList.add(ok ? 'ok' : 'no'); el.querySelectorAll('.opt')[qs[qi].a].classList.add('ok');
      el.querySelector('.why').textContent = qs[qi].why;
      if (answered === qs.length) { $('#score').innerHTML = `النتيجة: ${score} / ${qs.length} ${score === qs.length ? '🏆' : score >= qs.length / 2 ? '👍' : '📖 راجع الدروس وجرّب تاني'}`; const s = store.get('scores', {}); s[c.id] = Math.max(s[c.id] || 0, score); store.set('scores', s) }
    }));
  });
  return `<h2>اختبار: ${c.title}</h2>${qs.map(q => `<div class="q"><b>${q.q}</b>${q.o.map(o => `<button class="opt">${o}</button>`).join('')}<div class="why"></div></div>`).join('')}<div class="score" id="score"></div>`;
}

function about() {
  app.innerHTML = `<h2>عن المنصة</h2><p>أكاديمية فولت منصة مفتوحة المصدر. كل دورة ملف JSON باسم <code>c-ID.json</code>، وإضافة دورة جديدة تتم بإضافة ملف وسطر في <code>courses.json</code> بدون أي بناء أو أدوات. التقدّم محفوظ على جهازك.</p>
  <div class="warn">المحتوى مفاهيمي للتدريب فقط ولا يغني عن الكود المحلي ودليل الجهة المصنّعة ومؤهل مرخّص.</div>`;
}
function notFound() { app.innerHTML = '<h2>الصفحة غير موجودة</h2><a href="#/">رجوع</a>' }

async function route() {
  scrollTo(0, 0);
  try {
    catalog ??= await j('courses.json');
    const [, a, id, l] = location.hash.split('/');
    if (!a) return home(); if (a === 'about') return about(); if (a === 'c' && id) return coursePage(id, l); notFound();
  } catch (e) { app.innerHTML = '<h2>تعذّر التحميل</h2><p>افتح الموقع عبر رابط وليس كملف مباشر.</p>' }
}
addEventListener('hashchange', route); route();
})();
