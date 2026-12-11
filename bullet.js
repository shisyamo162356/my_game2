// 弾：生成、共通の移動と当たり判定、所有権の切り替え、描画。
const BULLET_SPEED = 500;
const BULLET_MAX_DISTANCE = 300;
const BULLET_SIZE = 8;
const SHOOT_TIME = 0.25;
const ENEMY_REFLECT_SPEED = 650;
const BOUNCE_LIFE = 3;
const REFLECT_COOLDOWN = 0.15;
const REFLECT_JITTER = Math.PI / 18;
const BULLET_STEP_PX = 4;
const BULLET_EDGE_MARGIN = 20;
const BULLET_STYLES = {
  normal: { color: "#ff6666", damage: 1 },
  petrify: { color: "#a78bfa", damage: 0 },
  drain: { color: "#4ade80", damage: 1 }
};

let bullets = [];
let shootTimer = 0;

function createBullet(cx, cy, angle, options = {}) {
  const { owner = "player", ownerId = PLAYER_ID, type = "normal", speed = BULLET_SPEED } = options;
  return {
    x: cx - BULLET_SIZE / 2, y: cy - BULLET_SIZE / 2,
    w: BULLET_SIZE, h: BULLET_SIZE,
    vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
    alive: true, owner, ownerId, type, wasHostile: owner === "enemy", damage: BULLET_STYLES[type].damage,
    travelDistance: 0, lifeTimer: Infinity, isBouncing: false,
    returnedByShield: false,
    reflectCooldown: 0, lastShield: 0, lastEnemy: 0, lastEnemyId: null
  };
}

function resetBullets() {
  bullets = [];
  shootTimer = 0;
}

function clearRoundBullets() {
  // 反射や衝突でループ中でも、残りの弾が同じフレームで当たらない。
  for (const bullet of bullets) bullet.alive = false;
  bullets = [];
}

function shoot() {
  if (gameState !== "play" || player.hp <= 0 || isPetrified(player) ||
      shootTimer > 0 || !enemies.some((enemy) => enemy.alive)) return;

  const cx = player.x + player.w / 2;
  const cy = player.y + player.h / 2;
  const angle = player.aim;
  const cannonLength = 28;
  bullets.push(createBullet(cx + Math.cos(angle) * cannonLength,
    cy + Math.sin(angle) * cannonLength, angle));
  shootTimer = SHOOT_TIME;
}

function moveBulletOutside(b, target, dx, dy) {
  const tx = (target.w + b.w) / 2;
  const ty = (target.h + b.h) / 2;
  const exit = Math.min(tx / Math.abs(dx), ty / Math.abs(dy)) + 1;
  b.x = target.x + target.w / 2 + dx * exit - b.w / 2;
  b.y = target.y + target.h / 2 + dy * exit - b.h / 2;
}

function reflectFromEnemy(b, enemy) {
  const angle = Math.atan2(-b.vy, -b.vx) + (Math.random() * 2 - 1) * REFLECT_JITTER;
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  b.owner = "enemy";
  b.wasHostile = true;
  b.returnedByShield = false;
  b.ownerId = enemy.id;
  b.vx = dx * ENEMY_REFLECT_SPEED;
  b.vy = dy * ENEMY_REFLECT_SPEED;
  b.lifeTimer = BOUNCE_LIFE;
  b.isBouncing = true;
  b.travelDistance = 0;
  b.lastEnemy = REFLECT_COOLDOWN;
  b.lastEnemyId = enemy.id;
  b.reflectCooldown = REFLECT_COOLDOWN;
  createReflectEffect(b.x + b.w / 2, b.y + b.h / 2, false);
  moveBulletOutside(b, enemy, dx, dy);
}

function reflectFromShield(b) {
  const nx = Math.cos(shield.angle);
  const ny = Math.sin(shield.angle);
  const speed = Math.hypot(b.vx, b.vy);
  const dot = (b.vx * nx + b.vy * ny) / speed;
  // 盾表面で反射。真横や裏から当たる場合は外へ押し出す。
  const dx = dot < -0.15 ? b.vx / speed - 2 * dot * nx : nx;
  const dy = dot < -0.15 ? b.vy / speed - 2 * dot * ny : ny;
  b.owner = "player";
  b.ownerId = PLAYER_ID;
  b.returnedByShield = true;
  b.vx = dx * speed;
  b.vy = dy * speed;
  if (!b.isBouncing) b.travelDistance = 0;
  b.lastShield = REFLECT_COOLDOWN;
  b.reflectCooldown = REFLECT_COOLDOWN;
  createReflectEffect(b.x + b.w / 2, b.y + b.h / 2, true);
  moveBulletOutside(b, shield, dx, dy);
}

function healBulletOwner(b, lostHp) {
  if (b.type !== "drain" || lostHp <= 0) return;
  const actor = b.owner === "player"
    ? (b.ownerId === PLAYER_ID ? player : null)
    : enemies.find((enemy) => enemy.id === b.ownerId && enemy.alive);
  if (!actor || actor.hp <= 0) return;
  const limit = actor === player ? MAX_HP : actor.maxHp;
  const restored = Math.min(lostHp, limit - actor.hp);
  if (restored <= 0) return;
  actor.hp += restored;
  createHealEffect(actor.x + actor.w / 2, actor.y + actor.h / 2, restored);
}

