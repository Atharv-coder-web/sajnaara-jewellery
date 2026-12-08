/* SAJNAARA JEWELLERY: shopping cart and saved items (wishlist)
   Both are remembered in the visitor's own browser (localStorage).
   This file also listens for clicks on any button marked with
   data-add-to-cart, data-qty-minus, data-qty-plus, data-remove-from-cart
   or data-wish-toggle, so those buttons work on every page. */

(function (global) {
  "use strict";

  const S = global.Sajnaara || {};
  const U = S.utils;
  const config = S.config;
  if (!U || !config) { return; }

  const doc = global.document;
  const MAX_QTY = Math.max(1, Math.floor(Number(config.cart.maxQuantity)) || 10);
  const CART_KEY = config.cart.storageKey;
  const WISH_KEY = config.wishlist.storageKey;

  function emit(name, detail) {
    try { doc.dispatchEvent(new CustomEvent(name, { detail: detail || {} })); } catch (e) { /* very old browser */ }
  }
  function notice(message, extra) {
    emit("sajnaara:notice", Object.assign({ message: message }, extra || {}));
  }

  /* =========================================================
     CART
     ========================================================= */

  let items = [];          /* [{ id, qty }] */
  let removedNames = [];   /* pieces dropped because they sold out or were deleted */

  function save() { U.storage.setJSON(CART_KEY, { v: 1, items: items }); }

  function load() {
    const data = U.storage.getJSON(CART_KEY, null);
    const raw = data && Array.isArray(data.items) ? data.items : [];
    const merged = Object.create(null);
    const order = [];
    let dirty = false;
    raw.forEach(function (entry) {
      const id = entry ? String(entry.id || "") : "";
      const qty = Math.floor(Number(entry && entry.qty));
      const product = U.getProduct(id);
      if (!product) { dirty = true; return; }
      if (config.catalogueMode || !U.isProductOrderable(product)) {
        removedNames.push(product.name);
        dirty = true;
        return;
      }
      if (!isFinite(qty) || qty < 1) { dirty = true; return; }
      if (!merged[id]) { merged[id] = 0; order.push(id); }
      merged[id] = Math.min(MAX_QTY, merged[id] + qty);
    });
    items = order.map(function (id) { return { id: id, qty: merged[id] }; });
    if (dirty) { save(); }
  }

  function indexOfItem(id) {
    for (let i = 0; i < items.length; i++) { if (items[i].id === id) { return i; } }
    return -1;
  }
  function qtyOf(id) { const i = indexOfItem(String(id)); return i === -1 ? 0 : items[i].qty; }
  function has(id) { return qtyOf(id) > 0; }

  function writeQty(id, qty) {
    const i = indexOfItem(id);
    if (qty < 1) { if (i !== -1) { items.splice(i, 1); } }
    else if (i === -1) { items.push({ id: id, qty: qty }); }
    else { items[i].qty = qty; }
    save();
  }

  function count() { return items.reduce(function (n, it) { return n + it.qty; }, 0); }
  function subtotal() {
    return items.reduce(function (sum, it) { const p = U.getProduct(it.id); return sum + (p ? p.price * it.qty : 0); }, 0);
  }
  function savings() {
    return items.reduce(function (sum, it) {
      const p = U.getProduct(it.id);
      return sum + (p && p.originalPrice > p.price ? (p.originalPrice - p.price) * it.qty : 0);
    }, 0);
  }
  function lines() {
    return items.map(function (it) {
      const p = U.getProduct(it.id);
      return { id: it.id, product: p, qty: it.qty, lineTotal: p.price * it.qty };
    });
  }
  function cartChanged() { emit("sajnaara:cart-changed", { count: count(), subtotal: subtotal() }); }
  function fail(message) { notice(message, { type: "error" }); return { ok: false, message: message }; }

  function add(id, qty) {
    id = String(id || "");
    qty = Math.floor(Number(qty)) || 1;
    if (qty < 1) { qty = 1; }
    if (S.catalogueStatus === "unavailable") {
      return fail("The catalogue is currently unavailable. Please try again later.");
    }
    const product = U.getProduct(id);
    if (!product) { return fail("Sorry, that piece could not be found."); }
    if (config.catalogueMode) { return fail("This is a sample catalogue. Orders are not enabled yet."); }
    if (!U.isProductOrderable(product)) { return fail(product.name + " is not available to order."); }
    const current = qtyOf(id);
    if (current >= MAX_QTY) { return fail("You already have the maximum of " + MAX_QTY + " of " + product.name + " in your cart."); }
    const next = Math.min(MAX_QTY, current + qty);
    writeQty(id, next);
    emit("sajnaara:cart-added", { id: id, product: product, added: next - current, capped: next - current < qty });
    cartChanged();
    return { ok: true, added: next - current };
  }

  function setQty(id, qty) {
    id = String(id || "");
    const product = U.getProduct(id);
    if (!product) { return; }
    qty = Math.floor(Number(qty));
    if (!isFinite(qty)) { return; }
    qty = Math.max(0, Math.min(MAX_QTY, qty));
    if (qty > 0 && (config.catalogueMode || !U.isProductOrderable(product))) {
      fail(config.catalogueMode ? "This is a sample catalogue. Orders are not enabled yet." : product.name + " is not available to order.");
      return;
    }
    if (qty === qtyOf(id)) { return; }
    writeQty(id, qty);
    cartChanged();
  }
  function increase(id) {
    if (qtyOf(id) >= MAX_QTY) {
      notice("The most you can order of one piece is " + MAX_QTY + ". Message us if you need more.", { type: "error" });
      return;
    }
    setQty(id, qtyOf(id) + 1);
  }
  function decrease(id) { const q = qtyOf(id); if (q > 1) { setQty(id, q - 1); } }
  function remove(id) {
    id = String(id || "");
    if (qtyOf(id) === 0) { return; }
    const p = U.getProduct(id);
    writeQty(id, 0);
    cartChanged();
    if (p) { notice("Removed " + p.name + " from your cart."); }
  }
  function clear() { items = []; save(); cartChanged(); }
  function takeRemovedNames() { const out = removedNames; removedNames = []; return out; }

  /* =========================================================
     SAVED ITEMS (WISHLIST)
     ========================================================= */

  let wishIds = [];

  function saveWish() { U.storage.setJSON(WISH_KEY, { v: 1, ids: wishIds }); }
  function loadWish() {
    const data = U.storage.getJSON(WISH_KEY, null);
    const raw = data && Array.isArray(data.ids) ? data.ids : [];
    const seen = Object.create(null);
    wishIds = [];
    raw.forEach(function (id) {
      id = String(id);
      if (U.getProduct(id) && !seen[id]) { seen[id] = true; wishIds.push(id); }
    });
  }
  function wishChanged() { emit("sajnaara:wishlist-changed", { count: wishIds.length }); }
  function wishHas(id) { return !!config.wishlist.enabled && wishIds.indexOf(String(id)) !== -1; }
  function wishToggle(id) {
    if (!config.wishlist.enabled) { return false; }
    id = String(id || "");
    const p = U.getProduct(id);
    if (!p) { return false; }
    const i = wishIds.indexOf(id);
    if (i === -1) {
      wishIds.push(id);
      saveWish();
      notice("Saved " + p.name + ".", { href: U.shopUrl({ saved: 1 }), linkLabel: "View saved" });
      wishChanged();
      return true;
    }
    wishIds.splice(i, 1);
    saveWish();
    notice("Removed " + p.name + " from saved items.");
    wishChanged();
    return false;
  }
  function wishClear() { wishIds = []; saveWish(); wishChanged(); }

  /* Keep every heart button on the page in step with the saved list */
  function syncWishButtons() {
    Array.prototype.forEach.call(doc.querySelectorAll("[data-wish-toggle]"), function (btn) {
      const id = btn.getAttribute("data-wish-toggle");
      const saved = wishHas(id);
      const p = U.getProduct(id);
      const text = btn.querySelector(".wish-text");
      btn.classList.toggle("is-saved", saved);
      btn.setAttribute("aria-pressed", String(saved));
      if (text) { text.textContent = saved ? "Saved" : "Save for later"; }
      else if (p) { btn.setAttribute("aria-label", (saved ? "Remove " : "Save ") + p.name + (saved ? " from" : " to") + " saved items"); }
    });
  }

  /* =========================================================
     CLICK HANDLING (works on every page, including re-drawn content)
     ========================================================= */

  function flash(button) {
    if (button.getAttribute("data-flashing")) { return; }
    const original = button.textContent;
    button.setAttribute("data-flashing", "1");
    button.textContent = "Added";
    setTimeout(function () { button.textContent = original; button.removeAttribute("data-flashing"); }, 1400);
  }

  doc.addEventListener("click", function (e) {
    const target = e.target.closest ? e.target.closest("[data-add-to-cart],[data-qty-minus],[data-qty-plus],[data-remove-from-cart],[data-wish-toggle]") : null;
    if (!target) { return; }
    if (target.hasAttribute("data-add-to-cart")) {
      e.preventDefault();
      if (add(target.getAttribute("data-add-to-cart"), 1).ok) { flash(target); }
    } else if (target.hasAttribute("data-qty-minus")) {
      decrease(target.getAttribute("data-qty-minus"));
    } else if (target.hasAttribute("data-qty-plus")) {
      increase(target.getAttribute("data-qty-plus"));
    } else if (target.hasAttribute("data-remove-from-cart")) {
      remove(target.getAttribute("data-remove-from-cart"));
    } else if (target.hasAttribute("data-wish-toggle")) {
      e.preventDefault();
      wishToggle(target.getAttribute("data-wish-toggle"));
    }
  });

  doc.addEventListener("sajnaara:wishlist-changed", syncWishButtons);

  /* Changes made in another browser tab, or when returning with the Back button */
  global.addEventListener("storage", function (e) {
    if (e.key === CART_KEY) { load(); cartChanged(); }
    if (e.key === WISH_KEY) { loadWish(); wishChanged(); }
  });
  global.addEventListener("pageshow", function (e) {
    if (e.persisted) { load(); loadWish(); cartChanged(); wishChanged(); }
  });

  Promise.resolve(S.productsReady).then(function () {
    load();
    loadWish();
    cartChanged();
    wishChanged();
  });

  S.cart = Object.freeze({
    maxQuantity: MAX_QTY,
    add: add, setQty: setQty, increase: increase, decrease: decrease, remove: remove, clear: clear,
    has: has, qtyOf: qtyOf, lines: lines, count: count, subtotal: subtotal, savings: savings,
    takeRemovedNames: takeRemovedNames
  });
  S.wishlist = Object.freeze({
    enabled: !!config.wishlist.enabled,
    ids: function () { return wishIds.slice(); },
    has: wishHas, toggle: wishToggle, clear: wishClear,
    count: function () { return wishIds.length; }
  });

})(window);
