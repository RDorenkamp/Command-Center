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
    workout: {
      name: "Upper strength",
      meta: "Week 3 of 6 · about 50 min",
      exercises: [
        { name: "Bench press", rx: "4 × 6" },
        { name: "Pull-ups", rx: "4 × 8" },
        { name: "Overhead press", rx: "3 × 8" },
        { name: "Cable row", rx: "3 × 10" },
      ],
    },
    trainingWeek: { done: 3, planned: 4 },
    goals: [
      { name: "Train 4x a week", area: "personal", pct: 72, pace: 80 },
      { name: "Read 24 books", area: "personal", pct: 88, pace: 95 },
      { name: "Launch fleet tracking at 3 sites", area: "work", pct: 66, pace: 60 },
      { name: "Save for the house fund", area: "personal", pct: 54, pace: 50 },
    ],
    health: [
      { k: "Sleep", v: "7.2", unit: "hr", d: "+0.4", dir: "up", series: [6.1, 6.8, 6.5, 7.4, 6.9, 7.0, 7.2] },
      { k: "Weight", v: "196", unit: "lb", d: "−1.6", dir: "up", series: [198, 197.8, 197.5, 197.6, 196.9, 196.4, 196] },
      { k: "Steps", v: "8.4", unit: "k", d: "−0.9", dir: "down", series: [9.8, 10.2, 7.5, 9.1, 8.8, 9.3, 8.4] },
    ],
    lastBackupDays: 9,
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

  function weekChart(vals) {
    const days = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"];
    const todayIdx = (now().getDay() + 6) % 7;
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

    const avgGoal = Math.round(sample.goals.reduce((a, g) => a + g.pct, 0) / sample.goals.length);
    // "Overdue" on the top line = anything past its date: a missed due date OR a missed "Do on" day (same as Alerts)
    const pastDue = allT.filter(isOverdue).length;
    const missedPlan = allT.filter((i) => isOpen(i) && !isOverdue(i) && i.planDay && i.planDay < t).length;
    const overdue = pastDue + missedPlan;
    const todayMeets = meetings().filter((m) => m.date === t).sort(sortMeet);
    const overdueSub = !overdue ? "all clear" : pastDue && missedPlan ? `${pastDue} due · ${missedPlan} planned` : missedPlan ? "missed plan day" : "needs action";
    const hero = `<section class="panel core-hero span-all">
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
      ${kpi("Training", sample.trainingWeek.done, "/" + sample.trainingWeek.planned, "this week", "var(--c3)")}
      ${kpi("Year 31", avgGoal, "%", "overall", "var(--c5)")}
      ${kpi("Backup", sample.lastBackupDays, "d", "since last", sample.lastBackupDays > 7 ? "var(--warn)" : "var(--c3)")}
    </section>`;

    const balance = panel("Life balance", "SAMPLE", radar(sample.balance));

    const upcoming = todayMeets.filter((m) => mEnd(m) > d);
    const next = upcoming[0];
    let meetBody;
    if (next) {
      meetBody = `<div class="meet-time">${countdown(next, d)}</div>
        <button class="meet-name linkish" data-act="medit" data-id="${esc(next.id)}">${esc(next.title)}</button>
        <div class="meet-meta">${[mWhen(next), next.time ? (Number(next.mins) || 30) + " min" : "", next.where, whoList(next).length ? whoList(next).length + " attendee" + (whoList(next).length === 1 ? "" : "s") : ""].filter(Boolean).map(esc).join(" · ")}</div>
        ${upcoming.length > 1 ? `<ul class="later">${upcoming.slice(1).map((m) => `<li><span class="t">${esc(mWhen(m))}</span><button class="linkish" data-act="medit" data-id="${esc(m.id)}">${esc(m.title)}</button></li>`).join("")}</ul>` : ""}`;
    } else {
      const later = meetings().filter((m) => m.date > t).sort(sortMeet)[0];
      meetBody = `<div class="meet-time">CLEAR</div><div class="meet-meta">${todayMeets.length ? "No more meetings today." : "No meetings today."}${later ? ` Next: ${esc(dayLabel(later.date))}${later.time ? " " + esc(fmtTime(mStart(later))) : ""}, ${esc(later.title)}.` : ""}</div>
        <button class="btn block" data-act="mnew">Add a meeting</button>`;
    }
    const meeting = panel("Next meeting", todayMeets.length ? todayMeets.length + " TODAY" : "", meetBody);

    const wo = sample.workout;
    const workout = panel("Today's training", "SAMPLE",
      `<p class="wo-name">${esc(wo.name)}</p><p class="wo-meta">${esc(wo.meta)}</p>
       <ul class="ex-list">${wo.exercises.map((e) => `<li><span>${esc(e.name)}</span><span class="rx">${esc(e.rx)}</span></li>`).join("")}</ul>
       <a class="btn primary block" href="#training">Start workout</a>`);

    const goals = panel("Year 31 goals", "SAMPLE · LINE = ON PACE", sample.goals.map((g) => {
      const behind = g.pct < g.pace;
      return `<div class="goal"><div class="goal-row"><span class="goal-name">${esc(g.name)}<span class="goal-area">${g.area}</span></span><span class="goal-pct">${g.pct}%</span></div>
        <div class="bar ${g.area === "personal" ? "personal" : ""}"><i style="width:${g.pct}%"></i><span class="pace" style="left:${g.pace}%"></span></div>
        <div class="goal-note ${behind ? "behind" : ""}">${behind ? "Behind pace by " + (g.pace - g.pct) + " pts" : "On or ahead of pace"}</div></div>`;
    }).join(""));

    const daysSoFarIdx = (now().getDay() + 6) % 7, monday = addDaysS(t, -daysSoFarIdx);
    const weekDone = [0, 1, 2, 3, 4, 5, 6].map((n) => { const day = addDaysS(monday, n); return allT.filter((i) => !isOpen(i) && i.doneAt && ymd(new Date(i.doneAt)) === day).length; });
    const total = weekDone.reduce((a, b) => a + b, 0);
    const chart = panel("Output", "TO-DOS FINISHED · THIS WEEK", weekChart(weekDone) +
      `<div class="chart-sum"><span>Total <b>${total}</b></span><span>Daily avg <b>${(total / (daysSoFarIdx + 1)).toFixed(1)}</b></span><span>Best <b>${Math.max(...weekDone)}</b></span></div>`);

    const health = panel("Health", "SAMPLE · 7 DAYS", `<div class="readouts">${sample.health.map((m, i) => `<div class="readout">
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
    const alerts = panel("Alerts", al.length ? `${al.length} ACTIVE` : "ALL CLEAR", al.length ? `<ul class="alerts">${al.slice(0, 6).map(({ i, type }) =>
      `<li class="${type === "over" ? "over" : "wait"}"><span class="dot" aria-hidden="true"></span><button class="a-txt" data-act="edit" data-id="${esc(i.id)}">${esc(i.waitingOn ? "Waiting on " + i.waitingOn + ": " + i.title : i.title)}<span class="a-meta">${alMeta(i, type)}${i.area === "personal" ? " · Personal" : ""}</span></button></li>`).join("")}</ul>${al.length > 6 ? `<a class="p-link" href="#todos">+${al.length - 6} more</a>` : ""}` : `<div class="empty">Nothing overdue, nothing due today, nobody to chase.</div>`);

    const bk = sample.lastBackupDays;
    const system = panel("System", "", `<div class="sys">
      <div class="sys-item"><div class="ro-k">Sync</div><div class="ro-v warn">Not set up</div><div class="ro-d" style="color:var(--muted)">Arrives in phase 3</div></div>
      <div class="sys-item"><div class="ro-k">Last backup</div><div class="ro-v ${bk > 7 ? "warn" : "ok"}">${bk} days ago</div><div class="ro-d" style="color:var(--muted)">${bk > 7 ? "Reminder will show" : "All good"}</div></div>
    </div>`);

    return `<div class="grid">${hero}${kpis}${meeting}${workout}${goals}${balance}${renderMarkets()}${chart}${health}${alerts}${system}</div>`;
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
  const projects = () => [...new Set(todos().map((i) => (i.project || "").trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  const people = () => [...new Set(todos().map((i) => (i.waitingOn || "").trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b));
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
  const STAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/></svg>';
  const NOTE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h14v16H5zM8 9h8M8 13h8M8 17h5"/></svg>';

  function todoRow(i, opts) {
    opts = opts || {};
    const done = !isOpen(i), star = i.top3 === todayS();
    const meta = [
      i.priority === "high" && !done ? '<span class="pill hi">High</span>' : "",
      i.waitingOn && !done ? `<span class="pill wait">Waiting on ${esc(i.waitingOn)}</span>` : "",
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
    </li>`;
  }
  const group = (label, list, cls) => list.length ? `<div class="tgroup ${cls || ""}"><h3 class="tg-label">${label} <span class="n">${list.length}</span></h3><ul class="todo-list">${list.map((i) => todoRow(i)).join("")}</ul></div>` : "";

  function renderTodos() {
    const all = todos().filter(inScope).filter((i) => !projFilter || i.project === projFilter);
    const open = all.filter(isOpen).sort(sortTodos);
    const t = todayS();
    const counts = {
      today: open.filter(isToday).length,
      upcoming: open.filter((i) => !isToday(i) && (i.due || i.planDay)).length,
      waiting: open.filter((i) => i.waitingOn).length,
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
      const msg = { today: todos().length ? "Nothing due today. Clear deck." : "No to-dos yet. Type one above or tap +.", upcoming: "Nothing scheduled ahead.", waiting: "You're not waiting on anyone.", all: "No open to-dos.", done: "Nothing finished yet." }[todoFilter];
      body = `<div class="empty">${msg}</div>`;
    }
    const fchip = (id, label) => `<button type="button" class="fchip" data-act="tfilter" data-f="${id}" aria-pressed="${todoFilter === id}">${label}<span class="n">${counts[id]}</span></button>`;
    const projs = projects();
    return `<section class="panel todo-panel">
      <div class="p-head"><h2 class="p-title">To-dos</h2>${scopeSeg()}</div>
      <form class="quick-add" id="qa-form" autocomplete="off">
        <label class="sr" for="qa-text">New to-do</label>
        <input id="qa-text" class="field" placeholder="Add a to-do and press Enter" enterkeyhint="done">
        <button class="btn primary" type="submit" aria-label="Add">Add</button>
      </form>
      <div class="filters" role="group" aria-label="Show">${fchip("today", "Today")}${fchip("upcoming", "Upcoming")}${fchip("waiting", "Waiting")}${fchip("all", "All open")}${fchip("done", "Done")}</div>
      ${projs.length ? `<div class="proj-filter"><label for="proj-filter">Project</label><select id="proj-filter" class="field small"><option value="">All projects</option>${projs.map((p) => `<option${p === projFilter ? " selected" : ""}>${esc(p)}</option>`).join("")}</select></div>` : ""}
      ${body}
    </section>`;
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
    const fields = { title, status: "open", priority: "normal", area: scope !== "all" ? scope : lastArea, project: projFilter || "" };
    if (todoFilter === "today") fields.planDay = todayS();
    db.add(fields);
    toast(todoFilter === "today" ? "Added to today" : "Added");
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
          <button type="button" class="btn toggle" data-sf="top3" data-v="${starOn ? "" : t}" aria-pressed="${starOn}">${STAR} Top 3</button></div>
        ${chipRow("planDay", "Do on", planOpts)}
        ${chipRow("due", st.waitingOn ? "Follow up" : "Due", dueOpts)}
        <div class="frow two">
          <label class="flabel col" for="sf-project">Project<input id="sf-project" class="field" list="dl-projects" placeholder="None" value="${esc(st.project || "")}"></label>
          <label class="flabel col" for="sf-wait">Waiting on<input id="sf-wait" class="field" list="dl-people" placeholder="Nobody" value="${esc(st.waitingOn || "")}"></label>
        </div>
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
    } else { st.title = g("#sf-title"); st.project = g("#sf-project").trim(); st.waitingOn = g("#sf-wait").trim(); st.notes = g("#sf-notes"); }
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
      priority: st.priority || "normal", waitingOn: st.waitingOn, top3: st.top3 || null };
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
      if (act === "close") closeSheet();
      else if (act === "open-meeting") openMeeting(sheetState.meetingId);
      else if (act === "copy") { readSheetInputs(); copyText(meetingText(meetingFields(sheetState))).then((ok) => toast(ok ? "Copied. Paste it into Claude for a recap." : "Couldn't copy on this device.")); }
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
  $("#sheet-root").addEventListener("input", (e) => { if (e.target.dataset.sfi) syncDateBox(e.target); });
  $("#sheet-root").addEventListener("input", (e) => {
    if (e.target.id === "sf-notes" && sheetState && sheetState.kind === "meeting") { readSheetInputs(); const box = $("#sf-actions"); if (box) box.innerHTML = actionsPreview(sheetState); }
    if (e.target.id === "sf-wait") { // label switches between Due and Follow up
      const had = !!sheetState.waitingOn; readSheetInputs();
      if (had !== !!sheetState.waitingOn) { const pos = e.target.selectionStart; drawSheet(); const el = $("#sf-wait"); el.focus(); el.setSelectionRange(pos, pos); }
    }
  });
  document.addEventListener("keydown", (e) => {
    if (!sheetState) return;
    if (e.key === "Escape") closeSheet();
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
        <label class="flabel col" for="sf-who">Who<input id="sf-who" class="field" placeholder="Names, separated by commas" value="${esc(st.who || "")}"></label>
        <label class="flabel col" for="sf-agenda">Agenda<textarea id="sf-agenda" class="field" rows="3" placeholder="Topics to cover, one per line">${esc(st.agenda || "")}</textarea></label>
        <label class="flabel col" for="sf-notes">Notes<textarea id="sf-notes" class="field notes-in" rows="6" placeholder="What was said…&#10;AI: Send the revised quote&#10;AI @Mike: Confirm the crane date">${esc(st.notes || "")}</textarea></label>
        <p class="hint">Start a line with <b>AI:</b> and it becomes a to-do when you save. <b>AI @Mike:</b> makes it a to-do waiting on Mike.</p>
        <div id="sf-actions">${actionsPreview(st)}</div>
        <datalist id="dl-projects">${projects().map((p) => `<option value="${esc(p)}">`).join("")}</datalist>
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

  /* ---------- routing ---------- */
  const VIEWS = ["home", "todos", "meetings", "training", "goals"];
  let view = "home";
  function render() {
    document.querySelectorAll(".tabs a").forEach((a) => {
      if (a.dataset.view === view) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
    });
    const a = document.activeElement, fid = a && a.id && $("#view").contains(a) ? a.id : null;
    let s0 = null, s1 = null; if (fid) { try { s0 = a.selectionStart; s1 = a.selectionEnd; } catch (e) {} }
    $("#view").innerHTML = view === "home" ? renderHome() : view === "todos" ? renderTodos() : view === "meetings" ? renderMeetings() : renderSoon(view);
    if (fid) { const el = document.getElementById(fid); if (el) { el.focus({ preventScroll: true }); try { if (s0 != null) el.setSelectionRange(s0, s1); } catch (e) {} } }
    startCore();
  }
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
    if (act === "toggle") toggleDone(id);
    else if (act === "star") toggleStar(id);
    else if (act === "edit") openEditor(id);
    else if (act === "tfilter") { todoFilter = b.dataset.f; store.set("cc-todo-filter", todoFilter); render(); }
    else if (act === "scope") { scope = b.dataset.s; store.set("cc-scope", scope); render(); }
    else if (act === "new") openEditor(null);
    else if (act === "go-todos") location.hash = "#todos";
    else if (act === "medit") openMeeting(id);
    else if (act === "mnew") openMeeting(null);
    else if (act === "mfilter") { meetFilter = b.dataset.f; store.set("cc-meet-filter", meetFilter); render(); }
    else if (act === "brief") { if (brief.on) stopBrief(); else startBrief(); }
  });
  $("#view").addEventListener("keydown", (e) => {
    if ((e.key === "Enter" || e.key === " ") && e.target.dataset && e.target.dataset.act === "brief") { e.preventDefault(); e.target.click(); }
  });
  $("#view").addEventListener("submit", (e) => {
    if (e.target.id === "mqa-form") { e.preventDefault(); const inp = $("#mqa-text"); quickAddMeeting(inp.value); inp.value = ""; const n = $("#mqa-text"); if (n) n.focus(); return; }
    if (e.target.id !== "qa-form") return;
    e.preventDefault(); const inp = $("#qa-text"); quickAdd(inp.value); inp.value = ""; inp.focus();
  });
  $("#view").addEventListener("change", (e) => {
    if (e.target.id === "proj-filter") { projFilter = e.target.value; render(); }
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
  db.onChange(() => render());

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
    $("#theme-btn").setAttribute("aria-label", "Theme: " + t.name.toLowerCase() + ". Tap to change.");
    document.querySelector('meta[name="theme-color"]').setAttribute("content", t.color);
    store.set("cc-theme", t.id);
    coreColor = null; // core picks up the new color
  }
  $("#theme-btn").addEventListener("click", () => {
    const cur = store.get("cc-theme") || "copper";
    const i = THEMES.findIndex((x) => x.id === cur);
    setTheme(THEMES[(i + 1) % THEMES.length].id);
    toast("Theme: " + THEMES[(i + 1) % THEMES.length].name);
  });

  /* ---------- CORE voice briefing (built-in device voice, works offline) ----------
     The device voice doesn't share its sound wave, so the sphere follows each spoken
     word (boundary events) plus a simulated syllable rhythm while a sentence is playing. */
  const synth = window.speechSynthesis || null;
  let brief = { on: false, speaking: false, text: "", upto: 0, token: 0 };
  let syllTimer = 0;
  if (synth) { synth.getVoices(); if ("onvoiceschanged" in synth) synth.onvoiceschanged = () => synth.getVoices(); }
  const clip = (t) => { t = String(t || "").trim().replace(/\s+/g, " "); return t.length > 70 ? t.slice(0, 67).replace(/\s\S*$/, "") + "…" : t; };
  const sayList = (arr) => arr.length < 2 ? arr.join("") : arr.slice(0, -1).join(", ") + " and " + arr[arr.length - 1];
  const plural = (n, one, many) => n === 1 ? "1 " + one : n + " " + (many || one + "s");
  function buildBriefing() {
    const d = now(), h = d.getHours(), t = todayS(), tom = addDaysS(t, 1);
    const all = todos(), open = all.filter(isOpen);
    const day = d.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });
    const L = [];
    if (h >= 17) {
      const done = all.filter((i) => !isOpen(i) && i.doneAt && ymd(new Date(i.doneAt)) === t);
      const carry = open.filter(isToday), next = open.filter((i) => i.due === tom || i.planDay === tom);
      L.push(`Good evening. Here's your wrap-up for ${day}.`);
      L.push(done.length ? `You finished ${plural(done.length, "item")}: ${sayList(done.slice(0, 3).map((i) => clip(i.title)))}${done.length > 3 ? ", and more" : ""}.` : "Nothing was checked off today.");
      if (carry.length) L.push(`${plural(carry.length, "item")} ${carry.length === 1 ? "carries" : "carry"} over, starting with ${clip(carry.slice().sort(sortTodos)[0].title)}.`);
      const noNotes = meetings().filter((m) => m.date === t && mEnd(m) <= d && !String(m.notes || "").trim());
      if (noNotes.length) L.push(`${plural(noNotes.length, "meeting")} from today ${noNotes.length === 1 ? "has" : "have"} no notes yet: ${sayList(noNotes.slice(0, 3).map((m) => clip(m.title)))}.`);
      const tm = meetings().filter((m) => m.date === tom).sort(sortMeet);
      if (tm.length) L.push(`Tomorrow you have ${plural(tm.length, "meeting")}, starting with ${clip(tm[0].title)}${tm[0].time ? " at " + fmtTime(mStart(tm[0])) : ""}.`);
      L.push(next.length ? `Tomorrow you have ${plural(next.length, "item")} lined up: ${sayList(next.slice(0, 3).map((i) => clip(i.title)))}.` : "Nothing is planned for tomorrow yet. Pick your top three before you sign off.");
    } else {
      const top = top3Today(), topOpen = top.filter(isOpen);
      const over = open.filter(isOverdue).sort(sortTodos);
      const due = open.filter((i) => i.due === t);
      const missed = open.filter((i) => !isOverdue(i) && i.planDay && i.planDay < t);
      const wait = open.filter((i) => i.waitingOn && (!i.due || i.due <= addDaysS(t, 2)));
      L.push(`Good ${h < 12 ? "morning" : "afternoon"}. It's ${day}. Here's your briefing.`);
      if (!top.length) L.push("You haven't picked a top three yet.");
      else if (!topOpen.length) L.push("Your top three are all done. Nice work.");
      else L.push(`Your focus${topOpen.length === 1 ? " is" : "es are"}: ${sayList(topOpen.map((i) => clip(i.title)))}.`);
      if (over.length) L.push(`${plural(over.length, "item is", "items are")} overdue: ${sayList(over.slice(0, 3).map((i) => clip(i.title)))}${over.length > 3 ? ", and more" : ""}.`);
      if (missed.length) L.push(`${plural(missed.length, "item")} from an earlier day ${missed.length === 1 ? "is" : "are"} still not done: ${sayList(missed.slice(0, 3).map((i) => clip(i.title)))}.`);
      const planned = open.filter((i) => isToday(i) && !isOverdue(i) && i.due !== t && !missed.includes(i) && i.top3 !== t);
      if (planned.length) L.push(`Also on today's list: ${sayList(planned.slice(0, 3).map((i) => clip(i.title)))}${planned.length > 3 ? ", and more" : ""}.`);
      if (due.length) L.push(`Due today: ${sayList(due.slice(0, 3).map((i) => clip(i.title)))}${due.length > 3 ? ", and more" : ""}.`);
      if (wait.length) L.push(`You're waiting on ${sayList(wait.slice(0, 3).map((i) => i.waitingOn + " for " + clip(i.title)))}.`);
      const ms = meetings().filter((m) => m.date === t && mEnd(m) > d).sort(sortMeet);
      if (ms.length) { const m = ms[0], w = whoList(m);
        L.push(`You have ${plural(ms.length, "meeting")} ${h < 12 ? "today" : "left today"}. ${isLive(m, d) ? "Happening now" : "Next up"}: ${clip(m.title)}${m.time && !isLive(m, d) ? " at " + fmtTime(mStart(m)) : ""}${w.length ? ", with " + sayList(w.slice(0, 3)) : ""}.`); }
      else L.push(h < 12 ? "No meetings on the calendar today." : "No more meetings today.");
      if (!over.length && !missed.length && !due.length) L.push(planned.length || topOpen.length ? "Nothing is overdue." : "Nothing overdue and nothing due today.");
    }
    L.push("Training and goals will join this briefing in a later update.");
    return L;
  }
  function pickVoice() {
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
      u.lang = "en-US"; u.rate = 1; u.pitch = 1;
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

  /* ---------- live clock ---------- */
  let lastMinute = -1;
  function tick() {
    const d = now();
    $("#clock-time").innerHTML = pad(d.getHours()) + ":" + pad(d.getMinutes()) + '<span class="sec">:' + pad(d.getSeconds()) + "</span>";
    $("#clock-date").textContent = d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
    $("#sys-line").textContent = "ONLINE · WK " + isoWeek(d);
    if (d.getMinutes() !== lastMinute) { // refresh countdowns once a minute
      if (lastMinute !== -1 && view === "home") render();
      lastMinute = d.getMinutes();
    }
  }
  setInterval(tick, 1000);
  tick();
  route();
})();
