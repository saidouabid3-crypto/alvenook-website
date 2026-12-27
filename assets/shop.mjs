function normalize(s) {
  return String(s ?? '').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
}

export const COMPARE_LIMIT = 3;
export const RECENT_LIMIT = 20;
export const SAVED_COMPARE_LIMIT = 10;
export const FAVORITE_LIMIT = 80;

export const productTypeCopy = {
  es: {
    sunglasses:'Gafas de sol', eyeglasses:'Gafas', chargers:'Cargadores', powerbanks:'Baterías externas',
    bicycles:'Bicicletas', laptops:'Portátiles', computers:'Ordenadores', knives:'Cuchillos y navajas',
    sleepmasks:'Antifaces', wine:'Vino', underwear:'Ropa interior', waterfilters:'Filtros de agua',
    camping:'Camping', belts:'Cinturones', sleeves:'Fundas de portátil', phones:'Móviles',
    headphones:'Auriculares', shoes:'Calzado', furniture:'Muebles', beauty:'Belleza', other:'Otros productos'
  },
  en: {
    sunglasses:'Sunglasses', eyeglasses:'Glasses', chargers:'Chargers', powerbanks:'Power banks',
    bicycles:'Bicycles', laptops:'Laptops', computers:'Computers', knives:'Knives',
    sleepmasks:'Sleep masks', wine:'Wine', underwear:'Underwear', waterfilters:'Water filters',
    camping:'Camping', belts:'Belts', sleeves:'Laptop sleeves', phones:'Phones',
    headphones:'Headphones', shoes:'Shoes', furniture:'Furniture', beauty:'Beauty', other:'Other products'
  },
  fr: {
    sunglasses:'Lunettes de soleil', eyeglasses:'Lunettes', chargers:'Chargeurs', powerbanks:'Batteries externes',
    bicycles:'Vélos', laptops:'Ordinateurs portables', computers:'Ordinateurs', knives:'Couteaux',
    sleepmasks:'Masques de nuit', wine:'Vin', underwear:'Sous-vêtements', waterfilters:'Filtres à eau',
    camping:'Camping', belts:'Ceintures', sleeves:'Housses d’ordinateur', phones:'Téléphones',
    headphones:'Écouteurs', shoes:'Chaussures', furniture:'Meubles', beauty:'Beauté', other:'Autres produits'
  },
  ar: {
    sunglasses:'نظارات شمسية', eyeglasses:'نظارات', chargers:'شواحن', powerbanks:'بطاريات محمولة',
    bicycles:'دراجات', laptops:'حواسيب محمولة', computers:'حواسيب', knives:'سكاكين',
    sleepmasks:'أقنعة نوم', wine:'نبيذ', underwear:'ملابس داخلية', waterfilters:'فلاتر ماء',
    camping:'تخييم', belts:'أحزمة', sleeves:'حقائب حاسوب', phones:'هواتف',
    headphones:'سماعات', shoes:'أحذية', furniture:'أثاث', beauty:'جمال', other:'منتجات أخرى'
  }
};

const TYPE_RULES = [
  ['sunglasses', /sunglasses|gafas de sol|lunettes de soleil/],
  ['eyeglasses', /eyeglasses|vision care|\bgafas\b|\bglasses\b|lunettes(?! de soleil)/],
  ['powerbanks', /power ?bank|batterie externe|bateria externa|batería externa/],
  ['chargers', /chargers?|chargeur|cargador|supervooc|adapter|adaptador/],
  ['bicycles', /bicycles?|cityrad|trekkingrad|\bbike\b|bicicleta|\be-?bike/],
  ['laptops', /laptop|notebook|macbook|ideapad|thinkpad|elitebook|latitude|vostro|ordenador(?:es)? portatil|chromebook/],
  ['sleeves', /tote sleeve|laptop sleeve|funda.*portatil|funda.*laptop|computer accessories/],
  ['knives', /cuchillo|navaja|\bknife\b|cuchillas/],
  ['sleepmasks', /antifaz|eye masks?|sleeping aids|masque de nuit/],
  ['wine', /\bvino\b|\bwine\b|\bvin\b/],
  ['underwear', /underwear|ropa interior|sous-vetement|braga/],
  ['waterfilters', /water filters?|water dispensing|filtro de agua|osmosis/],
  ['camping', /camping|senderismo|colchoneta/],
  ['belts', /cinturones|\bbelts?\b|ceintures?/],
  ['phones', /smartphone|\bmovil\b|\bmóvil\b|\bphone\b|iphone|galaxy/],
  ['headphones', /auricular|headphones?|earbuds?|airpods|ecouteur/],
  ['shoes', /zapatillas?|sneakers?|chaussures?|\bshoes?\b/],
  ['furniture', /muebles?|furniture|sofa|patio furniture/],
  ['beauty', /beauty|belleza|serum|sérum|perfume|contact lenses/],
  ['computers', /computers?|ordenadores(?! portatiles)|desktop/]
];

