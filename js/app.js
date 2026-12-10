(function () {
  "use strict";

  const config = window.KINSA_CONFIG || {};
  const categoryGrid = document.getElementById("categoryGrid");
  const productGrid = document.getElementById("productGrid");
  const emptyCatalogue = document.getElementById("emptyCatalogue");
  const filterRow = document.getElementById("filterRow");
  const searchInput = document.getElementById("siteSearch");
  const searchForm = document.getElementById("searchForm");
  const currentYear = document.getElementById("currentYear");
  const brandList = document.getElementById("brandList");
  const catalogueSelectors = document.getElementById("catalogueSelectors");
  const brandFilter = document.getElementById("brandFilter");
  const brandFilterWrap = document.getElementById("brandFilterWrap");
  const productSort = document.getElementById("productSort");
  const productResultCount = document.getElementById("productResultCount");
  const drawer = document.getElementById("enquiryDrawer");
  const overlay = document.getElementById("enquiryOverlay");
  const enquiryItemsNode = document.getElementById("enquiryItems");
  const enquiryCountNode = document.getElementById("enquiryCount");
  const sendEnquiryButton = document.getElementById("sendEnquiryWhatsApp");
  const clearEnquiryButton = document.getElementById("clearEnquiry");
  const toastNode = document.getElementById("siteToast");
  const BASKET_KEY = "kinsa_enquiry_list_v1";

  let categories = [];
  let products = [];
  let brands = [];\n  let brandDetails = [];
  let activeCategory = "all";
  let activeBrand = "all";
  let searchTerm = "";
  let sortMode = "featured";
  let enquiryItems = readEnquiry();
  let toastTimer = null;
  let previouslyFocused = null;

  if (currentYear) currentYear.textContent = new Date().getFullYear();

  function whatsappUrl(message) {
    const number = String(config.whatsappNumber || "").replace(/[^0-9]/g, "");
    return "https://wa.me/" + number + "?text=" + encodeURIComponent(message);
  }

  function escapeHtml(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, character => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;"
    })[character]);
  }

  function readEnquiry() {
    try {
      const parsed = JSON.parse(localStorage.getItem(BASKET_KEY) || "[]");
      if (!Array.isArray(parsed)) return [];
      return parsed.filter(item => item && typeof item.id === "string")
        .map(item => ({ id: item.id, quantity: Math.max(1, Math.min(99, Math.floor(Number(item.quantity) || 1))) }));
    } catch (_) {
      return [];
    }
  }

  function saveEnquiry() {
    try {
      localStorage.setItem(BASKET_KEY, JSON.stringify(enquiryItems));
    } catch (error) {
      console.warn("KINSA enquiry list could not be saved on this device.", error);
    }
    renderEnquiry();
  }

  function notify(message) {
    if (!toastNode) return;
    toastNode.textContent = message;
    toastNode.classList.add("show");
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastNode.classList.remove("show"), 2400);
  }

  function createCategoryCard(category) {
    const card = document.createElement("a");
    card.className = "category-card";
    card.href = "#catalogue";
    card.dataset.category = category.id;
    card.setAttribute("aria-label", "Browse " + category.name);
    card.innerHTML = `
      <span class="category-visual"><img src="${escapeHtml(category.image || "")}" alt="${escapeHtml(category.name)} product examples" loading="lazy"></span>
      <div class="category-info"><h3>${escapeHtml(category.name)}</h3><p>${escapeHtml(category.description || "Browse this category")}</p></div>
      <span class="category-arrow" aria-hidden="true">→</span>`;
    card.addEventListener("click", event => {
      event.preventDefault();
      activeCategory = category.id;
      activeBrand = "all";
      searchTerm = "";
      if (searchInput) searchInput.value = "";
      if (brandFilter) brandFilter.value = "all";
      renderFilters();
      renderProducts();
      document.getElementById("catalogue").scrollIntoView({ behavior: "smooth" });
    });
    return card;
  }

  function renderCategories() {
    if (!categoryGrid) return;
    categoryGrid.replaceChildren();
    categories.forEach(category => categoryGrid.appendChild(createCategoryCard(category)));
  }

  function currentAvailableProducts() {
    return products.filter(product => product && product.inStock === true);
  }

  function renderFilters() {
    if (!filterRow) return;
    filterRow.replaceChildren();
    const visibleCategories = categories.filter(category => currentAvailableProducts().some(product => product.category === category.id));
    if (visibleCategories.length === 0) {
      filterRow.hidden = true;
    } else {
      filterRow.hidden = false;
      [{ id: "all", name: "All products" }, ...visibleCategories].forEach(filter => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "filter-chip" + (activeCategory === filter.id ? " active" : "");
        button.textContent = filter.name;
        button.setAttribute("aria-pressed", activeCategory === filter.id ? "true" : "false");
        button.addEventListener("click", () => {
          activeCategory = filter.id;
          renderFilters();
          renderProducts();
        });
        filterRow.appendChild(button);
      });
    }

    const availableBrands = [...new Set(currentAvailableProducts().map(product => product.brand).filter(Boolean))]
      .sort((a, b) => a.localeCompare(b));
    if (catalogueSelectors) catalogueSelectors.hidden = currentAvailableProducts().length === 0;
    if (brandFilterWrap) brandFilterWrap.hidden = availableBrands.length < 2;
    if (brandFilter) {
      const previous = activeBrand;
      brandFilter.innerHTML = '<option value="all">All brands</option>' + availableBrands
        .map(brand => `<option value="${escapeHtml(brand)}">${escapeHtml(brand)}</option>`).join("");
      if (availableBrands.includes(previous)) brandFilter.value = previous;
      else { activeBrand = "all"; brandFilter.value = "all"; }
    }
    if (productSort) productSort.value = sortMode;
  }

  function visibleSource() {
    const verifiedProducts = currentAvailableProducts();
    if (verifiedProducts.length > 0) return { items: verifiedProducts.slice(), usingShowcase: false };
    return {
      items: categories.map(category => ({
        id: category.id,
        name: category.name,
        category: category.id,
        image: category.image,
        description: "Ask us about: " + category.name,
        showcase: true
      })),
      usingShowcase: true
    };
  }

  function sortProducts(items) {
    const list = items.slice();
    if (sortMode === "name") return list.sort((a, b) => String(a.name).localeCompare(String(b.name)));
    if (sortMode === "price-low") return list.sort((a, b) => {
      const ap = typeof a.price === "number" ? a.price : Number.POSITIVE_INFINITY;
      const bp = typeof b.price === "number" ? b.price : Number.POSITIVE_INFINITY;
      return ap - bp;
    });
    if (sortMode === "price-high") return list.sort((a, b) => {
      const ap = typeof a.price === "number" ? a.price : Number.NEGATIVE_INFINITY;
      const bp = typeof b.price === "number" ? b.price : Number.NEGATIVE_INFINITY;
      return bp - ap;
    });
    if (sortMode === "featured") return list.sort((a, b) => Number(b.isFeatured === true) - Number(a.isFeatured === true));
    return list;
  }

  function renderProducts() {
    if (!productGrid || !emptyCatalogue) return;
    const source = visibleSource();
    const filtered = source.items.filter(product => {
      const category = categories.find(item => item.id === product.category);
      const matchesCategory = activeCategory === "all" || product.category === activeCategory;
      const matchesBrand = activeBrand === "all" || product.brand === activeBrand;
      const text = [product.name, product.description, product.brand, category && category.name].join(" ").toLowerCase();
      return matchesCategory && matchesBrand && text.includes(searchTerm);
    });
    const sorted = sortProducts(filtered);

    productGrid.replaceChildren();
    sorted.forEach(product => {
      const article = document.createElement("article");
      article.className = "product-card";
      const category = categories.find(item => item.id === product.category);
      const imagePath = product.image || (category && category.image) || "";
      const now = Date.now();
      const starts = product.discountStartsAt ? new Date(product.discountStartsAt).getTime() : null;
      const ends = product.discountEndsAt ? new Date(product.discountEndsAt).getTime() : null;
      const discountActive = !source.usingShowcase && typeof product.price === "number" &&
        product.discountType && Number(product.discountValue) > 0 &&
        (!starts || now >= starts) && (!ends || now <= ends);
      const discountAmount = discountActive
        ? (product.discountType === "percentage" ? product.price * Number(product.discountValue) / 100 : Number(product.discountValue))
        : 0;
      const finalPrice = Math.max(0, Number(product.price || 0) - discountAmount);
      const now = Date.now();
      const starts = product.discountStartsAt ? new Date(product.discountStartsAt).getTime() : null;
      const ends = product.discountEndsAt ? new Date(product.discountEndsAt).getTime() : null;
      const discountActive = !source.usingShowcase && typeof product.price === "number" &&
        product.discountType && Number(product.discountValue) > 0 &&
        (!starts || now >= starts) && (!ends || now <= ends);
      const discountAmount = discountActive
        ? (product.discountType === "percentage" ? product.price * Number(product.discountValue) / 100 : Number(product.discountValue))
        : 0;
      const finalPrice = Math.max(0, Number(product.price || 0) - discountAmount);
      const priceText = source.usingShowcase || typeof product.price !== "number" || product.price < 0
        ? "Ask for current price"
        : discountActive
          ? `<span class="price-old">KSh ${product.price.toLocaleString("en-KE")}</span><strong class="price-current">KSh ${finalPrice.toLocaleString("en-KE")}</strong><span class="sale-badge">OFFER</span>`
          : "KSh " + product.price.toLocaleString("en-KE");
      const brandText = product.brand ? `<span class="product-brand">${escapeHtml(product.brand)}</span>` : "";
      const stockText = source.usingShowcase ? "Ask about availability" : "Available to enquire";
      article.innerHTML = `
        <div class="product-image"><img src="${escapeHtml(imagePath)}" alt="${escapeHtml(product.name || "Electrical product")}" loading="lazy"></div>
        <div class="product-info">
          <div class="product-card-meta"><span class="product-category">${escapeHtml(category ? category.name : "KINSA product")}</span><span class="product-availability">${stockText}</span></div>
          ${brandText}
          <h3>${escapeHtml(product.name || "Product")}</h3>
          <p class="product-description">${escapeHtml(product.description || "Ask KINSA for model and product details.")}</p>
          <div class="product-price">${priceText}</div>
          ${source.usingShowcase
            ? `<a class="product-enquire product-enquire-link" href="${escapeHtml(whatsappUrl("Hello " + (config.businessName || "KINSA ELECTRICALS") + ". " + ((category && category.message) || "Please share available products and prices.")))}" target="_blank" rel="noopener noreferrer">Ask about this category ↗</a>`
            : `<button class="product-enquire" type="button" data-add-enquiry="${escapeHtml(product.id)}">＋ Add to enquiry list</button>`}
        </div>`;
      productGrid.appendChild(article);
    });

    const hasProducts = sorted.length > 0;
    productGrid.hidden = !hasProducts;
    emptyCatalogue.hidden = hasProducts;
    if (productResultCount) productResultCount.textContent = hasProducts ? `${sorted.length} item${sorted.length === 1 ? "" : "s"}` : "0 items";
    if (!hasProducts && searchTerm) {
      emptyCatalogue.querySelector("h3").textContent = "No matching products found";
      emptyCatalogue.querySelector("p").textContent = "Try another product name or send KINSA your requirements for help finding the right item.";
    } else if (!hasProducts && activeCategory !== "all") {
      const category = categories.find(item => item.id === activeCategory);
      emptyCatalogue.querySelector("h3").textContent = "No published in-stock items in this category yet";
      emptyCatalogue.querySelector("p").textContent = "Ask KINSA to confirm current availability, model details and price for " + (category ? category.name : "this category") + ".";
    } else if (!hasProducts) {
      emptyCatalogue.querySelector("h3").textContent = "Ask us about the product you need";
      emptyCatalogue.querySelector("p").textContent = "We’ll confirm the exact model, current availability and price.";
    }
  }

  function renderBrands() {
    if (!brandList) return;
    brandList.replaceChildren();
    brands.forEach(brand => {
      const record = brandDetails.find(item => item.name === brand);
      const chip = document.createElement("span");
      chip.className = "brand-chip";
      if (record && record.logo_url) {
        const logo = document.createElement("img");
        logo.src = record.logo_url;
        logo.alt = brand + " logo";
        logo.loading = "lazy";
        chip.appendChild(logo);
      }
      const label = document.createElement("span");
      label.textContent = brand;
      chip.appendChild(label);
      brandList.appendChild(chip);
    });
  }

  function totalEnquiryQuantity() {
    return enquiryItems.reduce((total, item) => total + item.quantity, 0);
  }

  function openEnquiry() {
    if (!drawer || !overlay) return;
    previouslyFocused = document.activeElement;
    drawer.hidden = false;
    overlay.hidden = false;
    document.body.classList.add("enquiry-open");
    const closeButton = document.getElementById("closeEnquiryBasket");
    if (closeButton) closeButton.focus();
  }

  function closeEnquiry() {
    if (!drawer || !overlay) return;
    drawer.hidden = true;
    overlay.hidden = true;
    document.body.classList.remove("enquiry-open");
    if (previouslyFocused && typeof previouslyFocused.focus === "function") previouslyFocused.focus();
  }

  function addToEnquiry(product) {
    if (!product || !product.id) return;
    const existing = enquiryItems.find(item => item.id === product.id);
    if (existing) existing.quantity = Math.min(99, existing.quantity + 1);
    else enquiryItems.push({ id: product.id, quantity: 1 });
    saveEnquiry();
    notify(product.name + " added to your enquiry list.");
  }

  function renderEnquiry() {
    if (!enquiryItemsNode) return;
    const availableItems = enquiryItems.map(item => ({
      item,
      product: products.find(product => product.id === item.id)
    })).filter(entry => entry.product);
    enquiryItems = availableItems.map(entry => entry.item);

    if (enquiryCountNode) enquiryCountNode.textContent = String(totalEnquiryQuantity());
    if (sendEnquiryButton) sendEnquiryButton.disabled = availableItems.length === 0;
    if (clearEnquiryButton) clearEnquiryButton.disabled = availableItems.length === 0;

    if (availableItems.length === 0) {
      enquiryItemsNode.innerHTML = `<div class="enquiry-empty"><span>▦</span><h3>Your list is empty</h3><p>Browse available products and add the items you want KINSA to quote.</p></div>`;
      return;
    }

    enquiryItemsNode.innerHTML = availableItems.map(({ item, product }) => {
      const price = typeof product.price === "number" ? "KSh " + product.price.toLocaleString("en-KE") : "Ask for price";
      return `<article class="enquiry-item">
        <div class="enquiry-item-main"><b>${escapeHtml(product.name)}</b><small>${escapeHtml(product.brand || "KINSA ELECTRICALS")} · ${price}</small></div>
        <div class="enquiry-item-actions">
          <label class="sr-only" for="enquiry-qty-${escapeHtml(product.id)}">Quantity for ${escapeHtml(product.name)}</label>
          <input id="enquiry-qty-${escapeHtml(product.id)}" type="number" min="1" max="99" step="1" value="${item.quantity}" data-enquiry-qty="${escapeHtml(product.id)}">
          <button type="button" class="enquiry-remove" data-remove-enquiry="${escapeHtml(product.id)}" aria-label="Remove ${escapeHtml(product.name)}">Remove</button>
        </div>
      </article>`;
    }).join("");
  }

  function buildEnquiryMessage() {
    const lines = enquiryItems.map((item, index) => {
      const product = products.find(entry => entry.id === item.id);
      if (!product) return null;
      const brand = product.brand ? " (" + product.brand + ")" : "";
      return `${index + 1}. ${product.name}${brand} — Quantity: ${item.quantity}`;
    }).filter(Boolean);
    return "Hello KINSA ELECTRICALS. Please prepare a quotation for these items:\n\n" + lines.join("\n") +
      "\n\nPlease confirm the current prices, exact models/specifications, availability, warranty details and collection/delivery options. This is an enquiry only, not a confirmed order or payment. Thank you.";
  }

  if (searchForm) {
    searchForm.addEventListener("submit", event => {
      event.preventDefault();
      searchTerm = String(searchInput.value || "").trim().toLowerCase();
      activeCategory = "all";
      renderFilters();
      renderProducts();
      document.getElementById("catalogue").scrollIntoView({ behavior: "smooth" });
    });
  }

  if (searchInput) {
    searchInput.addEventListener("input", () => {
      searchTerm = String(searchInput.value || "").trim().toLowerCase();
      if (searchTerm) activeCategory = "all";
      renderFilters();
      renderProducts();
    });
  }

  if (brandFilter) brandFilter.addEventListener("change", () => {
    activeBrand = brandFilter.value || "all";
    renderProducts();
  });

  if (productSort) productSort.addEventListener("change", () => {
    sortMode = productSort.value || "featured";
    renderProducts();
  });

  if (productGrid) productGrid.addEventListener("click", event => {
    const button = event.target.closest("[data-add-enquiry]");
    if (!button) return;
    const product = products.find(item => item.id === button.dataset.addEnquiry && item.inStock === true);
    if (product) addToEnquiry(product);
  });

  const openButton = document.getElementById("openEnquiryBasket");
  const closeButton = document.getElementById("closeEnquiryBasket");
  if (openButton) openButton.addEventListener("click", openEnquiry);
  if (closeButton) closeButton.addEventListener("click", closeEnquiry);
  if (overlay) overlay.addEventListener("click", closeEnquiry);
  if (clearEnquiryButton) clearEnquiryButton.addEventListener("click", () => {
    enquiryItems = [];
    saveEnquiry();
    notify("Your enquiry list has been cleared.");
  });
  if (sendEnquiryButton) sendEnquiryButton.addEventListener("click", () => {
    if (enquiryItems.length === 0) return;
    window.open(whatsappUrl(buildEnquiryMessage()), "_blank", "noopener,noreferrer");
  });
  if (enquiryItemsNode) {
    enquiryItemsNode.addEventListener("change", event => {
      const input = event.target.closest("[data-enquiry-qty]");
      if (!input) return;
      const item = enquiryItems.find(entry => entry.id === input.dataset.enquiryQty);
      if (!item) return;
      item.quantity = Math.max(1, Math.min(99, Math.floor(Number(input.value) || 1)));
      saveEnquiry();
    });
    enquiryItemsNode.addEventListener("click", event => {
      const button = event.target.closest("[data-remove-enquiry]");
      if (!button) return;
      enquiryItems = enquiryItems.filter(item => item.id !== button.dataset.removeEnquiry);
      saveEnquiry();
      notify("Item removed from your enquiry list.");
    });
  }
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && drawer && !drawer.hidden) closeEnquiry();
  });

  async function initialise() {
    const data = await window.KINSA_DATA.loadStorefront();
    categories = data.categories || [];
    products = data.products || [];
    brands = data.brands || [];\n    brandDetails = data.brandRecords || [];
    renderCategories();
    renderBrands();
    renderFilters();
    renderProducts();
    renderEnquiry();
  }

  initialise().catch(error => {
    console.error("KINSA storefront initialisation failed.", error);
    const fallback = window.KINSA_DATA.loadDefaults();
    categories = fallback.categories || [];
    products = fallback.products || [];
    brands = fallback.brands || [];\n    brandDetails = [];
    renderCategories();
    renderBrands();
    renderFilters();
    renderProducts();
    renderEnquiry();
  });
})();
