/* =========================================================
   COMMAND CENTER — app code
   Step 2.2: real to-dos, saved on this device.
   Meetings, training, goals and health are still SAMPLE data.
   ========================================================= */
(function () {
  "use strict";

  /* ---------- small helpers ---------- */
  const $ = (sel) => document.querySelector(sel);
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const pad = (n) => String(n).padStart(2, "0");
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} },
  };
  const now = () => new Date();
  const atToday = (h, m) => { const d = now(); d.setHours(h, m, 0, 0); return d; };
  const fmtTime = (d) => d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  function isoWeek(d) {
    const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
    const day = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - day);
    const y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
    return Math.ceil(((t - y0) / 864e5 + 1) / 7);
  }
  /* dates as "YYYY-MM-DD" text, in your local time */
  const ymd = (d) => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  const parseYmd = (s) => { const p = s.split("-").map(Number); return new Date(p[0], p[1] - 1, p[2]); };
  const todayS = () => ymd(now());
  const addDaysS = (s, n) => { const d = parseYmd(s); d.setDate(d.getDate() + n); return ymd(d); };
  const dayName = (s) => parseYmd(s).toLocaleDateString("en-US", { weekday: "short" });
  const fmtShort = (s) => parseYmd(s).toLocaleDateString("en-US", { month: "short", day: "numeric" });
  const db = window.CCDB;
  const CHECK = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 8.5l3 3 6-7"/></svg>';

  /* ---------- SAMPLE DATA (replaced by your real data later) ---------- */
  const sample = {
    health: [
      { k: "Sleep", v: "7.2", unit: "hr", d: "+0.4", dir: "up", series: [6.1, 6.8, 6.5, 7.4, 6.9, 7.0, 7.2] },
      { k: "Weight", v: "196", unit: "lb", d: "−1.6", dir: "up", series: [198, 197.8, 197.5, 197.6, 196.9, 196.4, 196] },
      { k: "Steps", v: "8.4", unit: "k", d: "−0.9", dir: "down", series: [9.8, 10.2, 7.5, 9.1, 8.8, 9.3, 8.4] },
    ],
    // Markets (SAMPLE): holdings you own + a watchlist
    holdings: [
      { sym: "AAPL", name: "Apple", shares: 40, cost: 168.2, price: 231.45, prev: 229.1 },
      { sym: "MSFT", name: "Microsoft", shares: 25, cost: 330.5, price: 452.3, prev: 448.9 },
      { sym: "NVDA", name: "NVIDIA", shares: 30, cost: 92.4, price: 138.75, prev: 141.2 },
      { sym: "CAT", name: "Caterpillar", shares: 12, cost: 285.0, price: 372.6, prev: 368.15 },
      { sym: "DE", name: "Deere & Co.", shares: 8, cost: 380.0, price: 431.2, prev: 433.0 },
    ],
    watchlist: [
      { sym: "TSLA", price: 248.5, prev: 243.1 }, { sym: "AMZN", price: 198.3, prev: 199.0 },
      { sym: "URI", price: 712.4, prev: 705.9 }, { sym: "VMC", price: 268.1, prev: 266.0 },
    ],
    // Year 31 life areas, 0-100 (sample) and where you want to be
    balance: [
      { k: "WORK", v: 78, t: 80 }, { k: "FITNESS", v: 72, t: 85 }, { k: "HEALTH", v: 64, t: 80 },
      { k: "MONEY", v: 58, t: 75 }, { k: "LEARNING", v: 81, t: 75 }, { k: "PEOPLE", v: 55, t: 80 },
    ],
  };

  /* ---------- building blocks ---------- */
  function ring(label, value, max, unit, color) {
    const r = 42, c = 2 * Math.PI * r, pct = Math.max(0, Math.min(1, max ? value / max : 0));
    return `<div class="ring">
      <svg class="ring-svg" viewBox="0 0 100 100" role="img" aria-label="${esc(label)}: ${value} of ${max}">
        <circle class="ring-tick" cx="50" cy="50" r="48"/>
        <circle class="ring-track" cx="50" cy="50" r="${r}"/>
        <circle class="ring-val" cx="50" cy="50" r="${r}" stroke="${color}" style="color:${color}" stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${(c * (1 - pct)).toFixed(1)}"/>
        <text class="ring-num" x="50" y="53" text-anchor="middle">${esc(value)}<tspan class="ring-unit" dx="1">${max === 100 ? "%" : "/" + esc(max)}</tspan></text>
        <text class="ring-unit" x="50" y="68" text-anchor="middle">${esc(unit)}</text>
      </svg>
      <div class="ring-label">${esc(label)}</div>
    </div>`;
  }

  function sparkline(series, color) {
    const w = 100, h = 28, lo = Math.min(...series), hi = Math.max(...series), span = hi - lo || 1;
    const pts = series.map((v, i) => [(i / (series.length - 1)) * w, h - 3 - ((v - lo) / span) * (h - 6)]);
    const line = pts.map((p, i) => (i ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1)).join("");
    return `<svg class="spark" style="--sc:${color || "var(--accent)"}" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true"><path class="area" d="${line}L${w} ${h}L0 ${h}Z"/><path d="${line}"/></svg>`;
  }

  function weekChart(vals, mon) {
    const days = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"];
    let todayIdx = (now().getDay() + 6) % 7;
    if (mon) { const cur = mondayOfS(todayS()); if (mon !== cur) todayIdx = mon < cur ? 99 : -1; }
    const W = 320, H = 150, base = 120, maxV = Math.max(10, ...vals), bw = 26, step = W / 7;
    const grid = [0.5, 1].map((f) => `<line class="chart-grid" x1="0" x2="${W}" y1="${base - f * 96}" y2="${base - f * 96}"/>`).join("");
    const bars = vals.map((v, i) => {
      const future = i > todayIdx; if (future) v = 0;
      const h = (v / maxV) * 96, x = i * step + (step - bw) / 2;
      const cls = i === todayIdx ? "chart-bar today" : "chart-bar";
      return `<rect class="${cls}" x="${x.toFixed(1)}" y="${(base - Math.max(h, 2)).toFixed(1)}" width="${bw}" height="${Math.max(h, 2).toFixed(1)}" rx="3" opacity="${future ? 0.25 : 1}"/>` +
        (v && !future ? `<text class="chart-val" x="${(x + bw / 2).toFixed(1)}" y="${(base - h - 6).toFixed(1)}" text-anchor="middle">${v}</text>` : "") +
        `<text class="chart-lbl${i === todayIdx ? " today" : ""}" x="${(x + bw / 2).toFixed(1)}" y="${base + 20}" text-anchor="middle">${days[i]}</text>`;
    }).join("");
    return `<svg class="chart-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="To-dos finished each day this week">
      <defs><linearGradient id="barGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--accent)"/><stop offset="1" stop-color="var(--accent-2)" stop-opacity=".5"/></linearGradient></defs>
      ${grid}${bars}</svg>`;
  }

  function radar(areas) {
    const cx = 200, cy = 150, R = 100, n = areas.length;
    const pt = (i, f) => { const a = -Math.PI / 2 + (i / n) * 2 * Math.PI; return [cx + Math.cos(a) * R * f, cy + Math.sin(a) * R * f]; };
    const poly = (f) => areas.map((_, i) => pt(i, typeof f === "function" ? f(i) : f).map((x) => x.toFixed(1)).join(",")).join(" ");
    const webs = [0.25, 0.5, 0.75, 1].map((f) => `<polygon class="web" points="${poly(f)}"/>`).join("");
    const axes = areas.map((_, i) => { const [x, y] = pt(i, 1); return `<line class="axis" x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}"/>`; }).join("");
    const labels = areas.map((a, i) => {
      const [x, y] = pt(i, 1.2), anchor = Math.abs(x - cx) < 4 ? "middle" : x > cx ? "start" : "end";
      return `<text x="${x.toFixed(1)}" y="${(y + 3).toFixed(1)}" text-anchor="${anchor}">${esc(a.k)} <tspan class="v">${a.v}</tspan></text>`;
    }).join("");
    const dots = areas.map((a, i) => { const [x, y] = pt(i, a.v / 100); return `<circle class="pt" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3"/>`; }).join("");
    return `<svg class="radar" viewBox="0 0 400 300" role="img" aria-label="Life balance: ${areas.map((a) => a.k.toLowerCase() + " " + a.v).join(", ")}">
      ${webs}${axes}<polygon class="target" points="${poly((i) => areas[i].t / 100)}"/><polygon class="shape" points="${poly((i) => areas[i].v / 100)}"/>${dots}${labels}</svg>
      <div class="legend"><span><i></i>NOW</span><span><i class="t"></i>TARGET</span></div>`;
  }

  function panel(title, tag, body, cls) {
    return `<section class="panel ${cls || ""}"><div class="p-head"><h2 class="p-title">${esc(title)}</h2>${tag ? `<span class="p-tag">${tag}</span>` : ""}</div>${body}</section>`;
  }


  /* ---------- MARKETS (sample until the stocks step) ---------- */
  const money = (n, dec) => (n < 0 ? "−$" : "$") + Math.abs(n).toLocaleString("en-US", { minimumFractionDigits: dec == null ? 2 : dec, maximumFractionDigits: dec == null ? 2 : dec });
  const signed = (n, dec) => (n >= 0 ? "+" : "−") + Math.abs(n).toLocaleString("en-US", { minimumFractionDigits: dec == null ? 2 : dec, maximumFractionDigits: dec == null ? 2 : dec });
  function marketStatus() {
    const parts = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", weekday: "short", hour: "numeric", minute: "2-digit", hour12: false }).formatToParts(now());
    const get = (t) => (parts.find((x) => x.type === t) || {}).value;
    const wd = get("weekday"), mins = (+get("hour") % 24) * 60 + +get("minute");
    const open = !["Sat", "Sun"].includes(wd) && mins >= 570 && mins < 960;
    const et = now().toLocaleTimeString("en-US", { timeZone: "America/New_York", hour: "numeric", minute: "2-digit" });
    return { open, label: (open ? "MARKET OPEN" : "MARKET CLOSED") + " · " + et + " ET" };
  }
  // a smooth, repeatable fake intraday path between two prices
  function fakePath(seed, from, to, n) {
    const out = []; let x = seed * 9301 + 49297;
    for (let i = 0; i < n; i++) {
      x = (x * 9301 + 49297) % 233280; const r = x / 233280 - 0.5;
      const base = from + (to - from) * (i / (n - 1));
      out.push(base + r * Math.abs(to - from) * 0.45 + Math.sin(i / 6 + seed) * Math.abs(to - from) * 0.4);
    }
    out[0] = from; out[n - 1] = to; return out;
  }
  function areaChart(series, prev, up) {
    const W = 600, H = 150, lo = Math.min(prev, ...series), hi = Math.max(prev, ...series), span = hi - lo || 1;
    const X = (i) => (i / (series.length - 1)) * W, Y = (v) => 8 + (1 - (v - lo) / span) * (H - 16);
    const line = series.map((v, i) => (i ? "L" : "M") + X(i).toFixed(1) + " " + Y(v).toFixed(1)).join("");
    const col = up ? "var(--good)" : "var(--danger)";
    return `<svg class="mk-chart" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Portfolio value today, ${up ? "up" : "down"} from yesterday's close">
      <defs><linearGradient id="mkGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${col}" stop-opacity=".35"/><stop offset="1" stop-color="${col}" stop-opacity="0"/></linearGradient></defs>
      <line x1="0" x2="${W}" y1="${Y(prev).toFixed(1)}" y2="${Y(prev).toFixed(1)}" class="mk-prev"/>
      <path d="${line}L${W} ${H}L0 ${H}Z" fill="url(#mkGrad)"/><path d="${line}" fill="none" stroke="${col}" stroke-width="2" vector-effect="non-scaling-stroke" style="filter:drop-shadow(0 0 4px ${col})"/></svg>`;
  }
  function renderMarkets() {
    const H = sample.holdings, st = marketStatus();
    const value = H.reduce((a, h) => a + h.shares * h.price, 0), prevV = H.reduce((a, h) => a + h.shares * h.prev, 0);
    const costV = H.reduce((a, h) => a + h.shares * h.cost, 0), day = value - prevV, gain = value - costV;
    const series = fakePath(7, prevV, value, 78), up = day >= 0;
    const colors = ["var(--c1)", "var(--c2)", "var(--c3)", "var(--c4)", "var(--c5)"];
    const rows = H.slice().sort((a, b) => b.shares * b.price - a.shares * a.price);
    const alloc = rows.map((h, i) => ({ h, pct: (h.shares * h.price) / value * 100, c: colors[i % colors.length] }));
    const cls = (n) => (n >= 0 ? "pos" : "neg");
    return panel("Markets", `SAMPLE · <span class="mk-status ${st.open ? "open" : ""}">${st.label}</span>`, `
      <div class="mk-grid">
        <div class="mk-left">
          <div class="mk-k">Portfolio value</div>
          <div class="mk-value">${money(value)}</div>
          <div class="mk-day ${cls(day)}">${signed(day)} (${signed(day / prevV * 100)}%) <span>today</span></div>
          <div class="mk-total">Total gain <b class="${cls(gain)}">${signed(gain, 0)}</b> <span class="${cls(gain)}">${signed(gain / costV * 100, 1)}%</span></div>
          ${areaChart(series, prevV, up)}
          <div class="mk-axis"><span>9:30</span><span>12:00</span><span>4:00 PM</span></div>
          <div class="mk-alloc" role="img" aria-label="Allocation: ${alloc.map((a) => a.h.sym + " " + a.pct.toFixed(0) + "%").join(", ")}">${alloc.map((a) => `<i style="width:${a.pct.toFixed(2)}%;background:${a.c}"></i>`).join("")}</div>
          <div class="mk-legend">${alloc.map((a) => `<span><i style="background:${a.c}"></i>${a.h.sym} ${a.pct.toFixed(0)}%</span>`).join("")}</div>
        </div>
        <div class="mk-right">
          <ul class="mk-rows">${rows.map((h) => {
            const d = h.price - h.prev, dp = d / h.prev * 100, g = (h.price - h.cost) * h.shares;
            return `<li><div class="mk-sym"><b>${esc(h.sym)}</b><span>${h.shares} sh · ${esc(h.name)}</span></div>
              ${sparkline(fakePath(h.sym.charCodeAt(0) + h.sym.length, h.prev, h.price, 30), d >= 0 ? "var(--good)" : "var(--danger)")}
              <div class="mk-px"><b>${money(h.price)}</b><span class="${cls(d)}">${signed(dp)}%</span></div>
              <div class="mk-gain ${cls(g)}">${signed(g, 0)}</div></li>`;
          }).join("")}</ul>
          <div class="mk-k" style="margin-top:12px">Watchlist</div>
          <div class="mk-watch">${sample.watchlist.map((w) => { const dp = (w.price - w.prev) / w.prev * 100; return `<div class="mk-w"><b>${esc(w.sym)}</b><span>${money(w.price)}</span><span class="${cls(dp)}">${signed(dp)}%</span></div>`; }).join("")}</div>
        </div>
      </div>`, "span-all markets");
  }
  function portfolioDay() {
    const H = sample.holdings, v = H.reduce((a, h) => a + h.shares * h.price, 0), p0 = H.reduce((a, h) => a + h.shares * h.prev, 0);
    return { v, d: v - p0, dp: (v - p0) / p0 * 100 };
  }

  /* ---------- HOME ---------- */
  function renderHome() {
    const d = now(), h = d.getHours();
    const greet = h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
    const t = todayS();
    const top = top3Today(), openTop = top.filter(isOpen).length;
    const allT = todos();
    const doneToday = allT.filter((i) => !isOpen(i) && i.doneAt && ymd(new Date(i.doneAt)) === t).length;
    const dueToday = allT.filter(isToday).length;
    // suggestions to fill the top 3: overdue, high, due/planned today
    const sugg = top.length >= 3 ? [] : allT.filter((i) => isOpen(i) && i.top3 !== t && (isToday(i) || i.priority === "high"))
      .sort((a, b) => (isOverdue(b) - isOverdue(a)) || ((b.priority === "high") - (a.priority === "high")) || sortTodos(a, b)).slice(0, 3 - top.length);

    const gc = GC();
    // "Overdue" on the top line = anything past its date: a missed due date OR a missed "Do on" day (same as Alerts)
    const pastDue = allT.filter(isOverdue).length;
    const missedPlan = allT.filter((i) => isOpen(i) && !isOverdue(i) && i.planDay && i.planDay < t).length;
    const overdue = pastDue + missedPlan;
    const todayMeets = meetings().filter((m) => m.date === t).concat(evMeets(t, t)).sort(sortMeet);
    const overdueSub = !overdue ? "all clear" : pastDue && missedPlan ? `${pastDue} due · ${missedPlan} planned` : missedPlan ? "missed plan day" : "needs action";
    const hero = `<section class="panel core-hero span-all">
      <button type="button" class="core-voice-btn" data-act="voice" aria-label="Change CORE's voice">VOICE</button>
      <div class="core-wrap${brief.on ? " speaking" : ""}" role="button" tabindex="0" data-act="brief" aria-label="${brief.on ? "Stop the spoken briefing" : "Play a spoken briefing"}">
        <div class="core-stage"><canvas id="core" aria-hidden="true"></canvas>
        <div class="core-label"><div class="core-name">CORE</div><div class="core-sub" id="core-sub">${coreSubText()}</div></div></div>
        <p class="core-cap" id="core-cap"${brief.on ? "" : " hidden"}>${captionHtml()}</p></div>
      <div class="core-body">
      <p class="hero-greet">${greet}.</p>
      <p class="hero-sub">${!top.length ? "Pick your top 3 for today" : openTop ? openTop + " of your top 3 still open" : "Top 3 cleared. Nice work."} · ${dueToday} to-do${dueToday === 1 ? "" : "s"}${overdue ? ` · <span class="hero-over">${overdue} overdue</span>` : ""} · ${todayMeets.length} meeting${todayMeets.length === 1 ? "" : "s"} today</p>
      ${top.length ? `<ol class="top3">${top.map((i, n) => `<li class="${isOpen(i) ? "" : "done"}">
        <span class="num">0${n + 1}</span><button class="txt" data-act="edit" data-id="${esc(i.id)}">${esc(i.title)}</button>
        <button class="check" data-act="toggle" data-id="${esc(i.id)}" aria-label="${isOpen(i) ? "Mark done" : "Mark not done"}: ${esc(i.title)}">${CHECK}</button></li>`).join("")}</ol>` : ""}
      ${sugg.length ? `<div class="sugg"><div class="sugg-label">${top.length ? "Fill the rest" : "Suggested"}: tap the star</div><ul class="todo-list">${sugg.map((i) => todoRow(i)).join("")}</ul></div>` : ""}
      ${!top.length && !sugg.length ? `<div class="empty">${allT.length ? "Star up to 3 to-dos to make them today's focus." : "No to-dos yet."} <button class="linkbtn" data-act="${allT.length ? "go-todos" : "new"}">${allT.length ? "Open to-dos" : "Add your first one"}</button></div>` : ""}
      </div>
    </section>`;

    const kpi = (k, v, unit, sub, color) => `<div class="kpi" style="--kc:${color}"><div class="kpi-k">${k}</div><div class="kpi-v">${v}${unit ? `<small>${unit}</small>` : ""}</div><div class="kpi-d">${sub}</div></div>`;
    const kpis = `<section class="kpis span-all" aria-label="Key numbers">
      ${kpi("To-dos", doneToday, "/" + (doneToday + dueToday), "done today", "var(--c1)")}
      ${(() => { const pd = portfolioDay(); return kpi("Portfolio", (pd.dp >= 0 ? "+" : "−") + Math.abs(pd.dp).toFixed(2), "%", money(pd.v, 0) + " · today", pd.dp >= 0 ? "var(--good)" : "var(--danger)"); })()}
      ${kpi("Overdue", overdue, "", overdueSub, overdue ? "var(--danger)" : "var(--c3)")}
      ${(() => { const ws = weekStats(t); return kpi("Training", ws.done, "/5", "this week", ws.done >= 4 ? "var(--good)" : "var(--c3)"); })()}
      ${gc ? kpi(esc(gc.name || "Goals"), gScore(gc, t), "/" + gc.habits.length, "today · streak " + gStreak(gc, t) + "d", gScore(gc, t) >= gGood(gc) ? "var(--good)" : "var(--c5)") : kpi("Year 31", "–", "", "not set up", "var(--c5)")}
      ${(() => { const b = backupInfo(); return kpi("Backup", b.days === null ? "–" : b.days, b.days === null ? "" : "d", b.days === null ? "never saved" : "since last", b.due ? "var(--warn)" : "var(--c3)"); })()}
    </section>`;

    const balance = habitRadar(t) || panel("Life balance", "SAMPLE", radar(sample.balance));

    const upcoming = todayMeets.filter((m) => mEnd(m) > d);
    const next = upcoming[0];
    let meetBody;
    if (next) {
      meetBody = `<div class="meet-time">${countdown(next, d)}</div>
        <button class="meet-name linkish" ${meetAttr(next)}>${esc(next.title)}</button>
        <div class="meet-meta">${[mWhen(next), next.time ? (Number(next.mins) || 30) + " min" : "", next.where, whoList(next).length ? whoList(next).length + " attendee" + (whoList(next).length === 1 ? "" : "s") : ""].filter(Boolean).map(esc).join(" · ")}</div>
        ${upcoming.length > 1 ? `<ul class="later">${upcoming.slice(1).map((m) => `<li><span class="t">${esc(mWhen(m))}</span><button class="linkish" ${meetAttr(m)}>${esc(m.title)}</button></li>`).join("")}</ul>` : ""}`;
    } else {
      const later = meetings().filter((m) => m.date > t).concat(evMeets(addDaysS(t, 1), addDaysS(t, 14))).sort(sortMeet)[0];
      meetBody = `<div class="meet-time">CLEAR</div><div class="meet-meta">${todayMeets.length ? "No more meetings today." : "No meetings today."}${later ? ` Next: ${esc(dayLabel(later.date))}${later.time ? " " + esc(fmtTime(mStart(later))) : ""}, ${esc(later.title)}.` : ""}</div>
        <button class="btn block" data-act="mnew">Add a meeting</button>`;
    }
    const meeting = panel("Next meeting", todayMeets.length ? todayMeets.length + " TODAY" : "", meetBody);

    const workout = (() => {
      const dk = dayKey(t), P = PLAN[dk], s = wByDate(t), bwk = blockWeek(t), done = !!(s && s.done);
      if (dk === "rest") return panel("Today's training", "REST", `<p class="wo-name">Rest day</p><p class="wo-meta">Recovery day. An easy walk counts as a bonus.</p><a class="btn block" href="#training">Open training</a>`);
      const logged = P.ex.filter((x) => exLogged(x, s)).length;
      return panel("Today's training", done ? "DONE" : "WEEK " + Math.min(12, Math.max(1, bwk)) + " · " + PHASE[phaseOf(bwk)].lbl.toUpperCase(),
        `<p class="wo-name">${esc(P.name)}</p><p class="wo-meta">${esc(P.focus)} · ${P.ex.length} exercises${!done && logged ? " · " + logged + " logged" : ""}</p>
         <ul class="ex-list">${P.ex.slice(0, 5).map((x) => `<li${exLogged(x, s) ? ' class="ok"' : ""}><span>${esc(x.n)}</span><span class="rx">${esc(rxOf(x, bwk))}</span></li>`).join("")}${P.ex.length > 5 ? `<li><span class="muted">+${P.ex.length - 5} more</span><span></span></li>` : ""}</ul>
         ${done ? `<a class="btn block" href="#training">See workout</a>` : `<button class="btn primary block" data-act="tr-mode">${logged ? "Keep going" : "Start workout"}</button>`}`);
    })();

    const goals = goalsHomePanel(t);

    const daysSoFarIdx = (now().getDay() + 6) % 7, monday = addDaysS(t, -daysSoFarIdx);
    const weekDone = [0, 1, 2, 3, 4, 5, 6].map((n) => { const day = addDaysS(monday, n); return allT.filter((i) => !isOpen(i) && i.doneAt && ymd(new Date(i.doneAt)) === day).length; });
    const total = weekDone.reduce((a, b) => a + b, 0);
    const chart = panel("Output", "TO-DOS FINISHED · THIS WEEK", weekChart(weekDone) +
      `<div class="chart-sum"><span>Total <b>${total}</b></span><span>Daily avg <b>${(total / (daysSoFarIdx + 1)).toFixed(1)}</b></span><span>Best <b>${Math.max(...weekDone)}</b></span></div>`);

    const health = countersPanel(t) || panel("Health", "SAMPLE · 7 DAYS", `<div class="readouts">${sample.health.map((m, i) => `<div class="readout">
      <div class="ro-k">${esc(m.k)}</div><div class="ro-v">${esc(m.v)}<small>${esc(m.unit)}</small></div>
      <div class="ro-d ${m.dir}">${esc(m.d)} <span style="color:var(--muted)">7d</span></div>${sparkline(m.series, ["var(--c2)", "var(--c3)", "var(--c4)"][i])}</div>`).join("")}</div>`);

    const missed = (i) => isOpen(i) && !isOverdue(i) && i.planDay && i.planDay < t;
    const dueNow = (i) => isOpen(i) && i.due === t && !i.waitingOn;
    const al = allT.filter(isOverdue).sort(sortTodos).map((i) => ({ i, type: "over" }))
      .concat(allT.filter(missed).sort(sortTodos).map((i) => ({ i, type: "missed" })))
      .concat(allT.filter(dueNow).sort(sortTodos).map((i) => ({ i, type: "today" })))
      .concat(allT.filter((i) => isOpen(i) && i.waitingOn && !isOverdue(i) && (!i.due || i.due <= addDaysS(t, 2))).sort(sortTodos).map((i) => ({ i, type: "wait" })));
    const alMeta = (i, type) => type === "over" ? (i.waitingOn ? "Follow-up overdue since " : "Overdue since ") + fmtShort(i.due)
      : type === "missed" ? "Planned for " + fmtShort(i.planDay) + ", not done"
      : type === "today" ? "Due today" + (i.priority === "high" ? " · High" : "")
      : i.due ? "Follow up " + (i.due === t ? "today" : fmtShort(i.due)) : "No follow-up date";
    const bi = backupInfo(); let bkRow = bi.due ? `<li class="wait"><span class="dot" aria-hidden="true"></span><button class="a-txt" data-act="sync">${bi.days === null ? "No backup saved yet" : "Backup is " + bi.days + " days old"}<span class="a-meta">Tap to save a backup file</span></button></li>` : "";
    const wkRows = weekNudges(t).map((n) => `<li class="wait"><span class="dot" aria-hidden="true"></span><button class="a-txt" data-act="wk-nudge" data-k="${n.k}">${esc(n.title)}<span class="a-meta">${esc(n.meta)}</span></button></li>`).join("");
    if (wkRows) bkRow = wkRows + bkRow;
    const nAl = al.length + (bkRow ? (bkRow.match(/<li/g) || []).length : 0);
    const alerts = panel("Alerts", nAl ? `${nAl} ACTIVE` : "ALL CLEAR", nAl ? `<ul class="alerts">${bkRow}${al.slice(0, bkRow ? 5 : 6).map(({ i, type }) =>
      `<li class="${type === "over" ? "over" : "wait"}"><span class="dot" aria-hidden="true"></span><button class="a-txt" data-act="edit" data-id="${esc(i.id)}">${esc(i.waitingOn ? "Waiting on " + i.waitingOn + ": " + i.title : i.title)}<span class="a-meta">${alMeta(i, type)}${i.area === "personal" ? " · Personal" : ""}</span></button></li>`).join("")}</ul>${al.length > (bkRow ? 5 : 6) ? `<a class="p-link" href="#todos">+${al.length - (bkRow ? 5 : 6)} more</a>` : ""}` : `<div class="empty">Nothing overdue, nothing due today, nobody to chase.</div>`);

    const projPanel = (() => {
      const act = allProjects().filter((p) => p.status === "active"); if (!act.length) return "";
      const rows = act.map((p) => ({ p, n: projStats(p.name).next })).sort((a, b) => (a.n ? 1 : 0) - (b.n ? 1 : 0) || a.p.name.localeCompare(b.p.name));
      const stuck = rows.filter((x) => !x.n).length;
      const li = ({ p, n }) => `<li><button type="button" class="linkish" data-act="proj-open" data-name="${esc(p.name)}"><b>${esc(p.name)}</b><span class="${n ? "" : "bad"}">${n ? "Next: " + esc(n.title) : "No next step. Add one."}</span></button></li>`;
      const work = rows.filter((x) => x.p.area !== "personal"), pers = rows.filter((x) => x.p.area === "personal");
      const shown = Math.min(work.length, 6) + Math.min(pers.length, 4);
      return panel("Projects", act.length + " ACTIVE" + (stuck ? ` · <span class="bad">${stuck} STUCK</span>` : ""),
        (work.length ? `${pers.length ? `<div class="area-line">Work <span>${work.length}</span></div>` : ""}<ul class="h-proj">${work.slice(0, 6).map(li).join("")}</ul>` : "") +
        (pers.length ? `<div class="area-line">Personal <span>${pers.length}</span></div><ul class="h-proj">${pers.slice(0, 4).map(li).join("")}</ul>` : "") +
        (rows.length > shown ? `<button type="button" class="p-link linkbtn" data-act="td-mode" data-m="projects">All ${rows.length} projects</button>` : ""));
    })();
    // Order follows the day: act now → do today → how I'm trending → the world → extras
    const tonightP = tonightPanel(t);
    return `<div class="grid home-grid">${hero}${aiHomePanel()}${kpis}${alerts}${now().getHours() >= 16 ? tonightP : ""}${meeting}${topPanel(mondayOfS(t))}${projPanel}${workout}${goals}${readingHomePanel(t)}${goalsBarsPanel(t)}${balance}${health}${chart}${renderMarkets()}</div>`;
  }


  /* =========================================================
     TO-DOS
     ========================================================= */
  const AREAS = { work: "Work", personal: "Personal" };
  let scope = store.get("cc-scope") || "all";            // all | work | personal
  let todoFilter = store.get("cc-todo-filter") || "today"; // today | upcoming | waiting | all | done
  let projFilter = "";
  let lastArea = store.get("cc-last-area") || "work";

  const todos = () => db.all().filter((i) => i.kind === "todo");
  const inScope = (i) => scope === "all" || (i.area || "work") === scope;
  const isOpen = (i) => i.status !== "done";
  const isOverdue = (i) => isOpen(i) && i.due && i.due < todayS();
  const isToday = (i) => {
    const t = todayS();
    return isOpen(i) && ((i.due && i.due <= t) || (i.planDay && i.planDay <= t) || i.top3 === t);
  };
  function sortTodos(a, b) {
    const ad = a.due || a.planDay || "9999", bd = b.due || b.planDay || "9999";
    if (ad !== bd) return ad < bd ? -1 : 1;
    const ap = a.priority === "high" ? 0 : 1, bp = b.priority === "high" ? 0 : 1;
    if (ap !== bp) return ap - bp;
    return (a.createdAt || "") < (b.createdAt || "") ? -1 : 1;
  }
  const projects = () => allProjects().filter((p) => p.status !== "done").map((p) => p.name);
  const people = () => { const m = new Map(); todos().forEach((i) => [i.waitingOn, i.discussWith].forEach((n) => { n = (n || "").trim(); if (n && !m.has(n.toLowerCase())) m.set(n.toLowerCase(), n); }));
    db.all().filter((i) => i.kind === "meeting").forEach((mt) => (mt.who || "").split(/[,;]/).map((x) => x.trim()).filter(Boolean).forEach((n) => { if (!m.has(n.toLowerCase())) m.set(n.toLowerCase(), n); }));
    return [...m.values()].sort((a, b) => a.localeCompare(b)); };
  const top3Today = () => todos().filter((i) => i.top3 === todayS()).sort((a, b) => (a.top3At || "") < (b.top3At || "") ? -1 : 1);

  function dueLabel(i) {
    if (!i.due) return "";
    const t = todayS(), word = i.waitingOn ? "Follow up" : "Due";
    if (isOpen(i) && i.due < t) {
      const days = Math.round((parseYmd(t) - parseYmd(i.due)) / 864e5);
      return `<span class="due over">${i.waitingOn ? "Follow-up overdue" : "Overdue"} ${days}d</span>`;
    }
    if (i.due === t) return `<span class="due soon">${word} today</span>`;
    if (i.due === addDaysS(t, 1)) return `<span class="due soon">${word} tomorrow</span>`;
    if (i.due <= addDaysS(t, 6)) return `<span class="due">${word} ${dayName(i.due)}</span>`;
    return `<span class="due">${word} ${fmtShort(i.due)}</span>`;
  }
  function planLabel(i) {
    if (!i.planDay || !isOpen(i)) return "";
    const t = todayS();
    if (i.planDay < t) return `<span class="pill plan late">Planned ${fmtShort(i.planDay)}</span>`;
    if (i.planDay === t) return `<span class="pill plan">Do today</span>`;
    return `<span class="pill plan">Do ${i.planDay <= addDaysS(t, 6) ? dayName(i.planDay) : fmtShort(i.planDay)}</span>`;
  }
  const MOON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/></svg>';
  const isAfter = (i) => !!i.after;
  const tonightList = () => todos().filter(inScope).filter((i) => isOpen(i) && isAfter(i) && !i.waitingOn);
  const tonightNow = (i) => { const t = todayS(); return (i.planDay && i.planDay <= t) || (i.due && i.due <= t); };
  const STAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/></svg>';
  const NOTE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h14v16H5zM8 9h8M8 13h8M8 17h5"/></svg>';

  function todoRow(i, opts) {
    opts = opts || {};
    const done = !isOpen(i), star = i.top3 === todayS();
    const meta = [
      i.priority === "high" && !done ? '<span class="pill hi">High</span>' : "",
      i.waitingOn && !done ? `<span class="pill wait">Waiting on ${esc(i.waitingOn)}</span>` : "",
      isAfter(i) && !done ? `<span class="pill night">${MOON}After hours</span>` : "",
      done ? "" : dueLabel(i),
      planLabel(i),
      i.project ? `<span class="chip proj">${esc(i.project)}</span>` : "",
      scope === "all" && i.area === "personal" ? '<span class="chip personal">Personal</span>' : "",
      i.notes ? `<span class="has-note" title="Has notes">${NOTE}</span>` : "",
      done && i.doneAt ? `<span class="due">Done ${fmtShort(ymd(new Date(i.doneAt)))}</span>` : "",
    ].filter(Boolean).join("");
    return `<li class="todo${done ? " done" : ""}${i.waitingOn && !done ? " waiting" : ""}${i.priority === "high" && !done ? " high" : ""}">
      <button class="check" data-act="toggle" data-id="${esc(i.id)}" aria-label="${done ? "Mark not done" : "Mark done"}: ${esc(i.title)}">${CHECK}</button>
      <button class="t-main" data-act="edit" data-id="${esc(i.id)}"><span class="t-title">${esc(i.title)}</span>${meta ? `<span class="t-meta">${meta}</span>` : ""}</button>
      ${done || opts.noStar ? "" : `<button class="star" data-act="star" data-id="${esc(i.id)}" aria-pressed="${star}" aria-label="${star ? "Remove from" : "Add to"} today's top 3">${STAR}</button>`}
      ${opts.after || ""}
    </li>`;
  }
  // In "All", each group lists work to-dos first, then a Personal line and the personal ones
  const areaSplit = (list, row) => {
    const ul = (arr) => `<ul class="todo-list">${arr.map(row).join("")}</ul>`;
    const w = list.filter((i) => i.area !== "personal"), pe = list.filter((i) => i.area === "personal");
    if (scope !== "all" || !w.length || !pe.length) return ul(list);
    return `<div class="area-line sm">Work <span>${w.length}</span></div>${ul(w)}<div class="area-line sm">Personal <span>${pe.length}</span></div>${ul(pe)}`;
  };
  const group = (label, list, cls) => list.length ? `<div class="tgroup ${cls || ""}"><h3 class="tg-label">${label} <span class="n">${list.length}</span></h3>${areaSplit(list, (i) => todoRow(i))}</div>` : "";

  function renderTodos() {
    if (todoMode === "projects") return renderProjectsView();
    if (todoMode === "people") return renderPeopleView();
    if (todoMode === "notes") return renderNotesView();
    const all = todos().filter(inScope).filter((i) => !projFilter || i.project === projFilter);
    const open = all.filter(isOpen).sort(sortTodos);
    const t = todayS();
    const counts = {
      today: open.filter(isToday).length,
      upcoming: open.filter((i) => !isToday(i) && (i.due || i.planDay)).length,
      waiting: open.filter((i) => i.waitingOn).length,
      tonight: open.filter((i) => isAfter(i) && !i.waitingOn).length,
      all: open.length,
      done: all.filter((i) => !isOpen(i)).length,
    };
    let body = "";
    if (todoFilter === "today") {
      const today = open.filter(isToday);
      body = group("Overdue", today.filter(isOverdue), "over") + group("Today", today.filter((i) => !isOverdue(i)));
    } else if (todoFilter === "upcoming") {
      const up = open.filter((i) => !isToday(i) && (i.due || i.planDay));
      body = group("Tomorrow", up.filter((i) => (i.due || i.planDay) === addDaysS(t, 1))) +
        group("Next 7 days", up.filter((i) => { const d = i.due || i.planDay; return d > addDaysS(t, 1) && d <= addDaysS(t, 7); })) +
        group("Later", up.filter((i) => (i.due || i.planDay) > addDaysS(t, 7)));
    } else if (todoFilter === "tonight") {
      const nt = open.filter((i) => isAfter(i) && !i.waitingOn);
      body = `<p class="muted small tn-hint">Work you can do at home after hours. Tag a to-do <b>After hours</b> when you edit it, or end a quick add with <b>#tonight</b> (does it tonight) or <b>#afterhours</b>.</p>` +
        group("Overdue", nt.filter(isOverdue), "over") + group("Tonight", nt.filter((i) => tonightNow(i) && !isOverdue(i))) + group("Any night", nt.filter((i) => !tonightNow(i)));
    } else if (todoFilter === "waiting") {
      body = group("Waiting on someone", open.filter((i) => i.waitingOn), "wait");
    } else if (todoFilter === "all") {
      body = group("Overdue", open.filter(isOverdue), "over") + group("Today", open.filter((i) => isToday(i) && !isOverdue(i))) +
        group("Scheduled", open.filter((i) => !isToday(i) && (i.due || i.planDay))) + group("No date", open.filter((i) => !i.due && !i.planDay));
    } else {
      const done = all.filter((i) => !isOpen(i)).sort((a, b) => (a.doneAt || "") < (b.doneAt || "") ? 1 : -1).slice(0, 60);
      body = group("Finished", done, "fin");
    }
    if (!body) {
      const msg = { today: todos().length ? "Nothing due today. Clear deck." : "No to-dos yet. Type one above or tap +.", upcoming: "Nothing scheduled ahead.", tonight: "No after-hours to-dos. Open a to-do and tap After hours, or add one here with #afterhours.", waiting: "You're not waiting on anyone.", all: "No open to-dos.", done: "Nothing finished yet." }[todoFilter];
      body = `<div class="empty">${msg}</div>`;
    }
    const fchip = (id, label) => `<button type="button" class="fchip" data-act="tfilter" data-f="${id}" aria-pressed="${todoFilter === id}">${label}<span class="n">${counts[id]}</span></button>`;
    const projs = projects();
    return `<section class="panel todo-panel">
      <div class="p-head"><h2 class="p-title">To-dos</h2>${scopeSeg()}</div>${modeBar()}
      <form class="quick-add" id="qa-form" autocomplete="off">
        <label class="sr" for="qa-text">New to-do</label>
        <input id="qa-text" class="field" placeholder="Add a to-do and press Enter" enterkeyhint="done">
        <button class="btn primary" type="submit" aria-label="Add">Add</button>
      </form>
      <div class="filters" role="group" aria-label="Show">${fchip("today", "Today")}${fchip("upcoming", "Upcoming")}${fchip("tonight", MOON + "Tonight")}${fchip("waiting", "Waiting")}${fchip("all", "All open")}${fchip("done", "Done")}</div>
      ${projs.length ? `<div class="proj-filter"><label for="proj-filter">Project</label><select id="proj-filter" class="field small"><option value="">All projects</option>${(() => { const ar = new Map(allProjects().map((x) => [x.name, x.area])), opt = (p) => `<option${p === projFilter ? " selected" : ""}>${esc(p)}</option>`;
        const w = projs.filter((p) => ar.get(p) !== "personal"), pe = projs.filter((p) => ar.get(p) === "personal");
        return w.length && pe.length ? `<optgroup label="Work">${w.map(opt).join("")}</optgroup><optgroup label="Personal">${pe.map(opt).join("")}</optgroup>` : projs.map(opt).join(""); })()}</select></div>` : ""}
      ${body}
    </section>`;
  }
  // Home, from 4 pm: the after-hours list, tonight's first
  function tonightPanel(t) {
    const all = tonightList(); if (!all.length) return "";
    const first = all.filter(tonightNow).sort(sortTodos), rest = all.filter((i) => !tonightNow(i)).sort((a, b) => (b.priority === "high") - (a.priority === "high") || sortTodos(a, b));
    const show = first.concat(rest).slice(0, 5);
    return panel("Tonight", first.length ? first.length + " PLANNED" : all.length + " AFTER HOURS", `<ul class="todo-list">${show.map((i) => todoRow(i, { noStar: true })).join("")}</ul>
      <p class="muted small" style="margin:8px 0 0">${first.length ? "Planned for tonight first." : "Nothing planned for tonight. Pick one, or take the night off."}</p>
      <button type="button" class="btn block" data-act="tfilter" data-f="tonight" data-go="1">All after-hours to-dos${all.length > show.length ? " (" + all.length + ")" : ""}</button>`, "h-tonight");
  }
  function scopeSeg() {
    const b = (id, label) => `<button type="button" data-act="scope" data-s="${id}" aria-pressed="${scope === id}">${label}</button>`;
    return `<div class="seg" role="group" aria-label="Work or personal">${b("all", "All")}${b("work", "Work")}${b("personal", "Personal")}</div>`;
  }

  /* ---------- actions ---------- */
  function toggleDone(id) {
    const i = db.get(id); if (!i) return;
    if (isOpen(i)) {
      db.update(id, { status: "done", doneAt: new Date().toISOString() });
      toast("Done: " + i.title, "Undo", () => db.update(id, { status: "open", doneAt: null }));
    } else db.update(id, { status: "open", doneAt: null });
  }
  function toggleStar(id) {
    const i = db.get(id); if (!i) return;
    if (i.top3 === todayS()) { db.update(id, { top3: null }); return; }
    if (top3Today().filter(isOpen).length >= 3) { toast("Top 3 is full. Unstar one first."); return; }
    db.update(id, { top3: todayS(), top3At: new Date().toISOString() });
  }
  function quickAdd(title) {
    title = title.trim(); if (!title) return;
    // #tonight = after hours, tonight · #afterhours / #evening / #night = after hours, any night
    let after = todoFilter === "tonight", tonight = false;
    title = title.replace(/(^|\s)#(tonight|afterhours|after-hours|evening|night)\b/gi, (m, sp, tag) => { after = true; if (/^tonight$/i.test(tag)) tonight = true; return " "; }).replace(/\s+/g, " ").trim();
    if (!title) return;
    const fields = { title, status: "open", priority: "normal", area: scope !== "all" ? scope : lastArea, project: projFilter || "" };
    if (after) fields.after = true;
    if (todoFilter === "today" || tonight) fields.planDay = todayS();
    db.add(fields);
    toast(tonight ? "Added for tonight" : after ? "Added as after hours" : todoFilter === "today" ? "Added to today" : "Added");
  }

  /* ---------- editor sheet (new or edit) ---------- */
  let sheetState = null;
  function openEditor(id) {
    const i = id ? db.get(id) : null;
    sheetState = i ? Object.assign({}, i) : { id: null, title: "", notes: "", area: scope !== "all" ? scope : lastArea, project: projFilter || "", due: null, planDay: view === "todos" && todoFilter === "today" ? todayS() : null, priority: "normal", waitingOn: "", top3: null };
    sheetState.confirmDel = false;
    drawSheet(true);
  }
  function chipRow(field, label, opts) {
    const cur = sheetState[field];
    return `<div class="frow"><span class="flabel">${label}</span><div class="dchips">${opts.map(([v, l]) => `<button type="button" class="dchip" data-sf="${field}" data-v="${v}" aria-pressed="${cur === v || (!cur && v === "")}">${l}</button>`).join("")}
      <input type="date" class="field small" data-sfi="${field}" value="${esc(cur || "")}" aria-label="${label}: pick a date"></div></div>`;
  }
  function drawSheet(first) {
    const st = sheetState, root = $("#sheet-root");
    if (!st) { root.innerHTML = ""; document.body.classList.remove("sheet-open"); return; }
    if (st.kind === "meeting") return drawMeeting(first);
    if (st.kind === "sync") return drawSync(first);
    if (st.kind === "voice") return drawVoice();
    if (st.kind === "look") return drawLook();
    if (st.kind === "chat") return drawChat();
    const t = todayS();
    const nextMon = addDaysS(t, ((8 - parseYmd(t).getDay()) % 7) || 7);
    const dueOpts = [["", "None"], [t, "Today"], [addDaysS(t, 1), "Tomorrow"], [nextMon, "Next Mon"]];
    const planOpts = [["", "None"], [t, "Today"], [addDaysS(t, 1), "Tmrw"]].concat([2, 3, 4, 5, 6].map((n) => [addDaysS(t, n), dayName(addDaysS(t, n))]));
    const starOn = st.top3 === t;
    root.innerHTML = `<div class="sheet-backdrop" data-sact="close"></div>
      <div class="sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-title">
        <div class="sheet-grip" aria-hidden="true"></div>
        <div class="p-head"><h2 class="p-title" id="sheet-title">${st.id ? "Edit to-do" : "New to-do"}</h2><button type="button" class="icon-btn" data-sact="close" aria-label="Close"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
        <label class="sr" for="sf-title">Title</label>
        <textarea id="sf-title" class="field title-in" rows="2" placeholder="What needs doing?">${esc(st.title)}</textarea>
        <div class="frow"><span class="flabel">Area</span><div class="seg">${Object.keys(AREAS).map((a) => `<button type="button" data-sf="area" data-v="${a}" aria-pressed="${(st.area || "work") === a}">${AREAS[a]}</button>`).join("")}</div>
          <button type="button" class="btn toggle hi" data-sf="priority" data-v="${st.priority === "high" ? "normal" : "high"}" aria-pressed="${st.priority === "high"}">High</button>
          <button type="button" class="btn toggle" data-sf="top3" data-v="${starOn ? "" : t}" aria-pressed="${starOn}">${STAR} Top 3</button>
          <button type="button" class="btn toggle night" data-sf="after" data-v="${st.after ? "" : "1"}" aria-pressed="${!!st.after}">${MOON} After hours</button></div>
        ${chipRow("planDay", "Do on", planOpts)}
        ${chipRow("due", st.waitingOn ? "Follow up" : "Due", dueOpts)}
        <div class="frow two">
          <label class="flabel col" for="sf-project">Project<input id="sf-project" class="field" list="dl-projects" placeholder="None" value="${esc(st.project || "")}"></label>
          <label class="flabel col" for="sf-wait">Waiting on<input id="sf-wait" class="field" list="dl-people" placeholder="Nobody" value="${esc(st.waitingOn || "")}"></label>
        </div>
        <label class="flabel col" for="sf-talk">Discuss with<input id="sf-talk" class="field" list="dl-people" placeholder="Someone to raise this with (optional)" value="${esc(st.discussWith || "")}"></label>
        <label class="flabel col" for="sf-notes">Notes<textarea id="sf-notes" class="field" rows="3" placeholder="Details, links, phone numbers…">${esc(st.notes || "")}</textarea></label>
        ${st.meetingId && db.get(st.meetingId) ? `<button type="button" class="linkbtn" data-sact="open-meeting">Open the meeting it came from</button>` : ""}
        <datalist id="dl-projects">${projects().map((p) => `<option value="${esc(p)}">`).join("")}</datalist>
        <datalist id="dl-people">${people().map((p) => `<option value="${esc(p)}">`).join("")}</datalist>
        <div class="sheet-actions">
          ${st.id ? `<button type="button" class="btn danger${st.confirmDel ? " armed" : ""}" data-sact="delete">${st.confirmDel ? "Tap again to delete" : "Delete"}</button>` : ""}
          <span class="grow"></span>
          <button type="button" class="btn" data-sact="close">Cancel</button>
          <button type="button" class="btn primary" data-sact="save">${st.id ? "Save" : "Add"}</button>
        </div>
      </div>`;
    document.body.classList.add("sheet-open");
    if (first) { const ti = $("#sf-title"); ti.focus(); ti.setSelectionRange(ti.value.length, ti.value.length); }
  }
  function readSheetInputs() {
    const st = sheetState; if (!st) return;
    const g = (id) => { const el = $(id); return el ? el.value : ""; };
    if (st.kind === "meeting") {
      st.title = g("#sf-title"); st.where = g("#sf-where").trim(); st.who = g("#sf-who").trim(); st.project = g("#sf-project").trim();
      st.agenda = g("#sf-agenda"); st.notes = g("#sf-notes"); const tm = g("#sf-time"); st.time = /^\d{2}:\d{2}/.test(tm) ? tm.slice(0, 5) : null;
    } else { st.title = g("#sf-title"); st.project = g("#sf-project").trim(); st.waitingOn = g("#sf-wait").trim(); st.discussWith = g("#sf-talk").trim(); st.notes = g("#sf-notes"); }
    document.querySelectorAll("#sheet-root [data-sfi]").forEach((el) => { st[el.dataset.sfi] = validDate(el.value); });
  }
  function closeSheet() { sheetState = null; drawSheet(); const f = $("#fab"); if (f && view !== "todos") f.focus(); }
  function saveSheet() {
    if (sheetState.kind === "meeting") return saveMeeting();
    readSheetInputs();
    const st = sheetState, title = st.title.trim().replace(/\s+/g, " ");
    if (!title) { toast("Give it a title first."); $("#sf-title").focus(); return; }
    if (st.top3 === todayS() && !(st.id && (db.get(st.id) || {}).top3 === todayS()) && top3Today().filter(isOpen).length >= 3) {
      toast("Top 3 is full, so it wasn't starred."); st.top3 = null;
    }
    const fields = { title, notes: st.notes, area: st.area || "work", project: st.project, due: st.due || null, planDay: st.planDay || null,
      priority: st.priority || "normal", waitingOn: st.waitingOn, discussWith: st.discussWith || "", top3: st.top3 || null, after: !!st.after };
    if (fields.top3 && !(st.id && (db.get(st.id) || {}).top3At)) fields.top3At = new Date().toISOString();
    lastArea = fields.area; store.set("cc-last-area", lastArea);
    if (st.id) { db.update(st.id, fields); toast("Saved"); }
    else { db.add(Object.assign({ status: "open" }, fields)); toast("Added"); }
    closeSheet();
  }
  $("#sheet-root").addEventListener("click", (e) => {
    const a = e.target.closest("[data-sact]");
    if (a) {
      const act = a.dataset.sact;
      if (act.indexOf("sy-") === 0) { syncAct(act, a); return; }
      if (act.indexOf("vo-") === 0) { voiceAct(act, a); return; }
      if (act.indexOf("lk-") === 0) { lookAct(act, a); return; }
      if (act.indexOf("ai-") === 0) { aiSheetAct(act, a); return; }
      if (act === "close") closeSheet();
      else if (act === "open-meeting") openMeeting(sheetState.meetingId);
      else if (act === "copy") { readSheetInputs(); copyText(meetingText(meetingFields(sheetState))).then((ok) => toast(ok ? "Copied. Paste it into Claude for a recap." : "Couldn't copy on this device.")); }
      else if (act === "raise") {
        readSheetInputs(); const names = (sheetState.who || "").split(/[,;]/).map((x) => x.trim()).filter(Boolean), have = (sheetState.agenda || "").split("\n").map((x) => x.trim().toLowerCase());
        const add = raiseFor(names).map((i) => i.title).filter((t) => !have.includes(t.toLowerCase()));
        sheetState.agenda = [(sheetState.agenda || "").trim(), ...add].filter(Boolean).join("\n"); drawSheet(); toast(add.length ? `Added ${add.length} to the agenda` : "Already on the agenda");
      }
      else if (act === "repeat") {
        readSheetInputs(); const f = meetingFields(sheetState); f.date = addDaysS(f.date, 7); f.notes = ""; f.actions = {};
        db.add(f); toast(`Added again for ${dayName(f.date)} ${fmtShort(f.date)}`);
      }
      else if (act === "save") saveSheet();
      else if (act === "delete") {
        if (!sheetState.confirmDel) { readSheetInputs(); sheetState.confirmDel = true; drawSheet(); return; }
        const id = sheetState.id, title = sheetState.title; db.remove(id); closeSheet();
        toast("Deleted: " + title, "Undo", () => db.restore(id));
      }
      return;
    }
    const f = e.target.closest("[data-sf]");
    if (f) { readSheetInputs(); sheetState[f.dataset.sf] = f.dataset.v || null; sheetState.confirmDel = false; drawSheet(); }
  });
  // Date boxes: update quietly (no redraw), so typing a date is never interrupted
  const validDate = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(v) && v >= "2000-01-01" && v <= "2100-12-31" ? v : null);
  function syncDateBox(el) {
    const f = el.dataset.sfi, v = validDate(el.value);
    sheetState[f] = v;
    document.querySelectorAll(`#sheet-root .dchip[data-sf="${f}"]`).forEach((c) => c.setAttribute("aria-pressed", String((c.dataset.v || null) === v)));
  }
  $("#sheet-root").addEventListener("change", (e) => { if (e.target.dataset.sfi) syncDateBox(e.target); });
  $("#sheet-root").addEventListener("change", (e) => {
    const d = e.target.dataset || {};
    if (d.cact) { const [i, k] = d.cact.split(":").map(Number), m = chat.msgs[i]; if (m) { m.skip = m.skip || {}; m.skip[k] = !e.target.checked; saveChat(); } }
    if (d.ainote && sheetState && sheetState.ai && sheetState.ai.pick) sheetState.ai.pick[Number(d.ainote)] = e.target.checked;
  });
  $("#sheet-root").addEventListener("input", (e) => { if (e.target.dataset.sfi) syncDateBox(e.target); });
  $("#sheet-root").addEventListener("change", (e) => { if (e.target.id === "sf-who" && sheetState && sheetState.kind === "meeting") { readSheetInputs(); drawSheet(); } });
  $("#sheet-root").addEventListener("input", (e) => {
    if (e.target.id === "sf-notes" && sheetState && sheetState.kind === "meeting") { readSheetInputs(); const box = $("#sf-actions"); if (box) box.innerHTML = actionsPreview(sheetState); }
    if (e.target.id === "sf-wait") { // label switches between Due and Follow up
      const had = !!sheetState.waitingOn; readSheetInputs();
      if (had !== !!sheetState.waitingOn) { const pos = e.target.selectionStart; drawSheet(); const el = $("#sf-wait"); el.focus(); el.setSelectionRange(pos, pos); }
    }
  });
  $("#sheet-root").addEventListener("submit", (e) => { if (e.target.id === "chat-form") { e.preventDefault(); chatSend(); } });
  $("#sheet-root").addEventListener("input", (e) => { if (e.target.id === "chat-in") { chat.draft = e.target.value; e.target.style.height = "auto"; e.target.style.height = Math.min(e.target.scrollHeight, 160) + "px"; } });
  document.addEventListener("keydown", (e) => {
    if (!sheetState) return;
    if (e.key === "Escape") closeSheet();
    if (sheetState && sheetState.kind === "chat") { if (e.key === "Enter" && !e.shiftKey && e.target.id === "chat-in") { e.preventDefault(); chatSend(); } return; }
    if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) saveSheet();
    if (e.key === "Enter" && e.target.id === "sf-title" && !e.shiftKey) { e.preventDefault(); saveSheet(); }
  });

  /* =========================================================
     MEETINGS (step 2.3)
     ========================================================= */
  let meetFilter = store.get("cc-meet-filter") || "today"; // today | upcoming | past
  if (!["today", "upcoming", "past"].includes(meetFilter)) meetFilter = "today";
  const meetings = () => db.all().filter((i) => i.kind === "meeting");
  const mStart = (m) => { const d = parseYmd(m.date); if (m.time) { const [hh, mm] = m.time.split(":").map(Number); d.setHours(hh, mm, 0, 0); } return d; };
  const mEnd = (m) => m.time ? new Date(mStart(m).getTime() + (Number(m.mins) || 30) * 6e4) : parseYmd(addDaysS(m.date, 1));
  const sortMeet = (a, b) => (a.date + (a.time || "00:00")) < (b.date + (b.time || "00:00")) ? -1 : 1;
  const mWhen = (m) => m.time ? fmtTime(mStart(m)) : "Any time";
  const whoList = (m) => (m.who || "").split(/[,;]/).map((x) => x.trim()).filter(Boolean);
  const isLive = (m, d) => !!m.time && d >= mStart(m) && d < mEnd(m);
  // "AI: do the thing"  → my to-do        "AI @Mike: send quote" or "AI (Mike): …" → waiting on Mike
  const AI_RE = /^\s*(?:[-*•]\s*)?(?:\[\s?\]\s*)?AI(?:\s*\(([^)]*)\)|\s+@([^:]+))?\s*:\s*(.+?)\s*$/i;
  function parseActions(notes) {
    const out = [], seen = new Set();
    for (const line of String(notes || "").split(/\r?\n/)) {
      const m = line.match(AI_RE); if (!m) continue;
      const text = m[3].trim(), key = text.toLowerCase().replace(/\s+/g, " ");
      if (!text || seen.has(key)) continue;
      seen.add(key); out.push({ text, who: (m[1] || m[2] || "").trim(), key });
    }
    return out;
  }
  function countdown(m, d) {
    if (isLive(m, d)) return "NOW";
    if (!m.time) return m.date === todayS() ? "TODAY" : dayName(m.date).toUpperCase();
    const diff = Math.round((mStart(m) - d) / 6e4);
    if (diff < 60) return "T−" + Math.max(diff, 0) + " MIN";
    if (diff < 24 * 60) return "T−" + Math.floor(diff / 60) + "H " + pad(diff % 60) + "M";
    return dayName(m.date).toUpperCase() + " " + fmtTime(mStart(m));
  }
  function dayLabel(s) {
    const t = todayS();
    if (s === t) return "Today"; if (s === addDaysS(t, 1)) return "Tomorrow"; if (s === addDaysS(t, -1)) return "Yesterday";
    return dayName(s) + " · " + fmtShort(s);
  }
  function meetRow(m) {
    const d = now(), past = mEnd(m) <= d, live = isLive(m, d), ppl = whoList(m), acts = parseActions(m.notes).length;
    const meta = [m.where, ppl.length ? (ppl.length <= 3 ? ppl.join(", ") : ppl.slice(0, 2).join(", ") + " +" + (ppl.length - 2)) : ""].filter(Boolean).map(esc).join(" · ");
    const tags = [
      live ? '<span class="pill live">Now</span>' : "",
      m.project ? `<span class="chip proj">${esc(m.project)}</span>` : "",
      scope === "all" && m.area === "personal" ? '<span class="chip personal">Personal</span>' : "",
      acts ? `<span class="pill plan">${acts} action${acts === 1 ? "" : "s"}</span>` : "",
      past && !String(m.notes || "").trim() ? '<span class="pill wait">No notes</span>' : "",
    ].filter(Boolean).join("");
    return `<li class="meet${past ? " past" : ""}${live ? " live" : ""}">
      <button class="m-main" data-act="medit" data-id="${esc(m.id)}">
        <span class="m-when"><b>${m.time ? esc(fmtTime(mStart(m)).replace(/\s?[AP]M$/, "")) : "—"}</b><small>${m.time ? esc(fmtTime(mStart(m)).slice(-2)) + " · " + (Number(m.mins) || 30) + "m" : "any time"}</small></span>
        <span class="m-body"><span class="t-title">${esc(m.title)}</span>${meta ? `<span class="m-meta">${meta}</span>` : ""}${tags ? `<span class="t-meta">${tags}</span>` : ""}</span>
      </button></li>`;
  }
  function meetGroups(list) {
    const days = [...new Set(list.map((m) => m.date))];
    return days.map((day) => { const ms = list.filter((m) => m.date === day); return `<div class="tgroup"><h3 class="tg-label">${esc(dayLabel(day))} <span class="n">${ms.length}</span></h3><ul class="meet-list">${ms.map(meetRow).join("")}</ul></div>`; }).join("");
  }
  function renderMeetings() {
    const t = todayS(), d = now();
    const all = meetings().filter(inScope);
    const today = all.filter((m) => m.date === t).sort(sortMeet);
    const upcoming = all.filter((m) => m.date > t).sort(sortMeet);
    const past = all.filter((m) => m.date < t).sort((a, b) => -sortMeet(a, b));
    const counts = { today: today.length, upcoming: upcoming.length, past: past.length };
    let body = "";
    if (meetFilter === "today") {
      const next = today.find((m) => mEnd(m) > d);
      if (next) body += `<div class="m-next${isLive(next, d) ? " live" : ""}"><div class="meet-time">${countdown(next, d)}</div>
        <button class="m-next-name" data-act="medit" data-id="${esc(next.id)}">${esc(next.title)}</button>
        <div class="meet-meta">${[mWhen(next), next.time ? (Number(next.mins) || 30) + " min" : "", next.where, whoList(next).join(", ")].filter(Boolean).map(esc).join(" · ")}</div>
        ${next.agenda ? `<div class="m-agenda">${esc(next.agenda.split(/\r?\n/).filter((x) => x.trim()).slice(0, 4).join(" · "))}</div>` : ""}</div>`;
      body += today.length ? `<ul class="meet-list">${today.map(meetRow).join("")}</ul>` : "";
    } else if (meetFilter === "upcoming") body = meetGroups(upcoming);
    else body = meetGroups(past.slice(0, 80));
    if (!body) body = `<div class="empty">${{ today: "No meetings today.", upcoming: "Nothing scheduled ahead.", past: "No past meetings yet." }[meetFilter]} <button class="linkbtn" data-act="mnew">Add a meeting</button></div>`;
    const fchip = (id, label) => `<button type="button" class="fchip" data-act="mfilter" data-f="${id}" aria-pressed="${meetFilter === id}">${label}<span class="n">${counts[id]}</span></button>`;
    return `<section class="panel todo-panel meet-panel">
      <div class="p-head"><h2 class="p-title">Meetings</h2>${scopeSeg()}</div>
      <form class="quick-add" id="mqa-form" autocomplete="off">
        <label class="sr" for="mqa-text">New meeting</label>
        <input id="mqa-text" class="field" placeholder="e.g. Ops sync tomorrow 2pm 30m" enterkeyhint="done">
        <button class="btn primary" type="submit" aria-label="Add meeting">Add</button>
      </form>
      <div class="filters" role="group" aria-label="Show">${fchip("today", "Today")}${fchip("upcoming", "Upcoming")}${fchip("past", "Past")}</div>
      ${body}
    </section>`;
  }
  // Understands "Ops sync tomorrow 2pm 45m", "1:1 Mike fri 10:30", "Budget review 12/18 9am 1h"
  function parseMeetingText(raw) {
    let s = " " + raw.replace(/\s+/g, " ") + " ", date = null, time = null, mins = null;
    const t = todayS();
    const take = (re, fn) => { const m = s.match(re); if (m) { fn(m); s = s.replace(m[0], " "); } };
    take(/\s(?:for\s)?(\d{1,3})\s?(?:m|min|mins|minutes)\s/i, (m) => { mins = +m[1]; });
    take(/\s(?:for\s)?(\d(?:\.\d)?)\s?(?:h|hr|hrs|hour|hours)\s/i, (m) => { mins = Math.round(+m[1] * 60); });
    take(/\s(?:at\s|@\s?)?(\d{1,2})(?::(\d{2}))?\s?(am|pm|a|p)\s/i, (m) => {
      let h = +m[1] % 12; if (/p/i.test(m[3])) h += 12; time = pad(h) + ":" + (m[2] || "00"); });
    if (!time) take(/\s(?:at\s|@\s?)?(\d{1,2}):(\d{2})\s/, (m) => { let h = +m[1]; if (h >= 1 && h <= 6) h += 12; time = pad(h) + ":" + m[2]; });
    take(/\s(today)\s/i, () => { date = t; });
    take(/\s(tomorrow|tmrw|tmr)\s/i, () => { date = addDaysS(t, 1); });
    take(/\s(?:on\s|next\s)?(monday|mon|tuesday|tues|tue|wednesday|wed|thursday|thurs|thur|thu|friday|fri|saturday|sat|sunday|sun)\s/i, (m) => {
      const want = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"].indexOf(m[1].slice(0, 3).toLowerCase());
      date = addDaysS(t, (want - parseYmd(t).getDay() + 7) % 7); });
    take(/\s(?:on\s)?(\d{1,2})\/(\d{1,2})\s/, (m) => {
      const y = +t.slice(0, 4); let c = `${y}-${pad(+m[1])}-${pad(+m[2])}`;
      if (validDate(c) && c < addDaysS(t, -60)) c = `${y + 1}-${pad(+m[1])}-${pad(+m[2])}`;
      if (validDate(c)) date = c; });
    const title = s.replace(/\s+/g, " ").trim().replace(/\s(?:at|on|@|for)$/i, "");
    return { title, date, time, mins };
  }
  function quickAddMeeting(raw) {
    if (!raw.trim()) return;
    const p = parseMeetingText(raw);
    if (!p.title) { toast("Give the meeting a name."); return; }
    const date = p.date || (meetFilter === "upcoming" ? addDaysS(todayS(), 1) : todayS());
    db.add({ kind: "meeting", title: p.title, date, time: p.time, mins: p.mins || 30, where: "", who: "", area: scope !== "all" ? scope : lastArea, project: "", agenda: "", notes: "", actions: {} });
    toast(`Added: ${dayLabel(date)}${p.time ? " " + fmtTime(mStart({ date, time: p.time })) : ""}`);
    if (date !== todayS() && meetFilter === "today") { meetFilter = date > todayS() ? "upcoming" : "past"; store.set("cc-meet-filter", meetFilter); render(); }
  }
  function nextSlot() {
    const d = now(), m = d.getHours() * 60 + d.getMinutes(), up = Math.ceil((m + 1) / 30) * 30;
    return up >= 21 * 60 ? "09:00" : pad(Math.floor(up / 60)) + ":" + pad(up % 60);
  }
  function openMeeting(id) {
    const m = id ? db.get(id) : null;
    sheetState = m ? Object.assign({ actions: {} }, m) : { kind: "meeting", id: null, title: "", date: meetFilter === "upcoming" ? addDaysS(todayS(), 1) : todayS(),
      time: nextSlot(), mins: 30, where: "", who: "", area: scope !== "all" ? scope : lastArea, project: "", agenda: "", notes: "", actions: {} };
    sheetState.kind = "meeting"; sheetState.confirmDel = false;
    drawSheet(true);
  }
  function actionsPreview(st) {
    const acts = parseActions(st.notes), have = st.actions || {};
    if (!acts.length) return "";
    return `<div class="m-acts"><div class="flabel">Action items · ${acts.length}</div><ul>${acts.map((a) => {
      const made = have[a.key], td = made && db.get(made);
      const state = !made ? "Becomes a to-do on save" : !td ? "To-do deleted" : isOpen(td) ? "In to-dos" : "Done";
      return `<li class="${made ? "made" : "new"}"><span class="m-act-t">${esc(a.text)}${a.who ? `<em> · waiting on ${esc(a.who)}</em>` : ""}</span><span class="m-act-s">${state}</span></li>`;
    }).join("")}</ul></div>`;
  }
  function drawMeeting(first) {
    const st = sheetState, t = todayS();
    const dateOpts = [[addDaysS(t, -1), "Yday"], [t, "Today"], [addDaysS(t, 1), "Tmrw"]].concat([2, 3, 4, 5, 6].map((n) => [addDaysS(t, n), dayName(addDaysS(t, n))]));
    const lens = [15, 30, 45, 60, 90];
    $("#sheet-root").innerHTML = `<div class="sheet-backdrop" data-sact="close"></div>
      <div class="sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-title">
        <div class="sheet-grip" aria-hidden="true"></div>
        <div class="p-head"><h2 class="p-title" id="sheet-title">${st.id ? "Meeting" : "New meeting"}</h2><button type="button" class="icon-btn" data-sact="close" aria-label="Close"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
        <label class="sr" for="sf-title">Meeting name</label>
        <textarea id="sf-title" class="field title-in" rows="1" placeholder="Meeting name">${esc(st.title)}</textarea>
        <div class="frow"><span class="flabel">Area</span><div class="seg">${Object.keys(AREAS).map((a) => `<button type="button" data-sf="area" data-v="${a}" aria-pressed="${(st.area || "work") === a}">${AREAS[a]}</button>`).join("")}</div></div>
        ${chipRow("date", "Date", dateOpts)}
        <div class="frow"><span class="flabel">Start · length</span><div class="dchips">
          <input type="time" id="sf-time" class="field small" value="${esc(st.time || "")}" aria-label="Start time">
          ${lens.map((n) => `<button type="button" class="dchip" data-sf="mins" data-v="${n}" aria-pressed="${Number(st.mins) === n}">${n < 60 ? n + "m" : n / 60 + "h"}</button>`).join("")}</div></div>
        <div class="frow two">
          <label class="flabel col" for="sf-where">Where<input id="sf-where" class="field" placeholder="Teams, office…" value="${esc(st.where || "")}"></label>
          <label class="flabel col" for="sf-project">Project<input id="sf-project" class="field" list="dl-projects" placeholder="None" value="${esc(st.project || "")}"></label>
        </div>
        <label class="flabel col" for="sf-who">Who<input id="sf-who" class="field" list="dl-people" placeholder="Names, separated by commas" value="${esc(st.who || "")}"></label>
        ${(() => { const names = (st.who || "").split(/[,;]/).map((x) => x.trim()).filter(Boolean), rs = names.length ? raiseFor(names) : [];
          return rs.length ? `<div class="m-raise"><span class="flabel">To raise with ${esc(names.length === 1 ? names[0] : "them")} · ${rs.length}</span><ul>${rs.map((i) => `<li>${esc(i.title)}${names.length > 1 ? ` <span class="muted small">(${esc(i.discussWith)})</span>` : ""}</li>`).join("")}</ul><button type="button" class="btn small-btn" data-sact="raise">Add these to the agenda</button></div>` : ""; })()}
        <label class="flabel col" for="sf-agenda">Agenda<textarea id="sf-agenda" class="field" rows="3" placeholder="Topics to cover, one per line">${esc(st.agenda || "")}</textarea></label>
        <label class="flabel col" for="sf-notes">Notes<textarea id="sf-notes" class="field notes-in" rows="6" placeholder="What was said…&#10;AI: Send the revised quote&#10;AI @Mike: Confirm the crane date">${esc(st.notes || "")}</textarea></label>
        <p class="hint">Start a line with <b>AI:</b> and it becomes a to-do when you save. <b>AI @Mike:</b> makes it a to-do waiting on Mike.</p>
        <div id="sf-actions">${actionsPreview(st)}</div>
        ${aiNotesBlock(st)}
        <datalist id="dl-projects">${projects().map((p) => `<option value="${esc(p)}">`).join("")}</datalist>
        <datalist id="dl-people">${people().map((p) => `<option value="${esc(p)}">`).join("")}</datalist>
        ${st.id ? `<div class="sheet-tools"><button type="button" class="btn" data-sact="copy">Copy for Claude</button><button type="button" class="btn" data-sact="repeat">Repeat next week</button></div>` : ""}
        <div class="sheet-actions">
          ${st.id ? `<button type="button" class="btn danger${st.confirmDel ? " armed" : ""}" data-sact="delete">${st.confirmDel ? "Tap again to delete" : "Delete"}</button>` : ""}
          <span class="grow"></span>
          <button type="button" class="btn" data-sact="close">Cancel</button>
          <button type="button" class="btn primary" data-sact="save">${st.id ? "Save" : "Add"}</button>
        </div>
      </div>`;
    document.body.classList.add("sheet-open");
    if (first) { const ti = $("#sf-title"); if (!st.id) { ti.focus(); } }
  }
  function meetingFields(st) {
    return { kind: "meeting", title: st.title.trim().replace(/\s+/g, " "), date: st.date || todayS(), time: st.time || null, mins: Number(st.mins) || 30,
      where: st.where || "", who: st.who || "", area: st.area || "work", project: st.project || "", agenda: st.agenda || "", notes: st.notes || "" };
  }
  function saveMeeting() {
    readSheetInputs();
    const st = sheetState, fields = meetingFields(st);
    if (!fields.title) { toast("Give the meeting a name."); $("#sf-title").focus(); return; }
    lastArea = fields.area; store.set("cc-last-area", lastArea);
    const id = st.id || db.add(Object.assign({ actions: {} }, fields)).id;
    const actions = Object.assign({}, st.actions || {});
    let made = 0;
    for (const a of parseActions(fields.notes)) {
      if (actions[a.key]) continue;
      const td = db.add({ kind: "todo", title: a.text, status: "open", priority: "normal", area: fields.area, project: fields.project,
        waitingOn: a.who, planDay: a.who ? null : todayS(), due: null, top3: null, meetingId: id,
        notes: `From meeting: ${fields.title} (${fmtShort(fields.date)})` });
      actions[a.key] = td.id; made++;
    }
    db.update(id, Object.assign(fields, { actions }));
    closeSheet();
    if (made) toast(`${st.id ? "Saved" : "Added"} · ${made} to-do${made === 1 ? "" : "s"} created`, "View", () => { todoFilter = "today"; location.hash = "#todos"; });
    else toast(st.id ? "Saved" : "Added");
  }
  function meetingText(m) {
    return [`Meeting: ${m.title}`, `When: ${dayName(m.date)} ${fmtShort(m.date)}${m.time ? ", " + fmtTime(mStart(m)) + " (" + m.mins + " min)" : ""}`,
      m.where && `Where: ${m.where}`, m.who && `Attendees: ${m.who}`, m.project && `Project: ${m.project}`,
      m.agenda && `\nAgenda:\n${m.agenda}`, m.notes && `\nNotes:\n${m.notes}`].filter(Boolean).join("\n");
  }
  async function copyText(text) {
    try { await navigator.clipboard.writeText(text); return true; } catch (e) {
      const ta = document.createElement("textarea"); ta.value = text; ta.setAttribute("readonly", ""); ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.appendChild(ta); ta.select(); let ok = false; try { ok = document.execCommand("copy"); } catch (e2) {} ta.remove(); return ok;
    }
  }

  /* =========================================================
     TRAINING (step 2.4) — the program itself lives in plan.js
     ========================================================= */
  const { PLAN, PHASE, PH, ROUNDS, SCHED, MAIN5, PICK } = window.CC_PLAN;
  let trDate = null;          // day being viewed on the Training tab (null = today)
  let quiet = false;          // true while saving keystrokes, so the screen isn't redrawn under your finger
  const quietly = (fn) => { quiet = true; try { fn(); } finally { quiet = false; } };
  const workouts = () => db.all().filter((i) => i.kind === "workout");
  const wByDate = (d) => workouts().find((w) => w.date === d) || null;
  const mondayOfS = (s) => addDaysS(s, -((parseYmd(s).getDay() + 6) % 7));
  const trStart = () => db.meta("trainStart") || mondayOfS(todayS());
  const blockWeek = (d) => Math.floor(Math.round((parseYmd(mondayOfS(d)) - parseYmd(mondayOfS(trStart()))) / 864e5) / 7) + 1;
  const phaseOf = (w) => (w < 1 ? "intro" : w > 12 ? "done" : PH[w]);
  const setsFor = (ex, w) => { const p = PHASE[phaseOf(w)]; return p && p.sets ? Math.min(ex.s, p.sets) : ex.s; };
  const dayKey = (d) => { const s = wByDate(d); return s && PLAN[s.day] ? s.day : SCHED[parseYmd(d).getDay()]; };
  const cueOf = (ex, w) => (typeof ex.cue === "function" ? ex.cue(w) : ex.cue);
  const longDay = (d) => parseYmd(d).toLocaleDateString("en-US", { weekday: "long" });
  const trSel = () => trDate || todayS();
  const entryOf = (s, ex) => (s && s.log ? s.log[ex.id] : null);
  const has = (v) => String(v == null ? "" : v).trim() !== "";
  function exLogged(ex, s) {
    const e = entryOf(s, ex); if (!e) return false;
    if (Array.isArray(e)) return e.some((v) => v && (has(v.r) || has(v.sec)));
    if (ex.k === "intervals") return has(e.rounds);
    if (ex.k === "cardio") return has(e.min);
    if (ex.k === "check") return !!e.done;
    return false;
  }
  function lastFor(ex, date) {
    const ws = workouts().filter((w) => w.date < date).sort((a, b) => (a.date < b.date ? 1 : -1));
    for (const w of ws) if (exLogged(ex, w)) return { date: w.date, e: entryOf(w, ex) };
    return null;
  }
  function fmtEntry(ex, e) {
    if (Array.isArray(e)) {
      const xs = e.filter((v) => v && (has(v.r) || has(v.sec)));
      if (ex.k === "hold") return xs.map((v) => v.sec + "s").join(" · ");
      return xs.map((v) => (has(v.w) ? v.w + "×" : "") + v.r).join(" · ");
    }
    if (ex.k === "intervals") return e.rounds + " rounds" + (e.note ? ", " + e.note : "");
    if (ex.k === "cardio") return e.min + " min" + (e.note ? ", " + e.note : "");
    return "done";
  }
  function readyToAdd(ex, e, n) {
    if (ex.k !== "lift" || !ex.hi || !Array.isArray(e)) return false;
    const xs = e.filter((v) => v && has(v.r));
    return xs.length >= n && xs.every((v) => parseFloat(v.r) >= ex.hi);
  }
  function cardioMin(s) {
    if (!s || !PLAN[s.day]) return 0;
    const p = PLAN[s.day]; let m = s.finisherDone && p.finMin ? p.finMin : 0;
    p.ex.forEach((ex) => { const e = entryOf(s, ex); if (!e || Array.isArray(e)) return; if (ex.k === "cardio") m += parseFloat(e.min) || 0; if (ex.k === "intervals" && parseFloat(e.rounds)) m += 10 + 3 * parseFloat(e.rounds); });
    return Math.round(m);
  }
  const rxOf = (ex, w) => ex.k === "intervals" ? (ROUNDS[w] || 6) + " rounds" : ex.k === "cardio" || ex.k === "check" ? ex.r : setsFor(ex, w) + " × " + ex.r;
  function restSecs(ex) {
    const m = String(ex.rest || "").match(/(\d+)/); if (!m) return 0;
    return /min/.test(ex.rest) ? +m[1] * 60 : +m[1];
  }
  // change one day's workout record (creates it the first time)
  function editSess(d, fn) {
    let s = wByDate(d);
    if (!s) {
      if (!db.meta("trainStart")) db.meta("trainStart", trStart());
      s = db.add({ kind: "workout", date: d, day: dayKey(d), log: {}, done: false, finisherDone: false, notes: "" });
    }
    const data = { day: s.day, log: JSON.parse(JSON.stringify(s.log || {})), done: !!s.done, finisherDone: !!s.finisherDone, notes: s.notes || "", completedAt: s.completedAt || null };
    fn(data); db.update(s.id, data);
  }
  function setField(d, x, i, f, val) {
    editSess(d, (s) => {
      if (f === "notes") { s.notes = val; return; }
      if (i != null && i !== "") {
        const arr = Array.isArray(s.log[x]) ? s.log[x] : [];
        arr[+i] = Object.assign({}, arr[+i] || {}, { [f]: val });
        for (let k = 0; k < arr.length; k++) if (!arr[k]) arr[k] = {};
        s.log[x] = arr;
      } else s.log[x] = Object.assign({}, s.log[x] && !Array.isArray(s.log[x]) ? s.log[x] : {}, { [f]: val });
    });
  }

  function exHtml(ex, s, d, bw, ro) {
    const e = entryOf(s, ex), last = lastFor(ex, d), dis = ro ? " disabled" : "", lbl = esc(ex.n);
    let body = "";
    if (ex.k === "lift" || ex.k === "reps" || ex.k === "hold") {
      const n = setsFor(ex, bw), arr = Array.isArray(e) ? e : [], la = last && Array.isArray(last.e) ? last.e : [];
      body = '<div class="sets">' + Array.from({ length: n }, (_, i) => {
        const v = arr[i] || {}, lv = Object.assign({}, la[i] || la[la.length - 1] || {}), key = ex.k === "hold" ? "sec" : "r";
        if (i > 0 && arr[i - 1] && has(arr[i - 1].w)) lv.w = arr[i - 1].w; // carry this session's weight forward
        const inp = (f, ph) => `<label class="sr" for="tr-${ex.id}-${f}${i}">${lbl}, set ${i + 1}, ${f === "w" ? "weight in pounds" : f === "sec" ? "seconds" : "reps"}</label><input id="tr-${ex.id}-${f}${i}" class="tr-in" data-tr="${f}" data-x="${ex.id}" data-i="${i}" inputmode="decimal" autocomplete="off" placeholder="${esc(ph)}" value="${esc(v[f] || "")}"${dis}>`;
        return `<div class="set${has(v[key]) ? " filled" : ""}"><span class="sn">${i + 1}</span>` +
          (ex.k === "lift" ? inp("w", lv.w || "lb") + '<span class="x">lb ×</span>' : "") +
          (ex.k === "hold" ? inp("sec", lv.sec || "sec") + '<span class="x">sec</span>' : inp("r", lv.r || "reps") + (ex.k === "reps" ? '<span class="x">reps</span>' : "")) + "</div>";
      }).join("") + "</div>";
      if (!ro && last && readyToAdd(ex, last.e, n)) body += '<div class="up">You hit the top of the range on every set last time. Add weight today: 5 lb for upper body, 5–10 lb for legs.</div>';
    } else if (ex.k === "intervals" || ex.k === "cardio") {
      const v = e && !Array.isArray(e) ? e : {}, f = ex.k === "intervals" ? "rounds" : "min";
      body = `<div class="sets"><div class="set${has(v[f]) ? " filled" : ""}"><label class="sr" for="tr-${ex.id}-${f}">${ex.k === "intervals" ? "Rounds completed" : "Minutes"}</label><input id="tr-${ex.id}-${f}" class="tr-in" data-tr="${f}" data-x="${ex.id}" inputmode="numeric" placeholder="${ex.k === "intervals" ? ROUNDS[bw] || 6 : "min"}" value="${esc(v[f] || "")}"${dis}><span class="x">${ex.k === "intervals" ? "rounds done" : "min"}</span></div>
        <div class="set"><label class="sr" for="tr-${ex.id}-note">Notes</label><input class="tr-in wide" id="tr-${ex.id}-note" data-tr="note" data-x="${ex.id}" placeholder="${esc(last && last.e && last.e.note ? last.e.note : ex.k === "intervals" ? "Speed / incline" : "Walk, bike, treadmill…")}" value="${esc(v.note || "")}"${dis}></div></div>`;
    } else if (ex.k === "check") {
      const on = !!(e && e.done);
      body = `<div><button type="button" class="tbtn" data-act="tr-check" data-x="${ex.id}" aria-pressed="${on}"${dis}>${on ? "Done" : "Mark done"}</button></div>`;
    }
    return `<div class="ex"><div class="ex-h"><b>${lbl}</b><span class="rx">${esc(rxOf(ex, bw))}</span>${ex.rest ? `<span class="rest">Rest ${esc(ex.rest)}</span>` : ""}</div>
      <div class="cue">${esc(cueOf(ex, bw))}</div>${ex.alt ? `<div class="alt">Swap: ${esc(ex.alt)}</div>` : ""}
      ${last ? `<div class="last">Last time, ${fmtShort(last.date)}: ${esc(fmtEntry(ex, last.e))}</div>` : ""}${body}</div>`;
  }
  function weekStats(t) {
    const mon = mondayOfS(t), days = [0, 1, 2, 3, 4, 5, 6].map((n) => addDaysS(mon, n));
    const done = days.filter((x) => { const s = wByDate(x); return s && s.done && MAIN5.includes(s.day); }).length;
    const cardio = days.reduce((a, x) => a + cardioMin(wByDate(x)), 0);
    return { days, done, cardio };
  }
  // top weight per session for one lift, oldest → newest
  function liftSeries(exId) {
    return workouts().filter((w) => Array.isArray(w.log && w.log[exId])).sort((a, b) => (a.date < b.date ? -1 : 1))
      .map((w) => ({ date: w.date, v: Math.max(0, ...w.log[exId].map((x) => parseFloat(x && x.w) || 0)), reps: (w.log[exId].find((x) => x && parseFloat(x.w) === Math.max(...w.log[exId].map((y) => parseFloat(y && y.w) || 0))) || {}).r }))
      .filter((p) => p.v > 0);
  }
  function lineChart(pts) {
    if (pts.length < 2) return `<div class="empty">${pts.length ? `One session so far: ${pts[0].v} lb. Log another and the line appears.` : "Log this lift a couple of times and your progress line shows up here."}</div>`;
    const W = 320, H = 130, lo = Math.min(...pts.map((p) => p.v)), hi = Math.max(...pts.map((p) => p.v)), span = hi - lo || 10;
    const X = (i) => 14 + (i / (pts.length - 1)) * (W - 28), Y = (v) => 14 + (1 - (v - lo) / span) * (H - 44);
    const line = pts.map((p, i) => (i ? "L" : "M") + X(i).toFixed(1) + " " + Y(p.v).toFixed(1)).join("");
    return `<svg class="tr-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Top weight from ${pts[0].v} to ${pts[pts.length - 1].v} pounds">
      <path d="${line}L${X(pts.length - 1).toFixed(1)} ${H - 26}L${X(0)} ${H - 26}Z" class="tr-area"/><path d="${line}" class="tr-line"/>
      ${pts.map((p, i) => `<circle cx="${X(i).toFixed(1)}" cy="${Y(p.v).toFixed(1)}" r="${i === pts.length - 1 ? 4 : 2.5}" class="tr-dot"/>`).join("")}
      <text x="${X(0)}" y="${H - 8}" class="chart-lbl">${esc(fmtShort(pts[0].date))}</text><text x="${X(pts.length - 1)}" y="${H - 8}" class="chart-lbl" text-anchor="end">${esc(fmtShort(pts[pts.length - 1].date))}</text>
      <text x="${X(pts.length - 1)}" y="${Math.max(12, Y(pts[pts.length - 1].v) - 9).toFixed(1)}" class="chart-val" text-anchor="end">${pts[pts.length - 1].v} lb</text></svg>`;
  }
  const LIFTS = () => { const seen = new Set(), out = []; MAIN5.forEach((k) => PLAN[k].ex.forEach((x) => { if (x.k === "lift" && !seen.has(x.id)) { seen.add(x.id); out.push(x); } })); return out; };
  let trLift = store.get("cc-tr-lift") || "sq";
  function blockBars() {
    const start = mondayOfS(trStart()), t = todayS(), bwNow = blockWeek(t);
    const vals = Array.from({ length: 12 }, (_, k) => { const mon = addDaysS(start, k * 7), end = addDaysS(mon, 6); return workouts().filter((w) => w.done && MAIN5.includes(w.day) && w.date >= mon && w.date <= end).length; });
    const W = 320, H = 110, base = 84, bw = 18, step = W / 12;
    return `<svg class="tr-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Workouts finished in each week of the block">
      <line class="chart-grid" x1="0" x2="${W}" y1="${base - 64}" y2="${base - 64}"/>
      ${vals.map((v, k) => { const h = (Math.min(v, 5) / 5) * 64, x = k * step + (step - bw) / 2, ph = PH[k + 1], cur = k + 1 === bwNow;
        return `<rect x="${x.toFixed(1)}" y="${(base - Math.max(h, 2)).toFixed(1)}" width="${bw}" height="${Math.max(h, 2).toFixed(1)}" rx="3" class="chart-bar${cur ? " today" : ""}${ph === "deload" || ph === "test" ? " deload" : ""}" opacity="${k + 1 > bwNow ? 0.25 : 1}"/>` +
          `<text x="${(x + bw / 2).toFixed(1)}" y="${base + 16}" text-anchor="middle" class="chart-lbl${cur ? " today" : ""}">${k + 1}</text>`; }).join("")}
      <text x="0" y="${base - 68}" class="chart-lbl">5 / wk</text></svg>`;
  }
  function renderTraining() {
    const t = todayS(), d = trSel(), bw = blockWeek(t), ph = phaseOf(bw), dbw = blockWeek(d), s = wByDate(d), dk = dayKey(d), P = PLAN[dk], ro = d > t;
    const ws = weekStats(t);
    const strip = `<div class="trweek">${ws.days.map((x) => {
      const ss = wByDate(x), k2 = dayKey(x), p = PLAN[k2], done = !!(ss && ss.done), easy = k2 === "rest" || k2 === "zone2", miss = !done && x < t && !easy;
      const st = done ? "Done" : x === t ? "Today" : miss ? "Missed" : "";
      return `<button type="button" class="trday${done ? " done" : ""}${miss ? " miss" : ""}${x === t ? " today" : ""}${x === d ? " sel" : ""}" data-act="tr-date" data-d="${x}" aria-pressed="${x === d}" aria-label="${longDay(x)}, ${esc(p.name)}${st ? ", " + st : ""}"><span class="dn">${dayName(x)}</span><span class="wn">${esc(p.short)}</span><span class="wa">${esc(p.abbr)}</span><span class="ws">${st || "&nbsp;"}</span></button>`;
    }).join("")}</div>`;
    const blockDone = workouts().filter((w) => w.done && MAIN5.includes(w.day) && w.date >= trStart()).length;
    const kp = (k, v, unit, sub, color) => `<div class="kpi" style="--kc:${color}"><div class="kpi-k">${k}</div><div class="kpi-v">${v}${unit ? `<small>${unit}</small>` : ""}</div><div class="kpi-d">${sub}</div></div>`;
    const head = `<section class="panel span-all tr-head">
      <div class="p-head"><div><div class="tr-wk">Training · ${bw > 12 ? "Block complete" : "Week " + Math.max(1, bw) + " of 12"}</div><h2 class="tr-title">${d === t ? "Today" : longDay(d)} · ${esc(P.name)}</h2></div>
        <div class="tr-tools">${bw > 12 ? `<button class="btn primary" data-act="tr-block">Start a new 12-week block</button>` : `<span class="phase${ph === "deload" || ph === "test" ? " deload" : ""}">${esc(PHASE[ph].lbl)}</span>`}
        ${dk !== "rest" && !ro ? `<button class="btn primary" data-act="tr-mode">Training mode</button>` : ""}</div></div>
      ${strip}
      <div class="kpis tr-kpis">${kp("This week", ws.done, "/5", "workouts", ws.done >= 4 ? "var(--good)" : "var(--c1)")}${kp("Cardio", ws.cardio, "min", "this week", "var(--c3)")}${kp("Block", blockDone, "/60", "workouts", "var(--c5)")}${kp("Week", Math.min(12, Math.max(1, bw)), "/12", esc(PHASE[ph].lbl.toLowerCase()), "var(--c2)")}</div>
      <div class="filters tr-switch"><span class="muted">${ro ? "Preview of " + longDay(d) + "." : "Doing a different workout " + (d === t ? "today" : "that day") + "?"}</span>
        ${ro ? "" : PICK.map((k) => `<button type="button" class="fchip" data-act="tr-day" data-k="${k}" aria-pressed="${k === dk}">${esc(PLAN[k].name)}</button>`).join("")}</div>
    </section>`;
    let left;
    if (dk === "rest") {
      left = panel("Rest day", "", `<p class="tr-p">Recovery is when your body adapts and gets stronger. Get some sun, eat well and get to bed on time. An easy walk counts as a bonus. Want to train anyway? Pick a workout above.</p>`);
    } else {
      const logged = P.ex.filter((x) => exLogged(x, s)).length, done = !!(s && s.done);
      const core = P.ex.filter((x) => x.circuit), main = P.ex.filter((x) => !x.circuit);
      left = (P.warm ? panel("Warm-up", "5–8 MIN", `<p class="tr-p">${esc(P.warm)}</p>`) : "") +
        panel(core.length ? "Cardio" : "Workout", main.length + " EXERCISE" + (main.length > 1 ? "S" : ""), main.map((x) => exHtml(x, s, d, dbw, ro)).join("")) +
        (core.length ? panel("Core circuit", "3 ROUNDS", `<p class="tr-p muted">Go from one exercise to the next. Rest 60–90 sec after each round.</p>` + core.map((x) => exHtml(x, s, d, dbw, ro)).join("")) : "") +
        (P.fin ? panel("Finisher", P.finMin + " MIN", `<div class="tr-fin"><p class="tr-p">${esc(P.fin)}</p><button type="button" class="tbtn" data-act="tr-fin" aria-pressed="${!!(s && s.finisherDone)}"${ro ? " disabled" : ""}>${s && s.finisherDone ? "Done" : "Mark done"}</button></div>`) : "") +
        panel("Notes", "", `<label class="sr" for="tr-notes">Workout notes</label><textarea class="field tr-in" id="tr-notes" data-tr="notes" rows="3" placeholder="How did it feel? Anything to change next time?"${ro ? " disabled" : ""}>${esc((s && s.notes) || "")}</textarea>`) +
        (ro ? "" : `<div class="finbar${done ? " done" : ""}"><div><b id="tr-count">${done ? "Workout done" : logged + " of " + P.ex.length + " logged"}</b><div class="muted">${done ? (s.completedAt ? "Finished " + fmtTime(new Date(s.completedAt)) + "." : "Nice work.") : "Saves as you type. Finish when you're done."}</div></div><button type="button" class="btn${done ? "" : " primary"}" data-act="tr-done">${done ? "Mark not done" : "Finish workout"}</button></div>`);
    }
    const lifts = LIFTS(); if (!lifts.find((x) => x.id === trLift)) trLift = lifts[0].id;
    const series = liftSeries(trLift), best = series.reduce((a, p) => (p.v > (a ? a.v : 0) ? p : a), null);
    const right = panel(bw > 12 ? "Block complete" : "Week " + Math.max(1, bw) + " · " + PHASE[ph].lbl, "PHASE", `<p class="tr-p">${esc(PHASE[ph].tip)}</p><p class="tr-p muted small">Block started ${fmtShort(trStart())}. Weeks 1–2 find your weights, 3–5 build, 6 deload, 7–11 build, 12 test.</p>`) +
      panel("Strength", "TOP SET", `<label class="sr" for="tr-lift">Lift</label><select id="tr-lift" class="field small">${lifts.map((x) => `<option value="${x.id}"${x.id === trLift ? " selected" : ""}>${esc(x.n)}</option>`).join("")}</select>
        ${lineChart(series)}${best ? `<div class="chart-sum"><span>Best <b>${best.v} lb${best.reps ? " × " + esc(best.reps) : ""}</b></span><span>Sessions <b>${series.length}</b></span>${series.length > 1 ? `<span>Change <b>${series[series.length - 1].v - series[0].v >= 0 ? "+" : ""}${series[series.length - 1].v - series[0].v} lb</b></span>` : ""}</div>` : ""}`) +
      panel("Consistency", "WORKOUTS / WEEK", blockBars()) +
      panel("Your week", "", `<ul class="plan-list">${[1, 2, 3, 4, 5, 6, 0].map((n) => { const p = PLAN[SCHED[n]]; return `<li><span class="pd">${["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][n]}</span><span><b>${esc(p.name)}</b> <span class="muted">· ${esc(p.focus)}</span></span></li>`; }).join("")}</ul>`) +
      panel("How to pick weights", "", `<ul class="tips"><li>Choose a weight you could lift 2–3 more times than the reps listed.</li><li>Log every set. Last time's numbers show in gray in the boxes, so you always know what to beat.</li><li>Stay at a weight until you hit the top of the rep range on every set, then go up 5 lb for upper body or 5–10 lb for legs.</li><li>Smith machine and cable weights don't match free weights. Only compare against yourself.</li><li>For stamina, keep rests to the times listed. Training mode has a rest timer.</li></ul>`) +
      panel("Recovery, health and skin", "", `<ul class="tips"><li>Protein at every meal. A common target for building muscle is about 0.7–1 g per pound of your goal bodyweight.</li><li>Drink water through the day, more on training days. Start the morning with a big glass.</li><li>Sleep 7–9 hours. It's when your muscles recover and your skin repairs.</li><li>Fewer drinks means better sleep, faster recovery and clearer skin.</li><li>Eat a lot of colorful fruit and vegetables, and wear sunscreen when you're working outside.</li><li>Check with your doctor before ramping up if you have joint pain, heart concerns or haven't trained in a long time.</li></ul>`);
    return `<div class="tr-layout">${head}<div class="stack">${left}</div><div class="stack">${right}</div></div>`;
  }
  function trInput(el) {
    const d = trSel();
    quietly(() => setField(d, el.dataset.x, el.dataset.i, el.dataset.tr, el.value));
    const set = el.closest(".set");
    if (set) { const k = set.querySelector('[data-tr="r"],[data-tr="sec"],[data-tr="rounds"],[data-tr="min"]'); if (k) set.classList.toggle("filled", has(k.value)); }
    const c = $("#tr-count"), s = wByDate(d), P = PLAN[dayKey(d)];
    if (c && !(s && s.done)) c.textContent = P.ex.filter((x) => exLogged(x, s)).length + " of " + P.ex.length + " logged";
  }
  function finishWorkout(d) {
    const s = wByDate(d), wasDone = !!(s && s.done);
    editSess(d, (x) => { x.done = !wasDone; x.completedAt = wasDone ? null : new Date().toISOString(); });
    if (!wasDone) { const ws = weekStats(todayS()); toast(`Workout done · ${ws.done} of 5 this week`); }
  }

  /* ---------- Training mode: one exercise at a time, big buttons, timers ---------- */
  let tm = null;        // { date, page }
  let timer = null;     // { kind:"rest", end, total } | { kind:"int", rounds, round, phase, end, total, x }
  let timerTick = 0, wakeLock = null, actx = null;
  function beep(n) {
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      if (actx.state === "suspended") actx.resume();
      for (let k = 0; k < (n || 1); k++) {
        const o = actx.createOscillator(), g = actx.createGain(), t0 = actx.currentTime + k * 0.22;
        o.frequency.value = 880; o.connect(g); g.connect(actx.destination);
        g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.4, t0 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.16);
        o.start(t0); o.stop(t0 + 0.18);
      }
    } catch (e) {}
    try { navigator.vibrate && navigator.vibrate(n > 1 ? [120, 80, 120] : 120); } catch (e) {}
  }
  function say(text) {
    if (!synth || brief.on) return;
    try { const u = new SpeechSynthesisUtterance(text); const v = pickVoice(); if (v) u.voice = v; u.lang = v ? v.lang : "en-US"; u.rate = voicePref().rate; u.pitch = voicePref().pitch; synth.speak(u); } catch (e) {}
  }
  const tmPages = (P) => (P.warm ? ["warm"] : []).concat(P.ex.map((x) => x.id), ["finish"]);
  function openTM(d) {
    if (brief.on) stopBrief();
    tm = { date: d || todayS(), page: 0 };
    const P = PLAN[dayKey(tm.date)], s = wByDate(tm.date);
    // start on the first exercise that isn't logged yet
    const bwk = blockWeek(tm.date), complete = (ex) => { const e = entryOf(s, ex); if (!Array.isArray(e)) return exLogged(ex, s); return e.filter((v) => v && (has(v.r) || has(v.sec))).length >= setsFor(ex, bwk); };
    const pages = tmPages(P), first = pages.findIndex((p) => p !== "warm" && p !== "finish" && !complete(P.ex.find((x) => x.id === p)));
    if (s && first > 0) tm.page = first;
    try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); actx.resume(); } catch (e) {}
    try { if (navigator.wakeLock) navigator.wakeLock.request("screen").then((l) => { wakeLock = l; }).catch(() => {}); } catch (e) {}
    document.body.classList.add("tm-open");
    drawTM();
  }
  function closeTM() {
    tm = null; stopTimer();
    try { wakeLock && wakeLock.release(); } catch (e) {} wakeLock = null;
    document.body.classList.remove("tm-open");
    $("#tm-root").innerHTML = ""; render();
  }
  const stepper = (x, i, f, val, ph, step, unit) => `<div class="tm-step"><button type="button" class="tm-pm" data-tm="dec" data-x="${x}" data-i="${i}" data-f="${f}" data-step="${step}" aria-label="Less">−</button>
    <label class="sr" for="tm-${x}-${f}${i}">${unit}</label><input id="tm-${x}-${f}${i}" class="tm-num" data-tmi="${f}" data-x="${x}" data-i="${i}" inputmode="decimal" autocomplete="off" placeholder="${esc(ph)}" value="${esc(val || "")}">
    <button type="button" class="tm-pm" data-tm="inc" data-x="${x}" data-i="${i}" data-f="${f}" data-step="${step}" aria-label="More">+</button><span class="tm-unit">${unit}</span></div>`;
  function tmExercise(ex, s, bw, d) {
    const e = entryOf(s, ex), last = lastFor(ex, d);
    let body = "";
    if (ex.k === "lift" || ex.k === "reps" || ex.k === "hold") {
      const n = setsFor(ex, bw), arr = Array.isArray(e) ? e : [], la = last && Array.isArray(last.e) ? last.e : [];
      body = `<div class="tm-sets">${Array.from({ length: n }, (_, i) => {
        const v = arr[i] || {}, lv = Object.assign({}, la[i] || la[la.length - 1] || {}), key = ex.k === "hold" ? "sec" : "r", done = has(v[key]) && v.ok;
        if (i > 0 && arr[i - 1] && has(arr[i - 1].w)) lv.w = arr[i - 1].w;
        return `<div class="tm-set${done ? " done" : ""}"><span class="tm-sn">SET ${i + 1}</span>
          ${ex.k === "lift" ? stepper(ex.id, i, "w", v.w, lv.w || "lb", 5, "lb") : ""}
          ${ex.k === "hold" ? stepper(ex.id, i, "sec", v.sec, lv.sec || "sec", 5, "sec") : stepper(ex.id, i, "r", v.r, lv.r || String(ex.hi || ""), 1, "reps")}
          <button type="button" class="tm-ok" data-tm="ok" data-x="${ex.id}" data-i="${i}" aria-pressed="${!!done}" aria-label="Set ${i + 1} done">${CHECK}</button></div>`;
      }).join("")}</div>`;
      if (last && readyToAdd(ex, last.e, n)) body += '<div class="up">Top of the range on every set last time. Add weight today.</div>';
    } else if (ex.k === "intervals") {
      const v = e && !Array.isArray(e) ? e : {}, R = ROUNDS[bw] || 6;
      body = `<div class="tm-sets"><div class="tm-set">${stepper(ex.id, "", "rounds", v.rounds, R, 1, "rounds")}</div>
        <label class="sr" for="tm-note">Speed or incline</label><input id="tm-note" class="field tm-wide" data-tmi="note" data-x="${ex.id}" data-i="" placeholder="${esc(last && last.e && last.e.note ? last.e.note : "Speed / incline")}" value="${esc(v.note || "")}">
        <button type="button" class="btn primary tm-big" data-tm="int" data-x="${ex.id}" data-r="${R}">Start ${R} rounds: 1 min hard, 2 min easy</button></div>`;
    } else if (ex.k === "cardio") {
      const v = e && !Array.isArray(e) ? e : {};
      body = `<div class="tm-sets"><div class="tm-set">${stepper(ex.id, "", "min", v.min, "30", 5, "min")}</div>
        <label class="sr" for="tm-note">What you did</label><input id="tm-note" class="field tm-wide" data-tmi="note" data-x="${ex.id}" data-i="" placeholder="Walk, bike, treadmill…" value="${esc(v.note || "")}"></div>`;
    } else if (ex.k === "check") {
      const on = !!(e && e.done);
      body = `<button type="button" class="btn tm-big${on ? " on" : ""}" data-tm="check" data-x="${ex.id}" aria-pressed="${on}">${on ? "Done" : "Mark done"}</button>`;
    }
    return `<div class="tm-ex"><div class="tm-name">${esc(ex.n)}</div>
      <div class="tm-rx"><span>${esc(rxOf(ex, bw))}</span>${ex.rest ? `<span class="muted">Rest ${esc(ex.rest)}</span>` : ""}</div>
      ${last ? `<div class="tm-last">Last time · ${fmtShort(last.date)} · ${esc(fmtEntry(ex, last.e))}</div>` : `<div class="tm-last">First time logging this one</div>`}
      <p class="tm-cue">${esc(cueOf(ex, bw))}</p>${ex.alt ? `<p class="tm-cue muted">Swap: ${esc(ex.alt)}</p>` : ""}${body}</div>`;
  }
  function drawTM() {
    if (!tm) return;
    const d = tm.date, P = PLAN[dayKey(d)], s = wByDate(d), bw = blockWeek(d), pages = tmPages(P);
    tm.page = Math.max(0, Math.min(tm.page, pages.length - 1));
    const pg = pages[tm.page];
    let body;
    if (pg === "warm") body = `<div class="tm-ex"><div class="tm-name">Warm-up</div><div class="tm-rx"><span>5–8 min</span></div><p class="tm-cue big">${esc(P.warm)}</p></div>`;
    else if (pg === "finish") {
      const logged = P.ex.filter((x) => exLogged(x, s)).length, done = !!(s && s.done);
      body = `<div class="tm-ex"><div class="tm-name">${done ? "Workout done" : "Finish up"}</div><div class="tm-rx"><span>${logged} of ${P.ex.length} logged</span></div>
        ${P.fin ? `<p class="tm-cue">${esc(P.fin)}</p><button type="button" class="btn tm-big${s && s.finisherDone ? " on" : ""}" data-tm="fin" aria-pressed="${!!(s && s.finisherDone)}">${s && s.finisherDone ? "Finisher done" : "Finisher: mark done"}</button>` : ""}
        <label class="flabel col" for="tm-notes">Notes<textarea id="tm-notes" class="field" data-tmi="notes" data-x="" data-i="" rows="3" placeholder="How did it feel? Anything to change next time?">${esc((s && s.notes) || "")}</textarea></label>
        <button type="button" class="btn ${done ? "" : "primary "}tm-big" data-tm="done">${done ? "Mark not done" : "Finish workout"}</button></div>`;
    } else body = tmExercise(P.ex.find((x) => x.id === pg), s, bw, d);
    const dots = pages.map((p, k) => { const ex = P.ex.find((x) => x.id === p); const ok = ex ? exLogged(ex, s) : p === "finish" ? !!(s && s.done) : k < tm.page;
      return `<button type="button" class="tm-dot${k === tm.page ? " cur" : ""}${ok ? " ok" : ""}" data-tm="go" data-p="${k}" aria-label="${p === "warm" ? "Warm-up" : p === "finish" ? "Finish" : esc(ex.n)}"></button>`; }).join("");
    $("#tm-root").innerHTML = `<div class="tm" role="dialog" aria-modal="true" aria-label="Training mode">
      <div class="tm-top"><div><div class="tr-wk">${esc(P.name)} · Week ${Math.min(12, Math.max(1, bw))} · ${esc(PHASE[phaseOf(bw)].lbl)}</div><div class="tm-count">${tm.page + 1} / ${pages.length}</div></div>
        <button type="button" class="icon-btn" data-tm="close" aria-label="Close training mode"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
      <div class="tm-dots">${dots}</div>
      <div class="tm-body">${body}</div>
      <div class="tm-timer" id="tm-timer" hidden></div>
      <div class="tm-nav"><button type="button" class="btn tm-big" data-tm="prev"${tm.page === 0 ? " disabled" : ""}>Back</button><button type="button" class="btn primary tm-big" data-tm="next"${tm.page === pages.length - 1 ? " disabled" : ""}>Next</button></div>
    </div>`;
    paintTimer();
  }
  function startTimer(t) { timer = t; clearInterval(timerTick); timerTick = setInterval(tickTimer, 250); paintTimer(); }
  function stopTimer() { timer = null; clearInterval(timerTick); paintTimer(); }
  function tickTimer() {
    if (!timer) return;
    if (Date.now() >= timer.end) {
      if (timer.kind === "rest") { beep(2); say("Rest is up. Next set."); stopTimer(); return; }
      if (timer.phase === "hard") { timer.phase = "easy"; timer.total = 120; timer.end = Date.now() + 120e3; beep(1); say("Easy"); }
      else if (timer.round >= timer.rounds) {
        const x = timer.x, n = timer.rounds; stopTimer(); beep(3); say("Intervals done. Cool down for five minutes.");
        if (tm) { quietly(() => setField(tm.date, x, null, "rounds", String(n))); drawTM(); }
        return;
      } else { timer.round++; timer.phase = "hard"; timer.total = 60; timer.end = Date.now() + 60e3; beep(2); say("Hard. Round " + timer.round); }
    }
    paintTimer();
  }
  function paintTimer() {
    const el = $("#tm-timer"); if (!el) return;
    if (!timer) { el.hidden = true; el.innerHTML = ""; return; }
    const left = Math.max(0, Math.ceil((timer.end - Date.now()) / 1000)), frac = Math.max(0, Math.min(1, (timer.end - Date.now()) / (timer.total * 1000)));
    const label = timer.kind === "rest" ? "REST" : (timer.phase === "hard" ? "HARD" : "EASY") + " · ROUND " + timer.round + " / " + timer.rounds;
    el.hidden = false; el.className = "tm-timer " + (timer.kind === "int" ? timer.phase : "rest");
    el.innerHTML = `<svg viewBox="0 0 44 44" class="tm-ring" aria-hidden="true"><circle cx="22" cy="22" r="19" class="bg"/><circle cx="22" cy="22" r="19" class="fg" stroke-dasharray="119.4" stroke-dashoffset="${(119.4 * (1 - frac)).toFixed(1)}"/></svg>
      <div class="tm-tlabel"><div class="tm-tk">${label}</div><div class="tm-tv">${Math.floor(left / 60)}:${pad(left % 60)}</div></div>
      ${timer.kind === "rest" ? `<button type="button" class="btn" data-tm="plus30">+30s</button>` : ""}<button type="button" class="btn" data-tm="skip">${timer.kind === "rest" ? "Skip" : "Stop"}</button>`;
  }
  $("#tm-root").addEventListener("click", (e) => {
    const b = e.target.closest("[data-tm]"); if (!b || !tm) return;
    const a = b.dataset.tm, d = tm.date, x = b.dataset.x, i = b.dataset.i;
    const P = PLAN[dayKey(d)], ex = P.ex.find((y) => y.id === x);
    if (a === "close") return closeTM();
    if (a === "prev" || a === "next") { tm.page += a === "next" ? 1 : -1; drawTM(); $(".tm-body").scrollTop = 0; return; }
    if (a === "go") { tm.page = +b.dataset.p; drawTM(); return; }
    if (a === "inc" || a === "dec") {
      const inp = document.getElementById(`tm-${x}-${b.dataset.f}${i}`);
      const base = has(inp.value) ? parseFloat(inp.value) : parseFloat(inp.placeholder) || 0, step = +b.dataset.step;
      const v = Math.max(0, base + (a === "inc" ? step : -step)); inp.value = String(Math.round(v * 10) / 10);
      quietly(() => setField(d, x, i, b.dataset.f, inp.value)); return;
    }
    if (a === "ok") {
      const s0 = wByDate(d), cur = (Array.isArray(entryOf(s0, ex)) && entryOf(s0, ex)[+i]) || {}, turningOn = !cur.ok;
      quietly(() => {
        // a tap on ✓ with empty boxes uses what's shown in gray (last time's numbers)
        ["w", "r", "sec"].forEach((f) => { const inp = document.getElementById(`tm-${x}-${f}${i}`); if (inp && turningOn && !has(inp.value) && has(inp.placeholder) && !isNaN(parseFloat(inp.placeholder))) { inp.value = inp.placeholder; setField(d, x, i, f, inp.value); } });
        setField(d, x, i, "ok", turningOn);
      });
      drawTM();
      if (turningOn) {
        const n = setsFor(ex, blockWeek(d)), arr = entryOf(wByDate(d), ex) || [], allDone = Array.from({ length: n }, (_, k) => arr[k] && arr[k].ok).every(Boolean);
        const secs = restSecs(ex);
        if (allDone) { stopTimer(); toast(ex.n + ": all sets done"); }
        else if (secs) startTimer({ kind: "rest", end: Date.now() + secs * 1000, total: secs });
      }
      return;
    }
    if (a === "plus30" && timer) { timer.end += 30e3; timer.total += 30; paintTimer(); return; }
    if (a === "skip") { stopTimer(); return; }
    if (a === "int") { const R = +b.dataset.r; startTimer({ kind: "int", rounds: R, round: 1, phase: "hard", end: Date.now() + 60e3, total: 60, x }); beep(2); say("Hard. Round 1"); return; }
    if (a === "check") { const on = !(entryOf(wByDate(d), ex) || {}).done; quietly(() => setField(d, x, null, "done", on)); drawTM(); return; }
    if (a === "fin") { quietly(() => editSess(d, (s) => { s.finisherDone = !s.finisherDone; })); drawTM(); return; }
    if (a === "done") { const was = !!(wByDate(d) || {}).done; quietly(() => finishWorkout(d)); if (!was) closeTM(); else drawTM(); return; }
  });
  $("#tm-root").addEventListener("input", (e) => {
    const el = e.target; if (!tm || !el.dataset.tmi) return;
    quietly(() => setField(tm.date, el.dataset.x, el.dataset.i, el.dataset.tmi, el.value));
  });
  document.addEventListener("keydown", (e) => { if (tm && e.key === "Escape") closeTM(); });

  /* =========================================================
     GOALS (step 2.5) — a general goals engine.
     Your personal setup (habits, phases, scorecard…) is NOT in this code:
     it's imported from a private file and saved on the device as data.
     ========================================================= */
  let gView = store.get("cc-goal-view") || "today";      // today | week | year | score | plan
  if (!["today", "week", "year", "score", "read", "plan"].includes(gView)) gView = "today";
  let gSel = null;                                        // selected day (null = today)
  let dbVer = 0; db.onChange(() => { dbVer++; });
  let gMemo = { v: -1 };
  function gm() {
    if (gMemo.v !== dbVer) {
      const days = new Map(), wd = new Set(), weeks = new Map(), metrics = new Map(), tasks = new Map(), rd = new Map();
      db.all().forEach((i) => {
        if (i.kind === "book") Object.entries(i.log || {}).forEach(([d, n]) => rd.set(d, (rd.get(d) || 0) + (Number(n) || 0)));
        if (i.kind === "gday") days.set(i.date, i); else if (i.kind === "workout" && i.done) wd.add(i.date);
        else if (i.kind === "gweek") weeks.set(i.sun, i); else if (i.kind === "gmetric") metrics.set(i.key, i); else if (i.kind === "gtask") tasks.set(i.tid, i);
      });
      gMemo = { v: dbVer, days, wd, weeks, metrics, tasks, rd };
    }
    return gMemo;
  }
  const GC = () => db.meta("goalsConfig") || null;
  const gDay = (d) => gm().days.get(d) || null;
  const habitManual = (d, h) => { const r = gDay(d); return !!(r && r.h && r.h[h.k]); };
  const isReadHabit = (h) => h.auto === "reading" || h.k === "read";
  const readGoal = (h) => { const m = /(\d+)\s*pages?/i.exec((h && h.t) || ""); return m ? +m[1] : 10; };
  const pagesOn = (d) => gm().rd.get(d) || 0;
  const habitAuto = (d, h) => (h.auto === "training" && gm().wd.has(d)) || (isReadHabit(h) && pagesOn(d) >= readGoal(h));
  const habitOn = (d, h) => habitManual(d, h) || habitAuto(d, h);
  const gScore = (c, d) => c.habits.reduce((n, h) => n + (habitOn(d, h) ? 1 : 0), 0);
  function gLogged(c, d) { const r = gDay(d); return gScore(c, d) > 0 || !!(r && (Object.values(r.c || {}).some((v) => v > 0) || String(r.note || "").trim())); }
  const gClamp = (c, d) => (d < c.start ? c.start : d > c.end ? c.end : d);
  const gPhase = (c, d) => (c.phases || []).find((p) => d >= p.from && d <= p.to) || (c.phases || [])[d < c.start ? 0 : (c.phases || []).length - 1] || null;
  const sundayOf = (s) => addDaysS(s, -parseYmd(s).getDay());
  const daysBetween = (a, b) => Math.round((parseYmd(b) - parseYmd(a)) / 864e5);
  const gTotal = (c) => daysBetween(c.start, c.end) + 1;
  const gGood = (c) => c.goodAt || Math.max(1, c.habits.length - 1);
  const gSelD = (c) => gClamp(c, gSel || todayS());
  const longDate = (s) => parseYmd(s).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });
  function gStreak(c, t) {
    let d = t > c.end ? c.end : t; if (d < c.start) return 0;
    if (gScore(c, d) < gGood(c)) d = addDaysS(d, -1);
    let n = 0; while (d >= c.start && gScore(c, d) >= gGood(c)) { n++; d = addDaysS(d, -1); }
    return n;
  }
  function gWeekAvg(c, sun) {
    const t = todayS(); let s = 0, n = 0;
    for (let i = 0; i < 7; i++) { const d = addDaysS(sun, i); if (d < c.start || d > c.end || d > t) continue; s += gScore(c, d); n++; }
    return n ? s / n : null;
  }
  function gYearStats(c) {
    const t = todayS(); let logged = 0, sum = 0, good = 0, best = 0, run = 0;
    for (let x = c.start; x <= c.end && x <= t; x = addDaysS(x, 1)) {
      const sc = gScore(c, x); if (gLogged(c, x)) { logged++; sum += sc; }
      if (sc >= gGood(c)) { good++; run++; best = Math.max(best, run); } else run = 0;
    }
    return { logged, avg: logged ? sum / logged : null, good, best };
  }
  function ctrTarget(ct, d) {
    const dow = parseYmd(d).getDay(), wkn = dow >= 1 && dow <= 4;
    if (ct.weeknightMax != null) return wkn ? { label: ct.weeknightLabel || "Mon–Thu: " + ct.weeknightMax, max: ct.weeknightMax } : { label: ct.weekendLabel || "", max: null };
    let max = ct.max != null ? ct.max : null;
    (ct.limits || []).forEach((l) => { if (d >= l.from) max = l.max; });
    if (max == null) return { label: ct.hint || "", max: null };
    return { label: max === 0 ? ct.zeroLabel || "Target: 0" : `Target: ${max} or fewer`, max };
  }
  /* ---------- Week stats: every habit and counter against its target,
     against the same days last week, and week by week ---------- */
  const ctrVal = (d, k) => ((gDay(d) || {}).c || {})[k] || 0;
  const isWkn = (d) => { const w = parseYmd(d).getDay(); return w >= 1 && w <= 4; };
  const ctrName = (ct) => ct.n.replace(/\s*\(.*\)/, "");
  function statDays(c, d0, n) { const t = todayS(), out = []; for (let i = 0; i < n; i++) { const d = addDaysS(d0, i); if (d >= c.start && d <= c.end && d <= t) out.push(d); } return out; }
  const statList = (c) => c.habits.map((h) => ({ h })).concat((c.counters || []).map((ct) => ({ ct })));
  const statKind = (s) => s.h ? "habit" : s.ct.weeknightMax != null ? "wkn" : s.ct.good === "more" ? "more" : (s.ct.max != null || (s.ct.limits || []).length) ? "limit" : "count";
  // one stat over the first n days of the week starting d0
  function statOf(c, s, d0, n) {
    const days = statDays(c, d0, n), logged = days.filter((d) => gLogged(c, d)), k = statKind(s);
    if (k === "habit") return { v: days.filter((d) => habitOn(d, s.h)).length, of: days.length };
    const tot = logged.reduce((a, d) => a + ctrVal(d, s.ct.k), 0);
    if (k === "wkn") { const wn = logged.filter(isWkn); return { v: wn.filter((d) => ctrVal(d, s.ct.k) <= s.ct.weeknightMax).length, of: wn.length, tot, wkend: logged.filter((d) => !isWkn(d)).reduce((a, d) => a + ctrVal(d, s.ct.k), 0) }; }
    const tg = logged.filter((d) => ctrTarget(s.ct, d).max != null);
    return { v: tot, of: logged.length, hit: tg.filter((d) => ctrVal(d, s.ct.k) <= ctrTarget(s.ct, d).max).length, tdays: tg.length };
  }
  const higherBetter = (k) => k === "habit" || k === "wkn" || k === "more";
  function statRow(c, s, d0, trend) {
    const t = todayS(), n = Math.max(0, Math.min(7, daysBetween(d0, t) + 1)), k = statKind(s), cur = statOf(c, s, d0, n || 7), prev = n ? statOf(c, s, addDaysS(d0, -7), n) : null;
    const H = c.habits.length, pctT = gGood(c) / H;
    let name, val, unit = "", sub, cls = "";
    if (k === "habit") { name = s.h.t; val = cur.v; unit = "/" + cur.of; sub = cur.of ? `days, of ${cur.of} so far` : "no days yet"; cls = cur.of ? (cur.v / cur.of >= pctT ? "ok" : "bad") : ""; }
    else if (k === "wkn") { name = ctrName(s.ct); val = cur.v; unit = "/" + cur.of; sub = `Mon–Thu nights on target · weekend ${cur.wkend}`; cls = cur.of ? (cur.v === cur.of ? "ok" : "bad") : ""; }
    else if (k === "limit") { const tg = ctrTarget(s.ct, n ? addDaysS(d0, n - 1) : d0); name = ctrName(s.ct); val = cur.v; sub = cur.tdays ? `On target ${cur.hit}/${cur.tdays} days · ${tg.max === 0 ? "aim for 0" : tg.max != null ? tg.max + " or fewer a day" : ""}` : "nothing logged yet"; cls = cur.tdays ? (cur.hit === cur.tdays ? "ok" : "bad") : ""; }
    else if (k === "more") { name = ctrName(s.ct); val = cur.v; sub = cur.of ? (cur.v / cur.of).toFixed(1) + " a day" : "nothing logged yet"; cls = cur.of && cur.v >= cur.of ? "ok" : ""; }
    else { name = ctrName(s.ct); val = cur.v; sub = s.ct.hint || "total"; }
    let delta = "";
    if (prev && prev.of) { const miss = (r) => r.of - r.v, dv = k === "wkn" ? miss(cur) - miss(prev) : cur.v - prev.v, better = k === "wkn" ? dv < 0 : higherBetter(k) ? dv > 0 : dv < 0;
      delta = `<span class="ws-d ${dv === 0 ? "eq" : better ? "up" : "dn"}" title="Compared with the same days last week">${dv === 0 ? "same" : (dv > 0 ? "▲ " : "▼ ") + Math.abs(dv)}<small>${k === "wkn" ? "nights over" : "vs last wk"}</small></span>`; }
    else delta = `<span class="ws-d eq">–<small>vs last wk</small></span>`;
    let bars = "";
    if (trend) {
      const wk = []; for (let i = 7; i >= 0; i--) { const ws = addDaysS(d0, -7 * i), r = statOf(c, s, ws, 7); if (r.of || wk.length) wk.push({ v: r.of ? r.v : null, ws }); }
      const mx = Math.max(1, ...wk.map((w) => w.v || 0)), bw = 100 / 8;
      bars = `<svg class="ws-tr" viewBox="0 0 100 30" preserveAspectRatio="none" role="img" aria-label="${esc(name)}, last ${wk.length} weeks: ${wk.map((w) => w.v == null ? "none" : w.v).join(", ")}">${wk.map((w, i) => { const h = w.v ? Math.max(3, (w.v / mx) * 28) : 1.5; return `<rect x="${(i + 8 - wk.length) * bw + 1.5}" y="${30 - h}" width="${bw - 3}" height="${h}" rx="1.5" class="${i === wk.length - 1 ? "now" : ""}"/>`; }).join("")}</svg>`;
    }
    return `<li class="ws-row"><div class="ws-n"><b>${esc(name)}</b><small>${esc(sub)}</small></div>${bars}<div class="ws-v ${cls}">${val}<small>${unit}</small></div>${delta}</li>`;
  }
  function weekStatsPanel(c, d0, trend) {
    return panel("Week stats", trend ? "VS LAST WEEK · 8-WEEK TREND" : "VS SAME DAYS LAST WEEK", `<ul class="ws-list${trend ? "" : " compact"}">${statList(c).map((s) => statRow(c, s, d0, trend)).join("")}</ul>
      <p class="muted small ws-note">Green is on target, red is off. The arrow compares with the same days last week (for drinks, it counts weeknights over target)${trend ? "; the bars are each week's number, newest on the right" : ""}.</p>`);
  }
  function editDay(d, fn) {
    let r = gDay(d);
    if (!r) r = db.add({ kind: "gday", date: d, h: {}, c: {}, note: "" });
    const data = { h: Object.assign({}, r.h), c: Object.assign({}, r.c), note: r.note || "" };
    fn(data); db.update(r.id, data);
  }
  function upsert(kind, keyField, key, patch) {
    const ex = db.all().find((i) => i.kind === kind && i[keyField] === key);
    if (ex) db.update(ex.id, patch); else db.add(Object.assign({ kind, [keyField]: key }, patch));
  }
  const taskDone = (id) => !!((gm().tasks.get(id) || {}).done);
  const gCheck = (id, t, s) => `<li><button type="button" class="g-item" data-act="g-task" data-id="${esc(id)}" aria-pressed="${taskDone(id)}"><span class="box">${CHECK}</span><span class="tx">${esc(t)}${s ? `<small>${esc(s)}</small>` : ""}</span></button></li>`;

  function validConfig(c) {
    return c && typeof c === "object" && Array.isArray(c.habits) && c.habits.length && c.habits.every((h) => h && h.k && h.t) && !!validDate(c.start) && !!validDate(c.end) && c.start < c.end;
  }
  function importConfig(text) {
    let c; try { c = JSON.parse(text); } catch (e) { toast("That isn't a setup file. Check you copied all of it."); return; }
    if (!validConfig(c)) { toast("That file is missing habits or dates."); return; }
    c.counters = c.counters || []; c.phases = c.phases || []; c.metrics = c.metrics || []; c.cols = c.cols || [["start", "Start"], ["end", "End"]];
    db.meta("goalsConfig", c); gSel = null; toast(`${c.name || "Goals"} is set up on this device`);
  }
  const STARTER = () => { const t = todayS(); return { type: "command-center-goals", version: 1, name: "My year", start: t, end: addDaysS(addDaysS(t, 365), -1), goodAt: 3,
    habits: [{ k: "move", t: "Moved for 30 minutes", s: "A workout or a walk.", short: "MOVE", auto: "training" }, { k: "water", t: "Drank enough water", s: "", short: "WATER" }, { k: "read", t: "Read 10 pages", s: "", short: "READ" }, { k: "bed", t: "In bed on time", s: "", short: "BED" }],
    counters: [], phases: [], metrics: [["Health", [["weight", "Weight (lb)", "Down from start"]]]], cols: [["start", "Start"], ["end", "End"]] }; };

  function gSetup() {
    return `<section class="panel span-all g-setup"><div class="p-head"><h2 class="p-title">Set up your goals</h2><span class="p-tag">PRIVATE · SYNCS TO YOUR DEVICES</span></div>
      <p class="tr-p">Your goals setup (habits, phases, scorecard) is personal, so it isn't part of the app's public code. Import your setup file (for example year-31-setup.json) once. It's saved with your data and syncs to your other devices when you're signed in.</p>
      <div class="g-imp">
        <label class="btn primary" for="g-file">Choose setup file</label><input type="file" id="g-file" accept=".json,application/json,text/plain" hidden>
        <span class="muted">or paste it:</span>
      </div>
      <label class="sr" for="g-paste">Paste setup</label><textarea id="g-paste" class="field" rows="4" placeholder='Paste the whole setup file here, starting with {'></textarea>
      <div class="sheet-actions"><button type="button" class="btn" data-act="g-starter">Blank generic template</button><span class="grow"></span><button type="button" class="btn primary" data-act="g-import">Import pasted setup</button></div>
    </section>`;
  }
  function gHead(c, sub) {
    const t = todayS(), n = daysBetween(c.start, t) + 1, total = gTotal(c);
    const dayLine = t < c.start ? `Starts ${fmtShort(c.start)}` : t > c.end ? "Year complete" : `Day ${n} of ${total}`;
    const tab = (k, l) => `<button type="button" class="fchip" data-act="g-view" data-v="${k}" aria-pressed="${gView === k}">${l}</button>`;
    return `<section class="panel span-all g-head"><div class="p-head"><div><div class="tr-wk">${esc(c.name || "Goals")} · ${esc(dayLine)}</div><h2 class="tr-title">${sub}</h2></div>
      <div class="g-prog" aria-label="${esc(dayLine)}"><i style="width:${Math.max(0, Math.min(100, (n / total) * 100)).toFixed(1)}%"></i></div></div>
      <div class="filters" role="group" aria-label="Goals view">${tab("today", "Today")}${tab("week", "Week")}${tab("year", "Year")}${(c.metrics || []).length ? tab("score", "Scorecard") : ""}${tab("read", "Reading")}${tab("plan", "Plan")}</div></section>`;
  }
  const kp4 = (k, v, unit, sub, color) => `<div class="kpi" style="--kc:${color}"><div class="kpi-k">${k}</div><div class="kpi-v">${v}${unit ? `<small>${unit}</small>` : ""}</div><div class="kpi-d">${sub}</div></div>`;
  function habitButtons(c, d, locked) {
    return `<div class="g-habits">${c.habits.map((h) => { const man = habitManual(d, h), auto = habitAuto(d, h), on = man || auto;
      return `<button type="button" class="g-habit" data-act="g-habit" data-d="${d}" data-k="${esc(h.k)}" aria-pressed="${on}"${locked ? " disabled" : ""}><span class="box">${CHECK}</span><span><span class="t">${esc(h.t)}</span><span class="s">${auto && !man ? (isReadHabit(h) ? pagesOn(d) + " pages logged in Reading" : "Logged from Training") : esc(h.s || "")}</span></span></button>`; }).join("")}</div>`;
  }
  function gToday(c) {
    const t = todayS(), s = gSelD(c), sc = gScore(c, s), ph = gPhase(c, s), future = s > t, r = gDay(s) || {}, good = gGood(c), H = c.habits.length;
    let banners = "";
    if (t < c.start) banners += `<div class="g-banner"><b>Your year starts ${longDate(c.start)}.</b>Take your baseline numbers in Scorecard and work through the kickoff list in Plan.</div>`;
    else if (future) banners += `<div class="g-banner"><b>This day hasn't happened yet.</b>You can check it off once it arrives.</div>`;
    const y = addDaysS(s, -1);
    if (!future && s > c.start && gScore(c, y) < good && gScore(c, addDaysS(y, -1)) >= good) banners += `<div class="g-banner warn"><b>Yesterday was a miss.</b>That's allowed once. Never miss twice: get today back to ${good} or better.</div>`;
    else if (!future && s > addDaysS(c.start, 1) && gScore(c, y) < good && gScore(c, addDaysS(y, -1)) < good) banners += `<div class="g-banner warn"><b>Two misses in a row.</b>Don't restart the plan. Just do the ${H === 5 ? "five" : H} today.</div>`;
    const ys = gYearStats(c), wa = gWeekAvg(c, sundayOf(s));
    const ctrs = (c.counters || []).map((ct) => { const v = (r.c || {})[ct.k] || 0, tg = ctrTarget(ct, s), over = tg.max != null && v > tg.max;
      return `<div class="g-ctr"><span class="nm">${esc(ct.n)}</span><span class="tg${over ? " over" : ""}">${esc(tg.label)}</span>
        <div class="g-step"><button type="button" data-act="g-dec" data-k="${esc(ct.k)}" aria-label="One less ${esc(ct.n)}"${future ? " disabled" : ""}>−</button><output>${v}</output><button type="button" data-act="g-inc" data-k="${esc(ct.k)}" aria-label="One more ${esc(ct.n)}"${future ? " disabled" : ""}>+</button></div></div>`; }).join("");
    const nav = `<div class="g-daynav"><button class="btn" data-act="g-day" data-n="-1" aria-label="Previous day"${s <= c.start ? " disabled" : ""}>‹</button><button class="btn" data-act="g-day" data-n="0">Today</button><button class="btn" data-act="g-day" data-n="1" aria-label="Next day"${s >= c.end ? " disabled" : ""}>›</button></div>`;
    return gHead(c, esc(s === t ? "Today · " + longDate(s) : longDate(s))) +
      `<div class="span-all">${banners}</div>` +
      `<section class="kpis span-all g-kpis">${kp4("Score", sc, "/" + H, s === t ? "today" : "this day", sc >= good ? "var(--good)" : "var(--c1)")}${kp4("Streak", gStreak(c, t), "d", "at " + good + "+", "var(--c4)")}${kp4("Good days", ys.good, "", "at " + good + "+ this year", "var(--c3)")}${kp4("This week", wa == null ? "–" : wa.toFixed(1), "", "average", "var(--c2)")}</section>` +
      `<div class="tr-layout span-all"><div class="stack">${panel(ph ? "Phase " + (c.phases.indexOf(ph) + 1) + " · " + ph.n : "Habits", "TAP EACH ONE YOU DID", nav + habitButtons(c, s, future))}</div>
       <div class="stack">${ctrs ? panel("Drinks and meals", "", `<div class="g-ctrs">${ctrs}</div>`) : ""}
         ${panel("Note for the day", "", `<label class="sr" for="g-note">Note for the day</label><textarea id="g-note" class="field" rows="3" data-g="note" placeholder="A win, a struggle, what got in the way…"${future ? " disabled" : ""}>${esc(r.note || "")}</textarea>`)}
         ${ph ? panel("This phase", esc((ph.when || "").toUpperCase()), `<ul class="g-items">${ph.items.map((it, j) => gCheck(ph.id + "-" + j, it)).join("")}</ul><p class="muted small">${esc(ph.gate || "")}</p>`) : ""}</div></div>`;
  }
  function gWeek(c) {
    const s = gSelD(c), sun = sundayOf(s), t = todayS(), w = gm().weeks.get(sun) || {}, H = c.habits.length, good = gGood(c);
    const vals = [], per = c.habits.map(() => 0), sums = (c.counters || []).map(() => 0);
    for (let i = 0; i < 7; i++) {
      const d = addDaysS(sun, i), live = d >= c.start && d <= c.end && d <= t;
      vals.push(live && gLogged(c, d) ? gScore(c, d) : null);
      if (live) { c.habits.forEach((h, k) => { if (habitOn(d, h)) per[k]++; }); (c.counters || []).forEach((ct, k) => { sums[k] += ((gDay(d) || {}).c || {})[ct.k] || 0; }); }
    }
    const W = 320, Hh = 150, base = 118, bw = 28, step = W / 7;
    const bars = vals.map((v, i) => { const d = addDaysS(sun, i), h = v == null ? 0 : Math.max(6, (v / H) * 92), x = i * step + (step - bw) / 2;
      return `<g class="g-bar" data-act="g-open" data-d="${d}" role="button" tabindex="0" aria-label="${longDate(d)}${v == null ? "" : ", score " + v}"><rect x="${x.toFixed(1)}" y="${base - Math.max(h, 2)}" width="${bw}" height="${Math.max(h, 2)}" rx="3" class="chart-bar${v != null && v >= good ? " good" : v != null ? " lo" : " none"}"/>
        ${v != null ? `<text class="chart-val" x="${(x + bw / 2).toFixed(1)}" y="${base - h - 6}" text-anchor="middle">${v}</text>` : ""}
        <text class="chart-lbl${d === t ? " today" : ""}" x="${(x + bw / 2).toFixed(1)}" y="${base + 18}" text-anchor="middle">${dayName(d).toUpperCase()}</text>
        <text class="chart-lbl" x="${(x + bw / 2).toFixed(1)}" y="${base + 31}" text-anchor="middle">${parseYmd(d).getDate()}</text></g>`; }).join("");
    const wa = gWeekAvg(c, sun);
    const nav = `<div class="g-daynav"><button class="btn" data-act="g-day" data-n="-7" aria-label="Previous week">‹</button><button class="btn" data-act="g-day" data-n="0">This week</button><button class="btn" data-act="g-day" data-n="7" aria-label="Next week">›</button></div>`;
    return gHead(c, "Week of " + fmtShort(sun)) +
      `<section class="kpis span-all g-kpis">${kp4("Average", wa == null ? "–" : wa.toFixed(1), "/" + H, "habit score", wa != null && wa >= good ? "var(--good)" : "var(--c1)")}${(() => { const tc = (c.counters || []).filter((ct) => ["wkn", "limit"].includes(statKind({ ct }))).sort((a, b) => (statKind({ ct: b }) === "wkn") - (statKind({ ct: a }) === "wkn")).slice(0, 2), hs = c.habits.slice(0, 3 - tc.length);
        return hs.map((h, k) => kp4(h.short || h.t, per[c.habits.indexOf(h)], "/7", "days", "var(--c" + (k + 2) + ")")).join("") + tc.map((ct) => { const r = statOf(c, { ct }, sun, 7), wk = statKind({ ct }) === "wkn", ok = wk ? r.v === r.of : r.hit === r.tdays;
          return kp4(ctrName(ct).toUpperCase(), wk ? r.v : r.v, wk ? "/" + r.of : "", wk ? "Mon–Thu on target" : r.hit + "/" + r.tdays + " days on target", (wk ? r.of : r.tdays) ? (ok ? "var(--good)" : "var(--danger)") : "var(--c3)"); }).join(""); })()}</section>` +
      `<div class="tr-layout span-all"><div class="stack">${panel("Daily scores", "TAP A DAY TO OPEN IT", nav + `<svg class="chart-svg g-week" viewBox="0 0 ${W} ${Hh}" role="img" aria-label="Habit score each day this week">${bars}</svg>`)}
        ${panel("Habits this week", "", `<ul class="g-tally">${c.habits.map((h, k) => `<li><span>${esc(h.t)}</span><span class="g-dots">${[0, 1, 2, 3, 4, 5, 6].map((i) => { const d = addDaysS(sun, i); return `<i class="${d > t || d < c.start ? "fut" : habitOn(d, h) ? "on" : ""}"></i>`; }).join("")}</span><b>${per[k]}/7</b></li>`).join("")}</ul>`)}
</div>
       <div class="stack">${weekStatsPanel(c, sun, true)}${panel("One win, one miss, one fix", "SUNDAY · 15 MIN", `<div class="g-review">
         <label class="flabel col" for="gw-win">Win · what went right this week?<textarea class="field" id="gw-win" data-gw="win" rows="3">${esc(w.win || "")}</textarea></label>
         <label class="flabel col" for="gw-miss">Miss · where did the old pattern show up?<textarea class="field" id="gw-miss" data-gw="miss" rows="3">${esc(w.miss || "")}</textarea></label>
         <label class="flabel col" for="gw-fix">Fix for next week · one specific change, not a new goal<textarea class="field" id="gw-fix" data-gw="fix" rows="3">${esc(w.fix || "")}</textarea></label></div>`)}</div></div>`;
  }
  function gYear(c) {
    const t = todayS(), first = sundayOf(c.start), weeksN = Math.ceil((daysBetween(first, c.end) + 1) / 7), ys = gYearStats(c), H = c.habits.length;
    const nextGate = (c.gates || []).find((g) => g >= t);
    let cells = "", months = "", lastM = -1;
    for (let w = 0; w < weeksN; w++) {
      const ws = addDaysS(first, w * 7), m = parseYmd(addDaysS(ws, 6)).getMonth();
      if (m !== lastM) { months += `<span class="ml" style="grid-column:${w + 2} / span 4">${parseYmd(addDaysS(ws, 6)).toLocaleDateString("en-US", { month: "short" })}</span>`; lastM = m; }
      for (let i = 0; i < 7; i++) {
        const d = addDaysS(ws, i), inR = d >= c.start && d <= c.end;
        let cls = "cell";
        if (inR) { cls += " in"; if (d <= t && gLogged(c, d)) cls += " l" + Math.round((gScore(c, d) / H) * 5); if (d === t) cls += " now"; if ((c.gates || []).includes(d)) cls += " gate"; }
        cells += `<button type="button" class="${cls}" style="grid-column:${w + 2};grid-row:${i + 2}"${inR ? ` data-act="g-open" data-d="${d}" aria-label="${longDate(d)}${d <= t && gLogged(c, d) ? ", score " + gScore(c, d) : ""}"` : ' disabled tabindex="-1" aria-hidden="true"'}></button>`;
      }
    }
    const dl = ["", "Mon", "", "Wed", "", "Fri", ""].map((x, i) => `<span class="dl" style="grid-row:${i + 2}">${x}</span>`).join("");
    return gHead(c, "The year so far") +
      `<section class="kpis span-all g-kpis">${kp4("Logged", ys.logged, "/" + gTotal(c), "days", "var(--c1)")}${kp4("Average", ys.avg == null ? "–" : ys.avg.toFixed(1), "/" + H, "habit score", "var(--c2)")}${kp4("Good days", ys.good, "", "at " + gGood(c) + "+", "var(--good)")}${kp4("Best streak", ys.best, "d", nextGate ? "next check-in " + fmtShort(nextGate) : "", "var(--c4)")}</section>` +
      panel("Every day of the year", "TAP A DAY TO OPEN IT", `<div class="heat-scroll"><div class="heat" style="grid-template-columns:28px repeat(${weeksN},minmax(12px,1fr))">${months}${dl}${cells}</div></div>
        <div class="g-legend"><span>Score</span><span class="cell in"></span><span class="cell l1"></span><span class="cell l2"></span><span class="cell l3"></span><span class="cell l4"></span><span class="cell l5"></span><span>more</span>${(c.gates || []).length ? `<span class="cell in gate"></span><span>Check-in day</span>` : ""}</div>`, "span-all");
  }
  const numOf = (v) => { if (v == null || v === "") return null; const n = Number(String(v).replace(/[$,\s]/g, "")); return isFinite(n) ? n : null; };
  function gScorecard(c) {
    const ys = gYearStats(c), cols = c.cols || [];
    const groups = (c.metrics || []).map(([g, list]) => panel(g, list.length + " MEASURE" + (list.length > 1 ? "S" : ""), list.map(([k, label, goal]) => {
      const r = (gm().metrics.get(k) || {}).vals || {}, st = numOf(r.start);
      let last = null; cols.slice(1).reverse().some(([ck]) => { const v = numOf(r[ck]); if (v != null) { last = v; return true; } return false; });
      const dv = st != null && last != null ? Math.round((last - st) * 100) / 100 : null;
      return `<div class="g-metric"><div class="g-mh"><b>${esc(label)}</b>${dv != null ? `<span class="g-chg ${dv > 0 ? "up" : dv < 0 ? "dn" : ""}">${dv > 0 ? "+" : ""}${dv.toLocaleString("en-US")}</span>` : ""}</div>
        ${k === "habit" && ys.avg != null ? `<div class="muted small">Your average so far: ${ys.avg.toFixed(1)}</div>` : ""}
        ${k === "books" ? `<div class="muted small">Finished in Reading since ${esc(fmtShort(c.start))}: <b>${booksDone(c.start).length}</b></div>` : ""}
        <label class="g-goal">Goal<input class="field small" data-gm="${esc(k)}" data-f="goal" id="gm-${esc(k)}-goal" value="${esc(r.goal != null ? r.goal : goal || "")}"></label>
        <div class="g-cols" style="grid-template-columns:repeat(${cols.length},minmax(0,1fr))">${cols.map(([ck, cl]) => `<label><span title="${esc(cl)}">${esc(cl.split(" · ")[0])}</span><input class="field small" inputmode="decimal" data-gm="${esc(k)}" data-f="${ck}" id="gm-${esc(k)}-${ck}" value="${esc(r[ck] != null ? r[ck] : "")}"></label>`).join("")}</div></div>`;
    }).join(""))).join("");
    return gHead(c, "Scorecard") + `<p class="span-all muted g-intro">Fill in the start column at the beginning, then the next column at each check-in. Change compares your latest number with where you started. Goals are yours to edit.</p><div class="g-cards span-all">${groups}</div>`;
  }
  function gPlan(c) {
    const t = todayS(), cur = gPhase(c, t), k = c.kickoff;
    const phases = (c.phases || []).map((p, i) => { const done = p.items.filter((_, j) => taskDone(p.id + "-" + j)).length;
      return panel("Phase " + (i + 1) + " · " + p.n, `${esc((p.when || "").toUpperCase())} · ${done}/${p.items.length}`, `<ul class="g-items">${p.items.map((it, j) => gCheck(p.id + "-" + j, it)).join("")}</ul><p class="g-gate">${esc(p.gate || "")}</p>`, p === cur ? "g-now" : ""); }).join("");
    return gHead(c, "The plan") +
      `<div class="tr-layout span-all"><div class="stack">
        ${k ? panel(k.title || "Kickoff", `${k.items.filter((b) => taskDone(b.id)).length}/${k.items.length} DONE`, `<ul class="g-items">${k.items.map((b) => gCheck(b.id, b.t, b.s)).join("")}</ul>`) : ""}
        ${(c.rules || []).length ? panel("The rules", "", `<ol class="g-rules">${c.rules.map((r) => `<li><b>${esc(r[0])}</b> ${esc(r[1])}</li>`).join("")}</ol>`) : ""}
        ${(c.faults || []).length ? `<details class="panel g-faults"><summary>A rule for each fault you named</summary><ul class="g-tally">${c.faults.map((f) => `<li class="col"><span class="muted">${esc(f[0])}</span><span>${esc(f[1])}</span></li>`).join("")}</ul></details>` : ""}
      </div><div class="stack">
        ${(c.rhythm || []).length ? panel("The rhythm", "", `<ul class="g-tally">${c.rhythm.map((r) => `<li class="col"><span><b>${esc(r[0])}</b> <span class="muted">· ${esc(r[1])}</span></span><span>${esc(r[2])}</span></li>`).join("")}</ul>`) : ""}
        ${panel("Setup", "THIS DEVICE", `${(c.links || []).map((l) => `<a class="btn block" href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.label)} ↗</a>`).join("")}
          <button type="button" class="btn block" data-act="g-export">Save setup file</button><button type="button" class="btn block danger" data-act="g-reset">Replace setup</button>
          <p class="muted small">Replacing the setup keeps every day you've logged.</p>`)}
      </div></div>
      <div class="g-phases span-all">${phases}</div>${planGuide(c)}`;
  }
  // The written plan (health, family, career…) from the private setup file, one section per fold
  const mdB = (t) => esc(t).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>");
  function guideBlock(b) {
    if (typeof b === "string") return `<p>${mdB(b)}</p>`;
    if (b.ul || b.ol) { const tg = b.ol ? "ol" : "ul"; return `<${tg}>${(b.ul || b.ol).map((x) => `<li>${mdB(x)}</li>`).join("")}</${tg}>`; }
    if (b.tbl) { const [hd, ...rows] = b.tbl; return `<div class="gd-tbl"><table><thead><tr>${hd.map((x) => `<th>${mdB(x)}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((x, i) => `<td data-l="${esc(hd[i] || "")}">${mdB(x)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`; }
    return "";
  }
  function planGuide(c) {
    const g = (c.guide || []).filter((x) => x && x.t && Array.isArray(x.b));
    if (!g.length) return "";
    return `<section class="span-all gd"><h2 class="gd-h">The full plan <span>${g.length} SECTIONS · TAP TO OPEN</span></h2>${g.map((x) => `<details class="panel gd-sec"><summary>${esc(x.t)}</summary><div class="gd-body">${x.b.map(guideBlock).join("")}</div></details>`).join("")}</section>`;
  }
  function renderGoals() {
    const c = GC();
    if (!c) return `<div class="grid">${gSetup()}</div>`;
    const body = gView === "week" ? gWeek(c) : gView === "year" ? gYear(c) : gView === "score" ? gScorecard(c) : gView === "read" ? gReading(c) : gView === "plan" ? gPlan(c) : gToday(c);
    return `<div class="grid g-grid">${body}</div>`;
  }
  // Home: compact habit check-in
  function goalsHomePanel(t) {
    const c = GC();
    if (!c) return panel("Year 31 goals", "NOT SET UP", `<p class="tr-p">Import your Year 31 setup to track your daily habits here.</p><a class="btn primary block" href="#goals">Set up</a>`);
    const sc = gScore(c, t), live = t >= c.start && t <= c.end, n = daysBetween(c.start, t) + 1;
    return panel(c.name || "Goals", live ? `DAY ${n} / ${gTotal(c)}` : "", (live ? habitButtons(c, t, false).replace('class="g-habits"', 'class="g-habits compact"') : `<p class="tr-p">Starts ${fmtShort(c.start)}.</p>`) +
      `<div class="chart-sum"><span>Today <b>${sc}/${c.habits.length}</b></span><span>Streak <b>${gStreak(c, t)}d</b></span>${(() => { const a = gWeekAvg(c, sundayOf(t)); return a == null ? "" : `<span>Week avg <b>${a.toFixed(1)}</b></span>`; })()}</div><a class="btn block" href="#goals">Open ${esc(c.name || "goals")}</a>`);
  }
  // Bar graph with a pace line: phase checklist vs time, each habit vs the target
  function goalsBarsPanel(t) {
    const c = GC(); if (!c || t < c.start) return "";
    const end = t > c.end ? c.end : t, days = daysBetween(c.start, end) + 1, target = Math.round((gGood(c) / c.habits.length) * 100);
    const row = (name, tag, pct, pace, note, behind, personal) => `<div class="goal"><div class="goal-row"><span class="goal-name">${esc(name)}${tag ? `<span class="goal-area">${esc(tag)}</span>` : ""}</span><span class="goal-pct">${pct}%</span></div>
      <div class="bar${personal ? " personal" : ""}"><i style="width:${Math.max(pct, 1)}%"></i><span class="pace" style="left:${Math.min(pace, 99.5)}%"></span></div>
      <div class="goal-note${behind ? " behind" : ""}">${esc(note)}</div></div>`;
    let html = "";
    const ph = gPhase(c, end);
    if (ph && ph.items && ph.items.length) {
      const done = ph.items.filter((_, j) => taskDone(ph.id + "-" + j)).length, pct = Math.round((done / ph.items.length) * 100);
      const span = daysBetween(ph.from, ph.to) + 1, pace = Math.round((Math.min(span, Math.max(0, daysBetween(ph.from, end) + 1)) / span) * 100);
      html += row(ph.n + " checklist", done + "/" + ph.items.length, pct, pace, pct >= pace ? "On or ahead of pace" : "Behind pace by " + (pace - pct) + " pts", pct < pace, false);
    }
    c.habits.forEach((h) => {
      let n = 0, L = 0; for (let i = 0; i < days; i++) { const d = addDaysS(c.start, i); if (!gLogged(c, d)) continue; L++; if (habitOn(d, h)) n++; }
      if (!L) return;
      const pct = Math.round((n / L) * 100);
      html += row(h.t, n + "/" + L + " days", pct, target, pct >= target ? "At or above your " + target + "% target" : "Below target by " + (target - pct) + " pts", pct < target, true);
    });
    return panel((c.name || "Goals") + " progress", "LINE = ON PACE", html + `<p class="goal-note">Habits count the days you logged. The line on each habit is your ${target}% target (${gGood(c)} of ${c.habits.length} a day).</p>`);
  }
  function habitRadar(t) {
    const c = GC(); if (!c) return null;
    const areas = c.habits.map((h) => { let n = 0, d0 = 0; for (let i = 0; i < 7; i++) { const d = addDaysS(t, -i); if (d < c.start || d > c.end) continue; d0++; if (habitOn(d, h)) n++; } return { k: (h.short || h.t).toUpperCase(), v: d0 ? Math.round((n / d0) * 100) : 0, t: Math.round((gGood(c) / c.habits.length) * 100) }; });
    return panel("Habit radar", "% OF LAST 7 DAYS", radar(areas).replace("Life balance", "Habits, percent of the last 7 days"));
  }
  function countersPanel(t) {
    const c = GC(); if (!c || !(c.counters || []).length) return null;
    const mon = mondayOfS(t), days = [0, 1, 2, 3, 4, 5, 6].map((n) => addDaysS(mon, n)).filter((d) => d <= t);
    return panel("Health", "THIS WEEK", `<div class="readouts">${c.counters.slice(0, 6).map((ct, i) => {
      const series = days.map((d) => ((gDay(d) || {}).c || {})[ct.k] || 0), tot = series.reduce((a, b) => a + b, 0), tg = ctrTarget(ct, t);
      const over = tg.max != null && series.some((v, k) => { const tt = ctrTarget(ct, days[k]); return tt.max != null && v > tt.max; });
      return `<div class="readout"><div class="ro-k">${esc(ct.n.replace(/\s*\(.*\)/, ""))}</div><div class="ro-v">${tot}<small>this wk</small></div><div class="ro-d ${over ? "down" : "up"}">${over ? "Over target" : ct.good === "more" ? "Today " + series[series.length - 1] : "On target"}</div>${series.length > 1 ? sparkline(series, ["var(--c2)", "var(--c3)", "var(--c4)", "var(--c1)", "var(--c5)", "var(--c2)"][i]) : ""}</div>`; }).join("")}</div>`);
  }
  function gInput(el) {
    const c = GC(); if (!c) return;
    if (el.dataset.g === "note") quietly(() => editDay(gSelD(c), (r) => { r.note = el.value; }));
    else if (el.dataset.gw) { const sun = sundayOf(gSelD(c)), w = gm().weeks.get(sun) || {}; quietly(() => upsert("gweek", "sun", sun, { win: w.win || "", miss: w.miss || "", fix: w.fix || "", [el.dataset.gw]: el.value })); }
    else if (el.dataset.gm) { const k = el.dataset.gm, vals = Object.assign({}, (gm().metrics.get(k) || {}).vals); vals[el.dataset.f] = el.value; quietly(() => upsert("gmetric", "key", k, { vals })); }
  }
  function gClick(act, b) {
    const c = GC();
    if (act === "g-view") { gView = b.dataset.v; store.set("cc-goal-view", gView); render(); window.scrollTo(0, 0); return true; }
    if (act === "g-import") { importConfig(($("#g-paste") || {}).value || ""); return true; }
    if (act === "g-starter") { if (!b.dataset.armed) { b.dataset.armed = "1"; b.classList.add("danger", "armed"); b.textContent = "Tap again: generic, not Year 31"; return true; } db.meta("goalsConfig", STARTER()); toast("Starter goals set up. Replace them anytime in Plan."); return true; }
    if (!c) return false;
    if (act === "g-habit") { const d = b.dataset.d, h = c.habits.find((x) => x.k === b.dataset.k); if (habitAuto(d, h) && !habitManual(d, h)) { toast(isReadHabit(h) ? "Checked from the pages you logged in Reading" : "Logged from today's workout"); return true; } editDay(d, (r) => { r.h[h.k] = !r.h[h.k]; }); return true; }
    if (act === "g-inc" || act === "g-dec") { editDay(gSelD(c), (r) => { r.c[b.dataset.k] = Math.max(0, (r.c[b.dataset.k] || 0) + (act === "g-inc" ? 1 : -1)); }); return true; }
    if (act === "g-day") { const n = +b.dataset.n; gSel = n === 0 ? null : gClamp(c, addDaysS(gSelD(c), n)); if (gSel === todayS()) gSel = null; render(); return true; }
    if (act === "g-open") { gSel = b.dataset.d === todayS() ? null : b.dataset.d; gView = "today"; store.set("cc-goal-view", gView); if (view !== "goals") location.hash = "#goals"; else render(); window.scrollTo(0, 0); return true; }
    if (act === "g-weekview") { const d = b.dataset.d > todayS() ? todayS() : b.dataset.d; gSel = d === todayS() ? null : gClamp(c, d); gView = "week"; store.set("cc-goal-view", gView); if (view !== "goals") location.hash = "#goals"; else render(); window.scrollTo(0, 0); return true; }
    if (act === "g-task") { const id = b.dataset.id; upsert("gtask", "tid", id, { done: !taskDone(id) }); return true; }
    if (act === "g-export") { const blob = new Blob([JSON.stringify(c, null, 1)], { type: "application/json" }), a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = (c.name || "goals").toLowerCase().replace(/\W+/g, "-") + "-setup.json"; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); return true; }
    if (act === "g-reset") { if (b.dataset.armed) { db.meta("goalsConfig", null); toast("Setup removed. Your logged days are kept."); } else { b.dataset.armed = "1"; b.textContent = "Tap again to replace"; } return true; }
    return false;
  }

  /* =========================================================
     READING (from the Field Book's books + Year 31 "Read 10 pages")
     Logging pages checks the reading habit for that day automatically.
     ========================================================= */
  let showAllRead = false;
  const books = () => db.all().filter((i) => i.kind === "book");
  const booksBy = (st) => books().filter((b) => (b.status || "reading") === st);
  const booksDone = (from) => booksBy("done").filter((b) => !from || (b.finishedAt && ymd(new Date(b.finishedAt)) >= from)).sort((a, b) => (a.finishedAt < b.finishedAt ? 1 : -1));
  const bPct = (b) => b.pages ? Math.min(100, Math.round(((b.page || 0) / b.pages) * 100)) : 0;
  const readHabit = () => { const c = GC(); return c && c.habits.find(isReadHabit); };
  function setPage(b, page) {
    page = Math.max(0, Math.round(Number(page) || 0)); if (b.pages) page = Math.min(page, b.pages);
    const delta = page - (b.page || 0), t = todayS(), log = Object.assign({}, b.log || {});
    if (delta > 0) log[t] = (log[t] || 0) + delta;
    else if (delta < 0 && log[t]) log[t] = Math.max(0, log[t] + delta); // fixing a typo today takes it back off
    db.update(b.id, { page, log, lastReadDay: delta > 0 ? t : b.lastReadDay || null });
    const h = readHabit(), today = pagesOn(t);
    if (delta > 0) toast(b.pages && page >= b.pages ? "Last page! Tap Finished when you're done." : h && today >= readGoal(h) ? `${today} pages today. ${h.t} ✓` : `+${delta} pages · ${today} today`);
  }
  function readStats(t) {
    const days = [...Array(14)].map((_, i) => addDaysS(t, i - 13)), vals = days.map(pagesOn);
    const mon = mondayOfS(t), wk = [0, 1, 2, 3, 4, 5, 6].map((n) => addDaysS(mon, n)).filter((d) => d <= t);
    let streak = 0, d = pagesOn(t) > 0 ? t : addDaysS(t, -1); while (pagesOn(d) > 0) { streak++; d = addDaysS(d, -1); }
    return { days, vals, wkPages: wk.reduce((n, x) => n + pagesOn(x), 0), wkDays: wk.filter((x) => pagesOn(x) > 0).length, streak };
  }
  function bookCard(b, big) {
    const t = todayS(), h = readHabit(), goal = h ? readGoal(h) : 10, done = b.pages && (b.page || 0) >= b.pages;
    return `<div class="rd-book${big ? " big" : ""}">
      <div class="rd-top"><div class="rd-t"><b>${esc(b.title)}</b>${b.author ? `<span>${esc(b.author)}</span>` : ""}</div><span class="rd-pct">${bPct(b)}%</span></div>
      <div class="bar"><i style="width:${Math.max(bPct(b), 1)}%"></i></div>
      <div class="rd-row"><label class="rd-page">Page <input class="field small" type="number" inputmode="numeric" min="0" ${b.pages ? `max="${b.pages}"` : ""} id="rp-${esc(b.id)}" data-rpage="${esc(b.id)}" value="${b.page || 0}"></label><span class="muted">of ${b.pages || "?"}</span>
        <span class="grow"></span><button type="button" class="dchip" data-act="rd-add" data-id="${esc(b.id)}" data-n="${goal}">+${goal}</button>
        <button type="button" class="dchip${done ? " hot" : ""}" data-act="rd-finish" data-id="${esc(b.id)}">Finished</button></div>
      <div class="rd-meta">${b.log && b.log[t] ? `${b.log[t]} pages today` : b.lastReadDay ? "Last read " + (b.lastReadDay === addDaysS(t, -1) ? "yesterday" : fmtShort(b.lastReadDay)) : "Not started"}${b.pages && b.page < b.pages ? ` · ${b.pages - (b.page || 0)} to go${goal ? ` · about ${Math.ceil((b.pages - (b.page || 0)) / goal)} days at ${goal}/day` : ""}` : ""}</div></div>`;
  }
  function doneRow(b) {
    const stars = [1, 2, 3, 4, 5].map((n) => `<button type="button" class="rd-star" data-act="rd-rate" data-id="${esc(b.id)}" data-n="${n}" aria-label="${n} star${n > 1 ? "s" : ""}" aria-pressed="${(b.rating || 0) >= n}">★</button>`).join("");
    return `<li class="rd-done"><div class="rd-top"><div class="rd-t"><b>${esc(b.title)}</b><span>${[b.author, b.pages ? b.pages + " pages" : "", b.finishedAt ? "finished " + fmtShort(ymd(new Date(b.finishedAt))) : ""].filter(Boolean).map(esc).join(" · ")}</span></div><span class="rd-stars" role="group" aria-label="Rating">${stars}</span></div>
      <label class="sr" for="rt-${esc(b.id)}">Takeaways from ${esc(b.title)}</label><textarea class="field" rows="3" id="rt-${esc(b.id)}" data-rtake="${esc(b.id)}" placeholder="Your takeaways: what will you do differently?">${esc(b.takeaways || "")}</textarea></li>`;
  }
  /* Past pages: type in pages for an earlier day (the old apps never kept a per-day count) */
  let pastDate = "";
  const bDay = (iso) => iso ? ymd(new Date(iso)) : "";
  function bookForDay(d) {
    const all = books().filter((b) => !b.deleted);
    return all.find((b) => bDay(b.startedAt || b.createdAt) <= d && (!b.finishedAt || bDay(b.finishedAt) >= d)) || all.find((b) => (b.status || "reading") === "reading") || all[0];
  }
  function pastPanel(t) {
    const all = books().filter((b) => !b.deleted);
    if (!all.length) return "";
    const d = pastDate && pastDate <= t ? pastDate : addDaysS(t, -1), bk = bookForDay(d);
    const rows = [];
    all.forEach((b) => Object.entries(b.log || {}).forEach(([day, n]) => { if (Number(n) > 0) rows.push({ day, n: Number(n), b }); }));
    rows.sort((a, b) => (a.day < b.day ? 1 : a.day > b.day ? -1 : 0));
    return panel("Log past pages", rows.length ? rows.length + " DAYS" : "", `
      <form class="rp-form" id="rp-form" autocomplete="off">
        <label class="rp-l">Day<input class="field" type="date" id="rp-date" max="${t}" value="${d}"></label>
        <label class="rp-l">Book<select class="field" id="rp-book">${all.map((b) => `<option value="${esc(b.id)}"${bk && b.id === bk.id ? " selected" : ""}>${esc(b.title)}</option>`).join("")}</select></label>
        <label class="rp-l">Pages<input class="field" type="number" inputmode="numeric" min="0" id="rp-n" placeholder="0" value="${bk && bk.log && bk.log[d] ? bk.log[d] : ""}"></label>
        <button class="btn primary" type="submit">Save</button>
      </form>
      <p class="hint">Pick a day, type how many pages you read, tap Save. Saving again for the same day and book replaces the number. 0 clears it.</p>
      ${rows.length ? `<ul class="rp-list">${rows.slice(0, 30).map((r) => `<li><span class="rp-d">${esc(fmtShort(r.day))}</span><span class="rp-b">${esc(r.b.title)}</span><b>${r.n} pg</b><button type="button" class="dchip" data-act="rp-del" data-id="${esc(r.b.id)}" data-d="${r.day}" aria-label="Clear ${esc(fmtShort(r.day))}">✕</button></li>`).join("")}</ul>` : `<div class="empty">No pages logged yet.</div>`}`);
  }
  function savePast() {
    const d = $("#rp-date").value, bk = db.get($("#rp-book").value), n = Math.max(0, Math.round(Number($("#rp-n").value) || 0));
    if (!d || !bk) { toast("Pick a day and a book."); return; }
    if (d > todayS()) { toast("That day hasn't happened yet."); return; }
    const log = Object.assign({}, bk.log || {}); if (n) log[d] = n; else delete log[d];
    const last = Object.keys(log).sort().pop() || null;
    pastDate = d; db.update(bk.id, { log, lastReadDay: last && (!bk.lastReadDay || last > bk.lastReadDay) ? last : bk.lastReadDay || last });
    toast(n ? `Saved ${n} pages on ${fmtShort(d)}` : `Cleared ${fmtShort(d)}`);
  }
  function gReading(c) {
    const t = todayS(), st = readStats(t), cur = booksBy("reading"), q = booksBy("queue"), dn = booksDone(), yr = booksDone(c.start), h = c.habits.find(isReadHabit), goal = h ? readGoal(h) : 10;
    const max = Math.max(goal, ...st.vals), chart = `<div class="rd-chart" role="img" aria-label="Pages per day, last 14 days">${st.days.map((d, i) => `<div class="rd-col${d === t ? " now" : ""}" title="${esc(fmtShort(d))}: ${st.vals[i]} pages"><i style="height:${(st.vals[i] / max) * 100}%" class="${st.vals[i] >= goal ? "ok" : ""}"></i><span>${"SMTWTFS"[parseYmd(d).getDay()]}</span></div>`).join("")}<div class="rd-goal" style="bottom:calc(${(goal / max) * 100}% * .82 + 18px)"></div></div>`;
    return gHead(c, "Reading") + `<section class="kpis span-all w-kpis">
        ${kp4("Today", pagesOn(t), " pg", h ? (pagesOn(t) >= goal ? "habit done ✓" : `${Math.max(0, goal - pagesOn(t))} to go`) : "pages", pagesOn(t) >= goal ? "var(--good)" : "var(--c3)")}
        ${kp4("This week", st.wkPages, " pg", st.wkDays + " days read", "var(--c1)")}
        ${kp4("Streak", st.streak, "d", "days in a row", "var(--c2)")}
        ${kp4("Books", yr.length, "", "finished since " + esc(fmtShort(c.start)), "var(--c5)")}
      </section>
      <div class="tr-layout span-all"><div class="stack">
        ${panel("Reading now", cur.length ? cur.length + "" : "", (cur.length ? cur.map((b) => bookCard(b, true)).join("") : `<div class="empty">Nothing on the go. ${q.length ? "Start one from Up next." : "Add a book below."}</div>`) + `<p class="hint">Type the page you're on, or tap +${goal}. ${h ? `Reading ${goal} pages in a day checks off <b>${esc(h.t)}</b> for you.` : ""}</p>`)}
        ${panel("Up next", q.length + "", `${q.length ? `<ul class="rd-q">${q.map((b) => `<li><span class="rd-t"><b>${esc(b.title)}</b>${b.author ? `<span>${esc(b.author)}${b.pages ? " · " + b.pages + " pages" : ""}</span>` : ""}</span><button type="button" class="dchip" data-act="rd-start" data-id="${esc(b.id)}">Start</button><button type="button" class="dchip" data-act="rd-del" data-id="${esc(b.id)}" aria-label="Remove ${esc(b.title)}">✕</button></li>`).join("")}</ul>` : ""}
          <form class="rd-form" id="rd-form" autocomplete="off"><label class="sr" for="rd-title">Book title</label><input id="rd-title" class="field" placeholder="Book title">
          <label class="sr" for="rd-author">Author</label><input id="rd-author" class="field" placeholder="Author">
          <label class="sr" for="rd-pages">Pages</label><input id="rd-pages" class="field" type="number" inputmode="numeric" min="1" placeholder="Pages">
          <div class="rd-fa"><button class="btn" type="submit" data-to="queue">Add to Up next</button><button class="btn primary" type="submit" data-to="reading">Start reading</button></div></form>`)}
      </div><div class="stack">
        ${panel("Pages per day", "LAST 14 DAYS", chart + `<p class="goal-note">The line is your ${goal}-page goal.</p>`)}
        ${pastPanel(t)}
        ${panel("Finished", dn.length + "", dn.length ? `<ul class="rd-list">${dn.slice(0, showAllRead ? 99 : 5).map(doneRow).join("")}</ul>${dn.length > 5 ? `<button type="button" class="linkbtn" data-act="rd-more">${showAllRead ? "Show fewer" : "Show all " + dn.length}</button>` : ""}` : `<div class="empty">Finished books land here with your rating and takeaways.</div>`)}
      </div></div>`;
  }
  function readingHomePanel(t) {
    const c = GC(), cur = booksBy("reading"), h = readHabit(), goal = h ? readGoal(h) : 10;
    if (!cur.length && !books().length) return "";
    const st = readStats(t), yr = booksDone(c ? c.start : null).length;
    return panel("Reading", `${pagesOn(t)} PG TODAY${h ? (pagesOn(t) >= goal ? " · ✓" : "") : ""}`, (cur.length ? bookCard(cur[0], false) : `<p class="tr-p">No book on the go.</p>`) +
      `<div class="chart-sum"><span>Week <b>${st.wkPages} pg</b></span><span>Streak <b>${st.streak}d</b></span><span>Books <b>${yr}</b></span></div><button type="button" class="btn block" data-act="rd-open">Open reading</button>`);
  }
  function readClick(act, b) {
    const bk = b.dataset.id ? db.get(b.dataset.id) : null;
    if (act === "rd-add" && bk) setPage(bk, (bk.page || 0) + Number(b.dataset.n || 10));
    else if (act === "rd-finish" && bk) { const n = new Date().toISOString(); db.update(bk.id, { status: "done", finishedAt: n, page: bk.pages || bk.page }); toast(`Finished ${bk.title}! Rate it and add takeaways under Finished.`); }
    else if (act === "rd-start" && bk) { const others = booksBy("reading").length; db.update(bk.id, { status: "reading", startedAt: bk.startedAt || new Date().toISOString() }); toast(others ? "Started. You have " + (others + 1) + " books on the go." : "Started " + bk.title); }
    else if (act === "rd-del" && bk) { db.remove(bk.id); toast("Removed", "Undo", () => db.restore(bk.id)); }
    else if (act === "rd-rate" && bk) db.update(bk.id, { rating: Number(b.dataset.n) === bk.rating ? 0 : Number(b.dataset.n) });
    else if (act === "rp-del" && bk) { const log = Object.assign({}, bk.log || {}), n = log[b.dataset.d]; delete log[b.dataset.d]; db.update(bk.id, { log }); toast("Cleared " + fmtShort(b.dataset.d), "Undo", () => { const k = db.get(bk.id), l2 = Object.assign({}, k.log || {}); l2[b.dataset.d] = n; db.update(bk.id, { log: l2 }); }); }
    else if (act === "rd-more") { showAllRead = !showAllRead; render(); }
    else if (act === "rd-open") { gView = "read"; store.set("cc-goal-view", gView); if (view !== "goals") location.hash = "#goals"; else render(); window.scrollTo(0, 0); }
    else return false;
    return true;
  }

  /* ---------- other sections: placeholders until their build step ---------- */
  const SOON = {
    meetings: { step: "2.3", title: "Meetings", desc: "Meeting notes that turn action items into to-dos.", items: ["Date, attendees and agenda", "Notes with AI: lines that become to-dos", "Upcoming meetings on Home"] },
    training: { step: "2.4", title: "Training", desc: "Workout plan and logging, built for the iPad.", items: ["Training mode with big buttons", "Set-by-set logging", "Last-time numbers", "Progress charts"] },
    goals: { step: "2.5", title: "Year 31 goals", desc: "Your Year 31 goals, habits and health numbers.", items: ["Goal progress rings with pace line", "Habit streaks", "Health numbers you log"] },
  };
  function renderSoon(key) {
    const s = SOON[key];
    return `<section class="panel offline-mod"><div class="code">MODULE OFFLINE · BUILD STEP ${s.step}</div>
      <h2>${esc(s.title)}</h2><p>${esc(s.desc)}</p><ul>${s.items.map((i) => `<li>${esc(i)}</li>`).join("")}</ul></section>`;
  }

  /* =========================================================
     PROJECTS + PEOPLE (from the Field Book) — views inside To-dos
     ========================================================= */
  let todoMode = ["list", "projects", "people", "notes"].includes(store.get("cc-todo-mode")) ? store.get("cc-todo-mode") : "list";
  let projOpen = null, showHold = false, showPDone = false, showProjDone = false;
  const nk = (x) => String(x || "").trim().toLowerCase();
  const projRecs = () => db.all().filter((i) => i.kind === "project");
  const projRec = (name) => projRecs().find((r) => nk(r.name) === nk(name)) || null;
  const meetingsAll = () => db.all().filter((i) => i.kind === "meeting");
  function allProjects() {
    const m = new Map();
    projRecs().forEach((r) => m.set(nk(r.name), { name: r.name, rec: r }));
    todos().concat(meetingsAll()).forEach((i) => { const n = (i.project || "").trim(); if (n && !m.has(nk(n))) m.set(nk(n), { name: n, rec: null }); });
    return [...m.values()].map((p) => Object.assign(p, { status: (p.rec && p.rec.status) || "active", goal: (p.rec && p.rec.goal) || "", area: (p.rec && p.rec.area) || "work" }))
      .filter((p) => scope === "all" || p.area === scope).sort((a, b) => a.name.localeCompare(b.name));
  }
  function projStats(name) {
    const k = nk(name), its = todos().filter((i) => nk(i.project) === k), open = its.filter(isOpen);
    const mine = open.filter((i) => !i.waitingOn).sort((a, b) => (b.priority === "high") - (a.priority === "high") || sortTodos(a, b));
    return { mine, waiting: open.filter((i) => i.waitingOn).sort(sortTodos), next: mine[0] || null, overdue: open.filter(isOverdue).length,
      done: its.filter((i) => !isOpen(i)).sort((a, b) => ((a.doneAt || "") < (b.doneAt || "") ? 1 : -1)),
      meets: meetingsAll().filter((m) => nk(m.project) === k).sort((a, b) => (a.date < b.date ? 1 : -1)) };
  }
  const stalledProjects = () => allProjects().filter((p) => p.status === "active" && !projStats(p.name).next);
  function saveProj(name, patch) {
    const r = projRec(name);
    if (r) db.update(r.id, patch); else db.add(Object.assign({ kind: "project", name, goal: "", status: "active", area: scope !== "all" ? scope : lastArea }, patch));
  }
  function renameProj(oldName, newName) {
    newName = newName.trim().replace(/\s+/g, " ");
    if (!newName || newName === oldName || !allProjects().some((p) => p.name === oldName)) return;
    if (nk(newName) !== nk(oldName) && allProjects().some((p) => nk(p.name) === nk(newName))) { toast("There's already a project with that name."); render(); return; }
    const r = projRec(oldName), its = todos().concat(meetingsAll()).filter((i) => nk(i.project) === nk(oldName));
    projOpen = newName;
    quietly(() => { its.forEach((i) => db.update(i.id, { project: newName })); if (r) db.update(r.id, { name: newName }); else saveProj(newName, {}); });
    render(); toast("Renamed");
  }
  const STATUS = { active: "Active", hold: "On hold", done: "Done" };
  function modeBar() {
    const b = (k, l, n) => `<button type="button" data-act="td-mode" data-m="${k}" aria-pressed="${todoMode === k}">${l}${n ? ` <span class="n">${n}</span>` : ""}</button>`;
    const st = stalledProjects().length;
    return `<div class="seg td-mode" role="group" aria-label="To-dos view">${b("list", "List")}${b("projects", "Projects", st ? st + "!" : "")}${b("people", "People")}${b("notes", "Notes")}</div>`;
  }
  function pcard(p) {
    const s = projStats(p.name);
    return `<button type="button" class="pcard" data-act="proj-open" data-name="${esc(p.name)}">
      <span class="pc-tags"><span class="pstat ${p.status}">${STATUS[p.status]}</span>${scope === "all" && p.area === "personal" ? '<span class="chip personal">Personal</span>' : ""}</span>
      <span class="pc-name">${esc(p.name)}</span>${p.goal ? `<span class="pc-goal">${esc(p.goal)}</span>` : ""}
      <span class="pc-nums"><span>${s.mine.length} open</span><span>${s.waiting.length} waiting</span><span>${s.meets.length} meetings</span>${s.overdue ? `<span class="bad">${s.overdue} overdue</span>` : ""}</span>
      ${p.status === "active" ? `<span class="pc-next"><b>Next step</b>${s.next ? esc(s.next.title) : '<span class="bad">None set. Add one.</span>'}</span>` : ""}</button>`;
  }
  function renderProjectsView() {
    if (projOpen) { const p = allProjects().find((x) => nk(x.name) === nk(projOpen)) || (projRec(projOpen) ? { name: projOpen, rec: projRec(projOpen), status: "active", goal: "", area: "work" } : null); if (p) return renderProjectDetail(p); projOpen = null; }
    const all = allProjects(), act = all.filter((p) => p.status === "active"), hold = all.filter((p) => p.status === "hold"), dn = all.filter((p) => p.status === "done");
    act.sort((a, b) => (!projStats(a.name).next ? 0 : 1) - (!projStats(b.name).next ? 0 : 1) || a.name.localeCompare(b.name));
    const grp = (label, list, open, act2) => list.length ? `<div class="tgroup"><h3 class="tg-label">${label} <span class="n">${list.length}</span> <button type="button" class="linkbtn" data-act="${act2}">${open ? "Hide" : "Show"}</button></h3>${open ? `<div class="pcards">${list.map(pcard).join("")}</div>` : ""}</div>` : "";
    return `<section class="panel todo-panel">
      <div class="p-head"><h2 class="p-title">Projects</h2>${scopeSeg()}</div>${modeBar()}
      <form class="quick-add proj-add" id="np-form" autocomplete="off">
        <label class="sr" for="np-name">New project name</label><input id="np-name" class="field" placeholder="New project name">
        <label class="sr" for="np-goal">Goal</label><input id="np-goal" class="field" placeholder="Goal in one line (optional)">
        <button class="btn primary" type="submit">Add</button></form>
      <p class="tr-p">Every active project should always have a next step, an open to-do of yours. Projects without one are flagged.</p>
      ${act.length ? (() => { const work = act.filter((p) => p.area !== "personal"), pers = act.filter((p) => p.area === "personal"), both = work.length && pers.length;
        return (work.length ? `${both ? `<div class="area-line">Work <span>${work.length}</span></div>` : ""}<div class="pcards">${work.map(pcard).join("")}</div>` : "") +
          (pers.length ? `${both || scope === "all" ? `<div class="area-line">Personal <span>${pers.length}</span></div>` : ""}<div class="pcards">${pers.map(pcard).join("")}</div>` : ""); })() : `<div class="empty">No active projects. Add one above, or type a project name on any to-do.</div>`}
      ${grp("On hold", hold, showHold, "proj-showhold")}${grp("Done", dn, showProjDone, "proj-showdone")}
    </section>`;
  }
  function renderProjectDetail(p) {
    const s = projStats(p.name), list = (arr, empty) => arr.length ? `<ul class="todo-list">${arr.map((i) => todoRow(i)).join("")}</ul>` : `<div class="empty">${empty}</div>`;
    return `<div class="grid">
      <section class="panel span-all tr-head"><button type="button" class="linkbtn" data-act="proj-back">‹ All projects</button>
        <div class="p-head"><div style="flex:1;min-width:0"><div class="tr-wk">Project${scope === "all" && p.area === "personal" ? " · Personal" : ""}</div>
          <label class="sr" for="pe-name">Project name</label><input id="pe-name" class="field pe-name" value="${esc(p.name)}" data-old="${esc(p.name)}">
          <label class="sr" for="pe-goal">Goal</label><input id="pe-goal" class="field pe-goal" placeholder="Goal in one line" value="${esc(p.goal)}" data-name="${esc(p.name)}"></div>
          <div class="tr-tools"><div class="seg" role="group" aria-label="Status">${Object.keys(STATUS).map((k) => `<button type="button" data-act="proj-status" data-s="${k}" data-name="${esc(p.name)}" aria-pressed="${p.status === k}">${STATUS[k]}</button>`).join("")}</div>
          <div class="seg" role="group" aria-label="Work or personal">${["work", "personal"].map((k) => `<button type="button" data-act="proj-area" data-a="${k}" data-name="${esc(p.name)}" aria-pressed="${p.area === k}">${AREAS[k]}</button>`).join("")}</div></div></div>
        <form class="quick-add" id="pq-form" data-name="${esc(p.name)}" autocomplete="off"><label class="sr" for="pq-text">New to-do in this project</label><input id="pq-text" class="field" placeholder="Add a to-do to ${esc(p.name)}"><button class="btn primary" type="submit">Add</button></form>
      </section>
      <div class="tr-layout span-all"><div class="stack">
        ${panel("Next step", s.next ? "" : p.status === "active" ? "NONE SET" : "", s.next ? `<ul class="todo-list">${todoRow(s.next)}</ul>` : `<div class="empty">No next step. Add a to-do above so this project keeps moving${p.status === "active" ? ", or put it on hold" : ""}.</div>`, s.next || p.status !== "active" ? "" : "w-alert")}
        ${s.mine.length > 1 ? panel("Other open to-dos", s.mine.length - 1 + "", list(s.mine.slice(1), "")) : ""}
        ${panel("Waiting on others", s.waiting.length + "", list(s.waiting, "Nothing handed off on this project."))}
        ${s.done.length ? panel("Done", s.done.length + "", `<button type="button" class="linkbtn" data-act="proj-showpdone">${showPDone ? "Hide" : "Show"}</button>${showPDone ? list(s.done.slice(0, 40), "") : ""}`) : ""}
      </div><div class="stack">
        ${panel("Meetings", s.meets.length + "", s.meets.length ? `<ul class="w-meets">${s.meets.slice(0, 12).map((m) => `<li><span class="t">${esc(fmtShort(m.date))}</span><button class="linkish" data-act="medit" data-id="${esc(m.id)}">${esc(m.title)}</button></li>`).join("")}</ul>` : `<div class="empty">No meetings on this project. Set its Project when you add a meeting.</div>`)}
        ${(() => { const ns = notesAll().filter((x) => nk(x.project) === nk(p.name)).sort((a, b) => ((a.updatedAt || "") < (b.updatedAt || "") ? 1 : -1));
          return panel("Notes", ns.length + "", (ns.length ? `<ul class="w-meets">${ns.slice(0, 12).map((x) => `<li><span class="t">${esc(fmtShort(noteDate(x)))}</span><button class="linkish" data-act="note-open" data-id="${esc(x.id)}">${esc(x.title || "Untitled")}</button></li>`).join("")}</ul>` : `<div class="empty">No notes on this project.</div>`) + `<button type="button" class="btn block" data-act="note-new" style="margin-top:10px">New note</button>`); })()}
        ${!s.mine.length && !s.waiting.length && !s.done.length && !s.meets.length && p.rec ? `<button type="button" class="btn danger block" data-act="proj-del" data-name="${esc(p.name)}">Delete empty project</button>` : ""}
      </div></div></div>`;
  }

  /* People: a running agenda per person, built from "Discuss with", "Waiting on" and meeting attendees */
  function peopleMap() {
    const m = new Map(), get = (n) => { const k = nk(n); if (!m.has(k)) m.set(k, { name: String(n).trim(), raise: [], waiting: [], next: null, last: null }); return m.get(k); };
    todos().forEach((i) => { if (!isOpen(i)) return; if ((i.discussWith || "").trim()) get(i.discussWith).raise.push(i); if ((i.waitingOn || "").trim()) get(i.waitingOn).waiting.push(i); });
    const d = now();
    meetingsAll().forEach((mt) => whoList(mt).forEach((n) => { const p = get(n);
      if (mEnd(mt) > d) { if (!p.next || mStart(mt) < mStart(p.next)) p.next = mt; } else if (!p.last || mStart(mt) > mStart(p.last)) p.last = mt; }));
    return [...m.values()];
  }
  const raiseFor = (names) => { const ks = names.map(nk); return todos().filter((i) => isOpen(i) && ks.includes(nk(i.discussWith))); };
  function personCard(p) {
    const rows = (arr, discuss) => `<ul class="todo-list">${arr.sort(sortTodos).map((i) => todoRow(i, { noStar: true, after: discuss ? `<div class="w-chips"><button type="button" class="dchip" data-act="ppl-discussed" data-id="${esc(i.id)}">Discussed</button></div>` : "" })).join("")}</ul>`;
    return `<section class="panel person"><div class="p-head"><h2 class="p-title">${esc(p.name)}</h2><button type="button" class="btn small-btn" data-act="ppl-copy" data-name="${esc(p.name)}">Copy agenda</button></div>
      ${p.next ? `<p class="pp-meet">Next: <button class="linkish" data-act="medit" data-id="${esc(p.next.id)}">${esc(p.next.title)}</button> · ${esc(dayLabel(p.next.date))}${p.next.time ? " " + esc(fmtTime(mStart(p.next))) : ""}</p>` : p.last ? `<p class="pp-meet muted">Last met ${esc(fmtShort(p.last.date))} · ${esc(p.last.title)}</p>` : ""}
      <h3 class="tg-label">To raise <span class="n">${p.raise.length}</span></h3>${p.raise.length ? rows(p.raise, true) : '<p class="muted small">Nothing to raise.</p>'}
      <h3 class="tg-label">Waiting on them <span class="n">${p.waiting.length}</span></h3>${p.waiting.length ? rows(p.waiting, false) : '<p class="muted small">Nothing outstanding.</p>'}</section>`;
  }
  function renderPeopleView() {
    const soon = addDaysS(todayS(), 14), ppl = peopleMap();
    const active = ppl.filter((p) => p.raise.length || p.waiting.length || (p.next && p.next.date <= soon))
      .sort((a, b) => (b.raise.length + b.waiting.length) - (a.raise.length + a.waiting.length) || a.name.localeCompare(b.name));
    const others = ppl.filter((p) => !active.includes(p)).sort((a, b) => a.name.localeCompare(b.name));
    return `<section class="panel todo-panel">
      <div class="p-head"><h2 class="p-title">People</h2>${scopeSeg()}</div>${modeBar()}
      <p class="tr-p">A running agenda for each person. When you open a to-do, put a name under <b>Discuss with</b> or <b>Waiting on</b>. Check here before a 1:1, and tap <b>Discussed</b> once you've covered it.</p>
    </section>
    <div class="ppl-grid">${active.length ? active.map(personCard).join("") : `<div class="empty">No one yet. Open a to-do and add a name under Discuss with or Waiting on.</div>`}</div>
    ${others.length ? `<p class="muted small ppl-others">Also in your meetings: ${others.map((p) => esc(p.name)).join(", ")}</p>` : ""}`;
  }
  function agendaText(name) {
    const p = peopleMap().find((x) => nk(x.name) === nk(name)); if (!p) return "";
    const L = [`1:1 with ${p.name}`, ""];
    if (p.raise.length) { L.push("To raise:"); p.raise.forEach((i) => L.push("- " + i.title + (i.notes ? " (" + i.notes.split("\n")[0] + ")" : ""))); L.push(""); }
    if (p.waiting.length) { L.push("Waiting on " + p.name + ":"); p.waiting.forEach((i) => L.push("- " + i.title + (i.due ? " (follow up " + fmtShort(i.due) + ")" : ""))); }
    return L.join("\n").trim();
  }
  /* ---------- NOTES (from the Field Book): longer writing, optionally tied to a project ---------- */
  let noteOpen = null, noteQ = "", noteProj = "";
  const notesAll = () => db.all().filter((i) => i.kind === "note");
  const noteDate = (n) => (n.updatedAt || n.createdAt || "").slice(0, 10);
  function noteCard(n) {
    const body = String(n.body || "").replace(/\s+/g, " ").trim();
    return `<button type="button" class="panel ncard" data-act="note-open" data-id="${esc(n.id)}"><b>${esc(n.title || "Untitled")}</b><span class="nb">${esc(body.slice(0, 220))}${body.length > 220 ? "…" : ""}</span>
      <span class="nm">${n.project ? `<span class="pill">${esc(n.project)}</span>` : ""}${scope === "all" && n.area === "personal" ? '<span class="pill">Personal</span>' : ""}<span>${esc(fmtShort(noteDate(n)))}</span></span></button>`;
  }
  function renderNotesView() {
    const n = noteOpen && db.get(noteOpen);
    if (n && !n.deleted) return renderNoteEdit(n);
    noteOpen = null;
    const q = nk(noteQ), list = notesAll().filter(inScope).filter((x) => !noteProj || nk(x.project) === nk(noteProj))
      .filter((x) => !q || nk(x.title + " " + x.body + " " + (x.project || "")).includes(q)).sort((a, b) => ((a.updatedAt || "") < (b.updatedAt || "") ? 1 : -1));
    const projs = [...new Set(notesAll().filter(inScope).map((x) => x.project).filter(Boolean))].sort();
    return `<div class="grid"><section class="panel span-all tr-head"><div class="p-head"><div><div class="tr-wk">To-dos</div><h2 class="tr-title">Notes</h2></div>${modeBar()}</div>
      <div class="n-tools"><label class="sr" for="note-q">Search notes</label><input id="note-q" class="field" type="search" placeholder="Search notes" value="${esc(noteQ)}">
        ${projs.length ? `<label class="sr" for="note-proj">Project</label><select id="note-proj" class="field"><option value="">All projects</option>${projs.map((p) => `<option${p === noteProj ? " selected" : ""}>${esc(p)}</option>`).join("")}</select>` : ""}
        <button type="button" class="btn primary" data-act="note-new">New note</button></div></section>
      <div class="ncards span-all">${list.map(noteCard).join("") || `<div class="empty">${notesAll().length ? "No notes match." : "No notes yet. Use notes for anything longer than a to-do: plans, research, a brain dump."}</div>`}</div></div>`;
  }
  function renderNoteEdit(n) {
    return `<div class="grid"><section class="panel span-all n-edit"><div class="n-top"><button type="button" class="linkbtn" data-act="note-back">‹ All notes</button><span class="muted small">Saves as you type · ${esc(fmtShort(noteDate(n)))}</span></div>
      <label class="sr" for="ne-title">Title</label><input id="ne-title" class="field ne-title" data-nf="title" placeholder="Title" value="${esc(n.title || "")}">
      <div class="n-meta"><label class="flabel col" for="ne-project">Project<input id="ne-project" class="field" data-nf="project" list="dl-nproj" placeholder="None" value="${esc(n.project || "")}"></label>
        <div class="seg" role="group" aria-label="Work or personal">${["work", "personal"].map((k) => `<button type="button" data-act="note-area" data-a="${k}" aria-pressed="${(n.area || "work") === k}">${AREAS[k]}</button>`).join("")}</div></div>
      <datalist id="dl-nproj">${allProjects().map((p) => `<option value="${esc(p.name)}">`).join("")}</datalist>
      <label class="sr" for="ne-body">Note</label><textarea id="ne-body" class="field ne-body" data-nf="body" placeholder="Write here…">${esc(n.body || "")}</textarea>
      <div id="nt-wrap">${noteTodoPanel(n)}</div>
      <div class="sheet-actions"><button type="button" class="btn danger" data-act="note-del" data-id="${esc(n.id)}">Delete note</button><span class="grow"></span>${n.project ? `<button type="button" class="btn" data-act="proj-open" data-name="${esc(n.project)}">Open ${esc(n.project)}</button>` : ""}<button type="button" class="btn primary" data-act="note-back">Done</button></div></section></div>`;
  }
  /* Note → to-dos: tick lines of the note (or CORE's suggestions) and they become to-dos linked to the note */
  let noteTd = null; // { id, open, ai: { loading|err|items }, pick: {key: bool} }
  const ntKey = (x) => String(x).toLowerCase().replace(/\s+/g, " ").trim();
  function noteLines(body) {
    const out = [], seen = new Set();
    String(body || "").split(/\r?\n/).forEach((line) => {
      const m = line.match(AI_RE); let text, who = "", flag = false;
      if (m) { text = m[3]; who = (m[1] || m[2] || "").trim(); flag = true; }
      else {
        flag = /^\s*(?:[-*•]\s*)?(\[\s?\]|todo\b|to do\b)/i.test(line);
        text = line.replace(/^\s*(?:[-*•]|\d+[.)])?\s*(?:\[\s?\]\s*)?(?:(?:todo|to do)\s*[:\-]\s*)?/i, "").trim();
      }
      if (!text || text.length < 3 || text.length > 200 || /:$/.test(text)) return;
      const key = ntKey(text); if (seen.has(key)) return; seen.add(key);
      out.push({ key, text, who, flag });
    });
    return out;
  }
  function noteTodoPanel(n) {
    if (!noteTd || noteTd.id !== n.id || !noteTd.open) return `<div class="nt-bar"><button type="button" class="btn" data-act="nt-open">${CHECK}Make to-dos from this note</button></div>`;
    const made = n.actions || {}, a = noteTd.ai || {};
    const items = (a.items || []).map((x) => ({ key: ntKey(x.title), text: x.title, who: x.who || "", ai: true })).concat(noteLines(n.body).map((x) => Object.assign(x, { ai: false })));
    const seen = new Set(), list = items.filter((x) => (seen.has(x.key) ? false : (seen.add(x.key), true)));
    noteTd.items = list; noteTd.seen = noteTd.seen || {};
    list.forEach((x) => { if (!noteTd.seen[x.key]) { noteTd.seen[x.key] = 1; if (x.flag) noteTd.pick[x.key] = true; } });
    const row = (x) => { const td = made[x.key] && db.get(made[x.key]), done = !!td;
      return `<li><label class="ai-pick${done ? " nt-made" : ""}"><input type="checkbox" data-ntpick="${esc(x.key)}"${done ? " checked disabled" : noteTd.pick[x.key] ? " checked" : ""}><span><b>${esc(x.text)}</b><span class="muted small">${[x.who ? "Waiting on " + esc(x.who) : "", x.ai ? "Suggested by CORE" : "", done ? (isOpen(td) ? "Already in to-dos" : "Done") : ""].filter(Boolean).join(" · ")}</span></span></label></li>`; };
    const n2 = list.filter((x) => noteTd.pick[x.key] && !(made[x.key] && db.get(made[x.key]))).length;
    return `<div class="nt-panel"><div class="nt-head"><b>Make to-dos</b><button type="button" class="linkbtn" data-act="nt-close">Close</button></div>
      <p class="muted small">Tick the lines that should be to-dos. Lines starting with <b>AI:</b>, <b>TODO</b> or <b>[ ]</b> are ticked for you.</p>
      ${list.length ? `<ul class="ai-list">${list.map(row).join("")}</ul>` : `<div class="empty">Write some lines in the note first.</div>`}
      ${a.loading ? aiThinking() : a.err ? `<p class="sy-msg bad" role="alert">${esc(a.err)}</p>` : ""}
      <div class="nt-actions"><button type="button" class="btn ai-btn" data-act="nt-ai"${a.loading ? " disabled" : ""}>${SPARK}Find to-dos with CORE</button><span class="grow"></span>
        <button type="button" class="btn primary" data-act="nt-make"${n2 ? "" : " disabled"}>${n2 ? `Add ${n2} to-do${n2 === 1 ? "" : "s"}` : "Add to-dos"}</button></div>
      <p class="muted small">They go on today's list${n.project ? ` in <b>${esc(n.project)}</b>` : ""}. Ones for someone else go under Waiting.</p></div>`;
  }
  function noteTdClick(act) {
    const n = noteOpen && db.get(noteOpen); if (!n) return false;
    if (act === "nt-open") { noteTd = { id: n.id, open: true, ai: null, pick: {} }; noteLines(n.body).forEach((x) => { if (x.flag) noteTd.pick[x.key] = true; }); render(); }
    else if (act === "nt-close") { noteTd = null; render(); }
    else if (act === "nt-ai") {
      if (!String(n.body || "").trim()) { toast("Write the note first."); return true; }
      const st = noteTd; st.ai = { loading: true }; render();
      aiCall("notes", aiData("notes", { meeting: { title: n.title || "Note", date: todayS(), who: "", project: n.project || "", agenda: "", notes: n.body } })).then((r) => {
        const items = ((r.result || {}).todos || []).filter((x) => x && x.title);
        st.ai = { items }; items.forEach((x) => { st.pick[ntKey(x.title)] = true; });
        if (!items.length) toast("CORE didn't find any to-dos in this note.");
      }).catch((e) => { st.ai = { err: e.message }; }).finally(() => { if (noteTd === st) render(); });
    }
    else if (act === "nt-make") {
      const made = Object.assign({}, n.actions || {}), t = todayS(); let k = 0;
      (noteTd.items || []).forEach((x) => {
        if (!noteTd.pick[x.key] || (made[x.key] && db.get(made[x.key]))) return;
        const td = db.add({ kind: "todo", title: x.text.charAt(0).toUpperCase() + x.text.slice(1), status: "open", priority: "normal", area: n.area || "work", project: n.project || "",
          waitingOn: x.who || "", planDay: x.who ? null : t, due: null, top3: null, noteId: n.id, notes: `From note: ${n.title || "Untitled"}` });
        made[x.key] = td.id; k++;
      });
      db.update(n.id, { actions: made }); render();
      toast(`${k} to-do${k === 1 ? "" : "s"} added`, "View", () => { todoMode = "list"; store.set("cc-todo-mode", todoMode); todoFilter = "today"; noteOpen = null; render(); window.scrollTo(0, 0); });
    }
    else return false;
    return true;
  }
  function noteInput(el) {
    if (el.id === "note-q") { noteQ = el.value; const pos = el.selectionStart; render(); const q = $("#note-q"); if (q) { q.focus(); try { q.setSelectionRange(pos, pos); } catch (e) {} } return; }
    const n = noteOpen && db.get(noteOpen); if (!n) return;
    quietly(() => db.update(n.id, { [el.dataset.nf]: el.dataset.nf === "project" ? el.value.trim() : el.value }));
    if (el.dataset.nf === "body" && noteTd && noteTd.open) { const w = $("#nt-wrap"); if (w) w.innerHTML = noteTodoPanel(db.get(n.id)); }
  }
  function noteClick(act, b) {
    if (act === "note-open") { noteOpen = b.dataset.id; todoMode = "notes"; store.set("cc-todo-mode", todoMode); if (location.hash !== "#todos") location.hash = "#todos"; render(); window.scrollTo(0, 0); }
    else if (act === "note-new") { const n = db.add({ kind: "note", title: "", body: "", project: noteProj || (projOpen || ""), area: scope !== "all" ? scope : lastArea }); noteOpen = n.id; todoMode = "notes"; store.set("cc-todo-mode", todoMode); if (location.hash !== "#todos") location.hash = "#todos"; render(); const t = $("#ne-title"); if (t) t.focus(); }
    else if (act === "note-back") { const n = noteOpen && db.get(noteOpen); if (n && !String(n.title || "").trim() && !String(n.body || "").trim()) db.remove(n.id); noteOpen = null; render(); window.scrollTo(0, 0); }
    else if (act === "note-area") { const n = db.get(noteOpen); if (n) db.update(n.id, { area: b.dataset.a }); }
    else if (act === "note-del") { if (!b.dataset.armed) { b.dataset.armed = "1"; b.textContent = "Tap again to delete"; return true; } const n = db.get(b.dataset.id); if (n) { const copy = Object.assign({}, n); db.remove(n.id); noteOpen = null; toast("Note deleted", "Undo", () => db.restore ? db.restore(copy.id) : db.add(copy)); } }
    else return false;
    return true;
  }
  function ppClick(act, b) {
    if (act === "td-mode") { todoMode = b.dataset.m; projOpen = null; store.set("cc-todo-mode", todoMode); if (location.hash !== "#todos") location.hash = "#todos"; render(); window.scrollTo(0, 0); }
    else if (act === "proj-open") { projOpen = b.dataset.name; todoMode = "projects"; store.set("cc-todo-mode", todoMode); if (location.hash !== "#todos") location.hash = "#todos"; render(); window.scrollTo(0, 0); }
    else if (act === "proj-back") { projOpen = null; render(); }
    else if (act === "proj-status") { saveProj(b.dataset.name, { status: b.dataset.s }); toast(b.dataset.name + ": " + STATUS[b.dataset.s]); }
    else if (act === "proj-area") saveProj(b.dataset.name, { area: b.dataset.a });
    else if (act === "proj-showhold") { showHold = !showHold; render(); }
    else if (act === "proj-showdone") { showProjDone = !showProjDone; render(); }
    else if (act === "proj-showpdone") { showPDone = !showPDone; render(); }
    else if (act === "proj-del") { const r = projRec(b.dataset.name); if (r) db.remove(r.id); projOpen = null; toast("Project deleted"); }
    else if (act === "ppl-discussed") { const i = db.get(b.dataset.id); if (!i) return true; const who = i.discussWith, before = { discussWith: i.discussWith, notes: i.notes || "" };
      db.update(i.id, { discussWith: "", notes: ((i.notes || "").trim() + `\nDiscussed with ${who} on ${fmtShort(todayS())}.`).trim() });
      toast(`Discussed with ${who}`, "Undo", () => db.update(i.id, before)); }
    else if (act === "ppl-copy") copyText(agendaText(b.dataset.name)).then((ok) => toast(ok ? "Agenda copied" : "Couldn't copy on this device."));
    else return false;
    return true;
  }

  /* =========================================================
     WEEK: plan the week + weekly review (from the Field Book)
     ========================================================= */
  let wkView = ["review", "cal"].includes(store.get("cc-week-view")) ? store.get("cc-week-view") : "plan", planOff = 0, revOff = 0;
  const weekMon = (off) => addDaysS(mondayOfS(todayS()), off * 7);
  const weekDays = (mon) => [0, 1, 2, 3, 4, 5, 6].map((n) => addDaysS(mon, n));
  function weekRange(mon) {
    const a = parseYmd(mon), b = parseYmd(addDaysS(mon, 6)), m1 = a.toLocaleDateString("en-US", { month: "short" }), m2 = b.toLocaleDateString("en-US", { month: "short" });
    return `${m1} ${a.getDate()} – ${m1 === m2 ? "" : m2 + " "}${b.getDate()}, ${b.getFullYear()}`;
  }
  const reviewOf = (mon) => db.all().find((i) => i.kind === "review" && i.week === mon) || null;
  // The top 3 for a week is written in the review of the week before it
  const weekTop = (mon) => ((reviewOf(addDaysS(mon, -7)) || {}).next || "").split(/\r?\n/).map((l) => l.replace(/^\s*(\d+[.)]|[-*•])\s*/, "").trim()).filter(Boolean).slice(0, 5);
  const myOpen = () => todos().filter(inScope).filter((i) => isOpen(i) && !i.waitingOn);
  const plannedIn = (mon) => myOpen().filter((i) => i.planDay && i.planDay >= mon && i.planDay <= addDaysS(mon, 6));
  function planChips(i, days) {
    const t = todayS();
    return `<div class="w-chips" role="group" aria-label="Do on">${days.map((d) => `<button type="button" class="dchip" data-act="wplan" data-id="${esc(i.id)}" data-d="${d}" aria-pressed="${i.planDay === d}">${d === t ? "Today" : dayName(d)}</button>`).join("")}${i.planDay ? `<button type="button" class="dchip" data-act="wplan" data-id="${esc(i.id)}" data-d="">Clear</button>` : ""}</div>`;
  }
  const planRow = (i, days) => todoRow(i, { noStar: true, after: isOpen(i) ? planChips(i, days) : "" });
  function weekHead(sub, tools) {
    const tab = (k, l) => `<button type="button" class="fchip" data-act="wk-view" data-v="${k}" aria-pressed="${wkView === k}">${l}</button>`;
    return `<section class="panel span-all tr-head"><div class="p-head"><div><div class="tr-wk">Week · ${wkView === "plan" ? "Plan" : wkView === "cal" ? "Calendar" : "Review"}</div><h2 class="tr-title">${sub}</h2></div><div class="tr-tools">${tools}</div></div>
      <div class="filters" role="group" aria-label="Week view">${tab("plan", "Plan the week")}${tab("review", "Weekly review")}${tab("cal", "Calendar")}</div></section>`;
  }
  const topPanel = (mon, label) => { const top = weekTop(mon); return top.length ? panel(label || "Top 3 this week", "FROM LAST REVIEW", `<ol class="w-top">${top.map((x) => `<li>${esc(x)}</li>`).join("")}</ol>`) : ""; };

  function renderWeek() { return wkView === "review" ? renderReview() : wkView === "cal" ? renderCalendar() : renderPlanWeek(); }

  /* ---------- CALENDAR (from the Field Book): a month of to-dos, meetings, workouts and goal check-ins ---------- */
  let calMonth = todayS().slice(0, 8) + "01", calSel = null;
  const CAL_ORDER = { over: 0, mtg: 1, event: 1, plan: 2, due: 3, follow: 4, gym: 5, goal: 6 };
  const CAL_LBL = { plan: "Planned", due: "Due", over: "Overdue", follow: "Follow-up", mtg: "Meeting", event: "Calendar", gym: "Workout", goal: "Check-in" };
  // timed events from calendar files, shaped like meetings (for Home's "Next meeting")
  function evMeets(from, to) {
    const have = new Set(meetings().map((x) => x.date + "|" + nk(x.title))), out = [];
    calFiles().filter(inScope).forEach((f) => (f.events || []).forEach((e, k) => { if (!e.ad && e.t && e.d >= from && e.d <= to && !have.has(e.d + "|" + nk(e.title))) out.push({ id: "", ev: { fid: f.id, k }, title: e.title, date: e.d, time: e.t, mins: e.m || 30, where: e.where || "", who: "" }); }));
    return out;
  }
  const meetAttr = (m) => m.ev ? `data-act="cal-notes" data-fid="${esc(m.ev.fid)}" data-k="${m.ev.k}"` : `data-act="medit" data-id="${esc(m.id)}"`;
  const calFiles = () => db.all().filter((i) => i.kind === "calfile" && !i.deleted).sort((a, b) => a.name.localeCompare(b.name));
  const evTime = (e) => { if (e.ad || !e.t) return "All day"; const [h, m] = e.t.split(":").map(Number), d = new Date(2000, 0, 1, h, m); return fmtTime(d); };
  const evShort = (e) => e.ad || !e.t ? "" : evTime(e).replace(":00", "").replace(" ", "").toLowerCase() + " ";
  function calEntries(from, to) {
    const m = {}, t = todayS(), add = (d, i, type, label) => { if (d && d >= from && d <= to) (m[d] = m[d] || []).push({ i, type, label: label || i.title || "Untitled" }); };
    todos().filter(inScope).filter(isOpen).forEach((i) => {
      if (i.waitingOn) { add(i.due, i, "follow", i.waitingOn + ": " + i.title); return; }
      if (i.planDay) add(i.planDay, i, "plan");
      if (i.due && i.due !== i.planDay) add(i.due, i, i.due < t ? "over" : "due");
    });
    meetings().filter(inScope).forEach((mt) => add(mt.date, mt, "mtg", (mt.time ? fmtTime(mStart(mt)).replace(":00", "").replace(" ", "").toLowerCase() + " " : "") + mt.title));
    workouts().filter((w) => w.done).forEach((w) => add(w.date, w, "gym", (PLAN[w.day] || {}).name || "Workout"));
    const c = GC(); if (c) (c.gates || []).forEach((g) => add(g, { id: "", title: "" }, "goal", (c.name || "Goals") + " check-in"));
    // events from imported calendar files (hidden when you've made a CORE meeting for them)
    const have = new Set(meetings().map((x) => x.date + "|" + nk(x.title)));
    calFiles().filter(inScope).forEach((f) => (f.events || []).forEach((e, k) => { if (!have.has(e.d + "|" + nk(e.title))) add(e.d, Object.assign({ fid: f.id, k, file: f.name, time: e.t }, e), "event", evShort(e) + e.title); }));
    Object.values(m).forEach((l) => l.sort((a, b) => (CAL_ORDER[a.type] - CAL_ORDER[b.type]) || ((a.i.time || "") < (b.i.time || "") ? -1 : 1)));
    return m;
  }
  function renderCalendar() {
    const t = todayS(); if (!calSel) calSel = t;
    const first = calMonth, y = +first.slice(0, 4), mo = +first.slice(5, 7), last = ymd(new Date(y, mo, 0)), start = mondayOfS(first);
    const rows = Math.ceil((daysBetween(start, last) + 1) / 7), end = addDaysS(start, rows * 7 - 1), m = calEntries(start, end);
    let cells = "";
    for (let k = 0; k < rows * 7; k++) {
      const d = addDaysS(start, k), list = m[d] || [], out = d.slice(0, 7) !== first.slice(0, 7);
      cells += `<button type="button" class="calcell${out ? " out" : ""}${d === t ? " today" : ""}${d === calSel ? " sel" : ""}" data-act="cal-day" data-d="${d}" aria-label="${esc(longDate(d))}${list.length ? ", " + list.length + " item" + (list.length > 1 ? "s" : "") : ""}">
        <span class="cnum">${parseYmd(d).getDate()}</span><span class="cchips">${list.slice(0, 3).map((e) => `<span class="cchip c-${e.type}">${esc(e.label)}</span>`).join("")}${list.length > 3 ? `<span class="cmore">+${list.length - 3}</span>` : ""}</span></button>`;
    }
    const title = parseYmd(first).toLocaleDateString("en-US", { month: "long", year: "numeric" });
    const nav = `<button class="btn" data-act="cal-m" data-d="-1" aria-label="Previous month">‹</button>${first === t.slice(0, 8) + "01" && calSel === t ? "" : '<button class="btn" data-act="cal-m" data-d="0">Today</button>'}<button class="btn" data-act="cal-m" data-d="1" aria-label="Next month">›</button>`;
    return `<div class="grid">${weekHead(esc(title), nav)}
      <section class="panel span-all cal-wrap"><div class="cal-legend">${["over", "due", "plan", "follow", "mtg", "event", "gym", "goal"].filter((k) => k !== "event" || calFiles().length).map((k) => `<span><i class="dot c-${k}"></i>${CAL_LBL[k]}</span>`).join("")}</div>
        <div class="cal" role="grid" aria-label="${esc(title)}">${["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((x) => `<div class="dow">${x}</div>`).join("")}${cells}</div></section>
      ${calDayPanel(calSel, m[calSel] || [])}${calFilesPanel()}</div>`;
  }
  const fmtLong = (s) => s ? parseYmd(s).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "";
  function calFilesPanel() {
    const fs = calFiles();
    return panel("Calendar files", fs.length ? fs.length + "" : "OUTLOOK · GOOGLE · APPLE", `${fs.length ? `<ul class="cf-list">${fs.map((f) => `<li><div><b>${esc(f.name)}</b><span class="muted small">${(f.events || []).length} events · ${esc(fmtLong(f.from))} to ${esc(fmtLong(f.to))} · added ${esc(fmtShort((f.importedAt || "").slice(0, 10)))}${scope === "all" && f.area === "personal" ? " · Personal" : ""}</span></div>
        <button type="button" class="btn small danger" data-act="cal-rmfile" data-id="${esc(f.id)}">Remove</button></li>`).join("")}</ul>` : ""}
      <p class="tr-p">${fs.length ? "To update a calendar, export it again and import the new file. It replaces the old copy with the same name." : "Bring in events from your work or personal calendar. Export a calendar file (.ics), then import it here. It shows on this calendar and syncs to your other devices."}</p>
      <div class="cf-acts"><label class="btn primary" for="ics-file">Import calendar file</label><input type="file" id="ics-file" accept=".ics,text/calendar" hidden>
        <div class="seg" role="group" aria-label="Import as">${["work", "personal"].map((k) => `<button type="button" data-act="cal-area" data-a="${k}" aria-pressed="${calArea === k}">${AREAS[k]}</button>`).join("")}</div></div>
      <details class="cf-help"><summary>How to export a calendar file</summary><ul>
        <li><b>Outlook on a Windows PC:</b> open Calendar, then File → Save Calendar. Click More Options, pick a date range (for example the next 6 months) and Full details, then Save.</li>
        <li><b>Outlook on the web:</b> it can't download a file directly. Use Outlook on a PC, or ask IT for an .ics export.</li>
        <li><b>Google Calendar (computer):</b> Settings → Import &amp; export → Export. Unzip the download and import the .ics for the calendar you want.</li>
        <li><b>iPhone / Mac Calendar:</b> on a Mac, select the calendar in the sidebar, then File → Export → Export.</li>
        <li>Events from 3 months back to 12 months ahead are kept. Repeating meetings are filled in.</li></ul></details>`, "span-all cf-panel");
  }
  let calArea = store.get("cc-cal-area") === "personal" ? "personal" : "work";
  function importIcs(file) {
    const fr = new FileReader();
    fr.onload = () => {
      const t = todayS(), from = addDaysS(t, -92), to = addDaysS(t, 366);
      let r; try { r = window.CC_ICS.parse(String(fr.result || ""), { from, to }); } catch (e) { toast("Couldn't read that calendar file."); return; }
      if (!r.found) { toast("That file has no calendar events in it."); return; }
      const name = (r.calName || file.name.replace(/\.ics$/i, "") || "Calendar").trim();
      const ex = calFiles().find((f) => nk(f.name) === nk(name)), data = { name, area: calArea, events: r.events, from, to, importedAt: new Date().toISOString() };
      if (ex) db.update(ex.id, data); else db.add(Object.assign({ kind: "calfile" }, data));
      toast(`${ex ? "Updated" : "Added"} ${name}: ${r.events.length} event${r.events.length === 1 ? "" : "s"} in the next year`);
    };
    fr.readAsText(file);
  }
  function calDayPanel(d, list) {
    const t = todayS(), by = (ty) => list.filter((e) => e.type === ty).map((e) => e.i);
    const doneOn = todos().filter(inScope).filter((i) => !isOpen(i) && i.doneAt && ymd(new Date(i.doneAt)) === d).sort((a, b) => (a.doneAt < b.doneAt ? 1 : -1));
    const evs = list.filter((e) => e.type === "event").map((e) => e.i);
    const mt = by("mtg").sort(sortMeet), pl = by("plan").sort(sortTodos), du = by("over").concat(by("due")).sort(sortTodos), fo = by("follow").sort(sortTodos);
    const lst = (arr) => `<ul class="todo-list">${arr.map((i) => todoRow(i)).join("")}</ul>`;
    const sec = (lab, n, html, cls) => n ? panel(lab, n + "", html, cls) : "";
    // training: what's done, or what's scheduled
    const w = wByDate(d), dk = dayKey(d), P = PLAN[dk], easy = dk === "rest";
    const gym = w && w.done ? `<p class="tr-p"><b class="ok-t">Done</b> · ${esc((PLAN[w.day] || {}).name || "Workout")}${w.notes ? `<br><span class="muted">${esc(w.notes)}</span>` : ""}</p>`
      : P ? `<p class="tr-p">${d < t ? (easy ? "Rest day" : `<b class="bad-t">Missed</b> · ${esc(P.name)}`) : `${d === t ? "Today" : "Scheduled"}: <b>${esc(P.name)}</b> <span class="muted">· ${esc(P.focus || "")}</span>`}</p>` : "";
    const c = GC(), inYear = c && d >= c.start && d <= c.end, sc = inYear && d <= t && gLogged(c, d) ? gScore(c, d) : null, gate = c && (c.gates || []).includes(d);
    const goals = inYear ? `<p class="tr-p">${gate ? `<b>${esc(c.name || "Goals")} check-in day.</b> Re-take your numbers in Scorecard.<br>` : ""}${d > t ? "" : sc == null ? '<span class="muted">No habits logged.</span>' : `Habit score <b>${sc}/${c.habits.length}</b>`} <button type="button" class="linkbtn" data-act="g-open" data-d="${d}">Open the day</button></p>` : "";
    const none = !mt.length && !evs.length && !pl.length && !du.length && !fo.length && !doneOn.length;
    return `<section class="panel span-all cal-day"><div class="p-head"><div><div class="tr-wk">${d === t ? "Today" : d < t ? "Past day" : "Upcoming"}</div><h2 class="tr-title">${esc(longDate(d))}</h2></div></div>
        <form class="quick-add" id="cal-form" data-d="${d}" autocomplete="off"><label class="sr" for="cal-add">New to-do due ${esc(longDate(d))}</label><input id="cal-add" class="field" placeholder="Add a to-do due this day"><button class="btn primary" type="submit">Add</button></form>
        <div class="cal-acts"><button type="button" class="btn" data-act="cal-mtg" data-d="${d}">Add a meeting this day</button></div>
        ${none && !gym && !goals ? '<div class="empty">Nothing on this day.</div>' : ""}</section>
      <div class="tr-layout span-all"><div class="stack">
        ${sec("Meetings", mt.length, `<ul class="w-meets">${mt.map((x) => `<li><span class="t">${x.time ? esc(fmtTime(mStart(x))) : "All day"}</span><button class="linkish" data-act="medit" data-id="${esc(x.id)}">${esc(x.title)}</button>${x.who ? `<span class="muted small">${esc(x.who)}</span>` : ""}</li>`).join("")}</ul>`)}
        ${sec("From your calendar", evs.length, `<ul class="cf-evs">${evs.map((e) => `<li><span class="t">${esc(evTime(e))}${!e.ad && e.m ? `<small>${e.m} min</small>` : ""}</span><div><b>${esc(e.title)}</b>${e.where ? `<span class="muted small">${esc(e.where)}</span>` : ""}<span class="muted small">${esc(e.file)}</span></div>${e.ad ? "" : `<button type="button" class="btn small" data-act="cal-notes" data-fid="${esc(e.fid)}" data-k="${e.k}">Take notes</button>`}</li>`).join("")}</ul>`)}
        ${sec(d < t ? "Was due" : "Due", du.length, lst(du), by("over").length ? "w-alert" : "")}
        ${sec("Planned", pl.length, lst(pl))}
        ${sec("Follow-ups", fo.length, lst(fo))}
      </div><div class="stack">
        ${gym ? panel("Training", "", gym) : ""}
        ${goals ? panel(c.name || "Goals", "", goals) : ""}
        ${sec("Done this day", doneOn.length, lst(doneOn.slice(0, 20)))}
      </div></div>`;
  }
  function calClick(act, b) {
    if (act === "cal-day") { calSel = b.dataset.d; if (calSel.slice(0, 7) !== calMonth.slice(0, 7)) calMonth = calSel.slice(0, 8) + "01"; render(); const p = $(".cal-day"); if (p && innerWidth < 900) p.scrollIntoView({ behavior: "smooth", block: "start" }); }
    else if (act === "cal-m") { const n = +b.dataset.d; if (!n) { calSel = todayS(); calMonth = calSel.slice(0, 8) + "01"; } else { const d = parseYmd(calMonth); d.setMonth(d.getMonth() + n); calMonth = ymd(d).slice(0, 8) + "01"; calSel = calMonth.slice(0, 7) === todayS().slice(0, 7) ? todayS() : calMonth; } render(); }
    else if (act === "cal-mtg") { openMeeting(null); sheetState.date = b.dataset.d; drawSheet(true); }
    else if (act === "cal-area") { calArea = b.dataset.a; store.set("cc-cal-area", calArea); render(); }
    else if (act === "cal-rmfile") { if (!b.dataset.armed) { b.dataset.armed = "1"; b.textContent = "Tap again"; return true; } db.remove(b.dataset.id); toast("Calendar file removed"); }
    else if (act === "cal-notes") { const f = db.get(b.dataset.fid), e = f && (f.events || [])[+b.dataset.k]; if (!e) return true;
      const mt = db.add({ kind: "meeting", title: e.title, date: e.d, time: e.t || null, mins: e.m || 30, where: e.where || "", who: "", area: f.area || "work", project: "", agenda: "", notes: "", actions: {} });
      openMeeting(mt.id); }
    else return false;
    return true;
  }

  function renderPlanWeek() {
    const t = todayS(), mon = weekMon(planOff), days = weekDays(mon), end = days[6];
    const pick = days.filter((d) => d >= t), chipsFor = pick.length ? pick : [t];
    const mine = myOpen(), inWk = (i) => i.planDay && i.planDay >= mon && i.planDay <= end;
    const pool = mine.filter((i) => !inWk(i) && !(i.planDay && i.planDay > end)).sort(sortTodos);
    const dueBy = pool.filter((i) => i.due && i.due <= end), hi = pool.filter((i) => !(i.due && i.due <= end) && i.priority === "high"), rest = pool.filter((i) => !(i.due && i.due <= end) && i.priority !== "high");
    const sec = (label, arr, cls) => arr.length ? `<div class="tgroup ${cls || ""}"><h3 class="tg-label">${label} <span class="n">${arr.length}</span></h3><ul class="todo-list">${arr.map((i) => planRow(i, chipsFor)).join("")}</ul></div>` : "";
    const nPlanned = mine.filter(inWk).length;
    const seg = `<div class="seg" role="group" aria-label="Which week"><button type="button" data-act="wk-off" data-o="0" aria-pressed="${planOff === 0}">This week</button><button type="button" data-act="wk-off" data-o="1" aria-pressed="${planOff === 1}">Next week</button></div>`;
    const dayBlocks = days.map((d) => {
      const arr = todos().filter(inScope).filter((i) => i.planDay === d && !i.waitingOn && (isOpen(i) || (i.doneAt && ymd(new Date(i.doneAt)) === d))).sort(sortTodos);
      const mt = meetings().filter((m) => m.date === d), heavy = arr.filter(isOpen).length + mt.length >= 7;
      const info = [arr.length ? arr.length + " to-do" + (arr.length === 1 ? "" : "s") : "", mt.length ? mt.length + " meeting" + (mt.length === 1 ? "" : "s") : ""].filter(Boolean).join(" · ");
      return `<div class="w-day${d === t ? " today" : ""}${d < t ? " past" : ""}"><h4>${parseYmd(d).toLocaleDateString("en-US", { weekday: "long" })} <span class="d">${fmtShort(d)}${info ? " · " + info : ""}</span>${heavy ? '<span class="pill hi">Heavy day</span>' : ""}</h4>
        ${arr.length ? `<ul class="todo-list">${arr.map((i) => planRow(i, chipsFor)).join("")}</ul>` : `<div class="muted small">${d < t ? "Past" : "Nothing planned"}</div>`}</div>`;
    }).join("");
    return `<div class="grid">${weekHead(weekRange(mon), seg)}
      <div class="tr-layout span-all"><div class="stack">
        <button type="button" class="btn ai-btn block" data-act="ai-week">${SPARK}Plan this week with CORE</button>
        <p class="tr-p">Pick a day for each thing you'll actually do. Keep days light, since meetings take time too. Anything you don't pick stays on your to-do list.</p>
        ${topPanel(mon)}
        ${panel("To plan", pool.length + " OPEN", pool.length ? sec("Due by end of week", dueBy, "over") + sec("High priority", hi) + sec("Everything else", rest) : `<div class="empty">Everything open is planned. <button class="linkbtn" data-act="new">Add a to-do</button></div>`)}
      </div><div class="stack">
        ${panel("The week", nPlanned + " PLANNED", dayBlocks)}
        <a class="btn primary block" href="#home">Done planning</a>
      </div></div></div>`;
  }

  function renderReview() {
    const t = todayS(), mon = weekMon(revOff), end = addDaysS(mon, 6), inWk = (d) => d && d >= mon && d <= end, isNow = revOff === 0;
    const all = todos().filter(inScope), dayOf = (iso) => iso ? ymd(new Date(iso)) : null;
    const done = all.filter((i) => !isOpen(i) && inWk(dayOf(i.doneAt))).sort((a, b) => (a.doneAt < b.doneAt ? 1 : -1));
    const mine = all.filter((i) => isOpen(i) && !i.waitingOn);
    const dueWk = mine.filter((i) => inWk(i.due)).sort(sortTodos), overdue = mine.filter((i) => i.due && i.due < t && !inWk(i.due)).sort(sortTodos);
    const waiting = all.filter((i) => isOpen(i) && i.waitingOn).sort(sortTodos), chase = waiting.filter((i) => i.due && i.due <= end).length;
    const planned = all.filter((i) => inWk(i.planDay) && !i.waitingOn), plannedDone = planned.filter((i) => !isOpen(i)).length;
    const perDay = weekDays(mon).map((d) => done.filter((i) => dayOf(i.doneAt) === d).length);
    const ms = meetings().filter((m) => inWk(m.date)), r = reviewOf(mon) || {}, ws = weekStats(mon);
    const nav = `<button class="btn" data-act="wk-rev" data-d="-1" aria-label="Previous week">‹</button>${isNow ? "" : '<button class="btn" data-act="wk-rev" data-d="0">This week</button>'}<button class="btn" data-act="wk-rev" data-d="1" aria-label="Next week"${revOff >= 1 ? " disabled" : ""}>›</button>`;
    const list = (arr, empty) => arr.length ? `<ul class="todo-list">${arr.map((i) => todoRow(i, { noStar: true })).join("")}</ul>` : `<div class="empty">${empty}</div>`;
    const ta = (k, label, hint, rows) => `<label class="flabel col" for="wr-${k}">${label}${hint ? `<span class="w-hint">${hint}</span>` : ""}<textarea id="wr-${k}" class="field" data-wr="${k}" data-mon="${mon}" rows="${rows || 3}">${esc(r[k] || "")}</textarea></label>`;
    const g = GC(), gAvg = g ? gWeekAvg(g, addDaysS(mon, -1)) : null;
    return `<div class="grid">${weekHead(weekRange(mon), nav)}
      <section class="kpis span-all w-kpis">
        ${kp4("Done", done.length, "", "this week", "var(--good)")}
        ${kp4("Planned", plannedDone, "/" + planned.length, "planned items done", "var(--c1)")}
        ${kp4("Still due", dueWk.length, "", "this week", "var(--c3)")}
        ${kp4("Overdue", overdue.length + dueWk.filter((i) => i.due < t).length, "", "right now", overdue.length ? "var(--danger)" : "var(--c3)")}
        ${kp4("Waiting", waiting.length, "", chase ? chase + " to chase" : "on others", "var(--c4)")}
        ${kp4("Training", ws.done, "/5", "workouts", ws.done >= 4 ? "var(--good)" : "var(--c2)")}
      </section>
      <div class="tr-layout span-all"><div class="stack">
        ${panel("Weekly review", r.reviewedAt ? `<span class="w-done">REVIEWED ${fmtShort(dayOf(r.reviewedAt)).toUpperCase()}</span>` : "15 MINUTES", `<div class="w-form">
          ${ta("wins", "Wins", "What got done or moved forward")}
          ${ta("slipped", "Slipped or stuck", "What didn't happen, and why")}
          ${ta("next", "Top 3 for next week", "One per line. They show up on Home and when you plan next week.", 3)}
          <div class="sheet-actions"><button type="button" class="btn${r.reviewedAt ? "" : " primary"}" data-act="wk-reviewed" data-mon="${mon}">${r.reviewedAt ? "Clear reviewed mark" : "Mark week reviewed"}</button><span class="grow"></span>${isNow || revOff === -1 ? `<button type="button" class="btn" data-act="wk-goplan">Plan next week</button>` : ""}</div></div>`)}
        ${overdue.length ? panel("Overdue from earlier", overdue.length + "", list(overdue, ""), "w-alert") : ""}
        ${panel("Due this week", dueWk.length + "", list(dueWk, "Nothing of yours is due this week."))}
        ${panel("Waiting on others", waiting.length + (chase ? " · " + chase + " TO CHASE" : ""), list(waiting, "Nothing handed off."))}
        ${(() => { const st = stalledProjects(); return panel("Projects with no next step", st.length + "", st.length ? `<div class="dchips">${st.map((p) => `<button type="button" class="dchip" data-act="proj-open" data-name="${esc(p.name)}">${esc(p.name)}</button>`).join("")}</div><p class="muted small" style="margin:8px 0 0">Open each one and add a next step, or put it on hold.</p>` : `<div class="empty">Every active project has a next step.</div>`, st.length ? "w-alert" : ""); })()}
      </div><div class="stack">
        ${panel("Completed", done.length + " DONE", weekChart(perDay, mon) + `<div style="margin-top:10px">${list(done.slice(0, 12), "Nothing checked off this week.")}</div>${done.length > 12 ? `<p class="muted small">+${done.length - 12} more</p>` : ""}`)}
        ${topPanel(mon, "This week's top 3")}
        ${panel("Meetings", ms.length + " THIS WEEK", ms.length ? `<ul class="w-meets">${ms.sort(sortMeet).map((m) => `<li><span class="t">${esc(dayName(m.date))}</span><button class="linkish" data-act="medit" data-id="${esc(m.id)}">${esc(m.title)}</button>${String(m.notes || "").trim() || mEnd(m) > now() ? "" : '<span class="pill wait">No notes</span>'}</li>`).join("")}</ul>` : `<div class="empty">No meetings this week.</div>`)}
        ${g && gAvg != null ? panel(g.name || "Goals", "THIS WEEK", `<p class="w-big">${gAvg.toFixed(1)}<small> / ${g.habits.length} habit average</small></p><ul class="ws-list compact">${statList(g).map((s) => statRow(g, s, mon, false)).join("")}</ul><button type="button" class="btn block" data-act="g-weekview" data-d="${mon}">Open the ${esc(g.name || "goals")} week</button>`) : ""}
      </div></div></div>`;
  }
  function wInput(el) {
    const mon = el.dataset.mon, k = el.dataset.wr, r = reviewOf(mon);
    quietly(() => { if (r) db.update(r.id, { [k]: el.value }); else db.add({ kind: "review", week: mon, wins: "", slipped: "", next: "", [k]: el.value }); });
  }
  function weekClick(act, b) {
    if (act === "wk-view") { wkView = b.dataset.v; store.set("cc-week-view", wkView); render(); window.scrollTo(0, 0); }
    else if (act === "wk-off") { planOff = Number(b.dataset.o) || 0; render(); }
    else if (act === "wk-rev") { const d = Number(b.dataset.d); revOff = d === 0 ? 0 : Math.min(1, revOff + d); render(); }
    else if (act === "wplan") { const i = db.get(b.dataset.id); if (i) db.update(i.id, { planDay: b.dataset.d || null }); }
    else if (act === "wk-nudge") { const k = b.dataset.k; wkView = k === "plan" ? "plan" : "review"; store.set("cc-week-view", wkView); planOff = 0; revOff = k === "review-last" ? -1 : 0; location.hash = "#week"; render(); }
    else if (act === "wk-reviewed") { const mon = b.dataset.mon, r = reviewOf(mon), at = r && r.reviewedAt ? null : new Date().toISOString();
      if (r) db.update(r.id, { reviewedAt: at }); else db.add({ kind: "review", week: mon, wins: "", slipped: "", next: "", reviewedAt: at });
      if (at) toast("Week reviewed. Nice work."); }
    else if (act === "wk-goplan") { wkView = "plan"; store.set("cc-week-view", "plan"); planOff = revOff === -1 ? 0 : 1; render(); window.scrollTo(0, 0); }
    else return false;
    return true;
  }
  // Is this week planned / reviewed? (used by Home alerts and the briefing)
  function weekNudges(t) {
    const mon = mondayOfS(t), dow = (parseYmd(t).getDay() + 6) % 7, h = now().getHours(), out = [];
    if (dow <= 4 && myOpen().length && !plannedIn(mon).length) out.push({ k: "plan", title: "This week isn't planned yet", meta: "About 10 minutes · tap to plan" });
    const r = reviewOf(mon);
    if ((dow === 6 || (dow === 4 && h >= 12) || dow === 5) && !(r && r.reviewedAt)) out.push({ k: "review", title: "Weekly review not done", meta: "15 minutes · wins, slips, top 3 for next week" });
    const lastMon = addDaysS(mon, -7), lr = reviewOf(lastMon);
    if (dow === 0 && !(lr && lr.reviewedAt) && todos().some((i) => !isOpen(i) && i.doneAt && ymd(new Date(i.doneAt)) >= lastMon)) out.push({ k: "review-last", title: "Last week wasn't reviewed", meta: "Tap to review it before planning" });
    return out;
  }

  /* =========================================================
     SYNC & BACKUP (phase 3)
     ========================================================= */
  const sync = window.CCSync;
  const daysSince = (iso) => Math.max(0, Math.round((parseYmd(todayS()) - parseYmd(ymd(new Date(iso)))) / 864e5));
  function backupInfo() {
    const lb = db.meta("lastBackup"), days = lb ? daysSince(lb) : null;
    return { lb, days, due: db.all().length > 0 && (days === null || days > 7) };
  }
  function ago(iso) {
    if (!iso) return "never";
    const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
    return m < 1 ? "just now" : m < 60 ? m + " min ago" : m < 1440 ? Math.round(m / 60) + " h ago" : daysSince(iso) + " d ago";
  }
  function syncLabel(s) {
    s = s || sync.status();
    const waiting = s.pending ? s.pending + " change" + (s.pending === 1 ? "" : "s") + " waiting" : "";
    if (!s.signedIn) return { k: "LOCAL ONLY", line: "LOCAL", cls: "warn", d: "Not signed in · saved on this device only" };
    if (s.state === "syncing") return { k: "SYNCING", line: "SYNCING", cls: "ok", d: "Sending and fetching changes…" };
    if (s.state === "offline") return { k: "OFFLINE", line: "OFFLINE", cls: "warn", d: waiting ? waiting + " for signal" : "Will sync when signal returns" };
    if (s.state === "error") return { k: "SYNC ERROR", line: "SYNC ERROR", cls: "bad", d: s.error || "Something went wrong" };
    return { k: "SYNCED", line: "SYNCED", cls: "ok", d: "Last sync " + ago(s.lastSync) + (waiting ? " · " + waiting : "") };
  }
  function systemBody(bi) {
    const L = syncLabel();
    return `<div class="sys" id="sys-body">
      <button type="button" class="sys-item" data-act="sync"><div class="ro-k">Sync</div><div class="ro-v ${L.cls}">${L.k}</div><div class="ro-d">${esc(L.d)}</div></button>
      <button type="button" class="sys-item" data-act="sync"><div class="ro-k">Last backup</div><div class="ro-v ${bi.due ? "warn" : "ok"}">${bi.days === null ? "Never" : bi.days === 0 ? "Today" : bi.days + " day" + (bi.days === 1 ? "" : "s") + " ago"}</div><div class="ro-d">${bi.due ? "Tap to save a backup" : "All good"}</div></button>
    </div>`;
  }
  function paintSync() {
    const L = syncLabel(), b = $("#sys-btn");
    $("#sys-line").textContent = L.line + " · WK " + isoWeek(now());
    if (b) b.dataset.s = L.cls;
    const el = $("#sys-body"); if (el) el.outerHTML = systemBody(backupInfo());
    if (sheetState && sheetState.kind === "sync") drawSheet();
  }
  function openVoice() { sheetState = { kind: "voice" }; drawSheet(true); }
  function drawVoice() {
    const p = voicePref(), vs = englishVoices(), cur = pickVoice(), tier = (v) => /premium/i.test(v.name) ? "PREMIUM" : /enhanced|natural|neural/i.test(v.name) ? "ENHANCED" : "";
    const chips = (key, opts, val) => opts.map(([v, l]) => `<button type="button" class="dchip" data-sact="vo-set" data-k="${key}" data-v="${v}" aria-pressed="${Math.abs(val - v) < 0.001}">${l}</button>`).join("");
    $("#sheet-root").innerHTML = `<div class="sheet-backdrop" data-sact="close"></div>
      <div class="sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-title">
        <div class="sheet-grip" aria-hidden="true"></div>
        <div class="p-head"><h2 class="p-title" id="sheet-title">CORE voice</h2><button type="button" class="icon-btn" data-sact="close" aria-label="Close"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
        <p class="sy-d">These are the voices on this device. Your choice is saved on this device only, since each device has its own voices.</p>
        <div class="frow"><span class="flabel">Speed</span><div class="dchips">${chips("rate", [[0.85, "Slower"], [0.95, "Calm"], [1, "Normal"], [1.1, "Brisk"], [1.2, "Fast"]], p.rate)}</div></div>
        <div class="frow"><span class="flabel">Pitch</span><div class="dchips">${chips("pitch", [[0.8, "Deep"], [0.9, "Lower"], [1, "Normal"], [1.1, "Higher"]], p.pitch)}</div></div>
        ${vs.length ? `<ul class="vo-list">${vs.map((v) => `<li><button type="button" class="vo-pick" data-sact="vo-pick" data-name="${esc(v.name)}" aria-pressed="${!!cur && cur.name === v.name}"><span class="vo-n">${esc(v.name)}</span><span class="vo-m">${esc(v.lang)}${tier(v) ? " · " + tier(v) : ""}</span></button><button type="button" class="btn vo-play" data-sact="vo-play" data-name="${esc(v.name)}" aria-label="Preview ${esc(v.name)}">Play</button></li>`).join("")}</ul>`
          : `<div class="empty">No voices found yet. Close this and open it again in a few seconds.</div>`}
        <p class="hint">Want a better voice? iPhone/iPad: Settings → Accessibility → Spoken Content → Voices → English, and download an <b>Enhanced</b> or <b>Premium</b> voice. Then reopen this list.</p>
        <div class="sheet-actions"><button type="button" class="btn" data-sact="vo-auto">Pick automatically</button><span class="grow"></span><button type="button" class="btn primary" data-sact="close">Done</button></div>
      </div>`;
    document.body.classList.add("sheet-open");
  }
  function voicePreview(name) {
    if (!synth) return;
    synth.cancel();
    const u = new SpeechSynthesisUtterance("Good morning. Systems are online. Here's your briefing.");
    const v = synth.getVoices().find((x) => x.name === name) || pickVoice();
    if (v) { u.voice = v; u.lang = v.lang; }
    const p = voicePref(); u.rate = p.rate; u.pitch = p.pitch; synth.speak(u);
  }
  function voiceAct(act, el) {
    if (act === "vo-pick") { store.set("cc-voice", el.dataset.name); drawSheet(); voicePreview(el.dataset.name); }
    else if (act === "vo-play") voicePreview(el.dataset.name);
    else if (act === "vo-set") { store.set(el.dataset.k === "rate" ? "cc-voice-rate" : "cc-voice-pitch", el.dataset.v); drawSheet(); voicePreview((pickVoice() || {}).name); }
    else if (act === "vo-auto") { try { localStorage.removeItem("cc-voice"); } catch (e) {} drawSheet(); toast("CORE will pick the best voice automatically"); }
  }
  function openSync() { sheetState = { kind: "sync" }; drawSheet(true); }
  function drawSync(first) {
    const st = sheetState, s = sync.status(), L = syncLabel(s), bi = backupInfo(), snaps = db.snapshots().slice().reverse();
    const a = document.activeElement, fid = a && (a.id === "sy-email" || a.id === "sy-code") ? a.id : null;
    ["sy-email", "sy-code"].forEach((id) => { const el = $("#" + id); if (el) st[id] = el.value; });
    let acct;
    if (s.signedIn) acct = `<p class="sy-line">Signed in as <b>${esc(s.email)}</b></p>
      <div class="sheet-actions"><button type="button" class="btn" data-sact="sy-out">Sign out</button><span class="grow"></span><button type="button" class="btn primary" data-sact="sy-now"${s.state === "syncing" ? " disabled" : ""}>Sync now</button></div>`;
    else if (s.pendingEmail) acct = `<p class="sy-line">Email sent to <b>${esc(s.pendingEmail)}</b>. It can take a minute; check spam too.</p>${isInstalled() ? `<p class="sy-line sy-tip"><b>Don't tap the link.</b> On a phone it opens Safari, which is separate from this app. Press and hold the link, tap <b>Copy Link</b>, come back here and paste it below.</p>` : ""}
      <form class="sy-form" data-sform="code"><label class="sr" for="sy-code">Code or link from the email</label><input id="sy-code" class="field" autocomplete="one-time-code" placeholder="Code or link from the email" value="${esc(st["sy-code"] || "")}"><button class="btn primary" type="submit">Verify</button></form>
      <button type="button" class="linkbtn sy-alt" data-sact="sy-back">Use a different email</button>`;
    else acct = `${s.error ? `<p class="sy-line sy-err">${esc(s.error)}</p>` : ""}<p class="sy-line">Sign in to sync your iPhone, iPad and computer. Use the same email on each one. You'll get an email with a sign-in link, no password.</p>
      <form class="sy-form" data-sform="email"><label class="sr" for="sy-email">Email</label><input id="sy-email" class="field" type="email" autocomplete="email" autocapitalize="off" placeholder="Your email" value="${esc(st["sy-email"] || "")}"><button class="btn primary" type="submit">Send email</button></form>`;
    $("#sheet-root").innerHTML = `<div class="sheet-backdrop" data-sact="close"></div>
      <div class="sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-title">
        <div class="sheet-grip" aria-hidden="true"></div>
        <div class="p-head"><h2 class="p-title" id="sheet-title">Sync &amp; backup</h2><button type="button" class="icon-btn" data-sact="close" aria-label="Close"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
        <section class="sy-sec">
          <div class="sy-head"><span class="flabel">Cloud sync</span><span class="sy-state ${L.cls}">${L.k}</span></div>
          <p class="sy-d">${esc(L.d)}</p>
          ${st.msg ? `<p class="sy-msg${st.msgBad ? " bad" : ""}" role="status">${esc(st.msg)}</p>` : ""}
          ${acct}
        </section>
        <section class="sy-sec">
          <div class="sy-head"><span class="flabel">Backup file</span><span class="sy-state ${bi.due ? "warn" : "ok"}">${bi.days === null ? "NEVER" : bi.days === 0 ? "TODAY" : bi.days + "D AGO"}</span></div>
          <p class="sy-d">A file with everything in it, saved where you choose (Files, iCloud Drive, Downloads). Save one weekly; Alerts reminds you after 7 days. Restoring adds back anything missing and keeps the newer version of each item.</p>
          <div class="sheet-actions"><label class="btn" for="sy-file">Restore file</label><input type="file" id="sy-file" accept=".json,application/json" hidden><span class="grow"></span><button type="button" class="btn primary" data-sact="sy-export">Save backup</button></div>
        </section>
        <section class="sy-sec">
          <div class="sy-head"><span class="flabel">Daily snapshots</span><span class="sy-state">${snaps.length} KEPT</span></div>
          <p class="sy-d">An automatic copy once a day, the last 5 days, kept on this device. Rolling back undoes every change made since that day, on all your devices.</p>
          ${snaps.length ? `<ul class="sy-snaps">${snaps.map((x) => `<li><span>${esc(dayName(x.date))} ${esc(fmtShort(x.date))}<em>${x.count} items</em></span><button type="button" class="btn${st.armSnap === x.date ? " danger armed" : ""}" data-sact="sy-snap" data-d="${esc(x.date)}">${st.armSnap === x.date ? "Tap again" : "Roll back"}</button></li>`).join("")}</ul>` : `<div class="empty">The first snapshot is taken once you have some data.</div>`}
        </section>
        ${installSection()}
        ${aiSection()}
      </div>`;
    document.body.classList.add("sheet-open");
    const f = fid ? $("#" + fid) : (st.focusCode ? $("#sy-code") : null);
    if (f) { f.focus(); st.focusCode = false; }
  }
  /* ---------- install as the CORE app (Phase 4) ---------- */
  let installEvt = null;
  window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); installEvt = e; if (sheetState && sheetState.kind === "sync") drawSheet(); });
  window.addEventListener("appinstalled", () => { installEvt = null; toast("CORE is installed"); if (sheetState && sheetState.kind === "sync") drawSheet(); });
  const isInstalled = () => (window.matchMedia && matchMedia("(display-mode: standalone)").matches) || navigator.standalone === true;
  const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  function installSection() {
    let body;
    if (isInstalled()) body = `<p class="sy-d">You're using the installed CORE app. It opens full screen and works offline.</p>`;
    else if (installEvt) body = `<p class="sy-d">Add CORE to this device as its own app, with its own icon. It opens full screen and works offline.</p><div class="sheet-actions"><span class="grow"></span><button type="button" class="btn primary" data-sact="sy-install">Install CORE</button></div>`;
    else if (isIOS()) body = `<p class="sy-d">Add CORE to your Home Screen as its own app:</p>
      <ol class="sy-steps"><li>Open this page in <b>Safari</b>.</li><li>Tap the <b>Share</b> button (the square with an arrow pointing up).</li><li>Scroll down and tap <b>Add to Home Screen</b>, then <b>Add</b>.</li></ol>
      <p class="sy-d">The Home Screen app keeps its own copy of your data, separate from Safari, so sign in once inside it. Use the copy-the-link way, and your data syncs down.</p>`;
    else body = `<p class="sy-d">In Chrome or Edge, click the install icon at the right end of the address bar, or open the browser menu and choose <b>Apps → Install CORE</b> (Edge) or <b>Cast, save and share → Install page as app</b> (Chrome).</p>`;
    return `<section class="sy-sec"><div class="sy-head"><span class="flabel">App</span><span class="sy-state ${isInstalled() ? "ok" : ""}">${isInstalled() ? "INSTALLED" : "NOT INSTALLED"}</span></div>${body}</section>`;
  }
  function syMsg(msg, bad) { if (!sheetState || sheetState.kind !== "sync") return; sheetState.msg = msg; sheetState.msgBad = !!bad; drawSheet(); }
  async function exportBackup() {
    const name = "command-center-backup-" + todayS() + ".json", text = JSON.stringify(db.exportAll());
    let file = null; try { file = new File([text], name, { type: "application/json" }); } catch (e) {}
    try {
      if (file && matchMedia("(pointer: coarse)").matches && navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: "CORE backup" });
      } else {
        const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type: "application/json" })); a.download = name;
        document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
      }
    } catch (e) { if (!(e && e.name === "AbortError")) toast("Couldn't save the backup on this device."); return; }
    db.meta("lastBackup", new Date().toISOString());
    toast("Backup saved: " + name);
  }
  function importBackup(fileObj) {
    const fr = new FileReader();
    fr.onload = () => {
      try { const n = db.importMerge(JSON.parse(String(fr.result || ""))); syMsg(n ? `Restored. ${n} item${n === 1 ? "" : "s"} added or updated.` : "Nothing to restore. Everything in that file is already here."); }
      catch (e) { syMsg(e instanceof SyntaxError ? "That file couldn't be read. Pick a command-center-backup file." : e.message, true); }
    };
    fr.readAsText(fileObj);
  }
  function syncAct(act, el) {
    const st = sheetState;
    if (act === "sy-now") { st.msg = ""; sync.syncNow(); }
    else if (act === "sy-out") { sync.signOut().then(() => syMsg("Signed out. Your data stays on this device.")); }
    else if (act === "sy-back") { st.msg = ""; sync.cancelCode(); }
    else if (act === "sy-export") exportBackup();
    else if (act === "sy-install") { if (installEvt) { const ev = installEvt; installEvt = null; ev.prompt(); ev.userChoice.then(() => drawSheet()).catch(() => {}); } }
    else if (act === "sy-snap") {
      const d = el.dataset.d;
      if (st.armSnap !== d) { st.armSnap = d; drawSheet(); return; }
      const snap = db.snapshots().find((x) => x.date === d); st.armSnap = null;
      if (!snap) return;
      const n = db.rollback(snap.data);
      syMsg(n ? `Rolled back to ${dayName(d)} ${fmtShort(d)}. ${n} item${n === 1 ? "" : "s"} changed.` : "Already matches that day. Nothing changed.");
    }
  }
  $("#sheet-root").addEventListener("submit", (e) => {
    const kind = e.target.dataset && e.target.dataset.sform; if (!kind) return;
    e.preventDefault();
    const st = sheetState;
    if (kind === "email") {
      const v = $("#sy-email").value; st["sy-email"] = v; syMsg("Sending code…");
      sync.sendCode(v).then(() => { st.focusCode = true; st["sy-code"] = ""; syMsg(isInstalled() ? "Check your email. Press and hold the link, Copy Link, then paste it here." : "Check your email. Tap the link in it on this device, or copy the link (or code) and paste it here."); }).catch((err) => syMsg(err.message, true));
    } else {
      const v = $("#sy-code").value; syMsg("Checking…");
      sync.verify(v).then(() => syMsg("Signed in. This device now syncs.")).catch((err) => { st["sy-code"] = v; syMsg(/expired|invalid/i.test(err.message) ? "That code or link didn't work or has expired. Send a new email and use the newest one." : err.message, true); });
    }
  });
  $("#sheet-root").addEventListener("change", (e) => { if (e.target.id === "sy-file" && e.target.files && e.target.files[0]) importBackup(e.target.files[0]); });
  $("#sys-btn").addEventListener("click", openSync);
  sync.onStatus(paintSync);

  /* ---------- routing ---------- */
  const VIEWS = ["home", "todos", "week", "meetings", "training", "goals"];
  let view = "home";
  function render() {
    document.querySelectorAll(".tabs a").forEach((a) => {
      if (a.dataset.view === view) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
    });
    const a = document.activeElement, fid = a && a.id && $("#view").contains(a) ? a.id : null;
    let s0 = null, s1 = null; if (fid) { try { s0 = a.selectionStart; s1 = a.selectionEnd; } catch (e) {} }
    $("#view").innerHTML = view === "home" ? renderHome() : view === "todos" ? renderTodos() : view === "meetings" ? renderMeetings() : view === "training" ? renderTraining() : view === "goals" ? renderGoals() : view === "week" ? renderWeek() : renderSoon(view);
    if (fid) { const el = document.getElementById(fid); if (el) { el.focus({ preventScroll: true }); try { if (s0 != null) el.setSelectionRange(s0, s1); } catch (e) {} } }
    startCore();
    packGrid();
  }
  /* Masonry: on 2-3 column screens each panel slides up under the one above, so no gaps */
  const ROW = 4;
  let packRO = null, packQueued = false, packedGrid = null;
  function packGrid() {
    const g = $("#view > .grid.home-grid");
    if (!g) { if (packRO) packRO.disconnect(); packedGrid = null; return; }
    const multi = getComputedStyle(g).gridTemplateColumns.split(" ").length > 1;
    g.classList.toggle("masonry", multi);
    const kids = [...g.children];
    kids.forEach((k) => { k.style.minHeight = ""; k.classList.remove("stretched"); });
    if (!multi) { kids.forEach((k) => { k.style.gridRowEnd = ""; }); return; }
    const gap = parseFloat(getComputedStyle(g).columnGap) || 16;
    const span = (k) => { k.style.gridRowEnd = "span " + Math.max(1, Math.ceil((k.getBoundingClientRect().height + gap) / ROW)); };
    kids.forEach(span);
    // Even out the columns above each full-width panel (e.g. Markets): the last panel in a
    // shorter column grows to meet the line, so there's no hole before the wide panel.
    const gw = g.getBoundingClientRect().width, R = kids.map((k) => ({ k, r: k.getBoundingClientRect() }));
    const walls = R.filter((x) => x.r.width > gw * 0.9).map((x) => x.r.top).sort((a, b) => a - b);
    let prev = -Infinity;
    walls.forEach((wall) => {
      const cols = {};
      R.forEach((x) => { if (x.r.width > gw * 0.9 || x.r.top < prev || x.r.bottom > wall) return; const c = Math.round(x.r.left); if (!cols[c] || x.r.bottom > cols[c].r.bottom) cols[c] = x; });
      const list = Object.values(cols);
      if (list.length > 1) {
        const line = Math.max(...list.map((x) => x.r.bottom));
        list.forEach((x) => { const add = Math.floor((line - x.r.bottom) / ROW) * ROW; if (add >= 8) { x.k.style.minHeight = (x.r.height + add) + "px"; x.k.classList.add("stretched"); span(x.k); } });
      }
      prev = wall;
    });
    if (window.ResizeObserver && packedGrid !== g) { // watch panels that change height (charts, text wrapping)
      if (packRO) packRO.disconnect();
      packedGrid = g;
      packRO = new ResizeObserver(() => { if (packQueued) return; packQueued = true; requestAnimationFrame(() => { packQueued = false; packGrid(); }); });
      kids.forEach((k) => packRO.observe(k));
    }
  }
  window.addEventListener("resize", () => requestAnimationFrame(packGrid));
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(packGrid);
  function route() {
    const h = location.hash.slice(1);
    const nv = VIEWS.includes(h) ? h : "home";
    const changed = nv !== view;
    view = nv; render();
    if (changed) window.scrollTo(0, 0);
  }
  window.addEventListener("hashchange", route);

  /* ---------- clicks ---------- */
  $("#view").addEventListener("click", (e) => {
    const b = e.target.closest("[data-act]");
    if (!b) return;
    const act = b.dataset.act, id = b.dataset.id;
    if (act.startsWith("g-") && gClick(act, b)) return;
    if ((act.startsWith("wk-") || act === "wplan") && weekClick(act, b)) return;
    if (act.startsWith("note-") && noteClick(act, b)) return;
    if (act.startsWith("nt-") && noteTdClick(act)) return;
    if (act.startsWith("cal-") && calClick(act, b)) return;
    if ((act.startsWith("proj-") || act.startsWith("ppl-") || act === "td-mode") && ppClick(act, b)) return;
    if ((act.startsWith("rd-") || act === "rp-del") && readClick(act, b)) return;
    if (act.startsWith("ai-") && aiClick(act, b)) return;
    if (act === "toggle") toggleDone(id);
    else if (act === "star") toggleStar(id);
    else if (act === "edit") openEditor(id);
    else if (act === "tfilter") { todoFilter = b.dataset.f; store.set("cc-todo-filter", todoFilter); if (b.dataset.go) { todoMode = "list"; store.set("cc-todo-mode", "list"); if (location.hash !== "#todos") { location.hash = "#todos"; window.scrollTo(0, 0); return; } } render(); }
    else if (act === "scope") { scope = b.dataset.s; store.set("cc-scope", scope); render(); }
    else if (act === "new") openEditor(null);
    else if (act === "go-todos") location.hash = "#todos";
    else if (act === "medit") openMeeting(id);
    else if (act === "tr-date") { trDate = b.dataset.d === todayS() ? null : b.dataset.d; render(); }
    else if (act === "tr-day") { const d = trSel(); editSess(d, (s) => { s.day = b.dataset.k; }); }
    else if (act === "tr-check") { const d = trSel(), cur = !!((wByDate(d) || {}).log || {})[b.dataset.x]?.done; setField(d, b.dataset.x, null, "done", !cur); }
    else if (act === "tr-fin") editSess(trSel(), (s) => { s.finisherDone = !s.finisherDone; });
    else if (act === "tr-done") finishWorkout(trSel());
    else if (act === "tr-mode") openTM(view === "training" ? trSel() : todayS());
    else if (act === "tr-block") { db.meta("trainStart", mondayOfS(todayS())); toast("New 12-week block started"); }
    else if (act === "mnew") openMeeting(null);
    else if (act === "mfilter") { meetFilter = b.dataset.f; store.set("cc-meet-filter", meetFilter); render(); }
    else if (act === "brief") { if (brief.on) stopBrief(); else startBrief(); }
    else if (act === "sync") openSync();
    else if (act === "voice") openVoice();
  });
  $("#view").addEventListener("keydown", (e) => {
    if ((e.key === "Enter" || e.key === " ") && e.target.dataset && (e.target.dataset.act === "brief" || e.target.dataset.act === "g-open") && e.target.tagName !== "BUTTON") { e.preventDefault(); e.target.click(); }
  });
  $("#view").addEventListener("input", (e) => {
    if (e.target.classList && e.target.classList.contains("tr-in")) trInput(e.target);
    else if (e.target.dataset && (e.target.dataset.g || e.target.dataset.gw || e.target.dataset.gm)) gInput(e.target);
    else if (e.target.dataset && e.target.dataset.wr) wInput(e.target);
    else if (e.target.id === "note-q" || (e.target.dataset && e.target.dataset.nf)) noteInput(e.target);
  });
  $("#view").addEventListener("submit", (e) => {
    if (e.target.id === "rd-form") { e.preventDefault(); const title = $("#rd-title").value.trim(); if (!title) { toast("Add the book's title."); return; }
      const to = (e.submitter && e.submitter.dataset.to) || "queue", n = new Date().toISOString();
      db.add({ kind: "book", title, author: $("#rd-author").value.trim(), pages: Math.max(0, Math.round(Number($("#rd-pages").value) || 0)), page: 0, status: to, area: "personal", startedAt: to === "reading" ? n : null, log: {} });
      toast(to === "reading" ? "Started " + title : "Added to Up next"); return; }
    if (e.target.id === "rp-form") { e.preventDefault(); savePast(); return; }
    if (e.target.id === "np-form") { e.preventDefault(); const n = $("#np-name").value.trim().replace(/\s+/g, " "), g = $("#np-goal").value.trim(); if (!n) { toast("Give the project a name."); return; }
      if (allProjects().some((p) => nk(p.name) === nk(n))) { toast("That project already exists."); return; }
      saveProj(n, { goal: g }); projOpen = n; render(); toast("Project added. Now add its next step."); const q = $("#pq-text"); if (q) q.focus(); return; }
    if (e.target.id === "pq-form") { e.preventDefault(); const inp = $("#pq-text"), title = inp.value.trim(); if (!title) return; const pn = e.target.dataset.name, r = projRec(pn);
      db.add({ title, status: "open", priority: "normal", area: (r && r.area) || (scope !== "all" ? scope : lastArea), project: pn }); toast("Added to " + pn); const n2 = $("#pq-text"); if (n2) { n2.value = ""; n2.focus(); } return; }
    if (e.target.id === "cal-form") { e.preventDefault(); const inp = $("#cal-add"), title = inp.value.trim(); if (!title) return; const d = e.target.dataset.d;
      db.add({ title, status: "open", priority: "normal", area: scope !== "all" ? scope : lastArea, project: "", due: d }); toast("Added, due " + fmtShort(d)); const n2 = $("#cal-add"); if (n2) n2.focus(); return; }
    if (e.target.id === "mqa-form") { e.preventDefault(); const inp = $("#mqa-text"); quickAddMeeting(inp.value); inp.value = ""; const n = $("#mqa-text"); if (n) n.focus(); return; }
    if (e.target.id !== "qa-form") return;
    e.preventDefault(); const inp = $("#qa-text"); quickAdd(inp.value); inp.value = ""; inp.focus();
  });
  $("#view").addEventListener("change", (e) => {
    if (e.target.dataset && e.target.dataset.ntpick != null && noteTd) { noteTd.pick[e.target.dataset.ntpick] = e.target.checked; const n = db.get(noteOpen), w = $("#nt-wrap"); if (n && w) w.innerHTML = noteTodoPanel(n); }
    if (e.target.id === "rp-date" && e.target.value) { pastDate = e.target.value; const bk = bookForDay(pastDate), sel = $("#rp-book"); if (bk && sel) sel.value = bk.id; const k = db.get(sel ? sel.value : ""); $("#rp-n").value = k && k.log && k.log[pastDate] ? k.log[pastDate] : ""; }
    if (e.target.id === "rp-book") { const k = db.get(e.target.value), d = $("#rp-date").value; $("#rp-n").value = k && k.log && k.log[d] ? k.log[d] : ""; }
    if (e.target.id === "proj-filter") { projFilter = e.target.value; render(); }
    if (e.target.id === "note-proj") { noteProj = e.target.value; render(); }
    if (e.target.id === "ics-file" && e.target.files && e.target.files[0]) { importIcs(e.target.files[0]); e.target.value = ""; }
    if (e.target.id === "pe-name") renameProj(e.target.dataset.old, e.target.value);
    if (e.target.dataset && e.target.dataset.rpage) { const bk = db.get(e.target.dataset.rpage); if (bk) setPage(bk, e.target.value); }
    if (e.target.dataset && e.target.dataset.rtake) { const bk = db.get(e.target.dataset.rtake); if (bk) quietly(() => db.update(bk.id, { takeaways: e.target.value })); }
    if (e.target.id === "pe-goal") saveProj(e.target.dataset.name, { goal: e.target.value.trim() });
    if (e.target.id === "g-file" && e.target.files && e.target.files[0]) { const fr = new FileReader(); fr.onload = () => importConfig(String(fr.result || "")); fr.readAsText(e.target.files[0]); }
    if (e.target.id === "tr-lift") { trLift = e.target.value; store.set("cc-tr-lift", trLift); render(); }
  });
  let toastTimer, toastFn = null;
  function toast(msg, actionLabel, fn) {
    const t = $("#toast");
    t.innerHTML = `<span>${esc(msg)}</span>` + (actionLabel ? `<button type="button" class="toast-btn">${esc(actionLabel)}</button>` : "");
    toastFn = fn || null; t.hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; toastFn = null; }, actionLabel ? 6000 : 2600);
  }
  $("#toast").addEventListener("click", (e) => {
    if (e.target.closest(".toast-btn") && toastFn) { const fn = toastFn; toastFn = null; fn(); $("#toast").hidden = true; }
  });
  $("#fab").addEventListener("click", () => (view === "meetings" ? openMeeting(null) : openEditor(null)));
  db.onChange(() => { if (!quiet) render(); });
  db.onChange(() => { if (sheetState && sheetState.kind === "sync") drawSheet(); });

  /* ---------- themes (remembered on this device) ---------- */
  const THEMES = [
    { id: "copper", name: "COPPER", color: "#050404" },
    { id: "cyan", name: "CYAN", color: "#04070c" },
    { id: "night", name: "NIGHT", color: "#050101" },
  ];
  function setTheme(id) {
    const t = THEMES.find((x) => x.id === id) || THEMES[0];
    if (t.id === "copper") document.documentElement.removeAttribute("data-theme"); else document.documentElement.setAttribute("data-theme", t.id);
    $("#theme-name").textContent = t.name;
    $("#theme-btn").setAttribute("aria-label", "Look: " + t.name.toLowerCase() + " theme. Tap to change the color or background.");
    document.querySelector('meta[name="theme-color"]').setAttribute("content", t.color);
    store.set("cc-theme", t.id);
    coreColor = null; // core picks up the new color
  }
  $("#theme-btn").addEventListener("click", () => { sheetState = { kind: "look" }; drawSheet(true); });

  /* ---------- Look: background picture + glass panels (saved on this device) ----------
     The built-in pictures are original art made for this app. "My photo" is shrunk and
     kept in this device's storage (IndexedDB); it is never uploaded or put in the code. */
  const BGS = [
    { id: "none", name: "None" },
    { id: "city", name: "City night" },
    { id: "ops", name: "Ops room" },
    { id: "lounge", name: "Lounge" },
    { id: "mine", name: "My photo" },
  ];
  const GLASS = [["clear", "Clear"], ["frosted", "Frosted"], ["dark", "Dark"]];
  let bgUrl = null;
  const idb = (mode, fn) => new Promise((res, rej) => {
    if (!window.indexedDB) return rej(new Error("no storage"));
    const o = indexedDB.open("cc-media", 1);
    o.onupgradeneeded = () => o.result.createObjectStore("files");
    o.onerror = () => rej(o.error);
    o.onsuccess = () => { const tx = o.result.transaction("files", mode), r = fn(tx.objectStore("files")); tx.oncomplete = () => res(r && r.result); tx.onerror = () => rej(tx.error); };
  });
  function applyBg() {
    const id = store.get("cc-bg") || "city", root = document.documentElement, layer = $("#bg-layer");
    root.dataset.glass = store.get("cc-glass") || "frosted";
    const show = (url) => { if (!layer) return; layer.style.backgroundImage = `url("${url}")`; root.dataset.bg = id; };
    if (id === "none") { delete root.dataset.bg; if (layer) layer.style.backgroundImage = ""; return; }
    if (id !== "mine") return show(`assets/bg/bg-${id}.jpg`);
    idb("readonly", (st) => st.get("bg")).then((blob) => {
      if (!blob) { store.set("cc-bg", "city"); return applyBg(); }
      if (bgUrl) URL.revokeObjectURL(bgUrl); bgUrl = URL.createObjectURL(blob); show(bgUrl);
    }).catch(() => { delete root.dataset.bg; });
  }
  async function savePhoto(file) {
    const img = await new Promise((res, rej) => { const i = new Image(), u = URL.createObjectURL(file); i.onload = () => { URL.revokeObjectURL(u); res(i); }; i.onerror = () => rej(new Error("bad image")); i.src = u; });
    const k = Math.min(1, 2400 / Math.max(img.naturalWidth, img.naturalHeight)), cv = document.createElement("canvas");
    cv.width = Math.round(img.naturalWidth * k); cv.height = Math.round(img.naturalHeight * k);
    cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height);
    const blob = await new Promise((res) => cv.toBlob(res, "image/jpeg", 0.82));
    await idb("readwrite", (st) => st.put(blob, "bg"));
  }
  function drawLook() {
    const bg = store.get("cc-bg") || "city", gl = store.get("cc-glass") || "frosted", th = store.get("cc-theme") || "copper";
    $("#sheet-root").innerHTML = `<div class="sheet-backdrop" data-sact="close"></div>
      <div class="sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-title">
        <div class="sheet-grip" aria-hidden="true"></div>
        <div class="p-head"><h2 class="p-title" id="sheet-title">Look</h2><button type="button" class="icon-btn" data-sact="close" aria-label="Close"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
        <div class="frow"><span class="flabel">Color</span><div class="dchips">${THEMES.map((t) => `<button type="button" class="dchip" data-sact="lk-theme" data-v="${t.id}" aria-pressed="${th === t.id}">${t.name}</button>`).join("")}</div></div>
        <span class="flabel">Background</span>
        <div class="lk-bgs">${BGS.map((b) => `<button type="button" class="lk-bg" data-sact="lk-bg" data-v="${b.id}" aria-pressed="${bg === b.id}">
          <span class="lk-th lk-${b.id}"${b.id !== "none" && b.id !== "mine" ? ` style="background-image:url('assets/bg/bg-${b.id}-s.jpg')"` : ""}>${b.id === "mine" ? "+" : ""}</span><span class="lk-n">${b.name}</span></button>`).join("")}</div>
        <input type="file" id="lk-file" accept="image/*" hidden>
        ${bg === "mine" ? `<p class="hint">Your photo is saved on this device only. Each device keeps its own. <button type="button" class="linkbtn" data-sact="lk-change">Change photo</button></p>` : ""}
        <div class="frow"><span class="flabel">Glass</span><div class="dchips">${GLASS.map(([v, l]) => `<button type="button" class="dchip" data-sact="lk-glass" data-v="${v}" aria-pressed="${gl === v}"${bg === "none" ? " disabled" : ""}>${l}</button>`).join("")}</div></div>
        <p class="hint">Clear shows the most picture. Dark is easiest to read in bright light.</p>
        <div class="sheet-actions"><span class="grow"></span><button type="button" class="btn primary" data-sact="close">Done</button></div>
      </div>`;
    document.body.classList.add("sheet-open");
    const f = $("#lk-file");
    if (f) f.addEventListener("change", async () => {
      const file = f.files && f.files[0]; if (!file) return;
      try { await savePhoto(file); store.set("cc-bg", "mine"); applyBg(); drawSheet(); toast("Background set"); }
      catch (err) { toast("Couldn't use that picture. Try a JPEG or PNG."); }
    });
  }
  function lookAct(act, el) {
    if (act === "lk-theme") { setTheme(el.dataset.v); drawSheet(); }
    else if (act === "lk-glass") { store.set("cc-glass", el.dataset.v); applyBg(); drawSheet(); }
    else if (act === "lk-change") $("#lk-file").click();
    else if (act === "lk-bg") {
      if (el.dataset.v === "mine") {
        idb("readonly", (st) => st.get("bg")).then((blob) => { if (blob) { store.set("cc-bg", "mine"); applyBg(); drawSheet(); } else $("#lk-file").click(); }).catch(() => $("#lk-file").click());
        return;
      }
      store.set("cc-bg", el.dataset.v); applyBg(); drawSheet();
    }
  }

  /* =========================================================
     CORE ASSISTANT (Claude, through your own Supabase function)
     Your Anthropic key lives in Supabase as a secret; CORE only sends your
     sign-in and the data a question needs. Nothing runs until you tap a button.
     ========================================================= */
  const AI_MODELS = { opus: ["Opus 5.5", "Smartest · about 3–4¢ a question"], sonnet: ["Sonnet 5.5", "Smart and fast · about 2¢"], haiku: ["Haiku 5.5", "Quick and cheap · about 0.1¢"] };
  let aiModel = store.get("cc-ai-model"); if (!AI_MODELS[aiModel]) aiModel = "opus";
  const clipN = (x, n) => { x = String(x || "").trim().replace(/\s+/g, " "); return x.length > n ? x.slice(0, n - 1) + "…" : x; };
  function aiWeekMon(fromWeek) {
    if (fromWeek) return weekMon(planOff);
    const t = todayS(), dow = parseYmd(t).getDay();
    return dow === 0 || dow === 6 ? addDaysS(mondayOfS(t), 7) : mondayOfS(t); // on a weekend, plan the coming week
  }
  function aiData(task, opt) {
    const t = todayS(), d = now();
    const td = (i) => ({ id: i.id, title: i.title, due: i.due || "", planDay: i.planDay || "", priority: i.priority || "normal", project: i.project || "", area: i.area || "",
      waitingOn: i.waitingOn || "", top3Today: i.top3 === t, afterHours: !!i.after, notes: clipN(i.notes, 160) });
    const mtg = (from, to) => meetings().filter((m) => m.date >= from && m.date <= to).concat(evMeets(from, to)).sort(sortMeet)
      .map((m) => ({ title: m.title, date: m.date, time: m.time || "", minutes: Number(m.mins) || 30, who: m.who || "", project: m.project || "" }));
    const out = { now: d.toLocaleString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" }), today: t };
    if (task === "notes") {
      const m = opt.meeting;
      return Object.assign(out, { meeting: { title: m.title || "", date: m.date || t, who: m.who || "", project: m.project || "", agenda: m.agenda || "", notes: m.notes || "" }, knownPeople: people().slice(0, 60) });
    }
    out.todos = todos().filter(isOpen).sort(sortTodos).slice(0, 150).map(td);
    out.projects = allProjects().filter((p) => p.status === "active").map((p) => ({ name: p.name, goal: p.goal, hasNextStep: !!projStats(p.name).next }));
    const gc = GC(); if (gc && t >= gc.start && t <= gc.end) out.year31 = { day: daysBetween(gc.start, t) + 1, habitsToday: gc.habits.map((h) => ({ habit: h.t, done: !!habitOn(t, h) })) };
    if (task === "chat") {
      const wk = [...Array(14)].map((_, k) => addDaysS(t, k));
      out.nextDays = wk.map((x) => ({ date: x, weekday: dayName(x) }));
      out.meetings = mtg(addDaysS(t, -7), addDaysS(t, 14)).map((m) => Object.assign(m, { notes: m.date <= t ? clipN((meetings().find((x) => x.date === m.date && x.title === m.title) || {}).notes, 600) : "" }));
      out.doneLast7Days = todos().filter((i) => !isOpen(i) && i.doneAt && ymd(new Date(i.doneAt)) >= addDaysS(t, -7)).slice(0, 40).map((i) => ({ title: i.title, doneOn: ymd(new Date(i.doneAt)), project: i.project || "" }));
      const P = PLAN[dayKey(t)]; out.trainingToday = P ? P.name : "";
      out.weekTop3 = weekTop(mondayOfS(t));
      const bk = booksBy("reading")[0]; if (bk) out.readingNow = { title: bk.title, page: bk.page || 0, pages: bk.pages || 0 };
    }
    if (task === "focus") { out.meetingsToday = mtg(t, t); const P = PLAN[dayKey(t)]; out.trainingToday = P ? P.name : ""; }
    if (task === "week") {
      const mon = aiWeekMon(opt.fromWeek), days = weekDays(mon).filter((x) => x >= t);
      out.planDays = days.map((x) => ({ date: x, weekday: dayName(x) }));
      out.meetings = days.length ? mtg(days[0], days[days.length - 1]) : [];
      out.weekTop3 = weekTop(mon);
    }
    return out;
  }
  async function aiCall(task, data, messages) {
    if (!navigator.onLine) throw new Error("The assistant needs internet. Try again when you're connected.");
    const sy = window.CCSync;
    if (!sy || !sy.status().signedIn) throw new Error("Sign in to sync first (tap the dot in the top right). The assistant uses that sign-in.");
    try { return await sy.ai({ task, model: aiModel, data, messages }); }
    catch (e) {
      if (e.status === 404) throw new Error("The assistant isn't set up in Supabase yet. Follow the setup steps, then try again.");
      throw e;
    }
  }
  const aiHead = (title) => `<div class="sheet-backdrop" data-sact="close"></div>
      <div class="sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-title">
        <div class="sheet-grip" aria-hidden="true"></div>
        <div class="p-head"><h2 class="p-title" id="sheet-title">${title}</h2><button type="button" class="icon-btn" data-sact="close" aria-label="Close"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>`;
  const aiThinking = () => `<div class="ai-wait" role="status"><span class="ai-orb" aria-hidden="true"></span><span>Thinking… <span class="muted small">(${esc(AI_MODELS[aiModel][0])})</span></span></div>`;
  function aiSheetAct(act, el) {
    if (act === "ai-ask") chatSend(el.dataset.q);
    else if (act === "ai-new") { chat.msgs = []; saveChat(); drawSheet(); focusChat(); }
    else if (act === "ai-do") chatApply(Number(el.dataset.i));
    else if (act === "ai-model") { aiModel = el.dataset.v; store.set("cc-ai-model", aiModel); drawSheet(); }
    else if (act === "ai-notes") aiNotes();
    else if (act === "ai-notes-add") aiNotesAdd();
  }
  /* Meeting notes → action items: shown inside the meeting, added as "AI:" lines (they become to-dos on Save) */
  function aiNotes() {
    readSheetInputs(); const st = sheetState;
    if (!String(st.notes || "").trim()) { toast("Type or paste the meeting notes first."); return; }
    st.ai = { loading: true }; drawSheet();
    aiCall("notes", aiData("notes", { meeting: meetingFields(st) })).then((r) => {
      if (sheetState !== st) return;
      const todos = ((r.result || {}).todos || []).filter((x) => x && x.title);
      st.ai = { res: r.result || {}, todos, pick: todos.map(() => true) }; drawSheet();
    }).catch((e) => { if (sheetState !== st) return; st.ai = { err: e.message }; drawSheet(); });
  }
  function aiNotesAdd() {
    readSheetInputs(); const st = sheetState, a = st.ai; if (!a || !a.todos) return;
    const lines = a.todos.filter((x, k) => a.pick[k]).map((x) => (x.who ? `AI @${x.who.replace(/:/g, "")}: ` : "AI: ") + x.title.replace(/\s+/g, " ").trim());
    if (!lines.length) { toast("Tick at least one."); return; }
    st.notes = String(st.notes || "").replace(/\s+$/, "") + "\n\nAction items:\n" + lines.join("\n");
    st.ai = null; drawSheet(); toast(`Added ${lines.length} to the notes. Tap Save to make them to-dos.`);
  }
  function aiNotesBlock(st) {
    const a = st.ai;
    const btn = `<button type="button" class="btn ai-btn" data-sact="ai-notes"${a && a.loading ? " disabled" : ""}>${SPARK}Find to-dos in these notes</button>`;
    if (!a) return `<div class="ai-notes">${btn}</div>`;
    if (a.loading) return `<div class="ai-notes">${aiThinking()}</div>`;
    if (a.err) return `<div class="ai-notes"><p class="sy-msg bad" role="alert">${esc(a.err)}</p>${btn}</div>`;
    return `<div class="ai-notes"><p class="ai-sum">${esc(a.res.summary || "")}</p>${a.todos.length ? `<ul class="ai-list">${a.todos.map((x, k) => `<li><label class="ai-pick"><input type="checkbox" data-ainote="${k}"${a.pick[k] ? " checked" : ""}><span><b>${esc(x.title)}</b>${x.who ? `<span class="muted small">Waiting on ${esc(x.who)}</span>` : ""}</span></label></li>`).join("")}</ul>
      <div class="dchips"><button type="button" class="btn primary" data-sact="ai-notes-add">Add ticked to notes</button>${btn.replace("Find to-dos in these notes", "Look again")}</div>` : `<div class="empty">No action items found.</div>${btn}`}</div>`;
  }
  function aiSection() {
    return `<section class="sy-sec"><div class="sy-head"><span class="flabel">Assistant</span><span class="sy-state">${esc(AI_MODELS[aiModel][0])}</span></div>
      <p class="sy-d">Which Claude model answers. Billed to your Anthropic account each time you ask; nothing runs unless you tap an assistant button.</p>
      <div class="ai-models">${Object.entries(AI_MODELS).map(([k, [n, d]]) => `<button type="button" class="vo-pick" data-sact="ai-model" data-v="${k}" aria-pressed="${aiModel === k}"><span class="vo-n">${n}</span><span class="vo-m">${d}</span></button>`).join("")}</div></section>`;
  }
  const SPARK = `<svg class="ai-spark" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/></svg>`;
  /* ---------- Ask CORE: type any question; changes come back as actions you approve ---------- */
  const CHAT_KEY = "cc-ai-chat";
  const chat = { msgs: (() => { try { const m = JSON.parse(store.get(CHAT_KEY) || "[]"); return Array.isArray(m) ? m.slice(-30) : []; } catch (e) { return []; } })(), busy: false, draft: "" };
  const saveChat = () => store.set(CHAT_KEY, JSON.stringify(chat.msgs.slice(-30)));
  const CHAT_IDEAS = ["What should I focus on today?", "Plan my week", "What's overdue?", "What am I waiting on from others?"];
  function openChat(q) { sheetState = { kind: "chat" }; drawSheet(true); if (q) chatSend(q); else focusChat(); }
  function focusChat() { const el = $("#chat-in"); if (el && matchMedia("(hover: hover)").matches) el.focus(); }
  function actLabel(a) {
    const it = a.id ? db.get(a.id) : null, name = it ? it.title : a.title || "?", d = (x) => (/^\d{4}-\d{2}-\d{2}$/.test(x || "") ? `${dayName(x)} ${fmtShort(x)}` : "");
    if (a.type === "add_todo") return `Add to-do: <b>${esc(a.title)}</b>${a.day ? " · do " + esc(d(a.day)) : ""}${a.due ? " · due " + esc(d(a.due)) : ""}${a.waitingOn ? " · waiting on " + esc(a.waitingOn) : ""}`;
    if (a.type === "plan_day") return `Do <b>${esc(name)}</b> on ${esc(d(a.day))}`;
    if (a.type === "set_due") return `Due ${esc(d(a.due))}: <b>${esc(name)}</b>`;
    if (a.type === "set_top3") return `Top 3 today: <b>${esc(name)}</b>`;
    if (a.type === "mark_done") return `Mark done: <b>${esc(name)}</b>`;
    return esc(a.type);
  }
  const actValid = (a) => {
    const okD = (x) => /^\d{4}-\d{2}-\d{2}$/.test(x || "");
    if (a.type === "add_todo") return !!String(a.title || "").trim();
    const it = db.get(a.id); if (!it || it.kind && it.kind !== "todo" || !isOpen(it)) return false;
    return a.type === "plan_day" ? okD(a.day) : a.type === "set_due" ? okD(a.due) : a.type === "set_top3" || a.type === "mark_done";
  };
  function drawChat() {
    const st = sheetState;
    const msgs = chat.msgs.map((m, i) => {
      if (m.role === "user") return `<div class="cm me"><div class="cb">${esc(m.text)}</div></div>`;
      const acts = (m.actions || []).map((a, k) => ({ a, k })).filter(({ a, k }) => (m.applied ? (m.did || []).includes(k) : actValid(a)));
      return `<div class="cm"><div class="cb">${esc(m.text).replace(/\n/g, "<br>")}${acts.length ? `<ul class="c-acts">${acts.map(({ a, k }) => `<li><label class="ai-pick"><input type="checkbox" data-cact="${i}:${k}"${(m.skip || {})[k] ? "" : " checked"}${m.applied ? " disabled" : ""}><span>${actLabel(a)}</span></label></li>`).join("")}</ul>
        ${m.applied ? `<div class="c-done">✓ Done</div>` : `<button type="button" class="btn primary c-do" data-sact="ai-do" data-i="${i}">Do these</button>`}` : ""}</div></div>`;
    }).join("");
    const empty = `<div class="c-empty"><p class="muted">Ask anything about your to-dos, meetings, projects, goals or week. Tap the mic on your keyboard to talk instead of typing.</p>
      <div class="c-ideas">${CHAT_IDEAS.map((q) => `<button type="button" class="dchip" data-sact="ai-ask" data-q="${esc(q)}">${esc(q)}</button>`).join("")}</div></div>`;
    $("#sheet-root").innerHTML = `<div class="sheet-backdrop" data-sact="close"></div>
      <div class="sheet chat-sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-title">
        <div class="sheet-grip" aria-hidden="true"></div>
        <div class="p-head"><h2 class="p-title" id="sheet-title">Ask CORE</h2><div class="dchips">${chat.msgs.length ? `<button type="button" class="dchip" data-sact="ai-new">New chat</button>` : ""}<button type="button" class="icon-btn" data-sact="close" aria-label="Close"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div></div>
        <div class="c-log" id="c-log" aria-live="polite">${chat.msgs.length ? msgs : empty}${chat.busy ? aiThinking() : ""}${st.err ? `<p class="sy-msg bad" role="alert">${esc(st.err)}</p>` : ""}</div>
        <form class="c-form" id="chat-form" autocomplete="off"><label class="sr" for="chat-in">Your question</label>
          <textarea id="chat-in" class="field" rows="1" placeholder="Ask CORE…" enterkeyhint="send">${esc(chat.draft)}</textarea>
          <button type="submit" class="btn primary"${chat.busy ? " disabled" : ""} aria-label="Send">Ask</button></form>
      </div>`;
    document.body.classList.add("sheet-open");
    const log = $("#c-log"); if (log) log.scrollTop = log.scrollHeight;
  }
  function chatSend(q) {
    const el = $("#chat-in"); q = String(q != null ? q : el ? el.value : "").trim();
    if (!q || chat.busy) return;
    chat.msgs.push({ role: "user", text: q }); chat.draft = ""; chat.busy = true; sheetState.err = ""; saveChat(); drawSheet();
    const turns = chat.msgs.slice(-12).map((m) => ({ role: m.role, text: m.role === "assistant" && m.applied ? m.text + "\n(The user applied these changes.)" : m.text }));
    aiCall("chat", aiData("chat"), turns).then((r) => {
      const res = r.result || {};
      chat.msgs.push({ role: "assistant", text: String(res.reply || "").trim() || "…", actions: Array.isArray(res.actions) ? res.actions : [] });
    }).catch((e) => { chat.msgs.pop(); chat.draft = q; if (sheetState && sheetState.kind === "chat") sheetState.err = e.message || "Something went wrong."; })
      .finally(() => { chat.busy = false; saveChat(); if (sheetState && sheetState.kind === "chat") { drawSheet(); focusChat(); } });
  }
  function chatApply(i) {
    const m = chat.msgs[i]; if (!m || m.applied) return;
    const t = todayS(), n = new Date().toISOString(), skip = m.skip || {};
    const did = (m.actions || []).map((a, k) => k).filter((k) => !skip[k] && actValid(m.actions[k])), acts = did.map((k) => m.actions[k]);
    if (!acts.length) { toast("Tick at least one."); return; }
    const top = acts.filter((a) => a.type === "set_top3").map((a) => a.id).slice(0, 3);
    if (top.length) {
      const keep = new Set(top), others = todos().filter((x) => x.top3 === t && !keep.has(x.id));
      others.slice(0, Math.max(0, others.length + top.length - 3)).forEach((x) => db.update(x.id, { top3: null }));
      top.forEach((id) => { if (db.get(id).top3 !== t) db.update(id, { top3: t, top3At: n }); });
    }
    acts.forEach((a) => {
      if (a.type === "add_todo") db.add({ title: a.title.trim(), status: "open", priority: "normal", area: scope !== "all" ? scope : lastArea, project: a.project || "",
        planDay: a.waitingOn ? null : (a.day || null), due: a.due || null, waitingOn: a.waitingOn || "", top3: null });
      else if (a.type === "plan_day") db.update(a.id, { planDay: a.day });
      else if (a.type === "set_due") db.update(a.id, { due: a.due });
      else if (a.type === "mark_done") db.update(a.id, { status: "done", doneAt: n });
    });
    m.applied = true; m.did = did; saveChat(); drawSheet(); toast(`Done: ${acts.length} change${acts.length === 1 ? "" : "s"}`);
  }
  function aiHomePanel() {
    const last = [...chat.msgs].reverse().find((m) => m.role === "assistant");
    return panel("Ask CORE", esc(AI_MODELS[aiModel][0]).toUpperCase(), `<button type="button" class="c-open" data-act="ai-chat">${SPARK}<span>Ask CORE anything…</span></button>
      <div class="c-ideas">${CHAT_IDEAS.slice(0, 2).map((q) => `<button type="button" class="dchip" data-act="ai-chat" data-q="${esc(q)}">${esc(q)}</button>`).join("")}</div>
      ${last ? `<button type="button" class="linkbtn" data-act="ai-chat">Continue your last chat</button>` : ""}`);
  }
  function aiClick(act, b) {
    if (act === "ai-chat") openChat(b.dataset.q || "");
    else if (act === "ai-week") openChat("Plan my week");
    else return false;
    return true;
  }

  /* ---------- CORE voice briefing (built-in device voice, works offline) ----------
     The device voice doesn't share its sound wave, so the sphere follows each spoken
     word (boundary events) plus a simulated syllable rhythm while a sentence is playing. */
  const synth = window.speechSynthesis || null;
  let brief = { on: false, speaking: false, text: "", upto: 0, token: 0 };
  let syllTimer = 0;
  if (synth) { synth.getVoices(); if ("onvoiceschanged" in synth) synth.onvoiceschanged = () => { synth.getVoices(); if (sheetState && sheetState.kind === "voice") drawSheet(); }; }
  const clip = (t) => { t = String(t || "").trim().replace(/\s+/g, " "); return t.length > 70 ? t.slice(0, 67).replace(/\s\S*$/, "") + "…" : t; };
  const sayList = (arr) => arr.length < 2 ? arr.join("") : arr.slice(0, -1).join(", ") + " and " + arr[arr.length - 1];
  const plural = (n, one, many) => n === 1 ? "1 " + one : n + " " + (many || one + "s");
  /* Short briefing: the day, today's to-dos, today's meetings. Nothing else. */
  function buildBriefing() {
    const d = now(), h = d.getHours(), t = todayS();
    const day = d.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });
    const L = [`Good ${h < 12 ? "morning" : h < 17 ? "afternoon" : "evening"}. It's ${day}.`];
    const top = top3Today().filter(isOpen);
    const list = top.concat(todos().filter((i) => isToday(i) && !top.includes(i)).sort(sortTodos));
    const over = list.filter(isOverdue).length;
    if (!list.length) L.push("You have no to-dos for today.");
    else L.push(`You have ${plural(list.length, "to-do")} today${over ? `, ${over} overdue` : ""}: ${sayList(list.slice(0, 5).map((i) => clip(i.title)))}${list.length > 5 ? `, and ${list.length - 5} more` : ""}.`);
    const ms = meetings().filter((m) => m.date === t).concat(evMeets(t, t)).sort(sortMeet);
    const left = ms.filter((m) => mEnd(m) > d);
    if (!ms.length) L.push("No meetings today.");
    else if (!left.length) L.push(ms.length === 1 ? "Your meeting today is done." : ms.length === 2 ? "Both of today's meetings are done." : `All ${ms.length} of today's meetings are done.`);
    else L.push(`You have ${plural(left.length, "meeting")}${left.length < ms.length ? " left" : ""} today: ${sayList(left.slice(0, 5).map((m) => clip(m.title) + (isLive(m, d) ? ", happening now" : m.time ? " at " + fmtTime(mStart(m)) : "")))}${left.length > 5 ? `, and ${left.length - 5} more` : ""}.`);
    L.push("That's your briefing.");
    return L;
  }
  /* Voice settings are saved per device, because each device has its own voices */
  const voicePref = () => ({ name: store.get("cc-voice") || "", rate: Number(store.get("cc-voice-rate")) || 1, pitch: Number(store.get("cc-voice-pitch")) || 1 });
  const vq = (v) => /premium/i.test(v.name) ? 2 : /enhanced|natural|neural/i.test(v.name) ? 1 : 0;
  const englishVoices = () => (synth ? synth.getVoices() : []).filter((v) => /^en/i.test(v.lang))
    .sort((a, b) => (/^en[-_]US/i.test(b.lang) - /^en[-_]US/i.test(a.lang)) || (vq(b) - vq(a)) || a.name.localeCompare(b.name));
  function pickVoice() {
    const want = voicePref().name;
    if (want) { const v = synth.getVoices().find((x) => x.name === want); if (v) return v; }
    const vs = synth.getVoices().filter((v) => /^en[-_]US/i.test(v.lang));
    return vs.find((v) => /premium|enhanced|natural|neural/i.test(v.name)) || vs.find((v) => v.localService && v.default) || vs.find((v) => v.default) || vs[0] || null;
  }
  const coreSubText = () => brief.on ? "Speaking · tap to stop" : esc(now().toLocaleDateString("en-US", { weekday: "long" })) + " briefing · tap to play";
  function captionHtml() {
    const t = brief.text, u = Math.min(brief.upto, t.length);
    return `<span class="said">${esc(t.slice(0, u))}</span>${esc(t.slice(u))}`;
  }
  function paintCaption() {
    const cap = $("#core-cap"), sub = $("#core-sub"), wrap = document.querySelector(".core-wrap");
    if (cap) { cap.innerHTML = captionHtml(); cap.hidden = !brief.on; }
    if (sub) sub.innerHTML = coreSubText();
    if (wrap) { wrap.classList.toggle("speaking", brief.on); wrap.setAttribute("aria-label", brief.on ? "Stop the spoken briefing" : "Play a spoken briefing"); }
  }
  function startBrief() {
    if (!synth || !window.SpeechSynthesisUtterance) { toast("This browser has no built-in voice"); return; }
    synth.cancel();
    const token = ++brief.token, lines = buildBriefing(), voice = pickVoice();
    brief = { on: true, speaking: false, text: lines[0], upto: 0, token };
    lines.forEach((text, n) => {
      const u = new SpeechSynthesisUtterance(text);
      if (voice) u.voice = voice;
      u.lang = voice ? voice.lang : "en-US"; u.rate = voicePref().rate; u.pitch = voicePref().pitch;
      u.onstart = () => { if (brief.token !== token) return; brief.speaking = true; brief.text = text; brief.upto = 0; paintCaption(); };
      u.onboundary = (e) => {
        if (brief.token !== token || (e.name && e.name !== "word")) return;
        const end = text.indexOf(" ", e.charIndex + 1);
        brief.upto = e.charLength ? e.charIndex + e.charLength : end < 0 ? text.length : end;
        coreEnergy = Math.max(coreEnergy, 0.85); ripples.push({ r: 0, a: 0.55 }); if (ripples.length > 8) ripples.shift();
        paintCaption();
      };
      u.onend = () => { if (brief.token !== token) return; brief.speaking = false; brief.upto = text.length; paintCaption(); if (n === lines.length - 1) stopBrief(); };
      u.onerror = (e) => { if (brief.token === token && e.error !== "interrupted" && e.error !== "canceled") stopBrief(); };
      synth.speak(u);
    });
    clearInterval(syllTimer);
    syllTimer = setInterval(() => { // fake syllable rhythm: bursts with short gaps
      coreTarget = brief.speaking ? (Math.random() < 0.15 ? 0.12 : 0.35 + Math.random() * 0.65) : 0;
    }, 110);
    paintCaption(); startCore();
  }
  function stopBrief() {
    brief.token++; brief.on = false; brief.speaking = false; brief.text = ""; brief.upto = 0;
    if (synth) synth.cancel();
    clearInterval(syllTimer); coreTarget = 0;
    paintCaption();
  }

  /* ---------- the CORE: a slowly turning sphere of linked particles ---------- */
  let coreRaf = 0, coreAngle = 0, coreColor = null, coreNet = null;
  let coreEnergy = 0, coreTarget = 0; const ripples = [];
  const reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  function buildNet(n) {
    const pts = [], golden = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < n; i++) {
      const y = 1 - (i / (n - 1)) * 2, r = Math.sqrt(1 - y * y), th = golden * i;
      const j = 1 + (Math.sin(i * 12.9898) * 43758.5453 % 1) * 0.08; // tiny fixed jitter
      pts.push([Math.cos(th) * r * j, y * j, Math.sin(th) * r * j]);
    }
    const links = [];
    for (let i = 0; i < n; i++) for (let k = i + 1; k < n; k++) {
      const dx = pts[i][0] - pts[k][0], dy = pts[i][1] - pts[k][1], dz = pts[i][2] - pts[k][2];
      if (dx * dx + dy * dy + dz * dz < 0.075) links.push([i, k]);
    }
    return { pts, links };
  }
  function startCore() {
    cancelAnimationFrame(coreRaf);
    const cv = document.getElementById("core");
    if (!cv) return;
    const ctx = cv.getContext("2d");
    if (!coreNet) coreNet = buildNet(window.innerWidth < 700 ? 220 : 320);
    function frame() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2), w = cv.clientWidth, h = cv.clientHeight;
      if (!w || !h) return;
      if (cv.width !== Math.round(w * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
      if (!coreColor) coreColor = getComputedStyle(document.documentElement).getPropertyValue("--accent-rgb").trim();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      coreEnergy += (coreTarget - coreEnergy) * 0.18;
      if (coreEnergy < 0.001) coreEnergy = 0;
      const E = coreEnergy, T = performance.now() / 1000;
      const R = Math.min(w, h) * 0.32 * (1 + 0.12 * E), cx = w / 2, cy = h / 2 - 24;
      if (E > 0.01) { // glow that breathes with the voice
        const g = ctx.createRadialGradient(cx, cy, R * 0.2, cx, cy, R * 1.6);
        g.addColorStop(0, `rgba(${coreColor},${(0.28 * E).toFixed(3)})`); g.addColorStop(1, `rgba(${coreColor},0)`);
        ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      }
      for (let n = ripples.length - 1; n >= 0; n--) { // rings sent out on each word
        const rp = ripples[n]; rp.r += 1.6; rp.a *= 0.95;
        if (rp.a < 0.02) { ripples.splice(n, 1); continue; }
        ctx.strokeStyle = `rgba(${coreColor},${rp.a.toFixed(3)})`; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.arc(cx, cy, R * 1.04 + rp.r, 0, 6.2832); ctx.stroke();
      }
      const ca = Math.cos(coreAngle), sa = Math.sin(coreAngle), tilt = 0.35, ct = Math.cos(tilt), st = Math.sin(tilt);
      const P = coreNet.pts.map(([x, y, z], n) => {
        const x1 = x * ca + z * sa, z1 = -x * sa + z * ca;      // spin
        const y2 = y * ct - z1 * st, z2 = y * st + z1 * ct;     // tilt
        const k = E > 0.01 && !reduceMotion ? 1 + E * 0.09 * Math.sin(n * 1.7 + T * 11) : 1; // surface ripple while talking
        return [cx + x1 * R * k, cy + y2 * R * k, z2];
      });
      ctx.lineWidth = 0.6;
      for (const [i, k] of coreNet.links) {
        const z = (P[i][2] + P[k][2]) / 2, a = 0.06 + (z + 1) * 0.16;
        ctx.strokeStyle = `rgba(${coreColor},${a.toFixed(3)})`;
        ctx.beginPath(); ctx.moveTo(P[i][0], P[i][1]); ctx.lineTo(P[k][0], P[k][1]); ctx.stroke();
      }
      for (const [x, y, z] of P) {
        const a = 0.25 + (z + 1) * 0.37, r = 0.7 + (z + 1) * 0.8;
        ctx.fillStyle = `rgba(${coreColor},${a.toFixed(3)})`;
        ctx.beginPath(); ctx.arc(x, y, r, 0, 6.2832); ctx.fill();
      }
      if (document.hidden) return;
      if (!reduceMotion) coreAngle += 0.0025 + 0.012 * E;
      if (!reduceMotion || brief.on || E > 0) coreRaf = requestAnimationFrame(frame);
    }
    frame();
  }
  document.addEventListener("visibilitychange", () => { if (!document.hidden) startCore(); });
  let lastW = window.innerWidth;
  window.addEventListener("resize", () => { if (window.innerWidth === lastW) return; lastW = window.innerWidth; coreNet = null; startCore(); });
  setTheme(store.get("cc-theme") || "copper");
  applyBg();
  if (sync) { // came back from a sign-in link that failed (expired, already used): show why
    const t0 = Date.now(), chk = (s) => { if (Date.now() - t0 < 15000 && !s.signedIn && /sign-in link/.test(s.error || "") && !sheetState) openSync(); };
    setTimeout(() => chk(sync.status()), 300); sync.onStatus(chk);
  }

  /* ---------- live clock ---------- */
  let lastMinute = -1, snapDay = null;
  function tick() {
    const d = now();
    $("#clock-time").innerHTML = pad(d.getHours()) + ":" + pad(d.getMinutes()) + '<span class="sec">:' + pad(d.getSeconds()) + "</span>";
    $("#clock-date").textContent = d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
    if (d.getMinutes() !== lastMinute) { // refresh countdowns once a minute
      if (todayS() !== snapDay && db.dailySnapshot(todayS())) snapDay = todayS();
      paintSync();
      if (lastMinute !== -1 && view === "home") render();
      lastMinute = d.getMinutes();
    }
  }
  setInterval(tick, 1000);
  tick();
  route();
})();
