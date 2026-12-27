import {mkdir, writeFile} from 'node:fs/promises';
import {selectOffers, currencies} from '../assets/catalog.mjs';

const out = new URL('../assets/catalog-snapshot/', import.meta.url);
await mkdir(out, {recursive:true});
const cap = 80;
await Promise.all(Object.entries(currencies).map(async ([market,currency])=>{
  try {
    const products = [];
    for (const page of [1,2]) {
      const url = new URL('https://ofertix-api.onrender.com/products');
      url.search = new URLSearchParams({country:market,page:String(page),limit:'40'});
      const response = await fetch(url,{signal:AbortSignal.timeout(18000),redirect:'error'});
      if (!response.ok) throw new Error('HTTP '+response.status);
      const result = await response.json();
      const data = result?.data;
      if (result?.success !== true || data?.country !== market || data?.currency !== currency ||
          data?.page !== page || data?.cache?.stale === true || !Array.isArray(data?.products)) throw new Error('Unusable catalog response');
      products.push(...data.products);
      if (data.hasMore !== true) break;
    }
    const listings = selectOffers(products,market,'').slice(0,cap);
    if (!listings.length) throw new Error('No eligible results');
    const snapshot = {schema:1, market, currency, capturedAt:new Date().toISOString(), listings};
    await writeFile(new URL(market+'.json',out),JSON.stringify(snapshot)+'\n');
    console.log(market+': '+listings.length+' listings (image and feed price where available).');
  } catch (error) {
    // The existing live search remains available if a market has no safe snapshot.
    console.warn(market+': no snapshot ('+error.message+').');
  }
}));
