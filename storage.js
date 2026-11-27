/* Persistence boundary. Local-only by default; configure a Supabase adapter explicitly before use. */
(function (global) {
  'use strict';
  const STORAGE_KEY = 'crumb-co-business-data';
  const SCHEMA_VERSION = 2;
  const emptyState = () => ({ schemaVersion: SCHEMA_VERSION,
    settings: { businessName: 'My bakery', currency: 'GHS', hourlyRate: 18, categoryMargins: {} },
    ingredients: [], recipes: [], products: [], orders: [], overheads: [] });

  class LocalStorageAdapter {
    async load() {
      try {
        const raw = global.localStorage.getItem(STORAGE_KEY);
        return raw ? normalize(JSON.parse(raw)) : emptyState();
      } catch (error) { console.warn('Could not read local bakery data.', error); return emptyState(); }
    }
    async save(state) { global.localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }
  }
  function normalize(value) {
    const base = emptyState();
    if (!value || typeof value !== 'object') return base;
    return { schemaVersion: SCHEMA_VERSION, settings: { ...base.settings, ...(value.settings || {}),
      // This workspace uses Ghana cedis consistently, including for previously saved profiles.
      currency: 'GHS', categoryMargins: value.settings?.categoryMargins || {} },
      ingredients: Array.isArray(value.ingredients) ? value.ingredients : [], recipes: Array.isArray(value.recipes) ? value.recipes : [],
      products: Array.isArray(value.products) ? value.products : [], orders: Array.isArray(value.orders) ? value.orders : [],
      overheads: Array.isArray(value.overheads) ? value.overheads : [] };
  }
  class DataStore {
    constructor(adapter) { this.adapter = adapter; this.state = emptyState(); this.listeners = new Set(); }
    async initialize() { this.state = await this.adapter.load(); return this.snapshot(); }
    snapshot() { return JSON.parse(JSON.stringify(this.state)); }
    subscribe(listener) { this.listeners.add(listener); return () => this.listeners.delete(listener); }
    async commit(nextState) {
      const safe = normalize(nextState); await this.adapter.save(safe); this.state = safe;
      const copy = this.snapshot(); this.listeners.forEach(listener => listener(copy)); return copy;
    }
    list(collection) { return this.snapshot()[collection] || []; }
    async upsert(collection, record) {
      if (!['ingredients', 'recipes', 'products', 'orders', 'overheads'].includes(collection)) throw new Error('Unknown collection.');
      const rows = [...this.state[collection]], index = rows.findIndex(row => row.id === record.id);
      const now = new Date().toISOString();
      if (index >= 0) rows[index] = { ...rows[index], ...record, updatedAt: now };
      else rows.unshift({ ...record, id: record.id || makeId(), createdAt: now, updatedAt: now });
      return this.commit({ ...this.state, [collection]: rows });
    }
    async remove(collection, id) {
      if (!Array.isArray(this.state[collection])) throw new Error('Unknown collection.');
      return this.commit({ ...this.state, [collection]: this.state[collection].filter(row => row.id !== id) });
    }
    async updateSettings(settings) { return this.commit({ ...this.state, settings: { ...this.state.settings, ...settings } }); }
    async replaceFromImport(value) {
      const parsed = typeof value === 'string' ? JSON.parse(value) : value;
      if (!parsed || typeof parsed !== 'object' || !['ingredients','recipes','products','orders'].every(key => Array.isArray(parsed[key])))
        throw new Error('This file does not look like a Crumb & Co. backup.');
      return this.commit(parsed);
    }
    exportJSON() { return JSON.stringify({ ...this.snapshot(), exportedAt: new Date().toISOString(), app: 'Crumb & Co. Bakery Manager' }, null, 2); }
  }
  function makeId() { return global.crypto?.randomUUID ? global.crypto.randomUUID() : `id-${Date.now()}-${Math.random().toString(16).slice(2)}`; }
  // Supabase must be configured by the host; never silently imply local data is synced.
  global.BakeLedgerStore = new DataStore(new LocalStorageAdapter());
})(window);
