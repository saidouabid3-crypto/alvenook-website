function normalize(s) {
  return String(s ?? '').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
}

export const COMPARE_LIMIT = 3;
export const RECENT_LIMIT = 20;
export const SAVED_COMPARE_LIMIT = 10;
export const FAVORITE_LIMIT = 80;

export const productTypeCopy = {
  es: {
    glasses:'Gafas', chargers:'Cargadores', powerbanks:'Baterías',
    bicycles:'Bicis', laptops:'Portátiles', computers:'Ordenadores', knives:'Cuchillos',
    sleepmasks:'Antifaces', wine:'Vino', spirits:'Licores', underwear:'Ropa interior', waterfilters:'Filtros',
    camping:'Camping', belts:'Cinturones', sleeves:'Fundas', phones:'Móviles',
    headphones:'Auriculares', shoes:'Calzado', furniture:'Muebles', beauty:'Belleza',
    bedding:'Cama', clothing:'Ropa', kitchen:'Cocina', other:'Otros'
  },
  en: {
    glasses:'Glasses', chargers:'Chargers', powerbanks:'Batteries',
    bicycles:'Bikes', laptops:'Laptops', computers:'Computers', knives:'Knives',
    sleepmasks:'Sleep masks', wine:'Wine', spirits:'Spirits', underwear:'Underwear', waterfilters:'Filters',
    camping:'Camping', belts:'Belts', sleeves:'Sleeves', phones:'Phones',
    headphones:'Headphones', shoes:'Shoes', furniture:'Furniture', beauty:'Beauty',
    bedding:'Bedding', clothing:'Clothing', kitchen:'Kitchen', other:'Other'
  },
  fr: {
    glasses:'Lunettes', chargers:'Chargeurs', powerbanks:'Batteries',
    bicycles:'Vélos', laptops:'Portables', computers:'Ordinateurs', knives:'Couteaux',
    sleepmasks:'Masques', wine:'Vin', spirits:'Spiritueux', underwear:'Lingerie', waterfilters:'Filtres',
    camping:'Camping', belts:'Ceintures', sleeves:'Housses', phones:'Téléphones',
    headphones:'Écouteurs', shoes:'Chaussures', furniture:'Meubles', beauty:'Beauté',
    bedding:'Literie', clothing:'Vêtements', kitchen:'Cuisine', other:'Autres'
  },
  ar: {
    glasses:'نظارات', chargers:'شواحن', powerbanks:'بطاريات',
    bicycles:'دراجات', laptops:'محمول', computers:'حواسيب', knives:'سكاكين',
    sleepmasks:'أقنعة', wine:'نبيذ', spirits:'مشروبات', underwear:'داخلية', waterfilters:'فلاتر',
    camping:'تخييم', belts:'أحزمة', sleeves:'حقائب', phones:'هواتف',
    headphones:'سماعات', shoes:'أحذية', furniture:'أثاث', beauty:'جمال',
    bedding:'أسرّة', clothing:'ملابس', kitchen:'مطبخ', other:'أخرى'
  }
};

const SWIM_GOGGLES = /natacion|swim(?:ming)?(?:\s+goggles?)?|gafas de piscina|lunettes de natation|نظارات السباحة|نظاره سباحه/;

