import { createClient } from "npm:@supabase/supabase-js@2";

const STAGING_URL = "https://yosdgrtvpttftxgzqtdm.supabase.co";
const STAGING_PUBLISHABLE_KEY = "sb_publishable_Om5L-BXK2-1bMRXG5iZOCg_nxNUta19";
const BUCKET = "product-images";
const ALLOWED_CATEGORIES = new Set([
  "earrings", "bangles", "bracelets", "rings", "hair-accessories", "necklaces", "sets"
]);
const ALLOWED_ROLES = new Set(["owner", "ceo", "manager"]);
const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json"
};

function reply(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), { status, headers: corsHeaders });
}

function decodeJwtPayload(token: string): Record<string, unknown> | null {
  try {
    const part = token.split(".")[1];
    if (!part) return null;
    const base64 = part.replace(/-/g, "+").replace(/_/g, "/");
    return JSON.parse(atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, "=")));
  } catch {
    return null;
  }
}

function safeText(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return reply(405, { ok: false, error: "Method not allowed." });

  const authorization = req.headers.get("Authorization") || "";
  const token = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
  if (!token) return reply(401, { ok: false, error: "A secure Admin session is required." });

  const claims = decodeJwtPayload(token);
  if (!claims || claims.aal !== "aal2" || claims.role !== "authenticated") {
    return reply(403, { ok: false, error: "Complete authenticator verification before publishing." });
  }

  try {
    // Validate the caller against the Staging Auth server, then apply Staging AAL2 RLS
    // when reading the active staff profile. No Production browser credential is privileged.
    const userResponse = await fetch(STAGING_URL + "/auth/v1/user", {
      headers: { apikey: STAGING_PUBLISHABLE_KEY, Authorization: "Bearer " + token }
    });
    if (!userResponse.ok) return reply(401, { ok: false, error: "Your Staging session is invalid or expired. Sign in again." });
    const user = await userResponse.json();
    if (!user?.id) return reply(401, { ok: false, error: "The Admin identity could not be verified." });

    const profileUrl = STAGING_URL + "/rest/v1/staff_profiles?select=role,is_active&user_id=eq." + encodeURIComponent(user.id);
    const profileResponse = await fetch(profileUrl, {
      headers: {
        apikey: STAGING_PUBLISHABLE_KEY,
        Authorization: "Bearer " + token
      }
    });
    if (!profileResponse.ok) return reply(403, { ok: false, error: "Could not verify your active Staging staff profile." });
    const profiles = await profileResponse.json();
    const profile = Array.isArray(profiles) ? profiles[0] : null;
    if (!profile?.is_active || !ALLOWED_ROLES.has(profile.role)) {
      return reply(403, { ok: false, error: "Your staff role is not allowed to publish live products." });
    }

    const productionUrl = Deno.env.get("SUPABASE_URL");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!productionUrl || !serviceRoleKey) {
      return reply(500, { ok: false, error: "Live publishing service is not configured." });
    }
    const production = createClient(productionUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false }
    });

    const body = await req.json();
    if (body.action === "archive") {
      const id = safeText(body.id, 100);
      if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)) {
        return reply(400, { ok: false, error: "Invalid product identifier." });
      }
      const { data, error } = await production.from("products")
        .update({ is_active: false, is_orderable: false, updated_at: new Date().toISOString() })
        .eq("id", id)
        .select("id")
        .maybeSingle();
      if (error) return reply(500, { ok: false, error: "Could not archive the live product: " + error.message });
      return reply(200, { ok: true, archived: Boolean(data) });
    }

    if (body.action !== "publish") return reply(400, { ok: false, error: "Unsupported publishing action." });
    const source = body.product && typeof body.product === "object" ? body.product : {};
    const id = safeText(source.id, 100);
    const sku = safeText(source.sku, 48);
    const name = safeText(source.name, 120);
    const category = safeText(source.category, 40);
    const price = Number(source.price);
    const originalPrice = Number(source.original_price || 0);
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id) || !sku || !name ||
        !ALLOWED_CATEGORIES.has(category) || !Number.isSafeInteger(price) || price <= 0 ||
        !Number.isSafeInteger(originalPrice) || originalPrice < 0) {
      return reply(400, { ok: false, error: "Product details are incomplete or invalid." });
    }

    const sourceUrls = Array.isArray(body.stagingImageUrls) ? body.stagingImageUrls : [];
    if (sourceUrls.length > 5) return reply(400, { ok: false, error: "A product can have at most five images." });
    const copiedPaths: string[] = [];
    const productionImageUrls: string[] = [];
    try {
      for (let index = 0; index < sourceUrls.length; index++) {
        const sourceUrl = new URL(String(sourceUrls[index]));
        const expectedPrefix = "/storage/v1/object/public/" + BUCKET + "/" + encodeURIComponent(id) + "/";
        if (sourceUrl.origin !== STAGING_URL || !sourceUrl.pathname.startsWith(expectedPrefix)) {
          throw new Error("An uploaded image did not come from this product's Staging image folder.");
        }
        const imageResponse = await fetch(sourceUrl.toString());
        if (!imageResponse.ok) throw new Error("A Staging product image could not be read.");
        const contentType = (imageResponse.headers.get("content-type") || "").split(";")[0].toLowerCase();
        if (!ALLOWED_TYPES.has(contentType)) throw new Error("Only JPG, PNG and WebP product images are accepted.");
        const bytes = new Uint8Array(await imageResponse.arrayBuffer());
        if (bytes.byteLength === 0 || bytes.byteLength > MAX_IMAGE_BYTES) {
          throw new Error("Each product image must be between 1 byte and 5 MB.");
        }
        const extension = contentType === "image/jpeg" ? "jpg" : contentType === "image/png" ? "png" : "webp";
        const path = id + "/" + crypto.randomUUID() + "-" + index + "." + extension;
        const { error: uploadError } = await production.storage.from(BUCKET).upload(path, bytes, {
          contentType, cacheControl: "3600", upsert: false
        });
        if (uploadError) throw new Error("Could not copy product images to the live catalogue: " + uploadError.message);
        copiedPaths.push(path);
        const { data: publicUrl } = production.storage.from(BUCKET).getPublicUrl(path);
        productionImageUrls.push(publicUrl.publicUrl);
      }

      const product = {
        id, sku, name, category, price, original_price: originalPrice,
        description: safeText(source.description, 2000),
        details: safeText(source.details, 2000),
        material: safeText(source.material, 200),
        colour: safeText(source.colour, 200),
        size: safeText(source.size, 200),
        tags: Array.isArray(source.tags) ? source.tags.slice(0, 30).map((tag: unknown) => safeText(tag, 60)).filter(Boolean) : [],
        images: productionImageUrls,
        in_stock: source.in_stock === true,
        is_sample: false,
        is_active: true,
        is_orderable: false,
        stock_quantity: 0,
        low_stock_threshold: 3,
        featured: source.featured === true,
        date_added: /^\\d{4}-\\d{2}-\\d{2}$/.test(String(source.date_added || "")) ? source.date_added : new Date().toISOString().slice(0, 10),
        updated_at: new Date().toISOString()
      };
      const { data, error } = await production.from("products")
        .upsert(product, { onConflict: "id" })
        .select("id,sku,name,category,price,images,is_active,is_sample,is_orderable")
        .single();
      if (error) throw new Error("The live product could not be saved: " + error.message);
      return reply(200, { ok: true, product: data });
    } catch (error) {
      if (copiedPaths.length) await production.storage.from(BUCKET).remove(copiedPaths);
      throw error;
    }
  } catch (error) {
    return reply(400, { ok: false, error: error instanceof Error ? error.message : "Live publishing failed." });
  }
});
