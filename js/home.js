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

  function renderHeroImage() {
    const arch = doc.querySelector(".hero .arch");
    if (!arch || !Array.isArray(S.products)) return;

    // Use real catalogue photos only. Collect multiple views from each
    // visible product, then move through them inside the existing arch.
    const candidates = S.products.filter(function (p) {
      return U.isProductVisible(p) && Array.isArray(p.images) && p.images.length;
    }).sort(function (a, b) {
      return Number(Boolean(b.featured)) - Number(Boolean(a.featured));
    });
    const slides = [];
    const seen = Object.create(null);
    candidates.forEach(function (product) {
      product.images.forEach(function (src) {
        if (src && !seen[src] && slides.length < 7) {
          seen[src] = true;
          slides.push({ src: src, alt: product.name || "KANGNAARA jewellery" });
        }
      });
    });
    if (!slides.length) return;

    arch.classList.add("arch--has-image", "arch-carousel");
    arch.innerHTML =
      '<img class="arch-carousel-image" src="' + esc(slides[0].src) + '" alt="' + esc(slides[0].alt) + '" width="800" height="1000" decoding="async">' +
      (slides.length > 1 ?
        '<button class="arch-carousel-arrow arch-carousel-prev" type="button" aria-label="Previous image">&#8249;</button>' +
        '<button class="arch-carousel-arrow arch-carousel-next" type="button" aria-label="Next image">&#8250;</button>' +
        '<div class="arch-carousel-dots" role="group" aria-label="Choose jewellery image">' +
        slides.map(function (_, i) {
          return '<button type="button" class="arch-carousel-dot' + (i === 0 ? ' is-active' : '') + '" data-slide="' + i + '" aria-label="Show image ' + (i + 1) + '"' + (i === 0 ? ' aria-current="true"' : '') + '></button>';
        }).join("") + '</div>' : '');

    if (slides.length < 2) return;
    const image = arch.querySelector(".arch-carousel-image");
    const dots = Array.from(arch.querySelectorAll(".arch-carousel-dot"));
    let active = 0;
    let timer = null;
    function show(index) {
      active = (index + slides.length) % slides.length;
      image.classList.add("is-changing");
      global.setTimeout(function () {
        image.src = slides[active].src;
        image.alt = slides[active].alt;
        image.classList.remove("is-changing");
      }, 180);
      dots.forEach(function (dot, i) {
        dot.classList.toggle("is-active", i === active);
        if (i === active) dot.setAttribute("aria-current", "true");
        else dot.removeAttribute("aria-current");
      });
    }
    function stop() { if (timer) global.clearInterval(timer); timer = null; }
    function start() {
      stop();
      if (!global.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        timer = global.setInterval(function () { show(active + 1); }, 4500);
      }
    }
    arch.querySelector(".arch-carousel-prev").addEventListener("click", function () { show(active - 1); start(); });
    arch.querySelector(".arch-carousel-next").addEventListener("click", function () { show(active + 1); start(); });
    dots.forEach(function (dot) {
      dot.addEventListener("click", function () { show(Number(dot.getAttribute("data-slide"))); start(); });
    });
    arch.addEventListener("mouseenter", stop);
    arch.addEventListener("mouseleave", start);
    arch.addEventListener("focusin", stop);
    arch.addEventListener("focusout", start);
    start();
  }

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

  renderHeroImage();
  renderCollectionMosaic();
  renderCategories();
  renderFeatured();

  }

  Promise.resolve(S.productsReady).then(init);

})(window);
