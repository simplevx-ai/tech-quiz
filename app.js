// 하루 기술 퀴즈 — 하루 5문제(새 문제 + 틀린 문제 복습). 기록은 이 폰(localStorage)에만 저장.
// 복습 간격: 틀리면 내일 → 맞히면 3일 뒤 → 또 맞히면 7일 뒤 → 또 맞히면 졸업
const APP_VERSION = '1.0.2';
const KEY = 'techq-state';
const DAILY_N = 5;
const GAPS = { 1: 3, 2: 7 }; // 복습 단계별 다음 간격(일)
const $ = (s, r = document) => r.querySelector(s);
const esc = (t) => String(t == null ? '' : t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const NUMS = ['①', '②', '③', '④'];

function dayStr(d = new Date()) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
function addDays(s, n) { const [y, m, d] = s.split('-').map(Number); return dayStr(new Date(y, m - 1, d + n)); }
const today = () => dayStr();

const DEF = () => ({ rec: {}, done: {}, daily: null, marks: [], custom: [], font: 1, log: {} });
function load() {
  let s = {};
  try { s = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { s = {}; }
  return Object.assign(DEF(), s);
}
let S = load();
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { toast('저장 공간이 부족해요'); } };

// ── 문제 모음 ──
const allQ = () => QUESTIONS.concat(S.custom || []);
const getQ = (id) => allQ().find((q) => q.id === id);
const catName = (c) => CATS[c] || '기타';

// ── 복습 기록 ──
const recOf = (id) => S.rec[id];
const isDue = (r, t = today()) => !!(r && r.box > 0 && r.due && r.due <= t);
function grade(id, ok) {
  const t = today();
  const r = S.rec[id] || { box: 0, r: 0, w: 0 };
  const due = isDue(r, t);
  if (ok) {
    r.r++;
    if (due) {
      if (r.box >= 3) { r.box = 0; r.due = ''; r.grad = true; } // 졸업
      else { r.due = addDays(t, GAPS[r.box]); r.box++; }
    }
  } else {
    r.w++; r.box = 1; r.due = addDays(t, 1); r.grad = false;
  }
  r.last = t;
  S.rec[id] = r;
  S.log[t] = (S.log[t] || 0) + 1;
  save();
  return r;
}
const inReview = () => allQ().filter((q) => S.rec[q.id] && S.rec[q.id].box > 0);
const dueList = () => allQ().filter((q) => isDue(S.rec[q.id])).sort((a, b) => S.rec[a.id].due.localeCompare(S.rec[b.id].due));
const newList = () => allQ().filter((q) => !S.rec[q.id]);

// 새 문제는 분야가 골고루 섞이게 고른다
function pickNew(n, skip) {
  const pool = shuffle(newList().filter((q) => !skip.has(q.id)));
  const byCat = {};
  pool.forEach((q) => (byCat[q.c] = byCat[q.c] || []).push(q));
  const cats = shuffle(Object.keys(byCat));
  const out = [];
  while (out.length < n && cats.some((c) => byCat[c].length)) cats.forEach((c) => { if (out.length < n && byCat[c].length) out.push(byCat[c].shift()); });
  return out;
}
function buildSet(skip = new Set()) {
  const ids = [];
  dueList().forEach((q) => { if (ids.length < DAILY_N && !skip.has(q.id)) ids.push(q.id); });
  const nReview = ids.length;
  pickNew(DAILY_N - ids.length, new Set([...skip, ...ids])).forEach((q) => ids.push(q.id));
  const nNew = ids.length - nReview;
  if (ids.length < DAILY_N) shuffle(allQ().filter((q) => !ids.includes(q.id) && !skip.has(q.id))).slice(0, DAILY_N - ids.length).forEach((q) => ids.push(q.id));
  return { ids, nReview, nNew };
}
function ensureDaily() {
  const t = today();
  if (S.daily && S.daily.day === t && S.daily.ids.every((id) => getQ(id))) return;
  const b = buildSet();
  S.daily = { day: t, ids: b.ids, nReview: b.nReview, nNew: b.nNew, i: 0, res: [] };
  save();
}

function streak() {
  let n = 0; const d = new Date();
  if (!S.done[dayStr(d)]) d.setDate(d.getDate() - 1); // 오늘 아직이면 어제부터 셈
  while (S.done[dayStr(d)]) { n++; d.setDate(d.getDate() - 1); }
  return n;
}

let toastT;
function toast(t) { const el = $('#toast'); el.textContent = t; el.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('show'), 2200); }
function applyFont() { document.documentElement.style.fontSize = ['16px', '18px', '21px'][S.font] || '18px'; }

