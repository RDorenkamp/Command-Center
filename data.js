/* =========================================================
   COMMAND CENTER — data layer
   Everything is saved on this device first (works offline).
   Phase 3: each change is also marked "waiting to sync", and
   sync.js copies it to your Supabase database when it can.
   ========================================================= */
(function () {
  "use strict";
  const KEY = "cc-data-v1";
  const SNAP_KEY = "cc-snaps";
  const OLD = "2000-01-01T00:00:00.000Z";
  const TITLED = { todo: 1, meeting: 1, note: 1, book: 1 };
  const NATURAL = { gday: "date", gweek: "sun", gmetric: "key", gtask: "tid", workout: "date", review: "week", project: "name", calfile: "name" };
  const listeners = [], localListeners = [];
  // dirty / dirtyMeta: changes made on this device that the cloud hasn't confirmed yet
  let state = { items: [], meta: {}, metaAt: {}, dirty: {}, dirtyMeta: {} };
  let saveOk = true;

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const p = JSON.parse(raw);
        if (p && Array.isArray(p.items)) state = { items: p.items, meta: p.meta || {}, metaAt: p.metaAt || {}, dirty: p.dirty || {}, dirtyMeta: p.dirtyMeta || {} };
      }
    } catch (e) { saveOk = false; }
  }
  function write() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); saveOk = true; }
    catch (e) { saveOk = false; }
  }
  function persist(local) {
    write();
    listeners.forEach((fn) => { try { fn(); } catch (e) {} });
    if (local) localListeners.forEach((fn) => { try { fn(); } catch (e) {} });
  }
  const nowIso = () => new Date().toISOString();
  const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const find = (id) => state.items.find((i) => i.id === id);
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const replace = (it, next) => { Object.keys(it).forEach((k) => delete it[k]); Object.assign(it, next); };
  const same = (a, b) => { const x = Object.assign({}, a), y = Object.assign({}, b); delete x.updatedAt; delete y.updatedAt; return JSON.stringify(x) === JSON.stringify(y); };

  const db = {
    /* every live record (deleted ones are kept as "tombstones" so a delete can sync) */
    all() { return state.items.filter((i) => !i.deleted); },
    get(id) { const i = find(id); return i && !i.deleted ? i : null; },
    add(fields) {
      const n = nowIso();
      const item = Object.assign({ id: newId(), kind: "todo", createdAt: n, updatedAt: n, deleted: false }, fields);
      state.items.push(item); state.dirty[item.id] = 1; persist(true); return item;
    },
    update(id, patch) {
      const it = find(id);
      if (!it) return null;
      Object.assign(it, patch, { updatedAt: nowIso() }); state.dirty[id] = 1; persist(true); return it;
    },
    remove(id) { return db.update(id, { deleted: true }); },
    restore(id) { return db.update(id, { deleted: false }); },
    meta(key, value) {
      if (value === undefined) return state.meta[key];
      state.meta[key] = value; state.metaAt[key] = nowIso(); state.dirtyMeta[key] = 1; persist(true);
    },
    onChange(fn) { listeners.push(fn); },
    onLocalChange(fn) { localListeners.push(fn); },
    get saving() { return saveOk; },

    /* ---------- for sync.js ---------- */
    pendingCount() { return Object.keys(state.dirty).length + Object.keys(state.dirtyMeta).length; },
    // A frozen copy of everything waiting to go up
    pending() {
      const items = Object.keys(state.dirty).map(find).filter(Boolean).map(clone);
      const metas = Object.keys(state.dirtyMeta).map((k) => ({ key: k, value: state.meta[k] === undefined ? null : clone(state.meta[k]), updatedAt: state.metaAt[k] || OLD }));
      return { items, metas };
    },
    // The cloud accepted these. Only clear them if nothing changed since they were sent.
    clearDirty(sent) {
      sent.items.forEach((s) => { const it = find(s.id); if (!it || it.updatedAt === s.updatedAt) delete state.dirty[s.id]; });
      sent.metas.forEach((m) => { if ((state.metaAt[m.key] || OLD) === m.updatedAt) delete state.dirtyMeta[m.key]; });
      write();
    },
    // First sign-in on a device: send everything up once
    markAllDirty() {
      state.items.forEach((i) => { state.dirty[i.id] = 1; });
      Object.keys(state.meta).forEach((k) => { if (!state.metaAt[k]) state.metaAt[k] = OLD; state.dirtyMeta[k] = 1; });
      write();
    },
    // Rows from the cloud. The newer version of each record wins.
    applyRemote(rows) {
      let changed = 0;
      rows.forEach((r) => {
        if (!r || typeof r.id !== "string") return;
        const at = new Date(r.updated_at).toISOString();
        if (r.id.indexOf("meta:") === 0) {
          const k = r.id.slice(5), mine = state.metaAt[k] || "";
          if (at > mine) { state.meta[k] = r.data ? r.data.value : null; state.metaAt[k] = at; delete state.dirtyMeta[k]; changed++; }
          else if (at < mine) state.dirtyMeta[k] = 1;
          return;
        }
        if (!r.data || typeof r.data !== "object") return;
        const it = find(r.id), incoming = Object.assign({}, r.data, { id: r.id, updatedAt: at, deleted: !!r.deleted });
        if (!it) { state.items.push(incoming); changed++; }
        else if (at > it.updatedAt) { replace(it, incoming); delete state.dirty[r.id]; changed++; }
        else if (at < it.updatedAt) state.dirty[r.id] = 1;
      });
      if (changed) persist(false); else write();
      return changed;
    },

    /* ---------- backups ---------- */
    exportAll() {
      return { type: "command-center-backup", version: 1, exportedAt: nowIso(), items: clone(state.items), meta: clone(state.meta), metaAt: clone(state.metaAt) };
    },
    // Restore from a backup file: adds what's missing; the newer version of each record wins
    importMerge(b) {
      if (!b || b.type !== "command-center-backup" || !Array.isArray(b.items)) throw new Error("That file isn't a Command Center backup.");
      let n = 0;
      b.items.forEach((x) => {
        if (!x || typeof x.id !== "string") return;
        // Goals records are one-per-day/week/task: match by that key so a restore never makes a duplicate
        const nk = NATURAL[x.kind];
        if (nk && !find(x.id)) { const twin = state.items.find((i) => i.kind === x.kind && i[nk] === x[nk]); if (twin) x = Object.assign({}, x, { id: twin.id }); }
        // A to-do, meeting or note you already typed in by hand (same title, same day for meetings): don't add it twice
        if (!find(x.id) && TITLED[x.kind] && !x.deleted) {
          const t = String(x.title || "").trim().toLowerCase();
          const tw = t && state.items.find((i) => i.kind === x.kind && !i.deleted && String(i.title || "").trim().toLowerCase() === t && (x.kind !== "meeting" || i.date === x.date));
          // Same book typed in by hand but not finished here: take the finished copy's status, rating and takeaways
          if (tw && x.kind === "book" && x.status === "done" && tw.status !== "done") {
            ["status", "page", "pages", "rating", "finishedAt", "author"].forEach((k) => { if (x[k] != null && x[k] !== "") tw[k] = x[k]; });
            if (!String(tw.takeaways || "").trim()) tw.takeaways = x.takeaways || "";
            tw.updatedAt = nowIso(); state.dirty[tw.id] = 1; n++; return;
          }
          if (tw) return;
        }
        const it = find(x.id);
        // A goals day logged in both places: keep both (a habit counts if either has it, higher counter, both notes)
        if (it && x.kind === "gday" && !it.deleted && !x.deleted) {
          const h = Object.assign({}, it.h), c = Object.assign({}, it.c);
          Object.keys(x.h || {}).forEach((k) => { if (x.h[k]) h[k] = true; });
          Object.keys(x.c || {}).forEach((k) => { c[k] = Math.max(c[k] || 0, x.c[k] || 0); });
          const a = (it.note || "").trim(), b2 = (x.note || "").trim();
          const note = !a ? b2 : !b2 || a.indexOf(b2) >= 0 ? it.note : it.note + " · " + b2;
          if (JSON.stringify([h, c, note]) !== JSON.stringify([it.h || {}, it.c || {}, it.note || ""])) {
            Object.assign(it, { h, c, note, updatedAt: nowIso() }); state.dirty[it.id] = 1; n++;
          }
          return;
        }
        if (!it) { state.items.push(clone(x)); state.dirty[x.id] = 1; n++; }
        else if ((x.updatedAt || "") > (it.updatedAt || "")) { replace(it, clone(x)); state.dirty[x.id] = 1; n++; }
      });
      Object.keys(b.meta || {}).forEach((k) => {
        const at = (b.metaAt || {})[k] || OLD;
        if (state.meta[k] === undefined || at > (state.metaAt[k] || OLD)) { state.meta[k] = clone(b.meta[k]); state.metaAt[k] = at; state.dirtyMeta[k] = 1; n++; }
      });
      persist(true); return n;
    },
    // Roll back to a snapshot: everything goes back to how it was then (and syncs out as new changes)
    rollback(b) {
      const n = nowIso(), snap = {}; let c = 0;
      b.items.forEach((x) => { snap[x.id] = x; });
      state.items.forEach((it) => {
        const want = snap[it.id];
        if (!want) { if (!it.deleted) { it.deleted = true; it.updatedAt = n; state.dirty[it.id] = 1; c++; } return; }
        if (!same(it, want)) { replace(it, Object.assign(clone(want), { updatedAt: n })); state.dirty[it.id] = 1; c++; }
        delete snap[it.id];
      });
      Object.keys(snap).forEach((id) => { state.items.push(Object.assign(clone(snap[id]), { updatedAt: n })); state.dirty[id] = 1; c++; });
      Object.keys(b.meta || {}).forEach((k) => {
        if (k === "lastBackup") return;
        if (JSON.stringify(state.meta[k]) !== JSON.stringify(b.meta[k])) { state.meta[k] = clone(b.meta[k]); state.metaAt[k] = n; state.dirtyMeta[k] = 1; c++; }
      });
      persist(true); return c;
    },
    // One automatic copy per day; the last 5 days are kept on this device
    snapshots() { try { return JSON.parse(localStorage.getItem(SNAP_KEY) || "[]"); } catch (e) { return []; } },
    dailySnapshot(today) {
      let list = db.snapshots();
      if (list.some((s) => s.date === today)) return true;
      if (!db.all().length) return false;
      list.push({ date: today, at: nowIso(), count: db.all().length, data: { type: "command-center-backup", version: 1, items: state.items, meta: state.meta } });
      list = list.sort((a, b) => (a.date < b.date ? -1 : 1)).slice(-5);
      while (list.length) {
        try { localStorage.setItem(SNAP_KEY, JSON.stringify(list)); return true; } catch (e) { list.shift(); }
      }
      return false;
    },
  };

  load();
  // Ask the browser to keep this data even when space runs low (best effort).
  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) {}
  window.CCDB = db;
})();
