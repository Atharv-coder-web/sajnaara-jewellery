/* SAJNAARA JEWELLERY: product detail page
   One page (product.html?id=...) serves every product. */

(function (global) {
  "use strict";

  const S = global.Sajnaara || {};
  function init() {
  const U = S.utils;
  const config = S.config;
  const doc = global.document;
  const root = doc.getElementById("productRoot");
  if (!U || !config || !S.cart || !root) { return; }

  const esc = U.esc;
  const crumbs = doc.getElementById("productCrumbs");
  const id = U.getParam("id");
  const product = id ? U.getProduct(id) : null;

  function setDescription(text) {
    const meta = doc.querySelector('meta[name="description"]');
    if (meta && text) { meta.setAttribute("content", text); }
  }

  /* ---------- Piece not found ---------- */

  if (!U.isProductVisible(product)) {
    const catalogueUnavailable = S.catalogueStatus === "unavailable";
    const catalogueEmpty = S.catalogueStatus === "empty";
    const unavailableTitle = catalogueUnavailable ? "Catalogue unavailable" : catalogueEmpty ? "No products available" : "Piece not found";
    doc.title = unavailableTitle + " | " + config.brand.name;
    if (crumbs) {
      crumbs.innerHTML = '<ol><li><a href="index.html">Home</a></li><li><a href="shop.html">Shop</a></li><li aria-current="page">' +
        esc(unavailableTitle) + '</li></ol>';
    }
    if (catalogueUnavailable || catalogueEmpty) {
      root.innerHTML = '<div class="empty-state"><h1>' +
        (catalogueUnavailable ? "Catalogue unavailable" : "No products available yet") +
        '</h1><p>' + (catalogueUnavailable ? "Please try again later. No products or ordering are available right now." : "Please check back soon.") +
        '</p><a class="btn btn-outline" href="shop.html">Return to shop</a></div>';
    } else {
      root.innerHTML = '<div class="empty-state"><h1 class="sr-only">Piece not found</h1><h2>We could not find that piece</h2>' +
        '<p>It may have been removed, or the link may be incomplete.</p><a class="btn btn-primary" href="shop.html">Browse all jewellery</a></div>';
    }
    return;
  }

  /* ---------- Page details ---------- */

  const category = U.getCategory(product.category);
  const categoryLabel = U.categoryName(product.category) || product.category;
  const fallback = U.placeholderImage(product.category, product.tone);
  const images = product.images.length ? product.images : [fallback];
  const hasPhotos = product.images.length > 0;
  const sample = product.isSample !== false;

  // Sample catalogue pages should stay out of search results. Once a real,
  // orderable catalogue item is published, give it its own canonical URL.
  const robotsMeta = doc.querySelector('meta[name="robots"]');
  if (robotsMeta) {
    robotsMeta.setAttribute("content", sample ? "noindex, follow" : "index, follow");
  }
  if (!sample) {
    let canonical = doc.querySelector('link[rel="canonical"]');
    if (!canonical) {
      canonical = doc.createElement("link");
      canonical.setAttribute("rel", "canonical");
      doc.head.appendChild(canonical);
    }
    canonical.setAttribute("href", "https://kangnaara.in/product.html?id=" + encodeURIComponent(product.id));
  }

  doc.title = product.name + " | " + config.brand.name;
  setDescription(product.description);

  if (crumbs) {
    // Keep the breadcrumb focused on navigation. The product name is already
    // the page H1, so repeating it here creates a misleading extra title line.
    crumbs.innerHTML = '<ol><li><a href="index.html">Home</a></li><li><a href="shop.html">Shop</a></li>' +
      (category ? '<li><a href="' + esc(U.shopUrl({ category: category.id })) + '">' + esc(category.name) + '</a></li>' : '') +
      '</ol>';
  }

  /* ---------- Draw the page ---------- */

  function galleryHtml() {
    const alt = hasPhotos ? product.name : product.name + " (sample image)";
    const thumbs = images.length > 1
      ? '<div class="gallery-thumbs" role="group" aria-label="Product photos">' + images.map(function (src, i) {
          return '<button class="thumb' + (i === 0 ? ' is-active' : '') + '" type="button" data-thumb="' + i + '" aria-label="Show photo ' + (i + 1) + '">' + U.imgHtml(src, "", fallback, { lazy: true }) + '</button>';
        }).join("") + '</div>'
      : '';
    return '<div class="gallery"' + (images.length > 1 ? '' : ' style="grid-template-columns:minmax(0,1fr)"') + '>' +
      '<div class="gallery-main">' + U.imgHtml(images[0], alt, fallback).replace("<img ", '<img id="mainImage" ') + '</div>' + thumbs + '</div>';
  }

  function specsHtml() {
    const rows = [["Material", product.material], ["Colour", product.colour], ["Size", product.size], ["Category", categoryLabel]]
      .filter(function (r) { return r[1]; });
    return rows.length ? '<dl class="spec-list">' + rows.map(function (r) { return '<dt>' + r[0] + '</dt><dd>' + esc(r[1]) + '</dd>'; }).join("") + '</dl>' : '';
  }

  function buyHtml() {
    if (config.catalogueMode) {
      return '<div class="notice notice--warn" style="margin-top:1.25rem">' +
        (sample ? "This is a sample listing and is not available to order." : "Online ordering is not enabled yet.") +
        '</div>';
    }
    if (sample) {
      return '<div class="notice notice--warn" style="margin-top:1.25rem">This is a sample listing and is not available to order.</div>';
    }
    if (!product.inStock) {
      return '<div class="notice" style="margin-top:1.25rem">This piece is sold out right now. Message us to ask when it will be back.</div>' +
        '<button class="btn btn-whatsapp btn-block" type="button" id="askBtn" style="margin-top:.85rem">' + U.icons.whatsapp + 'Ask about this piece</button>';
    }
    if (!U.isProductOrderable(product)) {
      return '<div class="notice" style="margin-top:1.25rem">This piece is not currently available to order.</div>';
    }
    return '<div class="buy-row">' +
        '<div class="qty" role="group" aria-label="Quantity">' +
          '<button class="qty-btn" type="button" id="qtyMinus" aria-label="Decrease quantity">&minus;</button>' +
          '<span class="qty-value" id="qtyValue" aria-live="polite">1</span>' +
          '<button class="qty-btn" type="button" id="qtyPlus" aria-label="Increase quantity">+</button>' +
        '</div>' +
        '<button class="btn btn-primary" type="button" id="addBtn">Add to cart</button>' +
      '</div>' +
      '<button class="btn btn-whatsapp btn-block" type="button" id="orderBtn">' + U.icons.whatsapp + 'Order on WhatsApp</button>' +
      '<p class="notice" id="orderStatus" role="status" hidden></p>' +
      (U.wishlistEnabled()
        ? '<button class="btn btn-outline btn-block" type="button" data-wish-toggle="' + esc(product.id) + '" aria-pressed="false">' + U.icons.heart + '<span class="wish-text">Save for later</span></button>'
        : '') +
      '<p class="product-ask"><button class="link-btn" type="button" id="askBtn">Have a question about this piece? Ask us on WhatsApp</button></p>';
  }

  root.innerHTML = '<div class="product-detail">' + galleryHtml() +
    '<div class="product-info">' +
      '<p class="product-cat">' + (category ? '<a href="' + esc(U.shopUrl({ category: category.id })) + '">' + esc(category.name) + '</a>' : esc(categoryLabel)) + '</p>' +
      '<h1 class="product-title">' + esc(product.name) + '</h1>' +
      (sample ? '<p class="notice notice--warn">' + (config.catalogueMode ? "Sample listing. Price and availability are not final." : "Sample listing. Not available to order.") + '</p>' : U.priceHtml(product, true)) +
      (sample ? '' : '<p class="stock ' + (product.inStock ? 'stock--in">In stock' : 'stock--out">Sold out') + '</p>') +
      (product.description ? '<p class="product-lead">' + esc(product.description) + '</p>' : '') +
      specsHtml() +
      buyHtml() +
      '<details class="accordion"><summary>About this piece</summary><div class="accordion-body"><p>' + esc(product.details || product.description || "") + '</p></div></details>' +
      '<details class="accordion"><summary>Delivery and returns</summary><div class="accordion-body"><p>We confirm the delivery charge and timing with you on WhatsApp before dispatch. Read our <a class="link" href="policies.html#shipping">shipping policy</a> and <a class="link" href="policies.html#returns">returns policy</a>.</p></div></details>' +
      '<details class="accordion"><summary>Jewellery care</summary><div class="accordion-body"><p>Keep it dry, store it in a pouch and put it on last. See our <a class="link" href="policies.html#care">care guide</a> for more.</p></div></details>' +
    '</div></div>';

  /* ---------- Behaviour ---------- */

  const main = doc.getElementById("mainImage");
  Array.prototype.forEach.call(root.querySelectorAll("[data-thumb]"), function (btn) {
    btn.addEventListener("click", function () {
      const i = Number(btn.getAttribute("data-thumb"));
      main.removeAttribute("data-fallback");
      main.src = images[i];
      main.setAttribute("data-fallback", fallback);
      Array.prototype.forEach.call(root.querySelectorAll("[data-thumb]"), function (t) { t.classList.toggle("is-active", t === btn); });
    });
  });

  const ask = doc.getElementById("askBtn");
  if (ask) { ask.addEventListener("click", function () { S.whatsapp.openChat(S.whatsapp.buildProductEnquiry(product)); }); }

  if (U.isProductOrderable(product) && !config.catalogueMode) {
    const minus = doc.getElementById("qtyMinus");
    const plus = doc.getElementById("qtyPlus");
    const value = doc.getElementById("qtyValue");
    const addBtn = doc.getElementById("addBtn");
    const orderBtn = doc.getElementById("orderBtn");
    let qty = 1;

    function limit() { return Math.max(1, S.cart.maxQuantity - S.cart.qtyOf(product.id)); }
    function drawQty() {
      qty = Math.min(qty, limit());
      value.textContent = String(qty);
      minus.disabled = qty <= 1;
      plus.disabled = qty >= limit();
    }

    minus.addEventListener("click", function () { if (qty > 1) { qty -= 1; drawQty(); } });
    plus.addEventListener("click", function () { if (qty < limit()) { qty += 1; drawQty(); } });

    addBtn.addEventListener("click", function () {
      const result = S.cart.add(product.id, qty);
      if (result.ok) {
        qty = 1;
        drawQty();
        addBtn.textContent = "Added to cart";
        setTimeout(function () { addBtn.textContent = "Add to cart"; }, 1400);
      }
    });

    orderBtn.addEventListener("click", async function () {
      orderBtn.disabled = true;
      const status = doc.getElementById("orderStatus");
      status.hidden = true;
      try {
        const message = await S.whatsapp.prepareOrderMessage([{ id: product.id, qty: qty, price: product.price }], {});
        if (!S.whatsapp.openChat(message)) { return; }
        const url = S.whatsapp.chatUrl(message);
        status.textContent = "WhatsApp should now be open with your order written out. Press Send there to place it. If nothing opened, ";
        const retry = doc.createElement("a");
        retry.className = "link";
        retry.id = "orderRetryLink";
        retry.href = url;
        retry.target = "_blank";
        retry.rel = "noopener noreferrer";
        retry.textContent = "tap here to open WhatsApp";
        status.appendChild(retry);
        status.appendChild(doc.createTextNode("."));
        status.hidden = false;
      } catch (error) {
        status.textContent = error.message || "Could not verify product availability. Please try again.";
        status.hidden = false;
      } finally {
        orderBtn.disabled = false;
      }
    });

    doc.addEventListener("sajnaara:cart-changed", drawQty);
    drawQty();
  }

  /* Reflect the saved state on the "Save for later" button */
  if (U.wishlistEnabled()) { doc.dispatchEvent(new CustomEvent("sajnaara:wishlist-changed")); }

  /* ---------- You may also like ---------- */

  const relatedSection = doc.getElementById("relatedSection");
  const relatedGrid = doc.getElementById("relatedGrid");
  if (relatedSection && relatedGrid) {
    const related = S.products.filter(function (p) {
      return p.id !== product.id && U.isProductVisible(p) && (config.catalogueMode || p.inStock);
    }).sort(function (a, b) {
      const sameA = a.category === product.category ? 0 : 1;
      const sameB = b.category === product.category ? 0 : 1;
      return sameA - sameB || (b.dateAdded || "").localeCompare(a.dateAdded || "") || a.order - b.order;
    }).slice(0, 4);
    if (related.length) {
      relatedGrid.innerHTML = related.map(function (p) { return U.productCardHtml(p); }).join("");
      relatedSection.hidden = false;
    }
  }

  }

  Promise.resolve(S.productsReady).then(init);

})(window);