// ── 화면 ──
let tab = 'today';
let Q = null; // 지금 푸는 묶음 { mode, ids, i, right, order, picked }
const view = () => $('#view');

function renderToday() {
  ensureDaily();
  const D = S.daily, t = today();
  const stats = `<div class="stats"><span>🔥 연속<b>${streak()}일</b></span><span>📚 푼 문제<b>${Object.keys(S.rec).length}개</b></span><span>🔁 복습 대기<b>${inReview().length}개</b></span></div>`;
  if (Q && (Q.mode === 'daily' || Q.mode === 'more')) return renderQuiz();
  if (S.done[t] && D.i >= D.ids.length) {
    const right = D.res.filter(Boolean).length;
    view().innerHTML = `${stats}
      <div class="card done"><div class="big">✅ 오늘 공부 완료!</div><div>맞힌 문제 <b>${right} / ${D.ids.length}</b></div>
        <div class="muted small">틀린 문제는 내일 다시 나와요.</div></div>
      <div class="card"><h2>오늘 푼 문제</h2>
        ${D.ids.map((id, k) => { const q = getQ(id); return q ? `<div class="resrow"><span class="${D.res[k] ? 'okc' : 'missc'}">${D.res[k] ? '⭕' : '❌'}</span><span class="grow">${esc(q.q)}</span></div>` : ''; }).join('')}
      </div>
      <button class="btn big primary block" data-act="more">➕ 5문제 더 풀기</button>
      <button class="btn block mt" data-act="wrong" ${inReview().length ? '' : 'disabled'}>❌ 틀린 문제만 다시 (${inReview().length}개)</button>`;
  } else {
    const left = D.ids.length - D.i;
    view().innerHTML = `${stats}
      <div class="card"><h2>📅 오늘의 ${D.ids.length}문제</h2>
        <div class="row gap wrap">${D.nReview ? `<span class="badge c-review">🔁 복습 ${D.nReview}</span>` : ''}${D.nNew ? `<span class="badge c-new">🆕 새 문제 ${D.nNew}</span>` : ''}</div>
        <p class="muted">틀린 문제는 <b>내일 → 3일 뒤 → 7일 뒤</b> 다시 나와서 오래 기억하게 도와줘요.</p>
        <button class="btn big primary block" data-act="start">${D.i > 0 ? `▶ 이어서 풀기 (${left}문제 남음)` : '▶ 시작하기'}</button>
      </div>
      <div class="muted small center">새 문제 ${newList().length}개 남음 · 전체 ${allQ().length}문제</div>`;
  }
  view().querySelectorAll('[data-act]').forEach((b) => (b.onclick = () => {
    const a = b.dataset.act;
    if (a === 'start') { Q = { mode: 'daily', ids: D.ids, i: D.i, right: D.res.filter(Boolean).length }; prepQ(); renderQuiz(); }
    else if (a === 'more') { const s = buildSet(new Set(D.ids)); startSession('more', s.ids); }
    else if (a === 'wrong') { tab = 'practice'; startSession('wrong', shuffle(inReview().map((q) => q.id))); }
  }));
}

function startSession(mode, ids) {
  if (!ids.length) { toast('풀 문제가 없어요'); return; }
  Q = { mode, ids, i: 0, right: 0 };
  prepQ(); render();
}
function prepQ() { Q.order = shuffle([0, 1, 2, 3]); Q.picked = null; }
const modeTitle = { daily: '📅 오늘의 문제', more: '➕ 더 풀기', wrong: '❌ 틀린 문제만', marks: '⭐ 북마크', cat: '🧩 분야별 연습', mix: '🎲 섞어서 풀기', mine: '✏️ 내 문제' };

