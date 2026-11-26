# Crumb & Co. — Bakery Business Manager

A responsive bakery workspace for tracking ingredients, costing recipes and finished products, pricing with target profit margins, reviewing profitability, and managing customer orders.

## Run it

This is a dependency-free browser app. Open `index.html` in a modern browser or serve this folder with a static file server. Costing data currently persists in this browser's local storage.

## Product costing and pricing

Open **Product costing** in the sidebar to combine multiple saved recipe batches with ingredients, decorations, packaging, and additional production expenses. Each size/height/layer configuration is a separate product costing. Add overheads and choose which ones apply to each product. The screen reports direct and fully loaded cost separately and prices products with the profit-margin formula `price = total cost / (1 - target margin)`. Margins must be below 100%.

Approved prices are stored separately from suggested prices. A change to current ingredient/recipe/overhead costs flags a product for review; the app does not automatically change the approved price. Saving a different selling price records the prior approved price in the product's price history. Category margin defaults, search/filter, compare, print and CSV export are available.

Ghana cedi (GHS) is the default currency. Existing settings and saved records are retained; older backups without overheads are normalized with an empty overhead list.

## Existing functionality

Overview, ingredients, recipes, products, orders, profitability, and settings/backup remain part of the existing app. The original product screen is retained; the dedicated costing workflow is available as **Product costing**.

## Data storage / Supabase

The existing repository does **not** contain a configured Supabase client, URL, key, schema, or migration. The current store remains localStorage-backed. Product, overhead, and price-history data are persisted through the existing store boundary on this device, not synced to Supabase. To enable Supabase, configure project credentials securely and create/migrate tables for settings, ingredients, recipes, products, orders, and overheads before swapping the storage adapter. Do not put a service-role key in browser code.

## Tests

Run `node tests/calculations.test.js` to exercise unit conversion, recipe scaling/costing, multi-recipe product cost, add-ons, overhead allocation, margin pricing, and validation.
