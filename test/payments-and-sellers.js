// Second test: payment webhook rules (needs a secret) and seller onboarding. Starts its own server.
const { spawn } = require('child_process'), path = require('path'), os = require('os'), fs = require('fs'), crypto = require('crypto');
const PORT = 3995, SECRET = 'test-secret', dir = fs.mkdtempSync(path.join(os.tmpdir(), 'varrios-')), base = `http://localhost:${PORT}/api`;
const srv = spawn('node', [path.join(__dirname, '..', 'server.js')], { env: { ...process.env, PORT, DATA_DIR: dir, PAYMENT_WEBHOOK_SECRET: SECRET }, stdio: 'ignore' });
let pass = 0, fail = 0; const ok = (c, m) => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + m); };
const call = async (p, o = {}, tok) => { const r = await fetch(base + p, { method: o.method || (o.body ? 'POST' : 'GET'), headers: { 'Content-Type': 'application/json', ...(tok ? { Authorization: 'Bearer ' + tok } : {}) }, body: o.body ? JSON.stringify(o.body) : undefined }); return { s: r.status, j: await r.json().catch(() => ({})) }; };
const hook = async (body, sig) => { const raw = JSON.stringify(body); const s = sig || crypto.createHmac('sha256', SECRET).update(raw).digest('hex'); const r = await fetch(base + '/payments/webhook/bkash', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-signature': s }, body: raw }); return { s: r.status, j: await r.json().catch(() => ({})) }; };
(async () => {
  for (let i = 0; i < 40; i++) { try { await fetch(base + '/config'); break; } catch (_) { await new Promise(r => setTimeout(r, 150)); } }
  try {
    const login = async (e, p) => (await call('/auth/login', { body: { email: e, password: p } })).j.token;
    const cust = await login('customer@varrios.demo', 'Customer@12345'), admin = await login('admin@varrios.demo', 'Admin@12345');
    const addr = { name: 'T', phone: '01700000002', line: 'House 1, Road 2', area: 'Dhanmondi', city: 'Dhaka' }, items = [{ productId: 'tee-white', size: 'M', qty: 1 }];
    const mk = async () => (await call('/orders', { body: { items, address: addr, payment: 'bkash' } }, cust)).j.order;
    const o = await mk(), get = async id => (await call('/orders/' + id, {}, cust)).j.order;
    ok((await hook({ orderId: o.id, txn: 'T1', status: 'success', amount: o.total }, 'deadbeef')).s === 401, 'webhook rejects a bad signature');
    ok((await get(o.id)).payment.status !== 'paid', 'bad signature did not mark the order paid');
    await hook({ orderId: o.id, txn: 'T0', status: 'success', amount: o.total - 1 }); ok((await get(o.id)).payment.status === 'amount_mismatch', 'wrong amount is not accepted as paid');
    ok((await hook({ orderId: o.id, txn: 'T1', status: 'success', amount: o.total })).s === 200 && (await get(o.id)).payment.status === 'paid', 'valid signed webhook marks the order paid');
    ok((await hook({ orderId: o.id, txn: 'T1', status: 'success', amount: o.total })).j.duplicate === true, 'replay of the same transaction is idempotent');
    await hook({ orderId: o.id, txn: 'T2', status: 'failed', amount: o.total }); ok((await get(o.id)).payment.status === 'paid', 'a late "failed" event cannot downgrade a paid order');
    const o2 = await mk(); await call(`/orders/${o2.id}/cancel`, { body: {} }, cust);
    ok((await hook({ orderId: o2.id, txn: 'T3', status: 'success', amount: o2.total })).s === 409 && (await get(o2.id)).payment.status !== 'paid', 'a cancelled order cannot be marked paid');
    // seller onboarding
    const email = 'newshop' + Date.now() + '@example.com';
    const reg = await call('/auth/register', { body: { name: 'New Seller', email, phone: '01711111111', password: 'Newshop@123' } }); const tok = reg.j.token;
    ok(!!tok, 'new customer can register');
    const sr = await call('/seller/register', { body: { name: 'Test Boutique', area: 'Gulshan', kind: 'independent' } }, tok); ok(sr.s === 200 && sr.j.shop.status === 'pending', 'seller application starts as pending');
    ok((await call('/shops')).j.every(s => s.name !== 'Test Boutique'), 'pending shop is not listed publicly');
    ok((await call('/admin/shops/' + sr.j.shop.id, { method: 'PUT', body: { status: 'approved' } }, tok)).s === 403, 'applicant cannot approve their own shop');
    ok((await call('/admin/shops/' + sr.j.shop.id, { method: 'PUT', body: { status: 'approved' } }, admin)).s === 200, 'admin can approve the shop');
    ok((await call('/shops')).j.some(s => s.name === 'Test Boutique'), 'approved shop appears publicly');
  } catch (e) { fail++; console.log('FAIL exception ' + e.message); }
  srv.kill(); fs.rmSync(dir, { recursive: true, force: true }); console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
