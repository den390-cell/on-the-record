# On The Record 모바일 배포 로드맵

## 지금 포함된 것
- `public/install.html`: Android/iPhone 설치 안내 페이지
- `mobile-wrapper/`: Capacitor Android 래퍼의 설정 및 빌드 가이드
- 기존 PWA 파일과 On The Record UI/기능 소스는 그대로 보존

## 안전한 적용 순서
1. 현재 Vercel 소스의 백업을 먼저 확보합니다.
2. 기존 소스에 `public/install.html`만 추가해 배포하고 URL을 확인합니다.
3. 별도 로컬 폴더에서 `mobile-wrapper`의 Android 프로젝트를 생성하고 테스트 APK를 빌드합니다.
4. 로그인/OAuth와 모든 On The Record 핵심 기능을 실제 Android 기기에서 검증합니다.
5. 테스트를 마친 뒤 APK 다운로드 링크와 버전/업데이트 정책을 정합니다.

## 주의
이 ZIP의 소스 버전은 Vercel에 현재 배포된 소스와 완전히 일치하는지 확인되지 않았습니다. 전체 프로젝트를 그대로 Vercel에 덮어쓰지 마세요. APK는 이 ZIP에 포함되어 있지 않습니다.
