// 문제 자료·버전 점검. 사용: node tools/check-data.js
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const root = path.resolve(__dirname, '..');
const ctx = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(root, 'data.js'), 'utf8'), ctx);
const { CATS, QUESTIONS } = ctx.window;
const errs = [];
const ids = new Set(), qs = new Set(), count = {};
QUESTIONS.forEach((q, i) => {
  const at = `${i}번(${q.id})`;
  if (!q.id || ids.has(q.id)) errs.push(at + ' id 없음/겹침'); ids.add(q.id);
  if (!CATS[q.c]) errs.push(at + ' 분야 이상: ' + q.c);
  count[q.c] = (count[q.c] || 0) + 1;
  if (!q.q || !q.q.trim()) errs.push(at + ' 문제 없음');
  const norm = q.q.replace(/\s+/g, '');
  if (qs.has(norm)) errs.push(at + ' 같은 문제 있음'); qs.add(norm);
  if (!Array.isArray(q.o) || q.o.length !== 4) errs.push(at + ' 보기 4개 아님');
  else {
    if (q.o.some((o) => !String(o).trim())) errs.push(at + ' 빈 보기');
    if (new Set(q.o.map((o) => String(o).trim())).size !== 4) errs.push(at + ' 보기 겹침');
  }
  if (!Number.isInteger(q.a) || q.a < 0 || q.a > 3) errs.push(at + ' 정답 번호 이상');
  if (!q.e || !q.e.trim()) errs.push(at + ' 풀이 없음');
  if (!q.s || !q.s.trim()) errs.push(at + ' 근거 없음');
});
// 정답 위치가 한쪽으로 몰리지 않았는지(앱이 보기를 섞지만 참고용)
const pos = [0, 0, 0, 0]; QUESTIONS.forEach((q) => pos[q.a]++);
// 버전: app.js APP_VERSION = sw.js CACHE 버전
const appVer = (fs.readFileSync(path.join(root, 'app.js'), 'utf8').match(/APP_VERSION\s*=\s*'([\d.]+)'/) || [])[1];
const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
const cacheVer = (sw.match(/CACHE\s*=\s*'tech-quiz-v([\d.]+)'/) || [])[1];
if (!appVer || appVer !== cacheVer) errs.push(`버전 다름: app.js ${appVer} / sw.js ${cacheVer}`);
// sw.js 파일 목록이 실제로 있는지
const files = JSON.parse((sw.match(/FILES\s*=\s*(\[[^\]]*\])/) || [])[1].replace(/'/g, '"'));
files.filter((f) => f !== './').forEach((f) => { if (!fs.existsSync(path.join(root, f))) errs.push('sw.js 파일 없음: ' + f); });
console.log('문제 수:', QUESTIONS.length);
Object.keys(CATS).forEach((c) => console.log(`  ${CATS[c]}: ${count[c] || 0}`));
console.log('정답 위치 ①②③④:', pos.join(' / '));
console.log('버전:', appVer, '/ CACHE:', cacheVer);
if (errs.length) { console.log('문제점 ' + errs.length + '개'); errs.forEach((e) => console.log(' - ' + e)); process.exit(1); }
console.log('✅ 이상 없음');
