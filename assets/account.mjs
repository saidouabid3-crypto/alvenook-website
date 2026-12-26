export const ACCOUNT_KEY = 'alvenook_account_v1';
export const FAVORITES_KEY = 'alvenook_favorites_v1';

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
      try { storage?.setItem(key, value); } catch {}
    },
    removeItem(key) {
      try { storage?.removeItem(key); } catch {}
    }
  };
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
  try { storage.removeItem(FAVORITES_KEY); } catch {}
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
  return item;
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
  }).slice(0, 80);
}

export function writeFavorites(storage, rows) {
  const clean = readFavorites({getItem: () => JSON.stringify(rows)});
  try { storage.setItem(FAVORITES_KEY, JSON.stringify(clean)); } catch {}
  return clean;
}

export function isFavorite(storage, link) {
  return readFavorites(storage).some(row => row.link === link);
}

export function toggleFavorite(storage, row) {
  const item = cleanFavorite(row);
  if (!item) return readFavorites(storage);
  const current = readFavorites(storage);
  const next = current.some(saved => saved.link === item.link)
    ? current.filter(saved => saved.link !== item.link)
    : [item, ...current];
  return writeFavorites(storage, next);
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
    removeFavorite: (link) => removeFavorite(store, link),
    isFavorite: (link) => isFavorite(store, link),
    setWatch: (link, watching) => setFavoriteWatch(store, link, watching),
    isWatching: (link) => isFavoriteWatching(store, link),
    async sync() {
      return {mode: 'local', synced: false, reason: 'cloud-sync-not-enabled'};
    }
  };
}
