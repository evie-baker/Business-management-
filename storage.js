/* Storage boundary for Crumb & Co.
 * The app defaults to browser localStorage and needs no remote service or credentials.
 * DataStore depends only on the small adapter contract: async load() and async save(state).
 * A future online adapter can implement that contract without changing the UI or calculations.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) {
    root.BakeLedgerStorage = api;
    root.BakeLedgerStore = new api.DataStore(new api.LocalStorageAdapter(root.localStorage));
  }
})(typeof window !== 'undefined' ? window : null, function () {
  'use strict';
  const STORAGE_KEY = 'crumb-co-business-data';
  const SCHEMA_VERSION = 1;
  const COLLECTIONS = ['ingredients', 'recipes', 'products', 'orders'];
  const emptyState = () => ({
    schemaVersion: SCHEMA_VERSION,
    settings: { businessName: 'My bakery', currency: 'GHS', hourlyRate: 18 },
    ingredients: [], recipes: [], products: [], orders: []
  });

  class LocalStorageAdapter {
    constructor(storage) {
      if (!storage || typeof storage.getItem !== 'function' || typeof storage.setItem !== 'function') {
        throw new Error('Browser local storage is unavailable. Use a modern browser with site storage enabled.');
      }
      this.storage = storage;
    }
    async load() {
      try {
        const raw = this.storage.getItem(STORAGE_KEY);
        return raw ? normalize(JSON.parse(raw)) : emptyState();
      } catch (error) {
        console.warn('Saved bakery data could not be read; starting with an empty workspace.', error);
        return emptyState();
      }
    }
    async save(value) {
      try {
        this.storage.setItem(STORAGE_KEY, JSON.stringify(value));
      } catch (error) {
        throw new Error(`Could not save bakery data to this browser: ${error.message || error}`);
      }
    }
  }

  function normalize(value) {
    const base = emptyState();
    if (!value || typeof value !== 'object') return base;
    const settings = { ...base.settings, ...(value.settings || {}) };
    // Migrate the original starter currency to the requested business currency.
    if (!value.settings || !value.settings.currency || value.settings.currency === 'USD') settings.currency = 'GHS';
    return {
      schemaVersion: SCHEMA_VERSION,
      settings,
      ingredients: Array.isArray(value.ingredients) ? value.ingredients : [],
      recipes: Array.isArray(value.recipes) ? value.recipes : [],
      products: Array.isArray(value.products) ? value.products : [],
      orders: Array.isArray(value.orders) ? value.orders : []
    };
  }

  class DataStore {
    constructor(adapter) {
      if (!adapter || typeof adapter.load !== 'function' || typeof adapter.save !== 'function') {
        throw new TypeError('A storage adapter must implement async load() and save(state).');
      }
      this.adapter = adapter;
      this.state = emptyState();
      this.listeners = new Set();
    }
    async initialize() { this.state = normalize(await this.adapter.load()); return this.snapshot(); }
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
      if (!COLLECTIONS.includes(collection)) throw new Error('Unknown collection.');
      const rows = [...this.state[collection]];
      const index = rows.findIndex(row => row.id === record.id);
      if (index >= 0) rows[index] = { ...rows[index], ...record, updatedAt: new Date().toISOString() };
      else rows.unshift({ ...record, id: record.id || makeId(), createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() });
      return this.commit({ ...this.state, [collection]: rows });
    }
    async remove(collection, id) {
      if (!COLLECTIONS.includes(collection)) throw new Error('Unknown collection.');
      return this.commit({ ...this.state, [collection]: this.state[collection].filter(row => row.id !== id) });
    }
    async updateSettings(settings) { return this.commit({ ...this.state, settings: { ...this.state.settings, ...settings } }); }
    async replaceFromImport(value) {
      const parsed = typeof value === 'string' ? JSON.parse(value) : value;
      if (!parsed || typeof parsed !== 'object' || !COLLECTIONS.every(key => Array.isArray(parsed[key]))) {
        throw new Error('This file does not look like a Crumb & Co. backup.');
      }
      return this.commit(parsed);
    }
    exportJSON() {
      return JSON.stringify({ ...this.snapshot(), exportedAt: new Date().toISOString(), app: 'Crumb & Co. Bakery Manager' }, null, 2);
    }
  }
  function makeId() {
    return typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `id-${Date.now()}-${Math.random().toString(16).slice(2)}`;
  }
  return { LocalStorageAdapter, DataStore, emptyState, normalize, STORAGE_KEY, SCHEMA_VERSION };
});
