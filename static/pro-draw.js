/* ===========================================================================
   Pro Drawing Mode — Workspace
   =========================================================================== */

(() => {
  "use strict";

  

  /* ============================ Config =================================== */
  const ART_W = 1600, ART_H = 1200;
  const MAX_UNDO = 15, MAX_LAYERS = 12;
  const MIN_ZOOM = 0.1, MAX_ZOOM = 8;
  const THUMB_W = 56, THUMB_H = 42;

  const PALETTE = [
    "#000000","#444444","#888888","#cccccc","#ffffff","#5b4ee6","#2d9cdb","#27ae60",
    "#f2c94c","#f2994a","#eb5757","#9b51e0","#6d4c41","#ff8a80","#80deea","#aed581",
  ];

 const BRUSHES = [
  { id:"pen", name:"Pen", size:10, hardness:1.0, opacity:1.0, flow:1.0, spacing:0.12, pSize:0.9, pAlpha:0.0, jitter:0, composite:"source-over" },
  { id:"pencil", name:"Pencil", size:6, hardness:0.7, opacity:0.5, flow:0.6, spacing:0.3, pSize:0.4, pAlpha:0.6, jitter:0.4, composite:"source-over" },
  { id:"marker", name:"Marker", size:28, hardness:0.85, opacity:0.4, flow:0.45, spacing:0.18, pSize:0.15, pAlpha:0.0, jitter:0, composite:"multiply" },
  { id:"brush", name:"Brush", size:24, hardness:0.4, opacity:0.9, flow:0.85, spacing:0.09, pSize:1.0, pAlpha:0.4, jitter:0.05, composite:"source-over" },
  { id:"airbrush", name:"Airbrush", size:50, hardness:0.0, opacity:0.08, flow:0.25, spacing:0.06, pSize:0.2, pAlpha:1.0, jitter:0.2, composite:"source-over" },
  { id:"ink", name:"Ink", size:16, hardness:1.0, opacity:1.0, flow:1.0, spacing:0.07, pSize:1.0, pAlpha:0.0, jitter:0, composite:"source-over" },
  { id:"watercolor", name:"Watercolor", size:42, hardness:0.15, opacity:0.1, flow:0.35, spacing:0.2, pSize:0.5, pAlpha:0.7, jitter:0.2, composite:"multiply" },
  { id:"eraser", name:"Eraser", size:32, hardness:0.9, opacity:1.0, flow:1.0, spacing:0.1, pSize:0.5, pAlpha:0.0, jitter:0, composite:"destination-out", eraser:true },
  { id:"calligraphy", name:"Calligraphy", size:20, hardness:1.0, opacity:1.0, flow:1.0, spacing:0.07, pSize:0.8, pAlpha:0.0, jitter:0, composite:"source-over", squash:0.25, angle:-0.7 },
  { id:"sketch", name:"Sketch", size:5, hardness:0.85, opacity:0.35, flow:0.55, spacing:0.35, pSize:0.3, pAlpha:0.7, jitter:1.0, composite:"source-over" },
];

  /* ============================ DOM ====================================== */
  const $ = (id) => document.getElementById(id);
  const overlay = $("pro-draw");
  const viewCanvas = $("pd-view-canvas");
  const viewport = overlay.querySelector(".pd-viewport");
  const viewCtx = viewCanvas.getContext("2d");
  const nav = $("pd-nav"), navCtx = nav.getContext("2d");

  /* ============================ Layers =================================== */
  function makeLayer(name) {
    const c = document.createElement("canvas");
    c.width = ART_W; c.height = ART_H;
    const t = document.createElement("canvas");
    t.width = THUMB_W; t.height = THUMB_H;
    t.className = "pd-layer-thumb";
    return { canvas: c, ctx: c.getContext("2d"), thumb: t,
             name, visible: true, opacity: 1, blend: "source-over" };
  }

  let layers = [], active = 0, layerCounter = 1;
  const act = () => layers[active];

  function resetLayers() {
    layers = [makeLayer("Layer 1")];
    layerCounter = 1; active = 0;
    rebuildLayerUI();
  }

  function composite(ctx, w = ART_W, h = ART_H) {
    ctx.save();
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, w, h);
    for (const L of layers) {
      if (!L.visible || L.opacity === 0) continue;
      ctx.globalAlpha = L.opacity;
      ctx.globalCompositeOperation = L.blend;
      ctx.drawImage(L.canvas, 0, 0, w, h);
    }
    ctx.restore();
  }

  function updateThumb(L) {
    const tc = L.thumb.getContext("2d");
    tc.clearRect(0, 0, THUMB_W, THUMB_H);
    tc.drawImage(L.canvas, 0, 0, THUMB_W, THUMB_H);
  }

  function rebuildLayerUI() {
    const list = $("pd-layer-list");
    list.innerHTML = "";
    [...layers].reverse().forEach((L, rev) => {
      const idx = layers.length - 1 - rev;
      const row = document.createElement("div");
      row.className = "pd-layer" + (idx === active ? " active" : "");

      const eye = document.createElement("button");
      eye.className = "pd-layer-eye";
      eye.textContent = L.visible ? "On" : "Off";
      eye.title = "Show / hide layer";
      eye.addEventListener("click", (e) => {
        e.stopPropagation();
        L.visible = !L.visible;
        rebuildLayerUI(); requestRender();
      });

      updateThumb(L);

      const name = document.createElement("span");
      name.className = "pd-layer-name";
      name.textContent = L.name;
      name.title = "Double-click to rename";
      name.addEventListener("dblclick", (e) => {
        e.stopPropagation();
        const n = prompt("Layer name:", L.name);
        if (n) { L.name = n.slice(0, 24); rebuildLayerUI(); }
      });

      row.append(eye, L.thumb, name);
      row.addEventListener("click", () => { active = idx; syncActiveLayerControls(); rebuildLayerUI(); });
      list.appendChild(row);
    });
    syncActiveLayerControls();
    updateStatus();
  }

  function syncActiveLayerControls() {
    const L = act(); if (!L) return;
    $("pd-layer-opacity").value = Math.round(L.opacity * 100);
    $("pd-layer-opacity-label").textContent = Math.round(L.opacity * 100) + "%";
    $("pd-layer-blend").value = L.blend;
  }

  $("pd-layer-opacity").addEventListener("input", (e) => {
    act().opacity = Number(e.target.value) / 100;
    $("pd-layer-opacity-label").textContent = e.target.value + "%";
    requestRender();
  });
  $("pd-layer-blend").addEventListener("change", (e) => {
    act().blend = e.target.value; requestRender();
  });

  $("pd-layer-add").addEventListener("click", () => {
    if (layers.length >= MAX_LAYERS) return alert("Max " + MAX_LAYERS + " layers.");
    layers.splice(active + 1, 0, makeLayer("Layer " + (++layerCounter)));
    active++; clearHistory(); rebuildLayerUI(); requestRender();
  });

  $("pd-layer-dup").addEventListener("click", () => {
    if (layers.length >= MAX_LAYERS) return alert("Max " + MAX_LAYERS + " layers.");
    const src = act(), copy = makeLayer(src.name + " copy");
    copy.ctx.drawImage(src.canvas, 0, 0);
    copy.opacity = src.opacity; copy.blend = src.blend;
    layers.splice(active + 1, 0, copy);
    active++; clearHistory(); rebuildLayerUI(); requestRender();
  });

  $("pd-layer-merge").addEventListener("click", () => {
    if (active === 0) return alert("No layer below to merge into.");
    const top = act(), below = layers[active - 1];
    below.ctx.save();
    below.ctx.globalAlpha = top.opacity;
    below.ctx.globalCompositeOperation = top.blend;
    below.ctx.drawImage(top.canvas, 0, 0);
    below.ctx.restore();
    layers.splice(active, 1); active--;
    clearHistory(); rebuildLayerUI(); requestRender();
  });

  $("pd-layer-up").addEventListener("click", () => moveLayer(+1));
  $("pd-layer-down").addEventListener("click", () => moveLayer(-1));
  function moveLayer(dir) {
    const j = active + dir;
    if (j < 0 || j >= layers.length) return;
    [layers[active], layers[j]] = [layers[j], layers[active]];
    active = j; clearHistory(); rebuildLayerUI(); requestRender();
  }

  $("pd-layer-clear").addEventListener("click", () => {
    pushUndo(); act().ctx.clearRect(0, 0, ART_W, ART_H);
    rebuildLayerUI(); requestRender();
  });

  $("pd-layer-del").addEventListener("click", () => {
    if (layers.length === 1) return alert("Can't delete the last layer.");
    if (!confirm(`Delete "${act().name}"?`)) return;
    layers.splice(active, 1);
    active = Math.min(active, layers.length - 1);
    clearHistory(); rebuildLayerUI(); requestRender();
  });

  $("pd-import").addEventListener("click", () => $("pd-import-input").click());
  $("pd-import-input").addEventListener("change", (e) => {
    const file = e.target.files[0]; e.target.value = "";
    if (!file || !["image/png","image/jpeg"].includes(file.type)) return;
    if (layers.length >= MAX_LAYERS) return alert("Max layers reached.");
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(img.src);
      const L = makeLayer("Image");
      const s = Math.min(ART_W / img.width, ART_H / img.height);
      L.ctx.drawImage(img, (ART_W - img.width*s)/2, (ART_H - img.height*s)/2,
                      img.width*s, img.height*s);
      layers.splice(active + 1, 0, L); active++;
      clearHistory(); rebuildLayerUI(); requestRender();
    };
    img.src = URL.createObjectURL(file);
  });


  /* ============================ Engine state ============================= */
  let brush = BRUSHES[0];
  let brushSize = 12;
  let brushOpacityMul = 1;
  let color = "#5b4ee6";
  let zoom = 1, offX = 0, offY = 0;
  const pointers = new Map();
  let stroke = null, panMode = false, pinch = null;
  const undoStack = [], redoStack = [];
  let needsRender = false;

  function resizeView() {
    const dpr = window.devicePixelRatio || 1;
    const r = viewport.getBoundingClientRect();
    viewCanvas.width = Math.round(r.width * dpr);
    viewCanvas.height = Math.round(r.height * dpr);
    viewCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    requestRender();
  }

  function fitView() {
    const r = viewport.getBoundingClientRect();
    zoom = Math.min(r.width / ART_W, r.height / ART_H) * 0.95;
    offX = (r.width - ART_W * zoom) / 2;
    offY = (r.height - ART_H * zoom) / 2;
    requestRender();
  }

  function requestRender() {
    if (needsRender) return;
    needsRender = true;
    requestAnimationFrame(() => {
      needsRender = false;
      const r = viewport.getBoundingClientRect();
      viewCtx.clearRect(0, 0, r.width, r.height);
      viewCtx.save();
      viewCtx.translate(offX, offY);
      viewCtx.scale(zoom, zoom);
      viewCtx.imageSmoothingEnabled = zoom < 1;
      viewCtx.shadowColor = "rgba(0,0,0,.45)";
      viewCtx.shadowBlur = 10 / zoom;
      composite(viewCtx);
      viewCtx.restore();
      $("pd-zoom-label").textContent = Math.round(zoom * 100) + "%";
      renderNavigator();
    });
  }

  function renderNavigator() {
    navCtx.fillStyle = "#222";
    navCtx.fillRect(0, 0, nav.width, nav.height);
    const s = Math.min(nav.width / ART_W, nav.height / ART_H);
    const w = ART_W * s, h = ART_H * s;
    const x = (nav.width - w) / 2, y = (nav.height - h) / 2;
    navCtx.save();
    navCtx.translate(x, y); navCtx.scale(s, s);
    composite(navCtx);
    navCtx.restore();
    const r = viewport.getBoundingClientRect();
    navCtx.strokeStyle = "#e53935"; navCtx.lineWidth = 1.5;
    navCtx.strokeRect(x + (-offX / zoom) * s, y + (-offY / zoom) * s,
                      (r.width / zoom) * s, (r.height / zoom) * s);
  }

  function toArt(e) {
    const r = viewCanvas.getBoundingClientRect();
    return { x: (e.clientX - r.left - offX) / zoom, y: (e.clientY - r.top - offY) / zoom };
  }

  function stamp(x, y, pressure) {
    const b = brush, ctx = act().ctx;
    const p = Math.max(pressure, 0.05);
    const size = brushSize * (1 - b.pSize + b.pSize * p);
    const alpha = b.opacity * brushOpacityMul * (1 - b.pAlpha + b.pAlpha * p) * b.flow;
    if (size < 0.4) return;
    const jx = (Math.random() - 0.5) * b.jitter * size;
    const jy = (Math.random() - 0.5) * b.jitter * size;
    ctx.save();
    ctx.globalCompositeOperation = b.composite;
    ctx.globalAlpha = alpha;
    ctx.translate(x + jx, y + jy);
    if (b.angle) ctx.rotate(b.angle);
    if (b.squash) ctx.scale(1, b.squash);
    const col = b.eraser ? "#000" : color, rad = size / 2;
    if (b.hardness >= 0.95) {
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.arc(0, 0, rad, 0, Math.PI * 2); ctx.fill();
    } else {
      const g = ctx.createRadialGradient(0, 0, rad * b.hardness, 0, 0, rad);
      g.addColorStop(0, col);
      g.addColorStop(1, b.eraser ? "rgba(0,0,0,0)" : hexToTransparent(col));
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(0, 0, rad, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  function hexToTransparent(hex) {
    const n = parseInt(hex.slice(1), 16);
    return `rgba(${(n>>16)&255},${(n>>8)&255},${n&255},0)`;
  }

  function strokeStart(e) {
    if (!act().visible) return;
    pushUndo();
    const pt = toArt(e);
    stroke = { sx: pt.x, sy: pt.y, rest: 0, lastPressure: pressureOf(e) };
    stamp(pt.x, pt.y, stroke.lastPressure);
    requestRender();
  }

  function strokeMove(e) {
    if (!stroke) return;
    const events = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
    const SMOOTH = 0.35;
    for (const ev of events) {
      const raw = toArt(ev), pr = pressureOf(ev);
      const nx = stroke.sx + (raw.x - stroke.sx) * SMOOTH;
      const ny = stroke.sy + (raw.y - stroke.sy) * SMOOTH;
      const dx = nx - stroke.sx, dy = ny - stroke.sy;
      const dist = Math.hypot(dx, dy);
      const step = Math.max(brushSize * brush.spacing, 0.6);
      let trav = stroke.rest;
      while (trav + step <= dist) {
        trav += step;
        const t = trav / dist;
        stamp(stroke.sx + dx*t, stroke.sy + dy*t,
              stroke.lastPressure + (pr - stroke.lastPressure) * t);
      }
      stroke.rest = (dist - trav) % step;
      stroke.sx = nx; stroke.sy = ny; stroke.lastPressure = pr;
    }
    requestRender();
  }

  function strokeEnd() {
    if (stroke) { updateThumb(act()); }
    stroke = null;
  }

  function pressureOf(e) {
    return (e.pointerType === "pen" && e.pressure > 0) ? e.pressure : 0.6;
  }

  const snap = (i) => ({ idx: i, data: layers[i].ctx.getImageData(0, 0, ART_W, ART_H) });

  function pushUndo() {
    undoStack.push(snap(active));
    if (undoStack.length > MAX_UNDO) undoStack.shift();
    redoStack.length = 0; updateHistoryButtons();
  }
  function undo() {
    const s = undoStack.pop(); if (!s || !layers[s.idx]) return;
    redoStack.push(snap(s.idx));
    layers[s.idx].ctx.putImageData(s.data, 0, 0);
    updateThumb(layers[s.idx]); updateHistoryButtons(); requestRender();
  }
  function redo() {
    const s = redoStack.pop(); if (!s || !layers[s.idx]) return;
    undoStack.push(snap(s.idx));
    layers[s.idx].ctx.putImageData(s.data, 0, 0);
    updateThumb(layers[s.idx]); updateHistoryButtons(); requestRender();
  }
  function clearHistory() { undoStack.length = redoStack.length = 0; updateHistoryButtons(); }
  function updateHistoryButtons() {
    $("pd-undo").disabled = !undoStack.length;
    $("pd-redo").disabled = !redoStack.length;
  }

  viewCanvas.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    viewCanvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 2) {
      if (stroke) { strokeEnd(); undo(); redoStack.length = 0; updateHistoryButtons(); }
      pinch = startPinch();
    } else if (pointers.size === 1) {
      if (panMode && e.pointerType !== "pen")
        pinch = { panOnly: true, x: e.clientX, y: e.clientY, offX, offY };
      else strokeStart(e);
    }
  });

  viewCanvas.addEventListener("pointermove", (e) => {
    if (!pointers.has(e.pointerId)) return;
    e.preventDefault();
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch && pinch.panOnly) {
      offX = pinch.offX + (e.clientX - pinch.x);
      offY = pinch.offY + (e.clientY - pinch.y);
      requestRender();
    } else if (pointers.size === 2 && pinch) applyPinch();
    else if (stroke) strokeMove(e);
  });

  function releasePointer(e) {
    pointers.delete(e.pointerId);
    if (pointers.size < 2) pinch = pinch && pinch.panOnly && pointers.size === 1 ? pinch : null;
    if (pointers.size === 0) { strokeEnd(); pinch = null; }
  }
  viewCanvas.addEventListener("pointerup", releasePointer);
  viewCanvas.addEventListener("pointercancel", releasePointer);

  function startPinch() {
    const [a, b] = [...pointers.values()];
    return { dist: Math.hypot(a.x-b.x, a.y-b.y),
             midX: (a.x+b.x)/2, midY: (a.y+b.y)/2, zoom, offX, offY };
  }
  function applyPinch() {
    const [a, b] = [...pointers.values()];
    const dist = Math.hypot(a.x-b.x, a.y-b.y);
    const midX = (a.x+b.x)/2, midY = (a.y+b.y)/2;
    zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, pinch.zoom * (dist / pinch.dist)));
    const sc = zoom / pinch.zoom;
    offX = midX - (pinch.midX - pinch.offX) * sc;
    offY = midY - (pinch.midY - pinch.offY) * sc;
    requestRender();
  }

  viewCanvas.addEventListener("wheel", (e) => {
    e.preventDefault();
    zoomAt(e.clientX, e.clientY, e.deltaY < 0 ? 1.15 : 1/1.15);
  }, { passive: false });

  function zoomAt(cx, cy, factor) {
    const r = viewCanvas.getBoundingClientRect();
    const mx = cx - r.left, my = cy - r.top;
    const nz = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom * factor));
    offX = mx - (mx - offX) * (nz / zoom);
    offY = my - (my - offY) * (nz / zoom);
    zoom = nz; requestRender();
  }

  const brushList = $("pd-brush-list");
  BRUSHES.forEach((b, i) => {
    const btn = document.createElement("button");
    btn.className = "pd-brush" + (i === 0 ? " active" : "");
    btn.textContent = b.name;
    btn.addEventListener("click", () => {
      brush = b;
      brushSize = b.size;
      $("pd-size").value = $("pd-size-num").value = brushSize;
      brushList.querySelectorAll(".pd-brush").forEach(x => x.classList.remove("active"));
      btn.classList.add("active");
      updateStatus();
    });
    brushList.appendChild(btn);
  });

  const paletteEl = $("pd-palette");
  PALETTE.forEach((c) => {
    const s = document.createElement("button");
    s.className = "pd-swatch";
    s.style.background = c;
    s.title = c;
    s.addEventListener("click", () => setColor(c));
    paletteEl.appendChild(s);
  });

  function setColor(c) {
    color = c;
    $("pd-color").value = c;
    $("pd-color-hex").textContent = c;
  }
  $("pd-color").addEventListener("input", (e) => setColor(e.target.value));

  $("pd-size").addEventListener("input", (e) => {
    brushSize = Number(e.target.value);
    $("pd-size-num").value = brushSize; updateStatus();
  });
  $("pd-size-num").addEventListener("input", (e) => {
    brushSize = Math.min(200, Math.max(1, Number(e.target.value) || 1));
    $("pd-size").value = brushSize; updateStatus();
  });

  $("pd-bopacity").addEventListener("input", (e) => {
    brushOpacityMul = Number(e.target.value) / 100;
    $("pd-bopacity-label").textContent = e.target.value + "%";
  });

  $("pd-undo").addEventListener("click", undo);
  $("pd-redo").addEventListener("click", redo);
  $("pd-fit").addEventListener("click", fitView);
  $("pd-zoom-in").addEventListener("click", () => {
    const r = viewport.getBoundingClientRect();
    zoomAt(r.left + r.width/2, r.top + r.height/2, 1.25);
  });
  $("pd-zoom-out").addEventListener("click", () => {
    const r = viewport.getBoundingClientRect();
    zoomAt(r.left + r.width/2, r.top + r.height/2, 1/1.25);
  });
  $("pd-pan").addEventListener("click", () => {
    panMode = !panMode;
    $("pd-pan").classList.toggle("active", panMode);
    viewCanvas.style.cursor = panMode ? "grab" : "crosshair";
  });

  $("pd-toggle-left").addEventListener("click", () => {
    $("pd-left").classList.toggle("open");
    $("pd-right").classList.remove("open");
  });
  $("pd-toggle-right").addEventListener("click", () => {
    $("pd-right").classList.toggle("open");
    $("pd-left").classList.remove("open");
  });

  viewCanvas.addEventListener("pointerdown", () => {
    $("pd-left").classList.remove("open");
    $("pd-right").classList.remove("open");
  });

  function updateStatus() {
    $("pd-status-size").textContent = `${ART_W} × ${ART_H} px`;
    $("pd-status-layer").textContent = act() ? act().name : "";
    $("pd-status-brush").textContent = `${brush.name} ${brushSize}px`;
  }

  window.addEventListener("keydown", (e) => {
    if (overlay.classList.contains("hidden")) return;
    if ((e.ctrlKey || e.metaKey) && e.key === "z") { e.preventDefault(); e.shiftKey ? redo() : undo(); }
    if ((e.ctrlKey || e.metaKey) && e.key === "y") { e.preventDefault(); redo(); }
  });

  $("open-pro-draw").addEventListener("click", () => {
    overlay.classList.remove("hidden");
    document.body.style.overflow = "hidden";
    if (layers.length === 0) resetLayers();
    resizeView(); fitView();
  });

  $("pd-close").addEventListener("click", () => {
    overlay.classList.add("hidden");
    document.body.style.overflow = "";
  });

  $("pd-use").addEventListener("click", () => {
    const target = document.getElementById("draw-canvas");
    composite(target.getContext("2d"), target.width, target.height);
    overlay.classList.add("hidden");
    document.body.style.overflow = "";
    target.scrollIntoView({ behavior: "smooth", block: "center" });
  });

  window.addEventListener("resize", () => {
    if (!overlay.classList.contains("hidden")) { resizeView(); fitView(); }
  });

  resetLayers();
  updateHistoryButtons();
  updateStatus();
})();

