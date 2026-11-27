# Patch Note · v0.24.0

## Home Dashboard Redesign

- 참고 이미지를 바탕으로 On The Record 홈을 다크 네이비·보라색 음악 대시보드로 재구성했습니다.
- PC에서는 좌측 Drawer를 고정 내비게이션으로 사용하고, 모바일·태블릿에서는 반응형 카드와 하단 빠른 메뉴를 표시합니다.
- 노래책 곡 수, 책갈피 수, 기록한 고유 곡 수, 실제로 불렀다고 기록한 횟수를 현재 앱 데이터에서 계산합니다.
- 최근 7일 활동 그래프와 노래책 장르 분포, 최근 선곡 기록, 오늘의 한 페이지, 랜덤 선곡 UI를 배치했습니다.
- 기존 랜덤 선곡 필터와 버튼 ID를 유지했습니다.

## 유지 사항

- `/api/songs`, `/api/supabase-config`, Vercel 설정, PWA manifest/service worker는 변경하지 않았습니다.
- Supabase 스키마 변경 및 SQL 적용이 필요하지 않습니다.

## 확인 사항

- JavaScript 구문 검사 통과
- CSS 파서 검사 통과
- HTML 중복 ID 검사 통과
- ZIP 무결성 검사 통과
- 이 환경에서는 브라우저의 로컬 미리보기 실행이 제한되어 실제 시각 렌더링, Vercel 배포, 실제 Supabase 로그인 연동은 아직 검증하지 못했습니다. 배포 후 체크리스트에 따라 확인해 주세요.


## Desktop-first correction (post-deploy patch)

- Corrected conflicting legacy `#app` grid and `.page` sizing rules that caused narrow, vertically wrapped dashboard cards on desktop.
- Desktop now uses a fixed 220px navigation rail and a full-width content canvas.
- Dashboard sections use explicit responsive grids; tablet widths reduce stat columns.
- Mobile navigation and existing small-screen behavior are retained.
- No database schema or API changes.