export function inferProductType(row = {}) {
  const hay = normalize([row.categoryPath, row.categoryName, row.brand, row.name, row.store].filter(Boolean).join(' '));
  for (const [type, pattern] of TYPE_RULES) {
    if (pattern.test(hay)) return type;
  }
  return 'other';
}

export function productTypeLabel(type, language) {
  const table = productTypeCopy[language] || productTypeCopy.es;
  return table[type] || table.other;
}

export function parseAmount(value) {
  if (typeof value === 'number' && Number.isFinite(value)) return value > 0 ? value : null;
  const raw = String(value ?? '').trim().replace(/\s/g, '').replace(',', '.');
  if (!raw) return null;
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 && n < 1000000 ? Math.round(n * 100) / 100 : null;
}

export function queryMatches(row, query) {
  const terms = normalize(query).split(' ').filter(Boolean);
  if (!terms.length) return true;
  const words = normalize([row.name, row.brand, row.store, row.categoryName].filter(Boolean).join(' ')).split(' ');
  return terms.every(term => words.some(word => word.startsWith(term)));
}

export function matchScore(row, query) {
  const terms = normalize(query).split(' ').filter(Boolean);
  if (!terms.length) return 0;
  const name = normalize(row.name);
  const brand = normalize(row.brand || '');
  return terms.reduce((score, term) => score + (name.includes(term) ? 2 : 0) + (brand.includes(term) ? 1 : 0), 0);
}

export function assistantMatches(rows, criteria = {}) {
  const query = String(criteria.query || '').trim();
  const type = criteria.productType || '';
  const max = parseAmount(criteria.maxPrice);
  const min = parseAmount(criteria.minPrice);
  const store = criteria.store || '';
  const stockOnly = criteria.inStockOnly === true;
  const dealsOnly = criteria.dealsOnly === true;
  return (Array.isArray(rows) ? rows : []).filter(row => {
    if (typeof row?.price !== 'number') return false;
    if (row.inStock === false) return false;
    if (stockOnly && row.inStock !== true) return false;
    if (dealsOnly && !row.discount) return false;
    if (store && row.store !== store) return false;
    if (max !== null && row.price > max) return false;
    if (min !== null && row.price < min) return false;
    if (type && (row.productType || inferProductType(row)) !== type) return false;
    if (query && !queryMatches(row, query)) return false;
    return true;
  });
}

export function sortAssistant(rows, priority, query, language) {
  const list = [...rows];
  const byName = (a, b) => a.name.localeCompare(b.name, language || 'es', {sensitivity:'base'});
  const byPrice = (a, b) => (a.price - b.price) || byName(a, b);
  if (priority === 'discount') {
    return list.sort((a, b) => ((b.discount || 0) - (a.discount || 0)) || byPrice(a, b));
  }
  if (priority === 'match' && String(query || '').trim()) {
    return list.sort((a, b) => (matchScore(b, query) - matchScore(a, query)) || byPrice(a, b));
  }
  return list.sort(byPrice);
}

export function recommendationScore(row) {
  return (row?.stale ? 0 : 2) + (row?.image ? 1 : 0);
}

export function recommendFromMatches(rows, priority) {
  if (!Array.isArray(rows) || !rows.length) return null;
  const priced = rows.filter(row => typeof row.price === 'number');
  if (!priced.length) return null;
  const preferred = priced.filter(row => recommendationScore(row) >= 2);
  const pool = preferred.length ? preferred : priced;
  if (priority === 'discount') {
    const deals = pool.filter(row => row.discount);
    if (deals.length) {
      const top = [...deals].sort((a, b) => b.discount - a.discount || recommendationScore(b)-recommendationScore(a) || a.price - b.price)[0];
      return {row: top, reason: 'discount', value: top.discount};
    }
  }
  const lowest = [...pool].sort((a, b) => a.price - b.price || recommendationScore(b)-recommendationScore(a) || a.name.localeCompare(b.name))[0];
  return {row: lowest, reason: 'price', value: lowest.price};
}