function renderQuiz() {
  if (Q.i >= Q.ids.length) return renderEnd();
  const q = getQ(Q.ids[Q.i]);
  if (!q) { Q.i++; prepQ(); return renderQuiz(); }
  const r = recOf(q.id);
  const marked = S.marks.includes(q.id);
  const tag = isDue(r) ? '<span class="badge c-review">🔁 복습</span>' : !r ? '<span class="badge c-new">🆕 새 문제</span>' : '';
  view().innerHTML = `
    <div class="card quiz">
      <div class="row between"><b>${esc(modeTitle[Q.mode] || '')}</b><span class="muted">${Q.i + 1} / ${Q.ids.length}</span></div>
      <div class="prog"><i style="width:${Math.round((Q.i / Q.ids.length) * 100)}%"></i></div>
      <div class="row gap wrap"><span class="badge c-${esc(q.c)}">${esc(catName(q.c))}</span>${tag}${q.mine ? '<span class="badge">✏️ 내 문제</span>' : ''}</div>
      <div class="qask">${esc(q.q)}</div>
      <div class="opts">${Q.order.map((k, n) => `<button class="opt" data-k="${k}"><span class="num">${NUMS[n]}</span><span>${esc(q.o[k])}</span></button>`).join('')}</div>
      <div id="qres"></div>
      <div class="row between nav">
        <button class="btn ghost" data-act="quit">✖ 그만 풀기</button>
        <button class="btn ghost star ${marked ? 'on' : ''}" data-act="mark">${marked ? '⭐ 북마크됨' : '☆ 북마크'}</button>
      </div>
    </div>`;
  view().querySelectorAll('.opt').forEach((b) => (b.onclick = () => answer(q, +b.dataset.k)));
  view().querySelector('[data-act=quit]').onclick = () => { Q = null; render(); };
  view().querySelector('[data-act=mark]').onclick = (e) => { toggleMark(q.id); const on = S.marks.includes(q.id); e.currentTarget.classList.toggle('on', on); e.currentTarget.textContent = on ? '⭐ 북마크됨' : '☆ 북마크'; };
  window.scrollTo(0, 0);
}
function toggleMark(id) { S.marks = S.marks.includes(id) ? S.marks.filter((x) => x !== id) : S.marks.concat(id); save(); toast(S.marks.includes(id) ? '⭐ 북마크했어요' : '북마크를 뺐어요'); }

