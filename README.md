# 판치니 (Panchini)

교과서를 손바닥으로 쳐서 동전을 넘기는 판치기 웹 게임. 판치기 + 미니, "판 치니?"

- 혼자: 컴퓨터 3명의 주머니를 턴다
- 친구랑: 한 폰으로 같이, 또는 방 번호로 각자 폰에서(방 서버를 올린 뒤)
- 하러 가기: https://minho-nim.github.io/panohmino/ (저장소 이름을 panchini로 바꾸면 주소도 /panchini/)
- 내 컴퓨터에서 열기: `npm start` 뒤 http://localhost:5188
- 시험: `npm test` (물리와 모의 대국)
- 기획과 숫자: [docs/game-design.md](docs/game-design.md)

| 파일 | 하는 일 |
| --- | --- |
| `sim.js` | 물리, 규칙, 상대 판단, 모든 숫자 |
| `game.js` | 3D 화면, 조작, 소리, 차례 진행 |
| `net.js` | 방 번호 대결 연결(끊기면 다시 잇기) |
| `server/` | 방 서버(Cloudflare Workers). 쪽지만 전하고 저장하지 않음 |
| `index.html`, `style.css` | 고르기 화면과 점수판 |
| `img/`, `manifest.webmanifest` | 앱 아이콘과 링크 공유 그림(게임 화면에서 뽑음) |
| `scripts/coins.py` | 미노피아 원본 그림으로 금속 동전 만들기 |
| `vendor/` | Three.js r128 (MIT) |
| `fonts/`, `scripts/fonts.py` | 쓰는 글자만 남긴 글꼴(SIL OFL 1.1)과 만드는 스크립트 |

## 방 서버 올리기 (처음 한 번, Cloudflare 무료 요금제)

1. Cloudflare 대시보드 → Workers & Pages → 만들기 → 저장소 가져오기 → `panchini`
2. 이름 `panchini-room`(`server/wrangler.jsonc`의 `name`과 같아야 함), 루트 폴더 `server`, 빌드 명령은 비움, 배포 명령 `npx wrangler deploy`
3. 빌드 감시 경로는 `server/*`만. 게임만 고칠 때는 다시 빌드하지 않게
4. 나온 주소(`panchini-room.….workers.dev`)를 `game.js` 맨 위 `SERVER`에 `wss://`로 적는다. 비어 있으면 게임에 '준비하고 있어요'로 보인다

게임을 다른 주소로 옮기면 `server/wrangler.jsonc`의 `ORIGINS`도 바꾼다. 여기 없는 사이트는 방에 못 들어온다.

방 서버 시험: `server`에서 `npx wrangler dev --port 8787 --var ORIGINS:http://localhost:5188`을 켜고 `node test.mjs`. 같은 때 http://localhost:5188 로 게임을 열면 방 대결도 해 볼 수 있다.
