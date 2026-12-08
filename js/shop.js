/* SAJNAARA JEWELLERY: shop page
   Live search, category chips, price range, in-stock filter, sorting,
   and the saved-items view. The current filters are kept in the web
   address, so a filtered page can be bookmarked or shared. */

(function (global) {
  "use strict";

  const S = global.Sajnaara || {};
  function init() {
  const U = S.utils;
  const config = S.config;
  const doc = global.document;
  const grid = doc.getElementById("productGrid");
  if (!U || !config || !S.cart || !grid) { return; }

  const esc = U.esc;
  const els = {
    search: doc.getElementById("searchInput"),
    sort: doc.getElementById("sortSelect"),
    chips: doc.getElementById("categoryChips"),
    panel: doc.getElementById("filterPanel"),
    toggle: doc.getElementById("filterToggle"),
    min: doc.getElementById("minPrice"),
    max: doc.getElementById("maxPrice"),
    stock: doc.getElementById("inStockOnly"),
    reset: doc.getElementById("resetFilters"),
    count: doc.getElementById("resultsCount"),
    title: doc.getElementById("shopTitle"),
    intro: doc.getElementById("shopIntro"),
    crumb: doc.getElementById("crumbCurrent")
  };
  for (const key in els) { if (!els[key]) { return; } }

  const wishOn = U.wishlistEnabled();
  const samplePreview = config.catalogueMode && !S.catalogueIsRemote;
  const categoryIds = config.categories.map(function (c) { return c.id; });
  const availableSortOptions = config.shop.sortOptions.filter(function (o) {
    return !samplePreview || (o.value !== "price-asc" && o.value !== "price-desc");
  });
  const sortValues = availableSortOptions.map(function (o) { return o.value; });
  const state = { q: "", category: "", sort: config.shop.defaultSort, min: "", max: "", stock: false, saved: false };

  /* ---------- Read and write the web address ---------- */

  function parsePrice(value) {
    if (value === null || value === undefined || String(value).trim() === "") { return ""; }
    const n = Number(value);
    return isFinite(n) && n >= 0 ? n : "";
  }

  function readUrl() {
    const q = U.getParam("q");
    const category = U.getParam("category");
    const sort = U.getParam("sort");
    if (q) { state.q = q.trim(); }
    if (category && categoryIds.indexOf(category) !== -1) { state.category = category; }
    if (sort && sortValues.indexOf(sort) !== -1) { state.sort = sort; }
    if (!samplePreview) {
      state.min = parsePrice(U.getParam("min"));
      state.max = parsePrice(U.getParam("max"));
      state.stock = U.getParam("stock") === "1";
    }
    state.saved = wishOn && U.getParam("saved") === "1";
  }

  function writeUrl() {
    const params = {};
    if (state.q) { params.q = state.q; }
    if (state.category) { params.category = state.category; }
    if (state.sort !== config.shop.defaultSort) { params.sort = state.sort; }
    if (state.min !== "") { params.min = state.min; }
    if (state.max !== "") { params.max = state.max; }
    if (state.stock) { params.stock = 1; }
    if (state.saved) { params.saved = 1; }
    try { global.history.replaceState(null, "", U.buildUrl("shop.html", params)); } catch (e) { /* not allowed when opened from a file */ }
  }

  /* ---------- Build the controls ---------- */

  function buildSort() {
    els.sort.innerHTML = availableSortOptions.map(function (o) {
      return '<option value="' + esc(o.value) + '">' + esc(o.label) + '</option>';
    }).join("");
  }

  function buildChips() {
    const chips = [{ id: "", label: "All" }].concat(config.categories.map(function (c) { return { id: c.id, label: c.name }; }));
    let html = chips.map(function (c) {
      return '<button class="chip" type="button" data-chip="' + esc(c.id) + '" aria-pressed="false">' + esc(c.label) + '</button>';
    }).join("");
    if (wishOn) { html += '<button class="chip" type="button" data-chip-saved aria-pressed="false">Saved <span data-saved-count></span></button>'; }
    els.chips.innerHTML = html;
  }

  function syncChips() {
    Array.prototype.forEach.call(els.chips.querySelectorAll("[data-chip]"), function (b) {
      const on = b.getAttribute("data-chip") === state.category;
      b.classList.toggle("is-active", on);
      b.setAttribute("aria-pressed", String(on));
    });
    const savedChip = els.chips.querySelector("[data-chip-saved]");
    if (savedChip) {
      const n = S.wishlist.count();
      savedChip.classList.toggle("is-active", state.saved);
      savedChip.setAttribute("aria-pressed", String(state.saved));
      savedChip.querySelector("[data-saved-count]").textContent = n ? "(" + n + ")" : "";
    }
  }

  function syncInputs() {
    els.search.value = state.q;
    els.sort.value = state.sort;
    els.min.value = state.min === "" ? "" : state.min;
    els.max.value = state.max === "" ? "" : state.max;
    els.stock.checked = state.stock;
  }

  function syncToggleLabel() {
    const n = (state.min !== "" || state.max !== "" ? 1 : 0) + (state.stock ? 1 : 0);
    const open = els.panel.classList.contains("is-open");
    els.toggle.textContent = open ? "Hide filters" : "Filters" + (n ? " (" + n + ")" : "");
    els.toggle.setAttribute("aria-expanded", String(open));
  }

  function setPricePlaceholders() {
    if (samplePreview) { return; }
    const prices = S.products.map(function (p) { return p.price; });
    if (!prices.length) { return; }
    els.min.placeholder = String(Math.floor(Math.min.apply(null, prices)));
    els.max.placeholder = String(Math.ceil(Math.max.apply(null, prices)));
  }

  /* ---------- Search, filter, sort ---------- */

  const haystacks = Object.create(null);
  function haystack(p) {
    if (!haystacks[p.id]) {
      haystacks[p.id] = U.normalise([p.name, U.categoryName(p.category), p.category, p.description, p.details, p.material, p.colour, p.size, p.tags.join(" ")].join(" "));
    }
    return haystacks[p.id];
  }

  function matchesQuery(p, query) {
    const tokens = U.normalise(query).split(" ").filter(Boolean);
    if (!tokens.length) { return true; }
    const text = haystack(p);
    return tokens.every(function (t) {
      return text.indexOf(t) !== -1 || (t.length > 3 && t.slice(-1) === "s" && text.indexOf(t.slice(0, -1)) !== -1);
    });
  }

  const sorters = {
    "newest": function (a, b) { return (b.dateAdded || "").localeCompare(a.dateAdded || "") || a.order - b.order; },
    "price-asc": function (a, b) { return a.price - b.price || a.order - b.order; },
    "price-desc": function (a, b) { return b.price - a.price || a.order - b.order; },
    "name-asc": function (a, b) { return a.name.localeCompare(b.name); }
  };

  function results() {
    let low = state.min === "" ? 0 : state.min;
    let high = state.max === "" ? Infinity : state.max;
    if (low > high) { const swap = low; low = high; high = swap; }
    return S.products.filter(function (p) {
      if (!U.isProductVisible(p)) { return false; }
      if (state.category && p.category !== state.category) { return false; }
      if (state.saved && !S.wishlist.has(p.id)) { return false; }
      if (state.stock && !p.inStock) { return false; }
      if (p.price < low || p.price > high) { return false; }
      return matchesQuery(p, state.q);
    }).sort(sorters[state.sort] || sorters.newest);
  }

  /* ---------- Draw ---------- */

  function updateHeading() {
    let title = "All jewellery";
    let intro = "Browse every piece in the collection.";
    const category = U.getCategory(state.category);
    if (state.saved) { title = "Saved items"; intro = "Pieces you have saved on this device."; }
    else if (category) { title = category.name; intro = category.description || intro; }
    else if (state.q) { title = "Search results"; intro = 'Pieces that match "' + state.q + '".'; }
    if (samplePreview) { intro = "Sample catalogue preview. These listings are not available to order."; }
    else if (config.catalogueMode) { intro = "Browse the current catalogue. Prices and stock are shown; online ordering is not enabled."; }
    els.title.textContent = title;
    els.intro.textContent = intro;
    els.crumb.textContent = title;
    doc.title = title + " | " + config.brand.name;
  }

  function render() {
    const list = results();
    updateHeading();
    syncChips();
    syncToggleLabel();

    if (!list.length) {
      if (S.catalogueStatus === "unavailable" || S.catalogueStatus === "empty") {
        const unavailable = S.catalogueStatus === "unavailable";
        grid.innerHTML = '<div class="empty-state" style="grid-column:1/-1"><h2>' +
          (unavailable ? "Catalogue unavailable" : "No products available yet") +
          '</h2><p>' + (unavailable ? "Please try again later." : "Please check back soon.") + '</p></div>';
        els.count.textContent = unavailable ? "Catalogue unavailable" : "No products available";
        return;
      }
      const nothingSaved = state.saved && S.wishlist.count() === 0;
      grid.innerHTML = '<div class="empty-state" style="grid-column:1/-1">' +
        '<h2>' + (nothingSaved ? "No saved items yet" : "No pieces match your search") + '</h2>' +
        '<p>' + (nothingSaved ? "Tap the heart on any piece to save it here for later." : "Try a different word, or clear the filters to see everything.") + '</p>' +
        '<button class="btn btn-primary" type="button" data-clear-filters>' + (nothingSaved ? "Browse all jewellery" : "Clear all filters") + '</button>' +
      '</div>';
      els.count.textContent = "No pieces found";
      return;
    }
    grid.innerHTML = list.map(function (p) { return U.productCardHtml(p); }).join("");
    els.count.textContent = "Showing " + list.length + " " + U.plural(list.length, "piece", "pieces");
  }

  function update() { writeUrl(); render(); }

  function clearAll() {
    state.q = ""; state.category = ""; state.sort = config.shop.defaultSort;
    state.min = ""; state.max = ""; state.stock = false; state.saved = false;
    syncInputs();
    update();
  }

  /* ---------- Events ---------- */

  const onSearch = U.debounce(function () { state.q = els.search.value.trim(); update(); }, 180);
  els.search.addEventListener("input", onSearch);
  els.search.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); els.search.blur(); } });

  els.sort.addEventListener("change", function () { state.sort = els.sort.value; update(); });

  const onPrice = U.debounce(function () { state.min = parsePrice(els.min.value); state.max = parsePrice(els.max.value); update(); }, 250);
  els.min.addEventListener("input", onPrice);
  els.max.addEventListener("input", onPrice);

  els.stock.addEventListener("change", function () { state.stock = els.stock.checked; update(); });
  els.reset.addEventListener("click", clearAll);

  els.chips.addEventListener("click", function (e) {
    const chip = e.target.closest("[data-chip]");
    const savedChip = e.target.closest("[data-chip-saved]");
    if (chip) { state.category = chip.getAttribute("data-chip"); update(); }
    else if (savedChip) { state.saved = !state.saved; update(); }
  });

  grid.addEventListener("click", function (e) { if (e.target.closest("[data-clear-filters]")) { clearAll(); } });

  els.toggle.addEventListener("click", function () { els.panel.classList.toggle("is-open"); syncToggleLabel(); });

  /* Un-saving a piece while viewing saved items removes it from the list */
  doc.addEventListener("sajnaara:wishlist-changed", function () { if (state.saved) { render(); } else { syncChips(); } });

  /* ---------- Start ---------- */

  readUrl();
  if (samplePreview) {
    // Price and stock filters are based on sample data until the real catalogue is added.
    els.panel.hidden = true;
    els.toggle.hidden = true;
  }
  buildSort();
  buildChips();
  setPricePlaceholders();
  syncInputs();
  render();

  if (U.getParam("focus") === "search") { els.search.focus(); }

  }

  Promise.resolve(S.productsReady).then(init);

})(window);
