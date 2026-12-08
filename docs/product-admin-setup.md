# KANGNAARA product admin: one-time setup

The dashboard is a private product manager backed by Supabase. It does not require editing JavaScript for routine product additions. GitHub Pages remains the public website host.

## 1. Create a Supabase project

1. Create a project at https://supabase.com/ and keep its database password private.
2. In Project Settings → API, copy the Project URL and the anon/publishable key.
3. Open `js/backend-config.js` and paste those two public values into `supabaseUrl` and `supabaseAnonKey`.
4. Never paste a service-role key, database password, or personal access token into website code.

The anon/publishable key is intended for browser use. Security depends on the row-level security policies in the SQL file.

## 2. Create the database and image bucket

1. Open Supabase → SQL Editor.
2. Run the complete contents of `supabase/schema.sql`.
3. In Authentication → Providers, enable Email.
4. Create the owner's login in Authentication → Users (invite or add user).
5. Copy that user's UUID.
6. Run this SQL after replacing the UUID:

```sql
insert into public.admin_users (user_id)
values ('PASTE-AUTH-USER-UUID-HERE');
```

Only UUIDs explicitly added to `admin_users` can create, edit or delete products and upload images. Public visitors can only read the product catalogue and public product images. The product table also enforces that an orderable product must be active and not marked as a sample.

## 3. Connect the public storefront

The public home, shop, product and cart pages read products from the Supabase `products` table when the URL and anon key are configured. If those settings are blank, the existing local preview catalogue is used. Once your real products are in the database and you are ready to accept orders, change `catalogueMode: true` to `catalogueMode: false` once in `js/config.js`. Do not do this while sample products are still being shown.

## 4. Open the dashboard

After the website is deployed, visit `/admin.html`, sign in with the email user created above, and add a product. Use a unique SKU for every item. Multiple JPG, PNG or WebP photos can be selected together; each image must be 5 MB or smaller.

## 5. Product fields

The dashboard stores the SKU, product name, category, selling price, optional MRP, description, full details, material, colour, size, search tags, images, stock status, homepage-featured status and orderability status.

Products are non-orderable by default. Existing rows are treated as samples when the new status columns are added. To make an item eligible to order, explicitly verify it as a real product, mark it active, and mark it orderable in the admin form. It must also have a valid product name and price and be in stock. Mark an item inactive to archive it; mark it not orderable to prevent checkout without removing its listing. The website's global catalogue preview setting independently blocks every purchase.

## Security notes

- Do not enable public insert/update/delete policies.
- Do not put a Supabase service-role key in any frontend file.
- Keep the admin user's email and password private; enable multi-factor authentication on the Supabase account where available.
- The public website should use only the anon/publishable key and read-only access.
