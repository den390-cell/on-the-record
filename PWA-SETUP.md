# On The Record PWA 전환 (초기 단계)

기존 On The Record 화면과 기능 코드는 변경하지 않고, 설치형 웹 앱에 필요한 구성만 추가했습니다.

## 추가 파일
- `public/manifest.webmanifest` — 앱 이름, 실행 모드, 색상, 아이콘
- `public/sw.js` — 앱 진입 화면의 제한적 오프라인 캐시
- `public/icons/` — Android/설치 UI 및 iOS 홈 화면 아이콘
- `public/index.html` — 매니페스트·iOS 메타 태그와 서비스 워커 등록만 추가

## 배포 후 테스트
1. 변경 파일을 기존 프로젝트에 반영하고 Vercel에 배포합니다.
2. `https://내-도메인/manifest.webmanifest`와 `https://내-도메인/sw.js`가 200으로 열리는지 확인합니다.
3. Android Chrome: 브라우저 메뉴에서 `앱 설치` 또는 `홈 화면에 추가`를 선택합니다.
4. iPhone Safari: 공유 버튼 → `홈 화면에 추가`를 선택합니다. iOS 버전에 따라 설치 문구가 다를 수 있습니다.
5. 설치 후 On The Record 실행, 로그인, 노래 검색, 책갈피, 친구/프로필 기능을 확인합니다.
6. 네트워크를 끊었다가 앱을 열어 캐시된 진입 화면은 표시되는지 확인합니다. 노래 데이터/API 및 로그인 기능은 오프라인에서 동작한다고 보장하지 않습니다.

## 중요한 제한
- 이 단계는 PWA 설치 기반을 추가한 것입니다. 실제 Android/iPhone 기기, Vercel 및 Supabase 운영 환경에서 통합 테스트를 수행한 것은 아닙니다.
- API 응답과 인증 정보는 서비스 워커 캐시에 저장하지 않습니다.
- PWA 설치는 HTTPS 환경에서 지원됩니다. Vercel 기본 도메인은 HTTPS를 제공합니다.
- iOS는 Safari에서 홈 화면 추가 방식으로 설치하는 것이 가장 안정적입니다.
- 앱스토어/플레이스토어 패키지 제작은 추후 별도 결정 사항입니다.
