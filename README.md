# PM·PO·QA 8주 로드맵

PM·PO·QA 직무 준비를 위한 8주 공부 플래너입니다.

- **오늘**: 오늘 할 과제 하나, 2분짜리 첫 단계, 원형 집중 타이머(5분만 하기 · 25분 집중)
- **일정 캘린더**: 날짜별 과제, 개인 일정 추가, "공부 못 하는 날" 표시 시 계획 자동 연기, 공부 기록(메모·링크·스크린샷)
- **로드맵**: 8주 노선도와 주차별 체크리스트
- 체크하지 못한 과제는 다음 날로 자동 이월

## 실행

GitHub Pages: `https://chaeeun-09.github.io/chu/`

로컬: `index.html`을 Chrome이나 Edge로 열면 됩니다. 데이터는 브라우저(localStorage, IndexedDB)에 저장되므로 같은 브라우저로 열고, 가끔 **백업 내보내기**를 눌러 주세요.

## 구성

| 경로 | 설명 |
| --- | --- |
| `index.html` | 8주 로드맵 (단독 실행 가능) |
| `together/index.html` | 같이 공부하기 (claude.ai 아티팩트 전용 기능 사용, 아래 참고) |
| `.github/workflows/pages.yml` | main 브랜치에 푸시하면 GitHub Pages로 자동 배포 |

`together/`는 claude.ai의 저장소·사용자·AI 기능에 의존하므로 GitHub Pages에서는 안내 문구만 보입니다. 친구와 함께 쓰려면 claude.ai 버전을 쓰거나, Firebase·Supabase 같은 백엔드를 붙여야 합니다.
