export const ACCOUNT_KEY = 'alvenook_account_v1';
export const FAVORITES_KEY = 'alvenook_favorites_v1';
export const RECENT_KEY = 'alvenook_recent_v1';
export const COMPARISONS_KEY = 'alvenook_comparisons_v1';
export const ASSISTANT_KEY = 'alvenook_assistant_v1';
export const PREFS_KEY = 'alvenook_prefs_v1';
const FAVORITE_LIMIT = 80;
const RECENT_LIMIT = 20;
const SAVED_COMPARE_LIMIT = 10;

const LANGS = new Set(['es', 'en', 'fr', 'ar']);
const MARKETS = new Set(['es', 'us']);

export function memoryStorage(seed = {}) {
  const data = {...seed};
  return {
    getItem(key) { return Object.hasOwn(data, key) ? data[key] : null; },
    setItem(key, value) { data[key] = String(value); },
    removeItem(key) { delete data[key]; }
  };
}

export function safeStorage(storage) {
  return {
    getItem(key) {
      try { return storage?.getItem(key) ?? null; } catch { return null; }
    },
    setItem(key, value) {
      try { storage?.setItem(key, value); return true; } catch { return false; }
    },
    removeItem(key) {
      try { storage?.removeItem(key); return true; } catch { return false; }
    }
  };
}

export function storageWritable(storage) {
  try {
    const probe = '__alvenook_write_probe__';
    const ok = storage?.setItem(probe, '1');
    storage?.removeItem(probe);
    return ok !== false;
  } catch {
    return false;
  }
}

export function browserStorage() {
  try {
    const storage = globalThis.localStorage;
    const probe = '__alvenook_probe__';
    storage.setItem(probe, '1');
    storage.removeItem(probe);
    return safeStorage(storage);
  } catch {
    return memoryStorage();
  }
}

