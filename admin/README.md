# KANGNAARA Admin Dashboard 2.0 · Phase 1A

This directory contains the isolated frontend groundwork for the Admin Dashboard 2.0.

## Current scope

- Responsive six-section navigation: Overview, Products, Orders, Inventory, Staff, Settings.
- KANGNAARA visual system using Cormorant Garamond, Jost, ivory, warm brown and soft gold.
- Honest preview states; no fabricated business metrics or customer records.
- No Supabase client, authentication, database calls, Storage calls, or write actions.
- Existing root storefront files and legacy `admin.html` are not modified.

## Security and rollout boundary

This is a frontend preview only. It is not an authenticated admin application and must not be treated as an authorization boundary. Do not use it to manage live business data.

The supplied Phase 0 ground truth authorizes Phase 1A frontend groundwork only. Connected authentication, role enforcement, schema changes, and Production work remain blocked pending their respective prerequisites and owner approvals.

The live production catalogue currently lacks the Stage 1 lifecycle columns. Do not assume the repository SQL is the live schema, and do not convert existing text product IDs or replace the `images text[]` representation as part of Phase 1A.

## Local preview

Serve the repository root with any static HTTP server and open `/admin/`. No build step or third-party runtime dependency is required.