const fs = require('fs');
const EMU = 'http://127.0.0.1:8085/v1/';
const realFetch = global.fetch;
global.fetch = (u, o) => realFetch(String(u).replace('https://firestore.googleapis.com/v1/', EMU), o);
eval(fs.readFileSync('' + __dirname + '/../fb-dong-bo.js', 'utf8') + ';global.FBS=FBS;');
const P = 'projects/so-dcat/databases/(default)/documents';
const raw = async (method, path, body) => { const r = await fetch(EMU + P + path, {method, headers: {'Content-Type': 'application/json'}, body: body ? JSON.stringify(body) : undefined}); return r.status; };
const commit = writes => raw('POST', ':commit', {writes});
const S = v => ({stringValue: v}), I = v => ({integerValue: String(v)});
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if(!c) fails++; };
(async () => {
  // 1. legacy
  const url = await FBS.register('dv-cu', 'Đơn vị cũ');
  const c = FBS.parse(url);
  let j = await FBS.call(url, {items: [{id: 'a', code: 'A-1', type: 'Sào', date: '2026-01-01', cycle: 12, u: 1}], deleted: {}, su: 1}, 0);
  ok(j.data.items.length === 1 && !j.prot, 'legacy write works');
  // 2. protect
  const W = FBS.rnd(32);
  const pw = await FBS.sealPw('admin', 'Matkhau@2026', W);
  j = await FBS.call(url, {items: [], deleted: {}, pw, su: 2}, 0, W, true);
  ok(j.prot, 'protect ok');
  ok(await FBS.openPw(j.data.pw, 'admin', 'Matkhau@2026') === W, 'openPw ok');
  ok(await FBS.openPw(j.data.pw, 'admin', 'sai') === null, 'openPw wrong null');
  // 3. viewer
  j = await FBS.call(url, {items: [{id: 'b', code: 'B', u: 5}], deleted: {}, users: {mt1: {n: 'Ai đó', t: 100}}, su: 9}, 0);
  ok(j.ro && j.data.items.length === 1 && j.data.users.mt1, 'viewer writes only users');
  j = await FBS.call(url, null, 0);
  ok(j.data.items.length === 1 && j.data.users.mt1 && j.data.users.mt1.n === 'Ai đó', 'viewer users visible on read');
  ok(await commit([{update: {name: P + '/donvi/' + c.id + '/p/0', fields: {s: S('{"items":[]}')}}}]) === 403, 'raw chunk overwrite denied');
  ok(await commit([{update: {name: P + '/donvi/' + c.id, fields: {rev: I(99), n: I(1), ten: S('x'), ma: S(c.ma), t: I(1)}}}]) === 403, 'raw head overwrite denied');
  ok(await commit([{update: {name: P + '/donvi/' + c.id, fields: {rev: I(99), n: I(1), ten: S('x'), ma: S(c.ma), t: I(1), k: I(1), g: S('zzz')}}}]) === 403, 'raw head with fake g denied');
  ok(await commit([{update: {name: P + '/ghi/' + c.id, fields: {w: S(FBS.rnd(32)), t: S('q')}}}]) === 403, 'ghi overwrite with other w denied');
  ok(await commit([{update: {name: P + '/temw/' + c.ma, fields: {w: S(c.key), t: S('tt1')}}}, {update: {name: P + '/tem/' + c.ma, fields: {csv: S('x'), t: S('tt1'), ten: S('')}}}]) === 403, 'tem via old temw denied after protect');
  ok(await raw('GET', '/ghi/' + c.id) === 403, 'ghi unreadable');
  // 4. admin write compacts v
  j = await FBS.call(url, {items: [{id: 'c', code: 'C', u: 7}], deleted: {}, su: 2}, 0, W);
  ok(!j.ro && j.data.items.length === 2 && j.data.users.mt1, 'admin write ok, users kept');
  let st = await raw('GET', '/donvi/' + c.id + '/v/mt1');
  ok(st === 404, 'v compacted (deleted) status ' + st);
  // 5. wrong W
  let e5 = null; try { await FBS.call(url, {items: [{id: 'd', u: 8}], deleted: {}}, 0, FBS.rnd(32)); } catch(e){ e5 = e; }
  ok(e5 && /từ chối|PERMISSION/i.test(e5.message + e5.code), 'wrong W denied: ' + (e5 && e5.message));
  // 6. protect again denied
  let e6 = null; try { await FBS.call(url, {items: [], deleted: {}}, 0, FBS.rnd(32), true); } catch(e){ e6 = e; }
  ok(!!e6, 'second protect rejected: ' + (e6 && e6.message));
  // 7. tem public readable with csv
  const csv = await FBS.tem(c.ma);
  ok(/A-1/.test(csv), 'tem csv updated via temx');
  // 8. register protected from start
  const W2 = FBS.rnd(32);
  const url2 = await FBS.register('dv-moi', 'Đơn vị mới', '', W2);
  j = await FBS.call(url2, null, 0);
  ok(j.prot && j.ro, 'new unit protected from start');
  let e8 = null; try { await FBS.call(url2, {items: [{id: 'x', u: 1}], deleted: {}}, 0); } catch(e){ e8 = e; }
  j = await FBS.call(url2, null, 0);
  ok(j.data.items.length === 0, 'viewer cannot add items to new unit');
  j = await FBS.call(url2, {items: [{id: 'x', code: 'X', u: 1}], deleted: {}}, 0, W2);
  ok(j.data.items.length === 1, 'admin adds items to new unit');
  // 9. rev/same polling
  const r1 = (await FBS.call(url2, null, 0)).rev; const j9 = await FBS.call(url2, null, r1);
  ok(j9.same, 'polling same');
  await FBS.call(url2, {items: [], deleted: {}, users: {u1: {n: 'B', t: 5}}}, 0);
  ok(!(await FBS.call(url2, null, r1)).same, 'viewer write changes rev');
  // 10. revocation sticky
  await FBS.call(url2, {items: [], deleted: {}, users: {u1: {n: 'B', t: 6, x: 1}}}, 0, W2);
  await FBS.call(url2, {items: [], deleted: {}, users: {u1: {n: 'B', t: 9}}}, 0);
  j = await FBS.call(url2, null, 0);
  ok(j.data.users.u1.x === 1, 'revocation stays after viewer re-write');
  // 11. tk / tkx
  const T = 'projects/so-dcat/databases/(default)/documents';
  ok(await commit([{update: {name: T + '/tkx/lvx', fields: {w: S(W), t: S('a1')}}}, {update: {name: T + '/tk/lvx', fields: {c: S('{}'), t: S('a1')}}}]) === 200, 'tk via new tkx');
  ok(await commit([{update: {name: T + '/tkw/lvx', fields: {w: S(c.key), t: S('a2')}}}, {update: {name: T + '/tk/lvx', fields: {c: S('{}'), t: S('a2')}}}]) === 403, 'tk via old tkw denied once tkx exists');
  ok(await commit([{update: {name: T + '/tkx/lvx', fields: {w: S(W), t: S('a3')}}}, {update: {name: T + '/dk/lvx', fields: {ten: S('a'), ma: S('b'), noi: S('c'), pj: S(''), url: S(''), wk: S(W), t: S('a3')}}}]) === 200, 'dk with wk via tkx');
  console.log(fails ? fails + ' FAILED' : 'ALL OK');
})().catch(e => { console.error('ERR', e); process.exit(1); });
