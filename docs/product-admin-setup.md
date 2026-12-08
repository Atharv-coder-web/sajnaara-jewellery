# KANGNAARA product admin: one-time setup

The dashboard is a private product manager backed by Supabase. It does not require editing JavaScript for routine product additions. GitHub Pages remains the public website host.

## 1. Connect the Supabase project

The website already has its public Supabase project URL and publishable key in `js/backend-config.js`. If the admin page says setup is required, first check whether the Supabase client script is blocked and whether that file contains the correct project URL and publishable key. These values are intended for browser use; never paste a service-role key, database password, or personal access token into website code.

If you are intentionally connecting a different project, create it at https://supabase.com/ and update only those two public values. Security depends on the row-level security policies in the SQL file.

## 2. Create the database and image bucket

The currently configured Supabase project was checked read-only for this release. Its existing `products` table does not yet have the Stage 1 `is_sample`, `is_active` and `is_orderable` columns, and the `product-images` bucket is missing. Until setup is completed, legacy rows are deliberately not published by the storefront. No database changes have been run from this deployment.

1. In Supabase, verify whether the `products` and `admin_users` tables, product status columns, `product-images` bucket, and row-level security policies already exist.
2. The current project needs the Stage 1 setup: review `supabase/schema.sql` against the live database, back up important data, then have an authorised owner run it in Supabase → SQL Editor. The script adds the status columns with safe sample/non-active defaults, installs the admin RLS policies and creates the image bucket. Do not run database changes against the live project without confirming the target project and reviewing the impact.
3. In Authentication → Providers, enable Email.
4. Create the owner's login in Authentication → Users (invite or add user).
5. Copy that user's UUID.
6. Run this SQL after replacing the UUID:

```sql
insert into public.admin_users (user_id)
values ('PASTE-AUTH-USER-UUID-HERE');
```

Only UUIDs explicitly added to `admin_users` can create, edit or delete products and upload images. Public visitors can only read products and public product images. Row-level security—not the hidden admin interface—enforces these permissions. The database enforces unique product IDs and SKUs, positive whole-number prices, non-negative whole-number MRP, and that an orderable product must be active, verified and in stock.

## 3. Connect the public storefront

The public home, shop and product pages read verified, active products from Supabase when the project URL and publishable key are configured. Archived and sample database rows are not published; they remain available to administrators. If the project settings are blank, the existing local sample preview is used. A catalogue connection failure does not fall back to those samples.

`catalogueMode: true` must remain enabled for this stage. Real catalogue prices and stock are displayed, but cart, checkout and order actions stay disabled. Do not switch preview mode off as part of this setup.

## 4. Open the dashboard

After the website is deployed, visit `/admin.html`, sign in with the email user created above, and add a product. Product IDs are generated from the SKU and are immutable after creation; both the ID and SKU must be unique. Product name, SKU, ID, category, price, description and stock status are required. Prices must be positive whole rupees; optional MRP must be a non-negative whole number.

Multiple JPG, PNG or WebP photos can be selected together; each image must be 5 MB or smaller. The file type is checked before upload and again by the Storage bucket. Removing a photo from a product or deleting a product only detaches its URL; the Storage object is intentionally retained so a photo shared by another product is never deleted accidentally. Clean up unused objects only after verifying no product references them.

## 5. Product fields

The dashboard stores the SKU, product name, category, selling price, optional MRP, description, full details, material, colour, size, search tags, images, stock status, homepage-featured status and orderability status.

Products are non-orderable by default. Existing rows are treated as samples when the status columns are added. To publish an item, explicitly verify it as a real product and mark it active. Inactive and sample rows are not published. Orderability also requires an active, verified, in-stock product and the website's global preview setting to be off. That setting remains on throughout Stage 2, so customer ordering is disabled.

## Security notes

- Do not enable public insert/update/delete policies.
- Do not put a Supabase service-role key in any frontend file.
- Keep the admin user's email and password private; enable multi-factor authentication on the Supabase account where available.
- The public website should use only the anon/publishable key and read-only access.
