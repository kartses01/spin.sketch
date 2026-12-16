/* =========================================================================
   Spin + Sketch — frontend logic
   ========================================================================= */

const API = ""; // same origin

/* =========================== THE WHEEL =============================== */

const wheelCanvas = document.getElementById("wheel");
const wheelCtx = wheelCanvas.getContext("2d");
const spinBtn = document.getElementById("spin-btn");
const promptResult = document.getElementById("prompt-result");

let prompts = [];
let currentPrompt = null;
let wheelAngle = 0;
let spinning = false;

const SEGMENT_COLORS = [
  "#ff6b9d", "#ffa94d", "#ffd43b", "#69db7c", "#38d9a9",
  "#4dabf7", "#748ffc", "#9775fa", "#da77f2", "#f783ac",
];

async function loadPrompts() {
  const res = await fetch(`${API}/prompts`);
  const data = await res.json();
  prompts = data.prompts;
  drawWheel();
}

function drawWheel() {
  const n = prompts.length;
  const size = wheelCanvas.width;
  const cx = size / 2, cy = size / 2, r = size / 2 - 6;
  const seg = (2 * Math.PI) / n;

  wheelCtx.clearRect(0, 0, size, size);
  wheelCtx.save();
  wheelCtx.translate(cx, cy);
  wheelCtx.rotate(wheelAngle);

  for (let i = 0; i < n; i++) {
    wheelCtx.beginPath();
    wheelCtx.moveTo(0, 0);
    wheelCtx.arc(0, 0, r, i * seg, (i + 1) * seg);
    wheelCtx.fillStyle = SEGMENT_COLORS[i % SEGMENT_COLORS.length];
    wheelCtx.fill();
    wheelCtx.strokeStyle = "#fff";
    wheelCtx.lineWidth = 2;
    wheelCtx.stroke();

    wheelCtx.save();
    wheelCtx.rotate(i * seg + seg / 2);
    wheelCtx.textAlign = "right";
    wheelCtx.fillStyle = "#fff";
    wheelCtx.font = "bold 12px sans-serif";
    const label = prompts[i].length > 18 ? prompts[i].slice(0, 17) + "…" : prompts[i];
    wheelCtx.fillText(label, r - 12, 5);
    wheelCtx.restore();
  }
  wheelCtx.restore();

  wheelCtx.beginPath();
  wheelCtx.arc(cx, cy, 24, 0, 2 * Math.PI);
  wheelCtx.fillStyle = "#fff";
  wheelCtx.fill();
  wheelCtx.strokeStyle = "#111";
  wheelCtx.lineWidth = 4;
  wheelCtx.stroke();
}

function spinWheel() {
  if (spinning || prompts.length === 0) return;
  spinning = true;
  spinBtn.disabled = true;
  if (promptResult) promptResult.classList.add("hidden");

  const startAngle = wheelAngle;
  const extraSpins = 5 + Math.random() * 3;
  const targetAngle = startAngle + extraSpins * 2 * Math.PI + Math.random() * 2 * Math.PI;
  const duration = 4000;
  const startTime = performance.now();

  function animate(now) {
    const t = Math.min((now - startTime) / duration, 1);
    const eased = 1 - Math.pow(1 - t, 3);
    wheelAngle = startAngle + (targetAngle - startAngle) * eased;
    drawWheel();

    if (t < 1) {
      requestAnimationFrame(animate);
    } else {
      spinning = false;
      spinBtn.disabled = false;
      selectPrompt();
    }
  }
  requestAnimationFrame(animate);
}

function selectPrompt() {
  const n = prompts.length;
  const seg = (2 * Math.PI) / n;
  const pointerAngle = (-Math.PI / 2 - wheelAngle) % (2 * Math.PI);
  const normalized = (pointerAngle + 2 * Math.PI) % (2 * Math.PI);
  const index = Math.floor(normalized / seg);

  currentPrompt = prompts[index];
  if (promptResult) {
    promptResult.textContent = currentPrompt;
    promptResult.classList.remove("hidden");
  }

  const submitBtn = document.getElementById("submit-btn");
  if (submitBtn) submitBtn.disabled = false;
}

if (spinBtn) spinBtn.addEventListener("click", spinWheel);

/* ======================= DRAWING CANVAS =============================== */

const drawCanvas = document.getElementById("draw-canvas");
const drawCtx = drawCanvas ? drawCanvas.getContext("2d") : null;
const colorPicker = document.getElementById("color-picker");
const brushSize = document.getElementById("brush-size");
const brushSizeLabel = document.getElementById("brush-size-label");
const eraserBtn = document.getElementById("eraser-btn");
const clearBtn = document.getElementById("clear-btn");

let drawing = false;
let erasing = false;

function resetCanvas() {
  if (!drawCtx) return;
  drawCtx.fillStyle = "#ffffff";
  drawCtx.fillRect(0, 0, drawCanvas.width, drawCanvas.height);
}
if (drawCanvas) resetCanvas();

function getPos(e) {
  const rect = drawCanvas.getBoundingClientRect();
  const clientX = e.touches ? e.touches[0].clientX : e.clientX;
  const clientY = e.touches ? e.touches[0].clientY : e.clientY;
  return {
    x: (clientX - rect.left) * (drawCanvas.width / rect.width),
    y: (clientY - rect.top) * (drawCanvas.height / rect.height),
  };
}

function startDraw(e) {
  e.preventDefault();
  drawing = true;
  const { x, y } = getPos(e);
  drawCtx.beginPath();
  drawCtx.moveTo(x, y);
  draw(e);
}

function draw(e) {
  if (!drawing) return;
  e.preventDefault();
  const { x, y } = getPos(e);
  drawCtx.lineTo(x, y);
  drawCtx.strokeStyle = erasing ? "#ffffff" : colorPicker.value;
  drawCtx.lineWidth = brushSize.value;
  drawCtx.lineCap = "round";
  drawCtx.lineJoin = "round";
  drawCtx.stroke();
}

