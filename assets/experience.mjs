import {
  readAccount, writeAccount, clearAccount, clearLocalData, readFavorites, toggleFavoriteState,
  removeFavorite, isFavorite, setFavoriteWatch, favoriteMarket, readRecent, recordRecent,
  clearRecent, readActiveCompare, writeActiveCompare, readComparisons, saveComparison,
  renameComparison, removeComparison, readAssistant, writeAssistant, readPrefs, writePrefs,
  storageWritable
} from './account.mjs?v=20261227-100';
import {
  COMPARE_LIMIT, assistantMatches, orderAssistantResults, recommendFromMatches, resultBadges, priceIsFresh,
  cheapestAboveBudget, typesFromRows, compareCompatibility, priceDelta, lowestComparablePrice,
  comparisonDiffers, comparisonNameType, defaultComparisonName, rowProductType, productTypeLabel, productTypeCopy, parseAmount,
  groupRecentByDay, sameComparableType, comparisonShowsPriceWinner, comparisonShowsSimilarNote, productPackQuantity, euroSavings
} from './shop.mjs?v=20261227-100';

const currencies = Object.freeze({es:'EUR', us:'USD'});
function formatPrice(n, currency, language) {
  if (language==='ar') {
    const amount = new Intl.NumberFormat('en-US', {minimumFractionDigits:2, maximumFractionDigits:2, useGrouping:true}).format(n);
    return amount + ' ' + (currency==='USD' ? '$' : '€');
  }
  const locale=language==='es'?'es-ES':language==='fr'?'fr-FR':language==='en'?'en-GB':language;
  try { return new Intl.NumberFormat(locale,{style:'currency',currency,currencyDisplay:'narrowSymbol',useGrouping:true}).format(n); }
  catch { return n.toFixed(2)+' '+currency; }
}
function barcodeDigits(value) {
  const digits = String(value ?? '').replace(/\D/g, '');
  return digits.length >= 8 && digits.length <= 14 ? digits : '';
}
function arabicCount(n, one, two, few, many) {
  const count = Number(n) || 0;
  if (count === 1) return one;
  if (count === 2) return two;
  if (count >= 3 && count <= 10) return few.replace('{n}', String(count));
  return many.replace('{n}', String(count));
}

