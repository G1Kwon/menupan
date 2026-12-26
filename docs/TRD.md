# TRD: Excel 구동 카페 메뉴판

[PRD.md](./PRD.md)의 요구사항을 어떻게 구현하는지 정의한다. 아직 구현 전이며, 아래는 목표 설계다. "설계 결정"으로 표시한 항목은 요구사항 원본에 없어 이 문서에서 정한 것이다.

## 1. 기술 스택

| 영역 | 선택 | 이유 |
|---|---|---|
| 서버 | Node.js (ES 모듈), Express | 요구사항 문서 지정 |
| 파일 감시 | chokidar | 요구사항 문서 지정 |
| Excel 파싱 | SheetJS 0.20.3 (공식 CDN) | 요구사항 문서 지정 |
| 실시간 전달 | SSE | 서버에서 화면으로 가는 단방향 알림이면 충분하다 |
| 화면 | 빌드 없는 HTML, CSS, JavaScript | 요구사항 문서의 폴더 구조 |
| 테스트 | `node:test`, `node:assert` (설계 결정) | Node 내장 기능이라 의존성이 늘지 않는다 |

SheetJS는 npm 레지스트리 버전(0.18.5)이 오래되었으므로 반드시 CDN 주소로 지정한다.

```json
"xlsx": "https://cdn.sheetjs.com/xlsx-0.20.3/xlsx-0.20.3.tgz"
```

## 2. 데이터 흐름

```text
Excel 저장
   │
   ▼
data/menu.xlsx ──(chokidar, 300ms 디바운스)──▶ server.mjs: 재파싱, 성공 시 캐시 교체
                                                  │
                                                  │ SSE: menu-updated
                                                  ▼
                       GET /api/menu ◀────── 브라우저: 다시 조회 후 렌더링
```

SSE는 "바뀌었다"는 신호만 보낸다. 메뉴 데이터의 출처는 `GET /api/menu` 하나다.

## 3. 파일 구조

```text
package.json
server.mjs               # Express, 파일 감시, SSE. 부작용은 여기에 둔다
src/parse-menu.mjs       # 워크북 → 메뉴 데이터. 순수 함수
src/event-clients.mjs    # SSE 연결 목록과 갱신 알림
src/admin-router.mjs     # 관리자 로그인, 설정 조회와 저장
src/edit-settings.mjs    # 설정 검증, xlsx의 _설정 값 셀 교체. 순수 함수
data/menu.xlsx
public/
  index.html
  client.js              # 조회, SSE 수신, DOM 갱신, 자동 전환
  admin.html, admin.css, admin.js   # 관리자 화면
  admin-options.mjs      # 테마·디바이스 선택지, 미리보기 크기
  view-model.mjs         # 가격 포맷, 디바이스 선택, 다음 페이지 계산. 순수 함수
  assets/<테마>/{bg,frame}-<디바이스>.png
  templates/
    board-grid.css       # 공통 레이아웃
    <테마>.css           # 테마별 색상 변수
test/
```

`src/parse-menu.mjs`와 `public/view-model.mjs`의 분리는 설계 결정이다. 파일, 네트워크, DOM 없이 핵심 규칙을 테스트하기 위해서다.

## 4. Excel 파싱

`parseMenu(workbook)`은 다음 형태를 반환한다.

```json
{
  "settings": {
    "storeName": "빌런 커피",
    "theme": "deep-green",
    "device": "tablet-port",
    "tagline": "SPECIALTY COFFEE",
    "autoRotateSeconds": 0
  },
  "pages": [
    {
      "name": "커피",
      "items": [
        {
          "name": "아메리카노",
          "price": 4500,
          "description": "에티오피아 싱글 오리진, 깔끔한 산미",
          "soldOut": false,
          "category": "에스프레소"
        }
      ]
    }
  ]
}
```

규칙:

- 열은 위치가 아니라 헤더 이름으로 찾는다.
- `price`는 숫자로 유지한다. 서식은 화면이 맡는다.
- `soldOut`은 `품절` 값이 `Y`일 때만 `true`다.
- 현재 `menu.xlsx`의 빈 셀은 셀이 없는 것이 아니라 **빈 문자열 셀**(`t="str"`)로 저장되어 있다. 두 경우를 모두 빈 값으로 처리한다.

잘못된 입력 처리 (설계 결정):

