import {featuredPartnerAds, sidebarPartnerAd, partnerCopy, partnerLabel, isSafePartnerAd} from './partners.mjs?v=20261227-100';
import {readAccount, writeAccount, clearAccount, clearLocalData, accountInitials, readFavorites, toggleFavorite, toggleFavoriteState, removeFavorite, isFavorite, browserStorage, createAccountStore, setFavoriteWatch, recordRecent, favoriteMarket} from './account.mjs?v=20261227-100';
import {inferProductType} from './shop.mjs?v=20261227-100';
import {mountExperience} from './experience.mjs?v=20261227-100';
const storage = typeof document !== 'undefined' ? browserStorage() : null;
const accountStore = storage ? createAccountStore(storage) : null;
const livePrices = new Map();
const API = 'https://ofertix-api.onrender.com/products';
export const currencies = Object.freeze({es:'EUR', us:'USD'});
const copy = {
 es:['Cargando el catálogo…','No se pudo cargar el catálogo. Vuelve a pulsar Buscar.','No hay coincidencias en este mercado. Prueba otra marca o producto.','Ver en la tienda','Precio y stock: confirma en la tienda','Ver más','resultados','El stock y el precio final se confirman en la tienda.','resultado'],
 en:['Loading the catalog…','The catalog could not be loaded. Select Search to try again.','No matches in this market. Try another brand or product.','View at retailer','Check price and stock at retailer','Show more','results','Confirm stock and final price at the retailer.','result'],
 fr:['Chargement du catalogue…','Le catalogue est indisponible. Relancez la recherche.','Aucun résultat sur ce marché. Essayez une autre marque ou un autre produit.','Voir chez le marchand','Vérifiez le prix et le stock chez le marchand','Afficher plus','résultats','Vérifiez le stock et le prix final chez le marchand.','résultat'],
 ar:['جارٍ تحميل الكتالوغ…','تعذّر تحميل الكتالوغ. اضغط على بحث للمحاولة مرة أخرى.','لا توجد نتائج في هذا السوق. جرّب منتجاً أو علامة أخرى.','عرض في المتجر','تأكّد من السعر والتوفّر لدى المتجر','عرض المزيد','نتائج','تأكّد من التوفّر والسعر النهائي لدى المتجر.','نتيجة']
};
export function shortProductName(name) {
  const text=String(name||'').replace(/\s+/g,' ').trim();
  if (/ideapad slim 3i/i.test(text)) return 'Lenovo IdeaPad Slim 3i';
  if (/biombo/i.test(text)) return 'Biombo de madera';
  if (/SJC177V/i.test(text)) return 'Just Cavalli SJC177V';
  if (text.length<=46) return text;
  const cut=text.slice(0,46);
  const trimmed=cut.replace(/\s+\S*$/,'').trim();
  return trimmed.length>=18 ? trimmed : cut.trim();
}
export function heroShotRecord(row, priceText='') {
  if (!row || !row.link || !row.name || !row.image || typeof row.price!=='number') return null;
  return {link:row.link, name:row.name, label:shortProductName(row.name), image:row.image, price:row.price, priceText:priceText||String(row.price)};
}
export function heroShotMatches(shot, record) {
  return Boolean(shot && record && shot.link===record.link && shot.name===record.name && shot.image===record.image && Number(shot.price)===Number(record.price));
}
export function cleanLink(s) {
  try {
    const u = new URL(s);
    if(u.protocol === 'https:' && !u.username && !u.password && !u.port &&
       /^(?:[a-z][a-z0-9-]*\.)+[a-z]{2,}$/i.test(u.hostname) &&
       !/\.(?:localhost|local|internal|onion|test)$/i.test(u.hostname)) return u.href;
  } catch {}
  return null;
}
export function cleanImage(value) {
  return typeof value==='string' && value.length<=600 ? cleanLink(value.trim()) : null;
}
// Catalog price as published by the retailer feed (major units, market currency). Never converted or invented.
export function catalogPrice(p) {
  const n=p?.newPrice;
  if (typeof n!=='number' || !Number.isFinite(n) || n<=0 || n>=1000000 ||
      (p.priceScale!==undefined && p.priceScale!=='major')) return null;
  return n;
}
export function cleanPrice(n) {
  return typeof n==='number' && Number.isFinite(n) && n>0 && n<1000000 ? n : null;
}
// Previous feed price, only when it is a real higher amount in the same major-unit scale.
export function catalogOldPrice(p, current) {
  if (!current || (p?.priceScale!==undefined && p.priceScale!=='major')) return null;
  if (p?.trustSignal?.fakeAnchorDetected === true) return null;
  const n=cleanPrice(p?.oldPrice);
  if (!n || n<=current) return null;
  const pct=Math.round((1-current/n)*100);
  return pct>=1 && pct<=90 ? n : null;
}
export function catalogDiscount(current, oldPrice) {
  if (!current || !oldPrice || oldPrice<=current) return null;
  const pct=Math.round((1-current/oldPrice)*100);
  return pct>=1 && pct<=90 ? pct : null;
}
export function formatPrice(n, currency, language) {
  const locale=language==='ar'?'ar-u-nu-latn':language==='es'?'es-ES':language==='fr'?'fr-FR':language==='en'?'en-GB':language;
  try { return new Intl.NumberFormat(locale,{style:'currency',currency,currencyDisplay:'narrowSymbol',useGrouping:true}).format(n); }
  catch { return n.toFixed(2)+' '+currency; }
}
export function normalize(s) {
  return String(s ?? '').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
}
const categoryWords = {
  electronics:/^(phones|electronics|computers|audio|gaming|wearables|fotografia|cameras)/,
  home:/^(home|garden|kitchen|furniture|appliances|tools|hogar)/,
  sports:/^(sports|outdoor|fitness|deportes)/,
  beauty:/^(beauty|salud|personal care)/,
  fashion:/^(fashion|clothing|shoes|moda)/
};
export function catalogKind(raw) {
  const value=normalize(raw);
  return Object.keys(categoryWords).find(key=>categoryWords[key].test(value))||'other';
}
export function parseStamp(value) {
  if (typeof value !== 'string' || !value.trim()) return null;
  const raw = value.trim().includes('T') ? value.trim() : value.trim().replace(' ', 'T');
  const stamp = Date.parse(raw);
  return Number.isFinite(stamp) ? new Date(stamp).toISOString() : null;
}
export function barcodeDigits(value) {
  const digits = String(value ?? '').replace(/\D/g, '');
  return digits.length >= 8 && digits.length <= 14 ? digits : '';
}
export function barcodesMatch(query, row) {
  const code = barcodeDigits(query);
  if (!code) return false;
  const needle = code.replace(/^0+/, '') || code;
  return [row?.ean, row?.gtin, row?.barcode].some(value => {
    const digits = barcodeDigits(value);
    if (!digits) return false;
    return digits === code || (digits.replace(/^0+/, '') || digits) === needle;
  });
}
export function offerKey(p = {}) {
  if (typeof p.id === 'string' && p.id.trim()) return 'id:'+p.id.trim();
  return 'row:'+normalize([p.name, p.store, p.newPrice ?? p.price, p.size, p.fullTitle].filter(value => value!==undefined && value!==null && value!=='').join(' '));
}
export function isStalePrice(stamp, now=Date.now()) {
  const time = Date.parse(stamp);
  return Number.isFinite(time) && now-time > 30*24*60*60*1000;
}
export function offerExtras(p = {}) {
  const extras = {};
  if (typeof p.id === 'string' && p.id.trim()) extras.id = p.id.trim().slice(0, 120);
  const ean = barcodeDigits(p.ean);
  const gtin = barcodeDigits(p.gtin);
  if (ean) extras.ean = ean;
  if (gtin) extras.gtin = gtin;
  if (typeof p.brand === 'string' && p.brand.trim()) extras.brand = p.brand.trim().slice(0, 80);
  if (typeof p.categoryName === 'string' && p.categoryName.trim()) extras.categoryName = p.categoryName.trim().slice(0, 180);
  if (typeof p.categoryPath === 'string' && p.categoryPath.trim()) extras.categoryPath = p.categoryPath.trim().slice(0, 240);
  if (typeof p.size === 'string' && p.size.trim()) extras.size = p.size.trim().slice(0, 40);
  const stamp = parseStamp(p.feedUpdatedAt) || parseStamp(p.updatedAt);
  if (stamp) extras.feedUpdatedAt = stamp;
  extras.productType = typeof p.productType === 'string' && p.productType ? p.productType : inferProductType({...p, name:p.name, store:p.store, brand:extras.brand, categoryName:extras.categoryName, categoryPath:extras.categoryPath});
  return extras;
}
export function latestFeedStamp(rows) {
  const stamps = (rows || []).map(row => Date.parse(row?.feedUpdatedAt)).filter(Number.isFinite);
  return stamps.length ? new Date(Math.max(...stamps)).toISOString() : '';
}
export function stalePriceCount(rows) {
  return (rows || []).filter(row => row?.stale===true || isStalePrice(row?.feedUpdatedAt)).length;
}
export function catalogFreshnessText(rows, language, formatStamp) {
  const latest = latestFeedStamp(rows);
  if (!latest) return '';
  const when = formatStamp(new Date(latest));
  const stale = stalePriceCount(rows);
  const lead = language==='en' ? 'Latest price in the feed: '+when
    : language==='fr' ? 'Prix le plus récent du flux : '+when
    : language==='ar' ? 'أحدث سعر في التغذية: '+when
    : 'Precio más reciente del feed: '+when;
  if (!stale) return lead+'.';
  const note = language==='en' ? stale+' prices in this list are older than 30 days.'
    : language==='fr' ? stale+' prix de cette liste ont plus de 30 jours.'
    : language==='ar' ? stale+' أسعار في هذه القائمة أقدم من 30 يوماً.'
    : stale===1 ? '1 precio de esta lista tiene más de 30 días.' : stale+' precios de esta lista tienen más de 30 días.';
  return lead+'. '+note;
}
export function historyState(points) {
  const rows = Array.isArray(points) ? points.filter(point => typeof point?.newPrice === 'number' && point.newPrice > 0 && point.date) : [];
  if (rows.length < 3) return {kind:'insufficient', points: rows};
  const prices = new Set(rows.map(point => point.newPrice));
  if (prices.size < 2) return {kind:'flat', points: rows};
  return {kind:'series', points: rows};
}
export function filterCatalog(rows, category, store, order, language, extras={}) {
  const band=extras.priceBand||'';
  const dealsOnly=extras.dealsOnly===true;
  const minDiscount=Number(extras.minDiscount)||0;
  const inStockOnly=extras.inStockOnly===true;
  const filtered=rows.filter(row=>{
    if(category && (row.category||'other')!==category) return false;
    if(store && row.store!==store) return false;
    if(dealsOnly && !row.discount) return false;
    if(minDiscount && !(typeof row.discount==='number' && row.discount>=minDiscount)) return false;
    if(inStockOnly && row.inStock!==true) return false;
    if(band) {
      const price=typeof row.price==='number'?row.price:null;
      if(price===null) return false;
      if(band==='0-50' && !(price<=50)) return false;
      if(band==='50-150' && !(price>50 && price<=150)) return false;
      if(band==='50-200' && !(price>50 && price<=200)) return false;
      if(band==='150-500' && !(price>150 && price<=500)) return false;
      if(band==='200-500' && !(price>200 && price<=500)) return false;
      if(band==='500+' && !(price>500)) return false;
    }
    return true;
  });
  if (order==='name') return filtered.sort((a,b)=>a.name.localeCompare(b.name,language,{sensitivity:'base'}));
  if (order==='discount-desc') {
    return filtered.sort((a,b)=>{
      const ad=typeof a.discount==='number'?a.discount:-1, bd=typeof b.discount==='number'?b.discount:-1;
      if (ad===bd) return a.name.localeCompare(b.name,language,{sensitivity:'base'});
      return bd-ad;
    });
  }
  if (order==='price-asc' || order==='price-desc') {
    const dir=order==='price-asc'?1:-1;
    return filtered.sort((a,b)=>{
      const ap=typeof a.price==='number'?a.price:null, bp=typeof b.price==='number'?b.price:null;
      if (ap===null && bp===null) return a.name.localeCompare(b.name,language,{sensitivity:'base'});
      if (ap===null) return 1;
      if (bp===null) return -1;
      return (ap-bp)*dir;
    });
  }
  return filtered;
}
export function catalogHasStock(rows) {
  return Array.isArray(rows) && rows.some(row=>typeof row.inStock==='boolean');
}
export function favoriteBadgeState(count) {
  const n=Number(count)||0;
  return {hidden:n<=0, text:String(Math.max(0,n))};
}
export function verifiedSavings(row) {
  if (typeof row?.price!=='number' || typeof row?.oldPrice!=='number') return null;
  if (!(row.oldPrice>row.price)) return null;
  return Math.round((row.oldPrice-row.price)*100)/100;
}
export function topVerifiedDeal(rows) {
  if (!Array.isArray(rows)) return null;
  return rows.filter(row=>row.discount && verifiedSavings(row)!==null)
    .sort((a,b)=>b.discount-a.discount || verifiedSavings(b)-verifiedSavings(a))[0] || null;
}
export function liveSearchMatches(rows, query, limit=4) {
  const terms=normalize(query).split(' ').filter(Boolean);
  if (!terms.length || !Array.isArray(rows)) return [];
  return rows.filter(row=>terms.every(term=>normalize(row.name+' '+row.store).split(' ').some(word=>word.startsWith(term)))).slice(0, limit);
}
const approxCopy={es:'Precio aprox.',en:'Approx. price',fr:'Prix approx.',ar:'سعر تقريبي'};
const emptyTitleCopy={es:'Sin coincidencias',en:'No matches',fr:'Aucun résultat',ar:'لا توجد نتائج'};
const clearCopy={es:'Limpiar filtros',en:'Clear filters',fr:'Effacer les filtres',ar:'مسح عوامل التصفية'};
const oldPriceCopy={es:'Precio anterior indicado por la tienda',en:'Previous price listed by the retailer',fr:'Prix précédent indiqué par la boutique',ar:'السعر السابق كما أشار إليه المتجر'};
const catalogCategoryCopy = {
  es:{electronics:'Tecnología',home:'Hogar',sports:'Deporte',beauty:'Belleza',fashion:'Moda',other:'Otros'},
  en:{electronics:'Technology',home:'Home',sports:'Sports',beauty:'Beauty',fashion:'Fashion',other:'Other'},
  fr:{electronics:'Technologie',home:'Maison',sports:'Sport',beauty:'Beauté',fashion:'Mode',other:'Autres'},
  ar:{electronics:'التقنية',home:'المنزل',sports:'الرياضة',beauty:'الجمال',fashion:'الأزياء',other:'أخرى'}
};
const catalogArtPaths={
  electronics:'M7 4h10v16H7z M11 17h2',
  home:'M3 11l9-7 9 7 M6 10v10h12V10 M10 20v-6h4v6',
  sports:'M4 13h16 M4 10v6 M7 8v10 M17 8v10 M20 10v6',
  beauty:'M12 3l2.4 6.6L21 12l-6.6 2.4L12 21l-2.4-6.6L3 12l6.6-2.4z',
  fashion:'M8 5L4 7l2 5 2-1v8h8v-8l2 1 2-5-4-2a4 4 0 0 1-8 0z',
  other:'M4 7l8-4 8 4v10l-8 4-8-4z M4 7l8 4 8-4 M12 11v10'
};
export function selectOffers(products, market, query) {
  const c = currencies[market];
  if (!c || !Array.isArray(products)) return [];
  const terms = normalize(query).split(' ').filter(Boolean);
  const seen = new Set();
  return products.flatMap(p => {
    if (!p || (p.countryCode !== market && !(p.countryCode === 'global' &&
         p.isExplicitlyGlobal === true && Array.isArray(p.shipsTo) && p.shipsTo.includes(market))) ||
        p.currency !== c || p.normalizedCurrency !== c ||
        !Array.isArray(p.availableCountries) || !p.availableCountries.includes(market) ||
        p.publicVisible !== true || p.visibleToUsers !== true || p.admissionStatus !== 'approved' ||
        p.status !== 'active' || p.isExpired !== false || p.pickupOnly === true ||
        p.pricePeriod || p.priceType || /^(revel|mulerun|martinic audio)$/i.test(p.store) ||
        /^(?:shipping|product|package|order|delivery) (?:protection|insurance)\b/i.test(String(p.name).trim()) ||
        /tarjeta regalo|gift card|premier support|soporte premier/i.test(String(p.name)) ||
        !p.name || !p.store || typeof p.name !== 'string' || typeof p.store !== 'string') return [];
    const key = offerKey(p);
    const barcodeQuery = barcodeDigits(query);
    const textMatch = !barcodeQuery && terms.every(s => normalize(p.name + ' ' + (p.brand || '') + ' ' + p.store).split(' ').some(word => word.startsWith(s)));
    const codeMatch = barcodeQuery && barcodesMatch(barcodeQuery, p);
    if ((!textMatch && !codeMatch) || seen.has(key)) return [];
    const link = cleanLink(p.affiliateUrl);
    if (!link) return [];
    seen.add(key);
    // Prices are the retailer-feed price; unless the API marks them live they are shown as approximate.
    const category=catalogKind(p.normalizedCategory||p.categoryGroup);
    const image=[p.image,p.mainImage,...(Array.isArray(p.images)?p.images:[])].map(cleanImage).find(Boolean);
    const price=catalogPrice(p);
    const oldPrice=price?catalogOldPrice(p,price):null;
    const discount=oldPrice?catalogDiscount(price,oldPrice):null;
    const extras=offerExtras(p);
    if(isStalePrice(extras.feedUpdatedAt)) extras.stale=true;
    return [{name:p.name,store:p.store,link,...(category==='other'?{}:{category}),...extras,
      ...(image?{image}:{}),...(price?{price,...(p.priceAccuracy==='live'?{}:{approx:true}),
        ...(oldPrice?{oldPrice}:{}),...(discount?{discount}:{}),
        ...(p.priceConfidence==='confirmed'?{confirmed:true}:{}),
        ...(typeof p.inStock==='boolean'?{inStock:p.inStock}:{})}:{})}];
  });
}
async function loadPage(market, page, signal, request) {
  const req = new URL(API);
  req.search = new URLSearchParams({country:market,page:String(page),limit:'40'});
  const response = await request(req,{signal,credentials:'omit',referrerPolicy:'no-referrer'});
  if (!response.ok) throw new Error('catalog unavailable');
  const json=await response.json(); const p=json?.data;
  if (json?.success !== true || p?.country !== market || p?.currency !== currencies[market] ||
      p?.page !== page || !Array.isArray(p?.products)) throw new Error('bad catalog');
  return p;
}
export async function loadMarket(market, signal, onFirstPage=()=>{}, request=fetch, onProgress=()=>{}) {
  const first=await loadPage(market,1,signal,request);
  onFirstPage(first.products);
  if(first.hasMore !== true || first.products.length === 0) return {products:first.products,partial:false};
  const products=[...first.products];
  let partial=false;
  let page=2;
  let hasMore=true;
  while(hasMore && page<=160) {
    const batch=[];
    for(let i=0;i<6 && page+i<=160;i++) batch.push(page+i);
    const rest=await Promise.allSettled(batch.map(n=>loadPage(market,n,signal,request)));
    let stop=false;
    for(const entry of rest) {
      if(entry.status==='rejected') {partial=true; continue;}
      const {value}=entry;
      products.push(...value.products);
      if(value.hasMore !== true || value.products.length===0) {stop=true; break;}
    }
    onProgress(products, {partial, done: stop || page+batch.length>160});
    await new Promise(resolve => setTimeout(resolve, 0));
    if(stop) {hasMore=false; break;}
    page+=batch.length;
    if(page>160) partial=true;
  }
  return {products,partial};
}
const partialCopy={
  es:'Algunos resultados no se pudieron cargar. Vuelve a buscar para completar el catálogo.',
  en:'Some results could not load. Search again to complete the catalog.',
  fr:'Certains résultats sont indisponibles. Relancez la recherche pour compléter le catalogue.',
  ar:'تعذّر تحميل بعض النتائج. أعد البحث لتحميل باقي الكتالوغ.'
};
const snapshotCopy={
  es:['Catálogo actualizado','Catálogo actualizado','Catálogo actualizado'],
  en:['Catalog updated','Catalog updated','Catalog updated'],
  fr:['Catalogue actualisé','Catalogue actualisé','Catalogue actualisé'],
  ar:['تم تحديث الكتالوغ','تم تحديث الكتالوغ','تم تحديث الكتالوغ']
};
export function readSnapshot(data, market, query, now=Date.now()) {
  if (!Object.hasOwn(currencies,market) || data?.schema!==1 || data.market!==market ||
      data.currency!==currencies[market] || !Array.isArray(data.listings) || data.listings.length>80) return null;
  const stamp=Date.parse(data.capturedAt);
  if (!Number.isFinite(stamp) || stamp>now || now-stamp>7*24*60*60*1000) return null;
  const terms=normalize(query).split(' ').filter(Boolean);
  const rows=data.listings.flatMap(x=>{
    if (typeof x?.name!=='string' || typeof x?.store!=='string' ||
        x.name.length>280 || x.store.length>100) return [];
    const words=normalize(x.name+' '+x.store).split(' ');
    const link=cleanLink(x.link);
    const barcodeQuery = barcodeDigits(query);
    const textMatch = !barcodeQuery && terms.every(t=>words.some(w=>w.startsWith(t)));
    if (!link || (!textMatch && !(barcodeQuery && barcodesMatch(barcodeQuery, x)))) return [];
    const category=Object.hasOwn(catalogArtPaths,x.category)?x.category:'other';
    const image=cleanImage(x.image), price=cleanPrice(x.price);
    const oldPrice=price?catalogOldPrice({oldPrice:x.oldPrice,priceScale:'major'},price):null;
    const discount=oldPrice?catalogDiscount(price,oldPrice):null;
    const extras=offerExtras(x);
    if(x.stale===true || isStalePrice(extras.feedUpdatedAt)) extras.stale=true;
    return [{name:x.name,store:x.store,link,...(category==='other'?{}:{category}),...extras,
      ...(image?{image}:{}),...(price?{price,...(x.approx===true?{approx:true}:{}),
        ...(oldPrice?{oldPrice}:{}),...(discount?{discount}:{}),
        ...(x.confirmed===true?{confirmed:true}:{}),
        ...(typeof x.inStock==='boolean'?{inStock:x.inStock}:{})}:{})}];
  });
  return {stamp,rows};
}
async function loadSnapshot(market, query, signal) {
  if(!Object.hasOwn(currencies,market)) return null;
  const url = new URL('./catalog-snapshot/'+market+'.json',import.meta.url);
  const response = await fetch(url,{signal,credentials:'omit'});
  return response.ok ? readSnapshot(await response.json(),market,query) : null;
}
function expandIndexRow(item) {
  if (!item || typeof item!=='object') return null;
  const name=typeof item.n==='string'?item.n:item.name;
  const store=typeof item.s==='string'?item.s:item.store;
  const link=cleanLink(typeof item.l==='string'?item.l:item.link);
  if (typeof name!=='string' || typeof store!=='string' || !name || !store || name.length>280 || store.length>100 || !link) return null;
  const row={name, store, link};
  const image=cleanImage(typeof item.i==='string'?item.i:item.image);
  const price=cleanPrice(typeof item.p==='number'?item.p:item.price);
  if (image) row.image=image;
  if (price) {
    row.price=price;
    if (item.a===1 || item.approx===true) row.approx=true;
    const oldPrice=catalogOldPrice({oldPrice:typeof item.o==='number'?item.o:item.oldPrice, priceScale:'major'}, price);
    if (oldPrice) {
      row.oldPrice=oldPrice;
      const discount=catalogDiscount(price, oldPrice);
      if (discount) row.discount=discount;
    }
  }
  const brand=typeof item.b==='string'?item.b:item.brand;
  if (typeof brand==='string' && brand.trim()) row.brand=brand.trim().slice(0,80);
  if (typeof item.id==='string' && item.id.trim()) row.id=item.id.trim().slice(0,120);
  const ean=barcodeDigits(item.e||item.ean);
  const gtin=barcodeDigits(item.g||item.gtin);
  if (ean) row.ean=ean;
  if (gtin) row.gtin=gtin;
  const category=typeof item.c==='string'?item.c:item.category;
  if (category && category!=='other') row.category=category;
  const categoryName=typeof item.cn==='string'?item.cn:item.categoryName;
  if (typeof categoryName==='string' && categoryName.trim()) row.categoryName=categoryName.trim().slice(0,180);
  const stamp=parseStamp(typeof item.u==='string'?item.u:item.feedUpdatedAt);
  if (stamp) row.feedUpdatedAt=stamp;
  if (item.x===1 || item.stale===true || isStalePrice(row.feedUpdatedAt)) row.stale=true;
  if (item.k===1 || item.inStock===true) row.inStock=true;
  if (item.k===0 || item.inStock===false) row.inStock=false;
  if (item.f===1 || item.confirmed===true) row.confirmed=true;
  const size=typeof item.z==='string'?item.z:item.size;
  if (typeof size==='string' && size.trim()) row.size=size.trim().slice(0,40);
  row.productType=inferProductType(row);
  return row;
}
export function readCatalogIndex(data, market) {
  if (!Object.hasOwn(currencies,market) || data?.schema!==2 || data.market!==market || data.currency!==currencies[market] || !Array.isArray(data.listings) || !data.listings.length || data.listings.length>20000) return null;
  const stamp=Date.parse(data.capturedAt);
  if (!Number.isFinite(stamp)) return null;
  const rows=data.listings.map(expandIndexRow).filter(Boolean);
  return rows.length ? {stamp, rows, capturedAt:data.capturedAt} : null;
}
export const CATALOG_INDEX_FRESH_MS = 12 * 60 * 60 * 1000;
export function catalogIndexIsFresh(stamp, now=Date.now()) {
  return Number.isFinite(stamp) && stamp <= now + 5*60*1000 && now - stamp <= CATALOG_INDEX_FRESH_MS;
}
const indexMemory=new Map();
async function loadCatalogIndex(market, signal) {
  if (!Object.hasOwn(currencies,market)) return null;
  if (indexMemory.has(market)) return indexMemory.get(market);
  const url=new URL('./catalog-index/'+market+'.json', import.meta.url);
  url.searchParams.set('v', '20261227-100');
  let data=null;
  try {
    const response=await fetch(url,{signal,credentials:'omit',cache:'no-cache'});
    if (response.ok) {
      data=await response.json();
      if (typeof caches!=='undefined') {
        const cache=await caches.open('alvenook-catalog-index-v4');
        await cache.put(url.href, new Response(JSON.stringify(data), {headers:{'Content-Type':'application/json'}}));
      }
    }
  } catch {}
  if (!data && typeof caches!=='undefined') {
    try {
      const cache=await caches.open('alvenook-catalog-index-v4');
      const cached=await cache.match(url.href);
      if (cached) data=await cached.json();
    } catch {}
  }
  if (!data) {
    const response=await fetch(url,{signal,credentials:'omit',cache:'no-cache'});
    if (!response.ok) return null;
    data=await response.json();
  }
  const parsed=readCatalogIndex(data, market);
  if (parsed) indexMemory.set(market, parsed);
  return parsed;
}
const LIVE_CACHE_MS = 6 * 60 * 60 * 1000;
async function readLiveCache(market) {
  if (typeof caches==='undefined') return null;
  try {
    const cache=await caches.open('alvenook-live-catalog-v1');
    const cached=await cache.match('https://alvenook.local/live/'+market);
    if (!cached) return null;
    const data=await cached.json();
    if (!data || data.market!==market || !Array.isArray(data.listings) || !data.listings.length) return null;
    if (!Number.isFinite(data.savedAt) || Date.now()-data.savedAt > LIVE_CACHE_MS) return null;
    return data;
  } catch { return null; }
}
async function writeLiveCache(market, listings) {
  if (typeof caches==='undefined' || !listings?.length) return;
  try {
    const cache=await caches.open('alvenook-live-catalog-v1');
    await cache.put('https://alvenook.local/live/'+market, new Response(JSON.stringify({market, savedAt:Date.now(), listings}), {headers:{'Content-Type':'application/json'}}));
  } catch {}
}
const historyPriceCache=new Map();
async function latestHistoryPrice(id) {
  if (historyPriceCache.has(id)) return historyPriceCache.get(id);
  try {
    const response=await fetch('https://ofertix-api.onrender.com/api/products/'+encodeURIComponent(id)+'/price-history',{credentials:'omit',referrerPolicy:'no-referrer'});
    const json=await response.json();
    const points=Array.isArray(json?.data?.history)?json.data.history:[];
    const latest=[...points].filter(point => typeof point?.newPrice==='number' && point.newPrice>0 && typeof point?.date==='string').sort((a,b)=>String(a.date).localeCompare(String(b.date))).at(-1) || null;
    const value=latest ? {price:latest.newPrice, date:latest.date} : null;
    historyPriceCache.set(id, value);
    return value;
  } catch {
    historyPriceCache.set(id, null);
    return null;
  }
}
function mount() {
  const form=document.querySelector('[data-catalog-form]');
  if (!form) return;
  const section=document.querySelector('#catalog-results'), status=document.querySelector('[data-catalog-status]');
  const list=document.querySelector('[data-catalog-results]'), more=document.querySelector('[data-catalog-more]');
  const empty=document.querySelector('[data-catalog-empty]');
  const market=form.elements.market, input=form.elements.q;
  const filters=section.querySelector('[data-catalog-tools]'), category=section.querySelector('[data-category]');
  const retailer=section.querySelector('[data-store]'), order=section.querySelector('[data-order]');
  const clearBtn=section.querySelector('[data-catalog-clear]');
  const pills=[...document.querySelectorAll('[data-category-pill]')];
  const dealsSection=document.querySelector('[data-deals-section]');
  const dealsList=document.querySelector('[data-deals-results]');
  const categoryList=document.querySelector('[data-filter-categories]');
  const storeList=document.querySelector('[data-filter-stores]');
  const priceInputs=[...document.querySelectorAll('[data-price-band]')];
  const dealsOnly=document.querySelector('[data-deals-only]');
  const minDiscountInput=document.querySelector('[data-min-discount]');
  const stockOnly=document.querySelector('[data-stock-only]');
  const failedImages=new Set();
  const stockWrap=document.querySelector('[data-stock-filter]');
  const filterToggle=document.querySelector('[data-filter-toggle]');
  const sidebar=document.querySelector('[data-filter-drawer]');
  const stickySearch=document.querySelector('[data-sticky-search]');
  const stickyInput=document.querySelector('[data-sticky-q]');
  const heroChips=document.querySelector('[data-hero-chips]');
  const dealSpotlight=document.querySelector('[data-deal-spotlight]');
  const filterChips=document.querySelector('[data-filter-chips]');
  let storesExpanded=false;
  const heroTrust=document.querySelector('[data-hero-trust]');
  const trustCopy={es:'Precios del feed de tienda',en:'Prices from the store feed',fr:'Prix du flux boutique',ar:'أسعار من تغذية المتجر'};
  const spotlightCopy={es:'Oferta destacada',en:'Featured offer',fr:'Offre en vedette',ar:'عرض مميز'};
  const dealsChipCopy={es:'Ofertas',en:'Deals',fr:'Offres',ar:'عروض'};
  const discountBadge=(pct)=>{
    const badge=el('span','','catalog-discount');
    const label=el('span','-'+pct+'%'); label.dir='ltr';
    badge.append(label);
    return badge;
  };
  const genericChipWords=new Set(['navaja','cuchillo','colchoneta','braga','inversor','bombilla','antifaz','elegante','used','ribbed','pieza','piece']);
  const heroBrands=(rows)=>{
    const stores=rows.map(row=>normalize(row.store));
    const counts=new Map();
    for(const row of rows) {
      const token=(row.name||'').trim().split(/\s+/)[0]||'';
      if(token.length<3 || /^\d/.test(token)) continue;
      const key=normalize(token);
      if(!key || genericChipWords.has(key)) continue;
      const storeHit=stores.some(store=>store===key || store.startsWith(key+' ') || store.split(' ')[0]===key);
      const branded=storeHit || token.includes('-') || (token===token.toUpperCase() && /\p{L}/u.test(token));
      const current=counts.get(key)||{label:token, n:0, branded, storeHit};
      current.n+=1;
      current.branded=current.branded||branded;
      current.storeHit=current.storeHit||storeHit;
      counts.set(key, current);
    }
    return [...counts.values()]
      .filter(item=>item.branded || (item.n>=2 && /^\p{Lu}/u.test(item.label)))
      .sort((a,b)=>Number(b.storeHit)-Number(a.storeHit) || b.n-a.n || Number(b.label.includes('-'))-Number(a.label.includes('-')) || a.label.localeCompare(b.label, language))
      .slice(0,4)
      .map(item=>item.label);
  };
  let priceBand='';
  let minDiscount='';
  let feedFailed=false;
  let feedStamp='';
  const language=document.documentElement.lang;
  const t=copy[language]||copy.es, partialText=partialCopy[language]||partialCopy.es;
  const previewT=snapshotCopy[language]||snapshotCopy.es, approxText=approxCopy[language]||approxCopy.es;
  const emptyTitle=emptyTitleCopy[language]||emptyTitleCopy.es;
  const oldPriceText=oldPriceCopy[language]||oldPriceCopy.es;
  const countLabel=(n)=>n+' '+(n===1?(t[8]||t[6]):t[6]);
  const categoryLabels=catalogCategoryCopy[language]||catalogCategoryCopy.es;
  const clockLocale=language==='ar'?'en-GB':language;
  const clockFormat=new Intl.DateTimeFormat(clockLocale, language==='ar'
    ? {day:'2-digit', month:'2-digit', year:'numeric', hour:'2-digit', minute:'2-digit', hour12:false}
    : {dateStyle:'short', timeStyle:'short'});
  const clock={format(date){ return clockFormat.format(date).replace(/[\u200e\u200f\u061c]/g,''); }};
  const updatedShort=language==='en'?'Updated':language==='fr'?'Mis à jour':language==='ar'?'آخر تحديث':'Actualizado';
  function priceStamp(row) {
    if(!row?.feedUpdatedAt) return null;
    const node=document.createElement('p');
    node.className='price-stamp';
    node.append(document.createTextNode(updatedShort+' '));
    const when=document.createElement('bdi');
    when.dir='ltr';
    when.textContent=clock.format(new Date(row.feedUpdatedAt));
    node.append(when);
    return node;
  }
  const params = new URLSearchParams(location.search);
  if (Object.hasOwn(currencies,params.get('market'))) market.value=params.get('market');
  input.value=(params.get('q')||'').slice(0,100);
  let pending, sequence=0, shown=0, rows=[], sourceRows=[], notice='', loadedProducts=null, loadedListings=null, fallbackRows=null, loadedMarket='', instantTimer=0, catalogLoading=false;
  const matchQuery=(list,q)=>{
    const barcode=barcodeDigits(q);
    if(barcode) return list.filter(row=>barcodesMatch(barcode, row));
    const terms=normalize(q).split(' ').filter(Boolean);
    return list.filter(row=>terms.every(term=>normalize(row.name+' '+(row.brand||'')+' '+row.store).split(' ').some(word=>word.startsWith(term))));
  };
  const activeFilters=()=>Boolean(category?.value || retailer?.value || order?.value || priceBand || dealsOnly?.checked || minDiscount || stockOnly?.checked);
  const el=(tag,txt,className)=>{const n=document.createElement(tag);n.textContent=txt;if(className)n.className=className;return n;};
  function chooseRows() { rows=filterCatalog(sourceRows,category?.value,retailer?.value,order?.value,language,{priceBand,dealsOnly:Boolean(dealsOnly?.checked),minDiscount,inStockOnly:Boolean(stockOnly?.checked)}); }
  function syncStockFilter() {
    if(!stockWrap) return;
    const available=catalogHasStock(sourceRows);
    stockWrap.hidden=!available;
    if(!available && stockOnly) stockOnly.checked=false;
  }
  function fillFacet(node, choices) {
    if(!node) return;
    const value=node.value;
    if(value && !choices.some(pair=>pair[0]===value)) choices.push([value,node.selectedOptions[0]?.textContent||value]);
    node.replaceChildren(node.options[0],...choices.map(([key,label])=>new Option(label,key)));
    node.value=value;
  }
  function syncPills() {
    const current=category?.value||'';
    for(const pill of pills) pill.setAttribute('aria-pressed', pill.dataset.categoryPill===current ? 'true':'false');
  }
  function syncClear() {
    if(clearBtn) clearBtn.hidden=!activeFilters();
  }
  function setSource(next) {
    sourceRows=next;
    const stores=[...new Set(next.map(row=>row.store))].sort((a,b)=>a.localeCompare(b,language));
    const kinds=[...new Set(next.map(row=>row.category||'other'))].sort((a,b)=>categoryLabels[a].localeCompare(categoryLabels[b],language));
    fillFacet(category,kinds.map(k=>[k,categoryLabels[k]]));
    fillFacet(retailer,stores.map(k=>[k,k]));
    if(filters) filters.hidden=!sourceRows.length && !activeFilters();
    syncStockFilter();
    chooseRows();
    syncPills();
    syncClear();
    renderSidebar();
    renderDeals();
    renderHero();
    renderStorefront();
    renderFilterChips();
    publishCatalog();
  }
  function updateTrust() {
    if(heroTrust) heroTrust.textContent=(trustCopy[language]||trustCopy.es)+' · '+market.value.toUpperCase();
  }
  function renderHero() {
    updateTrust();
    if(heroChips) {
      const brands=heroBrands(sourceRows);
      const chips=brands.map(brand=>({label:brand, query:brand}));
      const kinds=[...new Set(sourceRows.map(row=>row.category).filter(Boolean))];
      for(const kind of kinds) {
        if(chips.length>=5) break;
        if(!chips.some(chip=>chip.label===categoryLabels[kind])) chips.push({label:categoryLabels[kind], category:kind});
      }
      heroChips.hidden=!chips.length;
      heroChips.replaceChildren(...chips.map(chip=>{
        const btn=el('button',chip.label); btn.type='button';
        btn.addEventListener('click',()=>{
          if(chip.category) {
            if(category) category.value=chip.category;
            input.value='';
            refreshView();
            document.querySelector('#catalog-results')?.scrollIntoView({block:'start'});
            return;
          }
          input.value=chip.query;
          input.dispatchEvent(new Event('input',{bubbles:true}));
          document.querySelector('#catalog-results')?.scrollIntoView({block:'start'});
        });
        return btn;
      }));
    }
    if(dealSpotlight) {
      const featured=topVerifiedDeal(sourceRows);
      dealSpotlight.hidden=!featured;
      dealSpotlight.replaceChildren();
      if(featured) {
        const card=document.createElement('article');
        card.className='spotlight-card';
        const art=displayArt(featured.category||'other');
        let media=art;
        if(featured.image) {
          media=el('div','','catalog-photo');
          const img=document.createElement('img');
          img.alt=featured.name; img.loading='eager'; img.decoding='async'; img.referrerPolicy='no-referrer'; img.src=featured.image;
          img.addEventListener('error',()=>media.replaceChildren(displayArt(featured.category||'other')),{once:true});
          media.append(img);
        }
        if(featured.discount) media.append(discountBadge(featured.discount));
        const copy=document.createElement('div');
        copy.className='spotlight-copy';
        const pill=el('span', language==='en'?'Highest listed discount in this catalog':language==='fr'?'Plus forte remise indiquée dans ce catalogue':language==='ar'?'أعلى خصم مذكور في هذا الكتالوغ':'Mayor descuento indicado en este catálogo','spotlight-pill');
        const name=el('h2',featured.name); name.dir='auto';
        const store=el('p','✓ '+featured.store,'catalog-store-badge'); store.dir='auto';
        copy.append(pill, store, name);
        if(featured.price) {
          const price=el('p',formatPrice(featured.price,currencies[market.value],language),'spotlight-price'); price.dir='ltr';
          copy.append(price);
          const saved=verifiedSavings(featured);
          if(saved!==null) copy.append(el('span',(language==='en'?'You save ':language==='fr'?'Vous économisez ':language==='ar'?'توفّر ':'Ahorras ')+formatPrice(saved,currencies[market.value],language),'savings-tag'));
        }
        const actions=document.createElement('div');
        actions.className='spotlight-actions';
        const cta=document.createElement('a');
        cta.className='catalog-cta';
        cta.href=featured.link; cta.target='_blank'; cta.rel='sponsored nofollow noopener noreferrer';
        cta.textContent=language==='en'?'View offer now ↗':language==='fr'?'Voir l’offre ↗':language==='ar'?'عرض العرض الآن ↗':'Ver oferta ahora ↗';
        const details=document.createElement('button');
        details.type='button';
        details.className='catalog-details';
        details.textContent=language==='en'?'View details':language==='fr'?'Voir les détails':language==='ar'?'عرض التفاصيل':'Ver detalles';
        details.addEventListener('click',()=>openProductSheet(featured));
        cta.addEventListener('click',()=>rememberView(featured));
        actions.append(cta, details);
        copy.append(actions);
        card.append(media, copy);
        dealSpotlight.append(card);
      }
    }
  }
  function storefrontPhoto(row) {
    const img=document.createElement('img');
    img.alt='';
    img.loading='lazy';
    img.decoding='async';
    img.referrerPolicy='no-referrer';
    img.src=row.image;
    return img;
  }
  function presentable(row) {
    const type=row.productType||'';
    const name=row.name||'';
    return !/underwear|sleepmasks|bedding/i.test(type)
      && !/silksilky/i.test(row.store||'')
      && !/seda|silk|braga|sujetador|camis[oó]n|lencer|underwear|nightgown/i.test(name);
  }
  function picturedRows() {
    const fresh=sourceRows.filter(row=>row.image && row.price && !row.stale && presentable(row));
    const rows=fresh.length>=4 ? fresh : sourceRows.filter(row=>row.image && row.price && presentable(row));
    const rank=row=>{
      const name=row.name||'';
      if(/rebote|barrera|sudadera|hoodie|nataci/i.test(name)) return 5;
      if(/ideapad|laptop|ray-ban|gafa|sunglass|wayfarer|vino|reserva|silla|taladro/i.test(name)) return 0;
      if(/vevor|biombo/i.test(name)) return 1;
      if((row.category||'')==='home' || (row.category||'')==='fashion' || (row.category||'')==='electronics') return 2;
      return 3;
    };
    return [...rows].sort((a,b)=>rank(a)-rank(b));
  }
  function renderStorefront() {
    const pool=picturedRows().filter(row=>!failedImages.has(row.image));
    const stage=document.querySelector('[data-hero-stage]');
    if(stage) {
      const feature=pool.find(row=>/ideapad slim 3i/i.test(row.name||''))
        || pool.find(row=>/laptop|portátil|portatil|ideapad/i.test(row.name||''))
        || pool[0];
      const spotlight=pool.find(row=>row.link!==feature?.link && row.discount && /ray-ban|gafa|sunglass|wayfarer/i.test(row.name||''))
        || pool.find(row=>row.link!==feature?.link && row.discount)
        || pool.find(row=>row.link!==feature?.link);
      const shots=[feature, spotlight].filter(Boolean);
      const shotFigure=(row, kind)=>{
        const record=heroShotRecord(row, formatPrice(row.price,currencies[market.value],language));
        const figure=document.createElement('figure');
        figure.className=kind==='feature' ? 'store-hero-shot is-feature' : 'store-hero-shot is-spotlight';
        figure.dataset.heroLink=record.link;
        figure.dataset.heroName=record.name;
        figure.dataset.heroImage=record.image;
        figure.dataset.heroPrice=String(record.price);
        const photo=storefrontPhoto(row);
        photo.loading='eager';
        photo.alt=record.name;
        photo.addEventListener('error',()=>figure.remove(),{once:true});
        const caption=document.createElement('figcaption');
        const name=document.createElement('span');
        name.className='store-hero-name';
        name.dir='auto';
        name.textContent=record.label;
        const price=document.createElement('span');
        price.className='store-hero-price';
        price.dir='ltr';
        price.textContent=record.priceText;
        caption.append(name, price);
        figure.append(photo, caption);
        figure.addEventListener('click',()=>openProductSheet(row));
        return figure;
      };
      stage.replaceChildren(...(feature ? [shotFigure(feature, 'feature')] : []));
      let spot=document.querySelector('[data-hero-spotlight]');
      if(!spot) {
        spot=document.createElement('aside');
        spot.className='store-hero-spotlight';
        spot.dataset.heroSpotlight='';
        stage.closest('.hero-banner')?.after(spot);
      }
      if(spotlight) {
        const record=heroShotRecord(spotlight, formatPrice(spotlight.price,currencies[market.value],language));
        const panel=document.createElement('article');
        panel.className='hero-spotlight-card';
        const top=el('div','','hero-spotlight-top');
        if(spotlight.discount) top.append(el('span', '-'+spotlight.discount+'%', 'hero-spotlight-off'));
        top.append(el('span', categoryLabels[spotlight.category]||'', 'hero-spotlight-kind'));
        const figure=shotFigure(spotlight, 'spotlight');
        const offer=document.createElement('a');
        offer.className='hero-spotlight-offer';
        offer.href=record.link;
        offer.target='_blank';
        offer.rel='sponsored nofollow noopener noreferrer';
        offer.append(document.createTextNode(language==='en'?'View offer · ':language==='fr'?'Voir l’offre · ':language==='ar'?'عرض العرض · ':'Ver oferta · '));
        const offerPrice=document.createElement('bdi');
        offerPrice.dir='ltr';
        offerPrice.textContent=String(record.priceText||'').replace(/[\u200e\u200f\u061c]/g,'');
        offer.append(offerPrice);
        panel.append(top, figure, offer);
        spot.hidden=false;
        spot.replaceChildren(panel);
      } else {
        spot.hidden=true;
        spot.replaceChildren();
      }
      stage.dataset.heroLinks=shots.map(row=>row.link).join(' ');
    }
    for(const pill of pills) {
      const kind=pill.dataset.categoryPill||'';
      const inKind=pool.filter(row=>!kind || (row.category||'other')===kind);
      const cover=(kind==='fashion'
        ? inKind.find(row=>/^(clothing|shoes|bags|sneakers|boots)$/i.test(row.productType||'') || /\b(camiseta|chaqueta|vestido|pantal[oó]n|zapatos?|sneakers?|shoes?|jacket|shirt|dress|bolso)\b/i.test(row.name||''))
          || inKind.find(row=>!/gafa|glasses|sunglass|ray-ban|wayfarer|oakley/i.test(row.name||''))
        : null) || inKind[0];
      const icon=pill.querySelector('.cat-icon');
      if(!cover || !icon) continue;
      const photo=storefrontPhoto(cover);
      photo.addEventListener('error',()=>{},{once:true});
      icon.replaceChildren(photo);
    }
    const rail=document.querySelector('[data-home-pick-grid]');
    const section=document.querySelector('[data-home-picks]');
    if(!rail || !section) return;
    let promos=section.querySelector('[data-home-promos]');
    if(!promos) {
      promos=document.createElement('div');
      promos.className='home-promos';
      promos.dataset.homePromos='';
      section.append(promos);
    }
    let more=section.querySelector('[data-home-pick-more]');
    if(!more) {
      more=document.createElement('ul');
      more.className='store-pick-grid';
      more.dataset.homePickMore='';
      section.append(more);
    }
    const heroRows=[...document.querySelectorAll('.store-hero-shot')];
    const heroLinks=new Set([
      ...(document.querySelector('[data-hero-stage]')?.dataset.heroLinks||'').split(' ').filter(Boolean),
      ...heroRows.map(figure=>figure.dataset.heroLink).filter(Boolean)
    ]);
    const heroImages=new Set(heroRows.map(figure=>figure.querySelector('img')?.src).filter(Boolean));
    const heroNames=new Set(heroRows.map(figure=>normalize(figure.dataset.heroName||figure.querySelector('.store-hero-name')?.textContent||'')).filter(Boolean));
    const heroBrands=new Set(heroRows.map(figure=>normalize((figure.dataset.heroName||'').split(/\s+/)[0]||'')).filter(Boolean));
    const repeatsHero=row=>heroLinks.has(row.link) || heroImages.has(row.image) || heroNames.has(normalize(row.name||'')) || (row.productType||'')==='swim' || /nataci[oó]n|swim|orinal|inodoro|commode/i.test(row.name||'');
    const promoCopy={
      es:{ad:'Publicidad', note:'Publicidad. Algunos enlaces son de afiliado. La tienda confirma el precio final.', store:'Ver tienda', home:'Hogar', glasses:'Gafas'},
      en:{ad:'Ad', note:'Advertising. Some links are affiliate links. The store confirms the final price.', store:'View store', home:'Home', glasses:'Glasses'},
      fr:{ad:'Publicité', note:'Publicité. Certains liens sont affiliés. La boutique confirme le prix final.', store:'Voir la boutique', home:'Maison', glasses:'Lunettes'},
      ar:{ad:'إعلان', note:'إعلان. بعض الروابط تابعة. يؤكد المتجر السعر النهائي.', store:'عرض المتجر', home:'المنزل', glasses:'نظارات'}
    }[language]||{ad:'Publicidad', note:'Publicidad. Algunos enlaces son de afiliado. La tienda confirma el precio final.', store:'Ver tienda', home:'Hogar', glasses:'Gafas'};
    const promoPool=sourceRows.filter(row=>row.image && row.price && row.link && !row.stale && presentable(row));
    const promoUsed=row=>repeatsHero(row);
    const homePromo=promoPool.find(row=>/biombo divisor de ambientes 6 paneles/i.test(row.name||'') && !promoUsed(row))
      || promoPool.find(row=>/biombo/i.test(row.name||'') && !promoUsed(row))
      || promoPool.find(row=>(row.category||'')==='home' && !promoUsed(row));
    const glassesPromo=promoPool.find(row=>/SJC177V/i.test(row.name||'') && row.link!==homePromo?.link && !promoUsed(row))
      || promoPool.find(row=>/gafa|glasses|sunglass|cavalli/i.test(row.name||'') && row.link!==homePromo?.link && !promoUsed(row))
      || promoPool.find(row=>(row.category||'')==='fashion' && row.link!==homePromo?.link && !promoUsed(row))
      || promoPool.find(row=>row.link!==homePromo?.link && !promoUsed(row));
    const promoRows=[homePromo, glassesPromo].filter(Boolean);
    const promoLinks=new Set(promoRows.map(row=>row.link));
    const picks=[];
    for(const row of pool) {
      if(repeatsHero(row) || promoLinks.has(row.link)) continue;
      if(heroBrands.has(normalize((row.name||'').split(/\s+/)[0]||''))) continue;
      if(picks.some(item=>item.category===row.category) && picks.length<6) continue;
      picks.push(row);
      if(picks.length===8) break;
    }
    if(picks.length<4) {
      for(const row of pool) {
        if(repeatsHero(row) || promoLinks.has(row.link) || picks.includes(row)) continue;
        picks.push(row);
        if(picks.length===8) break;
      }
    }
    section.hidden=picks.length<4;
    const itemRemove=node=>node.remove();
    const pickCard=row=>{
      const item=el('li','','store-pick');
      const photo=el('button','','store-pick-photo');
      photo.type='button';
      photo.setAttribute('aria-label', row.name);
      const img=storefrontPhoto(row);
      img.alt=row.name;
      const replaceBroken=()=>{
        if(item.dataset.replaced==='1') return;
        item.dataset.replaced='1';
        failedImages.add(row.image);
        const next=pool.find(entry=>entry.image && !failedImages.has(entry.image) && !picks.includes(entry) && !repeatsHero(entry) && !promoLinks.has(entry.link));
        if(!next) { itemRemove(item); return; }
        picks.splice(picks.indexOf(row), 1, next);
        item.replaceWith(pickCard(next));
      };
      img.addEventListener('error', replaceBroken, {once:true});
      img.addEventListener('load', ()=>{ if(!img.naturalWidth) replaceBroken(); }, {once:true});
      window.setTimeout(()=>{ if(img.isConnected && !img.naturalWidth) replaceBroken(); }, 2400);
      photo.append(img);
      photo.addEventListener('click',()=>openProductSheet(row));
      const price=el('p',formatPrice(row.price,currencies[market.value],language),'store-pick-price');
      price.dir='ltr';
      const stamp=priceStamp(row);
      const name=el('button',row.name,'store-pick-name');
      name.type='button';
      name.dir='auto';
      name.addEventListener('click',()=>openProductSheet(row));
      const store=el('p',row.store,'store-pick-store');
      store.dir='auto';
      const visit=document.createElement('a');
      visit.className='store-pick-cta';
      visit.href=row.link;
      visit.target='_blank';
      visit.rel='sponsored nofollow noopener noreferrer';
      visit.textContent=t[3];
      item.append(photo, price);
      if (stamp) item.append(stamp);
      item.append(name, store, visit);
      return item;
    };
    const lead=picks.slice(0, 4);
    const rest=picks.slice(4);
    rail.replaceChildren(...lead.map(pickCard));
    more.replaceChildren(...rest.map(pickCard));
    more.hidden=!rest.length;
    if(promoRows.length===2) {
      const note=el('p', promoCopy.note, 'home-promo-note');
      const row=el('div','','promo-row');
      for(const [index, item] of promoRows.entries()) {
        const banner=document.createElement('a');
        banner.className=index===0 ? 'promo-banner promo-home' : 'promo-banner promo-gafas';
        banner.href=item.link;
        banner.target='_blank';
        banner.rel='sponsored nofollow noopener noreferrer';
        const copy=el('div','','promo-copy');
        copy.append(el('p', promoCopy.ad, 'promo-ad'));
        const glassesItem=/gafa|glasses|sunglass|cavalli|SJC177V/i.test(item.name||'');
        copy.append(el('p', index===0 ? promoCopy.home : (glassesItem ? promoCopy.glasses : (categoryLabels[item.category]||promoCopy.glasses)), 'promo-kicker'));
        const title=el('h3', shortProductName(item.name), 'promo-title');
        title.title=item.name;
        title.dir='auto';
        const meta=el('p','','promo-meta');
        meta.dir='ltr';
        const storeName=document.createElement('span');
        storeName.dir='auto';
        storeName.textContent=item.store;
        const price=document.createElement('span');
        price.className='promo-price';
        price.dir='ltr';
        price.textContent=formatPrice(item.price, currencies[market.value], language);
        meta.append(storeName, document.createTextNode(' · '), price);
        const stamp=priceStamp(item);
        const cta=el('span', promoCopy.store, 'promo-cta');
        copy.append(title, meta);
        if (stamp) copy.append(stamp);
        copy.append(cta);
        const media=el('div','','promo-media');
        const photo=storefrontPhoto(item);
        if(/biombo divisor de ambientes 6 paneles/i.test(item.name||'')) photo.src=new URL('./promo/promo-biombo.jpg', import.meta.url).href;
        if(/SJC177V/i.test(item.name||'')) photo.src=new URL('./promo/promo-cavalli.jpg', import.meta.url).href;
        photo.alt=item.name;
        photo.addEventListener('error',()=>{ banner.hidden=true; },{once:true});
        media.append(photo);
        banner.append(copy, media);
        row.append(banner);
      }
      promos.replaceChildren(note, row);
      promos.hidden=false;
    } else {
      promos.replaceChildren();
      promos.hidden=true;
    }
  }
  function renderSidebar() {
    if(categoryList) {
      const counts=new Map();
      for(const row of sourceRows) counts.set(row.category||'other', (counts.get(row.category||'other')||0)+1);
      const items=[['', language==='en'?'All':language==='fr'?'Tout':language==='ar'?'الكل':'Todo', sourceRows.length],
        ...[...counts.entries()].sort((a,b)=>categoryLabels[a[0]].localeCompare(categoryLabels[b[0]],language)).map(([key,count])=>[key,categoryLabels[key],count])];
      categoryList.replaceChildren(...items.map(([key,label,count])=>{
        const btn=el('button',''); btn.type='button'; btn.dataset.categoryPill=key;
        btn.setAttribute('aria-pressed', (category?.value||'')===key ? 'true':'false');
        btn.append(el('span',label), el('span',String(count),'count'));
        btn.addEventListener('click',()=>{ if(category) category.value=key; refreshView(); });
        return btn;
      }));
    }
    if(storeList) {
      const counts=new Map();
      for(const row of sourceRows) counts.set(row.store,(counts.get(row.store)||0)+1);
      const ranked=[...counts.entries()].sort((a,b)=>b[1]-a[1] || a[0].localeCompare(b[0],language));
      const visible=storesExpanded ? ranked : ranked.slice(0,6);
      const items=[['', retailer?.options[0]?.textContent||'', sourceRows.length],
        ...visible.map(([store,count])=>[store,store,count])];
      const nodes=items.map(([key,label,count])=>{
        const btn=el('button',''); btn.type='button';
        btn.setAttribute('aria-pressed', (retailer?.value||'')===key ? 'true':'false');
        btn.append(el('span',label), el('span',String(count),'count'));
        btn.addEventListener('click',()=>{ if(retailer) retailer.value=key; refreshView(); });
        return btn;
      });
      if(ranked.length>6) {
        const more=document.createElement('button');
        more.type='button';
        more.className='filter-more';
        const extra=ranked.length-6;
        more.textContent=storesExpanded
          ? (language==='en'?'Show fewer stores':language==='fr'?'Voir moins de marchands':language==='ar'?'عرض متاجر أقل':'Ver menos tiendas')
          : (language==='en'?`See all stores (+${extra})`:language==='fr'?`Voir tous les marchands (+${extra})`:language==='ar'?`عرض كل المتاجر (+${extra})`:`Ver todas las tiendas (+${extra})`);
        more.addEventListener('click',()=>{ storesExpanded=!storesExpanded; renderSidebar(); });
        nodes.push(more);
      }
      storeList.replaceChildren(...nodes);
    }
  }
  function renderFilterChips() {
    if(!filterChips) return;
    const chips=[];
    const countLabelText=language==='en'
      ? `${rows.length} verified offer${rows.length===1?'':'s'}`
      : language==='fr'
      ? `${rows.length} offre${rows.length===1?'':'s'} vérifiée${rows.length===1?'':'s'}`
      : language==='ar'
      ? `${rows.length} عروض موثّقة`
      : `${rows.length} oferta${rows.length===1?'':'s'} verificada${rows.length===1?'':'s'}`;
    const count=el('span',countLabelText,'chip');
    filterChips.replaceChildren(count);
    const addChip=(label, clear)=>{
      const btn=document.createElement('button');
      btn.type='button';
      btn.textContent=label+' ×';
      btn.addEventListener('click',()=>{ clear(); refreshView(); });
      filterChips.append(btn);
    };
    if(category?.value) addChip(categoryLabels[category.value]||category.value, ()=>{ category.value=''; });
    if(retailer?.value) addChip(retailer.value, ()=>{ retailer.value=''; });
    if(priceBand) addChip(priceBand, ()=>{ priceBand=''; for(const inputBand of priceInputs) inputBand.checked=inputBand.value===''; });
    if(minDiscount) addChip('≥ '+minDiscount+'%', ()=>{ minDiscount=''; if(minDiscountInput) minDiscountInput.value=''; });
    if(activeFilters()) {
      const clear=document.createElement('button');
      clear.type='button';
      clear.textContent=language==='en'?'Clear':language==='fr'?'Effacer':language==='ar'?'مسح':'Limpiar';
      clear.addEventListener('click',()=>clearBtn?.click());
      filterChips.append(clear);
    }
    filterChips.hidden=!sourceRows.length;
  }
  function renderDeals() {
    if(!dealsSection || !dealsList) return;
    const searching=Boolean(input.value.trim() || category?.value || retailer?.value || priceBand || dealsOnly?.checked);
    const deals=sourceRows.filter(row=>row.discount).sort((a,b)=>b.discount-a.discount).slice(0,5);
    dealsSection.hidden=searching || deals.length<2;
    dealsList.replaceChildren();
    if(dealsSection.hidden) return;
    for(const row of deals) dealsList.append(buildCard(row));
  }
  function setNotice(next) {
    notice=next;
    const base=activeFilters() && (category?.value || retailer?.value) ?
      (countLabel(rows.length)+' · '+currencies[market.value]+'. '+t[7]) : notice;
    const fresh=sourceRows.length ? catalogFreshnessText(sourceRows, language, date => clock.format(date)) : '';
    const text=fresh ? base+' '+fresh : base;
    if(!status) return;
    if(language!=='ar') status.textContent=text;
    else {
      status.replaceChildren();
      status.dir='rtl';
      const stamp=sourceRows.length && latestFeedStamp(sourceRows) ? clock.format(new Date(latestFeedStamp(sourceRows))) : '';
      const marker='أحدث سعر في التغذية:';
      const appendNumbers=(target, value)=>{
        const re=/[0-9][0-9:./,\s€$%–-]*[0-9%€$]|[0-9]+/g;
        let last=0;
        for(const match of value.matchAll(re)) {
          if(match.index>last) target.append(document.createTextNode(value.slice(last, match.index)));
          const bdi=document.createElement('bdi');
          bdi.dir='ltr';
          bdi.textContent=match[0];
          target.append(bdi);
          last=match.index+match[0].length;
        }
        if(last<value.length) target.append(document.createTextNode(value.slice(last)));
      };
      const addLine=(fill)=>{
        const line=document.createElement('span');
        line.className='status-line';
        fill(line);
        status.append(line);
      };
      if(stamp && text.includes(marker) && text.includes(stamp)) {
        const at=text.indexOf(marker);
        const before=text.slice(0, at).trim();
        const after=text.slice(at+marker.length).trim();
        const stampAt=after.indexOf(stamp);
        const tail=stampAt>=0 ? after.slice(stampAt+stamp.length).replace(/^\.\s*/, '').trim() : after;
        if(before) addLine(line=>appendNumbers(line, before));
        addLine(line=>{
          line.append(document.createTextNode(marker+' '));
          const when=document.createElement('bdi');
          when.dir='ltr';
          when.className='catalog-stamp';
          when.textContent=stamp;
          line.append(when, document.createTextNode('.'));
        });
        if(tail) addLine(line=>appendNumbers(line, tail));
      } else addLine(line=>appendNumbers(line, text));
    }
  }
  function displayArt(kind) {
    const decor=el('div','','catalog-art'); decor.dataset.kind=kind; decor.setAttribute('aria-hidden','true');
    const ns='http://www.w3.org/2000/svg', svg=document.createElementNS(ns,'svg'), path=document.createElementNS(ns,'path');
    svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('fill','none');svg.setAttribute('stroke','currentColor');svg.setAttribute('stroke-width','1.45');
    svg.setAttribute('stroke-linecap','round');svg.setAttribute('stroke-linejoin','round');path.setAttribute('d',catalogArtPaths[kind]);svg.append(path);
    decor.append(el('span',categoryLabels[kind]),svg);return decor;
  }
  function showSkeletons() {
    list.replaceChildren();
    for(let i=0;i<8;i++) {
      const card=el('li','','catalog-card catalog-skeleton');
      card.setAttribute('aria-hidden','true');
      const block=el('div','','skel-block');
      card.append(block, el('div','','skel-line short'), el('div','','skel-line'), el('div','','skel-line mid'));
      list.append(card);
    }
  }
  const retryCopy={es:'Reintentar',en:'Try again',fr:'Réessayer',ar:'إعادة المحاولة'};
  const sheetCopy={
    es:{open:'Ver ficha',title:'Ficha del producto',store:'Tienda',market:'Mercado',stamp:'Fecha del precio en el feed',ref:'Precio de referencia',none:'Sin precio de referencia verificado',compare:'Comparación en este mercado',disclosure:'Publicidad · Algunos enlaces son de afiliado. La compra se completa en la tienda.',close:'Cerrar'},
    en:{open:'View details',title:'Product details',store:'Store',market:'Market',stamp:'Price date in the feed',ref:'Reference price',none:'No verified reference price',compare:'Comparison in this market',disclosure:'Advertising · Some links are affiliate links. The purchase is completed at the store.',close:'Close'},
    fr:{open:'Voir la fiche',title:'Fiche produit',store:'Boutique',market:'Marché',stamp:'Date du prix dans le flux',ref:'Prix de référence',none:'Aucun prix de référence vérifié',compare:'Comparaison sur ce marché',disclosure:'Publicité · Certains liens sont affiliés. L’achat se termine dans la boutique.',close:'Fermer'},
    ar:{open:'عرض البطاقة',title:'بطاقة المنتج',store:'المتجر',market:'السوق',stamp:'تاريخ السعر في التغذية',ref:'السعر المرجعي',none:'لا يوجد سعر مرجعي موثّق',compare:'المقارنة في هذا السوق',disclosure:'إعلان · بعض الروابط تابعة. تكتمل عملية الشراء في المتجر.',close:'إغلاق'}
  };
  function showEmpty(message, options={}) {
    if(!empty) return;
    empty.hidden=false;
    empty.replaceChildren(el('strong',emptyTitle), el('p',message||t[2]));
    if(options.clear) {
      const btn=document.createElement('button');
      btn.type='button';
      btn.className='catalog-button';
      btn.textContent=clearCopy[language]||clearCopy.es;
      btn.addEventListener('click',()=>clearBtn?.click());
      empty.append(btn);
    }
    if(options.retry) {
      const btn=document.createElement('button');
      btn.type='button';
      btn.className='catalog-button';
      btn.textContent=retryCopy[language]||retryCopy.es;
      btn.addEventListener('click',()=>search(false));
      empty.append(btn);
    }
  }
  function rememberView(row) {
    if(!row || !storage) return;
    recordRecent(storage, {...row, market:market.value, currency:currencies[market.value]}, market.value);
    document.dispatchEvent(new CustomEvent('alvenook:recent'));
  }
  function publishCatalog(extra={}) {
    document.dispatchEvent(new CustomEvent('alvenook:catalog', {detail:{
      rows: sourceRows, market: market.value, language, partial: extra.partial===true,
      failed: extra.failed===true, loading: extra.loading===true || catalogLoading, stamp: feedStamp
    }}));
  }
  async function refreshVisiblePrices(ids) {
    if (!loadedListings?.length || !Array.isArray(ids) || !ids.length) return;
    let changed=false;
    for (const id of ids.slice(0, 12)) {
      const row=loadedListings.find(item => item.id===id);
      if (!row) continue;
      const latest=await latestHistoryPrice(id);
      if (!latest) continue;
      const feedDay=String(row.feedUpdatedAt||'').slice(0,10);
      if (feedDay && latest.date<=feedDay) continue;
      if (row.price===latest.price) continue;
      row.price=latest.price;
      row.feedUpdatedAt=latest.date+'T12:00:00.000Z';
      changed=true;
    }
    if (!changed) return;
    setSource(matchQuery(loadedListings, input.value.trim()));
    publishCatalog({loading:false, partial:false});
  }
  document.addEventListener('alvenook:refresh-prices', event => { refreshVisiblePrices(event.detail?.ids); });
  function openProductSheet(row) {
    rememberView(row);
    if (row?.id) refreshVisiblePrices([row.id]);
    const copy=sheetCopy[language]||sheetCopy.es;
    let sheet=document.querySelector('[data-product-sheet]');
    if(!sheet) {
      sheet=document.createElement('div');
      sheet.className='product-sheet';
      sheet.dataset.productSheet='';
      sheet.hidden=true;
      document.body.append(sheet);
      sheet.addEventListener('click',event=>{ if(event.target===sheet || event.target.closest('[data-close-sheet]')) sheet.hidden=true; });
      document.addEventListener('keydown',event=>{ if(event.key==='Escape') sheet.hidden=true; });
    }
    const panel=document.createElement('div');
    panel.className='product-sheet-panel';
    panel.setAttribute('role','dialog');
    panel.setAttribute('aria-modal','true');
    const head=document.createElement('div');
    head.className='product-sheet-head';
    const title=el('h2',copy.title);
    const close=document.createElement('button');
    close.type='button';
    close.dataset.closeSheet='';
    close.setAttribute('aria-label',copy.close);
    close.textContent='×';
    head.append(title, close);
    const name=el('h3',row.name); name.dir='auto';
    const meta=document.createElement('dl');
    meta.className='product-sheet-meta';
    const addMeta=(label,value)=>{
      const dt=el('dt',label); const dd=el('dd',value); dd.dir='auto'; meta.append(dt, dd);
    };
    addMeta(copy.store, row.store);
    addMeta(copy.market, (market.value==='us'?'US · USD':'ES · EUR'));
    const rowStamp=row.feedUpdatedAt ? clock.format(new Date(row.feedUpdatedAt)) : (language==='en'?'Not available':language==='fr'?'Non disponible':language==='ar'?'غير متوفر':'No disponible');
    addMeta(copy.stamp, rowStamp);
    if (row.feedUpdatedAt) meta.lastElementChild.dir = 'ltr';
    addMeta(copy.ref, row.oldPrice?formatPrice(row.oldPrice,currencies[market.value],language):copy.none);
    if(row.ean || row.gtin) addMeta(language==='en'?'Barcode':language==='fr'?'Code-barres':language==='ar'?'الرمز الشريطي':'Código de barras', row.ean || row.gtin);
    const historyBox=document.createElement('div');
    historyBox.className='price-history';
    historyBox.dataset.priceHistory='';
    historyBox.append(el('h3', language==='en'?'Price history':language==='fr'?'Historique des prix':language==='ar'?'سجل السعر':'Historial de precio'));
    historyBox.append(el('p', language==='en'?'Loading recorded prices…':language==='fr'?'Chargement des prix enregistrés…':language==='ar'?'جارٍ تحميل الأسعار المسجّلة…':'Cargando precios registrados…','drawer-note'));
    const compare=el('h3',copy.compare);
    const listPeers=document.createElement('ul');
    listPeers.className='product-sheet-peers';
    const sameCode=sourceRows.filter(item=>item.link!==row.link && ((row.ean && item.ean===row.ean) || (row.gtin && item.gtin===row.gtin)));
    const sameName=sourceRows.filter(item=>item.link!==row.link && normalize(item.name)===normalize(row.name));
    const peers=sameCode.length?sameCode:sameName;
    const compareNote=el('p', peers.length
      ? (language==='en'?'Same product found in more than one store listing.':language==='fr'?'Même produit trouvé dans plusieurs fiches.':language==='ar'?'وُجد المنتج نفسه في أكثر من بطاقة متجر.':'El mismo producto aparece en más de una ficha.')
      : (language==='en'?'This catalog currently has no identical product in another store. Use Compare to look at similar products side by side.':language==='fr'?'Ce catalogue n’a pas le même produit dans une autre boutique. Utilisez Comparer pour voir des produits similaires côte à côte.':language==='ar'?'لا يوجد حالياً المنتج نفسه في متجر آخر. استخدم قارن لعرض منتجات مشابهة جنباً إلى جنب.':'Este catálogo no tiene ahora el mismo producto en otra tienda. Usa Comparar para ver productos similares lado a lado.'),'drawer-note');
    for(const peer of (peers.length?peers:[row])) {
      const item=document.createElement('li');
      const label=el('span',peer.store+' · '+(peer.price?formatPrice(peer.price,currencies[market.value],language):t[4]));
      label.dir='auto';
      item.append(label);
      listPeers.append(item);
    }
    const note=el('p',copy.disclosure,'drawer-note');
    const cta=document.createElement('a');
    cta.className='catalog-cta';
    cta.href=row.link; cta.target='_blank'; cta.rel='sponsored nofollow noopener noreferrer';
    cta.textContent=(language==='es'?'Ver en tienda':t[3])+' ↗';
    cta.addEventListener('click',()=>rememberView(row));
    const compareBtn=document.createElement('button');
    compareBtn.type='button';
    compareBtn.className='catalog-details';
    compareBtn.dataset.compareLink=row.link;
    compareBtn.textContent=language==='en'?'Compare':language==='fr'?'Comparer':language==='ar'?'قارن':'Comparar';
    panel.append(head, name, meta, historyBox, compare, compareNote, listPeers, note, compareBtn, cta);
    sheet.replaceChildren(panel);
    sheet.hidden=false;
    close.focus();
    loadPriceHistory(row, historyBox);
  }
  async function loadPriceHistory(row, box) {
    const title=box.querySelector('h3');
    box.replaceChildren(title);
    if(!row.id) {
      box.append(el('p', language==='en'?'No product identifier is available, so history cannot be loaded.':language==='fr'?'Aucun identifiant produit n’est disponible, l’historique ne peut pas être chargé.':language==='ar'?'لا يتوفر معرّف للمنتج، لذلك لا يمكن تحميل السجل.':'No hay identificador de producto, así que no se puede cargar el historial.','drawer-note'));
      return;
    }
    try {
      const response=await fetch('https://ofertix-api.onrender.com/api/products/'+encodeURIComponent(row.id)+'/price-history',{credentials:'omit',referrerPolicy:'no-referrer'});
      const json=await response.json();
      const points=Array.isArray(json?.data?.history)?json.data.history:[];
      const state=historyState(points);
      if(state.kind==='insufficient') {
        box.append(el('p', language==='en'?'Not enough recorded prices to draw a history.':language==='fr'?'Pas assez de prix enregistrés pour tracer un historique.':language==='ar'?'لا توجد أسعار مسجّلة كافية لعرض سجل.':'No hay suficientes precios registrados para mostrar un historial.','drawer-note'));
      } else if(state.kind==='flat') {
        box.append(el('p', language==='en'?'Recorded prices did not change in the available dates.':language==='fr'?'Les prix enregistrés n’ont pas changé aux dates disponibles.':language==='ar'?'لم تتغير الأسعار المسجّلة في التواريخ المتاحة.':'Los precios registrados no cambiaron en las fechas disponibles.','drawer-note'));
      }
      if(state.points.length) {
        const list=document.createElement('ol');
        list.className='history-list';
        for(const point of state.points) {
          const item=document.createElement('li');
          const stamp=new Date(point.date);
          item.textContent=(Number.isNaN(stamp.getTime())?point.date:stamp.toLocaleDateString(language==='ar'?'ar-u-nu-latn':language==='fr'?'fr-FR':language==='en'?'en-GB':'es-ES').replace(/[\u200e\u200f\u061c]/g,''))+' · '+formatPrice(point.newPrice, currencies[market.value], language);
          list.append(item);
        }
        box.append(list);
      }
    } catch {
      box.append(el('p', language==='en'?'Price history could not be loaded.':language==='fr'?'L’historique des prix n’a pas pu être chargé.':language==='ar'?'تعذّر تحميل سجل السعر.':'No se pudo cargar el historial de precios.','drawer-note'));
    }
  }
  async function lookupBarcode(code) {
    const digits=barcodeDigits(code);
    if(!digits) return [];
    try {
      const response=await fetch('https://ofertix-api.onrender.com/api/scan/product',{
        method:'POST', credentials:'omit', referrerPolicy:'no-referrer',
        headers:{'Content-Type':'application/json'},
        body:JSON.stringify({code:digits, countryCode:market.value})
      });
      const json=await response.json();
      return Array.isArray(json?.data?.products)?selectOffers(json.data.products, market.value, ''):[];
    } catch {
      return [];
    }
  }
  function hideEmpty() { if(empty) empty.hidden=true; }
  const caches=new Map();
  more.textContent=t[5];
  if(clearBtn) clearBtn.textContent=clearCopy[language]||clearCopy.es;
  function buildCard(row) {
    const card=el('li','','catalog-card');
    if(typeof row.price==='number') livePrices.set(row.link, row.price);
    const body=el('div','','catalog-card-link');
    const name=el('button',row.name,'catalog-card-title'); name.type='button'; name.dir='auto';
    name.addEventListener('click',()=>openProductSheet(row));
    const store=el('p','✓ '+row.store,'catalog-store-badge'); store.dir='auto';
    const cta=document.createElement('a');
    cta.className='catalog-cta';
    cta.href=row.link;cta.target='_blank';cta.rel='sponsored nofollow noopener noreferrer';
    cta.textContent=(language==='es'?'Ver en tienda':t[3])+' ↗';
    cta.addEventListener('click',()=>rememberView(row));
    const sheetBtn=document.createElement('button');
    sheetBtn.type='button';
    sheetBtn.className='catalog-details';
    sheetBtn.textContent=language==='en'?'Details':language==='fr'?'Détails':language==='ar'?'التفاصيل':'Detalles';
    sheetBtn.addEventListener('click',()=>openProductSheet(row));
    const compareBtn=document.createElement('button');
    compareBtn.type='button';
    compareBtn.className='card-compare';
    compareBtn.dataset.compareLink=row.link;
    compareBtn.setAttribute('aria-pressed','false');
    compareBtn.setAttribute('aria-label', language==='en'?'Compare':language==='fr'?'Comparer':language==='ar'?'قارن':'Comparar');
    compareBtn.textContent='⇄';
    const art=displayArt(row.category||'other');
    let media=art;
    if(row.image) {
      media=el('button','','catalog-photo');
      media.type='button';
      media.setAttribute('aria-label',(sheetCopy[language]||sheetCopy.es).open+' · '+row.name);
      const img=document.createElement('img');
      img.alt=row.name;img.loading='lazy';img.decoding='async';img.referrerPolicy='no-referrer';img.src=row.image;
      img.addEventListener('error',()=>{
        failedImages.add(row.image);
        media.replaceWith(art);
      },{once:true});
      media.append(img);
      media.addEventListener('click',()=>openProductSheet(row));
    }
    body.append(media);
    if(row.stale) body.append(el('span', language==='en'?'Price older than 30 days':language==='fr'?'Prix de plus de 30 jours':language==='ar'?'سعر أقدم من 30 يوماً':'Precio de hace más de 30 días','stale-tag'));
    if(row.price) {
      const priceRow=el('div','','catalog-price-row');
      const price=el('p',formatPrice(row.price,currencies[market.value],language),'catalog-price');price.dir='ltr';
      priceRow.append(price);
      if(row.oldPrice) {
        const old=el('span',formatPrice(row.oldPrice,currencies[market.value],language),'catalog-old-price');old.dir='ltr';
        old.title=oldPriceText;
        priceRow.append(old);
      }
      body.append(priceRow);
      const stamp=priceStamp(row);
      if (stamp) body.append(stamp);
    } else body.append(el('p',t[4],'catalog-store'));
    body.append(name, store);
    const actions=document.createElement('div');
    actions.className='card-actions';
    actions.append(cta, sheetBtn);
    body.append(actions);
    const fav=document.createElement('button');
    fav.type='button';
    fav.className='card-fav';
    fav.dataset.favLink=row.link;
    const saved=isFavorite(storage, row.link);
    fav.setAttribute('aria-pressed', saved?'true':'false');
    fav.setAttribute('aria-label', saved?favCopy[language].saved:favCopy[language].save);
    fav.textContent=saved?'♥':'♡';
    fav.addEventListener('click',event=>{
      event.preventDefault();
      event.stopPropagation();
      const result=toggleFavoriteState(storage, {...row, market:market.value, currency:currencies[market.value]});
      if(result.limited) document.dispatchEvent(new CustomEvent('alvenook:notice', {detail:{kind:'fav-limit'}}));
      syncFavoriteUi();
    });
    card.append(body, fav, compareBtn);
    return card;
  }
  function render(limit=12) {
    if (!Number.isInteger(limit)) limit=12;
    if(shown===0) list.replaceChildren();
    hideEmpty();
    const next=rows.slice(shown,shown+limit);
    for(const row of next) if(row.image && !failedImages.has(row.image)) list.append(buildCard(row));
    shown+=next.length;more.hidden=shown>=rows.length;
    if(!rows.length && section.getAttribute('aria-busy')!=='true') {
      showEmpty(notice||t[2], {clear:activeFilters(), retry:feedFailed && !fallbackRows && !loadedProducts});
    }
  }
  function applyLocalQuery() {
    const q=input.value.trim();
    if(loadedListings && loadedMarket===market.value) {
      list.replaceChildren();shown=0;
      setSource(matchQuery(loadedListings,q));
      const fullText=countLabel(sourceRows.length)+' · '+currencies[market.value]+'. '+t[7];
      setNotice(sourceRows.length ? fullText : t[2]);
      render();
      return true;
    }
    if(loadedProducts && loadedMarket===market.value) {
      list.replaceChildren();shown=0;
      setSource(selectOffers(loadedProducts,market.value,q));
      const fullText=countLabel(sourceRows.length)+' · '+currencies[market.value]+'. '+t[7];
      setNotice(sourceRows.length ? fullText : t[2]);
      render();
      return true;
    }
    if(fallbackRows && loadedMarket===market.value) {
      list.replaceChildren();shown=0;
      setSource(matchQuery(fallbackRows,q));
      const fullText=countLabel(sourceRows.length)+' · '+currencies[market.value]+'. '+t[7];
      setNotice(sourceRows.length ? fullText : t[2]);
      render();
      return true;
    }
    return false;
  }
  async function search(scroll) {
    const id=++sequence, selected=market.value, q=input.value.trim();
    pending?.abort();
    pending=new AbortController();
    const current=pending;
    const timeout=setTimeout(()=>current.abort(),120000);
    section.hidden=false;section.setAttribute('aria-busy','true');more.hidden=true;hideEmpty();
    if(category) category.value='';
    if(retailer) retailer.value='';
    priceBand='';
    minDiscount='';
    feedFailed=false;
    if(dealsOnly) dealsOnly.checked=false;
    if(minDiscountInput) minDiscountInput.value='';
    if(stockOnly) stockOnly.checked=false;
    for(const inputBand of priceInputs) inputBand.checked=inputBand.value==='';
    catalogLoading=true;
    shown=0;livePrices.clear();setSource([]);fallbackRows=null;loadedProducts=null;loadedListings=null;setNotice(t[0]);showSkeletons();syncPills();syncStockFilter();
    publishCatalog({loading:true});
    const showPreview=loadSnapshot(selected,'',current.signal).then(preview=>{
      if(id!==sequence || loadedListings || !preview?.rows?.length) return;
      fallbackRows=preview.rows; loadedMarket=selected;
      feedStamp=latestFeedStamp(preview.rows) ? clock.format(new Date(latestFeedStamp(preview.rows))) : clock.format(preview.stamp);
      setSource(matchQuery(preview.rows,q));
      previewLabel=countLabel(sourceRows.length)+' · '+currencies[selected]+'. '+t[7];
      setNotice(sourceRows.length ? previewLabel : t[2]);
      publishCatalog({loading:true, partial:true});
      render();
    }).catch(()=>{});
    if(scroll) {
      const currentURL=new URL(location.href);
      currentURL.searchParams.set('market',selected);
      if(q) currentURL.searchParams.set('q',q);else currentURL.searchParams.delete('q');
      currentURL.hash='catalog-results';
      history.replaceState(null,'',currentURL);
    }
    if(scroll) section.scrollIntoView({block:'start'});
    let previewLabel='';
    const applyListings=(listings, stamp)=>{
      loadedListings=listings; loadedProducts=null; fallbackRows=null; loadedMarket=selected;
      const latest=latestFeedStamp(listings);
      feedStamp=latest ? clock.format(new Date(latest)) : (stamp ? clock.format(new Date(stamp)) : '');
      list.replaceChildren(); shown=0;
      setSource(matchQuery(listings,q));
      syncStockFilter();
      const fullText=countLabel(sourceRows.length)+' · '+currencies[selected]+'. '+t[7];
      previewLabel=fullText;
      setNotice(sourceRows.length ? fullText : t[2]);
      section.setAttribute('aria-busy','false');
      render();
      catalogLoading=false;
      publishCatalog({loading:false, partial:false});
    };
    try {
      const index=await loadCatalogIndex(selected, current.signal);
      if(id!==sequence) return;
      if(index && catalogIndexIsFresh(index.stamp)) {
        applyListings(index.rows, index.stamp);
        return;
      }
      if(index) {
        applyListings(index.rows, index.stamp);
        const cachedLive=await readLiveCache(selected);
        if(id!==sequence) return;
        if(cachedLive && cachedLive.savedAt >= index.stamp) {
          applyListings(cachedLive.listings, cachedLive.savedAt);
          return;
        }
        try {
          const result=await loadMarket(selected, current.signal);
          if(id!==sequence || result.partial || !result.products.length) return;
          const live=selectOffers(result.products, selected, '');
          if(!live.length) return;
          await writeLiveCache(selected, live);
          applyListings(live, Date.now());
        } catch {}
        return;
      }
      const cachedLive=await readLiveCache(selected);
      if(id!==sequence) return;
      if(cachedLive) {
        applyListings(cachedLive.listings, cachedLive.savedAt);
        return;
      }
      await showPreview;
      let entry=caches.get(selected);
      if(!entry || Date.now()-entry.time>120000) {
        const result=await loadMarket(selected,current.signal);
        entry={...result,time:Date.now()};
        if(!entry.partial && id===sequence) caches.set(selected,entry);
      }
      if(id!==sequence) return;
      if(entry.partial) {
        await showPreview;
        if(id!==sequence) return;
        feedFailed=!fallbackRows;
        setNotice(fallbackRows ? (sourceRows.length ? previewLabel : t[2]) : partialText);
        catalogLoading=false;
        publishCatalog({failed:!fallbackRows, partial:true, loading:false});
        if(!rows.length) { list.replaceChildren(); showEmpty(fallbackRows ? t[2] : partialText, {retry:true}); }
        return;
      }
      loadedProducts=entry.products; loadedListings=selectOffers(entry.products, selected, ''); fallbackRows=null; loadedMarket=selected;
      if(!entry.partial) writeLiveCache(selected, loadedListings);
      feedStamp=latestFeedStamp(selectOffers(entry.products,selected,q)) ? clock.format(new Date(latestFeedStamp(selectOffers(entry.products,selected,q)))) : '';
      if(activeFilters()) {list.replaceChildren();shown=0;}
      setSource(selectOffers(entry.products,selected,q));
      if(!sourceRows.length && barcodeDigits(q)) {
        const scanned=await lookupBarcode(q);
        if(id===sequence && scanned.length) setSource(scanned);
      }
      syncStockFilter();
      const fullText=countLabel(sourceRows.length)+' · '+currencies[selected]+'. '+t[7];
      setNotice(sourceRows.length ? fullText : t[2]);
      catalogLoading=false;
      publishCatalog({loading:false, partial:false});
      render(Math.max(0,12-shown));
    } catch {
      if(id===sequence && !loadedListings) {
        feedFailed=!fallbackRows;
        setNotice(fallbackRows ? (sourceRows.length ? previewLabel : t[2]) : t[1]);
        catalogLoading=false;
        publishCatalog({failed:!fallbackRows, partial:Boolean(fallbackRows), loading:false});
        if(!rows.length) { list.replaceChildren(); showEmpty(fallbackRows ? t[2] : t[1], {retry:!fallbackRows}); }
      }
    }
    finally { clearTimeout(timeout);if(id===sequence){ catalogLoading=false; section.setAttribute('aria-busy','false'); } }
  }
  function refreshView() {
    list.replaceChildren();shown=0;chooseRows();setNotice(notice);syncPills();syncClear();renderSidebar();renderDeals();renderHero();renderFilterChips();render();
  }
  form.addEventListener('submit',e=>{e.preventDefault();search(true);});
  const suggest=document.createElement('div');
  suggest.className='search-suggest';
  suggest.dataset.searchSuggest='';
  suggest.hidden=true;
  suggest.setAttribute('role','listbox');
  document.body.append(suggest);
  function hideSuggest() { suggest.hidden=true; suggest.replaceChildren(); }
  function showSuggest(field) {
    const matches=liveSearchMatches(sourceRows.length?sourceRows:(fallbackRows||[]), field.value, 4);
    if(!field.value.trim() || !matches.length) { hideSuggest(); return; }
    const box=field.getBoundingClientRect();
    suggest.style.insetInlineStart=Math.max(8, box.left)+'px';
    suggest.style.top=(box.bottom+8+window.scrollY)+'px';
    suggest.style.position='absolute';
    suggest.replaceChildren(...matches.map(row=>{
      const btn=document.createElement('button');
      btn.type='button';
      btn.setAttribute('role','option');
      if(row.image) {
        const img=document.createElement('img');
        img.src=row.image; img.alt=''; img.loading='lazy'; img.referrerPolicy='no-referrer';
        btn.append(img);
      } else {
        const fallback=el('span','','suggest-fallback');
        btn.append(fallback);
      }
      const text=document.createElement('span');
      const title=document.createElement('strong'); title.textContent=row.name; title.dir='auto';
      const store=document.createElement('span'); store.textContent=row.store+(row.discount?' · -'+row.discount+'%':''); store.dir='auto';
      text.append(title, store);
      const price=document.createElement('em');
      price.textContent=row.price?formatPrice(row.price,currencies[market.value],language):'';
      price.dir='ltr';
      btn.append(text, price);
      btn.addEventListener('click',()=>{
        input.value=row.name;
        hideSuggest();
        openProductSheet(row);
        if(!applyLocalQuery()) search(false);
      });
      return btn;
    }));
    suggest.hidden=false;
  }
  input.addEventListener('input',()=>{
    showSuggest(input);
    clearTimeout(instantTimer);
    instantTimer=setTimeout(()=>{
      const currentURL=new URL(location.href);
      currentURL.searchParams.set('market',market.value);
      const q=input.value.trim();if(q) currentURL.searchParams.set('q',q);else currentURL.searchParams.delete('q');
      history.replaceState(null,'',currentURL);
      if(!applyLocalQuery()) search(false);
    },220);
  });
  stickyInput?.addEventListener('input',()=>{ showSuggest(stickyInput); });
  document.addEventListener('click',event=>{ if(!event.target.closest('.search-suggest') && event.target!==input && event.target!==stickyInput) hideSuggest(); });
  market.addEventListener('change',()=>{
    const currentURL=new URL(location.href);
    currentURL.searchParams.set('market',market.value);
    const q=input.value.trim();if(q) currentURL.searchParams.set('q',q);else currentURL.searchParams.delete('q');
    history.replaceState(null,'',currentURL);
    updatePriceLabels();
    updateTrust();
    search(false);
  });
  function updatePriceLabels() {
    const symbol=market.value==='us'?'$':'€';
    const labels=language==='en'
      ? ['Any price','Up to 50 '+symbol,'50 '+symbol+' – 200 '+symbol,'200 '+symbol+' – 500 '+symbol,'Over 500 '+symbol]
      : language==='fr'
      ? ['Tous les prix','Jusqu’à 50 '+symbol,'50 '+symbol+' – 200 '+symbol,'200 '+symbol+' – 500 '+symbol,'Plus de 500 '+symbol]
      : language==='ar'
      ? ['كل الأسعار','حتى 50 '+symbol,'50 '+symbol+' – 200 '+symbol,'200 '+symbol+' – 500 '+symbol,'أكثر من 500 '+symbol]
      : ['Cualquier precio','Hasta 50 '+symbol,'50 '+symbol+' – 200 '+symbol,'200 '+symbol+' – 500 '+symbol,'Más de 500 '+symbol];
    document.querySelectorAll('[data-price-label]').forEach((node,i)=>{
      if(!labels[i]) return;
      if(language!=='ar' || !/\d/.test(labels[i])) { node.textContent=labels[i]; return; }
      const match=labels[i].match(/^(.*?)(\d.*)$/);
      node.replaceChildren();
      if(match[1]) node.append(document.createTextNode(match[1]));
      const bdi=document.createElement('bdi');
      bdi.dir='ltr';
      bdi.textContent=match[2];
      node.append(bdi);
    });
  }
  updatePriceLabels();
  updateTrust();
  for(const filter of [category,retailer,order]) filter?.addEventListener('change',refreshView);
  for(const pill of pills) pill.addEventListener('click',()=>{
    if(!category) return;
    const next=pill.dataset.categoryPill||'';
    category.value=!next || category.value===next ? '' : next;
    if(filters) filters.hidden=false;
    refreshView();
  });
  clearBtn?.addEventListener('click',()=>{
    if(category) category.value='';
    if(retailer) retailer.value='';
    if(order) order.value='';
    priceBand='';
    minDiscount='';
    if(dealsOnly) dealsOnly.checked=false;
    if(minDiscountInput) minDiscountInput.value='';
    if(stockOnly) stockOnly.checked=false;
    for(const inputBand of priceInputs) inputBand.checked=inputBand.value==='';
    refreshView();
  });
  for(const inputBand of priceInputs) inputBand.addEventListener('change',()=>{
    priceBand=inputBand.checked?inputBand.value:'';
    refreshView();
  });
  dealsOnly?.addEventListener('change',refreshView);
  minDiscountInput?.addEventListener('change',()=>{
    minDiscount=minDiscountInput.value;
    refreshView();
  });
  stockOnly?.addEventListener('change',refreshView);
  const showDeals=()=>{
    if(category) category.value='';
    if(retailer) retailer.value='';
    priceBand='';
    minDiscount='';
    if(dealsOnly) dealsOnly.checked=true;
    if(minDiscountInput) minDiscountInput.value='';
    if(stockOnly) stockOnly.checked=false;
    for(const inputBand of priceInputs) inputBand.checked=inputBand.value==='';
    refreshView();
    document.querySelector('#catalog-results')?.scrollIntoView({block:'start'});
  };
  for(const trigger of document.querySelectorAll('[data-show-deals]')) {
    trigger.addEventListener('click',event=>{ event.preventDefault(); showDeals(); });
  }
  filterToggle?.addEventListener('click',()=>{
    const open=!sidebar?.classList.contains('is-open');
    sidebar?.classList.toggle('is-open', open);
    filterToggle.setAttribute('aria-expanded', open?'true':'false');
  });
  stickyInput?.addEventListener('input',()=>{
    input.value=stickyInput.value;
    input.dispatchEvent(new Event('input',{bubbles:true}));
  });
  stickyInput?.addEventListener('keydown',(event)=>{
    if(event.key==='Enter'){ event.preventDefault(); form.requestSubmit(); }
  });
  const hero=document.querySelector('.hero-banner');
  if(hero && stickySearch) {
    const syncSticky=()=>{
      const past=hero.getBoundingClientRect().bottom<72;
      document.querySelector('.marketplace-home')?.classList.toggle('is-scrolled', past);
      if(stickyInput && stickyInput.value!==input.value) stickyInput.value=input.value;
    };
    window.addEventListener('scroll', syncSticky, {passive:true});
    input.addEventListener('input',()=>{ if(stickyInput) stickyInput.value=input.value; });
    syncSticky();
  }
  more.addEventListener('click',render);
  form.hidden=false;
  mountExperience({
    storage,
    language,
    getMarket:()=>market.value,
    getRows:()=>sourceRows,
    getQuery:()=>input.value,
    getCategory:()=>category?.value||'',
    retry:()=>search(false),
    openProductSheet,
    formatMarket:()=>market.value==='us'?'US · USD':'ES · EUR'
  });
  renderPartnerAds();
  syncFavoriteUi();
  document.addEventListener('alvenook:favorites', () => syncFavoriteUi());
  search(false);
}