const copy = {
  es: {
    assistKicker:'Asistente de compra', assistTitle:'Encuentra lo mejor para tu presupuesto',
    assistLead:'Filtra por categoría y límite de gasto. Los precios vienen del catálogo de la tienda; el envío se confirma allí.',
    findBudget:'Encontrar según mi presupuesto', scan:'Buscar por código', scanHint:'Escribe o escanea un código de barras',
    step1:'¿Qué buscas?', step2:'¿Cuánto quieres gastar?', step3:'¿Qué priorizas?',
    productOrBrand:'Producto o marca', needChoice:'Elige un tipo de producto o escribe qué buscas.',
    seeAll:'Ver todos', seeLess:'Ver menos', budgetMax:'Presupuesto máximo por producto', budgetNote:'Presupuesto por producto. El envío no está incluido; confírmalo en la tienda.',
    badAmount:'Introduce un importe mayor que 0.', minOverMax:'El precio mínimo no puede superar el máximo.',
    moreFilters:'Más filtros', minPrice:'Precio mínimo', store:'Tienda', stockOnly:'Solo con stock confirmado',
    dealsOnly:'Solo ofertas con descuento', payLess:'Pagar lo menos posible', topDiscount:'Mayor descuento',
    bestMatch:'Mejor coincidencia', seeN:'Ver {n} productos', pickFirst:'Elige un producto y tu presupuesto para ver opciones.',
    resultsUntil:'{n} productos hasta {price}', underBudget:'{amount} por debajo de tu presupuesto',
    lowest:'Más bajo', highestOff:'Mayor descuento', discountOff:'-{n}%', compareFirst:'Comparar las 3 primeras',
    oneOnly:'Solo hay un producto que cumple estos criterios.', none:'No hay productos de este tipo dentro de tu presupuesto.',
    clearExtra:'Quitar filtros adicionales', changeBudget:'Cambiar presupuesto', seeCheapest:'Ver el más económico: {price}',
    partial:'Mostrando resultados parciales del catálogo.', retry:'Reintentar', loadFail:'No se pudo cargar el catálogo.',
    catalogWait:'Cargando el catálogo completo. Los resultados aparecerán cuando esté listo.',
    priceWatchNote:'Los cambios de precio se muestran solo en este dispositivo. No enviamos notificaciones.',
    sameHidden:'Las filas iguales están ocultas.',
    compare:'Comparar', compareN:'Comparar ({n})', addAnother:'Añade otro producto', clear:'Borrar',
    compareTitle:'Comparar productos', saveCompare:'Guardar comparación', saveCompareShort:'Guardar', addProduct:'Añadir producto',
    diffsOnly:'Mostrar solo diferencias', notAvailable:'No disponible', withinBudget:'Dentro del presupuesto',
    overBudget:'Supera el presupuesto en {amount}', lowestNote:'Más barato', samePrice:'Mismo precio',
    lowestApprox:'Precio más bajo según los datos disponibles', similarNote:'Comparación de productos similares, no del mismo artículo en varias tiendas.', distinctCompareNote:'Productos distintos: comparamos características, no hay ganador de precio.', identicalNote:'Mismo producto: comparamos el precio entre ofertas.', pricePerUnit:'Precio por unidad',
    limitCompare:'Puedes comparar hasta 3 productos. Quita uno para añadir otro.',
    typeClash:'Estos productos son de tipos distintos.', cancel:'Cancelar', newCompare:'Empezar una comparación nueva',
    unconfirmed:'No podemos confirmar que estos productos sean similares. ¿Compararlos de todos modos?',
    savedCompare:'Comparación guardada', seeAccount:'Ver en Mi cuenta', compareLimitSaved:'Has guardado 10 comparaciones. Elimina una para guardar otra.',
    account:'Mi cuenta', overview:'Resumen', favorites:'Favoritos', recent:'Vistos recientemente',
    comparisons:'Comparaciones', prefs:'Preferencias', recentShort:'Vistos', compareShort:'Comparar', prefsShort:'Ajustes', localOnly:'Guardado solo en este navegador',
    bestPrice:'Mejor precio', bestDiscount:'Mayor descuento',
    recPriceShort:'El más barato entre los precios actualizados en los últimos 30 días.', recDealShort:'El mayor descuento entre las coincidencias actuales.',
    recordedPrice:'Precio registrado antiguo', recRecordedShort:'No hay un precio actualizado en los últimos 30 días. Este es el precio registrado más bajo, no el mejor precio actual.',
    freshGroup:'Precios actualizados en los últimos 30 días', olderGroup:'Precios de hace más de 30 días',
    olderGroupNote:'Estos precios son más antiguos. No se usan como mejor precio actual mientras haya un precio actualizado.',
    updatedOn:'Actualizado el {date}', recordedLow:'Precio registrado más bajo',
    updatedShort:'Actualizado',
    continueSearch:'Continuar mi búsqueda', continueBtn:'Continuar', seeAllItems:'Ver todo',
    savedAt:'Guardado a {price}', viewedAt:'Visto a {price}', lastSaved:'Último precio guardado', dropped:'Ha bajado {amount} desde que lo guardaste',
    risen:'Ha subido {amount} desde que lo guardaste', watch:'Mostrar cambios de precio aquí',
    noNotify:'No enviamos notificaciones.', removed:'Producto eliminado', undo:'Deshacer',
    favLimit:'Has alcanzado el límite de 80 favoritos. Quita un producto para guardar otro.',
    emptyFav:'Aún no tienes favoritos', emptyFavLead:'Pulsa el corazón de un producto para guardarlo aquí.',
    emptyDash:'Tu espacio de compra está vacío', emptyDashLead:'Guarda productos, vuelve a lo que miraste y compara opciones con precios reales del catálogo.',
    suggestTitle:'Productos del catálogo para empezar', currentPrice:'Precio actual',
    explore:'Explorar productos', emptyRecent:'Aquí aparecerán los productos que consultes.',
    clearHistory:'Borrar historial', confirmHistory:'Se borrará el historial de vistos. Los favoritos se quedan.',
    emptyCompare:'No tienes comparaciones guardadas.', findCompare:'Buscar productos para comparar',
    open:'Abrir', rename:'Cambiar nombre', remove:'Eliminar', today:'Hoy', yesterday:'Ayer', earlier:'Anteriores',
    saveRecent:'Guardar productos vistos recientemente', clearAll:'Borrar datos locales',
    clearAsk:'Se borrarán tus favoritos, productos vistos, comparaciones y preferencias de este navegador.',
    clearYes:'Borrar todo', name:'Nombre', email:'Email', market:'Mercado', language:'Idioma', save:'Guardar perfil',
    storageFail:'No se pueden guardar los cambios en este navegador. Se perderán al cerrar la página.',
    otherMarket:'Ver elementos guardados en {market}', viewStore:'Ver en tienda', details:'Detalles',
    close:'Cerrar', edit:'Editar', searchFav:'Buscar en favoritos', recentSort:'Recientes',
    priceAsc:'Menor precio', priceDesc:'Mayor precio', recommend:'Recomendación según el catálogo',
    recPrice:'El precio más bajo entre las coincidencias actuales es {price}.',
    recDeal:'El mayor descuento verificado entre las coincidencias actuales es {n}%.',
    availabilityUnknown:'Disponibilidad no confirmada', inStock:'Stock confirmado', outStock:'Sin stock',
    approx:'Precio aprox.', stalePrice:'Precio de hace más de 30 días', camera:'Usar cámara', barcodeGo:'Buscar código', noCamera:'Este navegador no puede leer códigos con la cámara. Escribe el número.',
    price:'Precio', diffLow:'Diferencia', budget:'Presupuesto', discount:'Descuento',
    brand:'Marca', type:'Tipo de producto', availability:'Disponibilidad', updated:'Actualización del precio', size:'Tamaño',
    stepOf:'Paso {n} de 3', back:'Atrás', next:'Continuar', showResults:'Ver {n} productos',
    remaining:'Te quedan {amount}', filters:'Filtros', applyFilters:'Ver resultados', closeFilters:'Cerrar filtros',
    budgetUsed:'Usa {n}% de tu presupuesto', winner:'Mejor opción', historyTitle:'Historial de precio',
    historyNone:'No hay suficientes precios registrados.', historyLoading:'Cargando precios registrados…',
    historyFlat:'El precio registrado no ha cambiado.', savedSpace:'Tus favoritos, comparaciones guardadas e historial reciente en un solo lugar, sin crear cuenta.',
    specs:'Detalles',     chooseType:'Elige una categoría para empezar',
    allCatalog:'Todo el catálogo', allCatalogShort:'Todo', recentSort:'Recientes', comparePick:'Comparar selección',
    inCompare:'En comparación', addCompare:'Comparar', resumeSearch:'Retomar búsqueda',
    clearLocalShort:'Borrar datos locales', budgetRef:'Referencia de presupuesto',
    priceSaving:'Precio y ahorro', catalogFacts:'Datos del catálogo', vsLowest:'Diferencia frente al más bajo',
    saveVsOld:'Ahorro sobre el precio anterior', budgetFit:'Ajuste a tu presupuesto', leftOver:'Sobran {amount}',
    lowestPrice:'Precio más bajo', comparePlus:'+ Comparar', feedStamp:'Última actualización del feed',
    categories:'Categorías', scrollCompare:'Desliza para ver el tercer producto', comparePage:'{from}–{to} / {n}',
    modelsN:'{n} modelos', fromPrice:'Desde {price}', continueAssist:'Continuar con tu asistente de presupuesto',
    lastFilter:'Último filtro: {detail}', insideBudget:'Dentro', overBudgetShort:'Por encima'
  }
};
copy.en = {...copy.es,
  assistKicker:'Shopping assistant', assistTitle:'Find the best fit for your budget',
  assistLead:'Filter by category and spending limit. Prices come from the store catalog; shipping is confirmed there.',
  findBudget:'Find by budget', scan:'Search by barcode', scanHint:'Type or scan a barcode',
  step1:'What are you looking for?', step2:'How much do you want to spend?', step3:'What matters most?',
  productOrBrand:'Product or brand', needChoice:'Choose a product type or type what you are looking for.',
  seeAll:'See all', seeLess:'See less', budgetMax:'Maximum budget per product', budgetNote:'Budget per product. Shipping is not included; confirm it at the store.',
  badAmount:'Enter an amount greater than 0.', minOverMax:'The minimum price cannot be higher than the maximum.',
  moreFilters:'More filters', minPrice:'Minimum price', store:'Store', stockOnly:'Confirmed stock only',
  dealsOnly:'Discounted offers only', payLess:'Pay as little as possible', topDiscount:'Highest discount',
  bestMatch:'Best match', seeN:'See {n} products', pickFirst:'Choose a product and your budget to see options.',
  resultsUntil:'{n} products up to {price}', underBudget:'{amount} below your budget',
  lowest:'Lowest', highestOff:'Highest discount', discountOff:'-{n}%', compareFirst:'Compare the first 3',
  oneOnly:'Only one product matches these criteria.', none:'No products of this type are within your budget.',
  clearExtra:'Remove extra filters', changeBudget:'Change budget', seeCheapest:'See the cheapest: {price}',
  partial:'Showing partial catalog results.', retry:'Try again', loadFail:'The catalog could not be loaded.',
  catalogWait:'Loading the full catalog. Results appear when it is ready.',
  priceWatchNote:'Price changes are shown only on this device. We do not send notifications.',
  sameHidden:'Identical rows are hidden.',
  compare:'Compare', compareN:'Compare ({n})', addAnother:'Add another product', clear:'Clear',
  compareTitle:'Compare products', saveCompare:'Save comparison', saveCompareShort:'Save', addProduct:'Add product',
  diffsOnly:'Show differences only', notAvailable:'Not available', withinBudget:'Within budget',
  overBudget:'Over budget by {amount}', lowestNote:'Cheapest', samePrice:'Same price',
  lowestApprox:'Lowest price according to the available data', similarNote:'Comparison of similar products, not the same item across stores.', distinctCompareNote:'Different products: we compare features, and there is no price winner.', identicalNote:'Same product: we compare the price across offers.', pricePerUnit:'Price per unit',
  limitCompare:'You can compare up to 3 products. Remove one to add another.',
  typeClash:'These products are different types.', cancel:'Cancel', newCompare:'Start a new comparison',
  unconfirmed:'We cannot confirm that these products are similar. Compare them anyway?',
  savedCompare:'Comparison saved', seeAccount:'See in My account', compareLimitSaved:'You have saved 10 comparisons. Delete one to save another.',
  account:'My account', overview:'Overview', favorites:'Favourites', recent:'Recently viewed',
  comparisons:'Comparisons', prefs:'Preferences', recentShort:'Viewed', compareShort:'Compare', prefsShort:'Settings', localOnly:'Saved only in this browser',
  bestPrice:'Best price', bestDiscount:'Highest discount',
  recPriceShort:'The cheapest among prices updated in the last 30 days.', recDealShort:'The highest discount among the current matches.',
  recordedPrice:'Old recorded price', recRecordedShort:'No price was updated in the last 30 days. This is the lowest recorded price, not the current best price.',
  freshGroup:'Prices updated in the last 30 days', olderGroup:'Prices older than 30 days',
  olderGroupNote:'These prices are older. They are not used as the current best price while a newer price is available.',
  updatedOn:'Updated on {date}', recordedLow:'Lowest recorded price',
  updatedShort:'Updated',
  continueSearch:'Continue my search', continueBtn:'Continue', seeAllItems:'See all',
  savedAt:'Saved at {price}', viewedAt:'Viewed at {price}', lastSaved:'Last saved price', dropped:'Down {amount} since you saved it',
  risen:'Up {amount} since you saved it', watch:'Show price changes here',
  noNotify:'We do not send notifications.', removed:'Product removed', undo:'Undo',
  favLimit:'You have reached the 80 favourite limit. Remove a product to save another.',
  emptyFav:'You have no favourites yet', emptyFavLead:'Tap the heart on a product to save it here.',
  emptyDash:'Your shopping space is empty', emptyDashLead:'Save products, return to what you viewed, and compare options with real catalog prices.',
  suggestTitle:'Catalog products to get started', currentPrice:'Current price',
  explore:'Explore products', emptyRecent:'Products you open will appear here.',
  clearHistory:'Clear history', confirmHistory:'Recently viewed items will be cleared. Favourites stay.',
  emptyCompare:'You have no saved comparisons.', findCompare:'Find products to compare',
  open:'Open', rename:'Rename', remove:'Remove', today:'Today', yesterday:'Yesterday', earlier:'Earlier',
  saveRecent:'Save recently viewed products', clearAll:'Clear local data',
  clearAsk:'Your favourites, viewed products, comparisons and preferences in this browser will be deleted.',
  clearYes:'Delete everything', name:'Name', email:'Email', market:'Market', language:'Language', save:'Save profile',
  storageFail:'Changes cannot be saved in this browser. They will be lost when you close the page.',
  otherMarket:'See items saved in {market}', viewStore:'View at retailer', details:'Details',
  close:'Close', edit:'Edit', searchFav:'Search favourites', recentSort:'Recent',
  priceAsc:'Lowest price', priceDesc:'Highest price', recommend:'Recommendation from the catalog',
  recPrice:'The lowest price among the current matches is {price}.',
  recDeal:'The highest verified discount among the current matches is {n}%.',
  availabilityUnknown:'Availability not confirmed', inStock:'Stock confirmed', outStock:'Out of stock',
  approx:'Approx. price', stalePrice:'Price older than 30 days', camera:'Use camera', barcodeGo:'Search barcode', noCamera:'This browser cannot read barcodes with the camera. Type the number.',
  price:'Price', diffLow:'Difference', budget:'Budget', discount:'Discount',
  brand:'Brand', type:'Product type', availability:'Availability', updated:'Price update', size:'Size',
  stepOf:'Step {n} of 3', back:'Back', next:'Continue', showResults:'See {n} products',
  remaining:'{amount} left in your budget', filters:'Filters', applyFilters:'See results', closeFilters:'Close filters',
  budgetUsed:'Uses {n}% of your budget', winner:'Best option', historyTitle:'Price history',
  historyNone:'Not enough recorded prices.', historyLoading:'Loading recorded prices…',
  historyFlat:'The recorded price has not changed.', savedSpace:'Your favourites, saved comparisons and recent history in one place, without creating an account.',
  specs:'Details', chooseType:'Choose a category to start',
  allCatalog:'Whole catalog', allCatalogShort:'All', recentSort:'Recent', comparePick:'Compare selection',
  inCompare:'In comparison', addCompare:'Compare', resumeSearch:'Resume search',
  clearLocalShort:'Clear local data', budgetRef:'Budget reference',
  priceSaving:'Price and savings', catalogFacts:'Catalog details', vsLowest:'Difference from the lowest',
  saveVsOld:'Savings versus the previous price', budgetFit:'Fit to your budget', leftOver:'{amount} left',
  lowestPrice:'Lowest price', comparePlus:'+ Compare', feedStamp:'Last feed update',
  categories:'Categories', scrollCompare:'Swipe to see the third product', comparePage:'{from}–{to} / {n}',
  modelsN:'{n} models', fromPrice:'From {price}', continueAssist:'Continue with your budget assistant',
  lastFilter:'Last filter: {detail}', insideBudget:'Within', overBudgetShort:'Over budget'
};
copy.fr = {...copy.es,
  assistKicker:'Assistant d’achat', assistTitle:'Trouvez le mieux pour votre budget',
  assistLead:'Filtrez par catégorie et limite de dépense. Les prix viennent du catalogue de la boutique ; la livraison s’y confirme.',
  findBudget:'Trouver selon mon budget', scan:'Chercher par code', scanHint:'Saisissez ou scannez un code-barres',
  step1:'Que recherchez-vous ?', step2:'Combien voulez-vous dépenser ?', step3:'Quelle est votre priorité ?',
  productOrBrand:'Produit ou marque', needChoice:'Choisissez un type de produit ou écrivez ce que vous cherchez.',
  seeAll:'Voir tout', seeLess:'Voir moins', budgetMax:'Budget maximum par produit', budgetNote:'Budget par produit. La livraison n’est pas incluse ; confirmez-la dans la boutique.',
  badAmount:'Saisissez un montant supérieur à 0.', minOverMax:'Le prix minimum ne peut pas dépasser le maximum.',
  moreFilters:'Plus de filtres', minPrice:'Prix minimum', store:'Boutique', stockOnly:'Stock confirmé uniquement',
  dealsOnly:'Offres en réduction uniquement', payLess:'Payer le moins possible', topDiscount:'Plus forte remise',
  bestMatch:'Meilleure correspondance', seeN:'Voir {n} produits', pickFirst:'Choisissez un produit et votre budget pour voir des options.',
  resultsUntil:'{n} produits jusqu’à {price}', underBudget:'{amount} sous votre budget',
  lowest:'Moins cher', highestOff:'Plus forte remise', discountOff:'-{n} %', compareFirst:'Comparer les 3 premiers',
  oneOnly:'Un seul produit correspond à ces critères.', none:'Aucun produit de ce type n’entre dans votre budget.',
  clearExtra:'Retirer les filtres supplémentaires', changeBudget:'Changer le budget', seeCheapest:'Voir le moins cher : {price}',
  partial:'Affichage de résultats partiels du catalogue.', retry:'Réessayer', loadFail:'Le catalogue n’a pas pu être chargé.',
  catalogWait:'Chargement du catalogue complet. Les résultats apparaîtront lorsqu’il sera prêt.',
  priceWatchNote:'Les changements de prix s’affichent uniquement sur cet appareil. Nous n’envoyons pas de notifications.',
  sameHidden:'Les lignes identiques sont masquées.',
  compare:'Comparer', compareN:'Comparer ({n})', addAnother:'Ajoutez un autre produit', clear:'Effacer',
  compareTitle:'Comparer les produits', saveCompare:'Enregistrer la comparaison', saveCompareShort:'Enregistrer', addProduct:'Ajouter un produit',
  diffsOnly:'Seulement les différences', notAvailable:'Non disponible', withinBudget:'Dans le budget',
  overBudget:'Dépasse le budget de {amount}', lowestNote:'Moins cher', samePrice:'Même prix',
  lowestApprox:'Prix le plus bas selon les données disponibles', similarNote:'Comparaison de produits similaires, pas du même article dans plusieurs boutiques.', distinctCompareNote:'Produits différents : nous comparons les caractéristiques, il n’y a pas de gagnant de prix.', identicalNote:'Même produit : nous comparons le prix entre les offres.', pricePerUnit:'Prix par unité',
  limitCompare:'Vous pouvez comparer jusqu’à 3 produits. Retirez-en un pour en ajouter un autre.',
  typeClash:'Ces produits sont de types différents.', cancel:'Annuler', newCompare:'Commencer une nouvelle comparaison',
  unconfirmed:'Nous ne pouvons pas confirmer que ces produits sont similaires. Les comparer quand même ?',
  savedCompare:'Comparaison enregistrée', seeAccount:'Voir dans Mon compte', compareLimitSaved:'Vous avez enregistré 10 comparaisons. Supprimez-en une pour en enregistrer une autre.',
  account:'Mon compte', overview:'Aperçu', favorites:'Favoris', recent:'Vus récemment',
  comparisons:'Comparaisons', prefs:'Préférences', recentShort:'Vus', compareShort:'Comparer', prefsShort:'Réglages', localOnly:'Enregistré uniquement dans ce navigateur',
  bestPrice:'Meilleur prix', bestDiscount:'Plus forte remise',
  recPriceShort:'Le moins cher parmi les prix mis à jour depuis 30 jours.', recDealShort:'La plus forte remise parmi les correspondances actuelles.',
  recordedPrice:'Ancien prix enregistré', recRecordedShort:'Aucun prix n’a été mis à jour depuis 30 jours. Voici le prix enregistré le plus bas, pas le meilleur prix actuel.',
  freshGroup:'Prix mis à jour depuis 30 jours', olderGroup:'Prix de plus de 30 jours',
  olderGroupNote:'Ces prix sont plus anciens. Ils ne servent pas de meilleur prix actuel tant qu’un prix plus récent est disponible.',
  updatedOn:'Mis à jour le {date}', recordedLow:'Prix enregistré le plus bas',
  updatedShort:'Mis à jour',
  continueSearch:'Continuer ma recherche', continueBtn:'Continuer', seeAllItems:'Tout voir',
  savedAt:'Enregistré à {price}', viewedAt:'Vu à {price}', lastSaved:'Dernier prix enregistré', dropped:'A baissé de {amount} depuis l’enregistrement',
  risen:'A augmenté de {amount} depuis l’enregistrement', watch:'Afficher les changements de prix ici',
  noNotify:'Nous n’envoyons pas de notifications.', removed:'Produit retiré', undo:'Annuler',
  favLimit:'Vous avez atteint la limite de 80 favoris. Retirez un produit pour en enregistrer un autre.',
  emptyFav:'Vous n’avez pas encore de favoris', emptyFavLead:'Touchez le cœur d’un produit pour l’enregistrer ici.',
  emptyDash:'Votre espace d’achat est vide', emptyDashLead:'Enregistrez des produits, revenez à ceux que vous avez consultés et comparez des options avec les prix réels du catalogue.',
  suggestTitle:'Produits du catalogue pour commencer', currentPrice:'Prix actuel',
  explore:'Explorer les produits', emptyRecent:'Les produits que vous ouvrez apparaîtront ici.',
  clearHistory:'Effacer l’historique', confirmHistory:'L’historique des produits vus sera effacé. Les favoris restent.',
  emptyCompare:'Vous n’avez pas de comparaisons enregistrées.', findCompare:'Chercher des produits à comparer',
  open:'Ouvrir', rename:'Renommer', remove:'Supprimer', today:'Aujourd’hui', yesterday:'Hier', earlier:'Plus tôt',
  saveRecent:'Enregistrer les produits vus récemment', clearAll:'Effacer les données locales',
  clearAsk:'Vos favoris, produits vus, comparaisons et préférences de ce navigateur seront supprimés.',
  clearYes:'Tout effacer', name:'Nom', email:'E-mail', market:'Marché', language:'Langue', save:'Enregistrer le profil',
  storageFail:'Les changements ne peuvent pas être enregistrés dans ce navigateur. Ils seront perdus à la fermeture.',
  otherMarket:'Voir les éléments enregistrés en {market}', viewStore:'Voir l’offre', details:'Détails',
  close:'Fermer', edit:'Modifier', searchFav:'Rechercher', recentSort:'Récents',
  priceAsc:'Prix le plus bas', priceDesc:'Prix le plus élevé', recommend:'Recommandation d’après le catalogue',
  recPrice:'Le prix le plus bas parmi les correspondances actuelles est {price}.',
  recDeal:'La plus forte remise vérifiée parmi les correspondances actuelles est {n} %.',
  availabilityUnknown:'Disponibilité non confirmée', inStock:'Stock confirmé', outStock:'Rupture',
  approx:'Prix approx.', stalePrice:'Prix de plus de 30 jours', camera:'Utiliser la caméra', barcodeGo:'Chercher le code', noCamera:'Ce navigateur ne peut pas lire les codes avec la caméra. Saisissez le numéro.',
  price:'Prix', diffLow:'Écart', budget:'Budget', discount:'Remise',
  brand:'Marque', type:'Type de produit', availability:'Disponibilité', updated:'Mise à jour du prix', size:'Taille',
  stepOf:'Étape {n} sur 3', back:'Retour', next:'Continuer', showResults:'Voir {n} produits',
  remaining:'Il vous reste {amount}', filters:'Filtres', applyFilters:'Voir les résultats', closeFilters:'Fermer les filtres',
  budgetUsed:'Utilise {n} % de votre budget', winner:'Meilleure option', historyTitle:'Historique des prix',
  historyNone:'Pas assez de prix enregistrés.', historyLoading:'Chargement des prix enregistrés…',
  historyFlat:'Le prix enregistré n’a pas changé.', savedSpace:'Vos favoris, comparaisons enregistrées et historique récent au même endroit, sans créer de compte.',
  specs:'Détails', chooseType:'Choisissez une catégorie pour commencer',
  allCatalog:'Tout le catalogue', allCatalogShort:'Tout', recentSort:'Récents', comparePick:'Comparer la sélection',
  inCompare:'En comparaison', addCompare:'Comparer', resumeSearch:'Reprendre la recherche',
  clearLocalShort:'Effacer les données locales', budgetRef:'Référence de budget',
  priceSaving:'Prix et économie', catalogFacts:'Données du catalogue', vsLowest:'Écart par rapport au moins cher',
  saveVsOld:'Économie sur le prix précédent', budgetFit:'Ajustement à votre budget', leftOver:'Il reste {amount}',
  lowestPrice:'Prix le plus bas', comparePlus:'+ Comparer', feedStamp:'Dernière mise à jour du flux',
  categories:'Catégories', scrollCompare:'Faites glisser pour voir le troisième produit', comparePage:'{from}–{to} / {n}',
  modelsN:'{n} modèles', fromPrice:'À partir de {price}', continueAssist:'Continuer avec votre assistant budget',
  lastFilter:'Dernier filtre : {detail}', insideBudget:'Dans le budget', overBudgetShort:'Au-dessus'
};
copy.ar = {...copy.es,
  assistKicker:'مساعد التسوق', assistTitle:'اعثر على الأنسب لميزانيتك',
  assistLead:'صفِّ حسب الفئة وحد الإنفاق. الأسعار من كتالوج المتجر، والشحن يُؤكَّد هناك.',
  findBudget:'ابحث حسب ميزانيتي', scan:'بحث بالرمز', scanHint:'اكتب الرمز الشريطي أو امسحه',
  step1:'ماذا تبحث عنه؟', step2:'كم تريد أن تنفق؟', step3:'ما أولويتك؟',
  productOrBrand:'منتج أو علامة', needChoice:'اختر نوع منتج أو اكتب ما تبحث عنه.',
  seeAll:'عرض الكل', seeLess:'عرض أقل', budgetMax:'الحد الأقصى للميزانية لكل منتج', budgetNote:'الميزانية لكل منتج. الشحن غير مشمول؛ أكّده لدى المتجر.',
  badAmount:'أدخل مبلغاً أكبر من 0.', minOverMax:'لا يمكن أن يتجاوز السعر الأدنى السعر الأقصى.',
  moreFilters:'مزيد من عوامل التصفية', minPrice:'السعر الأدنى', store:'المتجر', stockOnly:'المخزون المؤكد فقط',
  dealsOnly:'العروض المخفّضة فقط', payLess:'ادفع أقل ما يمكن', topDiscount:'أعلى خصم',
  bestMatch:'أفضل تطابق', seeN:'عرض المنتجات', pickFirst:'اختر منتجاً وميزانيتك لعرض الخيارات.',
  resultsUntil:'{n} منتجاً حتى {price}', underBudget:'{amount} أقل من ميزانيتك',
  lowest:'الأقل', highestOff:'أعلى خصم', discountOff:'-{n}%', compareFirst:'قارن أول 3',
  oneOnly:'هناك منتج واحد فقط يطابق هذه المعايير.', none:'لا توجد منتجات من هذا النوع ضمن ميزانيتك.',
  clearExtra:'إزالة عوامل التصفية الإضافية', changeBudget:'تغيير الميزانية', seeCheapest:'عرض الأرخص: {price}',
  partial:'عرض نتائج جزئية من الكتالوغ.', retry:'إعادة المحاولة', loadFail:'تعذّر تحميل الكتالوغ.',
  catalogWait:'جارٍ تحميل الكتالوغ الكامل. ستظهر النتائج عندما يصبح جاهزاً.',
  priceWatchNote:'تظهر تغيّرات السعر على هذا الجهاز فقط. لا نرسل إشعارات.',
  sameHidden:'الصفوف المتطابقة مخفية.',
  compare:'قارن', compareN:'قارن ({n})', addAnother:'أضف منتجاً آخر', clear:'مسح',
  compareTitle:'مقارنة المنتجات', saveCompare:'حفظ المقارنة', saveCompareShort:'حفظ', addProduct:'إضافة منتج',
  diffsOnly:'إظهار الاختلافات فقط', notAvailable:'غير متوفر', withinBudget:'ضمن الميزانية',
  overBudget:'يتجاوز الميزانية بمقدار {amount}', lowestNote:'الأرخص', samePrice:'نفس السعر',
  lowestApprox:'أقل سعر حسب البيانات المتاحة', similarNote:'مقارنة منتجات متشابهة، وليست المنتج نفسه في عدة متاجر.', distinctCompareNote:'منتجات مختلفة: نقارن الخصائص، ولا يوجد فائز في السعر.', identicalNote:'المنتج نفسه: نقارن السعر بين العروض.', pricePerUnit:'السعر لكل وحدة',
  limitCompare:'يمكنك مقارنة 3 منتجات كحد أقصى. أزل واحداً لإضافة آخر.',
  typeClash:'هذه المنتجات من أنواع مختلفة.', cancel:'إلغاء', newCompare:'بدء مقارنة جديدة',
  unconfirmed:'لا يمكننا تأكيد أن هذه المنتجات متشابهة. هل تريد مقارنتها على أي حال؟',
  savedCompare:'تم حفظ المقارنة', seeAccount:'عرض في حسابي', compareLimitSaved:'حفظت 10 مقارنات. احذف واحدة لحفظ أخرى.',
  account:'حسابي', overview:'نظرة عامة', favorites:'المفضلة', recent:'شوهدت مؤخراً',
  comparisons:'المقارنات', prefs:'التفضيلات', recentShort:'شوهدت', compareShort:'المقارنة', prefsShort:'الإعدادات', localOnly:'محفوظ فقط في هذا المتصفح',
  bestPrice:'أفضل سعر', bestDiscount:'أعلى خصم',
  recPriceShort:'الأرخص بين الأسعار المحدّثة خلال آخر 30 يوماً.', recDealShort:'أعلى خصم بين النتائج الحالية.',
  recordedPrice:'سعر مسجّل قديم', recRecordedShort:'لا يوجد سعر محدّث خلال آخر 30 يوماً. هذا أقل سعر مسجّل، وليس أفضل سعر حالي.',
  freshGroup:'أسعار محدّثة خلال آخر 30 يوماً', olderGroup:'أسعار أقدم من 30 يوماً',
  olderGroupNote:'هذه الأسعار أقدم. لا تُستخدم كأفضل سعر حالي ما دام هناك سعر أحدث.',
  updatedOn:'آخر تحديث في {date}', recordedLow:'أقل سعر مسجّل',
  updatedShort:'آخر تحديث',
  continueSearch:'متابعة بحثي', continueBtn:'متابعة', seeAllItems:'عرض الكل',
  savedAt:'حُفظ بسعر {price}', viewedAt:'شوهد بسعر {price}', lastSaved:'آخر سعر محفوظ', dropped:'انخفض {amount} منذ حفظه',
  risen:'ارتفع {amount} منذ حفظه', watch:'إظهار تغيّرات السعر هنا',
  noNotify:'لا نرسل إشعارات.', removed:'تمت إزالة المنتج', undo:'تراجع',
  favLimit:'بلغت حد 80 منتجاً في المفضلة. أزل منتجاً لحفظ آخر.',
  emptyFav:'لا توجد عناصر مفضلة بعد', emptyFavLead:'اضغط القلب على منتج لحفظه هنا.',
  emptyDash:'مساحة التسوق فارغة', emptyDashLead:'احفظ المنتجات، وارجع إلى ما شاهدته، وقارن الخيارات بأسعار حقيقية من الكتالوغ.',
  suggestTitle:'منتجات من الكتالوغ للبدء', currentPrice:'السعر الحالي',
  explore:'استكشف المنتجات', emptyRecent:'ستظهر هنا المنتجات التي تفتحها.',
  clearHistory:'مسح السجل', confirmHistory:'سيُمسح سجل المشاهدات. تبقى المفضلة.',
  emptyCompare:'لا توجد مقارنات محفوظة.', findCompare:'ابحث عن منتجات للمقارنة',
  open:'فتح', rename:'إعادة تسمية', remove:'حذف', today:'اليوم', yesterday:'أمس', earlier:'سابقاً',
  saveRecent:'حفظ المنتجات التي شوهدت مؤخراً', clearAll:'مسح البيانات المحلية',
  clearAsk:'ستُحذف المفضلة والمنتجات المشاهدة والمقارنات والتفضيلات من هذا المتصفح.',
  clearYes:'مسح الكل', name:'الاسم', email:'البريد', market:'السوق', language:'اللغة', save:'حفظ الملف',
  storageFail:'لا يمكن حفظ التغييرات في هذا المتصفح. ستضيع عند إغلاق الصفحة.',
  otherMarket:'عرض العناصر المحفوظة في {market}', viewStore:'عرض في المتجر', details:'التفاصيل',
  close:'إغلاق', edit:'تعديل', searchFav:'بحث في المفضلة', recentSort:'الأحدث',
  priceAsc:'أقل سعر', priceDesc:'أعلى سعر', recommend:'توصية حسب الكتالوغ',
  recPrice:'أقل سعر بين النتائج الحالية هو {price}.',
  recDeal:'أعلى خصم موثّق بين النتائج الحالية هو {n}٪.',
  availabilityUnknown:'التوفّر غير مؤكد', inStock:'المخزون مؤكد', outStock:'غير متوفر',
  approx:'سعر تقريبي', stalePrice:'سعر أقدم من 30 يوماً', camera:'استخدام الكاميرا', barcodeGo:'بحث بالرمز', noCamera:'هذا المتصفح لا يقرأ الرموز بالكاميرا. اكتب الرقم.',
  price:'السعر', diffLow:'الفرق', budget:'الميزانية', discount:'الخصم',
  brand:'العلامة', type:'نوع المنتج', availability:'التوفّر', updated:'تحديث السعر', size:'المقاس',
  stepOf:'الخطوة {n} من 3', back:'رجوع', next:'متابعة', showResults:'عرض المنتجات',
  remaining:'يتبقى {amount} من ميزانيتك', filters:'عوامل التصفية', applyFilters:'عرض النتائج', closeFilters:'إغلاق عوامل التصفية',
  budgetUsed:'يستخدم {n}٪ من ميزانيتك', winner:'أفضل خيار', historyTitle:'سجل السعر',
  historyNone:'لا توجد أسعار مسجّلة كافية.', historyLoading:'جارٍ تحميل الأسعار المسجّلة…',
  historyFlat:'السعر المسجّل لم يتغيّر.', savedSpace:'مفضلاتك ومقارناتك المحفوظة وسجلّك الأخير في مكان واحد، دون إنشاء حساب.',
  specs:'التفاصيل', chooseType:'اختر فئة للبدء',
  allCatalog:'كل الكتالوج', allCatalogShort:'الكل', recentSort:'الأحدث', comparePick:'قارن المحدد',
  inCompare:'في المقارنة', addCompare:'قارن', resumeSearch:'استئناف البحث',
  clearLocalShort:'مسح البيانات المحلية', budgetRef:'مرجع الميزانية',
  priceSaving:'السعر والتوفير', catalogFacts:'بيانات الكتالوج', vsLowest:'الفرق عن الأقل سعراً',
  saveVsOld:'التوفير مقارنة بالسعر السابق', budgetFit:'الملاءمة لميزانيتك', leftOver:'يتبقى {amount}',
  lowestPrice:'أقل سعر', comparePlus:'+ قارن', feedStamp:'آخر تحديث للكتالوغ',
  categories:'الفئات', scrollCompare:'اسحب لرؤية المنتج الثالث', comparePage:'{from}–{to} / {n}',
  modelsN:'{n} منتجات', fromPrice:'من {price}', continueAssist:'تابع مساعد الميزانية',
  lastFilter:'آخر تصفية: {detail}', insideBudget:'ضمن الميزانية', overBudgetShort:'فوق الميزانية'
};

