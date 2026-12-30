/* SAJNAARA JEWELLERY: homepage
   Draws the category tiles and the "Bestsellers and new arrivals" grid. */

(function (global) {
  "use strict";

  const S = global.Sajnaara || {};
  function init() {
  const U = S.utils;
  const config = S.config;
  if (!U || !config || !S.cart) { return; }

  const doc = global.document;
  const esc = U.esc;

  function renderCollectionMosaic() {
    const grid = doc.getElementById("collectionMosaic");
    if (!grid) return;
    const visible = S.products.filter(function (p) {
      return U.isProductVisible(p) && Array.isArray(p.images) && p.images.length;
    });
    const picks = [];
    function add(category) {
      const item = visible.find(function (p) { return p.category === category && !picks.includes(p); });
      if (item) picks.push(item);
    }
    add("necklaces");
    add("earrings");
    add("bangles");
    visible.forEach(function (p) { if (picks.length < 3 && !picks.includes(p)) picks.push(p); });
    const panels = [
      {cls:"collection-panel--large",label:"THE KANGNAARA EDIT",title:"Timeless Elegance",href:"shop.html",fallback:"champagne"},
      {cls:"collection-panel--top",label:"MADE TO BE NOTICED",title:"Statement Earrings",href:"shop.html?category=earrings",fallback:"rose"},
      {cls:"collection-panel--bottom",label:"FINISH YOUR LOOK",title:"Necklace Sets",href:"shop.html?category=necklaces",fallback:"gold"}
    ];
    grid.innerHTML = panels.map(function (panel,index) {
      const product = picks[index];
      const tone = S.productTones[index % S.productTones.length];
      const fallback = U.placeholderImage("featured",tone);
      const src = product && product.images[0] ? product.images[0] : fallback;
      const alt = product ? product.name : panel.title;
      return '<a class="collection-panel '+panel.cls+'" href="'+panel.href+'">'+
        U.imgHtml(src,alt,fallback,{lazy:index!==0})+
        '<span class="collection-panel-copy"><small>'+panel.label+'</small><strong>'+panel.title+'</strong></span></a>';
    }).join("");
  }

  function renderClearanceCorner() {
    const section = doc.getElementById("clearanceCorner");
    const grid = doc.getElementById("clearanceHomeGrid");
    if (!section || !grid) return;
    const now = Date.now();
    const offers = S.products.filter(function (p) {
      return p.clearanceEnabled && p.clearancePrice > 0 && p.clearancePrice < p.price && p.clearanceStartsAt && Date.parse(p.clearanceStartsAt) <= now && p.clearanceEndsAt && Date.parse(p.clearanceEndsAt) > now && U.isProductVisible(p);
    }).slice(0, 4);
    if (!offers.length) { section.hidden = true; return; }
    section.hidden = false;
    grid.innerHTML = offers.map(function (p) {
      const oldPrice = p.price;
      const offer = Object.assign({}, p, {price:p.clearancePrice, originalPrice:oldPrice, badge:"CLEARANCE"});
      return U.productCardHtml(offer).replace("Preview only", "Limited-time offer");
    }).join("");
  }

  function renderCategories() {
    const grid = doc.getElementById("categoryGrid");
    if (!grid) { return; }
    const counts = {};
    S.products.forEach(function (p) {
      if (U.isProductVisible(p)) {
        counts[p.category] = (counts[p.category] || 0) + 1;
      }
    });

    grid.innerHTML = config.categories.map(function (cat, i) {
      const tone = S.productTones[i % S.productTones.length];
      const fallback = U.placeholderImage(cat.id, tone);
      const n = counts[cat.id] || 0;
      return '<a class="category-tile" href="' + esc(U.shopUrl({ category: cat.id })) + '">' +
        '<span class="category-tile-media">' + U.imgHtml(cat.image || fallback, "", fallback, { lazy: true }) + '</span>' +
        '<span class="category-tile-name">' + esc(cat.name) + '</span>' +
        '<span class="category-tile-count">' + n + ' ' + U.plural(n, "piece", "pieces") + '</span>' +
      '</a>';
    }).join("");
  }

  function pickFeatured() {
    const limit = Math.max(1, Number(config.home.featuredCount) || 8);
    function newestFirst(a, b) { return (b.dateAdded || "").localeCompare(a.dateAdded || "") || a.order - b.order; }
    const featured = S.products.filter(function (p) {
      return p.featured && p.inStock && U.isProductVisible(p);
    }).sort(newestFirst);
    if (featured.length >= limit) { return featured.slice(0, limit); }
    const others = S.products.filter(function (p) {
      return !p.featured && p.inStock && U.isProductVisible(p);
    }).sort(newestFirst);
    return featured.concat(others).slice(0, limit);
  }

  function renderFeatured() {
    const grid = doc.getElementById("featuredGrid");
    if (!grid) { return; }
    const list = pickFeatured();
    if (!list.length) {
      const unavailable = S.catalogueStatus === "unavailable";
      const empty = S.catalogueStatus === "empty";
      const title = unavailable ? "Catalogue unavailable" : empty ? "No products available yet" : "New pieces are on the way";
      const message = unavailable ? "Please try again later." : "Please check back soon.";
      grid.innerHTML = '<div class="empty-state" style="grid-column:1/-1"><h2>' + esc(title) + '</h2><p>' + esc(message) + '</p></div>';
      return;
    }
    grid.innerHTML = list.map(function (p) { return U.productCardHtml(p); }).join("");
  }

  renderCollectionMosaic();
  renderClearanceCorner();
  renderCategories();
  renderFeatured();

  }

  Promise.resolve(S.productsReady).then(init);

})(window);
