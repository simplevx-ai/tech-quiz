"""한 파일 시험판(html) + 소스 zip 만들기. 사용: python tools/build-single.py <출력 폴더>
- CSS·JS를 html 안에 넣고, 아이콘은 data URI로 바꾸고, manifest 링크는 뺀다(파일로 열 때 필요 없음).
"""
import base64, os, re, sys, zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = sys.argv[1]
ver = re.search(r"APP_VERSION\s*=\s*'([\d.]+)'", open(os.path.join(ROOT, 'app.js'), encoding='utf-8').read()).group(1)
read = lambda f: open(os.path.join(ROOT, f), encoding='utf-8').read()
html = read('index.html')
icon = 'data:image/png;base64,' + base64.b64encode(open(os.path.join(ROOT, 'icons/icon-192.png'), 'rb').read()).decode()
html = html.replace('  <link rel="manifest" href="manifest.webmanifest">\n', '')
html = html.replace('href="icons/icon-192.png"', 'href="' + icon + '"').replace('src="icons/icon-192.png"', 'src="' + icon + '"')
html = html.replace('<link rel="stylesheet" href="style.css">', '<style>\n' + read('style.css') + '</style>')
for js in ['updater.js', 'data.js', 'app.js']:
    html = html.replace('<script src="%s"></script>' % js, '<script>\n' + read(js).replace('</script', '<\\/script') + '</script>')
assert not re.search(r'(src|href)="(?!data:)[^"]+\.(js|css|png|webmanifest)"', html), '바꾸지 못한 파일 링크가 있음'
os.makedirs(OUT, exist_ok=True)
for name in ['TechQuiz_v%s.html' % ver, '하루기술퀴즈_v%s.html' % ver]:
    open(os.path.join(OUT, name), 'w', encoding='utf-8', newline='\n').write(html)
zp = os.path.join(OUT, '하루기술퀴즈_소스_v%s.zip' % ver)
with zipfile.ZipFile(zp, 'w', zipfile.ZIP_DEFLATED) as z:
    for f in ['index.html', 'style.css', 'data.js', 'app.js', 'updater.js', 'sw.js', 'manifest.webmanifest', 'README.md',
              'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png', 'icons/make_icon.py',
              'tools/check-data.js', 'tools/build-single.py', 'tools/test-browser.cjs']:
        if os.path.exists(os.path.join(ROOT, f)):
            z.write(os.path.join(ROOT, f), f)
print('ok', ver, len(html), 'bytes')
