# 판치니 (Panchini)

교과서를 손바닥으로 쳐서 동전을 넘기는 판치기 웹 게임. 판치기 + 미니, "판 치니?"

- 혼자: 컴퓨터 3명의 주머니를 턴다
- 친구랑: 2~4명이 한 폰으로 같이, 또는 방 번호로 각자 폰에서
- 하러 가기: https://minho-nim.github.io/panchini/
- 내 컴퓨터에서 열기: `npm start` 뒤 http://localhost:5188
- 시험: `npm test` (물리와 모의 대국, 방 서버 자리)
- 기획과 숫자: [docs/game-design.md](docs/game-design.md)

## 새 소식

- **v0.6.0** — 동전 치기가 어려워졌어요: 손 바로 옆 동전만 잘 돌고, 500원은 무겁고, 책 가장자리는 잘 튀어요
- **v0.5.1** — 세로로 선 동전이 금방 누워요
- **v0.5.0** — 하루 용돈 500원, 지갑 하나, 한 폰은 2,000원 고정 돈
- **v0.4.0** — 숙제는 언제든 받고, 두 번 눌러도 화면이 커지지 않아요
- **v0.3.0** — 친구 2~4명이 한 폰으로, 또는 각자 폰으로 함께
- **v0.2.1** — 교과서 표지가 요즘 고교 교과서처럼
- **v0.2.0** — 판돈을 걸고 친구와 한 폰으로 겨루고, 돈이 떨어지면 숙제를 해 주고 벌어요
전체 기록은 [CHANGELOG.md](CHANGELOG.md). 지금 버전은 멈춤 메뉴 맨 아래와 `version.json`에서 볼 수 있다.

## 파일

| 파일 | 하는 일 |
| --- | --- |
| `sim.js` | 물리, 규칙, 상대 판단, 모든 숫자 |
| `game.js` | 3D 화면, 조작, 소리, 차례 진행 |
| `net.js` | 방 번호 대결 연결(끊기면 다시 잇기) |
| `server/` | 방 서버(Cloudflare Workers). 정원 4명, 쪽지만 전하고 저장하지 않음. `seats.mjs`는 설치 없이 도는 자리 시험 |
| `index.html`, `style.css` | 고르기 화면과 점수판 |
| `img/`, `manifest.webmanifest` | 앱 아이콘과 링크 공유 그림(게임 화면에서 뽑음) |
| `scripts/coins.py` | 미노피아 원본 그림으로 금속 동전 만들기 |
| `scripts/version.js` | 빌드할 때 화면과 `version.json`에 버전 넣기 |
| `vendor/` | Three.js r128 (MIT) |
| `fonts/`, `scripts/fonts.py` | 쓰는 글자만 남긴 글꼴(SIL OFL 1.1)과 만드는 스크립트 |

## Cloudflare에 올리기 (처음 한 번, 무료 요금제)

게임 화면과 방 서버가 한 번에 올라간다. 설정은 `wrangler.jsonc`에 있다.

1. Cloudflare 대시보드 → Workers & Pages → 만들기 → 저장소 가져오기 → `panchini`
2. 이름 `panchini`(`wrangler.jsonc`의 `name`과 같아야 함), 빌드 명령 `npm test`, 배포 명령 `npx wrangler deploy`, 루트 폴더는 비움
3. 나온 주소(`panchini.….workers.dev`)로 들어가면 친구 방까지 열려 있다. 그 뒤로는 main에 올릴 때마다 저절로 바뀐다

내 도메인을 붙이면 `game.js` 맨 위 `SERVER`에 그 도메인을 더한다. 돈과 기록은 주소마다 따로 저장되므로 옛 주소의 것은 따라오지 않는다.
