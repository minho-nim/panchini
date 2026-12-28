// 빌드한 site/에 package.json 버전을 넣는다: 멈춤 메뉴 맨 아래와 version.json. 저장소의 index.html은 '개발판'으로 둔다
const fs = require('fs'), { version } = require('../package.json'), page = 'site/index.html', html = fs.readFileSync(page, 'utf8'), mark = '<p id="ver">개발판</p>';
if (html.split(mark).length !== 2) throw new Error('버전을 넣을 자리가 index.html에 하나 있어야 해요');
fs.writeFileSync(page, html.replace(mark, `<p id="ver">v${version}</p>`)); fs.writeFileSync('site/version.json', JSON.stringify({ version }) + '\n');
