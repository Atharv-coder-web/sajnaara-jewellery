/* KANGNAARA AI Shopping Assistant. Loaded only after a Worker endpoint is configured. */
(function (global) {
  "use strict";
  const config = global.KANGNAARA_AI_CONFIG || {};
  const endpoint = String(config.endpoint || "").trim().replace(/\/$/, "");
  if (!endpoint || !/^https:\/\//i.test(endpoint) || document.getElementById("kangnaara-ai-launcher")) return;

  const doc = document;
  const history = [];
  let busy = false;
  const el = (tag, className, text) => {
    const node = doc.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  };
  const launcher = el("button", "kn-ai-launcher", "✦  Ask KANGNAARA");
  launcher.id = "kangnaara-ai-launcher";
  launcher.type = "button";
  launcher.setAttribute("aria-label", "Open KANGNAARA AI shopping assistant");
  const panel = el("section", "kn-ai-panel");
  panel.hidden = true;
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-modal", "false");
  panel.setAttribute("aria-label", "KANGNAARA AI shopping assistant");
  const header = el("header", "kn-ai-header");
  const heading = el("div", "kn-ai-heading");
  heading.append(el("strong", "", "KANGNAARA"));
  heading.append(el("small", "", "AI Jewellery Assistant"));
  const close = el("button", "kn-ai-close", "×");
  close.type = "button";
  close.setAttribute("aria-label", "Close assistant");
  header.append(heading, close);
  const messages = el("div", "kn-ai-messages");
  messages.setAttribute("aria-live", "polite");
  const suggestions = el("div", "kn-ai-suggestions");
  ["Show earrings", "Necklaces under ₹1000", "Gift suggestions", "Show bangles"].forEach(prompt => {
    const chip = el("button", "", prompt);
    chip.type = "button";
    chip.addEventListener("click", () => send(prompt));
    suggestions.append(chip);
  });
  const form = el("form", "kn-ai-form");
  const input = el("input", "kn-ai-input");
  input.type = "text";
  input.maxLength = 500;
  input.autocomplete = "off";
  input.placeholder = "Ask about jewellery...";
  input.setAttribute("aria-label", "Your jewellery question");
  input.required = true;
  const sendButton = el("button", "kn-ai-send", "Send");
  sendButton.type = "submit";
  form.append(input, sendButton);
  const note = el("p", "kn-ai-note", "Artificial jewellery · Availability confirmed on WhatsApp");
  panel.append(header, messages, suggestions, form, note);
  doc.body.append(launcher, panel);

  function addMessage(text, who, products) {
    const bubble = el("div", "kn-ai-message kn-ai-" + who);
    bubble.append(el("p", "", text));
    (products || []).forEach(product => {
      const card = el("article", "kn-ai-product");
      if (product.images && product.images[0]) {
        const image = el("img", "kn-ai-product-image");
        image.src = product.images[0];
        image.alt = product.name;
        image.loading = "lazy";
        card.append(image);
      }
      const name = el("strong", "kn-ai-product-name", product.name);
      const price = el("span", "kn-ai-product-price", "Listed price: ₹" + Number(product.price).toLocaleString("en-IN"));
      const description = el("p", "kn-ai-product-description", product.description || "");
      const actions = el("div", "kn-ai-product-actions");
      const view = el("a", "kn-ai-view", "View product");
      view.href = "https://kangnaara.in/product.html?id=" + encodeURIComponent(product.id);
      const wa = el("a", "kn-ai-whatsapp", "Enquire on WhatsApp");
      const waText = "Hello KANGNAARA, I would like to enquire about " + product.name + " (SKU: " + product.sku + "), listed at ₹" + product.price + ". Please confirm current availability and ordering.";
      wa.href = "https://wa.me/" + String(config.whatsappNumber || "9811130467").replace(/\D/g, "") + "?text=" + encodeURIComponent(waText);
      wa.target = "_blank";
      wa.rel = "noopener noreferrer";
      actions.append(view, wa);
      card.append(name, price);
      if (product.description) card.append(description);
      card.append(actions);
      bubble.append(card);
    });
    messages.append(bubble);
    messages.scrollTop = messages.scrollHeight;
  }

  function setBusy(value) {
    busy = value;
    input.disabled = value;
    sendButton.disabled = value;
    sendButton.textContent = value ? "..." : "Send";
  }

  async function send(raw) {
    const message = String(raw || "").trim();
    if (!message || busy) return;
    addMessage(message, "user");
    input.value = "";
    setBusy(true);
    const pending = el("div", "kn-ai-message kn-ai-bot kn-ai-pending", "Finding suitable pieces...");
    messages.append(pending);
    messages.scrollTop = messages.scrollHeight;
    try {
      const response = await fetch(endpoint + "/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ message, history: history.slice(-6) })
      });
      const data = await response.json();
      pending.remove();
      if (!response.ok) throw new Error(data.error || "The assistant is temporarily unavailable.");
      addMessage(data.message || "Here are some catalogue options.", "bot", Array.isArray(data.products) ? data.products : []);
      history.push({ role: "user", content: message }, { role: "assistant", content: data.message || "" });
      if (history.length > 8) history.splice(0, history.length - 8);
    } catch (error) {
      pending.remove();
      addMessage(error.message || "I couldn't connect just now. Please try again or contact us on WhatsApp.", "bot");
    } finally {
      setBusy(false);
      input.focus();
    }
  }

  function open() {
    panel.hidden = false;
    launcher.hidden = true;
    if (!messages.children.length) {
      addMessage("Welcome to KANGNAARA. Tell me what kind of artificial jewellery you're looking for, your occasion or your budget.", "bot");
    }
    input.focus();
  }
  function shut() {
    panel.hidden = true;
    launcher.hidden = false;
    launcher.focus();
  }
  launcher.addEventListener("click", open);
  close.addEventListener("click", shut);
  form.addEventListener("submit", event => {
    event.preventDefault();
    send(input.value);
  });
  doc.addEventListener("keydown", event => {
    if (event.key === "Escape" && !panel.hidden) shut();
  });
})(window);
