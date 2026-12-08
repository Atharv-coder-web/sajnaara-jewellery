/* KANGNAARA JEWELLERY: product catalogue
   -----------------------------------------------------------------
   This is the file where you add, change and remove products.

   !!  Everything below is SAMPLE data. Replace it with your own.  !!

   HOW TO ADD A PRODUCT
   1. Copy one whole product block, from its opening { to its closing },
      and paste it just below another product.
   2. Give it a new, unique id and change the other details.
   3. Keep the comma after the closing } of every product.
   4. Save the file. The product appears on every page automatically.
      There is no page to create.

   HOW TO REMOVE A PRODUCT
   Delete its whole block. (To hide it temporarily, set inStock: false
   and it will show as "Sold out".)

   HOW TO ADD YOUR OWN PHOTOS
   1. Save your photos inside assets/images/products/
      Best size: portrait 4:5, about 1200 x 1500 px, under 300 KB each.
      Use lowercase names with hyphens, e.g. kundan-jhumka-1.jpg
      (GitHub Pages is case-sensitive: Photo.JPG is not photo.jpg.)
   2. In the product, replace  images: []  with the file paths:
        images: [
          "assets/images/products/kundan-jhumka-1.jpg",
          "assets/images/products/kundan-jhumka-2.jpg"
        ],
   3. The first photo is used on the shop and homepage cards. All photos
      appear in the product page gallery.
   While images is empty, or a photo file is missing, the site draws a
   neutral "Sample image" illustration, so it is always clear that a
   picture is a stand-in and not your real jewellery.

   FIELD GUIDE
   id             Unique code. Letters, numbers, hyphens only. Used in the
                  web address (product.html?id=ear-001). Never change it
                  after customers may have saved or carted the product.
   name           Product name.
   category       Must match a category id in config.js: earrings, bangles,
                  bracelets, rings or hair-accessories.
   price          Selling price in rupees, numbers only, no ₹ or commas.
   originalPrice  Optional. A higher "was" price. When it is more than
                  price, the card shows it crossed out with the saving.
                  Use 0 for no discount.
   description    One or two short sentences, shown on product cards.
   details        Optional longer text for the product page.
   material       Shown on the product page.
   colour         Shown on the product page.
   size           Shown on the product page (length, fit, adjustable...).
   tags           Extra search words, e.g. ["jhumka", "wedding"].
   images         List of photo paths (see above), or [].
   tone           Colour of the sample illustration while there is no
                  photo: "champagne", "gold", "rose", "antique" or "pearl".
   badge          "New", "Bestseller" or "" for none. A card shows one
                  label: Sold out first, then this badge, then "Sale"
                  (automatic when originalPrice is higher than price).
   inStock        true or false.
   isSample       false only after the listing has been explicitly verified
                  as a real product. Missing values remain samples.
   isActive       true to publish the listing; false archives it.
   isOrderable    true to permit cart and order use; requires an active,
                  verified, in-stock product.
   featured       true to appear under "Bestsellers and new arrivals" on
                  the homepage. The homepage shows up to 8.
   dateAdded      "YYYY-MM-DD". Used for the "Newest first" sorting.
   ----------------------------------------------------------------- */

