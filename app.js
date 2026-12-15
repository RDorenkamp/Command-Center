/* =========================================================
   COMMAND CENTER — app code
   Step 2.1: the shell and the look, with SAMPLE data.
   Nothing is saved yet; real data arrives in steps 2.2+.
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
  const CHECK = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 8.5l3 3 6-7"/></svg>';

  /* ---------- SAMPLE DATA (replaced by your real data later) ---------- */
  const sample = {
    top3: [
      { id: 1, title: "Finalize equipment rollout schedule", done: false },
      { id: 2, title: "Review Q1 budget with finance", done: false },
      { id: 3, title: "Call back the shop foreman", done: true },
    ],
    tasksToday: { done: 4, total: 7 },
    meetings: [
      { title: "Field leadership sync", start: atToday(9, 30), mins: 45, where: "Teams", who: "6 attendees" },
      { title: "Vendor demo: telematics", start: atToday(13, 0), mins: 60, where: "Conf room B", who: "4 attendees" },
      { title: "1:1 with ops director", start: atToday(15, 30), mins: 30, where: "Office", who: "2 attendees" },
    ],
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
    weekDone: [6, 9, 4, 7, 5, 0, 0], // to-dos finished, Mon..Sun
    health: [
      { k: "Sleep", v: "7.2", unit: "hr", d: "+0.4", dir: "up", series: [6.1, 6.8, 6.5, 7.4, 6.9, 7.0, 7.2] },
      { k: "Weight", v: "196", unit: "lb", d: "−1.6", dir: "up", series: [198, 197.8, 197.5, 197.6, 196.9, 196.4, 196] },
      { k: "Steps", v: "8.4", unit: "k", d: "−0.9", dir: "down", series: [9.8, 10.2, 7.5, 9.1, 8.8, 9.3, 8.4] },
    ],
    alerts: [
      { type: "over", text: "Submit safety audit report", meta: "Overdue 2 days · Work" },
      { type: "wait", text: "Waiting on Mike: rental quotes", meta: "Follow up today" },
      { type: "wait", text: "Waiting on dentist: appointment time", meta: "Follow up Thu · Personal" },
    ],
    lastBackupDays: 9,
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

  /* ---------- HOME ---------- */
  function renderHome() {
    const d = now(), h = d.getHours();
    const greet = h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
    const openTop = sample.top3.filter((t) => !t.done).length;

    const avgGoal = Math.round(sample.goals.reduce((a, g) => a + g.pct, 0) / sample.goals.length);
    const overdue = sample.alerts.filter((a) => a.type === "over").length;
    const hero = `<section class="panel core-hero span-all">
      <div class="core-wrap"><canvas id="core" aria-hidden="true"></canvas>
        <div class="core-label"><div class="core-name">CORE</div><div class="core-sub">${esc(d.toLocaleDateString("en-US", { weekday: "long" }))} briefing · ready</div></div></div>
      <div class="core-body">
      <p class="hero-greet">${greet}.</p>
      <p class="hero-sub">${openTop ? openTop + " of your top 3 still open" : "Top 3 cleared. Nice work."} · ${sample.meetings.length} meetings today</p>
      <ol class="top3">${sample.top3.map((t, i) => `<li class="${t.done ? "done" : ""}">
        <span class="num">0${i + 1}</span><span class="txt">${esc(t.title)}</span>
        <button class="check" data-act="top3" data-id="${t.id}" aria-label="${t.done ? "Mark not done" : "Mark done"}: ${esc(t.title)}">${CHECK}</button></li>`).join("")}</ol>
      </div>
    </section>`;

    const kpi = (k, v, unit, sub, color) => `<div class="kpi" style="--kc:${color}"><div class="kpi-k">${k}</div><div class="kpi-v">${v}${unit ? `<small>${unit}</small>` : ""}</div><div class="kpi-d">${sub}</div></div>`;
    const kpis = `<section class="kpis span-all" aria-label="Key numbers">
      ${kpi("To-dos", sample.tasksToday.done, "/" + sample.tasksToday.total, "done today", "var(--c1)")}
      ${kpi("Meetings", sample.meetings.length, "", "on today", "var(--c2)")}
      ${kpi("Overdue", overdue, "", overdue ? "needs action" : "all clear", overdue ? "var(--danger)" : "var(--c3)")}
      ${kpi("Training", sample.trainingWeek.done, "/" + sample.trainingWeek.planned, "this week", "var(--c3)")}
      ${kpi("Year 31", avgGoal, "%", "overall", "var(--c5)")}
      ${kpi("Backup", sample.lastBackupDays, "d", "since last", sample.lastBackupDays > 7 ? "var(--warn)" : "var(--c3)")}
    </section>`;

    const balance = panel("Life balance", "YEAR 31 AREAS", radar(sample.balance));

    const upcoming = sample.meetings.filter((m) => m.start.getTime() + m.mins * 6e4 > d.getTime());
    const next = upcoming[0];
    let meetBody;
    if (next) {
      const diff = Math.round((next.start - d) / 6e4);
      const when = diff <= 0 ? "NOW" : diff < 60 ? "T−" + diff + " MIN" : "T−" + Math.floor(diff / 60) + "H " + pad(diff % 60) + "M";
      meetBody = `<div class="meet-time">${when}</div>
        <div class="meet-name">${esc(next.title)}</div>
        <div class="meet-meta">${fmtTime(next.start)} · ${next.mins} min · ${esc(next.where)} · ${esc(next.who)}</div>
        ${upcoming.length > 1 ? `<ul class="later">${upcoming.slice(1).map((m) => `<li><span class="t">${fmtTime(m.start)}</span><span>${esc(m.title)}</span></li>`).join("")}</ul>` : ""}`;
    } else {
      meetBody = `<div class="meet-time">CLEAR</div><div class="meet-meta">No more meetings today.</div>`;
    }
    const meeting = panel("Next meeting", "", meetBody);

    const wo = sample.workout;
    const workout = panel("Today's training", `${sample.trainingWeek.done}/${sample.trainingWeek.planned} THIS WEEK`,
      `<p class="wo-name">${esc(wo.name)}</p><p class="wo-meta">${esc(wo.meta)}</p>
       <ul class="ex-list">${wo.exercises.map((e) => `<li><span>${esc(e.name)}</span><span class="rx">${esc(e.rx)}</span></li>`).join("")}</ul>
       <a class="btn primary block" href="#training">Start workout</a>`);

    const goals = panel("Year 31 goals", "LINE = ON PACE", sample.goals.map((g) => {
      const behind = g.pct < g.pace;
      return `<div class="goal"><div class="goal-row"><span class="goal-name">${esc(g.name)}<span class="goal-area">${g.area}</span></span><span class="goal-pct">${g.pct}%</span></div>
        <div class="bar ${g.area === "personal" ? "personal" : ""}"><i style="width:${g.pct}%"></i><span class="pace" style="left:${g.pace}%"></span></div>
        <div class="goal-note ${behind ? "behind" : ""}">${behind ? "Behind pace by " + (g.pace - g.pct) + " pts" : "On or ahead of pace"}</div></div>`;
    }).join(""));

    const daysSoFarIdx = (now().getDay() + 6) % 7;
    const total = sample.weekDone.filter((v, i) => i <= daysSoFarIdx).reduce((a, b) => a + b, 0);
    const daysSoFar = (now().getDay() + 6) % 7 + 1;
    const chart = panel("Output", "TO-DOS FINISHED · THIS WEEK", weekChart(sample.weekDone) +
      `<div class="chart-sum"><span>Total <b>${total}</b></span><span>Daily avg <b>${(total / daysSoFar).toFixed(1)}</b></span><span>Best <b>${Math.max(...sample.weekDone.filter((v, i) => i <= daysSoFarIdx))}</b></span></div>`);

    const health = panel("Health", "7-DAY TREND", `<div class="readouts">${sample.health.map((m, i) => `<div class="readout">
      <div class="ro-k">${esc(m.k)}</div><div class="ro-v">${esc(m.v)}<small>${esc(m.unit)}</small></div>
      <div class="ro-d ${m.dir}">${esc(m.d)} <span style="color:var(--muted)">7d</span></div>${sparkline(m.series, ["var(--c2)", "var(--c3)", "var(--c4)"][i])}</div>`).join("")}</div>`);

    const alerts = panel("Alerts", `${sample.alerts.length} ACTIVE`, `<ul class="alerts">${sample.alerts.map((a) =>
      `<li class="${a.type}"><span class="dot" aria-hidden="true"></span><span>${esc(a.text)}<span class="a-meta">${esc(a.meta)}</span></span></li>`).join("")}</ul>`);

    const bk = sample.lastBackupDays;
    const system = panel("System", "", `<div class="sys">
      <div class="sys-item"><div class="ro-k">Sync</div><div class="ro-v warn">Not set up</div><div class="ro-d" style="color:var(--muted)">Arrives in phase 3</div></div>
      <div class="sys-item"><div class="ro-k">Last backup</div><div class="ro-v ${bk > 7 ? "warn" : "ok"}">${bk} days ago</div><div class="ro-d" style="color:var(--muted)">${bk > 7 ? "Reminder will show" : "All good"}</div></div>
    </div>`);

    return `<div class="grid">${hero}${kpis}${meeting}${workout}${goals}${balance}${chart}${health}${alerts}${system}</div>`;
  }

  /* ---------- other sections: placeholders until their build step ---------- */
  const SOON = {
    todos: { step: "2.2", title: "To-dos", desc: "Your Field Book to-do features, rebuilt for this app.", items: ["Quick capture from the + button", "Due dates and a High flag", "Projects and \"waiting on\" a person", "Plan-a-day chips"] },
    meetings: { step: "2.3", title: "Meetings", desc: "Meeting notes that turn action items into to-dos.", items: ["Date, attendees and agenda", "Notes with AI: lines that become to-dos", "Upcoming meetings on Home"] },
    training: { step: "2.4", title: "Training", desc: "Workout plan and logging, built for the iPad.", items: ["Training mode with big buttons", "Set-by-set logging", "Last-time numbers", "Progress charts"] },
    goals: { step: "2.5", title: "Year 31 goals", desc: "Your Year 31 goals, habits and health numbers.", items: ["Goal progress rings with pace line", "Habit streaks", "Health numbers you log"] },
  };
  function renderSoon(key) {
    const s = SOON[key];
    return `<section class="panel soon"><div class="code">MODULE OFFLINE · BUILD STEP ${s.step}</div>
      <h2>${esc(s.title)}</h2><p>${esc(s.desc)}</p><ul>${s.items.map((i) => `<li>${esc(i)}</li>`).join("")}</ul></section>`;
  }

  /* ---------- routing ---------- */
  const VIEWS = ["home", "todos", "meetings", "training", "goals"];
  let view = "home";
  function render() {
    document.querySelectorAll(".tabs a").forEach((a) => {
      if (a.dataset.view === view) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
    });
    $("#view").innerHTML = view === "home" ? renderHome() : renderSoon(view);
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
    if (b.dataset.act === "top3") {
      const t = sample.top3.find((x) => String(x.id) === b.dataset.id);
      if (t) { t.done = !t.done; render(); }
    }
  });
  let toastTimer;
  function toast(msg) {
    const t = $("#toast"); t.textContent = msg; t.hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, 3000);
  }
  $("#fab").addEventListener("click", () => toast("Quick capture comes online in step 2.2."));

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

  /* ---------- the CORE: a slowly turning sphere of linked particles ---------- */
  let coreRaf = 0, coreAngle = 0, coreColor = null, coreNet = null;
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
      const R = Math.min(w, h) * 0.32, cx = w / 2, cy = h / 2 - 24;
      const ca = Math.cos(coreAngle), sa = Math.sin(coreAngle), tilt = 0.35, ct = Math.cos(tilt), st = Math.sin(tilt);
      const P = coreNet.pts.map(([x, y, z]) => {
        const x1 = x * ca + z * sa, z1 = -x * sa + z * ca;      // spin
        const y2 = y * ct - z1 * st, z2 = y * st + z1 * ct;     // tilt
        return [cx + x1 * R, cy + y2 * R, z2];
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
      if (!reduceMotion && !document.hidden) { coreAngle += 0.0025; coreRaf = requestAnimationFrame(frame); }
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
