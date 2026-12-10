# KINSA V3 Supabase Edition — change log

## Retail UX and security refinement

- Updated the business contact number to **0717 867 128**. The phone and WhatsApp links are generated from `js/config.js` so the storefront has one source of truth.
- Added marketplace-style product search, category navigation, brand filtering and price/name sorting.
- Added a browser-local enquiry list that sends product names and quantities to KINSA on WhatsApp for a quotation. It does not confirm an order or payment.
- Added clear prompts to confirm exact model/specification, availability, warranty and collection/delivery details with KINSA.
- Preserved the V3 visual identity, original category imagery and static HTML/CSS/JavaScript structure for SPCK.
- Restricted profile role management to the active owner. Newly invited Auth users receive an inactive staff profile until approved by the owner.
- No products, ratings, warranty terms, delivery promises or stock quantities were invented.

## Database state at package preparation

- 9 public tables with Row Level Security enabled.
- 15 active categories and 18 brand records.
- 0 products and 0 user profiles; the first owner still needs to be invited and promoted using the documented setup script.
- The existing Supabase project includes the product-image storage bucket and stock audit trigger.
