# kangnaara-jewellery
Official online jewellery store for Kangnaara Jewellery
# KANGNAARA JEWELLERY website

A static website (HTML, CSS and JavaScript only). No backend, no paid services.
Customers order by sending a ready-written message to your WhatsApp.

## 1. Publish on GitHub Pages (free)

1. Create a GitHub repository and upload everything in this folder,
   keeping the folders (`css`, `js`, `assets`) exactly as they are.
2. Open the repository, then **Settings, Pages**.
3. Under **Build and deployment**, set **Source** to **Deploy from a branch**.
4. Choose branch **main** and folder **/ (root)**, then **Save**.
5. After a minute or two your site is live at
   `https://YOUR-USERNAME.github.io/YOUR-REPOSITORY/`.

GitHub does not keep empty folders. Upload your first image into each of
`assets/logo`, `assets/images/hero`, `assets/images/categories` and
`assets/images/products`, or add an empty file called `.gitkeep` to each.

To preview on your computer, open `index.html` in a browser. Everything
works that way, except that the address-bar filters on the shop page may
not update. For a closer match to the live site, run
`python3 -m http.server` in this folder and open http://localhost:8000.

## 2. Catalogue launch switch

The site currently runs with `catalogueMode: true` in `js/config.js`. This labels listings as samples and disables adding products to the cart or placing orders. It also asks search engines not to index the demo pages.

Keep this on until every sample entry in `js/products.js` has been replaced with your real product names, descriptions, prices, stock status and photo paths. Then set `catalogueMode: false` in `js/config.js`.
Each product also needs to be explicitly verified as real, active and orderable. Sample, archived, out-of-stock or otherwise invalid products cannot be added to the cart or included in an order message; the preview setting blocks all orders independently.

## 3. Switch on WhatsApp ordering (do this first)

Open `js/config.js`, find `whatsapp`, and confirm that `number` is your current business mobile number:

```js
number: "9876543210",
```

Enter the 10-digit Indian mobile number, digits only. The site adds India's
`91` country code automatically. Full international numbers can include the
country code. Until you do this,
the WhatsApp buttons show a reminder instead of opening a chat.

While you are in `config.js`, also update `contact`, `social`,
`announcement` and, if you use a custom domain, `site.url`.

## 4. Add your logo

Save your peacock logo as `assets/logo/logo.png` (or change the path in
`config.js` under `brand.logo.src`). It replaces the dashed "Your logo"
slot in the header and footer automatically. A transparent PNG or an SVG,
at least 300 px tall, works best.

## 5. Replace the hero photo

Save a portrait photo (about 900 x 1200 px) as
`assets/images/hero/hero.jpg`. It appears inside the arch on the homepage.
Do the same with `assets/images/about.jpg` for the About page.

Optional category photos: `assets/images/categories/earrings.jpg`,
`bangles.jpg`, `bracelets.jpg`, `rings.jpg`, `hair-accessories.jpg`.
(Portrait, 3:4.) Until they exist, the site draws a neutral sample
illustration instead.

## 6. Add and edit products

Use the private product dashboard at `admin.html` after completing the one-time Supabase setup in `docs/product-admin-setup.md`. Add names, prices, descriptions, SKUs and multiple photos in the form; products are stored in the database and loaded by the public catalogue. You no longer need to edit JavaScript for routine product updates.

The old `js/products.js` catalogue remains as a local preview fallback when the backend is not configured. The top of that file explains every
field. In short:

1. Copy one product block, paste it below another, and change the details.
   Give it a new, unique `id`.
2. Add your photos to `assets/images/products/` and list them in the
   product's `images: [ ... ]`. Use lowercase names with hyphens, such as
   `kundan-jhumka-1.jpg`. GitHub Pages is case-sensitive.
3. Save the file. The product appears on every page. There is no page to
   create.

Photo tips: portrait 4:5, about 1200 x 1500 px, under 300 KB each (use a
free tool such as squoosh.app). The first photo is used on cards; all
photos appear in the product gallery.

To hide a product temporarily, set `inStock: false` (it shows "Sold out").
To remove one, delete its block.

## 7. Categories

Edit `categories` in `js/config.js`. Each `id` must match the `category`
used in `products.js`. Adding a category there adds it to the homepage,
the shop filters, the menu and the footer.

## 8. Saved items (wishlist)

Customers tap the heart on a piece to save it, then open **Saved items**
(heart icon in the header) to see them. It is stored in their own browser.
Set `wishlist.enabled` to `false` in `config.js` to remove it.

## 9. Review the wording before launch

- **policies.html**: sample text with [bracketed] details to fill in.
  Delete the yellow draft notice when you are done.
- **about.html** and the story paragraph on the homepage: replace with your
  own story.
- Sample product details, materials and prices in `products.js`.

## 10. Change colours and fonts

All colours, fonts and spacing are at the top of `css/variables.css`.

## 11. After you publish: the 404 page

If your site is at `https://USERNAME.github.io/REPOSITORY/`, open
`404.html` and follow the comment near the top to enable the `<base>` line.

## File map

| File | What it does |
| --- | --- |
| `index.html`, `shop.html`, `product.html`, `cart.html`, `about.html`, `contact.html`, `policies.html`, `404.html` | The pages |
| `js/config.js` | Brand, WhatsApp number, contact details, categories, settings |
| `js/products.js` | Your product list |
| `js/utils.js` | Shared helpers, product cards, sample images |
| `js/cart.js` | Cart and saved items (stored in the browser) |
| `js/whatsapp.js` | Builds the WhatsApp order message |
| `js/components.js` | Header, navigation, footer, cart drawer, messages |
| `js/home.js`, `js/shop.js`, `js/product.js`, `js/cart-page.js` | One script per page |
| `css/` | Design: `variables`, `base`, `layout`, `components`, `pages`, `responsive` |

## Good to know

- There is no online payment. Orders are confirmed over WhatsApp.
- The cart and saved items belong to one browser on one device.
- Stock is edited by hand in `products.js`; it is not live inventory.
- After you change files, hard-refresh your browser (Ctrl+Shift+R, or
  Cmd+Shift+R on a Mac) to see the update.

## Troubleshooting

| Problem | Likely cause |
| --- | --- |
| A photo does not show | The file name in `products.js` does not match exactly (capital letters count), or the file is not uploaded. |
| A product is missing | Press F12 and open Console. A message names the product and the mistake, such as a repeated id or a missing comma. |
| WhatsApp buttons show a reminder | The number in `config.js` is still the placeholder. |
| A page looks unstyled | The `css` folder is missing or in the wrong place. |
| Changes are not showing | Hard-refresh the browser. |