// trueなら反射。以後の判定は次のフレームに回して二重判定を防ぐ。
function collideBullet(b) {
  if (b.owner === "enemy") {
    if (b.lastShield <= 0 && player.hp > 0 && aabb(b, shield)) {
      reflectFromShield(b);
      return true;
    }
    if (player.hp <= 0 || !aabb(b, player)) return false;
    b.alive = false;
    if (b.type === "petrify") applyPetrify(player);
    else healBulletOwner(b, damagePlayer(b.damage));
    return false;
  }

  for (const enemy of enemies) {
    if (!enemy.alive || !aabb(b, enemy) ||
        (b.lastEnemy > 0 && b.lastEnemyId === enemy.id)) continue;
    if (resistanceOf(enemy).blocks === "bullet") {
      reflectFromEnemy(b, enemy);
      return true;
    }

    b.alive = false;
    if (b.type === "petrify") {
      if ((!isGimmickBoss(enemy) || canDamageEnemy(enemy, b.returnedByShield ? "reflected" : "bullet")) && applyPetrify(enemy)) createHitEffect(b.x + b.w / 2, b.y + b.h / 2);
    } else {
      const lost = damageEnemy(enemy, b.damage, b.returnedByShield ? "reflected" : "bullet");
      if (lost > 0) {
        const hitX = (Math.max(b.x, enemy.x) + Math.min(b.x + b.w, enemy.x + enemy.w)) / 2;
        const hitY = (Math.max(b.y, enemy.y) + Math.min(b.y + b.h, enemy.y + enemy.h)) / 2;
        createHitEffect(hitX, hitY);
        healBulletOwner(b, lost);
      }
    }
    break;
  }
  return false;
}

function bounceAtWalls(b) {
  const maxX = canvas.width - b.w;
  const maxY = floor.y - b.h;
  if (b.x < 0 && b.vx < 0) { b.x = -b.x; b.vx *= -1; }
  else if (b.x > maxX && b.vx > 0) { b.x = 2 * maxX - b.x; b.vx *= -1; }
  if (b.y < 0 && b.vy < 0) { b.y = -b.y; b.vy *= -1; }
  else if (b.y > maxY && b.vy > 0) { b.y = 2 * maxY - b.y; b.vy *= -1; }
  b.x = Math.max(0, Math.min(maxX, b.x));
  b.y = Math.max(0, Math.min(maxY, b.y));
}

function updateBullets(dt) {
  shootTimer = Math.max(0, shootTimer - dt);
  if (shootTimer < 1e-9) shootTimer = 0;

  for (const b of bullets) {
    if (!b.alive) continue;
    const speed = Math.hypot(b.vx, b.vy);
    if (speed === 0) continue;
    if (b.isBouncing) {
      b.x = Math.max(0, Math.min(canvas.width - b.w, b.x));
      b.y = Math.max(0, Math.min(floor.y - b.h, b.y));
    }
    const steps = Math.max(1, Math.ceil(speed * dt / BULLET_STEP_PX));
    const step = dt / steps;
    for (let i = 0; i < steps && b.alive; i++) {
      b.lastShield = Math.max(0, b.lastShield - step);
      b.lastEnemy = Math.max(0, b.lastEnemy - step);
      b.reflectCooldown = Math.max(b.lastShield, b.lastEnemy);

      let elapsed = step;
      const limited = !b.isBouncing && b.owner === "player";
      if (limited) elapsed = Math.min(elapsed, Math.max(0, (BULLET_MAX_DISTANCE - b.travelDistance) / speed));
      if (b.isBouncing) elapsed = Math.min(elapsed, b.lifeTimer);

      // 静止位置から始まる重なりも拾い、盾 → プレイヤー → 敵の順で処理。
      if (collideBullet(b) || !b.alive) break;
      b.x += b.vx * elapsed;
      b.y += b.vy * elapsed;
      b.travelDistance += speed * elapsed;

      if (b.isBouncing) {
        bounceAtWalls(b);
        b.lifeTimer -= elapsed;
        if (b.lifeTimer <= 1e-9) b.alive = false;
      } else if (b.x + b.w < -BULLET_EDGE_MARGIN || b.x > canvas.width + BULLET_EDGE_MARGIN ||
                 b.y + b.h < -BULLET_EDGE_MARGIN || b.y > canvas.height + BULLET_EDGE_MARGIN) {
        b.alive = false;
      }
      if (b.alive && collideBullet(b)) break;
      if (limited && b.travelDistance >= BULLET_MAX_DISTANCE - 1e-9) b.alive = false;
    }
  }
  bullets = bullets.filter((b) => b.alive);
}

function drawBullets() {
  ctx.save();
  for (const b of bullets) {
    if (!b.alive) continue;
    const x = b.x + b.w / 2, y = b.y + b.h / 2;
    const color = b.type === "normal" && !b.wasHostile
      ? "#ffd166" : BULLET_STYLES[b.type].color;
    if (b.isBouncing) {
      ctx.strokeStyle = "#f472b6";
      ctx.lineWidth = 3;
      ctx.shadowBlur = 10;
      ctx.shadowColor = "#f472b6";
      ctx.beginPath();
      ctx.moveTo(x - b.vx * 0.026, y - b.vy * 0.026);
      ctx.lineTo(x, y);
      ctx.stroke();
    }
    ctx.fillStyle = color;
    if (b.type === "petrify") {
      ctx.beginPath();
      ctx.moveTo(x, y - 6);
      ctx.lineTo(x + 4, y);
      ctx.lineTo(x, y + 6);
      ctx.lineTo(x - 4, y);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.fillRect(b.x, b.y, b.w, b.h);
      if (b.type === "drain") {
        ctx.fillStyle = "#153923";
        ctx.fillRect(x - 3, y - 1, 6, 2);
        ctx.fillRect(x - 1, y - 3, 2, 6);
      }
    }
    ctx.shadowBlur = 0;
  }
  ctx.fillStyle = "#e8eeff";
  ctx.font = "12px monospace";
  ctx.textAlign = "left";
  ctx.fillText("弾 = " + bullets.length, 10, 68);
  ctx.restore();
}
