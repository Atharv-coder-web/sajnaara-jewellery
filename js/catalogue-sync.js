/* Loads the live catalogue from Supabase when configured.
   The local preview catalogue is used only when Supabase is not configured. */
(function(global){
  "use strict";
  const S=global.Sajnaara=global.Sajnaara||{};
  const cfg=global.SAJNAARA_BACKEND||{};
  const hasSupabaseConfig=!!(cfg.supabaseUrl||cfg.supabaseAnonKey);
  S.catalogueStatus=hasSupabaseConfig?"loading":"preview";
  if(hasSupabaseConfig){
    S.products=Object.freeze([]);
    S.catalogueIsRemote=false;
  }
  function setStatus(status){
    S.catalogueStatus=status;
  }
  function normalise(row,index){
    return Object.freeze({
      id:String(row.id||""), sku:String(row.sku||""), name:String(row.name||""),
      category:String(row.category||""), price:Number(row.price)||0,
      originalPrice:Number(row.original_price)||0, description:String(row.description||""),
      details:String(row.details||""), material:String(row.material||""), colour:String(row.colour||""),
      size:String(row.size||""), tags:Array.isArray(row.tags)?row.tags:[],
      images:Array.isArray(row.images)?row.images:[], tone:"champagne", badge:"",
      isSample:row.is_sample!==false, isActive:row.is_active===true,
      isOrderable:row.is_orderable===true,
      inStock:row.in_stock!==false, featured:row.featured===true,
      clearanceEnabled:row.clearance_enabled===true,
      clearancePrice:Number(row.clearance_price)||0,
      clearanceStartsAt:String(row.clearance_starts_at||""),
      clearanceEndsAt:String(row.clearance_ends_at||""),
      dateAdded:String(row.date_added||""), order:index
    });
  }
  async function fetchProducts(){
    if(!cfg.supabaseUrl||!cfg.supabaseAnonKey){
      throw new Error("Catalogue service is not fully configured.");
    }
    const base=cfg.supabaseUrl.replace(/\/$/,"");
    const response=await fetch(base+"/rest/v1/products?select=*&order=date_added.desc,created_at.desc",{
      headers:{apikey:cfg.supabaseAnonKey,Authorization:"Bearer "+cfg.supabaseAnonKey}
    });
    if(!response.ok) throw new Error("Catalogue service returned "+response.status);
    const rows=await response.json();
    if(!Array.isArray(rows)) throw new Error("Catalogue service returned an invalid response.");
    const categories=(global.Sajnaara.config.categories||[]).map(category=>category.id);
    const products=rows.map(normalise).filter(p=>
      p.id&&p.name&&p.sku&&p.isActive&&!p.isSample&&
      Number.isSafeInteger(p.price)&&p.price>0&&categories.indexOf(p.category)!==-1
    );
    S.products=Object.freeze(products);
    S.catalogueIsRemote=true;
    setStatus(products.length?"ready":"empty");
    return S.products;
  }
  S.refreshProducts=async function(){
    if(!hasSupabaseConfig) return S.products||[];
    try {
      return await fetchProducts();
    } catch(error) {
      S.products=Object.freeze([]);
      S.catalogueIsRemote=false;
      setStatus("unavailable");
      throw error;
    }
  };
  S.productsReady=(hasSupabaseConfig ? S.refreshProducts() : Promise.resolve(S.products||[])).catch(function(error){
    if(global.console) console.error("[Kangnaara catalogue]",error);
    S.products=Object.freeze([]);
    S.catalogueIsRemote=false;
    setStatus("unavailable");
    return S.products;
  });
})(window);