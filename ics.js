/* =========================================================
   CORE — calendar file (.ics) reader
   Turns an exported calendar (Outlook, Google, Apple) into a flat list of
   occurrences in this device's local time. Handles repeating events (daily,
   weekly, monthly, yearly), skipped dates, moved occurrences, cancelled
   events, all-day events and time zones (IANA and Windows names).
   window.CC_ICS.parse(text, { from: "YYYY-MM-DD", to: "YYYY-MM-DD" })
     -> { events: [{ d, t, m, title, where, ad }], calName, skipped }
   ========================================================= */
(function () {
  "use strict";
  const pad = (n) => String(n).padStart(2, "0");
  const ymdL = (d) => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  const hmL = (d) => pad(d.getHours()) + ":" + pad(d.getMinutes());
  const dayNum = (s) => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)) / 864e5;
  const fromNum = (n) => { const d = new Date(n * 864e5); return d.getUTCFullYear() + "-" + pad(d.getUTCMonth() + 1) + "-" + pad(d.getUTCDate()); };
  const dow = (s) => new Date(dayNum(s) * 864e5).getUTCDay();          // 0 = Sunday
  const addD = (s, n) => fromNum(dayNum(s) + n);
  const daysIn = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();   // m is 1-12

  // Windows time zone names that Outlook writes, mapped to IANA names
  const WIN = {
    "eastern standard time": "America/New_York", "us eastern standard time": "America/Indianapolis",
    "central standard time": "America/Chicago", "mountain standard time": "America/Denver",
    "us mountain standard time": "America/Phoenix", "pacific standard time": "America/Los_Angeles",
    "alaskan standard time": "America/Anchorage", "hawaiian standard time": "Pacific/Honolulu",
    "atlantic standard time": "America/Halifax", "canada central standard time": "America/Regina",
    "central america standard time": "America/Guatemala", "central standard time (mexico)": "America/Mexico_City",
    "utc": "UTC", "coordinated universal time": "UTC", "gmt standard time": "Europe/London", "greenwich standard time": "Atlantic/Reykjavik",
    "w. europe standard time": "Europe/Berlin", "romance standard time": "Europe/Paris", "central europe standard time": "Europe/Budapest",
    "central european standard time": "Europe/Warsaw", "e. europe standard time": "Europe/Chisinau", "fle standard time": "Europe/Kiev",
    "india standard time": "Asia/Kolkata", "china standard time": "Asia/Shanghai", "tokyo standard time": "Asia/Tokyo",
    "aus eastern standard time": "Australia/Sydney", "new zealand standard time": "Pacific/Auckland"
  };
  const zoneOk = (z) => { try { new Intl.DateTimeFormat("en-US", { timeZone: z }); return true; } catch (e) { return false; } };
  function ianaOf(tzid) {
    if (!tzid) return null;
    const raw = String(tzid).replace(/^"|"$/g, "").trim();
    if (zoneOk(raw)) return raw;
    const w = WIN[raw.toLowerCase()]; if (w) return w;
    const m = raw.match(/([A-Za-z]+\/[A-Za-z_]+(?:\/[A-Za-z_]+)?)/);     // e.g. "/mozilla.org/.../America/Chicago"
    return m && zoneOk(m[1]) ? m[1] : null;
  }
  const fmtCache = {};
  function offsetMs(zone, utcMs) {
    const f = fmtCache[zone] || (fmtCache[zone] = new Intl.DateTimeFormat("en-US", { timeZone: zone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" }));
    const p = {}; f.formatToParts(new Date(utcMs)).forEach((x) => { p[x.type] = x.value; });
    return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute, +p.second) - utcMs;
  }
  // wall-clock time in a zone -> a real Date
  function wall(dateS, hh, mm, ss, zone) {
    const y = +dateS.slice(0, 4), mo = +dateS.slice(5, 7) - 1, d = +dateS.slice(8, 10);
    if (zone === "UTC") return new Date(Date.UTC(y, mo, d, hh, mm, ss));
    if (!zone) return new Date(y, mo, d, hh, mm, ss);                     // floating: this device's time
    const guess = Date.UTC(y, mo, d, hh, mm, ss);
    let t = guess - offsetMs(zone, guess);
    t = guess - offsetMs(zone, t);
    return new Date(t);
  }

  // ---------- lines and properties ----------
  function lines(text) {
    return String(text || "").replace(/\r\n?/g, "\n").replace(/\n[ \t]/g, "").split("\n");
  }
  function prop(line) {
    const i = line.indexOf(":"); if (i < 0) return null;
    const head = line.slice(0, i), value = line.slice(i + 1), parts = head.split(";"), params = {};
    parts.slice(1).forEach((p) => { const j = p.indexOf("="); if (j > 0) params[p.slice(0, j).toUpperCase()] = p.slice(j + 1); });
    return { name: parts[0].toUpperCase(), params, value };
  }
  const unesc = (s) => String(s || "").replace(/\\n/gi, " ").replace(/\\([,;\\])/g, "$1").replace(/\s+/g, " ").trim();
  // a DTSTART-like value -> { date: "YYYY-MM-DD", h, m, s, zone, allDay }
  function when(p) {
    if (!p) return null;
    const v = p.value.trim(), m = v.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?/);
    if (!m) return null;
    const date = m[1] + "-" + m[2] + "-" + m[3];
    if (!m[4] || (p.params.VALUE || "").toUpperCase() === "DATE") return { date, h: 0, m: 0, s: 0, zone: null, allDay: true };
    return { date, h: +m[4], m: +m[5], s: +(m[6] || 0), zone: m[7] ? "UTC" : ianaOf(p.params.TZID), allDay: false };
  }
  const toDate = (w) => wall(w.date, w.h, w.m, w.s, w.zone);
  function durMins(v) {
    const m = String(v || "").match(/^([+-])?P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?/);
    if (!m) return null;
    return (+(m[2] || 0)) * 10080 + (+(m[3] || 0)) * 1440 + (+(m[4] || 0)) * 60 + (+(m[5] || 0));
  }
  function rrule(v) {
    const r = {}; String(v || "").split(";").forEach((kv) => { const [k, x] = kv.split("="); if (k && x != null) r[k.toUpperCase()] = x; });
    return r;
  }
  const WD = { SU: 0, MO: 1, TU: 2, WE: 3, TH: 4, FR: 5, SA: 6 };

  // ---------- repeat rules: the calendar dates (in the event's own zone) it lands on ----------
  function* dates(start, r, hardEnd) {
    const freq = (r.FREQ || "").toUpperCase(), iv = Math.max(1, +r.INTERVAL || 1);
    const byday = (r.BYDAY || "").split(",").filter(Boolean).map((x) => { const m = x.match(/^([+-]?\d+)?(MO|TU|WE|TH|FR|SA|SU)$/i); return m ? { n: m[1] ? +m[1] : 0, d: WD[m[2].toUpperCase()] } : null; }).filter(Boolean);
    const bymd = (r.BYMONTHDAY || "").split(",").filter(Boolean).map(Number);
    const bymonth = (r.BYMONTH || "").split(",").filter(Boolean).map(Number);
    let guard = 0;
    if (freq === "DAILY") {
      for (let d = start; d <= hardEnd && guard++ < 5000; d = addD(d, iv)) {
        if (byday.length && !byday.some((b) => b.d === dow(d))) continue;
        yield d;
      }
    } else if (freq === "WEEKLY") {
      const wkst = WD[(r.WKST || "MO").toUpperCase()] ?? 1, days = byday.length ? byday.map((b) => b.d) : [dow(start)];
      let ws = addD(start, -((dow(start) - wkst + 7) % 7));
      const order = days.map((d) => (d - wkst + 7) % 7).sort((a, b) => a - b);
      for (; ws <= hardEnd && guard++ < 3000; ws = addD(ws, 7 * iv)) for (const o of order) { const d = addD(ws, o); if (d >= start) yield d; }
    } else if (freq === "MONTHLY" || freq === "YEARLY") {
      let y = +start.slice(0, 4), mo = +start.slice(5, 7);
      const step = freq === "MONTHLY" ? iv : 12 * iv, months = freq === "YEARLY" && bymonth.length ? bymonth : null;
      for (; guard++ < 1200;) {
        const list = months ? months : [mo];
        for (const mm of list) {
          const dim = daysIn(y, mm), base = y + "-" + pad(mm) + "-";
          let out = [];
          if (byday.length) {
            byday.forEach((b) => {
              const all = []; for (let i = 1; i <= dim; i++) { const s = base + pad(i); if (dow(s) === b.d) all.push(s); }
              if (!b.n) out.push(...all); else { const x = b.n > 0 ? all[b.n - 1] : all[all.length + b.n]; if (x) out.push(x); }
            });
            if (bymd.length) out = out.filter((s) => bymd.includes(+s.slice(8)));
            const pos = +r.BYSETPOS; if (pos) { out.sort(); out = [out[pos > 0 ? pos - 1 : out.length + pos]].filter(Boolean); }
          } else {
            (bymd.length ? bymd : [+start.slice(8, 10)]).forEach((n) => { const day = n < 0 ? dim + n + 1 : n; if (day >= 1 && day <= dim) out.push(base + pad(day)); });
          }
          for (const d of out.sort()) if (d >= start) { if (d > hardEnd) return; yield d; }
        }
        mo += months ? 12 * iv : step; while (mo > 12) { mo -= 12; y++; }
        if (y + "-" + pad(mo) + "-01" > hardEnd) return;
      }
    } else yield start;
  }

  function parse(text, opt) {
    opt = opt || {};
    const from = opt.from || "1900-01-01", to = opt.to || "2999-12-31";
    const L = lines(text), evs = [];
    let cur = null, depth = 0, calName = "";
    for (const line of L) {
      if (/^BEGIN:VEVENT/i.test(line)) { cur = { exdates: [] }; depth = 0; continue; }
      if (cur && /^BEGIN:/i.test(line)) { depth++; continue; }                         // VALARM etc.
      if (cur && /^END:/i.test(line) && depth) { depth--; continue; }
      if (/^END:VEVENT/i.test(line)) { if (cur) evs.push(cur); cur = null; continue; }
      const p = prop(line); if (!p) continue;
      if (!cur) { if (p.name === "X-WR-CALNAME") calName = unesc(p.value); continue; }
      if (depth) continue;
      if (p.name === "SUMMARY") cur.title = unesc(p.value);
      else if (p.name === "LOCATION") cur.where = unesc(p.value);
      else if (p.name === "UID") cur.uid = p.value.trim();
      else if (p.name === "DTSTART") cur.start = when(p);
      else if (p.name === "DTEND") cur.end = when(p);
      else if (p.name === "DURATION") cur.dur = durMins(p.value);
      else if (p.name === "RRULE") cur.rr = rrule(p.value);
      else if (p.name === "STATUS") cur.status = p.value.trim().toUpperCase();
      else if (p.name === "RECURRENCE-ID") cur.recId = when(p);
      else if (p.name === "EXDATE") p.value.split(",").forEach((v) => { const w = when({ params: p.params, value: v }); if (w) cur.exdates.push(w); });
    }
    // moved or cancelled single occurrences of a repeating event
    const moved = {};
    evs.forEach((e) => { if (e.recId && e.uid) (moved[e.uid] = moved[e.uid] || new Set()).add(e.recId.allDay ? e.recId.date : ymdL(toDate(e.recId))); });
    const out = []; let skipped = 0;
    const push = (e, startD, allDay, mins) => {
      if (allDay) {
        const n = Math.max(1, Math.min(31, Math.round(mins / 1440) || 1));
        for (let i = 0; i < n; i++) { const d = addD(ymdL(startD), i); if (d >= from && d <= to) out.push({ d, t: null, m: 0, title: e.title || "Busy", where: e.where || "", ad: true }); }
        return;
      }
      const d = ymdL(startD); if (d < from || d > to) return;
      out.push({ d, t: hmL(startD), m: Math.max(0, Math.min(1440, mins)), title: e.title || "Busy", where: e.where || "" });
    };
    evs.forEach((e) => {
      if (!e.start) { skipped++; return; }
      if (e.status === "CANCELLED") return;
      const s = e.start, allDay = s.allDay;
      let mins = e.dur != null ? e.dur : e.end ? (allDay ? (dayNum(e.end.date) - dayNum(s.date)) * 1440 : Math.round((toDate(e.end) - toDate(s)) / 6e4)) : allDay ? 1440 : 0;
      if (e.recId || !e.rr) { push(e, toDate(s), allDay, mins); return; }
      const r = e.rr, until = r.UNTIL ? when({ params: {}, value: r.UNTIL }) : null;
      const untilD = until ? (until.allDay ? until.date : ymdL(toDate(until))) : null;
      const count = r.COUNT ? +r.COUNT : Infinity;
      const ex = new Set(e.exdates.map((w) => w.allDay ? w.date : ymdL(toDate(w)))), mv = moved[e.uid] || new Set();
      const hardEnd = addD(to, 2);
      let n = 0;
      for (const d of dates(s.date, r, hardEnd)) {
        if (n >= count) break;
        const startD = allDay ? new Date(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)) : wall(d, s.h, s.m, s.s, s.zone);
        const local = ymdL(startD);
        if (untilD && local > untilD) break;
        n++;
        if (ex.has(local) || ex.has(d) || mv.has(local)) continue;
        push(e, startD, allDay, mins);
        if (out.length > 5000) break;
      }
    });
    out.sort((a, b) => (a.d + (a.t || "")) < (b.d + (b.t || "")) ? -1 : 1);
    return { events: out, calName, skipped, found: evs.length };
  }
  window.CC_ICS = { parse };
})();
