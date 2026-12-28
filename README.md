# 파노미노 (Panohmino)

교과서를 손바닥으로 쳐서 동전을 넘기는 판치기 웹 게임. 판 + oh! + mino.

- 상대: 컴퓨터 3명, 한 기기에서 친구와 둘이
- 하러 가기: https://minho-nim.github.io/panohmino/
- 내 컴퓨터에서 열기: `npm start` 뒤 http://localhost:5188
- 시험: `npm test` (물리와 모의 대국)
- 기획과 숫자: [docs/game-design.md](docs/game-design.md)

| 파일 | 하는 일 |
| --- | --- |
| `sim.js` | 물리, 규칙, 상대 판단, 모든 숫자 |
| `game.js` | 3D 화면, 조작, 소리, 차례 진행 |
| `index.html`, `style.css` | 고르기 화면과 점수판 |
| `img/`, `manifest.webmanifest` | 앱 아이콘과 링크 공유 그림(게임 화면에서 뽑음) |
| `vendor/` | Three.js r128 (MIT) |
| `fonts/`, `scripts/fonts.py` | 쓰는 글자만 남긴 글꼴(SIL OFL 1.1)과 만드는 스크립트 |
