/* VARRIOS storefront: hash-routed SPA, no build step. */
(() => {
'use strict';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = n => '\u09f3' + Number(n || 0).toLocaleString('en-US');
const S = { user: null, token: localStorage.getItem('vt') || '', cfg: null, cart: [], wish: new Set(), next: null };
try { S.cart = JSON.parse(localStorage.getItem('vc') || '[]'); } catch (_) {}
const app = $('#app');

async function api(path, o = {}) {
  const r = await fetch('/api' + path, { method: o.method || (o.body ? 'POST' : 'GET'), headers: { 'Content-Type': 'application/json', ...(S.token ? { Authorization: 'Bearer ' + S.token } : {}) }, body: o.body ? JSON.stringify(o.body) : undefined });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.error || 'Something went wrong.'), { status: r.status });
  return j;
}
let tt; window.toast = msg => { const t = $('#bag-status'); t.textContent = msg; t.classList.add('show'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('show'), 3200); };
const pimg = p => (p.image ? `<img src="${esc(p.image)}" alt="${esc(p.name)}" loading="lazy">` : window.Art.product(p.type, p.hex, p.name));
const errBox = e => `<div class="wrap"><p class="notice notice--warn">${esc(e.message || e)}</p></div>`;
const stars = r => (r ? `\u2605 ${r.toFixed(1)}` : 'New');

// ---------- cart ----------
const saveCart = () => { localStorage.setItem('vc', JSON.stringify(S.cart)); $$('[data-cart-count]').forEach(e => (e.textContent = S.cart.reduce((a, i) => a + i.qty, 0))); };
function addToCart(p, size, qty = 1, bundle) {
  const ex = S.cart.find(i => i.productId === p.id && i.size === size && i.bundle === bundle);
  if (ex) ex.qty = Math.min(10, ex.qty + qty); else S.cart.push({ productId: p.id, size, qty, bundle, name: p.name, hex: p.hex, type: p.type, image: p.image, shop: p.shop.name, price: p.finalPrice });
  saveCart(); toast('Added to bag: ' + p.name);
}
const cartPayload = () => S.cart.map(i => ({ productId: i.productId, size: i.size, qty: i.qty, bundle: i.bundle }));
const defaultAddr = () => (S.user && S.user.addresses && S.user.addresses[0]) || {};
async function openBag() {
  const d = $('#bag-dialog'); d.innerHTML = '<div class="drawer"><p class="muted">Loading your bag...</p></div>'; if (!d.open) d.showModal(); await renderBag();
}
async function renderBag() {
  const d = $('#bag-dialog'); if (!d.open) return;
  if (!S.cart.length) { d.innerHTML = `<div class="drawer"><div class="drawer-h"><h2>Your bag</h2><button class="x" data-close aria-label="Close">&times;</button></div><p class="empty">Your bag is empty.</p><a class="btn" href="#/shop" data-close>Start shopping</a></div>`; return; }
  const a = defaultAddr(); let q; try { q = await api('/cart/quote', { body: { items: cartPayload(), area: a.area, city: a.city } }); } catch (e) { d.innerHTML = `<div class="drawer">${errBox(e)}</div>`; return; }
  const key = (p, s, b) => p + '|' + s + '|' + b, price = {}; q.lines.forEach(l => (price[key(l.productId, l.size, l.bundle)] = l));
  const groups = {}; S.cart.forEach((i, idx) => { (groups[i.shop] = groups[i.shop] || []).push([i, idx]); });
  d.innerHTML = `<div class="drawer"><div class="drawer-h"><h2>Your bag</h2><button class="x" data-close aria-label="Close">&times;</button></div>
    <div class="drawer-b">${Object.entries(groups).map(([shop, items]) => `<div class="grp"><div class="grp-h">${esc(shop)}</div>${items.map(([i, idx]) => { const l = price[key(i.productId, i.size, i.bundle)]; return `<div class="line"><div class="line-img">${i.image ? `<img src="${esc(i.image)}" alt="">` : window.Art.product(i.type, i.hex, i.name)}</div><div class="line-i"><a href="#/product/${esc(i.productId)}" data-close>${esc(i.name)}</a><span class="muted">Size ${esc(i.size)}${l && l.bundled ? ' \u00b7 look bundle price' : ''}</span>
      <div class="qty"><button data-q="${idx}" data-d="-1" aria-label="Fewer">&minus;</button><span>${i.qty}</span><button data-q="${idx}" data-d="1" aria-label="More">+</button><button class="lnk" data-rm="${idx}">Remove</button></div></div><b>${l ? money(l.unit * i.qty) : '-'}</b></div>`; }).join('')}</div>`).join('')}
    ${q.errors.length ? `<p class="notice notice--warn">${q.errors.map(esc).join('<br>')}</p>` : ''}</div>
    <div class="drawer-f"><div class="sum"><span>Subtotal</span><b>${money(q.subtotal)}</b></div><div class="sum"><span>Delivery (one charge for ${q.shops} shop${q.shops > 1 ? 's' : ''})</span><b>${money(q.delivery)}</b></div>
    ${q.sameDay ? '<p class="notice notice--ok">Same-day delivery available: all shops are near your area, same delivery charge.</p>' : ''}
    <div class="sum sum--t"><span>Total</span><b>${money(q.total)}</b></div><a class="btn btn--full" href="#/checkout" data-close>Checkout</a></div></div>`;
}
$('#open-bag').onclick = openBag;
$('#bag-dialog').addEventListener('click', e => {
  const t = e.target; if (t.id === 'bag-dialog' || t.closest('[data-close]')) return $('#bag-dialog').close();
  const q = t.closest('[data-q]'), rm = t.closest('[data-rm]');
  if (q) { const i = S.cart[+q.dataset.q]; i.qty = Math.max(1, Math.min(10, i.qty + +q.dataset.d)); saveCart(); renderBag(); }
  if (rm) { S.cart.splice(+rm.dataset.rm, 1); saveCart(); renderBag(); }
});

// ---------- session ----------
async function boot() {
  try { S.cfg = await api('/config'); } catch (_) { S.cfg = { fees: { Dhaka: 70, Outside: 130 }, ai: { mode: 'local' }, areas: [], gateways: {} }; }
  if (S.token) { try { const r = await api('/me'); S.user = r.user; S.wish = new Set(r.user.wishlist); } catch (_) { S.token = ''; localStorage.removeItem('vt'); } }
  paintUser(); saveCart(); sizeHeader(); route();
}
function paintUser() { $('#acct-l').textContent = S.user ? S.user.name.split(' ')[0] : 'Log in'; $('#acct').setAttribute('href', S.user ? '#/account' : '#/login'); }
function sizeHeader() { document.documentElement.style.setProperty('--hdr', $('#announce').offsetHeight + $('#hdr').offsetHeight + 'px'); }
addEventListener('resize', sizeHeader);
function setSession(r) { S.token = r.token; localStorage.setItem('vt', r.token); S.user = r.user; S.wish = new Set(r.user.wishlist); paintUser(); }
async function logout() { try { await api('/auth/logout', { method: 'POST', body: {} }); } catch (_) {} S.token = ''; S.user = null; S.wish = new Set(); localStorage.removeItem('vt'); paintUser(); location.hash = '#/'; }

// ---------- components ----------
const card = p => `<article class="pc"><a class="pc-img" href="#/product/${esc(p.id)}">${pimg(p)}${p.disc ? `<span class="badge">-${p.disc}%</span>` : ''}${!p.inStock ? '<span class="badge badge--out">Sold out</span>' : ''}</a>
  <button class="pc-heart ${S.wish.has(p.id) ? 'is-on' : ''}" data-wish="${esc(p.id)}" aria-label="Save to wishlist" aria-pressed="${S.wish.has(p.id)}">\u2665</button>
  <div class="pc-meta"><span class="pc-shop">${esc(p.shop.name)}</span><a class="pc-name" href="#/product/${esc(p.id)}">${esc(p.name)}</a><div class="pc-price"><b>${money(p.finalPrice)}</b>${p.disc ? `<s>${money(p.price)}</s>` : ''}<span class="pc-rate">${stars(p.rating)}</span></div></div></article>`;
