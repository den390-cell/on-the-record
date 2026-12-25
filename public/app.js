/* 온더레 — 번호만 보는 노래책
 * 하는 일은 넷: 찾기(필터 포함), 번호 크게 보기, 책갈피, 아무거나 한 곡.
 * 예전 화면이 남긴 기록(부른 곡·메모·숙련도·플레이리스트 등)은 기기와 계정에 그대로 두고 건드리지 않아요. */
(() => {
  'use strict';

  const FAV_KEY = 'heonjeokbang:favorites'; // 예전 화면과 같은 칸이라 책갈피가 이어져요
  const SORT_KEY = 'otr:sort:v1';
  const NOTICE_KEY = 'otr:notice-hidden:v1';
  const SB_SCRIPT = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.4/dist/umd/supabase.min.js';
  const $ = (sel) => document.querySelector(sel);
  const read = (k, fallback) => { try { const v = localStorage.getItem(k); return v == null ? fallback : JSON.parse(v); } catch (_) { return fallback; } };
  const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} };
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
  const warn = (where, e) => console.warn('[온더레 ' + where + ']', e && e.message ? e.message : e);
  const wide = window.matchMedia('(min-width: 860px)');
  const bmIcon = (on) => `<svg class="bm${on ? ' on' : ''}" viewBox="0 0 24 24" aria-hidden="true"><path class="bm-body" d="M5 19.5V5a3 3 0 0 1 3-3h11v15H7.5A2.5 2.5 0 0 0 5 19.5z"/><path d="M5 19.5A2.5 2.5 0 0 0 7.5 22H19v-5"/><path class="bm-rib" d="M12 ${on ? 17 : 2}v${on ? 7 : 8}l2-1.6 2 1.6V${on ? 17 : 2}"/></svg>`;

  let toastTimer = 0;
  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg; t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.hidden = true; }, 2400);
  }

  // ---------- 곡 ----------
  const CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
  const norm = (s) => String(s || '').toLowerCase().normalize('NFKC').replace(/[\s()\[\]·.,!?'"~\-_/]/g, '');
  const initials = (s) => [...s].map((c) => { const i = c.charCodeAt(0) - 0xAC00; return i >= 0 && i < 11172 ? CHO[Math.floor(i / 588)] : c; }).join('');
  // 노래책 순서: 한글, 영어·숫자, 그 밖(일본어 등)
  const group = (s) => /^[가-힣]/.test(s) ? 0 : /^[a-z0-9]/i.test(s) ? 1 : 2;
  let SONGS = [], BY_ID = new Map();

  // ---------- 정렬 (고른 순서는 이 기기에 기억해요) ----------
  const ko = new Intl.Collator('ko');
  const byName = (a, b) => group(a.title) - group(b.title) || ko.compare(a.title, b.title);
  const SORTS = {
    name: ['이름순', byName],
    number: ['번호순', (a, b) => (!a.tj - !b.tj) || a.tj - b.tj || byName(a, b)], // 번호 없는 곡은 맨 뒤
    newest: ['최신순', (a, b) => b.added - a.added || byName(a, b)]
  };
  let sort = read(SORT_KEY, 'name');
  if (!Object.hasOwn(SORTS, sort)) sort = 'name';
  const sortSongs = () => SONGS.sort(SORTS[sort][1]);

  async function loadSongs() {
    const res = await fetch('/api/songs', { headers: { Accept: 'application/json' } });
    if (!res.ok) throw new Error('songs ' + res.status);
    const data = await res.json();
    SONGS = (data.songs || []).map((s) => {
      const cover = Array.isArray(s.cover) ? s.cover : [];
      const main = norm([s.title, s.artist, s.tj].join(' '));
      return { id: String(s.id), tj: String(s.tj || ''), title: s.title || '', artist: s.artist || '', cover, added: Date.parse(s.createdTime) || 0, genre: Array.isArray(s.genre) ? s.genre : [], img: /^https:\/\//.test(s.notionCover || '') ? s.notionCover : '', main, cho: initials(main) };
    });
    sortSongs();
    BY_ID = new Map(SONGS.map((s) => [s.id, s]));
  }

  // ---------- 곡 사진 ----------
  // 목록에는 작은 사진을 받아서 가볍게 해요 (애플 뮤직 사진만 크기를 고를 수 있어요)
  const small = (u) => /mzstatic\.com\//.test(u) ? u.replace(/\/\d+x\d+bb\.(\w+)$/, '/120x120bb.$1') : u;
  const thumb = (s) => `<span class="thumb" aria-hidden="true">${esc([...s.title.trim()][0] || '')}${s.img ? `<img src="${esc(small(s.img))}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">` : ''}</span>`;
  // 사진을 못 받으면 빼요. 목록은 첫 글자, 번호 화면은 번호만 남아요
  document.addEventListener('error', (e) => {
    const im = e.target;
    if (im.tagName !== 'IMG') return;
    if (im.closest('.pic')) { $('#pic').hidden = true; $('#show').classList.remove('has-pic'); }
    if (im.closest('.pic, .thumb')) im.remove();
  }, true);

  // ---------- 책갈피 ----------
  const favs = () => new Set((read(FAV_KEY, []) || []).map(String));
  const unsaved = new Map(); // 아직 계정에 못 올린 책갈피 (곡 id → 꽂음/뺌)
  function toggleFav(id) {
    const f = favs(), on = !f.has(id);
    if (on) f.add(id); else f.delete(id);
    write(FAV_KEY, [...f]);
    if (auth.user || !auth.ready) { unsaved.set(id, on); saveFavs(); }
    return on;
  }
  let saving = false;
  async function saveFavs() {
    if (saving) return;
    if (!auth.synced) { if (auth.ready && auth.user) syncFavs(); return; } // 처음에 못 받아 왔으면 지금 다시 해요
    saving = true;
    try {
      while (unsaved.size && auth.user) {
        const [id, on] = unsaved.entries().next().value, uid = auth.user.id;
        const t = auth.sb.from('bookmarks');
        const { error } = await (on ? t.upsert({ user_id: uid, song_id: id }, { onConflict: 'user_id,song_id' }) : t.delete().eq('user_id', uid).eq('song_id', id));
        if (error) throw error;
        if (unsaved.get(id) === on) unsaved.delete(id); // 저장하는 사이 또 눌렀으면 한 번 더 저장해요
      }
    } catch (e) { warn('책갈피 저장', e); toast('책갈피를 계정에 저장하지 못했어요. 인터넷 연결을 확인해 주세요'); }
    saving = false;
  }

  // ---------- 로그인 (구글 · Supabase) ----------
  const auth = { sb: null, user: null, admin: false, ready: false, synced: false };
  const mergeKey = (uid, what) => `otr:merged:${what}:${uid}`;
  const loadScript = (src) => new Promise((ok, no) => { const el = document.createElement('script'); el.src = src; el.onload = ok; el.onerror = no; document.head.appendChild(el); });
  const isAuthReturn = () => /access_token=|error_description=/.test(location.hash);

  async function initAuth() {
    const returned = isAuthReturn();
    try {
      const res = await fetch('/api/supabase-config');
      if (!res.ok) throw new Error('config ' + res.status);
      const cfg = await res.json();
      if (!cfg.url || !cfg.publishableKey) throw new Error('config empty');
      if (!window.supabase) await loadScript(SB_SCRIPT);
      auth.sb = window.supabase.createClient(cfg.url, cfg.publishableKey, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
      const { data } = await auth.sb.auth.getSession();
      await setUser(data && data.session ? data.session.user : null);
      auth.sb.auth.onAuthStateChange((_ev, session) => {
        const u = session ? session.user : null;
        // 이 콜백 안에서 바로 Supabase를 부르면 멈출 수 있어서 한 박자 뒤에 해요
        if ((u && u.id) !== (auth.user && auth.user.id)) setTimeout(() => setUser(u), 0);
      });
    } catch (e) { warn('로그인', e); }
    auth.ready = true;
    if (!auth.user) unsaved.clear();
    if (returned) {
      let back = ''; try { back = sessionStorage.getItem('otr:after-login') || ''; sessionStorage.removeItem('otr:after-login'); } catch (_) {}
      if (back === '/admin.html' && auth.user) { location.replace('/admin.html'); return; }
      window.history.replaceState(null, '', '/');
      if (auth.user) onlyFav = true; else toast('로그인하지 못했어요. 다시 눌러 주세요');
      draw();
    }
    drawAccount();
  }
  async function setUser(u) {
    auth.user = u; auth.admin = false; auth.synced = false;
    if (u) {
      try { const { data } = await auth.sb.rpc('note_is_admin'); auth.admin = data === true; } catch (_) {}
      await syncFavs();
    }
    if (SONGS.length) draw();
  }
  async function syncFavs() {
    const sb = auth.sb, uid = auth.user.id;
    try {
      const { data, error } = await sb.from('bookmarks').select('song_id').eq('user_id', uid);
      if (error) throw error;
      const remote = new Set((data || []).map((r) => String(r.song_id)));
      // 처음 로그인할 때만 이 기기 책갈피를 계정에 합쳐요. 그다음부터는 계정이 기준이라, 다른 기기에서 지운 책갈피가 되살아나지 않아요.
      let first = false; try { first = !localStorage.getItem(mergeKey(uid, 'bookmarks')); } catch (_) {}
      if (first) {
        const up = [...favs()].filter((id) => !remote.has(id));
        if (up.length) { const r = await sb.from('bookmarks').upsert(up.map((song_id) => ({ user_id: uid, song_id })), { onConflict: 'user_id,song_id' }); if (r.error) throw r.error; }
        up.forEach((id) => remote.add(id));
        try { localStorage.setItem(mergeKey(uid, 'bookmarks'), '1'); } catch (_) {}
      }
      if (!auth.user || auth.user.id !== uid) return;
      unsaved.forEach((on, id) => { if (on) remote.add(id); else remote.delete(id); });
      write(FAV_KEY, [...remote]);
      auth.synced = true;
      saveFavs();
    } catch (e) { warn('책갈피 받기', e); if (unsaved.size) toast('책갈피를 계정에 저장하지 못했어요. 인터넷 연결을 확인해 주세요'); }
  }
  function signIn() {
    if (!auth.sb) { toast('로그인을 준비하지 못했어요. 인터넷 연결을 확인하고 새로 열어 주세요'); return; }
    auth.sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin + '/' } });
  }
  async function signOut() {
    const uid = auth.user && auth.user.id;
    // 서버가 늦거나 거절해도 이 기기에서는 꼭 로그아웃돼야 해요
    try {
      const res = await Promise.race([auth.sb.auth.signOut({ scope: 'local' }), new Promise((ok) => setTimeout(() => ok({ error: new Error('timeout') }), 3000))]);
      if (res && res.error) warn('로그아웃', res.error);
    } catch (e) { warn('로그아웃', e); }
    try {
      const k = auth.sb.auth.storageKey;
      if (k) [k, k + '-code-verifier', k + '-user'].forEach((x) => localStorage.removeItem(x));
      // 계정에서 받은 책갈피 사본만 지워요. 계정에는 그대로 있어요.
      if (uid && localStorage.getItem(mergeKey(uid, 'bookmarks'))) { localStorage.removeItem(FAV_KEY); localStorage.removeItem(mergeKey(uid, 'bookmarks')); }
    } catch (_) {}
    unsaved.clear();
    clearOldCopies(uid);
    await setUser(null);
    toast('로그아웃했어요. 책갈피는 계정에 그대로 있어요');
  }
  // 예전 화면이 계정에서 받아 둔 사본(부른 곡·메모·숙련도)도 로그아웃하면 지워요.
  // 계정에 올라간 적 없는 기록은 이 기기에만 있으니 꼭 남겨요.
  function clearOldCopies(uid) {
    try {
      const HIST = 'tempo:history:v1', NOTES = 'otr:performance-notes:v1';
      const keep = (read(HIST, []) || []).filter((e) => e && e.activityId == null);
      const all = read(NOTES, {}) || {}, notes = {};
      Object.keys(all).forEach((k) => { if (!k.startsWith('activity:')) notes[k] = all[k]; });
      if (localStorage.getItem(HIST)) write(HIST, keep);
      if (localStorage.getItem(NOTES)) write(NOTES, notes);
      if (uid && localStorage.getItem(mergeKey(uid, 'skills'))) ['otr:my-skill:v1', 'otr:missions:v1', mergeKey(uid, 'skills')].forEach((k) => localStorage.removeItem(k));
    } catch (_) {}
  }

  // ---------- 목록 ----------
  let onlyFav = false, current = null, opener = null;
  const chosen = { genre: new Set(), cover: new Set() }; // 고른 필터. 같은 묶음끼리는 '하나라도', 두 묶음은 '둘 다'
  const fits = (s) => ['genre', 'cover'].every((k) => !chosen[k].size || s[k].some((v) => chosen[k].has(v)));
  const filtered = () => chosen.genre.size + chosen.cover.size;
  function hits() {
    const raw = $('#q').value.replace(/\s/g, ''), cho = /^[ㄱ-ㅎ]+$/.test(raw), q = cho ? raw : norm(raw);
    const f = favs(), out = [];
    SONGS.forEach((s) => {
      if (onlyFav && !f.has(s.id)) return;
      if (!fits(s)) return;
      if (!q || (cho ? s.cho : s.main).includes(q)) { out.push([s, '']); return; }
      const by = s.cover.find((c) => (cho ? initials(norm(c)) : norm(c)).includes(q)); // 커버한 사람 이름으로도 찾아요
      if (by) out.push([s, by]);
    });
    return out;
  }
  function draw() {
    const f = favs(), list = hits(), q = $('#q').value;
    $('#tabAll').setAttribute('aria-pressed', !onlyFav); $('#tabFav').setAttribute('aria-pressed', onlyFav);
    $('#tabAll span').textContent = SONGS.length.toLocaleString('ko-KR');
    $('#clear').hidden = !q;
    $('#list').innerHTML = list.map(([s, by]) => `<li><button type="button" class="song" data-open="${esc(s.id)}"><span class="no${s.tj ? '' : ' none'}">${s.tj ? esc(s.tj) : '번호 없음'}</span>${thumb(s)}<span><b>${esc(s.title)}</b><small>${esc(s.artist)}${by ? ` (${esc(by)} 커버)` : ''}</small></span></button><button type="button" class="keep" data-keep="${esc(s.id)}" aria-label="${esc(s.title)} 책갈피" aria-pressed="${f.has(s.id)}">${bmIcon(f.has(s.id))}</button></li>`).join('');
    $('#empty').hidden = list.length > 0;
    $('#empty').textContent = onlyFav && !q && !filtered() ? '목록에서 책 모양을 누르면 여기에 모여요.' : filtered() ? '맞는 곡이 없어요. 필터를 줄여 보세요.' : '찾는 곡이 없어요. 가수 이름이나 번호로도 찾아보세요.';
    const names = [...chosen.genre, ...[...chosen.cover].map((c) => c + ' 커버')];
    $('#picked').hidden = !names.length;
    $('#picked p').textContent = `${names.join(', ')} ${list.length.toLocaleString('ko-KR')}곡`;
    $('#filter').setAttribute('aria-label', names.length ? `정렬과 필터, 필터 ${names.length}개 고름` : '정렬과 필터');
    countFavs(); drawAccount(); drawSong();
  }
  function openFilter() {
    const group = (k, title) => {
      const n = new Map();
      SONGS.forEach((s) => s[k].forEach((v) => n.set(v, (n.get(v) || 0) + 1)));
      return `<fieldset><legend>${title}</legend>${[...n].sort((a, b) => b[1] - a[1]).map(([v, c]) => `<label><input type="checkbox" name="${k}" value="${esc(v)}"${chosen[k].has(v) ? ' checked' : ''}><span>${esc(v)}</span><small>${c}</small></label>`).join('')}</fieldset>`;
    };
    $('#opts').innerHTML = `<fieldset class="sorts"><legend>정렬</legend>${Object.entries(SORTS).map(([k, [name]]) => `<label><input type="radio" name="sort" value="${k}"${k === sort ? ' checked' : ''}><span>${name}</span></label>`).join('')}</fieldset>` + group('genre', '장르') + `<details${chosen.cover.size ? ' open' : ''}><summary>커버한 사람</summary>${group('cover', '커버한 사람')}</details>`;
    countFiltered();
    $('#sheet').showModal(); $('#opts').scrollTop = 0;
  }
  function countFiltered() { const n = hits().length; $('#apply').textContent = n ? `${n.toLocaleString('ko-KR')}곡 보기` : '맞는 곡이 없어요'; }
  function clearFilter() { chosen.genre.clear(); chosen.cover.clear(); draw(); window.scrollTo(0, 0); }
  function countFavs() { let n = 0; favs().forEach((id) => { if (BY_ID.has(id)) n++; }); $('#tabFav span').textContent = n; }
  function drawAccount() {
    const box = $('#account');
    box.hidden = !onlyFav;
    if (!onlyFav) return;
    const installed = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone;
    box.innerHTML = (auth.user
      ? `<p>계정에 저장되고 있어요.</p>${auth.admin ? '<a href="/admin.html">곡 관리</a>' : ''}`
      : '<p>로그인하면 휴대폰과 PC에서 같이 봐요.</p><button type="button" data-act="login">구글로 로그인</button>')
      + (installed ? '' : '<a href="/install.html">앱으로 설치</a>')
      + (auth.user ? '<button type="button" data-act="logout">로그아웃</button>' : '');
  }
  function keep(id) {
    const on = toggleFav(id);
    const b = document.querySelector(`[data-keep="${CSS.escape(id)}"]`);
    if (b) { b.setAttribute('aria-pressed', on); b.innerHTML = bmIcon(on); }
    countFavs(); drawSong();
  }

  // ---------- 번호 화면 ----------
  // 주소(#/song/곡)로 열어서, 휴대폰의 뒤로 가기로 닫을 수 있어요
  const songInUrl = () => { const m = /^#\/song\/(.+)$/.exec(location.hash); try { return m ? BY_ID.get(decodeURIComponent(m[1])) || null : null; } catch (_) { return null; } };
  function openSong(id) {
    const url = '#/song/' + encodeURIComponent(id);
    if (wide.matches || songInUrl()) window.history.replaceState(window.history.state, '', url);
    else { opener = document.activeElement; window.history.pushState({ otr: 1 }, '', url); }
    onUrl();
  }
  function closeSong() {
    if (window.history.state && window.history.state.otr) window.history.back();
    else { window.history.replaceState(null, '', '/'); onUrl(); }
  }
  function onUrl() {
    current = songInUrl() || (wide.matches ? current || SONGS[0] || null : null);
    drawSong();
  }
  function drawSong() {
    const s = current, over = !!s && !wide.matches, was = $('#show').hidden;
    $('#show').hidden = !s;
    $('#left').inert = over;
    document.documentElement.classList.toggle('locked', over);
    $('meta[name=theme-color]').content = over ? '#F0508C' : '#FFFFFF';
    if (!s) { if (!was && opener && opener.isConnected) opener.focus({ preventScroll: true }); opener = null; return; }
    const on = favs().has(s.id);
    $('#no').textContent = s.tj || 'TJ 번호가 없어요'; $('#no').classList.toggle('none', !s.tj);
    $('#title').textContent = s.title; $('#artist').textContent = s.artist;
    const pic = $('#pic'), src = s.img;
    if (pic.dataset.for !== s.id) { pic.dataset.for = s.id; pic.innerHTML = src ? `<img src="${esc(src)}" alt="" referrerpolicy="no-referrer">` : ''; pic.hidden = !src; $('#show').classList.toggle('has-pic', !!src); }
    $('#mark').innerHTML = bmIcon(on) + (on ? '책갈피 빼기' : '책갈피');
    if (over && was) $('#show').focus({ preventScroll: true });
  }
  // 지금 보이는 목록(찾기·책갈피)에서 뽑고, 방금 나온 곡들은 잠시 빼요
  let recent = [];
  function pickAny() {
    const pool = hits().map(([s]) => s).filter((s) => s.tj);
    if (!pool.length) { toast('뽑을 곡이 없어요. 찾는 말이나 필터를 지워 보세요'); return; }
    const skip = new Set(recent.slice(-Math.min(30, Math.floor(pool.length / 2))));
    if (current) skip.add(current.id);
    const rest = pool.filter((s) => !skip.has(s.id));
    const from = rest.length ? rest : pool;
    const s = from[Math.floor(Math.random() * from.length)];
    recent.push(s.id);
    openSong(s.id);
  }

  // ---------- 공지 (곡 관리에서 켰을 때만) ----------
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const safeUrl = (u) => /^https:\/\//i.test(String(u || '').trim()) ? String(u).trim() : '';
  async function loadNotice() {
    if (!auth.sb) return;
    try {
      if (sessionStorage.getItem('otr:notice-closed') === '1') return;
      const { data: n, error } = await auth.sb.from('app_notice').select('*').eq('id', 1).maybeSingle();
      if (error || !n || !n.enabled || !n.title) return;
      const hid = read(NOTICE_KEY, null);
      if (hid && hid.date === today() && hid.ver === n.updated_at) return;
      const img = safeUrl(n.image_url), link = safeUrl(n.link_url);
      const wrap = document.createElement('div'); wrap.className = 'notice-wrap';
      wrap.innerHTML = `<div class="notice" role="dialog" aria-modal="true" aria-labelledby="noticeTitle">${img ? `<img src="${esc(img)}" alt="" referrerpolicy="no-referrer">` : ''}<div class="notice-body">${n.kind === 'ad' ? '<p class="ad">광고</p>' : ''}<h2 id="noticeTitle">${esc(n.title)}</h2>${n.body ? `<p>${esc(n.body)}</p>` : ''}${link ? `<a href="${esc(link)}" target="_blank" rel="noopener noreferrer">${esc(n.button_label || '자세히 보기')}</a>` : ''}</div><div class="notice-foot"><button type="button" data-notice="today">오늘 하루 보지 않기</button><button type="button" data-notice="close">닫기</button></div></div>`;
      const close = (forToday) => {
        try { sessionStorage.setItem('otr:notice-closed', '1'); } catch (_) {}
        if (forToday) write(NOTICE_KEY, { date: today(), ver: n.updated_at });
        wrap.remove(); document.removeEventListener('keydown', onKey, true);
      };
      const onKey = (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(false); } };
      wrap.addEventListener('click', (e) => { const b = e.target.closest('[data-notice]'); if (b) close(b.dataset.notice === 'today'); else if (e.target === wrap) close(false); });
      const pic = wrap.querySelector('img'); if (pic) pic.addEventListener('error', () => pic.remove());
      document.addEventListener('keydown', onKey, true);
      document.body.appendChild(wrap);
      wrap.querySelector('[data-notice=close]').focus();
    } catch (e) { warn('공지', e); }
  }

  // ---------- 누르기 ----------
  const show = (fav) => { onlyFav = fav; draw(); window.scrollTo(0, 0); };
  $('#q').addEventListener('input', () => { if (SONGS.length) { draw(); window.scrollTo(0, 0); } });
  $('#q').addEventListener('keydown', (e) => { if (e.key === 'Enter') e.target.blur(); });
  $('#clear').addEventListener('click', () => { $('#q').value = ''; draw(); window.scrollTo(0, 0); $('#q').focus(); });
  $('#tabAll').addEventListener('click', () => { if (SONGS.length) show(false); });
  $('#tabFav').addEventListener('click', () => { if (SONGS.length) show(true); });
  $('#any').addEventListener('click', pickAny);
  $('#again').addEventListener('click', pickAny);
  $('#mark').addEventListener('click', () => { if (current) keep(current.id); });
  $('#close').addEventListener('click', closeSong);
  $('#list').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.keep) keep(b.dataset.keep); else openSong(b.dataset.open); });
  $('#filter').addEventListener('click', openFilter);
  $('#unfilter').addEventListener('click', clearFilter);
  $('#opts').addEventListener('change', (e) => { const b = e.target; if (b.name === 'sort') { sort = b.value; write(SORT_KEY, sort); sortSongs(); return; } if (b.checked) chosen[b.name].add(b.value); else chosen[b.name].delete(b.value); countFiltered(); });
  $('#reset').addEventListener('click', () => { chosen.genre.clear(); chosen.cover.clear(); document.querySelectorAll('#opts [type=checkbox]').forEach((b) => { b.checked = false; }); countFiltered(); });
  $('#sheet').addEventListener('click', (e) => { if (e.target === e.currentTarget) e.currentTarget.close(); });
  $('#sheet').addEventListener('close', () => { draw(); window.scrollTo(0, 0); });
  $('#account').addEventListener('click', (e) => { const b = e.target.closest('[data-act]'); if (!b) return; if (b.dataset.act === 'login') signIn(); else signOut(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('#sheet').open && current && !wide.matches) closeSong(); });
  window.addEventListener('popstate', onUrl);
  window.addEventListener('online', () => { if (auth.user) saveFavs(); });
  wide.addEventListener('change', onUrl);

  // ---------- 시작 ----------
  async function start() {
    const login = initAuth();
    try { await loadSongs(); } catch (e) {
      warn('곡', e);
      $('#empty').textContent = '노래책을 불러오지 못했어요. 인터넷 연결을 확인하고 다시 열어 주세요.';
      return;
    }
    $('#any').disabled = false; $('#filter').disabled = false;
    if (location.hash === '#/any') { window.history.replaceState(null, '', '/'); draw(); onUrl(); pickAny(); } else { draw(); onUrl(); }
    login.then(loadNotice);
  }
  start();
})();
