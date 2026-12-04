/* SAJNAARA JEWELLERY: WhatsApp ordering
   Builds the order message and opens WhatsApp. Also powers every link
   marked data-wa-link and every form marked data-wa-enquiry.
   Your number lives in js/config.js (whatsapp.number). */

(function (global) {
  "use strict";

  const S = global.Sajnaara || {};
  const U = S.utils;
  const config = S.config;
  if (!U || !config) { return; }

  const doc = global.document;
  const wa = config.whatsapp;

  function digits(value) { return String(value === undefined || value === null ? "" : value).replace(/\D/g, ""); }

  /* A number counts as "set" only when it has no X placeholders and 10 to 15 digits */
  function isConfigured() {
    const raw = String(wa.number || "");
    if (/x/i.test(raw)) { return false; }
    const d = digits(raw);
    return d.length >= 10 && d.length <= 15;
  }

  function normalisedNumber() {
    const number = digits(wa.number);
    // This shop uses Indian rupees and Indian contact settings. Add +91
    // when the owner enters a standard 10-digit Indian mobile number.
    return number.length === 10 ? "91" + number : number;
  }

  function chatUrl(message) {
    const base = "https://wa.me/" + normalisedNumber();
    return message ? base + "?text=" + encodeURIComponent(message) : base;
  }

  function notConfigured() {
    doc.dispatchEvent(new CustomEvent("sajnaara:notice", { detail: {
      message: "WhatsApp ordering is not switched on yet. The shop owner needs to add a WhatsApp number in js/config.js.",
      type: "error",
      duration: 7000
    } }));
  }

  /* Opening through a temporary link works on phones and avoids popup blockers */
  function openUrl(url) {
    const a = doc.createElement("a");
    a.href = url;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    a.style.display = "none";
    doc.body.appendChild(a);
    a.click();
    doc.body.removeChild(a);
  }

  function openChat(message) {
    if (!isConfigured()) { notConfigured(); return false; }
    openUrl(chatUrl(message));
    return true;
  }

  /* ---------- Message builders ---------- */

  function buildOrderMessage(lines, customer) {
    customer = customer || {};
    function compose(withLinks) {
      const total = lines.reduce(function (sum, l) { return sum + l.lineTotal; }, 0);
      const itemText = lines.map(function (l, i) {
        const p = l.product;
        let t = (i + 1) + ". " + p.name + "\n   Qty: " + l.qty + " x " + U.formatPrice(p.price) + " = " + U.formatPrice(l.lineTotal);
        if (withLinks) { t += "\n   " + U.absoluteUrl(U.productUrl(p.id)); }
        return t;
      }).join("\n\n");
      const parts = [wa.messages.orderIntro, "", itemText, "", "Order total: " + U.formatPrice(total) + " (delivery charge not included)"];
      const details = [];
      if (customer.name) { details.push("Name: " + customer.name); }
      if (customer.phone) { details.push("Phone: " + customer.phone); }
      if (customer.address) { details.push("Address: " + customer.address); }
      if (customer.city) { details.push("City and state: " + customer.city); }
      if (customer.pincode) { details.push("PIN code: " + customer.pincode); }
      if (customer.notes) { details.push("Notes: " + customer.notes); }
      if (details.length) { parts.push("", "Delivery details:"); Array.prototype.push.apply(parts, details); }
      parts.push("", wa.messages.orderOutro);
      return parts.join("\n");
    }
    const wantLinks = wa.includeProductLinks !== false;
    let message = compose(wantLinks);
    /* Very long messages can be cut off by some phones: drop the links if needed */
    if (wantLinks && encodeURIComponent(message).length > 5500) { message = compose(false); }
    return message;
  }

  function buildProductOrderMessage(product, qty) {
    return buildOrderMessage([{ product: product, qty: qty, lineTotal: product.price * qty }], {});
  }

  function buildProductEnquiry(product) {
    return [wa.messages.productEnquiry, "", product.name, "Price: " + U.formatPrice(product.price), U.absoluteUrl(U.productUrl(product.id))].join("\n");
  }

  function buildEnquiryMessage(data) {
    const parts = [wa.messages.generalGreeting.replace(/\.\s*$/, ".") , "", "My name is " + data.name + "."];
    if (data.phone) { parts.push("Phone: " + data.phone); }
    parts.push("", data.message);
    return parts.join("\n");
  }

  /* ---------- Links marked data-wa-link ---------- */

  function bindLinks(root) {
    Array.prototype.forEach.call((root || doc).querySelectorAll("[data-wa-link]"), function (a) {
      const message = a.getAttribute("data-wa-message") || wa.messages.generalGreeting;
      if (isConfigured()) {
        a.setAttribute("href", chatUrl(message));
        a.setAttribute("target", "_blank");
        a.setAttribute("rel", "noopener noreferrer");
      } else {
        a.setAttribute("href", "#");
        a.removeAttribute("target");
      }
    });
  }

  doc.addEventListener("click", function (e) {
    const link = e.target.closest ? e.target.closest("[data-wa-link]") : null;
    if (link && !isConfigured()) { e.preventDefault(); notConfigured(); }
  });

  /* ---------- Enquiry forms (contact page) ---------- */

  function bindEnquiryForms() {
    Array.prototype.forEach.call(doc.querySelectorAll("form[data-wa-enquiry]"), function (form) {
      form.setAttribute("novalidate", "");
      form.addEventListener("input", function (e) { if (e.target.hasAttribute("aria-invalid")) { U.clearFieldError(e.target); } });
      form.addEventListener("submit", function (e) {
        e.preventDefault();
        U.clearAllErrors(form);
        const nameField = form.elements.namedItem("name");
        const phoneField = form.elements.namedItem("phone");
        const messageField = form.elements.namedItem("message");
        const data = {
          name: nameField.value.trim(),
          phone: phoneField ? phoneField.value.trim() : "",
          message: messageField.value.trim()
        };
        let first = null;
        function problem(field, text) { U.setFieldError(field, text); if (!first) { first = field; } }
        if (data.name.length < 2) { problem(nameField, "Please enter your name."); }
        if (phoneField && data.phone && !U.isValidPhone(data.phone)) { problem(phoneField, "Enter a valid mobile number, or leave this blank."); }
        if (data.message.length < 5) { problem(messageField, "Please write your message."); }
        if (first) { first.focus(); return; }

        const message = buildEnquiryMessage(data);
        const status = form.querySelector("[data-form-status]");
        if (!isConfigured()) { notConfigured(); return; }
        openUrl(chatUrl(message));
        if (status) {
          status.hidden = false;
          status.textContent = "WhatsApp should now be open with your message ready. Press Send there to reach us. If nothing opened, ";
          const again = doc.createElement("a");
          again.className = "link";
          again.href = chatUrl(message);
          again.target = "_blank";
          again.rel = "noopener noreferrer";
          again.textContent = "tap here to open WhatsApp";
          status.appendChild(again);
          status.appendChild(doc.createTextNode("."));
        }
      });
    });
  }

  bindLinks(doc);
  bindEnquiryForms();

  S.whatsapp = Object.freeze({
    isConfigured: isConfigured, chatUrl: chatUrl, openChat: openChat, openUrl: openUrl, notConfigured: notConfigured,
    bindLinks: bindLinks,
    buildOrderMessage: buildOrderMessage, buildProductOrderMessage: buildProductOrderMessage,
    buildProductEnquiry: buildProductEnquiry, buildEnquiryMessage: buildEnquiryMessage
  });

})(window);
