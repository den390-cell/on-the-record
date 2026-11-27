// v0.47.0: 노래책을 노션 대신 Supabase `songs` 표에서 읽어요.
// 공개용 키(SUPABASE_PUBLISHABLE_KEY)만 써요. songs 표는 누구나 읽기만 가능하고, 쓰기는 관리자만 돼요.
const PAGE_SIZE = 1000;

function toList(value) {
  // 노션의 여러 개 선택(장르, 커버)은 "A, B" 글자로 저장돼 있어서 다시 목록으로 나눠요.
  return String(value || '').split(',').map(v => v.trim()).filter(Boolean);
}

function normalize(row) {
  const tj = String(row.tj_number || '');
  return {
    id: row.id,
    createdTime: row.created_at || '',
    title: String(row.title || '').trim(),
    artist: row.artist || '',
    number: tj,
    tj,
    genre: toList(row.genre),
    skill: row.skill || '',
    cover: toList(row.cover),
    mr: String(row.mr || ''),
    note: row.note || '',
    namuUrl: row.namu_url || null,
    publicUrl: '',
    notionUrl: '',
    notionCover: row.cover_url || ''
  };
}

export default async function handler(req, res) {
  try {
    const rawUrl = (process.env.SUPABASE_URL || '').trim();
    const baseUrl = rawUrl.replace(/\/(?:rest\/v1|auth\/v1)\/?$/i, '').replace(/\/+$/, '');
    const key = (process.env.SUPABASE_PUBLISHABLE_KEY || '').trim();
    if (!baseUrl || !key) {
      return res.status(500).json({ error: 'Vercel 환경 변수 SUPABASE_URL 및 SUPABASE_PUBLISHABLE_KEY를 설정해 주세요.' });
    }
    const rows = [];
    for (let offset = 0; ; offset += PAGE_SIZE) {
      const query = `select=*&order=created_at.desc,id.asc&limit=${PAGE_SIZE}&offset=${offset}`;
      const r = await fetch(`${baseUrl}/rest/v1/songs?${query}`, {
        headers: { apikey: key, Accept: 'application/json' }
      });
      if (!r.ok) throw new Error(`Supabase ${r.status}: ${await r.text()}`);
      const page = await r.json();
      rows.push(...page);
      if (page.length < PAGE_SIZE) break;
    }
    const songs = rows.map(normalize).filter(x => x.title);
    // 곡을 추가·수정하면 몇 초 안에 모두에게 보이도록 짧게만 저장해요
    res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=5, stale-while-revalidate=25');
    res.status(200).json({ count: songs.length, updatedAt: Date.now(), songs });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
}
