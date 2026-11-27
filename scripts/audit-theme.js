#!/usr/bin/env node
// Static audit for theme tokens and friend-profile artwork wiring.
// This does not prove browser rendering or live Supabase RPC response fields.
const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'public', 'index.html'), 'utf8');
let failed = false;
function check(name, ok, detail='') {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
  if (!ok) failed = true;
}
check('shared song thumbnail renderer exists', /function songThumb\(s,cls='song-thumb'\)/.test(html));
check('friend monthly ranking always renders artwork slot', /rankHtml=.*songThumb\(song\|\|\{title:r\.song_title\|\|r\.title\|\|r\.song_id/s.test(html));
check('friend recent activity always renders artwork slot', /recentHtml=.*songThumb\(song\|\|\{title:r\.song_title\|\|r\.title\|\|r\.song_id/s.test(html));
check('friend cover has stable dimensions and object-fit', /\.friend-profile-cover\{width:44px;height:44px;flex:none;border-radius:8px;overflow:hidden\}/.test(html) && /\.friend-profile-cover img\{display:block;width:100%;height:100%;object-fit:cover\}/.test(html));
check('photo theme exposes semantic primary/secondary text tokens', html.includes('--text-primary') && html.includes('--text-secondary'));
check('photo theme exposes control/input/focus tokens', html.includes('--button-text') && html.includes('--input-text') && html.includes('--focus-ring'));
check('5 color control labels present', ['색상 1: 페이지 배경색','색상 2: 카드 및 패널 배경색','색상 3: 버튼 및 입력창 색상','색상 4: 보조 표면 및 강조 영역','색상 5: 글씨 색상'].every(x => html.includes(x)));
const scoped = html.match(/function openFriendProfile\(friendId\)[\s\S]*?\n}\nasync function pickFriendProfileSong/);
check('friend profile maps RPC song ids against loaded song catalogue', !!scoped && scoped[0].includes('state.songs.find(s=>String(s.id)===String(r.song_id))'));
if (scoped) console.log('NOTE Song artwork falls back when RPC song_id does not match state.songs; live RPC payload and catalogue coverage require authenticated browser testing.');

check('palette reset clears semantic and legacy color aliases', /function resetPersonalBackground[\s\S]*?--bg[\s\S]*?--paper[\s\S]*?--component[\s\S]*?--ink[\s\S]*?--otr-text/.test(html));
check('song thumbnail renderer includes fallback handling', /function songThumb\(s,cls='song-thumb'\)[\s\S]{0,1800}(?:fallback|placeholder|no-cover|cover)/i.test(html));
check('friend profile mobile layout guard exists', html.includes('otr-v0409-friend-responsive-and-theme-guard') && html.includes('@media(max-width:560px)'));
check('release version is 0.46.1', JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).version === '0.46.1');
check('theme audit script is included in package commands', JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).scripts['audit:theme'] === 'node scripts/audit-theme.js');

console.log('NOTE This is a static source audit, not a visual/browser or live-backend test.');
if (failed) process.exit(1);