const grid = l => (l.length ? `<div class="grid">${l.map(card).join('')}</div>` : '<p class="empty">Nothing matches yet.</p>');
const sec = (t, link, body, cls = '') => `<section class="sec ${cls}"><div class="wrap"><div class="sec-h"><h2 class="sec-t">${t}</h2>${link || ''}</div>${body}</div></section>`;
const sizeOpts = () => ['XS', 'S', 'M', 'L', 'XL', 'XXL', '26', '28', '30', '32', '34', '36', '38', '39', '40', '41', '42', '43', '44'];
const GROUPS = ['black', 'white', 'grey', 'beige', 'brown', 'blue', 'green', 'red', 'pink', 'yellow', 'purple'];
const SWATCH = { black: '#1b1b1b', white: '#f5f4ef', grey: '#9a9a9a', beige: '#d6c3a3', brown: '#7a5c3e', blue: '#4f7fb5', green: '#5b7a43', red: '#a3202e', pink: '#e7a9b0', yellow: '#e2c44a', purple: '#7b5aa6' };

// ---------- router ----------
const routes = [[/^$/, pageHome], [/^shop$/, pageShop], [/^product\/(.+)$/, pageProduct], [/^shops$/, pageShops], [/^login$/, pageLogin], [/^account$/, pageAccount], [/^checkout$/, pageCheckout], [/^order\/(.+)$/, pageOrder], [/^ai$/, pageAI], [/^seller$/, pageSeller], [/^admin$/, pageAdmin], [/^(privacy|terms)$/, pageLegal]];
async function route() {
  const [path, qs] = location.hash.replace(/^#\/?/, '').split('?'), params = new URLSearchParams(qs || '');
  $$('#nav a').forEach(a => a.classList.toggle('is-cur', (a.dataset.nav === 'eid' ? params.get('tag') === 'eid' : a.dataset.nav === path.split('/')[0] && !params.get('tag'))));
  $('#sg').hidden = true;
  const r = routes.find(([re]) => re.test(path)); if (!r) { app.innerHTML = `<div class="wrap"><p class="empty">Page not found.</p><a class="btn" href="#/">Home</a></div>`; return; }
  try { await r[1](...(path.match(r[0]) || []).slice(1), params); } catch (e) { app.innerHTML = errBox(e); }
  scrollTo(0, 0); footer();
}
addEventListener('hashchange', route);
function footer() {
  $('#footer').innerHTML = `<div class="foot"><div class="wrap foot-g"><div><img src="/img/logo-light.png" width="120" height="52" alt="VARRIOS"><p>Shops Under One Roof. Bangladesh's dedicated fashion marketplace.</p></div>
    <div><h4>Shop</h4><a href="#/shop?category=traditional">Traditional</a><a href="#/shop?category=tops">Tops</a><a href="#/shop?category=bottoms">Bottoms</a><a href="#/shop?category=footwear">Footwear</a></div>
    <div><h4>Smart tools</h4><a href="#/ai?tab=visual">Search by photo</a><a href="#/ai?tab=style">AI stylist</a><a href="#/ai?tab=budget">Budget shopping</a><a href="#/account?tab=measure">My sizes</a></div>
    <div><h4>VARRIOS</h4><a href="#/seller">Sell on VARRIOS</a><a href="#/privacy">Privacy</a><a href="#/terms">Terms</a></div></div>
    <div class="wrap foot-b"><span>All shops, products and prices shown are demo data until sellers go live.</span><span>\u00a9 VARRIOS</span></div></div>`;
}

// ---------- home ----------
async function pageHome() {
  const [lk, pop, deals, fresh, shops] = await Promise.all([api('/looks'), api('/products?sort=popular&limit=8'), api('/products?discount=1&sort=popular&limit=4'), api('/products?sort=new&limit=4'), api('/shops')]);
  const rec = (p, full) => { const r = Sizing.recommend(p, S.user ? S.user.measurements : {}); return full ? r : r.size; };
  window.VARRIOS_RUNWAY = { looks: lk.looks, discount: lk.discount, recSize: rec, onAdd: (p, s) => addToCart(p, s), onAddAll: (items, idx) => { items.forEach(x => addToCart(x.product, x.size, 1, idx)); openBag(); } };
  const cats = [['traditional', 'Panjabi and Kameez', 'panjabi', '#EDE5D2'], ['tops', 'Tops', 'tee', '#F5F4EF'], ['bottoms', 'Bottoms', 'jeans', '#8FB1D4'], ['footwear', 'Footwear', 'sneakers', '#F4F4F2'], ['accessories', 'Accessories', 'watch', '#8A6A3B']];
  const ex = {}; pop.items.concat(deals.items, fresh.items, lk.looks.flatMap(l => l.pieces)).forEach(p => (ex[p.id] = p));
  app.innerHTML = `<runway-section></runway-section>
  ${sec('Shop by category', '<a class="lnk" href="#/shop">All products</a>', `<div class="cats">${cats.map(([c, n, ty, hx]) => `<a class="cat" href="#/shop?category=${c}">${window.Art.product(ty, hx, n)}<span>${n}</span></a>`).join('')}</div>`)}
  <section class="sec sec--ink"><div class="wrap split"><div><p class="kicker">AI visual search</p><h2 class="big">See it. Snap it. Find it.</h2><p>Upload a screenshot or photo of an outfit you love. VARRIOS reads the colours and type, then ranks real products from real shops, best deal first.</p><a class="btn btn--orange" href="#/ai?tab=visual">Search with a photo</a></div><div class="orb" aria-hidden="true">${['panjabi-navy', 'hoodie-olive', 'sneakers-white'].map((id, i) => ex[id] ? `<span style="--k:${i}">${window.Art.product(ex[id].type, ex[id].hex, '')}</span>` : '').join('')}</div></div></section>
  ${sec('Trending now', '<a class="lnk" href="#/shop?sort=popular">See all</a>', grid(pop.items))}
  ${sec('Shop by budget', '', `<div class="budgets">${[1500, 2000, 3500, 5000].map(b => `<a href="#/ai?tab=budget&max=${b}"><small>Complete outfit under</small><b>${money(b)}</b><span>Best value first, delivery included</span></a>`).join('')}</div>`, 'sec--tint')}
  ${sec('Popular local stores', '<a class="lnk" href="#/shops">All shops</a>', `<div class="shops">${shops.slice(0, 6).map(s => `<a class="shop" href="#/shop?shop=${s.id}"><b>${esc(s.name)}</b><span>${esc(s.area)} \u00b7 ${esc(s.kind)}</span><small>${s.count} products</small></a>`).join('')}</div>`)}
  ${sec('Best deals', '<a class="lnk" href="#/shop?discount=1&sort=popular">More deals</a>', grid(deals.items))}
  <section class="sec sec--ink"><div class="wrap split"><div><p class="kicker">AI stylist</p><h2 class="big">Your occasion. Your budget. Your outfit.</h2><p>Tell the stylist where you are going. It builds complete looks from live stock, with every price and the total, then adds them to your bag in one tap.</p><a class="btn btn--orange" href="#/ai?tab=style">Meet the stylist</a></div><div class="qs">${['Eid outfit under \u09f35,000', 'University look, \u09f32,000', 'Party night', 'Formal Friday'].map(t => `<a href="#/ai?tab=style">${t}</a>`).join('')}</div></div></section>
  ${sec('New arrivals', '<a class="lnk" href="#/shop?sort=new">See all</a>', grid(fresh.items))}
  <section class="sec sec--orange"><div class="wrap split"><div><h2 class="big">Own a fashion shop?</h2><p>Bring your store, your online page or your brand under one roof. Free listing, commission only when you sell.</p></div><a class="btn" href="#/seller">Open a seller account</a></div></section>`;
}

// ---------- shop ----------
async function pageShop(params) {
  const q = Object.fromEntries(params), page = +q.page || 1; delete q.page;
  const qs = new URLSearchParams({ ...q, limit: 24 }).toString();
  const r = await api('/products?' + qs), sh = await api('/shops'), set = (k, v) => { const p = new URLSearchParams(location.hash.split('?')[1] || ''); v ? p.set(k, v) : p.delete(k); p.delete('page'); location.hash = '#/shop?' + p; };
  const cur = q;
  app.innerHTML = `<div class="wrap shoplay"><aside class="filters" aria-label="Filters"><h3>Filters</h3>
    <label>Category<select data-f="category"><option value="">All</option>${[['traditional', 'Panjabi and Kameez'], ['tops', 'Tops'], ['bottoms', 'Bottoms'], ['footwear', 'Footwear'], ['accessories', 'Accessories']].map(([v, n]) => `<option value="${v}" ${cur.category === v ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
    <label>For<select data-f="gender"><option value="">Everyone</option><option value="m" ${cur.gender === 'm' ? 'selected' : ''}>Men</option><option value="f" ${cur.gender === 'f' ? 'selected' : ''}>Women</option></select></label>
    <div class="two"><label>Min \u09f3<input type="number" min="0" data-f="min" value="${esc(cur.min || '')}"></label><label>Max \u09f3<input type="number" min="0" data-f="max" value="${esc(cur.max || '')}"></label></div>
    <label>Size<select data-f="size"><option value="">Any</option>${sizeOpts().map(s => `<option ${cur.size === s ? 'selected' : ''}>${s}</option>`).join('')}</select></label>
    <div><span class="lbl">Colour</span><div class="swatches">${GROUPS.map(c => `<button data-f="color" data-v="${c}" class="sw ${cur.color === c ? 'is-on' : ''}" style="--c:${SWATCH[c]}" aria-label="${c}" aria-pressed="${cur.color === c}"></button>`).join('')}</div></div>
    <label>Shop<select data-f="shop"><option value="">All shops</option>${sh.map(s => `<option value="${s.id}" ${+cur.shop === s.id ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select></label>
    <label>Location<select data-f="area"><option value="">Anywhere</option>${(S.cfg.areas || []).map(a => `<option ${cur.area === a ? 'selected' : ''}>${a}</option>`).join('')}</select></label>
    <label>Rating<select data-f="rating"><option value="">Any</option><option value="4.5" ${cur.rating === '4.5' ? 'selected' : ''}>4.5 and up</option><option value="4" ${cur.rating === '4' ? 'selected' : ''}>4.0 and up</option></select></label>
    <label class="chk"><input type="checkbox" data-f="discount" ${cur.discount ? 'checked' : ''}> On discount</label><label class="chk"><input type="checkbox" data-f="stock" ${cur.stock ? 'checked' : ''}> In stock only</label>
    <a class="lnk" href="#/shop">Clear all</a></aside>
    <div class="results"><div class="res-h"><div><h1 class="h1">${cur.q ? `Results for "${esc(cur.q)}"` : cur.tag === 'eid' ? 'Eid collection' : 'Shop'}</h1><p class="muted">${r.total} product${r.total === 1 ? '' : 's'}</p></div>
    <label class="sort">Sort<select data-f="sort">${[['relevance', 'Relevance'], ['new', 'Newest'], ['price-asc', 'Price: low to high'], ['price-desc', 'Price: high to low'], ['rating', 'Top rated'], ['popular', 'Popular']].map(([v, n]) => `<option value="${v}" ${(cur.sort || 'relevance') === v ? 'selected' : ''}>${n}</option>`).join('')}</select></label></div>
    <div id="res">${grid(r.items)}</div>${r.total > page * 24 ? '<div class="more"><button class="btn btn--ghost" id="more">Load more</button></div>' : ''}</div></div>`;
  $$('[data-f]').forEach(el => { el.onchange = () => set(el.dataset.f, el.type === 'checkbox' ? (el.checked ? '1' : '') : el.value); if (el.classList.contains('sw')) el.onclick = () => set('color', cur.color === el.dataset.v ? '' : el.dataset.v); });
  const more = $('#more'); if (more) { let pg = page; more.onclick = async () => { pg++; const m = await api('/products?' + new URLSearchParams({ ...q, limit: 24, page: pg })); $('#res .grid').insertAdjacentHTML('beforeend', m.items.map(card).join('')); if (m.total <= pg * 24) more.remove(); }; }
}

// ---------- product ----------
async function pageProduct(id) {
  const r = await api('/products/' + encodeURIComponent(id)), p = r.product, rec = Sizing.recommend(p, S.user ? S.user.measurements : {}), a = defaultAddr();
  const sizes = Object.entries(p.stock), keys = p.category === 'bottoms' ? ['waist', 'hips'] : ['chest', 'shoulder'];
  let sd = null; try { const first = sizes.find(([, q]) => q > 0); if (first) sd = (await api('/cart/quote', { body: { items: [{ productId: p.id, size: first[0], qty: 1 }], area: a.area, city: a.city } })).sameDay; } catch (_) {}
  let sel = rec.size && p.stock[rec.size] > 0 ? rec.size : p.category === 'accessories' ? 'One size' : null;
  app.innerHTML = `<div class="wrap pdp"><nav class="crumbs"><a href="#/">Home</a> / <a href="#/shop?category=${p.category}">${esc(p.category)}</a> / ${esc(p.name)}</nav>
    <div class="pdp-g"><div class="pdp-img">${pimg(p)}</div><div class="pdp-i"><a class="pc-shop" href="#/shop?shop=${p.shop.id}">${esc(p.shop.name)} \u00b7 ${esc(p.shop.area)}</a><h1 class="h1">${esc(p.name)}</h1>
    <div class="pc-price pc-price--l"><b>${money(p.finalPrice)}</b>${p.disc ? `<s>${money(p.price)}</s><span class="badge">-${p.disc}%</span>` : ''}</div><p class="muted">${stars(p.rating)} \u00b7 ${p.reviewCount} review${p.reviewCount === 1 ? '' : 's'} \u00b7 ${esc(p.colorName)}</p><p>${esc(p.desc || '')}</p>
    <div class="sizes"><div class="lbl">Size ${p.category === 'accessories' ? '' : '<a class="lnk" href="#/product/${esc(p.id)}" data-scroll="chart">Size chart</a>'}</div><div class="rw-sizes" id="sz">${sizes.map(([s, q]) => `<button class="szb ${s === sel ? 'is-on' : ''}" data-s="${esc(s)}" ${q > 0 ? '' : 'disabled'}>${esc(s)}${q > 0 && q < 4 ? `<small>${q} left</small>` : ''}</button>`).join('')}</div></div>
    <div class="reco reco--${rec.confidence}"><b>${rec.size ? `Suggested size: ${esc(rec.size)}` : 'Size help'}</b>${rec.confidence !== 'none' ? ` <span class="tag">${rec.confidence} confidence</span>` : ''}<p>${esc(rec.reason)} ${esc(rec.note || '')}</p>
      ${rec.missing.length ? `<p class="muted">Missing: ${rec.missing.map(esc).join(', ')}. ${S.user ? '<a class="lnk" href="#/account?tab=measure">Add measurements</a>' : '<a class="lnk" href="#/login">Log in to save measurements</a>'}</p>` : ''}<p class="muted">Sizes vary between shops. This is a guide, not a guarantee of fit.</p></div>
    <div class="acts"><button class="btn" id="add">Add to bag</button><button class="btn btn--ghost pc-heart-b ${S.wish.has(p.id) ? 'is-on' : ''}" data-wish="${esc(p.id)}">\u2665 Wishlist</button></div>
    <p class="notice ${sd ? 'notice--ok' : ''}">${sd ? `Same-day delivery to ${esc(a.area)} from ${esc(p.shop.name)}, at the normal delivery charge.` : `Delivery ${money(p.shop.area && a.city === 'Outside' ? S.cfg.fees.Outside : S.cfg.fees.Dhaka)}, one charge however many shops you buy from. Add a saved address to check same-day delivery.`}</p>
    ${p.shop.kind === 'physical' ? '<p class="muted">Physical store. Stock is entered by the seller and may differ slightly in store.</p>' : ''}</div></div>
    ${p.sizeChart.length ? `<section id="chart" class="blk"><h2 class="sec-t">${esc(p.shop.name)} size chart (cm)</h2><div class="tbl-w"><table class="tbl"><tr><th>Size</th>${keys.filter(k => p.sizeChart[0][k]).map(k => `<th>${k}</th>`).join('')}</tr>${p.sizeChart.map(r2 => `<tr><td><b>${esc(r2.size)}</b></td>${keys.filter(k => r2[k]).map(k => `<td>${r2[k][0]}-${r2[k][1]}</td>`).join('')}</tr>`).join('')}</table></div><p class="muted">Each shop publishes its own chart. A size M at one shop is not the same as M at another.</p></section>` : ''}
    <section class="blk"><h2 class="sec-t">Reviews</h2>${r.reviews.length ? r.reviews.map(v => `<div class="rev"><b>${esc(v.name)}</b> <span>${'\u2605'.repeat(v.rating)}</span><p>${esc(v.text)}</p></div>`).join('') : '<p class="muted">No written reviews yet.</p>'}
    ${S.user ? `<form id="rf" class="rf"><select name="rating" aria-label="Rating">${[5, 4, 3, 2, 1].map(n => `<option value="${n}">${n} stars</option>`).join('')}</select><input name="text" placeholder="Share your experience" maxlength="500"><button class="btn btn--sm">Post review</button></form><p class="muted">Only customers who received this product can review it.</p>` : ''}</section>
    ${sec('Similar products', '', grid(r.similar))}${r.related.length ? sec('More from ' + esc(p.shop.name), '', grid(r.related)) : ''}</div>`;
  $$('#sz .szb').forEach(b => (b.onclick = () => { sel = b.dataset.s; $$('#sz .szb').forEach(x => x.classList.toggle('is-on', x === b)); }));
  $('#add').onclick = () => { if (!sel) return toast('Pick a size first'); addToCart(p, sel); };
  const rf = $('#rf'); if (rf) rf.onsubmit = async e => { e.preventDefault(); try { await api('/reviews', { body: { productId: p.id, rating: rf.rating.value, text: rf.text.value } }); toast('Thanks for your review'); route(); } catch (er) { toast(er.message); } };
}
async function pageShops() { const s = await api('/shops'); app.innerHTML = sec('Shops under one roof', '', `<div class="shops shops--l">${s.map(x => `<a class="shop" href="#/shop?shop=${x.id}"><b>${esc(x.name)}</b><span>${esc(x.area)} \u00b7 ${esc(x.kind)}</span><p>${esc(x.about || '')}</p><small>${x.count} products</small></a>`).join('')}</div>`); }

// ---------- auth ----------
async function pageLogin(params) {
  const reg = params.get('mode') === 'register';
  app.innerHTML = `<div class="wrap narrow"><h1 class="h1">${reg ? 'Create your account' : 'Welcome back'}</h1>
  <form id="af" class="form">${reg ? '<label>Full name<input name="name" required maxlength="60" autocomplete="name"></label><label>Phone<input name="phone" inputmode="tel" autocomplete="tel"></label>' : ''}<label>${reg ? 'Email' : 'Email or phone'}<input name="email" required autocomplete="username"></label><label>Password<input name="password" type="password" required minlength="8" autocomplete="${reg ? 'new-password' : 'current-password'}"></label><p class="err" id="ae" role="alert"></p><button class="btn btn--full">${reg ? 'Create account' : 'Log in'}</button></form>
  <p>${reg ? 'Already have an account? <a class="lnk" href="#/login">Log in</a>' : 'New to VARRIOS? <a class="lnk" href="#/login?mode=register">Create an account</a>'}</p>
  ${reg ? '' : '<div class="notice"><b>Demo accounts</b><br>Customer: customer@varrios.demo / Customer@12345<br>Seller: seller@varrios.demo / Seller@12345<br>Admin: admin@varrios.demo / Admin@12345</div>'}</div>`;
  $('#af').onsubmit = async e => { e.preventDefault(); const f = e.target, body = Object.fromEntries(new FormData(f)); try { setSession(await api(reg ? '/auth/register' : '/auth/login', { body })); const n = S.next; S.next = null; location.hash = n || '#/account'; } catch (er) { $('#ae').textContent = er.message; } };
}
const needLogin = () => { if (S.user) return false; S.next = location.hash; location.hash = '#/login'; return true; };

// ---------- account ----------
async function pageAccount(params) {
  if (needLogin()) return; const tab = params.get('tab') || 'orders', u = S.user;
  const tabs = [['orders', 'Orders'], ['wishlist', 'Wishlist'], ['measure', 'My sizes'], ['addr', 'Addresses'], ['profile', 'Profile'], ['privacy', 'Privacy']];
  let body = '';
  if (tab === 'orders') { const o = await api('/orders'); body = o.length ? o.map(x => `<a class="ord" href="#/order/${x.id}"><b>${x.id}</b><span>${new Date(x.t).toLocaleDateString()}</span><span class="tag">${x.status.replace(/_/g, ' ')}</span><b>${money(x.total)}</b></a>`).join('') : '<p class="empty">No orders yet.</p>'; }
  if (tab === 'wishlist') body = grid(await api('/wishlist'));
  if (tab === 'measure') { const m = u.measurements || {}, f = (k, l, ph) => `<label>${l}<input type="number" step="0.5" name="${k}" value="${m[k] || ''}" placeholder="${ph}"></label>`; body = `<p class="muted">Saved once. VARRIOS compares them with each shop's own size chart. Measurements stay private.</p><form id="mf" class="form form--g">${f('height', 'Height (cm)', '172')}${f('weight', 'Weight (kg, optional)', '70')}${f('chest', 'Chest (cm)', '98')}${f('waist', 'Waist (cm)', '82')}${f('hips', 'Hips (cm)', '100')}${f('shoulder', 'Shoulder (cm)', '45')}${f('inseam', 'Inseam (cm)', '78')}${f('shoeEU', 'Shoe size (EU)', '42')}<label>Preferred fit<select name="fit">${['slim', 'regular', 'oversized'].map(x => `<option ${m.fit === x ? 'selected' : ''}>${x}</option>`).join('')}</select></label><button class="btn">Save measurements</button></form>`; }
  if (tab === 'addr') { const a = u.addresses[0] || {}; body = `<form id="adf" class="form"><label>Name<input name="name" value="${esc(a.name || u.name)}" required></label><label>Phone<input name="phone" value="${esc(a.phone || u.phone)}" required></label><label>Address<input name="line" value="${esc(a.line || '')}" required></label><label>Area<select name="area">${(S.cfg.areas || []).map(x => `<option ${a.area === x ? 'selected' : ''}>${x}</option>`).join('')}</select></label><label>City<select name="city"><option value="Dhaka" ${a.city !== 'Outside' ? 'selected' : ''}>Dhaka</option><option value="Outside" ${a.city === 'Outside' ? 'selected' : ''}>Outside Dhaka</option></select></label><button class="btn">Save address</button></form>`; }
  if (tab === 'profile') body = `<form id="pf" class="form"><label>Name<input name="name" value="${esc(u.name)}" required></label><label>Phone<input name="phone" value="${esc(u.phone)}"></label><label>Email<input value="${esc(u.email)}" disabled></label><button class="btn">Save</button></form>${u.role !== 'customer' ? `<p><a class="btn btn--ghost" href="#/${u.role}">Open ${u.role} dashboard</a></p>` : ''}`;
  if (tab === 'privacy') body = `<div class="notice">VARRIOS does not store the photos you use for visual search or the stylist. They are read in your browser (colours only) unless you opt in to AI vision, and are never saved on the server.</div>${u.role === 'customer' ? '<p><button class="btn btn--ghost" id="del">Delete my account and data</button></p>' : ''}<p><a class="lnk" href="#/privacy">Privacy policy</a></p>`;
  app.innerHTML = `<div class="wrap"><div class="acct-h"><h1 class="h1">Hi, ${esc(u.name.split(' ')[0])}</h1><button class="btn btn--ghost btn--sm" id="lo">Log out</button></div><div class="tabs" role="tablist">${tabs.map(([k, n]) => `<a role="tab" aria-selected="${k === tab}" class="${k === tab ? 'is-on' : ''}" href="#/account?tab=${k}">${n}</a>`).join('')}</div><div class="blk">${body}</div></div>`;
  $('#lo').onclick = logout;
  const save = async (id, fn) => { const f = $(id); if (!f) return; f.onsubmit = async e => { e.preventDefault(); try { const r = await api('/me', { method: 'PUT', body: fn(Object.fromEntries(new FormData(f))) }); S.user = r.user; paintUser(); toast('Saved'); } catch (er) { toast(er.message); } }; };
  save('#mf', d => ({ measurements: d })); save('#adf', d => ({ addresses: [d] })); save('#pf', d => d);
  const del = $('#del'); if (del) del.onclick = async () => { if (confirm('Delete your account and all saved data? This cannot be undone.')) { await api('/me', { method: 'DELETE' }); S.token = ''; S.user = null; localStorage.removeItem('vt'); paintUser(); location.hash = '#/'; } };
}

// ---------- checkout ----------
async function pageCheckout() {
  if (needLogin()) return; if (!S.cart.length) { app.innerHTML = '<div class="wrap"><p class="empty">Your bag is empty.</p><a class="btn" href="#/shop">Shop now</a></div>'; return; }
  const a = defaultAddr(), pays = [['cod', 'Cash on Delivery'], ['bkash', 'bKash'], ['nagad', 'Nagad'], ['rocket', 'Rocket'], ['sslcommerz', 'SSLCommerz (cards, banking)'], ['shurjopay', 'ShurjoPay']];
  let q = await api('/cart/quote', { body: { items: cartPayload(), area: a.area, city: a.city } });
  const draw = () => {
    app.innerHTML = `<div class="wrap co"><h1 class="h1">Checkout</h1><div class="co-g"><form id="cf" class="form"><h3>Delivery address</h3>
    <label>Name<input name="name" value="${esc(a.name || S.user.name)}" required></label><label>Phone<input name="phone" value="${esc(a.phone || S.user.phone)}" required inputmode="tel"></label><label>Address<input name="line" value="${esc(a.line || '')}" required></label>
    <div class="two"><label>Area<select name="area">${(S.cfg.areas || []).map(x => `<option ${a.area === x ? 'selected' : ''}>${x}</option>`).join('')}</select></label><label>City<select name="city"><option value="Dhaka" ${a.city !== 'Outside' ? 'selected' : ''}>Dhaka</option><option value="Outside" ${a.city === 'Outside' ? 'selected' : ''}>Outside Dhaka</option></select></label></div>
    <h3>Payment</h3><div class="pays">${pays.map(([v, n], i) => `<label class="pay"><input type="radio" name="payment" value="${v}" ${i === 0 ? 'checked' : ''}> ${n}</label>`).join('')}</div>
    <p class="notice">${S.cfg.gateways.configured ? 'Online payments are confirmed by the gateway before your order is marked paid.' : 'Online gateways need merchant credentials (see README). Until then, choosing one creates the order as awaiting payment. It is never marked paid by the browser. Cash on Delivery works now.'}</p><p class="err" id="ce" role="alert"></p><button class="btn btn--full" id="pl">Place order</button></form>
    <aside class="summary"><h3>Order summary</h3>${q.lines.map(l => `<div class="sum"><span>${esc(l.name)} \u00b7 ${esc(l.size)} \u00d7${l.qty}<br><small class="muted">${esc(l.shop)}</small></span><b>${money(l.unit * l.qty)}</b></div>`).join('')}<hr><div class="sum"><span>Subtotal</span><b>${money(q.subtotal)}</b></div><div class="sum"><span>One delivery charge (${q.shops} shop${q.shops > 1 ? 's' : ''})</span><b>${money(q.delivery)}</b></div>${q.sameDay ? '<p class="notice notice--ok">Same-day delivery: all shops are near this area.</p>' : ''}<div class="sum sum--t"><span>Total</span><b>${money(q.total)}</b></div>${q.errors.length ? `<p class="notice notice--warn">${q.errors.map(esc).join('<br>')}</p>` : ''}</aside></div></div>`;
    const f = $('#cf'); ['area', 'city'].forEach(n => (f[n].onchange = async () => { a.area = f.area.value; a.city = f.city.value; q = await api('/cart/quote', { body: { items: cartPayload(), area: a.area, city: a.city } }); const keep = Object.fromEntries(new FormData(f)); Object.assign(a, keep); draw(); }));
    f.onsubmit = async e => { e.preventDefault(); $('#pl').disabled = true; const d = Object.fromEntries(new FormData(f)); try { const r = await api('/orders', { body: { items: cartPayload(), address: { name: d.name, phone: d.phone, line: d.line, area: d.area, city: d.city }, payment: d.payment } }); S.cart = []; saveCart(); location.hash = '#/order/' + r.order.id; } catch (er) { $('#ce').textContent = er.message; $('#pl').disabled = false; } };
  };
  draw();
}
async function pageOrder(id) {
  if (needLogin()) return; const { order: o } = await api('/orders/' + encodeURIComponent(id));
  const modeTxt = { 'hub-consolidated': 'These shops are close together, so parcels are consolidated at the VARRIOS hub and delivered together.', 'separate-subsidised': 'These shops are far apart. Parcels travel separately; VARRIOS covers the extra delivery so you still pay one charge.', single: 'Single-shop delivery.' };
  app.innerHTML = `<div class="wrap narrow"><p class="kicker">Order placed</p><h1 class="h1">${o.id}</h1><p><span class="tag">${o.status.replace(/_/g, ' ')}</span> ${o.sameDay ? '<span class="tag tag--ok">Same-day eligible</span>' : ''}</p>
  ${o.payment.method !== 'cod' && o.payment.status !== 'paid' ? '<p class="notice notice--warn">Awaiting payment confirmation from the gateway. Your order is held until it is verified.</p>' : ''}
  ${o.sellerOrders.map(s => `<div class="blk"><b>${esc(s.shop)}</b> <span class="tag">${s.status}</span>${s.items.map(i => `<div class="sum"><span>${esc(i.name)} \u00b7 ${esc(i.size)} \u00d7${i.qty}</span><b>${money(i.unit * i.qty)}</b></div>`).join('')}<p class="muted">Shipment: ${s.shipment.trackingId ? `${esc(s.shipment.courier || 'Courier')} \u00b7 tracking ${esc(s.shipment.trackingId)}` : 'tracking number appears once the seller ships it'}</p></div>`).join('')}
  <p class="muted">${modeTxt[o.sellerOrders[0].shipment.mode]}</p>
  <div class="sum"><span>Delivery (one charge)</span><b>${money(o.delivery)}</b></div><div class="sum sum--t"><span>Total</span><b>${money(o.total)}</b></div><p class="muted">Paying with ${esc(o.payment.method.toUpperCase())}: ${o.payment.status.replace(/_/g, ' ')}.</p>
  <div class="acts">${!o.cancelled && o.sellerOrders.every(s => ['placed', 'confirmed'].includes(s.status)) ? '<button class="btn btn--ghost" id="cx">Cancel order</button>' : ''}<a class="btn" href="#/shop">Keep shopping</a></div></div>`;
  const cx = $('#cx'); if (cx) cx.onclick = async () => { if (confirm('Cancel this order?')) { await api(`/orders/${o.id}/cancel`, { body: {} }); route(); } };
}

// ---------- AI studio ----------
const TYPES = [['any', 'Not sure'], ['tee', 'T-shirt'], ['shirt', 'Shirt'], ['hoodie', 'Hoodie'], ['panjabi', 'Panjabi'], ['kameez', 'Kameez'], ['jeans', 'Jeans'], ['trouser', 'Trousers'], ['sneakers', 'Sneakers'], ['sandals', 'Sandals'], ['bag', 'Bag'], ['watch', 'Watch']];
function palette(img) {
  const c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true }); c.width = c.height = 64; x.drawImage(img, 0, 0, 64, 64);
  const d = x.getImageData(0, 0, 64, 64).data, b = {};
  for (let y = 10; y < 54; y++) for (let xx = 10; xx < 54; xx++) { const i = (y * 64 + xx) * 4, r = d[i], g = d[i + 1], bl = d[i + 2]; if (d[i + 3] < 200 || (r > 238 && g > 238 && bl > 238)) continue; const k = (r >> 5) + ',' + (g >> 5) + ',' + (bl >> 5); const e = b[k] || (b[k] = { n: 0, r: 0, g: 0, b: 0 }); e.n++; e.r += r; e.g += g; e.b += bl; }
  const out = [], hex = v => Math.round(v).toString(16).padStart(2, '0');
  Object.values(b).sort((a, z) => z.n - a.n).forEach(e => { const c1 = [e.r / e.n, e.g / e.n, e.b / e.n]; if (out.length < 3 && out.every(o => Math.hypot(o[0] - c1[0], o[1] - c1[1], o[2] - c1[2]) > 60)) out.push(c1); });
  return out.map(c1 => '#' + hex(c1[0]) + hex(c1[1]) + hex(c1[2]));
}
const readImg = f => new Promise((ok, no) => { const u = URL.createObjectURL(f), im = new Image(); im.onload = () => ok({ im, u }); im.onerror = () => no(new Error('That file is not a readable image.')); im.src = u; });
function toDataUrl(im) { const c = document.createElement('canvas'), s = Math.min(1, 512 / Math.max(im.width, im.height)); c.width = im.width * s; c.height = im.height * s; c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', 0.8); }
const outfitCard = (o, i) => `<div class="outfit"><div class="outfit-p">${o.pieces.map(p => `<a href="#/product/${esc(p.id)}"><div>${pimg(p)}</div><b>${esc(p.name)}</b><span>${esc(p.shop.name)} \u00b7 ${money(p.finalPrice)}</span></a>`).join('')}</div><div class="outfit-f"><div><small>Items ${money(o.subtotal)} + one delivery ${money(o.delivery)}</small><b>${money(o.total)}</b>${o.saved ? `<small class="ok">You save ${money(o.saved)}</small>` : ''}</div><button class="btn btn--sm" data-oadd="${i}">Add outfit to bag</button></div></div>`;
function bindOutfits(list) { $$('[data-oadd]').forEach(b => (b.onclick = () => { const o = list[+b.dataset.oadd]; o.pieces.forEach(p => { const r = Sizing.recommend(p, S.user ? S.user.measurements : {}), s = r.size && p.stock[r.size] > 0 ? r.size : Object.keys(p.stock).find(k => p.stock[k] > 0); addToCart(p, s); }); toast('Outfit added. Check the sizes in your bag.'); openBag(); })); }

async function pageAI(params) {
  const tab = params.get('tab') || 'visual', ai = S.cfg.ai.mode === 'openai';
  app.innerHTML = `<div class="wrap"><p class="kicker">AI Studio</p><h1 class="h1">Smart shopping tools</h1><p class="muted">${ai ? 'Connected to an AI model for image understanding and stylist notes.' : 'Running in local mode: colour matching and rule-based styling over live stock. Add an OpenAI key (see README) to switch on image understanding.'} Results always come from real VARRIOS products.</p>
  <div class="tabs">${[['visual', 'Search by photo'], ['style', 'AI stylist'], ['budget', 'Budget shopping']].map(([k, n]) => `<a class="${k === tab ? 'is-on' : ''}" href="#/ai?tab=${k}">${n}</a>`).join('')}</div><div class="blk" id="ai"></div></div>`;
  const box = $('#ai'), types = `<label>What is it?<select name="type">${TYPES.map(([v, n]) => `<option value="${v}">${n}</option>`).join('')}</select></label>`;
  if (tab === 'visual') {
    box.innerHTML = `<form id="vf" class="form form--g"><label class="file">Reference photo or screenshot<input type="file" name="file" accept="image/png,image/jpeg,image/webp" required></label>${types}<label>Max price \u09f3 (optional)<input type="number" name="maxPrice" min="0"></label>${ai ? '<label class="chk"><input type="checkbox" name="consent"> Let the AI model look at my photo (sent securely, not stored)</label>' : '<p class="muted">Only the dominant colours are read, inside your browser. The photo is never uploaded.</p>'}<button class="btn">Find similar products</button></form><div id="vp" class="prev"></div><div id="vr"></div>`;
    $('#vf').onsubmit = async e => { e.preventDefault(); const f = e.target, file = f.file.files[0]; if (!file || file.size > 8e6) return toast('Choose an image under 8 MB'); $('#vr').innerHTML = '<p class="muted">Reading your photo and matching live stock...</p>';
      try { const { im, u } = await readImg(file); $('#vp').innerHTML = `<img src="${u}" alt="Your reference photo"><span>${palette(im).map(c => `<i style="background:${c}"></i>`).join('')}</span>`;
        const r = await api('/ai/visual', { body: { palette: palette(im), type: f.type.value, maxPrice: f.maxPrice.value, consent: !!(f.consent && f.consent.checked), image: f.consent && f.consent.checked ? toDataUrl(im) : undefined } });
        $('#vr').innerHTML = `<p class="muted">Matched by ${r.mode === 'openai-vision' ? 'AI vision' : 'colour and type'} against real products. Similarity is a ranking score, not a guarantee.</p><div class="grid">${r.items.map(p => `<div class="vs">${card(p)}<span class="tag">${p.similarity}% match</span>${p.bestDeal ? '<span class="tag tag--ok">Best deal</span>' : ''}</div>`).join('')}</div>`; } catch (er) { $('#vr').innerHTML = errBox(er); } };
  }
  if (tab === 'style') {
    box.innerHTML = `<form id="sf" class="form form--g"><label>Occasion<select name="occasion">${['casual', 'eid', 'university', 'party', 'formal', 'evening'].map(o => `<option>${o}</option>`).join('')}</select></label><label>Style<select name="style">${['', 'street', 'traditional', 'modest', 'office'].map(o => `<option value="${o}">${o || 'No preference'}</option>`).join('')}</select></label><label>For<select name="gender"><option value="any">Any</option><option value="m">Men</option><option value="f">Women</option></select></label><label>Budget \u09f3 (incl. delivery)<input type="number" name="max" value="5000" min="500"></label><label>Preferred size (optional)<select name="size"><option value="">Any</option>${sizeOpts().map(s => `<option>${s}</option>`).join('')}</select></label>
    <div class="consent"><label class="chk"><input type="checkbox" name="consent"> I agree to use my photo for colour analysis (optional)</label><input type="file" name="file" accept="image/*" disabled><small class="muted">Colours are read in your browser. The photo is never uploaded or stored. No judgement is made about your body or appearance.</small></div><button class="btn">Style me</button></form><div id="sr"></div>`;
    const cb = $('#sf [name=consent]'), fi = $('#sf [name=file]'); cb.onchange = () => (fi.disabled = !cb.checked);
    $('#sf').onsubmit = async e => { e.preventDefault(); const f = e.target, d = Object.fromEntries(new FormData(f)); let pal = []; if (cb.checked && fi.files[0]) { try { pal = palette((await readImg(fi.files[0])).im); } catch (er) { return toast(er.message); } } $('#sr').innerHTML = '<p class="muted">Building outfits from live stock...</p>';
      try { const r = await api('/ai/style', { body: { occasion: d.occasion, style: d.style, gender: d.gender, max: +d.max, size: d.size, palette: pal, city: defaultAddr().city } }); $('#sr').innerHTML = r.outfits.length ? `${r.note ? `<p class="notice">${esc(r.note)}</p>` : ''}<div class="outfits">${r.outfits.map(outfitCard).join('')}</div>` : '<p class="empty">No full outfit fits that budget and size. Try a higher budget or another size.</p>'; bindOutfits(r.outfits || []); } catch (er) { $('#sr').innerHTML = errBox(er); } };
  }
  if (tab === 'budget') {
    box.innerHTML = `<form id="bf" class="form form--g"><label>Minimum \u09f3<input type="number" name="min" min="0" placeholder="0"></label><label>Maximum \u09f3<input type="number" name="max" min="300" value="${esc(params.get('max') || 2000)}"></label><label>Looking for<select name="category"><option value="outfit">Complete outfit</option><option value="tops">Tops</option><option value="traditional">Panjabi / Kameez</option><option value="bottoms">Bottoms</option><option value="footwear">Footwear</option><option value="accessories">Accessories</option></select></label><label>Size<select name="size"><option value="">Any</option>${sizeOpts().map(s => `<option>${s}</option>`).join('')}</select></label><label>Colour<select name="color"><option value="">Any</option>${GROUPS.map(c => `<option>${c}</option>`).join('')}</select></label><label>Occasion<select name="occasion"><option value="">Any</option>${['casual', 'eid', 'campus', 'party', 'formal', 'evening'].map(o => `<option>${o}</option>`).join('')}</select></label><label>Style<select name="style"><option value="">Any</option>${['street', 'traditional', 'modest', 'office'].map(o => `<option>${o}</option>`).join('')}</select></label><button class="btn">Show best value</button></form><div id="br"></div>`;
    const run = async () => { const d = Object.fromEntries(new FormData($('#bf'))); $('#br').innerHTML = '<p class="muted">Searching live stock...</p>'; try { const r = await api('/ai/budget', { body: { ...d, min: +d.min || 0, max: +d.max, city: defaultAddr().city } }); if (r.kind === 'outfits') { $('#br').innerHTML = r.outfits.length ? `<p class="muted">Totals include one delivery charge of ${money(r.delivery)}. Ranked by rating, discount, style fit and value.</p><div class="outfits">${r.outfits.map(outfitCard).join('')}</div>` : '<p class="empty">No complete outfit fits that budget. Try raising it a little.</p>'; bindOutfits(r.outfits); } else $('#br').innerHTML = r.items.length ? `<p class="muted">Delivery ${money(r.delivery)} is added to the totals shown.</p><div class="grid">${r.items.map(p => `<div class="vs">${card(p)}<span class="tag">Total ${money(p.totalWithDelivery)}</span></div>`).join('')}</div>` : '<p class="empty">Nothing in that range.</p>'; } catch (er) { $('#br').innerHTML = errBox(er); } };
    $('#bf').onsubmit = e => { e.preventDefault(); run(); }; if (params.get('max')) run();
  }
}

// ---------- seller ----------
async function pageSeller(params) {
  if (needLogin()) return; const u = S.user;
  if (u.role === 'admin') { app.innerHTML = '<div class="wrap"><p class="empty">Admins manage sellers from the admin dashboard.</p><a class="btn" href="#/admin">Open admin</a></div>'; return; }
  if (u.role === 'customer') {
    app.innerHTML = `<div class="wrap narrow"><p class="kicker">Sell on VARRIOS</p><h1 class="h1">Open your shop</h1><p class="muted">Physical stores, online brands and independent sellers are all welcome. Applications are reviewed by VARRIOS before going live.</p>
    <form id="sr" class="form"><label>Store name<input name="name" required minlength="3" maxlength="60"></label><label>Store type<select name="kind"><option value="physical">Physical store</option><option value="online brand">Online brand</option><option value="independent">Independent business</option></select></label><label>Area / address<input name="area" required></label><label>About your shop<input name="about" maxlength="300"></label><label>NID / trade licence no.<input name="trade"></label><label>Payout bank / bKash account<input name="bank"></label><p class="err" id="se"></p><button class="btn btn--full">Submit application</button></form></div>`;
    $('#sr').onsubmit = async e => { e.preventDefault(); try { await api('/seller/register', { body: Object.fromEntries(new FormData(e.target)) }); const r = await api('/me'); S.user = r.user; toast('Application submitted'); route(); } catch (er) { $('#se').textContent = er.message; } }; return;
  }
  const d = await api('/seller/dashboard'), tab = params.get('tab') || 'overview', s = d.shop;
  if (s.status !== 'approved') { app.innerHTML = `<div class="wrap narrow"><h1 class="h1">${esc(s.name)}</h1><p class="notice notice--warn">Your store is <b>${s.status}</b>. You can list products once VARRIOS approves it.</p></div>`; return; }
  const tabs = [['overview', 'Overview'], ['products', 'Products'], ['add', 'Add product'], ['orders', 'Orders']];
  let body = '';
  if (tab === 'overview') body = `<div class="stats">${[['Orders', d.stats.orders], ['Sales', money(d.stats.sales)], ['Commission', money(d.stats.commission)], ['Your earnings', money(d.stats.earnings)]].map(([k, v]) => `<div><small>${k}</small><b>${v}</b></div>`).join('')}</div><p class="muted">Commission is ${s.commission}% of each sale. Physical stores: enter stock manually here. POS sync is not connected yet.</p>`;
  if (tab === 'products') body = `<div class="tbl-w"><table class="tbl"><tr><th>Product</th><th>Status</th><th>Price</th><th>Stock by size</th></tr>${d.products.map(p => `<tr><td>${esc(p.name)}</td><td><span class="tag">${p.status}</span></td><td>${money(p.finalPrice)}</td><td><form data-stock="${esc(p.id)}" class="stk">${Object.entries(p.stock).map(([k, v]) => `<label>${esc(k)}<input type="number" min="0" name="${esc(k)}" value="${v}"></label>`).join('')}<button class="btn btn--sm">Save</button></form></td></tr>`).join('')}</table></div>`;
  if (tab === 'add') body = `<form id="pf2" class="form form--g"><label>Name<input name="name" required></label><label>Type<select name="type">${TYPES.slice(1).map(([v, n]) => `<option value="${v}">${n}</option>`).join('')}</select></label><label>Price \u09f3<input type="number" name="price" min="50" required></label><label>Discount %<input type="number" name="disc" min="0" max="90" value="0"></label><label>Colour name<input name="colorName" value="Black"></label><label>Colour<input type="color" name="hex" value="#1b1b1b"></label><label>For<select name="gender"><option value="u">Unisex</option><option value="m">Men</option><option value="f">Women</option></select></label><label>Tags (eid, casual, party...)<input name="tags"></label><label>Sizes and stock<input name="sizes" placeholder="S:5, M:8, L:6" required></label><label class="wide">Your size chart (one per line: S 86-94). Tops use chest cm, bottoms use waist cm<textarea name="chart" rows="5" placeholder="S 86-94&#10;M 94-102"></textarea></label><label>Photo (PNG/JPG/WebP)<input type="file" name="img" accept="image/png,image/jpeg,image/webp"></label><label class="wide">Description<input name="desc" maxlength="500"></label><p class="err" id="pe"></p><button class="btn">Submit for review</button></form>`;
  if (tab === 'orders') body = d.orders.length ? d.orders.map(o => { const nx = { placed: 'confirmed', confirmed: 'packed', packed: 'shipped', shipped: 'delivered' }[o.status]; return `<div class="blk"><b>${o.orderId}</b> <span class="tag">${o.status}</span> <span class="muted">${esc(o.address.name)}, ${esc(o.address.area)} \u00b7 payment ${o.payment.replace(/_/g, ' ')}</span>${o.items.map(i => `<div class="sum"><span>${esc(i.name)} \u00b7 ${esc(i.size)} \u00d7${i.qty}</span><b>${money(i.unit * i.qty)}</b></div>`).join('')}<div class="sum"><span>You earn (after ${s.commission}% commission)</span><b>${money(o.earnings)}</b></div>${nx ? `<form class="ship" data-so="${o.orderId}/${o.id}" data-to="${nx}">${nx === 'shipped' ? '<input name="courier" placeholder="Courier (Pathao, REDX...)"><input name="trackingId" placeholder="Tracking ID">' : ''}<button class="btn btn--sm">Mark ${nx}</button></form>` : ''}</div>`; }).join('') : '<p class="empty">No orders yet.</p>';
  app.innerHTML = `<div class="wrap"><p class="kicker">Seller dashboard</p><h1 class="h1">${esc(s.name)}</h1><div class="tabs">${tabs.map(([k, n]) => `<a class="${k === tab ? 'is-on' : ''}" href="#/seller?tab=${k}">${n}</a>`).join('')}</div><div class="blk">${body}</div></div>`;
  $$('[data-stock]').forEach(f => (f.onsubmit = async e => { e.preventDefault(); await api(`/seller/products/${f.dataset.stock}/stock`, { method: 'PUT', body: { stock: Object.fromEntries(new FormData(f)) } }); toast('Stock saved'); }));
  $$('[data-so]').forEach(f => (f.onsubmit = async e => { e.preventDefault(); const [o, so] = f.dataset.so.split('/'); try { await api(`/seller/orders/${o}/${so}`, { method: 'PUT', body: { status: f.dataset.to, ...Object.fromEntries(new FormData(f)) } }); route(); } catch (er) { toast(er.message); } }));
  const pf = $('#pf2'); if (pf) pf.onsubmit = async e => { e.preventDefault(); const v = Object.fromEntries(new FormData(pf)), stock = {}; String(v.sizes).split(',').forEach(x => { const [k, n] = x.split(':'); if (k && n) stock[k.trim()] = +n; });
    try { let image; const f = pf.img.files[0]; if (f) { const url = await new Promise(ok => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(f); }); image = (await api('/upload', { body: { dataUrl: url } })).url; } await api('/seller/products', { body: { ...v, stock, image } }); toast('Submitted for admin review'); location.hash = '#/seller?tab=products'; } catch (er) { $('#pe').textContent = er.message; } };
}

// ---------- admin ----------
async function pageAdmin(params) {
  if (needLogin()) return; if (S.user.role !== 'admin') { app.innerHTML = '<div class="wrap"><p class="empty">Admins only.</p></div>'; return; }
  const d = await api('/admin/overview'), tab = params.get('tab') || 'overview', tabs = [['overview', 'Overview'], ['sellers', 'Sellers'], ['products', 'Moderation'], ['orders', 'Orders'], ['settings', 'Settings'], ['logs', 'Audit and AI']]; let body = '';
  if (tab === 'overview') body = `<div class="stats">${Object.entries({ Customers: d.stats.customers, Shops: d.stats.sellers, Products: d.stats.products, Orders: d.stats.orders, GMV: money(d.stats.gmv), Commission: money(d.stats.commission), 'AI calls': d.stats.ai }).map(([k, v]) => `<div><small>${k}</small><b>${v}</b></div>`).join('')}</div>`;
  if (tab === 'sellers') body = `<div class="tbl-w"><table class="tbl"><tr><th>Shop</th><th>Area</th><th>Status</th><th></th></tr>${d.shops.map(s => `<tr><td>${esc(s.name)}</td><td>${esc(s.area)}</td><td><span class="tag">${s.status}</span></td><td>${['approved', 'suspended'].filter(x => x !== s.status).map(x => `<button class="btn btn--sm btn--ghost" data-shop="${s.id}" data-st="${x}">${x === 'approved' ? 'Approve' : 'Suspend'}</button>`).join(' ')}</td></tr>`).join('')}</table></div>`;
  if (tab === 'products') body = d.pending.length ? `<div class="tbl-w"><table class="tbl"><tr><th>Product</th><th>Shop</th><th>Price</th><th></th></tr>${d.pending.map(p => `<tr><td>${esc(p.name)}</td><td>${esc(p.shop.name)}</td><td>${money(p.finalPrice)}</td><td><button class="btn btn--sm" data-prod="${esc(p.id)}" data-st="approved">Approve</button> <button class="btn btn--sm btn--ghost" data-prod="${esc(p.id)}" data-st="hidden">Reject</button></td></tr>`).join('')}</table></div>` : '<p class="empty">Nothing waiting for review.</p>';
  if (tab === 'orders') body = `<div class="tbl-w"><table class="tbl"><tr><th>Order</th><th>Total</th><th>Status</th><th>Payment</th><th></th></tr>${d.orders.map(o => `<tr><td>${o.id}</td><td>${money(o.total)}</td><td><span class="tag">${o.status.replace(/_/g, ' ')}</span></td><td>${o.payment.method} \u00b7 ${o.payment.status.replace(/_/g, ' ')}</td><td>${o.payment.status === 'awaiting_gateway' ? `<button class="btn btn--sm btn--ghost" data-pay="${o.id}">Mark verified</button>` : ''}</td></tr>`).join('')}</table></div>`;
  if (tab === 'settings') body = `<form id="cf2" class="form form--g"><label>Dhaka delivery \u09f3<input name="dhaka" type="number" value="${d.config.fees.Dhaka}"></label><label>Outside Dhaka \u09f3<input name="outside" type="number" value="${d.config.fees.Outside}"></label><label>Commission %<input name="commission" type="number" value="${d.config.commission}"></label><label>Look bundle discount %<input name="lookDiscount" type="number" value="${d.config.lookDiscount}"></label><button class="btn">Save settings</button></form>`;
  if (tab === 'logs') body = `<h3>Audit log</h3><div class="tbl-w"><table class="tbl">${d.audit.map(a => `<tr><td>${new Date(a.t).toLocaleString()}</td><td>${esc(a.by)}</td><td>${esc(a.action)}</td><td>${esc(a.detail)}</td></tr>`).join('')}</table></div><h3>Recent AI usage</h3><div class="tbl-w"><table class="tbl">${d.aiLog.map(a => `<tr><td>${new Date(a.t).toLocaleString()}</td><td>${a.kind}</td><td>${a.mode}</td></tr>`).join('')}</table></div>`;
  app.innerHTML = `<div class="wrap"><p class="kicker">Admin</p><h1 class="h1">Dashboard</h1><div class="tabs">${tabs.map(([k, n]) => `<a class="${k === tab ? 'is-on' : ''}" href="#/admin?tab=${k}">${n}</a>`).join('')}</div><div class="blk">${body}</div></div>`;
  const act = (sel, fn) => $$(sel).forEach(b => (b.onclick = async () => { try { await fn(b); route(); } catch (e) { toast(e.message); } }));
  act('[data-shop]', b => api('/admin/shops/' + b.dataset.shop, { method: 'PUT', body: { status: b.dataset.st } })); act('[data-prod]', b => api('/admin/products/' + b.dataset.prod, { method: 'PUT', body: { status: b.dataset.st } })); act('[data-pay]', b => api(`/admin/orders/${b.dataset.pay}/payment`, { method: 'PUT', body: {} }));
  const cf = $('#cf2'); if (cf) cf.onsubmit = async e => { e.preventDefault(); await api('/admin/config', { method: 'PUT', body: Object.fromEntries(new FormData(cf)) }); toast('Saved'); };
}
function pageLegal(which) {
  app.innerHTML = which === 'privacy' ? `<div class="wrap narrow"><h1 class="h1">Privacy</h1><p>VARRIOS stores your account, addresses and saved measurements to run your orders and size recommendations. Photos you use for visual search or styling are processed in your browser and are not saved. If you opt in to AI vision, the image is sent once to the AI provider for analysis and is not stored by VARRIOS. You can delete your account and data from Account &gt; Privacy.</p><p class="notice">Template text for the demo. Have a lawyer review it before launch.</p></div>` : `<div class="wrap narrow"><h1 class="h1">Terms</h1><p>VARRIOS is a marketplace. Orders are fulfilled by independent sellers. One delivery charge is a commercial pricing promise; shipments from different shops may travel separately. Sizes are suggestions, not guarantees of fit.</p><p class="notice">Template text for the demo. Have a lawyer review it before launch.</p></div>`;
}

// ---------- global handlers ----------
document.addEventListener('click', async e => {
  const w = e.target.closest('[data-wish]'); if (!w) return; e.preventDefault(); if (needLogin()) return;
  try { const r = await api('/wishlist/' + encodeURIComponent(w.dataset.wish), { body: {} }); S.wish = new Set(r.wishlist); $$(`[data-wish="${CSS.escape(w.dataset.wish)}"]`).forEach(b => { b.classList.toggle('is-on', S.wish.has(w.dataset.wish)); b.setAttribute('aria-pressed', S.wish.has(w.dataset.wish)); }); } catch (er) { toast(er.message); }
});
const si = $('#q'), sg = $('#sg'); let st;
si.addEventListener('input', () => { clearTimeout(st); st = setTimeout(async () => { const v = si.value.trim(); if (v.length < 2) { sg.hidden = true; return; } try { const r = await api('/suggest?q=' + encodeURIComponent(v)); sg.innerHTML = r.length ? r.map(p => `<a role="option" href="#/product/${esc(p.id)}"><i style="background:${esc(p.hex)}"></i>${esc(p.name)}<b>${money(p.price)}</b></a>`).join('') : '<span class="muted">No suggestions</span>'; sg.hidden = false; } catch (_) {} }, 180); });
document.addEventListener('click', e => { if (!e.target.closest('#search')) sg.hidden = true; });
$('#search').onsubmit = e => { e.preventDefault(); sg.hidden = true; location.hash = '#/shop?q=' + encodeURIComponent(si.value.trim()); };

// ---------- assistant ----------
const chat = $('#chat'), log = $('#chat-log');
const say = (who, html) => { log.insertAdjacentHTML('beforeend', `<div class="m m--${who}">${html}</div>`); log.scrollTop = log.scrollHeight; };
$('#chat-fab').onclick = () => { chat.hidden = false; $('#chat-mode').textContent = S.cfg.ai.mode === 'openai' ? 'AI connected' : 'local mode'; if (!log.children.length) say('b', 'Hi! Ask in English, Bangla or Banglish. For example: <i>amar budget 2000 taka, ekta casual outfit suggest koro</i>, <i>show me black oversized t-shirts</i>, or <i>where is my order?</i>'); $('#chat-in').focus(); };
$('#chat-x').onclick = () => (chat.hidden = true);
$('#chat-form').onsubmit = async e => { e.preventDefault(); const i = $('#chat-in'), m = i.value.trim(); if (!m) return; i.value = ''; say('u', esc(m));
  try { const r = await api('/ai/chat', { body: { message: m } }); say('b', esc(r.reply).replace(/\n/g, '<br>') + (r.products.length ? `<div class="mini">${r.products.map(p => `<a href="#/product/${esc(p.id)}"><div>${pimg(p)}</div><span>${esc(p.name)}</span><b>${money(p.finalPrice)}</b></a>`).join('')}</div>` : '') + (r.outfits.length ? r.outfits.map(o => `<a class="mini-o" href="#/ai?tab=budget&max=${o.total}">${o.pieces.map(p => esc(p.name)).join(' + ')}<b>${money(o.total)}</b></a>`).join('') : '')); } catch (er) { say('b', esc(er.message)); } };

boot();
})();

// CSP-safe replacement for inline handlers: [data-scroll] links scroll to an element on the page.
document.addEventListener('click', e => { const t = e.target.closest && e.target.closest('[data-scroll]'); if (!t) return; e.preventDefault(); const el = document.getElementById(t.dataset.scroll); if (el) el.scrollIntoView({ behavior: 'smooth' }); });