function stopDraw() {
  drawing = false;
  if (drawCtx) drawCtx.beginPath();
}

if (drawCanvas) {
  drawCanvas.addEventListener("mousedown", startDraw);
  drawCanvas.addEventListener("mousemove", draw);
  window.addEventListener("mouseup", stopDraw);
  drawCanvas.addEventListener("touchstart", startDraw, { passive: false });
  drawCanvas.addEventListener("touchmove", draw, { passive: false });
  drawCanvas.addEventListener("touchend", stopDraw);
}

if (brushSize) {
  brushSize.addEventListener("input", () => {
    if (brushSizeLabel) brushSizeLabel.textContent = brushSize.value;
  });
}

if (eraserBtn) {
  eraserBtn.addEventListener("click", () => {
    erasing = !erasing;
    eraserBtn.classList.toggle("active", erasing);
    eraserBtn.textContent = erasing ? "Brush" : "Eraser";
  });
}

if (clearBtn) {
  clearBtn.addEventListener("click", () => {
    if (confirm("Clear the whole drawing?")) resetCanvas();
  });
}

/* ========================== SUBMISSION ================================ */

// ====================== SUBMIT (safe version) ======================
document.addEventListener("DOMContentLoaded", () => {
  const submitBtn = document.getElementById("submit-btn");
  const drawCanvas = document.getElementById("draw-canvas");

  if (!submitBtn || !drawCanvas) {
    console.error("Submit button or canvas missing");
    return;
  }

  submitBtn.disabled = false; // force enable for testing

  submitBtn.addEventListener("click", async () => {
    console.log("Submit clicked");
    const promptToSend = currentPrompt || "Free drawing";

    submitBtn.textContent = "Uploading...";
    submitBtn.disabled = true;

    try {
      const imageB64 = drawCanvas.toDataURL("image/png");
      console.log("Image ready, sending...");

      const res = await fetch("/submissions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: promptToSend, image_b64: imageB64 }),
      });

      console.log("Response status:", res.status);

      if (!res.ok) {
        const text = await res.text();
        throw new Error("Server error " + res.status + ": " + text);
      }

      alert("Submitted successfully!");
      // reset
      const ctx = drawCanvas.getContext("2d");
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, drawCanvas.width, drawCanvas.height);
      currentPrompt = null;
    } catch (err) {
      alert("Submit failed:\n" + err.message);
      console.error(err);
    } finally {
      submitBtn.textContent = "Submit to Gallery";
      submitBtn.disabled = false;
    }
  });
});
      

/* ====================== GALLERY + MODAL ======================= */

const gallery = document.getElementById("gallery");
const modal = document.getElementById("modal");
const modalClose = document.getElementById("modal-close");
const modalImg = document.getElementById("modal-img");
const modalPrompt = document.getElementById("modal-prompt");
const modalDate = document.getElementById("modal-date");
const modalComments = document.getElementById("modal-comments");
const commentForm = document.getElementById("comment-form");
const commentNick = document.getElementById("comment-nick");
const commentText = document.getElementById("comment-text");

let openSubmissionId = null;

async function loadGallery() {
  if (!gallery) return;
  const res = await fetch(`${API}/submissions`);
  const data = await res.json();
  gallery.innerHTML = "";

  for (const sub of data.submissions) {
    const item = document.createElement("div");
    item.className = "gallery-item";
    item.innerHTML = `
      <img src="${sub.image_b64}" alt="Drawing of: ${escapeHtml(sub.prompt)}" />
      <div class="meta">
        <strong>${escapeHtml(sub.prompt)}</strong><br/>
        ${sub.comment_count} comments · ${formatDate(sub.created_at)}
      </div>`;
    item.addEventListener("click", () => openModal(sub));
    gallery.appendChild(item);
  }
}

async function openModal(sub) {
  openSubmissionId = sub.id;
  if (modalImg) modalImg.src = sub.image_b64;
  if (modalPrompt) modalPrompt.textContent = `Prompt: ${sub.prompt}`;
  if (modalDate) modalDate.textContent = `Submitted ${formatDate(sub.created_at)}`;
  if (modal) modal.classList.remove("hidden");
  await loadComments();
}

async function loadComments() {
  if (!modalComments) return;
  const res = await fetch(`${API}/submissions/${openSubmissionId}/comments`);
  const data = await res.json();
  modalComments.innerHTML = data.comments.length
    ? ""
    : `<p class="hint">No comments yet — say something nice!</p>`;

  for (const c of data.comments) {
    const el = document.createElement("div");
    el.className = "comment";
    el.innerHTML = `<strong>${escapeHtml(c.nickname)}</strong>: ${escapeHtml(c.text)}`;
    modalComments.appendChild(el);
  }
}

if (commentForm) {
  commentForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const res = await fetch(`${API}/submissions/${openSubmissionId}/comments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        nickname: commentNick.value.trim(),
        text: commentText.value.trim(),
      }),
    });
    if (res.ok) {
      commentText.value = "";
      await loadComments();
      loadGallery();
    }
  });
}

if (modalClose) {
  modalClose.addEventListener("click", () => modal.classList.add("hidden"));
}
if (modal) {
  modal.addEventListener("click", (e) => {
    if (e.target === modal) modal.classList.add("hidden");
  });
}

/* ============================== Helpers ================================== */

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}

function formatDate(iso) {
  return new Date(iso).toLocaleString(undefined, {
    month: "short", day: "numeric", hour: "2-digit", minute: "2-digit",
  });
}

/* ============================== Init ===================================== */

loadPrompts();
loadGallery();

