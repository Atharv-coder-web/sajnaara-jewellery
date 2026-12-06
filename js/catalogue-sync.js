/* Loads the live catalogue from Supabase when configured.
   Without backend credentials, the local preview catalogue remains available. */
(function(global){
  "use strict";
  const S=global.Sajnaara=global.Sajnaara||{};
  const cfg=global.SAJNAARA_BACKEND||{};
  function normalise(row,index){
    return Object.freeze({
      id:String(row.id||""), sku:String(row.sku||""), name:String(row.name||""),
      category:String(row.category||""), price:Number(row.price)||0,
      originalPrice:Number(row.original_price)||0, description:String(row.description||""),
      details:String(row.details||""), material:String(row.material||""), colour:String(row.colour||""),
      size:String(row.size||""), tags:Array.isArray(row.tags)?row.tags:[],
      images:Array.isArray(row.images)?row.images:[], tone:"champagne", badge:"",
      inStock:row.in_stock!==false, featured:row.featured===true,
      dateAdded:String(row.date_added||""), order:index
    });
  }
  S.productsReady=(async function(){
    if(!cfg.supabaseUrl||!cfg.supabaseAnonKey) return S.products||[];
    const base=cfg.supabaseUrl.replace(/\/$/,"");
    const response=await fetch(base+"/rest/v1/products?select=*&order=date_added.desc,created_at.desc",{
      headers:{apikey:cfg.supabaseAnonKey,Authorization:"Bearer "+cfg.supabaseAnonKey}
    });
    if(!response.ok) throw new Error("Catalogue service returned "+response.status);
    const rows=await response.json();
    const products=rows.map(normalise).filter(p=>p.id&&p.name&&p.price>0);
    S.products=Object.freeze(products);
    S.catalogueIsRemote=true;
    return S.products;
  })().catch(function(error){
    if(global.console) console.error("[Kangnaara catalogue]",error);
    return S.products||[];
  });
})(window);