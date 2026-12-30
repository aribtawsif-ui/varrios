// End-to-end smoke test. Starts the real server on a temp DB and walks the main flows.
const { spawn } = require('child_process'), path = require('path'), os = require('os'), fs = require('fs');
const PORT = 3991, dir = fs.mkdtempSync(path.join(os.tmpdir(), 'varrios-')), base = `http://localhost:${PORT}/api`;
const srv = spawn('node', [path.join(__dirname, '..', 'server.js')], { env: { ...process.env, PORT, DATA_DIR: dir }, stdio: 'ignore' });
let pass = 0, fail = 0;
const ok = (c, m) => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + m); };
const call = async (p, o = {}, tok) => { const r = await fetch(base + p, { method: o.method || (o.body ? 'POST' : 'GET'), headers: { 'Content-Type': 'application/json', ...(tok ? { Authorization: 'Bearer ' + tok } : {}) }, body: o.body ? JSON.stringify(o.body) : undefined }); return { s: r.status, j: await r.json().catch(() => ({})) }; };
(async () => {
  for (let i = 0; i < 40; i++) { try { await fetch(base + '/config'); break; } catch (_) { await new Promise(r => setTimeout(r, 150)); } }
  try {
    const cust = (await call('/auth/login', { body: { email: 'customer@varrios.demo', password: 'Customer@12345' } })).j.token;
    const seller = (await call('/auth/login', { body: { email: 'seller@varrios.demo', password: 'Seller@12345' } })).j.token;
    const admin = (await call('/auth/login', { body: { email: 'admin@varrios.demo', password: 'Admin@12345' } })).j.token;
    ok(cust && seller && admin, 'login for customer, seller, admin');
    ok((await call('/auth/login', { body: { email: 'customer@varrios.demo', password: 'wrong' } })).s === 401, 'wrong password rejected');
    ok((await call('/admin/overview', {}, cust)).s === 403, 'customer cannot open admin');
    ok((await call('/products?category=footwear')).j.items.length > 0, 'catalogue filter works');
    const looks = (await call('/looks')).j; ok(looks.looks.length === 6 && looks.looks.every(l => l.pieces.length === 3), 'six looks with three real products each');
    const sz = (await call('/ai/size', { body: { productIds: ['tee-white', 'jeans-light'] } }, cust)).j; ok(sz['tee-white'].size && sz['jeans-light'].size, 'size engine recommends from seller charts: ' + sz['tee-white'].size + ', ' + sz['jeans-light'].size);
    const b = (await call('/ai/budget', { body: { max: 3500, occasion: 'casual' } })).j; ok(b.outfits.length > 0 && b.outfits.every(o => o.total <= 3500), 'budget outfits stay within budget incl. delivery');
    const v = (await call('/ai/visual', { body: { palette: ['#26364F'], type: 'jeans' } })).j; ok(v.items[0].type === 'jeans', 'visual search ranks real products (top: ' + v.items[0].name + ')');
    const chat = (await call('/ai/chat', { body: { message: 'amar budget 2000 taka casual outfit' } })).j; ok(chat.outfits.length > 0, 'chat (Banglish) returns real outfits');
    // multi-vendor order: shirt (shop 6) + jeans (shop 2) + sneakers (shop 4)
    const addr = { name: 'T', phone: '01700000002', line: 'House 1, Road 2', area: 'Dhanmondi', city: 'Dhaka' };
    const items = [{ productId: 'tee-white', size: 'M', qty: 1 }, { productId: 'jeans-light', size: '32', qty: 1 }, { productId: 'sneakers-white', size: '42', qty: 1 }];
    const q = (await call('/cart/quote', { body: { items, area: 'Dhanmondi', city: 'Dhaka' } })).j; ok(q.shops === 3 && q.delivery === 70, 'one delivery charge for 3 shops (' + q.delivery + ')');
    const stock0 = (await call('/products/tee-white')).j.product.stock.M;
    const o = await call('/orders', { body: { items, address: addr, payment: 'cod' } }, cust); ok(o.s === 200 && o.j.order.sellerOrders.length === 3, 'one parent order split into 3 seller orders');
    ok((await call('/products/tee-white')).j.product.stock.M === stock0 - 1, 'stock decremented');
    const g = await call('/orders', { body: { items, address: addr, payment: 'bkash' } }, cust); ok(g.j.order.payment.status === 'awaiting_gateway' && g.j.order.status === 'pending_payment', 'online payment is NOT marked paid by the client');
    const so = o.j.order.sellerOrders[0]; ok((await call(`/seller/orders/${o.j.order.id}/${so.id}`, { method: 'PUT', body: { status: 'confirmed' } }, seller)).s === 404, 'seller of another shop cannot touch this order');
    const sp = (await call('/products/sandals-tan')).j.product, sdz = Object.keys(sp.stock).find(k => sp.stock[k] > 0);
    const o2 = await call('/orders', { body: { items: [{ productId: 'sandals-tan', size: sdz, qty: 1 }], address: addr, payment: 'cod' } }, cust); const so2 = o2.j.order.sellerOrders[0];
    ok((await call(`/seller/orders/${o2.j.order.id}/${so2.id}`, { method: 'PUT', body: { status: 'packed' } }, seller)).s === 409, 'seller cannot skip fulfilment steps');
    ok((await call(`/seller/orders/${o2.j.order.id}/${so2.id}`, { method: 'PUT', body: { status: 'confirmed' } }, seller)).s === 200, 'owning seller can confirm their own seller-order');
    const c = await call(`/orders/${o.j.order.id}/cancel`, { body: {} }, cust); ok(c.s === 200 && (await call('/products/tee-white')).j.product.stock.M === stock0 - 1, 'cancel restores stock (the unpaid bKash order still holds 1)');
    await call(`/orders/${g.j.order.id}/cancel`, { body: {} }, cust); ok((await call('/products/tee-white')).j.product.stock.M === stock0, 'cancelling the second order restores the rest');
    const bundle = (await call('/cart/quote', { body: { items: looks.looks[1].pieces.map(p => ({ productId: p.id, size: Object.keys(p.stock).find(k => p.stock[k] > 0), qty: 1, bundle: 1 })), area: 'Dhanmondi', city: 'Dhaka' } })).j; ok(bundle.lines.every(l => l.bundled), 'look bundle discount applies when all pieces are in the bag');
    ok((await call('/payments/webhook/bkash', { body: { orderId: 'x' } })).s === 501, 'webhook refuses without configured secret');
  } catch (e) { fail++; console.log('FAIL exception ' + e.message); }
  console.log(`\n${pass} passed, ${fail} failed`); srv.kill(); fs.rmSync(dir, { recursive: true, force: true }); process.exit(fail ? 1 : 0);
})();
