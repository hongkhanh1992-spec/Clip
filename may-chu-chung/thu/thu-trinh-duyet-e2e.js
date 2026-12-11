const { chromium } = require('playwright');
const fs = require('fs');
const EMU = 'http://127.0.0.1:8085/v1/';
const realFetch = global.fetch;
global.fetch = (u, o) => realFetch(String(u).replace('https://firestore.googleapis.com/v1/', EMU), o);
eval(fs.readFileSync('' + __dirname + '/../fb-dong-bo.js', 'utf8') + ';global.FBS=FBS;');
const crypto = require('crypto');
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if(!c) fails++; };
const B = 'http://localhost:8765';
async function ctx(b){
  const c = await b.newContext();
  await c.route('https://firestore.googleapis.com/**', async r => {
    const req = r.request();
    const res = await realFetch(req.url().replace('https://firestore.googleapis.com/v1/', EMU), {method: req.method(), headers: {'Content-Type': 'application/json'}, body: req.postData() || undefined});
    await r.fulfill({status: res.status, headers: {'content-type': 'application/json', 'access-control-allow-origin': '*'}, body: await res.text()});
  });
  const p = await c.newPage(); p.on('pageerror', e => console.log('PAGEERR', e.message)); p.on('dialog', d => d.accept());
  return p;
}
(async () => {
  await realFetch('http://127.0.0.1:8085/emulator/v1/projects/so-dcat/databases/(default)/documents', {method: 'DELETE'});
  // legacy store with legacy admin password
  const ma = 'lv' + Date.now().toString(36);
  const url = await FBS.register(ma, 'Đơn vị thử');
  const s = 'salt123', PW = 'Laivung@2026';
  const h = crypto.createHash('sha256').update(s + '|' + PW).digest('hex');
  await FBS.call(url, {items: [{id: 'i1', code: 'A-1', type: 'Sào cách điện', name: 'Sào', date: '2026-01-01', cycle: 12, u: 1}], deleted: {}, pw: {u: 'admin', s, h}, su: 5}, 0);
  const b = await chromium.launch();
  const seed = (p) => p.evaluate(u => { localStorage.setItem('dcatw-sync', JSON.stringify({url: u, key: ''})); localStorage.setItem('dcatw-account', JSON.stringify({id: 'u' + Math.random().toString(36).slice(2), n: 'Người thử', ok: 1, rem: true})); }, url);
  // admin
  const A = await ctx(b); await A.goto(B + '/so/'); await seed(A); await A.reload(); await A.waitForTimeout(2500);
  ok(await A.evaluate(() => state.items.length) === 1, 'admin device synced');
  ok(await A.evaluate(() => !isUnlocked()), 'locked before login');
  await A.evaluate(() => askUnlock());
  await A.fill('#pwUser', 'admin'); await A.fill('#pwIn', PW);
  await A.evaluate(() => document.getElementById('pwForm').requestSubmit());
  await A.waitForTimeout(6000);
  ok(await A.evaluate(() => isUnlocked() && state.pw.v === 2 && !!getWk()), 'admin login -> protected, pw v2');
  let j = await FBS.call(url, null, 0);
  ok(j.prot && j.data.pw.v === 2, 'server store protected');
  // admin adds item
  await A.evaluate(() => { state.items.push({id: 'i2', code: 'B-2', type: 'Găng tay', name: 'Găng', date: '2026-02-01', cycle: 6}); save(); });
  await A.waitForTimeout(4000);
  j = await FBS.call(url, null, 0);
  ok(j.data.items.length === 2, 'admin edit saved on server');
  // viewer
  const V = await ctx(b); await V.goto(B + '/so/'); await seed(V); await V.reload(); await V.waitForTimeout(3000);
  ok(await V.evaluate(() => state.items.length) === 2 && await V.evaluate(() => !isUnlocked()), 'viewer sees 2 items, locked');
  // old trick: set unlock = pw.h
  await V.evaluate(() => { localStorage.setItem('dcatw-unlock', state.pw.h); });
  ok(await V.evaluate(() => !isUnlocked()), 'unlock = pw.h trick no longer works');
  // viewer forcibly edits local state and syncs
  await V.evaluate(() => { state.items = []; state.deleted = {i1: Date.now() + 1e6, i2: Date.now() + 1e6}; state.users = {...(state.users || {}), vx: {n: 'Viewer X', t: Date.now()}}; save(); });
  await V.waitForTimeout(4000);
  j = await FBS.call(url, null, 0);
  ok(j.data.items.length === 2, 'viewer cannot delete items on server');
  ok(j.data.users && j.data.users.vx, 'viewer registration entry stored');
  ok(await V.evaluate(() => state.items.length) === 2, 'viewer local state restored from server');
  // admin sees viewer registration, compaction on next admin write
  await A.evaluate(() => syncNow()); await A.waitForTimeout(2500);
  ok(await A.evaluate(() => !!(state.users && state.users.vx)), 'admin sees viewer entry');
  // muon-tra loan
  const M = await ctx(b); await M.goto(B + '/muon-tra/');
  await M.evaluate(u => { localStorage.setItem('mtdcw-sync', JSON.stringify({url: u, key: ''})); }, url); await M.reload(); await M.waitForTimeout(3000);
  await M.evaluate(() => { pending['mtx1'] = {n: 'Người mượn', c: 'A-1', b: Date.now(), t: Date.now()}; ls.set(K.pend, pending); return syncNow(); });
  await M.waitForTimeout(3000);
  j = await FBS.call(url, null, 0);
  ok(j.data.users && j.data.users.mtx1, 'muon-tra loan stored on protected store');
  // trang chu login with tk created by admin tkSync
  const T = await ctx(b); await T.goto(B + '/');
  const tkr = await realFetch(EMU + 'projects/so-dcat/databases/(default)/documents/tk/admin');
  ok(tkr.status === 200, 'tk/admin created by admin login');
  await T.evaluate(() => { const d = document.querySelector('details, #sLog'); });
  const html = await T.content();
  const hasLog = await T.$('#lUser');
  if (hasLog) {
    await T.evaluate(() => { try { show('sLog'); } catch(e){} });
    await T.evaluate(p => { document.getElementById('lUser').value = 'admin'; document.getElementById('lPw').value = p; }, PW);
    await T.evaluate(() => { window.openApp = () => {}; try { openApp = () => {}; } catch(e){} document.getElementById('goLog').click(); });
    await T.waitForTimeout(6000);
    const unl = await T.evaluate(() => localStorage.getItem('dcatw-unlock'));
    ok(unl && unl.length === 32, 'trang chu login stores write key');
    await T.goto(B + '/so/#sync=' + Buffer.from(JSON.stringify({u: url, k: ''})).toString('base64').replace(/=+$/,'').replace(/\+/g,'-').replace(/\//g,'_')); await T.waitForTimeout(5000);
    console.log('ADMINWK', await A.evaluate(() => getWk()), 'T', await T.evaluate(() => localStorage.getItem('dcatw-unlock')), await T.evaluate(() => state.pw.h === sha256hex('wk|' + localStorage.getItem('dcatw-unlock')))); console.log(await T.evaluate(() => JSON.stringify({sync: syncCfg.url && syncCfg.url.slice(0,12), pwv: state.pw && state.pw.v, items: state.items.length, unl: (localStorage.getItem('dcatw-unlock')||'').length, cls: document.body.className, ok: isUnlocked()}))); ok(await T.evaluate(() => isUnlocked() && !!getWk()), 'so unlocked after trang chu login');
  } else ok(false, 'no login form');
  // registration on trang chu: protected from start
  await T.goto(B + '/'); await T.waitForTimeout(500);
  const reg = await T.evaluate(async () => { const ma = 'dvm' + Date.now().toString(36); const u = await FBS.register(ma, 'ĐV mới'); await done('ĐV mới', u, 'dvmoi' + ma.slice(-4), 'Matkhau@99'); return {u, wk: localStorage.getItem('dcatw-unlock')}; });
  j = await FBS.call(reg.u, null, 0);
  ok(j.prot && j.data.pw.v === 2 && await FBS.openPw(j.data.pw, j.data.pw.u, 'Matkhau@99') === reg.wk, 'new registration protected, key stored');
  // password change in so
  await A.evaluate(() => { document.getElementById('pwNewUser').value = 'admin'; document.getElementById('pwNew').value = 'NewPass#2027'; document.getElementById('pwNew2').value = 'NewPass#2027'; document.getElementById('btnPwSet').click(); });
  await A.waitForTimeout(6000);
  j = await FBS.call(url, null, 0);
  const wkA = await A.evaluate(() => getWk());
  ok(wkA && await FBS.openPw(j.data.pw, 'admin', 'NewPass#2027') === wkA && await FBS.openPw(j.data.pw, 'admin', PW) === null, 'password change re-encrypts same write key');
  await A.evaluate(() => { state.items.push({id: 'i3', code: 'C-3', type: 'Ủng', name: 'Ủng', date: '2026-03-01', cycle: 6}); save(); });
  await A.waitForTimeout(4000);
  ok((await FBS.call(url, null, 0)).data.items.length === 3, 'admin still writes after password change');
  // device on another (legacy) book: account login opens the account's book
  const urlB = await FBS.register('bb' + Date.now().toString(36), 'Đơn vị B');
  const hb = crypto.createHash('sha256').update('sb|Bpass#2026').digest('hex');
  await FBS.call(urlB, {items: [{id: 'b1', code: 'BB-1', type: 'Sào', name: 'Sào', date: '2026-01-01', cycle: 12, u: 1}], deleted: {}, pw: {u: 'bbb', s: 'sb', h: hb}, su: 3}, 0);
  const D = await ctx(b); await D.goto(B + '/so/');
  await D.evaluate(u => { localStorage.setItem('dcatw-sync', JSON.stringify({url: u, key: ''})); localStorage.setItem('dcatw-account', JSON.stringify({id: 'ud', n: 'D', ok: 1, rem: true})); }, urlB);
  await D.reload(); await D.waitForTimeout(2500);
  ok(await D.evaluate(() => state.items.length) === 1, 'device D on book B');
  await D.evaluate(() => askUnlock());
  await D.evaluate(() => { document.getElementById('pwUser').value = 'Laivung.D11'.replace('Laivung.D11', 'admin'); document.getElementById('pwIn').value = 'NewPass#2027'; document.getElementById('pwForm').requestSubmit(); });
  await D.waitForTimeout(8000);
  ok(await D.evaluate(u => syncCfg.url === u && isUnlocked() && !!getWk() && state.items.length === 3, url), 'inner login with account switches to its book, unlocked');
  // outer page flow while on book B
  const E = await ctx(b); await E.goto(B + '/so/');
  await E.evaluate(u => { localStorage.setItem('dcatw-sync', JSON.stringify({url: u, key: ''})); localStorage.setItem('dcatw-account', JSON.stringify({id: 'ue', n: 'E', ok: 1, rem: true})); }, urlB);
  await E.reload(); await E.waitForTimeout(2000);
  await E.context().route('https://dcat-vn.github.io/**', r => r.abort());
  await E.goto(B + '/'); await E.waitForTimeout(500);
  await E.evaluate(p => { window.__go = null; document.getElementById('lUser').value = 'admin'; document.getElementById('lPw').value = p; }, 'NewPass#2027');
  await E.evaluate(() => { const src = openApp.toString(); window.__src = src; openApp = new Function(src.slice(src.indexOf('{') + 1, src.lastIndexOf('}')).replace(/location\.href = APP/, 'window.__nav = APP')); document.getElementById('goLog').click(); });
  await E.waitForTimeout(7000);
  // openApp tried to go to dcat-vn.github.io (blocked here); replay its hash on localhost
  const goMark = await E.evaluate(() => localStorage.getItem('dcatw-go')); console.log('NAV', await E.evaluate(() => String(window.__nav).slice(0, 40)));
  ok(!!goMark, 'outer login wrote go mark');
  await E.goto(B + '/so/#sync=' + Buffer.from(JSON.stringify({u: url, k: ''})).toString('base64').replace(/=+$/,'').replace(/\+/g,'-').replace(/\//g,'_'));
  await E.waitForTimeout(6000);
  ok(await E.evaluate(u => syncCfg.url === u && isUnlocked() && state.items.length === 3, url), 'outer login opens account book directly, unlocked, no prompt');
  console.log(fails ? fails + ' FAILED' : 'ALL OK');
  await b.close();
})().catch(e => { console.error('ERR', e); process.exit(1); });
