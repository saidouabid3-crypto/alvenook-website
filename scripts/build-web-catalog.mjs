import {mkdir, writeFile} from 'node:fs/promises';
import {selectOffers, currencies} from '../assets/catalog.mjs';

const snapshotOut = new URL('../assets/catalog-snapshot/', import.meta.url);
const indexOut = new URL('../assets/catalog-index/', import.meta.url);
await mkdir(snapshotOut, {recursive:true});
await mkdir(indexOut, {recursive:true});
const cap = 80;

async function loadMarketProducts(market, currency) {
  const products = [];
  let page = 1;
  while (page <= 160) {
    const batch = [];
    for (let i = 0; i < 6 && page + i <= 160; i++) batch.push(page + i);
    const pages = await Promise.all(batch.map(async n => {
      const url = new URL('https://ofertix-api.onrender.com/products');
      url.search = new URLSearchParams({country:market, page:String(n), limit:'40'});
      const response = await fetch(url, {signal:AbortSignal.timeout(18000), redirect:'error'});
      if (!response.ok) throw new Error('HTTP '+response.status);
      const result = await response.json();
      const data = result?.data;
      if (result?.success !== true || data?.country !== market || data?.currency !== currency ||
          data?.page !== n || data?.cache?.stale === true || !Array.isArray(data?.products)) throw new Error('Unusable catalog response');
      return data;
    }));
    let stop = false;
    for (const data of pages) {
      products.push(...data.products);
      if (data.hasMore !== true || data.products.length === 0) stop = true;
    }
    if (stop) break;
    page += batch.length;
  }
  return products;
}

function compactListing(row) {
  const item = {n:row.name, s:row.store, l:row.link};
  if (row.image) item.i = row.image;
  if (row.price) item.p = row.price;
  if (row.approx) item.a = 1;
  if (row.oldPrice) item.o = row.oldPrice;
  if (row.brand) item.b = row.brand;
  if (row.id) item.id = row.id;
  if (row.ean) item.e = row.ean;
  if (row.gtin) item.g = row.gtin;
  if (row.category) item.c = row.category;
  if (row.categoryName) item.cn = row.categoryName;
  if (row.feedUpdatedAt) item.u = row.feedUpdatedAt;
  if (row.stale) item.x = 1;
  if (row.inStock === true) item.k = 1;
  if (row.inStock === false) item.k = 0;
  if (row.confirmed) item.f = 1;
  if (row.size) item.z = row.size;
  return item;
}

await Promise.all(Object.entries(currencies).map(async ([market, currency]) => {
  try {
    const products = await loadMarketProducts(market, currency);
    const listings = selectOffers(products, market, '');
    if (!listings.length) throw new Error('No eligible results');
    const capturedAt = new Date().toISOString();
    const snapshot = {schema:1, market, currency, capturedAt, listings: listings.slice(0, cap)};
    await writeFile(new URL(market+'.json', snapshotOut), JSON.stringify(snapshot)+'\n');
    const index = {schema:2, market, currency, capturedAt, listings: listings.map(compactListing)};
    await writeFile(new URL(market+'.json', indexOut), JSON.stringify(index)+'\n');
    console.log(market+': '+listings.length+' listings in the full index, '+snapshot.listings.length+' in the preview.');
  } catch (error) {
    console.warn(market+': no catalog files ('+error.message+').');
  }
}));
