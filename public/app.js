/* On The Record — 새 화면 (메인 · 앨범 · 기록 · 통계 · 설정)
 * 예전 화면과 같은 localStorage 칸을 그대로 써서 기록이 이어지고, 로그인하면 계정에도 저장돼요. */
(() => {
  'use strict';

  // ---------- 저장 칸 (예전 화면과 같은 이름) ----------
  const KEY = {
    favorites: 'heonjeokbang:favorites',
    history: 'tempo:history:v1',
    notes: 'otr:performance-notes:v1',
    songKeys: 'otr:song-key-preferences:v1',
    dayStat: 'heonjeokbang:stats:',
    monthStat: 'heonjeokbang:monthstats:',
    queue: 'otr:next-queue:v1',
    pick: 'otr:pick-settings:v1',
    missions: 'otr:missions:v1',
    season: 'otr:season:v1',
    name: 'otr:profile-name:v1',
    skills: 'otr:my-skill:v1',
    photo: 'otr:photo-theme:v1',
    design: 'otr:design:v1'
  };
  const read = (k, fallback) => {
    try { const v = localStorage.getItem(k); return v == null ? fallback : JSON.parse(v); } catch (_) { return fallback; }
  };
  const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (_) { return false; } };

  // ---------- 작은 도구 ----------
  const $ = (sel, root = document) => root.querySelector(sel);
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  // 책갈피 아이콘: 덮인 책. 꽂으면 책이 칠해지고 리본이 아래로 내려와요. 색은 글자색(currentColor)을 따라가서 디자인 9개 모두에 맞아요.
  // 선 아이콘 (책갈피 아이콘과 같은 굵기·색). 이모지 대신 써요
  const ICONS = {
    memo: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
    mic: '<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10v1a7 7 0 0 0 14 0v-1"/><path d="M12 18v4"/>',
    disc: '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="2.5"/>',
    repeat: '<path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/>'
  };
  const ico = (name, cls = '') => `<svg class="ln-ico${cls ? ' ' + cls : ''}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${ICONS[name]}</svg>`;
  const bmIcon = (on) => `<svg class="bm-ico${on ? ' on' : ''}" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path class="bm-body" d="M5 19.5V5a3 3 0 0 1 3-3h11v15H7.5A2.5 2.5 0 0 0 5 19.5z"/><path d="M5 19.5A2.5 2.5 0 0 0 7.5 22H19v-5"/><path class="bm-rib" d="M12 ${on ? 17 : 2}v${on ? 7 : 8}l2-1.6 2 1.6V${on ? 17 : 2}"/></svg>`;
  const pad = (n) => String(n).padStart(2, '0');
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
  const thisMonth = () => today().slice(0, 7);
  const monthLabel = (ym) => `${ym.slice(0, 4)}년 ${Number(ym.slice(5, 7))}월`;
  const dayLabel = (ymd) => ymd ? `${Number(ymd.slice(5, 7))}월 ${Number(ymd.slice(8, 10))}일` : '';
  const hash = (s) => { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) | 0; return Math.abs(h); };
  const COVER_COLORS = ['#7A4E2D', '#3D5A80', '#4C6B4F', '#6B2D3E', '#2B2D42', '#8C6D3F', '#4A3B6B', '#2F5D62'];
  const norm = (s) => String(s || '').toLowerCase().normalize('NFKC').replace(/[\s()\[\]·.,!?'"~\-_/]/g, '');

  let toastTimer = 0;
  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg; t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.hidden = true; }, 2200);
  }

  // ---------- 로그인 · 동기화 (Supabase) ----------
  // 로그인하면 기록·책갈피·숙련도·미션·이름이 계정에 저장돼 휴대폰과 PC에서 같이 보여요.
  const SB_SCRIPT = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.4/dist/umd/supabase.min.js';
  const auth = { sb: null, user: null, admin: false, ready: false, nickname: '', unseen: 0, playlists: [], plLoaded: false };
  const loadScript = (src) => new Promise((ok, no) => { const el = document.createElement('script'); el.src = src; el.onload = ok; el.onerror = no; document.head.appendChild(el); });
  const warn = (where, e) => console.warn('[On The Record ' + where + ']', e && e.message ? e.message : e);

  async function initAuth() {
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
        if ((u && u.id) !== (auth.user && auth.user.id)) setUser(u);
      });
    } catch (e) { warn('auth', e); }
    auth.ready = true;
    if (/access_token=|error_description=/.test(location.hash)) {
      // 곡 관리 페이지에서 로그인했으면 곡 관리로 돌아가요
      let back = ''; try { back = sessionStorage.getItem('otr:after-login') || ''; sessionStorage.removeItem('otr:after-login'); } catch (_) {}
      if (back === '/admin.html' && auth.user) { location.replace('/admin.html'); return; }
      window.history.replaceState(null, '', location.pathname + '#/me');
    }
    render();
  }
  async function setUser(u) {
    auth.user = u; auth.admin = false; auth.nickname = ''; auth.playlists = []; auth.plLoaded = false; auth.unseen = 0;
    if (!u) { render(); return; }
    try { const { data } = await auth.sb.rpc('note_is_admin'); auth.admin = data === true; } catch (_) {}
    render();
    await syncAll();
    render();
  }
  function signIn() {
    if (!auth.sb) { toast('로그인을 준비하는 중이에요. 잠시 뒤 다시 눌러 주세요'); return; }
    auth.sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin + '/' } });
  }
  async function signOut() {
    if (!auth.sb) { toast('로그인을 준비하는 중이에요. 잠시 뒤 다시 눌러 주세요'); return; }
    toast('로그아웃하는 중…');
    // 서버가 늦거나 "이미 끝난 로그인"이라고 거절해도 이 기기에서는 꼭 로그아웃돼야 해요.
    try {
      const res = await Promise.race([auth.sb.auth.signOut({ scope: 'local' }), new Promise((ok) => setTimeout(() => ok({ error: new Error('timeout') }), 3000))]);
      if (res && res.error) warn('logout', res.error);
    } catch (e) { warn('logout', e); }
    try {
      const k = auth.sb.auth.storageKey;
      if (k) [k, k + '-code-verifier', k + '-user'].forEach((x) => localStorage.removeItem(x));
    } catch (_) {}
    // 계정 기록은 계정에 그대로 있어요. 이 기기에 받아 둔 사본은 지워서, 다른 계정으로 로그인해도 섞이지 않게 해요.
    try {
      const uid = auth.user && auth.user.id;
      const unsynced = getHistory().filter((e) => e.activityId == null);
      const n = notes(), keepNotes = {}; unsynced.forEach((e) => { const k = noteKey(e); if (n[k]) keepNotes[k] = n[k]; });
      [KEY.favorites, KEY.skills, KEY.missions].forEach((k) => localStorage.removeItem(k));
      write(KEY.history, unsynced); write(KEY.notes, keepNotes);
      if (uid) ['bookmarks', 'skills'].forEach((w) => localStorage.removeItem(mergeKey(uid, w)));
    } catch (_) {}
    await setUser(null);
    toast('로그아웃했어요. 기록은 계정에 그대로 있어요');
  }


  // ---------- 첫 화면 공지 (관리자가 곡 관리 → 첫 화면 공지에서 정해요) ----------
  const safeUrl = (u) => /^https:\/\//i.test(String(u || '').trim()) ? String(u).trim() : '';
  function noticeHTML(n) {
    const img = safeUrl(n.image_url), link = safeUrl(n.link_url), ad = n.kind === 'ad';
    return `<div class="notice" role="dialog" aria-modal="true" aria-labelledby="noticeTitle">
      <button type="button" class="notice-x" data-notice="close" aria-label="닫기">×</button>
      ${img ? `<img class="notice-img" src="${esc(img)}" alt="" referrerpolicy="no-referrer" onerror="this.remove()">` : ''}
      <div class="notice-body">
        <span class="notice-tag${ad ? ' ad' : ''}">${ad ? '광고' : '공지'}</span>
        <h2 id="noticeTitle">${esc(n.title || '')}</h2>
        ${n.body ? `<p>${esc(n.body)}</p>` : ''}
      </div>
      ${link ? `<div class="notice-actions"><a class="btn primary wide" href="${esc(link)}" target="_blank" rel="noopener noreferrer" data-notice="link">${esc(n.button_label || '자세히 보기')} ↗</a></div>` : ''}
      <div class="notice-foot"><button type="button" data-notice="today">오늘 하루 보지 않기</button><button type="button" data-notice="close">닫기</button></div>
    </div>`;
  }
  const noticeHideKey = 'otr:notice-hidden:v1';
  async function loadNotice() {
    if (!auth.sb) return;
    try {
      if (sessionStorage.getItem('otr:notice-closed') === '1') return;
      const { data, error } = await auth.sb.from('app_notice').select('*').eq('id', 1).maybeSingle();
      if (error || !data || !data.enabled || !data.title) return;
      const hid = read(noticeHideKey, null);
      if (hid && hid.date === today() && hid.ver === data.updated_at) return;
      const wrap = document.createElement('div'); wrap.className = 'notice-wrap'; wrap.innerHTML = noticeHTML(data);
      const close = (todayToo) => {
        try { sessionStorage.setItem('otr:notice-closed', '1'); } catch (_) {}
        if (todayToo) write(noticeHideKey, { date: today(), ver: data.updated_at });
        wrap.remove(); document.removeEventListener('keydown', esc1);
      };
      const esc1 = (e) => { if (e.key === 'Escape') close(false); };
      wrap.addEventListener('click', (e) => {
        const a = e.target.closest('[data-notice]');
        if (e.target === wrap || (a && a.dataset.notice === 'close')) close(false);
        else if (a && a.dataset.notice === 'today') close(true);
      });
      document.addEventListener('keydown', esc1);
      document.body.appendChild(wrap);
    } catch (e) { warn('notice', e); }
  }

  const pendingKeys = new Set(); // 지금 계정에 올리는 중인 기록
  const mergeKey = (uid, what) => `otr:merged:${what}:${uid}`;
  const firstMerge = (uid, what) => { try { return !localStorage.getItem(mergeKey(uid, what)); } catch (_) { return false; } };
  const doneMerge = (uid, what) => { try { localStorage.setItem(mergeKey(uid, what), '1'); } catch (_) {} };

  async function syncAll() {
    const sb = auth.sb, uid = auth.user && auth.user.id;
    if (!sb || !uid) return;
    // 1) 이 기기에서만 남긴 기록을 계정으로 올리기
    try {
      const list = getHistory();
      const local = list.filter((e) => e.activityId == null && !pendingKeys.has(e.eventKey) && (e.type === 'picked' || e.type === 'sung'));
      const n = notes();
      for (let i = 0; i < local.length; i += 100) {
        const part = local.slice(i, i + 100);
        const { data, error } = await sb.from('song_activity').insert(part.map((e) => ({ user_id: uid, song_id: String(e.id), event_type: e.type, occurred_at: e.at || new Date(`${e.date || today()}T12:00:00`).toISOString() }))).select('id');
        if (error) throw error;
        for (let j = 0; j < part.length; j++) {
          const e = part[j], id = data && data[j] && data[j].id;
          if (id == null) continue;
          const old = noteKey(e);
          e.activityId = id; e.eventKey = 'activity:' + id; // 올린 기록은 표시해 둬서 다시 올리지 않아요
          if (n[old]) {
            n['activity:' + id] = n[old]; delete n[old];
            const x = n['activity:' + id];
            await sb.from('song_performance_notes').upsert({ activity_id: id, user_id: uid, score: Number.isFinite(x.score) ? x.score : null, feedback: x.feedback || '', memo: x.memo || '', updated_at: new Date().toISOString() }, { onConflict: 'activity_id' });
          }
        }
        write(KEY.history, list); write(KEY.notes, n);
      }
      try { localStorage.setItem('note:activity-migrated:' + uid, '1'); } catch (_) {}
    } catch (e) { warn('upload history', e); }
    // 2) 계정 기록 받아 오기
    try {
      const { data, error } = await sb.from('song_activity').select('id,song_id,event_type,occurred_at').eq('user_id', uid).order('occurred_at', { ascending: false }).limit(3000);
      if (error) throw error;
      const localDay = (iso) => { const d = new Date(iso); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
      const rows = (data || []).filter((r) => r.event_type === 'picked' || r.event_type === 'sung').map((r) => ({ id: String(r.song_id), type: r.event_type, at: r.occurred_at, date: localDay(r.occurred_at), activityId: r.id, eventKey: 'activity:' + r.id }));
      // 아직 계정에 못 올린 이 기기 기록은 지우지 않고 같이 둬요
      const seen = new Set(rows.map((r) => r.eventKey));
      const keep = getHistory().filter((e) => e.activityId == null && !seen.has(e.eventKey));
      const merged = [...keep, ...rows].sort((a, b) => String(b.at || b.date || '').localeCompare(String(a.at || a.date || '')));
      write(KEY.history, merged.slice(0, 1000));
      const { data: nd } = await sb.from('song_performance_notes').select('activity_id,score,feedback,memo').eq('user_id', uid).limit(3000);
      const n = notes();
      (nd || []).forEach((r) => { n['activity:' + r.activity_id] = { score: r.score == null ? null : Number(r.score), feedback: r.feedback || '', memo: r.memo || '' }; });
      write(KEY.notes, n);
    } catch (e) { warn('pull history', e); }
    // 3) 책갈피 합치기
    try {
      const { data, error } = await sb.from('bookmarks').select('song_id').eq('user_id', uid);
      if (error) throw error;
      const remote = new Set((data || []).map((r) => String(r.song_id)));
      // 처음 로그인할 때만 이 기기 책갈피를 계정에 합쳐요. 그다음부터는 계정이 기준이라, 다른 기기에서 지운 책갈피가 되살아나지 않아요.
      if (firstMerge(uid, 'bookmarks')) {
        const up = [...favs()].filter((id) => !remote.has(id));
        if (up.length) { const r = await sb.from('bookmarks').insert(up.map((song_id) => ({ user_id: uid, song_id }))); if (r.error) throw r.error; }
        up.forEach((id) => remote.add(id));
        doneMerge(uid, 'bookmarks');
      }
      write(KEY.favorites, [...remote]);
    } catch (e) { warn('bookmarks', e); }
    // 4) 내 숙련도 합치기 (계정 값이 우선)
    try {
      const { data, error } = await sb.from('user_song_skill').select('song_id,skill').eq('user_id', uid);
      if (error) throw error;
      const remote = {}; (data || []).forEach((r) => { remote[String(r.song_id)] = r.skill; });
      if (firstMerge(uid, 'skills')) {
        const mine = mySkills();
        const up = Object.keys(mine).filter((id) => !(id in remote) && SKILLS.includes(mine[id]) && mine[id] !== '모름');
        if (up.length) { const r = await sb.from('user_song_skill').upsert(up.map((song_id) => ({ user_id: uid, song_id, skill: mine[song_id] }))); if (r.error) throw r.error; }
        up.forEach((id) => { remote[id] = mine[id]; });
        doneMerge(uid, 'skills');
      }
      write(KEY.skills, remote);
    } catch (e) { warn('skills', e); }
    // 5) 미션 횟수, 이름, 건의 새 답변
    try {
      const { count, error } = await sb.from('note_mission_completions').select('id', { count: 'exact', head: true }).eq('user_id', uid);
      if (error) throw error;
      const m = missionState(); m.done = Math.max(count || 0, m.done || 0); write(KEY.missions, m);
    } catch (e) { warn('missions', e); }
    try {
      const { data } = await sb.from('note_profiles').select('nickname').eq('user_id', uid).maybeSingle();
      auth.nickname = (data && data.nickname) || '';
      if (auth.nickname) write(KEY.name, auth.nickname);
    } catch (e) { warn('profile', e); }
    try {
      const { count } = await sb.from('note_suggestions').select('id', { count: 'exact', head: true }).eq('user_id', uid).eq('response_seen', false);
      auth.unseen = count || 0;
    } catch (e) { warn('suggest count', e); }
    await loadPlaylists();
  }

  // 바뀔 때마다 계정에도 바로 저장 (로그인했을 때만)
  const cloud = {
    async activity(entry) {
      const sb = auth.sb, uid = auth.user && auth.user.id;
      if (!sb || !uid) return;
      pendingKeys.add(entry.eventKey);
      try {
        const { data, error } = await sb.from('song_activity').insert({ user_id: uid, song_id: entry.id, event_type: entry.type, occurred_at: entry.at }).select('id').single();
        if (error) throw error;
        const list = getHistory(); const n = notes();
        const hit = list.find((e) => e.eventKey === entry.eventKey);
        const newKey = 'activity:' + data.id;
        if (hit) { hit.activityId = data.id; hit.eventKey = newKey; write(KEY.history, list); }
        if (n[entry.eventKey]) {
          n[newKey] = n[entry.eventKey]; delete n[entry.eventKey]; write(KEY.notes, n);
          const x = n[newKey];
          await sb.from('song_performance_notes').upsert({ activity_id: data.id, user_id: uid, score: Number.isFinite(x.score) ? x.score : null, feedback: x.feedback || '', memo: x.memo || '', updated_at: new Date().toISOString() }, { onConflict: 'activity_id' });
        }
      } catch (e) { warn('save activity', e); }
      pendingKeys.delete(entry.eventKey);
    },
    async fav(id, on) {
      const sb = auth.sb, uid = auth.user && auth.user.id;
      if (!sb || !uid) return;
      try {
        const q = on ? sb.from('bookmarks').upsert({ user_id: uid, song_id: id }, { onConflict: 'user_id,song_id' }) : sb.from('bookmarks').delete().eq('user_id', uid).eq('song_id', id);
        const { error } = await q; if (error) throw error;
      } catch (e) { warn('save bookmark', e); }
    },
    async skill(id, v) {
      const sb = auth.sb, uid = auth.user && auth.user.id;
      if (!sb || !uid) return;
      try {
        const q = v ? sb.from('user_song_skill').upsert({ user_id: uid, song_id: id, skill: v, updated_at: new Date().toISOString() }) : sb.from('user_song_skill').delete().eq('user_id', uid).eq('song_id', id);
        const { error } = await q; if (error) throw error;
      } catch (e) { warn('save skill', e); }
    },
    async mission(songId, type) {
      const sb = auth.sb, uid = auth.user && auth.user.id;
      if (!sb || !uid) return;
      try { await sb.from('note_mission_completions').insert({ user_id: uid, song_id: String(songId), mission_type: type }); } catch (e) { warn('save mission', e); }
    },
    async name(v) {
      const sb = auth.sb, uid = auth.user && auth.user.id;
      if (!sb || !uid) return;
      try { const { error } = await sb.from('note_profiles').upsert({ user_id: uid, nickname: v, updated_at: new Date().toISOString() }); if (error) throw error; auth.nickname = v; } catch (e) { warn('save name', e); toast('이름을 계정에 저장하지 못했어요'); }
    }
  };

  // ---------- 플레이리스트 (로그인 필요) ----------
  async function loadPlaylists() {
    const sb = auth.sb, uid = auth.user && auth.user.id;
    if (!sb || !uid) return;
    try {
      const { data: lists, error } = await sb.from('note_playlists').select('id,name,owner_user_id,updated_at').order('updated_at', { ascending: false });
      if (error) throw error;
      const ids = (lists || []).map((p) => p.id);
      let rows = [];
      if (ids.length) {
        const r = await sb.from('note_playlist_songs').select('id,playlist_id,song_id,position').in('playlist_id', ids).order('position', { ascending: true });
        if (r.error) throw r.error;
        rows = r.data || [];
      }
      auth.playlists = (lists || []).map((p) => ({ id: p.id, name: p.name, mine: p.owner_user_id === uid, songs: rows.filter((x) => x.playlist_id === p.id).map((x) => ({ row: x.id, id: String(x.song_id), pos: x.position })) }));
      auth.plLoaded = true;
    } catch (e) { warn('playlists', e); }
  }
  const plById = (id) => auth.playlists.find((p) => p.id === id);
  async function plCreate(name) {
    const { data, error } = await auth.sb.from('note_playlists').insert({ owner_user_id: auth.user.id, name }).select('id,name').single();
    if (error) throw error;
    auth.playlists.unshift({ id: data.id, name: data.name, mine: true, songs: [] });
    return data.id;
  }
  async function plAdd(pid, songId) {
    const p = plById(pid); if (!p || p.songs.some((x) => x.id === songId)) return;
    const pos = p.songs.reduce((m, x) => Math.max(m, x.pos || 0), 0) + 1;
    const { data, error } = await auth.sb.from('note_playlist_songs').insert({ playlist_id: pid, song_id: songId, position: pos, added_by: auth.user.id }).select('id').single();
    if (error) throw error;
    p.songs.push({ row: data.id, id: songId, pos });
  }
  async function plRemove(pid, songId) {
    const p = plById(pid); const x = p && p.songs.find((y) => y.id === songId); if (!x) return;
    const { error } = await auth.sb.from('note_playlist_songs').delete().eq('id', x.row);
    if (error) throw error;
    p.songs = p.songs.filter((y) => y !== x);
  }
  async function plMove(pid, songId, dir) {
    const p = plById(pid); if (!p) return;
    const i = p.songs.findIndex((y) => y.id === songId), j = i + dir;
    if (i < 0 || j < 0 || j >= p.songs.length) return;
    const a = p.songs[i], b = p.songs[j];
    [p.songs[i], p.songs[j]] = [b, a];
    p.songs.forEach((x, k) => { x.pos = k + 1; });
    await Promise.all([a, b].map((x) => auth.sb.from('note_playlist_songs').update({ position: x.pos }).eq('id', x.row)));
  }

  // ---------- 곡 데이터 ----------
  let SONGS = [];
  let BY_ID = new Map();
  const tjOf = (s) => (s && (s.tj || s.number)) || '';
  const songName = (s) => s ? s.title : '지워진 곡';

  async function loadSongs() {
    const res = await fetch('/api/songs', { headers: { Accept: 'application/json' } });
    if (!res.ok) throw new Error('songs ' + res.status);
    const data = await res.json();
    SONGS = (data.songs || []).map((s) => ({
      id: String(s.id),
      title: s.title || '',
      artist: s.artist || '',
      tj: s.tj || s.number || '',
      genre: Array.isArray(s.genre) ? s.genre : [],
      skill: s.skill || '',
      cover: Array.isArray(s.cover) ? s.cover : [],
      mr: s.mr || '',
      note: s.note || '',
      namuUrl: s.namuUrl || '',
      img: s.notionCover || '',
      created: s.createdTime || '',
      _q: norm([s.title, s.artist, s.tj || s.number, (s.cover || []).join(' ')].join(' '))
    }));
    BY_ID = new Map(SONGS.map((s) => [s.id, s]));
  }
  const allGenres = () => {
    const c = new Map();
    SONGS.forEach((s) => s.genre.forEach((g) => c.set(g, (c.get(g) || 0) + 1)));
    return [...c.entries()].sort((a, b) => b[1] - a[1]).map(([g]) => g);
  };
  const SKILLS = ['모름', '들어봄', '연습중', '도전가능', '가능'];
  // 숙련도는 사람마다 달라요. 곡 데이터의 값은 쓰지 않고, 내가 정한 값만 써요 (안 정하면 '모름').
  const mySkills = () => read(KEY.skills, {}) || {};
  const mySkill = (id) => { const v = mySkills()[id]; return SKILLS.includes(v) ? v : '모름'; };
  function setMySkill(id, v) {
    const all = mySkills();
    if (!SKILLS.includes(v) || v === '모름') delete all[id]; else all[id] = v;
    write(KEY.skills, all);
    cloud.skill(id, all[id] || null);
  }

  function coverHTML(s, size) {
    const color = COVER_COLORS[hash(s ? s.id : 'x') % COVER_COLORS.length];
    const letter = esc((s && s.title ? s.title.trim()[0] : '?') || '?');
    const style = size ? `width:${size}px;height:${size}px;` : '';
    if (s && s.img) {
      return `<span class="cover" style="${style}background:${color}"><img src="${esc(s.img)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()"></span>`;
    }
    return `<span class="cover" style="${style}background:${color}" aria-hidden="true">${letter}</span>`;
  }

  // ---------- 책갈피 ----------
  const favs = () => new Set((read(KEY.favorites, []) || []).map(String));
  function toggleFav(id) {
    const f = favs();
    if (f.has(id)) { f.delete(id); toast('책갈피에서 뺐어요'); } else { f.add(id); toast('책갈피에 꽂았어요'); }
    write(KEY.favorites, [...f]);
    cloud.fav(id, f.has(id));
    return f.has(id);
  }

  // ---------- 기록 (선곡·불렀어요) ----------
  const getHistory = () => (read(KEY.history, []) || []).filter((e) => e && e.id);
  const noteKey = (e) => e.eventKey || (e.activityId ? 'activity:' + e.activityId : 'legacy:' + e.id + ':' + e.at);
  const notes = () => read(KEY.notes, {}) || {};
  function addHistory(id, type, extra) {
    const at = new Date().toISOString();
    const entry = { eventKey: 'local:' + Date.now() + ':' + Math.random().toString(36).slice(2, 8), id: String(id), type, date: today(), at, activityId: null };
    const list = getHistory();
    list.unshift(entry);
    write(KEY.history, list.slice(0, 1000));
    if (extra && (extra.score !== '' || extra.memo || extra.feedback)) {
      const n = notes();
      n[entry.eventKey] = { score: extra.score === '' ? null : Number(extra.score), feedback: extra.feedback || '', memo: extra.memo || '' };
      write(KEY.notes, n);
    }
    cloud.activity(entry);
    return entry;
  }
  function addViewStat(id) {
    const d = KEY.dayStat + today(), m = KEY.monthStat + thisMonth();
    [d, m].forEach((k) => { const o = read(k, {}) || {}; o[id] = (o[id] || 0) + 1; write(k, o); });
  }

  // ---------- 내 키 ----------
  const KEY_MODES = { basic: '기본', male: '남자', female: '여자' };
  const getKey = (id) => { const k = (read(KEY.songKeys, {}) || {})[id]; return { mode: (k && KEY_MODES[k.mode]) ? k.mode : 'basic', shift: (k && Number.isFinite(+k.shift)) ? +k.shift : 0 }; };
  function setKey(id, next) {
    const all = read(KEY.songKeys, {}) || {};
    const shift = Math.max(-99, Math.min(99, Math.round(next.shift || 0)));
    if (next.mode === 'basic' && shift === 0) delete all[id]; else all[id] = { mode: next.mode, shift };
    write(KEY.songKeys, all);
  }
  const keyText = (id) => { const k = getKey(id); const s = k.shift > 0 ? '+' + k.shift : k.shift < 0 ? '−' + Math.abs(k.shift) : '0'; return k.mode === 'basic' ? `내 키 ${s}` : `${KEY_MODES[k.mode]} 키 ${s}`; };

  // ---------- 다음에 부를 곡 ----------
  const queue = () => (read(KEY.queue, []) || []).map(String).filter((id) => BY_ID.has(id));
  function addQueue(id) {
    const q = queue().filter((x) => x !== id); q.push(id); write(KEY.queue, q);
    renderNextBar(); toast(q.length === 1 ? '다음에 부를 곡으로 넣었어요' : `대기 ${q.length}곡이 됐어요`);
  }
  function removeQueue(id) { write(KEY.queue, queue().filter((x) => x !== id)); renderNextBar(); }
  function renderNextBar() {
    const bar = $('#nextBar');
    const q = queue();
    const s = BY_ID.get(q[0]);
    document.body.classList.toggle('has-next', !!s);
    if (!s) { bar.hidden = true; bar.innerHTML = ''; return; }
    bar.hidden = false;
    bar.innerHTML = `
      <button type="button" class="nb-open" data-go="#/song/${esc(s.id)}">
        ${coverHTML(s, 44)}
        <span class="nb-text"><small>다음에 부를 곡${q.length > 1 ? ` · ${q.length}곡 대기` : ''}</small><strong>${esc(s.title)} · ${esc(s.artist)}</strong></span>
      </button>
      <span class="nb-tj">TJ ${esc(tjOf(s))}</span>
      <span class="nb-key">${esc(keyText(s.id))}</span>
      ${songMemos(s.id).some((o) => o.x.memo || o.x.feedback) ? `<button type="button" class="nb-memo" data-memo="${esc(s.id)}" aria-label="메모 있어요">${ico('memo')}<span class="t"> 메모 있어요</span></button>` : ''}
      <button type="button" class="btn primary pill small" data-sung="${esc(s.id)}">불렀어요</button>
      <button type="button" class="nb-skip" data-unqueue="${esc(s.id)}" aria-label="대기에서 빼기">✕</button>`;
  }

  // ---------- 불렀어요 창 ----------
  function openSung(id) {
    const s = BY_ID.get(id); if (!s) return;
    const dlg = $('#sungDialog');
    dlg.innerHTML = `
      <form method="dialog">
        <h2 id="sungTitle">불렀어요 · ${esc(s.title)}</h2>
        <span class="muted" style="font-size:14px;margin-top:-8px">TJ ${esc(tjOf(s))} · ${esc(keyText(s.id))}</span>
        <label>점수 (비워도 돼요)<input name="score" type="number" inputmode="numeric" min="0" max="100" placeholder="예: 92"></label>
        <div><span class="field-label">오늘 어땠나요? (여러 개 골라도 돼요)</span><div class="chips fb-pick">${FEEDBACKS.map((x) => `<button type="button" class="chip" aria-pressed="false" data-fbpick="${esc(x)}">${esc(x)}</button>`).join('')}</div></div>
        <label>메모<textarea name="memo" maxlength="300" placeholder="후렴 안정적, 키 −1이 편했음…"></textarea></label>
        <div class="s-actions">
          <button class="btn ghost" value="cancel" type="submit">닫기</button>
          <button class="btn primary" value="save" type="submit">일지에 남기기</button>
        </div>
      </form>`;
    dlg.onclose = () => {
      if (dlg.returnValue !== 'save') return;
      const f = dlg.querySelector('form');
      let score = String(f.score.value || '').trim();
      if (score !== '') score = String(Math.max(0, Math.min(100, Math.round(Number(score) || 0))));
      const feedback = [...dlg.querySelectorAll('[data-fbpick][aria-pressed=true]')].map((b) => b.dataset.fbpick).join(', ');
      const before = songMemos(id).map((o) => o.x.score).filter(Number.isFinite);
      const times = getHistory().filter((e) => e.type === 'sung' && e.id === id).length + 1;
      addHistory(id, 'sung', { score, feedback, memo: String(f.memo.value || '').trim().slice(0, 300) });
      removeQueue(id);
      render();
      showFeedback(s, score === '' ? null : Number(score), before, times);
      checkMissionAfterSung(s);
    };
    dlg.returnValue = '';
    dlg.showModal();
    setTimeout(() => dlg.querySelector('input[name=score]').focus(), 30);
  }

  // 부르고 나면 바로 돌려주는 한마디 (지난 점수와 비교)
  function showFeedback(s, score, before, times) {
    const best = before.length ? Math.max(...before) : null, last = before.length ? before[0] : null;
    let big = '', small = '';
    if (score != null && best != null && score > best) { big = `최고 점수 ${score}점`; small = `지금까지 최고는 ${best}점이었어요`; }
    else if (score != null && last != null && score > last) { big = `지난번보다 +${score - last}점`; small = `지난번 ${last}점 → 오늘 ${score}점`; }
    else if (score != null && last != null && score < last) { big = `지난번보다 ${score - last}점`; small = '메모를 보고 다음에 다시 도전해 봐요'; }
    else if (score != null && last != null) { big = `지난번과 같은 ${score}점`; small = '안정적이에요'; }
    else if (times === 1) { big = '이 곡 첫 기록이에요'; small = score != null ? `첫 점수 ${score}점` : '다음엔 점수도 남겨 보세요'; }
    else { big = `이 곡 ${times}번째`; small = '일지에 남겼어요'; }
    if (times > 1 && !small.includes('번째')) small += ` · ${times}번째로 불렀어요`;
    const el = document.createElement('div'); el.className = 'fb-card'; el.setAttribute('role', 'status');
    el.innerHTML = `<strong>${esc(big)}</strong><span>${esc(small)}</span><span class="fb-song">${esc(s.title)}</span>`;
    document.body.appendChild(el);
    setTimeout(() => el.classList.add('out'), 3200); setTimeout(() => el.remove(), 3700);
  }

  // ---------- 랜덤 미션 (이 기기에 저장) ----------
  function makeMission() {
    const genres = allGenres().slice(0, 8);
    const g = genres[Math.floor(Math.random() * genres.length)] || 'JPOP';
    const kinds = [
      { type: 'genre', value: g, text: `${g} 곡 하나 부르기` },
      { type: 'skill', value: '도전가능', text: '‘도전가능’ 곡 하나 불러 보기' },
      { type: 'new', value: '', text: '한 번도 안 불러 본 곡 부르기' },
      { type: 'fav', value: '', text: '책갈피 곡 하나 부르기' }
    ];
    return { ...kinds[Math.floor(Math.random() * kinds.length)], created: today() };
  }
  function missionState() {
    const m = read(KEY.missions, null) || { done: 0, current: null };
    if (!m.current) { m.current = makeMission(); write(KEY.missions, m); }
    return m;
  }
  function missionFits(mission, s) {
    if (!mission || !s) return false;
    if (mission.type === 'genre') return s.genre.includes(mission.value);
    if (mission.type === 'skill') return mySkill(s.id) === mission.value;
    if (mission.type === 'fav') return favs().has(s.id);
    if (mission.type === 'new') return getHistory().filter((e) => e.type === 'sung' && e.id === s.id).length <= 1;
    return false;
  }
  function checkMissionAfterSung(s) {
    const m = missionState();
    if (missionFits(m.current, s)) {
      cloud.mission(s.id, m.current.type);
      m.done = (m.done || 0) + 1; m.current = makeMission(); write(KEY.missions, m);
      setTimeout(() => toast(`미션 성공 · 지금까지 ${m.done}번`), 900);
    }
  }

  // ---------- 업적 · 티어 (예전 규칙 그대로) ----------
  const ACHIEVEMENTS = [
    ['first_pick', '첫 선곡', 'picked', 1], ['pick_10', '선곡 탐험가', 'picked', 10], ['pick_50', '선곡 마스터', 'picked', 50],
    ['first_sung', '첫 완창 도전', 'sung', 1], ['sung_10', '마이크 워밍업', 'sung', 10], ['sung_50', '노래방 단골', 'sung', 50],
    ['bookmark_5', '곡 수집가', 'bookmarks', 5], ['bookmark_25', '보석 같은 취향', 'bookmarks', 25],
    ['artist_3', '취향 탐색가', 'artists', 3], ['mission_1', '첫 미션', 'missions', 1], ['mission_10', '미션 챌린저', 'missions', 10]
  ];
  const TIER_STEPS = { artists: [3, 5, 10, 20], sung: [5, 20, 50, 100], picked: [10, 50, 200, 500], bookmarks: [5, 25, 50, 100], missions: [1, 10, 25, 50] };
  const TIER_NAMES = ['브론즈', '실버', '골드', '다이아'];
  function metrics() {
    const h = getHistory();
    const sung = h.filter((e) => e.type === 'sung');
    const artists = new Set(sung.map((e) => BY_ID.get(e.id)).filter(Boolean).map((s) => s.artist));
    return { picked: h.filter((e) => e.type === 'picked').length, sung: sung.length, bookmarks: favs().size, artists: artists.size, missions: (read(KEY.missions, {}) || {}).done || 0 };
  }
  function tierOf(m) {
    let best = -1;
    Object.entries(TIER_STEPS).forEach(([k, steps]) => steps.forEach((v, i) => { if ((m[k] || 0) >= v && i > best) best = i; }));
    return best < 0 ? '새싹 티어' : TIER_NAMES[best] + ' 티어';
  }

  // ---------- 신곡 (곡 관리에서 넣은 뒤 2주 동안) ----------
  // 예전 곡을 한꺼번에 옮긴 시각(2026-11-27) 이전에 들어온 곡은 신곡이 아니에요.
  const NEW_SINCE = '2026-11-27T16:00:00Z', NEW_DAYS = 14;
  const isNew = (s) => !!(s && s.created && Date.parse(s.created) > Date.parse(NEW_SINCE) && Date.now() - Date.parse(s.created) < NEW_DAYS * 864e5);
  const newBadge = (s) => isNew(s) ? '<span class="new-badge">신곡</span>' : '';
  const newSongs = () => SONGS.filter(isNew).sort((a, b) => String(b.created).localeCompare(String(a.created)));

  // ---------- 곡마다 남긴 메모 ----------
  const FEEDBACKS = ['음정 좋음', '박자 좋음', '고음 시원', '감정 잘 실림', '고음 아쉬움', '가사 헷갈림', '키 높음', '키 낮음', '숨이 참'];
  function songMemos(id) {
    const n = notes();
    return getHistory().filter((e) => e.type === 'sung' && e.id === id)
      .map((e) => ({ e, x: n[noteKey(e)] }))
      .filter((o) => o.x && (o.x.memo || o.x.feedback || Number.isFinite(o.x.score)));
  }
  const fbChips = (fb) => String(fb || '').split(',').map((x) => x.trim()).filter(Boolean).map((x) => `<span class="fb${/아쉬움|헷갈림|높음|낮음|참/.test(x) ? ' bad' : ''}">${esc(x)}</span>`).join('');
  function memoListHTML(list, max = 20) {
    return list.slice(0, max).map(({ e, x }) => `
      <div class="memo-item">
        <div class="memo-top"><span>${esc(dayLabel(e.date))}</span>${Number.isFinite(x.score) ? `<strong>${x.score}점</strong>` : ''}</div>
        ${x.feedback ? `<div class="fbs">${fbChips(x.feedback)}</div>` : ''}
        ${x.memo ? `<p>${esc(x.memo)}</p>` : ''}
      </div>`).join('');
  }
  function openMemoSheet(id) {
    const s = BY_ID.get(id); if (!s) return;
    const dlg = $('#sheet');
    dlg.innerHTML = `<form method="dialog"><h2>지난 메모 · ${esc(s.title)}</h2><span class="muted" style="font-size:14px;margin-top:-8px">TJ ${esc(tjOf(s))} · ${esc(keyText(s.id))}${mySkill(id) ? ' · ' + esc(mySkill(id)) : ''}</span><div class="memo-list">${memoListHTML(songMemos(id), 5)}</div><div class="s-actions"><button class="btn primary" value="ok">확인</button></div></form>`;
    dlg.onclose = null; dlg.returnValue = ''; dlg.showModal();
  }

  // ---------- 맞춤 뽑기 (내 목소리에 맞는 곡) ----------
  // 곡마다 음역대 정보는 없어서, 내가 남긴 기록으로 "편하게 부를 수 있는 곡"을 골라요.
  function fitPool() {
    const keys = read(KEY.songKeys, {}) || {}, n = notes(), best = new Map();
    getHistory().forEach((e) => { const x = e.type === 'sung' && n[noteKey(e)]; if (x && Number.isFinite(x.score)) best.set(e.id, Math.max(best.get(e.id) || 0, x.score)); });
    const why = { skill: 0, key: 0, score: 0 };
    const pool = SONGS.filter((s) => {
      const a = ['가능', '도전가능'].includes(mySkill(s.id)), b = !!keys[s.id], c = (best.get(s.id) || 0) >= 85;
      if (a) why.skill++; if (b) why.key++; if (c) why.score++;
      return a || b || c;
    });
    return { pool, why };
  }

  // ---------- 화면: 뽑기 ----------
  let lastPick = null, lastFit = null, lastUnsung = null, pickSlide = 0;
  // 최근에 뽑은 곡은 다시 안 나오게 (설정에서 끌 수 있어요)
  function freshOnly(pool, on) {
    if (!on || pool.length < 3) return pool;
    const recent = new Set(getHistory().filter((e) => e.type === 'picked').slice(0, Math.min(30, Math.floor(pool.length / 2))).map((e) => e.id));
    const rest = pool.filter((s) => !recent.has(s.id));
    return rest.length ? rest : pool;
  }
  function pickPool(set) {
    const f = favs();
    return SONGS.filter((s) => (!set.genres.length || s.genre.some((g) => set.genres.includes(g)))
      && (!set.skills.length || set.skills.includes(mySkill(s.id)))
      && (!set.favOnly || f.has(s.id)));
  }
  // 안 불러 본 곡: 책갈피·플레이리스트에 담아만 두고 한 번도 안 부른 곡
  function unsungPool() {
    const sungIds = new Set(getHistory().filter((e) => e.type === 'sung').map((e) => e.id));
    const fav = favs(), pl = new Set();
    (auth.playlists || []).forEach((p) => p.songs.forEach((x) => pl.add(x.id)));
    const pool = SONGS.filter((s) => (fav.has(s.id) || pl.has(s.id)) && !sungIds.has(s.id));
    return { pool, fav: pool.filter((s) => fav.has(s.id)).length, pl: pool.filter((s) => pl.has(s.id)).length };
  }
  function doPick(mode) {
    mode = Number(mode) || 0; // 0 한 곡 뽑기, 1 맞춤 뽑기, 2 안 불러 본 곡
    const set = read(KEY.pick, null) || { genres: [], skills: [], favOnly: false };
    const base = mode === 1 ? fitPool().pool : mode === 2 ? unsungPool().pool : pickPool(set);
    if (!base.length) { toast(mode === 1 ? '아직 맞춤 곡이 없어요. 숙련도나 키를 남겨 보세요' : mode === 2 ? '담아 둔 곡을 모두 불러 봤어요. 책갈피를 더 모아 보세요' : '조건에 맞는 곡이 없어요. 조건을 줄여 보세요'); return; }
    const pool = freshOnly(base, set.noRepeat !== false);
    const prev = [lastPick, lastFit, lastUnsung][mode];
    let s = pool[Math.floor(Math.random() * pool.length)];
    if (pool.length > 1 && prev && s.id === prev) s = pool[(pool.indexOf(s) + 1) % pool.length];
    if (mode === 1) lastFit = s.id; else if (mode === 2) lastUnsung = s.id; else lastPick = s.id;
    pickSlide = mode;
    addHistory(s.id, 'picked');
    render();
    const c = $(`.pick-card[data-slide="${pickSlide}"] .cover`); if (c) c.classList.add('spin');
  }
  function viewPick() {
    const set = read(KEY.pick, null) || { genres: [], skills: [], favOnly: false };
    const pool = pickPool(set);
    const fit = fitPool();
    const m = missionState();
    const chip = (on, attr, label, ico = '') => `<button type="button" class="chip" aria-pressed="${on}" ${attr}>${ico}${esc(label)}</button>`;
    const result = (s, slide, again) => {
      const memo = songMemos(s.id).find((o) => o.x.memo || o.x.feedback);
      return `
      <section class="card pick-card" data-slide="${slide}" aria-live="polite"><span class="deco" aria-hidden="true"></span>
        <span class="slide-label">${['한 곡 뽑기', '맞춤 뽑기', '안 불러 본 곡'][slide]}</span>
        ${coverHTML(s)}
        <h2>${esc(s.title)}${newBadge(s)}</h2>
        <span class="artist">${esc(s.artist)}</span>
        <span class="tj"><small>TJ</small>${esc(tjOf(s))}</span>
        <span class="tags">${esc([s.genre.join(' · '), mySkill(s.id), keyText(s.id)].filter(Boolean).join('  ·  '))}</span>
        ${memo ? `<button type="button" class="memo-peek" data-memo="${esc(s.id)}"><b>${ico('memo')} 메모가 있어요</b><span>${esc(memo.x.memo || memo.x.feedback)}</span></button>` : ''}
        <div class="pick-actions">
          <button type="button" class="btn primary wide" data-act="${again}">다시 뽑기</button>
          <button type="button" class="btn" data-queue="${esc(s.id)}">다음에 부를 곡</button>
          <button type="button" class="btn" data-sung="${esc(s.id)}">불렀어요</button>
          <a class="btn ghost wide" href="#/song/${esc(s.id)}" style="height:40px;font-size:14px">곡 정보 보기 ›</a>
        </div>
      </section>`;
    };
    const s0 = BY_ID.get(lastPick), s1 = BY_ID.get(lastFit), s2 = BY_ID.get(lastUnsung);
    const un = unsungPool();
    const slide0 = s0 ? result(s0, 0, 'pick') : `
      <section class="card pick-card" data-slide="0"><span class="deco" aria-hidden="true"></span>
        <span class="slide-label">한 곡 뽑기</span>
        <span class="cover" style="width:168px;height:168px;background:var(--card2);font-size:48px" aria-hidden="true">?</span>
        <h2>오늘 뭐 부르지?</h2>
        <span class="artist">${pool.length.toLocaleString()}곡 중에서 하나를 골라 드려요</span>
        <div class="pick-actions"><button type="button" class="btn primary wide" data-act="pick">한 곡 뽑기</button></div>
        <span class="swipe-hint">옆으로 넘기면 맞춤 뽑기 ›</span>
      </section>`;
    const slide1 = s1 ? result(s1, 1, 'pick-fit') : `
      <section class="card pick-card" data-slide="1"><span class="deco" aria-hidden="true"></span>
        <span class="slide-label">맞춤 뽑기</span>
        <span class="cover fit-cover" style="width:168px;height:168px;font-size:56px" aria-hidden="true">${ico('mic', 'big')}</span>
        <h2>내 목소리에 맞는 곡</h2>
        <span class="artist">내가 편하게 부른 곡 ${fit.pool.length.toLocaleString()}곡 중에서 골라요</span>
        <div class="fit-why"><span>숙련도 가능·도전가능 <b>${fit.why.skill}</b></span><span>키 저장 <b>${fit.why.key}</b></span><span>85점 이상 <b>${fit.why.score}</b></span></div>
        <div class="pick-actions"><button type="button" class="btn primary wide" data-act="pick-fit" ${fit.pool.length ? '' : 'disabled'}>맞춤으로 뽑기</button></div>
        ${fit.pool.length ? '' : '<span class="swipe-hint">곡 정보에서 숙련도나 키를 남기면 여기 모여요</span>'}
      </section>`;
    const slide2 = s2 ? result(s2, 2, 'pick-unsung') : `
      <section class="card pick-card" data-slide="2"><span class="deco" aria-hidden="true"></span>
        <span class="slide-label">안 불러 본 곡</span>
        <span class="cover unsung-cover" style="width:168px;height:168px;font-size:56px" aria-hidden="true">${ico('disc', 'big')}</span>
        <h2>담아만 두고 아직 안 부른 곡</h2>
        <span class="artist">책갈피·플레이리스트에 담은 곡 중 한 번도 안 부른 ${un.pool.length.toLocaleString()}곡에서 골라요</span>
        <div class="fit-why"><span>책갈피 <b>${un.fav}</b></span><span>플레이리스트 <b>${un.pl}</b></span></div>
        <div class="pick-actions"><button type="button" class="btn primary wide" data-act="pick-unsung" ${un.pool.length ? '' : 'disabled'}>안 불러 본 곡 뽑기</button></div>
        ${un.pool.length ? '' : `<span class="swipe-hint">앨범에서 ${bmIcon(false)}을 눌러 책갈피를 모으면 여기 모여요</span>`}
      </section>`;
    const card = `
      <div class="pick-swipe-wrap">
        <div class="pick-swipe" id="pickSwipe" data-start="${pickSlide}">${slide0}${slide1}${slide2}</div>
        <div class="dots" role="tablist" aria-label="뽑기 종류"><button type="button" data-slide-to="0" aria-label="한 곡 뽑기" class="${pickSlide === 0 ? 'on' : ''}"></button><button type="button" data-slide-to="1" aria-label="맞춤 뽑기" class="${pickSlide === 1 ? 'on' : ''}"></button><button type="button" data-slide-to="2" aria-label="안 불러 본 곡 뽑기" class="${pickSlide === 2 ? 'on' : ''}"></button></div>
      </div>`;
    const ns = newSongs();
    const newStrip = ns.length ? `
      <section class="card new-strip" aria-label="신곡">
        <div class="ns-head"><span class="section-title" style="margin:0">신곡</span><span class="muted" style="font-size:13px">넣은 지 2주 안 된 곡 ${ns.length}곡</span></div>
        <div class="ns-row">${ns.slice(0, 12).map((x) => `<a href="#/song/${esc(x.id)}" class="ns-item">${coverHTML(x)}<span class="t">${esc(x.title)}</span><span class="a">${esc(x.artist)}</span></a>`).join('')}</div>
      </section>` : '';
    return `
      ${document.documentElement.dataset.photo ? `<section class="hero" aria-label="내 사진"><div class="page-head"><h1>메인</h1><span class="sub">${pool.length.toLocaleString()}곡 후보</span></div><a class="hero-edit" href="#/me">사진 바꾸기</a></section>` : `<div class="page-head"><h1>메인</h1><span class="sub">${pool.length.toLocaleString()}곡 후보</span></div>`}
      <div class="pick-grid">
        <div class="stack">${card}${newStrip}</div>
        <div class="stack">
          <section class="card filter-row" aria-label="뽑기 조건">
            <span class="label">장르</span>
            <div class="chips">${chip(!set.genres.length, 'data-pg=""', '전체')}${allGenres().map((g) => chip(set.genres.includes(g), `data-pg="${esc(g)}"`, g)).join('')}</div>
            <span class="label">내 숙련도</span>
            <div class="chips">${chip(!set.skills.length, 'data-ps=""', '전체')}${SKILLS.map((k) => chip(set.skills.includes(k), `data-ps="${esc(k)}"`, k)).join('')}</div>
            <div class="chips">${chip(!!set.favOnly, 'data-pf="1"', '책갈피 곡만', bmIcon(!!set.favOnly))}${chip(set.noRepeat !== false, 'data-pr="1"', '최근 뽑은 곡 빼기', ico('repeat'))}</div>
          </section>
          <section class="card mission" aria-label="랜덤 미션">
            <div class="m-text"><span>오늘의 미션 · 지금까지 ${m.done || 0}번 성공</span><strong>${esc(m.current.text)}</strong></div>
            <button type="button" class="btn small" data-act="new-mission">바꾸기</button>
          </section>
          <p class="note">미션에 맞는 곡을 ‘불렀어요’로 남기면 자동으로 성공해요.</p>
        </div>
      </div>`;
  }

  // ---------- 화면: 노래책 ----------
  const book = { q: '', genre: '', skill: '', sort: 'title', limit: 60 };
  function bookList() {
    const q = norm(book.q);
    let list = SONGS.filter((s) => (!book.genre || (book.genre === '★' ? favs().has(s.id) : book.genre === 'NEW' ? isNew(s) : s.genre.includes(book.genre))) && (!book.skill || mySkill(s.id) === book.skill) && (!q || s._q.includes(q)));
    const cmp = { title: (a, b) => a.title.localeCompare(b.title, 'ko'), artist: (a, b) => a.artist.localeCompare(b.artist, 'ko') || a.title.localeCompare(b.title, 'ko'), tj: (a, b) => (Number(a.tj) || 0) - (Number(b.tj) || 0), recent: (a, b) => String(b.created).localeCompare(String(a.created)) }[book.sort];
    return list.slice().sort(cmp);
  }
  function bookRows(list) {
    const f = favs();
    return list.slice(0, book.limit).map((s) => `
      <a class="row" href="#/song/${esc(s.id)}">
        ${coverHTML(s)}
        <span class="meta"><span class="title">${esc(s.title)}${newBadge(s)}</span><span class="artist">${esc(s.artist)}</span><span class="genre">${esc(s.genre.join(' · '))}</span></span>
        <span class="tj">${esc(tjOf(s))}</span>
        <button type="button" class="star" data-fav="${esc(s.id)}" aria-pressed="${f.has(s.id)}" aria-label="책갈피">${bmIcon(f.has(s.id))}</button>
      </a>`).join('');
  }
  function viewBook() {
    const list = bookList();
    const chip = (v, label, ico = '') => `<button type="button" class="chip" aria-pressed="${book.genre === v}" data-bg="${esc(v)}">${ico}${esc(label)}</button>`;
    return `
      <div class="page-head"><h1>앨범</h1><span class="sub">${SONGS.length.toLocaleString()}곡</span></div>
      <label class="sr-only" for="bookSearch">제목, 가수, 번호로 찾기</label>
      <input id="bookSearch" class="search" type="search" placeholder="제목, 가수, TJ 번호로 찾기" value="${esc(book.q)}" autocomplete="off" enterkeyhint="search">
      <div class="chips scroll">${chip('', '전체')}${newSongs().length ? chip('NEW', `신곡 ${newSongs().length}`) : ''}${chip('★', '책갈피', bmIcon(book.genre === '★'))}${allGenres().map((g) => chip(g, g)).join('')}</div>
      <div class="book-bar">
        <span class="count" id="bookCount">${list.length.toLocaleString()}곡</span>
        <label class="sr-only" for="bookSkill">내 숙련도</label>
        <select id="bookSkill" class="select" style="margin-left:auto">
          ${[['', '숙련도 전체 ▾'], ...SKILLS.map((k) => [k, k + ' ▾'])].map(([v, l]) => `<option value="${esc(v)}"${book.skill === v ? ' selected' : ''}>${esc(l)}</option>`).join('')}
        </select>
        <label class="sr-only" for="bookSort">정렬</label>
        <select id="bookSort" class="select">
          ${[['title', '제목순 ▾'], ['artist', '가수순 ▾'], ['tj', '번호순 ▾'], ['recent', '최근 추가순 ▾']].map(([v, l]) => `<option value="${v}"${book.sort === v ? ' selected' : ''}>${l}</option>`).join('')}
        </select>
      </div>
      <div class="book-list">
        <div class="book-head"><span></span><span>제목</span><span>가수</span><span>장르</span><span>TJ 번호</span><span></span></div>
        <div class="rows" id="bookRows">${list.length ? bookRows(list) : '<p class="empty">찾는 곡이 없어요</p>'}</div>
        ${list.length > book.limit ? `<button type="button" class="btn more" data-act="more">더 보기 (${(list.length - book.limit).toLocaleString()}곡 남음)</button>` : ''}
      </div>`;
  }
  function refreshBookRows() {
    const list = bookList();
    $('#bookCount').textContent = list.length.toLocaleString() + '곡';
    $('#bookRows').innerHTML = list.length ? bookRows(list) : '<p class="empty">찾는 곡이 없어요</p>';
    const more = $('[data-act=more]');
    if (more) more.remove();
    if (list.length > book.limit) $('#bookRows').insertAdjacentHTML('afterend', `<button type="button" class="btn more" data-act="more">더 보기 (${(list.length - book.limit).toLocaleString()}곡 남음)</button>`);
  }

  // ---------- 화면: 곡 정보 ----------
  function viewSong(id) {
    const s = BY_ID.get(id);
    if (!s) return `<button class="back" data-act="back">‹ 뒤로</button><p class="empty">곡을 찾을 수 없어요</p>`;
    const k = getKey(id);
    const f = favs().has(id);
    const mine = getHistory().filter((e) => e.id === id);
    const n = notes();
    const sung = mine.filter((e) => e.type === 'sung');
    const scores = sung.map((e) => n[noteKey(e)]).filter((x) => x && Number.isFinite(x.score)).map((x) => x.score);
    const shiftLabel = k.shift > 0 ? '+' + k.shift : k.shift < 0 ? '−' + Math.abs(k.shift) : '0';
    return `
      <button type="button" class="back" data-act="back">‹ 뒤로</button>
      <div class="song-layout">
        <div class="song-top"><span class="deco" aria-hidden="true"></span>
          ${coverHTML(s)}
          <h1>${esc(s.title)}${newBadge(s)}</h1>
          <span class="artist">${esc(s.artist)}</span>
          <div class="big-tj"><small>TJ</small><span class="tj">${esc(tjOf(s))}</span></div>
        </div>
        <div class="stack">
          <section class="card">
            <p class="section-title">내 노래방 키</p>
            <div class="key-ctrl">
              <button type="button" class="btn small" data-act="key-mode">${KEY_MODES[k.mode]} 키</button>
              <span style="flex:1"></span>
              <button type="button" class="btn step" data-act="key-down" aria-label="키 내리기">−</button>
              <span class="val" aria-live="polite">${shiftLabel}</span>
              <button type="button" class="btn step" data-act="key-up" aria-label="키 올리기">+</button>
            </div>
          </section>
          <section class="card">
            <div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px;margin-bottom:12px"><p class="section-title" style="margin:0">내 숙련도</p><span class="muted" style="font-weight:500;font-size:13px">나만 보이는 값이에요</span></div>
            <div class="chips">${SKILLS.map((v) => `<button type="button" class="chip" aria-pressed="${mySkill(id) === v}" data-skill="${esc(v)}">${v}</button>`).join('')}</div>
          </section>
          <section class="card">
            <div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px;margin-bottom:12px"><p class="section-title" style="margin:0">내 메모</p><span class="muted" style="font-weight:500;font-size:13px">${sung.length ? `${sung.length}번 부름${scores.length ? ` · 최고 ${Math.max(...scores)}점` : ''}` : '아직 안 불러 봤어요'}</span></div>
            ${(() => { const ms = songMemos(id); return ms.length ? `<div class="memo-list">${memoListHTML(ms)}</div>` : '<p class="muted" style="margin:0;font-size:14px">‘불렀어요’를 누르고 점수나 메모를 남기면 여기에 모여요. 다음에 이 곡을 부를 때 다시 보여 드려요.</p>'; })()}
          </section>
          <div class="song-actions">
            <button type="button" class="btn primary wide" data-sung="${esc(id)}">불렀어요</button>
            <button type="button" class="btn" data-queue="${esc(id)}">다음에 부를 곡</button>
            <button type="button" class="btn" data-fav="${esc(id)}" aria-pressed="${f}">${bmIcon(f)}${f ? '책갈피됨' : '책갈피'}</button>
            <button type="button" class="btn wide" style="height:44px;font-size:15px" data-pladd="${esc(id)}">+ 플레이리스트에 담기</button>
          </div>
          <section class="card">
            <dl class="info-list" style="margin:0">
              <div><dt>장르</dt><dd>${esc(s.genre.join(' · ') || '—')}</dd></div>
              ${s.cover.length ? `<div><dt>커버</dt><dd>${esc(s.cover.join(', '))}</dd></div>` : ''}
              ${s.mr ? `<div><dt>MR 번호</dt><dd>${esc(s.mr)}</dd></div>` : ''}
              ${s.note ? `<div><dt>메모</dt><dd>${esc(s.note)}</dd></div>` : ''}
              ${s.namuUrl && /^https:\/\//.test(s.namuUrl) ? `<div><dt>더 알아보기</dt><dd><a href="${esc(s.namuUrl)}" target="_blank" rel="noopener">나무위키 ›</a></dd></div>` : ''}
            </dl>
          </section>
        </div>
      </div>`;
  }

  // ---------- 화면: 기록 ----------
  const rec = { sort: 'new' };
  const SEGS = [['diary', '일지'], ['picks', '선곡 기록'], ['bookmarks', '책갈피'], ['playlist', '플레이리스트']];
  function recRow(s, date, score, memo, extra) {
    return `
      <a class="row" href="#/song/${esc(s.id)}">
        <span class="pc-date">${esc(dayLabel(date))}</span>
        ${coverHTML(s)}
        <span class="meta"><span class="title">${esc(s.title)}</span><span class="artist m-only">${esc([dayLabel(date), memo || s.artist].filter(Boolean).join(' · '))}</span><span class="artist pc-only" style="display:none"></span></span>
        <span class="pc-tj tj">${esc(tjOf(s))}</span>
        <span class="pc-memo memo">${esc(memo || '')}</span>
        <span class="score">${score == null ? (extra || '') : esc(score)}</span>
      </a>`;
  }
  function viewRecord(seg) {
    seg = SEGS.some(([k]) => k === seg) ? seg : 'diary';
    const h = getHistory(); const n = notes();
    const ym = thisMonth();
    const monthSung = h.filter((e) => e.type === 'sung' && String(e.date).startsWith(ym));
    const ms = monthSung.map((e) => n[noteKey(e)]).filter((x) => x && Number.isFinite(x.score)).map((x) => x.score);
    const head = `
      <div class="page-head"><h1>메모</h1><span class="sub">이번 달 ${monthSung.length}번${ms.length ? ` · 평균 ${Math.round(ms.reduce((a, b) => a + b, 0) / ms.length)}점` : ''}</span>
        <span class="right"><button type="button" class="btn small" data-act="csv">CSV 저장</button></span></div>
      <div class="record-tools">
        <div class="seg" role="tablist" aria-label="기록 종류">${SEGS.map(([k, l]) => `<a role="tab" href="#/record/${k}" class="${k === seg ? 'on' : ''}" aria-selected="${k === seg}">${l}</a>`).join('')}</div>
        ${seg === 'playlist' && auth.user ? '<button type="button" class="btn small primary" data-act="pl-new" style="margin-left:auto">+ 새 플레이리스트</button>' : ''}
        ${seg === 'diary' || seg === 'picks' ? `<select class="select" id="recSort" aria-label="정렬">${[['new', '날짜순 ▾'], ['old', '오래된순 ▾'], ...(seg === 'diary' ? [['score', '점수순 ▾']] : [])].map(([v, l]) => `<option value="${v}"${rec.sort === v ? ' selected' : ''}>${l}</option>`).join('')}</select>` : ''}
      </div>`;
    let body = '';
    if (seg === 'diary' || seg === 'picks') {
      let list = h.filter((e) => e.type === (seg === 'diary' ? 'sung' : 'picked')).map((e) => ({ e, s: BY_ID.get(e.id), note: n[noteKey(e)] || null })).filter((x) => x.s);
      if (rec.sort === 'old') list.reverse();
      if (rec.sort === 'score') list.sort((a, b) => ((b.note && b.note.score) ?? -1) - ((a.note && a.note.score) ?? -1));
      body = list.length ? `
        <div class="rec-list">
          <div class="rec-head"><span>날짜</span><span></span><span>곡</span><span>TJ 번호</span><span>메모</span><span style="text-align:right">점수</span></div>
          <div class="rows">${list.slice(0, 300).map(({ e, s, note }) => recRow(s, e.date, seg === 'diary' && note && Number.isFinite(note.score) ? note.score : null, seg === 'diary' ? (note && (note.memo || note.feedback)) : s.artist, seg === 'picks' ? '' : '')).join('')}</div>
        </div>` : `<p class="empty">${seg === 'diary' ? '아직 남긴 일지가 없어요. 곡을 부르고 ‘불렀어요’를 눌러 보세요.' : '아직 뽑은 곡이 없어요. 뽑기에서 한 곡 뽑아 보세요.'}</p>`;
    } else if (seg === 'bookmarks') {
      const list = [...favs()].map((id) => BY_ID.get(id)).filter(Boolean);
      body = list.length ? `<div class="book-list"><div class="rows">${bookRows(list)}</div></div>` : `<p class="empty">책갈피한 곡이 없어요. 앨범에서 ${bmIcon(false)}을 눌러 보세요.</p>`;
    } else {
      body = viewPlaylists();
    }
    return head + body;
  }
  function exportCSV() {
    const n = notes();
    const safe = (v) => { let s = String(v == null ? '' : v); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
    const rows = [['날짜', '종류', '제목', '가수', 'TJ 번호', '점수', '메모']];
    getHistory().forEach((e) => { const s = BY_ID.get(e.id); const x = n[noteKey(e)] || {}; rows.push([e.date, e.type === 'sung' ? '불렀어요' : '선곡', s ? s.title : e.id, s ? s.artist : '', tjOf(s), x.score ?? '', x.memo || '']); });
    const blob = new Blob(['﻿' + rows.map((r) => r.map(safe).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = `on-the-record-기록-${today()}.csv`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    toast('기록을 CSV로 저장했어요');
  }

  // ---------- 화면: 통계 ----------
  let statMonth = thisMonth();
  // 나만의 차트: 그 달에 많이 부른 곡 TOP 10, 지난달 순위와 비교
  function chartOf(h, ym) {
    const c = new Map();
    h.forEach((e) => { if (e.type !== 'sung' || !String(e.date).startsWith(ym) || !BY_ID.has(e.id)) return; const o = c.get(e.id) || { id: e.id, n: 0, last: '' }; o.n++; if (String(e.at || e.date) > o.last) o.last = String(e.at || e.date); c.set(e.id, o); });
    return [...c.values()].sort((a, b) => b.n - a.n || b.last.localeCompare(a.last));
  }
  function myChart(h, ym, prev) {
    const now = chartOf(h, ym).slice(0, 10), before = chartOf(h, prev);
    const pr = new Map(before.map((o, i) => [o.id, i + 1]));
    const mv = (id, i) => { const p = pr.get(id); if (!p) return '<span class="ch-mv new">NEW</span>'; const d = p - (i + 1); return d > 0 ? `<span class="ch-mv up">▲${d}</span>` : d < 0 ? `<span class="ch-mv down">▼${-d}</span>` : '<span class="ch-mv same">–</span>'; };
    const rows = now.map((o, i) => { const s = BY_ID.get(o.id); return `<a class="ch-row${i === 0 ? ' top' : ''}" href="#/song/${esc(o.id)}"><span class="ch-n">${i + 1}</span>${mv(o.id, i)}${coverHTML(s)}<span class="ch-meta"><span class="ch-t">${esc(s.title)}</span><span class="ch-a">${esc(s.artist)}</span></span><span class="ch-c">${o.n}번</span></a>`; }).join('');
    return `<section class="card my-chart" aria-label="나만의 차트">
      <div class="ch-head"><span class="section-title" style="margin:0">나만의 차트</span><span class="muted" style="font-size:13px">${monthLabel(ym)} 많이 부른 곡 TOP 10 · 지난달 순위와 비교</span></div>
      ${now.length ? `<div class="ch-list">${rows}</div>` : '<p class="muted" style="margin:8px 0 0">이 달에 부른 곡이 생기면 차트가 만들어져요</p>'}
    </section>`;
  }
  function viewStats() {
    const ym = statMonth;
    const prev = (() => { const [y, m] = ym.split('-').map(Number); const d = new Date(y, m - 2, 1); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; })();
    const h = getHistory(); const n = notes();
    const inM = (e, m) => String(e.date).startsWith(m);
    const sung = h.filter((e) => e.type === 'sung' && inM(e, ym));
    const sungPrev = h.filter((e) => e.type === 'sung' && inM(e, prev)).length;
    const picked = h.filter((e) => e.type === 'picked' && inM(e, ym));
    const pickedSungIds = new Set(sung.map((e) => e.id));
    const pickedThenSung = new Set(picked.map((e) => e.id).filter((id) => pickedSungIds.has(id))).size;
    const scored = sung.map((e) => ({ e, x: n[noteKey(e)] })).filter((o) => o.x && Number.isFinite(o.x.score));
    const avg = scored.length ? Math.round(scored.reduce((a, o) => a + o.x.score, 0) / scored.length) : null;
    const best = scored.slice().sort((a, b) => b.x.score - a.x.score)[0];
    const count = (arr, key) => { const c = new Map(); arr.forEach((v) => { const k = key(v); if (k) c.set(k, (c.get(k) || 0) + 1); }); return [...c.entries()].sort((a, b) => b[1] - a[1]); };
    const artists = count(sung, (e) => (BY_ID.get(e.id) || {}).artist).slice(0, 5);
    const genres = count(sung.flatMap((e) => (BY_ID.get(e.id) || { genre: [] }).genre.map((g) => ({ g }))), (o) => o.g).slice(0, 6);
    const views = Object.entries(read(KEY.monthStat + ym, {}) || {}).sort((a, b) => b[1] - a[1]).slice(0, 5);
    const m = metrics();
    const diff = sung.length - sungPrev;
    const bars = (arr) => { const max = Math.max(1, ...arr.map((a) => a[1])); return arr.map(([k, v]) => `<div class="bar-row"><span class="name">${esc(k)}</span><span class="track"><span class="fill" style="width:${Math.round(v / max * 100)}%"></span></span><span class="num">${v}</span></div>`).join(''); };
    const rankRows = (arr, unit) => arr.map(([id, c], i) => { const s = BY_ID.get(id); return s ? `<a class="rank-row" href="#/song/${esc(id)}"><span class="n">${i + 1}</span><span class="t">${esc(s.title)}</span><span class="muted">${c}${unit}</span></a>` : ''; }).join('');
    return `
      <div class="page-head"><h1>통계</h1>
        <span class="right month-nav"><button type="button" data-month="-1" aria-label="이전 달">‹</button><span>${monthLabel(ym)}</span><button type="button" data-month="1" aria-label="다음 달" ${ym >= thisMonth() ? 'disabled' : ''}>›</button></span></div>
      <div class="kpis">
        <section class="card kpi"><span class="k-label">부른 곡</span><span class="k-val">${sung.length}곡</span><span class="k-sub">${diff === 0 ? '지난달과 같아요' : diff > 0 ? `지난달보다 ${diff}곡 더` : `지난달보다 ${-diff}곡 덜`}</span></section>
        <section class="card kpi"><span class="k-label">평균 점수</span><span class="k-val">${avg == null ? '—' : avg + '점'}</span><span class="k-sub">${best ? `최고 ${best.x.score}점` : '점수를 남겨 보세요'}</span></section>
        <section class="card kpi"><span class="k-label">뽑은 곡</span><span class="k-val">${picked.length}곡</span><span class="k-sub">그중 ${pickedThenSung}곡 부름</span></section>
      </div>
      ${myChart(h, ym, prev)}
      ${scoreGraph(h, n)}
      ${yearCard(ym.slice(0, 4), h, n)}
      <div class="stats-grid">
        <div class="stack">
          ${auth.globalRank && auth.globalRank.length && ym === thisMonth() ? `<section class="card"><p class="section-title">모두의 랭킹 · 이번 달</p>${rankRows(auth.globalRank.slice(0, 5).map((r) => [String(r.song_id), Number(r.play_count)]), '번')}</section>` : ''}
          <section class="card"><p class="section-title">많이 열어 본 곡</p>${views.length ? rankRows(views, '회') : '<p class="muted" style="margin:0">아직 없어요</p>'}</section>
        </div>
        <div class="stack">
          <section class="card"><p class="section-title">장르 그래프</p>${genres.length ? bars(genres) : '<p class="muted" style="margin:0">부른 곡이 생기면 그려져요</p>'}</section>
          <section class="card"><p class="section-title">자주 부른 가수</p>${artists.length ? bars(artists) : '<p class="muted" style="margin:0">부른 곡이 생기면 보여요</p>'}</section>
          <section class="card">
            <div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:12px"><span class="section-title" style="margin:0">업적</span><span class="accent" style="font-weight:700;font-size:14px">${tierOf(m)} · ${ACHIEVEMENTS.filter((a) => m[a[2]] >= a[3]).length}개 달성</span></div>
            <div class="badges">${ACHIEVEMENTS.map(([, name, k, goal]) => { const ok = m[k] >= goal; return `<span class="badge${ok ? '' : ' locked'}">${esc(name)}<span class="b-goal">${ok ? '달성' : `${Math.min(m[k], goal)}/${goal}`}</span></span>`; }).join('')}</div>
          </section>
        </div>
      </div>`;
  }

  // 점수 그래프: 점수를 남긴 최근 20번 (오래된 것 → 최근)
  function scoreGraph(h, n) {
    const pts = h.filter((e) => e.type === 'sung').map((e) => ({ e, x: n[noteKey(e)] })).filter((o) => o.x && Number.isFinite(o.x.score)).slice(0, 20).reverse();
    if (pts.length < 2) return `<section class="card"><p class="section-title">점수 그래프</p><p class="muted" style="margin:0">점수를 두 번 이상 남기면 그래프가 그려져요</p></section>`;
    const W = 600, H = 160, P = 24;
    const lo = Math.max(0, Math.min(...pts.map((o) => o.x.score)) - 5), hi = Math.min(100, Math.max(...pts.map((o) => o.x.score)) + 5);
    const X = (i) => P + (i * (W - P * 2)) / (pts.length - 1), Y = (v) => H - P - ((v - lo) * (H - P * 2)) / Math.max(1, hi - lo);
    const line = pts.map((o, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)},${Y(o.x.score).toFixed(1)}`).join(' ');
    const avg = Math.round(pts.reduce((a, o) => a + o.x.score, 0) / pts.length);
    const first = pts.slice(0, Math.ceil(pts.length / 2)), second = pts.slice(Math.ceil(pts.length / 2));
    const mean = (a) => a.reduce((t, o) => t + o.x.score, 0) / Math.max(1, a.length);
    const trend = Math.round(mean(second) - mean(first));
    const bestI = pts.reduce((bi, o, i) => (o.x.score > pts[bi].x.score ? i : bi), 0);
    return `<section class="card score-graph"><div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px;flex-wrap:wrap"><p class="section-title" style="margin:0">점수 그래프</p><span class="muted" style="font-size:13px">최근 ${pts.length}번 · 평균 ${avg}점 · ${trend > 0 ? `<b class="up">요즘 ${trend}점 올랐어요 ↑</b>` : trend < 0 ? `<b class="down">요즘 ${-trend}점 내려갔어요</b>` : '꾸준해요'}</span></div>
      <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="최근 점수 그래프, 평균 ${avg}점">
        <line x1="${P}" x2="${W - P}" y1="${Y(avg).toFixed(1)}" y2="${Y(avg).toFixed(1)}" class="avg"/>
        <path d="${line}" class="ln"/>
        ${pts.map((o, i) => `<circle cx="${X(i).toFixed(1)}" cy="${Y(o.x.score).toFixed(1)}" r="${i === bestI ? 6 : 4}" class="${i === bestI ? 'best' : 'pt'}"><title>${esc(dayLabel(o.e.date))} · ${esc((BY_ID.get(o.e.id) || {}).title || '')} · ${o.x.score}점</title></circle>`).join('')}
        <text x="${X(bestI).toFixed(1)}" y="${(Y(pts[bestI].x.score) - 12).toFixed(1)}" text-anchor="middle" class="lbl">최고 ${pts[bestI].x.score}</text>
      </svg></section>`;
  }
  // 올해 결산 카드
  function yearCard(y, h, n) {
    const sung = h.filter((e) => e.type === 'sung' && String(e.date).startsWith(y));
    if (!sung.length) return '';
    const cnt = (arr) => { const c = new Map(); arr.forEach((k) => k && c.set(k, (c.get(k) || 0) + 1)); return [...c.entries()].sort((a, b) => b[1] - a[1]); };
    const topSong = cnt(sung.map((e) => e.id))[0], topArtist = cnt(sung.map((e) => (BY_ID.get(e.id) || {}).artist))[0];
    const topGenre = cnt(sung.flatMap((e) => (BY_ID.get(e.id) || { genre: [] }).genre))[0];
    const sc = sung.map((e) => n[noteKey(e)]).filter((x) => x && Number.isFinite(x.score)).map((x) => x.score);
    const months = cnt(sung.map((e) => String(e.date).slice(5, 7)))[0];
    const ts = topSong && BY_ID.get(topSong[0]);
    return `<section class="card year-card"><span class="deco" aria-hidden="true"></span>
      <span class="yc-label">${y} 나의 노래방 결산</span>
      <div class="yc-big"><b>${sung.length}</b>번 불렀어요 · <b>${new Set(sung.map((e) => e.id)).size}</b>곡</div>
      <div class="yc-grid">
        ${ts ? `<div><small>가장 많이 부른 곡</small><strong>${esc(ts.title)}</strong><span>${topSong[1]}번</span></div>` : ''}
        ${topArtist ? `<div><small>최애 가수</small><strong>${esc(topArtist[0])}</strong><span>${topArtist[1]}번</span></div>` : ''}
        ${topGenre ? `<div><small>최애 장르</small><strong>${esc(topGenre[0])}</strong><span>${topGenre[1]}번</span></div>` : ''}
        ${sc.length ? `<div><small>최고 점수</small><strong>${Math.max(...sc)}점</strong><span>평균 ${Math.round(sc.reduce((a, b) => a + b, 0) / sc.length)}점</span></div>` : ''}
        ${months ? `<div><small>가장 많이 간 달</small><strong>${Number(months[0])}월</strong><span>${months[1]}번</span></div>` : ''}
      </div>
    </section>`;
  }

  // ---------- 화면: 나 ----------
  // ---------- 화면: 플레이리스트 ----------
  const needLogin = (what) => `<section class="card stack" style="align-items:flex-start"><p class="section-title" style="margin:0">${what}은(는) 로그인하면 쓸 수 있어요</p><p class="muted" style="margin:0;font-size:14px">구글 계정으로 로그인하면 휴대폰과 PC에서 같이 보여요.</p><button type="button" class="btn google" data-act="login">G&nbsp; 구글로 로그인</button></section>`;
  function plCovers(p) {
    const ids = p.songs.slice(0, 4).map((x) => BY_ID.get(x.id)).filter(Boolean);
    const cells = [0, 1, 2, 3].map((i) => { const s = ids[i]; if (!s) return '<i style="background:#27272D"></i>'; const c = COVER_COLORS[hash(s.id) % COVER_COLORS.length]; return s.img ? `<i style="background:${c} url('${esc(s.img)}') center/cover"></i>` : `<i style="background:${c}"></i>`; });
    return `<span class="stackcov">${cells.join('')}</span>`;
  }
  function viewPlaylists() {
    if (!auth.user) return needLogin('플레이리스트');
    if (!auth.plLoaded) return '<p class="loading">플레이리스트를 불러오는 중…</p>';
    if (!auth.playlists.length) return `<section class="card stack" style="align-items:flex-start"><p class="section-title" style="margin:0">아직 플레이리스트가 없어요</p><p class="muted" style="margin:0;font-size:14px">회식용, 연습용처럼 상황별로 곡을 모아 보세요.</p><button type="button" class="btn primary" data-act="pl-new">+ 새 플레이리스트</button></section>`;
    return `<div class="card" style="padding:6px 20px">${auth.playlists.map((p) => `<a class="pl" href="#/playlist/${esc(p.id)}">${plCovers(p)}<span class="meta" style="flex:1;min-width:0"><strong style="display:block">${esc(p.name)}</strong><span class="muted" style="font-size:13px">${p.songs.length}곡${p.mine ? '' : ' · 함께 쓰는 목록'}</span></span><span class="chev">›</span></a>`).join('')}</div>`;
  }
  function viewPlaylist(id) {
    if (!auth.user) return needLogin('플레이리스트');
    if (!auth.plLoaded) return '<p class="loading">플레이리스트를 불러오는 중…</p>';
    const p = plById(id);
    if (!p) return `<a class="back" href="#/record/playlist">‹ 플레이리스트</a><p class="empty">플레이리스트를 찾을 수 없어요</p>`;
    const songs = p.songs.map((x) => BY_ID.get(x.id)).filter(Boolean);
    return `
      <a class="back" href="#/record/playlist">‹ 플레이리스트</a>
      <div class="page-head"><h1>${esc(p.name)}</h1><span class="sub">${songs.length}곡</span>
        ${p.mine ? `<span class="right"><button type="button" class="btn small" data-act="pl-rename">이름 바꾸기</button><button type="button" class="btn small ghost" data-act="pl-delete">삭제</button></span>` : ''}</div>
      <div style="display:flex;gap:8px;margin-bottom:12px;flex-wrap:wrap">
        <button type="button" class="btn primary" data-act="pl-pick" ${songs.length ? '' : 'disabled'}>이 목록에서 뽑기</button>
        <button type="button" class="btn" data-act="pl-queue" ${songs.length ? '' : 'disabled'}>전부 다음에 부를 곡으로</button>
      </div>
      ${songs.length ? `<div class="rows">${songs.map((s, i) => `
        <div class="row pl-row">
          <a href="#/song/${esc(s.id)}" style="display:contents;color:inherit;text-decoration:none">${coverHTML(s)}<span class="meta"><span class="title">${esc(s.title)}</span><span class="artist">${esc(s.artist)}</span></span><span class="tj">${esc(tjOf(s))}</span></a>
          <button type="button" class="mv" data-plmove="-1" data-song="${esc(s.id)}" aria-label="위로" ${i === 0 ? 'disabled' : ''}>↑</button>
          <button type="button" class="mv" data-plmove="1" data-song="${esc(s.id)}" aria-label="아래로" ${i === songs.length - 1 ? 'disabled' : ''}>↓</button>
          <button type="button" class="mv" data-plremove="${esc(s.id)}" aria-label="목록에서 빼기">✕</button>
        </div>`).join('')}</div>` : '<p class="empty">곡 정보에서 “+ 플레이리스트에 담기”를 눌러 곡을 넣어 보세요.</p>'}`;
  }
  function openPlSheet(songId) {
    if (!auth.user) { toast('플레이리스트는 로그인하면 쓸 수 있어요'); location.hash = '#/me'; return; }
    const s = BY_ID.get(songId); if (!s) return;
    const dlg = $('#sheet');
    dlg.innerHTML = `
      <form method="dialog">
        <h2>플레이리스트에 담기</h2>
        <span class="muted" style="font-size:14px;margin-top:-8px">${esc(s.title)}</span>
        ${auth.playlists.filter((p) => p).map((p) => `<label class="check"><input type="checkbox" name="pl" value="${esc(p.id)}" ${p.songs.some((x) => x.id === songId) ? 'checked' : ''}>${esc(p.name)}</label>`).join('') || '<p class="muted" style="margin:0">아직 플레이리스트가 없어요</p>'}
        <button type="button" class="btn" data-act="pl-new-in-sheet">+ 새 플레이리스트</button>
        <div class="s-actions"><button class="btn ghost" value="cancel">닫기</button><button class="btn primary" value="save">담기</button></div>
      </form>`;
    dlg.onclose = async () => {
      if (dlg.returnValue !== 'save') return;
      const want = new Set([...dlg.querySelectorAll('input[name=pl]:checked')].map((x) => x.value));
      try {
        for (const p of auth.playlists) {
          const has = p.songs.some((x) => x.id === songId);
          if (want.has(p.id) && !has) await plAdd(p.id, songId);
          if (!want.has(p.id) && has) await plRemove(p.id, songId);
        }
        toast('플레이리스트에 반영했어요');
      } catch (e) { warn('playlist save', e); toast('저장하지 못했어요. 잠시 뒤 다시 해 주세요'); }
      render();
    };
    dlg.dataset.song = songId;
    dlg.returnValue = '';
    dlg.showModal();
  }

  // ---------- 화면: 건의함 ----------
  const SUG_CATS = ['기능 제안', '버그 신고', '디자인/사용성', '기타'];
  const SUG_STATUS = ['접수', '검토 중', '진행 예정', '반영 완료', '보류'];
  const sug = { mine: null, all: null, loading: false };
  async function loadSuggestions() {
    if (!auth.sb || !auth.user || sug.loading) return;
    sug.loading = true;
    try {
      const { data, error } = await auth.sb.from('note_suggestions').select('id,user_id,title,body,category,status,admin_response,response_seen,created_at').order('created_at', { ascending: false }).limit(200);
      if (error) throw error;
      sug.mine = (data || []).filter((r) => r.user_id === auth.user.id);
      sug.all = auth.admin ? (data || []) : null;
      const unseen = sug.mine.filter((r) => r.response_seen === false).map((r) => r.id);
      if (unseen.length) { await auth.sb.from('note_suggestions').update({ response_seen: true }).in('id', unseen); auth.unseen = 0; }
    } catch (e) { warn('suggestions', e); sug.mine = sug.mine || []; }
    sug.loading = false;
    if (route().tab === 'suggest') render();
  }
  function sugCard(r, admin) {
    const done = r.status === '반영 완료';
    return `<section class="card">
      <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><span class="status${done ? ' done' : ''}">${esc(r.status)}</span><span class="muted" style="font-size:13px">${esc(r.category)} · ${esc(dayLabel(String(r.created_at).slice(0, 10)))}</span></div>
      <strong style="display:block;margin-top:8px">${esc(r.title)}</strong>
      <p class="muted" style="margin:6px 0 0;font-size:14px;white-space:pre-wrap">${esc(r.body)}</p>
      ${r.admin_response && !admin ? `<div class="reply"><b>답변</b> · ${esc(r.admin_response)}</div>` : ''}
      ${admin ? `<div class="stack" style="margin-top:12px;gap:8px">
        <label class="field">상태<select data-sug-status="${r.id}">${SUG_STATUS.map((x) => `<option${x === r.status ? ' selected' : ''}>${x}</option>`).join('')}</select></label>
        <label class="field">답변<textarea data-sug-reply="${r.id}" maxlength="1000" placeholder="답변을 적어 주세요">${esc(r.admin_response || '')}</textarea></label>
        <button type="button" class="btn small primary" style="align-self:flex-end" data-sug-save="${r.id}">답변 저장</button></div>` : ''}
    </section>`;
  }
  function viewSuggest() {
    const head = `<a class="back" href="#/me">‹ 설정</a><div class="page-head"><h1>건의함</h1><span class="sub">바라는 점이나 고장 난 곳을 알려 주세요</span></div>`;
    if (!auth.ready) return head + '<p class="loading">불러오는 중…</p>';
    if (!auth.user) return head + needLogin('건의함');
    if (sug.mine == null) { loadSuggestions(); return head + '<p class="loading">불러오는 중…</p>'; }
    const others = (sug.all || []).filter((r) => r.user_id !== auth.user.id);
    return head + `
      <div class="g2">
        <form class="card stack" id="sugForm">
          <label class="field">분류<select name="category">${SUG_CATS.map((c) => `<option>${c}</option>`).join('')}</select></label>
          <label class="field">제목<input name="title" maxlength="100" required placeholder="한 줄로 적어 주세요"></label>
          <label class="field">내용<textarea name="body" maxlength="2000" required placeholder="어떤 화면에서, 무엇을 했을 때"></textarea></label>
          <button type="submit" class="btn primary">보내기</button>
        </form>
        <div class="stack">
          <p class="section-title" style="margin:4px 0 0">내가 보낸 건의</p>
          ${sug.mine.length ? sug.mine.map((r) => sugCard(r, false)).join('') : '<p class="muted" style="margin:0">아직 보낸 건의가 없어요</p>'}
          ${auth.admin ? `<p class="section-title" style="margin:12px 0 0">받은 건의 <span class="badge-admin">관리자</span></p>${others.length ? others.map((r) => sugCard(r, true)).join('') : '<p class="muted" style="margin:0">받은 건의가 없어요</p>'}` : ''}
        </div>
      </div>`;
  }

  // ---------- 화면: 패치노트 ----------
  const PATCHES = [
    ['v0.58.0', '2026-12-07', ['화면에서 이모지와 느낌표를 빼고, 너무 굵던 글씨를 한 단계 가볍게 했어요.', '레코드 가게 디자인은 뽑기 카드와 결산 카드에만 색을 써서 눈이 덜 피곤해요.']],
    ['v0.57.0', '2026-12-07', ['책갈피 표시가 별(★)에서 책 모양으로 바뀌었어요. 책갈피한 곡은 색이 칠해진 책에 리본이 내려와요.']],
    ['v0.56.1', '2026-12-03', ['신곡이 많아지면 메인 화면이 휴대폰보다 옆으로 넓어지던 문제를 고쳤어요. 이제 신곡 줄만 손가락으로 옆으로 넘겨 볼 수 있어요.']],
    ['v0.56.0', '2026-11-28', ['메인 카드를 한 번 더 넘기면 ‘안 불러 본 곡’ 뽑기가 나와요. 책갈피·플레이리스트에 담아만 두고 한 번도 안 부른 곡에서 골라요.', '통계에 ‘나만의 차트’가 생겼어요. 그 달에 많이 부른 곡 TOP 10을 지난달 순위와 비교해 ▲▼로 보여 줘요.']],
    ['v0.55.0', '2026-11-28', ['디자인 2개를 더 넣었어요: ‘은하 콘서트’(밤하늘·반짝이는 별·무대 조명), ‘몽글 구름’(파스텔·손그림 테두리·몽글몽글 구름). 설정 → 디자인에서 9개 중에 골라요.']],
    ['v0.54.0', '2026-11-28', ['화면 디자인을 새로 바꿨어요. 기본은 ‘레코드 가게’(밝은 바탕, 앨범 재킷과 LP판)예요.', '설정 → 디자인에서 ‘노래방 화면’, ‘노래 일지’로 바꿀 수 있어요. 화면 틀은 같고 색·글씨체·꾸밈만 바뀌어요.', '디자인 4개를 더 넣었어요: 심야 운행(검붉은색·금색, 깎인 모서리), 카세트테이프, 콘서트 티켓, 악보.', '아래 메뉴가 떠 있는 막대 모양이 되고, 신곡·통계·결산 카드가 더 알록달록해졌어요.']],
    ['v0.53.0', '2026-11-27', ['메인 카드를 옆으로 넘기면 맞춤 뽑기가 나와요. 내가 편하게 부른 곡 중에서 골라요.', '최근에 뽑은 곡은 다시 안 나와요.', '넣은 지 2주 안 된 곡에 NEW 표시가 붙고 메인에 모여요.', '기록 탭이 메모 탭으로, 일기장이 일지로 바뀌었어요. 곡을 열면 내가 남긴 메모가 보이고, 다음에 부를 곡에 메모가 있으면 알려 줘요.', '불렀어요에 “오늘 어땠나요?” 고르기가 생기고, 남기면 지난 점수와 비교해 알려 줘요.', '통계에 점수 그래프와 올해 결산 카드가 생겼어요.']],
    ['v0.52.0', '2026-11-27', ['처음 열면 뜨는 공지 창이 돌아왔어요. 관리자가 곡 관리에서 내용과 표시 여부를 정해요.', '곡을 추가하면 30초 안에 앱에 반영돼요.']],
    ['v0.51.1', '2026-11-27', ['로그아웃을 눌러도 로그아웃이 안 되던 문제를 고쳤어요.', '다른 기기에서 지운 책갈피·숙련도가 다시 살아나던 문제를 고쳤어요.', '로그인할 때 이 기기 기록이 사라지거나 두 번 올라가던 문제를 고쳤어요.', '미션 성공 횟수가 로그인할 때 0으로 돌아가던 문제를 고쳤어요.', '인터넷이 끊겨도 노래책이 열려요.']],
    ['v0.51.0', '2026-11-27', ['메뉴 이름을 메인 · 앨범 · 기록 · 통계 · 설정으로 바꿨어요.', '사진으로 화면을 바꾸면 메인 맨 위에 그 사진이 크게 나오고, 모든 화면 위쪽과 바탕·카드 색도 사진에 맞게 바뀌어요.', '앱 아이콘과 설치 안내를 새 화면에 맞게 바꿨어요. 인터넷이 잠깐 끊겨도 앱이 열려요.', '곡 관리에서 이미 있는 곡(같은 TJ 번호, 같은 제목·가수)은 넣을 수 없게 막았어요.']],
    ['v0.50.1', '2026-11-27', ['곡 관리의 가수·커버한 사람 칸에 자동 완성이 생겼어요. 한국어 이름으로 쳐도 원래 표기가 나와요.']],
    ['v0.50.0', '2026-11-27', ['관리자 전용 ‘곡 관리’ 페이지가 생겼어요. 곡 추가·고치기·지우기와 앨범 사진 고르기를 한곳에서 해요.']],
    ['v0.49.0', '2026-11-27', ['구글 로그인을 새 화면으로 옮겼어요. 기록·책갈피·숙련도·미션이 휴대폰과 PC에 같이 저장돼요.', '숙련도를 사람마다 직접 정해요. 처음엔 모두 ‘모름’이에요.', '플레이리스트, 건의함, 사진으로 화면 색, 계절 자동 테마가 생겼어요.', '예전 화면을 정리했어요.']],
    ['v0.48.0', '2026-11-27', ['휴대폰과 PC를 같은 구성(뽑기 · 노래책 · 기록 · 통계 · 나)으로 바꿨어요.', '다음에 부를 곡 막대, 점수·메모 남기기, 내 노래방 키, 랜덤 미션.']],
    ['v0.47.1', '2026-11-27', ['곡 사진(앨범 사진)을 다시 보여 줘요.']],
    ['v0.47.0', '2026-11-27', ['노래책을 새 저장소(Supabase)에서 읽어요.']]
  ];
  function viewPatch() {
    return `<a class="back" href="#/me">‹ 설정</a><div class="page-head"><h1>패치노트</h1></div>
      <div class="stack">${PATCHES.map(([v, d, items], i) => `<section class="card"><div style="display:flex;gap:10px;align-items:baseline"><strong style="font-size:18px">${v}</strong><span class="muted" style="font-size:13px">${d}</span>${i === 0 ? '<span class="status done">새 버전</span>' : ''}</div><ul style="margin:10px 0 0;padding-left:20px;color:var(--text);font-size:15px;line-height:1.7">${items.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></section>`).join('')}</div>`;
  }

  // ---------- 사진으로 화면 색 ----------
  const hex = (r, g, b) => '#' + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
  const lum = ([r, g, b]) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  function rgb2hsl(r, g, b) { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b); let h = 0, s = 0; const l = (mx + mn) / 2; if (mx !== mn) { const d = mx - mn; s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn); h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h /= 6; } return [h, s, l]; }
  function hsl2rgb(h, s, l) { if (!s) return [l * 255, l * 255, l * 255]; const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q; const t = (x) => { x = (x + 1) % 1; return x < 1 / 6 ? p + (q - p) * 6 * x : x < 1 / 2 ? q : x < 2 / 3 ? p + (q - p) * (2 / 3 - x) * 6 : p; }; return [t(h + 1 / 3) * 255, t(h) * 255, t(h - 1 / 3) * 255]; }
  function paletteFromImage(img) {
    const c = document.createElement('canvas'); const W = 64; c.width = W; c.height = W;
    const x = c.getContext('2d'); x.drawImage(img, 0, 0, W, W);
    const px = x.getImageData(0, 0, W, W).data; const buckets = new Map();
    for (let i = 0; i < px.length; i += 4) { const k = (px[i] >> 4) + ',' + (px[i + 1] >> 4) + ',' + (px[i + 2] >> 4); const b = buckets.get(k) || { n: 0, r: 0, g: 0, b: 0 }; b.n++; b.r += px[i]; b.g += px[i + 1]; b.b += px[i + 2]; buckets.set(k, b); }
    const cols = [...buckets.values()].map((b) => [b.r / b.n, b.g / b.n, b.b / b.n, b.n]);
    const dominant = cols.slice().sort((a, b) => b[3] - a[3])[0];
    const vivid = cols.filter((v) => v[3] > 6).map((v) => ({ v, hsl: rgb2hsl(v[0], v[1], v[2]) })).sort((a, b) => (b.hsl[1] * Math.log(b.v[3])) - (a.hsl[1] * Math.log(a.v[3])))[0];
    const [dh, ds] = rgb2hsl(dominant[0], dominant[1], dominant[2]);
    let [ah, as] = vivid ? vivid.hsl : [dh, ds];
    as = Math.max(as, 0.45);
    const accent = hsl2rgb(ah, Math.min(as, 0.85), 0.62);
    // 바탕도 사진 색이 확실히 느껴지게 (예전엔 거의 검은색이라 버튼만 바뀐 것처럼 보였어요)
    const S = (v, m) => Math.min(Math.max(v, 0.2), m);
    const bg = hsl2rgb(dh, S(ds, 0.5), 0.10), card = hsl2rgb(dh, S(ds, 0.42), 0.16), card2 = hsl2rgb(dh, S(ds, 0.34), 0.22), segOn = hsl2rgb(dh, S(ds, 0.3), 0.29);
    const tabbar = hsl2rgb(dh, S(ds, 0.45), 0.065), outer = hsl2rgb(dh, S(ds, 0.4), 0.04), line = hsl2rgb(dh, S(ds, 0.3), 0.2), next = hsl2rgb(ah, Math.min(as, 0.5), 0.17);
    return { accent: hex(...accent), onAccent: lum(accent) > 0.35 ? '#0B0B0D' : '#FFFFFF', bg: hex(...bg), card: hex(...card), card2: hex(...card2), segOn: hex(...segOn), tabbar: hex(...tabbar), outer: hex(...outer), line: hex(...line), next: hex(...next), nextText: hex(...hsl2rgb(ah, 0.3, 0.82)) };
  }
  const DESIGNS = [['b', '레코드 가게'], ['a', '노래방 화면'], ['c', '노래 일지'], ['d', '심야 운행'], ['e', '카세트테이프'], ['f', '콘서트 티켓'], ['g', '악보'], ['h', '은하 콘서트'], ['i', '몽글 구름']];
  const THEME_BG = { a: '#0C1442', b: '#EDEEF1', c: '#EFEAFB', d: '#0B0A0A', e: '#16282B', f: '#E9ECF5', g: '#F7F7F5', h: '#120B2E', i: '#E6F2FF' };
  const THEME_FONT = { a: 'Do+Hyeon&family=IBM+Plex+Sans+KR:wght@400;500;700', b: 'Black+Han+Sans&family=Gothic+A1:wght@400;600;700', c: 'Gaegu:wght@400;700&family=Gowun+Dodum', d: 'Hahmlet:wght@500;700;800&family=Oswald:wght@500;600&family=IBM+Plex+Sans+KR:wght@400;500;700', e: 'Jua&family=Nanum+Gothic:wght@400;700;800', f: 'Gasoek+One&family=Nanum+Gothic:wght@400;700;800', g: 'Nanum+Myeongjo:wght@700;800&family=Nanum+Gothic:wght@400;700;800', h: 'Orbit&family=Nanum+Gothic:wght@400;700;800', i: 'Dongle:wght@400;700&family=Gowun+Dodum' };
  function applyDesign() {
    let t = read(KEY.design, 'b'); if (!THEME_BG[t]) t = 'b';
    document.documentElement.dataset.theme = t;
    const href = 'https://fonts.googleapis.com/css2?family=' + THEME_FONT[t] + '&display=swap';
    let l = document.getElementById('themeFont');
    if (!l) { l = document.createElement('link'); l.rel = 'stylesheet'; l.id = 'themeFont'; document.head.appendChild(l); }
    if (l.getAttribute('href') !== href) l.setAttribute('href', href);
    applyPhoto();
  }
  function applyPhoto() {
    const p = read(KEY.photo, null);
    const root = document.documentElement.style;
    const full = { '--accent': 'accent', '--on-accent': 'onAccent', '--bg': 'bg', '--card': 'card', '--card2': 'card2', '--seg-on': 'segOn', '--tabbar': 'tabbar', '--outer': 'outer', '--line': 'line', '--next-bg': 'next', '--next-text': 'nextText' };
    // 노래방 화면(어두운 디자인)은 사진 색으로 화면 전체를, 밝은 디자인은 강조색(재킷 색)만 바꿔요
    const dark = document.documentElement.dataset.theme === 'a';
    const map = dark ? full : { '--accent': 'accent', '--on-accent': 'onAccent' };
    Object.keys(full).forEach((v) => { if (!(v in map)) root.removeProperty(v); });
    Object.entries(map).forEach(([v, k]) => { if (p && p[k]) root.setProperty(v, p[k]); else root.removeProperty(v); });
    // 고른 사진을 화면에도 보여 줘요: 메인 맨 위 큰 사진 + 모든 화면 위쪽에 흐린 사진
    const big = p && (p.image || p.thumb), wash = p && (p.wash || p.thumb);
    if (big) { root.setProperty('--photo-url', `url("${big}")`); root.setProperty('--photo-wash', `url("${wash}")`); document.documentElement.dataset.photo = '1'; }
    else { root.removeProperty('--photo-url'); root.removeProperty('--photo-wash'); delete document.documentElement.dataset.photo; }
    const meta = document.querySelector('meta[name=theme-color]'); if (meta) meta.content = (dark && p && p.bg) || THEME_BG[document.documentElement.dataset.theme] || '#EDEEF1';
  }
  function pickPhoto() {
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*';
    inp.onchange = () => {
      const f = inp.files && inp.files[0]; if (!f) return;
      const url = URL.createObjectURL(f); const img = new Image();
      img.onload = () => {
        try {
          const pal = paletteFromImage(img);
          const shrink = (max, q, blur) => {
            const c = document.createElement('canvas'); const r = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
            c.width = Math.max(1, Math.round(img.naturalWidth * r)); c.height = Math.max(1, Math.round(img.naturalHeight * r));
            const x = c.getContext('2d'); if (blur) x.filter = `blur(${blur}px)`; x.drawImage(img, 0, 0, c.width, c.height);
            return c.toDataURL('image/jpeg', q);
          };
          pal.thumb = shrink(240, 0.7);
          pal.image = shrink(1280, 0.8);
          pal.wash = shrink(120, 0.7, 3);
          if (!write(KEY.photo, pal)) { delete pal.image; pal.image = shrink(720, 0.72); if (!write(KEY.photo, pal)) { delete pal.image; write(KEY.photo, pal); } }
          applyPhoto(); render(); toast('사진으로 화면을 바꿨어요');
        } catch (e) { warn('photo', e); toast('이 사진에서는 색을 뽑지 못했어요'); }
        URL.revokeObjectURL(url);
      };
      img.onerror = () => { toast('사진을 열지 못했어요'); URL.revokeObjectURL(url); };
      img.src = url;
    };
    inp.click();
  }

  const SEASONS = [['auto', '자동(계절 따라)'], ['', '기본'], ['spring', '봄'], ['summer', '여름'], ['autumn', '가을'], ['winter', '겨울']];
  function viewMe() {
    const name = (auth.user && auth.nickname) || read(KEY.name, '') || '';
    const m = metrics();
    const season = read(KEY.season, '') || '';
    const photo = read(KEY.photo, null);
    const installed = window.matchMedia && window.matchMedia('(display-mode: standalone)').matches;
    const design = document.documentElement.dataset.theme || 'b';
    const DP = {
      a: { bg: '#0C1442', html: '<i style="height:44px;background:linear-gradient(180deg,#1A2A8C,#101A5C);border:2px solid #3C4FC0;border-radius:8px"></i><i style="height:7px;width:70%;background:linear-gradient(90deg,#FFE14D 60%,#fff 60%)"></i><i style="height:12px;width:50%;background:#FFE14D"></i>' },
      b: { bg: '#EDEEF1', html: '<i style="height:44px;background:#E8508E;border-radius:3px 10px 10px 3px"></i><i style="height:7px;width:70%;background:#15161A"></i><i style="height:12px;width:50%;background:#15161A"></i>' },
      c: { bg: '#EFEAFB', html: '<i style="height:44px;background:#fff;border-radius:8px"></i><i style="height:7px;width:70%;background:linear-gradient(transparent 40%,#FFE07A 40%)"></i><i style="height:12px;width:50%;background:#6A4DF0"></i>' },
      d: { bg: '#0B0A0A', html: '<i style="height:44px;background:linear-gradient(100deg,#141010 55%,#B3202A 55% 70%,#141010 70%);box-shadow:inset 0 0 0 1px #4A3A2C;border-radius:0;clip-path:polygon(8px 0,100% 0,100% calc(100% - 8px),calc(100% - 8px) 100%,0 100%,0 8px)"></i><i style="height:7px;width:70%;background:#D4A64A;border-radius:0"></i><i style="height:12px;width:50%;background:#B3202A;border-radius:0"></i>' },
      e: { bg: '#16282B', html: '<i style="height:44px;background:linear-gradient(180deg,#F3EDE2 0 30%,#F25C3B 30% 45%,#FFC64A 45% 60%,#3FA7A0 60% 75%,#F3EDE2 75%);border-radius:8px"></i><i style="height:7px;width:70%;background:#FFC64A"></i><i style="height:12px;width:50%;background:#FF7A30"></i>' },
      f: { bg: '#E9ECF5', html: '<i style="height:44px;background:#BFEFDD;border-radius:8px;border-right:10px dotted #fff"></i><i style="height:7px;width:70%;background:#1B1F3B"></i><i style="height:12px;width:50%;background:#FF3B5C"></i>' },
      g: { bg: '#F7F7F5', html: '<i style="height:44px;background:repeating-linear-gradient(180deg,#fff 0 6px,#CFCFCF 6px 7px);box-shadow:inset 0 0 0 1px #DADADA;border-radius:2px"></i><i style="height:7px;width:70%;background:#111"></i><i style="height:12px;width:50%;background:#D7263D"></i>' },
      h: { bg: '#120B2E', html: '<i style="height:44px;background:linear-gradient(160deg,#FF8FC8,#B08CFF 52%,#6FD3FF);border-radius:12px;box-shadow:0 0 0 1.5px #fff"></i><i style="height:7px;width:70%;background:#FFE36E;border-radius:9px"></i><i style="height:12px;width:50%;background:linear-gradient(90deg,#FF8FC8,#B08CFF);border-radius:9px"></i>' },
      i: { bg: '#E6F2FF', html: '<i style="height:44px;background:#fff;border:2px solid #4A3B34;border-radius:14px 11px 15px 12px;box-shadow:2px 2px 0 #4A3B34"></i><i style="height:7px;width:70%;background:#FFF1A8;border:1.5px solid #4A3B34"></i><i style="height:12px;width:50%;background:#FFA6BE;border:1.5px solid #4A3B34;border-radius:9px"></i>' }
    };
    const swatches = [['배경', '--bg'], ['카드', '--card'], ['버튼', '--accent'], ['보조', '--card2'], ['글씨', '--text']];
    const profile = auth.user ? `
          <section class="card profile">
            <span class="avatar" aria-hidden="true">${esc((name || '나').trim()[0])}</span>
            <span class="p-text"><strong>${esc(name || '이름을 정해 주세요')}</strong><span>${esc(tierOf(m))} · 부른 곡 ${m.sung} · 책갈피 ${m.bookmarks}</span></span>
            <button type="button" class="btn small" data-act="name">수정</button>
          </section>` : `
          <section class="card stack" style="align-items:stretch">
            <div class="profile"><span class="avatar" style="background:var(--card2)" aria-hidden="true">?</span><span class="p-text"><strong>로그인하면</strong><span>기록·책갈피·숙련도가 휴대폰과 PC에 같이 저장돼요</span></span></div>
            <button type="button" class="btn google" data-act="login" ${auth.ready ? '' : 'disabled'}>G&nbsp; 구글로 로그인</button>
          </section>`;
    return `
      <div class="page-head"><h1>설정</h1></div>
      <div class="me-grid">
        <div class="stack">
          ${profile}
          <section class="card menu-list" style="padding:6px 0">
            <a href="#/suggest"><span class="k">건의함</span><span class="v${auth.unseen ? ' accent' : ''}">${auth.unseen ? `새 답변 ${auth.unseen}` : ''}</span><span class="chev">›</span></a>
            <a href="#/patch"><span class="k">패치노트</span><span class="v">${PATCHES[0][0]}</span><span class="chev">›</span></a>
            ${installed ? '' : '<a href="/install.html"><span class="k">앱으로 설치</span><span class="v"></span><span class="chev">›</span></a>'}
            <button type="button" data-act="csv"><span class="k">기록 내보내기</span><span class="v">CSV</span><span class="chev">›</span></button>
          </section>
          ${auth.user ? `<p class="note">구글 계정으로 로그인됨 · 휴대폰과 PC에 같이 저장돼요</p><button type="button" class="btn ghost" style="align-self:flex-start" data-act="logout">로그아웃</button>` : '<p class="note">로그인하지 않으면 이 기기에만 저장돼요.</p>'}
        </div>
        <div class="stack">
          ${auth.admin ? `
          <a class="card" href="/admin.html" style="display:flex;align-items:center;gap:12px;text-decoration:none;color:var(--text)">
            <span style="flex:1"><span style="display:flex;gap:8px;align-items:center"><strong style="font-size:16px">곡 관리</strong><span class="badge-admin">관리자</span></span><span class="muted" style="font-size:13px">곡 추가 · 고치기 · 지우기 · 사진 고르기</span></span><span class="chev" style="color:var(--chev)">›</span>
          </a>` : ''}
          <section class="card" aria-label="디자인">
            <div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:12px;gap:8px"><span class="section-title" style="margin:0">디자인</span><span class="muted" style="font-size:13px">화면 틀은 그대로, 분위기만 바뀌어요</span></div>
            <div class="design-picks">${DESIGNS.map(([v, l]) => `<button type="button" class="dp" data-design="${v}" aria-pressed="${design === v}"><span class="pv" style="background:${DP[v].bg}">${design === v ? '<span class="ck">✓</span>' : ''}${DP[v].html}</span><span class="nm">${l}</span></button>`).join('')}</div>
          </section>
          <section class="card">
            <div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:12px"><span class="section-title" style="margin:0">화면 색</span><span class="muted" style="font-size:13px">${design === 'a' ? '내 사진에서 색을 뽑아요' : '내 사진 색으로 재킷 색을 바꿔요'}</span></div>
            <div style="display:flex;gap:14px;align-items:center;flex-wrap:wrap">
              ${photo && photo.thumb ? `<img class="photo" src="${esc(photo.thumb)}" alt="고른 사진">` : '<span class="photo empty-photo">사진 없음</span>'}
              <div style="display:flex;gap:8px">${swatches.map(([l, v]) => `<span class="sw"><i style="background:var(${v})"></i>${l}</span>`).join('')}</div>
            </div>
            <div style="display:flex;gap:8px;margin-top:14px"><button type="button" class="btn small" data-act="photo">사진 고르기</button>${photo ? '<button type="button" class="btn small ghost" data-act="photo-reset">기본 색으로</button>' : ''}</div>
          </section>
          <section class="card">
            <div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:12px"><span class="section-title" style="margin:0">계절 테마</span><span class="muted" style="font-size:13px">${photo ? '사진 색을 쓰는 동안은 쉬어요' : '강조색이 바뀌어요'}</span></div>
            <div class="chips">${SEASONS.map(([v, l]) => `<button type="button" class="chip" aria-pressed="${season === v}" data-season="${v}">${l}</button>`).join('')}</div>
          </section>
        </div>
      </div>`;
  }

  // ---------- 길 찾기 ----------
  function route() {
    const parts = (location.hash || '#/pick').replace(/^#\/?/, '').split('/');
    return { tab: parts[0] || 'pick', arg: decodeURIComponent(parts[1] || '') };
  }
  let lastTab = '';
  function render() {
    if (!SONGS.length) return;
    const { tab, arg } = route();
    const view = $('#view');
    const html = { pick: viewPick, book: viewBook, song: () => viewSong(arg), record: () => viewRecord(arg), playlist: () => viewPlaylist(arg), stats: viewStats, me: viewMe, suggest: viewSuggest, patch: viewPatch }[tab];
    view.innerHTML = html ? html() : viewPick();
    const parent = { playlist: 'record', suggest: 'me', patch: 'me' };
    const active = tab === 'song' ? (lastTab || 'book') : (parent[tab] || tab);
    const rail = $('#railLists');
    if (rail) rail.innerHTML = auth.user && auth.playlists.length ? `<div class="rail-title">내 플레이리스트</div>${auth.playlists.slice(0, 12).map((p) => `<a href="#/playlist/${esc(p.id)}">${esc(p.name)}</a>`).join('')}` : '';
    document.querySelectorAll('.tabs a[data-tab]').forEach((a) => { const on = a.dataset.tab === active; a.classList.toggle('on', on); if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    if (tab !== 'song') lastTab = parent[tab] || tab;
    renderNextBar();
    // 메인 카드 넘기기: 보던 카드 그대로 두고, 넘기면 점도 같이 바뀌어요
    const sw = $('#pickSwipe');
    if (sw) {
      sw.scrollLeft = sw.clientWidth * pickSlide;
      sw.addEventListener('scroll', () => {
        const i = Math.round(sw.scrollLeft / Math.max(1, sw.clientWidth));
        if (i !== pickSlide) { pickSlide = i; document.querySelectorAll('.dots [data-slide-to]').forEach((b) => b.classList.toggle('on', Number(b.dataset.slideTo) === i)); }
      }, { passive: true });
    }
  }
  let lastRouteKey = '';
  function onRoute() {
    const { tab, arg } = route();
    const key = tab + '/' + arg;
    render();
    if (key !== lastRouteKey) {
      lastRouteKey = key;
      if (tab === 'song' && arg) addViewStat(arg);
      const v = $('#view'); v.scrollTop = 0; window.scrollTo(0, 0);
    }
  }

  // ---------- 누르기 ----------
  document.addEventListener('click', (ev) => {
    const t = ev.target.closest('button, a');
    if (!t) return;
    const d = t.dataset;
    if (d.fav) { ev.preventDefault(); ev.stopPropagation(); const on = toggleFav(d.fav); if (route().tab === 'book') { t.setAttribute('aria-pressed', on); t.innerHTML = bmIcon(on); } else render(); return; }
    if (d.sung) { ev.preventDefault(); openSung(d.sung); return; }
    if (d.queue) { ev.preventDefault(); addQueue(d.queue); return; }
    if (d.unqueue) { removeQueue(d.unqueue); toast('대기에서 뺐어요'); return; }
    if (d.go) { location.hash = d.go; return; }
    if (d.month) { const [y, m] = statMonth.split('-').map(Number); const nd = new Date(y, m - 1 + Number(d.month), 1); const next = `${nd.getFullYear()}-${pad(nd.getMonth() + 1)}`; if (next <= thisMonth()) { statMonth = next; render(); } return; }
    if (d.design !== undefined) { write(KEY.design, d.design); applyDesign(); render(); toast(`디자인을 ‘${(DESIGNS.find((x) => x[0] === d.design) || [, ''])[1]}’(으)로 바꿨어요`); return; }
    if (d.season !== undefined) { write(KEY.season, d.season); applySeason(); render(); return; }
    if (d.fbpick) { t.setAttribute('aria-pressed', String(t.getAttribute('aria-pressed') !== 'true')); return; }
    if (d.slideTo !== undefined) { const el = $('#pickSwipe'); if (el) el.scrollTo({ left: el.clientWidth * Number(d.slideTo), behavior: 'smooth' }); return; }
    if (d.memo) { ev.preventDefault(); ev.stopPropagation(); openMemoSheet(d.memo); return; }
    if (d.pg !== undefined || d.ps !== undefined || d.pf || d.pr) {
      const set = read(KEY.pick, null) || { genres: [], skills: [], favOnly: false };
      const flip = (arr, v) => (v === '' ? [] : arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);
      if (d.pg !== undefined) set.genres = flip(set.genres, d.pg);
      if (d.ps !== undefined) set.skills = flip(set.skills, d.ps);
      if (d.pf) set.favOnly = !set.favOnly;
      if (d.pr) { set.noRepeat = set.noRepeat === false; toast(set.noRepeat ? '최근에 뽑은 곡은 다시 안 나와요' : '이제 최근 곡도 다시 나올 수 있어요'); }
      write(KEY.pick, set); render(); return;
    }
    if (d.pladd) { ev.preventDefault(); openPlSheet(d.pladd); return; }
    if (d.plmove) { plMove(route().arg, d.song, Number(d.plmove)).catch((e) => { warn('move', e); toast('순서를 바꾸지 못했어요'); }).then(render); render(); return; }
    if (d.plremove) { plRemove(route().arg, d.plremove).then(() => { toast('목록에서 뺐어요'); render(); }).catch((e) => { warn('remove', e); toast('빼지 못했어요'); }); return; }
    if (d.sugSave) {
      const id = Number(d.sugSave); const status = $(`[data-sug-status="${id}"]`).value; const reply = $(`[data-sug-reply="${id}"]`).value.trim();
      const row = (sug.all || []).find((r) => r.id === id);
      auth.sb.from('note_suggestions').update({ status, admin_response: reply || null, response_seen: false }).eq('id', id).then(({ error }) => {
        if (error) { warn('sug save', error); toast('저장하지 못했어요'); return; }
        if (row) { row.status = status; row.admin_response = reply; }
        toast('답변을 저장했어요'); render();
      });
      return;
    }
    if (d.skill !== undefined) { setMySkill(route().arg, d.skill); render(); toast(`내 숙련도: ${d.skill}`); return; }
    if (d.bg !== undefined) { book.genre = book.genre === d.bg ? '' : d.bg; book.limit = 60; render(); return; }
    const act = d.act;
    if (!act) return;
    const { arg } = route();
    if (act === 'pick') doPick(false);
    else if (act === 'pick-fit') doPick(1);
    else if (act === 'pick-unsung') doPick(2);
    else if (act === 'new-mission') { const m = missionState(); m.current = makeMission(); write(KEY.missions, m); render(); }
    else if (act === 'more') { book.limit += 120; refreshBookRows(); }
    else if (act === 'back') { if (window.history.length > 1) window.history.back(); else location.hash = '#/book'; }
    else if (act === 'key-mode') { const k = getKey(arg); const order = ['basic', 'male', 'female']; const mode = order[(order.indexOf(k.mode) + 1) % 3]; setKey(arg, { mode, shift: mode === 'basic' ? 0 : k.shift }); render(); }
    else if (act === 'key-up' || act === 'key-down') { const k = getKey(arg); setKey(arg, { mode: k.mode, shift: k.shift + (act === 'key-up' ? 1 : -1) }); render(); }
    else if (act === 'csv') exportCSV();
    else if (act === 'name') { const cur = auth.nickname || read(KEY.name, '') || ''; const v = window.prompt('불릴 이름을 적어 주세요', cur); if (v != null && v.trim()) { const nv = v.trim().slice(0, 20); write(KEY.name, nv); cloud.name(nv).then(render); render(); } }
    else if (act === 'login') signIn();
    else if (act === 'logout') signOut();
    else if (act === 'photo') pickPhoto();
    else if (act === 'photo-reset') { try { localStorage.removeItem(KEY.photo); } catch (_) {} applyPhoto(); render(); toast('기본 색으로 돌렸어요'); }
    else if (act === 'pl-new' || act === 'pl-new-in-sheet') {
      const nm = window.prompt('새 플레이리스트 이름', ''); if (!nm || !nm.trim()) return;
      plCreate(nm.trim().slice(0, 50)).then(async (pid) => {
        if (act === 'pl-new-in-sheet') {
          // 시트에서 이미 체크한 것도 같이 반영하고, 새 플레이리스트에도 담아요
          const dlg = $('#sheet');
          const box = document.createElement('label'); box.className = 'check'; box.innerHTML = `<input type="checkbox" name="pl" value="${esc(pid)}" checked>새 플레이리스트`;
          dlg.querySelector('form').insertBefore(box, dlg.querySelector('[data-act=pl-new-in-sheet]'));
          dlg.close('save');
        }
        else location.hash = '#/playlist/' + pid;
      }).catch((e) => { warn('pl new', e); toast('만들지 못했어요'); });
    }
    else if (act === 'pl-rename') { const p = plById(arg); const nm = p && window.prompt('새 이름', p.name); if (!nm || !nm.trim()) return; auth.sb.from('note_playlists').update({ name: nm.trim().slice(0, 50), updated_at: new Date().toISOString() }).eq('id', p.id).then(({ error }) => { if (error) { toast('바꾸지 못했어요'); return; } p.name = nm.trim().slice(0, 50); render(); }); }
    else if (act === 'pl-delete') { const p = plById(arg); if (!p || !window.confirm(`‘${p.name}’ 플레이리스트를 지울까요? 곡은 노래책에 그대로 있어요.`)) return; (async () => { await auth.sb.from('note_playlist_songs').delete().eq('playlist_id', p.id); const { error } = await auth.sb.from('note_playlists').delete().eq('id', p.id); if (error) { toast('지우지 못했어요'); return; } auth.playlists = auth.playlists.filter((x) => x !== p); location.hash = '#/record/playlist'; toast('지웠어요'); })(); }
    else if (act === 'pl-pick') { const p = plById(arg); const ids = p ? p.songs.map((x) => x.id).filter((id) => BY_ID.has(id)) : []; if (!ids.length) return; lastPick = ids[Math.floor(Math.random() * ids.length)]; addHistory(lastPick, 'picked'); location.hash = '#/pick'; }
    else if (act === 'pl-queue') { const p = plById(arg); if (!p) return; const q = queue(); p.songs.forEach((x) => { if (BY_ID.has(x.id) && !q.includes(x.id)) q.push(x.id); }); write(KEY.queue, q); renderNextBar(); toast(`대기 ${q.length}곡이 됐어요`); }
  });
  document.addEventListener('submit', (ev) => {
    if (ev.target.id === 'sugForm') {
      ev.preventDefault();
      const f = ev.target; const btn = f.querySelector('button[type=submit]'); btn.disabled = true;
      auth.sb.from('note_suggestions').insert({ user_id: auth.user.id, category: f.category.value, title: f.title.value.trim().slice(0, 100), body: f.body.value.trim().slice(0, 2000) }).then(({ error }) => {
        btn.disabled = false;
        if (error) { warn('sug send', error); toast('보내지 못했어요. 잠시 뒤 다시 해 주세요'); return; }
        toast('건의를 보냈어요. 고마워요'); sug.mine = null; render();
      });
    }
  });
  let searchTimer = 0;
  document.addEventListener('input', (ev) => {
    if (ev.target.id === 'bookSearch') { book.q = ev.target.value; book.limit = 60; clearTimeout(searchTimer); searchTimer = setTimeout(refreshBookRows, 120); }
  });
  document.addEventListener('change', (ev) => {
    if (ev.target.id === 'bookSort') { book.sort = ev.target.value; refreshBookRows(); }
    if (ev.target.id === 'bookSkill') { book.skill = ev.target.value; book.limit = 60; refreshBookRows(); }
    if (ev.target.id === 'recSort') { rec.sort = ev.target.value; render(); }
  });
  document.addEventListener('keydown', (ev) => {
    if (ev.key === '/' && route().tab === 'book' && document.activeElement.tagName !== 'INPUT') { ev.preventDefault(); $('#bookSearch').focus(); }
  });

  function applySeason() {
    let s = read(KEY.season, '') || '';
    if (s === 'auto') { const mo = new Date().getMonth() + 1; s = mo >= 3 && mo <= 5 ? 'spring' : mo <= 8 && mo >= 6 ? 'summer' : mo >= 9 && mo <= 11 ? 'autumn' : 'winter'; }
    if (s) document.documentElement.dataset.season = s; else delete document.documentElement.dataset.season;
  }

  // ---------- 시작 ----------
  async function start() {
    applySeason(); applyDesign();
    const authReturn = /access_token=|error_description=/.test(location.hash);
    const authP = initAuth().then(loadGlobalRank);
    try {
      await loadSongs();
    } catch (e) {
      $('#view').innerHTML = '<p class="empty">노래책을 불러오지 못했어요. 잠시 뒤 다시 열어 주세요.</p>';
      return;
    }
    if (authReturn) await authP;
    if (!location.hash) window.history.replaceState(null, '', '#/pick');
    window.addEventListener('hashchange', onRoute);
    onRoute();
    authP.then(loadNotice);
  }
  async function loadGlobalRank() {
    if (!auth.sb) return;
    try { const { data, error } = await auth.sb.rpc('get_global_monthly_song_ranking'); if (error) throw error; auth.globalRank = (data || []).filter((r) => BY_ID.has(String(r.song_id)) || !SONGS.length); if (route().tab === 'stats') render(); } catch (e) { warn('global rank', e); }
  }
  start();
})();
