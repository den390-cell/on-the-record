# On The Record 브랜딩 정리 안내 (v0.20.4)

이 버전은 기존 사이트의 UI와 기능을 유지하면서 사용자에게 보이는 브랜드를 **On The Record**로 통일한 소스 패키지입니다. 무료 Vercel 주소는 `https://on-the-record-app.vercel.app`입니다.

## 이번 패키지에서 확인한 항목
- 웹 페이지 제목과 상단/메뉴 브랜드 문구: On The Record
- PWA 설치 이름, 설치 안내 페이지 및 아이콘 경로: On The Record
- Capacitor 표시 앱 이름: On The Record
- 프로젝트 메타데이터 버전: 0.20.3
- 오프라인 셸 캐시 접두사: `otr-app-shell-`
- 보조 검사 스크립트 파일명: `odr-...`로 정리

## 일부 내부 이름을 일부러 유지한 이유
`note_*` 형태의 Supabase 테이블/RPC 이름, `supabase-note-*.sql` 파일명, `note:` / `tempo:` / `heonjeokbang:` 로컬 저장소 키, API 경로, 그리고 Capacitor `appId`는 사용자에게 표시되는 브랜드명이 아닙니다. 이 값들을 무작정 바꾸면 기존 계정 데이터·기기 내 기록·데이터베이스 연결·이미 만들어 둔 Android 앱 식별자가 끊길 수 있어 유지했습니다. 이 항목은 브랜드가 덜 바뀐 것이 아니라 기존 데이터 호환성을 지키기 위한 내부 호환 이름입니다.

## 적용 시 주의
1. 기존 Vercel 프로젝트 `karaoke`와 환경변수는 유지하세요. 기존 프로젝트를 삭제하거나 새 프로젝트로 교체하지 마세요.
2. 배포 전 현재 운영 소스를 백업하세요.
3. 이 ZIP을 반영한 뒤 기존 도메인 `karaoke-random-five.vercel.app`과 새 도메인 `on-the-record-app.vercel.app`에서 홈, 곡 검색, 로그인, 책갈피, 선곡 기록을 확인하세요.
4. 이번 브랜딩 변경만을 위해 Supabase SQL 파일을 다시 실행하지 마세요. 기존 DB 변경은 필요하지 않습니다.
5. 실제 Vercel/Supabase 배포 및 Google OAuth는 이 ZIP을 만드는 과정에서 실시간 검증하지 않았습니다.

기존 Android Studio 프로젝트의 `AndroidManifest.xml`, 런처 아이콘, 그리고 OAuth 허용 URL은 별도 설정입니다. 웹 배포가 정상인지 먼저 확인한 뒤 Android 프로젝트를 갱신하세요.
