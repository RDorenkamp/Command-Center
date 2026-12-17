/* =========================================================
   COMMAND CENTER — cloud sync (Supabase)
   Sign in with a 6-digit code sent to your email, then every
   change is copied to your private Supabase table and pulled
   down on your other devices. Row Level Security on the table
   means only your signed-in account can read or write your rows.
   The key below is the "publishable" key: it is meant to be public.
   ========================================================= */
(function () {
  "use strict";
  const URL_ = "https://hnoylnuyyfdkhrbuxzdg.supabase.co";
  const KEY = "sb_publishable_u2--hL1il6G1WFK1Abb2qw_QdVEB3h0";
  const AUTH = "cc-auth", CUR = "cc-sync-cursor", LAST = "cc-sync-last";
  const db = window.CCDB;
  const listeners = [];
  const ls = {
    get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
    set(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
  };

  let session = ls.get(AUTH);           // { access_token, refresh_token, expires_at, email, user_id }
  let busy = false, again = false, timer = null;
  const status = { state: session ? "idle" : "off", error: "", lastSync: ls.get(LAST), pendingEmail: "" };
  const emit = () => listeners.forEach((fn) => { try { fn(api.status()); } catch (e) {} });
  const set = (patch) => { Object.assign(status, patch); emit(); };

  /* ---------- talking to Supabase ---------- */
  async function call(path, opts) {
    opts = opts || {};
    const headers = Object.assign({ apikey: KEY, "Content-Type": "application/json" }, opts.headers || {});
    if (opts.auth) headers.Authorization = "Bearer " + session.access_token;
    const res = await fetch(URL_ + path, { method: opts.method || "GET", headers, body: opts.body ? JSON.stringify(opts.body) : undefined, cache: "no-store" });
    const text = await res.text();
    let json = null; try { json = text ? JSON.parse(text) : null; } catch (e) {}
    if (!res.ok) {
      const msg = (json && (json.msg || json.message || json.error_description || json.error)) || ("HTTP " + res.status);
      const err = new Error(msg); err.status = res.status; err.code = json && (json.code || json.error_code); throw err;
    }
    return json;
  }
  function keep(j, email) {
    session = { access_token: j.access_token, refresh_token: j.refresh_token, expires_at: Date.now() + (j.expires_in || 3600) * 1000,
      email: (j.user && j.user.email) || email || (session && session.email) || "", user_id: (j.user && j.user.id) || (session && session.user_id) };
    ls.set(AUTH, session);
  }
  async function signedIn(j, email) {
    keep(j, email);
    if (!session.email) { try { const u = await call("/auth/v1/user", { auth: true }); session.email = u.email || ""; session.user_id = u.id; ls.set(AUTH, session); } catch (e) {} }
    ls.set(CUR, null);
    db.markAllDirty();             // first time on this device: send everything up once
    set({ state: "idle", pendingEmail: "", error: "", justSignedIn: true });
    await syncNow();
  }
  // Tapped the sign-in link in the email: Supabase sends us back with the session in the address
  (function fromLink() {
    // Some sign-in emails send ?token_hash=…&type=… instead (via 404.html for /auth/confirm)
    const sq = new URLSearchParams(location.search);
    const th = sq.get("token_hash");
    if (th) {
      const type = sq.get("type") || "email";
      history.replaceState(null, "", location.pathname + "#home");
      setTimeout(() => call("/auth/v1/verify", { method: "POST", body: { type, token_hash: th } })
        .then((j) => signedIn(j))
        .catch(() => set({ state: "off", error: "That sign-in link has expired or was already used. Send a new one." })), 0);
      return;
    }
    const h = location.hash || "";
    if (!/access_token=|error_description=/.test(h)) return;
    const q = new URLSearchParams(h.slice(1));
    history.replaceState(null, "", location.pathname + location.search + "#home");
    if (q.get("access_token") && q.get("refresh_token")) {
      setTimeout(() => signedIn({ access_token: q.get("access_token"), refresh_token: q.get("refresh_token"), expires_in: Number(q.get("expires_in")) || 3600 }).catch(() => {}), 0);
    } else if (q.get("error_description")) {
      status.error = /expired|invalid/i.test(q.get("error_description")) ? "That sign-in link has expired or was already used. Send a new one." : q.get("error_description").replace(/\+/g, " ");
    }
  })();
  async function refresh() {
    const j = await call("/auth/v1/token?grant_type=refresh_token", { method: "POST", body: { refresh_token: session.refresh_token } });
    keep(j);
  }
  async function authed(path, opts) {
    if (!session) throw Object.assign(new Error("Not signed in"), { status: 401 });
    if (Date.now() > session.expires_at - 60000) await refresh();
    try { return await call(path, Object.assign({ auth: true }, opts)); }
    catch (e) {
      if (e.status !== 401) throw e;
      await refresh();
      return call(path, Object.assign({ auth: true }, opts));
    }
  }

  /* ---------- one sync round: send ours, then fetch theirs ---------- */
  async function push() {
    const p = db.pending();
    if (!p.items.length && !p.metas.length) return 0;
    const rows = p.items.map((i) => ({ user_id: session.user_id, id: i.id, data: i, updated_at: i.updatedAt, deleted: !!i.deleted }))
      .concat(p.metas.map((m) => ({ user_id: session.user_id, id: "meta:" + m.key, data: { kind: "meta", key: m.key, value: m.value }, updated_at: m.updatedAt, deleted: false })));
    for (let i = 0; i < rows.length; i += 200) {
      await authed("/rest/v1/items?on_conflict=user_id,id", { method: "POST", body: rows.slice(i, i + 200), headers: { Prefer: "resolution=merge-duplicates,return=minimal" } });
    }
    db.clearDirty(p);
    return rows.length;
  }
  async function pull() {
    let cursor = ls.get(CUR), max = cursor, got = 0;
    // a 10-second overlap so nothing saved at the same moment is missed (re-reading a row is harmless)
    const since = cursor ? new Date(new Date(cursor).getTime() - 10000).toISOString() : null;
    for (let off = 0; ; off += 1000) {
      const q = "/rest/v1/items?select=id,data,updated_at,deleted,server_at&order=server_at.asc,id.asc&limit=1000&offset=" + off +
        (since ? "&server_at=gt." + encodeURIComponent(since) : "");
      const rows = await authed(q) || [];
      if (rows.length) { db.applyRemote(rows); got += rows.length; rows.forEach((r) => { if (!max || r.server_at > max) max = r.server_at; }); }
      if (rows.length < 1000) break;
    }
    if (max) ls.set(CUR, max);
    return got;
  }
  async function syncNow() {
    if (!session) return;
    if (busy) { again = true; return; }
    if (!navigator.onLine) { set({ state: "offline" }); return; }
    busy = true; set({ state: "syncing", error: "" });
    try {
      await push(); await pull(); await push();
      status.lastSync = new Date().toISOString(); ls.set(LAST, status.lastSync);
      set({ state: "idle", error: "" });
    } catch (e) {
      if (e.status === 401 || e.status === 400 && /refresh/i.test(e.message)) { signOutLocal(); set({ state: "off", error: "You were signed out. Sign in again to keep syncing." }); }
      else if (!navigator.onLine || e instanceof TypeError) set({ state: "offline", error: "" });
      else if (e.code === "PGRST205" || e.code === "42P01" || /could not find the table|does not exist/i.test(e.message)) set({ state: "error", error: "The database table isn't set up yet. Run the setup SQL in Supabase (see the guide)." });
      else if (e.code === "42501" || /permission denied/i.test(e.message)) set({ state: "error", error: "Supabase isn't letting the app use the table yet. In Supabase's SQL Editor, run the two \"grant\" lines from the guide (Step 3.1, part A)." });
      else set({ state: "error", error: e.message + (e.code ? " (" + e.code + ")" : "") });
    } finally {
      busy = false;
      if (again) { again = false; setTimeout(syncNow, 300); }
    }
  }
  function soon() { clearTimeout(timer); timer = setTimeout(syncNow, 1500); }
  function signOutLocal() { session = null; ls.set(AUTH, null); ls.set(CUR, null); }

  const api = {
    status() { return Object.assign({ signedIn: !!session, email: session ? session.email : "", pending: db.pendingCount() }, status); },
    onStatus(fn) { listeners.push(fn); },
    async sendCode(email) {
      email = String(email || "").trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("That email doesn't look right.");
      // Tell Supabase exactly where to send a tapped link back to: this app's own address
      const back = location.origin + location.pathname.replace(/[^/]*$/, "");
      try { await call("/auth/v1/otp?redirect_to=" + encodeURIComponent(back), { method: "POST", body: { email, create_user: true } }); }
      catch (e) { if (e.status === 429 || /rate limit/i.test(e.message)) throw new Error("Supabase only sends a few sign-in emails an hour, and that limit is used up. Wait about an hour, then tap Send email once. If an earlier email arrived, you can use its link instead."); throw e; }
      set({ pendingEmail: email, error: "" });
    },
    async verify(code) {
      const raw = String(code || "").trim();
      let j;
      if (/token=|https?:\/\//i.test(raw)) {
        // A sign-in LINK pasted from the email (copied, not tapped): use the one-time token inside it
        let u; try { u = new URL(raw.replace(/^[^h]*(https?:)/i, "$1")); } catch (e) { throw new Error("That link doesn't look right. Copy the whole link from the email."); }
        const th = u.searchParams.get("token") || u.searchParams.get("token_hash");
        if (!th) throw new Error("That link has no sign-in token. Copy the link from the newest email.");
        const type = u.searchParams.get("type") || "magiclink";
        j = await call("/auth/v1/verify", { method: "POST", body: { type: ["signup", "email", "magiclink", "invite"].includes(type) ? type : "magiclink", token_hash: th } });
      } else {
        code = raw.replace(/\D/g, "");
        if (code.length < 6) throw new Error("Enter the code, or paste the link, from the email.");
        j = await call("/auth/v1/verify", { method: "POST", body: { type: "email", email: status.pendingEmail, token: code } });
      }
      await signedIn(j, status.pendingEmail);
    },
    cancelCode() { set({ pendingEmail: "", error: "" }); },
    async signOut() {
      try { if (session) await call("/auth/v1/logout", { method: "POST", auth: true }); } catch (e) {}
      signOutLocal(); set({ state: "off", error: "" });
    },
    syncNow,
    // CORE assistant: your Supabase function asks Claude (the Anthropic key stays in Supabase)
    async ai(body) { return authed("/functions/v1/core-ai", { method: "POST", body }); },
  };

  db.onLocalChange(() => { if (session) { emit(); soon(); } });
  document.addEventListener("visibilitychange", () => { if (!document.hidden) syncNow(); });
  window.addEventListener("online", () => syncNow());
  window.addEventListener("offline", () => { if (session) set({ state: "offline" }); });
  setInterval(() => { if (!document.hidden) syncNow(); }, 60000);
  window.CCSync = api;
  setTimeout(syncNow, 200);
})();
