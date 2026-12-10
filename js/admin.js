(function () {
  "use strict";

  const $ = id => document.getElementById(id);
  let data = { categories: [], brands: [], brandRecords: [], products: [] };
  let toastTimer;
  let currentProfile = null;

  function escapeHtml(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, character => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;"
    })[character]);
  }

  function notify(message) {
    const toast = $("toast");
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove("show"), 2800);
  }

  function setLoginMessage(message) {
    $("loginError").textContent = message || "";
  }

  function setBusy(busy) {
    const button = $("loginButton");
    if (!button) return;
    button.disabled = busy;
    button.textContent = busy ? "Signing in…" : "Sign in securely →";
  }

  function lock(message) {
    $("dashboard").hidden = true;
    $("loginScreen").hidden = false;
    $("adminPassword").value = "";
    $("sidebar").classList.remove("open");
    setLoginMessage(message || "");
  }

  async function loadData() {
    data = await window.KINSA_DATA.loadAdmin();
    updateStats();
    renderProducts();
    renderCategories();
    renderBrands();
  }

  async function loadInventorySummary() {
    const fields = {
      units: $("statInventoryUnits"),
      lowStock: $("statLowStock"),
      cost: $("statStockCost"),
      retail: $("statRetailValue")
    };
    if (!window.KINSA_API) return;
    try {
      const summary = await window.KINSA_API.getInventorySummary();
      fields.units.textContent = Number(summary.units_in_stock || 0).toLocaleString("en-KE");
      fields.lowStock.textContent = Number(summary.low_stock_products || 0).toLocaleString("en-KE");
      fields.cost.textContent = "KSh " + Number(summary.stock_cost_value_ksh || 0).toLocaleString("en-KE", { maximumFractionDigits: 2 });
      fields.retail.textContent = "KSh " + Number(summary.potential_retail_value_ksh || 0).toLocaleString("en-KE", { maximumFractionDigits: 2 });
    } catch (error) {
      console.warn("KINSA Python inventory summary is not available:", error);
      Object.values(fields).forEach(field => { field.textContent = "—"; });
    }
  }

  async function verifyUserAccess(user) {
    if (!user) throw new Error("No active session. Please sign in.");
    const result = await window.KINSA_SUPABASE
      .from("profiles")
      .select("id,full_name,role,is_active")
      .eq("id", user.id)
      .single();
    if (result.error) throw new Error("Your KINSA access profile is not ready. Ask the owner to finish account setup.");
    const profile = result.data;
    if (!profile.is_active || !["owner", "admin"].includes(profile.role)) {
      throw new Error("This account does not have owner or administrator access.");
    }
    currentProfile = profile;
    await loadData();
    await loadInventorySummary();
    $("accountEmail").textContent = user.email || "Signed-in account";
    $("accountRole").textContent = profile.role.toUpperCase();
    $("signedInLabel").textContent = user.email || "KINSA administrator";
    $("todayDate").textContent = new Date().toLocaleDateString("en-KE", {
      weekday: "short", day: "numeric", month: "short", year: "numeric"
    });
    $("loginScreen").hidden = true;
    $("dashboard").hidden = false;
    showView("overview");
  }

  async function checkExistingSession() {
    if (!window.KINSA_SUPABASE) {
      lock(window.KINSA_SUPABASE_ERROR || "Database connection is unavailable. Check your internet connection.");
      return;
    }
    try {
      const result = await window.KINSA_SUPABASE.auth.getUser();
      if (result.error) throw result.error;
      if (!result.data.user) {
        lock("");
        return;
      }
      await verifyUserAccess(result.data.user);
    } catch (error) {
      console.warn("KINSA session check:", error);
      await window.KINSA_SUPABASE.auth.signOut();
      lock(error.message || "Your session could not be verified. Sign in again.");
    }
  }

  function updateStats() {
    $("statProducts").textContent = data.products.length;
    $("statCategories").textContent = data.categories.length;
    $("statBrands").textContent = data.brands.length;
    $("statStock").textContent = data.products.filter(product => Number(product.stockQuantity || 0) > 0).length;
  }

  function showView(name) {
    document.querySelectorAll(".view-panel").forEach(panel => {
      panel.hidden = panel.id !== "view-" + name;
    });
    document.querySelectorAll(".side-link[data-view]").forEach(link => {
      link.classList.toggle("active", link.dataset.view === name);
    });
    const titles = { overview: "Overview", products: "Products", categories: "Categories", brands: "Brands", security: "Account & security" };
    $("pageTitle").textContent = titles[name] || "Overview";
    $("sidebar").classList.remove("open");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function renderProductSelectors() {
    $("productCategory").innerHTML = '<option value="">Choose category</option>' + data.categories
      .map(category => `<option value="${escapeHtml(category.id)}">${escapeHtml(category.name)}</option>`).join("");
    $("productBrand").innerHTML = '<option value="">Select brand (optional)</option>' + data.brands
      .map(brand => `<option value="${escapeHtml(brand)}">${escapeHtml(brand)}</option>`).join("");
  }

  function renderProducts() {
    if (!$("productsTable")) return;
    renderProductSelectors();
    const query = String($("productSearch").value || "").trim().toLowerCase();
    const records = data.products.filter(product => [product.name, product.brand, product.description].join(" ").toLowerCase().includes(query));
    $("productCountLabel").textContent = `${data.products.length} product${data.products.length === 1 ? "" : "s"}`;
    $("productsTable").innerHTML = records.map(product => {
      const category = data.categories.find(item => item.id === product.category);
      const quantity = Number(product.stockQuantity || 0);
      return `<tr>
        <td><b>${escapeHtml(product.name)}</b><small>${escapeHtml(product.description || "No description")}</small></td>
        <td>${escapeHtml(category ? category.name : "Unassigned")}</td>
        <td>${escapeHtml(product.brand || "—")}</td>
        <td>${typeof product.price === "number" ? "KSh " + product.price.toLocaleString("en-KE") : "Ask for price"}</td>
        <td><span class="stock-pill ${quantity > 0 ? "yes" : "no"}">${quantity > 0 ? quantity + " in stock" : "Out of stock"}</span></td>
        <td><button class="table-action edit" data-edit-product="${escapeHtml(product.id)}">Edit</button><button class="table-action delete" data-delete-product="${escapeHtml(product.id)}">Delete</button></td>
      </tr>`;
    }).join("");
    $("productsEmpty").hidden = records.length > 0;
  }

  function renderCategories() {
    if (!$("categoriesList")) return;
    $("categoriesList").innerHTML = data.categories.map(category => `
      <article class="category-admin-card">
        <div class="category-admin-icon">${escapeHtml(category.icon || "⚡")}</div>
        <div class="category-admin-copy"><b>${escapeHtml(category.name)}</b><p>${escapeHtml(category.description || "No description")}</p><small>${data.products.filter(product => product.category === category.id).length} linked products</small></div>
        <div class="tile-actions"><button class="table-action edit" data-edit-category="${escapeHtml(category.id)}">Edit</button><button class="table-action delete" data-delete-category="${escapeHtml(category.id)}">Delete</button></div>
      </article>`).join("");
  }

  function renderBrands() {
    if (!$("brandsAdminList")) return;
    $("brandsAdminList").innerHTML = data.brands.length ? data.brands.map(brand => `
      <article class="brand-admin-card"><span class="brand-diamond">◇</span><b>${escapeHtml(brand)}</b>
        <div><button class="table-action edit" data-edit-brand="${escapeHtml(brand)}">Edit</button><button class="table-action delete" data-delete-brand="${escapeHtml(brand)}">Delete</button></div>
      </article>`).join("") : '<div class="table-empty">No brands added yet. Add the brands KINSA carries.</div>';
  }

  function openProductForm(product) {
    $("productForm").hidden = false;
    $("productFormTitle").textContent = product ? "Edit product" : "Add a product";
    renderProductSelectors();
    $("productId").value = product ? product.id : "";
    $("productName").value = product ? product.name : "";
    $("productCategory").value = product ? product.category : (data.categories[0] ? data.categories[0].id : "");
    $("productBrand").value = product ? (product.brand || "") : "";
    $("productPrice").value = product && typeof product.price === "number" ? product.price : "";
    $("productImage").value = product ? (product.image || "") : "";
    $("productImageFile").value = "";
    $("productDescription").value = product ? (product.description || "") : "";
    $("productStockQuantity").value = product ? Number(product.stockQuantity || 0) : 0;
    $("productStatus").value = product && product.status === "draft" ? "draft" : "active";
    $("productForm").scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function openCategoryForm(category) {
    $("categoryForm").hidden = false;
    $("categoryFormTitle").textContent = category ? "Edit category" : "Add a category";
    $("categoryIdOriginal").value = category ? category.id : "";
    $("categoryName").value = category ? category.name : "";
    $("categoryIcon").value = category ? (category.icon || "⚡") : "⚡";
    $("categoryDescription").value = category ? (category.description || "") : "";
    $("categoryImage").value = category ? (category.image || "") : "";
    $("categoryMessage").value = category ? (category.message || "") : "Please share available products and current prices.";
    $("categoryForm").scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function openBrandForm(brand) {
    $("brandForm").hidden = false;
    $("brandFormTitle").textContent = brand ? "Edit brand" : "Add a brand";
    $("brandOriginal").value = brand || "";
    $("brandName").value = brand || "";
    $("brandForm").scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function createId(name) {
    return window.KINSA_DATA.slugify(name);
  }

  async function refreshAndNotify(message) {
    await loadData();
    notify(message);
  }

  $("loginForm").addEventListener("submit", async event => {
    event.preventDefault();
    if (!window.KINSA_SUPABASE) {
      setLoginMessage(window.KINSA_SUPABASE_ERROR || "Database connection is unavailable.");
      return;
    }
    setLoginMessage("");
    setBusy(true);
    try {
      const result = await window.KINSA_SUPABASE.auth.signInWithPassword({
        email: $("loginEmail").value.trim(),
        password: $("adminPassword").value
      });
      if (result.error) throw result.error;
      await verifyUserAccess(result.data.user);
      setLoginMessage("");
    } catch (error) {
      console.error("KINSA sign-in error:", error);
      if (window.KINSA_SUPABASE) await window.KINSA_SUPABASE.auth.signOut();
      lock(error.message || "Sign-in failed. Check your details and try again.");
    } finally {
      setBusy(false);
    }
  });

  async function signOut() {
    try {
      if (window.KINSA_SUPABASE) await window.KINSA_SUPABASE.auth.signOut();
    } finally {
      currentProfile = null;
      lock("You have signed out.");
    }
  }

  ["logoutButton", "topLogout"].forEach(id => $(id).addEventListener("click", signOut));
  document.querySelectorAll("[data-view]").forEach(button => button.addEventListener("click", () => showView(button.dataset.view)));
  document.querySelectorAll("[data-go]").forEach(button => button.addEventListener("click", () => {
    showView(button.dataset.go);
    if (button.dataset.go === "products") openProductForm();
    if (button.dataset.go === "categories") openCategoryForm();
    if (button.dataset.go === "brands") openBrandForm();
  }));
  $("mobileMenu").addEventListener("click", () => $("sidebar").classList.toggle("open"));
  $("addProductButton").addEventListener("click", () => openProductForm());
  $("addCategoryButton").addEventListener("click", () => openCategoryForm());
  $("addBrandButton").addEventListener("click", () => openBrandForm());
  $("productSearch").addEventListener("input", renderProducts);

  document.addEventListener("click", async event => {
    const close = event.target.closest("[data-close]");
    if (close) $(close.dataset.close).hidden = true;

    const editProduct = event.target.closest("[data-edit-product]");
    if (editProduct) openProductForm(data.products.find(product => product.id === editProduct.dataset.editProduct));

    const deleteProduct = event.target.closest("[data-delete-product]");
    if (deleteProduct && confirm("Delete this product from the shared catalogue?")) {
      try {
        await window.KINSA_DATA.deleteProduct(deleteProduct.dataset.deleteProduct);
        await refreshAndNotify("Product deleted from the shared catalogue.");
      } catch (error) { alert(error.message || "The product could not be deleted."); }
    }

    const editCategory = event.target.closest("[data-edit-category]");
    if (editCategory) openCategoryForm(data.categories.find(category => category.id === editCategory.dataset.editCategory));

    const deleteCategory = event.target.closest("[data-delete-category]");
    if (deleteCategory) {
      const linked = data.products.some(product => product.category === deleteCategory.dataset.deleteCategory);
      if (linked) { alert("This category has products assigned to it. Move or delete those products first."); return; }
      if (confirm("Delete this category from the shared catalogue?")) {
        try {
          await window.KINSA_DATA.deleteCategory(deleteCategory.dataset.deleteCategory);
          await refreshAndNotify("Category deleted.");
        } catch (error) { alert(error.message || "The category could not be deleted."); }
      }
    }

    const editBrand = event.target.closest("[data-edit-brand]");
    if (editBrand) openBrandForm(editBrand.dataset.editBrand);

    const deleteBrand = event.target.closest("[data-delete-brand]");
    if (deleteBrand && confirm("Remove this brand from the shared directory?")) {
      try {
        await window.KINSA_DATA.deleteBrand(deleteBrand.dataset.deleteBrand);
        await refreshAndNotify("Brand removed.");
      } catch (error) { alert(error.message || "The brand could not be removed. Products may still use it."); }
    }
  });

  $("productForm").addEventListener("submit", async event => {
    event.preventDefault();
    const button = $("productForm").querySelector('button[type="submit"]');
    button.disabled = true;
    try {
      let image = $("productImage").value.trim();
      const file = $("productImageFile").files && $("productImageFile").files[0];
      if (file) image = await window.KINSA_DATA.uploadProductImage(file);
      const product = {
        id: $("productId").value,
        name: $("productName").value.trim(),
        category: $("productCategory").value,
        brand: $("productBrand").value,
        price: $("productPrice").value.trim() === "" ? null : Number($("productPrice").value),
        image,
        description: $("productDescription").value.trim(),
        stockQuantity: Math.max(0, Math.floor(Number($("productStockQuantity").value) || 0)),
        status: $("productStatus").value
      };
      if (!product.category) throw new Error("Add or choose a category before saving a product.");
      if (product.price !== null && (!Number.isFinite(product.price) || product.price < 0)) throw new Error("Enter a valid selling price.");
      await window.KINSA_DATA.saveProduct(product);
      $("productForm").hidden = true;
      await refreshAndNotify("Product saved to the shared catalogue.");
    } catch (error) {
      alert(error.message || "The product could not be saved.");
    } finally {
      button.disabled = false;
    }
  });

  $("categoryForm").addEventListener("submit", async event => {
    event.preventDefault();
    const button = $("categoryForm").querySelector('button[type="submit"]');
    button.disabled = true;
    try {
      const oldId = $("categoryIdOriginal").value;
      const oldCategory = data.categories.find(category => category.id === oldId);
      const name = $("categoryName").value.trim();
      if (!name) throw new Error("Enter a category name.");
      const nextSlug = createId(name);
      if (data.categories.some(category => category.id === nextSlug && category.id !== oldId)) {
        throw new Error("A category with that name already exists.");
      }
      await window.KINSA_DATA.saveCategory({
        id: oldId || nextSlug,
        dbId: oldCategory ? oldCategory.dbId : null,
        slug: nextSlug,
        name,
        icon: $("categoryIcon").value.trim() || "⚡",
        description: $("categoryDescription").value.trim(),
        image: $("categoryImage").value.trim(),
        message: $("categoryMessage").value.trim(),
        sortOrder: oldCategory ? oldCategory.sortOrder : data.categories.length + 1,
        isActive: true
      });
      $("categoryForm").hidden = true;
      await refreshAndNotify("Category saved to the shared catalogue.");
    } catch (error) {
      alert(error.message || "The category could not be saved.");
    } finally {
      button.disabled = false;
    }
  });

  $("brandForm").addEventListener("submit", async event => {
    event.preventDefault();
    const oldName = $("brandOriginal").value;
    const name = $("brandName").value.trim();
    if (!name) return;
    if (data.brands.some(brand => brand.toLowerCase() === name.toLowerCase() && brand !== oldName)) {
      alert("That brand is already in the list.");
      return;
    }
    const button = $("brandForm").querySelector('button[type="submit"]');
    button.disabled = true;
    try {
      await window.KINSA_DATA.saveBrand(name, oldName);
      $("brandForm").hidden = true;
      await refreshAndNotify("Brand directory updated across devices.");
    } catch (error) {
      alert(error.message || "The brand could not be saved.");
    } finally {
      button.disabled = false;
    }
  });

  $("exportButton").addEventListener("click", () => {
    const backup = {
      version: 2,
      exportedAt: new Date().toISOString(),
      categories: data.categories,
      brands: data.brands,
      products: data.products
    };
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "kinsa-cloud-backup-" + new Date().toISOString().slice(0, 10) + ".json";
    link.click();
    URL.revokeObjectURL(url);
    notify("Cloud catalogue backup exported.");
  });

  $("importFile").addEventListener("change", async event => {
    const file = event.target.files && event.target.files[0];
    if (!file) return;
    try {
      const imported = JSON.parse(await file.text());
      if (!Array.isArray(imported.products) || !Array.isArray(imported.categories) || !Array.isArray(imported.brands)) {
        throw new Error("Invalid backup format.");
      }
      if (!confirm("Import this backup into the shared KINSA catalogue? Matching items will be updated and new items added. Existing cloud records not in this file will not be deleted.")) return;

      for (const category of imported.categories) {
        const existing = data.categories.find(item => item.id === category.id || item.name.toLowerCase() === String(category.name || "").toLowerCase());
        await window.KINSA_DATA.saveCategory({ ...category, id: existing ? existing.id : "", dbId: existing ? existing.dbId : null, slug: existing ? existing.id : createId(category.name) });
      }
      await loadData();

      for (const brand of imported.brands) {
        if (!data.brands.some(item => item.toLowerCase() === String(brand).toLowerCase())) {
          await window.KINSA_DATA.saveBrand(String(brand), "");
        }
      }
      await loadData();

      for (const product of imported.products) {
        const category = data.categories.find(item => item.id === product.category || item.name.toLowerCase() === String(product.category || "").toLowerCase());
        if (!category) continue;
        const brand = data.brands.find(item => item.toLowerCase() === String(product.brand || "").toLowerCase());
        await window.KINSA_DATA.saveProduct({
          ...product,
          id: product.id,
          category: category.id,
          brand: brand || "",
          stockQuantity: product.stockQuantity !== undefined ? product.stockQuantity : (product.inStock ? 1 : 0),
          status: product.status || "active"
        });
      }
      await refreshAndNotify("Backup imported into the shared catalogue.");
    } catch (error) {
      alert(error.message || "Could not import this KINSA backup.");
    } finally {
      event.target.value = "";
    }
  });

  $("changePasswordLink").addEventListener("click", () => showView("security"));
  $("changePasswordForm").addEventListener("submit", async event => {
    event.preventDefault();
    const next = $("newPassword").value;
    const confirmNext = $("confirmPassword").value;
    if (next.length < 12) { $("passwordMessage").textContent = "Use at least 12 characters."; return; }
    if (next !== confirmNext) { $("passwordMessage").textContent = "The passwords do not match."; return; }
    const result = await window.KINSA_SUPABASE.auth.updateUser({ password: next });
    if (result.error) { $("passwordMessage").textContent = result.error.message; return; }
    $("changePasswordForm").reset();
    $("passwordMessage").textContent = "Your account password has been updated.";
    notify("Password updated.");
  });

  checkExistingSession();
})();
