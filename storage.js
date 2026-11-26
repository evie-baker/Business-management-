/* Persistence boundary. UI code talks to the Store API, not browser storage.
   Replace LocalStorageAdapter with a Supabase adapter later without changing screens. */
(function (global) {
  'use strict';
  const STORAGE_KEY = 'crumb-co-business-data';
  const SCHEMA_VERSION = 1;
  const emptyState = () => ({
    schemaVersion: SCHEMA_VERSION,
    settings: { businessName: 'My bakery', currency: 'USD', hourlyRate: 18 },
    ingredients: [], recipes: [], products: [], orders: []
  });

  class LocalStorageAdapter {
    async load() {
      try {
        const raw = global.localStorage.getItem(STORAGE_KEY);
        if (!raw) return emptyState();
        const parsed = JSON.parse(raw);
        return normalize(parsed);
      } catch (error) {
        console.warn('Could not read local bakery data.', error);
        return emptyState();
      }
    }
    async save(state) {
      global.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    }
  }

  function normalize(value) {
    const base = emptyState();
    if (!value || typeof value !== 'object') return base;
    return {
      schemaVersion: SCHEMA_VERSION,
      settings: { ...base.settings, ...(value.settings || {}) },
      ingredients: Array.isArray(value.ingredients) ? value.ingredients : [],
      recipes: Array.isArray(value.recipes) ? value.recipes : [],
      products: Array.isArray(value.products) ? value.products : [],
      orders: Array.isArray(value.orders) ? value.orders : []
    };
  }

  class DataStore {
    constructor(adapter) { this.adapter = adapter; this.state = emptyState(); this.listeners = new Set(); }
    async initialize() { this.state = await this.adapter.load(); return this.snapshot(); }
    snapshot() { return JSON.parse(JSON.stringify(this.state)); }
    subscribe(listener) { this.listeners.add(listener); return () => this.listeners.delete(listener); }
    async commit(nextState) {
      const safe = normalize(nextState);
      await this.adapter.save(safe);
      this.state = safe;
      const copy = this.snapshot();
      this.listeners.forEach(listener => listener(copy));
      return copy;
    }
    list(collection) { return this.snapshot()[collection] || []; }
    async upsert(collection, record) {
      if (!['ingredients', 'recipes', 'products', 'orders'].includes(collection)) throw new Error('Unknown collection.');
      const rows = [...this.state[collection]];
      const index = rows.findIndex(row => row.id === record.id);
      if (index >= 0) rows[index] = { ...rows[index], ...record, updatedAt: new Date().toISOString() };
      else rows.unshift({ ...record, id: record.id || makeId(), createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() });
      return this.commit({ ...this.state, [collection]: rows });
    }
    async remove(collection, id) {
      return this.commit({ ...this.state, [collection]: this.state[collection].filter(row => row.id !== id) });
    }
    async updateSettings(settings) { return this.commit({ ...this.state, settings: { ...this.state.settings, ...settings } }); }
    async replaceFromImport(value) {
      const parsed = typeof value === 'string' ? JSON.parse(value) : value;
      if (!parsed || typeof parsed !== 'object' || !['ingredients','recipes','products','orders'].every(key => Array.isArray(parsed[key]))) {
        throw new Error('This file does not look like a Crumb & Co. backup.');
      }
      return this.commit(parsed);
    }
    exportJSON() {
      return JSON.stringify({ ...this.snapshot(), exportedAt: new Date().toISOString(), app: 'Crumb & Co. Bakery Manager' }, null, 2);
    }
  }
  function makeId() { return global.crypto && global.crypto.randomUUID ? global.crypto.randomUUID() : `id-${Date.now()}-${Math.random().toString(16).slice(2)}`; }

  // Adapter seam: configure a different adapter here when the Supabase stage begins.
  global.BakeLedgerStore = new DataStore(new LocalStorageAdapter());
})(window);
