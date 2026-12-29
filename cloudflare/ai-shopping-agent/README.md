# KANGNAARA AI Shopping Agent

A small Cloudflare Worker that calls Workers AI and reads only the public KANGNAARA Production catalogue. The static website remains on GitHub Pages.

## Cost and limits

- Workers AI Free currently includes 10,000 Neurons per day.
- Workers Free currently includes 100,000 Worker requests per day.
- If the free AI allowance is exhausted, the AI request will fail until the daily reset; the Worker returns a safe error/fallback.
- Usage and free allocations can change. Check Cloudflare's current pricing before enabling the service.
- This is not a promise of unlimited free AI usage.

## 1. Create the Worker

From this folder, use Wrangler:

```sh
npx wrangler login
npx wrangler deploy
```

The `AI` binding is already declared in `wrangler.toml`.

## 2. Add Production catalogue configuration

Set the following Worker secrets. Use the Production project URL and its publishable/anon key only. Never use a service-role or secret key.

```sh
npx wrangler secret put SUPABASE_URL
# value: https://qbaiphvglkqvidbzqwha.supabase.co

npx wrangler secret put SUPABASE_ANON_KEY
# value: the existing Supabase publishable/anon key used by the public website
```

The Worker reads only `public.products` using the public key and existing RLS. It does not write to Supabase. It does not connect to Staging.

## 3. Verify the Worker

After deployment, visit:

```
https://<your-worker-subdomain>.workers.dev/health
```

Expected JSON: `{"ok":true,"service":"kangnaara-ai-shopping"}`.

## 4. Connect the website

Edit `js/ai-shopping-config.js` and set `endpoint` to the exact Worker origin, for example:

```js
endpoint: "https://kangnaara-ai-shopping.<your-worker-subdomain>.workers.dev"
```

Commit and publish the website through the normal GitHub Pages workflow. The assistant is deliberately hidden until this endpoint is configured, so customers never see a non-working chat button.

## Security and behaviour

- CORS is restricted to the KANGNAARA domain by default. Add a trusted preview origin to `ALLOWED_ORIGINS` in `wrangler.toml` only when needed.
- Request body and message lengths are capped.
- A best-effort per-isolate request throttle is included; add a Cloudflare dashboard rate-limiting rule for a hard account-level limit before promoting the feature.
- Only active, non-sample catalogue rows are returned. Obvious test listings are excluded.
- Product recommendations use Production catalogue facts. The model is instructed not to invent product details.
- Stock/orderability is never asserted by the assistant. The current catalogue includes products marked non-orderable, so customers are directed to WhatsApp to confirm availability and ordering.
- Product cards are constructed from validated catalogue IDs, not model-generated HTML.
- No customer chat history is persisted.
- No Admin, order, inventory, write, service-role or Staging access is provided.

## References

- Workers AI pricing: https://developers.cloudflare.com/workers-ai/platform/pricing/
- Workers AI binding: https://developers.cloudflare.com/workers-ai/configuration/bindings/
- GLM-4.7-Flash model: https://developers.cloudflare.com/workers-ai/models/glm-4.7-flash/
