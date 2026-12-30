(() => {
  "use strict";

  const config = window.KANGNAARA_STAGING;
  const publishing = window.KANGNAARA_PUBLISHING;
  let sdk = window.supabase;
  const body = document.body;
  const authGate = document.getElementById("authGate");
  const signInForm = document.getElementById("signInForm");
  const mfaPanel = document.getElementById("mfaPanel");
  const authError = document.getElementById("authError");
  const authTitle = document.getElementById("authTitle");
  const authDescription = document.getElementById("authDescription");
  const connectionStatus = document.getElementById("connectionStatus");
  const productForm = document.getElementById("productForm");
  const productMessage = document.getElementById("productMessage");
  const productsTableBody = document.getElementById("productsTableBody");
  const productSearch = document.getElementById("productSearch");
  const productsMetric = document.getElementById("productsMetric");
  let selectedProductImageFiles = [];
  const newProductImageInput = productForm.querySelector('[name="images"]');
  const newProductImagePreviews = document.getElementById("newProductImagePreviews");

  let newProductPreviewUrls = [];
  function renderNewProductImagePreviews() {
    newProductPreviewUrls.forEach(url => URL.revokeObjectURL(url));
    newProductPreviewUrls = [];
    newProductImagePreviews.innerHTML = selectedProductImageFiles.map((file,index) => {
      const url=URL.createObjectURL(file);
      newProductPreviewUrls.push(url);
      return '<div class="new-image-preview"><img src="'+url+'" alt="Selected product photo '+(index+1)+'"><button class="remove-image-cross" type="button" data-remove-new-image="'+index+'" aria-label="Remove photo '+(index+1)+'" title="Remove photo">×</button><span>'+escapeHtml(file.name)+'</span></div>';
    }).join("");
  }

  newProductImageInput.addEventListener("change", () => {
    selectedProductImageFiles=[...newProductImageInput.files].filter(file=>file.size>0);
    renderNewProductImagePreviews();
  });

  newProductImagePreviews.addEventListener("click", event => {
    const button=event.target.closest("[data-remove-new-image]");
    if(!button) return;
    selectedProductImageFiles.splice(Number(button.dataset.removeNewImage),1);
    const transfer=new DataTransfer();
    selectedProductImageFiles.forEach(file=>transfer.items.add(file));
    newProductImageInput.files=transfer.files;
    renderNewProductImagePreviews();
  });


  const navButtons = [...document.querySelectorAll("[data-view]")];
  const views = [...document.querySelectorAll(".view")];
  const crumb = document.getElementById("crumbLabel");
  const sidebar = document.getElementById("sidebar");
  const labels = {overview:"Overview",products:"Products",clearance:"Clearance Corner",orders:"Orders",inventory:"Inventory",staff:"Staff access",team:"Our Team",settings:"Settings",excel:"Excel & exports"};
  let permittedViews = new Set(Object.keys(labels));
  let client = null;
  let pendingFactorId = null;
  let mfaMode = "enroll";
  let allProducts = [];
  let currentRole = "owner";

  function showView(name) {
    if (!labels[name] || !permittedViews.has(name)) return;
    views.forEach(view => view.classList.toggle("active", view.id === "view-" + name));
    document.querySelectorAll(".nav-link").forEach(button => {
      const active = button.dataset.view === name;
      button.classList.toggle("active", active);
      if (active) button.setAttribute("aria-current", "page");
      else button.removeAttribute("aria-current");
    });
    crumb.textContent = labels[name];
    sidebar.classList.remove("open");
    window.scrollTo({top:0,behavior:"smooth"});
  }

  navButtons.forEach(button => button.addEventListener("click", () => showView(button.dataset.view)));
  // Delegate export clicks because the module markup is rendered after sign-in.
  document.addEventListener("click", event => {
    const exportButton = event.target.closest("[data-export]");
    if (exportButton) exportExcelData(exportButton.dataset.export);
  });
  document.getElementById("mobileMenu").addEventListener("click", () => sidebar.classList.toggle("open"));
  document.addEventListener("keydown", event => {
    if (event.key === "Escape") sidebar.classList.remove("open");
  });

  function setAuthError(message = "") {
    authError.textContent = message;
  }

  async function publishToProduction(action, payload) {
    if (!publishing || !publishing.url || !publishing.publishableKey) {
      throw new Error("Live publishing is not configured.");
    }
    const {data: sessionData, error: sessionError} = await client.auth.getSession();
    if (sessionError) throw sessionError;
    const accessToken = sessionData?.session?.access_token;
    if (!accessToken) throw new Error("Your secure Staging session expired. Sign in again.");
    const headers = {
      "apikey": publishing.publishableKey,
      "Authorization": "Bearer " + accessToken
    };
    const isFormData = payload instanceof FormData;
    if (!isFormData) headers["Content-Type"] = "application/json";
    const response = await fetch(publishing.url.replace(/\/+$/, "") + "/functions/v1/admin-publish-product", {
      method: "POST",
      headers,
      body: isFormData ? payload : JSON.stringify({action, ...payload})
    });
    let result = {};
    try { result = await response.json(); } catch (_) {}
    if (!response.ok || !result.ok) {
      throw new Error(result.error || "The live website could not be updated (" + response.status + ").");
    }
    return result;
  }

  function applyRoleAccess() {
    const roleViews = {
      owner: ["overview","products","clearance","orders","inventory","staff","settings","excel", "team"],
      ceo: ["overview","products","clearance","orders","inventory","staff","settings","excel", "team"],
      manager: ["overview","products","clearance","orders","inventory","excel", "team"],
      label_manager: ["overview","products","orders", "team"],
      excel_manager: ["overview","excel", "team"],
      packing_manager: ["overview","orders", "team"],
      staff: ["overview","products","orders", "team"]
    };
    permittedViews = new Set(roleViews[currentRole] || ["overview"]);
    document.querySelectorAll(".nav-link[data-view]").forEach(button => {
      button.hidden = !permittedViews.has(button.dataset.view);
    });
    const editor = document.querySelector("#productForm")?.closest(".product-editor");
    if (editor) editor.hidden = !["owner","ceo","manager"].includes(currentRole);
    const clearancePanel = document.querySelector(".clearance-admin-panel");
    if (clearancePanel) clearancePanel.hidden = !["owner","ceo","manager"].includes(currentRole);
    const productList = document.querySelector("#view-products .product-list-panel");
    if (productList) productList.hidden = !["owner","ceo","manager","label_manager","staff"].includes(currentRole);
    if (!permittedViews.has(crumb.textContent.toLowerCase())) showView("overview");
  }

  function csvCell(value) {
    const text = value == null ? "" : String(value);
    return '"' + text.replace(/"/g, '""') + '"';
  }

  async function exportExcelData(kind) {
    const configs = {
      products: {table:"products", columns:["sku","name","category","price","original_price","stock_quantity","in_stock","is_active"], file:"kangnaara-products.csv"},
      orders: {table:"orders", columns:["order_number","customer_name","customer_phone","shipping_address","total","payment_status","status","created_at"], file:"kangnaara-orders.csv"},
      stock: {table:"products", columns:["sku","name","stock_quantity","low_stock_threshold","in_stock"], file:"kangnaara-stock.csv"}
    };
    const config = configs[kind];
    if (!config) return;
    const message = document.getElementById("excelMessage");
    try {
      if (!client) throw new Error("Sign in to the Admin workspace before exporting.");
      let rows;
      if (kind === "products" || kind === "stock") {
        const live = await publishToProduction("list", {});
        rows = (live.products || []).map(product => Object.fromEntries(config.columns.map(key => [key, product[key]])));
      } else {
        const result = await client.from(config.table).select(config.columns.join(",")).limit(5000);
        if (result.error) throw result.error;
        rows = result.data || [];
      }
      const csv = [config.columns.map(csvCell).join(","), ...rows.map(row => config.columns.map(key => csvCell(row[key])).join(","))].join("\r\n");
      const blob = new Blob(["\ufeff", csv], {type:"text/csv;charset=utf-8"});
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = config.file;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      message.textContent = rows.length + " rows exported. Open the CSV in Excel.";
      message.classList.remove("error");
    } catch (error) {
      message.textContent = error.message || "Export failed.";
      message.classList.add("error");
    }
  }

  function showAuthGate() {
    body.classList.add("is-locked");
    authGate.hidden = false;
    connectionStatus.innerHTML = "<i></i> STAGING LOCKED";
  }

  function showWorkspace(user) {
    body.classList.remove("is-locked");
    authGate.hidden = true;
    connectionStatus.innerHTML = "<i></i> STAGING + LIVE PUBLISHING";
    const avatar = document.getElementById("signOutButton");
    avatar.textContent = (user.email || "A").slice(0, 1).toUpperCase();
    avatar.title = user.email || "Signed in";
    renderAdminModules();
    applyRoleAccess();
    loadProducts();
  }

  async function requireOwner(user) {
    const { data, error } = await client
      .from("staff_profiles")
      .select("user_id,role,is_active")
      .eq("user_id", user.id)
      .maybeSingle();
    if (error) throw error;
    if (!data || !data.is_active) {
      await client.auth.signOut();
      throw new Error("This account is not active in the KANGNAARA Staging staff list.");
    }
    currentRole = data.role;
  }

  function showMfaPanel({title, description, instruction, qr, secret, mode, factorId}) {
    mfaMode = mode;
    pendingFactorId = factorId;
    signInForm.hidden = true;
    mfaPanel.hidden = false;
    authTitle.textContent = title;
    authDescription.textContent = description;
    document.getElementById("mfaInstruction").textContent = instruction;
    const qrImage = document.getElementById("mfaQr");
    const secretWrap = document.getElementById("mfaSecretWrap");
    if (qr) {
      qrImage.src = qr;
      qrImage.hidden = false;
    } else {
      qrImage.removeAttribute("src");
      qrImage.hidden = true;
    }
    if (secret) {
      document.getElementById("mfaSecret").textContent = secret;
      secretWrap.hidden = false;
    } else {
      secretWrap.hidden = true;
    }
    document.getElementById("mfaCode").value = "";
    setAuthError("");
  }

  async function beginMfa(user) {
    const { data: assurance, error: assuranceError } =
      await client.auth.mfa.getAuthenticatorAssuranceLevel();
    if (assuranceError) throw assuranceError;

    if (assurance.currentLevel === "aal2") {
      await requireOwner(user);
      showWorkspace(user);
      return;
    }

    const { data: factors, error: factorsError } = await client.auth.mfa.listFactors();
    if (factorsError) throw factorsError;
    const verifiedFactor = (factors.totp || []).find(factor => factor.status === "verified");

    if (verifiedFactor) {
      showMfaPanel({
        title: "Verify your sign-in",
        description: "Your authenticator is enrolled. Enter its current six-digit code.",
        instruction: "Open your authenticator app and enter the current code.",
        mode: "challenge",
        factorId: verifiedFactor.id
      });
      return;
    }

    const { data: enrollment, error: enrollmentError } = await client.auth.mfa.enroll({
      factorType: "totp",
      friendlyName: "KANGNAARA Staging Admin"
    });
    if (enrollmentError) throw enrollmentError;

    showMfaPanel({
      title: "Secure your admin account",
      description: "MFA is required before product data can be managed.",
      instruction: "Scan this QR code in an authenticator app, then enter the six-digit code it generates.",
      qr: enrollment.totp.qr_code,
      secret: enrollment.totp.secret,
      mode: "enroll",
      factorId: enrollment.id
    });
  }

  async function finishSignIn(user) {
    // Staff profiles are protected by AAL2 RLS. Never query them before MFA.
    const { data: assurance, error } = await client.auth.mfa.getAuthenticatorAssuranceLevel();
    if (error) throw error;
    if (assurance.currentLevel !== "aal2") {
      await beginMfa(user);
      return;
    }
    await requireOwner(user);
    showWorkspace(user);
  }

  signInForm.addEventListener("submit", async event => {
    event.preventDefault();
    setAuthError("");
    const button = signInForm.querySelector("button[type=submit]");
    button.disabled = true;
    button.textContent = "Signing in…";
    try {
      if (!client) throw new Error("The Staging connection is not ready. Reload the page and wait for the connection message before signing in.");
      const email = document.getElementById("signInEmail").value.trim();
      const password = document.getElementById("signInPassword").value;
      const { data, error } = await client.auth.signInWithPassword({email, password});
      if (error) throw error;
      await finishSignIn(data.user);
    } catch (error) {
      setAuthError(error.message || "Sign-in failed. Check your credentials and try again.");
    } finally {
      button.disabled = false;
      button.textContent = "Sign in securely";
    }
  });

  document.getElementById("verifyMfa").addEventListener("click", async () => {
    setAuthError("");
    const button = document.getElementById("verifyMfa");
    const code = document.getElementById("mfaCode").value.replace(/\D/g, "");
    if (!/^\d{6}$/.test(code)) {
      setAuthError("Enter the six-digit code from your authenticator app.");
      return;
    }
    button.disabled = true;
    button.textContent = "Verifying…";
    try {
      if (!pendingFactorId) throw new Error("The MFA challenge expired. Sign in again.");
      const { data: challenge, error: challengeError } =
        await client.auth.mfa.challenge({factorId: pendingFactorId});
      if (challengeError) throw challengeError;
      const { error: verifyError } = await client.auth.mfa.verify({
        factorId: pendingFactorId,
        challengeId: challenge.id,
        code
      });
      if (verifyError) throw verifyError;
      const { data: sessionData, error: sessionError } = await client.auth.getUser();
      if (sessionError) throw sessionError;
      const { data: assurance, error: assuranceError } =
        await client.auth.mfa.getAuthenticatorAssuranceLevel();
      if (assuranceError) throw assuranceError;
      if (assurance.currentLevel !== "aal2") {
        throw new Error("MFA verification did not reach the required security level. Try again.");
      }
      // Only now is staff_profiles readable under the Staging AAL2 policy.
      await requireOwner(sessionData.user);
      showWorkspace(sessionData.user);
    } catch (error) {
      setAuthError(error.message || "MFA verification failed.");
    } finally {
      button.disabled = false;
      button.textContent = "Verify and continue";
    }
  });

  async function loadProducts() {
    productsTableBody.innerHTML = '<tr><td colspan="4">Loading products…</td></tr>';
    try {
      // Import any eligible products created by the older Staging-first flow.
      // The Production function skips IDs already present, so this is safe to repeat.
      await publishToProduction("migrate-staging", {});
      const result = await publishToProduction("list", {});
      allProducts = result.products || [];
    } catch (error) {
      productsTableBody.innerHTML = '<tr><td colspan="4">Could not load the Production catalogue.</td></tr>';
      productMessage.textContent = error.message;
      return;
    }
    productsMetric.textContent = String(allProducts.length);
    renderProducts();
    refreshImageProductOptions();
    renderClearanceAdmin();
  }

  function renderProducts() {
    const term = (productSearch.value || "").trim().toLowerCase();
    const filtered = allProducts.filter(product =>
      product.name.toLowerCase().includes(term) || product.sku.toLowerCase().includes(term)
    );
    if (!filtered.length) {
      productsTableBody.innerHTML = '<tr><td colspan="4">No products found. Add your first product using the form.</td></tr>';
      return;
    }
    productsTableBody.innerHTML = filtered.map(product => {
      const status = product.is_sample ? "Draft" : (product.is_active ? "Published" : "Inactive");
      const statusClass = product.is_sample ? "draft" : (product.is_active ? "published" : "inactive");
      return '<tr>' +
        '<td><strong>' + escapeHtml(product.name) + '</strong><small>' + escapeHtml(product.category) + '</small></td>' +
        '<td>' + escapeHtml(product.sku) + '</td>' +
        '<td>₹' + Number(product.price).toLocaleString("en-IN") + '</td>' +
        '<td><span class="product-status ' + statusClass + '">' + status + '</span>' +
        (product.is_active ? ' <button class="text-button" type="button" data-archive="' + escapeHtml(product.id) + '">Archive</button>' : '') +
        '</td></tr>';
    }).join("");
  }

  function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => ({
      "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
    })[character]);
  }

  productSearch.addEventListener("input", renderProducts);
  const clearanceForm = document.getElementById("clearanceForm");
  const clearanceProduct = document.getElementById("clearanceProduct");
  function localDateTime(value) {
    if (!value) return "";
    const d = new Date(value);
    const local = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
    return local.toISOString().slice(0,16);
  }
  function renderClearanceAdmin() {
    if (!clearanceProduct) return;
    const selected = clearanceProduct.value;
    clearanceProduct.innerHTML = '<option value="">Choose a product</option>' + allProducts
      .filter(product => !product.is_sample && product.is_active)
      .map(product => '<option value="' + escapeHtml(product.id) + '">' + escapeHtml(product.name) + ' (' + escapeHtml(product.sku) + ')</option>').join("");
    if (allProducts.some(product => product.id === selected)) clearanceProduct.value = selected;
    const body = document.getElementById("clearanceAdminBody");
    const offers = allProducts.filter(product => product.clearance_enabled);
    body.innerHTML = offers.length ? offers.map(product => {
      const start = Date.parse(product.clearance_starts_at), end = Date.parse(product.clearance_ends_at), now = Date.now();
      const status = end <= now ? "Expired" : start > now ? "Scheduled" : "Active";
      return '<tr><td><b>' + escapeHtml(product.name) + '</b><small>' + escapeHtml(product.sku) + '</small></td><td>₹' + Number(product.clearance_price||0).toLocaleString("en-IN") + '</td><td>' + escapeHtml(new Date(product.clearance_starts_at).toLocaleString("en-IN")) + '<small>to ' + escapeHtml(new Date(product.clearance_ends_at).toLocaleString("en-IN")) + '</small></td><td>' + status + ' <button class="text-button" type="button" data-disable-clearance="' + escapeHtml(product.id) + '">Remove</button></td></tr>';
    }).join("") : '<tr><td colspan="4">No clearance offers configured.</td></tr>';
  }
  clearanceProduct?.addEventListener("change", () => {
    const product = allProducts.find(item => item.id === clearanceProduct.value);
    document.getElementById("clearancePrice").value = product?.clearance_price || "";
    document.getElementById("clearanceStarts").value = product?.clearance_starts_at ? localDateTime(product.clearance_starts_at) : localDateTime(new Date().toISOString());
    document.getElementById("clearanceEnds").value = product?.clearance_ends_at ? localDateTime(product.clearance_ends_at) : "";
    document.getElementById("clearanceEnabled").checked = product?.clearance_enabled !== false;
  });
  clearanceForm?.addEventListener("submit", async event => {
    event.preventDefault();
    const id = clearanceProduct.value;
    const button = clearanceForm.querySelector("button[type=submit]");
    const product = allProducts.find(item => item.id === id);
    const starts = document.getElementById("clearanceStarts").value;
    const ends = document.getElementById("clearanceEnds").value;
    button.disabled = true;
    try {
      if (!product) throw new Error("Choose a Production product.");
      const enabled = document.getElementById("clearanceEnabled").checked;
      const price = Number(document.getElementById("clearancePrice").value);
      if (enabled && (!Number.isSafeInteger(price) || price < 1 || price >= Number(product.price))) throw new Error("Clearance price must be a whole number below the regular price.");
      if (enabled && (!starts || !ends || Date.parse(ends) <= Date.parse(starts))) throw new Error("Offer end must be later than its start.");
      const result = await publishToProduction("set-clearance", {id,enabled,price:enabled?price:0,starts_at:enabled?new Date(starts).toISOString():"",ends_at:enabled?new Date(ends).toISOString():""});
      const index = allProducts.findIndex(item => item.id === id);
      if (index >= 0) allProducts[index] = result.product;
      document.getElementById("clearanceMessage").textContent = "Clearance offer saved in Production.";
      renderClearanceAdmin();
    } catch (error) {
      document.getElementById("clearanceMessage").textContent = error.message || "Could not save clearance offer.";
    } finally { button.disabled = false; }
  });
  document.getElementById("clearanceAdminBody")?.addEventListener("click", async event => {
    const button = event.target.closest("[data-disable-clearance]");
    if (!button) return;
    button.disabled = true;
    try {
      const product = allProducts.find(item => item.id === button.dataset.disableClearance);
      if (!product) throw new Error("Product not found. Refresh the catalogue.");
      const result = await publishToProduction("set-clearance", {id:product.id,enabled:false,price:0,starts_at:"",ends_at:""});
      const index = allProducts.findIndex(item => item.id === product.id);
      if (index >= 0) allProducts[index] = result.product;
      document.getElementById("clearanceMessage").textContent = "Product removed from Clearance Corner.";
      renderClearanceAdmin();
    } catch (error) { document.getElementById("clearanceMessage").textContent = error.message || "Could not remove offer."; }
    finally { button.disabled = false; }
  });

  document.getElementById("refreshProducts").addEventListener("click", loadProducts);

  const imageProductSelect = document.getElementById("imageProductSelect");
  const currentProductImages = document.getElementById("currentProductImages");
  const additionalProductImages = document.getElementById("additionalProductImages");
  const imageManagerMessage = document.getElementById("imageManagerMessage");
  const saveProductImages = document.getElementById("saveProductImages");

  function renderImageManager() {
    const product = allProducts.find(item => item.id === imageProductSelect.value);
    if (!product) {
      currentProductImages.innerHTML = '<p class="image-manager-hint">Choose a product to view its current photos.</p>';
      return;
    }
    const images = Array.isArray(product.images) ? product.images : [];
    currentProductImages.innerHTML = images.length ? images.map((url,index) =>
      '<label class="image-preview"><img src="' + escapeHtml(url) + '" alt="Product photo ' + (index+1) + '" loading="lazy"><span><input type="checkbox" data-remove-image="' + index + '"> Remove photo</span></label>'
    ).join("") : '<p class="image-manager-hint">This product has no photos yet. Add some below.</p>';
  }

  function refreshImageProductOptions() {
    const selected = imageProductSelect.value;
    imageProductSelect.innerHTML = '<option value="">Select a product</option>' + allProducts.map(product =>
      '<option value="' + escapeHtml(product.id) + '">' + escapeHtml(product.name) + ' (' + escapeHtml(product.sku) + ')</option>'
    ).join("");
    if (allProducts.some(product => product.id === selected)) imageProductSelect.value = selected;
    renderImageManager();
  }

  imageProductSelect.addEventListener("change", () => {
    imageManagerMessage.textContent = "";
    additionalProductImages.value = "";
    renderImageManager();
  });

  saveProductImages.addEventListener("click", async () => {
    const product = allProducts.find(item => item.id === imageProductSelect.value);
    if (!product) { imageManagerMessage.textContent = "Select a product first."; return; }
    const existing = Array.isArray(product.images) ? product.images : [];
    const removed = [...currentProductImages.querySelectorAll("[data-remove-image]:checked")].map(input => Number(input.dataset.removeImage));
    const keepImages = existing.filter((_,index) => !removed.includes(index));
    const files = [...(additionalProductImages.files || [])].filter(file => file && file.size > 0);
    if (keepImages.length + files.length > 5) {
      imageManagerMessage.textContent = "A product can have at most five photos. Remove a photo or choose fewer new ones.";
      return;
    }
    if (files.some(file => !["image/jpeg","image/png","image/webp"].includes(file.type) || file.size > 5*1024*1024)) {
      imageManagerMessage.textContent = "Use JPG, PNG or WebP photos, up to 5 MB each.";
      return;
    }
    if (!removed.length && !files.length) {
      imageManagerMessage.textContent = "No photo changes to save.";
      return;
    }
    saveProductImages.disabled = true;
    saveProductImages.textContent = "Saving photos…";
    imageManagerMessage.textContent = "";
    try {
      const request = new FormData();
      request.append("action","update-images");
      request.append("product_id",product.id);
      request.append("keep_images",JSON.stringify(keepImages));
      files.forEach(file => request.append("images",file,file.name));
      await publishToProduction("update-images",request);
      additionalProductImages.value = "";
      imageManagerMessage.textContent = "Product photos updated in Production and on the live catalogue.";
      await loadProducts();
      imageProductSelect.value = product.id;
      renderImageManager();
    } catch(error) {
      imageManagerMessage.textContent = error.message || "Could not update product photos.";
    } finally {
      saveProductImages.disabled = false;
      saveProductImages.textContent = "Save photo changes";
    }
  });


  productsTableBody.addEventListener("click", async event => {
    const button = event.target.closest("[data-archive]");
    if (!button) return;
    const id = button.dataset.archive;
    button.disabled = true;
    try {
      await publishToProduction("archive", {id});
      productMessage.textContent = "Product archived from the Production catalogue.";
    } catch (error) {
      productMessage.textContent = "Production archive failed. " + (error.message || "");
      button.disabled = false;
      return;
    }
    await loadProducts();
  });

  productForm.addEventListener("submit", async event => {
    event.preventDefault();
    productMessage.textContent = "";
    const saveButton = document.getElementById("saveProduct");
    saveButton.disabled = true;
    saveButton.textContent = "Saving product…";
    const form = new FormData(productForm);
    const sku = String(form.get("sku") || "").trim().toUpperCase();
    const name = String(form.get("name") || "").trim();
    const id = sku.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    const files = selectedProductImageFiles.filter(file => file && file.size > 0);
    try {
      if (!id) throw new Error("Enter a valid SKU.");
      if (files.length > 5) throw new Error("A product can have at most five images.");
      if (files.some(file => !["image/jpeg","image/png","image/webp"].includes(file.type))) {
        throw new Error("Only JPG, PNG and WebP images are accepted.");
      }
      if (files.some(file => file.size > 5 * 1024 * 1024)) {
        throw new Error("Each product image must be 5 MB or smaller.");
      }
      const price = Number(form.get("price"));
      const originalPrice = Number(form.get("original_price") || 0);
      if (!Number.isInteger(price) || price <= 0) throw new Error("Selling price must be a positive whole number.");
      if (!Number.isInteger(originalPrice) || originalPrice < 0) throw new Error("MRP must be a non-negative whole number.");

      const product = {
        id, sku, name,
        category:String(form.get("category")),
        price,
        original_price:originalPrice,
        description:String(form.get("description") || "").trim(),
        details:String(form.get("details") || "").trim(),
        material:String(form.get("material") || "").trim(),
        colour:String(form.get("colour") || "").trim(),
        size:String(form.get("size") || "").trim(),
        tags:String(form.get("tags") || "").split(",").map(tag => tag.trim()).filter(Boolean),
        images:[],
        in_stock:form.get("in_stock") === "on",
        is_sample:false,
        is_active:true,
        is_orderable:false,
        featured:form.get("featured") === "on",
        date_added:new Date().toISOString().slice(0,10)
      };
      const request = new FormData();
      request.append("action", "publish");
      request.append("product", JSON.stringify(product));
      files.forEach(file => request.append("images", file, file.name));
      await publishToProduction("publish", request);

      productForm.reset();
      selectedProductImageFiles = [];
      newProductImagePreviews.innerHTML = "";
      productForm.querySelector('[name="in_stock"]').checked = true;
      productForm.querySelector('[name="original_price"]').value = "0";
      productMessage.textContent = "Saved directly to Production. This product is now on the live KANGNAARA website. Customer ordering remains disabled.";
      await loadProducts();
    } catch (error) {
      productMessage.textContent = error.message || "Could not save product to Production.";
    } finally {
      saveButton.disabled = false;
      saveButton.textContent = "Publish to live website";
    }
  });

  document.getElementById("signOutButton").addEventListener("click", async () => {
    await client.auth.signOut();
    allProducts = [];
    showAuthGate();
    signInForm.hidden = false;
    mfaPanel.hidden = true;
    authTitle.textContent = "Owner sign in";
    authDescription.textContent = "Sign in securely to manage the KANGNAARA catalogue and publish products to the live website.";
  });

  const date = new Intl.DateTimeFormat("en-IN", {weekday:"long",day:"numeric",month:"long",year:"numeric"});
  document.getElementById("todayLabel").textContent = date.format(new Date());

  async function ensureSupabaseSdk() {
    if (window.supabase && typeof window.supabase.createClient === "function") {
      return window.supabase;
    }
    const fallback = document.createElement("script");
    fallback.src = "https://unpkg.com/@supabase/supabase-js@2/dist/umd/supabase.js";
    fallback.async = true;
    await new Promise((resolve, reject) => {
      fallback.onload = resolve;
      fallback.onerror = () => reject(new Error("The Supabase library could not load from either CDN. Check your internet connection or content blocker, then reload this page."));
      document.head.appendChild(fallback);
    });
    if (!window.supabase || typeof window.supabase.createClient !== "function") {
      throw new Error("The Supabase library loaded, but its client API was unavailable. Reload the dashboard and try again.");
    }
    return window.supabase;
  }

  async function init() {
    const signInButton = signInForm.querySelector('button[type="submit"]');
    signInButton.disabled = true;
    if (!config || !config.url || !config.publishableKey) {
      showAuthGate();
      setAuthError("The Staging configuration is missing. Reload the dashboard or contact the site administrator.");
      return;
    }
    try {
      sdk = await ensureSupabaseSdk();
    } catch (loadError) {
      showAuthGate();
      setAuthError(loadError.message);
      return;
    }
    client = sdk.createClient(config.url, config.publishableKey, {
      auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}
    });
    signInButton.disabled = false;
    const {data:{session},error} = await client.auth.getSession();
    if (error) {
      showAuthGate();
      setAuthError(error.message);
      return;
    }
    if (!session) {
      showAuthGate();
      return;
    }
    try {
      await finishSignIn(session.user);
    } catch (authError) {
      showAuthGate();
      setAuthError(authError.message || "Your Staging session could not be verified.");
    }
  }


  let modulesReady=false;
  const modMsg=(id,s,bad)=>{const n=document.getElementById(id);if(n){n.textContent=s;n.style.color=bad?"#a4473d":"";}};
  const modUser=async()=>{const r=await client.auth.getUser();if(r.error)throw r.error;return r.data.user.id;};
  function renderAdminModules(){
    if(modulesReady)return;modulesReady=true;
    document.getElementById("view-orders").innerHTML='<div class="page-heading"><div><p class="eyebrow">SALES OPERATIONS</p><h1>Orders</h1><p class="subheading">Track WhatsApp and manually received orders. No online checkout or gateway.</p></div><button class="secondary-button" id="ordersRefresh">Refresh</button></div><section class="module-panel" id="orderIssuesPanel"><h2>Needs attention</h2><p class="subheading">Orders marked new, cancelled or returned, plus orders missing a shipping address.</p><div id="orderIssues" class="issue-list">Loading operational checks…</div></section><section class="module-panel"><h2>Record an order</h2><form id="ordersForm" class="module-form"><div class="form-grid"><label>Customer name<input name="customer_name" required></label><label>Phone<input name="customer_phone" required></label><label>Email<input name="customer_email" type="email"></label><label>Source<select name="source"><option value="whatsapp">WhatsApp</option><option value="manual">Manual</option><option value="website">Website enquiry</option></select></label><label>Total ₹<input name="total" type="number" min="0" step=".01" required></label><label>Payment status<select name="payment_status"><option value="unpaid">Unpaid</option><option value="cod">COD</option><option value="paid">Paid</option><option value="refunded">Refunded</option></select></label></div><label>Shipping address<textarea name="shipping_address"></textarea></label><label>Notes<textarea name="notes"></textarea></label><button class="primary-button">Save Staging order</button><p class="form-message" id="ordersMessage"></p></form></section><section class="module-panel"><h2>Order ledger</h2><input id="ordersSearch" class="module-search" placeholder="Search customer, phone or order"><div class="table-wrap"><table class="module-table"><thead><tr><th>Order</th><th>Customer</th><th>Total</th><th>Payment</th><th>Status</th><th>Date</th></tr></thead><tbody id="ordersBody"></tbody></table></div></section>';
    document.getElementById("view-inventory").innerHTML='<div class="page-heading"><div><p class="eyebrow">STOCK CONTROL</p><h1>Inventory</h1><p class="subheading">Track stock received, sold, returned, damaged and corrected.</p></div><button class="secondary-button" id="stockRefresh">Refresh</button></div><section class="module-panel"><div class="metric-grid" id="stockMetrics"></div></section><section class="module-panel"><h2>Record stock movement</h2><form id="stockForm" class="module-form"><div class="form-grid"><label>Product<select name="product_id" id="stockProduct"></select></label><label>Reason<select name="reason"><option value="purchase">Stock received</option><option value="return">Customer return</option><option value="sale">Sale</option><option value="damage">Damaged</option><option value="correction">Correction</option><option value="opening_stock">Opening stock</option></select></label><label>Direction<select name="direction"><option value="increase">Increase</option><option value="decrease">Decrease</option></select></label><label>Quantity<input name="quantity" type="number" min="1" step="1" required></label><label>Reference<input name="reference"></label></div><label>Notes<textarea name="notes"></textarea></label><button class="primary-button">Save stock movement</button><p class="form-message" id="stockMessage"></p></form></section><section class="module-panel"><h2>Current stock</h2><div class="table-wrap"><table class="module-table"><thead><tr><th>Product</th><th>SKU</th><th>On hand</th><th>Alert at</th><th>Status</th></tr></thead><tbody id="stockBody"></tbody></table></div></section><section class="module-panel"><h2>Recent movements</h2><div class="table-wrap"><table class="module-table"><thead><tr><th>Product</th><th>Change</th><th>Reason</th><th>Date</th></tr></thead><tbody id="movementBody"></tbody></table></div></section>';
    document.getElementById("view-staff").innerHTML='<div class="page-heading"><div><p class="eyebrow">PEOPLE & PERMISSIONS</p><h1>Staff</h1><p class="subheading">Owner manages team access and roles.</p></div><button class="secondary-button" id="staffRefresh">Refresh</button></div><section class="notice"><span class="notice-icon">i</span><div><b>Auth account required first.</b><p>Create/invite a user in Staging Auth, then enter their exact Auth UUID below. No service-role key is exposed in this browser.</p></div></section><section class="module-panel"><h2>Add existing Auth user</h2><form id="staffForm" class="module-form"><div class="form-grid"><label>Auth user UUID<input name="user_id" required></label><label>Email<input name="email" type="email" required></label><label>Display name<input name="display_name"></label><label>Role<select name="role"><option value="ceo">CEO</option><option value="label_manager">Label & issue manager</option><option value="excel_manager">Excel manager</option><option value="packing_manager">Packing manager</option><option value="manager">Operations manager</option><option value="staff">General staff (legacy)</option></select></label></div><button class="primary-button">Add staff member</button><p class="form-message" id="staffMessage"></p></form></section><section class="module-panel"><h2>Team access</h2><div class="table-wrap"><table class="module-table"><thead><tr><th>Person</th><th>Role</th><th>Status</th><th>Action</th></tr></thead><tbody id="staffBody"></tbody></table></div></section>';
    document.getElementById("view-excel").innerHTML='<div class="page-heading"><div><p class="eyebrow">REPORTING</p><h1>Excel & exports</h1><p class="subheading">Download clean CSV files that open directly in Microsoft Excel.</p></div></div><section class="notice"><span class="notice-icon">i</span><div><b>Read-only reporting access</b><p>Exports use the current Staging data. They do not edit the catalogue or orders.</p></div></section><section class="module-panel"><h2>Download spreadsheets</h2><div class="form-grid"><button class="secondary-button" data-export="products" type="button">Export product catalogue</button><button class="secondary-button" data-export="orders" type="button">Export orders</button><button class="secondary-button" data-export="stock" type="button">Export stock report</button></div><p class="form-message" id="excelMessage" role="status"></p></section>';

    document.getElementById("view-settings").innerHTML='<div class="page-heading"><div><p class="eyebrow">CONFIGURATION</p><h1>Settings</h1><p class="subheading">Staging workspace settings only. Live storefront is unchanged.</p></div><button class="secondary-button" id="settingsRefresh">Refresh</button></div><section class="notice"><span class="notice-icon">i</span><div><b>Production is isolated.</b><p>These settings do not change live catalogue, WhatsApp ordering or payment behavior.</p></div></section><section class="module-panel"><h2>Save a setting</h2><form id="settingsForm" class="module-form"><div class="form-grid"><label>Key<input name="key" required></label><label>JSON value<input name="value" required placeholder="true, 5, or {&quot;enabled&quot;:true}"></label></div><label>Description<input name="description"></label><button class="primary-button">Save Staging setting</button><p class="form-message" id="settingsMessage"></p></form><div class="table-wrap"><table class="module-table"><thead><tr><th>Key</th><th>Value</th><th>Description</th></tr></thead><tbody id="settingsBody"></tbody></table></div></section><section class="settings-list"><article class="setting-row"><div><b>Environment</b><small>Workspace target</small></div><span class="setting-value">Staging only</span></article><article class="setting-row"><div><b>MFA</b><small>Operations require AAL2</small></div><span class="setting-value">Required</span></article><article class="setting-row"><div><b>Online payments</b><small>Payment gateway</small></div><span class="setting-value locked">Disabled</span></article></section>';
    document.getElementById("ordersForm").closest(".module-panel").hidden = !["owner","ceo","manager"].includes(currentRole);
    document.getElementById("ordersRefresh").onclick=loadOrders;document.getElementById("ordersSearch").oninput=renderOrders;document.getElementById("ordersForm").onsubmit=saveOrder;document.getElementById("ordersBody").onchange=changeOrder;document.getElementById("ordersBody").onclick=e=>{const b=e.target.closest("[data-print-label]");if(b)printOrderLabel(b.dataset.printLabel);};
    document.getElementById("stockRefresh").onclick=loadStock;document.getElementById("stockForm").onsubmit=saveMovement;
    document.getElementById("staffRefresh").onclick=loadStaff;document.getElementById("staffForm").onsubmit=saveStaff;document.getElementById("staffBody").onchange=changeStaff;document.getElementById("staffBody").onclick=toggleStaff;
    document.getElementById("settingsRefresh").onclick=loadSettings;document.getElementById("settingsForm").onsubmit=saveSetting;
    if(permittedViews.has("orders"))loadOrders();if(permittedViews.has("inventory"))loadStock();if(permittedViews.has("staff"))loadStaff();if(permittedViews.has("settings"))loadSettings();
  }
  async function loadOrders(){const b=document.getElementById("ordersBody");if(!b)return;const r=await client.from("orders").select("id,order_number,customer_name,customer_phone,shipping_address,total,payment_status,status,created_at").order("created_at",{ascending:false}).limit(250);if(r.error){modMsg("ordersMessage",r.error.message,true);return;}window.kOrders=r.data||[];renderOrders();renderOrderIssues();}
  function renderOrderIssues(){
    const target=document.getElementById("orderIssues");if(!target)return;
    const issues=(window.kOrders||[]).filter(o=>["new","cancelled","returned"].includes(o.status)||!String(o.shipping_address||"").trim());
    target.innerHTML=issues.length?issues.map(o=>'<p><b>'+escapeHtml(o.order_number)+'</b> · '+escapeHtml(o.status)+' · '+(!String(o.shipping_address||"").trim()?"Missing shipping address":"Review order status")+'</p>').join(""):'<p>No obvious order issues found.</p>';
  }
  function printOrderLabel(orderId){
    const order=(window.kOrders||[]).find(item=>item.id===orderId);if(!order)return;
    const popup=window.open("","_blank","width=720,height=520");
    if(!popup){modMsg("ordersMessage","Allow pop-ups to print the label.",true);return;}
    popup.document.write('<!doctype html><html><head><title>KANGNAARA label '+escapeHtml(order.order_number)+'</title><style>body{font:16px Arial;padding:28px;color:#222}.label{border:2px solid #222;padding:22px;max-width:520px}.brand{font-size:22px;font-weight:bold;letter-spacing:2px}.muted{color:#555}h2{margin:22px 0 8px}p{line-height:1.45} @media print{button{display:none}}</style></head><body><div class="label"><div class="brand">KANGNAARA</div><p class="muted">JEWELLERY · SHIPPING LABEL</p><hr><h2>'+escapeHtml(order.customer_name)+'</h2><p>'+escapeHtml(order.shipping_address||"ADDRESS REQUIRED")+'</p><p>Phone: '+escapeHtml(order.customer_phone)+'</p><p>Order: '+escapeHtml(order.order_number)+'</p></div><p><button onclick="window.print()">Print label</button></p></body></html>');
    popup.document.close();popup.focus();
  }
  function renderOrders(){const b=document.getElementById("ordersBody");if(!b)return;const t=(document.getElementById("ordersSearch").value||"").toLowerCase();const a=(window.kOrders||[]).filter(o=>[o.order_number,o.customer_name,o.customer_phone].some(v=>String(v||"").toLowerCase().includes(t)));b.innerHTML=a.length?a.map(o=>'<tr><td><b>'+escapeHtml(o.order_number)+'</b></td><td>'+escapeHtml(o.customer_name)+'<small>'+escapeHtml(o.customer_phone)+'</small></td><td>₹'+Number(o.total).toLocaleString("en-IN")+'</td><td>'+escapeHtml(o.payment_status)+'</td><td>'+(currentRole==="packing_manager"?'<select class="inline-select" data-order="'+o.id+'"><option value="'+escapeHtml(o.status)+'">'+escapeHtml(o.status)+'</option><option value="packed">Mark packed</option></select>':'<span>'+escapeHtml(o.status)+'</span>')+'</td><td>'+new Date(o.created_at).toLocaleDateString("en-IN")+'</td><td>'+(["owner","ceo","label_manager","manager"].includes(currentRole)?'<button class="text-button" data-print-label="'+o.id+'">Print label</button>':'')+'</td></tr>').join(""):'<tr><td colspan=7>No Staging orders yet.</td></tr>';}
  async function saveOrder(e){e.preventDefault();const f=new FormData(e.currentTarget),total=Number(f.get("total"));if(!Number.isFinite(total)||total<0){modMsg("ordersMessage","Enter a valid total.",true);return;}const b=e.currentTarget.querySelector("button");b.disabled=true;try{const num="KNG-"+new Date().toISOString().slice(0,10).replace(/-/g,"")+"-"+Math.random().toString(36).slice(2,6).toUpperCase();const r=await client.from("orders").insert({order_number:num,customer_name:String(f.get("customer_name")).trim(),customer_phone:String(f.get("customer_phone")).trim(),customer_email:String(f.get("customer_email")||""),shipping_address:String(f.get("shipping_address")||""),source:f.get("source"),total,subtotal:total,payment_status:f.get("payment_status"),notes:String(f.get("notes")||""),created_by:await modUser()});if(r.error)throw r.error;e.currentTarget.reset();modMsg("ordersMessage","Order "+num+" saved in Staging.");await loadOrders();}catch(x){modMsg("ordersMessage",x.message,true);}finally{b.disabled=false;}}
  async function changeOrder(e){const s=e.target.closest("[data-order]");if(!s)return;if(currentRole==="packing_manager"&&s.value!=="packed"){modMsg("ordersMessage","Packing staff can only mark an order as packed.",true);await loadOrders();return;}const r=await client.from("orders").update({status:s.value,updated_at:new Date().toISOString()}).eq("id",s.dataset.order);if(r.error)modMsg("ordersMessage",r.error.message,true);else modMsg("ordersMessage","Order status updated.");}
  async function loadStock(){const b=document.getElementById("stockBody");if(!b)return;const r=await client.from("products").select("id,sku,name,stock_quantity,low_stock_threshold").order("name");if(r.error){modMsg("stockMessage",r.error.message,true);return;}const p=r.data||[],low=p.filter(x=>x.stock_quantity>0&&x.stock_quantity<=x.low_stock_threshold).length,out=p.filter(x=>x.stock_quantity===0).length,units=p.reduce((n,x)=>n+x.stock_quantity,0);document.getElementById("stockMetrics").innerHTML=[["PRODUCTS",p.length],["LOW STOCK",low],["OUT OF STOCK",out],["UNITS",units]].map(x=>'<div class="metric-card"><span>'+x[0]+'</span><strong>'+x[1]+'</strong></div>').join("");b.innerHTML=p.map(x=>'<tr><td>'+escapeHtml(x.name)+'</td><td>'+escapeHtml(x.sku)+'</td><td>'+x.stock_quantity+'</td><td>'+x.low_stock_threshold+'</td><td>'+(x.stock_quantity===0?"Out of stock":x.stock_quantity<=x.low_stock_threshold?"Low stock":"In stock")+'</td></tr>').join("")||'<tr><td colspan=5>No products.</td></tr>';document.getElementById("stockProduct").innerHTML=p.map(x=>'<option value="'+escapeHtml(x.id)+'">'+escapeHtml(x.name)+' ('+x.stock_quantity+')</option>').join("");const m=await client.from("inventory_movements").select("id,product_id,quantity_delta,reason,created_at,products(name)").order("created_at",{ascending:false}).limit(50);document.getElementById("movementBody").innerHTML=m.error?'<tr><td colspan=4>Could not load movements.</td></tr>':(m.data||[]).map(x=>'<tr><td>'+escapeHtml(x.products?.name||x.product_id)+'</td><td>'+(x.quantity_delta>0?"+":"")+x.quantity_delta+'</td><td>'+escapeHtml(x.reason)+'</td><td>'+new Date(x.created_at).toLocaleDateString("en-IN")+'</td></tr>').join("")||'<tr><td colspan=4>No movements.</td></tr>';}
  async function saveMovement(e){e.preventDefault();const f=new FormData(e.currentTarget),q=Number(f.get("quantity"));if(!Number.isInteger(q)||q<1){modMsg("stockMessage","Quantity must be a positive whole number.",true);return;}const r=await client.from("inventory_movements").insert({product_id:f.get("product_id"),quantity_delta:f.get("direction")==="increase"?q:-q,reason:f.get("reason"),reference:String(f.get("reference")||""),notes:String(f.get("notes")||""),created_by:await modUser()});if(r.error)modMsg("stockMessage",r.error.message,true);else{e.currentTarget.reset();modMsg("stockMessage","Stock updated in Staging.");await loadStock();await loadProducts();}}
  const roleLabels={owner:"Owner",ceo:"CEO",label_manager:"Label & issue manager",excel_manager:"Excel manager",packing_manager:"Packing manager",manager:"Operations manager",staff:"Staff"};
  async function loadStaff(){const b=document.getElementById("staffBody");if(!b)return;const r=await client.from("staff_profiles").select("user_id,email,display_name,role,is_active").order("created_at");if(r.error){modMsg("staffMessage",r.error.message,true);b.innerHTML='<tr><td colspan=4>Owner/CEO access required.</td></tr>';return;}b.innerHTML=(r.data||[]).map(x=>'<tr><td><b>'+escapeHtml(x.display_name||x.email)+'</b><small>'+escapeHtml(x.email)+'</small></td><td>'+(x.role==="owner"?roleLabels.owner:'<select class="inline-select" data-role="'+x.user_id+'">'+Object.entries(roleLabels).filter(([key])=>key!=="owner"&&key!=="staff").map(([key,label])=>'<option value="'+key+'" '+(x.role===key?"selected":"")+'>'+label+'</option>').join("")+'</select>')+'</td><td>'+(x.is_active?"Active":"Inactive")+'</td><td>'+(x.role==="owner"?"Protected":'<button class="text-button" data-toggle="'+x.user_id+'" data-active="'+x.is_active+'">'+(x.is_active?"Deactivate":"Reactivate")+'</button>')+'</td></tr>').join("")||'<tr><td colspan=4>No team members.</td></tr>';}
  async function saveStaff(e){e.preventDefault();const f=new FormData(e.currentTarget),id=String(f.get("user_id")).trim();if(!/^[0-9a-f-]{36}$/i.test(id)){modMsg("staffMessage","Enter a valid Auth user UUID.",true);return;}const r=await client.from("staff_profiles").insert({user_id:id,email:String(f.get("email")).trim(),display_name:String(f.get("display_name")||""),role:f.get("role"),is_active:true});if(r.error)modMsg("staffMessage",r.error.message,true);else{e.currentTarget.reset();modMsg("staffMessage","Staff added. They must sign in with their own Staging Auth account and TOTP MFA.");await loadStaff();}}
  async function changeStaff(e){const s=e.target.closest("[data-role]");if(!s)return;const r=await client.from("staff_profiles").update({role:s.value,updated_at:new Date().toISOString()}).eq("user_id",s.dataset.role);if(r.error)modMsg("staffMessage",r.error.message,true);await loadStaff();}
  async function toggleStaff(e){const b=e.target.closest("[data-toggle]");if(!b)return;const r=await client.from("staff_profiles").update({is_active:b.dataset.active!=="true",updated_at:new Date().toISOString()}).eq("user_id",b.dataset.toggle);if(r.error)modMsg("staffMessage",r.error.message,true);await loadStaff();}
  async function loadSettings(){const b=document.getElementById("settingsBody");if(!b)return;const r=await client.from("app_settings").select("key,value,description").order("key");if(r.error){modMsg("settingsMessage",r.error.message,true);return;}b.innerHTML=(r.data||[]).map(x=>'<tr><td><b>'+escapeHtml(x.key)+'</b></td><td><code>'+escapeHtml(JSON.stringify(x.value))+'</code></td><td>'+escapeHtml(x.description)+'</td></tr>').join("")||'<tr><td colspan=3>No settings.</td></tr>';}
  async function saveSetting(e){e.preventDefault();const f=new FormData(e.currentTarget);let v;try{v=JSON.parse(String(f.get("value")));}catch(_){modMsg("settingsMessage","Value must be valid JSON.",true);return;}const r=await client.from("app_settings").upsert({key:String(f.get("key")).trim(),value:v,description:String(f.get("description")||""),updated_by:await modUser()},{onConflict:"key"});if(r.error)modMsg("settingsMessage",r.error.message,true);else{e.currentTarget.reset();modMsg("settingsMessage","Staging setting saved.");await loadSettings();}}

  init();
})();