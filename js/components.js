/* SAJNAARA JEWELLERY: shared page parts
   Builds the announcement bar, header, navigation, footer, cart drawer and
   toast messages on every page, so you edit them in one place.
   Edit the wording in js/config.js; edit the layout here. */

(function (global) {
  "use strict";

  const S = global.Sajnaara || {};
  const U = S.utils;
  const config = S.config;
  if (!U || !config || !S.cart) { return; }

  const doc = global.document;
  const esc = U.esc;
  const icons = U.icons;
  const page = U.currentPage();
  const wishOn = U.wishlistEnabled();

  function $(selector, root) { return (root || doc).querySelector(selector); }

  /* ---------- Markup ---------- */

  function brandHtml() {
    const words = String(config.brand.name).split(" ");
    const first = words.shift();
    return '<a class="brand" href="index.html" aria-label="' + esc(config.brand.name) + ' home">' +
      '<span class="brand-logo" data-logo-slot hidden></span>' +
      '<span class="brand-name"><strong>' + esc(first) + '</strong><small>' + esc(words.join(" ")) + '</small></span>' +
    '</a>';
  }

  function navItems() {
    const category = U.getParam("category");
    const saved = U.getParam("saved") === "1";
    const onShop = page === "shop.html";
    const list = [
      { label: "Home", href: "index.html", current: page === "index.html" },
      { label: "Shop all", href: "shop.html", current: onShop && !category && !saved },
      { label: "Clearance Corner", href: "clearance.html", current: page === "clearance.html" }
    ];
    config.categories.forEach(function (c) {
      list.push({ label: c.name, href: U.shopUrl({ category: c.id }), current: onShop && category === c.id && !saved });
    });
    list.push({ label: "About", href: "about.html", current: page === "about.html" });
    list.push({ label: "Contact", href: "contact.html", current: page === "contact.html" });
    return list;
  }

  function announceHtml() {
    const a = config.announcement;
    if (!a || !a.enabled) { return ""; }
    const text = config.catalogueMode
      ? "Explore our catalogue preview. Ordering will open after launch."
      : a.text;
    const label = config.catalogueMode ? "Ask a question" : a.linkLabel;
    return '<div class="announce-bar">' + esc(text) + ' <a href="#" data-wa-link>' + esc(label) + '</a></div>';
  }

  function headerHtml() {
    const navHtml = navItems().map(function (item) {
      return '<li><a href="' + esc(item.href) + '"' + (item.current ? ' aria-current="page"' : '') + '>' + esc(item.label) + '</a></li>';
    }).join("") + (wishOn
      ? '<li class="nav-saved"><a href="' + esc(U.shopUrl({ saved: 1 })) + '"' + (page === "shop.html" && U.getParam("saved") === "1" ? ' aria-current="page"' : '') + '>Saved items</a></li>'
      : '');

    return '<header class="site-header" id="siteHeader">' +
      '<div class="container header-top">' +
        '<div class="header-left">' +
          '<button class="icon-btn nav-toggle" type="button" aria-label="Open menu" aria-expanded="false" aria-controls="mainNav">' + icons.menu + '</button>' +
          '<a class="header-wa" href="#" data-wa-link>' + icons.whatsapp + '<span>Chat on WhatsApp</span></a>' +
        '</div>' +
        brandHtml() +
        '<div class="header-right">' +
          '<a class="icon-btn header-search" href="shop.html?focus=search" aria-label="Search jewellery">' + icons.search + '</a>' +
          (wishOn ? '<a class="icon-btn header-saved" href="' + esc(U.shopUrl({ saved: 1 })) + '" aria-label="Saved items">' + icons.heart + '<span class="cart-count" data-wish-count data-count="0">0</span></a>' : '') +
          '<button class="icon-btn cart-btn" type="button" data-open-cart aria-label="Open cart, 0 items" aria-haspopup="dialog">' + icons.bag + '<span class="cart-count" data-cart-count data-count="0">0</span></button>' +
        '</div>' +
      '</div>' +
      '<div class="nav-tier"><div class="container">' +
        '<nav class="main-nav" id="mainNav" aria-label="Main">' +
          '<button class="icon-btn nav-close" type="button" aria-label="Close menu">' + icons.close + '</button>' +
          '<ul>' + navHtml + '</ul>' +
        '</nav>' +
      '</div></div>' +
      '<div class="nav-overlay" data-nav-overlay></div>' +
    '</header>';
  }

  function telHref(display) {
    const text = String(display || "");
    if (/x/i.test(text)) { return ""; }
    let d = text.replace(/\D/g, "");
    if (d.length === 10) { d = "91" + d; }
    return d.length >= 11 ? "tel:+" + d : "";
  }

  function isPlaceholder(value) {
    const text = String(value === undefined || value === null ? "" : value).trim();
    return !text || /x{3,}|yourdomain|your street|your city|your address|your email|add your|\[[^\]]+\]|monday to saturday, 10:00 am to 7:00 pm/i.test(text);
  }

  function realSocialUrl(value) {
    try {
      const url = new URL(String(value || ""));
      return (url.protocol === "https:" || url.protocol === "http:") &&
        url.hostname.indexOf(".") !== -1 &&
        url.pathname.replace(/\/+/g, "").length > 0;
    } catch (e) { return false; }
  }

  function footerHtml() {
    const c = config.contact || {};
    const social = config.social || {};
    const socialLinks = [["Instagram", social.instagram], ["Facebook", social.facebook], ["YouTube", social.youtube]]
      .filter(function (s) { return realSocialUrl(s[1]); })
      .map(function (s) { return '<a href="' + esc(s[1]) + '" target="_blank" rel="noopener noreferrer">' + s[0] + '</a>'; }).join("");
    const shopLinks = '<li><a href="shop.html">Shop all</a></li>' + config.categories.map(function (cat) {
      return '<li><a href="' + esc(U.shopUrl({ category: cat.id })) + '">' + esc(cat.name) + '</a></li>';
    }).join("");
    const phone = telHref(c.phoneDisplay);
    const email = isPlaceholder(c.email) ? "" : String(c.email);
    const address = Array.isArray(c.addressLines) && c.addressLines.length &&
      c.addressLines.every(function (line) { return !isPlaceholder(line); })
      ? '<p>' + c.addressLines.map(esc).join('<br>') + '</p>' : "";
    const hours = isPlaceholder(c.hours) ? "" : '<p>' + esc(c.hours) + '</p>';

    return '<footer class="site-footer">' +
      '<div class="container footer-main">' +
        '<div class="footer-brand">' + brandHtml() + '<p>' + esc(config.brand.description) + '</p>' +
          (socialLinks ? '<div class="social-links">' + socialLinks + '</div>' : '') + '</div>' +
        '<div class="footer-col"><h3>Shop</h3><ul>' + shopLinks + '</ul></div>' +
        '<div class="footer-col"><h3>Help</h3><ul>' +
          '<li><a href="about.html">Our story</a></li>' +
          '<li><a href="policies.html#shipping">Shipping and returns</a></li>' +
          '<li><a href="policies.html#care">Jewellery care</a></li>' +
          '<li><a href="contact.html">Contact us</a></li>' +
          (wishOn ? '<li><a href="' + esc(U.shopUrl({ saved: 1 })) + '">Saved items</a></li>' : '') +
          '<li><a href="cart.html">Your cart</a></li>' +
        '</ul></div>' +
        '<div class="footer-col"><h3>Contact</h3><address>' +
          '<p><a href="#" data-wa-link>Chat on WhatsApp</a></p>' +
          (phone ? '<p><a href="' + esc(phone) + '">' + esc(c.phoneDisplay) + '</a></p>' : '') +
          (email ? '<p><a href="mailto:' + esc(email) + '">' + esc(email) + '</a></p>' : '') +
          address + hours +
        '</address></div>' +
      '</div>' +
      '<div class="container footer-bottom"><p>&copy; ' + new Date().getFullYear() + ' ' + esc(config.brand.name) + '. All rights reserved.</p><p>' + (config.catalogueMode ? 'Catalogue preview. Ordering is not enabled yet.' : 'Orders are confirmed on WhatsApp.') + '</p></div>' +
    '</footer>';
  }
  function drawerHtml() {
    return '<div class="drawer-overlay" data-drawer-overlay></div>' +
      '<aside class="cart-drawer" id="cartDrawer" role="dialog" aria-modal="true" aria-labelledby="drawerTitle" aria-hidden="true">' +
        '<div class="drawer-head"><h2 id="drawerTitle">Your cart</h2>' +
          '<button class="icon-btn" type="button" data-drawer-close aria-label="Close cart">' + icons.close + '</button></div>' +
        '<div class="drawer-body" id="drawerItems"></div>' +
        '<div class="drawer-foot" id="drawerFoot" hidden>' +
          '<div class="drawer-subtotal"><span>Subtotal</span><strong id="drawerSubtotal">' + U.formatPrice(0) + '</strong></div>' +
          '<a class="btn btn-primary btn-block" href="cart.html">View cart and checkout</a>' +
          '<a class="btn btn-outline btn-block" href="shop.html">Continue shopping</a>' +
        '</div>' +
      '</aside>' +
      '<div class="toast-region" id="toastRegion" aria-live="polite"></div>';
  }

  function mount() {
    const headerMount = doc.getElementById("site-header");
    const footerMount = doc.getElementById("site-footer");
    if (headerMount) { headerMount.innerHTML = announceHtml() + headerHtml(); }
    if (footerMount) { footerMount.innerHTML = footerHtml(); }
    if (!doc.getElementById("cartDrawer")) { doc.body.insertAdjacentHTML("beforeend", drawerHtml()); }
  }

  function updateCatalogueStatus() {
    if (!doc.body.classList.contains("page-cart")) { return; }
    const main = $("#main");
    if (!main) { return; }
    let status = $("#catalogueStatus");
    if (!status) {
      status = doc.createElement("div");
      status.id = "catalogueStatus";
      status.className = "container notice notice--warn";
      status.setAttribute("role", "status");
      status.setAttribute("aria-live", "polite");
      main.insertBefore(status, main.firstChild);
    }
    if (S.catalogueStatus === "unavailable") {
      status.textContent = "The catalogue is currently unavailable. Please try again later. Products and ordering are temporarily unavailable.";
      status.hidden = false;
    } else if (S.catalogueStatus === "empty") {
      status.textContent = "No products are available right now. Please check back soon.";
      status.hidden = false;
    } else {
      status.hidden = true;
    }
  }

  /* ---------- Logo: shows your file if it exists, otherwise the dashed slot ---------- */

  function loadLogo() {
    const logo = config.brand.logo;
    if (!logo || !logo.src) { return; }
    const probe = new Image();
    probe.onload = function () {
      Array.prototype.forEach.call(doc.querySelectorAll("[data-logo-slot]"), function (slot) {
        const img = new Image();
        img.src = logo.src;
        img.alt = logo.alt || "";
        slot.textContent = "";
        slot.appendChild(img);
        slot.hidden = false;
        slot.classList.add("has-logo");
      });
    };
    probe.src = logo.src;
  }

  /* ---------- Config-driven text on static pages ---------- */

  function valueAt(path) {
    return String(path).split(".").reduce(function (o, k) { return o !== undefined && o !== null ? o[k] : undefined; }, config);
  }
  function bindConfig() {
    Array.prototype.forEach.call(doc.querySelectorAll("[data-config]"), function (el) {
      const v = valueAt(el.getAttribute("data-config"));
      if (typeof v === "string" || typeof v === "number") {
        if (isPlaceholder(v)) {
          const group = el.closest(".contact-list > div");
          if (group) { group.hidden = true; }
          else { el.hidden = true; }
        } else { el.textContent = v; }
      }
    });
    Array.prototype.forEach.call(doc.querySelectorAll("[data-config-lines]"), function (el) {
      const v = valueAt(el.getAttribute("data-config-lines"));
      if (Array.isArray(v) && v.length && v.every(function (line) { return !isPlaceholder(line); })) {
        el.innerHTML = v.map(esc).join("<br>");
      } else {
        const group = el.closest(".contact-list > div");
        if (group) { group.hidden = true; } else { el.hidden = true; }
      }
    });
    Array.prototype.forEach.call(doc.querySelectorAll("[data-config-mailto]"), function (a) {
      const v = valueAt(a.getAttribute("data-config-mailto"));
      if (!isPlaceholder(v)) { a.href = "mailto:" + v; a.textContent = v; }
      else { const group = a.closest(".contact-list > div"); if (group) { group.hidden = true; } else { a.hidden = true; } }
    });
    Array.prototype.forEach.call(doc.querySelectorAll("[data-config-tel]"), function (a) {
      const v = valueAt(a.getAttribute("data-config-tel"));
      const href = telHref(v);
      if (href) { a.textContent = v; a.href = href; }
      else { const group = a.closest(".contact-list > div"); if (group) { group.hidden = true; } else { a.hidden = true; } }
    });
    Array.prototype.forEach.call(doc.querySelectorAll("[data-icon]"), function (el) {
      const markup = icons[el.getAttribute("data-icon")];
      if (markup) { el.innerHTML = markup; }
    });
  }

  /* ---------- Page scroll lock (menu and cart panel) ---------- */

  const locks = {};
  function lockScroll(key, on) {
    if (on) { locks[key] = true; } else { delete locks[key]; }
    doc.body.classList.toggle("no-scroll", Object.keys(locks).length > 0);
  }

  /* ---------- Toast messages ---------- */

  function toast(message, opts) {
    const region = $("#toastRegion");
    if (!region || !message) { return; }
    opts = opts || {};
    Array.prototype.forEach.call(region.querySelectorAll(".toast"), function (t) { if (t.getAttribute("data-message") === message) { t.remove(); } });
    while (region.children.length >= 3) { region.firstElementChild.remove(); }
    const el = doc.createElement("div");
    el.className = "toast";
    el.setAttribute("role", opts.type === "error" ? "alert" : "status");
    el.setAttribute("data-message", message);
    const text = doc.createElement("span");
    text.textContent = message;
    el.appendChild(text);
    if (opts.href) {
      const a = doc.createElement("a");
      a.href = opts.href;
      a.textContent = opts.label || "View";
      el.appendChild(a);
    }
    region.appendChild(el);
    setTimeout(function () {
      el.classList.add("is-leaving");
      setTimeout(function () { el.remove(); }, 350);
    }, opts.duration || config.ui.toastDurationMs || 3500);
  }

  /* ---------- Badges (cart and saved counts) ---------- */

  function refreshBadges() {
    const n = S.cart.count();
    Array.prototype.forEach.call(doc.querySelectorAll("[data-cart-count]"), function (el) {
      el.textContent = n > 99 ? "99+" : String(n);
      el.setAttribute("data-count", String(n));
    });
    const cartBtn = $("[data-open-cart]");
    if (cartBtn) { cartBtn.setAttribute("aria-label", "Open cart, " + n + " " + U.plural(n, "item", "items")); }
    if (wishOn) {
      const w = S.wishlist.count();
      Array.prototype.forEach.call(doc.querySelectorAll("[data-wish-count]"), function (el) {
        el.textContent = w > 99 ? "99+" : String(w);
        el.setAttribute("data-count", String(w));
      });
      const saved = $(".header-saved");
      if (saved) { saved.setAttribute("aria-label", "Saved items, " + w); }
    }
  }

  /* ---------- Cart drawer ---------- */

  let drawerReturnFocus = null;

  function renderDrawer() {
    const body = $("#drawerItems");
    const foot = $("#drawerFoot");
    if (!body || !foot) { return; }
    const lines = S.cart.lines();
    if (!lines.length) {
      body.innerHTML = '<div class="empty-state"><h2>Your cart is empty</h2><p>Add a piece you love and it will appear here.</p><a class="btn btn-primary" href="shop.html">Browse jewellery</a></div>';
      foot.hidden = true;
      return;
    }
    body.innerHTML = lines.map(function (l) { return U.cartLineHtml(l); }).join("");
    foot.hidden = false;
    $("#drawerSubtotal").textContent = U.formatPrice(S.cart.subtotal());
  }

  function drawerIsOpen() { const d = $("#cartDrawer"); return !!d && d.classList.contains("is-open"); }

  function openDrawer() {
    const drawer = $("#cartDrawer");
    if (!drawer) { return; }
    renderDrawer();
    drawerReturnFocus = doc.activeElement;
    drawer.classList.add("is-open");
    drawer.setAttribute("aria-hidden", "false");
    $("[data-drawer-overlay]").classList.add("is-open");
    lockScroll("drawer", true);
    const close = $("[data-drawer-close]", drawer);
    if (close) { close.focus(); }
  }

  function closeDrawer() {
    const drawer = $("#cartDrawer");
    if (!drawer || !drawerIsOpen()) { return; }
    drawer.classList.remove("is-open");
    drawer.setAttribute("aria-hidden", "true");
    $("[data-drawer-overlay]").classList.remove("is-open");
    lockScroll("drawer", false);
    if (drawerReturnFocus && drawerReturnFocus.focus) { drawerReturnFocus.focus(); }
  }

  /* ---------- Mobile and tablet navigation ---------- */

  function navIsOpen() { const n = $("#mainNav"); return !!n && n.classList.contains("is-open"); }

  function setNav(open) {
    const nav = $("#mainNav");
    const overlay = $("[data-nav-overlay]");
    const toggle = $(".nav-toggle");
    if (!nav || !overlay || !toggle) { return; }
    const was = nav.classList.contains("is-open");
    nav.classList.toggle("is-open", open);
    overlay.classList.toggle("is-open", open);
    toggle.setAttribute("aria-expanded", String(open));
    toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    lockScroll("nav", open);
    if (open) { const close = $(".nav-close", nav); if (close) { close.focus(); } }
    else if (was) { toggle.focus(); }
  }

  function trapFocus(container, e) {
    const focusable = Array.prototype.filter.call(
      container.querySelectorAll("a[href], button, input, select, textarea, [tabindex]"),
      function (el) {
        return el.tabIndex >= 0 && !el.disabled && !el.hidden &&
          !el.closest("[hidden], [aria-hidden='true']") && el.getClientRects().length > 0;
      }
    );
    if (!focusable.length) { return; }
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    const active = doc.activeElement;
    const focusIsOutside = !container.contains(active);
    if (e.shiftKey && (active === first || focusIsOutside)) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && (active === last || focusIsOutside)) { e.preventDefault(); first.focus(); }
  }

  /* ---------- Events ---------- */

  function bindEvents() {
    doc.addEventListener("click", function (e) {
      const t = e.target;
      if (!t.closest) { return; }
      if (t.closest(".nav-toggle")) { setNav(!navIsOpen()); return; }
      if (t.closest(".nav-close") || t.closest("[data-nav-overlay]")) { setNav(false); return; }
      if (t.closest("#mainNav a")) { setNav(false); return; }
      if (t.closest("[data-open-cart]")) {
        if (page === "cart.html") { global.scrollTo(0, 0); } else { openDrawer(); }
        return;
      }
      if (t.closest("[data-drawer-close]") || t.closest("[data-drawer-overlay]")) { closeDrawer(); return; }
      if (t.closest("#cartDrawer a")) { closeDrawer(); }
    });

    doc.addEventListener("keydown", function (e) {
      if (e.key === "Escape") {
        if (drawerIsOpen()) { closeDrawer(); } else if (navIsOpen()) { setNav(false); }
      } else if (e.key === "Tab") {
        if (drawerIsOpen()) { trapFocus($("#cartDrawer"), e); }
        else if (navIsOpen()) { trapFocus($("#mainNav"), e); }
      }
    });

    if (global.matchMedia) {
      const desktop = global.matchMedia("(min-width: 1024px)");
      const onChange = function () { if (desktop.matches && navIsOpen()) { setNav(false); } };
      if (desktop.addEventListener) { desktop.addEventListener("change", onChange); } else if (desktop.addListener) { desktop.addListener(onChange); }
    }

    const header = $("#siteHeader");
    let ticking = false;
    function onScroll() {
      if (ticking || !header) { return; }
      ticking = true;
      global.requestAnimationFrame(function () {
        header.classList.toggle("is-scrolled", (global.pageYOffset || 0) > 24);
        ticking = false;
      });
    }
    global.addEventListener("scroll", onScroll, { passive: true });
    onScroll();

    doc.addEventListener("sajnaara:notice", function (e) {
      const d = e.detail || {};
      toast(d.message, { href: d.href, label: d.linkLabel, duration: d.duration, type: d.type });
    });

    doc.addEventListener("sajnaara:cart-added", function (e) {
      const d = e.detail || {};
      if (config.cart.openDrawerOnAdd && page !== "cart.html") { openDrawer(); return; }
      toast("Added " + d.product.name + " to your cart." + (d.capped ? " That is the maximum for this piece." : ""), { href: "cart.html", label: "View cart" });
    });

    doc.addEventListener("sajnaara:cart-changed", function () {
      refreshBadges();
      if (drawerIsOpen()) { U.keepFocus($("#cartDrawer"), renderDrawer); } else { renderDrawer(); }
    });
    doc.addEventListener("sajnaara:wishlist-changed", refreshBadges);
  }

  /* ---------- Start ---------- */

  function applyCatalogueRobots() {
    if (!config.catalogueMode) { return; }
    // Keep sample shop and product listings out of search results.
    const pageHasSampleListings = doc.body.classList.contains("page-shop") ||
      doc.body.classList.contains("page-product");
    if (!pageHasSampleListings) { return; }
    let meta = doc.querySelector('meta[name="robots"]');
    if (!meta) {
      meta = doc.createElement("meta");
      meta.name = "robots";
      doc.head.appendChild(meta);
    }
    meta.content = "noindex, nofollow";
  }

  function loadAIShoppingAssistant() {
    if (doc.getElementById("kangnaara-ai-config-loader")) { return; }
    const configScript = doc.createElement("script");
    configScript.id = "kangnaara-ai-config-loader";
    configScript.src = new URL("js/ai-shopping-config.js", doc.baseURI).href;
    configScript.onload = function () {
      const aiConfig = global.KANGNAARA_AI_CONFIG || {};
      if (!aiConfig.endpoint) { return; }
      if (!doc.querySelector('link[data-kangnaara-ai-css]')) {
        const stylesheet = doc.createElement("link");
        stylesheet.rel = "stylesheet";
        stylesheet.href = new URL("css/ai-shopping-assistant.css", doc.baseURI).href;
        stylesheet.setAttribute("data-kangnaara-ai-css", "true");
        doc.head.appendChild(stylesheet);
      }
      if (!doc.getElementById("kangnaara-ai-script")) {
        const assistant = doc.createElement("script");
        assistant.id = "kangnaara-ai-script";
        assistant.src = new URL("js/ai-shopping-assistant.js", doc.baseURI).href;
        doc.body.appendChild(assistant);
      }
    };
    doc.head.appendChild(configScript);
  }

  function init() {
    applyCatalogueRobots();
    mount();
    updateCatalogueStatus();
    Promise.resolve(S.productsReady).then(updateCatalogueStatus);
    loadLogo();
    bindConfig();
    bindEvents();
    refreshBadges();
    renderDrawer();
    if (S.whatsapp) { S.whatsapp.bindLinks(doc); }
    loadAIShoppingAssistant();
  }

  S.ui = Object.freeze({ toast: toast, openDrawer: openDrawer, closeDrawer: closeDrawer, refreshBadges: refreshBadges });

  if (doc.readyState === "loading") { doc.addEventListener("DOMContentLoaded", init); } else { init(); }

})(window);
