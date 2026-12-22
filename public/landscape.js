// Perspective projection of a continuous height field. The lesson viewer keeps
// its own WebGL context; this decorative layer only needs a 2D canvas.
export function mountLandscape(canvas, button) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const rows = 34;
  const spacing = 0.14;
  let columns, width, height, points;
  let frame = 0, last = 0, time = 0, paused = false;
  try { paused = localStorage.getItem("cipher-landscape-paused") === "1"; } catch {}

  function draw() {
    const light = document.documentElement.dataset.theme === "light";
    const wire = light ? "14,104,135" : "52,174,201";
    const signal = light ? "3,105,132" : "98,233,241";
    ctx.clearRect(0, 0, width, height);

    // The narrow, sinuous ridge gives the surface a recognizable silhouette.
    for (let col = 0; col < columns; col++) {
      const x = (col - (columns - 1) / 2) * spacing;
      const ridge = 2.45 + 0.72 * Math.sin(1.25 * x + time * 0.17);
      const crest = 0.68 + 0.18 * Math.sin(x * 1.7 - time * 0.16);
      for (let row = 0; row < rows; row++) {
        const z = row * spacing;
        const distance = (z - ridge) / 0.64;
        const y = crest * Math.exp(-distance * distance)
          + 0.09 * Math.sin(1.8 * x + z * 2.3 - time * 0.26);
        const perspective = height / (1.08 + z * 0.55);
        const i = (row * columns + col) * 2;
        points[i] = width * 0.5 + (x + z * 0.13) * perspective;
        points[i + 1] = height * 0.10 + (1.14 - y) * perspective;
      }
    }

    for (let row = rows - 1; row >= 0; row--) {
      const start = row * columns * 2;
      const depth = row / (rows - 1);
      const alpha = Math.sin(Math.PI * (0.04 + 0.95 * depth));
      ctx.lineWidth = depth < 0.5 ? 0.95 : 0.8;
      ctx.beginPath();
      ctx.moveTo(points[start], points[start + 1]);
      for (let col = 1; col < columns; col++) {
        const i = start + col * 2;
        ctx.lineTo(points[i], points[i + 1]);
      }
      ctx.strokeStyle = "rgba(" + wire + "," + alpha * (light ? 0.23 : 0.40) + ")";
      ctx.stroke();
      if (row === 0) continue;

      ctx.beginPath();
      for (let col = 0; col < columns; col += 2) {
        const i = start + col * 2, near = i - columns * 2;
        ctx.moveTo(points[i], points[i + 1]);
        ctx.lineTo(points[near], points[near + 1]);
      }
      ctx.strokeStyle = "rgba(" + wire + "," + alpha * (light ? 0.13 : 0.18) + ")";
      ctx.stroke();

      // Short pulses travel along the contours, fading into the distance.
      if (row % 4 !== 2) continue;
      for (let track = 0; track < columns / 16; track++) {
        const position = (row * 5.7 + track * 16 + time * 0.85) % (columns - 1);
        const i = start + Math.floor(position) * 2;
        const fraction = position % 1;
        const x = points[i] + (points[i + 2] - points[i]) * fraction;
        const y = points[i + 1] + (points[i + 3] - points[i + 1]) * fraction;
        ctx.fillStyle = "rgba(" + signal + "," + alpha * 0.76 + ")";
        ctx.beginPath();
        ctx.arc(x, y, 1.6 - depth * 0.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function resize() {
    width = canvas.clientWidth;
    height = Math.max(1, canvas.clientHeight);
    const dpr = Math.min(devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    columns = Math.ceil((width / height * 3.7 + 2) / spacing) + 1;
    points = new Float32Array(rows * columns * 2);
    draw();
  }

  function tick(now) {
    if (!last || now - last >= 1000 / 24) {
      time += last ? Math.min((now - last) / 1000, 0.12) : 0;
      last = now;
      draw();
    }
    frame = requestAnimationFrame(tick);
  }

  function sync() {
    cancelAnimationFrame(frame);
    last = 0;
    const still = reduced.matches || navigator.connection?.saveData;
    button.hidden = Boolean(still);
    button.textContent = paused ? "Resume background" : "Pause background";
    if (!document.hidden && !paused && !still) frame = requestAnimationFrame(tick);
  }

  button.addEventListener("click", () => {
    paused = !paused;
    try { localStorage.setItem("cipher-landscape-paused", paused ? "1" : "0"); } catch {}
    sync();
  });
  new ResizeObserver(resize).observe(canvas);
  new MutationObserver(draw).observe(document.documentElement, {
    attributeFilter: ["data-theme"],
  });
  reduced.addEventListener("change", sync);
  document.addEventListener("visibilitychange", sync);
  resize();
  sync();
}
