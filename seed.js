// DEMO DATA ONLY. Every shop, product, price and rating below is invented for the demo.
// Sellers replace it with real listings through the seller dashboard.
const CAT = { tee: 'tops', shirt: 'tops', hoodie: 'tops', panjabi: 'traditional', kameez: 'traditional', jeans: 'bottoms', trouser: 'bottoms', sneakers: 'footwear', sandals: 'footwear', bag: 'accessories', watch: 'accessories' };

const SHOPS = [
  [1, 'Rongdhonu Panjabi House', 'Mohammadpur', 'physical', 0],
  [2, 'Dhanmondi Denim Lab', 'Dhanmondi', 'physical', 0],
  [3, 'Banani Street Club', 'Banani', 'online brand', -2],
  [4, 'Uttara Footwork', 'Uttara', 'physical', 0],
  [5, 'Gulshan Modest', 'Gulshan', 'independent', 2],
  [6, 'Mirpur Basics', 'Mirpur', 'online brand', -1],
];

// key, shop, type, name, price, hex, colour, gender, discount%, rating, tags
const P = [
  ['panjabi-ivory', 1, 'panjabi', 'Ivory Cotton Panjabi', 2890, '#EFE6D2', 'Ivory', 'm', 10, 4.8, 'eid festive traditional'],
  ['panjabi-navy', 1, 'panjabi', 'Navy Embroidered Panjabi', 3490, '#1F2D4D', 'Navy', 'm', 0, 4.6, 'eid festive formal'],
  ['panjabi-sage', 1, 'panjabi', 'Sage Linen Panjabi', 2590, '#9CAF88', 'Sage', 'm', 15, 4.5, 'eid casual traditional'],
  ['pyjama-cream', 1, 'trouser', 'Cream Cotton Pyjama', 1190, '#F1E9D8', 'Cream', 'm', 0, 4.4, 'eid traditional festive'],
  ['sandals-tan', 1, 'sandals', 'Tan Leather Kolhapuri Sandals', 1490, '#B07B4F', 'Tan', 'u', 10, 4.5, 'eid traditional casual'],
  ['tee-white', 3, 'tee', 'Essential Heavy Tee', 699, '#F5F4EF', 'White', 'u', 0, 4.6, 'casual campus street'],
  ['tee-black', 3, 'tee', 'Oversized Graphic Tee', 899, '#1A1A1A', 'Black', 'u', 20, 4.7, 'street casual campus'],
  ['tee-sage', 6, 'tee', 'Everyday Crew Tee', 549, '#A9B79A', 'Sage', 'u', 0, 4.2, 'casual campus'],
  ['tee-rust', 6, 'tee', 'Rust Boxy Tee', 649, '#B5502B', 'Rust', 'u', 10, 4.3, 'casual street'],
  ['shirt-sky', 6, 'shirt', 'Sky Oxford Shirt', 1490, '#A9C8E8', 'Sky Blue', 'm', 10, 4.5, 'formal office casual'],
  ['shirt-white', 6, 'shirt', 'Classic White Formal Shirt', 1690, '#FAFAF8', 'White', 'm', 0, 4.6, 'formal office'],
  ['shirt-sage-os', 3, 'shirt', 'Oversized Sage Shirt', 1790, '#9FB08E', 'Sage', 'u', 0, 4.4, 'casual weekend street'],
  ['hoodie-olive', 3, 'hoodie', 'Olive Heavy Hoodie', 2090, '#5B6B3A', 'Olive', 'u', 15, 4.7, 'street casual winter'],
  ['hoodie-black', 3, 'hoodie', 'Black Zip Hoodie', 2290, '#1B1B1B', 'Black', 'u', 0, 4.6, 'street winter'],
  ['hoodie-grey', 6, 'hoodie', 'Heather Grey Hoodie', 1590, '#B8B8B8', 'Heather Grey', 'u', 25, 4.3, 'casual campus winter'],
  ['jeans-light', 2, 'jeans', 'Light Wash Wide Jeans', 2190, '#8FB1D4', 'Light Blue', 'u', 10, 4.6, 'campus casual weekend'],
  ['jeans-dark', 2, 'jeans', 'Dark Indigo Straight Jeans', 2490, '#26364F', 'Indigo', 'u', 0, 4.7, 'weekend casual party'],
  ['jeans-black', 2, 'jeans', 'Black Slim Jeans', 2290, '#1E1E20', 'Black', 'm', 15, 4.4, 'party street'],
  ['trouser-cargo', 3, 'trouser', 'Wide Brown Trousers', 1890, '#7A5C3E', 'Brown', 'u', 0, 4.4, 'street casual'],
  ['trouser-charcoal', 6, 'trouser', 'Charcoal Formal Trousers', 1790, '#3B3E45', 'Charcoal', 'm', 10, 4.5, 'formal office'],
  ['palazzo-black', 5, 'trouser', 'Black Cotton Palazzo', 1290, '#202020', 'Black', 'f', 0, 4.5, 'evening modest traditional'],
  ['kameez-maroon', 5, 'kameez', 'Maroon Embroidered Kameez', 3690, '#7A1E2C', 'Maroon', 'f', 10, 4.8, 'eid evening festive'],
  ['kameez-teal', 5, 'kameez', 'Teal Printed Kameez', 2790, '#1F6F73', 'Teal', 'f', 0, 4.6, 'casual modest campus'],
  ['kameez-blush', 5, 'kameez', 'Blush Georgette Kameez', 3290, '#E8C4C0', 'Blush', 'f', 20, 4.5, 'eid party festive'],
  ['sneakers-white', 4, 'sneakers', 'White Court Sneakers', 2490, '#F4F4F2', 'White', 'u', 10, 4.7, 'campus casual street'],
  ['sneakers-grey', 4, 'sneakers', 'Grey Runner Sneakers', 2890, '#8D9097', 'Grey', 'u', 0, 4.5, 'street casual'],
  ['sneakers-black', 4, 'sneakers', 'Black Leather Sneakers', 3290, '#1C1C1C', 'Black', 'm', 15, 4.6, 'formal office party'],
  ['sneakers-cream', 4, 'sneakers', 'Cream Canvas Sneakers', 1990, '#EDE3CF', 'Cream', 'u', 0, 4.3, 'weekend casual'],
  ['sandals-gold', 4, 'sandals', 'Gold Strap Sandals', 1290, '#C9A24A', 'Gold', 'f', 10, 4.4, 'evening party eid'],
  ['sandals-black', 4, 'sandals', 'Black Everyday Sandals', 990, '#222222', 'Black', 'u', 0, 4.2, 'casual campus'],
  ['bag-tote', 5, 'bag', 'Canvas Everyday Tote', 1190, '#CDBFA6', 'Sand', 'f', 0, 4.3, 'campus casual'],
  ['bag-black', 6, 'bag', 'Black Crossbody Bag', 1590, '#1E1E1E', 'Black', 'u', 10, 4.5, 'street party'],
  ['watch-classic', 3, 'watch', 'Classic Steel Watch', 2290, '#8A6A3B', 'Bronze', 'u', 0, 4.6, 'formal party office'],
  ['watch-black', 3, 'watch', 'Matte Black Watch', 1890, '#2A2A2A', 'Black', 'm', 20, 4.4, 'street casual'],
  ['tee-navy', 6, 'tee', 'Navy Pocket Tee', 599, '#27395F', 'Navy', 'u', 0, 4.1, 'casual campus'],
  ['trouser-beige', 6, 'trouser', 'Beige Chino', 1590, '#CDB89A', 'Beige', 'm', 10, 4.3, 'office casual weekend'],
  ['trouser-basic', 6, 'trouser', 'Basic Stone Trousers', 790, '#9C9588', 'Stone', 'u', 10, 4.1, 'campus casual office'],
  ['jeans-value', 2, 'jeans', 'Everyday Blue Denim', 899, '#4B6A93', 'Blue', 'u', 5, 4.2, 'campus casual weekend'],
  ['sandals-slide', 4, 'sandals', 'Soft Everyday Slides', 449, '#3A3A3C', 'Charcoal', 'u', 0, 4.0, 'casual campus weekend'],
];

