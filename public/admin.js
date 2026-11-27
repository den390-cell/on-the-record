/* On The Record 곡 관리 (관리자 전용) — 곡 추가 · 고치기 · 지우기 · 사진 고르기
 * 같은 사이트의 구글 로그인을 그대로 쓰고, 관리자(note_is_admin)만 쓸 수 있어요. */
(() => {
  'use strict';
  const SB_SCRIPT = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.4/dist/umd/supabase.min.js';
  const COLORS = ['#7A4E2D', '#3D5A80', '#4C6B4F', '#6B2D3E', '#2B2D42', '#8C6D3F', '#4A3B6B', '#2F5D62'];
  const $ = (s, r = document) => r.querySelector(s);
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const hash = (s) => { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) | 0; return Math.abs(h); };
  const norm = (s) => String(s || '').toLowerCase().normalize('NFKC').replace(/[\s()\[\]·.,!?'"~\-_/]/g, '');
  const list = (v) => String(v || '').split(',').map((x) => x.trim()).filter(Boolean);
  const plain = (s) => String(s || '').replace(/\s*[(（][^)）]*[)）]\s*/g, ' ').trim();
  let toastTimer = 0;
  const toast = (m) => { const t = $('#toast'); t.textContent = m; t.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, 2400); };

  const st = { mode: 'songs', notice: null, sb: null, songs: [], q: '', filter: 'all', sel: null, draft: null, cands: [], candLoading: false, limit: 200 };

  // ---------- 시작 · 로그인 ----------
  const loadScript = (src) => new Promise((ok, no) => { const el = document.createElement('script'); el.src = src; el.onload = ok; el.onerror = no; document.head.appendChild(el); });
  async function start() {
    try {
      const cfg = await (await fetch('/api/supabase-config')).json();
      if (!window.supabase) await loadScript(SB_SCRIPT);
      st.sb = window.supabase.createClient(cfg.url, cfg.publishableKey, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
      const { data } = await st.sb.auth.getSession();
      const user = data && data.session && data.session.user;
      if (!user) return gate('로그인이 필요해요', '온더레에서 쓰는 구글 계정으로 로그인해 주세요.', true);
      const { data: isAdmin } = await st.sb.rpc('note_is_admin');
      if (isAdmin !== true) return gate('관리자만 들어올 수 있어요', '이 계정은 곡을 관리할 수 없어요.', false);
      await loadSongs();
      $('#newBtn').hidden = false; $('#atabs').hidden = false;
      render();
    } catch (e) {
      console.warn('[admin start]', e);
      gate('열지 못했어요', '잠시 뒤 다시 열어 주세요.', false);
    }
  }
  function gate(title, text, login) {
    $('#body').className = '';
    $('#body').innerHTML = `<section class="card stack gate"><p class="section-title" style="margin:0;font-size:18px">${esc(title)}</p><p class="muted" style="margin:0">${esc(text)}</p>${login ? '<button type="button" class="btn google" data-act="login">G&nbsp; 구글로 로그인</button>' : ''}<a class="btn ghost" href="/">온더레로 돌아가기</a></section>`;
  }
  async function loadSongs() {
    const rows = [];
    for (let from = 0; ; from += 1000) {
      const { data, error } = await st.sb.from('songs').select('*').order('created_at', { ascending: false }).order('id').range(from, from + 999);
      if (error) throw error;
      rows.push(...data);
      if (data.length < 1000) break;
    }
    st.songs = rows;
  }

  // ---------- 목록 ----------
  const hasPhoto = (s) => !!(s.cover_url && s.cover_url.trim());
  const genresAll = () => { const c = new Map(); st.songs.forEach((s) => list(s.genre).forEach((g) => c.set(g, (c.get(g) || 0) + 1))); return [...c.entries()].sort((a, b) => b[1] - a[1]).map(([g]) => g); };
  function filtered() {
    nameIdx = null; // 곡이 바뀌면 이름 목록도 다시 만들어요
    const q = norm(st.q);
    let r = st.songs;
    if (st.filter === 'nophoto') r = r.filter((s) => !hasPhoto(s));
    if (st.filter === 'nogenre') r = r.filter((s) => !list(s.genre).length);
    if (q) r = r.filter((s) => norm([s.title, s.artist, s.tj_number, s.cover].join(' ')).includes(q));
    if (st.filter === 'recent') r = r.slice().sort((a, b) => String(b.created_at).localeCompare(String(a.created_at))).slice(0, 50);
    return r;
  }
  function coverHTML(s, cls) {
    const c = COLORS[hash(s.id || s.title) % COLORS.length];
    const url = s.cover_url && s.cover_url.trim();
    return url ? `<span class="cover ${cls || ''}" style="background:${c}"><img src="${esc(url)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()"></span>` : `<span class="cover ${cls || ''}" style="background:${c}" aria-hidden="true">${esc((s.title || '?').trim()[0] || '?')}</span>`;
  }
  function rowsHTML() {
    const r = filtered();
    return r.slice(0, st.limit).map((s) => `
      <button type="button" class="tr${st.sel === s.id ? ' on' : ''}" data-id="${esc(s.id)}">
        ${coverHTML(s)}
        <span class="ell" style="font-weight:700">${esc(s.title)}</span>
        <span class="ell muted c-artist">${esc(s.artist)}</span>
        <span class="ell muted c-genre">${esc(list(s.genre).join(', '))}</span>
        <span class="tj">${esc(s.tj_number)}</span>
        <span>${hasPhoto(s) ? '' : '<span class="miss">없음</span>'}</span>
      </button>`).join('') + (r.length > st.limit ? `<button type="button" class="btn more" data-act="more">더 보기 (${r.length - st.limit}곡 남음)</button>` : '') + (r.length ? '' : '<p class="empty">찾는 곡이 없어요</p>');
  }
  function renderList() {
    const wrap = $('#rows'); if (wrap) wrap.innerHTML = rowsHTML();
    const noPhoto = st.songs.filter((s) => !hasPhoto(s)).length, noGenre = st.songs.filter((s) => !list(s.genre).length).length;
    $('#count').textContent = `${st.songs.length.toLocaleString()}곡 · 사진 없음 ${noPhoto}곡`;
    const chips = $('#filters');
    if (chips) chips.innerHTML = [['all', '전체'], ['nophoto', `사진 없음 ${noPhoto}`], ['nogenre', `장르 없음 ${noGenre}`], ['recent', '최근 추가']].map(([k, l]) => `<button type="button" class="chip" data-filter="${k}" aria-pressed="${st.filter === k}">${l}</button>`).join('');
  }

  // ---------- 고치기 칸 ----------
  const blank = () => ({ id: null, title: '', artist: '', tj_number: '', mr: '', genre: '', cover: '', namu_url: '', note: '', cover_url: '', cover_source: '' });
  function openSong(id) {
    const s = id ? st.songs.find((x) => x.id === id) : null;
    st.sel = s ? s.id : null;
    st.draft = s ? { ...s } : blank();
    st.cands = [];
    $('#adm').classList.add('editing');
    renderEdit(); renderList();
    if (s && !hasPhoto(s)) findCandidates();
  }
  function editHTML() {
    const d = st.draft;
    if (!d) return `<div class="stack" style="margin:auto;text-align:center;max-width:280px"><p class="section-title" style="margin:0">곡을 골라 주세요</p><p class="muted" style="margin:0;font-size:14px">왼쪽 목록에서 고칠 곡을 누르거나 “+ 새 곡”을 눌러 주세요.</p></div>`;
    const gs = list(d.genre);
    const allG = [...new Set([...genresAll(), ...gs])];
    const isNew = !d.id;
    return `
      <form id="editForm" class="stack" autocomplete="off">
        <div style="display:flex;align-items:center;gap:10px">
          <button type="button" class="btn small ghost mobile-back" data-act="close">‹ 목록</button>
          <strong style="font-size:18px">${isNew ? '새 곡 넣기' : '곡 고치기'}</strong>
          ${d.tj_number && !isNew ? `<span class="muted" style="font-size:13px">TJ ${esc(d.tj_number)}</span>` : ''}
          <span style="flex:1"></span>
          ${isNew ? '' : '<button type="button" class="btn small ghost danger" data-act="delete">삭제</button>'}
        </div>
        <div style="display:flex;gap:14px;align-items:center">
          ${coverHTML(d, 'big-cover')}
          <div class="stack" style="gap:6px">${d.cover_url ? `<span class="muted" style="font-size:13px">사진 출처: ${esc(d.cover_source || '직접 입력')}</span><button type="button" class="btn small ghost" data-act="clear-photo" style="align-self:flex-start;padding:0">사진 빼기</button>` : '<span class="miss">사진 없음</span><span class="muted" style="font-size:13px">아래 후보에서 고르거나<br>사진 주소를 붙여 넣어요</span>'}</div>
        </div>
        <div>
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px"><span class="section-title" style="margin:0">사진 후보</span><button type="button" class="btn small" data-act="find">${st.candLoading ? '찾는 중…' : (st.cands.length ? '다시 찾기' : '사진 찾기')}</button></div>
          <div class="cand">${st.cands.length ? st.cands.slice(0, 8).map((c, i) => `<div><button type="button" data-cand="${i}" class="${d.cover_url === c.url ? 'sel' : ''}" title="${esc(c.label)}"><img src="${esc(c.thumb)}" alt="${esc(c.label)}" referrerpolicy="no-referrer"></button><small>${esc(c.src)}</small></div>`).join('') : `<p class="muted" style="grid-column:1/-1;margin:0;font-size:13px">${st.candLoading ? '애플 뮤직과 디저에서 찾고 있어요…' : '제목과 가수를 넣고 “사진 찾기”를 눌러 주세요.'}</p>`}</div>
        </div>
        <label class="field">사진 주소 (직접 붙여 넣기)<input name="cover_url" value="${esc(d.cover_url)}" placeholder="https://…" inputmode="url"></label>
        <div class="two"><label class="field">TJ 번호<input name="tj_number" value="${esc(d.tj_number)}" inputmode="numeric" required></label><label class="field">MR 번호<input name="mr" value="${esc(d.mr)}"></label></div>
        <label class="field">제목<input name="title" value="${esc(d.title)}" required placeholder="원래 제목 (한국어 뜻)"></label>
        <div class="ac"><label class="field">가수 (쉼표로 여러 명)<input name="artist" value="${esc(d.artist)}" placeholder="한국어로 쳐도 찾아 줘요" data-ac="1" aria-autocomplete="list"></label><div class="ac-list" hidden></div></div>
        <div><span class="field" style="margin-bottom:6px">장르 (여러 개 가능)</span><div class="chips">${allG.map((g) => `<button type="button" class="chip" data-genre="${esc(g)}" aria-pressed="${gs.includes(g)}">${esc(g)}</button>`).join('')}<button type="button" class="chip" data-act="genre-new">+ 새 장르</button></div></div>
        <div class="ac"><label class="field">커버한 사람 (쉼표로 여러 명)<input name="cover" value="${esc(d.cover)}" placeholder="예: 아오쿠모 린, 하나코 나나" data-ac="1" aria-autocomplete="list"></label><div class="ac-list" hidden></div></div>
        <label class="field">나무위키 주소<input name="namu_url" value="${esc(d.namu_url)}" placeholder="https://namu.wiki/w/…" inputmode="url"></label>
        <label class="field">메모<input name="note" value="${esc(d.note)}"></label>
        <div id="dupBox"></div>
        <div class="save-bar">${isNew ? '' : '<button type="button" class="btn ghost" data-act="revert">되돌리기</button>'}<button type="submit" class="btn primary">${isNew ? '노래책에 넣기' : '저장'}</button></div>
      </form>`;
  }
  function renderEdit() { const p = $('#edit'); if (p) { p.innerHTML = editHTML(); checkDup(); } }
  function readForm() {
    const f = $('#editForm'); if (!f) return;
    ['cover_url', 'tj_number', 'mr', 'title', 'artist', 'cover', 'namu_url', 'note'].forEach((k) => { st.draft[k] = f[k].value.trim(); });
  }

  // ---------- 사진 후보 (애플 뮤직 · 디저) ----------
  function jsonp(url, param) {
    return new Promise((ok) => {
      const cb = 'otrAdm' + Math.random().toString(36).slice(2);
      const el = document.createElement('script');
      const done = (v) => { delete window[cb]; el.remove(); ok(v); };
      window[cb] = (v) => done(v);
      el.src = url + (url.includes('?') ? '&' : '?') + param + '=' + cb;
      el.onerror = () => done(null);
      setTimeout(() => window[cb] && done(null), 7000);
      document.head.appendChild(el);
    });
  }
  async function findCandidates() {
    readForm();
    const d = st.draft;
    const term = `${plain(d.title)} ${plain(d.artist)}`.trim();
    if (!term) { toast('제목이나 가수를 먼저 적어 주세요'); return; }
    st.candLoading = true; st.cands = []; renderEdit();
    const [jp, kr, dz] = await Promise.all([
      jsonp(`https://itunes.apple.com/search?term=${encodeURIComponent(term)}&entity=song&limit=6&country=JP`, 'callback'),
      jsonp(`https://itunes.apple.com/search?term=${encodeURIComponent(term)}&entity=song&limit=6&country=KR`, 'callback'),
      jsonp(`https://api.deezer.com/search?q=${encodeURIComponent(term)}&limit=6&output=jsonp`, 'callback')
    ]);
    const seen = new Set(); const out = [];
    const add = (url, thumb, src, label) => { if (!url || seen.has(url)) return; seen.add(url); out.push({ url, thumb: thumb || url, src, label }); };
    [jp, kr].forEach((r) => (r && r.results || []).forEach((x) => x.artworkUrl100 && add(x.artworkUrl100.replace('100x100bb', '600x600bb'), x.artworkUrl100, '애플 뮤직', `${x.trackName} · ${x.artistName}`)));
    (dz && dz.data || []).forEach((x) => x.album && add(x.album.cover_xl || x.album.cover_big, x.album.cover_medium, '디저', `${x.title} · ${x.artist && x.artist.name}`));
    st.cands = out; st.candLoading = false;
    if (!out.length) toast('사진을 못 찾았어요. 제목을 원어로 바꿔 보거나 주소를 붙여 넣어 주세요');
    renderEdit();
  }

  // ---------- 이미 있는 곡 막기 ----------
  // 같은 TJ 번호, 또는 같은 제목+가수인 곡이 있으면 넣지 않아요.
  // (원래부터 번호가 같던 곡을 고칠 때, 번호를 안 바꿨으면 막지 않아요)
  const same = (a, b) => norm(a) && norm(a) === norm(b);
  function findDup(d) {
    const orig = d.id ? st.songs.find((s) => s.id === d.id) : null;
    const tj = String(d.tj_number || '').trim();
    const tjChanged = !orig || String(orig.tj_number || '').trim() !== tj;
    const titleChanged = !orig || norm(orig.title) !== norm(d.title) || norm(orig.artist) !== norm(d.artist);
    return st.songs.find((s) => s.id !== d.id && (
      (tjChanged && tj && String(s.tj_number || '').trim() === tj) ||
      (titleChanged && same(s.title, d.title) && norm(s.artist) === norm(d.artist))
    )) || null;
  }
  function dupHTML(dup, d) {
    const why = String(dup.tj_number || '').trim() === String(d.tj_number || '').trim() ? `TJ ${esc(dup.tj_number)}번` : '같은 제목·가수';
    return `<div class="dup" role="alert"><div class="stack" style="gap:2px;min-width:0"><strong>이미 있는 곡이에요 (${why})</strong><span class="ell">${esc(dup.title)} · ${esc(dup.artist)} · TJ ${esc(dup.tj_number)}</span></div><button type="button" class="btn small" data-id="${esc(dup.id)}">그 곡 열기</button></div>`;
  }
  function showDup(dup, d = st.draft) {
    const box = $('#dupBox'); if (box) box.innerHTML = dup ? dupHTML(dup, d) : '';
    const btn = $('#editForm button[type=submit]'); if (btn) btn.disabled = !!dup;
  }
  function checkDup() {
    if (!st.draft) return;
    const f = $('#editForm'); if (!f) return;
    const d = { ...st.draft, tj_number: f.tj_number.value.trim(), title: f.title.value.trim(), artist: f.artist.value.trim() };
    showDup(d.tj_number || d.title ? findDup(d) : null, d);
  }

  // ---------- 저장 · 지우기 ----------
  async function save() {
    readForm();
    const d = st.draft;
    if (!d.title || !d.tj_number) { toast('TJ 번호와 제목은 꼭 적어 주세요'); return; }
    if (d.namu_url && !/^https:\/\//.test(d.namu_url)) { toast('나무위키 주소는 https:// 로 시작해야 해요'); return; }
    if (d.cover_url && !/^https:\/\//.test(d.cover_url)) { toast('사진 주소는 https:// 로 시작해야 해요'); return; }
    const dup = findDup(d);
    if (dup) { showDup(dup); toast('이미 노래책에 있는 곡이라 넣지 않았어요'); return; }
    const row = { title: d.title, artist: d.artist, tj_number: d.tj_number, mr: d.mr, genre: list(d.genre).join(', '), cover: list(d.cover).join(', '), namu_url: d.namu_url, note: d.note, cover_url: d.cover_url, cover_source: d.cover_url ? (d.cover_source || 'manual') : '', updated_at: new Date().toISOString() };
    const btn = $('#editForm button[type=submit]'); btn.disabled = true;
    try {
      if (d.id) {
        const { data, error } = await st.sb.from('songs').update(row).eq('id', d.id).select('*').single();
        if (error) throw error;
        const i = st.songs.findIndex((s) => s.id === d.id); st.songs[i] = data; st.draft = { ...data };
        toast('저장했어요 · 앱에는 30초 안에 반영돼요');
      } else {
        const { data, error } = await st.sb.from('songs').insert(row).select('*').single();
        if (error) throw error;
        st.songs.unshift(data); st.sel = data.id; st.draft = { ...data };
        toast('노래책에 넣었어요 · 앱에는 30초 안에 반영돼요');
      }
      renderEdit(); renderList();
    } catch (e) { console.warn('[admin save]', e); toast('저장하지 못했어요: ' + (e.message || '알 수 없는 문제')); btn.disabled = false; }
  }
  async function remove() {
    const d = st.draft; if (!d || !d.id) return;
    if (!window.confirm(`“${d.title}”(TJ ${d.tj_number})을 노래책에서 지울까요?\n사람들의 기록에 남은 이 곡도 더 이상 보이지 않아요.`)) return;
    const { error } = await st.sb.from('songs').delete().eq('id', d.id);
    if (error) { toast('지우지 못했어요: ' + error.message); return; }
    st.songs = st.songs.filter((s) => s.id !== d.id); st.sel = null; st.draft = null;
    $('#adm').classList.remove('editing');
    toast('지웠어요'); renderEdit(); renderList();
  }

  // ---------- 가수 · 커버한 사람 자동 완성 ----------
  // 이미 노래책에 있는 이름을 보여 줘서 같은 사람이 두 가지로 적히지 않게 해요.
  // "미세스 그린 애플"처럼 괄호 안 한국어 이름으로 쳐도 "Mrs. Green Apple (미세스 그린 애플)"이 나와요.
  let nameIdx = null;
  function names() {
    if (nameIdx) return nameIdx;
    const c = new Map();
    st.songs.forEach((s) => [...list(s.artist), ...list(s.cover)].forEach((n) => c.set(n, (c.get(n) || 0) + 1)));
    nameIdx = [...c.entries()].map(([n, count]) => ({ n, count, k: norm(n) }));
    return nameIdx;
  }
  const acState = { input: null, items: [], on: -1 };
  function tokenAt(input) {
    const v = input.value, pos = input.selectionStart == null ? v.length : input.selectionStart;
    const start = v.lastIndexOf(',', pos - 1) + 1;
    let end = v.indexOf(',', pos); if (end < 0) end = v.length;
    return { start, end, text: v.slice(start, end).trim() };
  }
  function acClose() {
    if (acState.input) { const box = acState.input.closest('.ac').querySelector('.ac-list'); box.hidden = true; box.innerHTML = ''; acState.input.removeAttribute('aria-expanded'); }
    acState.input = null; acState.items = []; acState.on = -1;
  }
  function acShow(input) {
    const tok = tokenAt(input), q = norm(tok.text);
    const box = input.closest('.ac').querySelector('.ac-list');
    if (!q) { acClose(); return; }
    const others = new Set(list(input.value).map(norm));
    const items = names().filter((x) => x.k.includes(q) && !(x.k === q && others.has(x.k)) )
      .sort((a, b) => (b.k.startsWith(q) - a.k.startsWith(q)) || (b.count - a.count) || a.n.localeCompare(b.n)).slice(0, 6);
    const exact = items.some((x) => x.n === tok.text);
    if (!items.length || (exact && items.length === 1)) { box.hidden = true; box.innerHTML = ''; acState.input = input; acState.items = []; return; }
    acState.input = input; acState.items = items; acState.on = -1;
    box.innerHTML = items.map((x, i) => `<button type="button" class="ac-item" data-ac-pick="${i}"><span class="ell">${esc(x.n)}</span><small>${x.count}곡</small></button>`).join('') + '<p class="ac-hint">새 이름이면 그대로 쓰면 돼요</p>';
    box.hidden = false; input.setAttribute('aria-expanded', 'true');
  }
  function acPick(i) {
    const input = acState.input, x = acState.items[i]; if (!input || !x) return;
    const tok = tokenAt(input), v = input.value;
    const before = v.slice(0, tok.start).replace(/\s*$/, ''), after = v.slice(tok.end);
    const lead = before ? before + ' ' : '';
    input.value = lead + x.n + after;
    const caret = (lead + x.n).length; input.setSelectionRange(caret, caret);
    acClose(); input.focus(); checkDup();
  }
  function acMove(dir) {
    if (!acState.items.length) return;
    acState.on = (acState.on + dir + acState.items.length) % acState.items.length;
    acState.input.closest('.ac').querySelectorAll('.ac-item').forEach((b, i) => b.classList.toggle('on', i === acState.on));
  }
  document.addEventListener('keydown', (ev) => {
    if (!ev.target.dataset || !ev.target.dataset.ac || !acState.items.length || ev.isComposing) return;
    if (ev.key === 'ArrowDown') { ev.preventDefault(); acMove(1); }
    else if (ev.key === 'ArrowUp') { ev.preventDefault(); acMove(-1); }
    else if (ev.key === 'Enter' && acState.on >= 0) { ev.preventDefault(); acPick(acState.on); }
    else if (ev.key === 'Escape') acClose();
  });
  document.addEventListener('pointerdown', (ev) => { if (acState.input && !ev.target.closest('.ac')) acClose(); });
  document.addEventListener('focusin', (ev) => { if (acState.input && ev.target !== acState.input && !ev.target.closest('.ac-list')) acClose(); });

  // ---------- 첫 화면 공지 ----------
  // 앱을 처음 열면 뜨는 팝업이에요. 켜고 끄기, 공지/광고, 제목·내용·사진·링크를 여기서 정해요.
  const safeUrl = (u) => /^https:\/\//i.test(String(u || '').trim()) ? String(u).trim() : '';
  const NOTICE_BLANK = { id: 1, enabled: false, kind: 'notice', title: '', body: '', image_url: '', link_url: '', button_label: '' };
  function noticeHTML(n) {
    const img = safeUrl(n.image_url), link = safeUrl(n.link_url), ad = n.kind === 'ad';
    return `<div class="notice">
      <button type="button" class="notice-x" tabindex="-1" aria-hidden="true">×</button>
      ${img ? `<img class="notice-img" src="${esc(img)}" alt="" referrerpolicy="no-referrer">` : ''}
      <div class="notice-body"><span class="notice-tag${ad ? ' ad' : ''}">${ad ? '광고' : '공지'}</span><h2>${esc(n.title || '제목을 적어 주세요')}</h2>${n.body ? `<p>${esc(n.body)}</p>` : ''}</div>
      ${link ? `<div class="notice-actions"><span class="btn primary wide">${esc(n.button_label || '자세히 보기')} ↗</span></div>` : ''}
      <div class="notice-foot"><button type="button" tabindex="-1">오늘 하루 보지 않기</button><button type="button" tabindex="-1">닫기</button></div>
    </div>`;
  }
  async function loadNotice() {
    const { data, error } = await st.sb.from('app_notice').select('*').eq('id', 1).maybeSingle();
    if (error) throw error;
    st.notice = { ...NOTICE_BLANK, ...(data || {}) };
  }
  function renderNotice() {
    $('#body').className = 'main';
    if (!st.notice) {
      $('#body').innerHTML = '<p class="loading" style="grid-column:1/-1">불러오는 중…</p>';
      loadNotice().then(renderNotice).catch((e) => { console.warn('[notice]', e); $('#body').innerHTML = '<p class="loading" style="grid-column:1/-1">공지 설정을 불러오지 못했어요.</p>'; });
      return;
    }
    const n = st.notice;
    $('#body').innerHTML = `
      <section class="pane edit-pane" style="display:flex">
        <form id="noticeForm" class="stack" autocomplete="off">
          <strong style="font-size:18px">첫 화면 공지</strong>
          <p class="muted" style="margin:0;font-size:13px">온더레를 처음 열면 뜨는 창이에요. 보는 사람이 "오늘 하루 보지 않기"를 눌러도, 내용을 바꿔 저장하면 다시 보여요.</p>
          <label class="sw-row">공지 보여 주기<input type="checkbox" name="enabled" ${n.enabled ? 'checked' : ''}></label>
          <div><span class="field" style="margin-bottom:6px">종류</span><div class="chips"><button type="button" class="chip" data-kind="notice" aria-pressed="${n.kind !== 'ad'}">공지</button><button type="button" class="chip" data-kind="ad" aria-pressed="${n.kind === 'ad'}">광고</button></div></div>
          <label class="field">제목<input name="title" value="${esc(n.title)}" maxlength="60" placeholder="예: 신곡 10곡이 들어왔어요"></label>
          <label class="field">내용<textarea name="body" maxlength="400" placeholder="줄을 바꿔 써도 그대로 보여요">${esc(n.body)}</textarea></label>
          <label class="field">사진 주소 (없어도 돼요)<input name="image_url" value="${esc(n.image_url)}" placeholder="https://…" inputmode="url"></label>
          <div class="two"><label class="field">버튼 링크 (없어도 돼요)<input name="link_url" value="${esc(n.link_url)}" placeholder="https://…" inputmode="url"></label><label class="field">버튼 글씨<input name="button_label" value="${esc(n.button_label)}" maxlength="20" placeholder="자세히 보기"></label></div>
          <div class="save-bar"><button type="submit" class="btn primary">저장</button></div>
        </form>
      </section>
      <section class="pane notice-pane"><span class="section-title" style="margin:0">미리보기</span><div class="preview-box" id="noticePreview">${noticeHTML(n)}</div></section>`;
  }
  function readNotice() {
    const f = $('#noticeForm'); if (!f) return;
    const n = st.notice;
    n.enabled = f.enabled.checked;
    ['title', 'body', 'image_url', 'link_url', 'button_label'].forEach((k) => { n[k] = f[k].value.trim(); });
  }
  async function saveNotice() {
    readNotice(); const n = st.notice;
    if (n.enabled && !n.title) { toast('제목을 적어 주세요'); return; }
    for (const k of ['image_url', 'link_url']) if (n[k] && !safeUrl(n[k])) { toast('주소는 https:// 로 시작해야 해요'); return; }
    const btn = $('#noticeForm button[type=submit]'); btn.disabled = true;
    const row = { id: 1, enabled: n.enabled, kind: n.kind === 'ad' ? 'ad' : 'notice', title: n.title, body: n.body, image_url: n.image_url, link_url: n.link_url, button_label: n.button_label, updated_at: new Date().toISOString() };
    const { data, error } = await st.sb.from('app_notice').upsert(row, { onConflict: 'id' }).select('*').single();
    btn.disabled = false;
    if (error) { toast('저장하지 못했어요: ' + error.message); return; }
    st.notice = { ...NOTICE_BLANK, ...data };
    toast(n.enabled ? '저장했어요 · 다음에 앱을 열면 보여요' : '저장했어요 · 지금은 꺼 둔 상태예요');
  }

  // ---------- 화면 ----------
  function render() {
    document.querySelectorAll('#atabs [data-mode]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mode === st.mode)));
    $('#newBtn').hidden = st.mode !== 'songs';
    if (st.mode === 'notice') { renderNotice(); return; }
    $('#body').className = 'main';
    $('#body').innerHTML = `
      <section class="pane list-pane" aria-label="곡 목록">
        <input class="search" id="q" type="search" placeholder="제목, 가수, TJ 번호로 찾기" value="${esc(st.q)}" autocomplete="off">
        <div class="chips" id="filters"></div>
        <div class="tbl-wrap">
          <div class="tr h"><span></span><span>제목</span><span class="c-artist">가수</span><span class="c-genre">장르</span><span>TJ</span><span>사진</span></div>
          <div id="rows"></div>
        </div>
      </section>
      <section class="pane edit-pane" id="edit" aria-label="곡 고치기"></section>`;
    renderList(); renderEdit();
  }

  document.addEventListener('click', (ev) => {
    const t = ev.target.closest('button, a'); if (!t) return;
    const d = t.dataset;
    if (t.id === 'newBtn') { openSong(null); setTimeout(() => $('#editForm [name=tj_number]').focus(), 30); return; }
    if (d.acPick) { acPick(Number(d.acPick)); return; }
    if (d.mode) { if (st.mode === 'notice') readNotice(); st.mode = d.mode; render(); return; }
    if (d.kind) { readNotice(); st.notice.kind = d.kind; renderNotice(); return; }
    if (d.id) { openSong(d.id); return; }
    if (d.filter) { st.filter = st.filter === d.filter ? 'all' : d.filter; st.limit = 200; renderList(); return; }
    if (d.cand) { readForm(); const c = st.cands[Number(d.cand)]; st.draft.cover_url = c.url; st.draft.cover_source = c.src === '디저' ? 'deezer:admin' : 'itunes:admin'; renderEdit(); return; }
    if (d.genre) { readForm(); const gs = list(st.draft.genre); st.draft.genre = (gs.includes(d.genre) ? gs.filter((g) => g !== d.genre) : [...gs, d.genre]).join(', '); renderEdit(); return; }
    const a = d.act; if (!a) return;
    if (a === 'login') { try { sessionStorage.setItem('otr:after-login', '/admin.html'); } catch (_) {} st.sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin + '/' } }); }
    else if (a === 'more') { st.limit += 300; renderList(); }
    else if (a === 'find') findCandidates();
    else if (a === 'clear-photo') { readForm(); st.draft.cover_url = ''; st.draft.cover_source = ''; renderEdit(); }
    else if (a === 'genre-new') { readForm(); const g = window.prompt('새 장르 이름', ''); if (g && g.trim()) { const gs = list(st.draft.genre); if (!gs.includes(g.trim())) gs.push(g.trim().replace(/,/g, ' ')); st.draft.genre = gs.join(', '); renderEdit(); } }
    else if (a === 'revert') { openSong(st.sel); }
    else if (a === 'delete') remove();
    else if (a === 'close') { $('#adm').classList.remove('editing'); }
  });
  document.addEventListener('submit', (ev) => {
    if (ev.target.id === 'editForm') { ev.preventDefault(); save(); }
    if (ev.target.id === 'noticeForm') { ev.preventDefault(); saveNotice(); }
  });
  let qt = 0;
  document.addEventListener('input', (ev) => {
    if (ev.target.id === 'q') { st.q = ev.target.value; st.limit = 200; clearTimeout(qt); qt = setTimeout(renderList, 120); }
    if (ev.target.dataset && ev.target.dataset.ac) acShow(ev.target);
    if (ev.target.closest && ev.target.closest('#noticeForm')) { readNotice(); const pv = $('#noticePreview'); if (pv) pv.innerHTML = noticeHTML(st.notice); }
    if (['tj_number', 'title', 'artist'].includes(ev.target.name)) checkDup();
    if (ev.target.name === 'cover_url' && st.draft) { st.draft.cover_url = ev.target.value.trim(); st.draft.cover_source = 'manual'; }
  });
  start();
})();
