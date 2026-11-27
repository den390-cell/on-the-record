# v0.29.0 릴리스 체크리스트

- [x] 기준: v0.28.0 개인화 대시보드
- [x] 선호 가수·장르·책갈피·선곡 기록을 반영하는 추천 점수
- [x] 추천 이유 문구 표시
- [x] 계정별 추천 설정 UI 및 Supabase upsert/load
- [x] 설정 테이블 RLS SQL 추가
- [x] 설정 테이블 오류 시 기본 추천과 안내 표시
- [x] JavaScript 문법 검사 (`node --check`)
- [x] CSS 파서 검사 (22개 style 블록, 오류 0)
- [ ] 실제 Supabase 프로젝트에 SQL 적용 및 로그인 계정별 저장 테스트
- [ ] 실제 브라우저의 PC/모바일 시각 검수
- [ ] Vercel 배포 후 회귀 테스트

## 배포 순서
1. 기존 Vercel 프로젝트에 ZIP 파일을 반영합니다.
2. Supabase SQL Editor에서 `supabase-note-v0.29.0-recommendation-settings.sql`을 실행합니다.
3. Google 로그인 후 홈의 `내 취향으로 고른 추천곡`에서 선호 가수/장르를 선택하고 저장합니다.
4. 새로고침 후 설정이 유지되는지 확인합니다.
5. 다른 계정으로 로그인했을 때 설정이 섞이지 않는지 확인합니다.