const LOOKS = [
  { name: 'The Eid Edit', desc: 'Ivory panjabi, cream pyjama, tan sandals.', fig: { body: 'm', skin: '#C99A76', hair: '#1b1b1b', hairStyle: 'short' }, pieces: ['panjabi-ivory', 'pyjama-cream', 'sandals-tan'] },
  { name: 'Campus Casual', desc: 'A clean white tee and relaxed wide denim.', fig: { body: 'm', skin: '#A9744E', hair: '#17120f', hairStyle: 'curly' }, pieces: ['tee-white', 'jeans-light', 'sneakers-white'] },
  { name: 'Street Edit', desc: 'Olive knit, wide trousers, grounded palette.', fig: { body: 'm', skin: '#8E5B3C', hair: '#111', hairStyle: 'short' }, pieces: ['hoodie-olive', 'trouser-cargo', 'sneakers-grey'] },
  { name: 'Dhaka Evening', desc: 'Maroon kameez, black palazzo, gold sandals.', fig: { body: 'f', skin: '#C08A66', hair: '#150f0c', hairStyle: 'long' }, pieces: ['kameez-maroon', 'palazzo-black', 'sandals-gold'] },
  { name: 'Formal Friday', desc: 'Sky shirt, charcoal trousers, black sneakers.', fig: { body: 'm', skin: '#D1A582', hair: '#222', hairStyle: 'short' }, pieces: ['shirt-sky', 'trouser-charcoal', 'sneakers-black'] },
  { name: 'Weekend Denim', desc: 'Oversized sage shirt, indigo denim, cream canvas.', fig: { body: 'f', skin: '#B07F5A', hair: '#1a1210', hairStyle: 'bun' }, pieces: ['shirt-sage-os', 'jeans-dark', 'sneakers-cream'] },
];

function rng(seed) { let h = 1779033703 ^ seed.length; for (let i = 0; i < seed.length; i++) { h = Math.imul(h ^ seed.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); } return () => { h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; }; }

