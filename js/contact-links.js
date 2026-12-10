/* Keep all KINSA phone and WhatsApp destinations in js/config.js. */
(function () {
  "use strict";

  const config = window.KINSA_CONFIG || {};
  const digits = String(config.whatsappNumber || "").replace(/\D/g, "");
  const display = String(config.phoneDisplay || "").trim();
  const messages = {
    enquiry: "Hello KINSA ELECTRICALS. I have a product enquiry. Please assist me.",
    productList: "Hello KINSA ELECTRICALS. Please share your available products and current prices.",
    quotation: "Hello KINSA ELECTRICALS. I would like to request a quotation.",
    blank: "Hello KINSA ELECTRICALS."
  };

  document.querySelectorAll("[data-kinsa-whatsapp]").forEach(link => {
    const key = link.getAttribute("data-kinsa-whatsapp") || "blank";
    const message = messages[key] || messages.blank;
    if (digits) link.href = "https://wa.me/" + digits + "?text=" + encodeURIComponent(message);
    link.target = "_blank";
    link.rel = "noopener noreferrer";
  });

  document.querySelectorAll("[data-kinsa-phone]").forEach(link => {
    if (digits) link.href = "tel:+" + digits;
    const label = link.querySelector("[data-kinsa-phone-label]");
    if (label && display) label.textContent = display;
  });
})();
