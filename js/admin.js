(function () {
  "use strict";
  const cfg = window.SAJNAARA_BACKEND || {};
  const $ = id => document.getElementById(id);
  const setupNotice = $("setupNotice"), loginPanel = $("loginPanel"), dashboard = $("dashboard");
  const recoveryPanel = $("recoveryPanel");
  const dialog = $("productDialog"), form = $("productForm");
  let recoveryMode = window.location.hash.includes("type=recovery");
  let editingProductId = "";
  const message = (id, text, error) => { const el=$(id); el.textContent=text||""; el.classList.toggle("is-error",!!error); };
  if (!cfg.supabaseUrl || !cfg.supabaseAnonKey || !window.supabase) {
    setupNotice.hidden=false; loginPanel.hidden=true;
    $("setupMessage").textContent = !window.supabase
      ? "The Supabase client could not be loaded. Check your internet connection or content-blocking settings, then reload this page."
      : "The Supabase project URL or publishable key is missing. Follow the setup guide to configure the public project connection.";
    return;
  }
  const client=window.supabase.createClient(cfg.supabaseUrl,cfg.supabaseAnonKey);
  let products=[], existingImages=[], selectedFiles=[], selectedPreviewUrls=[];
  const value=id=>$(id).value.trim();
  const maxInteger=2147483647;
  function setSignedIn(user){
    loginPanel.hidden=!!user||recoveryMode;
    dashboard.hidden=!user||recoveryMode;
    recoveryPanel.hidden=!recoveryMode;
    $("signOutBtn").hidden=!user||recoveryMode;
  }
  async function checkAdmin(){
    if(recoveryMode){setSignedIn(null);return;}
    try {
      const {data:{session},error:sessionError}=await client.auth.getSession();
      if(sessionError) throw sessionError;
      if(!session){setSignedIn(null);return;}
      const {data,error}=await client.from("admin_users").select("user_id").eq("user_id",session.user.id).maybeSingle();
      if(error){
        console.error("SAJNAARA admin access check failed:",error);
        setSignedIn(null);
        message("loginMessage","Could not verify admin access: "+error.message+" (code: "+(error.code||"unknown")+"). Check the admin_users table and its SELECT policy in Supabase. See the setup guide.",true);
        return;
      }
      if(!data){
        setSignedIn(null);
        message("loginMessage","This signed-in account is not authorised to manage the catalogue. Add its user UUID to public.admin_users in Supabase.",true);
        return;
      }
      setSignedIn(session.user); await loadProducts();
    } catch(error) {
      console.error("SAJNAARA admin access check failed:",error);
      setSignedIn(null);
      message("loginMessage","Could not verify admin access: "+(error.message||"Supabase connection failed.")+" Check the Supabase project URL, Auth settings and admin_users setup.",true);
    }
  }
  async function loadProducts(){
    message("dashboardMessage","Loading products…");
    try {
      const {data,error}=await client.from("products")
        .select("id,sku,name,category,price,original_price,description,details,material,colour,size,tags,images,in_stock,is_sample,is_active,is_orderable,featured,date_added,created_at,updated_at")
        .order("created_at",{ascending:false});
      if(error){
        if(["42703","42P01","PGRST205"].includes(error.code)){
          setupNotice.hidden=false;
          dashboard.hidden=true;
          $("setupMessage").textContent="The Supabase product schema is incomplete. Review and apply the Stage 1 setup in supabase/schema.sql, then reload this page. Details: "+error.message;
          return;
        }
        throw error;
      }
      products=data||[]; $("productCount").textContent=products.length;
      $("productList").innerHTML=products.length?products.map(p=>{
        const img=p.images&&p.images[0]||"";
        const state=p.is_sample!==false?"Sample":(p.is_active?"Active":"Archived")+(p.is_orderable?" · Orderable":" · Not orderable");
        return '<article class="admin-product"><img src="'+escapeAttr(img||"assets/icons/favicon.svg")+'" alt="" loading="lazy"><div><h3>'+escapeHtml(p.name)+'</h3><p>SKU: '+escapeHtml(p.sku)+' · '+escapeHtml(p.category)+' · ₹'+Number(p.price).toLocaleString("en-IN")+'</p><p>'+(p.in_stock?"In stock":"Out of stock")+(p.featured?" · Homepage featured":"")+' · '+escapeHtml(state)+'</p></div><div class="admin-product-actions"><button class="button button-quiet" data-edit="'+escapeAttr(p.id)+'">Edit</button><button class="button button-quiet" data-delete="'+escapeAttr(p.id)+'">Delete</button></div></article>';
      }).join(""):'<div class="admin-notice"><h2>No products yet</h2><p>Add your first product. It will be saved in your catalogue database.</p></div>';
      message("dashboardMessage","");
    } catch(error) {
      console.error("SAJNAARA product load failed:",error);
      message("dashboardMessage","Could not load products: "+(error.message||"Supabase connection failed.")+" Check the products table and its public SELECT policy.",true);
    }
  }
  function escapeHtml(s){return String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
  const escapeAttr=escapeHtml;
  function preview(){
    selectedPreviewUrls.forEach(url=>URL.revokeObjectURL(url));
    selectedPreviewUrls=selectedFiles.map(file=>URL.createObjectURL(file));
    $("imagePreview").innerHTML=existingImages.map((url,i)=>'<figure><img src="'+escapeAttr(url)+'" alt="Existing product photo"><button type="button" data-remove-existing="'+i+'" aria-label="Remove photo">×</button></figure>').join("")+
      selectedPreviewUrls.map((url,i)=>'<figure><img src="'+escapeAttr(url)+'" alt="New product photo"><button type="button" data-remove-file="'+i+'" aria-label="Remove photo">×</button></figure>').join("");
  }
  function openForm(p){
    form.reset(); editingProductId=p?p.id:""; existingImages=p?(p.images||[]).slice():[]; selectedFiles=[];
    $("formHeading").textContent=p?"Edit product":"Add product";
    $("productId").value=p?p.id:""; $("productId").readOnly=!!p;
    $("productSku").value=p?p.sku:""; $("productName").value=p?p.name:"";
    $("productCategory").value=p?p.category:""; $("productPrice").value=p?p.price:"";
    $("productMrp").value=p?p.original_price||"":""; $("productDescription").value=p?p.description||"":"";
    $("productDetails").value=p?p.details||"":"";
    $("productMaterial").value=p?p.material||"":"";
    $("productColour").value=p?p.colour||"":"";
    $("productSize").value=p?p.size||"":"";
    $("productTags").value=p?(p.tags||[]).join(", "):"";
    $("productStock").checked=p?p.in_stock!==false:true;
    $("productFeatured").checked=p?!!p.featured:false;
    $("productVerified").checked=p?p.is_sample===false:false;
    $("productActive").checked=p?!!p.is_active:false;
    $("productOrderable").checked=p?!!p.is_orderable:false;
    $("productImages").value=""; message("formMessage",""); preview(); dialog.showModal();
  }
  async function validateImage(file){
    if(file.size>5*1024*1024) throw new Error(file.name+" is larger than 5 MB.");
    const signatures={
      "image/jpeg":bytes=>bytes[0]===0xff&&bytes[1]===0xd8&&bytes[2]===0xff,
      "image/png":bytes=>bytes[0]===0x89&&bytes[1]===0x50&&bytes[2]===0x4e&&bytes[3]===0x47&&bytes[4]===0x0d&&bytes[5]===0x0a&&bytes[6]===0x1a&&bytes[7]===0x0a,
      "image/webp":bytes=>bytes[0]===0x52&&bytes[1]===0x49&&bytes[2]===0x46&&bytes[3]===0x46&&bytes[8]===0x57&&bytes[9]===0x45&&bytes[10]===0x42&&bytes[11]===0x50
    };
    const matches=signatures[file.type];
    if(!matches) throw new Error("Use JPG, PNG or WebP images only.");
    const bytes=new Uint8Array(await file.slice(0,12).arrayBuffer());
    if(!matches(bytes)) throw new Error(file.name+" does not contain a valid "+file.type.replace("image/","").toUpperCase()+" image.");
  }
  async function uploadImages(){
    for(const file of selectedFiles) await validateImage(file);
    const urls=existingImages.slice();
    for(const file of selectedFiles){
      const ext=file.type==="image/png"?"png":file.type==="image/webp"?"webp":"jpg";
      const path="products/"+window.crypto.randomUUID()+"."+ext;
      const {error}=await client.storage.from(cfg.storageBucket||"product-images").upload(path,file,{upsert:false,contentType:file.type});
      if(error) throw error;
      const {data}=client.storage.from(cfg.storageBucket||"product-images").getPublicUrl(path);
      urls.push(data.publicUrl);
    }
    return urls;
  }
  function slug(s){return String(s).toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,45);}
  function productData(){
    const sku=value("productSku"), id=value("productId");
    const price=Number(value("productPrice")), mrpValue=value("productMrp");
    const originalPrice=mrpValue===""?0:Number(mrpValue);
    const verified=$("productVerified").checked, active=$("productActive").checked, orderable=$("productOrderable").checked;
    const data={
      id,sku,name:value("productName"),category:value("productCategory"),price,original_price:originalPrice,
      description:value("productDescription"),details:value("productDetails"),material:value("productMaterial"),
      colour:value("productColour"),size:value("productSize"),
      tags:value("productTags").split(",").map(x=>x.trim()).filter(Boolean),
      in_stock:$("productStock").checked,is_sample:!verified,is_active:active,is_orderable:orderable,
      featured:$("productFeatured").checked
    };
    if(!data.name) throw new Error("Enter a product name.");
    if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(data.id)) throw new Error("Product ID must use lowercase letters, numbers and single hyphens.");
    if(!data.sku) throw new Error("Enter a unique SKU / product code.");
    if(!data.category||!Array.from($("productCategory").options).some(option=>option.value===data.category&&option.value)) throw new Error("Choose a valid product category.");
    if(!data.description) throw new Error("Enter a short product description.");
    if(!Number.isSafeInteger(data.price)||data.price<1||data.price>maxInteger) throw new Error("Selling price must be a whole number greater than zero.");
    if(!Number.isSafeInteger(data.original_price)||data.original_price<0||data.original_price>maxInteger) throw new Error("MRP must be a whole number equal to or greater than zero.");
    if(data.original_price<=data.price) data.original_price=0;
    if(orderable&&(!verified||!active)) throw new Error("Verify the real product and make it active before marking it orderable.");
    if(orderable&&!data.in_stock) throw new Error("A product must be in stock before it can be marked orderable.");
    return data;
  }
  async function saveProduct(e){
    e.preventDefault(); const btn=$("saveProductBtn"); btn.disabled=true; message("formMessage","Saving product…");
    try{
      const payload=productData();
      payload.images=await uploadImages();
      const existing=editingProductId?products.find(product=>product.id===editingProductId):null;
      payload.date_added=existing?existing.date_added:new Date().toISOString().slice(0,10);
      payload.updated_at=new Date().toISOString();
      let result;
      if(editingProductId){
        result=await client.from("products").update(payload).eq("id",editingProductId).select("id").maybeSingle();
        if(!result.error&&!result.data) throw new Error("This product no longer exists. Reload the catalogue before trying again.");
      }else{
        result=await client.from("products").insert(payload).select("id").single();
      }
      if(result.error){
        if(result.error.code==="23505") throw new Error("That product ID or SKU is already in use. Choose a unique value.");
        throw result.error;
      }
      dialog.close(); await loadProducts();
    }catch(err){message("formMessage",err.message||"Could not save this product.",true);}
    finally{btn.disabled=false;}
  }
  $("forgotPasswordBtn").addEventListener("click",async()=>{
    const email=value("email");
    if(!email){message("loginMessage","Enter your email address first.",true);$("email").focus();return;}
    message("loginMessage","Sending password reset email…");
    const redirectTo=window.location.origin+window.location.pathname;
    const {error}=await client.auth.resetPasswordForEmail(email,{redirectTo});
    message("loginMessage",error?error.message:"Password reset email sent. Open the newest email and follow its link.");
  });
  $("recoveryForm").addEventListener("submit",async e=>{
    e.preventDefault();
    const password=$("newPassword").value;
    if(password!==$("confirmPassword").value){message("recoveryMessage","The passwords do not match.",true);return;}
    message("recoveryMessage","Updating password…");
    const {error}=await client.auth.updateUser({password});
    if(error){message("recoveryMessage",error.message,true);return;}
    recoveryMode=false;
    await client.auth.signOut();
    setSignedIn(null);
    $("recoveryForm").reset();
    message("loginMessage","Password updated. Sign in with your new password.");
  });
  client.auth.onAuthStateChange((event)=>{
    if(event==="PASSWORD_RECOVERY"){
      recoveryMode=true;
      setSignedIn(null);
    }else if(!recoveryMode){
      checkAdmin();
    }
  });
  $("loginForm").addEventListener("submit",async e=>{
    e.preventDefault(); message("loginMessage","Signing in…");
    const {error}=await client.auth.signInWithPassword({email:value("email"),password:$("password").value});
    if(error){message("loginMessage",error.message,true);return;}
    await checkAdmin();
  });
  $("signOutBtn").addEventListener("click",async()=>{await client.auth.signOut();setSignedIn(null);});
  $("newProductBtn").addEventListener("click",()=>openForm(null));
  $("closeDialogBtn").addEventListener("click",()=>dialog.close());
  $("cancelDialogBtn").addEventListener("click",()=>dialog.close());
  form.addEventListener("submit",saveProduct);
  $("productImages").addEventListener("change",e=>{selectedFiles=selectedFiles.concat(Array.from(e.target.files||[]));e.target.value="";preview();});
  $("productSku").addEventListener("input",()=>{
    if(!editingProductId) $("productId").value=slug(value("productSku"));
  });
  $("imagePreview").addEventListener("click",e=>{
    const a=e.target.closest("[data-remove-existing]"),b=e.target.closest("[data-remove-file]");
    if(a){existingImages.splice(Number(a.dataset.removeExisting),1);preview();}
    if(b){selectedFiles.splice(Number(b.dataset.removeFile),1);preview();}
  });
  $("productList").addEventListener("click",async e=>{
    const edit=e.target.closest("[data-edit]"),del=e.target.closest("[data-delete]");
    if(edit){const p=products.find(x=>x.id===edit.dataset.edit);if(p)openForm(p);}
    if(del){const p=products.find(x=>x.id===del.dataset.delete);if(!p||!confirm('Delete "'+p.name+'" from the catalogue?'))return;
      try{
        const {data,error}=await client.from("products").delete().eq("id",p.id).select("id").maybeSingle();
        if(error) throw error;
        if(!data) throw new Error("This product no longer exists. Reload the catalogue.");
        await loadProducts();
      }catch(error){message("dashboardMessage",error.message||"Could not delete this product.",true);}
    }
  });
  setSignedIn(null);
  checkAdmin();
})();