const TYPE_RULES = [
  ['glasses', /sunglasses|gafas de sol|lunettes de soleil|eyeglasses|vision care|\bgafas\b|\bglasses\b|\blunettes\b|ray ?ban|oakley|bolle|wayfarer|نظارات/],
  ['powerbanks', /power ?bank|batterie externe|bateria externa|batería externa/],
  ['chargers', /chargers?|chargeur|cargador|supervooc|adapter|adaptador/],
  ['bicycles', /bicycles?|cityrad|trekkingrad|\bbike\b|bicicleta|\be-?bike/],
  ['laptops', /laptop|notebook|macbook|ideapad|thinkpad|elitebook|latitude|vostro|ordenador(?:es)? portatil|chromebook/],
  ['sleeves', /tote sleeve|laptop sleeve|funda.*portatil|funda.*laptop|computer accessories/],
  ['knives', /cuchillo|navaja|\bknife\b|cuchillas/],
  ['sleepmasks', /antifaz|eye masks?|sleeping aids|masque de nuit/],
  ['wine', /^(?!.*vinagre)(?!.*vinegar).*(?:\bvino\b|\bwine\b|\bvin\b)/],
  ['spirits', /licor|licores|whisky|whiskey|vodka|ginebra|\bgin\b|\bron\b|\brum\b|tequila|cognac|brandy|spirits|alcohol de alta/],
  ['underwear', /underwear|ropa interior|sous-vetement|braga/],
  ['waterfilters', /water filters?|water dispensing|filtro de agua|osmosis/],
  ['camping', /camping|senderismo|colchoneta/],
  ['belts', /cinturones|\bbelts?\b|ceintures?/],
  ['phones', /smartphone|telefonos? moviles?|\bmoviles?\b|\bphones?\b|iphone|galaxy/],
  ['headphones', /auricular|headphones?|earbuds?|airpods|ecouteur/],
  ['shoes', /zapatillas?|sneakers?|chaussures?|\bshoes?\b/],
  ['furniture', /muebles?|furniture|sofa|patio furniture/],
  ['beauty', /beauty|belleza|serum|sérum|perfume|contact lenses/],
  ['computers', /computers?|ordenadores(?! portatiles)|desktop/],
  ['bedding', /bedding|pillowcase|bed sheets?|duvet|ropa de cama|sabana|sabanas|almohada|funda de almohada|linens/],
  ['clothing', /sleepwear|loungewear|pajama|nightgown|\brobes?\b|shirts?|tops|dresses|\bpants\b|apparel|clothing|camiseta|vestido|pijama/],
  ['kitchen', /cocina|kitchen|vajilla|cookware/]
];

export function inferProductType(row = {}) {
  const hay = normalize([row.categoryPath, row.categoryName, row.brand, row.name, row.store].filter(Boolean).join(' '));
  if (SWIM_GOGGLES.test(hay)) return 'swim';
  for (const [type, pattern] of TYPE_RULES) {
    if (pattern.test(hay)) return type;
  }
  return 'other';
}

export function rowProductType(row = {}) {
  const inferred = inferProductType(row);
  if (inferred === 'swim') return 'swim';
  if (inferred !== 'other') return inferred;
  const stored = row?.productType;
  if (stored === 'sunglasses' || stored === 'eyeglasses') return 'glasses';
  return stored || 'other';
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
    if (type && rowProductType(row) !== type) return false;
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
  if (priority === 'recent') {
    return list.sort((a, b) => (Date.parse(b.feedUpdatedAt || 0) - Date.parse(a.feedUpdatedAt || 0)) || byPrice(a, b));
  }
  return list.sort(byPrice);
}

export function priceIsFresh(row, now = Date.now()) {
  if (!row || row.stale === true) return false;
  const time = Date.parse(row.feedUpdatedAt);
  return Number.isFinite(time) && now - time <= 30 * 24 * 60 * 60 * 1000;
}

export function orderAssistantResults(rows, priority, query, language) {
  const sorted = sortAssistant(rows, priority, query, language);
  return [...sorted.filter(row => priceIsFresh(row)), ...sorted.filter(row => !priceIsFresh(row))];
}

export function recommendationScore(row) {
  return (priceIsFresh(row) ? 2 : 0) + (row?.image ? 1 : 0);
}