const favCopy={
  es:{save:'Guardar en favoritos',saved:'Quitar de favoritos'},
  en:{save:'Save to favorites',saved:'Remove from favorites'},
  fr:{save:'Ajouter aux favoris',saved:'Retirer des favoris'},
  ar:{save:'حفظ في المفضلة',saved:'إزالة من المفضلة'}
};
const accountCopy={
  es:{account:'Mi cuenta',favorites:'Favoritos',name:'Nombre',email:'Email',market:'Mercado',language:'Idioma',save:'Guardar',edit:'Editar',signout:'Cerrar sesión',clear:'Borrar datos locales',note:'Guardado en este dispositivo · Sin coste',empty:'Aún no hay favoritos. Pulsa el corazón de una oferta para guardarla.',remove:'Quitar',close:'Cerrar',view:'Ver en la tienda ↗',watch:'Vigilar bajada de precio',watchOn:'Vigilando en este dispositivo',soon:'Alertas por email · Próximamente',drop:'Bajada detectada en este dispositivo',favTitle:'Tus favoritos guardados'},
  en:{account:'My account',favorites:'Favorites',name:'Name',email:'Email',market:'Market',language:'Language',save:'Save',edit:'Edit',signout:'Sign out',clear:'Clear local data',note:'Saved on this device · No cost',empty:'No favorites yet. Tap the heart on a deal to save it.',remove:'Remove',close:'Close',view:'View at retailer ↗',watch:'Watch for a price drop',watchOn:'Watching on this device',soon:'Email alerts · Coming soon',drop:'Drop detected on this device',favTitle:'Your saved favorites'},
  fr:{account:'Mon compte',favorites:'Favoris',name:'Nom',email:'E-mail',market:'Marché',language:'Langue',save:'Enregistrer',edit:'Modifier',signout:'Se déconnecter',clear:'Effacer les données locales',note:'Enregistré sur cet appareil · Sans frais',empty:'Aucun favori pour le moment. Touchez le cœur d’une offre pour l’enregistrer.',remove:'Retirer',close:'Fermer',view:'Voir chez le marchand ↗',watch:'Surveiller une baisse de prix',watchOn:'Surveillance sur cet appareil',soon:'Alertes e-mail · Bientôt',drop:'Baisse détectée sur cet appareil',favTitle:'Vos favoris enregistrés'},
  ar:{account:'حسابي',favorites:'المفضلة',name:'الاسم',email:'البريد',market:'السوق',language:'اللغة',save:'حفظ',edit:'تعديل',signout:'تسجيل الخروج',clear:'مسح البيانات المحلية',note:'محفوظ على هذا الجهاز · بلا تكلفة',empty:'لا توجد عناصر مفضلة بعد. اضغط القلب على عرض لحفظه.',remove:'إزالة',close:'إغلاق',view:'عرض في المتجر ↗',watch:'مراقبة انخفاض السعر',watchOn:'المراقبة على هذا الجهاز',soon:'تنبيهات البريد · قريبًا',drop:'انخفاض مكتشف على هذا الجهاز',favTitle:'مفضلاتك المحفوظة'}
};

