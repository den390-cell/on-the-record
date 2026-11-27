// Public browser configuration only. Never expose Supabase secret/service-role keys here.
export default function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'GET 요청만 지원합니다.' });
  }
  // Supabase client needs the project root URL, not the REST endpoint URL.
  // Normalize accidental /rest/v1 or /auth/v1 suffixes to avoid malformed OAuth paths.
  const rawUrl = (process.env.SUPABASE_URL || '').trim();
  const url = rawUrl.replace(/\/(?:rest\/v1|auth\/v1)\/?$/i, '').replace(/\/+$/, '');
  const publishableKey = (process.env.SUPABASE_PUBLISHABLE_KEY || '').trim();
  if (!url || !publishableKey) {
    return res.status(503).json({ error: 'Vercel 환경 변수 SUPABASE_URL 및 SUPABASE_PUBLISHABLE_KEY를 설정해 주세요.' });
  }
  return res.status(200).json({ url, publishableKey });
}
