(() => {
  "use strict";

  const config = window.KANGNAARA_STAGING;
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

  const navButtons = [...document.querySelectorAll("[data-view]")];
  const views = [...document.querySelectorAll(".view")];
  const crumb = document.getElementById("crumbLabel");
  const sidebar = document.getElementById("sidebar");
  const labels = {overview:"Overview",products:"Products",orders:"Orders",inventory:"Inventory",staff:"Staff",settings:"Settings"};
  let client = null;
  let pendingFactorId = null;
  let mfaMode = "enroll";
  let allProducts = [];

  function showView(name) {
    if (!labels[name]) return;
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
  document.getElementById("mobileMenu").addEventListener("click", () => sidebar.classList.toggle("open"));
  document.addEventListener("keydown", event => {
    if (event.key === "Escape") sidebar.classList.remove("open");
  });

  function setAuthError(message = "") {
    authError.textContent = message;
  }

  function showAuthGate() {
    body.classList.add("is-locked");
    authGate.hidden = false;
    connectionStatus.innerHTML = "<i></i> STAGING LOCKED";
  }

  function showWorkspace(user) {
    body.classList.remove("is-locked");
    authGate.hidden = true;
    connectionStatus.innerHTML = "<i></i> STAGING CONNECTED";
    const avatar = document.getElementById("signOutButton");
    avatar.textContent = (user.email || "A").slice(0, 1).toUpperCase();
    avatar.title = user.email || "Signed in";
    loadProducts();
  }

  async function requireOwner(user) {
    const { data, error } = await client
      .from("admin_users")
      .select("user_id")
      .eq("user_id", user.id)
      .maybeSingle();
    if (error) throw error;
    if (!data) {
      await client.auth.signOut();
      throw new Error("This account is not on the KANGNAARA Staging admin allowlist.");
    }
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
    await requireOwner(user);
    const { data: assurance, error } = await client.auth.mfa.getAuthenticatorAssuranceLevel();
    if (error) throw error;
    if (assurance.currentLevel === "aal2") {
      showWorkspace(user);
      return;
    }
    await beginMfa(user);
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
      showWorkspace(sessionData.user);
    } catch (error) {
      setAuthError(error.message || "MFA verification failed.");
    } finally {
      button.disabled = false;
      button.textContent = "Verify and continue";
    }
  });

  async function loadProducts() {
    productsTableBody.innerHTML = '<tr><td colspan="4">Loading Staging products…</td></tr>';
    const { data, error } = await client
      .from("products")
      .select("id,sku,name,category,price,is_sample,is_active,in_stock,created_at")
      .order("created_at", {ascending:false});
    if (error) {
      productsTableBody.innerHTML = '<tr><td colspan="4">Could not load products. Check the Staging connection.</td></tr>';
      productMessage.textContent = error.message;
      return;
    }
    allProducts = data || [];
    productsMetric.textContent = String(allProducts.length);
    renderProducts();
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
  document.getElementById("refreshProducts").addEventListener("click", loadProducts);

  productsTableBody.addEventListener("click", async event => {
    const button = event.target.closest("[data-archive]");
    if (!button) return;
    const id = button.dataset.archive;
    button.disabled = true;
    const {error} = await client.from("products")
      .update({is_active:false,is_orderable:false,updated_at:new Date().toISOString()})
      .eq("id", id);
    if (error) {
      productMessage.textContent = error.message;
      button.disabled = false;
      return;
    }
    productMessage.textContent = "Product archived in Staging.";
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
    const files = [...(form.getAll("images") || [])].filter(file => file && file.size > 0);
    const uploadedPaths = [];
    try {
      if (!id) throw new Error("Enter a valid SKU.");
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

      const imageUrls = [];
      for (let index = 0; index < files.length; index++) {
        const file = files[index];
        const extension = file.type === "image/jpeg" ? "jpg" : file.type === "image/png" ? "png" : "webp";
        const path = id + "/" + Date.now() + "-" + index + "." + extension;
        const {error: uploadError} = await client.storage.from(config.bucket).upload(path, file, {
          cacheControl:"3600", upsert:false, contentType:file.type
        });
        if (uploadError) throw uploadError;
        uploadedPaths.push(path);
        const {data: publicUrl} = client.storage.from(config.bucket).getPublicUrl(path);
        imageUrls.push(publicUrl.publicUrl);
      }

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
        images:imageUrls,
        in_stock:form.get("in_stock") === "on",
        is_sample:false,
        is_active:true,
        is_orderable:false,
        featured:form.get("featured") === "on",
        date_added:new Date().toISOString().slice(0,10),
        updated_at:new Date().toISOString()
      };
      const {error: insertError} = await client.from("products").insert(product);
      if (insertError) throw insertError;
      productForm.reset();
      productForm.querySelector('[name="in_stock"]').checked = true;
      productForm.querySelector('[name="original_price"]').value = "0";
      productMessage.textContent = "Product saved to Staging. It will not appear on the live store until a separately approved Production rollout. Customer ordering remains disabled.";
      await loadProducts();
    } catch (error) {
      if (uploadedPaths.length) {
        await client.storage.from(config.bucket).remove(uploadedPaths);
      }
      productMessage.textContent = error.message || "Could not save product.";
    } finally {
      saveButton.disabled = false;
      saveButton.textContent = "Save product to Staging";
    }
  });

  document.getElementById("signOutButton").addEventListener("click", async () => {
    await client.auth.signOut();
    allProducts = [];
    showAuthGate();
    signInForm.hidden = false;
    mfaPanel.hidden = true;
    authTitle.textContent = "Owner sign in";
    authDescription.textContent = "Sign in to the isolated KANGNAARA Staging workspace.";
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

  init();
})();