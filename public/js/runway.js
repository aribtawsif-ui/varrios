/* <runway-section>: the VARRIOS "Try the Look." hero.
   3D ring carousel (spring physics, depth blur), progress ticks, drag/view cursor,
   "View look" popup with numbered pins, and an "In this look" panel wired to the real cart. */
(function () {
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), TAU = Math.PI * 2;
  const money = n => '\u09f3' + Number(n).toLocaleString('en-US');
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ARROW_L = '<svg width="26" height="14" viewBox="0 0 26 14" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M25 7H1M7 1L1 7l6 6"/></svg>';
  const ARROW_R = '<svg width="26" height="14" viewBox="0 0 26 14" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1 7h24M19 1l6 6-6 6"/></svg>';
  const PLAY = '<svg class="i-play" width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4.5v15l12.5-7.5z"/></svg>';
  const PAUSE = '<svg class="i-pause" width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6.5 4.5h3.5v15H6.5zM14 4.5h3.5v15H14z"/></svg>';
  const PLUS = '<svg class="i-plus" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.3" aria-hidden="true"><path d="M12 4v16M4 12h16"/></svg>';
  const CHECK = '<svg class="i-check" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M4.5 12.5l5 5L19.5 7"/></svg>';
  const PINS = [[50, 30], [48, 62], [46, 94]];

  class RunwaySection extends HTMLElement {
    connectedCallback() {
      if (this._init) return; this._init = true;
      const D = (this.D = window.VARRIOS_RUNWAY), L = (this.looks = D.looks);
      this.n = L.length; this.N = 12; this.index = 0; this.target = 0; this.cur = -1.15; this.vel = 0; this.fs = 1.08;
      this.reduce = matchMedia('(prefers-reduced-motion: reduce)').matches; if (this.reduce) this.cur = 0;
      this.playing = !this.reduce; this.sel = L.map(l => l.pieces.map(p => { const r = D.recSize(p); return r && p.stock[r] > 0 ? r : p.category === 'accessories' ? 'One size' : null; }));
      this.build(); this.bind(); this.measure(); this.setIndex(0, true); this.visible = true;
      this.io = new IntersectionObserver(e => { this.visible = e[0].isIntersecting; if (this.visible) this.kick(); this.schedule(); }); this.io.observe(this);
      this.ro = new ResizeObserver(() => { this.measure(); this.kick(); }); this.ro.observe(this.stage);
      this.kick(); this.schedule();
    }
    disconnectedCallback() { cancelAnimationFrame(this.raf); clearTimeout(this.timer); this.io && this.io.disconnect(); this.ro && this.ro.disconnect(); document.removeEventListener('visibilitychange', this._vis); }

    build() {
      const L = this.looks, pad = n => String(n + 1).padStart(2, '0');
      this.innerHTML = `<div class="rw__sticky"><div class="rw__grid"><div class="rw__left">
        <div class="rw__head"><div class="rw__intro"><h2 class="rw__title">Try the Look.</h2><p class="rw__sub">Six looks from shops across Bangladesh. Tap a look, tap a pin, add the whole outfit. One bag, one delivery charge.</p></div><span class="rw__sr" aria-live="polite" aria-atomic="true" data-live></span></div>
        <div class="rw__stage" tabindex="0" role="region" aria-roledescription="carousel" aria-label="Try the Look. Use arrow keys or swipe to change look">
          <div class="rw__mark" aria-hidden="true">VARRIOS</div><div class="rw__spot" aria-hidden="true"></div>
          <div class="rw__actors">${Array.from({ length: this.N }, (_, a) => { const l = L[a % this.n]; return `<div class="rw__model" data-i="${a}" aria-hidden="true"><span class="rw__shadow"></span><div class="rw__figure">${l.image ? `<img src="${esc(l.image)}" alt="" draggable="false">` : window.Art.figure(l)}<button class="rw__hit" tabindex="-1" aria-label="Look ${pad(a % this.n)}: ${esc(l.name)}"></button></div></div>`; }).join('')}</div>
          <span class="rw__sweep"></span><span class="rw__cursor"><span class="rw__cursor-in"><span class="rw__cursor-drag">Drag</span><span class="rw__cursor-view">View</span></span></span></div>
        <div class="rw__controls"><button class="rw__icon" data-prev aria-label="Previous look">${ARROW_L}</button>
          <div class="rw__ticks">${L.map((l, i) => `<button class="rw__tick" data-tick="${i}" aria-current="false" aria-label="Look ${pad(i)}: ${esc(l.name)}"><span class="rw__tick-bar"></span><span class="rw__tick-label">${pad(i)}<span class="rw__tick-name">&nbsp;&nbsp;${esc(l.name)}</span></span></button>`).join('')}</div>
          <button class="rw__icon rw__auto" data-auto aria-pressed="false" aria-label="Autoplay">${PLAY}${PAUSE}</button><button class="rw__icon" data-next aria-label="Next look">${ARROW_R}</button></div>
        <div class="rw__lb" hidden role="dialog" aria-modal="true" aria-label="View look"></div></div>
        <aside class="rw__panel"><div class="rw__panel-head"><h3 class="rw__panel-title">In this look</h3><span class="rw__label" data-pieces></span></div>
          ${L.map((l, i) => this.panelHTML(l, i)).join('')}</aside></div></div>`;
      this.stage = this.querySelector('.rw__stage'); this.actors = this.querySelector('.rw__actors'); this.bodies = [...this.querySelectorAll('.rw__model')]; this.lb = this.querySelector('.rw__lb');
      this.blurs = this.bodies.map(() => -1);
    }
    panelHTML(l, i) {
      const D = this.D, list = l.pieces.reduce((a, p) => a + p.finalPrice, 0), disc = Math.round(list * (1 - D.discount / 100));
      return `<div class="rw__look-panel" data-panel="${i}" hidden><div class="rw__mhead"><span class="rw__mhead-title">${esc(l.name)}</span><span class="rw__label">${l.pieces.length} pieces</span></div>
        <p class="rw__desc">${esc(l.desc)}</p>
        <ul class="rw__items" role="list">${l.pieces.map((p, k) => `<li class="rw__item" data-card="${k}" style="--i:${k}">
          <a class="rw__media" href="#/product/${p.id}" tabindex="-1" aria-hidden="true">${p.image ? `<img src="${esc(p.image)}" alt="" loading="lazy">` : window.Art.product(p.type, p.hex, p.name)}<span class="rw__num">${k + 1}</span></a>
          <div class="rw__info"><span class="rw__type">${esc(p.shop.name)}</span><a class="rw__name" href="#/product/${p.id}">${esc(p.name)}</a>
          <span class="rw__price"><span>${money(p.finalPrice)}</span>${p.disc ? `<s>${money(p.price)}</s>` : ''}</span></div>
          <button class="rw__add" data-add="${k}" aria-expanded="false" aria-label="Choose size: ${esc(p.name)}">${PLUS}${CHECK}</button>
          <div class="rw__picker" hidden><div class="rw__sizes">${Object.entries(p.stock).map(([s, q]) => `<button class="rw__size${this.sel[i][k] === s ? ' is-on' : ''}" data-size="${esc(s)}" ${q > 0 ? '' : 'disabled'}>${esc(s)}</button>`).join('')}</div>
          <button class="rw__go" data-go="${k}">Add to bag</button><span class="rw__rec" data-rec="${k}"></span></div></li>`).join('')}</ul>
        <div class="rw__bundle"><div><div class="rw__bundle-title">Complete the look</div><div class="rw__bundle-sub">${l.pieces.length} pieces \u00b7 ${D.discount}% off together \u00b7 one delivery charge</div></div>
          <div class="rw__bundle-price"><s>${money(list)}</s><b>${money(disc)}</b></div><button class="rw__cta" data-all>Add full look to bag</button></div></div>`;
    }

    bind() {
      const q = s => this.querySelector(s), st = this.stage;
      q('[data-prev]').onclick = () => this.step(-1); q('[data-next]').onclick = () => this.step(1);
      q('[data-auto]').onclick = () => { this.playing = !this.playing; this.syncAuto(); this.schedule(); };
      this.querySelectorAll('[data-tick]').forEach(b => (b.onclick = () => this.goLook(+b.dataset.tick)));
      this.bodies.forEach(b => (b.querySelector('.rw__hit').onclick = () => { if (this.dragged) return; const a = +b.dataset.i, d = ((a - Math.round(this.target)) % this.N + this.N + 6) % this.N - 6; if (d === 0) this.openLook(); else { this.target = Math.round(this.target) + d; this.after(); } }));
      st.addEventListener('keydown', e => { if (e.key === 'ArrowRight') { this.step(1); e.preventDefault(); } else if (e.key === 'ArrowLeft') { this.step(-1); e.preventDefault(); } else if (e.key === 'Enter') this.openLook(); else if (e.key === 'Home') this.goLook(0); else if (e.key === 'End') this.goLook(this.n - 1); });
      let sx = 0, base = 0, down = false, wheelAt = 0;
      st.addEventListener('pointerdown', e => { if (e.button) return; down = true; this.dragged = false; sx = e.clientX; base = this.target; this.pdown = true; });
      window.addEventListener('pointermove', this._pm = e => { if (!down) return; const dx = e.clientX - sx; if (Math.abs(dx) > 6 && !this.dragged) { this.dragged = true; this.dragging = true; this.cursor && this.cursor.classList.add('is-down'); } if (this.dragged) { this.target = base - dx / Math.max(120, this.W * 0.3); this.kick(); } });
      window.addEventListener('pointerup', this._pu = () => { if (!down) return; down = false; this.dragging = false; this.cursor && this.cursor.classList.remove('is-down'); if (this.dragged) { this.target = Math.round(this.target); this.after(); setTimeout(() => (this.dragged = false), 60); } });
      st.addEventListener('wheel', e => { if (Math.abs(e.deltaX) > Math.abs(e.deltaY) && Math.abs(e.deltaX) > 30 && Date.now() - wheelAt > 600) { wheelAt = Date.now(); this.step(e.deltaX > 0 ? 1 : -1); e.preventDefault(); } }, { passive: false });
      this.cursor = q('.rw__cursor');
      if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
        st.addEventListener('pointermove', e => { const r = st.getBoundingClientRect(); this.cursor.style.transform = `translate(${e.clientX - r.left}px,${e.clientY - r.top}px)`; this.cursor.classList.add('is-on'); const m = e.target.closest('.rw__model'); this.cursor.classList.toggle('is-view', !!m && ((+m.dataset.i - Math.round(this.target)) % this.N + this.N) % this.N === 0); });
        st.addEventListener('pointerleave', () => this.cursor.classList.remove('is-on'));
      } else this.cursor.remove();
      this.querySelectorAll('.rw__look-panel').forEach(pn => {
        const i = +pn.dataset.panel;
        pn.querySelectorAll('.rw__item').forEach(li => {
          const k = +li.dataset.card, p = this.looks[i].pieces[k], pk = li.querySelector('.rw__picker'), ad = li.querySelector('.rw__add');
          ad.onclick = () => { if (p.category === 'accessories') return this.addOne(i, k, li); const open = pk.hidden; this.closePickers(pn); pk.hidden = !open; ad.setAttribute('aria-expanded', String(open)); if (open) this.showRec(i, k, li); };
          pk.querySelectorAll('[data-size]').forEach(sb => (sb.onclick = () => { this.sel[i][k] = sb.dataset.size; pk.querySelectorAll('[data-size]').forEach(x => x.classList.toggle('is-on', x === sb)); }));
          pk.querySelector('[data-go]').onclick = () => { if (!this.sel[i][k]) return window.toast('Pick a size for: ' + p.name); this.addOne(i, k, li); };
          li.onmouseenter = () => this.hot(i, k, true); li.onmouseleave = () => this.hot(i, k, false);
        });
        pn.querySelector('[data-all]').onclick = () => this.addAll(i, pn);
      });
      this._vis = () => { this.kick(); this.schedule(); }; document.addEventListener('visibilitychange', this._vis);
      this.syncAuto();
    }
    closePickers(pn) { pn.querySelectorAll('.rw__picker').forEach(x => (x.hidden = true)); pn.querySelectorAll('.rw__add').forEach(x => x.setAttribute('aria-expanded', 'false')); }
    showRec(i, k, li) { const p = this.looks[i].pieces[k], r = this.D.recSize(p, true), el = li.querySelector('[data-rec]'); el.textContent = r && r.size ? `Suggested for you: ${r.size} (${r.confidence} confidence)` : r && r.reason ? r.reason : ''; }
    hot(i, k, on) { const pn = this.querySelector(`[data-panel="${i}"]`); pn.querySelectorAll('.rw__item').forEach(li => li.classList.toggle('is-hot', on && +li.dataset.card === k)); }
    addOne(i, k, li) { const p = this.looks[i].pieces[k], size = this.sel[i][k]; if (!size) return window.toast('Pick a size for: ' + p.name); this.D.onAdd(p, size); const b = li.querySelector('.rw__add'); b.classList.add('is-added'); setTimeout(() => b.classList.remove('is-added'), 1600); li.querySelector('.rw__picker').hidden = true; b.setAttribute('aria-expanded', 'false'); }
    addAll(i, pn) {
      const ps = this.looks[i].pieces, miss = ps.filter((p, k) => !this.sel[i][k]);
      if (miss.length) { window.toast('Pick a size for: ' + miss.map(p => p.name).join(', ')); pn.querySelectorAll('.rw__item').forEach(li => { if (!this.sel[i][+li.dataset.card]) { li.querySelector('.rw__picker').hidden = false; this.showRec(i, +li.dataset.card, li); } }); return; }
      this.D.onAddAll(ps.map((p, k) => ({ product: p, size: this.sel[i][k] })), i);
    }

    // ---- state ----
    setIndex(i, silent) {
      this.index = ((i % this.n) + this.n) % this.n; const l = this.looks[this.index], pad = n => String(n + 1).padStart(2, '0');
      this.querySelectorAll('.rw__tick').forEach((t, k) => { t.setAttribute('aria-current', String(k === this.index)); t.classList.toggle('is-past', k < this.index); });
      this.querySelectorAll('.rw__look-panel').forEach(pn => { const on = +pn.dataset.panel === this.index; pn.hidden = !on; if (on) { pn.classList.remove('is-in'); void pn.offsetWidth; pn.classList.add('is-in'); } });
      this.querySelector('[data-pieces]').textContent = l.pieces.length + ' pieces'; this.querySelector('[data-live]').textContent = `Look ${this.index + 1}: ${l.name}`;
      if (!silent && !this.reduce) { this.stage.classList.remove('is-sweep'); void this.stage.offsetWidth; this.stage.classList.add('is-sweep'); }
      this.restartBar();
    }
    restartBar() { const t = this.querySelector('.rw__tick[aria-current="true"] .rw__tick-bar'); if (!t) return; t.classList.remove('is-run'); void t.offsetWidth; if (this.playing) t.classList.add('is-run'); }
    syncAuto() { const b = this.querySelector('[data-auto]'); b.classList.toggle('is-playing', this.playing); b.setAttribute('aria-pressed', String(this.playing)); b.setAttribute('aria-label', this.playing ? 'Pause autoplay' : 'Play autoplay'); this.classList.toggle('is-autoplay', this.playing); this.restartBar(); }
    step(d) { this.target = Math.round(this.target) + d; this.after(); }
    goLook(i) { const d = ((i - this.index) % this.n + this.n + this.n / 2) % this.n - this.n / 2; this.target = Math.round(this.target) + d; this.after(); }
    after() { this.setIndex(Math.round(this.target)); this.kick(); this.schedule(); }
    schedule() {
      clearTimeout(this.timer); if (!this.playing || !this.visible || document.hidden || !this.lb.hidden) return;
      this.timer = setTimeout(() => { if (!this.dragging) this.step(1); else this.schedule(); }, 5000);
    }

    // ---- geometry ----
    measure() {
      const r = this.stage.getBoundingClientRect(); this.W = r.width || 1; this.H = r.height || 1; this.mobile = this.W < 750;
      this.modelH = Math.max(200, Math.round((this.H - 34 - 18) / this.fs)); this.stage.style.setProperty('--rw-model-h', this.modelH + 'px'); this.bw = this.modelH * 0.5625;
    }
    kick() { if (this.running || !this.isConnected) return; this.running = true; this.last = performance.now(); this.raf = requestAnimationFrame(t => this.tick(t)); }
    tick(t) {
      const dt = Math.min(0.034, (t - this.last) / 1000 || 1 / 60); this.last = t; const K = 95, C = 2 * Math.sqrt(K);
      if (!this.dragging || true) { const h = dt / 3; for (let s = 0; s < 3; s++) { const acc = -K * (this.cur - this.target) - C * this.vel; this.vel += acc * h; this.cur += this.vel * h; } }
      if (Math.abs(this.cur - this.target) <= 0.0005 && Math.abs(this.vel) <= 0.0005) { this.cur = this.target; this.vel = 0; }
      this.render();
      if ((this.cur !== this.target || this.dragging) && this.visible && !document.hidden) this.raf = requestAnimationFrame(t2 => this.tick(t2)); else this.running = false;
    }
    render() {
      const W = this.W, H = this.H, mob = this.mobile, cx = 0.5 * W, R = (mob ? 0.72 : 0.62) * W, P = (mob ? 1.9 : 1.65) * W, floor = H - 34, horizon = 0.36 * H, step = TAU / this.N, fs = this.fs;
      this.bodies.forEach((el, a) => {
        let phi = (((a - this.cur) * step) % TAU + TAU) % TAU; if (phi > Math.PI) phi -= TAU;
        const z = R * (1 - Math.cos(phi)), persp = P / (P + z), sl = Math.abs(phi) / step, scale = persp * (1 + (fs - 1) * clamp(1 - sl, 0, 1)), x = cx + R * Math.sin(phi) * persp, feet = horizon + (floor - horizon) * persp, bottom = H - feet;
        const blur = sl <= 1 ? 1.8 * sl : Math.min(1.8 + (sl - 1) * 2, 6.5); let op = clamp((Math.cos(phi) + 0.55) / 0.3, 0, 1);
        const w = this.bw * scale; if (x + w / 2 < -4 || x - w / 2 > W + 4) op = 0;
        const s = el.style; s.transform = `translate3d(${x.toFixed(1)}px,${-bottom.toFixed(1)}px,0) translateX(-50%) scale(${scale.toFixed(4)})`; s.opacity = op.toFixed(3); s.zIndex = Math.round(scale * 1000); s.visibility = op < 0.01 ? 'hidden' : 'visible'; s.pointerEvents = op < 0.5 ? 'none' : 'auto';
        const b = Math.round(blur * 10) / 10; if (this.blurs[a] !== b) { this.blurs[a] = b; s.filter = b > 0.05 ? `blur(${b}px)` : ''; }
      });
    }

    // ---- "View look" popup ----
    openLook() {
      const i = this.index, l = this.looks[i], lb = this.lb; clearTimeout(this.timer);
      lb.innerHTML = `<div class="rw__lb-bar"><span class="rw__label">Look ${String(i + 1).padStart(2, '0')} / ${String(this.n).padStart(2, '0')}</span><span class="rw__chip">${esc(l.name)}</span><button class="rw__x" aria-label="Close look">\u00d7</button></div>
        <div class="rw__lb-stage"><div class="rw__lb-fig">${l.image ? `<img src="${esc(l.image)}" alt="">` : window.Art.figure(l)}${l.pieces.map((p, k) => `<button class="rw__pin" data-pin="${k}" style="left:${PINS[k][0]}%;top:${PINS[k][1]}%;--pi:${k}" aria-label="${k + 1}: ${esc(p.name)}"><span class="rw__pin-dot">${k + 1}</span><span class="rw__tip">${esc(p.name)}<b>${money(p.finalPrice)}</b></span></button>`).join('')}</div></div>
        <p class="rw__lb-hint">Tap a pin to see the piece. It highlights in the panel.</p>`;
      lb.hidden = false; lb.classList.add('is-open'); this._prevFocus = document.activeElement; lb.querySelector('.rw__x').focus();
      lb.querySelector('.rw__x').onclick = () => this.closeLook();
      lb.onkeydown = e => { if (e.key === 'Escape') this.closeLook(); };
      lb.querySelectorAll('.rw__pin').forEach(pb => (pb.onclick = () => { lb.querySelectorAll('.rw__pin').forEach(x => x.classList.toggle('is-active', x === pb)); const k = +pb.dataset.pin; const pn = this.querySelector(`[data-panel="${i}"]`); pn.querySelectorAll('.rw__item').forEach(li => li.classList.toggle('is-hot', +li.dataset.card === k)); const li = pn.querySelector(`[data-card="${k}"]`); li.scrollIntoView({ block: 'nearest', behavior: this.reduce ? 'auto' : 'smooth' }); }));
    }
    closeLook() { this.lb.classList.remove('is-open'); this.lb.hidden = true; this.querySelectorAll('.rw__item.is-hot').forEach(x => x.classList.remove('is-hot')); this._prevFocus && this._prevFocus.focus && this._prevFocus.focus(); this.schedule(); }
  }
  if (!customElements.get('runway-section')) customElements.define('runway-section', RunwaySection);
})();
