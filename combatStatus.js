// 耐性と石化。タイマーはゲームプレイ中だけ進める。
const RESISTANCE_TIME = 2.5;
const RESISTANCE_WARNING = 0.5;
const RESISTANCES = [
  { id: "normal", label: "通常", color: null, blocks: null },
  { id: "stompImmune", label: "踏み無効", color: "#facc15", blocks: "stomp" },
  { id: "shieldImmune", label: "盾無効", color: "#38bdf8", blocks: "shield" },
  { id: "bulletReflect", label: "弾反射", color: "#c084fc", blocks: "bullet" }
];
const PETRIFY_TIME = 1.2;
const PETRIFY_IMMUNITY = 2;
const STONE_COLOR = "#94a3b8";

function resetPetrify(actor) {
  actor.petrifyTimer = 0;
  actor.petrifyImmunity = 0;
}

function isPetrified(actor) {
  return actor.petrifyTimer > 0;
}

function applyPetrify(actor) {
  if (actor.hp <= 0 || actor.hitTimer > 0 ||
      (actor === player && isBombActive()) || isPetrified(actor) ||
      actor.petrifyImmunity > 0) return false;
  actor.petrifyTimer = PETRIFY_TIME;
  // 石化時は上向きの勢いだけ止め、空中に浮かせない。
  actor.vy = Math.max(0, actor.vy || 0);
  return true;
}

function tickPetrify(actor, dt) {
  if (isPetrified(actor)) {
    const remaining = actor.petrifyTimer - dt;
    actor.petrifyTimer = remaining > 1e-9 ? remaining : 0;
    if (!isPetrified(actor)) {
      actor.petrifyImmunity = Math.max(0, PETRIFY_IMMUNITY + Math.min(0, remaining));
    }
  } else {
    actor.petrifyImmunity = Math.max(0, actor.petrifyImmunity - dt);
  }
}

function updateResistance(enemy, dt) {
  enemy.resistanceTimer += dt;
  while (enemy.resistanceTimer >= RESISTANCE_TIME - 1e-9) {
    enemy.resistanceTimer = Math.max(0, enemy.resistanceTimer - RESISTANCE_TIME);
    enemy.resistanceIndex = (enemy.resistanceIndex + 1) % RESISTANCES.length;
  }
}

function resistanceOf(enemy) {
  return RESISTANCES[enemy.resistanceIndex];
}

function drawPetrifyLabel(actor, y) {
  if (!isPetrified(actor)) return;
  ctx.save();
  ctx.textAlign = "center";
  ctx.font = "bold 12px sans-serif";
  ctx.fillStyle = "#e2e8f0";
  ctx.strokeStyle = "#0b1020";
  ctx.lineWidth = 3;
  const label = "石化 " + actor.petrifyTimer.toFixed(1) + "s";
  const x = Math.max(55, Math.min(canvas.width - 55, actor.x + actor.w / 2));
  ctx.strokeText(label, x, y);
  ctx.fillText(label, x, y);
  ctx.restore();
}

// 被弾点滅は本体、耐性切替の点滅は外枠・NEXTラベルに分離。
function drawResistance(enemy) {
  const current = resistanceOf(enemy);
  const left = RESISTANCE_TIME - enemy.resistanceTimer;
  const warning = left <= RESISTANCE_WARNING + 1e-9;
  const upcoming = RESISTANCES[(enemy.resistanceIndex + 1) % RESISTANCES.length];
  const flash = warning && Math.floor(left * 14) % 2 === 0;
  const outline = flash ? (upcoming.color || "#e8eeff") : current.color;
  const x = Math.max(80, Math.min(canvas.width - 80, enemy.x + enemy.w / 2));
  const labelY = enemy.y >= 80 ? enemy.y - 33 : enemy.y + enemy.h + 17;

  ctx.save();
  ctx.lineWidth = flash ? 3 : 2;
  if (outline) {
    ctx.strokeStyle = outline;
    ctx.strokeRect(enemy.x - 3, enemy.y - 3, enemy.w + 6, enemy.h + 6);
  }
  ctx.font = "bold 12px sans-serif";
  ctx.textAlign = "center";
  ctx.strokeStyle = "#0b1020";
  ctx.lineWidth = 3;
  ctx.fillStyle = current.color || "#e8eeff";
  const label = current.label + (warning ? " → " + upcoming.label : "");
  ctx.strokeText(label, x, labelY);
  ctx.fillText(label, x, labelY);
  ctx.restore();
  drawPetrifyLabel(enemy, enemy.y >= 80 ? labelY - 15 : labelY + 15);
}
