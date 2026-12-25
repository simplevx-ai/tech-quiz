// 화면 점검(헤드리스 크롬). 사용: PW=<playwright-core 경로> CHROME=<chrome.exe> node tools/test-browser.cjs <주소>
const { chromium } = require(process.env.PW || 'playwright-core');
const url = process.argv[2] || 'http://127.0.0.1:8802/';
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, headless: true });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, acceptDownloads: true });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('dialog', (d) => d.accept());
  const ok = (cond, msg) => { console.log((cond ? '✅ ' : '❌ ') + msg); if (!cond) process.exitCode = 1; };
  await page.goto(url, { waitUntil: 'load' });
  ok(await page.isVisible('text=오늘의 5문제'), '오늘 화면에 5문제 카드');
  // 하루 5문제 풀기: 1번은 일부러 틀리고 나머지는 정답
  await page.click('[data-act=start]');
  for (let i = 0; i < 5; i++) {
    const right = await page.evaluate(() => { const q = getQ(Q.ids[Q.i]); return q.a; });
    const target = i === 0 ? (right + 1) % 4 : right;
    await page.click(`.opt[data-k="${target}"]`);
    ok(await page.isVisible('.source'), `${i + 1}번 풀이·근거 보임`);
    await page.click('#nextq');
  }
  ok(await page.isVisible('text=4 / 5'), '결과 4/5');
  const st = await page.evaluate(() => ({ done: S.done[today()], review: inReview().length, due: inReview()[0] && S.rec[inReview()[0].id].due, tomorrow: addDays(today(), 1) }));
  ok(st.done && st.review === 1 && st.due === st.tomorrow, '틀린 문제 1개가 내일 복습으로 잡힘');
  // 복습 간격: 내일 정답 → 3일 뒤 → 7일 뒤 → 졸업
  const gaps = await page.evaluate(() => {
    const id = inReview()[0].id, t = today(), out = [];
    for (let k = 0; k < 3; k++) { S.rec[id].due = t; grade(id, true); out.push(S.rec[id].box ? S.rec[id].due : 'grad'); }
    return { want: [addDays(t, 3), addDays(t, 7), 'grad'], out };
  });
  ok(JSON.stringify(gaps.out) === JSON.stringify(gaps.want), '복습 간격 3일 → 7일 → 졸업: ' + JSON.stringify(gaps.out));
  await page.click('[data-act=home]');
  ok(await page.isVisible('text=오늘 공부 완료'), '완료 화면');
  ok(await page.isVisible('text=연속'), '연속 표시');
  await page.click('[data-act=more]');
  ok(await page.isVisible('.opt'), '5문제 더 풀기 시작');
  // 북마크
  await page.click('[data-act=mark]');
  ok(await page.evaluate(() => S.marks.length === 1), '북마크 저장');
  // 연습 탭
  await page.click('.tabbar [data-tab=practice]');
  await page.click('[data-c=safe]');
  ok(await page.isVisible('text=전기 안전'), '분야별 연습(전기 안전) 시작');
  await page.click('.tabbar [data-tab=practice]');
  await page.click('.tabbar [data-tab=today]');
  await page.click('.tabbar [data-tab=practice]');
  await page.click('[data-m=marks]');
  ok(await page.isVisible('.opt'), '북마크 문제 풀기');
  // 내 문제
  await page.click('.tabbar [data-tab=mine]');
  await page.fill('#mq', '시험 문제입니다?');
  for (let i = 0; i < 4; i++) await page.fill('#mo' + i, '보기' + i);
  await page.check('#ma2');
  await page.click('#madd');
  ok(await page.evaluate(() => S.custom.length === 1 && S.custom[0].a === 2), '내 문제 저장');
  await page.click('#mplay');
  await page.click('.opt[data-k="2"]');
  ok(await page.isVisible('text=⭕ 정답!'), '내 문제 풀기');
  // 기록
  await page.click('.tabbar [data-tab=stats]');
  ok(await page.isVisible('text=분야별 정답률'), '기록 화면');
  // 설정: 글자 크기, 내보내기·가져오기
  await page.click('.tabbar [data-tab=set]');
  await page.click('[data-f="2"]');
  ok(await page.evaluate(() => document.documentElement.style.fontSize === '21px'), '글자 아주 크게');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#exp')]);
  const file = await dl.path();
  const before = await page.evaluate(() => JSON.stringify(S));
  ok(/하루기술퀴즈_기록_/.test(dl.suggestedFilename()), '기록 파일 저장: ' + dl.suggestedFilename());
  await page.evaluate(() => { localStorage.clear(); S = load(); });
  await page.setInputFiles('#impf', file);
  await page.waitForTimeout(400);
  ok(await page.evaluate((b) => JSON.stringify(S) === b, before), '기록 파일 가져오기(같은 내용 복원)');
  ok(await page.isVisible('[data-upd="1.0.1"]'), '새 버전 확인 버튼');
  if (url.startsWith('http')) {
    const sw = await page.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); return !!r; });
    ok(sw, '서비스 워커 등록');
    await page.click('[data-upd]');
    await page.waitForSelector('.upd-out:has-text("최신")', { timeout: 8000 }).catch(() => {});
    ok(await page.isVisible('text=최신 버전입니다'), '새 버전 확인 → 최신 버전');
  }
  await page.reload();
  ok(await page.isVisible('.top'), '새로고침 후 정상');
  ok(errors.length === 0, '콘솔 오류 없음' + (errors.length ? ': ' + errors.join(' | ') : ''));
  await browser.close();
})().catch((e) => { console.error('❌ 시험 실패:', e.message); process.exit(1); });