function syncFavoriteUi() {
  const language=document.documentElement.lang;
  const favorites=readFavorites(storage);
  const count=document.querySelector('[data-fav-count]');
  if(count) {
    const badge=favoriteBadgeState(favorites.length);
    count.hidden=badge.hidden;
    count.textContent=badge.text;
  }
  const favBtn=document.querySelector('[data-open-favorites]');
  if(favBtn) {
    const tip=(accountCopy[language]||accountCopy.es).favTitle;
    favBtn.title=tip;
    favBtn.setAttribute('aria-label', favorites.length? tip+' ('+favorites.length+')' : tip);
  }
  for(const btn of document.querySelectorAll('.card-fav')) {
    const saved=favorites.some(row=>row.link===btn.dataset.favLink);
    btn.setAttribute('aria-pressed', saved?'true':'false');
    btn.setAttribute('aria-label', saved?(favCopy[language]||favCopy.es).saved:(favCopy[language]||favCopy.es).save);
    btn.textContent=saved?'♥':'♡';
    btn.classList.toggle('is-saved', saved);
  }
  const account=readAccount(storage);
  const avatar=document.querySelector('[data-account-avatar]');
  const label=document.querySelector('[data-account-label]');
  if(avatar) {
    const initials=accountInitials(account);
    avatar.replaceChildren();
    if(initials) avatar.textContent=initials;
    else {
      const ns='http://www.w3.org/2000/svg';
      const svg=document.createElementNS(ns,'svg');
      svg.setAttribute('viewBox','0 0 24 24'); svg.setAttribute('fill','none'); svg.setAttribute('stroke','currentColor'); svg.setAttribute('stroke-width','1.8');
      const circle=document.createElementNS(ns,'circle'); circle.setAttribute('cx','12'); circle.setAttribute('cy','8'); circle.setAttribute('r','3.2');
      const path=document.createElementNS(ns,'path'); path.setAttribute('d','M5.5 19c1.2-3.2 3.4-4.8 6.5-4.8S17.3 15.8 18.5 19');
      svg.append(circle, path); avatar.append(svg);
    }
  }
  if(label) label.textContent=account?.name || (accountCopy[language]||accountCopy.es).account;
  renderFavoritesPanel();
}

