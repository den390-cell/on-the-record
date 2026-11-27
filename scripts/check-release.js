#!/usr/bin/env node
// Static release checks for On The Record. Does not connect to Supabase or a browser.
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const root = path.resolve(__dirname, '..');
const htmlPath = path.join(root, 'public', 'index.html');
const html = fs.readFileSync(htmlPath, 'utf8');
let failed = false;
function check(name, ok, detail='') { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`); if (!ok) failed = true; }
check('index.html exists', html.length > 0, `${html.length} chars`);
check('HTML has balanced script tags', (html.match(/<script\b/gi)||[]).length === (html.match(/<\/script\s*>/gi)||[]).length);
check('HTML has balanced style tags', (html.match(/<style\b/gi)||[]).length === (html.match(/<\/style\s*>/gi)||[]).length);
check('manifest exists', fs.existsSync(path.join(root,'public','manifest.webmanifest')));
check('service worker exists', fs.existsSync(path.join(root,'public','sw.js')));
check('Vercel config exists', fs.existsSync(path.join(root,'vercel.json')));
check('Supabase config API exists', fs.existsSync(path.join(root,'api','supabase-config.js')));
check('Supabase reconnect guide exists', fs.existsSync(path.join(root,'SUPABASE-RECONNECT-KO.md')));
check('Supabase client bootstrap present', html.includes("fetchWithRetry('/api/supabase-config'") && html.includes('createClient(config.url,config.publishableKey'));
const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)].filter(m => !/\bsrc\s*=/.test(m[1]));
let n=0;
for (const m of scripts) { const r=spawnSync(process.execPath,['--check','-'],{input:m[2],encoding:'utf8'}); n++; if(r.status!==0){check(`inline JavaScript ${n}`,false,(r.stderr||'syntax error').trim().split('\n').slice(-2).join(' '));} }
check('inline JavaScript syntax', !failed && scripts.length>0, `${scripts.length} inline script block(s)`);
check('songbook search supports TJ/MR and Korean initial matching', /function songSearchMatches\(song,query\)[\s\S]{0,220}song\.mr/.test(html) && html.includes('koreanInitials(value)'));
check('song history has picked/sung filters and CSV export', html.includes('function setHistoryFilter(type)') && html.includes('function exportSongHistoryCsv'));
check('song detail shows TJ and MR numbers', html.includes("['TJ 번호',s.tj||'미등록']") && html.includes("['MR 번호',s.mr||'미등록']"));
check('release version is 0.47.1', JSON.parse(fs.readFileSync(path.join(root,'package.json'),'utf8')).version === '0.47.1');
check('random pick has cover-led card and copy/re-pick actions', html.includes('otr-random-feature') && html.includes('copySongNumber') && html.includes('pickN(1)'));
check('sung action requires confirmation and opens diary entry', /function markSung\(id,clickedButton\)[\s\S]{0,900}confirm\([\s\S]{0,500}openHistoryEntryModal/.test(html));
check('multi-pick results include song cover thumbnails', html.includes('otr-triple-cover') && html.includes("songThumb(s,'otr-triple-thumb')"));
check('home quick picker is moved into hybrid dashboard flow', html.includes("dashboard.insertAdjacentElement('beforebegin',quickPicker)"));
check('v0.46.1 lavender refresh is present without replacing desktop drawer geometry', html.includes('otr-v0461-lavender-adaptive-refresh') && !html.includes('otr-v046-theme-layout-guard') && !html.includes('otr-v046-ui-refresh'));
check('photo-theme styling remains explicitly scoped and adaptive', html.includes('body:not([data-photo-theme=\"true\"])') && html.includes('semantic five-color theme contract'));
if (failed) process.exit(1); console.log('Static checks complete. Browser and live backend tests are not included.');
