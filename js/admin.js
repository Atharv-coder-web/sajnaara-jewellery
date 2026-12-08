(function () {
  "use strict";
  const cfg = window.SAJNAARA_BACKEND || {};
  const $ = id => document.getElementById(id);
  const setupNotice = $("setupNotice"), loginPanel = $("loginPanel"), dashboard = $("dashboard");
  const recoveryPanel = $("recoveryPanel");
  const dialog = $("productDialog"), form = $("productForm");
  let recoveryMode = window.location.hash.includes("type=recovery");
  const message = (id, text, error) => { const el=$(id); el.textContent=text||""; el.classList.toggle("is-error",!!error); };
  if (!cfg.supabaseUrl || !cfg.supabaseAnonKey || !window.supabase) {
    setupNotice.hidden=false; loginPanel.hidden=true; return;
  }
  const client=window.supabase.createClient(cfg.supabaseUrl,cfg.supabaseAnonKey);
  let products=[], existingImages=[], selectedFiles=[];
  const fields={id:"productId",sku:"productSku",name:"productName",category:"productCategory",price:"productPrice",original_price:"productMrp",description:"productDescription",details:"productDetails",material:"productMaterial",colour:"productColour",size:"productSize",tags:"productTags",in_stock:"productStock",featured:"productFeatured"};
  const value=id=>$(id).value.trim();
  function setSignedIn(user){
    loginPanel.hidden=!!user||recoveryMode;
    dashboard.hidden=!user||recoveryMode;
    recoveryPanel.hidden=!recoveryMode;
    $("signOutBtn").hidden=!user||recoveryMode;
  }
  async function checkAdmin(){
    if(recoveryMode){setSignedIn(null);return;}
    const {data:{session}}=await client.auth.getSession();
    if(!session){setSignedIn(null);return;}
    const {data,error}=await client.from("admin_users").select("user_id").eq("user_id",session.user.id).maybeSingle();
    if(error){
      console.error("SAJNAARA admin access check failed:",error);
      setSignedIn(null);
      message("loginMessage","Could not verify admin access: "+error.message+" (code: "+(error.code||"unknown")+"). Check the admin_users SELECT permission / RLS policy in Supabase.",true);
      return;
    }
    if(!data){
      setSignedIn(null);
      message("loginMessage","This signed-in account is not authorised to manage the catalogue. The admin_users record was not visible to this session.",true);
      return;
    }
    setSignedIn(session.user); await loadProducts();
  }
  async function loadProducts(){
    message("dashboardMessage","Loading products…");
    const {data,error}=await client.from("products").select("*").order("created_at",{ascending:false});
    if(error){message("dashboardMessage",error.message,true);return;}
    products=data||[]; $("productCount").textContent=products.length;
    $("productList").innerHTML=products.length?products.map(p=>{
      const img=p.images&&p.images[0]||"";
      const state=p.is_sample!==false?"Sample":(p.is_active?"Active":"Archived")+(p.is_orderable?" · Orderable":" · Not orderable");
      return '<article class="admin-product"><img src="'+escapeAttr(img||"assets/icons/favicon.svg")+'" alt="" loading="lazy"><div><h3>'+escapeHtml(p.name)+'</h3><p>SKU: '+escapeHtml(p.sku)+' · '+escapeHtml(p.category)+' · ₹'+Number(p.price).toLocaleString("en-IN")+'</p><p>'+(p.in_stock?"In stock":"Out of stock")+(p.featured?" · Homepage featured":"")+' · '+escapeHtml(state)+'</p></div><div class="admin-product-actions"><button class="button button-quiet" data-edit="'+escapeAttr(p.id)+'">Edit</button><button class="button button-quiet" data-delete="'+escapeAttr(p.id)+'">Delete</button></div></article>';
    }).join(""):'<div class="admin-notice"><h2>No products yet</h2><p>Add your first product. It will be saved in your catalogue database.</p></div>';
    message("dashboardMessage","");
  }
  function escapeHtml(s){return String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
  const escapeAttr=escapeHtml;
  function preview(){
    $("imagePreview").innerHTML=existingImages.map((url,i)=>'<figure><img src="'+escapeAttr(url)+'" alt="Existing product photo"><button type="button" data-remove-existing="'+i+'" aria-label="Remove photo">×</button></figure>').join("")+
      selectedFiles.map((file,i)=>'<figure><img src="'+URL.createObjectURL(file)+'" alt="New product photo"><button type="button" data-remove-file="'+i+'" aria-label="Remove photo">×</button></figure>').join("");
  }
  function openForm(p){
    form.reset(); existingImages=p?(p.images||[]).slice():[]; selectedFiles=[];
    $("formHeading").textContent=p?"Edit product":"Add product";
    $("productId").value=p?p.id:"";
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
  async function uploadImages(id){
    const urls=existingImages.slice();
    for(let i=0;i<selectedFiles.length;i++){
      const file=selectedFiles[i];
      if(file.size>5*1024*1024) throw new Error(file.name+" is larger than 5 MB.");
      if(!/^image\/(jpeg|png|webp)$/.test(file.type)) throw new Error("Use JPG, PNG or WebP images only.");
      const ext=file.type==="image/png"?"png":file.type==="image/webp"?"webp":"jpg";
      const path=id+"/"+Date.now()+"-"+i+"."+ext;
      const {error}=await client.storage.from(cfg.storageBucket||"product-images").upload(path,file,{upsert:false,contentType:file.type});
      if(error) throw error;
      const {data}=client.storage.from(cfg.storageBucket||"product-images").getPublicUrl(path);
      urls.push(data.publicUrl);
    }
    return urls;
  }
  function slug(s){return String(s).toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,45);}
  async function saveProduct(e){
    e.preventDefault(); const btn=$("saveProductBtn"); btn.disabled=true; message("formMessage","Saving product…");
    try{
      const sku=value("productSku");
      const id=value("productId")||slug(sku);
      if(!id) throw new Error("Enter a valid SKU / product code.");
      const verified=$("productVerified").checked;
      const active=$("productActive").checked;
      const orderable=$("productOrderable").checked;
      if(orderable&&(!verified||!active)) throw new Error("Verify the real product and make it active before marking it orderable.");
      if(orderable&&!$("productStock").checked) throw new Error("A product must be in stock before it can be marked orderable.");
      const images=await uploadImages(id);
      const payload={id,sku,name:value("productName"),category:value("productCategory"),price:Number(value("productPrice")),original_price:Number(value("productMrp"))||0,description:value("productDescription"),details:value("productDetails"),material:value("productMaterial"),colour:value("productColour"),size:value("productSize"),tags:value("productTags").split(",").map(x=>x.trim()).filter(Boolean),images,in_stock:$("productStock").checked,is_sample:!verified,is_active:active,is_orderable:orderable,featured:$("productFeatured").checked,date_added:new Date().toISOString().slice(0,10),updated_at:new Date().toISOString()};
      if(payload.original_price<=payload.price) payload.original_price=0;
      const {error}=await client.from("products").upsert(payload,{onConflict:"id"});
      if(error) throw error;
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
  $("imagePreview").addEventListener("click",e=>{
    const a=e.target.closest("[data-remove-existing]"),b=e.target.closest("[data-remove-file]");
    if(a){existingImages.splice(Number(a.dataset.removeExisting),1);preview();}
    if(b){selectedFiles.splice(Number(b.dataset.removeFile),1);preview();}
  });
  $("productList").addEventListener("click",async e=>{
    const edit=e.target.closest("[data-edit]"),del=e.target.closest("[data-delete]");
    if(edit){const p=products.find(x=>x.id===edit.dataset.edit);if(p)openForm(p);}
    if(del){const p=products.find(x=>x.id===del.dataset.delete);if(!p||!confirm('Delete "'+p.name+'" from the catalogue?'))return;
      const {error}=await client.from("products").delete().eq("id",p.id);
      if(error)message("dashboardMessage",error.message,true);else await loadProducts();
    }
  });
  setSignedIn(null);
  checkAdmin();
})();