function partnerCard(ad, language, compact=false) {
  const copy=partnerCopy[language]||partnerCopy.es;
  const card=document.createElement('a');
  card.className=compact?'partner-card sidebar-partner':'partner-card';
  card.href=ad.href; card.target='_blank'; card.rel='sponsored nofollow noopener noreferrer';
  const badge=document.createElement('span'); badge.className='partner-badge'; badge.textContent=compact?copy.sidebar:copy.badge;
  const media=document.createElement('div'); media.className='partner-media';
  const img=document.createElement('img');
  img.src=ad.image; img.alt=partnerLabel(ad, language); img.loading='lazy'; img.decoding='async'; img.referrerPolicy='no-referrer';
  const fallback=document.createElement('div'); fallback.className='partner-fallback'; fallback.hidden=true;
  const fallbackBrand=document.createElement('strong'); fallbackBrand.textContent=ad.brand;
  const fallbackLabel=document.createElement('span'); fallbackLabel.textContent=partnerLabel(ad, language);
  fallback.append(fallbackBrand, fallbackLabel);
  img.addEventListener('error',()=>{ img.hidden=true; fallback.hidden=false; },{once:true});
  media.append(img, fallback);
  const label=partnerLabel(ad, language);
  const [brandTitle, brandSub]=label.split(' — ');
  const foot=document.createElement('div'); foot.className='partner-foot';
  const text=document.createElement('div');
  const title=document.createElement('h3'); title.textContent=brandTitle||label;
  text.append(title);
  if(brandSub) { const sub=document.createElement('p'); sub.textContent=brandSub; text.append(sub); }
  const cta=document.createElement('span'); cta.className='partner-cta'; cta.textContent=copy.cta;
  foot.append(text, cta);
  card.append(badge, media, foot);
  return card;
}