function parse(storage, key, fallback) {
  try {
    const raw = storage?.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export function cleanAccount(input = {}) {
  const name = String(input.name || '').trim().slice(0, 80);
  const email = String(input.email || '').trim().slice(0, 120);
  const market = MARKETS.has(input.market) ? input.market : 'es';
  const language = LANGS.has(input.language) ? input.language : 'es';
  if (!name) return null;
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return null;
  return {name, email, market, language};
}

export function readAccount(storage) {
  return cleanAccount(parse(storage, ACCOUNT_KEY, null) || {});
}

export function writeAccount(storage, input) {
  const account = cleanAccount(input);
  if (!account) return null;
  try { storage.setItem(ACCOUNT_KEY, JSON.stringify(account)); } catch { return null; }
  const stored = readAccount(storage);
  return stored && stored.name === account.name && stored.email === account.email ? stored : null;
}

export function clearAccount(storage) {
  try { storage.removeItem(ACCOUNT_KEY); } catch {}
}

export function clearLocalData(storage) {
  clearAccount(storage);
  for (const key of [FAVORITES_KEY, RECENT_KEY, COMPARISONS_KEY, ASSISTANT_KEY, PREFS_KEY]) {
    try { storage.removeItem(key); } catch {}
  }
}

function marketBag(value) {
  const bag = {es:[], us:[]};
  if (!value || typeof value !== 'object') return bag;
  for (const market of ['es', 'us']) {
    bag[market] = Array.isArray(value[market]) ? value[market] : [];
  }
  return bag;
}

export function readPrefs(storage) {
  const raw = parse(storage, PREFS_KEY, {}) || {};
  return {saveRecent: raw.saveRecent !== false};
}

export function writePrefs(storage, input = {}) {
  const prefs = {saveRecent: input.saveRecent !== false};
  try { storage.setItem(PREFS_KEY, JSON.stringify(prefs)); } catch {}
  return prefs;
}

export function cleanRecent(row) {
  const item = cleanFavorite(row);
  if (!item) return null;
  if (typeof row.viewedAt === 'string' && Number.isFinite(Date.parse(row.viewedAt))) item.viewedAt = row.viewedAt;
  else item.viewedAt = new Date().toISOString();
  return item;
}

export function readRecent(storage, market) {
  const bag = marketBag(parse(storage, RECENT_KEY, {}));
  const selected = market === 'us' || market === 'es' ? market : null;
  const markets = selected ? [selected] : ['es', 'us'];
  return markets.flatMap(code => bag[code].flatMap(row => {
    const item = cleanRecent(row);
    return item ? [{...item, market: code}] : [];
  })).slice(0, selected ? RECENT_LIMIT : RECENT_LIMIT * 2);
}

export function writeRecent(storage, market, rows) {
  const bag = marketBag(parse(storage, RECENT_KEY, {}));
  const code = market === 'us' ? 'us' : 'es';
  const seen = new Set();
  bag[code] = (rows || []).flatMap(row => {
    const item = cleanRecent(row);
    if (!item || seen.has(item.link)) return [];
    seen.add(item.link);
    return [item];
  }).slice(0, RECENT_LIMIT);
  try { storage.setItem(RECENT_KEY, JSON.stringify(bag)); } catch {}
  return bag[code];
}

export function recordRecent(storage, row, market) {
  if (readPrefs(storage).saveRecent === false) return readRecent(storage, market);
  const item = cleanRecent({...row, market, viewedAt: new Date().toISOString()});
  if (!item) return readRecent(storage, market);
  const current = readRecent(storage, market).filter(saved => saved.link !== item.link);
  return writeRecent(storage, market, [item, ...current]);
}

export function clearRecent(storage, market) {
  return writeRecent(storage, market, []);
}

function emptyCompareMarket() {
  return {active:[], saved:[]};
}

function cleanCompareState(raw) {
  const state = {es: emptyCompareMarket(), us: emptyCompareMarket()};
  if (!raw || typeof raw !== 'object') return state;
  for (const market of ['es', 'us']) {
    const block = raw[market] && typeof raw[market] === 'object' ? raw[market] : {};
    state[market].active = Array.isArray(block.active) ? block.active.flatMap(row => {
      const item = cleanFavorite(row);
      return item ? [{...item, market}] : [];
    }).slice(0, 3) : [];
    state[market].saved = Array.isArray(block.saved) ? block.saved.flatMap(entry => {
      const id = String(entry?.id || '').slice(0, 40);
      const name = String(entry?.name || '').trim().slice(0, 60);
      const createdAt = typeof entry?.createdAt === 'string' && Number.isFinite(Date.parse(entry.createdAt)) ? entry.createdAt : '';
      const items = Array.isArray(entry?.items) ? entry.items.flatMap(row => {
        const item = cleanFavorite(row);
        return item ? [{...item, market}] : [];
      }).slice(0, 3) : [];
      if (!id || !name || items.length < 2) return [];
      return [{id, name, createdAt: createdAt || new Date().toISOString(), items}];
    }).slice(0, SAVED_COMPARE_LIMIT) : [];
  }
  return state;
}

export function readComparisons(storage) {
  return cleanCompareState(parse(storage, COMPARISONS_KEY, {}));
}

export function writeComparisons(storage, state) {
  const clean = cleanCompareState(state);
  try { storage.setItem(COMPARISONS_KEY, JSON.stringify(clean)); } catch {}
  return clean;
}

export function readActiveCompare(storage, market) {
  return readComparisons(storage)[market === 'us' ? 'us' : 'es'].active;
}

export function writeActiveCompare(storage, market, rows) {
  const state = readComparisons(storage);
  const code = market === 'us' ? 'us' : 'es';
  state[code].active = rows;
  return writeComparisons(storage, state)[code].active;
}

export function saveComparison(storage, market, entry) {
  const state = readComparisons(storage);
  const code = market === 'us' ? 'us' : 'es';
  if (state[code].saved.length >= SAVED_COMPARE_LIMIT) return {ok:false, reason:'limit', saved:state[code].saved};
  state[code].saved = [entry, ...state[code].saved];
  const saved = writeComparisons(storage, state)[code].saved;
  return {ok: saved.some(row => row.id === entry.id), saved};
}

export function renameComparison(storage, market, id, name) {
  const state = readComparisons(storage);
  const code = market === 'us' ? 'us' : 'es';
  state[code].saved = state[code].saved.map(row => row.id === id ? {...row, name: String(name || '').trim().slice(0, 60) || row.name} : row);
  return writeComparisons(storage, state)[code].saved;
}

export function removeComparison(storage, market, id) {
  const state = readComparisons(storage);
  const code = market === 'us' ? 'us' : 'es';
  state[code].saved = state[code].saved.filter(row => row.id !== id);
  return writeComparisons(storage, state)[code].saved;
}

export function readAssistant(storage, market) {
  const raw = parse(storage, ASSISTANT_KEY, {}) || {};
  const block = raw[market === 'us' ? 'us' : 'es'];
  if (!block || typeof block !== 'object') return null;
  return {
    query: String(block.query || '').slice(0, 100),
    productType: String(block.productType || '').slice(0, 40),
    maxPrice: typeof block.maxPrice === 'number' ? block.maxPrice : null,
    minPrice: typeof block.minPrice === 'number' ? block.minPrice : null,
    store: String(block.store || '').slice(0, 100),
    inStockOnly: block.inStockOnly === true,
    dealsOnly: block.dealsOnly === true,
    priority: ['price', 'discount', 'match'].includes(block.priority) ? block.priority : 'price',
    market: market === 'us' ? 'us' : 'es'
  };
}

export function writeAssistant(storage, market, input) {
  const raw = parse(storage, ASSISTANT_KEY, {}) || {};
  const code = market === 'us' ? 'us' : 'es';
  raw[code] = {
    query: String(input?.query || '').slice(0, 100),
    productType: String(input?.productType || '').slice(0, 40),
    maxPrice: typeof input?.maxPrice === 'number' ? input.maxPrice : null,
    minPrice: typeof input?.minPrice === 'number' ? input.minPrice : null,
    store: String(input?.store || '').slice(0, 100),
    inStockOnly: input?.inStockOnly === true,
    dealsOnly: input?.dealsOnly === true,
    priority: ['price', 'discount', 'match'].includes(input?.priority) ? input.priority : 'price'
  };
  try { storage.setItem(ASSISTANT_KEY, JSON.stringify(raw)); } catch {}
  return readAssistant(storage, code);
}

export function accountInitials(account) {
  const parts = String(account?.name || '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '';
  return parts.slice(0, 2).map(part => part[0]).join('').toUpperCase();
}

export function favoriteId(row) {
  return String(row?.link || '').trim();
}

export function cleanFavorite(row) {
  const link = favoriteId(row);
  const name = String(row?.name || '').trim().slice(0, 280);
  const store = String(row?.store || '').trim().slice(0, 100);
  if (!link.startsWith('https://') || !name || !store) return null;
  const item = {link, name, store};
  if (typeof row.image === 'string' && row.image.startsWith('https://')) item.image = row.image;
  if (typeof row.price === 'number' && Number.isFinite(row.price) && row.price > 0) item.price = row.price;
  if (typeof row.oldPrice === 'number' && Number.isFinite(row.oldPrice) && row.oldPrice > item.price) item.oldPrice = row.oldPrice;
  if (typeof row.discount === 'number' && row.discount > 0) item.discount = row.discount;
  if (row.market === 'us' || row.market === 'es') item.market = row.market;
  if (row.watch === true) item.watch = true;
  if (typeof row.category === 'string' && row.category) item.category = row.category.slice(0, 40);
  if (typeof row.productType === 'string' && row.productType) item.productType = row.productType.slice(0, 40);
  if (typeof row.brand === 'string' && row.brand.trim()) item.brand = row.brand.trim().slice(0, 80);
  if (row.currency === 'EUR' || row.currency === 'USD') item.currency = row.currency;
  if (typeof row.savedAt === 'string' && Number.isFinite(Date.parse(row.savedAt))) item.savedAt = row.savedAt;
  if (typeof row.size === 'string' && row.size.trim()) item.size = row.size.trim().slice(0, 40);
  if (typeof row.feedUpdatedAt === 'string' && Number.isFinite(Date.parse(row.feedUpdatedAt))) item.feedUpdatedAt = row.feedUpdatedAt;
  if (typeof row.inStock === 'boolean') item.inStock = row.inStock;
  if (row.approx === true) item.approx = true;
  if (typeof row.id === 'string' && row.id.trim()) item.id = row.id.trim().slice(0, 120);
  const ean = String(row.ean || '').replace(/\D/g, '');
  const gtin = String(row.gtin || '').replace(/\D/g, '');
  const barcode = String(row.barcode || '').replace(/\D/g, '');
  if (ean.length >= 8 && ean.length <= 14) item.ean = ean;
  if (gtin.length >= 8 && gtin.length <= 14) item.gtin = gtin;
  if (barcode.length >= 8 && barcode.length <= 14) item.barcode = barcode;
  return item;
}

export function favoriteMarket(row) {
  return row?.market === 'us' ? 'us' : 'es';
}

export function readFavorites(storage) {
  const rows = parse(storage, FAVORITES_KEY, []);
  if (!Array.isArray(rows)) return [];
  const seen = new Set();
  return rows.flatMap(row => {
    const item = cleanFavorite(row);
    if (!item || seen.has(item.link)) return [];
    seen.add(item.link);
    return [item];
  }).slice(0, FAVORITE_LIMIT);
}

export function writeFavorites(storage, rows) {
  const clean = readFavorites({getItem: () => JSON.stringify(rows)});
  try { storage.setItem(FAVORITES_KEY, JSON.stringify(clean)); } catch {}
  return clean;
}

export function isFavorite(storage, link) {
  return readFavorites(storage).some(row => row.link === link);
}

export function toggleFavoriteState(storage, row) {
  const item = cleanFavorite(row);
  if (!item) return {favorites: readFavorites(storage), added:false, limited:false};
  const current = readFavorites(storage);
  if (current.some(saved => saved.link === item.link)) {
    return {favorites: writeFavorites(storage, current.filter(saved => saved.link !== item.link)), added:false, limited:false};
  }
  if (current.length >= FAVORITE_LIMIT) {
    return {favorites: current, added:false, limited:true};
  }
  const saved = {...item, savedAt: item.savedAt || new Date().toISOString()};
  return {favorites: writeFavorites(storage, [saved, ...current]), added:true, limited:false};
}

export function toggleFavorite(storage, row) {
  return toggleFavoriteState(storage, row).favorites;
}

export function removeFavorite(storage, link) {
  return writeFavorites(storage, readFavorites(storage).filter(row => row.link !== link));
}

export function setFavoriteWatch(storage, link, watching) {
  const current = readFavorites(storage);
  const next = current.map(row => {
    if (row.link !== link) return row;
    const item = {...row};
    if (watching) item.watch = true;
    else delete item.watch;
    return item;
  });
  return writeFavorites(storage, next);
}

export function isFavoriteWatching(storage, link) {
  return readFavorites(storage).some(row => row.link === link && row.watch === true);
}

export function createAccountStore(storage) {
  const store = safeStorage(storage);
  return {
    mode: 'local',
    readAccount: () => readAccount(store),
    writeAccount: (input) => writeAccount(store, input),
    clearAccount: () => clearAccount(store),
    clearLocalData: () => clearLocalData(store),
    readFavorites: () => readFavorites(store),
    toggleFavorite: (row) => toggleFavorite(store, row),
    toggleFavoriteState: (row) => toggleFavoriteState(store, row),
    removeFavorite: (link) => removeFavorite(store, link),
    isFavorite: (link) => isFavorite(store, link),
    setWatch: (link, watching) => setFavoriteWatch(store, link, watching),
    isWatching: (link) => isFavoriteWatching(store, link),
    readRecent: (market) => readRecent(store, market),
    recordRecent: (row, market) => recordRecent(store, row, market),
    clearRecent: (market) => clearRecent(store, market),
    readComparisons: () => readComparisons(store),
    readActiveCompare: (market) => readActiveCompare(store, market),
    writeActiveCompare: (market, rows) => writeActiveCompare(store, market, rows),
    saveComparison: (market, entry) => saveComparison(store, market, entry),
    readAssistant: (market) => readAssistant(store, market),
    writeAssistant: (market, input) => writeAssistant(store, market, input),
    readPrefs: () => readPrefs(store),
    writePrefs: (input) => writePrefs(store, input),
    writable: () => storageWritable(store),
    async sync() {
      return {mode: 'local', synced: false, reason: 'cloud-sync-not-enabled'};
    }
  };
}
