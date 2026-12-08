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

  function renderCategories() {
    const grid = doc.getElementById("categoryGrid");
    if (!grid) { return; }
    const counts = {};
    S.products.forEach(function (p) {
      if (config.catalogueMode || p.isActive === true) {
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
      return p.featured && p.inStock && (config.catalogueMode || p.isActive === true);
    }).sort(newestFirst);
    if (featured.length >= limit) { return featured.slice(0, limit); }
    const others = S.products.filter(function (p) {
      return !p.featured && p.inStock && (config.catalogueMode || p.isActive === true);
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

  renderCategories();
  renderFeatured();

  }

  Promise.resolve(S.productsReady).then(init);

})(window);