function renderPartnerAds() {
  const language=document.documentElement.lang;
  const grid=document.querySelector('[data-partner-grid]');
  if(grid) grid.replaceChildren(...featuredPartnerAds().filter(isSafePartnerAd).map(ad=>partnerCard(ad, language)));
  const sidebar=document.querySelector('[data-sidebar-ad]');
  const side=sidebarPartnerAd();
  if(sidebar && isSafePartnerAd(side)) sidebar.replaceChildren(partnerCard(side, language, true));
}

function localeHref(language) {
  if(language==='en') return '/en/';
  if(language==='fr') return '/fr/';
  if(language==='ar') return '/ar/';
  return '/';
}

function sourcePriceFor(link) {
  return livePrices.has(link) ? livePrices.get(link) : null;
}

function renderFavoritesPanel() {
  const panel=document.querySelector('[data-favorites-panel]');
  if(!panel) return;
  const language=document.documentElement.lang;
  const t=accountCopy[language]||accountCopy.es;
  const favorites=readFavorites(storage);
  panel.replaceChildren();
  if(!favorites.length) {
    const empty=document.createElement('p'); empty.className='drawer-empty'; empty.textContent=t.empty; panel.append(empty); return;
  }
  for(const row of favorites) {
    const item=document.createElement('article'); item.className='fav-item';
    if(row.image) {
      const img=document.createElement('img'); img.src=row.image; img.alt=''; img.loading='lazy'; img.referrerPolicy='no-referrer';
      item.append(img);
    }
    const body=document.createElement('div');
    const name=document.createElement('h3'); name.textContent=row.name; name.dir='auto';
    const store=document.createElement('p'); store.className='catalog-store-badge'; store.textContent='✓ '+row.store;
    const price=document.createElement('p'); price.className='catalog-price';
    if(row.price) price.textContent=formatPrice(row.price, currencies[row.market||'es'], language);
    const link=document.createElement('a'); link.href=row.link; link.target='_blank'; link.rel='sponsored nofollow noopener noreferrer'; link.textContent=t.view;
    const watch=document.createElement('label'); watch.className='fav-watch';
    const watchInput=document.createElement('input'); watchInput.type='checkbox'; watchInput.checked=row.watch===true;
    watchInput.addEventListener('change',()=>{ setFavoriteWatch(storage, row.link, watchInput.checked); syncFavoriteUi(); });
    const watchText=document.createElement('span'); watchText.textContent=row.watch?t.watchOn:t.watch;
    watch.append(watchInput, watchText);
    const soon=document.createElement('p'); soon.className='drawer-note'; soon.textContent=t.soon;
    const live=sourcePriceFor(row.link);
    if(row.watch && typeof row.price==='number' && typeof live==='number' && live<row.price) {
      const drop=document.createElement('p'); drop.className='fav-drop'; drop.textContent=t.drop; body.append(name, store, price, drop, watch, soon, link);
    } else {
      body.append(name, store, price, watch, soon, link);
    }
    const remove=document.createElement('button'); remove.type='button'; remove.textContent=t.remove;
    remove.addEventListener('click',()=>{ removeFavorite(storage, row.link); syncFavoriteUi(); });
    body.append(remove);
    item.append(body);
    panel.append(item);
  }
}

