// CSSで縮小表示してもCanvas座標を正しく取得する。
const mouse = { x: 0, y: 0, active: false };
function trackAim(e) {
  const bounds = canvas.getBoundingClientRect();
  if (!bounds.width || !bounds.height) return;
  mouse.x = (e.clientX - bounds.left) * canvas.width / bounds.width;
  mouse.y = (e.clientY - bounds.top) * canvas.height / bounds.height;
  mouse.active = true;
}
canvas.addEventListener("pointermove", trackAim);
canvas.addEventListener("pointerleave", () => { mouse.active = false; });
function drawAim() {
  if (!mouse.active) return;
  ctx.save();
  ctx.strokeStyle = "#ffd166";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(mouse.x, mouse.y, 9, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = "#ffd166";
  ctx.fillRect(mouse.x - 1, mouse.y - 1, 2, 2);
  ctx.restore();
}
