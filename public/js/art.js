/* VARRIOS demo artwork: garments and runway figures drawn as SVG.
   Real sellers upload photos; looks can use transparent cut-outs by setting look.image. */
(function () {
  const cl = (v, a, b) => Math.max(a, Math.min(b, v));
  function shade(hex, a) {
    const n = parseInt(hex.slice(1), 16), f = v => cl(Math.round(a >= 0 ? v + (255 - v) * a : v * (1 + a)), 0, 255);
    return '#' + [n >> 16, (n >> 8) & 255, n & 255].map(f).map(v => v.toString(16).padStart(2, '0')).join('');
  }
  const lum = hex => { const n = parseInt(hex.slice(1), 16); return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255; };

  function product(type, hex, label) {
    const d = shade(hex, -0.22), l = shade(hex, 0.2), bg = shade(hex, lum(hex) > 0.5 ? 0.0 : 0.0), st = `stroke="${d}" stroke-width="1.4" stroke-linejoin="round"`;
    const P = {
      tee: `<path d="M62 40 L84 34 Q100 50 116 34 L138 40 L172 76 L150 96 L138 84 L138 170 L62 170 L62 84 L50 96 L28 76 Z" fill="${hex}" ${st}/><path d="M84 34 Q100 52 116 34" fill="none" ${st}/>`,
      shirt: `<path d="M60 38 L86 30 L100 46 L114 30 L140 38 L174 124 L152 132 L138 94 L138 174 L62 174 L62 94 L48 132 L26 124 Z" fill="${hex}" ${st}/><path d="M86 30 L100 46 L92 56 L78 38Z M114 30 L100 46 L108 56 L122 38Z" fill="${l}" ${st}/><path d="M100 46 V174" ${st} fill="none"/>${[70, 92, 114, 136, 158].map(y => `<circle cx="100" cy="${y}" r="2" fill="${d}"/>`).join('')}`,
      hoodie: `<path d="M72 40 Q100 4 128 40 L128 60 Q100 82 72 60Z" fill="${d}" ${st}/><path d="M60 50 L78 40 Q100 66 122 40 L140 50 L178 134 L156 144 L138 98 L138 172 L62 172 L62 98 L44 144 L22 134 Z" fill="${hex}" ${st}/><path d="M76 130 L124 130 L132 158 L68 158Z" fill="${shade(hex, -0.1)}" ${st}/><path d="M92 62 V92 M108 62 V92" stroke="${l}" stroke-width="2.4" fill="none"/>`,
      panjabi: `<path d="M62 34 L88 28 Q100 42 112 28 L138 34 L170 72 L150 90 L138 78 L138 188 L62 188 L62 78 L50 90 L30 72 Z" fill="${hex}" ${st}/><rect x="97" y="38" width="6" height="74" fill="${d}" opacity=".5"/>${[50, 66, 82, 98].map(y => `<circle cx="100" cy="${y}" r="2.2" fill="${shade(hex, lum(hex) > .5 ? -.5 : .5)}"/>`).join('')}<path d="M62 188 V176 M138 188 V176" ${st}/><path d="M88 28 Q100 42 112 28" fill="none" ${st}/>`,
      kameez: `<path d="M64 32 L88 28 Q100 48 112 28 L136 32 L164 68 L148 86 L138 72 L150 190 L50 190 L62 72 L52 86 L36 68 Z" fill="${hex}" ${st}/><path d="M88 28 Q100 54 112 28" fill="none" stroke="${shade(hex, .45)}" stroke-width="3"/><path d="M52 176 H148" stroke="${shade(hex, .45)}" stroke-width="5"/><path d="M100 54 V96" stroke="${shade(hex, .45)}" stroke-width="2" stroke-dasharray="3 3"/>`,
      jeans: `<path d="M58 22 L142 22 L152 188 L106 188 L100 74 L94 188 L48 188 Z" fill="${hex}" ${st}/><rect x="58" y="22" width="84" height="11" fill="${d}" opacity=".45"/><path d="M64 40 Q76 52 90 40 M136 40 Q124 52 110 40" fill="none" stroke="${l}" stroke-width="1.6" stroke-dasharray="3 2"/><path d="M100 33 V74" ${st} fill="none"/>`,
      trouser: `<path d="M60 22 L140 22 L148 188 L106 188 L100 70 L94 188 L52 188 Z" fill="${hex}" ${st}/><rect x="60" y="22" width="80" height="9" fill="${d}" opacity=".4"/><path d="M76 34 V188 M124 34 V188" stroke="${d}" stroke-width="1" opacity=".5" fill="none"/>`,
      sneakers: `<path d="M22 136 L178 136 L178 150 Q100 160 22 150 Z" fill="#f6f5f1" ${st}/><path d="M26 136 L26 100 Q52 98 68 84 L86 94 Q112 104 152 114 Q178 120 178 136 Z" fill="${hex}" ${st}/><path d="M74 90 L96 100 M82 82 L104 94" ${st} fill="none"/><path d="M120 112 Q150 114 172 124" stroke="${l}" stroke-width="3" fill="none"/>`,
      sandals: `<path d="M26 144 Q100 156 176 142 L172 126 Q100 138 30 126 Z" fill="${d}" ${st}/><path d="M64 128 L96 92 L132 126" fill="none" stroke="${hex}" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/><path d="M64 128 L96 92 L132 126" fill="none" stroke="${l}" stroke-width="2" stroke-linecap="round"/>`,
      bag: `<path d="M72 80 Q72 34 100 34 Q128 34 128 80" fill="none" stroke="${d}" stroke-width="7" stroke-linecap="round"/><path d="M42 78 L158 78 L168 172 L32 172 Z" fill="${hex}" ${st}/><path d="M42 98 H158" stroke="${d}" stroke-width="1.4" opacity=".5"/>`,
      watch: `<rect x="82" y="14" width="36" height="172" rx="8" fill="${d}" ${st}/><circle cx="100" cy="100" r="40" fill="${hex}" ${st}/><circle cx="100" cy="100" r="31" fill="#f4f3ee"/><path d="M100 100 V78 M100 100 L116 108" stroke="#222" stroke-width="3" stroke-linecap="round"/><circle cx="100" cy="100" r="3" fill="#222"/>`,
    };
    return `<svg viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${(label || type).replace(/"/g, '')}"><rect width="200" height="200" fill="${shade(hex, lum(hex) > 0.6 ? -0.06 : 0.9)}"/><ellipse cx="100" cy="190" rx="62" ry="5" fill="#000" opacity=".1"/>${P[type] || P.tee}</svg>`;
  }

  /* Runway figure on a 180x320 canvas (9:16). pieces = [top, bottom, shoes] product objects. */
  function figure(look) {
    const f = look.fig, pcs = look.pieces || [], top = pcs.find(p => p.category === 'tops' || p.category === 'traditional') || { hex: '#ddd', type: 'tee' },
      bot = pcs.find(p => p.category === 'bottoms') || { hex: '#445', type: 'jeans' }, sho = pcs.find(p => p.category === 'footwear') || { hex: '#222', type: 'sneakers' };
    const fem = f.body === 'f', skin = f.skin, sk2 = shade(skin, -0.18), tc = top.hex, tl = shade(tc, -0.2), bc = bot.hex, bl = shade(bc, -0.2), sc = sho.hex;
    const wide = ['jeans-light', 'trouser-cargo', 'palazzo-black', 'jeans-dark'].includes(bot.id) ? 34 : bot.id === 'pyjama-cream' ? 28 : 27;
    const hemY = top.type === 'kameez' ? 226 : top.type === 'panjabi' ? 214 : top.type === 'shirt' || top.type === 'tee' && !fem ? 152 : 146;
    const sw = fem ? 27 : 33, hw = fem ? 29 : 27, long = top.type === 'hoodie' || top.type === 'shirt' || top.type === 'panjabi' || top.type === 'kameez';
    const sandal = sho.type === 'sandals';
    const legs = [-1, 1].map(s => {
      const ix = 90 + s * 3, ox = 90 + s * (hw), bx = 90 + s * wide, by = 286;
      return `<path d="M${ix} 146 L${ox} 146 L${bx} ${by} L${90 + s * 5} ${by} Z" fill="${bc}"/><path d="M${ox} 146 L${bx} ${by}" stroke="${bl}" stroke-width="1.5" fill="none"/>`;
    }).join('');
    const feet = [-1, 1].map(s => {
      const c = 90 + s * (wide - 12), L = s < 0 ? c - 16 : c - 8;
      return sandal ? `<path d="M${L} 286 h26 v6 h-26z" fill="${skin}"/><path d="M${L - 1} 292 h28 v5 h-28z" fill="${sc}"/><path d="M${L + 4} 286 l9 6 l9 -6" stroke="${sc}" stroke-width="3" fill="none"/>`
        : `<path d="M${L - 2} 282 h28 q4 0 4 8 v6 h-34 q-2 0 -2 -6z" fill="${sc}"/><path d="M${L - 3} 294 h37 v4 h-37z" fill="#f4f2ec"/>`;
    }).join('');
    const arms = [-1, 1].map(s => {
      const sx = 90 + s * sw, ex = 90 + s * (sw + 9), len = top.type === 'tee' ? 92 : 150, hy = 150;
      return `<path d="M${sx} 56 L${sx + s * 8} 56 L${ex + s * 4} ${len} L${ex - s * 6} ${len} Z" fill="${tc}"/><path d="M${ex - s * 6} ${len} L${ex + s * 4} ${len} L${ex + s * 3} ${hy + 12} L${ex - s * 5} ${hy + 12}Z" fill="${len < 120 ? skin : tc}"/><ellipse cx="${ex - s}" cy="${hy + 16}" rx="5.5" ry="8" fill="${skin}"/>`;
    }).join('');
    const hair = { short: `<path d="M74 28 Q74 10 90 10 Q106 10 106 28 Q98 20 90 20 Q82 20 74 28Z" fill="${f.hair}"/>`, curly: `<g fill="${f.hair}"><circle cx="76" cy="24" r="8"/><circle cx="86" cy="15" r="9"/><circle cx="98" cy="15" r="9"/><circle cx="106" cy="25" r="8"/></g>`, long: `<path d="M72 30 Q70 8 90 8 Q110 8 108 30 L112 96 L100 96 L100 40 L80 40 L80 96 L68 96Z" fill="${f.hair}"/>`, bun: `<circle cx="90" cy="5" r="9" fill="${f.hair}"/><path d="M74 28 Q74 11 90 11 Q106 11 106 28 Q98 20 90 20 Q82 20 74 28Z" fill="${f.hair}"/>` }[f.hairStyle] || '';
    const dup = top.type === 'kameez' ? `<path d="M${90 - sw} 54 Q90 96 ${90 + sw} 54 L${90 + sw + 4} 60 Q94 112 ${90 - sw - 4} 60Z" fill="${shade(tc, 0.28)}" opacity=".92"/>` : '';
    const hem = top.type === 'kameez' ? `<path d="M${90 - 40} 218 H${90 + 40}" stroke="${shade(tc, .4)}" stroke-width="4"/>` : '';
    const body = top.type === 'kameez' ? `<path d="M${90 - sw} 52 L${90 + sw} 52 L${90 + sw + 4} 100 L${90 + 46} ${hemY} L${90 - 46} ${hemY} L${90 - sw - 4} 100Z" fill="${tc}"/>`
      : top.type === 'panjabi' ? `<path d="M${90 - sw} 52 L${90 + sw} 52 L${90 + sw + 2} ${hemY} L${90 - sw - 2} ${hemY}Z" fill="${tc}"/><path d="M90 56 V96" stroke="${tl}" stroke-width="2"/>`
        : `<path d="M${90 - sw} 52 L${90 + sw} 52 L${90 + sw - 2} ${hemY} L${90 - sw + 2} ${hemY}Z" fill="${tc}"/>${top.type === 'hoodie' ? `<path d="M${90 - sw + 6} ${hemY - 26} h${2 * sw - 12} l4 22 h-${2 * sw - 4}z" fill="${tl}" opacity=".5"/><path d="M76 52 Q90 76 104 52" fill="${tl}" opacity=".6"/>` : top.type === 'shirt' ? `<path d="M90 56 V${hemY}" stroke="${tl}" stroke-width="1.4"/><path d="M80 52 L90 66 L100 52" fill="${shade(tc, .25)}" stroke="${tl}"/>` : `<path d="M80 52 Q90 66 100 52" fill="none" stroke="${tl}" stroke-width="2"/>`}`;
    return `<svg viewBox="0 0 180 320" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${look.name}">
      <ellipse cx="92" cy="298" rx="52" ry="6" fill="#000" opacity=".12"/>${legs}${feet}
      ${top.type === 'kameez' || top.type === 'panjabi' ? '' : ''}${arms}${body}${dup}${hem}
      <rect x="84" y="40" width="12" height="14" rx="5" fill="${sk2}"/>
      <ellipse cx="90" cy="28" rx="14.5" ry="17" fill="${skin}"/>${hair}
      <path d="M85 31 Q90 35 95 31" stroke="${sk2}" stroke-width="1.4" fill="none"/></svg>`;
  }
  window.Art = { product, figure, shade };
})();
