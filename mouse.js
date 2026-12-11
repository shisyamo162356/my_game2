
// マウス：canvasの上の位置を覚えておく

// 最初は画面の外
const mouse = { x: -100, y: -100 };

// マウスの位置を取得する
canvas.addEventListener("pointermove", (e) => {

  // canvasがページのどこにあるか
  const rect = canvas.getBoundingClientRect();

  // canvasの左上からの位置に直す
  mouse.x = e.clientX - rect.left;
  mouse.y = e.clientY - rect.top;
});

// 照準を描く
function drawAim() {

  // 黄色い円
  ctx.strokeStyle = "#ffd166";
  ctx.beginPath();
  ctx.arc(mouse.x, mouse.y, 12, 0, Math.PI * 2);
  ctx.stroke();

  // 照準の中心点
  ctx.fillStyle = "#ffd166";
  ctx.fillRect(mouse.x - 1, mouse.y - 1, 3, 3);
}
