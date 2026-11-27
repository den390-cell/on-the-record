# On The Record v0.32.0 — 변경 파일

## 수정
- `public/index.html`
  - 홈에서 랜덤 선곡/세션 기록을 가장 먼저 배치
  - 랭킹·선곡 기록·프로필·친구·건의함의 다크 테마 대비 개선
  - 사이드 메뉴 현재 위치 표시
  - 자주 고른 곡 칩을 개별 숨김 처리 (원본 노래책/기록/통계는 삭제하지 않음)
  - 곡 상세 오른쪽 위 더보기 메뉴: 즐겨찾기, 원본 사이트, 곡 건의, 곡 정보 복사
  - 업적 카드에 기존 기록 기반 티어 표시, 프로필 이름 옆 대표 배지 표시
  - 패치노트 v0.32.0 항목 추가
- `package.json`: 버전 0.32.0
- `CHANGELOG.md`: v0.32.0 변경 기록 추가
- `RELEASE-NOTES-v0.32.0.md`: 사용자용 변경 안내
- `RELEASE-CHECKLIST-v0.32.0.md`: 배포 후 확인 항목

## 데이터베이스
- 신규 테이블이나 SQL 변경 없음.
- 기존 `song_activity`, `note_user_achievement_settings`, `note_suggestions`, `bookmarks` 구조를 재사용.
- 자주 고른 곡의 × 버튼은 브라우저에 숨김 표시만 저장하며 원본 곡/기록을 삭제하지 않음.

## 검사 범위
- JavaScript 구문 검사, HTML 태그 짝 검사, ZIP 무결성 검사를 실행.
- 실 Supabase 계정/권한 테스트, Vercel 배포 테스트, 실제 기기 시각 검수는 수행하지 않음.