const fill = (text, vars={}) => String(text).replace(/\{(\w+)\}/g, (_, key) => vars[key] ?? '');
const el = (tag, text, className) => { const node=document.createElement(tag); if(text) node.textContent=text; if(className) node.className=className; return node; };

export function mountExperience(ctx) {
  if (!document.querySelector('[data-catalog-form]')) return;
  const t = copy[ctx.language] || copy.es;
  const countLabel = (n, template) => {
    if (ctx.language !== 'ar') return fill(template, {n});
    return arabicCount(n, 'عرض منتج واحد', 'عرض منتجين', 'عرض {n} منتجات', 'عرض {n} منتجاً');
  };
  const resultsLabel = (n, price) => {
    if (ctx.language !== 'ar') return fill(t.resultsUntil, {n, price});
    return arabicCount(n, 'منتج واحد حتى '+price, 'منتجان حتى '+price, '{n} منتجات حتى '+price, '{n} منتجاً حتى '+price);
  };
  const storage = ctx.storage;
  let catalog = {rows:[], partial:false, failed:false, loading:true};
  let assist = readAssistant(storage, ctx.getMarket()) || {query: ctx.getQuery() || '', productType:'', maxPrice:200, minPrice:null, store:'', inStockOnly:false, dealsOnly:false, priority:'price'};
  if (!assist.maxPrice) assist.maxPrice = 200;
  if (assist.productType==='sunglasses' || assist.productType==='eyeglasses') assist.productType='glasses';
  let assistReady = Boolean(assist.maxPrice);
  let showAllTypes = false;
  let filtersOpen = false;
  let mobileStep = 1;
  let undoFav = null;
  let compareDiffsOnly = false;
  let confirmBox = null;

  const live = document.createElement('div');
  live.className = 'visually-hidden';
  live.setAttribute('aria-live','polite');
  document.body.append(live);
  const announce = (text) => { live.textContent = text; };

  function plainNumber(text) { return String(text).replace(/[\u200e\u200f\u061c]/g, ''); }
  function money(n) { return plainNumber(formatPrice(n, currencies[ctx.getMarket()], ctx.language)); }
  function ltrValue(text, tag='span', className) {
    const node = el(tag, '', className);
    const bdi = document.createElement('bdi');
    bdi.dir = 'ltr';
    bdi.textContent = text;
    node.append(bdi);
    return node;
  }
  function pricedText(text, price, tag='span', className) {
    const node = el(tag, '', className);
    const value = String(text ?? '');
    const token = String(price ?? '');
    const at = token ? value.lastIndexOf(token) : -1;
    if (at < 0) { node.textContent = value; return node; }
    if (at) node.append(document.createTextNode(value.slice(0, at)));
    const bdi = document.createElement('bdi');
    bdi.dir = 'ltr';
    bdi.textContent = token;
    node.append(bdi);
    if (at + token.length < value.length) node.append(document.createTextNode(value.slice(at + token.length)));
    return node;
  }
  function mixedText(text) {
    const node = document.createElement('span');
    const value = String(text ?? '');
    const pattern = /\d[\d\s.,:/%€$£-]*\d|\d/g;
    let last = 0;
    for (const match of value.matchAll(pattern)) {
      if (match.index > last) node.append(document.createTextNode(value.slice(last, match.index)));
      const bdi = document.createElement('bdi');
      bdi.dir = 'ltr';
      bdi.textContent = match[0];
      node.append(bdi);
      last = match.index + match[0].length;
    }
    if (last < value.length) node.append(document.createTextNode(value.slice(last)));
    return node;
  }
  function staleWarning(row) {
    const tag = el('span', '', 'stale-tag stale-compact');
    tag.dir = ctx.language === 'ar' ? 'rtl' : 'ltr';
    const label = document.createElement('bdi');
    label.className = 'stale-label';
    label.dir = tag.dir;
    label.textContent = t.stalePrice;
    tag.append(label);
    if (row.feedUpdatedAt) {
      const bdi = document.createElement('bdi');
      bdi.className = 'stale-date';
      bdi.dir = 'ltr';
      bdi.textContent = formatStamp(row.feedUpdatedAt);
      tag.append(bdi);
    }
    return tag;
  }
  function priceNeedsWarning(row) {
    return row?.stale===true || (Boolean(row?.feedUpdatedAt) && !priceIsFresh(row));
  }
  function formatStamp(value) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return t.notAvailable;
    const locale = ctx.language==='ar' ? 'ar-u-nu-latn' : ctx.language==='fr' ? 'fr-FR' : ctx.language==='en' ? 'en-GB' : 'es-ES';
    return plainNumber(new Intl.DateTimeFormat(locale, {day:'numeric', month:'numeric', year:'numeric'}).format(date));
  }
  function requestPriceRefresh(rows) {
    const ids = [...new Set((rows || []).map(row => row?.id || liveRow(row)?.id).filter(Boolean))].slice(0, 12);
    if (ids.length) document.dispatchEvent(new CustomEvent('alvenook:refresh-prices', {detail:{ids}}));
  }
  function syncFavorites() { document.dispatchEvent(new CustomEvent('alvenook:favorites')); }
  function catalogPending() { return catalog.loading===true && !catalog.rows.length; }
  function catalogChecked() { return catalog.loading!==true && catalog.partial!==true && catalog.rows.length>0; }
  function currentRows() { return catalog.rows.length ? catalog.rows : ctx.getRows(); }
  function liveRow(saved) {
    return currentRows().find(row => row.link === saved.link) || null;
  }
  function displayRow(saved) {
    const live = liveRow(saved);
    if (!live) return saved;
    return {
      ...saved,
      ...live,
      image: live.image || saved.image,
      ean: live.ean || saved.ean,
      gtin: live.gtin || saved.gtin,
      barcode: live.barcode || saved.barcode,
      id: live.id || saved.id,
      live: true
    };
  }
  function priceStamp(row) {
    if (!row?.feedUpdatedAt) return null;
    const node = el('p', '', 'price-stamp');
    node.append(document.createTextNode(t.updatedShort + ' '));
    const bdi = document.createElement('bdi');
    bdi.dir = 'ltr';
    bdi.textContent = formatStamp(row.feedUpdatedAt);
    node.append(bdi);
    return node;
  }
  function marketRows(list) {
    const market = ctx.getMarket();
    return list.filter(row => favoriteMarket(row) === market);
  }

  function ensureShell() {
    if (!document.querySelector('[data-shop-assist]')) {
      const section = document.createElement('section');
      section.className = 'shop-assist wrap';
      section.id = 'asistente';
      section.dataset.shopAssist = '';
      const hero = document.querySelector('.market-hero .wrap');
      hero?.append(section);
    }
    if (!document.querySelector('[data-compare-view]')) {
      const view = document.createElement('section');
      view.className = 'compare-view wrap';
      view.id = 'comparar';
      view.dataset.compareView = '';
      view.hidden = true;
      document.querySelector('#content')?.append(view);
    }
    if (!document.querySelector('[data-account-page]')) {
      const page = document.createElement('section');
      page.className = 'account-page wrap';
      page.id = 'mi-cuenta';
      page.dataset.accountPage = '';
      page.hidden = true;
      document.querySelector('#content')?.append(page);
    }
    if (!document.querySelector('[data-compare-bar]')) {
      const bar = document.createElement('div');
      bar.className = 'compare-bar';
      bar.dataset.compareBar = '';
      bar.hidden = true;
      document.body.append(bar);
    }
    const search = document.querySelector('.hero-search');
    if (search && !document.querySelector('[data-open-assist]')) {
      const btn = el('button', t.findBudget, 'assist-entry');
      btn.type = 'button';
      btn.dataset.openAssist = '';
      search.after(btn);
    }
    if (search && !document.querySelector('[data-open-scan]')) {
      const scan = el('button', t.scan, 'scan-entry');
      scan.type = 'button';
      scan.dataset.openScan = '';
      search.after(scan);
    }
  }

  function persistAssist() { writeAssistant(storage, ctx.getMarket(), assist); }

  function assistMatchesNow() {
    return orderAssistantResults(assistantMatches(currentRows(), assist), assist.priority, assist.query, ctx.language);
  }

  function typeCovers(type) {
    const hints = {
      laptops: /macbook|laptop|thinkpad|ideapad|elitebook|latitude|vostro|notebook|chromebook|surface laptop/i,
      computers: /thinkcentre|desktop|ordenador/i,
      glasses: /ray-ban|oakley|gafa|sunglass|wayfarer/i,
      phones: /iphone|galaxy|pixel|smartphone|móvil|movil/i,
      knives: /cuchillo|knife|navaja/i,
      wine: /vino|wine|reserva|crianza/i,
      bicycles: /bici|bike|bicycle/i,
      headphones: /auricular|headphone|airpod|earbuds/i
    };
    const rows = currentRows().filter(row => rowProductType(row)===type && row.image);
    const score = (row) => {
      let value = priceIsFresh(row) ? 2 : 0;
      if (hints[type]?.test(row.name || '')) value += 6;
      if (type==='glasses') {
        if (/wayfarer|sunglass|gafas de sol|polariz/i.test(row.name || '')) value += 8;
        if (/\b(rx|ox)\d|\bframe\b|montura|\bvista\b/i.test(row.name || '') || /oakley_frame|Ray-Ban_Vista|_frame_/i.test(row.image || '')) value -= 12;
        if (/nataci|swim|goggle/i.test(row.name || '')) value -= 14;
      }
      if (/pack|kit|funda|cable|cargador|soporte|accesorio/i.test(row.name || '')) value -= 5;
      if (/camis|vestido|mujer|hombre|sujetador|blusa|conjunto|pijama|falda/i.test(row.name || '')) value -= 8;
      if (type==='clothing' && /coletero|gorra|bolso|zapato/i.test(row.name || '')) value += 12;
      if (type==='other' && /botellero|wine rack|silla|mesa|lámpara|lampara|mochila/i.test(row.name || '')) value += 4;
      return value;
    };
    return [...rows].sort((a, b) => score(b) - score(a) || a.name.localeCompare(b.name));
  }

  function typeCover(type) {
    return typeCovers(type)[0] || null;
  }

  function applyAssist(query, budgetValue, minValue, storeValue, stockOn, dealsOn) {
    assist.query = String(query || '').trim();
    assist.maxPrice = parseAmount(budgetValue);
    assist.minPrice = parseAmount(minValue);
    assist.store = storeValue || '';
    assist.inStockOnly = stockOn === true;
    assist.dealsOnly = dealsOn === true;
    if (!assist.maxPrice) return t.badAmount;
    if (assist.minPrice && assist.minPrice>assist.maxPrice) return t.minOverMax;
    assistReady = true;
    filtersOpen = false;
    persistAssist();
    return '';
  }

  function renderAssist() {
    const root = document.querySelector('[data-shop-assist]');
    if (!root) return;
    const types = typesFromRows(currentRows(), ctx.language);
    const visibleTypes = showAllTypes ? types : types.slice(0, 7);
    const matches = assistReady ? assistMatchesNow() : [];
    const checked = catalogChecked();
    const visibleMatches = matches.filter(row => priceIsFresh(row)).slice(0, 12);
    const badgeRows = visibleMatches.length ? visibleMatches : matches;
    const badges = checked && sameComparableType(badgeRows) ? resultBadges(badgeRows) : {lowest:null, discount:null};
    const rec = assistReady && checked ? recommendFromMatches(matches, assist.priority) : null;
    root.replaceChildren();
    const head = el('div','','assist-head');
    head.append(el('p', t.assistKicker+' · '+ctx.formatMarket(), 'assist-kicker'), el('h2', t.assistTitle), el('p', t.assistLead, 'assist-lead'));
    const typeHead = el('div','','type-rail-head');
    typeHead.append(el('h3', t.categories));
    if (types.length>7) {
      const more = el('button', showAllTypes ? t.seeLess : t.seeAll, 'text-btn type-more');
      more.type = 'button';
      more.addEventListener('click', () => { showAllTypes = !showAllTypes; renderAssist(); });
      typeHead.append(more);
    }
    const typeGrid = el('div','','type-grid type-rail');
    const allBtn = document.createElement('button');
    allBtn.type = 'button';
    allBtn.className = 'type-tile type-tile-all';
    allBtn.setAttribute('aria-pressed', !assist.productType ? 'true' : 'false');
    const allPhoto = el('span','','type-tile-photo type-tile-all-icon');
    allPhoto.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>';
    allBtn.append(allPhoto, el('span', window.innerWidth < 800 ? t.allCatalogShort : t.allCatalog, 'type-tile-label'), el('span', String(currentRows().filter(row => typeof row.price==='number').length), 'type-count'));
    allBtn.addEventListener('click', () => { assist.productType = ''; assistReady = Boolean(assist.maxPrice); persistAssist(); renderAssist(); });
    typeGrid.append(allBtn);
    for (const item of visibleTypes) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'type-tile';
      btn.dataset.type = item.type;
      btn.setAttribute('aria-pressed', assist.productType===item.type ? 'true':'false');
      const photo = el('span','','type-tile-photo');
      const covers = typeCovers(item.type);
      const paintCover = (index) => {
        photo.replaceChildren();
        if (!covers[index]) {
          photo.append(el('span', item.label.slice(0, 1), 'type-tile-fallback'));
          return;
        }
        const img = document.createElement('img');
        img.src = covers[index].image;
        img.alt = '';
        img.loading = 'lazy';
        img.referrerPolicy = 'no-referrer';
        const failCover = () => paintCover(index+1);
        img.addEventListener('error', failCover, {once:true});
        img.addEventListener('load', () => { if (!img.naturalWidth) failCover(); }, {once:true});
        window.setTimeout(() => { if (img.isConnected && !img.naturalWidth) failCover(); }, 2400);
        photo.append(img);
      };
      paintCover(0);
      btn.append(photo, el('span', item.label, 'type-tile-label'), el('span', String(item.count), 'type-count'));
      btn.addEventListener('click', () => {
        assist.productType = assist.productType===item.type ? '' : item.type;
        assistReady = Boolean(assist.maxPrice);
        persistAssist();
        renderAssist();
      });
      typeGrid.append(btn);
    }
    const form = el('form','','assist-toolbar');
    form.dataset.assistForm = '';
    const err = el('p','','assist-error');
    err.hidden = true;
    const q = document.createElement('input');
    q.type = 'search'; q.value = assist.query || ''; q.maxLength = 100; q.placeholder = t.productOrBrand;
    q.setAttribute('aria-label', t.productOrBrand);
    const budgetWrap = el('label','','budget-field');
    budgetWrap.append(el('span', t.budgetMax));
    const budgetBox = el('span','','budget-value-box');
    const budget = document.createElement('input');
    budget.inputMode = 'decimal';
    budget.className = 'budget-amount';
    budget.value = assist.maxPrice ?? '';
    budget.setAttribute('aria-label', t.budgetMax);
    budget.addEventListener('change', () => form.requestSubmit());
    budgetBox.append(budget, el('span', ctx.getMarket()==='us' ? '$' : '€', 'budget-value-cur'));
    budgetWrap.append(budgetBox);
    const slider = document.createElement('input');
    slider.type = 'range'; slider.min = '10'; slider.max = '1000'; slider.step = '10';
    slider.value = String(Math.min(1000, Math.max(10, assist.maxPrice || 200)));
    slider.setAttribute('aria-label', t.budgetMax);
    slider.addEventListener('input', () => { budget.value = slider.value; });
    slider.addEventListener('change', () => form.requestSubmit());
    const chips = el('div','','budget-chips');
    for (const amount of [50,100,200,500,1000]) {
      const chip = el('button', '');
      chip.type = 'button';
      const chipPrice = document.createElement('bdi');
      chipPrice.dir = 'ltr';
      chipPrice.textContent = amount===1000 && ctx.language==='es' ? '1.000 €' : String(amount)+' '+(ctx.getMarket()==='us'?'$':'€');
      chip.append(chipPrice);
      if (assist.maxPrice===amount) chip.classList.add('is-on');
      chip.addEventListener('click', () => { budget.value = String(amount); slider.value = String(Math.min(1000, amount)); form.requestSubmit(); });
      chips.append(chip);
    }
    const priority = el('div','','priority-switch');
    priority.setAttribute('role', 'group');
    const options = [['price', t.priceAsc], ['recent', t.recentSort]];
    if ((assist.query||'').trim()) options.push(['match', t.bestMatch]);
    for (const [value, label] of options) {
      const btn = el('button', label);
      btn.type = 'button';
      btn.setAttribute('aria-pressed', assist.priority===value ? 'true' : 'false');
      btn.addEventListener('click', () => { assist.priority = value; persistAssist(); renderAssist(); });
      priority.append(btn);
    }
    const min = document.createElement('input'); min.inputMode='decimal'; min.placeholder=t.minPrice; min.value=assist.minPrice ?? ''; min.setAttribute('aria-label', t.minPrice);
    const store = document.createElement('select');
    store.setAttribute('aria-label', t.store);
    store.append(new Option(t.store, ''));
    for (const name of [...new Set(currentRows().map(row=>row.store))].sort()) store.append(new Option(name, name));
    store.value = assist.store || '';
    const stock = document.createElement('label');
    const stockInput = document.createElement('input'); stockInput.type='checkbox'; stockInput.checked=assist.inStockOnly;
    stock.append(stockInput, document.createTextNode(' '+t.stockOnly));
    const deals = document.createElement('label');
    const dealsInput = document.createElement('input'); dealsInput.type='checkbox'; dealsInput.checked=assist.dealsOnly;
    deals.append(dealsInput, document.createTextNode(' '+t.dealsOnly));
    const filterBtn = el('button', t.filters, 'assist-filter-btn');
    filterBtn.type = 'button';
    filterBtn.setAttribute('aria-expanded', filtersOpen ? 'true' : 'false');
    filterBtn.addEventListener('click', () => { filtersOpen = !filtersOpen; renderAssist(); });
    const go = el('button', catalogPending() ? t.catalogWait : t.applyFilters, 'assist-go');
    go.disabled = catalogPending();
    go.type = 'submit';
    const budgetLeft = el('div','','budget-left');
    const sliderWrap = el('div','','budget-slider-wrap');
    sliderWrap.append(slider, chips);
    budgetLeft.append(budgetWrap, sliderWrap);
    const budgetRight = el('div','','budget-right');
    budgetRight.append(priority);
    form.append(q, budgetLeft, budgetRight, filterBtn, go, err);
    const sheet = el('div','','assist-sheet');
    sheet.hidden = !filtersOpen;
    const sheetHead = el('div','','assist-sheet-head');
    sheetHead.append(el('strong', t.filters));
    const close = el('button', t.close, 'text-btn'); close.type='button';
    close.addEventListener('click', () => { filtersOpen = false; renderAssist(); });
    sheetHead.append(close);
    const sheetBody = el('div','','assist-sheet-body');
    const sheetSearch = document.createElement('input');
    sheetSearch.type = 'search';
    sheetSearch.value = assist.query || '';
    sheetSearch.maxLength = 100;
    sheetSearch.placeholder = t.productOrBrand;
    sheetSearch.setAttribute('aria-label', t.productOrBrand);
    sheetSearch.addEventListener('input', () => { q.value = sheetSearch.value; });
    sheetBody.append(el('label', t.productOrBrand), sheetSearch, el('label', t.minPrice), min, el('label', t.store), store, stock, deals);
    const apply = el('button', t.applyFilters, 'assist-go'); apply.type='button';
    apply.addEventListener('click', () => form.requestSubmit());
    sheetBody.append(apply);
    sheet.append(sheetHead, sheetBody);
    form.addEventListener('submit', event => {
      event.preventDefault();
      const message = applyAssist(q.value, budget.value, min.value, store.value, stockInput.checked, dealsInput.checked);
      if (message) { err.hidden=false; err.textContent=message; return; }
      renderAssist();
      announce(resultsLabel(assistMatchesNow().length, money(assist.maxPrice)));
    });
    const results = el('div','','assist-results');
    if (catalog.failed) {
      results.append(el('p', t.loadFail), retryBtn());
    } else if (catalogPending()) {
      results.append(el('p', t.catalogWait, 'assist-empty'));
    } else if (!assistReady) {
      results.append(el('p', t.pickFirst, 'assist-empty'));
    } else {
      if (catalog.loading || catalog.partial) results.append(el('p', t.partial, 'assist-note'));
      const resultsHead = el('div','','assist-results-head');
      const meta = el('div','','assist-results-meta');
      meta.append(pricedText(resultsLabel(matches.length, money(assist.maxPrice)), money(assist.maxPrice), 'h3'));
      meta.append(el('p', t.budgetNote, 'assist-note'));
      resultsHead.append(meta);
      results.append(resultsHead);
      if (!matches.length) {
        results.append(el('p', t.none));
        const cheaper = checked ? cheapestAboveBudget(currentRows(), assist) : null;
        if (assist.store || assist.minPrice || assist.inStockOnly || assist.dealsOnly) {
          const clear = el('button', t.clearExtra); clear.type='button';
          clear.addEventListener('click', () => { assist.store=''; assist.minPrice=null; assist.inStockOnly=false; assist.dealsOnly=false; persistAssist(); renderAssist(); });
          results.append(clear);
        }
        if (cheaper) {
          const see = el('button', fill(t.seeCheapest, {price: money(cheaper.price)}));
          see.type='button';
          see.addEventListener('click', () => { assist.maxPrice = cheaper.price; persistAssist(); renderAssist(); });
          results.append(see);
        }
      } else {
        const pictured = row => Boolean(row.image);
        const freshMatches = matches.filter(row => priceIsFresh(row) && pictured(row)).slice(0, 24);
        const olderMatches = matches.filter(row => !priceIsFresh(row) && pictured(row)).slice(0, 16);
        const leadPool = freshMatches.length ? freshMatches : matches;
        const leadType = leadPool.length ? rowProductType(leadPool[0]) : '';
        const comparable = leadType && leadType!=='other' && leadType!=='swim'
          ? leadPool.filter(row => rowProductType(row)===leadType).slice(0, 3)
          : [];
        if (comparable.length>=2) {
          const cmp = el('button', t.comparePick+' ('+comparable.length+')', 'assist-compare-lead');
          cmp.type='button';
          cmp.addEventListener('click', () => { writeActiveCompare(storage, ctx.getMarket(), comparable.map(row => ({...row, market: ctx.getMarket()}))); renderBar(); openCompare(); });
          resultsHead.append(cmp);
        }
        const appendGroup = (rows, heading, note) => {
          if (!rows.length) return;
          results.append(el('h4', heading, 'assist-group'));
          if (note) results.append(el('p', note, 'assist-note'));
          const grid = el('div','','assist-grid');
          for (const row of rows) grid.append(productCard(row, {budget: assist.maxPrice, badges, recommended: checked && rec?.row?.link===row.link}));
          requestAnimationFrame(() => {
            for (const img of grid.querySelectorAll('img')) {
              if (img.complete && img.naturalWidth === 0) img.closest('.assist-card')?.setAttribute('hidden', '');
            }
          });
          results.append(grid);
        };
        if (freshMatches.length && olderMatches.length) appendGroup(freshMatches.slice(0, 18), t.freshGroup);
        else if (freshMatches.length) {
          const grid = el('div','','assist-grid');
          for (const row of freshMatches.slice(0, 18)) grid.append(productCard(row, {budget: assist.maxPrice, badges, recommended: checked && rec?.row?.link===row.link}));
          results.append(grid);
        }
        if (olderMatches.length) appendGroup(olderMatches.slice(0, freshMatches.length ? 6 : 12), t.olderGroup, freshMatches.length ? t.olderGroupNote : t.recRecordedShort);
      }
    }
    root.append(head, typeHead, typeGrid, form, sheet, results);
    syncCompareButtons();
  }

  function retryBtn() {
    const btn = el('button', t.retry, 'assist-go');
    btn.type = 'button';
    btn.addEventListener('click', () => ctx.retry());
    return btn;
  }

  function productMedia(row) {
    if (row?.image) {
      const img = document.createElement('img');
      img.alt = row.name || ''; img.loading = 'lazy'; img.referrerPolicy = 'no-referrer';
      const dropBroken = () => {
        if (!img.isConnected) return;
        img.replaceWith(fallbackMedia(row));
      };
      img.addEventListener('error', dropBroken, {once:true});
      img.addEventListener('load', () => { if (!img.naturalWidth) dropBroken(); }, {once:true});
      img.loading = 'eager';
      img.src = row.image;
      window.setTimeout(() => { if (img.isConnected && !img.naturalWidth) dropBroken(); }, 2200);
      markPhotoBlend(img);
      return img;
    }
    return fallbackMedia(row || {});
  }

  function markPhotoBlend(img) {
    img.classList.add('photo-blend');
    const apply = (mode) => { img.classList.toggle('photo-blend', mode==='blend'); };
    const fallback = () => apply(/\.(png|webp|svg)(\?|$)/i.test(img.src) ? 'plain' : 'blend');
    const probe = new Image();
    probe.referrerPolicy = 'no-referrer';
    probe.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = 32; canvas.height = 32;
        const context = canvas.getContext('2d', {willReadFrequently:true});
        context.drawImage(probe, 0, 0, 32, 32);
        const pixels = context.getImageData(0, 0, 32, 32).data;
        let border = 0, white = 0, clear = 0;
        for (let y=0; y<32; y++) for (let x=0; x<32; x++) {
          if (x>1 && x<30 && y>1 && y<30) continue;
          const i = (y*32+x)*4;
          border++;
          if (pixels[i+3] < 24) clear++;
          else if (pixels[i] > 242 && pixels[i+1] > 242 && pixels[i+2] > 242) white++;
        }
        if (clear / border > 0.55) apply('plain');
        else if (white / border > 0.72) apply('blend');
        else apply('plain');
      } catch { fallback(); }
    };
    probe.onerror = fallback;
    probe.src = img.src;
  }

  function fallbackMedia(row) {
    const box = el('div','','assist-fallback');
    box.append(el('span', 'A', 'fallback-mark'), el('span', row.store || '', 'fallback-store'));
    return box;
  }

  function displayBrand(value) {
    const raw = String(value || '').trim();
    if (!raw || /^[A-Z]{2}-/.test(raw)) return raw;
    return raw.replace(/\p{L}[\p{L}\p{M}'’]*/gu, word => {
      if (word.length<=3 && word===word.toUpperCase()) return word;
      return word.charAt(0).toLocaleUpperCase(ctx.language) + word.slice(1).toLocaleLowerCase(ctx.language);
    });
  }
  function storeLine(row) {
    const brand = displayBrand(row.brand);
    const store = String(row.store || '').trim();
    const brandKey = brand.toLowerCase();
    const storeKey = store.toLowerCase();
    if (brand && store && brandKey !== storeKey && !storeKey.includes(brandKey) && !brandKey.includes(storeKey) && !/^[A-Z]{2}-/.test(String(row.brand||''))) return brand + ' · ' + store;
    return store || brand;
  }

  function productCard(row, extras={}) {
    const card = el('article','','assist-card');
    card.dataset.productLink = row.link;
    if (readActiveCompare(storage, ctx.getMarket()).some(item => item.link===row.link)) card.classList.add('is-compared');
    const media = el('div','','assist-media');
    const photo = document.createElement('button');
    photo.type = 'button';
    photo.className = 'assist-photo';
    photo.setAttribute('aria-label', row.name);
    photo.append(productMedia(row));
    photo.addEventListener('click', () => ctx.openProductSheet(row));
    const fav = document.createElement('button');
    fav.type = 'button';
    fav.className = 'assist-fav';
    fav.innerHTML = '<span><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" aria-hidden="true"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21.2l7.8-7.8 1.1-1.1a5.5 5.5 0 0 0 0-7.8z"/></svg></span>';
    const syncFav = () => {
      const on = isFavorite(storage, row.link);
      fav.setAttribute('aria-pressed', on ? 'true' : 'false');
      fav.classList.toggle('is-saved', on);
      const path = fav.querySelector('path');
      if (path) path.setAttribute('fill', on ? 'currentColor' : 'none');
    };
    syncFav();
    fav.addEventListener('click', event => {
      event.stopPropagation();
      const result = toggleFavoriteState(storage, {...row, market: ctx.getMarket(), currency: currencies[ctx.getMarket()]});
      if (result.limited) announce(t.favLimit);
      syncFav();
      syncFavorites();
    });
    if (extras.badges?.lowest?.includes(row.link)) media.append(el('span', t.lowestPrice, 'assist-badge'));
    else if (row.discount) {
      const badge = el('span', fill(t.discountOff, {n: row.discount}), 'assist-badge assist-badge-off');
      badge.dir = 'ltr';
      media.append(badge);
    }
    const compare = el('button', t.comparePlus, 'catalog-compare assist-compare-pill'); compare.type='button';
    compare.dataset.compareLink = row.link;
    compare.addEventListener('click', event => { event.stopPropagation(); addCompare(row); });
    media.append(photo, fav);
    card.append(media);
    card.dataset.productImage = row.image || '';
    const body = el('div','','assist-card-body');
    const priceRow = el('div','','assist-price-row');
    priceRow.append(row.price ? ltrValue(money(row.price), 'p', 'catalog-price') : el('p', t.notAvailable, 'catalog-price'));
    if (row.oldPrice && row.price && row.oldPrice>row.price) priceRow.append(ltrValue(money(row.oldPrice), 'span', 'catalog-old-price'));
    body.append(priceRow);
    const name = el('button', row.name, 'assist-title'); name.type='button';
    name.addEventListener('click', () => ctx.openProductSheet(row));
    body.append(name);
    const foot = el('div','','assist-foot');
    const storeName = el('p', storeLine(row), 'assist-store');
    storeName.dir = 'auto';
    foot.append(storeName);
    const store = document.createElement('a');
    store.className='catalog-cta assist-store-link'; store.href=row.link; store.target='_blank'; store.rel='sponsored nofollow noopener noreferrer';
    store.textContent=t.viewStore;
    store.addEventListener('click', () => recordRecent(storage, {...row, market: ctx.getMarket()}, ctx.getMarket()));
    foot.append(store, compare);
    body.append(foot);
    if (priceNeedsWarning(row) && row.price) body.append(staleWarning(row));
    const stamp = priceStamp(row);
    if (stamp && row.price) body.append(stamp);
    card.append(body);
    return card;
  }

  function addCompare(row, opts={}) {
    const current = readActiveCompare(storage, ctx.getMarket());
    const next = {...row, market: ctx.getMarket(), productType: rowProductType(row)};
    const check = compareCompatibility(current, next);
    if (check.reason==='already') return;
    if (check.reason==='limit') { announce(t.limitCompare); alert(t.limitCompare); return; }
    if (check.reason==='type' && !opts.force) {
      if (confirm(t.typeClash+'\n'+t.newCompare+'?')) writeActiveCompare(storage, ctx.getMarket(), [next]);
      renderBar(); syncCompareButtons(); return;
    }
    if (check.reason==='unconfirmed' && !opts.force) {
      if (!confirm(t.unconfirmed)) return;
    }
    writeActiveCompare(storage, ctx.getMarket(), [...current, next]);
    announce(t.compareN.replace('{n}', String(current.length+1)));
    renderBar(); syncCompareButtons();
  }

  function syncCompareButtons() {
    const active = new Set(readActiveCompare(storage, ctx.getMarket()).map(row => row.link));
    for (const card of document.querySelectorAll('.assist-card[data-product-link]')) {
      card.classList.toggle('is-compared', active.has(card.dataset.productLink));
    }
    for (const btn of document.querySelectorAll('[data-compare-link]')) {
      const on = active.has(btn.dataset.compareLink);
      btn.setAttribute('aria-pressed', on?'true':'false');
      btn.classList.toggle('is-on', on);
      if (btn.classList.contains('assist-compare-pill')) btn.textContent = on ? t.inCompare : t.comparePlus;
    }
  }

  function syncCompareShell(active) {
    const main = document.querySelector('main');
    const footer = document.querySelector('footer.site-footer');
    let shell = document.querySelector('[data-compare-scroll]');
    if (active) {
      if (shell || !main) return;
      const y = window.scrollY;
      shell = document.createElement('div');
      shell.className = 'compare-scroll';
      shell.dataset.compareScroll = '';
      main.before(shell);
      shell.append(main);
      if (footer) shell.append(footer);
      shell.scrollTop = y;
      window.scrollTo(0, 0);
      return;
    }
    if (!shell) return;
    const y = shell.scrollTop;
    const parent = shell.parentNode;
    while (shell.firstChild) parent.insertBefore(shell.firstChild, shell);
    shell.remove();
    window.scrollTo(0, y);
  }

  function scrollShopTarget(node) {
    if (!node) return;
    const shell = document.querySelector('[data-compare-scroll]');
    if (!shell) {
      node.scrollIntoView({block:'start'});
      return;
    }
    const top = node.getBoundingClientRect().top - shell.getBoundingClientRect().top + shell.scrollTop - 8;
    shell.scrollTo({top: Math.max(0, top), behavior: 'smooth'});
  }

  function renderBar() {
    const bar = document.querySelector('[data-compare-bar]');
    const items = readActiveCompare(storage, ctx.getMarket());
    const hash = location.hash.replace('#','');
    const onCompare = hash==='comparar';
    const onAccount = hash==='mi-cuenta' || hash.startsWith('mi-cuenta/');
    const showBar = items.length>0 && !onCompare && !onAccount;
    document.body.classList.toggle('has-compare-bar', showBar);
    syncCompareShell(showBar);
    bar.hidden = !showBar;
    bar.replaceChildren();
    if (!items.length) return;
    const slots = el('div','','compare-slots');
    for (const item of items) {
      const row = displayRow(item);
      const slot = el('div','','compare-slot');
      slot.append(productMedia(row));
      const remove = el('button','×'); remove.type='button'; remove.setAttribute('aria-label', t.remove);
      remove.addEventListener('click', () => { writeActiveCompare(storage, ctx.getMarket(), items.filter(entry => entry.link!==item.link)); renderBar(); syncCompareButtons(); });
      slot.append(remove); slots.append(slot);
    }
    const go = el('button', fill(t.compareN, {n: items.length}), 'assist-go');
    go.type='button'; go.disabled = items.length<2;
    go.addEventListener('click', openCompare);
    const clear = el('button', t.clear, 'compare-clear'); clear.type='button';
    clear.addEventListener('click', () => { writeActiveCompare(storage, ctx.getMarket(), []); renderBar(); syncCompareButtons(); });
    if (items.length<2) bar.append(slots, el('span', t.addAnother, 'assist-note'), clear);
    else bar.append(slots, go, clear);
  }

  function openCompare() {
    const items = readActiveCompare(storage, ctx.getMarket());
    if (items.length<2) return;
    location.hash = 'comparar';
    renderCompare();
  }

  function historyState(points) {
    const rows = Array.isArray(points) ? points.filter(point => typeof point?.newPrice === 'number' && point.newPrice > 0 && point.date) : [];
    if (rows.length < 3) return {kind:'insufficient', points: rows};
    const prices = new Set(rows.map(point => point.newPrice));
    if (prices.size < 2) return {kind:'flat', points: rows};
    return {kind:'series', points: rows};
  }

  function sparkline(points) {
    const prices = points.map(point => point.newPrice);
    const min = Math.min(...prices);
    const max = Math.max(...prices);
    const span = max - min || 1;
    const coords = prices.map((price, index) => {
      const x = prices.length===1 ? 0 : (index / (prices.length-1)) * 100;
      const y = 28 - ((price - min) / span) * 24;
      return x.toFixed(1)+','+y.toFixed(1);
    }).join(' ');
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 100 32');
    svg.setAttribute('aria-hidden', 'true');
    svg.classList.add('compare-spark');
    const line = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
    line.setAttribute('fill', 'none');
    line.setAttribute('stroke', 'currentColor');
    line.setAttribute('stroke-width', '2');
    line.setAttribute('points', coords);
    svg.append(line);
    return svg;
  }

  async function paintCompareHistory(row, box) {
    const wrap = box.closest('.compare-history');
    if (wrap) wrap.hidden = true;
    if (!row.id) { wrap?.remove(); return; }
    try {
      const response = await fetch('https://ofertix-api.onrender.com/api/products/'+encodeURIComponent(row.id)+'/price-history', {credentials:'omit', referrerPolicy:'no-referrer'});
      const json = await response.json();
      const state = historyState(json?.data?.history);
      box.replaceChildren();
      if (state.kind==='insufficient') { wrap?.remove(); return; }
      if (wrap) wrap.hidden = false;
      if (state.kind==='flat') { box.append(el('span', t.historyFlat)); return; }
      box.append(sparkline(state.points));
      const low = Math.min(...state.points.map(point => point.newPrice));
      const high = Math.max(...state.points.map(point => point.newPrice));
      const range = document.createElement('span');
      const bdi = document.createElement('bdi');
      bdi.dir = 'ltr';
      bdi.textContent = money(low)+' – '+money(high);
      range.append(bdi);
      box.append(range);
    } catch {
      wrap?.remove();
    }
  }

  function renderCompare() {
    const view = document.querySelector('[data-compare-view]');
    const items = readActiveCompare(storage, ctx.getMarket()).map(saved => displayRow(saved));
    view.hidden = location.hash.replace('#','') !== 'comparar';
    if (view.hidden) return;
    view.replaceChildren();
    requestPriceRefresh(items);
    const head = el('div','','compare-head');
    const typeLabel = items[0] ? productTypeLabel(rowProductType(items[0]), ctx.language) : '';
    const sameProduct = comparisonShowsPriceWinner(items);
    const similarOnly = comparisonShowsSimilarNote(items);
    const compareNote = sameProduct ? t.identicalNote : similarOnly ? t.similarNote : t.distinctCompareNote;
    head.append(el('p', [t.compareTitle, typeLabel, ctx.formatMarket()].filter(Boolean).join(' · '), 'assist-kicker'), el('h2', t.compareTitle), el('p', compareNote, 'assist-note'));
    const tools = el('div','','compare-tools');
    const diffs = document.createElement('label');
    diffs.className = 'compare-diff toggle-pill';
    const diffsInput = document.createElement('input'); diffsInput.type='checkbox'; diffsInput.checked = compareDiffsOnly;
    diffs.append(diffsInput, document.createTextNode(' '+t.diffsOnly));
    const save = el('button', t.saveCompareShort, 'assist-go compare-save'); save.type='button';
    save.setAttribute('aria-label', t.saveCompare);
    save.addEventListener('click', () => {
      const entry = {id: 'cmp-'+Date.now(), name: defaultComparisonName(comparisonNameType(items), ctx.language), createdAt: new Date().toISOString(), items};
      const result = saveComparison(storage, ctx.getMarket(), entry);
      announce(result.ok ? t.savedCompare : t.compareLimitSaved);
      if (result.ok) location.hash = 'mi-cuenta/comparaciones';
    });
    tools.append(diffs, save);
    head.append(tools);
    view.append(head);
    const low = lowestComparablePrice(items);
    const freshLow = lowestComparablePrice(items.filter(row => priceIsFresh(row)));
    const decisionLow = freshLow ?? low;
    const tied = items.filter(item => item.price===decisionLow).length > 1;
    const stage = el('div','','compare-stage');
    stage.style.setProperty('--compare-cols', String(items.length));
    if (!assist.maxPrice) stage.classList.add('compare-stage-plain');
    if (assist.maxPrice) {
      const note = el('aside','','compare-budget-note');
      note.append(pricedText(t.budgetRef+': '+money(assist.maxPrice), money(assist.maxPrice), 'strong'));
      note.append(el('p', t.budgetNote));
      stage.append(note);
    }
    const deck = el('div','','compare-deck');
    deck.style.setProperty('--compare-cols', String(items.length));
    if (items.length > 2) deck.classList.add('has-more');
    for (const row of items) {
      const card = el('article','','compare-hero');
      const winner = sameProduct && !tied && row.price && row.price===decisionLow;
      if (winner) card.classList.add('is-winner');
      const media = el('button','','compare-hero-photo');
      media.type = 'button';
      media.setAttribute('aria-label', row.name);
      media.append(productMedia(row));
      media.addEventListener('click', () => ctx.openProductSheet(row));
      const drop = el('button', '×', 'compare-drop');
      drop.type = 'button';
      drop.setAttribute('aria-label', t.remove);
      drop.addEventListener('click', () => {
        writeActiveCompare(storage, ctx.getMarket(), items.filter(item => item.link!==row.link).map(item => ({...item})));
        renderBar();
        if (readActiveCompare(storage, ctx.getMarket()).length<2) location.hash = 'asistente';
        else renderCompare();
      });
      media.append(drop);
      card.append(media);
      const tag = el('span', winner ? (priceIsFresh(row) ? t.lowestPrice : t.recordedLow) : '\u00a0', winner ? 'compare-winner' : 'compare-tag');
      card.append(tag);
      const name = el('strong', row.name); name.dir='auto';
      name.style.unicodeBidi = 'plaintext';
      card.append(name);
      const storeName = el('p', storeLine(row), 'assist-store');
      storeName.dir = 'auto';
      card.append(storeName);
      const priceRow = el('div','','assist-price-row');
      if (row.price) priceRow.append(ltrValue(money(row.price), 'p', 'catalog-price'));
      else priceRow.append(el('p', t.notAvailable, 'catalog-price'));
      if (row.oldPrice && row.price && row.oldPrice>row.price) priceRow.append(ltrValue(money(row.oldPrice), 'span', 'catalog-old-price'));
      if (row.discount) {
        const chip = el('span', fill(t.discountOff, {n: row.discount}), 'compare-disc');
        chip.dir = 'ltr';
        priceRow.append(chip);
      }
      card.append(priceRow);
      if (priceNeedsWarning(row) && row.price) card.append(staleWarning(row));
      const stamp = priceStamp(row);
      if (stamp && row.price) card.append(stamp);
      const history = el('div','','compare-history');
      history.hidden = true;
      history.append(el('span', t.historyTitle, 'compare-history-label'));
      const historyBody = el('div','','compare-history-body');
      history.append(historyBody);
      card.append(history);
      paintCompareHistory(row, historyBody);
      const store = document.createElement('a');
      store.className = winner ? 'catalog-cta' : 'catalog-cta compare-store-quiet';
      store.href = row.link; store.target='_blank'; store.rel='sponsored nofollow noopener noreferrer';
      store.textContent = t.viewStore;
      card.append(store);
      deck.append(card);
    }
    if (items.length>2 && window.innerWidth < 800) {
      const pager = el('p', '', 'compare-page-indicator');
      pager.dataset.comparePage = '';
      pager.dir = 'ltr';
      pager.setAttribute('aria-live', 'polite');
      stage.append(pager);
    }
    stage.append(deck);
    view.append(stage);
    if (items.length>2 && window.innerWidth < 800) view.append(el('p', t.scrollCompare, 'compare-scroll-hint'));
    const missing = '—';
    const bestSave = Math.max(0, ...items.map(row => euroSavings(row)));
    const priceRows = [
      ...(sameProduct ? [[t.vsLowest, items.map(row => {
        if (!row.price || low===null) return missing;
        if (row.price!==low) return '+'+money(row.price-low);
        return items.filter(item => item.price===low).length > 1 ? t.samePrice : t.lowestNote;
      }), 'diff']] : []),
      [t.saveVsOld, items.map(row => row.oldPrice && row.price && row.oldPrice>row.price ? {amount: money(row.oldPrice-row.price), pct: row.discount || Math.round((1-row.price/row.oldPrice)*100)} : missing), 'save'],
      [t.budgetFit, items.map(row => {
        if (!row.price || !assist.maxPrice) return missing;
        if (row.price<=assist.maxPrice) return {text: t.leftOver, amount: money(assist.maxPrice-row.price)};
        return {text: t.overBudget, amount: money(row.price-assist.maxPrice)};
      }), 'budget']
    ];
    const packs = items.map(row => productPackQuantity(row));
    if (packs.every(count => count > 0)) {
      priceRows.push([t.pricePerUnit, items.map((row, index) => row.price ? money(Math.round((row.price / packs[index]) * 100) / 100) : missing)]);
    }
    const factRows = [
      [t.store, items.map(row => row.store || missing)],
      [t.brand, items.map(row => row.brand || missing)],
      [t.type, items.map(row => productTypeLabel(rowProductType(row), ctx.language))],
      [t.availability, items.map(row => row.inStock===true ? t.inStock : row.inStock===false ? t.outStock : missing)],
      [t.feedStamp, items.map(row => row.feedUpdatedAt ? formatStamp(row.feedUpdatedAt) : missing)],
      [t.size, items.map(row => row.size || missing)]
    ];
    const appendSection = (title, rows) => {
      const section = el('section','','compare-section');
      section.append(el('h3', title, 'compare-section-title'));
      const board = el('div','','compare-board');
      board.style.setProperty('--compare-cols', String(items.length));
      let shown = 0;
      for (const entry of rows) {
        const [label, values, kind] = entry;
        const absent = values.filter(value => value===missing || value===t.availabilityUnknown).length;
        if (absent > values.length / 2) continue;
        const differs = comparisonDiffers(values.map(value => typeof value==='object' && value ? JSON.stringify(value) : value));
        if (compareDiffsOnly && !differs) continue;
        const line = el('div','','compare-line');
        line.style.setProperty('--compare-cols', String(items.length));
        line.dataset.diff = differs ? '1' : '0';
        if (kind) line.dataset.kind = kind;
        const labelNode = el('div', '', 'compare-line-label');
        if (kind==='budget' && assist.maxPrice) {
          labelNode.append(document.createTextNode(t.budgetFit+' '));
          const budgetPrice = document.createElement('bdi');
          budgetPrice.dir = 'ltr';
          budgetPrice.textContent = '('+money(assist.maxPrice)+')';
          labelNode.append(budgetPrice);
        } else labelNode.textContent = label;
        line.append(labelNode);
        values.forEach((value, i) => {
          const cell = el('div', '', 'compare-line-value');
          if (kind==='diff') {
            const pill = el('span', '', items[i].price===low ? 'diff-pill base' : 'diff-pill more');
            if (/\d/.test(value)) { const bdi=document.createElement('bdi'); bdi.dir='ltr'; bdi.textContent=value; pill.append(bdi); }
            else pill.textContent = value;
            cell.append(pill);
          } else if (kind==='save') {
            if (!value || value===missing) cell.textContent = missing;
            else {
              cell.append(ltrValue(value.amount));
              cell.append(document.createTextNode(' '));
              const pct = document.createElement('bdi');
              pct.dir = 'ltr';
              pct.className = 'compare-save-pct';
              pct.textContent = '(-'+value.pct+'%)';
              cell.append(pct);
            }
          } else if (kind==='budget' && items[i].price && assist.maxPrice) {
            const meter = el('div','','budget-meter');
            const bar = el('div','','budget-meter-bar');
            const fillBar = el('div','','budget-meter-fill');
            fillBar.style.width = Math.max(4, Math.min(100, Math.round(items[i].price/assist.maxPrice*100)))+'%';
            bar.append(fillBar);
            const meterText = el('span', '', 'budget-meter-text');
            if (items[i].price<=assist.maxPrice) meterText.append(document.createTextNode(t.insideBudget+' · '));
            if (value && value!==missing) meterText.append(pricedText(fill(value.text, {amount: value.amount}), value.amount));
            else meterText.append(document.createTextNode(missing));
            meter.append(bar, meterText);
            cell.append(meter);
          } else if (typeof value==='string' && /\d/.test(value)) cell.append(/[\u0600-\u06FF]/.test(value) ? mixedText(value) : ltrValue(value));
          else cell.textContent = value;
          if (sameProduct && kind==='save' && bestSave > 0 && euroSavings(items[i]) === bestSave) cell.classList.add('is-save');
          if (sameProduct && kind==='diff' && items[i].price===low) cell.classList.add('is-low');
          line.append(cell);
        });
        board.append(line);
        shown++;
      }
      if (shown) { section.append(board); view.append(section); }
    };
    appendSection(t.priceSaving, priceRows);
    appendSection(t.catalogFacts, factRows);
    diffsInput.addEventListener('change', () => {
      compareDiffsOnly = diffsInput.checked;
      renderCompare();
    });
    if (compareDiffsOnly) view.append(el('p', t.sameHidden, 'assist-note compare-same-note'));
    view.append(el('p', document.querySelector('.catalog-foot')?.textContent || '', 'assist-note'));
    const syncCompareScroll = (source) => {
      const left = source.scrollLeft;
      if (deck !== source) deck.scrollLeft = left;
      for (const line of view.querySelectorAll('.compare-line')) if (line !== source) line.scrollLeft = left;
    };
    const updateComparePage = () => {
      const pager = view.querySelector('[data-compare-page]');
      if (!pager) return;
      const cards = [...deck.querySelectorAll('.compare-hero')];
      const box = deck.getBoundingClientRect();
      const visible = cards.map((card, index) => {
        const rect = card.getBoundingClientRect();
        const shown = Math.min(rect.right, box.right) - Math.max(rect.left, box.left);
        return shown > rect.width * 0.45 ? index : -1;
      }).filter(index => index >= 0);
      const from = (visible[0] ?? 0) + 1;
      const to = (visible[visible.length - 1] ?? 0) + 1;
      pager.textContent = fill(t.comparePage, {from, to, n: cards.length});
    };
    deck.addEventListener('scroll', () => { syncCompareScroll(deck); updateComparePage(); }, {passive:true});
    for (const line of view.querySelectorAll('.compare-line')) line.addEventListener('scroll', () => syncCompareScroll(line), {passive:true});
    updateComparePage();
  }

  function accountTab() {
    const hash = location.hash.replace('#','');
    if (hash.startsWith('mi-cuenta/')) return hash.split('/')[1] || 'resumen';
    return 'resumen';
  }

  function renderAccount() {
    const page = document.querySelector('[data-account-page]');
    const hash = location.hash.replace('#','');
    const open = hash==='mi-cuenta' || hash.startsWith('mi-cuenta/');
    page.hidden = !open;
    document.body.classList.toggle('account-open', open);
    if (!open) return;
    const tab = accountTab();
    page.replaceChildren();
    const head = el('div','','account-page-head');
    const title = el('div','','account-title');
    const account = readAccount(storage);
    title.append(el('p', t.localOnly+' · '+ctx.formatMarket(), 'assist-kicker'), el('h2', account?.name ? account.name : t.account), el('p', t.savedSpace, 'assist-note'));
    head.append(title);
    if (!storageWritable(storage)) head.append(el('p', t.storageFail, 'assist-error'));
    page.append(head);
    const layout = el('div','','account-layout');
    const nav = el('nav','','account-nav');
    const counts = {favoritos: marketRows(readFavorites(storage)).length, vistos: readRecent(storage, ctx.getMarket()).length, comparaciones: readComparisons(storage, ctx.getMarket()).length};
    const compactTabs = window.innerWidth < 700;
    for (const [id, label, shortLabel] of [['resumen', t.overview, t.overview], ['favoritos', t.favorites, t.favorites], ['comparaciones', t.comparisons, t.compareShort], ['vistos', t.recentShort, t.recentShort], ['preferencias', t.prefs, t.prefsShort]]) {
      const a = document.createElement('a');
      a.href = id==='resumen' ? '#mi-cuenta' : '#mi-cuenta/'+id;
      a.textContent = compactTabs ? shortLabel : label;
      if (counts[id]) a.append(el('span', String(counts[id]), 'tab-count'));
      a.setAttribute('aria-label', label);
      if ((id==='resumen' && tab==='resumen') || tab===id) a.setAttribute('aria-current','page');
      nav.append(a);
    }
    const main = el('div','','account-main');
    layout.append(nav, main);
    page.append(layout);
    if (tab==='favoritos') { requestPriceRefresh(marketRows(readFavorites(storage))); renderFavs(main, false); }
    else if (tab==='vistos') renderRecent(main, false);
    else if (tab==='comparaciones') renderSavedCompares(main);
    else if (tab==='preferencias') renderPrefs(main);
    else renderOverview(main);
    const other = ctx.getMarket()==='us' ? 'es' : 'us';
    const otherCount = readFavorites(storage).filter(row => favoriteMarket(row)===other).length
      + readRecent(storage, other).length;
    if (otherCount) {
      const link = document.createElement('a');
      link.href = '#mi-cuenta';
      link.textContent = fill(t.otherMarket, {market: other==='us'?'US · USD':'ES · EUR'});
      link.addEventListener('click', event => {
        event.preventDefault();
        const select = document.querySelector('#catalog-market');
        if (select) { select.value = other; select.dispatchEvent(new Event('change')); }
      });
      page.append(link);
    }
  }

  function suggestionRows() {
    const blocked = new Set(['underwear', 'sleepmasks', 'other', 'clothing', 'bedding']);
    const preferred = ['laptops', 'glasses', 'phones', 'headphones', 'camping', 'bicycles', 'kitchen', 'beauty', 'wine', 'knives'];
    const ranked = currentRows()
      .filter(row => row.image && row.price && !row.stale && !blocked.has(rowProductType(row)) && !/silksilky/i.test(row.store) && !/seda|silk|camis[oó]n|nightgown|underwear|sue[nñ]o|sleep/i.test(row.name))
      .sort((a, b) => {
        const fresh = Number(Boolean(b.feedUpdatedAt)) - Number(Boolean(a.feedUpdatedAt));
        const pref = preferred.indexOf(rowProductType(a)) - preferred.indexOf(rowProductType(b));
        const aPref = preferred.includes(rowProductType(a)) ? 0 : 1;
        const bPref = preferred.includes(rowProductType(b)) ? 0 : 1;
        return aPref - bPref || fresh || (Date.parse(b.feedUpdatedAt||0) - Date.parse(a.feedUpdatedAt||0)) || pref;
      });
    const picked = [];
    const seenType = new Set();
    const seenStore = new Set();
    for (const pass of [true, false]) {
      for (const row of ranked) {
        const type = rowProductType(row);
        if (seenType.has(type)) continue;
        if (pass && seenStore.has(row.store)) continue;
        seenType.add(type);
        seenStore.add(row.store);
        picked.push(row);
        if (picked.length===4) return picked;
      }
    }
    return picked;
  }

  function renderSuggestions(main) {
    const rows = suggestionRows();
    if (!rows.length) return;
    main.append(el('h3', t.suggestTitle));
    const grid = el('div','','suggest-grid');
    for (const row of rows) grid.append(productCard(row));
    main.append(grid);
  }

  function renderOverview(main) {
    const favs = marketRows(readFavorites(storage));
    const recent = readRecent(storage, ctx.getMarket());
    const saved = readComparisons(storage)[ctx.getMarket()].saved;
    const last = readAssistant(storage, ctx.getMarket());
    if (last && last.maxPrice) {
      const card = el('div','','account-continue');
      const icon = el('span','','resume-icon');
      icon.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>';
      const copy = el('div','','account-continue-copy');
      const price = money(last.maxPrice);
      const detail = [last.query, last.productType ? productTypeLabel(last.productType==='sunglasses'||last.productType==='eyeglasses'?'glasses':last.productType, ctx.language) : t.allCatalog, price].filter(Boolean).join(' · ');
      copy.append(el('h3', t.continueAssist), pricedText(fill(t.lastFilter, {detail}), price, 'p'));
      const go = el('button', t.resumeSearch, 'assist-go'); go.type='button';
      go.addEventListener('click', () => { assist={...last}; assistReady=true; location.hash='asistente'; renderAssist(); });
      card.append(icon, copy, go); main.append(card);
    }
    const stats = el('div','','account-stats');
    for (const [label, value, href] of [[t.favorites, favs.length, '#mi-cuenta/favoritos'], [t.comparisons, saved.length, '#mi-cuenta/comparaciones'], [t.recent, recent.length, '#mi-cuenta/vistos']]) {
      const tile = document.createElement('a');
      tile.className = 'account-stat';
      tile.href = href;
      tile.append(el('strong', String(value)), el('span', label));
      stats.append(tile);
    }
    main.append(stats);
    if (!favs.length && !recent.length && !saved.length) {
      const empty = el('div','','account-empty');
      empty.append(el('p', t.savedSpace, 'assist-kicker'), el('h3', t.emptyDash), el('p', t.emptyDashLead));
      const actions = el('div','','account-empty-actions');
      const explore = el('a', t.explore, 'assist-go'); explore.href='#catalog';
      const assistGo = el('a', t.findBudget, 'assist-entry'); assistGo.href='#asistente';
      actions.append(explore, assistGo);
      empty.append(actions);
      main.append(empty);
      return;
    }
    if (favs.length) {
      main.append(sectionHead(t.favorites, '#mi-cuenta/favoritos'));
      renderFavs(main, true);
    }
    if (saved.length) {
      main.append(sectionHead(t.comparisons, '#mi-cuenta/comparaciones'));
      const grid = el('div','','saved-cmp-grid');
      for (const entry of saved.slice(0, 2)) grid.append(compareCard(entry, true));
      main.append(grid);
    }
    if (recent.length) {
      main.append(sectionHead(t.recent, '#mi-cuenta/vistos'));
      renderRecent(main, true);
    }
  }

  function sectionHead(title, href) {
    const row = el('div','','account-section-head');
    const a = document.createElement('a'); a.href=href; a.textContent=t.seeAllItems;
    row.append(el('h3', title), a);
    return row;
  }

  function savedCard(saved, kind) {
    const row = displayRow(saved);
    const card = el('article','','saved-row saved-card');
    const media = el('button','','saved-media');
    media.type = 'button';
    media.setAttribute('aria-label', row.name);
    media.append(productMedia(row));
    media.addEventListener('click', () => ctx.openProductSheet(row));
    if (row.discount) {
      const badge = el('span', fill(t.discountOff, {n: row.discount}), 'assist-badge assist-badge-off');
      badge.dir = 'ltr';
      media.append(badge);
    }
    if (kind==='fav') {
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'saved-remove';
      remove.setAttribute('aria-label', t.remove);
      remove.innerHTML = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path fill="currentColor" d="M9 3h6l1 2h4v2H4V5h4l1-2zm1 6h2v9h-2V9zm4 0h2v9h-2V9zM7 9h2v9H7V9zm-1 12h12a1 1 0 0 0 1-1V8H5v12a1 1 0 0 0 1 1z"/></svg>';
      remove.addEventListener('click', event => {
        event.stopPropagation();
        undoFav = saved;
        removeFavorite(storage, saved.link);
        syncFavorites();
        renderAccount();
        announce(t.removed);
        setTimeout(() => { if (undoFav?.link===saved.link) undoFav=null; }, 6000);
      });
      const tile = el('div','','saved-tile');
      const heart = document.createElement('button');
      heart.type = 'button';
      heart.className = 'assist-fav saved-heart is-saved';
      heart.setAttribute('aria-pressed', 'true');
      heart.setAttribute('aria-label', t.remove);
      heart.innerHTML = '<span><svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" stroke="currentColor" stroke-width="1.9" aria-hidden="true"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21.2l7.8-7.8 1.1-1.1a5.5 5.5 0 0 0 0-7.8z"/></svg></span>';
      heart.addEventListener('click', event => { event.stopPropagation(); remove.click(); });
      tile.append(media, heart);
      card.append(tile);
      card.append(remove);
    } else card.append(media);
    const body = el('div','','saved-row-body');
    const priceRow = el('div','','assist-price-row');
    priceRow.append(row.price ? ltrValue(money(row.price), 'p', 'catalog-price') : el('p', t.notAvailable, 'catalog-price'));
    if (row.oldPrice && row.price && row.oldPrice>row.price) priceRow.append(ltrValue(money(row.oldPrice), 'span', 'catalog-old-price'));
    body.append(priceRow);
    const name = el('button', row.name, 'assist-title'); name.type='button';
    name.addEventListener('click', () => ctx.openProductSheet(row));
    body.append(name);
    const savedStore = el('p', storeLine(row), 'assist-store');
    savedStore.dir = 'auto';
    body.append(savedStore);
    if (priceNeedsWarning(row) && row.price) body.append(staleWarning(row));
    const stamp = priceStamp(row);
    if (stamp && row.price) body.append(stamp);
    const changed = Boolean(row.live && saved.price && row.price && row.price!==saved.price);
    if (changed) {
      const delta = priceDelta(saved.price, row.price);
      if (delta && delta.direction!=='same') {
        const amount = money(delta.amount);
        body.append(pricedText(fill(delta.direction==='down'?t.dropped:t.risen, {amount}), amount, 'p', delta.direction==='down'?'fav-drop':'saved-meta'));
      }
    }
    const actions = el('div','','saved-actions');
    const store = document.createElement('a');
    store.className='catalog-cta'; store.href=row.link; store.target='_blank'; store.rel='sponsored nofollow noopener noreferrer';
    store.textContent=t.viewStore;
    store.addEventListener('click', () => recordRecent(storage, {...row, market: ctx.getMarket()}, ctx.getMarket()));
    const compare = el('button', t.compare, 'catalog-compare'); compare.type='button';
    compare.dataset.compareLink = row.link;
    compare.addEventListener('click', () => addCompare(row));
    actions.append(store, compare);
    body.append(actions);
    card.append(body);
    return card;
  }

  function renderFavs(main, preview) {
    let favs = marketRows(readFavorites(storage));
    if (!preview) {
      const tools = el('div','','account-tools');
      const search = document.createElement('input'); search.type='search'; search.placeholder=t.searchFav;
      const sort = document.createElement('select');
      sort.append(new Option(t.recentSort,'recent'), new Option(t.priceAsc,'price-asc'), new Option(t.priceDesc,'price-desc'));
      tools.append(search, sort); main.append(tools);
      const draw = () => {
        main.querySelector('.saved-list')?.remove();
        let list = favs.filter(row => !search.value || row.name.toLowerCase().includes(search.value.toLowerCase()));
        if (sort.value==='price-asc') list = [...list].sort((a,b)=>(liveRow(a)?.price||a.price||0)-(liveRow(b)?.price||b.price||0));
        if (sort.value==='price-desc') list = [...list].sort((a,b)=>(liveRow(b)?.price||b.price||0)-(liveRow(a)?.price||a.price||0));
        paintFavs(main, list);
      };
      search.addEventListener('input', draw);
      sort.addEventListener('change', draw);
    }
    paintFavs(main, preview ? favs.slice(0, window.innerWidth<700?2:4) : favs);
    if (undoFav) {
      const bar = el('div','','undo-bar');
      bar.append(el('span', t.removed));
      const undo = el('button', t.undo); undo.type='button';
      undo.addEventListener('click', () => { toggleFavoriteState(storage, undoFav); syncFavorites(); undoFav=null; renderAccount(); });
      bar.append(undo); main.append(bar);
    }
  }

  function paintFavs(main, favs) {
    if (!favs.length) {
      const empty = el('div','','account-empty');
      empty.append(el('h3', t.emptyFav), el('p', t.emptyFavLead));
      const go = el('a', t.explore, 'assist-go'); go.href='#catalog';
      empty.append(go); main.append(empty);
      renderSuggestions(main);
      return;
    }
    const grid = el('div','','saved-list');
    for (const row of favs) grid.append(savedCard(row, 'fav'));
    main.append(grid);
  }

  function renderRecent(main, preview) {
    const recent = readRecent(storage, ctx.getMarket());
    if (!preview) {
      const clear = el('button', t.clearHistory); clear.type='button';
      clear.addEventListener('click', () => { if (confirm(t.confirmHistory)) { clearRecent(storage, ctx.getMarket()); renderAccount(); } });
      main.append(clear);
    }
    if (!recent.length) {
      const empty = el('div','','assist-empty');
      empty.append(el('p', t.emptyRecent));
      const go = el('a', t.explore, 'assist-go'); go.href='#catalog';
      empty.append(go); main.append(empty); return;
    }
    if (preview) {
      const rail = el('div','','recent-grid');
      for (const row of recent.slice(0, 4)) rail.append(recentCard(row));
      main.append(rail);
      return;
    }
    const groups = groupRecentByDay(recent);
    for (const [key, label] of [['today', t.today], ['yesterday', t.yesterday], ['earlier', t.earlier]]) {
      if (!groups[key].length) continue;
      main.append(el('h3', label));
      const grid = el('div','','saved-list');
      for (const row of groups[key]) grid.append(savedCard(row, 'recent'));
      main.append(grid);
    }
  }

  function recentCard(saved) {
    const row = displayRow(saved);
    const card = el('article','','recent-card');
    const media = el('button','','recent-thumb');
    media.type = 'button';
    media.setAttribute('aria-label', row.name);
    media.append(productMedia(row));
    media.addEventListener('click', () => ctx.openProductSheet(row));
    const info = el('div','','recent-info');
    info.append(row.price ? ltrValue(money(row.price), 'p', 'recent-price') : el('p', t.notAvailable, 'recent-price'));
    const name = el('button', row.name, 'recent-name'); name.type='button'; name.dir='auto';
    name.addEventListener('click', () => ctx.openProductSheet(row));
    const recentStore = el('p', storeLine(row), 'recent-store');
    recentStore.dir = 'auto';
    info.append(name, recentStore);
    if (priceNeedsWarning(row) && row.price) info.append(staleWarning(row));
    const stamp = priceStamp(row);
    if (stamp && row.price) info.append(stamp);
    card.append(media, info);
    return card;
  }

  function compareCard(entry, compact) {
    const card = el('article','','saved-compare saved-cmp-card');
    if (compact) card.classList.add('is-compact');
    const left = el('div','','saved-cmp-left');
    const thumbs = el('div','','saved-compare-thumbs thumb-stack');
    for (const item of entry.items || []) {
      const thumb = el('span','','saved-compare-thumb st-item');
      thumb.append(productMedia(displayRow(item)));
      thumbs.append(thumb);
    }
    const info = el('div','','saved-cmp-info');
    const prices = (entry.items || []).map(item => liveRow(item)?.price || item.price).filter(price => typeof price==='number');
    const from = prices.length ? fill(t.fromPrice, {price: money(Math.min(...prices))}) : '';
    const title = document.createElement('h3');
    title.dir = ctx.language === 'ar' ? 'rtl' : 'ltr';
    const generated = /^(Comparación de |Comparison of |Comparaison de |مقارنة )/;
    const bareType = ['es','en','fr','ar'].some(lang => Object.values(productTypeCopy[lang] || {}).includes(entry.name));
    if (entry.name && !generated.test(entry.name) && !bareType) {
      const custom = document.createElement('bdi');
      custom.textContent = entry.name;
      title.append(custom);
    } else {
      const items = entry.items || [];
      const label = document.createElement('bdi');
      label.textContent = productTypeLabel(comparisonNameType(items), ctx.language);
      title.append(label);
      const names = [...new Set(items.map(item => String(item.name || '').replace(/\s+/g, ' ').trim()).filter(Boolean))];
      if (names.length) {
        title.append(document.createElement('br'));
        const list = document.createElement('bdi');
        list.className = 'saved-cmp-names';
        list.dir = 'ltr';
        names.slice(0, 2).forEach((name, index) => {
          if (index) list.append(document.createTextNode(', '));
          const part = document.createElement('span');
          part.textContent = name.length > 26 ? name.slice(0, 24).trim() + '…' : name;
          list.append(part);
        });
        if (names.length > 2) {
          const extra = document.createElement('span');
          extra.textContent = ' +' + (names.length - 2);
          list.append(extra);
        }
        title.append(list);
      }
    }
    const note = el('p', '', 'assist-note saved-cmp-meta');
    note.dir = ctx.language === 'ar' ? 'rtl' : 'ltr';
    const stamp = formatStamp(entry.createdAt);
    const bits = [fill(t.modelsN, {n: entry.items.length}), from, stamp].filter(Boolean);
    bits.forEach((bit, index) => {
      if (index) {
        const sep = document.createElement('span');
        sep.className = 'saved-cmp-sep';
        sep.textContent = '·';
        note.append(sep);
      }
      const wrap = document.createElement('bdi');
      wrap.dir = bit===stamp ? 'ltr' : (ctx.language === 'ar' ? 'rtl' : 'ltr');
      if (from && bit===from && prices.length) wrap.append(pricedText(bit, money(Math.min(...prices))));
      else if (bit===stamp) wrap.append(ltrValue(bit));
      else if (/\d/.test(bit)) wrap.append(mixedText(bit));
      else wrap.textContent = bit;
      note.append(wrap);
    });
    info.append(title, note);
    left.append(thumbs, info);
    const open = el('button', t.open, 'text-btn saved-cmp-open'); open.type='button';
    open.addEventListener('click', () => { writeActiveCompare(storage, ctx.getMarket(), entry.items); renderBar(); openCompare(); });
    const rename = el('button', t.rename, 'text-btn'); rename.type='button';
    rename.addEventListener('click', () => { const name=prompt(t.rename, entry.name); if(name){ renameComparison(storage, ctx.getMarket(), entry.id, name); renderAccount(); } });
    const del = el('button', t.remove, 'text-btn'); del.type='button';
    del.addEventListener('click', () => { removeComparison(storage, ctx.getMarket(), entry.id); renderAccount(); });
    const actions = el('div','','saved-cmp-actions');
    actions.append(open);
    if (!compact) actions.append(rename, del);
    card.append(left, actions);
    return card;
  }

  function renderSavedCompares(main) {
    const saved = readComparisons(storage)[ctx.getMarket()].saved;
    if (!saved.length) {
      const empty = el('div','','account-empty');
      empty.append(el('h3', t.emptyCompare), el('p', t.emptyDashLead));
      const go = el('a', t.findCompare, 'assist-go'); go.href='#asistente';
      empty.append(go); main.append(empty);
      renderSuggestions(main);
      return;
    }
    const grid = el('div','','saved-cmp-grid');
    for (const entry of saved) grid.append(compareCard(entry));
    main.append(grid);
  }

  function renderPrefs(main) {
    const prefs = readPrefs(storage);
    const account = readAccount(storage);
    const form = document.createElement('form');
    form.className = 'account-prefs';
    const name = document.createElement('input'); name.name='name'; name.value=account?.name||''; name.required=true;
    const email = document.createElement('input'); email.name='email'; email.type='email'; email.value=account?.email||'';
    const market = document.createElement('select'); market.append(new Option('ES · EUR','es'), new Option('US · USD','us')); market.value=account?.market||ctx.getMarket();
    const language = document.createElement('select');
    for (const code of ['es','en','fr','ar']) language.append(new Option(code.toUpperCase(), code));
    language.value = account?.language || ctx.language;
    form.append(el('label', t.name), name, el('label', t.email), email, el('label', t.market), market, el('label', t.language), language);
    const save = el('button', t.save, 'assist-go'); save.type='submit'; form.append(save);
    form.addEventListener('submit', event => {
      event.preventDefault();
      const saved = writeAccount(storage, {name:name.value, email:email.value, market:market.value, language:language.value});
      if (saved?.language && saved.language!==ctx.language) location.href = saved.language==='es'?'/':'/'+saved.language+'/';
      else renderAccount();
    });
    const recent = document.createElement('label');
    const recentInput = document.createElement('input'); recentInput.type='checkbox'; recentInput.checked=prefs.saveRecent;
    recentInput.addEventListener('change', () => writePrefs(storage, {saveRecent: recentInput.checked}));
    recent.append(recentInput, document.createTextNode(' '+t.saveRecent));
    const note = el('p', t.priceWatchNote, 'assist-note');
    const clear = el('button', t.clearAll, 'danger-btn'); clear.type='button';
    clear.addEventListener('click', () => { if (confirm(t.clearAsk)) { clearLocalData(storage); renderAccount(); } });
    const prefsBox = el('div','','account-prefs');
    prefsBox.append(form, recent, note, clear);
    main.append(prefsBox);
  }

  function openScan() {
    const code = prompt(t.scanHint, '');
    if (!code) return;
    const input = document.querySelector('#catalog-q');
    if (input) { input.value = barcodeDigits(code) || code; input.form?.requestSubmit(); }
  }

  function route() {
    const hash = location.hash.replace('#','');
    const compare = document.querySelector('[data-compare-view]');
    const account = hash==='mi-cuenta' || hash.startsWith('mi-cuenta/');
    if (compare) compare.hidden = hash!=='comparar';
    document.body.classList.toggle('focus-panel', hash==='comparar' || account);
    if (hash==='comparar') {
      renderCompare();
      compare?.scrollIntoView({block:'start'});
    }
    renderAccount();
    if (account) document.querySelector('[data-account-page]')?.scrollIntoView({block:'start'});
    renderBar();
    if (hash==='asistente') scrollShopTarget(document.querySelector('#asistente'));
  }

  ensureShell();
  document.querySelector('[data-open-assist]')?.addEventListener('click', () => { location.hash='asistente'; });
  document.querySelector('[data-open-scan]')?.addEventListener('click', openScan);
  const openAccount = (hash) => {
    if (location.hash.replace('#','') === hash) route();
    else location.hash = hash;
  };
  document.querySelector('[data-open-account]')?.addEventListener('click', event => { event.preventDefault(); openAccount('mi-cuenta'); });
  document.querySelector('[data-open-favorites]')?.addEventListener('click', event => { event.preventDefault(); openAccount('mi-cuenta/favoritos'); });
  document.addEventListener('click', event => {
    const btn = event.target.closest('[data-compare-link]');
    if (!btn || btn.closest('.assist-card') || btn.closest('.saved-row')) return;
    const row = currentRows().find(item => item.link===btn.dataset.compareLink);
    if (row) addCompare(row);
  });
  document.addEventListener('alvenook:catalog', event => {
    catalog = {rows: event.detail.rows || [], partial: event.detail.partial, failed: event.detail.failed, loading: event.detail.loading};
    renderAssist(); renderBar(); syncCompareButtons();
    if (!document.querySelector('[data-account-page]')?.hidden) renderAccount();
    if (location.hash.replace('#','') === 'comparar') renderCompare();
  });
  document.addEventListener('alvenook:notice', event => { if (event.detail?.kind==='fav-limit') announce(t.favLimit); });
  window.addEventListener('hashchange', route);
  window.addEventListener('storage', () => { renderBar(); renderAccount(); });
  renderAssist(); renderBar(); route();
  observeDealReveals();
}

function observeDealReveals() {
  if (typeof document === 'undefined' || typeof IntersectionObserver !== 'function') return;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  document.documentElement.classList.add('reveal-ready');
  const seen = new WeakSet();
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add('is-revealed');
      observer.unobserve(entry.target);
    }
  }, {rootMargin: '0px 0px -8% 0px', threshold: 0.08});
  const reveal = node => {
    node.classList.add('is-revealed');
    observer.unobserve(node);
  };
  const watch = () => {
    for (const node of document.querySelectorAll('.store-pick, .catalog-card, .assist-card, .promo-banner')) {
      if (seen.has(node) || node.classList.contains('is-revealed')) continue;
      seen.add(node);
      const box = node.getBoundingClientRect();
      if (box.bottom > 0 && box.top < window.innerHeight) reveal(node);
      else observer.observe(node);
    }
  };
  watch();
  const root = document.querySelector('main') || document.body;
  new MutationObserver(watch).observe(root, {childList: true, subtree: true});
  window.setTimeout(() => {
    for (const node of document.querySelectorAll('.store-pick, .catalog-card, .assist-card, .promo-banner')) reveal(node);
  }, 1400);
}