| 상황 | 처리 |
|---|---|
| 메뉴명이 빈 행 | 건너뛴다 |
| 가격이 숫자가 아님 | `price: null`로 두고 서버 로그에 시트와 행을 남긴다. 화면은 가격을 비운다. 추측한 가격을 표시하지 않는다 |
| `_설정` 시트나 항목이 없음 | 매장명·영문태그는 빈 문자열, 테마는 `deep-green`, 디바이스는 `auto`, 자동전환초는 `0` |
| 알 수 없는 테마·디바이스 | 위 기본값을 쓰고 로그에 남긴다 |
| 자동전환초가 음수이거나 숫자가 아님 | `0` |

테마 값은 파일 경로에 쓰이므로 반드시 허용 목록과 비교한다.

## 5. 서버

### API

| 경로 | 응답 |
|---|---|
| `GET /` 및 정적 파일 | `public/`만 제공한다. `data/`는 노출하지 않는다 |
| `GET /api/menu` | 4장의 JSON. 정상 데이터를 한 번도 읽지 못했으면 503 |
| `GET /api/events` | `text/event-stream`. 갱신 시 `event: menu-updated` |
| `GET /admin` | 관리자 HTML |
| `POST /api/admin/login` | 204와 `HttpOnly`, `SameSite=Strict` 세션 쿠키. 틀리면 401 |
| `POST /api/admin/logout` | 204. 세션을 지운다 |
| `GET /api/admin/settings` | 현재 설정 JSON |
| `PUT /api/admin/settings` | 204. 값이 잘못되면 400, 저장하지 못하면 500과 `{ error }` |

로그인이 필요한 경로는 세션이 없으면 401이다. 세션은 메모리에 두므로 서버를 다시 시작하면 다시 로그인한다.

### 설정 저장

- SheetJS로 파일을 다시 쓰면 서식이 사라지므로, xlsx 안의 `_설정` 시트 XML에서 값 셀만 바꾼다. 없는 항목은 행을 추가한다.
- 바꾼 결과를 다시 파싱해 설정이 같을 때만 저장한다. 임시 파일을 완성한 뒤 교체한다.
- 화면 갱신은 따로 알리지 않고 파일 감시를 거친다. Excel에서 저장한 것과 경로가 같다.

기본 포트는 3000이다. SSE 경로 이름은 설계 결정이다.

### 파일 감시

- 연속 이벤트는 300ms 디바운스로 한 번만 처리한다.
- Excel은 임시 파일을 만든 뒤 교체하는 방식으로 저장할 수 있다. `change`뿐 아니라 `add`도 처리하고, `unlink`에서 데이터를 비우지 않는다.
- Excel 잠금 파일(`~$menu.xlsx`)과 `menu.xlsx.bak`은 무시한다.
- 파싱에 성공한 뒤에만 캐시를 교체하고 `menu-updated`를 보낸다. 실패하면 이전 캐시를 유지하고 로그를 남긴다.

### SSE

- 연결이 닫히면 클라이언트 목록에서 제거한다.
- 브라우저의 `EventSource`가 재연결을 맡는다. 끊긴 동안의 이벤트를 놓칠 수 있으므로 클라이언트는 `open`마다 `/api/menu`를 다시 조회한다.

## 6. 화면

원본은 `design/project/메뉴판 템플릿 시스템.dc.html`이다. 시각적 결과를 재현하되 프로토타입의 내부 구조(`support.js`, `sc-if`, `sc-for`)는 옮기지 않는다. 시안의 테마·디바이스 선택 패널은 관리자 화면(`/admin`)에만 둔다. 미리보기는 `/`를 `iframe`으로 열고 저장 전 설정을 `postMessage`로 보낸다.

### 레이아웃

캔버스는 항상 디바이스 기준 해상도(PRD FR-5)로 만들고 `transform: scale()`로 비율을 유지한 채 화면에 맞춘다. 화면 비율이 다르면 남는 곳은 여백이 된다.

글자와 간격은 `u`, 테두리와 캔버스 안쪽 여백은 캔버스의 짧은 변에 대한 비율이다. 시안에서는 `u`가 짧은 변과 같다. 구현에서는 다음과 같이 정한다.