(function (global) {
  "use strict";

  const TONES = ["champagne", "gold", "rose", "antique", "pearl"];

  /* ===============================================================
     YOUR PRODUCTS (sample data; orderability defaults are deny-by-default)
     =============================================================== */
  const items = [

    /* ------------------------- EARRINGS ------------------------- */
    {
      id: "ear-001",
      name: "Kundan Look Jhumka Earrings",
      category: "earrings",
      price: 649,
      originalPrice: 899,
      description: "Classic dome jhumkas with kundan-look stones and a faux pearl fringe.",
      details: "A festive favourite that pairs with sarees, lehengas and suits. Secure push-back closure.",
      material: "Gold-tone alloy, kundan-look stones, faux pearls",
      colour: "Gold and ivory",
      size: "Drop length about 5.5 cm",
      tags: ["jhumka", "kundan", "festive", "wedding"],
      images: [],
      tone: "gold",
      badge: "Bestseller",
      inStock: true,
      featured: true,
      dateAdded: "2026-10-05"
    },
    {
      id: "ear-002",
      name: "Pearl Drop Chandbali Earrings",
      category: "earrings",
      price: 749,
      originalPrice: 0,
      description: "Crescent chandbalis with a cascade of faux pearl drops.",
      details: "Soft and luminous, and easy to style with both traditional and indo-western outfits. Push-back closure.",
      material: "Gold-tone alloy, faux pearls",
      colour: "Gold and pearl",
      size: "Drop length about 7 cm",
      tags: ["chandbali", "pearl", "festive", "wedding"],
      images: [],
      tone: "pearl",
      badge: "New",
      inStock: true,
      featured: true,
      dateAdded: "2026-11-24"
    },
    {
      id: "ear-003",
      name: "Antique Gold Temple Studs",
      category: "earrings",
      price: 399,
      originalPrice: 0,
      description: "Small temple-style studs with an antique gold finish.",
      details: "A neat everyday pair that still feels festive. Lovely with silk sarees and cotton kurtas alike.",
      material: "Antique gold-tone alloy",
      colour: "Antique gold",
      size: "Diameter about 1.8 cm",
      tags: ["stud", "temple", "antique", "everyday"],
      images: [],
      tone: "antique",
      badge: "",
      inStock: true,
      featured: false,
      dateAdded: "2026-09-18"
    },
    {
      id: "ear-004",
      name: "Rose Gold Stone Danglers",
      category: "earrings",
      price: 549,
      originalPrice: 699,
      description: "Slim danglers with sparkling stones in a soft rose-gold tone.",
      details: "A modern pick for parties and evening wear. Push-back closure.",
      material: "Rose gold-tone alloy, glass stones",
      colour: "Rose gold",
      size: "Drop length about 6 cm",
      tags: ["dangler", "party", "rose gold", "stone"],
      images: [],
      tone: "rose",
      badge: "",
      inStock: true,
      featured: false,
      dateAdded: "2026-10-20"
    },

    /* ------------------------- BANGLES -------------------------- */
    {
      id: "ban-001",
      name: "Gold Tone Kada Bangle",
      category: "bangles",
      price: 899,
      originalPrice: 1199,
      description: "A bold, polished kada with a textured pattern.",
      details: "Wear it alone as a statement or stack it with slim bangles. Please mention your size (2.4, 2.6 or 2.8) in the order notes.",
      material: "Gold-tone brass",
      colour: "Gold",
      size: "Sizes 2.4, 2.6 and 2.8",
      tags: ["kada", "statement", "festive"],
      images: [],
      tone: "gold",
      badge: "Bestseller",
      inStock: true,
      featured: true,
      dateAdded: "2026-09-30"
    },
    {
      id: "ban-002",
      name: "Pearl and Kundan Bangle Set",
      category: "bangles",
      price: 1099,
      originalPrice: 0,
      description: "A set of 2 bangles with kundan-look stones and faux pearls.",
      details: "A festive pair for weddings and celebrations. Please mention your size (2.4, 2.6 or 2.8) in the order notes.",
      material: "Gold-tone alloy, kundan-look stones, faux pearls",
      colour: "Gold and ivory",
      size: "Set of 2. Sizes 2.4, 2.6 and 2.8",
      tags: ["set", "kundan", "pearl", "wedding"],
      images: [],
      tone: "pearl",
      badge: "New",
      inStock: true,
      featured: true,
      dateAdded: "2026-11-26"
    },
    {
      id: "ban-003",
      name: "Thin Stackable Bangles",
      category: "bangles",
      price: 499,
      originalPrice: 0,
      description: "A set of 6 slim bangles in a soft champagne-gold finish.",
      details: "Mix and stack them for an everyday look, or add them to heavier festive bangles. Please mention your size (2.4, 2.6 or 2.8) in the order notes.",
      material: "Champagne gold-tone alloy",
      colour: "Champagne gold",
      size: "Set of 6. Sizes 2.4, 2.6 and 2.8",
      tags: ["set", "stack", "slim", "everyday"],
      images: [],
      tone: "champagne",
      badge: "",
      inStock: true,
      featured: false,
      dateAdded: "2026-10-12"
    },
    {
      id: "ban-004",
      name: "Antique Finish Openable Kada",
      category: "bangles",
      price: 799,
      originalPrice: 0,
      description: "An openable kada with an antique gold finish and floral engraving.",
      details: "The hinged design is easy to put on and adjusts to most wrist sizes. (This sample is marked sold out to show how that looks.)",
      material: "Antique gold-tone brass",
      colour: "Antique gold",
      size: "Openable, fits most wrists",
      tags: ["kada", "openable", "antique", "floral"],
      images: [],
      tone: "antique",
      badge: "",
      inStock: false,
      featured: false,
      dateAdded: "2026-09-10"
    },

    /* ------------------------ BRACELETS ------------------------- */
    {
      id: "bra-001",
      name: "Delicate Chain Bracelet",
      category: "bracelets",
      price: 349,
      originalPrice: 0,
      description: "A fine link chain with a tiny charm and an adjustable clasp.",
      details: "Light enough for every day and pretty enough to layer with other bracelets.",
      material: "Champagne gold-tone alloy",
      colour: "Champagne gold",
      size: "Length 16 to 19 cm, adjustable",
      tags: ["chain", "charm", "everyday", "layering"],
      images: [],
      tone: "champagne",
      badge: "",
      inStock: true,
      featured: false,
      dateAdded: "2026-10-02"
    },
    {
      id: "bra-002",
      name: "Pearl Beaded Bracelet",
      category: "bracelets",
      price: 449,
      originalPrice: 0,
      description: "Faux pearls strung with small gold-tone spacers.",
      details: "Pairs well with sarees, suits and western outfits. Stretch fit for easy wear.",
      material: "Faux pearls, gold-tone beads",
      colour: "Ivory and gold",
      size: "Stretch fit, about 17 cm",
      tags: ["pearl", "beaded", "stretch", "classic"],
      images: [],
      tone: "pearl",
      badge: "New",
      inStock: true,
      featured: false,
      dateAdded: "2026-11-20"
    },
    {
      id: "bra-003",
      name: "Kundan Cuff Bracelet",
      category: "bracelets",
      price: 799,
      originalPrice: 999,
      description: "A wide open cuff set with kundan-look stones.",
      details: "A statement piece for festive evenings. The open back adjusts gently to your wrist.",
      material: "Gold-tone alloy, kundan-look stones",
      colour: "Gold",
      size: "Open cuff, adjustable",
      tags: ["cuff", "kundan", "statement", "festive"],
      images: [],
      tone: "gold",
      badge: "Bestseller",
      inStock: true,
      featured: true,
      dateAdded: "2026-09-25"
    },
    {
      id: "bra-004",
      name: "Rose Gold Charm Bracelet",
      category: "bracelets",
      price: 549,
      originalPrice: 0,
      description: "A dainty bracelet with small floral charms in a rose-gold tone.",
      details: "A gentle, modern piece for daytime and dinners. Adjustable clasp.",
      material: "Rose gold-tone alloy",
      colour: "Rose gold",
      size: "Length 16 to 19 cm, adjustable",
      tags: ["charm", "floral", "rose gold", "dainty"],
      images: [],
      tone: "rose",
      badge: "",
      inStock: true,
      featured: false,
      dateAdded: "2026-10-28"
    },

    /* -------------------------- RINGS --------------------------- */
    {
      id: "rin-001",
      name: "Adjustable Floral Cocktail Ring",
      category: "rings",
      price: 299,
      originalPrice: 0,
      description: "A large flower ring with sparkling stones at the centre.",
      details: "The open band adjusts to most fingers, so you do not need to know your ring size.",
      material: "Gold-tone alloy, glass stones",
      colour: "Gold",
      size: "Adjustable",
      tags: ["cocktail", "floral", "statement", "adjustable"],
      images: [],
      tone: "gold",
      badge: "",
      inStock: true,
      featured: false,
      dateAdded: "2026-09-22"
    },
    {
      id: "rin-002",
      name: "Pearl Statement Ring",
      category: "rings",
      price: 349,
      originalPrice: 0,
      description: "A single faux pearl set in a gold-tone floral frame.",
      details: "Elegant with ethnic and western outfits alike. Adjustable band.",
      material: "Gold-tone alloy, faux pearl",
      colour: "Gold and ivory",
      size: "Adjustable",
      tags: ["pearl", "statement", "classic", "adjustable"],
      images: [],
      tone: "pearl",
      badge: "",
      inStock: true,
      featured: false,
      dateAdded: "2026-10-15"
    },
    {
      id: "rin-003",
      name: "Antique Temple Ring",
      category: "rings",
      price: 399,
      originalPrice: 0,
      description: "A temple-style ring with an antique gold finish.",
      details: "A traditional design that suits silk sarees and festive kurtas. Adjustable band.",
      material: "Antique gold-tone alloy",
      colour: "Antique gold",
      size: "Adjustable",
      tags: ["temple", "antique", "traditional", "adjustable"],
      images: [],
      tone: "antique",
      badge: "New",
      inStock: true,
      featured: true,
      dateAdded: "2026-11-18"
    },
    {
      id: "rin-004",
      name: "Slim Stackable Rings",
      category: "rings",
      price: 279,
      originalPrice: 0,
      description: "A set of 3 thin rings that can be worn together or apart.",
      details: "Wear one, wear all three, or share them with a friend. Adjustable bands.",
      material: "Rose gold-tone alloy",
      colour: "Rose gold",
      size: "Set of 3, adjustable",
      tags: ["set", "stack", "slim", "everyday"],
      images: [],
      tone: "rose",
      badge: "",
      inStock: true,
      featured: false,
      dateAdded: "2026-10-08"
    },

    /* --------------------- HAIR ACCESSORIES --------------------- */
    {
      id: "hai-001",
      name: "Floral Gold Hair Clip",
      category: "hair-accessories",
      price: 249,
      originalPrice: 0,
      description: "A flower-shaped clip with a firm spring grip.",
      details: "Easy to place in a bun, braid or half-up style.",
      material: "Gold-tone alloy",
      colour: "Gold",
      size: "Length about 8 cm",
      tags: ["clip", "floral", "bun", "everyday"],
      images: [],
      tone: "gold",
      badge: "",
      inStock: true,
      featured: false,
      dateAdded: "2026-09-15"
    },
    {
      id: "hai-002",
      name: "Pearl Juda Pin Set",
      category: "hair-accessories",
      price: 399,
      originalPrice: 0,
      description: "A set of 4 pins with faux pearl tops for buns and braids.",
      details: "Push them into a bun or braid for a simple festive finish.",
      material: "Gold-tone metal, faux pearls",
      colour: "Gold and ivory",
      size: "Set of 4, each about 7 cm",
      tags: ["pin", "juda", "pearl", "bun", "set"],
      images: [],
      tone: "pearl",
      badge: "New",
      inStock: true,
      featured: true,
      dateAdded: "2026-11-22"
    },
    {
      id: "hai-003",
      name: "Kundan Maang Tikka",
      category: "hair-accessories",
      price: 599,
      originalPrice: 799,
      description: "A kundan-look maang tikka with a pearl drop and an adjustable chain.",
      details: "Completes bridal and festive looks. The chain hook adjusts to sit neatly at your parting.",
      material: "Gold-tone alloy, kundan-look stones, faux pearl",
      colour: "Gold and ivory",
      size: "Adjustable chain",
      tags: ["tikka", "maang tikka", "kundan", "bridal", "wedding"],
      images: [],
      tone: "gold",
      badge: "Bestseller",
      inStock: true,
      featured: true,
      dateAdded: "2026-10-25"
    },
    {
      id: "hai-004",
      name: "Embellished Banana Clip",
      category: "hair-accessories",
      price: 349,
      originalPrice: 0,
      description: "A classic banana clip with a row of sparkling stones.",
      details: "Holds a ponytail or a twisted updo neatly in place.",
      material: "Champagne gold-tone alloy, glass stones",
      colour: "Champagne gold",
      size: "Length about 12 cm",
      tags: ["banana clip", "clip", "ponytail", "party"],
      images: [],
      tone: "champagne",
      badge: "",
      inStock: true,
      featured: false,
      dateAdded: "2026-10-10"
    }
  ];

  /* ===============================================================
     CLEAN-UP AND CHECKS (you do not need to edit anything below)
     Fills in missing details, removes broken entries and prints
     warnings in the browser console (press F12) to help you spot
     mistakes such as a repeated id or an unknown category.
     =============================================================== */

  const cfg = global.Sajnaara && global.Sajnaara.config;
  const categoryIds = cfg ? cfg.categories.map(function (c) { return c.id; }) : [];
  const idPattern = /^[A-Za-z0-9_-]+$/;
  const seen = Object.create(null);
  const products = [];

  function warn(message) {
    if (global.console && typeof global.console.warn === "function") {
      global.console.warn("[Kangnaara products] " + message);
    }
  }

  function text(value) {
    return value === undefined || value === null ? "" : String(value).trim();
  }

  function list(value) {
    return Array.isArray(value)
      ? value.map(text).filter(function (entry) { return entry !== ""; })
      : [];
  }

  if (!cfg) {
    warn("js/config.js did not load before js/products.js, so categories cannot be checked.");
  }

  items.forEach(function (raw, index) {
    const label = "Product #" + (index + 1) + (raw && raw.id ? " (" + raw.id + ")" : "");

    if (!raw || typeof raw !== "object") {
      warn(label + " is not a valid product block and was skipped.");
      return;
    }

    const id = text(raw.id);
    const name = text(raw.name);
    const price = Number(raw.price);

    if (!id || !idPattern.test(id)) {
      warn(label + " has a missing or invalid id (use letters, numbers and hyphens only). Skipped.");
      return;
    }
    if (seen[id]) {
      warn("The id \"" + id + "\" is used more than once. Only the first one is kept.");
      return;
    }
    if (!name) {
      warn(label + " has no name. Skipped.");
      return;
    }
    if (!isFinite(price) || price <= 0) {
      warn(label + " has no valid price. Skipped.");
      return;
    }

    const category = text(raw.category).toLowerCase();
    if (categoryIds.length && categoryIds.indexOf(category) === -1) {
      warn(label + " uses the category \"" + raw.category + "\", which is not listed in config.js. " +
        "It will not appear under any category filter.");
    }

    const originalPrice = Number(raw.originalPrice);
    const tone = text(raw.tone).toLowerCase();
    const date = text(raw.dateAdded);

    seen[id] = true;
    products.push({
      id: id,
      name: name,
      category: category,
      price: price,
      originalPrice: isFinite(originalPrice) && originalPrice > price ? originalPrice : 0,
      description: text(raw.description),
      details: text(raw.details),
      material: text(raw.material),
      colour: text(raw.colour),
      size: text(raw.size),
      tags: list(raw.tags),
      images: list(raw.images),
      tone: TONES.indexOf(tone) === -1 ? "champagne" : tone,
      badge: text(raw.badge),
      inStock: raw.inStock !== false,
      isSample: raw.isSample !== false,
      isActive: raw.isActive === true,
      isOrderable: raw.isOrderable === true,
      featured: raw.featured === true,
      dateAdded: date && !isNaN(Date.parse(date)) ? date : "",
      order: products.length
    });
  });

  products.forEach(function (product) {
    Object.freeze(product.tags);
    Object.freeze(product.images);
    Object.freeze(product);
  });

  global.Sajnaara = global.Sajnaara || {};
  global.Sajnaara.products = Object.freeze(products);
  global.Sajnaara.productTones = Object.freeze(TONES.slice());

})(window);
