# On The Record 모바일 배포 준비 (v0.19.0)

이 폴더는 기존 On The Record 프로젝트에 설치 안내 페이지와 Android Capacitor 래퍼의 **초기 설정 파일**을 추가한 준비판입니다. APK 자체는 포함되어 있지 않습니다.

## 1. Vercel에 설치 안내 반영
- 기존 프로젝트의 `public/install.html`을 추가해 배포하면 `https://karaoke-random-five.vercel.app/install.html`에서 안내 페이지를 열 수 있습니다.
- 현재 ZIP은 기존 On The Record 소스의 기준본이므로, 실제 Vercel 최신 소스와 다를 수 있습니다. 전체 ZIP을 무작정 덮어쓰지 말고 `public/install.html`만 기존 프로젝트에 추가하는 것이 안전합니다.

## 2. Android APK 빌드 준비
필요 환경: Node.js LTS, Android Studio, Android SDK.

PowerShell 또는 터미널에서 `mobile-wrapper` 폴더로 이동해 실행:

```bash
npm install
npm run android:add
```

`android` 폴더가 생성된 뒤 Android Studio에서 열어 Gradle 동기화를 완료합니다. Android Studio에서 Build > Build APK(s)를 선택해 테스트 APK를 만듭니다. 배포용 서명 APK/AAB는 별도로 서명 설정이 필요합니다.

## 3. URL 확인
`capacitor.config.ts`의 `server.url`은 현재 확인된 On The Record 도메인 `https://karaoke-random-five.vercel.app`으로 설정했습니다. 도메인이 바뀌면 이 값을 수정해야 합니다.

## 4. 업데이트 모델과 제한
- On The Record의 HTML/CSS/JS 및 서버 측 기능은 Vercel에 배포하면 앱을 다시 설치하지 않고 반영될 수 있습니다. 캐시/브라우저 상태에 따라 앱 재실행이 필요할 수 있습니다.
- Capacitor/Android 네이티브 코드나 권한 변경은 새 APK 빌드 및 배포가 필요할 수 있습니다.
- APK를 직접 배포한다고 해서 설치된 앱을 무인 자동 설치로 업데이트할 수 있는 것은 아닙니다. Android는 설치 출처 및 OS 정책에 따른 사용자 확인이 필요할 수 있습니다.
- 이 설정은 기존 웹사이트를 원격 URL로 여는 얇은 래퍼입니다. Capacitor의 원격 서버 URL 설정은 출시 전에 보안, OAuth 로그인/리디렉션, 뒤로 가기, 파일 업로드, 외부 링크 등을 실제 기기에서 테스트해야 합니다.
- Google Play 출시용으로는 별도 정책 검토와 서명된 AAB가 필요하며, `server.url` 기반 구성의 허용 여부/정책 적합성을 출시 전에 확인해야 합니다.

## 5. 테스트 체크리스트
- [ ] 앱 실행 및 화면 크기/상태바
- [ ] 로그인 및 OAuth 복귀
- [ ] 노래 검색 및 Notion API
- [ ] Supabase 북마크/친구/프로필/랭킹/노래방 기능
- [ ] Android 뒤로 가기 및 외부 링크
- [ ] 배포 후 웹 변경이 앱에 반영되는지

실제 APK 빌드, Android 실기기, Vercel/Supabase 통합 테스트는 아직 수행하지 않았습니다.


### Desktop-first correction
This package supersedes the first v0.24.0 ZIP after desktop screenshot feedback. The correction is CSS-only and fixes conflicting legacy layout rules.