export function recommendFromMatches(rows, priority) {
  if (!Array.isArray(rows) || !rows.length) return null;
  const priced = rows.filter(row => typeof row.price === 'number');
  if (!priced.length) return null;
  const fresh = priced.filter(row => priceIsFresh(row));
  const byName = (a, b) => a.name.localeCompare(b.name);
  if (!fresh.length) {
    const lowest = [...priced].sort((a, b) => a.price - b.price || byName(a, b))[0];
    return {row: lowest, reason: 'recorded', value: lowest.price};
  }
  if (priority === 'discount') {
    const deals = fresh.filter(row => row.discount);
    if (deals.length) {
      const top = [...deals].sort((a, b) => b.discount - a.discount || a.price - b.price || byName(a, b))[0];
      return {row: top, reason: 'discount', value: top.discount};
    }
  }
  const lowest = [...fresh].sort((a, b) => a.price - b.price || byName(a, b))[0];
  return {row: lowest, reason: 'price', value: lowest.price};
}

export function sameComparableType(rows) {
  const types = [...new Set((rows || []).map(row => rowProductType(row)).filter(Boolean))];
  return types.length === 1 && types[0] !== 'other' && types[0] !== 'swim';
}

function barcodeKey(value) {
  const digits = String(value ?? '').replace(/\D/g, '');
  if (digits.length < 8 || digits.length > 14) return '';
  return digits.replace(/^0+/, '') || digits;
}

export function productBarcode(row) {
  return barcodeKey(row?.ean) || barcodeKey(row?.gtin) || barcodeKey(row?.barcode);
}

export function normalizedModel(row) {
  let name = normalize(row?.name || '');
  const brand = normalize(row?.brand || '');
  if (brand && (name === brand || name.startsWith(brand + ' '))) name = name.slice(brand.length).trim();
  return name;
}

function decodeFeedText(value) {
  const raw = String(value ?? '');
  try { return decodeURIComponent(raw.replace(/\+/g, ' ')); } catch { return raw; }
}

function packCountsIn(text) {
  const raw = decodeFeedText(text).toLowerCase();
  const hay = normalize(raw);
  if (!hay && !raw) return [];
  const found = new Set();
  const sources = [hay, raw.replace(/[^a-z0-9]+/g, ' ')];
  const patterns = [
    /\b(?:pack|paquete|lot|set)\s+(?:of|de)\s+(\d{1,3})\b/g,
    /\b(\d{1,3})\s+(?:pack|packs|pcs|pc|uds|ud|unidades|unidad|units|unit|piezas|pieza|pieces|piece)\b/g,
    /\bx\s*(\d{1,3})\b/g,
    /\b(\d{1,3})\s*x\b/g,
    /\b(\d{1,3})pcs[a-z0-9]*/g
  ];
  for (const source of sources) {
    for (const pattern of patterns) {
      pattern.lastIndex = 0;
      let match;
      while ((match = pattern.exec(source))) {
        const count = Number(match[1]);
        if (count >= 1 && count <= 100) found.add(count);
      }
    }
  }
  return [...found];
}

export function productPackQuantity(row) {
  const counts = new Set();
  for (const field of [row?.name, row?.size, row?.id, row?.sku, row?.link]) {
    for (const count of packCountsIn(field)) counts.add(count);
  }
  return counts.size === 1 ? [...counts][0] : null;
}

export function productCapacity(row) {
  const hay = normalize([row?.name, row?.size].filter(Boolean).join(' '));
  const match = hay.match(/\b(\d+(?:\.\d+)?)\s*(mah|ah|ml|cl|gb|tb|wh|kg)\b/) || hay.match(/\b(\d+(?:\.\d+)?)\s*(l|g)\b/);
  return match ? match[1] + match[2] : '';
}

