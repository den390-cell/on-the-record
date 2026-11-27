/* On The Record v0.48.0 — 새 화면 (뽑기 · 노래책 · 기록 · 통계 · 나)
 * 예전 화면(legacy.html)과 같은 localStorage 칸을 그대로 써서 기록이 이어져요. */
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
    skills: 'otr:my-skill:v1'
  };
  const read = (k, fallback) => {
    try { const v = localStorage.getItem(k); return v == null ? fallback : JSON.parse(v); } catch (_) { return fallback; }
  };
  const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} };

  // ---------- 작은 도구 ----------
  const $ = (sel, root = document) => root.querySelector(sel);
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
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
    if (extra && (extra.score !== '' || extra.memo)) {
      const n = notes();
      n[entry.eventKey] = { score: extra.score === '' ? null : Number(extra.score), feedback: '', memo: extra.memo || '' };
      write(KEY.notes, n);
    }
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
        <label>메모<textarea name="memo" maxlength="300" placeholder="후렴 안정적, 키 −1이 편했음…"></textarea></label>
        <div class="s-actions">
          <button class="btn ghost" value="cancel" type="submit">닫기</button>
          <button class="btn primary" value="save" type="submit">일기장에 남기기</button>
        </div>
      </form>`;
    dlg.onclose = () => {
      if (dlg.returnValue !== 'save') return;
      const f = dlg.querySelector('form');
      let score = String(f.score.value || '').trim();
      if (score !== '') score = String(Math.max(0, Math.min(100, Math.round(Number(score) || 0))));
      addHistory(id, 'sung', { score, memo: String(f.memo.value || '').trim().slice(0, 300) });
      removeQueue(id);
      checkMissionAfterSung(s);
      toast('일기장에 남겼어요');
      render();
    };
    dlg.returnValue = '';
    dlg.showModal();
    setTimeout(() => dlg.querySelector('input[name=score]').focus(), 30);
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
      m.done = (m.done || 0) + 1; m.current = makeMission(); write(KEY.missions, m);
      setTimeout(() => toast(`미션 성공! 지금까지 ${m.done}번`), 900);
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
    return best < 0 ? '🌱 새싹 티어' : TIER_NAMES[best] + ' 티어';
  }

  // ---------- 화면: 뽑기 ----------
  let lastPick = null;
  function pickPool(set) {
    const f = favs();
    return SONGS.filter((s) => (!set.genres.length || s.genre.some((g) => set.genres.includes(g)))
      && (!set.skills.length || set.skills.includes(mySkill(s.id)))
      && (!set.favOnly || f.has(s.id)));
  }
  function doPick() {
    const set = read(KEY.pick, null) || { genres: [], skills: [], favOnly: false };
    const pool = pickPool(set);
    if (!pool.length) { toast('조건에 맞는 곡이 없어요. 조건을 줄여 보세요'); return; }
    let s = pool[Math.floor(Math.random() * pool.length)];
    if (pool.length > 1 && lastPick && s.id === lastPick) s = pool[(pool.indexOf(s) + 1) % pool.length];
    lastPick = s.id;
    addHistory(s.id, 'picked');
    render();
    const c = $('.pick-card .cover'); if (c) c.classList.add('spin');
  }
  function viewPick() {
    const set = read(KEY.pick, null) || { genres: [], skills: [], favOnly: false };
    const pool = pickPool(set);
    const s = BY_ID.get(lastPick) || null;
    const m = missionState();
    const chip = (on, attr, label) => `<button type="button" class="chip" aria-pressed="${on}" ${attr}>${esc(label)}</button>`;
    const card = s ? `
      <section class="card pick-card" aria-live="polite">
        ${coverHTML(s)}
        <h2>${esc(s.title)}</h2>
        <span class="artist">${esc(s.artist)}</span>
        <span class="tj"><small>TJ</small>${esc(tjOf(s))}</span>
        <span class="tags">${esc([s.genre.join(' · '), mySkill(s.id), keyText(s.id)].filter(Boolean).join('  ·  '))}</span>
        <div class="pick-actions">
          <button type="button" class="btn primary wide" data-act="pick">다시 뽑기</button>
          <button type="button" class="btn" data-queue="${esc(s.id)}">다음에 부를 곡</button>
          <button type="button" class="btn" data-sung="${esc(s.id)}">불렀어요</button>
          <a class="btn ghost wide" href="#/song/${esc(s.id)}" style="height:40px;font-size:14px">곡 정보 보기 ›</a>
        </div>
      </section>` : `
      <section class="card pick-card">
        <span class="cover" style="width:168px;height:168px;background:#27272D;font-size:48px" aria-hidden="true">?</span>
        <h2>오늘 뭐 부르지?</h2>
        <span class="artist">${pool.length.toLocaleString()}곡 중에서 하나를 골라 드려요</span>
        <div class="pick-actions"><button type="button" class="btn primary wide" data-act="pick">한 곡 뽑기</button></div>
      </section>`;
    return `
      <div class="page-head"><h1>뽑기</h1><span class="sub">${pool.length.toLocaleString()}곡 후보</span></div>
      <div class="pick-grid">
        ${card}
        <div class="stack">
          <section class="card filter-row" aria-label="뽑기 조건">
            <span class="label">장르</span>
            <div class="chips">${chip(!set.genres.length, 'data-pg=""', '전체')}${allGenres().map((g) => chip(set.genres.includes(g), `data-pg="${esc(g)}"`, g)).join('')}</div>
            <span class="label">내 숙련도</span>
            <div class="chips">${chip(!set.skills.length, 'data-ps=""', '전체')}${SKILLS.map((k) => chip(set.skills.includes(k), `data-ps="${esc(k)}"`, k)).join('')}</div>
            <div class="chips">${chip(!!set.favOnly, 'data-pf="1"', '★ 책갈피 곡만')}</div>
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
    let list = SONGS.filter((s) => (!book.genre || (book.genre === '★' ? favs().has(s.id) : s.genre.includes(book.genre))) && (!book.skill || mySkill(s.id) === book.skill) && (!q || s._q.includes(q)));
    const cmp = { title: (a, b) => a.title.localeCompare(b.title, 'ko'), artist: (a, b) => a.artist.localeCompare(b.artist, 'ko') || a.title.localeCompare(b.title, 'ko'), tj: (a, b) => (Number(a.tj) || 0) - (Number(b.tj) || 0), recent: (a, b) => String(b.created).localeCompare(String(a.created)) }[book.sort];
    return list.slice().sort(cmp);
  }
  function bookRows(list) {
    const f = favs();
    return list.slice(0, book.limit).map((s) => `
      <a class="row" href="#/song/${esc(s.id)}">
        ${coverHTML(s)}
        <span class="meta"><span class="title">${esc(s.title)}</span><span class="artist">${esc(s.artist)}</span><span class="genre">${esc(s.genre.join(' · '))}</span></span>
        <span class="tj">${esc(tjOf(s))}</span>
        <button type="button" class="star" data-fav="${esc(s.id)}" aria-pressed="${f.has(s.id)}" aria-label="책갈피">${f.has(s.id) ? '★' : '☆'}</button>
      </a>`).join('');
  }
  function viewBook() {
    const list = bookList();
    const chip = (v, label) => `<button type="button" class="chip" aria-pressed="${book.genre === v}" data-bg="${esc(v)}">${esc(label)}</button>`;
    return `
      <div class="page-head"><h1>노래책</h1><span class="sub">${SONGS.length.toLocaleString()}곡</span></div>
      <label class="sr-only" for="bookSearch">제목, 가수, 번호로 찾기</label>
      <input id="bookSearch" class="search" type="search" placeholder="제목, 가수, TJ 번호로 찾기" value="${esc(book.q)}" autocomplete="off" enterkeyhint="search">
      <div class="chips scroll">${chip('', '전체')}${chip('★', '★ 책갈피')}${allGenres().map((g) => chip(g, g)).join('')}</div>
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
        <div class="song-top">
          ${coverHTML(s)}
          <h1>${esc(s.title)}</h1>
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
            <p class="section-title" style="display:flex;justify-content:space-between">내 숙련도<span class="muted" style="font-weight:500;font-size:13px">나만 보이는 값이에요</span></p>
            <div class="chips">${SKILLS.map((v) => `<button type="button" class="chip" aria-pressed="${mySkill(id) === v}" data-skill="${esc(v)}">${v}</button>`).join('')}</div>
          </section>
          <div class="song-actions">
            <button type="button" class="btn primary wide" data-sung="${esc(id)}">불렀어요</button>
            <button type="button" class="btn" data-queue="${esc(id)}">다음에 부를 곡</button>
            <button type="button" class="btn" data-fav="${esc(id)}" aria-pressed="${f}">${f ? '★ 책갈피됨' : '☆ 책갈피'}</button>
          </div>
          <section class="card">
            <dl class="info-list" style="margin:0">
              <div><dt>장르</dt><dd>${esc(s.genre.join(' · ') || '—')}</dd></div>
              ${s.cover.length ? `<div><dt>커버</dt><dd>${esc(s.cover.join(', '))}</dd></div>` : ''}
              ${s.mr ? `<div><dt>MR 번호</dt><dd>${esc(s.mr)}</dd></div>` : ''}
              ${s.note ? `<div><dt>메모</dt><dd>${esc(s.note)}</dd></div>` : ''}
              <div><dt>내 기록</dt><dd>${sung.length}번 부름${scores.length ? ` · 최고 ${Math.max(...scores)}점` : ''}</dd></div>
              ${s.namuUrl && /^https:\/\//.test(s.namuUrl) ? `<div><dt>더 알아보기</dt><dd><a href="${esc(s.namuUrl)}" target="_blank" rel="noopener">나무위키 ›</a></dd></div>` : ''}
            </dl>
          </section>
        </div>
      </div>`;
  }

  // ---------- 화면: 기록 ----------
  const rec = { sort: 'new' };
  const SEGS = [['diary', '일기장'], ['picks', '선곡 기록'], ['bookmarks', '책갈피'], ['playlist', '플레이리스트']];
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
      <div class="page-head"><h1>기록</h1><span class="sub">이번 달 ${monthSung.length}번${ms.length ? ` · 평균 ${Math.round(ms.reduce((a, b) => a + b, 0) / ms.length)}점` : ''}</span>
        <span class="right"><button type="button" class="btn small" data-act="csv">CSV 저장</button></span></div>
      <div class="record-tools">
        <div class="seg" role="tablist" aria-label="기록 종류">${SEGS.map(([k, l]) => `<a role="tab" href="#/record/${k}" class="${k === seg ? 'on' : ''}" aria-selected="${k === seg}">${l}</a>`).join('')}</div>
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
          <div class="rows">${list.slice(0, 300).map(({ e, s, note }) => recRow(s, e.date, seg === 'diary' && note && Number.isFinite(note.score) ? note.score : null, seg === 'diary' ? (note && note.memo) : s.artist, seg === 'picks' ? '' : '')).join('')}</div>
        </div>` : `<p class="empty">${seg === 'diary' ? '아직 부른 곡이 없어요. 곡을 부르고 ‘불렀어요’를 눌러 보세요.' : '아직 뽑은 곡이 없어요. 뽑기에서 한 곡 뽑아 보세요.'}</p>`;
    } else if (seg === 'bookmarks') {
      const list = [...favs()].map((id) => BY_ID.get(id)).filter(Boolean);
      body = list.length ? `<div class="book-list"><div class="rows">${bookRows(list)}</div></div>` : '<p class="empty">책갈피한 곡이 없어요. 노래책에서 ☆를 눌러 보세요.</p>';
    } else {
      body = `<section class="card"><p class="section-title">플레이리스트는 다음 단계에서 옮겨 와요</p>
        <p class="muted" style="margin:0 0 14px;font-size:14px">로그인 기록과 함께 묶여 있어서, 지금은 예전 화면에서 그대로 쓸 수 있어요.</p>
        <a class="btn" href="/legacy.html">예전 화면에서 열기 ›</a></section>`;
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
    const rank = count(sung, (e) => e.id).slice(0, 5);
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
      <div class="stats-grid">
        <div class="stack">
          <section class="card"><p class="section-title">이번 달 랭킹 · 많이 부른 곡</p>${rank.length ? rankRows(rank, '번') : '<p class="muted" style="margin:0">이 달에 부른 곡이 없어요</p>'}</section>
          <section class="card"><p class="section-title">많이 열어 본 곡</p>${views.length ? rankRows(views, '회') : '<p class="muted" style="margin:0">아직 없어요</p>'}</section>
        </div>
        <div class="stack">
          <section class="card"><p class="section-title">장르 그래프</p>${genres.length ? bars(genres) : '<p class="muted" style="margin:0">부른 곡이 생기면 그려져요</p>'}</section>
          <section class="card"><p class="section-title">자주 부른 가수</p>${artists.length ? bars(artists) : '<p class="muted" style="margin:0">부른 곡이 생기면 보여요</p>'}</section>
          <section class="card">
            <div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:12px"><span class="section-title" style="margin:0">업적</span><span class="accent" style="font-weight:800;font-size:14px">${tierOf(m)} · ${ACHIEVEMENTS.filter((a) => m[a[2]] >= a[3]).length}개 달성</span></div>
            <div class="badges">${ACHIEVEMENTS.map(([, name, k, goal]) => { const ok = m[k] >= goal; return `<span class="badge${ok ? '' : ' locked'}">${esc(name)}<span class="b-goal">${ok ? '달성' : `${Math.min(m[k], goal)}/${goal}`}</span></span>`; }).join('')}</div>
          </section>
        </div>
      </div>`;
  }

  // ---------- 화면: 나 ----------
  const SEASONS = [['', '기본'], ['spring', '봄'], ['summer', '여름'], ['autumn', '가을'], ['winter', '겨울']];
  function viewMe() {
    const name = read(KEY.name, '') || '';
    const m = metrics();
    const season = read(KEY.season, '') || '';
    const installed = window.matchMedia && window.matchMedia('(display-mode: standalone)').matches;
    return `
      <div class="page-head"><h1>나</h1></div>
      <div class="me-grid">
        <div class="stack">
          <section class="card profile">
            <span class="avatar" aria-hidden="true">${esc((name || '나').trim()[0])}</span>
            <span class="p-text"><strong>${esc(name || '이름을 정해 주세요')}</strong><span>${esc(tierOf(m))} · 부른 곡 ${m.sung} · 책갈피 ${m.bookmarks}</span></span>
            <button type="button" class="btn small" data-act="name">수정</button>
          </section>
          <section class="card menu-list" style="padding:6px 0">
            <a href="/legacy.html"><span class="k">로그인 · 기기 간 동기화</span><span class="v">예전 화면</span><span class="chev">›</span></a>
            <a href="/legacy.html"><span class="k">건의함</span><span class="v">예전 화면</span><span class="chev">›</span></a>
            <a href="/legacy.html"><span class="k">패치노트</span><span class="v">v0.48.0</span><span class="chev">›</span></a>
            ${installed ? '' : '<a href="/install.html"><span class="k">앱으로 설치</span><span class="v"></span><span class="chev">›</span></a>'}
            <button type="button" data-act="csv"><span class="k">기록 내보내기</span><span class="v">CSV</span><span class="chev">›</span></button>
          </section>
          <p class="note">새 화면은 이 기기에 기록을 저장해요. 예전 화면과 같은 기록을 같이 써요.</p>
        </div>
        <div class="stack">
          <section class="card">
            <div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:12px"><span class="section-title" style="margin:0">계절 테마</span><span class="muted" style="font-size:13px">강조색이 바뀌어요</span></div>
            <div class="chips">${SEASONS.map(([v, l]) => `<button type="button" class="chip" aria-pressed="${season === v}" data-season="${v}">${l}</button>`).join('')}</div>
          </section>
          <section class="card">
            <p class="section-title">사진으로 화면 색 · 곡 추가(관리자)</p>
            <p class="muted" style="margin:0 0 14px;font-size:14px">다음 단계에서 새 화면으로 옮겨 와요. 그때까지는 예전 화면에서 쓸 수 있어요.</p>
            <a class="btn" href="/legacy.html">예전 화면 열기 ›</a>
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
    const { tab, arg } = route();
    const view = $('#view');
    const html = { pick: viewPick, book: viewBook, song: () => viewSong(arg), record: () => viewRecord(arg), stats: viewStats, me: viewMe }[tab];
    view.innerHTML = html ? html() : viewPick();
    const active = tab === 'song' ? (lastTab || 'book') : tab;
    document.querySelectorAll('.tabs a[data-tab]').forEach((a) => { const on = a.dataset.tab === active; a.classList.toggle('on', on); if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    if (tab !== 'song') lastTab = tab;
    renderNextBar();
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
    if (d.fav) { ev.preventDefault(); ev.stopPropagation(); const on = toggleFav(d.fav); if (route().tab === 'book') { t.setAttribute('aria-pressed', on); t.textContent = on ? '★' : '☆'; } else render(); return; }
    if (d.sung) { ev.preventDefault(); openSung(d.sung); return; }
    if (d.queue) { ev.preventDefault(); addQueue(d.queue); return; }
    if (d.unqueue) { removeQueue(d.unqueue); toast('대기에서 뺐어요'); return; }
    if (d.go) { location.hash = d.go; return; }
    if (d.month) { const [y, m] = statMonth.split('-').map(Number); const nd = new Date(y, m - 1 + Number(d.month), 1); const next = `${nd.getFullYear()}-${pad(nd.getMonth() + 1)}`; if (next <= thisMonth()) { statMonth = next; render(); } return; }
    if (d.season !== undefined) { write(KEY.season, d.season); applySeason(); render(); return; }
    if (d.pg !== undefined || d.ps !== undefined || d.pf) {
      const set = read(KEY.pick, null) || { genres: [], skills: [], favOnly: false };
      const flip = (arr, v) => (v === '' ? [] : arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);
      if (d.pg !== undefined) set.genres = flip(set.genres, d.pg);
      if (d.ps !== undefined) set.skills = flip(set.skills, d.ps);
      if (d.pf) set.favOnly = !set.favOnly;
      write(KEY.pick, set); render(); return;
    }
    if (d.skill !== undefined) { setMySkill(route().arg, d.skill); render(); toast(`내 숙련도: ${d.skill}`); return; }
    if (d.bg !== undefined) { book.genre = book.genre === d.bg ? '' : d.bg; book.limit = 60; render(); return; }
    const act = d.act;
    if (!act) return;
    const { arg } = route();
    if (act === 'pick') doPick();
    else if (act === 'new-mission') { const m = missionState(); m.current = makeMission(); write(KEY.missions, m); render(); }
    else if (act === 'more') { book.limit += 120; refreshBookRows(); }
    else if (act === 'back') { if (window.history.length > 1) window.history.back(); else location.hash = '#/book'; }
    else if (act === 'key-mode') { const k = getKey(arg); const order = ['basic', 'male', 'female']; const mode = order[(order.indexOf(k.mode) + 1) % 3]; setKey(arg, { mode, shift: mode === 'basic' ? 0 : k.shift }); render(); }
    else if (act === 'key-up' || act === 'key-down') { const k = getKey(arg); setKey(arg, { mode: k.mode, shift: k.shift + (act === 'key-up' ? 1 : -1) }); render(); }
    else if (act === 'csv') exportCSV();
    else if (act === 'name') { const cur = read(KEY.name, '') || ''; const v = window.prompt('불릴 이름을 적어 주세요', cur); if (v != null) { write(KEY.name, v.trim().slice(0, 20)); render(); } }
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
    const s = read(KEY.season, '') || '';
    if (s) document.documentElement.dataset.season = s; else delete document.documentElement.dataset.season;
  }

  // ---------- 시작 ----------
  async function start() {
    applySeason();
    try {
      await loadSongs();
    } catch (e) {
      $('#view').innerHTML = `<p class="empty">노래책을 불러오지 못했어요. 잠시 뒤 다시 열어 주세요.<br><a href="/legacy.html">예전 화면 열기</a></p>`;
      return;
    }
    if (!location.hash) window.history.replaceState(null, '', '#/pick');
    window.addEventListener('hashchange', onRoute);
    onRoute();
  }
  // getHistory() 이름과 브라우저 history가 겹치지 않게 window.history를 씀
  start();
})();
