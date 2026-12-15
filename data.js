/* =========================================================
   COMMAND CENTER — data layer
   Step 2.2: saves on THIS device only (browser storage).
   Phase 3 swaps the inside of this file for cloud sync;
   the rest of the app keeps calling the same functions.
   ========================================================= */
(function () {
  "use strict";
  const KEY = "cc-data-v1";
  const listeners = [];
  let state = { items: [], meta: {} };
  let saveOk = true;

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.items)) state = { items: parsed.items, meta: parsed.meta || {} };
      }
    } catch (e) { saveOk = false; }
  }
  function persist() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); saveOk = true; }
    catch (e) { saveOk = false; }
    listeners.forEach((fn) => { try { fn(); } catch (e) {} });
  }
  const nowIso = () => new Date().toISOString();
  const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

  const db = {
    /* every record, including deleted ones (kept as "tombstones" so sync works later) */
    all() { return state.items.filter((i) => !i.deleted); },
    get(id) { return state.items.find((i) => i.id === id && !i.deleted) || null; },
    add(fields) {
      const n = nowIso();
      const item = Object.assign({ id: newId(), kind: "todo", createdAt: n, updatedAt: n, deleted: false }, fields);
      state.items.push(item); persist(); return item;
    },
    update(id, patch) {
      const it = state.items.find((i) => i.id === id);
      if (!it) return null;
      Object.assign(it, patch, { updatedAt: nowIso() }); persist(); return it;
    },
    remove(id) { return db.update(id, { deleted: true }); },
    restore(id) { return db.update(id, { deleted: false }); },
    meta(key, value) {
      if (value === undefined) return state.meta[key];
      state.meta[key] = value; persist();
    },
    onChange(fn) { listeners.push(fn); },
    get saving() { return saveOk; },
  };

  load();
  // Ask the browser to keep this data even when space runs low (best effort).
  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) {}
  window.CCDB = db;
})();
