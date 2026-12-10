/* KINSA cloud data adapter. All writes go to Supabase and are enforced by RLS. */
(function () {
  "use strict";

  const config = window.KINSA_CONFIG || {};
  const fallbackCategories = Array.isArray(config.categories) ? config.categories : [];
  const bucketName = (window.KINSA_SUPABASE_CONFIG || {}).productImageBucket || "kinsa-product-images";
  let lastLoaded = { categories: [], brands: [], brandRecords: [], products: [] };

  function client() {
    if (!window.KINSA_SUPABASE) {
      throw new Error(window.KINSA_SUPABASE_ERROR || "Supabase is not configured.");
    }
    return window.KINSA_SUPABASE;
  }

  function slugify(value) {
    return String(value || "").toLowerCase().trim()
      .replace(/&/g, " and ")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "kinsa-item";
  }

  function categoryFallback(slug) {
    const aliases = {
      "lighting-led-bulbs": "lighting",
      "emergency-lighting": "emergency",
      "chargers-cables": "chargers",
      "electrical-accessories": "accessories",
      "switches-sockets": "accessories",
      "cctv-security": "cctv",
      "electric-fencing": "fencing",
      "drills-power-tools": "drills",
      "toolboxes-hand-tools": "toolboxes",
      "water-pumps": "pumps",
      "electrical-tapes": "tapes",
      "screwdrivers-installation-tools": "tools",
      "solar-lighting": "lighting",
      "other-electrical-electronic": "accessories"
    };
    const target = aliases[slug] || slug;
    return fallbackCategories.find(item => item.id === target) || null;
  }

  function mapCategory(row) {
    const fallback = categoryFallback(row.slug) || {};
    return {
      id: row.slug,
      dbId: row.id,
      name: row.name,
      description: row.description || fallback.description || "Ask us about available products and options.",
      image: row.image_url || fallback.image || "",
      icon: row.icon || fallback.icon || "⚡",
      message: row.whatsapp_message || fallback.message || "Please share available options and current prices.",
      isActive: row.is_active,
      sortOrder: row.sort_order || 0
    };
  }

  function mapProduct(row, categoryById, brandById) {
    const category = categoryById.get(row.category_id);
    const brand = brandById.get(row.brand_id);
    const stockQuantity = Number(row.stock_quantity || 0);
    return {
      id: row.id,
      slug: row.slug,
      name: row.name,
      category: category ? category.id : "",
      brand: brand ? brand.name : "",
      price: row.selling_price === null ? null : Number(row.selling_price),
      discountType: row.discount_type || "",
      discountValue: row.discount_value === null ? null : Number(row.discount_value),
      discountStartsAt: row.discount_starts_at || "",
      discountEndsAt: row.discount_ends_at || "",
      image: row.image_url || "",
      description: row.description || "",
      inStock: stockQuantity > 0,
      stockQuantity,
      status: row.status,
      isFeatured: row.is_featured === true
    };
  }

  async function loadRemote(adminMode) {
    const db = client();
    let categoryQuery = db.from("categories").select("*").order("sort_order", { ascending: true });
    let brandQuery = db.from("brands").select("*").order("name", { ascending: true });
    let productQuery = db.from("products").select("*").order("created_at", { ascending: false });

    if (!adminMode) {
      categoryQuery = categoryQuery.eq("is_active", true);
      brandQuery = brandQuery.eq("is_active", true);
      productQuery = productQuery.eq("status", "active").gt("stock_quantity", 0);
    }

    const [categoryResult, brandResult, productResult] = await Promise.all([
      categoryQuery, brandQuery, productQuery
    ]);

    if (categoryResult.error) throw categoryResult.error;
    if (brandResult.error) throw brandResult.error;
    if (productResult.error) throw productResult.error;

    const categories = (categoryResult.data || []).map(mapCategory);
    const brandRecords = brandResult.data || [];
    const brands = brandRecords.map(item => item.name);
    const categoryById = new Map(categories.map(item => [item.dbId, item]));
    const brandById = new Map(brandRecords.map(item => [item.id, item]));
    const products = (productResult.data || []).map(row => mapProduct(row, categoryById, brandById)).filter(product => product.category);

    lastLoaded = { categories, brands, brandRecords, products };
    return lastLoaded;
  }

  function loadDefaults() {
    return {
      categories: fallbackCategories.map(item => ({ ...item, dbId: null })),
      brands: Array.isArray(config.brands) ? config.brands.slice() : [],
      brandRecords: [],
      products: Array.isArray(window.KINSA_PRODUCTS) ? window.KINSA_PRODUCTS.slice() : []
    };
  }

  async function loadStorefront() {
    try {
      return await loadRemote(false);
    } catch (error) {
      console.error("KINSA cloud catalogue could not load. Showing the safe local showcase instead.", error);
      return loadDefaults();
    }
  }

  async function loadAdmin() {
    return loadRemote(true);
  }

  async function saveCategory(category) {
    const db = client();
    const existing = lastLoaded.categories.find(item => item.dbId === category.dbId || item.id === category.id);
    const payload = {
      name: String(category.name || "").trim(),
      slug: slugify(category.slug || category.name),
      description: String(category.description || "").trim() || null,
      image_url: String(category.image || "").trim() || null,
      icon: String(category.icon || "⚡").trim(),
      whatsapp_message: String(category.message || "").trim() || null,
      sort_order: Number.isFinite(Number(category.sortOrder)) ? Number(category.sortOrder) : lastLoaded.categories.length + 1,
      is_active: category.isActive !== false
    };
    let result;
    if (existing && existing.dbId) {
      result = await db.from("categories").update(payload).eq("id", existing.dbId).select("*").single();
    } else {
      result = await db.from("categories").insert(payload).select("*").single();
    }
    if (result.error) throw result.error;
    return mapCategory(result.data);
  }

  async function deleteCategory(slug) {
    const db = client();
    const category = lastLoaded.categories.find(item => item.id === slug);
    if (!category || !category.dbId) throw new Error("Category not found in the shared database.");
    const result = await db.from("categories").delete().eq("id", category.dbId);
    if (result.error) throw result.error;
  }

  async function saveBrand(name, oldName) {
    const db = client();
    const cleanName = String(name || "").trim();
    if (!cleanName) throw new Error("Enter a brand name.");
    const existing = oldName ? lastLoaded.brandRecords.find(item => item.name === oldName) : null;
    let result;
    if (existing) {
      result = await db.from("brands").update({ name: cleanName, is_active: true }).eq("id", existing.id).select("*").single();
    } else {
      result = await db.from("brands").insert({ name: cleanName, is_active: true }).select("*").single();
    }
    if (result.error) throw result.error;
    return result.data;
  }

  async function deleteBrand(name) {
    const db = client();
    const brand = lastLoaded.brandRecords.find(item => item.name === name);
    if (!brand) throw new Error("Brand not found in the shared database.");
    const result = await db.from("brands").delete().eq("id", brand.id);
    if (result.error) throw result.error;
  }

  async function saveProduct(product) {
    const db = client();
    const category = lastLoaded.categories.find(item => item.id === product.category);
    if (!category || !category.dbId) throw new Error("Choose a category from the shared catalogue.");
    const brand = product.brand ? lastLoaded.brandRecords.find(item => item.name === product.brand) : null;
    if (product.brand && !brand) throw new Error("Choose a brand from the shared brand list or add it first.");

    const validUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(String(product.id || ""));
    const productId = validUuid ? product.id : null;
    const old = productId ? lastLoaded.products.find(item => item.id === productId) : null;
    const safeSlug = old && old.slug ? old.slug : slugify(product.name) + "-" + Date.now().toString(36);
    const payload = {
      name: String(product.name || "").trim(),
      slug: safeSlug,
      description: String(product.description || "").trim() || null,
      category_id: category.dbId,
      brand_id: brand ? brand.id : null,
      selling_price: product.price === null || product.price === "" ? null : Number(product.price),
      stock_quantity: Math.max(0, Math.floor(Number(product.stockQuantity) || 0)),
      low_stock_threshold: 5,
      image_url: String(product.image || "").trim() || null,
      status: product.status === "draft" ? "draft" : "active",
      is_featured: product.isFeatured === true
    };

    let result;
    if (productId) {
      result = await db.from("products").update(payload).eq("id", productId).select("*").single();
    } else {
      result = await db.from("products").insert(payload).select("*").single();
    }
    if (result.error) throw result.error;
    return result.data;
  }

  async function deleteProduct(id) {
    const result = await client().from("products").delete().eq("id", id);
    if (result.error) throw result.error;
  }

  async function uploadProductImage(file) {
    if (!file) return null;
    if (!/^image\/(jpeg|png|webp)$/i.test(file.type)) {
      throw new Error("Use a JPG, PNG or WebP image.");
    }
    if (file.size > 5 * 1024 * 1024) throw new Error("The image must be 5 MB or smaller.");
    const safeName = file.name.toLowerCase().replace(/[^a-z0-9._-]+/g, "-").replace(/^-+|-+$/g, "") || "product-image";
    const path = "products/" + Date.now() + "-" + safeName;
    const uploaded = await client().storage.from(bucketName).upload(path, file, {
      cacheControl: "3600",
      contentType: file.type,
      upsert: false
    });
    if (uploaded.error) throw uploaded.error;
    const publicUrl = client().storage.from(bucketName).getPublicUrl(path);
    return publicUrl.data.publicUrl;
  }

  window.KINSA_DATA = {
    loadStorefront,
    loadAdmin,
    saveCategory,
    deleteCategory,
    saveBrand,
    deleteBrand,
    saveProduct,
    deleteProduct,
    uploadProductImage,
    loadDefaults,
    slugify
  };
})();
