'use strict';
const express = require('express'), crypto = require('crypto'), fs = require('fs'), path = require('path');
const Sizing = require('./public/js/sizing.js');
const { build, CAT, colorGroup } = require('./seed.js');

// ---------- env (.env parsed without extra dependencies) ----------
try { fs.readFileSync(path.join(__dirname, '.env'), 'utf8').split(/\r?\n/).forEach(l => { const m = l.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/); if (m && !(m[1] in process.env)) process.env[m[1]] = m[2].replace(/^["']|["']$/g, ''); }); } catch (_) {}
const PORT = process.env.PORT || 3000, KEY = process.env.OPENAI_API_KEY || '', MODEL = process.env.OPENAI_MODEL || 'gpt-4o-mini', HOOK = process.env.PAYMENT_WEBHOOK_SECRET || '';
const DATA = process.env.DATA_DIR || path.join(__dirname, 'data'), UP = path.join(__dirname, 'uploads');
fs.mkdirSync(DATA, { recursive: true }); fs.mkdirSync(UP, { recursive: true });

// ---------- file-backed store (swap for Postgres/Supabase using docs/schema.sql) ----------
const hash = pw => { const s = crypto.randomBytes(16).toString('hex'); return s + ':' + crypto.scryptSync(pw, s, 32).toString('hex'); };
const verify = (pw, h) => { const [s, k] = h.split(':'); return crypto.timingSafeEqual(Buffer.from(k, 'hex'), crypto.scryptSync(pw, s, 32)); };
const DBF = path.join(DATA, 'db.json'); let db;
const save = () => { fs.writeFileSync(DBF + '.tmp', JSON.stringify(db)); fs.renameSync(DBF + '.tmp', DBF); };
if (fs.existsSync(DBF)) db = JSON.parse(fs.readFileSync(DBF, 'utf8')); else { db = build(hash); save(); }
const audit = (u, action, detail) => { db.audit.unshift({ t: Date.now(), by: u ? u.email || u.id : 'system', action, detail }); db.audit.length = Math.min(db.audit.length, 500); };

// ---------- helpers ----------
const shopOf = id => db.shops.find(s => s.id === id);
const fin = p => Math.round(p.price * (1 - p.disc / 100));
const live = p => p.status === 'approved' && shopOf(p.shopId) && shopOf(p.shopId).status === 'approved';
const inStk = (p, size) => size ? (p.stock[size] || 0) > 0 : Object.values(p.stock).some(v => v > 0);
const view = p => { const s = shopOf(p.shopId); return { ...p, finalPrice: fin(p), inStock: inStk(p), shop: { id: s.id, name: s.name, area: s.area, kind: s.kind } }; };
const S = (v, n) => String(v == null ? '' : v).trim().slice(0, n);
const N = (v, a, b) => { v = Number(v); return Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : NaN; };
const fee = city => (city === 'Dhaka' ? db.config.fees.Dhaka : db.config.fees.Outside);
const near = (a, b) => a === b || db.config.nearby.some(g => g.includes(a) && g.includes(b));
const sameDay = (area, city, shopIds) => city === 'Dhaka' && !!area && shopIds.every(id => near(area, shopOf(id).area));
const SYN = { jama: 'shirt', tshirt: 'tee', 't-shirt': 'tee', joota: 'sneakers', juta: 'sneakers', shoes: 'sneakers', shoe: 'sneakers', pant: 'trouser', pants: 'trouser', trousers: 'trouser', sandal: 'sandals', ghori: 'watch', watches: 'watch', bags: 'bag', kalo: 'black', shada: 'white', lal: 'maroon', nil: 'blue', sobuj: 'green', salwar: 'kameez', hoodies: 'hoodie', shirts: 'shirt', tees: 'tee', jean: 'jeans', outfit: '', suggest: '' };
const OCC = { university: 'campus', uni: 'campus', work: 'office', wedding: 'festive', date: 'evening', eid: 'eid', party: 'party', formal: 'formal', casual: 'casual', campus: 'campus', evening: 'evening', street: 'street', office: 'office' };

function search(q) {
  let list = db.products.filter(live);
  const toks = S(q.q, 80).toLowerCase().split(/[^a-z0-9\-]+/).filter(Boolean).map(t => (t in SYN ? SYN[t] : t)).filter(Boolean);
  if (toks.length) list = list.filter(p => { const hay = [p.name, p.colorName, p.colorGroup, p.type, p.category, p.gender === 'm' ? 'men' : p.gender === 'f' ? 'women' : 'unisex', shopOf(p.shopId).name, ...p.tags].join(' ').toLowerCase(); return toks.every(t => hay.includes(t.replace(/s$/, ''))); });
  if (q.category) list = list.filter(p => p.category === q.category || p.type === q.category);
  if (q.gender) list = list.filter(p => p.gender === q.gender || p.gender === 'u');
  if (q.min) list = list.filter(p => fin(p) >= +q.min); if (q.max) list = list.filter(p => fin(p) <= +q.max);
  if (q.size) list = list.filter(p => (p.stock[q.size] || 0) > 0);
  if (q.color) list = list.filter(p => p.colorGroup === q.color);
  if (q.shop) list = list.filter(p => p.shopId === +q.shop);
  if (q.area) list = list.filter(p => shopOf(p.shopId).area === q.area);
  if (q.rating) list = list.filter(p => p.rating >= +q.rating);
  if (q.discount) list = list.filter(p => p.disc > 0);
  if (q.stock === '1') list = list.filter(p => inStk(p));
  if (q.tag) list = list.filter(p => p.tags.includes(q.tag));
  const sorts = { new: (a, b) => b.createdAt - a.createdAt, 'price-asc': (a, b) => fin(a) - fin(b), 'price-desc': (a, b) => fin(b) - fin(a), rating: (a, b) => b.rating - a.rating, popular: (a, b) => b.reviewCount - a.reviewCount, relevance: (a, b) => b.rating * 10 + b.disc - (a.rating * 10 + a.disc) };
  return list.sort(sorts[q.sort] || sorts.relevance);
}

function resolve(items) {
  const lines = [], errors = [];
  (Array.isArray(items) ? items : []).slice(0, 40).forEach(it => {
    const p = db.products.find(x => x.id === it.productId), size = S(it.size, 12), qty = N(it.qty, 1, 10);
    if (!p || !live(p)) return errors.push(`${S(it.productId, 40)} is no longer available`);
    if (!(size in p.stock)) return errors.push(`Choose a size for ${p.name}`);
    if (!(qty >= 1)) return errors.push(`Invalid quantity for ${p.name}`);
    if (p.stock[size] < qty) return errors.push(`${p.name} (${size}): only ${p.stock[size]} left`);
    lines.push({ p, size, qty: Math.floor(qty), unit: fin(p), bundle: Number.isInteger(it.bundle) ? it.bundle : undefined });
  });
  // "Complete the look": the bundle discount only applies while ALL pieces of that look are in the bag
  const byB = {}; lines.forEach(l => { if (l.bundle !== undefined) (byB[l.bundle] = byB[l.bundle] || []).push(l); });
  Object.entries(byB).forEach(([bi, ls]) => { const look = db.looks[+bi]; if (look && look.pieces.every(id => ls.some(l => l.p.id === id))) ls.forEach(l => { l.unit = Math.round(fin(l.p) * (1 - db.config.lookDiscount / 100)); l.bundled = true; }); });
  return { lines, errors };
}
function quote(items, area, city) {
  const { lines, errors } = resolve(items);
  const subtotal = lines.reduce((a, l) => a + l.unit * l.qty, 0), shops = [...new Set(lines.map(l => l.p.shopId))];
  const f = lines.length ? fee(city || 'Dhaka') : 0;
  return { lines: lines.map(l => ({ productId: l.p.id, name: l.p.name, size: l.size, qty: l.qty, unit: l.unit, bundle: l.bundle, bundled: !!l.bundled, shopId: l.p.shopId, shop: shopOf(l.p.shopId).name })), errors, subtotal, delivery: f, total: subtotal + f, shops: shops.length, sameDay: lines.length > 0 && sameDay(area, city || 'Dhaka', shops) };
}

// ---------- colour / style helpers ----------
const rgb = h => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
const cdist = (a, b) => { const x = rgb(a), y = rgb(b), rm = (x[0] + y[0]) / 2; return Math.sqrt((2 + rm / 256) * (x[0] - y[0]) ** 2 + 4 * (x[1] - y[1]) ** 2 + (2 + (255 - rm) / 256) * (x[2] - y[2]) ** 2) / 765; };
const hue = h => { const [r, g, b] = rgb(h).map(v => v / 255), mx = Math.max(r, g, b), d = mx - Math.min(r, g, b); if (!d) return -1; const x = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; return (x * 60 + 360) % 360; };
const NEUTRAL = ['black', 'white', 'grey', 'beige'];
function harmony(hex, pal) { const g = pal.map(p => hue(p)).filter(v => v >= 0); const h = hue(hex); if (!g.length || h < 0) return 0.6; const dd = Math.min(...g.map(x => { const d = Math.abs(x - h); return Math.min(d, 360 - d); })); return dd < 40 || (dd > 150 && dd < 210) ? 1 : 0.4; }

function pscore(p, f, pal) { let s = p.rating * 10 + p.disc * 0.4; if (f.occasion && p.tags.includes(f.occasion)) s += 18; if (f.style && p.tags.includes(f.style)) s += 10; if (f.color && p.colorGroup === f.color) s += 10; if (pal && pal.length) s += harmony(p.hex, pal) * 8; return s; }
function budgetPlan(f) {
  f.occasion = OCC[String(f.occasion || '').toLowerCase()] || f.occasion || ''; f.style = String(f.style || '').toLowerCase();
  const city = f.city || 'Dhaka', F = fee(city), max = +f.max || 1e9, min = +f.min || 0, pal = Array.isArray(f.palette) ? f.palette.filter(h => /^#[0-9a-f]{6}$/i.test(h)) : [];
  let pool = db.products.filter(p => live(p) && inStk(p, f.size) && (!f.gender || f.gender === 'any' || p.gender === 'u' || p.gender === f.gender));
  if (f.category && f.category !== 'outfit') {
    const items = pool.filter(p => (p.category === f.category || p.type === f.category) && fin(p) + F <= max && fin(p) + F >= min).sort((a, b) => pscore(b, f, pal) - pscore(a, f, pal)).slice(0, 12);
    return { kind: 'items', items: items.map(p => ({ ...view(p), totalWithDelivery: fin(p) + F })), delivery: F };
  }
  const top = pool.filter(p => p.category === 'tops' || p.category === 'traditional'), bot = pool.filter(p => p.category === 'bottoms'), sho = pool.filter(p => p.category === 'footwear');
  const pick = a => a.sort((x, y) => pscore(y, f, pal) - pscore(x, f, pal)).slice(0, 8);
  const combos = [];
  pick(top).forEach(t => pick(bot).forEach(b => {
    const trad = t.category === 'traditional'; if (trad !== b.tags.includes('traditional')) return;
    pick(sho).forEach(s => {
      const g = new Set([t, b, s].map(x => x.gender).filter(x => x !== 'u')); if (g.size > 1) return;
      const sub = fin(t) + fin(b) + fin(s), total = sub + F; if (total > max || total < min) return;
      combos.push({ pieces: [t, b, s], sub, total, score: pscore(t, f, pal) + pscore(b, f, pal) + pscore(s, f, pal) + (max < 1e9 ? (total / max) * 12 : 0) });
    });
  }));
  combos.sort((a, b) => b.score - a.score);
  const seen = new Set(), out = [];
  for (const c of combos) { if (seen.has(c.pieces[0].id) || out.length >= 3) continue; seen.add(c.pieces[0].id); out.push(c); }
  return { kind: 'outfits', delivery: F, outfits: out.map(c => ({ pieces: c.pieces.map(view), subtotal: c.sub, delivery: F, total: c.total, saved: c.pieces.reduce((a, p) => a + (p.price - fin(p)), 0) })) };
}

// ---------- LLM (optional) ----------
async function llm(messages, json) {
  if (!KEY) return null;
  try {
    const r = await fetch('https://api.openai.com/v1/chat/completions', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + KEY }, body: JSON.stringify({ model: MODEL, messages, max_tokens: 500, ...(json ? { response_format: { type: 'json_object' } } : {}) }) });
    if (!r.ok) return null; const j = await r.json(); return j.choices?.[0]?.message?.content || null;
  } catch (_) { return null; }
}
const logAI = (kind, mode) => { db.aiLog.unshift({ t: Date.now(), kind, mode }); db.aiLog.length = Math.min(db.aiLog.length, 300); };

// ---------- app ----------
const app = express();
app.set('trust proxy', Number(process.env.TRUST_PROXY) || 0); // number of reverse-proxy hops in front of the app (0 = none, e.g. local) app.disable('x-powered-by');
app.use(express.json({ limit: '6mb', verify: (req, res, buf) => { req.raw = buf; } }));
app.use((req, res, next) => { res.set({ 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'same-origin', 'Content-Security-Policy': "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; frame-ancestors 'none'" }); next(); });
const buckets = new Map();
const limit = (name, max, ms) => (req, res, next) => { const k = name + req.ip, now = Date.now(); let b = buckets.get(k); if (!b || b.r < now) b = { n: 0, r: now + ms }; b.n++; buckets.set(k, b); if (b.n > max) return res.status(429).json({ error: 'Too many requests. Please slow down.' }); next(); };
app.use((req, res, next) => { const t = (req.headers.authorization || '').replace('Bearer ', ''); const s = db.sessions[t]; if (s && s.exp > Date.now()) { req.user = db.users.find(u => u.id === s.uid); req.token = t; } next(); });
const need = (...roles) => (req, res, next) => !req.user ? res.status(401).json({ error: 'Please log in.' }) : roles.length && !roles.includes(req.user.role) ? res.status(403).json({ error: 'Not allowed.' }) : next();
const mine = u => db.shops.find(s => s.ownerId === u.id);
const pub = u => ({ id: u.id, role: u.role, name: u.name, email: u.email, phone: u.phone, measurements: u.measurements, addresses: u.addresses, wishlist: u.wishlist, demo: !!u.demo });

app.get('/api/config', (req, res) => res.json({ fees: db.config.fees, lookDiscount: db.config.lookDiscount, ai: { mode: KEY ? 'openai' : 'local', model: KEY ? MODEL : null }, gateways: { configured: !!HOOK, list: ['bKash', 'Nagad', 'Rocket', 'SSLCommerz', 'ShurjoPay'] }, couriers: { live: false, list: ['Pathao', 'REDX', 'Steadfast'] }, areas: ['Dhanmondi', 'Mohammadpur', 'Mirpur', 'Gulshan', 'Banani', 'Uttara', 'Old Dhaka', 'Motijheel'] }));

// auth
app.post('/api/auth/register', limit('auth', 20, 600000), (req, res) => {
  const b = req.body || {}, email = S(b.email, 80).toLowerCase(), pw = String(b.password || '');
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return res.status(400).json({ error: 'Enter a valid email.' });
  if (pw.length < 8) return res.status(400).json({ error: 'Password must be at least 8 characters.' });
  if (db.users.some(u => u.email === email)) return res.status(409).json({ error: 'That email is already registered.' });
  const u = { id: 'u_' + crypto.randomBytes(6).toString('hex'), role: 'customer', name: S(b.name, 60) || 'Customer', email, phone: S(b.phone, 20), pass: hash(pw), measurements: {}, addresses: [], wishlist: [] };
  db.users.push(u); const t = crypto.randomBytes(24).toString('hex'); db.sessions[t] = { uid: u.id, exp: Date.now() + 30 * 864e5 }; save(); res.json({ token: t, user: pub(u) });
});
app.post('/api/auth/login', limit('auth', 30, 600000), (req, res) => {
  const b = req.body || {}, id = S(b.email, 80).toLowerCase(), u = db.users.find(x => x.email === id || (x.phone && x.phone === id));
  if (!u || !verify(String(b.password || ''), u.pass)) return res.status(401).json({ error: 'Wrong email/phone or password.' });
  const t = crypto.randomBytes(24).toString('hex'); db.sessions[t] = { uid: u.id, exp: Date.now() + 30 * 864e5 }; save(); res.json({ token: t, user: pub(u) });
});
app.post('/api/auth/logout', (req, res) => { if (req.token) { delete db.sessions[req.token]; save(); } res.json({ ok: true }); });
app.get('/api/me', need(), (req, res) => res.json({ user: pub(req.user), shop: mine(req.user) || null }));
app.put('/api/me', need(), (req, res) => {
  const b = req.body || {}, u = req.user;
  if (b.name !== undefined) u.name = S(b.name, 60) || u.name; if (b.phone !== undefined) u.phone = S(b.phone, 20);
  if (b.measurements) { const m = {}; [['height', 100, 230], ['weight', 20, 250], ['chest', 60, 160], ['waist', 50, 150], ['hips', 60, 170], ['shoulder', 30, 70], ['inseam', 50, 110], ['shoeEU', 30, 50]].forEach(([k, a, z]) => { const v = N(b.measurements[k], a, z); if (!isNaN(v) && b.measurements[k] !== '') m[k] = v; }); m.fit = ['slim', 'regular', 'oversized'].includes(b.measurements.fit) ? b.measurements.fit : 'regular'; u.measurements = m; }
  if (Array.isArray(b.addresses)) u.addresses = b.addresses.slice(0, 5).map(a => ({ name: S(a.name, 60), phone: S(a.phone, 20), line: S(a.line, 160), area: S(a.area, 40), city: a.city === 'Dhaka' ? 'Dhaka' : 'Outside' }));
  save(); res.json({ user: pub(u) });
});
app.delete('/api/me', need('customer'), (req, res) => { const u = req.user; audit(u, 'account.delete', u.id); Object.assign(u, { name: 'Deleted user', email: 'deleted+' + u.id + '@invalid', phone: '', measurements: {}, addresses: [], wishlist: [], pass: hash(crypto.randomBytes(8).toString('hex')) }); Object.keys(db.sessions).forEach(t => db.sessions[t].uid === u.id && delete db.sessions[t]); save(); res.json({ ok: true }); });

// catalogue
app.get('/api/products', (req, res) => {
  const all = search(req.query), page = Math.max(1, +req.query.page || 1), lim = Math.min(48, +req.query.limit || 24);
  res.json({ total: all.length, page, items: all.slice((page - 1) * lim, page * lim).map(view) });
});
app.get('/api/suggest', (req, res) => { const l = search({ q: req.query.q }).slice(0, 6); res.json(l.map(p => ({ id: p.id, name: p.name, price: fin(p), hex: p.hex, type: p.type }))); });
app.get('/api/products/:id', (req, res) => {
  const p = db.products.find(x => x.id === req.params.id); if (!p || !live(p)) return res.status(404).json({ error: 'Product not found.' });
  const sim = db.products.filter(x => live(x) && x.id !== p.id && x.category === p.category).sort((a, b) => cdist(a.hex, p.hex) - cdist(b.hex, p.hex)).slice(0, 4);
  const more = db.products.filter(x => live(x) && x.id !== p.id && x.shopId === p.shopId).slice(0, 4);
  res.json({ product: view(p), similar: sim.map(view), related: more.map(view), reviews: db.reviews.filter(r => r.productId === p.id).slice(0, 20).map(r => ({ name: r.name, rating: r.rating, text: r.text, t: r.t })) });
});
app.get('/api/shops', (req, res) => res.json(db.shops.filter(s => s.status === 'approved').map(s => ({ id: s.id, name: s.name, area: s.area, kind: s.kind, about: s.about, count: db.products.filter(p => p.shopId === s.id && live(p)).length, demo: !!s.demo }))));
app.get('/api/looks', (req, res) => res.json({ discount: db.config.lookDiscount, looks: db.looks.map(l => ({ ...l, pieces: l.pieces.map(id => db.products.find(p => p.id === id)).filter(p => p && live(p)).map(view) })) }));
app.post('/api/cart/quote', (req, res) => { const b = req.body || {}; res.json(quote(b.items, S(b.area, 40), b.city === 'Outside' ? 'Outside' : 'Dhaka')); });

// wishlist & reviews
app.get('/api/wishlist', need(), (req, res) => res.json(req.user.wishlist.map(id => db.products.find(p => p.id === id)).filter(p => p && live(p)).map(view)));
app.post('/api/wishlist/:id', need(), (req, res) => { const w = req.user.wishlist, i = w.indexOf(req.params.id); if (i >= 0) w.splice(i, 1); else if (db.products.some(p => p.id === req.params.id)) w.push(req.params.id); save(); res.json({ wishlist: w }); });
app.post('/api/reviews', need('customer'), (req, res) => {
  const b = req.body || {}, rating = N(b.rating, 1, 5);
  const bought = db.orders.some(o => o.userId === req.user.id && o.sellerOrders.some(so => so.status === 'delivered' && so.items.some(i => i.productId === b.productId)));
  if (!bought) return res.status(403).json({ error: 'Only customers who received this product can review it.' });
  if (isNaN(rating)) return res.status(400).json({ error: 'Pick a rating.' });
  db.reviews.unshift({ productId: S(b.productId, 40), userId: req.user.id, name: req.user.name.split(' ')[0], rating: Math.round(rating), text: S(b.text, 500), t: Date.now() }); save(); res.json({ ok: true });
});

// orders
const parentStatus = o => { if (o.cancelled) return 'cancelled'; if (o.payment.status !== 'paid' && o.payment.method !== 'cod') return 'pending_payment'; const st = o.sellerOrders.map(s => s.status); if (st.every(s => s === 'delivered')) return 'delivered'; if (st.every(s => ['shipped', 'delivered'].includes(s))) return 'shipped'; if (st.some(s => ['shipped', 'delivered'].includes(s))) return 'partially_shipped'; if (st.some(s => ['confirmed', 'packed'].includes(s))) return 'processing'; return 'placed'; };
app.post('/api/orders', need('customer', 'seller', 'admin'), limit('order', 20, 600000), (req, res) => {
  const b = req.body || {}, a = b.address || {}, city = a.city === 'Dhaka' ? 'Dhaka' : 'Outside';
  const addr = { name: S(a.name, 60), phone: S(a.phone, 20), line: S(a.line, 160), area: S(a.area, 40), city };
  if (!addr.name || !/^\+?[0-9\- ]{10,15}$/.test(addr.phone) || addr.line.length < 6) return res.status(400).json({ error: 'Please complete name, phone and address.' });
  const method = ['cod', 'bkash', 'nagad', 'rocket', 'sslcommerz', 'shurjopay'].includes(b.payment) ? b.payment : 'cod';
  const { lines, errors } = resolve(b.items); if (errors.length || !lines.length) return res.status(409).json({ error: errors[0] || 'Your bag is empty.', errors });
  const F = fee(city), bySeller = {}; lines.forEach(l => (bySeller[l.p.shopId] = bySeller[l.p.shopId] || []).push(l));
  const sub = lines.reduce((x, l) => x + l.unit * l.qty, 0), shopIds = Object.keys(bySeller).map(Number), sd = sameDay(addr.area, city, shopIds);
  const hubbed = db.config.hubConsolidation && shopIds.every(id => shopIds.every(j => near(shopOf(id).area, shopOf(j).area)));
  lines.forEach(l => { l.p.stock[l.size] -= l.qty; }); // stock reservation (single process = atomic)
  const o = { id: 'VR-' + Date.now().toString(36).toUpperCase() + crypto.randomBytes(1).toString('hex').toUpperCase(), userId: req.user.id, t: Date.now(), address: addr, subtotal: sub, delivery: F, total: sub + F, sameDay: sd, cancelled: false,
    payment: { method, status: method === 'cod' ? 'cod_pending' : 'awaiting_gateway', txn: null },
    sellerOrders: shopIds.map((sid, i) => { const ls = bySeller[sid], ssub = ls.reduce((x, l) => x + l.unit * l.qty, 0), share = Math.round(F * ssub / sub), com = Math.round(ssub * (shopOf(sid).commission || db.config.commission) / 100);
      return { id: 'VR-S' + (i + 1), shopId: sid, shop: shopOf(sid).name, status: 'placed', subtotal: ssub, deliveryShare: share, commission: com, earnings: ssub - com, items: ls.map(l => ({ productId: l.p.id, name: l.p.name, size: l.size, qty: l.qty, unit: l.unit })),
        shipment: { mode: hubbed && shopIds.length > 1 ? 'hub-consolidated' : shopIds.length > 1 ? 'separate-subsidised' : 'single', courier: null, trackingId: null, status: 'not_booked' } }; }) };
  o.status = parentStatus(o); db.orders.unshift(o); audit(req.user, 'order.create', o.id); save(); res.json({ order: o });
});
const canSee = (u, o) => u.role === 'admin' || o.userId === u.id;
app.get('/api/orders', need(), (req, res) => res.json(db.orders.filter(o => o.userId === req.user.id).map(o => ({ ...o, status: parentStatus(o) }))));
app.get('/api/orders/:id', need(), (req, res) => { const o = db.orders.find(x => x.id === req.params.id); if (!o || !canSee(req.user, o)) return res.status(404).json({ error: 'Order not found.' }); res.json({ order: { ...o, status: parentStatus(o) } }); });
app.post('/api/orders/:id/cancel', need(), (req, res) => {
  const o = db.orders.find(x => x.id === req.params.id); if (!o || !canSee(req.user, o)) return res.status(404).json({ error: 'Order not found.' });
  if (o.cancelled || !o.sellerOrders.every(s => ['placed', 'confirmed'].includes(s.status))) return res.status(409).json({ error: 'This order can no longer be cancelled.' });
  o.sellerOrders.forEach(s => { s.status = 'cancelled'; s.items.forEach(i => { const p = db.products.find(x => x.id === i.productId); if (p) p.stock[i.size] = (p.stock[i.size] || 0) + i.qty; }); });
  o.cancelled = true; if (o.payment.status === 'paid') { o.payment.status = 'refund_pending'; o.refund = { amount: o.total, status: 'pending', t: Date.now() }; }
  audit(req.user, 'order.cancel', o.id); save(); res.json({ order: { ...o, status: 'cancelled' } });
});
// payment webhook (HMAC verified, idempotent). Needs PAYMENT_WEBHOOK_SECRET; gateway-specific adapters still to be added.
app.post('/api/payments/webhook/:provider', (req, res) => {
  if (!HOOK) return res.status(501).json({ error: 'Payment gateway is not configured.' });
  const sig = Buffer.from(String(req.headers['x-signature'] || ''), 'hex'), exp = crypto.createHmac('sha256', HOOK).update(req.raw || '').digest();
  if (sig.length !== exp.length || !crypto.timingSafeEqual(sig, exp)) return res.status(401).json({ error: 'Bad signature.' });
  const b = req.body || {}, o = db.orders.find(x => x.id === b.orderId); if (!o) return res.status(404).json({ error: 'Unknown order.' });
  if (o.payment.method === 'cod') return res.status(409).json({ error: 'Cash on Delivery order.' });
  if (o.cancelled) return res.status(409).json({ error: 'Order is cancelled.' });
  if (o.payment.status === 'paid' || (b.txn && o.payment.txn === b.txn)) return res.json({ ok: true, duplicate: true });
  if (b.status === 'success' && Number(b.amount) === o.total) { o.payment.status = 'paid'; o.payment.txn = S(b.txn, 60); audit(null, 'payment.verified', o.id + ' ' + b.txn); }
  else if (b.status === 'success') { o.payment.status = 'amount_mismatch'; audit(null, 'payment.amount_mismatch', o.id + ' ' + b.amount); }
  else { o.payment.status = 'failed'; audit(null, 'payment.failed', o.id); }
  save(); res.json({ ok: true });
});

// seller
app.post('/api/seller/register', need('customer'), (req, res) => {
  const b = req.body || {}; if (mine(req.user)) return res.status(409).json({ error: 'You already have a store.' });
  if (S(b.name, 60).length < 3 || !S(b.area, 40)) return res.status(400).json({ error: 'Store name and area are required.' });
  const s = { id: Math.max(...db.shops.map(x => x.id)) + 1, name: S(b.name, 60), area: S(b.area, 40), kind: ['physical', 'online brand', 'independent'].includes(b.kind) ? b.kind : 'independent', shift: 0, status: 'pending', ownerId: req.user.id, commission: db.config.commission, about: S(b.about, 300), verification: { nid: S(b.nid, 30), trade: S(b.trade, 30), bank: S(b.bank, 60) } };
  db.shops.push(s); req.user.role = 'seller'; audit(req.user, 'seller.register', s.name); save(); res.json({ shop: s });
});
app.get('/api/seller/dashboard', need('seller'), (req, res) => {
  const s = mine(req.user); if (!s) return res.status(404).json({ error: 'No store.' });
  const sos = db.orders.flatMap(o => o.sellerOrders.filter(x => x.shopId === s.id && x.status !== 'cancelled').map(x => ({ ...x, orderId: o.id, t: o.t, address: o.address, payment: o.payment.status })));
  res.json({ shop: s, products: db.products.filter(p => p.shopId === s.id).map(view), orders: sos, stats: { orders: sos.length, sales: sos.reduce((a, x) => a + x.subtotal, 0), earnings: sos.reduce((a, x) => a + x.earnings, 0), commission: sos.reduce((a, x) => a + x.commission, 0) } });
});
const parseChart = (txt, key) => String(txt || '').split(/\r?\n/).map(l => l.trim().match(/^(\S+)\s+(\d+(?:\.\d+)?)\s*-\s*(\d+(?:\.\d+)?)$/)).filter(Boolean).slice(0, 12).map(m => ({ size: m[1], [key]: [+m[2], +m[3]] }));
app.post('/api/seller/products', need('seller'), (req, res) => {
  const s = mine(req.user), b = req.body || {}; if (!s || s.status !== 'approved') return res.status(403).json({ error: 'Your store is awaiting admin approval.' });
  const type = b.type, price = N(b.price, 50, 200000), name = S(b.name, 80); if (!CAT[type] || isNaN(price) || name.length < 3 || !/^#[0-9a-f]{6}$/i.test(b.hex || '')) return res.status(400).json({ error: 'Check name, type, price and colour.' });
  const stock = {}; Object.entries(b.stock || {}).slice(0, 16).forEach(([k, v]) => { const n = N(v, 0, 9999); if (!isNaN(n) && S(k, 8)) stock[S(k, 8)] = Math.floor(n); }); if (!Object.keys(stock).length) return res.status(400).json({ error: 'Add at least one size with stock.' });
  const category = CAT[type], p = { id: 'p-' + crypto.randomBytes(4).toString('hex'), shopId: s.id, type, category, name, price: Math.round(price), disc: N(b.disc, 0, 90) || 0, hex: b.hex, colorName: S(b.colorName, 20) || 'Colour', colorGroup: 'grey', gender: ['m', 'f', 'u'].includes(b.gender) ? b.gender : 'u', rating: 0, reviewCount: 0, tags: S(b.tags, 80).toLowerCase().split(/[\s,]+/).filter(Boolean).slice(0, 8), sizeChart: parseChart(b.chart, category === 'bottoms' ? 'waist' : 'chest'), stock, image: /^\/uploads\/[a-f0-9]+\.(png|jpg|webp)$/.test(b.image || '') ? b.image : null, status: 'pending', createdAt: Date.now(), desc: S(b.desc, 500) };
  p.colorGroup = colorGroup(p.hex); db.products.push(p); audit(req.user, 'product.create', p.id); save(); res.json({ product: view(p) });
});
app.put('/api/seller/products/:id/stock', need('seller'), (req, res) => {
  const s = mine(req.user), p = db.products.find(x => x.id === req.params.id && s && x.shopId === s.id); if (!p) return res.status(404).json({ error: 'Not your product.' });
  Object.entries(req.body.stock || {}).forEach(([k, v]) => { if (k in p.stock) { const n = N(v, 0, 9999); if (!isNaN(n)) p.stock[k] = Math.floor(n); } }); save(); res.json({ product: view(p) });
});
app.put('/api/seller/orders/:oid/:sid', need('seller'), (req, res) => {
  const s = mine(req.user), o = db.orders.find(x => x.id === req.params.oid), so = o && o.sellerOrders.find(x => x.id === req.params.sid && s && x.shopId === s.id); if (!so) return res.status(404).json({ error: 'Not found.' });
  const flow = ['placed', 'confirmed', 'packed', 'shipped', 'delivered'], to = req.body.status;
  if (o.cancelled || flow.indexOf(to) !== flow.indexOf(so.status) + 1) return res.status(409).json({ error: 'That is not the next step.' });
  if (so.status === 'placed' && o.payment.method !== 'cod' && o.payment.status !== 'paid') return res.status(409).json({ error: 'Payment has not been verified yet.' });
  so.status = to; if (to === 'shipped') { so.shipment.courier = S(req.body.courier, 30) || null; so.shipment.trackingId = S(req.body.trackingId, 40) || null; so.shipment.status = so.shipment.trackingId ? 'booked_by_seller' : 'awaiting_tracking'; }
  if (to === 'delivered') { so.shipment.status = 'delivered'; if (o.payment.method === 'cod' && o.sellerOrders.every(x => x.status === 'delivered')) o.payment.status = 'cod_collected'; }
  audit(req.user, 'sellerorder.' + to, o.id + '/' + so.id); save(); res.json({ ok: true });
});
app.post('/api/upload', need('seller'), limit('up', 30, 600000), (req, res) => {
  const m = String(req.body.dataUrl || '').match(/^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/=]+)$/); if (!m) return res.status(400).json({ error: 'PNG, JPG or WebP only.' });
  const buf = Buffer.from(m[2], 'base64'); if (buf.length > 3e6) return res.status(413).json({ error: 'Max 3 MB.' });
  const okMagic = (m[1] === 'png' && buf.slice(0, 4).toString('hex') === '89504e47') || (m[1] === 'jpeg' && buf.slice(0, 2).toString('hex') === 'ffd8') || (m[1] === 'webp' && buf.slice(8, 12).toString() === 'WEBP'); if (!okMagic) return res.status(400).json({ error: 'File content does not match its type.' });
  const f = crypto.randomBytes(10).toString('hex') + '.' + (m[1] === 'jpeg' ? 'jpg' : m[1]); fs.writeFileSync(path.join(UP, f), buf); res.json({ url: '/uploads/' + f });
});

// admin
app.get('/api/admin/overview', need('admin'), (req, res) => res.json({
  stats: { customers: db.users.filter(u => u.role === 'customer').length, sellers: db.shops.length, products: db.products.length, orders: db.orders.length, gmv: db.orders.filter(o => !o.cancelled).reduce((a, o) => a + o.total, 0), commission: db.orders.filter(o => !o.cancelled).reduce((a, o) => a + o.sellerOrders.reduce((x, s) => x + s.commission, 0), 0), ai: db.aiLog.length },
  shops: db.shops, pending: db.products.filter(p => p.status === 'pending').map(view), orders: db.orders.slice(0, 40).map(o => ({ ...o, status: parentStatus(o) })), audit: db.audit.slice(0, 40), aiLog: db.aiLog.slice(0, 15), config: db.config }));
app.put('/api/admin/shops/:id', need('admin'), (req, res) => { const s = db.shops.find(x => x.id === +req.params.id); if (!s || !['approved', 'suspended', 'pending'].includes(req.body.status)) return res.status(400).json({ error: 'Invalid.' }); s.status = req.body.status; audit(req.user, 'shop.' + s.status, s.name); save(); res.json({ ok: true }); });
app.put('/api/admin/products/:id', need('admin'), (req, res) => { const p = db.products.find(x => x.id === req.params.id); if (!p || !['approved', 'hidden', 'pending'].includes(req.body.status)) return res.status(400).json({ error: 'Invalid.' }); p.status = req.body.status; audit(req.user, 'product.' + p.status, p.id); save(); res.json({ ok: true }); });
app.put('/api/admin/orders/:id/payment', need('admin'), (req, res) => { const o = db.orders.find(x => x.id === req.params.id); if (!o) return res.status(404).json({ error: 'Not found.' }); o.payment.status = 'paid'; o.payment.txn = 'manual-' + Date.now(); audit(req.user, 'payment.manual_verify', o.id); save(); res.json({ ok: true }); });
app.put('/api/admin/config', need('admin'), (req, res) => { const b = req.body || {}, f = N(b.dhaka, 0, 1000), o = N(b.outside, 0, 1000), c = N(b.commission, 0, 50), d = N(b.lookDiscount, 0, 40); if (![f, o, c, d].some(isNaN)) { db.config.fees = { Dhaka: f, Outside: o }; db.config.commission = c; db.config.lookDiscount = d; db.shops.forEach(s => (s.commission = c)); audit(req.user, 'config.update', JSON.stringify({ f, o, c, d })); save(); } res.json({ config: db.config }); });

// ---------- AI ----------
const ai = limit('ai', 40, 60000);
app.get('/api/ai/status', (req, res) => res.json({ mode: KEY ? 'openai' : 'local' }));
app.post('/api/ai/size', ai, (req, res) => {
  const ids = (req.body.productIds || []).slice(0, 40), prof = req.user ? req.user.measurements : req.body.measurements || {};
  logAI('size', 'rules'); res.json(Object.fromEntries(ids.map(id => { const p = db.products.find(x => x.id === id); return [id, p ? Sizing.recommend(p, prof) : null]; })));
});
app.post('/api/ai/budget', ai, (req, res) => { logAI('budget', 'rules'); res.json(budgetPlan(req.body || {})); });
app.post('/api/ai/style', ai, async (req, res) => {
  const b = req.body || {}, plan = budgetPlan({ ...b, category: 'outfit' }); let note = null, mode = 'rules';
  if (KEY && plan.outfits.length) { note = await llm([{ role: 'system', content: 'You are a concise fashion stylist for a Bangladeshi marketplace. Never invent products or prices. Max 60 words.' }, { role: 'user', content: `Occasion: ${b.occasion}. Style: ${b.style}. Palette from customer photo: ${(b.palette || []).join(',') || 'n/a'}. Outfit: ${plan.outfits[0].pieces.map(p => p.name + ' (' + p.colorName + ')').join(', ')}. Write 2 sentences on why it works and one colour tip.` }]); if (note) mode = 'openai'; }
  logAI('style', mode); res.json({ ...plan, note: note || (plan.outfits[0] ? `Built from live VARRIOS stock: balanced colours, fits your budget, and every size shown is in stock. ${b.palette && b.palette.length ? 'Pieces were ranked to flatter the colours detected in your photo.' : ''}` : null), mode });
});
app.post('/api/ai/visual', ai, async (req, res) => {
  const b = req.body || {}; let pal = (Array.isArray(b.palette) ? b.palette : []).filter(h => /^#[0-9a-f]{6}$/i.test(h)).slice(0, 4), type = CAT[b.type] || b.type === 'any' ? b.type : null, mode = 'colour-match';
  if (KEY && b.consent && /^data:image\/(png|jpeg|webp);base64,/.test(b.image || '') && b.image.length < 5e6) {
    const t = await llm([{ role: 'user', content: [{ type: 'text', text: 'Return JSON {"type": one of tee|shirt|hoodie|panjabi|kameez|jeans|trouser|sneakers|sandals|bag|watch or null, "colors": up to 3 dominant garment colours as #rrggbb}. Describe only the clothing item.' }, { type: 'image_url', image_url: { url: b.image } }] }], true);
    try { const j = JSON.parse(t); if (j.type && CAT[j.type]) type = j.type; if (Array.isArray(j.colors) && j.colors.length) pal = j.colors.filter(h => /^#[0-9a-f]{6}$/i.test(h)); mode = 'openai-vision'; } catch (_) {}
  }
  if (!pal.length) return res.status(400).json({ error: 'Could not read colours from that image.' });
  let list = db.products.filter(p => live(p) && inStk(p));
  if (b.maxPrice) list = list.filter(p => fin(p) <= +b.maxPrice);
  const scored = list.map(p => { const c = 1 - Math.min(...pal.map(h => cdist(h, p.hex))); const t = type && type !== 'any' ? (p.type === type ? 1 : p.category === CAT[type] ? 0.45 : 0) : 0.6; return { p, sim: Math.round((0.62 * c + 0.38 * t) * 100) }; }).sort((a, b) => b.sim - a.sim).slice(0, 18);
  const min = Math.min(...scored.map(x => fin(x.p)));
  logAI('visual', mode); res.json({ mode, palette: pal, type, items: scored.map(x => ({ ...view(x.p), similarity: x.sim, bestDeal: fin(x.p) === min })) });
});
app.post('/api/ai/chat', ai, async (req, res) => {
  const msg = S(req.body.message, 300), t = msg.toLowerCase(), bn = /[\u0980-\u09FF]/.test(msg) || /\b(amar|koro|kothay|ekta|hobe|lagbe|bhalo|dao|dekhao|moddhe|onujayi|kemon)\b/.test(t);
  const say = (en, bnl) => (bn ? bnl : en); let out = { reply: '', products: [], outfits: [] };
  const bud = (t.match(/(\d[\d,]{2,6})/) || [])[1], budget = bud ? +bud.replace(/,/g, '') : 0;
  if (/\b(order|orders|track|parcel|delivery status)\b/.test(t) && /\b(where|track|kothay|status|order|orders)\b/.test(t)) {
    if (!req.user) out.reply = say('Please log in so I can look up your orders.', 'Order dekhte hole age login korun.');
    else { const os = db.orders.filter(o => o.userId === req.user.id).slice(0, 3); out.reply = os.length ? os.map(o => `${o.id}: ${parentStatus(o).replace(/_/g, ' ')} (${o.sellerOrders.map(s => s.shop + ' - ' + s.status).join('; ')})`).join('\n') : say('You have no orders yet.', 'Apnar kono order nei.'); }
  } else if (/\b(size|sizes|measurement|onujayi|fit|fits)\b/.test(t)) {
    const m = req.user ? req.user.measurements : {}; const toks = t.split(/\W+/).map(x => SYN[x] || x); const l = search({ q: toks.find(x => CAT[x]) || '' }).slice(0, 4);
    if (!m.chest && !m.waist) out.reply = say('Save your measurements in Account > Measurements and I will match them to each shop\u2019s size chart.', 'Account > Measurements e apnar measurement save korun, ami shop-er size chart-er sathe milie dibo.');
    else { out.products = l.map(view); out.reply = say('Sizes based on each seller\u2019s own chart:\n' + l.map(p => { const r = Sizing.recommend(p, m); return `${p.name}: ${r.size || 'n/a'} (${r.confidence})`; }).join('\n'), 'Shop-er nijer size chart onujayi:\n' + l.map(p => { const r = Sizing.recommend(p, m); return `${p.name}: ${r.size || 'n/a'} (${r.confidence})`; }).join('\n')); }
  } else if (budget >= 300 && /(budget|taka|tk|under|within|moddhe|outfit|suggest|\u09f3)/.test(t)) {
    const occ = Object.keys(OCC).find(k => t.includes(k)); const plan = budgetPlan({ max: budget, occasion: occ, gender: /\b(women|woman|girl|girls|female|meye)\b/.test(t) ? 'f' : /\b(men|man|boy|boys|male|chele)\b/.test(t) ? 'm' : 'any' });
    if (plan.outfits.length) { out.outfits = plan.outfits; out.reply = say(`Here are ${plan.outfits.length} outfit(s) within \u09f3${budget.toLocaleString()} including delivery.`, `\u09f3${budget.toLocaleString()} er moddhe (delivery shoho) ${plan.outfits.length}-ta outfit:`); } else out.reply = say('I could not build a full outfit under that budget. Try a higher budget or ask for a single item.', 'Ei budget e full outfit hocche na. Budget ektu barayen ba ekta item chan.');
  } else if (/\b(sathe|match|goes with|pair)\b/.test(t)) {
    const toks = t.split(/\W+/).map(x => SYN[x] || x), type = toks.find(x => CAT[x]); const base = search({ q: type || '' })[0];
    if (base) { const want = base.category === 'bottoms' ? 'tops' : 'bottoms'; out.products = search({ category: want, sort: 'rating' }).filter(p => p.gender === base.gender || p.gender === 'u' || base.gender === 'u').slice(0, 4).map(view); out.reply = say(`Pairs well with ${base.name}:`, `${base.name}-er sathe bhalo lagbe:`); } else out.reply = say('Tell me which item to pair, e.g. "what goes with a black tee?"', 'Kon item-er sathe pair korbo bolun.');
  } else {
    const col = ['black', 'white', 'blue', 'green', 'grey', 'beige', 'brown', 'red'].find(c => t.includes(c) || t.includes(Object.keys(SYN).find(k => SYN[k] === c) || '\u0000'));
    const toks = t.split(/\W+/).map(x => SYN[x] || x).filter(x => CAT[x] || x === 'oversized'); const l = search({ q: toks.filter(x => CAT[x]).join(' '), color: col }).slice(0, 6);
    out.products = l.map(view); out.reply = l.length ? say(`I found ${l.length} item(s) in stock:`, `${l.length}-ta product pelam:`) : say('I could not find a match. Try a category like shirt, hoodie, jeans, panjabi, sneakers.', 'Kichu pelam na. shirt, hoodie, jeans, panjabi, sneakers eigulo try korun.');
  }
  db.chatLog.unshift({ t: Date.now(), u: req.user ? req.user.id : null }); db.chatLog.length = Math.min(db.chatLog.length, 200); logAI('chat', 'rules'); res.json(out);
});

app.use('/uploads', express.static(UP, { maxAge: '7d' }));
app.use(express.static(path.join(__dirname, 'public'), { maxAge: 0 }));
app.use((req, res) => (req.path.startsWith('/api/') ? res.status(404).json({ error: 'Not found' }) : res.sendFile(path.join(__dirname, 'public', 'index.html'))));
app.use((err, req, res, next) => res.status(err.status || 500).json({ error: err.status ? 'Bad request' : 'Server error' }));
// Start. Locally (no PORT set) a busy port is skipped automatically; on a host that assigns PORT it must be used as-is.
function listen(port, spare) {
  const srv = app.listen(port, () => {
    const url = `http://localhost:${port}`;
    console.log(`\nVARRIOS is running.  Open this address in your browser:  ${url}   (AI mode: ${KEY ? 'OpenAI' : 'local rules'})\nKeep this window open. Press Ctrl+C to stop.\n`);
    if (process.env.OPEN_BROWSER) { const c = process.platform === 'win32' ? `start "" "${url}"` : process.platform === 'darwin' ? `open "${url}"` : `xdg-open "${url}"`; require('child_process').exec(c, () => {}); }
  });
  srv.on('error', e => {
    if (e.code === 'EADDRINUSE' && !process.env.PORT && spare > 0) { console.log(`Port ${port} is already used by another program. Trying ${port + 1}...`); return listen(port + 1, spare - 1); }
    console.error(e.code === 'EADDRINUSE' ? `Port ${port} is already in use. Close the other program or set a different PORT.` : 'Could not start the server: ' + e.message); process.exit(1);
  });
}
listen(Number(PORT), 20);
