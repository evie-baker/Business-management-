# Crumb & Co. — Bakery Business Manager

A complete, responsive workspace for tracking bakery ingredient costs, costing recipes, pricing products, reviewing profitability, and managing customer orders.

## Run it

This is a dependency-free browser app. Open `index.html` in a modern browser, or serve this folder with any static file server. No Supabase account, build step, or environment configuration is needed.

> Google Fonts are used when available; the app falls back to system fonts if you’re offline.

## What’s included

- **Overview:** sales and profit snapshot, recent orders, and quick-start links.
- **Ingredients:** unit costs, categories, units, suppliers, and search.
- **Recipes:** ingredient-level batch costing and cost-per-yield calculations.
- **Products:** recipe, packaging, labour, markup, suggested price, and gross margin.
- **Orders:** customer details, due dates, line items, status tracking, and totals.
- **Profitability:** estimated gross profit and margin per product and across completed orders.
- **Settings & backup:** business profile, currency, default labour rate, JSON export, and validated import.

## Data and future Supabase integration

The UI only uses the `BakeLedgerStore` data-store API. `storage.js` contains the storage boundary and the current `LocalStorageAdapter`; all data is saved in browser local storage under `crumb-co-business-data`. The adapter can later be replaced with a Supabase-backed implementation while leaving the screens and calculations intact.

Use **Settings & backup → Export all data** to download a versioned JSON backup. Importing a backup replaces the current local dataset, after confirmation. Keep backups before clearing browser data or moving to another device.

This is local-only storage for now: there is no login, cloud sync, or cross-device backup. Profitability figures are estimates and use current ingredient/product costs rather than historical cost snapshots.

## Data model (schema v1)

- `settings`: business name, currency, default hourly labour rate.
- `ingredients`: name, category, purchase unit, cost per unit, supplier.
- `recipes`: name, yield, yield unit, ingredient quantities, method notes.
- `products`: name, linked recipe, packaging and labour costs, markup, optional price override.
- `orders`: customer, due date, status, product line items, contact details, notes.

All records are stored in one versioned document to make a later migration straightforward. No sample records are inserted; the workspace starts empty and ready for real business data.
currency should be Ghana cedis