function answer(q, k) {
  if (Q.picked != null) return;
  Q.picked = k;
  const ok = k === q.a;
  view().querySelectorAll('.opt').forEach((b) => { b.disabled = true; const kk = +b.dataset.k; if (kk === q.a) b.classList.add('right'); else if (kk === k) b.classList.add('wrong'); });
  const r = grade(q.id, ok);
  if (ok) Q.right++;
  if (Q.mode === 'daily') {
    const D = S.daily; D.res[Q.i] = ok; D.i = Q.i + 1;
    if (D.i >= D.ids.length) S.done[D.day] = true;
    save();
  }
  const next = r.box > 0 ? `🔁 ${r.due === addDays(today(), 1) ? '내일' : esc(r.due.slice(5).replace('-', '월 ') + '일')} 다시 나와요` : r.grad ? '🎓 복습을 마쳤어요(졸업)' : '';
  $('#qres').innerHTML = `
    <div class="qfeed ${ok ? 'good' : 'bad'}">${ok ? '⭕ 정답!' : '❌ 아쉬워요'}</div>
    ${ok ? '' : `<div class="answerline">정답: <b>${esc(q.o[q.a])}</b></div>`}
    ${q.e ? `<div class="explain">💡 ${esc(q.e)}</div>` : ''}
    <div class="source">📘 근거: ${esc(q.s || '내가 만든 문제')}</div>
    ${next ? `<div class="muted small">${next}</div>` : ''}
    <button class="btn big primary block mt" id="nextq">${Q.i + 1 < Q.ids.length ? '다음 문제 ▶' : '결과 보기'}</button>`;
  $('#nextq').onclick = () => { Q.i++; prepQ(); renderQuiz(); };
  $('#nextq').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function renderEnd() {
  const n = Q.ids.length, wasDaily = Q.mode === 'daily';
  view().innerHTML = `
    <div class="card center"><h2>${wasDaily ? '🎉 오늘 공부 완료!' : '끝!'}</h2>
      <div class="bigscore">${Q.right} / ${n}</div>
      <p>${Q.right === n ? '모두 맞았어요! 👍' : '틀린 문제는 내일 다시 나와요. 천천히 익혀요.'}</p>
      ${wasDaily ? `<p class="muted">🔥 연속 ${streak()}일째</p>` : ''}
      <button class="btn primary big block" data-act="home">확인</button>
    </div>`;
  if (wasDaily) toast('🔥 연속 ' + streak() + '일째! 잘하셨어요');
  view().querySelector('[data-act=home]').onclick = () => { Q = null; render(); };
}

// ── 연습 ──
function renderPractice() {
  if (Q && ['wrong', 'marks', 'cat', 'mix'].includes(Q.mode)) return renderQuiz();
  const counts = {};
  allQ().forEach((q) => (counts[q.c] = (counts[q.c] || 0) + 1));
  const marks = S.marks.filter((id) => getQ(id));
  view().innerHTML = `
    <div class="card"><h2>🧩 골라서 풀기</h2>
      <button class="btn big block" data-m="wrong" ${inReview().length ? '' : 'disabled'}>❌ 틀린 문제만 (${inReview().length}개)</button>
      <button class="btn big block mt" data-m="marks" ${marks.length ? '' : 'disabled'}>⭐ 북마크한 문제 (${marks.length}개)</button>
      <button class="btn big block mt" data-m="mix">🎲 전체에서 섞어 10문제</button>
      <div class="muted small mt">여기서 맞혀도 복습 날짜는 그대로예요. 틀리면 내일 다시 나와요.</div>
    </div>
    <div class="card"><h2>분야별 10문제</h2>
      <div class="catgrid">${Object.keys(CATS).map((c) => `<button class="btn catbtn" data-c="${c}"><span class="badge c-${c}">${esc(CATS[c])}</span><small>${counts[c] || 0}문제</small></button>`).join('')}</div>
    </div>`;
  view().querySelectorAll('[data-m]').forEach((b) => (b.onclick = () => {
    const m = b.dataset.m;
    if (m === 'wrong') startSession('wrong', shuffle(inReview().map((q) => q.id)));
    else if (m === 'marks') startSession('marks', shuffle(marks));
    else startSession('mix', shuffle(allQ().map((q) => q.id)).slice(0, 10));
  }));
  view().querySelectorAll('[data-c]').forEach((b) => (b.onclick = () => startSession('cat', shuffle(allQ().filter((q) => q.c === b.dataset.c).map((q) => q.id)).slice(0, 10))));
}

// ── 내 문제 ──
function renderMine() {
  if (Q && Q.mode === 'mine') return renderQuiz();
  const mine = S.custom || [];
  view().innerHTML = `
    <div class="card"><h2>✏️ 내 문제 추가</h2>
      <label class="lbl">분야</label>
      <select id="mc" class="input">${Object.keys(CATS).map((c) => `<option value="${c}">${esc(CATS[c])}</option>`).join('')}</select>
      <label class="lbl">문제</label>
      <textarea id="mq" class="input" rows="2" placeholder="예) 우리 현장 방충망 표준 높이는?"></textarea>
      <label class="lbl">보기 4개 (정답에 ● 표시)</label>
      ${[0, 1, 2, 3].map((i) => `<div class="row gap choice"><input type="radio" name="ma" value="${i}" id="ma${i}" ${i === 0 ? 'checked' : ''}><label for="ma${i}" class="num">${NUMS[i]}</label><input id="mo${i}" class="input grow" placeholder="보기 ${i + 1}"></div>`).join('')}
      <label class="lbl">풀이 (선택)</label>
      <textarea id="me" class="input" rows="2" placeholder="왜 이게 정답인지 짧게"></textarea>
      <label class="lbl">근거 (선택)</label>
      <input id="ms" class="input" placeholder="예) 제품 설명서, 현장 경험">
      <button class="btn big primary block mt" id="madd">＋ 문제 저장</button>
      <div class="muted small mt">내 문제도 하루 5문제에 섞여 나와요. 이 폰에만 저장돼요.</div>
    </div>
    <div class="card"><h2>내가 만든 문제 (${mine.length}개)</h2>
      ${mine.length ? `<button class="btn block" id="mplay">▶ 내 문제만 풀기</button>` : '<div class="muted">아직 없어요</div>'}
      ${mine.map((q) => `<div class="item"><div class="grow"><span class="badge c-${esc(q.c)} tiny">${esc(catName(q.c))}</span><div>${esc(q.q)}</div><div class="muted small">정답: ${esc(q.o[q.a])}</div></div><button class="icon" data-del="${esc(q.id)}" aria-label="지우기">🗑</button></div>`).join('')}
    </div>`;
  $('#madd').onclick = addMine;
  const p = $('#mplay'); if (p) p.onclick = () => startSession('mine', shuffle(mine.map((q) => q.id)));
  view().querySelectorAll('[data-del]').forEach((b) => (b.onclick = () => {
    const id = b.dataset.del;
    if (!confirm('이 문제를 지울까요? 이 문제의 기록도 함께 지워져요.')) return;
    S.custom = S.custom.filter((q) => q.id !== id); delete S.rec[id]; S.marks = S.marks.filter((x) => x !== id);
    if (S.daily && S.daily.ids.includes(id) && S.daily.i < S.daily.ids.length) S.daily = null; // 오늘 묶음 다시 만들기
    save(); toast('지웠어요'); renderMine();
  }));
}
function addMine() {
  const q = $('#mq').value.trim();
  const o = [0, 1, 2, 3].map((i) => $('#mo' + i).value.trim());
  const a = +(document.querySelector('input[name=ma]:checked') || { value: 0 }).value;
  if (!q) return toast('문제를 적어 주세요');
  if (o.some((x) => !x)) return toast('보기 4개를 모두 적어 주세요');
  if (new Set(o).size < 4) return toast('보기가 서로 겹쳐요');
  S.custom = (S.custom || []).concat({ id: 'my-' + Date.now().toString(36), c: $('#mc').value, q, o, a, e: $('#me').value.trim(), s: $('#ms').value.trim() || '내가 만든 문제', mine: true });
  save(); toast('✅ 저장했어요'); renderMine();
}

// ── 기록 ──
function renderStats() {
  const qs = allQ();
  let R = 0, W = 0; const cat = {};
  Object.keys(CATS).forEach((c) => (cat[c] = { r: 0, w: 0, n: 0, seen: 0 }));
  qs.forEach((q) => { const c = cat[q.c] || (cat[q.c] = { r: 0, w: 0, n: 0, seen: 0 }); c.n++; const r = S.rec[q.id]; if (r) { c.r += r.r; c.w += r.w; c.seen++; R += r.r; W += r.w; } });
  const pct = (r, w) => (r + w ? Math.round((r / (r + w)) * 100) : null);
  const tot = pct(R, W);
  const grad = qs.filter((q) => S.rec[q.id] && S.rec[q.id].grad).length;
  view().innerHTML = `
    <div class="stats"><span>🔥 연속<b>${streak()}일</b></span><span>📅 공부한 날<b>${Object.keys(S.done).length}일</b></span><span>🎯 전체 정답률<b>${tot == null ? '-' : tot + '%'}</b></span></div>
    <div class="card"><h2>📈 분야별 정답률</h2>
      ${Object.keys(cat).map((c) => { const x = cat[c], p = pct(x.r, x.w); return `
        <div class="catrow"><div class="row between"><span class="badge c-${esc(c)}">${esc(catName(c))}</span><span>${p == null ? '<span class="muted">아직 없음</span>' : `<b>${p}%</b> <span class="muted small">(${x.r}/${x.r + x.w})</span>`}</span></div>
        <div class="bar"><i class="${p == null ? '' : p >= 80 ? 'hi' : p >= 50 ? 'mid' : 'lo'}" style="width:${p || 0}%"></i></div>
        <div class="muted small">문제 ${x.n}개 중 ${x.seen}개 풀어 봄</div></div>`; }).join('')}
    </div>
    <div class="card"><h2>🔁 복습</h2>
      <div class="kv"><span>오늘 복습할 문제</span><b>${dueList().length}개</b></div>
      <div class="kv"><span>복습 중인 문제(틀린 문제)</span><b>${inReview().length}개</b></div>
      <div class="kv"><span>복습 졸업한 문제</span><b>${grad}개</b></div>
      <div class="kv"><span>북마크</span><b>${S.marks.filter((id) => getQ(id)).length}개</b></div>
      <div class="kv"><span>아직 안 푼 새 문제</span><b>${newList().length}개</b></div>
    </div>`;
}

// ── 설정 ──
function renderSet() {
  view().innerHTML = `
    <div class="card"><h2>🔠 글자 크기</h2>
      <div class="seg">${['보통', '크게', '아주 크게'].map((l, i) => `<button class="${S.font === i ? 'on' : ''}" data-f="${i}">${l}</button>`).join('')}</div>
    </div>
    <div class="card"><h2>💾 기록 옮기기</h2>
      <p class="muted small">폰을 바꾸거나 다른 기기에서 이어 하려면 파일로 저장했다가 가져오세요. 내 문제·북마크·복습 기록이 모두 들어갑니다.</p>
      <button class="btn block" id="exp">⬇️ 기록 파일로 저장</button>
      <button class="btn block mt" id="imp">⬆️ 기록 파일 가져오기</button>
      <input type="file" id="impf" accept=".json,application/json" hidden>
    </div>
    <div class="card"><h2>🗑 기록 지우기</h2>
      <button class="btn danger block" id="reset">기록 모두 지우기</button>
    </div>
    <div class="card"><h2>앱 정보</h2>
      <div class="muted">하루 기술 퀴즈 v${APP_VERSION}<br>전기 기초·전기 안전·공구·자재·설비 수리·산업안전 ${QUESTIONS.length}문제<br>법령 숫자는 「산업안전보건기준에 관한 규칙」, 「전기사업법 시행규칙」 조문을 확인해 넣었습니다. 법령은 바뀔 수 있으니 실제 작업 기준은 최신 법령을 따르세요.<br>기록은 이 폰에만 저장됩니다.<br>홈 화면에 추가: 크롬 ⋮ → '홈 화면에 추가' 또는 '앱 설치'</div>
      ${window.updButton ? updButton(APP_VERSION) : ''}
    </div>`;
  view().querySelectorAll('[data-f]').forEach((b) => (b.onclick = () => { S.font = +b.dataset.f; save(); applyFont(); renderSet(); }));
  $('#exp').onclick = exportData;
  $('#imp').onclick = () => $('#impf').click();
  $('#impf').onchange = (e) => importData(e.target.files[0]);
  $('#reset').onclick = () => {
    if (!confirm('푼 기록·연속 기록·북마크·내 문제를 모두 지울까요? 되돌릴 수 없어요.\n(먼저 "기록 파일로 저장"을 해 두면 나중에 되살릴 수 있어요)')) return;
    localStorage.removeItem(KEY); S = load(); Q = null; applyFont(); toast('기록을 지웠어요'); render();
  };
}
function exportData() {
  const data = { app: 'tech-quiz', version: APP_VERSION, exported: new Date().toISOString(), state: S };
  const blob = new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = '하루기술퀴즈_기록_' + today() + '.json';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  toast('기록 파일을 저장했어요');
}
function importData(file) {
  if (!file) return;
  const rd = new FileReader();
  rd.onload = () => {
    let d;
    try { d = JSON.parse(rd.result); } catch (e) { return toast('파일을 읽지 못했어요'); }
    if (!d || d.app !== 'tech-quiz' || typeof d.state !== 'object' || !d.state) return toast('하루 기술 퀴즈 기록 파일이 아니에요');
    const st = d.state;
    if (typeof st.rec !== 'object' || !Array.isArray(st.marks || []) || !Array.isArray(st.custom || [])) return toast('기록 파일 내용이 이상해요');
    const n = Object.keys(st.rec || {}).length;
    if (!confirm(`가져온 기록(푼 문제 ${n}개, 내 문제 ${(st.custom || []).length}개)으로 지금 기록을 바꿀까요?`)) return;
    S = Object.assign(DEF(), st); Q = null; save(); applyFont(); toast('✅ 기록을 가져왔어요'); render();
  };
  rd.readAsText(file);
}

function render() {
  document.querySelectorAll('.tabbar button').forEach((b) => b.classList.toggle('on', b.dataset.tab === tab));
  ({ today: renderToday, practice: renderPractice, mine: renderMine, stats: renderStats, set: renderSet })[tab]();
  window.scrollTo(0, 0);
}
document.querySelectorAll('.tabbar button').forEach((b) => (b.onclick = () => {
  if (b.dataset.tab !== tab) Q = null; // 다른 탭으로 가면 푸는 중인 묶음은 끝냄(오늘 문제는 진행 위치가 저장돼 이어 풀 수 있음)
  tab = b.dataset.tab; render();
}));
// 앱을 켜 둔 채 날짜가 바뀌면 돌아왔을 때 새 묶음
document.addEventListener('visibilitychange', () => { if (!document.hidden && tab === 'today' && !Q && S.daily && S.daily.day !== today()) render(); });
applyFont();
render();
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
