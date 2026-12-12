# GPtracker

한국 PS 스토어, 닌텐도 e숍, Xbox 스토어의 게임 가격을 매일 기록하고, 가격이 왜 바뀌었는지 함께 보여주는 사이트입니다.

## 내 컴퓨터에서 실행

Node.js 22 이상이 필요합니다. 데이터베이스는 따로 설치하지 않아도 됩니다(`.data/` 폴더에 자동으로 만들어집니다).

```bash
npm install
npm run db:migrate   # 표 만들기
npm run collect      # 스토어에서 지금 가격 수집
npm run dev          # http://localhost:3000
```

| 명령 | 하는 일 |
|---|---|
| `npm run collect` | 모든 스토어 수집 |
| `npm run collect -- eshop` | 이름을 적은 스토어만 수집 (`ps_store`, `eshop`, `xbox_store`, `coupang`) |
| `npm run collect -- --skip eshop` | 적은 스토어만 빼고 수집 |
| `npm run collect -- --minutes 20` | 스토어마다 약 20분만 수집하고 멈춤 |
| `npm run collect -- --all` | 최근에 확인한 게임까지 전부 다시 수집 |
| `npm run discover` | 스토어 목록에서 새 게임을 찾아 추적 목록에 추가 (아래 "새 게임 자동 추가") |
| `npm run discover -- --dry-run` | 추가될 게임만 보여 주고 아무것도 저장하지 않음 |
| `npm run db:seed` | 샘플 게임 6개로 채우기. **기존 데이터를 모두 지웁니다.** 화면 개발용이며 운영 DB에서는 실행하지 마세요. |
| `npm test` / `npm run typecheck` | 테스트 / 타입 검사 |

추적할 게임은 `src/collectors/tracked.ts`에 직접 적거나, 자동 추가 기능이 DB(`discovered_games` 표)에 넣습니다.

### 새 게임 자동 추가

수집 직전마다 각 스토어의 공개 목록을 보고 새 게임을 추가합니다. 추가된 게임은 같은 실행에서 바로 수집됩니다.

| 스토어 | 보는 곳 |
|---|---|
| PS 스토어 | playstation.com 한국 사이트맵의 게임 페이지. 처음 실행할 때 있던 페이지는 기준으로만 기록하고, 그 뒤 새로 생긴 페이지만 추가 |
| Xbox 스토어 | 둘러보기 페이지의 위시리스트 많은 순·인기순 첫 화면 |
| 닌텐도 e숍 | 디지털 BEST(많이 팔린 순) 첫 화면 |

스토어마다 매일 수십 개씩 올라오는 작은 게임까지 모두 넣으면 하루 두 번 수집으로는 다 읽을 수 없어서, 사람들이 실제로 찾는 목록만 봅니다.

- 스토어 페이지에 가격이 있는 콘솔 게임만 추가합니다. 무료 게임, 추가 콘텐츠, 체험판은 빼고, 이미 추적 중인 게임의 다른 에디션도 새 게임으로 넣지 않습니다.
- 이름이 이미 추적 중인 게임과 같으면(대소문자, 기호, 괄호 속 영어 이름, 플랫폼·에디션 표기 무시) 새 게임을 만들지 않고 그 게임에 스토어를 추가합니다.
- 한 스토어에서 한 번에 최대 10개까지 추가합니다(`--max`로 변경).
- 본 항목은 모두 `discovery_seen` 표에 결과(baseline, added, merged, tracked, rejected)와 함께 남아 다시 판단하지 않습니다. 잘못 추가된 게임은 `discovered_games` 표에서 지우면 더는 수집하지 않습니다(그동안 쌓인 가격 기록은 남습니다).

## 배포

구성은 세 부분입니다.

- **Supabase**: 가격 기록을 저장하는 Postgres 데이터베이스
- **GitHub Actions**: 매일 00:37과 12:37(한국 시간)에 PS 스토어와 Xbox 스토어 가격 수집 (`.github/workflows/collect.yml`)
- **한국에 있는 맥**: 닌텐도 e숍 가격 수집 (`scripts/mac-collector`)
- **Vercel**: 사이트

### 1. 데이터베이스 (Supabase)

1. https://supabase.com 에서 프로젝트를 만듭니다. 지역은 Seoul을 고르세요.
2. 프로젝트의 **Connect** 화면에서 **Transaction pooler** 연결 문자열을 복사합니다(포트 6543). `[YOUR-PASSWORD]` 자리를 프로젝트 비밀번호로 바꿉니다.

이 문자열이 `DATABASE_URL`입니다. 비밀번호가 들어 있으니 코드나 채팅에 붙여넣지 말고 아래 두 곳에만 넣으세요.

### 2. 매일 수집 (GitHub Actions)

1. 이 폴더(`gptracker`)를 GitHub 저장소로 올립니다.
2. 저장소 **Settings > Secrets and variables > Actions > New repository secret**에서 `DATABASE_URL`을 추가합니다.
3. **Actions** 탭에서 **Collect prices > Run workflow**로 한 번 직접 실행해 봅니다. 표 만들기와 첫 수집이 함께 이뤄집니다.

쿠팡 디스크 가격을 수집하려면 `COUPANG_ACCESS_KEY`, `COUPANG_SECRET_KEY`도 같은 방법으로 추가합니다. 없으면 쿠팡만 건너뜁니다.

알아둘 점:

