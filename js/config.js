/* SAJNAARA JEWELLERY: site settings
   -----------------------------------------------------------------
   This is the file you edit most often. Every other script reads its
   settings from here, so you never need to hunt through the code.

   Most important: set your WhatsApp number in section 3.
   ----------------------------------------------------------------- */

(function (global) {
  "use strict";

  const config = {

    /* Set true while the catalogue still contains demo products.
       Switch to false only after replacing every sample listing with real stock. */
    catalogueMode: true,

    /* ---------------------------------------------------------------
       1. BRAND
       Logo: save your peacock logo as assets/logo/logo.png (or change
       the path below to logo.svg). Until the file exists, the header
       and footer show a dashed "Your logo" slot.
       --------------------------------------------------------------- */
    brand: {
      name: "KANGNAARA JEWELLERY",
      shortName: "Kangnaara Jewellery",
      tagline: "Indian artificial jewellery",
      description: "Explore traditional Indian-inspired artificial jewellery from Kangnaara Jewellery.",
      logo: {
        src: "",
        alt: "Kangnaara Jewellery logo",
        placeholderText: "Your logo"
      }
    },

    /* ---------------------------------------------------------------
       2. WEBSITE ADDRESS
       Used inside WhatsApp messages so each product line can include a
       link. Leave blank and the site detects its own address, which
       works on GitHub Pages. Fill it in only if you use a custom
       domain, for example "https://www.sajnaarajewellery.com/".
       --------------------------------------------------------------- */
    site: {
      url: ""
    },

    /* ---------------------------------------------------------------
       3. WHATSAPP ORDERING
       number: enter a 10-digit Indian mobile number or a full international
         number, digits only. A 10-digit number is automatically prefixed
         with India's country code (91).
       If the number is missing or invalid, WhatsApp buttons show a reminder
       instead of opening a chat.
       --------------------------------------------------------------- */
    whatsapp: {
      number: "9811130467",
      includeProductLinks: true,
      messages: {
        generalGreeting: "Hello Kangnaara Jewellery, I would like to know more about your jewellery.",
        orderIntro: "Hello Kangnaara Jewellery, I would like to place this order:",
        orderOutro: "Please confirm availability, the delivery charge and payment details. Thank you!",
        productEnquiry: "Hello Kangnaara Jewellery, I am interested in this piece:"
      }
    },

    /* ---------------------------------------------------------------
       4. CONTACT DETAILS (placeholders: replace with your own)
       Shown in the footer and on the contact page.
       --------------------------------------------------------------- */
    contact: {
      phoneDisplay: "+91 XXXXX XXXXX",
      email: "hello@yourdomain.com",
      addressLines: ["Your street or area", "Your city, State, PIN code", "India"],
      hours: "Monday to Saturday, 10:00 am to 7:00 pm"
    },

    /* Social links: leave a link as "" to hide it from the footer. */
    social: {
      instagram: "https://www.instagram.com/",
      facebook: "https://www.facebook.com/",
      youtube: ""
    },

    /* ---------------------------------------------------------------
       5. PRICES
       --------------------------------------------------------------- */
    currency: {
      code: "INR",
      symbol: "₹",
      locale: "en-IN",
      fractionDigits: 0
    },

    /* ---------------------------------------------------------------
       6. ANNOUNCEMENT BAR (thin dark strip above the header)
       Set enabled to false to hide it.
       --------------------------------------------------------------- */
    announcement: {
      enabled: true,
      text: "Order on WhatsApp. We confirm every order with you directly.",
      linkLabel: "Chat with us"
    },

    /* ---------------------------------------------------------------
       7. CATEGORIES
       id is used in web addresses, such as shop.html?category=earrings,
       and must match the "category" value of each product in
       products.js. Keep the ids lowercase with no spaces.
       image: optional photo for the homepage tile. If the file does not
       exist, a neutral sample illustration is drawn instead.
       --------------------------------------------------------------- */
    categories: [
      {
        id: "earrings",
        name: "Earrings",
        description: "Jhumkas, studs, chandbalis and statement drops for every occasion.",
        image: ""
      },
      {
        id: "bangles",
        name: "Bangles",
        description: "Kadas, slim stacks and festive sets in rich gold tones.",
        image: ""
      },
      {
        id: "bracelets",
        name: "Bracelets",
        description: "Delicate chains and cuffs for everyday wear and celebrations.",
        image: ""
      },
      {
        id: "rings",
        name: "Rings",
        description: "Adjustable cocktail rings and fine bands to finish your look.",
        image: ""
      },
      {
        id: "hair-accessories",
        name: "Hair Accessories",
        description: "Clips, pins and statement pieces for festive hairstyles.",
        image: ""
      },
      {
        id: "necklaces",
        name: "Necklaces",
        description: "Elegant necklace designs for everyday wear, celebrations and festive occasions.",
        image: ""
      },
      {
        id: "sets",
        name: "Sets",
        description: "Coordinated jewellery sets to complete your traditional and festive looks.",
        image: ""
      }
    ],

    /* ---------------------------------------------------------------
       8. SHOP PAGE
       --------------------------------------------------------------- */
    shop: {
      defaultSort: "newest",
      sortOptions: [
        { value: "newest", label: "Newest first" },
        { value: "price-asc", label: "Price: low to high" },
        { value: "price-desc", label: "Price: high to low" },
        { value: "name-asc", label: "Name: A to Z" }
      ]
    },

    /* HOMEPAGE: how many products appear under "Bestsellers and new
       arrivals". The page layout shows 8 on desktop and 6 on iPad and
       mobile, so 8 is the best number. */
    home: {
      featuredCount: 8
    },

    /* ---------------------------------------------------------------
       9. CART, SAVED ITEMS AND CHECKOUT
       storageKey: the name under which the browser remembers the cart.
         Change it only if you run more than one shop on the same domain.
       maxQuantity: the most of one product a customer can add.
       openDrawerOnAdd: true opens the cart panel after "Add to cart".
         false shows a small message with a "View cart" link instead.
       --------------------------------------------------------------- */
    cart: {
      storageKey: "sajnaara.cart.v1",
      maxQuantity: 10,
      openDrawerOnAdd: false
    },

    /* Saved items (wishlist). Customers tap the heart on a product and
       view their saved items on the shop page (shop.html?saved=1).
       Set enabled to false to remove the hearts from the site. */
    wishlist: {
      enabled: true,
      storageKey: "sajnaara.wishlist.v1"
    },

    /* Checkout form on the cart page, before WhatsApp opens. */
    checkout: {
      requirePhone: true,
      requireAddress: true,
      requirePincode: true,
      notesMaxLength: 300
    },

    /* ---------------------------------------------------------------
       10. INTERFACE
       --------------------------------------------------------------- */
    ui: {
      toastDurationMs: 3500
    },

    /* Sample images: products with no photo (or a missing photo file)
       get a neutral illustration so it is clear they are samples, not
       your real jewellery. Set showLabel to false to hide the words. */
    placeholders: {
      label: "Sample image",
      showLabel: true
    }
  };

  /* Lock the settings so no other script can change them by accident. */
  function deepFreeze(value) {
    if (value && typeof value === "object" && !Object.isFrozen(value)) {
      Object.freeze(value);
      Object.keys(value).forEach(function (key) { deepFreeze(value[key]); });
    }
    return value;
  }

  global.Sajnaara = global.Sajnaara || {};
  global.Sajnaara.config = deepFreeze(config);

})(window);
