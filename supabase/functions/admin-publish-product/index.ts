import { createClient } from "npm:@supabase/supabase-js@2";

const STAGING_URL = "https://yosdgrtvpttftxgzqtdm.supabase.co";
const STAGING_PUBLISHABLE_KEY = "sb_publishable_Om5L-BXK2-1bMRXG5iZOCg_nxNUta19";
const BUCKET = "product-images";
const ALLOWED_CATEGORIES = new Set(["earrings","bangles","bracelets","rings","hair-accessories","necklaces","sets"]);
const ELEVATED_ROLES = new Set(["owner","ceo","manager"]);
const READ_ROLES = new Set(["owner","ceo","manager","label_manager","staff"]);
const ALLOWED_TYPES = new Set(["image/jpeg","image/png","image/webp"]);
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS"
};
function reply(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), {status, headers:{...corsHeaders,"Content-Type":"application/json"}});
}
function decodeJwtPayload(token: string): Record<string, unknown> | null {
  try {
    const part=token.split(".")[1]; if(!part) return null;
    const base64=part.replace(/-/g,"+").replace(/_/g,"/");
    return JSON.parse(atob(base64.padEnd(Math.ceil(base64.length/4)*4,"=")));
  } catch { return null; }
}
function safeText(value: unknown,max:number):string {
  return typeof value==="string"?value.trim().slice(0,max):"";
}
function validId(id:string):boolean { return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id); }

