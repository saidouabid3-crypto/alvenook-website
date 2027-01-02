import {test} from 'node:test';
import assert from 'node:assert/strict';
import {cleanLink,normalize,selectOffers,formatPrice,heroShotRecord,heroShotMatches,shortProductName} from '../assets/catalog.mjs';
const es={name:'OPPO Reno 13 Pro',store:'OPPO',brand:'OPPO',countryCode:'es',availableCountries:['es'],currency:'EUR',normalizedCurrency:'EUR',publicVisible:true,visibleToUsers:true,admissionStatus:'approved',status:'active',isExpired:false,affiliateUrl:'https://example.com/reno',newPrice:100,priceAccuracy:'estimated'};
test('formats Spanish prices with thousands grouping',()=>{
  assert.match(formatPrice(1399,'EUR','es'), /1\.399/);
  assert.match(formatPrice(1474.97,'EUR','es'), /1\.474,97/);
});
test('matches exact market, search words and carries the image and the feed price flagged as approximate',()=>{
  assert.deepEqual(selectOffers([es],'es','reno pró'),[{name:es.name,store:es.store,link:es.affiliateUrl,brand:'OPPO',productType:'other',price:100,approx:true}]);
  const rich={...es,image:'https://cdn.example.com/a.png',images:['http://insecure.example.com/b.png'],priceAccuracy:'live'};
  assert.deepEqual(selectOffers([rich],'es','reno'),[{name:es.name,store:es.store,link:es.affiliateUrl,brand:'OPPO',productType:'other',image:'https://cdn.example.com/a.png',price:100}]);
  const discounted={...es,oldPrice:150,priceConfidence:'confirmed'};
  assert.deepEqual(selectOffers([discounted],'es','reno'),[{name:es.name,store:es.store,link:es.affiliateUrl,brand:'OPPO',productType:'other',price:100,approx:true,oldPrice:150,discount:33,confirmed:true}]);
  assert.deepEqual(selectOffers([{...es,oldPrice:90}],'es','reno'),[{name:es.name,store:es.store,link:es.affiliateUrl,brand:'OPPO',productType:'other',price:100,approx:true}]);
  assert.deepEqual(selectOffers([{...es,oldPrice:150,trustSignal:{fakeAnchorDetected:true}}],'es','reno'),[{name:es.name,store:es.store,link:es.affiliateUrl,brand:'OPPO',productType:'other',price:100,approx:true}]);
  assert.deepEqual(selectOffers([{...es,newPrice:0,image:'javascript:alert(1)',images:['http://x.example.com/c.png']}],'es','reno'),[{name:es.name,store:es.store,link:es.affiliateUrl,brand:'OPPO',productType:'other'}]);
  assert.deepEqual(selectOffers([{...es,newPrice:-5}],'es','reno'),[{name:es.name,store:es.store,link:es.affiliateUrl,brand:'OPPO',productType:'other'}]);
  assert.deepEqual(selectOffers([{...es,priceScale:'minor'}],'es','reno'),[{name:es.name,store:es.store,link:es.affiliateUrl,brand:'OPPO',productType:'other'}]);
  assert.deepEqual(selectOffers([es],'es','cafetera'),[]);
  assert.deepEqual(selectOffers([es],'us',''),[]);
});
test('protection add-ons are not shown as products',()=>{
  assert.deepEqual(selectOffers([{...es,name:'Shipping Protection'},{...es,name:'Product Protection'}],'es',''),[]);
});
test('rejects mismatched provenance, expired listings, pending offers, and rentals',()=>{
  for(const changes of [{currency:'USD'},{normalizedCurrency:'GBP'},{availableCountries:[]},{publicVisible:false},{visibleToUsers:false},{admissionStatus:'pending'},{isExpired:true},{pricePeriod:'month'},{priceType:'monthly'},{store:'REVEL'},{pickupOnly:true}]) {
    assert.deepEqual(selectOffers([{...es,...changes}],'es',''),[],JSON.stringify(changes));
  }
});
test('United States cannot inherit euro listings',()=>{
  const us={...es,countryCode:'us',availableCountries:['us'],currency:'USD',normalizedCurrency:'USD'};
  assert.equal(selectOffers([es,us],'us','').length,1);
});
test('deduplicates offers, normalizes accents, rejects unsafe retailer links',()=>{
  assert.equal(selectOffers([es,{...es}],'es','').length,1);
  assert.equal(normalize('Café  –  مُنتَج'),'cafe منتج');
  for(const x of ['javascript:alert(1)','http://example.com','https://127.0.0.1/','https://a.localhost','https://u:p@example.com','https://example.com:444/']) assert.equal(cleanLink(x),null);
});
test('global listings need explicit destination, and digital credits stay out',()=>{
  const global={...es,countryCode:'global',availableCountries:['es'],isExplicitlyGlobal:true,shipsTo:['es']};
  assert.equal(selectOffers([global],'es','').length,1);
  assert.deepEqual(selectOffers([{...global,shipsTo:['us']}],'es',''),[]);
  assert.deepEqual(selectOffers([{...global,store:'MuleRun'}],'es',''),[]);
});
test('shows page one before the remaining pages finish; preserves good results when a later page fails',async()=>{
  const {loadMarket}=await import('../assets/catalog.mjs');
  const response=(page,products,hasMore)=>({ok:true,json:async()=>({success:true,data:{country:'us',currency:'USD',page,products,hasMore}})});
  const requested=[];let first;let release;
  const slow=new Promise(r=>release=r);
  const load=loadMarket('us',new AbortController().signal,products=>first=products,async u=>{
    const p=+u.searchParams.get('page');requested.push(p);
    if(p===1)return response(1,['first'],true);
    if(p===2) {await slow;return response(2,['second'],true);}
    if(p===3)return {ok:false};
    if(p===4)return response(4,['fourth'],false);
    return response(5,[],false);
  });
  await new Promise(setImmediate);
  assert.deepEqual(first,['first']);
  assert.deepEqual(requested,[1,2,3,4,5,6,7]);
  release();
  assert.deepEqual(await load,{products:['first','second','fourth'],partial:true});
});
test('does not request more pages for small catalogs and rejects a mismatched response page',async()=>{
  const {loadMarket}=await import('../assets/catalog.mjs');
  let n=0;
  const request=async()=>{n++;return {ok:true,json:async()=>({success:true,data:{country:'es',currency:'EUR',page:1,products:[es],hasMore:false}})};};
  assert.deepEqual(await loadMarket('es',new AbortController().signal,()=>{},request),{products:[es],partial:false});
  assert.equal(n,1);
  await assert.rejects(loadMarket('us',new AbortController().signal,()=>{},request),/bad catalog/);
});
test('published catalog index is treated as fresh for 12 hours',async()=>{
  const {catalogIndexIsFresh}=await import('../assets/catalog.mjs');
  const now=Date.parse('2026-12-27T12:00:00Z');
  assert.equal(catalogIndexIsFresh(now-60*60*1000, now), true);
  assert.equal(catalogIndexIsFresh(now-13*60*60*1000, now), false);
  assert.equal(catalogIndexIsFresh(now+60*60*1000, now), false);
});
test('full catalog index expands compact listings and rejects the wrong market',async()=>{
  const {readCatalogIndex}=await import('../assets/catalog.mjs');
  const index={schema:2,market:'es',currency:'EUR',capturedAt:'2026-12-27T10:00:00.000Z',listings:[
    {n:'OPPO Reno 13 Pro',s:'OPPO',l:'https://example.com/reno',i:'https://cdn.example.com/a.png',p:599,a:1,b:'OPPO'}
  ]};
  const rows=readCatalogIndex(index,'es')?.rows;
  assert.equal(rows.length,1);
  assert.equal(rows[0].name,'OPPO Reno 13 Pro');
  assert.equal(rows[0].price,599);
  assert.equal(rows[0].approx,true);
  assert.equal(readCatalogIndex(index,'us'),null);
  assert.equal(readCatalogIndex({...index,schema:1},'es'),null);
});
test('catalog preview is market-isolated, time-bounded, and keeps only a valid image and price',async()=>{
  const {readSnapshot}=await import('../assets/catalog.mjs');
  const now=Date.parse('2026-12-11T13:00:00Z');
  const snapshot={schema:1,market:'es',currency:'EUR',capturedAt:new Date(now-1).toISOString(),
    listings:[{name:'OPPO Reno 13 Pro',store:'OPPO',link:'https://example.com/reno',newPrice:100,price:599,approx:true,image:'https://cdn.example.com/a.png'}]};
  assert.deepEqual(readSnapshot(snapshot,'es','reno pró',now)?.rows,[{name:es.name,store:es.store,link:es.affiliateUrl,productType:'other',image:'https://cdn.example.com/a.png',price:599,approx:true}]);
  const withOld={...snapshot,listings:[{...snapshot.listings[0],oldPrice:799}]};
  assert.deepEqual(readSnapshot(withOld,'es','reno',now)?.rows,[{name:es.name,store:es.store,link:es.affiliateUrl,productType:'other',image:'https://cdn.example.com/a.png',price:599,approx:true,oldPrice:799,discount:25}]);
  const bad={...snapshot,listings:[{...snapshot.listings[0],price:-1,image:'http://x.example.com/a.png'}]};
  assert.deepEqual(readSnapshot(bad,'es','',now)?.rows,[{name:es.name,store:es.store,link:es.affiliateUrl,productType:'other'}]);
  assert.equal(readSnapshot(snapshot,'us','',now),null);
  assert.equal(readSnapshot(snapshot,'es','',now+7*24*60*60*1000),null);
  assert.equal(readSnapshot({...snapshot,capturedAt:new Date(now+1).toISOString()},'es','',now),null);
  assert.equal(readSnapshot({...snapshot,currency:'USD'},'es','',now),null);
  assert.deepEqual(readSnapshot(snapshot,'es','cafetera',now)?.rows,[]);
});
test('store and category filters can be combined; sort does not mutate the source',async()=>{
  const {catalogKind,filterCatalog}=await import('../assets/catalog.mjs');
  assert.equal(catalogKind('phones'),'electronics');
  assert.equal(catalogKind('Kitchen Appliances'),'home');
  assert.equal(catalogKind('other'),'other');
  const data=[{name:'Z',store:'A',category:'home'},{name:'A',store:'A',category:'home'},{name:'B',store:'B',category:'sports'},{name:'C',store:'A'}];
  assert.deepEqual(filterCatalog(data,'home','A','name','es').map(x=>x.name),['A','Z']);
  assert.deepEqual(filterCatalog(data,'other','A','','es').map(x=>x.name),['C']);
  assert.equal(data[0].name,'Z');
  const priced=[{name:'B',store:'A',price:30},{name:'A',store:'A',price:10},{name:'C',store:'A'}];
  assert.deepEqual(filterCatalog(priced,'','','price-asc','es').map(x=>x.name),['A','B','C']);
  assert.deepEqual(filterCatalog(priced,'','','price-desc','es').map(x=>x.name),['B','A','C']);
  assert.equal(priced[0].name,'B');
  const deals=[{name:'A',store:'A',price:40,discount:20},{name:'B',store:'A',price:80},{name:'C',store:'B',price:600,discount:10}];
  assert.deepEqual(filterCatalog(deals,'','','','es',{priceBand:'0-50'}).map(x=>x.name),['A']);
  assert.deepEqual(filterCatalog(deals,'','','','es',{dealsOnly:true}).map(x=>x.name),['A','C']);
  const bands=[{name:'A',store:'A',price:40,discount:20},{name:'B',store:'A',price:180,discount:40},{name:'C',store:'A',price:260,discount:55},{name:'D',store:'A',price:700}];
  assert.deepEqual(filterCatalog(bands,'','','','es',{priceBand:'50-200'}).map(x=>x.name),['B']);
  assert.deepEqual(filterCatalog(bands,'','','','es',{priceBand:'200-500'}).map(x=>x.name),['C']);
  assert.deepEqual(filterCatalog(bands,'','','','es',{minDiscount:35}).map(x=>x.name),['B','C']);
  assert.deepEqual(filterCatalog(bands,'','','discount-desc','es').map(x=>x.name),['C','B','A','D']);
  const stock=[{name:'A',store:'A',inStock:true},{name:'B',store:'A',inStock:false},{name:'C',store:'A'}];
  assert.deepEqual(filterCatalog(stock,'','','','es',{inStockOnly:true}).map(x=>x.name),['A']);
});
test('verified savings, top deal, and live search stay tied to feed prices',async()=>{
  const {verifiedSavings,topVerifiedDeal,liveSearchMatches,formatPrice}=await import('../assets/catalog.mjs');
  assert.equal(verifiedSavings({price:153.3,oldPrice:219}),65.7);
  assert.equal(verifiedSavings({price:100}),null);
  assert.equal(verifiedSavings({price:120,oldPrice:100}),null);
  const rows=[
    {name:'Ray-Ban RB2140',store:'Optica Bassol',price:153.3,oldPrice:219,discount:30},
    {name:'OPPO Reno',store:'OPPO',price:400,oldPrice:500,discount:20},
    {name:'Plain',store:'Shop',price:10}
  ];
  assert.equal(topVerifiedDeal(rows).name,'Ray-Ban RB2140');
  assert.deepEqual(liveSearchMatches(rows,'ray').map(row=>row.name),['Ray-Ban RB2140']);
  assert.equal(liveSearchMatches(rows,'ray').length<=4,true);
  assert.match(formatPrice(65.7,'EUR','es'),/65,70/);
});
test('favorites badge stays hidden at zero and AccountStore keeps a local price watch',async()=>{
  const {favoriteBadgeState,catalogHasStock}=await import('../assets/catalog.mjs');
  assert.deepEqual(favoriteBadgeState(0),{hidden:true,text:'0'});
  assert.deepEqual(favoriteBadgeState(2),{hidden:false,text:'2'});
  assert.equal(catalogHasStock([{name:'A'}]),false);
  assert.equal(catalogHasStock([{name:'A',inStock:true}]),true);
  const account=await import('../assets/account.mjs');
  const store=account.createAccountStore(account.memoryStorage());
  assert.equal(store.mode,'local');
  assert.deepEqual(await store.sync(),{mode:'local',synced:false,reason:'cloud-sync-not-enabled'});
  const deal={name:'OPPO Reno 13 Pro',store:'OPPO',link:'https://example.com/reno',price:100};
  store.toggleFavorite(deal);
  assert.equal(store.isWatching(deal.link),false);
  store.setWatch(deal.link,true);
  assert.equal(store.isWatching(deal.link),true);
  assert.equal(store.readFavorites()[0].watch,true);
  store.setWatch(deal.link,false);
  assert.equal(store.isWatching(deal.link),false);
});
test('impact partner ads stay on https creatives and tracking links',async()=>{
  const {PARTNER_ADS,featuredPartnerAds,sidebarPartnerAd,isSafePartnerAd,partnerLabel}=await import('../assets/partners.mjs');
  assert.equal(PARTNER_ADS.length,4);
  assert.equal(featuredPartnerAds().map(ad=>ad.id).join(','),'lenovo,oppo,waterdrop');
  assert.equal(sidebarPartnerAd().id,'electropolis');
  for(const ad of PARTNER_ADS) {
    assert.equal(isSafePartnerAd(ad),true);
    assert.match(ad.image,/^https:\/\/a\.impactradius-go\.com\/display-ad\//);
    assert.match(ad.href,/7309125/);
    assert.ok(partnerLabel(ad,'ar'));
  }
  assert.equal(isSafePartnerAd({image:'http://a.impactradius-go.com/x',href:'https://lenovo.evyy.net/c/1'}),false);
});
test('local account and favorites persist without inventing rows',async()=>{
  const account=await import('../assets/account.mjs');
  const storage=account.memoryStorage();
  assert.equal(account.readAccount(storage),null);
  assert.equal(account.writeAccount(storage,{name:'',email:'bad'}),null);
  const saved=account.writeAccount(storage,{name:'Test User',email:'legal@alvenook.com',market:'us',language:'ar'});
  assert.deepEqual(account.readAccount(storage),saved);
  assert.equal(account.accountInitials(saved),'TU');
  const deal={name:'OPPO Reno 13 Pro',store:'OPPO',link:'https://example.com/reno',price:100,image:'https://cdn.example.com/a.png'};
  assert.equal(account.toggleFavorite(storage,deal).length,1);
  assert.equal(account.isFavorite(storage,deal.link),true);
  assert.equal(account.toggleFavorite(storage,deal).length,0);
  account.toggleFavorite(storage,deal);
  assert.equal(account.removeFavorite(storage,deal.link).length,0);
  account.clearAccount(storage);
  assert.equal(account.readAccount(storage),null);
  const blocked={getItem(){throw new Error('blocked');},setItem(){throw new Error('blocked');},removeItem(){throw new Error('blocked');}};
  const safe=account.safeStorage(blocked);
  assert.equal(account.readAccount(safe),null);
  assert.equal(account.writeAccount(safe,{name:'Test User'}),null);
  account.toggleFavorite(storage,deal);
  account.writeAccount(storage,{name:'Test User'});
  account.clearLocalData(storage);
  assert.equal(account.readFavorites(storage).length,0);
  assert.equal(account.readAccount(storage),null);
});
test('only recognized snapshot categories are carried through',async()=>{
  const {readSnapshot}=await import('../assets/catalog.mjs');
  const stamp=Date.parse('2026-12-11T13:00:00Z');
  const base={schema:1,market:'es',currency:'EUR',capturedAt:new Date(stamp).toISOString()};
  const row={name:es.name,store:es.store,link:es.affiliateUrl};
  assert.deepEqual(readSnapshot({...base,listings:[{...row,category:'home'},{...row,category:'constructor'}]},'es','',stamp)?.rows,[{...row,category:'home',productType:'other'},{...row,productType:'other'}]);
});
test('keeps product ids and barcodes, matches barcode search, and never uses page-open time as the feed stamp',async()=>{
  const {selectOffers, barcodesMatch, historyState, latestFeedStamp, parseStamp}=await import('../assets/catalog.mjs');
  const coded={...es,id:'sku-1',ean:'805289346944',gtin:'00805289346944',feedUpdatedAt:'2026-12-07 10:52:38'};
  const [row]=selectOffers([coded],'es','805289346944');
  assert.equal(row.id,'sku-1');
  assert.equal(row.ean,'805289346944');
  assert.equal(barcodesMatch('00805289346944', row), true);
  assert.equal(selectOffers([coded],'es','cafetera').length,0);
  assert.equal(parseStamp('2026-12-07 10:52:38')?.startsWith('2026-12-07'), true);
  assert.equal(latestFeedStamp([row]).startsWith('2026-12-07'), true);
  const {catalogFreshnessText}=await import('../assets/catalog.mjs');
  const freshness=catalogFreshnessText([{feedUpdatedAt:'2026-12-27T05:12:00.000Z'},{feedUpdatedAt:'2026-10-01T00:00:00.000Z', stale:true}], 'es', ()=>'27/12/26, 5:12');
  assert.match(freshness, /Precio más reciente del feed: 27\/12\/26, 5:12/);
  assert.match(freshness, /1 precio de esta lista tiene más de 30 días/);
  assert.doesNotMatch(freshness, /Catálogo actualizado/);
  assert.equal(historyState([{date:'2026-12-24', newPrice:153.3}]).kind,'insufficient');
  assert.equal(historyState([{date:'2026-12-24', newPrice:153.3},{date:'2026-12-25', newPrice:153.3},{date:'2026-12-26', newPrice:153.3}]).kind,'flat');
});
test('distinct variants stay visible and stale prices are marked',()=>{
  const first={...es,id:'refurb-1',name:'ThinkPad X390',store:'refurbed',newPrice:266};
  const second={...es,id:'refurb-2',name:'ThinkPad X390',store:'refurbed',newPrice:312};
  assert.equal(selectOffers([first,second],'es','').length,2);
  assert.equal(selectOffers([{...es},{...es}],'es','').length,1);
  assert.equal(selectOffers([{...es,name:'Aiper Tarjeta regalo Trade'}],'es','').length,0);
  const stale={...es,feedUpdatedAt:'2026-10-01T00:00:00Z'};
  assert.equal(selectOffers([stale],'es','reno')[0].stale,true);
});
test('mixed comparison names do not claim a single product type',async()=>{
  const {comparisonNameType, defaultComparisonName}=await import('../assets/shop.mjs');
  const type=comparisonNameType([
    {name:'Ray-Ban RB2140', productType:'sunglasses'},
    {name:'VEVOR Red de Rebote', productType:'other'}
  ]);
  assert.equal(type,'other');
  assert.match(defaultComparisonName(type,'es', new Date('2026-12-27')), /Otros/);
});
test('portable accessories are not classified as laptops',async()=>{
  const {inferProductType}=await import('../assets/shop.mjs');
  assert.equal(inferProductType({name:'VEVOR Soporte para Armas de Fuego Portátil y Plegable'}),'other');
  assert.equal(inferProductType({name:'Lenovo ThinkPad X390'}),'laptops');
  assert.equal(inferProductType({name:'Vinagre de Vino', categoryName:'Vino'}),'other');
  assert.equal(inferProductType({name:'Remelluri Reserva', categoryName:'Vino'}),'wine');
  assert.equal(inferProductType({name:'Gafas de natación', productType:'sunglasses'}),'swim');
  assert.equal(inferProductType({name:'Ray-Ban gafas de sol RB2140'}),'glasses');
  assert.equal(inferProductType({name:'Ray-Ban RB2140 WAYFARER'}),'glasses');
  assert.equal(inferProductType({name:'Oakley OY8012'}),'glasses');
  const {assistantMatches}=await import('../assets/shop.mjs');
  const eyewear=[
    {name:'Gafas de natación', store:'Aiper', link:'https://example.com/swim', price:28, productType:'sunglasses'},
    {name:'Guess gafas de sol', store:'Optica Bassol', link:'https://example.com/guess', price:60, productType:'sunglasses'}
  ];
  assert.deepEqual(assistantMatches(eyewear,{productType:'glasses'}).map(row=>row.name),['Guess gafas de sol']);
});
test('assistant stays inside budget and recommendations use only catalog prices',async()=>{
  const {assistantMatches, recommendFromMatches, compareCompatibility}=await import('../assets/shop.mjs');
  const rows=[
    {name:'A', store:'S', link:'https://example.com/a', price:40, productType:'chargers'},
    {name:'B', store:'S', link:'https://example.com/b', price:80, productType:'chargers', discount:20},
    {name:'C', store:'S', link:'https://example.com/c', price:30, productType:'wine'}
  ];
  assert.deepEqual(assistantMatches(rows,{productType:'chargers', maxPrice:50}).map(row=>row.name),['A']);
  assert.equal(recommendFromMatches(assistantMatches(rows,{maxPrice:100}), 'price').row.name,'C');
  const {resultBadges}=await import('../assets/shop.mjs');
  const freshStamp='2026-12-20T10:00:00.000Z';
  const badges=resultBadges([
    {name:'B', link:'https://example.com/b', price:10, discount:20, feedUpdatedAt:freshStamp},
    {name:'A', link:'https://example.com/a', price:10, discount:40, feedUpdatedAt:freshStamp},
    {name:'C', link:'https://example.com/c', price:12, discount:40, feedUpdatedAt:freshStamp},
    {name:'Old cheap', link:'https://example.com/old', price:8, discount:50, stale:true, feedUpdatedAt:'2026-10-06T11:30:45.000Z'}
  ]);
  assert.equal(badges.lowest, null);
  assert.deepEqual(badges.discount, ['https://example.com/a','https://example.com/c']);
  const glassesBadges=resultBadges([
    {name:'Bolle', link:'https://example.com/bolle-low', price:10, productType:'glasses', feedUpdatedAt:freshStamp},
    {name:'Oakley', link:'https://example.com/oakley-high', price:12, productType:'glasses', feedUpdatedAt:freshStamp}
  ]);
  assert.deepEqual(glassesBadges.lowest, ['https://example.com/bolle-low']);
  const {euroSavings}=await import('../assets/shop.mjs');
  assert.equal(euroSavings({price:107.25, oldPrice:165}), 57.75);
  assert.equal(euroSavings({price:122.85, oldPrice:189}), 66.15);
  const ranked=recommendFromMatches([
    {name:'Old', store:'S', link:'https://example.com/old', price:10, stale:true, feedUpdatedAt:'2026-10-06T11:30:45.000Z', image:'https://cdn.example.com/a.png'},
    {name:'Fresh', store:'S', link:'https://example.com/fresh', price:12, feedUpdatedAt:freshStamp, image:'https://cdn.example.com/b.png'}
  ], 'price');
  assert.equal(ranked.row.name,'Fresh');
  assert.equal(ranked.reason,'price');
  const tied=recommendFromMatches([
    {name:'Stale twin', store:'S', link:'https://example.com/stale-twin', price:10, stale:true, feedUpdatedAt:'2026-10-06T11:30:45.000Z', image:'https://cdn.example.com/a.png'},
    {name:'Fresh twin', store:'S', link:'https://example.com/fresh-twin', price:10, feedUpdatedAt:freshStamp, image:'https://cdn.example.com/b.png'}
  ], 'price');
  assert.equal(tied.row.name,'Fresh twin');
  assert.equal(compareCompatibility([{...rows[0], market:'es'}], {...rows[2], market:'es'}).reason,'type');
  assert.equal(compareCompatibility([{...rows[0], market:'es'},{...rows[0], link:'https://example.com/d', market:'es'},{...rows[0], link:'https://example.com/e', market:'es'}], {...rows[1], market:'es'}).reason,'limit');
});
test('fresh prices are recommended first and all-stale results stay labeled as recorded prices',async()=>{
  const {recommendFromMatches, orderAssistantResults, resultBadges, priceIsFresh}=await import('../assets/shop.mjs');
  const now=Date.parse('2026-12-27T12:00:00Z');
  const mixed=[
    {name:'Guess stale', store:'S', link:'https://example.com/guess', price:60, stale:true, feedUpdatedAt:'2026-10-06T11:30:45.000Z', discount:40},
    {name:'Bolle fresh', store:'S', link:'https://example.com/bolle', price:64, feedUpdatedAt:'2026-12-24T10:17:05.000Z', discount:20},
    {name:'Oakley fresh', store:'S', link:'https://example.com/oakley', price:65, feedUpdatedAt:'2026-12-07T10:52:38.000Z', discount:35}
  ];
  assert.equal(priceIsFresh(mixed[0], now), false);
  assert.equal(priceIsFresh(mixed[1], now), true);
  assert.deepEqual(orderAssistantResults(mixed, 'price', '', 'es').map(row=>row.name), ['Bolle fresh','Oakley fresh','Guess stale']);
  assert.deepEqual(orderAssistantResults(mixed, 'discount', '', 'es').map(row=>row.name), ['Oakley fresh','Bolle fresh','Guess stale']);
  const pricePick=recommendFromMatches(mixed, 'price');
  assert.equal(pricePick.row.name, 'Bolle fresh');
  assert.equal(pricePick.reason, 'price');
  const dealPick=recommendFromMatches(mixed, 'discount');
  assert.equal(dealPick.row.name, 'Oakley fresh');
  assert.equal(dealPick.reason, 'discount');
  assert.deepEqual(resultBadges(mixed).lowest, ['https://example.com/bolle']);
  assert.equal(resultBadges([
    {name:'Bolle fresh', store:'S', link:'https://example.com/bolle', price:64, feedUpdatedAt:'2026-12-24T10:17:05.000Z'},
    {name:'Unlabeled item', store:'S', link:'https://example.com/other', price:70, feedUpdatedAt:'2026-12-24T10:17:05.000Z'}
  ]).lowest, null);
  const staleOnly=[
    {name:'Later stale', store:'S', link:'https://example.com/later', price:70, stale:true, feedUpdatedAt:'2026-11-16T10:02:42.000Z'},
    {name:'Lowest stale', store:'S', link:'https://example.com/low', price:60, stale:true, feedUpdatedAt:'2026-10-06T11:30:45.000Z'}
  ];
  const recorded=recommendFromMatches(staleOnly, 'price');
  assert.equal(recorded.row.name, 'Lowest stale');
  assert.equal(recorded.reason, 'recorded');
  assert.equal(recommendFromMatches(staleOnly, 'discount').reason, 'recorded');
  assert.equal(resultBadges(staleOnly).lowest, null);
});
test('lowest-price comparison badge requires the same product', async () => {
  const {sameComparedProduct, comparisonShowsPriceWinner, comparisonShowsSimilarNote}=await import('../assets/shop.mjs');
  assert.equal(sameComparedProduct([
    {name:'Ray-Ban RB2140 WAYFARER', brand:'Ray-Ban', ean:'805289346944'},
    {name:'Ray-Ban Wayfarer Classic', brand:'Ray-Ban', gtin:'805289346944'}
  ]), true);
  assert.equal(sameComparedProduct([
    {name:'OPPO Magnetic Power Bank Air 5000mAh', brand:'OPPO'},
    {name:'OPPO Magnetic Power Bank Air 5000mAh', brand:'OPPO'}
  ]), false);
  assert.equal(sameComparedProduct([
    {name:'REX Commuter S*2', brand:'REX'},
    {name:'Ray-Ban RB2140 WAYFARER', brand:'Ray-Ban'}
  ]), false);
  assert.equal(sameComparedProduct([
    {name:'Same model name', brand:'A', ean:'11111111'},
    {name:'Same model name', brand:'A', ean:'22222222'}
  ]), false);
  const sameOffer = [
    {name:'Ray-Ban RB2140 WAYFARER', brand:'Ray-Ban', ean:'805289346944', price:153.3},
    {name:'Ray-Ban RB2140 WAYFARER', brand:'Ray-Ban', gtin:'805289346944', price:169}
  ];
  const unrelated = [
    {name:'100% Seda De Morera Lavable Camisón Corto', brand:'SilkSilky', price:79.95},
    {name:'REX Commuter S*2', brand:'REX', price:1900}
  ];
  assert.equal(comparisonShowsPriceWinner(sameOffer), true);
  assert.equal(comparisonShowsPriceWinner(unrelated), false);
  assert.equal(comparisonShowsSimilarNote(unrelated), false);
});
test('price winner UI is allowed only for the same compared product', async () => {
  const {comparisonShowsPriceWinner, comparisonShowsSimilarNote, productPackQuantity}=await import('../assets/shop.mjs');
  const identicalEan = [
    {name:'REX Commuter S*2', brand:'REX', ean:'12345678', price:1900},
    {name:'REX Commuter S*2', brand:'REX', ean:'12345678', price:1850}
  ];
  const sameModelDifferentPack = [
    {name:'Aiper IrriSense 2', brand:'Aiper', id:'impact_19975_25243_2PCSWR_799534958527754240', link:'https://aiper.store/es/products/aiper-irrisense-2-sistema-de-riego-inteligente', price:699},
    {name:'Aiper IrriSense 2', brand:'Aiper', id:'impact_19975_25243_4PCSWR_804426222309089280', link:'https://aiper.store/es/products/aiper-irrisense-2-4-pack', price:1329}
  ];
  const unrelated = [
    {name:'100% Seda De Morera Lavable Camisón Corto', brand:'SilkSilky', price:79.95},
    {name:'REX Commuter S*2', brand:'REX', price:1900}
  ];
  assert.equal(comparisonShowsPriceWinner(identicalEan), true);
  assert.equal(productPackQuantity(sameModelDifferentPack[0]), 2);
  assert.equal(productPackQuantity(sameModelDifferentPack[1]), 4);
  assert.equal(comparisonShowsPriceWinner(sameModelDifferentPack), false);
  assert.equal(comparisonShowsSimilarNote(sameModelDifferentPack), true);
  assert.equal(comparisonShowsPriceWinner(unrelated), false);
  assert.equal(comparisonShowsSimilarNote(unrelated), false);
  assert.equal(comparisonShowsPriceWinner([
    {name:'Cotton socks pack of 2', brand:'Alvenook'},
    {name:'Cotton socks 2 uds', brand:'Alvenook'}
  ]), true);
  assert.equal(comparisonShowsPriceWinner([
    {name:'Cotton socks pack of 2', brand:'Alvenook'},
    {name:'Cotton socks set of 4', brand:'Alvenook'}
  ]), false);
});
test('hero image, title, price and link stay on the same product',()=>{
  const laptop={link:'https://example.com/lenovo', name:'Lenovo IdeaPad Slim 3i Gen 11 (14" Intel) Procesador Intel Core 5', image:'https://cdn.example.com/lenovo.png', price:1218.42};
  const glasses={link:'https://example.com/rayban', name:'Ray-Ban RB2140 WAYFARER', image:'https://cdn.example.com/rayban.jpg', price:153.3};
  const shot=heroShotRecord(laptop, '1.218,42 €');
  assert.equal(shot.label, 'Lenovo IdeaPad Slim 3i');
  assert.equal(heroShotMatches({link:shot.link, name:shot.name, image:shot.image, price:shot.price}, shot), true);
  assert.equal(heroShotMatches({link:glasses.link, name:laptop.name, image:glasses.image, price:glasses.price}, shot), false);
  assert.equal(shortProductName(glasses.name), glasses.name);
});
test('local dashboard storage keeps old favorites and clears new keys',async()=>{
  const account=await import('../assets/account.mjs');
  const storage=account.memoryStorage();
  storage.setItem(account.FAVORITES_KEY, JSON.stringify([{name:'OPPO Reno 13 Pro',store:'OPPO',link:'https://example.com/reno',price:100}]));
  assert.equal(account.readFavorites(storage)[0].price,100);
  account.recordRecent(storage,{name:'OPPO Reno 13 Pro',store:'OPPO',link:'https://example.com/reno',price:90},'es');
  assert.equal(account.readRecent(storage,'es').length,1);
  account.writeActiveCompare(storage,'es',[
    {name:'A',store:'S',link:'https://example.com/a',price:10},
    {name:'B',store:'S',link:'https://example.com/b',price:12}
  ]);
  assert.equal(account.readActiveCompare(storage,'es').length,2);
  account.clearLocalData(storage);
  assert.equal(account.readFavorites(storage).length,0);
  assert.equal(account.readRecent(storage,'es').length,0);
  assert.equal(account.readActiveCompare(storage,'es').length,0);
});
