const CHASE_SPEED = 90;
const SIGHT = 160;
const CHASER_SIZE = 28;

// enemies と同じ敵を参照する。移動と描画はこのファイルで行う。
let chasers = [];

function createChaser(cx, cy) {
  return {
    x: cx - CHASER_SIZE / 2,
    y: cy - CHASER_SIZE / 2,
    w: CHASER_SIZE,
    h: CHASER_SIZE,
    type: "sightChaser",
    found: false,
    alive: true,
    hp: DEFAULT_ENEMY_HP,
    maxHp: DEFAULT_ENEMY_HP,
    hitTimer: 0
  };
}

function resetChasers() {
  chasers = [];
}

function updateChasers(dt) {
  const pcx = player.x + player.w / 2;
  const pcy = player.y + player.h / 2;

  for (const c of chasers) {
    if (!c.alive || isPetrified(c)) continue;

    const dx = pcx - (c.x + c.w / 2);
    const dy = pcy - (c.y + c.h / 2);
    const dist = Math.hypot(dx, dy);

    c.found = dist < SIGHT;
    if (c.found && dist > 0) {
      c.x = c.x + dx / dist * CHASE_SPEED * dt;
      c.y = c.y + dy / dist * CHASE_SPEED * dt;
    }
  }
}

function collideWithChasers() {
  chasers = chasers.filter((c) => c.alive);
  for (const c of chasers) {
    if (aabb(player, c)) {
      damagePlayerFromEnemy(c);
    }
  }
}

function drawChasers() {
  ctx.save();
  ctx.strokeStyle = "#334155";
  ctx.lineWidth = 1;

  for (const c of chasers) {
    if (!c.alive) continue;

    const cx = c.x + c.w / 2;
    const cy = c.y + c.h / 2;
    ctx.strokeStyle = "#334155";
    ctx.beginPath();
    ctx.arc(cx, cy, SIGHT, 0, Math.PI * 2);
    ctx.stroke();

    ctx.save();
    if (c.hitTimer > 0 && Math.floor(c.hitTimer * 20) % 2 === 0) ctx.globalAlpha = 0.35;
    ctx.fillStyle = isPetrified(c)
      ? STONE_COLOR : (resistanceOf(c).color || (c.found ? "#c084fc" : "#64748b"));
    ctx.fillRect(c.x, c.y, c.w, c.h);
    ctx.restore();
    ctx.save();
    drawEnemyHp(c);
    ctx.restore();
    drawResistance(c);
  }

  ctx.restore();
}
