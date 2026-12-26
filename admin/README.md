# KANGNAARA Admin Dashboard 2.0 · Staging Product Manager

## Current scope

- Responsive KANGNAARA admin workspace with Overview, Products, Orders, Inventory, Staff and Settings sections.
- Products module connects only to the isolated Supabase Staging project.
- Email/password sign-in with owner allowlist verification.
- TOTP MFA enrollment and challenge flow. Product and image operations require an AAL2 session.
- Product list, search, create, image upload and archive operations.
- Product images use the public `product-images` bucket with 5 MB JPEG/PNG/WebP restrictions.
- New products are active and verified for catalogue display, but remain non-orderable. Existing `catalogueMode: true`, cart, checkout and WhatsApp ordering behavior is unchanged.
- No service-role key or database password is shipped to the browser.
- Orders, Inventory, Staff role management and Settings writes remain disabled pending their own approved phases.

## Staging connection

`staging-config.js` contains only the Staging project URL and its public publishable key. It must never be replaced with Production credentials. The root `js/backend-config.js` remains the public site's existing Production configuration and is not loaded by this admin page.

## Database migrations

The three migrations under `supabase/migrations/` were applied and verified on Staging only:

1. Product and admin allowlist tables, RLS and product image bucket.
2. Minimal anon table grant required by the RLS membership lookup. The admin allowlist remains row-protected.
3. Least-privilege table grants, AAL2 restrictive policies and the verified single-owner Staging allowlist entry.

The live Staging database has RLS enabled on both public tables. Anonymous users can read only active, non-sample products. They cannot insert products. Authenticated admin product and image operations require AAL2.

## Important limits

- This branch is not yet merged or deployed.
- The Staging owner has no verified MFA factor yet. Sign-in will guide the owner through TOTP enrollment before the product manager unlocks.
- Leaked-password protection remains disabled in the Staging Auth settings and is a security warning to resolve before broader use.
- No Production database, Production credentials, public storefront files, legacy `admin.html`, DNS or SEO configuration were changed.
- No customer checkout, online payment gateway or orderability setting is enabled.

## Local preview

Serve the repository root with a static HTTP server and open `/admin/`. The dashboard loads the pinned Supabase JS v2 CDN build and the Staging-only client configuration.