function mountAccountUi() {
  if(document.querySelector('[data-account-drawer]')) { syncFavoriteUi(); return; }
  const language=document.documentElement.lang;
  const t=accountCopy[language]||accountCopy.es;
  const drawer=document.createElement('div');
  drawer.className='account-drawer';
  drawer.dataset.accountDrawer='';
  drawer.hidden=true;
  drawer.innerHTML=`<div class="account-backdrop" data-close-drawer></div>
    <aside class="account-panel" role="dialog" aria-modal="true" aria-labelledby="account-drawer-title">
      <div class="account-panel-head"><h2 id="account-drawer-title">${t.account}</h2><button type="button" data-close-drawer aria-label="${t.close}">×</button></div>
      <div class="account-tabs drawer-tabs">
        <button type="button" data-drawer-tab="account" aria-pressed="true">${t.account}</button>
        <button type="button" data-drawer-tab="favorites" aria-pressed="false">${t.favorites}</button>
      </div>
      <div data-account-panel>
        <p class="drawer-note">${t.note}</p>
        <form data-account-form>
          <label>${t.name}<input name="name" maxlength="80" required></label>
          <label>${t.email}<input name="email" type="email" maxlength="120"></label>
          <label>${t.market}<select name="market"><option value="es">ES · EUR</option><option value="us">US · USD</option></select></label>
          <label>${t.language}<select name="language"><option value="es">ES</option><option value="en">EN</option><option value="fr">FR</option><option value="ar">AR</option></select></label>
          <button type="submit">${t.save}</button>
        </form>
        <div class="account-signed" data-account-signed hidden>
          <p data-account-summary></p>
          <button type="button" data-account-edit>${t.edit}</button>
          <button type="button" data-account-signout>${t.signout}</button>
        </div>
        <button type="button" class="account-clear" data-clear-local>${t.clear}</button>
      </div>
      <div data-favorites-panel hidden></div>
    </aside>`;
  document.body.append(drawer);
  const open=(tab)=>{
    drawer.hidden=false;
    document.body.classList.add('drawer-open');
    setTab(tab);
    drawer.querySelector('[data-close-drawer]')?.focus();
  };
  const close=()=>{
    drawer.hidden=true;
    document.body.classList.remove('drawer-open');
  };
  const setTab=(tab)=>{
    for(const btn of drawer.querySelectorAll('[data-drawer-tab]')) btn.setAttribute('aria-pressed', btn.dataset.drawerTab===tab?'true':'false');
    drawer.querySelector('[data-account-panel]').hidden=tab!=='account';
    drawer.querySelector('[data-favorites-panel]').hidden=tab!=='favorites';
    drawer.querySelector('#account-drawer-title').textContent=tab==='favorites'?t.favorites:t.account;
    if(tab==='favorites') renderFavoritesPanel();
  };
  const fillForm=()=>{
    const account=readAccount(storage);
    const form=drawer.querySelector('[data-account-form]');
    const signed=drawer.querySelector('[data-account-signed]');
    form.hidden=Boolean(account);
    signed.hidden=!account;
    if(account) {
      form.elements.name.value=account.name;
      form.elements.email.value=account.email;
      form.elements.market.value=account.market;
      form.elements.language.value=account.language;
      drawer.querySelector('[data-account-summary]').textContent=account.name+(account.email?' · '+account.email:'');
    } else {
      form.elements.market.value=document.querySelector('#catalog-market')?.value||'es';
      form.elements.language.value=language;
    }
  };
  document.querySelector('[data-open-account]')?.addEventListener('click',()=>{ fillForm(); open('account'); });
  document.querySelector('[data-open-favorites]')?.addEventListener('click',()=>{ fillForm(); open('favorites'); });
  drawer.addEventListener('click',event=>{ if(event.target.closest('[data-close-drawer]')) close(); });
  for(const btn of drawer.querySelectorAll('[data-drawer-tab]')) btn.addEventListener('click',()=>setTab(btn.dataset.drawerTab));
  drawer.querySelector('[data-account-form]').addEventListener('submit',event=>{
    event.preventDefault();
    const form=event.currentTarget;
    const saved=writeAccount(storage,{name:form.elements.name.value,email:form.elements.email.value,market:form.elements.market.value,language:form.elements.language.value});
    if(!saved) return;
    const market=document.querySelector('#catalog-market');
    if(market && market.value!==saved.market) { market.value=saved.market; market.dispatchEvent(new Event('change')); }
    syncFavoriteUi();
    fillForm();
    if(saved.language!==language) location.href=localeHref(saved.language);
  });
  drawer.querySelector('[data-account-edit]').addEventListener('click',()=>{
    drawer.querySelector('[data-account-form]').hidden=false;
    drawer.querySelector('[data-account-signed]').hidden=true;
  });
  drawer.querySelector('[data-account-signout]').addEventListener('click',()=>{
    clearAccount(storage); syncFavoriteUi(); fillForm();
  });
  drawer.querySelector('[data-clear-local]').addEventListener('click',()=>{
    clearLocalData(storage); syncFavoriteUi(); fillForm();
  });
  document.addEventListener('keydown',event=>{ if(event.key==='Escape' && !drawer.hidden) close(); });
  fillForm();
  syncFavoriteUi();
  document.addEventListener('alvenook:favorites', () => syncFavoriteUi());
}
if (typeof document !== 'undefined') mount();