- 저장소에 60일 동안 활동이 없으면 GitHub가 예약 실행을 멈춥니다. 메일로 알림이 오고, Actions 탭에서 다시 켤 수 있습니다.
- 예약 시각은 몇 분에서 수십 분 늦어질 수 있습니다.
- 한 게임이라도 수집에 실패하면 실행이 실패로 표시되고 GitHub가 메일을 보냅니다. 스토어 페이지 구조가 바뀌었을 때 알아차리기 위한 것입니다.

### 닌텐도 e숍은 한국의 컴퓨터에서 수집

닌텐도 스토어는 GitHub 서버의 요청에 빈 페이지를 돌려줘서, GitHub Actions에서는 닌텐도를 건너뜁니다. 대신 한국에 있는 맥에서 매일 00:40과 12:40에 닌텐도만 수집해 같은 데이터베이스에 저장합니다. 그 시각에 맥이 잠들어 있으면 깨어날 때 실행되고, 전원이 꺼져 있던 날은 건너뜁니다.

```bash
sh scripts/mac-collector/install.sh
```

처음 실행하면 `~/gptracker-collector`에 프로젝트 사본을 만들고 `.env.collect` 파일을 엽니다. `DATABASE_URL=` 뒤에 연결 문자열을 붙여넣고 저장한 뒤 같은 명령을 한 번 더 실행하면 등록됩니다. 기록은 `~/Library/Logs/gptracker-collect-eshop.log`에 남고, `sh scripts/mac-collector/uninstall.sh`로 해제합니다.

### 3. 사이트 (Vercel)

1. https://vercel.com 에서 GitHub 저장소를 가져옵니다(Import).
2. **Environment Variables**에 `DATABASE_URL`을 추가하고 배포합니다.

사이트는 열 때마다 데이터베이스에서 최신 가격을 읽습니다. 서버는 데이터베이스와 가까운 서울 리전에서 실행되도록 `vercel.json`에 지정해 두었습니다.

### 검색엔진 등록과 광고 (선택)

같은 **Environment Variables** 화면에 넣고 다시 배포하면 켜집니다. 넣지 않으면 아무것도 표시되지 않습니다.

- `GOOGLE_SITE_VERIFICATION`: Google Search Console에서 **URL 접두어** 속성을 추가하고 **HTML 태그** 방식을 고르면 나오는 `content="..."` 안의 값입니다. 확인이 끝나면 **Sitemaps**에 `sitemap.xml`을 제출합니다.
- `NAVER_SITE_VERIFICATION`: 네이버 서치어드바이저에서 사이트를 등록하고 **HTML 태그** 방식을 고르면 나오는 `content="..."` 안의 값입니다. 확인 뒤 **요청 > 사이트맵 제출**에 `sitemap.xml`을 넣습니다.
- `NEXT_PUBLIC_ADFIT_UNIT`: 카카오 애드핏(adfit.kakao.com)에서 만든 320×100 배너 광고 단위 ID(`DAN-...`)입니다. 세일 페이지 위쪽에 광고가 나옵니다.

## 수집 주기

게임이 늘어도 수집 시간이 일정하도록, 매번 전부 읽지 않고 나눠 읽습니다(`src/collectors/schedule.ts`).

- **자주 확인(실행할 때마다)**: 세일 중인 게임, 최근 14일 안에 가격이 바뀐 게임, 출시 90일 이내이거나 출시 전인 게임, 새로 추가한 게임
- **가끔 확인(사흘에 한 번)**: 그 밖의 게임
- 확인이 가장 늦어진 게임부터 읽고, 정해진 시간(GitHub 20분, 맥 25분)이 지나면 멈춥니다. 남은 게임은 다음 실행에서 가장 먼저 읽습니다.
- PS 스토어와 Xbox 스토어는 GitHub에서 동시에 수집합니다.

사흘에 한 번 확인하는 게임은 세일 시작이 최대 사흘 늦게 기록될 수 있습니다. 세일이 잡히면 그때부터는 실행할 때마다 확인합니다.

## 구조

```
src/collectors/          가격 수집
  stores/                PS 스토어, 닌텐도 e숍, Xbox 스토어 (공개 상품 페이지를 읽음)
  retail/                디스크 가격 (쿠팡 파트너스 API)과 상품명 매칭 규칙
  detect-changes.ts      이전 가격과 비교해 변동 이유를 판단
  record.ts              가격과 변동 기록을 DB에 저장
  tracked.ts             추적할 게임 목록 (직접 고른 것)
  discovery/, discover.ts  스토어 목록에서 새 게임 찾기
  all-tracked.ts         직접 고른 게임 + 자동 추가된 게임
  run.ts                 수집 실행
src/db/                  표 정의(schema.ts), 연결, 마이그레이션, 샘플 데이터
src/lib/                 화면용 데이터 조회와 가공
src/app/, src/components/  화면
drizzle/                 DB 마이그레이션 파일
```

가격은 통화의 최소 단위 정수로 저장하고(원화는 원, 달러는 센트), 통화는 상품이 속한 지역에서 정해집니다. 가격 기록은 값이 바뀔 때만 한 줄씩 추가됩니다.

## 수집 방식

- 스토어의 robots.txt가 허용하는 공개 상품 페이지만 읽습니다. 게임 하나당 요청 한 번, 요청 사이 3초 간격입니다.
- 스토어 내부 API는 쓰지 않습니다.
- 스토어가 페이지 구조를 바꾸면 수집기가 오류를 내며 멈춥니다. 틀린 가격을 조용히 저장하지 않기 위해서입니다.
