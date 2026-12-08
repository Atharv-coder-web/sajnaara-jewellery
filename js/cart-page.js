/* SAJNAARA JEWELLERY: cart page
   Shows the cart, the order summary and the delivery form. The "Send order
   on WhatsApp" button opens WhatsApp with the whole order already written. */

(function (global) {
  "use strict";

  const S = global.Sajnaara || {};
  function init() {
  const U = S.utils;
  const config = S.config;
  const doc = global.document;
  const itemsEl = doc.getElementById("cartItems");
  const layout = doc.getElementById("cartLayout");
  const emptyEl = doc.getElementById("cartEmpty");
  const form = doc.getElementById("checkoutForm");
  if (!U || !config || !S.cart || !S.whatsapp || !itemsEl || !layout || !emptyEl || !form) { return; }

  const $ = function (id) { return doc.getElementById(id); };
  const REMEMBER_KEY = "sajnaara.checkout.v1";

  const field = function (name) { return form.elements.namedItem(name); };
  const fields = { name: field("name"), phone: field("phone"), address: field("address"), city: field("city"), pincode: field("pincode"), notes: field("notes"), remember: field("remember") };

  /* ---------- Draw the cart ---------- */

  function render() {
    const lines = S.cart.lines();
    const has = lines.length > 0;
    layout.hidden = !has;
    emptyEl.hidden = has;
    updateWarning();
    if (!has) { return; }

    U.keepFocus(itemsEl, function () {
      itemsEl.innerHTML = lines.map(function (l) { return U.cartLineHtml(l); }).join("");
    });

    const n = S.cart.count();
    const subtotal = S.cart.subtotal();
    const savings = S.cart.savings();
    $("cartCountText").textContent = n + " " + U.plural(n, "item", "items") + " in your cart";
    $("summaryCount").textContent = String(n);
    $("summarySubtotal").textContent = U.formatPrice(subtotal);
    $("summaryTotal").textContent = U.formatPrice(subtotal);
    $("summarySavingsRow").hidden = savings <= 0;
    $("summarySavings").textContent = U.formatPrice(savings);
  }

  function updateWarning() {
    $("waWarning").hidden = config.catalogueMode || S.whatsapp.isConfigured();
    form.hidden = !!config.catalogueMode;
    if (config.catalogueMode) {
      const status = $("sendStatus");
      status.textContent = "This is a sample catalogue. Ordering is not enabled yet.";
      status.hidden = false;
    }
  }

  /* ---------- Pieces removed because they sold out ---------- */

  const removed = S.cart.takeRemovedNames();
  if (removed.length) {
    const box = $("cartNotice");
    box.textContent = "These pieces are no longer available and were removed from your cart: " + removed.join(", ") + ".";
    box.hidden = false;
  }

  /* ---------- Remembered delivery details (only if the visitor ticks the box) ---------- */

  const saved = U.storage.getJSON(REMEMBER_KEY, null);
  if (saved && typeof saved === "object") {
    ["name", "phone", "address", "city", "pincode"].forEach(function (key) { if (saved[key]) { fields[key].value = String(saved[key]); } });
    fields.remember.checked = true;
  }
  if (fields.notes && config.checkout.notesMaxLength) { fields.notes.maxLength = config.checkout.notesMaxLength; }

  /* ---------- Checking the form ---------- */

  function values() {
    return {
      name: fields.name.value.trim(),
      phone: fields.phone.value.trim(),
      address: fields.address.value.trim(),
      city: fields.city.value.trim(),
      pincode: fields.pincode.value.trim(),
      notes: fields.notes.value.trim()
    };
  }

  function validate(v) {
    const co = config.checkout;
    let first = null;
    function problem(input, text) { U.setFieldError(input, text); if (!first) { first = input; } }
    U.clearAllErrors(form);
    if (v.name.length < 2) { problem(fields.name, "Please enter your full name."); }
    if ((co.requirePhone || v.phone) && !U.isValidPhone(v.phone)) { problem(fields.phone, "Enter a 10-digit mobile number, for example 98765 43210."); }
    if (co.requireAddress && v.address.length < 8) { problem(fields.address, "Please enter your full delivery address."); }
    if (co.requireAddress && v.city.length < 2) { problem(fields.city, "Please enter your city and state."); }
    if ((co.requirePincode || v.pincode) && !U.isValidPincode(v.pincode)) { problem(fields.pincode, "Enter a 6-digit PIN code."); }
    if (co.notesMaxLength && v.notes.length > co.notesMaxLength) { problem(fields.notes, "Please keep notes under " + co.notesMaxLength + " characters."); }
    return first;
  }

  form.addEventListener("input", function (e) { if (e.target.hasAttribute("aria-invalid")) { U.clearFieldError(e.target); } });

  /* ---------- Send the order ---------- */

  form.addEventListener("submit", async function (e) {
    e.preventDefault();
    if (config.catalogueMode) {
      const status = $("sendStatus");
      status.textContent = "This is a sample catalogue. Orders are not enabled yet.";
      status.hidden = false;
      return;
    }
    const lines = S.cart.lines();
    if (!lines.length) { return; }
    const v = values();
    const bad = validate(v);
    if (bad) { bad.focus(); return; }

    if (!S.whatsapp.isConfigured()) { S.whatsapp.notConfigured(); updateWarning(); return; }

    const status = $("sendStatus");
    const submit = form.querySelector('[type="submit"]');
    submit.disabled = true;
    status.textContent = "Checking product availability…";
    status.hidden = false;
    try {
      const message = await S.whatsapp.prepareOrderMessage(lines, v);
      const url = S.whatsapp.chatUrl(message);
      S.whatsapp.openUrl(url);
      if (fields.remember.checked) {
        U.storage.setJSON(REMEMBER_KEY, { name: v.name, phone: v.phone, address: v.address, city: v.city, pincode: v.pincode });
      } else {
        U.storage.remove(REMEMBER_KEY);
      }
      status.textContent = "WhatsApp should now be open with your order written out. Press Send there to place it. If nothing opened, ";
      const again = doc.createElement("a");
      again.className = "link";
      again.href = url;
      again.target = "_blank";
      again.rel = "noopener noreferrer";
      again.textContent = "tap here to open WhatsApp";
      status.appendChild(again);
      status.appendChild(doc.createTextNode(". Your cart stays saved until you clear it."));
    } catch (error) {
      status.textContent = error.message || "Could not verify product availability. Please try again.";
    } finally {
      submit.disabled = false;
      status.hidden = false;
    }
  });

  /* ---------- Clear cart ---------- */

  $("clearCart").addEventListener("click", function () {
    if (global.confirm("Remove everything from your cart?")) {
      S.cart.clear();
      $("sendStatus").hidden = true;
    }
  });

  doc.addEventListener("sajnaara:cart-changed", render);
  render();

  }

  Promise.resolve(S.productsReady).then(init);

})(window);