function colorGroup(hex) {
  const n = parseInt(hex.slice(1), 16), r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  if (l < 0.16) return 'black'; if (l > 0.9 && d < 0.1) return 'white'; if (d < 0.08) return 'grey';
  let h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h = (h * 60 + 360) % 360;
  if (l > 0.78 && d < 0.2) return 'beige';
  if (h < 15 || h >= 340) return l < 0.35 ? 'red' : 'pink'; if (h < 45) return l < 0.5 ? 'brown' : 'beige'; if (h < 70) return 'yellow';
  if (h < 170) return 'green'; if (h < 250) return 'blue'; if (h < 290) return 'purple'; return 'pink';
}

function chart(cat, gender, shift) {
  if (cat === 'bottoms') {
    const b = gender === 'f' ? [['26', [64, 69], [88, 93]], ['28', [69, 74], [93, 98]], ['30', [74, 79], [98, 103]], ['32', [79, 84], [103, 108]], ['34', [84, 89], [108, 113]]]
      : [['28', [71, 76], [89, 94]], ['30', [76, 81], [94, 99]], ['32', [81, 86], [99, 104]], ['34', [86, 91], [104, 109]], ['36', [91, 97], [109, 114]]];
    return b.map(([s, w, h]) => ({ size: s, waist: w.map(v => v + shift), hips: h.map(v => v + shift) }));
  }
  const t = gender === 'f' ? [['S', [80, 88], [35, 37]], ['M', [88, 96], [37, 39]], ['L', [96, 104], [39, 41]], ['XL', [104, 112], [41, 43]]]
    : [['S', [86, 94], [42, 44]], ['M', [94, 102], [44, 46]], ['L', [102, 110], [46, 48]], ['XL', [110, 118], [48, 50]], ['XXL', [118, 126], [50, 52]]];
  return t.map(([s, c, sh]) => ({ size: s, chest: c.map(v => v + shift), shoulder: sh.map(v => v + shift / 2) }));
}

function build(hash) {
  const shops = SHOPS.map(([id, name, area, kind, shift]) => ({ id, name, area, kind, shift, status: 'approved', ownerId: id === 1 ? 'u_seller' : null, commission: 10, demo: true, about: `Demo shop in ${area}, Dhaka.` }));
  const products = P.map(([key, shop, type, name, price, hex, colorName, gender, disc, rating, tags], i) => {
    const category = CAT[type], g = gender === 'u' ? 'm' : gender, shift = SHOPS[shop - 1][4], r = rng(key);
    const sc = (category === 'tops' || category === 'traditional' || category === 'bottoms') ? chart(category, g, shift) : [];
    let sizes = sc.map(x => x.size);
    if (category === 'footwear') sizes = gender === 'f' ? ['36', '37', '38', '39', '40'] : gender === 'm' ? ['40', '41', '42', '43', '44'] : ['38', '39', '40', '41', '42', '43', '44'];
    if (category === 'accessories') sizes = ['One size'];
    const stock = {}; sizes.forEach(s => { stock[s] = r() < 0.12 ? 0 : 2 + Math.floor(r() * 10); });
    return { id: key, shopId: shop, type, category, name, price, disc, hex, colorName, colorGroup: colorGroup(hex), gender, rating, reviewCount: 6 + Math.floor(r() * 90), tags: tags.split(' '), sizeChart: sc, stock, image: null, status: 'approved', createdAt: Date.now() - i * 86400000, demo: true,
      desc: `${name} from ${SHOPS[shop - 1][1]}. Demo listing.` };
  });
  const users = [
    { id: 'u_admin', role: 'admin', name: 'VARRIOS Admin', email: 'admin@varrios.demo', phone: '', pass: hash('Admin@12345'), measurements: {}, addresses: [], wishlist: [], demo: true },
    { id: 'u_seller', role: 'seller', name: 'Demo Seller', email: 'seller@varrios.demo', phone: '01700000001', pass: hash('Seller@12345'), measurements: {}, addresses: [], wishlist: [], demo: true },
    { id: 'u_customer', role: 'customer', name: 'Demo Customer', email: 'customer@varrios.demo', phone: '01700000002', pass: hash('Customer@12345'), measurements: { height: 172, chest: 98, waist: 82, hips: 100, shoulder: 45, inseam: 78, shoeEU: 42, fit: 'regular' }, addresses: [{ name: 'Demo Customer', phone: '01700000002', line: 'House 12, Road 5', area: 'Dhanmondi', city: 'Dhaka' }], wishlist: [], demo: true },
  ];
  return { shops, products, looks: LOOKS, users, sessions: {}, orders: [], reviews: [], audit: [], aiLog: [], chatLog: [],
    config: { fees: { Dhaka: 70, Outside: 130 }, commission: 10, lookDiscount: 10, nearby: [['Dhanmondi', 'Mohammadpur', 'Mirpur'], ['Gulshan', 'Banani', 'Uttara']], hubConsolidation: true } };
}
module.exports = { build, CAT, colorGroup };
