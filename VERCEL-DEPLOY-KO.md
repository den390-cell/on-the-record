# On The Record v0.20.5 — Vercel 배포 안내

- 기존 프로젝트와 기능을 유지하는 업데이트용 압축 파일입니다.
- 정적 웹 파일은 `public/`에 있고, 서버리스 API는 `api/`에 있습니다.
- `vercel.json`에서 정적 출력 폴더를 `public`으로 지정했습니다.
- Supabase/Notion 환경변수는 이 ZIP에 포함하지 않습니다. 기존 Vercel 프로젝트의 환경변수를 유지하세요.

## 배포
1. 이 ZIP을 압축 해제합니다.
2. Vercel에서 기존 `karaoke` 프로젝트의 Overview로 이동합니다.
3. 기존 배포를 삭제하지 말고, 프로젝트 업데이트 영역에 압축 해제한 프로젝트 폴더를 드롭합니다.
4. 새 Production Deployment가 Ready가 되면 `on-the-record-app.vercel.app`에서 로그인, 노래 검색, 랜덤 선곡을 확인합니다.
5. 테스트가 끝난 뒤에만 기본 도메인 변경 등 후속 작업을 진행합니다.

주의: 이 ZIP은 파일 구조와 압축 무결성만 확인했습니다. 실제 Vercel 계정에서 배포/실행한 것은 아닙니다.
