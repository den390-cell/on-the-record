# Supabase 재연결 안내 — On The Record v0.39.8

이 프로젝트에는 Supabase Auth와 사용자별 데이터 연결 코드가 이미 포함되어 있습니다. 이 안내는 기존 프로젝트를 다시 연결할 때 사용합니다. **새 Supabase 프로젝트를 만들거나 기존 테이블을 삭제하지 마세요.**

## 1. Vercel 환경 변수 확인
기존 Vercel 프로젝트의 Settings → Environment Variables에서 다음 두 항목을 확인합니다.

- `SUPABASE_URL`: 기존 Supabase 프로젝트의 Project URL (예: `https://<project-ref>.supabase.co`)
- `SUPABASE_PUBLISHABLE_KEY`: 같은 프로젝트의 공개용 publishable key (`sb_publishable_...`)

두 값은 같은 Supabase 프로젝트에서 가져와야 합니다. `service_role` 또는 secret key를 브라우저용 변수로 넣지 마세요. 값에 따옴표나 앞뒤 공백을 넣지 않습니다. 환경 변수 변경 후에는 Vercel에서 새 배포를 실행해야 적용됩니다.

## 2. 연결 설정 API 확인
배포 후 브라우저에서 `https://<현재-도메인>/api/supabase-config`를 엽니다. 연결 설정이 있으면 `url`과 `publishableKey` 필드가 포함된 JSON이 반환됩니다. 공개용 키는 브라우저에서 사용하도록 설계된 키이므로 이 응답에 포함됩니다. URL이나 키가 없는 경우 503 응답이 나오므로 Vercel 환경 변수를 확인하세요.

이 응답은 **환경 변수 설정 여부만 확인**하며, 로그인이나 데이터베이스 권한이 정상인지까지 증명하지는 않습니다.

## 3. Google 로그인 설정
Supabase Dashboard → Authentication → URL Configuration에서 Site URL을 현재 운영 도메인으로 설정하고, Redirect URLs에 운영 도메인 및 필요한 미리보기 도메인을 추가합니다. Authentication → Providers에서 Google 로그인이 활성화되어 있는지도 확인합니다. Google Cloud OAuth 설정의 승인된 리디렉션 URI에는 Supabase 대시보드에 표시되는 Callback URL을 등록해야 합니다.

## 4. 테이블과 권한
- 기존 테이블과 데이터는 그대로 둡니다. 모든 SQL 파일을 한꺼번에 실행하지 마세요.
- `note_user_recommendation_settings`를 아직 만들지 않은 경우에만 `supabase-note-v0.29.0-recommendation-settings.sql`을 검토해 적용합니다. 파일은 해당 테이블의 RLS 정책을 설정합니다.
- 곡 북마크, 프로필, 친구, 플레이리스트 등은 각각의 SQL 파일과 기능 버전에 따라 별도 스키마가 필요할 수 있습니다. 오류가 난 기능에 해당하는 SQL만 확인하세요.
- 앱은 현재 로그인 후 북마크와 추천 설정을 읽으므로, 해당 테이블과 정책이 없거나 사용자 ID가 맞지 않으면 로그인은 성공해도 일부 데이터 로드가 실패할 수 있습니다.

## 5. 확인 순서
1. `/api/supabase-config`가 HTTP 200인지 확인합니다.
2. 앱에서 Google 로그인을 테스트합니다.
3. 북마크 조회/추가와 추천 취향 저장을 테스트합니다.
4. 브라우저 개발자 도구 Console/Network에서 오류가 발생한 요청의 테이블명과 HTTP 상태를 확인합니다.

이 ZIP은 로컬 정적 검사만 수행했습니다. Vercel 계정이나 Supabase 프로젝트에 직접 접근해 배포·로그인·실데이터 연결을 확인한 것은 아닙니다.