export function resultBadges(rows) {
  const priced = (rows || []).filter(row => typeof row.price === 'number');
  if (!priced.length) return {lowest:null, discount:null};
  const lowestPrice = Math.min(...priced.map(row => row.price));
  const discounts = priced.filter(row => row.discount);
  const topDiscount = discounts.length ? Math.max(...discounts.map(row => row.discount)) : null;
  return {
    lowest: priced.filter(row => row.price === lowestPrice).map(row => row.link),
    discount: topDiscount === null ? null : discounts.filter(row => row.discount === topDiscount).map(row => row.link)
  };
}

export function cheapestAboveBudget(rows, criteria = {}) {
  const max = parseAmount(criteria.maxPrice);
  if (max === null) return null;
  const next = assistantMatches(rows, {...criteria, maxPrice: null})
    .filter(row => row.price > max)
    .sort((a, b) => a.price - b.price)[0];
  return next || null;
}

export function typesFromRows(rows, language) {
  const counts = new Map();
  for (const row of rows || []) {
    const type = row.productType || inferProductType(row);
    counts.set(type, (counts.get(type) || 0) + 1);
  }
  return [...counts.entries()]
    .filter(([, count]) => count > 0)
    .sort((a, b) => b[1] - a[1] || productTypeLabel(a[0], language).localeCompare(productTypeLabel(b[0], language), language))
    .map(([type, count]) => ({type, count, label: productTypeLabel(type, language)}));
}

export function sameProductType(a, b) {
  const left = a?.productType || inferProductType(a);
  const right = b?.productType || inferProductType(b);
  return left === right;
}

export function compareCompatibility(current, next) {
  if (!next) return {ok:false, reason:'missing'};
  if (current.some(row => row.link === next.link)) return {ok:true, reason:'already'};
  if (current.length >= COMPARE_LIMIT) return {ok:false, reason:'limit'};
  if (!current.length) return {ok:true, reason:'first'};
  const markets = new Set(current.map(row => row.market || 'es'));
  if (next.market && !markets.has(next.market) && markets.size) return {ok:false, reason:'market'};
  const types = current.map(row => row.productType || inferProductType(row));
  const nextType = next.productType || inferProductType(next);
  if (types.every(type => type === 'other') || nextType === 'other') return {ok:false, reason:'unconfirmed'};
  if (types.some(type => type !== nextType)) return {ok:false, reason:'type'};
  return {ok:true, reason:'match'};
}

export function priceDelta(savedPrice, currentPrice) {
  if (typeof savedPrice !== 'number' || typeof currentPrice !== 'number') return null;
  const delta = Math.round((currentPrice - savedPrice) * 100) / 100;
  if (!delta) return {direction:'same', amount:0};
  return {direction: delta < 0 ? 'down' : 'up', amount: Math.abs(delta)};
}

export function lowestComparablePrice(rows) {
  const priced = (rows || []).filter(row => typeof row.price === 'number' && row.live !== false);
  if (!priced.length) return null;
  return Math.min(...priced.map(row => row.price));
}

export function comparisonDiffers(values) {
  const clean = values.map(value => value == null || value === '' ? '' : String(value));
  return new Set(clean).size > 1;
}

export function comparisonNameType(items = []) {
  const types = [...new Set(items.map(item => item?.productType || inferProductType(item)).filter(Boolean))];
  return types.length === 1 ? types[0] : 'other';
}

export function defaultComparisonName(type, language, date = new Date()) {
  const label = productTypeLabel(type || 'other', language);
  const stamp = date.toLocaleDateString(language === 'ar' ? 'ar' : language === 'fr' ? 'fr-FR' : language === 'en' ? 'en-GB' : 'es-ES');
  if (language === 'en') return `Comparison of ${label} · ${stamp}`.slice(0, 60);
  if (language === 'fr') return `Comparaison de ${label} · ${stamp}`.slice(0, 60);
  if (language === 'ar') return `مقارنة ${label} · ${stamp}`.slice(0, 60);
  return `Comparación de ${label} · ${stamp}`.slice(0, 60);
}

export function groupRecentByDay(rows, now = new Date()) {
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startYesterday = startToday - 86400000;
  const groups = {today:[], yesterday:[], earlier:[]};
  for (const row of rows || []) {
    const stamp = Date.parse(row.viewedAt);
    if (!Number.isFinite(stamp) || stamp >= startToday) groups.today.push(row);
    else if (stamp >= startYesterday) groups.yesterday.push(row);
    else groups.earlier.push(row);
  }
  return groups;
}
