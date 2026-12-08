/* KANGNAARA JEWELLERY: shared helpers
   Price formatting, web-address helpers, sample-image drawing, safe browser
   storage, form checks, and the HTML builders for product cards and cart
   lines. Every other script uses this file. You rarely need to edit it. */

(function (global) {
  "use strict";

  const S = (global.Sajnaara = global.Sajnaara || {});
  const config = S.config;
  const doc = global.document;

  if (!config || !S.products) {
    if (global.console) { global.console.error("[Kangnaara] js/config.js and js/products.js must load before js/utils.js."); }
    return;
  }

  /* ---------- Escaping ---------- */

  const ESCAPES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  function esc(value) {
    return String(value === undefined || value === null ? "" : value).replace(/[&<>"']/g, function (c) { return ESCAPES[c]; });
  }

  /* ---------- Prices ---------- */

  const cur = config.currency;
  let numberFormat;
  try {
    numberFormat = new Intl.NumberFormat(cur.locale, { minimumFractionDigits: cur.fractionDigits, maximumFractionDigits: cur.fractionDigits });
  } catch (e) {
    numberFormat = { format: function (n) { return n.toFixed(cur.fractionDigits); } };
  }
  function formatPrice(value) { return cur.symbol + numberFormat.format(Number(value) || 0); }

  /* ---------- Web addresses ---------- */

  function getParam(name) {
    try { return new URLSearchParams(global.location.search).get(name); } catch (e) { return null; }
  }
  function buildUrl(page, params) {
    const parts = [];
    Object.keys(params || {}).forEach(function (key) {
      const v = params[key];
      if (v !== undefined && v !== null && v !== "") { parts.push(encodeURIComponent(key) + "=" + encodeURIComponent(v)); }
    });
    return page + (parts.length ? "?" + parts.join("&") : "");
  }
  function productUrl(id) { return buildUrl("product.html", { id: id }); }
  function shopUrl(params) { return buildUrl("shop.html", params); }

  function siteBaseUrl() {
    const custom = String((config.site && config.site.url) || "").trim();
    if (custom) { return custom.charAt(custom.length - 1) === "/" ? custom : custom + "/"; }
    try { return new URL("./", global.location.href).href; } catch (e) { return ""; }
  }
  function absoluteUrl(path) {
    try { return new URL(path, siteBaseUrl() || global.location.href).href; } catch (e) { return path; }
  }
  function currentPage() {
    let last = (global.location.pathname.split("/").pop() || "index.html").toLowerCase();
    if (last.indexOf(".") === -1) { last += ".html"; }
    return last;
  }

  /* ---------- Catalogue lookups ---------- */

  const categoryIndex = Object.create(null);
  config.categories.forEach(function (c) { categoryIndex[c.id] = c; });

  function getProduct(id) {
    const currentProducts = S.products || [];
    for (let i = 0; i < currentProducts.length; i += 1) {
      if (currentProducts[i].id === id) { return currentProducts[i]; }
    }
    return null;
  }
  function isProductOrderable(product) {
    return !!product &&
      typeof product.id === "string" && product.id.trim() !== "" &&
      typeof product.name === "string" && product.name.trim() !== "" &&
      Number.isFinite(Number(product.price)) && Number(product.price) > 0 &&
      product.isSample === false &&
      product.isActive === true &&
      product.isOrderable === true &&
      product.inStock === true;
  }
  function isProductVisible(product) {
    if (!product) { return false; }
    if (S.catalogueIsRemote) { return product.isActive === true && product.isSample === false; }
    return !!config.catalogueMode || product.isActive === true;
  }
  function getCategory(id) { return categoryIndex[id] || null; }
  function categoryName(id) { const c = getCategory(id); return c ? c.name : ""; }
  function discountPercent(p) { return p.originalPrice > p.price ? Math.round((1 - p.price / p.originalPrice) * 100) : 0; }
  function badgeFor(p) {
    if (!p.inStock) { return { label: "Sold out", cls: "badge--soldout" }; }
    if (p.badge) { return { label: p.badge, cls: "" }; }
    if (p.originalPrice > p.price) { return { label: "Sale", cls: "badge--sale" }; }
    return null;
  }

  /* ---------- Small helpers ---------- */

  function normalise(value) {
    let text = String(value === undefined || value === null ? "" : value).toLowerCase();
    if (text.normalize) { text = text.normalize("NFD").replace(/[\u0300-\u036f]/g, ""); }
    return text.replace(/\s+/g, " ").trim();
  }
  function debounce(fn, wait) {
    let timer;
    return function () {
      const args = arguments;
      const ctx = this;
      clearTimeout(timer);
      timer = setTimeout(function () { fn.apply(ctx, args); }, wait);
    };
  }
  function plural(n, one, many) { return n === 1 ? one : many; }

  /* ---------- Browser storage that never crashes ----------
     Some private-browsing modes block localStorage. If that happens the
     cart still works until the page is closed. */

  const memory = Object.create(null);
  const storage = {
    get: function (key) {
      try {
        const v = global.localStorage.getItem(key);
        if (v !== null) { return v; }
      } catch (e) { /* blocked */ }
      return Object.prototype.hasOwnProperty.call(memory, key) ? memory[key] : null;
    },
    set: function (key, value) {
      memory[key] = String(value);
      try { global.localStorage.setItem(key, String(value)); return true; } catch (e) { return false; }
    },
    remove: function (key) {
      delete memory[key];
      try { global.localStorage.removeItem(key); } catch (e) { /* blocked */ }
    },
    getJSON: function (key, fallback) {
      const raw = storage.get(key);
      if (raw === null) { return fallback; }
      try { return JSON.parse(raw); } catch (e) { return fallback; }
    },
    setJSON: function (key, value) { return storage.set(key, JSON.stringify(value)); }
  };

  /* ---------- Icons (inline SVG, drawn with the current text colour) ---------- */

  function svg(inner) {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' + inner + '</svg>';
  }
  const icons = {
    menu: svg('<path d="M3 7h18M3 12h18M3 17h18"/>'),
    close: svg('<path d="M6 6l12 12M18 6L6 18"/>'),
    search: svg('<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>'),
    bag: svg('<path d="M6 8h12l1 12H5L6 8Z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>'),
    heart: svg('<path d="M12 20s-7-4.6-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.4-7 10-7 10Z"/>'),
    whatsapp: svg('<path d="M20 12a8 8 0 0 1-11.7 7.1L4 20.2l1.2-4.1A8 8 0 1 1 20 12Z"/><path d="M9 9c0 3 2 5 5 5l1-1.5-1.8-1-.8.7a3.4 3.4 0 0 1-1.6-1.6l.7-.8-1-1.8L9 9Z"/>')
  };

  /* ---------- Sample images ----------
     Products without a photo get a neutral illustration labelled
     "Sample image", so a stand-in is never mistaken for real jewellery. */

  const TONE_COLOURS = {
    champagne: { from: "#F6ECD6", to: "#E4D0A4", ink: "#8A6A32" },
    gold: { from: "#F3E2B8", to: "#D2B070", ink: "#6E5224" },
    rose: { from: "#F8E6DD", to: "#E3BFAC", ink: "#8A5646" },
    antique: { from: "#EBDEC2", to: "#BFA16B", ink: "#5F4821" },
    pearl: { from: "#FBF7EC", to: "#E9E0CB", ink: "#7C6C4D" }
  };

  function iconMarkup(categoryId) {
    switch (categoryId) {
      case "earrings":
        return '<circle cx="200" cy="140" r="11"/><path d="M200 151V200"/><path d="M148 252a52 52 0 0 1 104 0Z"/>' +
          '<path d="M164 252v21M182 252v21M200 252v21M218 252v21M236 252v21"/>' +
          '<circle cx="164" cy="280" r="7"/><circle cx="182" cy="280" r="7"/><circle cx="200" cy="280" r="7"/><circle cx="218" cy="280" r="7"/><circle cx="236" cy="280" r="7"/>' +
          '<path d="M200 287V302"/><circle cx="200" cy="311" r="9"/>';
      case "bangles":
        return '<circle cx="170" cy="240" r="82"/><circle cx="170" cy="240" r="68"/><circle cx="238" cy="262" r="82"/><circle cx="238" cy="262" r="68"/>';
      case "bracelets":
        return '<circle cx="200" cy="235" r="88" stroke-dasharray="18 9"/><circle cx="200" cy="235" r="70"/><path d="M200 323V332"/><circle cx="200" cy="345" r="13"/>';
      case "rings":
        return '<circle cx="200" cy="290" r="72"/><circle cx="200" cy="290" r="58"/><path d="M200 138L236 176L200 214L164 176Z"/><path d="M164 176H236M182 176L200 138L218 176L200 214Z"/><path d="M200 214V218"/>';
      case "hair-accessories":
        return '<rect x="104" y="205" width="192" height="46" rx="23"/><circle cx="150" cy="228" r="7"/><circle cx="200" cy="228" r="7"/><circle cx="250" cy="228" r="7"/>' +
          '<path d="M126 251v58M156 251v58M186 251v58M216 251v58M246 251v58M276 251v58"/>';
      default:
        return '<path d="M200 150L260 230L200 330L140 230Z"/><path d="M140 230H260M200 150L180 230L200 330L220 230Z"/>';
    }
  }

  const placeholderCache = Object.create(null);
  function placeholderImage(categoryId, tone) {
    const key = categoryId + "|" + tone;
    if (placeholderCache[key]) { return placeholderCache[key]; }
    const t = TONE_COLOURS[tone] || TONE_COLOURS.champagne;
    const showLabel = !config.placeholders || config.placeholders.showLabel !== false;
    const label = (config.placeholders && config.placeholders.label) || "Sample image";
    const markup =
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 500" width="400" height="500">' +
      '<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="' + t.from + '"/><stop offset="1" stop-color="' + t.to + '"/></linearGradient></defs>' +
      '<rect width="400" height="500" fill="url(#g)"/>' +
      '<rect x="18" y="18" width="364" height="464" fill="none" stroke="' + t.ink + '" stroke-opacity=".28"/>' +
      '<g fill="none" stroke="' + t.ink + '" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">' + iconMarkup(categoryId) + '</g>' +
      (showLabel ? '<text x="200" y="448" text-anchor="middle" font-family="Georgia, serif" font-style="italic" font-size="20" fill="' + t.ink + '" fill-opacity=".85">' + esc(label) + '</text>' : '') +
      '</svg>';
    placeholderCache[key] = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(markup);
    return placeholderCache[key];
  }

  /* If a photo file is missing, swap in the sample illustration.
     (Image errors do not bubble, so this listens in the capture phase.) */
  doc.addEventListener("error", function (e) {
    const el = e.target;
    if (el && el.tagName === "IMG" && el.getAttribute("data-fallback")) {
      const fallback = el.getAttribute("data-fallback");
      el.removeAttribute("data-fallback");
      el.src = fallback;
    }
  }, true);

  function imgHtml(src, alt, fallback, opts) {
    opts = opts || {};
    return '<img src="' + esc(src) + '" alt="' + esc(alt) + '" width="800" height="1000" decoding="async"' +
      (opts.lazy ? ' loading="lazy"' : '') +
      (fallback && fallback !== src ? ' data-fallback="' + esc(fallback) + '"' : '') + '>';
  }

  /* ---------- Forms ---------- */

  function setFieldError(input, message) {
    const field = input.closest(".field") || input.parentElement;
    field.classList.add("is-invalid");
    input.setAttribute("aria-invalid", "true");
    let err = field.querySelector(".field-error");
    if (!err) {
      err = doc.createElement("p");
      err.className = "field-error";
      err.id = (input.id || input.name || "field") + "-error";
      field.appendChild(err);
    }
    err.textContent = message;
    input.setAttribute("aria-describedby", err.id);
  }
  function clearFieldError(input) {
    const field = input.closest(".field") || input.parentElement;
    field.classList.remove("is-invalid");
    input.removeAttribute("aria-invalid");
    input.removeAttribute("aria-describedby");
    const err = field.querySelector(".field-error");
    if (err) { err.remove(); }
  }
  function clearAllErrors(form) {
    Array.prototype.forEach.call(form.querySelectorAll("[aria-invalid]"), clearFieldError);
  }
  function cleanPhone(value) {
    let d = String(value || "").replace(/\D/g, "");
    if (d.length === 12 && d.indexOf("91") === 0) { d = d.slice(2); }
    else if (d.length === 11 && d.charAt(0) === "0") { d = d.slice(1); }
    return d;
  }
  function isValidPhone(value) {
    const raw = String(value || "").trim();
    if (/^\+(?!91)/.test(raw)) {            /* overseas number */
      const digits = raw.replace(/\D/g, "");
      return digits.length >= 8 && digits.length <= 15;
    }
    return /^[6-9]\d{9}$/.test(cleanPhone(raw));
  }
  function isValidPincode(value) { return /^[1-9]\d{5}$/.test(String(value || "").trim()); }

  /* Re-draw part of a page without losing keyboard focus on a quantity button */
  function keepFocus(root, render) {
    const active = doc.activeElement;
    let selector = null;
    if (active && root.contains(active)) {
      ["data-qty-minus", "data-qty-plus", "data-remove-from-cart"].some(function (attr) {
        if (active.hasAttribute(attr)) { selector = "[" + attr + '="' + active.getAttribute(attr) + '"]'; return true; }
        return false;
      });
    }
    render();
    if (selector) {
      const again = root.querySelector(selector);
      if (again && !again.disabled) { again.focus(); }
    }
  }

  /* ---------- HTML builders ---------- */

  function wishlistEnabled() { return !!(config.wishlist && config.wishlist.enabled && S.wishlist); }

  function priceHtml(p, large) {
    let html = '<p class="price' + (large ? ' price--large' : '') + '"><span class="sr-only">Price: </span><span class="price-now">' + formatPrice(p.price) + '</span>';
    if (p.originalPrice > p.price) {
      html += '<s class="price-was"><span class="sr-only">Original price: </span>' + formatPrice(p.originalPrice) + '</s>' +
        '<span class="price-save">Save ' + discountPercent(p) + '%</span>';
    }
    return html + '</p>';
  }

  function wishButtonHtml(p) {
    if (!wishlistEnabled()) { return ""; }
    const saved = S.wishlist.has(p.id);
    return '<button class="wish-btn' + (saved ? ' is-saved' : '') + '" type="button" data-wish-toggle="' + esc(p.id) + '" aria-pressed="' + saved + '" aria-label="' +
      (saved ? 'Remove ' : 'Save ') + esc(p.name) + (saved ? ' from' : ' to') + ' saved items">' + icons.heart + '</button>';
  }

  function productCardHtml(p) {
    const url = productUrl(p.id);
    const fallback = placeholderImage(p.category, p.tone);
    const src = p.images.length ? p.images[0] : fallback;
    const demo = !!config.catalogueMode && !S.catalogueIsRemote;
    const sample = p.isSample !== false;
    const orderable = !config.catalogueMode && isProductOrderable(p);
    const badge = demo || sample
      ? { label: "Sample", cls: "badge--sample" }
      : (p.inStock ? (p.badge ? { label: p.badge, cls: "" } : (!p.isOrderable ? { label: "Unavailable", cls: "" } : badgeFor(p))) : badgeFor(p));
    const addButton = config.catalogueMode
      ? '<span class="sample-status">Preview only</span>'
      : (orderable
        ? '<button class="btn btn-primary btn-small" type="button" data-add-to-cart="' + esc(p.id) + '">Add to cart</button>'
        : '<span class="sample-status">' + (sample ? "Sample listing" : p.inStock ? "Not available to order" : "Sold out") + '</span>');
    return '<article class="product-card' + (!demo && !p.inStock ? ' is-soldout' : '') + '" data-product-id="' + esc(p.id) + '">' +
      '<a class="product-card-media" href="' + esc(url) + '" tabindex="-1" aria-hidden="true">' +
        imgHtml(src, "", fallback, { lazy: true }) +
        (badge ? '<span class="badge' + (badge.cls ? ' ' + badge.cls : '') + '">' + esc(badge.label) + '</span>' : '') +
      '</a>' +
      wishButtonHtml(p) +
      '<div class="product-card-body">' +
        '<p class="product-card-cat">' + esc(categoryName(p.category) || p.category) + '</p>' +
        '<h3 class="product-card-title"><a href="' + esc(url) + '">' + esc(p.name) + '</a></h3>' +
        (p.description ? '<p class="product-card-desc">' + esc(p.description) + '</p>' : '') +
        '<div class="product-card-foot">' + (demo || sample ? '<p class="price"><span class="price-now">' + (demo ? "Preview only" : "Sample listing") + '</span></p>' : priceHtml(p)) + addButton + '</div>' +
      '</div>' +
    '</article>';
  }

  function cartLineHtml(line) {
    const p = line.product;
    const url = productUrl(p.id);
    const fallback = placeholderImage(p.category, p.tone);
    const src = p.images.length ? p.images[0] : fallback;
    const max = Math.max(1, Math.floor(Number(config.cart.maxQuantity)) || 10);
    return '<div class="cart-line" data-line-id="' + esc(p.id) + '">' +
      '<a class="cart-line-media" href="' + esc(url) + '" tabindex="-1" aria-hidden="true">' + imgHtml(src, "", fallback) + '</a>' +
      '<div class="cart-line-info">' +
        '<h3 class="cart-line-title"><a href="' + esc(url) + '">' + esc(p.name) + '</a></h3>' +
        '<p class="cart-line-meta">' + esc(categoryName(p.category) || p.category) + '</p>' +
        '<p class="cart-line-price">' + formatPrice(p.price) + ' each</p>' +
        '<div class="qty" role="group" aria-label="Quantity for ' + esc(p.name) + '">' +
          '<button class="qty-btn" type="button" data-qty-minus="' + esc(p.id) + '" aria-label="Decrease quantity"' + (line.qty <= 1 ? ' disabled' : '') + '>&minus;</button>' +
          '<span class="qty-value">' + line.qty + '</span>' +
          '<button class="qty-btn" type="button" data-qty-plus="' + esc(p.id) + '" aria-label="Increase quantity"' + (line.qty >= max ? ' disabled' : '') + '>+</button>' +
        '</div>' +
      '</div>' +
      '<div class="cart-line-side">' +
        '<p class="cart-line-total">' + formatPrice(line.lineTotal) + '</p>' +
        '<button class="link-btn" type="button" data-remove-from-cart="' + esc(p.id) + '">Remove</button>' +
      '</div>' +
    '</div>';
  }

  S.utils = Object.freeze({
    esc: esc, escapeHtml: esc, formatPrice: formatPrice,
    getParam: getParam, buildUrl: buildUrl, productUrl: productUrl, shopUrl: shopUrl,
    siteBaseUrl: siteBaseUrl, absoluteUrl: absoluteUrl, currentPage: currentPage,
    getProduct: getProduct, isProductOrderable: isProductOrderable, isProductVisible: isProductVisible,
    getCategory: getCategory, categoryName: categoryName,
    discountPercent: discountPercent, badgeFor: badgeFor,
    normalise: normalise, debounce: debounce, plural: plural, storage: storage, icons: icons,
    placeholderImage: placeholderImage, imgHtml: imgHtml,
    setFieldError: setFieldError, clearFieldError: clearFieldError, clearAllErrors: clearAllErrors,
    isValidPhone: isValidPhone, isValidPincode: isValidPincode, keepFocus: keepFocus,
    wishlistEnabled: wishlistEnabled, priceHtml: priceHtml, wishButtonHtml: wishButtonHtml,
    productCardHtml: productCardHtml, cartLineHtml: cartLineHtml
  });

})(window);