- 메뉴가 넘치면 넘치지 않을 때까지 `u`를 짧은 변의 60%까지 줄인다.
- `auto`이면 축소한 뒤의 `u`를 화면에서 최소 600px(설명 글자 약 11px)로 유지하고, 넘치지 않으면 650px 이상을 쓴다.
- 가장 작은 `u`로도 넘치면 사진 슬롯을 숨기고 열을 하나 늘린 배치(세로 2열, 가로 3열)로 다시 맞춘다. 열 너비가 `0.5u`보다 좁아지는 화면(휴대폰)에서는 쓰지 않는다.
- 그래도 넘치면 메뉴판 안에서 스크롤한다.
- `auto`에서 높이가 700px 이하이면 사진 슬롯을 숨기고, 500px 이하인 가로 화면은 매장 정보와 메뉴를 좌우로 나누고 메뉴를 한 열로 둔다.

레이어 순서는 아래에서 위로 배경 PNG, 콘텐츠, 테두리 PNG다. 테두리는 `pointer-events: none`이다.

| 요소 | 값 |
|---|---|
| 캔버스 안쪽 여백 | 짧은 변의 `0.085` |
| 영문태그 / 매장명 / 시트명 글자 | `0.0175u` / `0.058u` / `0.030u` |
| 메뉴명·가격 / 설명 글자 | `0.030u` / `0.0185u` |
| 사진 슬롯 높이 | `0.185u` |
| 메뉴 열 간격 / 행 간격 | `0.075u` / `0.032u` |
| 품절 항목 투명도 | `0.5` |

나머지 치수는 시안의 `renderVals()`를 그대로 따른다. 글꼴은 매장명과 시트명에 Nanum Myeongjo, 그 외 텍스트에 Pretendard를 쓴다.

### 테마 색상

| 테마 | text | sub | accent |
|---|---|---|---|
| `light-olive` | `#33381f` | `#6e7350` | `#6f7637` |
| `deep-green` | `#f0ecd8` | `#a9bcab` | `#c8a24a` |
| `cream` | `#3c3120` | `#897354` | `#b5602f` |
| `beige` | `#352a1a` | `#827049` | `#7a8246` |
| `cafe-dark` | `#f5e9d6` | `#cdb595` | `#e0b066` |
| `bistro-light` | `#33241c` | `#604c3d` | `#8c2c1f` |
| `forest-dark` | `#eef0e2` | `#a3b8a6` | `#d0a84d` |
| `forest-light` | `#1f3329` | `#44574b` | `#2f4a3a` |

위 4종은 시안의 값이다. 아래 4종은 시안에 값이 없어 PNG에서 정했다 (설계 결정). `accent`는 테두리 PNG의 색을 기준으로 하고, 세 색상 모두 콘텐츠 영역의 배경 PNG에서 대비가 4.5:1 이상이 되도록 명도를 맞췄다.

에셋은 `design/project/assets/`에서 `public/assets/`로 복사한다.

### 동작

- 디바이스 `auto`는 화면의 가로세로 비율과 가장 가까운 기준 해상도를 고른다 (설계 결정).
- 가격은 `toLocaleString('ko-KR') + '원'`으로 표시한다.
- Excel 값은 `textContent`로만 넣는다. `innerHTML`을 쓰지 않는다.
- 데이터를 갱신할 때 현재 페이지를 이름으로 찾아 유지하고, 자동 전환 타이머를 정리한 뒤 다시 설정한다.

## 7. 테스트 전략

| 수준 | 대상 | 방법 |
|---|---|---|
| 단위 | `parse-menu.mjs`, `view-model.mjs` | 메모리에서 만든 워크북과 일반 값 |
| 통합 | API, SSE, 파일 감시 | 임시 폴더의 `.xlsx`와 임의 포트로 서버 실행 |
| 수동 | 시각적 충실도, 실제 Excel 저장 | 테마 × 디바이스 조합 확인 |

테스트는 `data/menu.xlsx`를 수정하지 않는다. 점주가 바꾸는 운영 데이터이기 때문이다. 서버는 데이터 경로와 포트를 인자로 받을 수 있어야 한다.

## 8. 구현 순서

1. 파싱: 시트 매핑, 항목, 설정, 잘못된 입력 (AC-1~3의 데이터)
2. 서버: `/api/menu`, 정적 파일
3. 화면: 레이아웃, 테마, 페이지 선택 (AC-1~3, AC-9)
4. 실시간 갱신: 감시, SSE, 실패 시 유지 (AC-4~6, AC-10)
5. 자동 전환 (AC-7~8)
