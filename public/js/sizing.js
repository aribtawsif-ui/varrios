/* VARRIOS size engine. Shared by the server (require) and the browser (<script>).
   Compares a customer's saved measurements with the SELLER'S OWN size chart. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Sizing = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const dist = (v, r) => (v < r[0] ? r[0] - v : v > r[1] ? v - r[1] : 0);

  function recommend(p, prof) {
    prof = prof || {};
    const stock = p.stock || {};
    const out = { size: null, confidence: 'none', reason: '', available: Object.keys(stock).filter(s => stock[s] > 0), missing: [], note: '' };

    if (p.category === 'accessories') { out.size = 'One size'; out.confidence = 'high'; out.reason = 'One-size item.'; return out; }

    if (p.category === 'footwear') {
      if (!prof.shoeEU) { out.missing.push('shoe size (EU)'); out.reason = 'Add your shoe size (EU) to get a recommendation.'; return out; }
      const sizes = out.available.map(Number).sort((a, b) => a - b);
      if (!sizes.length) { out.reason = 'Sold out in every size.'; return out; }
      const near = sizes.reduce((a, b) => (Math.abs(b - prof.shoeEU) < Math.abs(a - prof.shoeEU) ? b : a));
      out.size = String(near);
      out.confidence = near === Number(prof.shoeEU) ? 'high' : Math.abs(near - prof.shoeEU) <= 1 ? 'medium' : 'low';
      out.reason = near === Number(prof.shoeEU)
        ? `Your EU ${prof.shoeEU} is in stock. Footwear sizing still varies by brand; check the seller's note.`
        : `EU ${prof.shoeEU} is not in stock, so EU ${near} is the closest available.`;
      return out;
    }

    const chart = p.sizeChart || [];
    if (!chart.length) { out.missing.push('seller size chart'); out.reason = 'This seller has not published a size chart, so we cannot recommend a size.'; return out; }
    const k1 = p.category === 'bottoms' ? 'waist' : 'chest';
    const k2 = p.category === 'bottoms' ? 'hips' : 'shoulder';
    if (!prof[k1]) { out.missing.push(k1); out.reason = `Add your ${k1} measurement to get a recommendation.`; return out; }
    const useK2 = !!(prof[k2] && chart[0][k2]);
    if (!useK2) out.missing.push(k2 + ' (optional, raises confidence)');

    let best = 0, bd = Infinity;
    chart.forEach((r, i) => {
      const d = dist(prof[k1], r[k1]) + (useK2 ? 0.5 * dist(prof[k2], r[k2]) : 0);
      if (d < bd || (d === bd && prof[k1] >= r[k1][0])) { bd = d; best = i; }
    });
    let idx = best, fit = '';
    if (prof.fit === 'oversized' && idx < chart.length - 1) { idx++; fit = ' You prefer an oversized fit, so we sized up one.'; }
    else if (prof.fit === 'slim' && idx > 0 && prof[k1] <= chart[idx][k1][0] + 1) { idx--; fit = ' You prefer a slim fit, so we sized down one.'; }

    let size = chart[idx].size;
    out.confidence = bd === 0 ? (useK2 ? 'high' : 'medium') : bd <= 2 ? 'medium' : 'low';
    out.reason = `Your ${k1} ${prof[k1]} cm sits ${bd === 0 ? 'inside' : 'close to'} this seller's ${chart[best].size} range (${chart[best][k1][0]}-${chart[best][k1][1]} cm).${fit}`;

    if (stock[size] !== undefined && stock[size] <= 0) {
      const alt = chart.map((r, i) => ({ s: r.size, i })).filter(x => stock[x.s] > 0).sort((a, b) => Math.abs(a.i - idx) - Math.abs(b.i - idx))[0];
      out.note = alt ? `${size} is sold out. ${alt.s} is the nearest size in stock.` : 'Sold out in every size.';
      size = alt ? alt.s : null;
      if (out.confidence === 'high') out.confidence = 'medium';
    }
    out.size = size;
    return out;
  }
  return { recommend };
});
