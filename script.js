(() => {
  "use strict";

  /* ---------- Mobile navigation ---------- */
  const toggle = document.querySelector(".nav-toggle");
  const nav = document.getElementById("site-nav");

  const setNav = (open) => {
    toggle.setAttribute("aria-expanded", String(open));
    nav.classList.toggle("is-open", open);
  };

  toggle.addEventListener("click", () => setNav(toggle.getAttribute("aria-expanded") !== "true"));
  nav.addEventListener("click", (e) => { if (e.target.closest("a")) setNav(false); });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && nav.classList.contains("is-open")) {
      setNav(false);
      toggle.focus();
    }
  });

  /* ---------- Footer year ---------- */
  const year = document.querySelector("[data-year]");
  if (year) year.textContent = String(new Date().getFullYear());

  /* ---------- Practice tufting canvas ---------- */
  const pad = document.getElementById("tuftpad");
  if (pad) initTuftPad(pad);

  function initTuftPad(root) {
    const canvas = root.querySelector("canvas");
    const ctx = canvas.getContext("2d");
    const clearBtn = root.querySelector("[data-tuft-clear]");
    const status = root.querySelector(".tuftpad-status");
    const SIZE = 480;
    const CELL = 16;
    const N = SIZE / CELL;
    const CLOTH = "#EFEFEF";
    const LINE = "#D7D7D7";

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = SIZE * dpr;
    canvas.height = SIZE * dpr;
    ctx.scale(dpr, dpr);

    const cells = new Array(N * N).fill(null);
    let colour = root.querySelector('input[name="yarn"]:checked').value;
    let cursor = { x: Math.floor(N / 2), y: Math.floor(N / 2) };
    let showCursor = false;
    let celebrated = false;

    // Flower stencil echoing the logo: five petals around a centre.
    const cx = SIZE / 2, cy = SIZE / 2;
    const petals = Array.from({ length: 5 }, (_, i) => {
      const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
      return { x: cx + Math.cos(a) * 118, y: cy + Math.sin(a) * 118, r: 74 };
    });
    const centre = { x: cx, y: cy, r: 76 };
    const inShape = (px, py) =>
      [centre, ...petals].some((c) => (px - c.x) ** 2 + (py - c.y) ** 2 <= c.r ** 2);

    const stencilCells = [];
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        if (inShape(x * CELL + CELL / 2, y * CELL + CELL / 2)) stencilCells.push(y * N + x);
      }
    }
    const stencilSet = new Set(stencilCells);

    function rng(seed) {
      let s = seed * 9301 + 49297;
      return () => {
        s = (s * 9301 + 49297) % 233280;
        return s / 233280;
      };
    }

    function shade(hex, amt) {
      const n = parseInt(hex.slice(1), 16);
      const c = (v) => Math.max(0, Math.min(255, v + amt));
      const r = c(n >> 16), g = c((n >> 8) & 255), b = c(n & 255);
      return `rgb(${r},${g},${b})`;
    }

    function drawCloth() {
      ctx.fillStyle = CLOTH;
      ctx.fillRect(0, 0, SIZE, SIZE);
      ctx.strokeStyle = LINE;
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = 0; i <= SIZE; i += 8) {
        ctx.moveTo(i + 0.5, 0); ctx.lineTo(i + 0.5, SIZE);
        ctx.moveTo(0, i + 0.5); ctx.lineTo(SIZE, i + 0.5);
      }
      ctx.stroke();
    }

    // Trace only the outer edge of the petal union, as a dashed marker line.
    const outline = [];
    const shapes = [...petals, centre];
    shapes.forEach((c, idx) => {
      const steps = Math.round((2 * Math.PI * c.r) / 3);
      for (let s = 0; s < steps; s++) {
        const a = (s / steps) * Math.PI * 2;
        const px = c.x + Math.cos(a) * c.r, py = c.y + Math.sin(a) * c.r;
        const covered = shapes.some((o, j) => j !== idx && (px - o.x) ** 2 + (py - o.y) ** 2 < (o.r - 1) ** 2);
        if (!covered && s % 4 < 2) outline.push([px, py]);
      }
    });

    function drawStencil() {
      ctx.fillStyle = "#000000";
      outline.forEach(([px, py]) => ctx.fillRect(px - 1, py - 1, 2.5, 2.5));
    }

    function drawTuft(i, hex) {
      const x = (i % N) * CELL, y = Math.floor(i / N) * CELL;
      const r = rng(i + 1);
      ctx.fillStyle = shade(hex, -18);
      ctx.fillRect(x - 1, y - 1, CELL + 2, CELL + 2);
      for (let k = 0; k < 5; k++) {
        ctx.beginPath();
        ctx.fillStyle = shade(hex, Math.round((r() - 0.4) * 40));
        ctx.arc(x + 3 + r() * (CELL - 6), y + 3 + r() * (CELL - 6), 3 + r() * 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    function render() {
      drawCloth();
      drawStencil();
      cells.forEach((c, i) => { if (c) drawTuft(i, c); });
      if (showCursor) {
        ctx.save();
        ctx.lineWidth = 2;
        ctx.strokeStyle = "#000000";
        ctx.strokeRect(cursor.x * CELL + 1, cursor.y * CELL + 1, CELL - 2, CELL - 2);
        ctx.restore();
      }
    }

    function updateStatus() {
      const filled = cells.some(Boolean);
      clearBtn.disabled = !filled;
      const done = stencilCells.filter((i) => cells[i]).length;
      const pct = Math.round((done / stencilCells.length) * 100);
      if (!filled) {
        status.textContent = "";
      } else if (pct >= 85 && !celebrated) {
        celebrated = true;
        status.textContent = "Lovely flower. In the studio you'd now trim it and take it home.";
      } else if (!celebrated) {
        status.textContent = `Stencil ${pct}% filled.`;
      }
    }

    function tuftAt(gx, gy, radius) {
      let changed = false;
      for (let dy = -radius; dy <= radius; dy++) {
        for (let dx = -radius; dx <= radius; dx++) {
          if (dx * dx + dy * dy > radius * radius + 0.5) continue;
          const x = gx + dx, y = gy + dy;
          if (x < 0 || y < 0 || x >= N || y >= N) continue;
          const i = y * N + x;
          if (cells[i] !== colour) {
            cells[i] = colour;
            drawTuft(i, colour);
            changed = true;
          }
        }
      }
      return changed;
    }

    function toGrid(e) {
      const rect = canvas.getBoundingClientRect();
      const scale = SIZE / rect.width;
      return {
        x: Math.floor(((e.clientX - rect.left) * scale) / CELL),
        y: Math.floor(((e.clientY - rect.top) * scale) / CELL),
      };
    }

    /* Tufting gun: the needle tip follows the pointer. The body leans and
       mirrors so it stays inside the frame near the edges. */
    const stage = root.querySelector(".tuftpad-stage");
    const gun = root.querySelector(".gun");
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
    const tip = { x: SIZE / 2, y: SIZE / 2 };
    let side = 1;      // 1: body to the right of the needle, -1: to the left
    let sideNow = 1;   // eased towards `side`
    let frame = 0;
    let burst = 0;

    function paintGun() {
      frame = 0;
      sideNow = calm.matches || Math.abs(side - sideNow) < 0.02 ? side : sideNow + (side - sideNow) * 0.28;
      const lean = 18 - 50 * (tip.y / SIZE);
      gun.setAttribute("transform", `translate(${tip.x} ${tip.y}) scale(${sideNow} 1) rotate(${lean})`);
      if (sideNow !== side) frame = requestAnimationFrame(paintGun);
    }

    function moveGun(x, y) {
      tip.x = Math.min(SIZE, Math.max(0, x));
      tip.y = Math.min(SIZE, Math.max(0, y));
      if (tip.x > SIZE * 0.58) side = -1;
      else if (tip.x < SIZE * 0.42) side = 1;
      if (!frame) frame = requestAnimationFrame(paintGun);
    }

    function gunToPointer(e) {
      const rect = canvas.getBoundingClientRect();
      const scale = SIZE / rect.width;
      moveGun((e.clientX - rect.left) * scale, (e.clientY - rect.top) * scale);
    }

    const gunToCell = () => moveGun((cursor.x + 0.5) * CELL, (cursor.y + 0.5) * CELL);

    function runGun(on) {
      clearTimeout(burst);
      gun.classList.toggle("is-tufting", on);
    }

    // Keyboard tufts are single stitches, so run the gun briefly for each.
    function pulseGun() {
      runGun(true);
      burst = setTimeout(() => runGun(false), 220);
    }

    const threadGun = () => stage.style.setProperty("--yarn", colour);

    let drawing = false;
    let last = null;

    canvas.addEventListener("pointerdown", (e) => {
      if (e.button !== 0 || !e.isPrimary) return;
      drawing = true;
      if (showCursor) { showCursor = false; render(); }
      canvas.setPointerCapture(e.pointerId);
      gunToPointer(e);
      runGun(true);
      last = toGrid(e);
      tuftAt(last.x, last.y, 1);
      updateStatus();
    });

    canvas.addEventListener("pointermove", (e) => {
      if (!e.isPrimary) return;
      gunToPointer(e);
      if (!drawing) return;
      const p = toGrid(e);
      const steps = Math.max(Math.abs(p.x - last.x), Math.abs(p.y - last.y), 1);
      for (let s = 1; s <= steps; s++) {
        tuftAt(
          Math.round(last.x + ((p.x - last.x) * s) / steps),
          Math.round(last.y + ((p.y - last.y) * s) / steps),
          1
        );
      }
      last = p;
      updateStatus();
    });

    const stop = (e) => {
      if (!e.isPrimary) return;
      drawing = false;
      last = null;
      runGun(false);
    };
    canvas.addEventListener("pointerup", stop);
    canvas.addEventListener("pointercancel", stop);

    canvas.addEventListener("focus", () => {
      // Only keyboard focus needs the cell marker; the gun is enough for pointers.
      if (!canvas.matches(":focus-visible")) return;
      showCursor = true;
      gunToCell();
      render();
    });
    canvas.addEventListener("blur", () => { showCursor = false; render(); });

    canvas.addEventListener("keydown", (e) => {
      const moves = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
      if (moves[e.key]) {
        e.preventDefault();
        const [dx, dy] = moves[e.key];
        cursor = { x: Math.min(N - 1, Math.max(0, cursor.x + dx)), y: Math.min(N - 1, Math.max(0, cursor.y + dy)) };
        gunToCell();
        if (e.shiftKey) { tuftAt(cursor.x, cursor.y, 0); pulseGun(); }
        showCursor = true;
        render();
        updateStatus();
      } else if (e.key === " " || e.key === "Enter") {
        e.preventDefault();
        gunToCell();
        tuftAt(cursor.x, cursor.y, 0);
        pulseGun();
        render();
        updateStatus();
        const inside = stencilSet.has(cursor.y * N + cursor.x);
        if (!celebrated) status.textContent += inside ? "" : " That one's outside the stencil.";
      }
    });

    root.querySelectorAll('input[name="yarn"]').forEach((input) => {
      input.addEventListener("change", () => { colour = input.value; threadGun(); });
    });

    clearBtn.addEventListener("click", () => {
      cells.fill(null);
      celebrated = false;
      render();
      updateStatus();
      canvas.focus();
    });

    threadGun();
    render();
    paintGun();
  }

  /* ---------- Booking form ---------- */
  const form = document.getElementById("book");
  if (!form) return;

  const planSelect = form.querySelector("#f-plan");
  const dateInput = form.querySelector("#f-date");
  const statusEl = form.querySelector(".form-status");
  const submitBtn = form.querySelector('button[type="submit"]');

  const today = new Date();
  const iso = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  dateInput.min = iso(today);

  document.querySelectorAll("[data-plan]").forEach((link) => {
    link.addEventListener("click", () => {
      planSelect.value = link.dataset.plan;
      clearError(planSelect);
    });
  });

  const messages = {
    name: "Tell us your name so we know who's coming.",
    phone: "Enter a phone number with at least 10 digits.",
    plan: "Choose the kind of session you'd like.",
    people: "Enter how many people are coming (1 to 30).",
    date: "Pick a date from today onwards.",
  };

  function showError(field, msg) {
    field.setAttribute("aria-invalid", "true");
    field.setAttribute("aria-describedby", `${field.id}-err`);
    document.getElementById(`${field.id}-err`).textContent = msg;
  }

  function clearError(field) {
    field.removeAttribute("aria-invalid");
    const err = document.getElementById(`${field.id}-err`);
    if (err) err.textContent = "";
  }

  function validate(field) {
    if (!messages[field.name]) return true;
    const value = field.value.trim();
    let ok = field.checkValidity() && value !== "";
    if (field.name === "phone") ok = ok && value.replace(/\D/g, "").length >= 10;
    if (ok) clearError(field); else showError(field, messages[field.name]);
    return ok;
  }

  form.querySelectorAll("input, select").forEach((field) => {
    field.addEventListener("blur", () => { if (field.value) validate(field); });
    field.addEventListener("input", () => { if (field.getAttribute("aria-invalid")) validate(field); });
  });

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    statusEl.className = "form-status";
    statusEl.textContent = "";

    const fields = [...form.querySelectorAll("input[name], select[name]")];
    const invalid = fields.filter((f) => !validate(f));
    if (invalid.length) {
      statusEl.classList.add("is-error");
      statusEl.textContent = `Please fix ${invalid.length === 1 ? "the highlighted field" : `${invalid.length} highlighted fields`} to send your request.`;
      invalid[0].focus();
      return;
    }

    const data = Object.fromEntries(new FormData(form));
    const date = new Date(`${data.date}T00:00:00`).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
    const text = [
      "Hi Tufting Tales! I'd like to book a session.",
      `Name: ${data.name}`,
      `Phone: ${data.phone}`,
      `Session: ${data.plan}`,
      `People: ${data.people}`,
      `Preferred date: ${date}`,
      data.idea ? `Design idea: ${data.idea}` : "",
    ].filter(Boolean).join("\n");

    const number = (form.dataset.whatsapp || "").replace(/\D/g, "");
    const url = `https://wa.me/${number}?text=${encodeURIComponent(text)}`;

    submitBtn.classList.add("is-loading");
    submitBtn.setAttribute("aria-disabled", "true");
    const win = window.open(url, "_blank");
    if (win) win.opener = null;

    submitBtn.classList.remove("is-loading");
    submitBtn.removeAttribute("aria-disabled");
    statusEl.classList.add("is-success");
    statusEl.textContent = win
      ? "Your booking request is ready in WhatsApp. Press send there and we'll confirm your slot."
      : "Your browser blocked the WhatsApp window. Allow pop-ups for this site and send again.";
  });
})();