export function comparisonModelKey(row) {
  return normalizedModel(row)
    .replace(/\b(?:pack|paquete|lot|set)\s+(?:of|de)\s+\d{1,3}\b/g, ' ')
    .replace(/\b\d{1,3}\s+(?:pack|packs|pcs|pc|uds|ud|unidades|unidad|units|unit|piezas|pieza|pieces|piece)\b/g, ' ')
    .replace(/\bx\s*\d{1,3}\b/g, ' ')
    .replace(/\b\d{1,3}\s*x\b/g, ' ')
    .replace(/\b\d+(?:\.\d+)?\s*(?:mah|ah|ml|cl|gb|tb|wh|kg|g|l)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function variantSignature(row) {
  const pack = productPackQuantity(row);
  if (!pack) return '';
  return [pack, productCapacity(row), normalize(row?.size || '')].join('|');
}

export function sameComparedModel(rows) {
  const items = (rows || []).filter(Boolean);
  if (items.length < 2) return false;
  const models = items.map(comparisonModelKey);
  if (models.some(model => model.split(' ').filter(Boolean).length < 2)) return false;
  return models.every(model => model === models[0]);
}

export function sameComparedProduct(rows) {
  const items = (rows || []).filter(Boolean);
  if (items.length < 2) return false;
  const codes = items.map(productBarcode);
  if (codes.every(Boolean)) return codes.every(code => code === codes[0]);
  if (!sameComparedModel(items)) return false;
  const signatures = items.map(variantSignature);
  if (signatures.some(signature => !signature)) return false;
  return signatures.every(signature => signature === signatures[0]);
}

export function comparisonShowsPriceWinner(rows) {
  return sameComparedProduct(rows);
}

export function comparisonShowsSimilarNote(rows) {
  return !sameComparedProduct(rows) && sameComparedModel(rows);
}

export function euroSavings(row) {
  if (!row || typeof row.price !== 'number' || typeof row.oldPrice !== 'number' || row.oldPrice <= row.price) return 0;
  return Math.round((row.oldPrice - row.price) * 100) / 100;
}

export function resultBadges(rows) {
  const priced = (rows || []).filter(row => typeof row.price === 'number' && priceIsFresh(row));
  if (!priced.length) return {lowest:null, discount:null};
  const lowestPrice = Math.min(...priced.map(row => row.price));
  const discounts = priced.filter(row => row.discount);
  const topDiscount = discounts.length ? Math.max(...discounts.map(row => row.discount)) : null;
  const lowest = priced.filter(row => row.price === lowestPrice).sort((a, b) => a.name.localeCompare(b.name))[0];
  const comparable = sameComparableType(priced);
  return {
    lowest: comparable && lowest ? [lowest.link] : null,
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
    const type = rowProductType(row);
    counts.set(type, (counts.get(type) || 0) + 1);
  }
  return [...counts.entries()]
    .filter(([, count]) => count > 0)
    .sort((a, b) => b[1] - a[1] || productTypeLabel(a[0], language).localeCompare(productTypeLabel(b[0], language), language))
    .map(([type, count]) => ({type, count, label: productTypeLabel(type, language)}));
}

export function sameProductType(a, b) {
  const left = rowProductType(a);
  const right = rowProductType(b);
  return left === right;
}

export function compareCompatibility(current, next) {
  if (!next) return {ok:false, reason:'missing'};
  if (current.some(row => row.link === next.link)) return {ok:true, reason:'already'};
  if (current.length >= COMPARE_LIMIT) return {ok:false, reason:'limit'};
  if (!current.length) return {ok:true, reason:'first'};
  const markets = new Set(current.map(row => row.market || 'es'));
  if (next.market && !markets.has(next.market) && markets.size) return {ok:false, reason:'market'};
  const types = current.map(row => rowProductType(row));
  const nextType = rowProductType(next);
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
  const priced = (rows || []).filter(row => typeof row.price === 'number');
  if (!priced.length) return null;
  return Math.min(...priced.map(row => row.price));
}

export function comparisonDiffers(values) {
  const clean = values.map(value => value == null || value === '' ? '' : String(value));
  return new Set(clean).size > 1;
}

export function comparisonNameType(items = []) {
  const types = [...new Set(items.map(item => rowProductType(item)).filter(Boolean))];
  return types.length === 1 ? types[0] : 'other';
}

export function defaultComparisonName(type, language, date = new Date()) {
  const label = productTypeLabel(type || 'other', language);
  const stamp = date.toLocaleDateString(language === 'ar' ? 'ar-u-nu-latn' : language === 'fr' ? 'fr-FR' : language === 'en' ? 'en-GB' : 'es-ES').replace(/[\u200e\u200f\u061c]/g, '');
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
