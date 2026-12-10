# KINSA ELECTRICALS — V3 Supabase Storefront

A mobile-friendly KINSA storefront and family dashboard built with plain HTML, CSS and JavaScript. The original V3 design and category imagery are retained. Products, categories and brands are now designed to load from the shared KINSA Supabase database instead of browser-only local storage.

## Open and edit in SPCK on Android

1. Download and extract `kinsa-electricals-spck-v3-supabase.zip`.
2. In SPCK Editor, choose **Open Project** and select the extracted `kinsa-spck-store` folder.
3. Open `index.html` and use Preview / Run.
4. Keep `css`, `js`, `images` and `supabase` folders together.
5. Preview needs internet access because the Supabase JavaScript SDK is loaded from jsDelivr. Use SPCK's local web preview or an HTTPS deployment, not a `file://` address.

## Files you will edit

- `index.html` — storefront sections and page text.
- `admin.html` — KINSA family dashboard layout.
- `css/style.css` and `css/admin.css` — storefront and dashboard styling.
- `js/config.js` — the single source for the KINSA phone number, WhatsApp number, Instagram and fallback category imagery. Update the phone here; the storefront links follow automatically.
- `js/supabase-config.js` — public Supabase URL and publishable key. These are designed for browser use; **never place a Supabase service-role or secret key in this file**.
- `js/store-data.js` — shared catalogue adapter (Supabase reads/writes).
- `js/app.js` — storefront rendering and WhatsApp enquiries.
- `js/admin.js` — family dashboard and account handling.
- `images/` — category showcase images.
- `supabase/migrations/` — SQL migrations already applied to the connected KINSA database.
- `supabase/setup/` — one-time account-role SQL scripts.

## Supabase connection

This build is configured for KINSA's existing Supabase project and `kinsa-product-images` Storage bucket. It uses the browser-safe publishable key. Database Row Level Security controls access; the browser key is not a substitute for RLS.

The JavaScript SDK is pinned to `@supabase/supabase-js` 2.120.0 through the CDN.

### First owner account setup (required before admin sign-in)

No owner email or account was supplied when this package was prepared. There is deliberately no shared default password or public sign-up page. Complete these steps once:

1. Open the KINSA Supabase project dashboard.
2. Go to **Authentication → Users** and invite the first trusted KINSA owner email. Complete the invitation flow and set a strong password.
3. The database trigger automatically creates an **inactive** profile with the restricted `staff` role. This does not grant dashboard access or expanded catalogue visibility until the owner activates the account.
4. Open **SQL Editor**. In `supabase/setup/promote-first-owner.sql`, replace `REPLACE_OWNER_EMAIL_HERE` with the exact invited email, then run the SQL. This promotes only that invited user to `owner`.
5. Open `admin.html`, sign in using that email and password.
6. Keep sign-ups invitation-only. Invite family members through Supabase Auth, then use `supabase/setup/promote-family-admin.sql` with their exact email to grant the `admin` role. Do not promote unknown accounts.

The owner promotion script is intentionally separate from the app. Do not publish or expose the SQL Editor, database password or service-role key.

## Catalogue and stock rules

- Only published products with a recorded stock quantity above zero appear in the storefront. Draft products and zero-stock products remain hidden from visitors.
- Add a product only after verifying the model, selling price and physical stock. No products or prices are invented in this build.
- Product photos uploaded from the dashboard must be JPG, PNG or WebP and no larger than 5 MB. They are saved in the `kinsa-product-images` bucket.
- Category photos remain local V3 showcase images unless you upload a replacement.
- When product stock is created or changed, the database records an opening or adjustment movement in `inventory_movements`.
- Customers can build an enquiry list and send item names and requested quantities to KINSA on WhatsApp. The list is stored only in that visitor’s browser; sending it is an enquiry, not a confirmed order or payment. Confirm price, exact model/specification, warranty and fulfilment details with KINSA before committing.

## Backups

Use **Overview → Export backup** from the admin dashboard to download a JSON copy of the shared categories, brands and products. Keep the file somewhere private. Import merges items into the shared cloud catalogue and does not automatically delete records absent from the backup.

## GitHub and Vercel hosting

This folder is ready to place in a GitHub repository. No GitHub repository or Vercel deployment has been created by this package.

1. Create a private GitHub repository for the source code.
2. Upload the contents of this project folder (the files inside `kinsa-spck-store`, not an extra nested copy of the folder).
3. In Vercel, import that GitHub repository. Use the project root, with **no build command** and the default static output.
4. After deployment, test the storefront, the admin sign-in, product creation, image upload, and the view from another device.
5. Add the final domain only after the site and access controls are verified.

The included `vercel.json` adds basic security response headers. The admin page also has `noindex` metadata, but that is not access control; Supabase Auth and RLS provide the actual data permissions. Only an active owner/admin can manage products. Profile-role management is owner-only, and newly invited accounts are inactive until the owner enables them.

## Important

The Supabase database schema, category rows, brand directory, account-profile trigger, stock audit trigger and RLS policies exist in the connected project. The first owner account is not yet promoted because the owner's email has not been provided. Do not consider the dashboard usable until the first owner setup above has been completed and tested.

## Shopping experience principles

The storefront uses common, familiar retail patterns as inspiration, not copied brand assets or layouts:

- Jumia-style product discovery: search, category browsing, brand filters, sorting and an enquiry list.
- Alibaba-style quotation requests: customers can send a grouped item list with quantities for project or bulk quotations.
- Oraimo-style product clarity: category-led browsing and prompts to confirm exact model, compatibility and warranty details. KINSA does not display ratings, warranty terms, delivery promises or stock claims unless these are verified and entered by the business.

The KINSA visual identity remains orange, white and charcoal.