Deno.serve(async(req:Request)=>{
  if(req.method==="OPTIONS") return new Response("ok",{headers:corsHeaders});
  if(req.method!=="POST") return reply(405,{ok:false,error:"Method not allowed."});
  const authorization=req.headers.get("Authorization")||"";
  const token=authorization.startsWith("Bearer ")?authorization.slice(7):"";
  if(!token) return reply(401,{ok:false,error:"A secure Admin session is required."});
  const claims=decodeJwtPayload(token);
  if(!claims||claims.aal!=="aal2"||claims.role!=="authenticated")
    return reply(403,{ok:false,error:"Complete authenticator verification before continuing."});

  try {
    const userResponse=await fetch(STAGING_URL+"/auth/v1/user",{
      headers:{apikey:STAGING_PUBLISHABLE_KEY,Authorization:"Bearer "+token}
    });
    if(!userResponse.ok) return reply(401,{ok:false,error:"Your Staging session is invalid or expired. Sign in again."});
    const user=await userResponse.json();
    if(!user?.id) return reply(401,{ok:false,error:"The Admin identity could not be verified."});
    const profileResponse=await fetch(STAGING_URL+"/rest/v1/staff_profiles?select=role,is_active&user_id=eq."+encodeURIComponent(user.id),{
      headers:{apikey:STAGING_PUBLISHABLE_KEY,Authorization:"Bearer "+token}
    });
    if(!profileResponse.ok) return reply(403,{ok:false,error:"Could not verify your active Staging staff profile."});
    const profiles=await profileResponse.json();
    const profile=Array.isArray(profiles)?profiles[0]:null;
    if(!profile?.is_active) return reply(403,{ok:false,error:"Your staff profile is inactive."});

    const productionUrl=Deno.env.get("SUPABASE_URL");
    const serviceRoleKey=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if(!productionUrl||!serviceRoleKey) return reply(500,{ok:false,error:"Production catalogue service is not configured."});
    const production=createClient(productionUrl,serviceRoleKey,{auth:{persistSession:false,autoRefreshToken:false}});

    const isMultipart=(req.headers.get("content-type")||"").includes("multipart/form-data");
    const form=isMultipart?await req.formData():null;
    const body=form?null:await req.json();
    const action=String(form?.get("action")||body?.action||"");

    if(action==="list") {
      if(!READ_ROLES.has(profile.role)) return reply(403,{ok:false,error:"Your staff role cannot view the catalogue."});
      const {data,error}=await production.from("products").select("*").order("created_at",{ascending:false}).limit(500);
      if(error) return reply(500,{ok:false,error:"Could not load Production products: "+error.message});
      return reply(200,{ok:true,products:data||[]});
    }

    if(!ELEVATED_ROLES.has(profile.role)) return reply(403,{ok:false,error:"Your staff role cannot change the live catalogue."});

    if(action==="set-clearance") {
      const id=safeText(body?.id,100);
      const enabled=body?.enabled===true;
      const price=Number(body?.price);
      const startsAt=String(body?.starts_at||"");
      const endsAt=String(body?.ends_at||"");
      if(!validId(id)) return reply(400,{ok:false,error:"Invalid product identifier."});
      const {data:current,error:readError}=await production.from("products").select("id,price").eq("id",id).maybeSingle();
      if(readError) throw readError;
      if(!current) return reply(404,{ok:false,error:"Product not found in Production."});
      if(enabled) {
        const start=Date.parse(startsAt),end=Date.parse(endsAt);
        if(!Number.isSafeInteger(price)||price<1||price>=Number(current.price))
          return reply(400,{ok:false,error:"Clearance price must be a whole number below the regular price."});
        if(!Number.isFinite(start)||!Number.isFinite(end)||end<=start)
          return reply(400,{ok:false,error:"Choose a valid offer start and end time. The end must be later than the start."});
      }
      const {data,error}=await production.from("products").update({
        clearance_enabled:enabled,
        clearance_price:enabled?price:null,
        clearance_starts_at:enabled?new Date(startsAt).toISOString():null,
        clearance_ends_at:enabled?new Date(endsAt).toISOString():null,
        updated_at:new Date().toISOString()
      }).eq("id",id).select("*").single();
      if(error) throw error;
      return reply(200,{ok:true,product:data});
    }

    if(action==="update-images") {
      if(!form) return reply(400,{ok:false,error:"Image updates require a multipart form."});
      const id=safeText(form.get("product_id"),100);
      if(!validId(id)) return reply(400,{ok:false,error:"Invalid product identifier."});
      let keepImages:unknown;
      try { keepImages=JSON.parse(String(form.get("keep_images")||"[]")); }
      catch { return reply(400,{ok:false,error:"The retained photo list is invalid."}); }
      if(!Array.isArray(keepImages)||keepImages.length>5||keepImages.some((url)=>typeof url!=="string"))
        return reply(400,{ok:false,error:"The retained photo list is invalid."});
      const {data:current,error:readError}=await production.from("products").select("images").eq("id",id).maybeSingle();
      if(readError) throw readError;
      if(!current) return reply(404,{ok:false,error:"Product not found in Production."});
      const oldImages:string[]=Array.isArray(current.images)?current.images:[];
      const keep=keepImages as string[];
      if(new Set(keep).size!==keep.length||keep.some(url=>!oldImages.includes(url)))
        return reply(400,{ok:false,error:"Only existing photos for this product can be retained."});
      const files=form.getAll("images").filter((file):file is File=>file instanceof File&&file.size>0);
      if(keep.length+files.length>5) return reply(400,{ok:false,error:"A product can have at most five photos."});
      const uploadedPaths:string[]=[];
      const newImages:string[]=[];
      try {
        for(let i=0;i<files.length;i++) {
          const file=files[i];
          if(!ALLOWED_TYPES.has(file.type)||file.size>MAX_IMAGE_BYTES)
            throw new Error("Only JPG, PNG and WebP images up to 5 MB are accepted.");
          const ext=file.type==="image/jpeg"?"jpg":file.type==="image/png"?"png":"webp";
          const path=id+"/"+crypto.randomUUID()+"-"+i+"."+ext;
          const {error:uploadError}=await production.storage.from(BUCKET).upload(path,new Uint8Array(await file.arrayBuffer()),{contentType:file.type,cacheControl:"3600",upsert:false});
          if(uploadError) throw uploadError;
          uploadedPaths.push(path);
          newImages.push(production.storage.from(BUCKET).getPublicUrl(path).data.publicUrl);
        }
        const nextImages=[...keep,...newImages];
        const {data:updated,error:updateError}=await production.from("products").update({images:nextImages,updated_at:new Date().toISOString()}).eq("id",id).select("id,images").single();
        if(updateError) throw updateError;
        const removedPaths=oldImages.filter(url=>!keep.includes(url)).map(url=>{
          const parsed=new URL(url);
          const prefix="/storage/v1/object/public/"+BUCKET+"/";
          if(parsed.origin!==productionUrl||!parsed.pathname.startsWith(prefix)) return null;
          const path=decodeURIComponent(parsed.pathname.slice(prefix.length));
          return path.startsWith(id+"/")?path:null;
        }).filter((path):path is string=>Boolean(path));
        if(removedPaths.length) {
          const {error:removeError}=await production.storage.from(BUCKET).remove(removedPaths);
          if(removeError) return reply(200,{ok:true,product:updated,warning:"Photo list saved, but an unused storage file could not be removed: "+removeError.message});
        }
        return reply(200,{ok:true,product:updated});
      } catch(error) {
        if(uploadedPaths.length) await production.storage.from(BUCKET).remove(uploadedPaths);
        throw error;
      }
    }

    if(action==="archive") {
      const id=safeText(body?.id,100);
      if(!validId(id)) return reply(400,{ok:false,error:"Invalid product identifier."});
      const {data,error}=await production.from("products").update({is_active:false,is_orderable:false,updated_at:new Date().toISOString()}).eq("id",id).select("id").maybeSingle();
      if(error) return reply(500,{ok:false,error:"Could not archive the Production product: "+error.message});
      return reply(200,{ok:true,archived:Boolean(data)});
    }

    if(action==="migrate-staging") {
      const stagingResponse=await fetch(STAGING_URL+"/rest/v1/products?select=*&is_sample=eq.false&is_active=eq.true&order=created_at.desc",{
        headers:{apikey:STAGING_PUBLISHABLE_KEY,Authorization:"Bearer "+token}
      });
      if(!stagingResponse.ok) return reply(403,{ok:false,error:"Could not read eligible Staging products for migration."});
      const stagingProducts=await stagingResponse.json();
      const {data:existing,error:existingError}=await production.from("products").select("id");
      if(existingError) throw existingError;
      const existingIds=new Set((existing||[]).map((p:{id:string})=>p.id));
      const migrated:string[]=[];
      const skipped:string[]=[];
      for(const source of stagingProducts||[]) {
        if(existingIds.has(source.id)) { skipped.push(source.id); continue; }
        if(!validId(String(source.id))||!ALLOWED_CATEGORIES.has(source.category)) { skipped.push(String(source.id)); continue; }
        const liveImages:string[]=[];
        const copied:string[]=[];
        try {
          for(const url of Array.isArray(source.images)?source.images:[]) {
            const imageUrl=new URL(String(url));
            const prefix="/storage/v1/object/public/"+BUCKET+"/"+encodeURIComponent(source.id)+"/";
            if(imageUrl.origin!==STAGING_URL||!imageUrl.pathname.startsWith(prefix)) throw new Error("Invalid Staging image path for "+source.id);
            const response=await fetch(imageUrl.toString());
            if(!response.ok) throw new Error("Could not read a Staging image for "+source.id);
            const type=(response.headers.get("content-type")||"").split(";")[0].toLowerCase();
            if(!ALLOWED_TYPES.has(type)) throw new Error("Unsupported image type for "+source.id);
            const bytes=new Uint8Array(await response.arrayBuffer());
            if(!bytes.length||bytes.length>MAX_IMAGE_BYTES) throw new Error("Invalid image size for "+source.id);
            const ext=type==="image/jpeg"?"jpg":type==="image/png"?"png":"webp";
            const path=source.id+"/"+crypto.randomUUID()+"-"+liveImages.length+"."+ext;
            const {error:uploadError}=await production.storage.from(BUCKET).upload(path,bytes,{contentType:type,cacheControl:"3600",upsert:false});
            if(uploadError) throw uploadError;
            copied.push(path);
            liveImages.push(production.storage.from(BUCKET).getPublicUrl(path).data.publicUrl);
          }
          const product={
            id:source.id,sku:source.sku,name:source.name,category:source.category,price:source.price,
            original_price:source.original_price||0,description:source.description||"",details:source.details||"",
            material:source.material||"",colour:source.colour||"",size:source.size||"",tags:source.tags||[],
            images:liveImages,in_stock:source.in_stock===true,is_sample:false,is_active:true,is_orderable:false,
            stock_quantity:Number.isInteger(source.stock_quantity)?Math.max(0,source.stock_quantity):0,low_stock_threshold:Number.isInteger(source.low_stock_threshold)?Math.max(0,source.low_stock_threshold):3,featured:source.featured===true,
            date_added:source.date_added,updated_at:new Date().toISOString()
          };
          const {error}=await production.from("products").insert(product);
          if(error) throw error;
          migrated.push(source.id);
          existingIds.add(source.id);
        } catch(error) {
          if(copied.length) await production.storage.from(BUCKET).remove(copied);
          throw error;
        }
      }
      return reply(200,{ok:true,migrated,skipped});
    }

    if(action!=="publish"||!form) return reply(400,{ok:false,error:"Unsupported catalogue action."});
    const rawProduct=form.get("product");
    if(typeof rawProduct!=="string") return reply(400,{ok:false,error:"Product details are missing."});
    const source=JSON.parse(rawProduct);
    const id=safeText(source.id,100),sku=safeText(source.sku,48),name=safeText(source.name,120),category=safeText(source.category,40);
    const price=Number(source.price),originalPrice=Number(source.original_price||0);
    if(!validId(id)||!sku||!name||!ALLOWED_CATEGORIES.has(category)||!Number.isSafeInteger(price)||price<=0||
       !Number.isSafeInteger(originalPrice)||originalPrice<0)
      return reply(400,{ok:false,error:"Product details are incomplete or invalid."});
    const files=form.getAll("images").filter((f):f is File=>f instanceof File&&f.size>0);
    if(files.length>5) return reply(400,{ok:false,error:"A product can have at most five images."});
    const paths:string[]=[];
    const images:string[]=[];
    try {
      for(let i=0;i<files.length;i++) {
        const file=files[i];
        if(!ALLOWED_TYPES.has(file.type)||file.size>MAX_IMAGE_BYTES) throw new Error("Only JPG, PNG and WebP images up to 5 MB are accepted.");
        const ext=file.type==="image/jpeg"?"jpg":file.type==="image/png"?"png":"webp";
        const path=id+"/"+crypto.randomUUID()+"-"+i+"."+ext;
        const {error}=await production.storage.from(BUCKET).upload(path,new Uint8Array(await file.arrayBuffer()),{
          contentType:file.type,cacheControl:"3600",upsert:false
        });
        if(error) throw new Error("Could not upload image to Production Storage: "+error.message);
        paths.push(path);
        images.push(production.storage.from(BUCKET).getPublicUrl(path).data.publicUrl);
      }
      const product={
        id,sku,name,category,price,original_price:originalPrice,
        description:safeText(source.description,2000),details:safeText(source.details,2000),
        material:safeText(source.material,200),colour:safeText(source.colour,200),size:safeText(source.size,200),
        tags:Array.isArray(source.tags)?source.tags.slice(0,30).map((tag:unknown)=>safeText(tag,60)).filter(Boolean):[],
        images,in_stock:source.in_stock===true,is_sample:false,is_active:true,is_orderable:false,
        stock_quantity:0,low_stock_threshold:3,featured:source.featured===true,
        date_added:/^\d{4}-\d{2}-\d{2}$/.test(String(source.date_added||""))?source.date_added:new Date().toISOString().slice(0,10),
        updated_at:new Date().toISOString()
      };
      const {data,error}=await production.from("products").insert(product).select("*").single();
      if(error) throw new Error("The Production product could not be saved: "+error.message);
      return reply(200,{ok:true,product:data});
    } catch(error) {
      if(paths.length) await production.storage.from(BUCKET).remove(paths);
      throw error;
    }
  } catch(error) {
    return reply(400,{ok:false,error:error instanceof Error?error.message:"Production catalogue operation failed."});
  }
});
