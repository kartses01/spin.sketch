/* ===========================================================================
   Image Upload — loads a PNG/JPEG from the user's device into #draw-canvas.
   The image then goes through the EXISTING submit flow (spin → submit).
   No backend changes needed: submissions are base64 PNG already.
   =========================================================================== */
(() => {
  "use strict";

  const input  = document.getElementById("upload-input");
  const button = document.getElementById("upload-btn");
  const canvas = document.getElementById("draw-canvas");
  const ctx    = canvas?.getContext("2d");

  if (!input || !button || !canvas || !ctx) return;

  const MAX_BYTES = 5 * 1024 * 1024; // 5 MB

  button.addEventListener("click", () => input.click());

  input.addEventListener("change", () => {
    const file = input.files[0];
    if (!file) return;

    if (!["image/png", "image/jpeg"].includes(file.type)) {
      alert("Please choose a PNG or JPEG image.");
      input.value = "";
      return;
    }
    if (file.size > MAX_BYTES) {
      alert("Image too large (max 5 MB).");
      input.value = "";
      return;
    }

    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(img.src);
      // Clear canvas and draw the uploaded image fitted
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      const scale = Math.min(canvas.width / img.width, canvas.height / img.height);
      const w = img.width * scale;
      const h = img.height * scale;
      ctx.drawImage(img, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h);
      canvas.scrollIntoView({ behavior: "smooth", block: "center" });
    };
    img.onerror = () => alert("Could not read that image file.");
    img.src = URL.createObjectURL(file);
    input.value = "";
  });
})();