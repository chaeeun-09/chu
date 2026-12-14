# 하루한정

하루에 한 정(錠)씩, 오늘만 한정. PM·PO·QA 8주 공부 플래너와 같이 공부하기.

| 경로 | 설명 |
| --- | --- |
| `index.html` | 8주 로드맵 (오늘 · 일정 캘린더 · 로드맵). 브라우저에 저장, 백엔드 필요 없음 |
| `together/` | 같이 공부하기. 방 코드 입장, 친구 실시간 상태, 관리자 화면, AI 계획. **Supabase 필요** |
| `supabase/schema.sql` | 데이터베이스 테이블과 권한(RLS) |
| `supabase/functions/plan/` | AI 계획을 만드는 Edge Function (Gemini 무료 API) |
| `.github/workflows/pages.yml` | main에 푸시하면 GitHub Pages로 자동 배포 |

배포 주소: `https://chaeeun-09.github.io/chu/` (로드맵), `https://chaeeun-09.github.io/chu/together/` (같이 공부하기)

## 1. GitHub Pages 켜기
저장소 **Settings → Pages → Source**를 **GitHub Actions**로 바꾸고 main에 푸시합니다.

## 2. Supabase 설정 (무료)
1. [supabase.com](https://supabase.com)에서 새 프로젝트를 만듭니다.
2. **SQL Editor**에 `supabase/schema.sql` 내용을 붙여 넣고 실행합니다.
3. **Authentication → Sign In / Providers**에서 **Allow anonymous sign-ins**를 켭니다.
4. **Project Settings → API**(또는 상단 **Connect**)에서 Project URL과 publishable(anon) 키를 복사해 `together/config.js`에 넣습니다.
   - `service_role`/secret 키는 절대 넣지 마세요.

## 3. AI 계획 기능 (선택, 무료)
1. [Google AI Studio](https://aistudio.google.com)에서 API 키를 발급하고, 무료로 쓸 수 있는 Flash 모델 ID를 확인합니다.
2. Supabase 대시보드 **Edge Functions → Deploy a new function → Via Editor**에서 이름을 `plan`으로 하고 `supabase/functions/plan/index.ts` 내용을 붙여 넣어 배포합니다.
   (CLI를 쓴다면 `supabase functions deploy plan`)
3. **Edge Functions → Secrets**에 `GEMINI_API_KEY`(필수)와 `GEMINI_MODEL`(AI Studio에서 확인한 모델 ID)을 추가합니다.

AI는 방을 만든 사람(방장)만 쓸 수 있게 막아 두었습니다.

## 알아 둘 점
- 무료 Supabase 프로젝트는 일주일 동안 사용이 거의 없으면 일시정지됩니다. 대시보드에서 다시 켤 수 있습니다.
- 로그인은 익명 방식이라, 브라우저 데이터를 지우거나 다른 기기에서 열면 새 사람으로 들어갑니다.
- 방 코드는 방을 나누는 용도입니다. 접속한 사람은 기술적으로 다른 방 데이터도 읽을 수 있으니 민감한 내용은 적지 마세요.
