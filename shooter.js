// 射撃型：横の間合いと、予備動作つきの扇状射撃。
const SHOOTER_NEAR = 200;
const SHOOTER_FAR = 350;
const SHOOTER_INTERVAL_MIN = 1.3;
const SHOOTER_INTERVAL_MAX = 1.8;
const SHOOTER_WINDUP = 0.35;
const SHOOTER_SPREAD = Math.PI / 6;
const SHOOTER_BURST_MIN = 3;
const SHOOTER_BURST_MAX = 5;
const SHOOTER_BULLET_MIN = 160;
const SHOOTER_BULLET_MAX = 230;
const SHOOTER_NORMAL_CHANCE = 0.60;
const SHOOTER_PETRIFY_CHANCE = 0.20;

function nextShooterInterval() {
  return SHOOTER_INTERVAL_MIN + Math.random() * (SHOOTER_INTERVAL_MAX - SHOOTER_INTERVAL_MIN);
}

function shooterAim(enemy) {
  return Math.atan2(player.y + player.h / 2 - (enemy.y + enemy.h / 2),
                    player.x + player.w / 2 - (enemy.x + enemy.w / 2));
}

function updateShooter(enemy, dt) {
  const delta = player.x + player.w / 2 - (enemy.x + enemy.w / 2);
  const distance = Math.abs(delta);
  const toward = Math.sign(delta) || (enemy.x > canvas.width / 2 ? -1 : 1);
  const direction = distance < SHOOTER_NEAR ? -toward : (distance > SHOOTER_FAR ? toward : 0);
  enemy.vx = direction * enemy.speed;
  enemy.x = Math.max(0, Math.min(enemy.x + enemy.vx * dt, canvas.width - enemy.w));

  enemy.shotTimer -= dt;
  if (enemy.shotTimer > 1e-9) return;
  enemy.shotTimer = nextShooterInterval();
  playSfx("wave");
  const aim = shooterAim(enemy);
  const count = SHOOTER_BURST_MIN + Math.floor(Math.random() * (SHOOTER_BURST_MAX - SHOOTER_BURST_MIN + 1));
  for (let i = 0; i < count; i++) {
    // 扇を区切って乱数を振り、全弾が同じ角度へ重なるのを避ける。
    const angle = aim + ((i + Math.random()) / count * 2 - 1) * SHOOTER_SPREAD;
    const roll = Math.random();
    const type = roll < SHOOTER_NORMAL_CHANCE ? "normal"
      : (roll < SHOOTER_NORMAL_CHANCE + SHOOTER_PETRIFY_CHANCE ? "petrify" : "drain");
    const speed = SHOOTER_BULLET_MIN + Math.random() * (SHOOTER_BULLET_MAX - SHOOTER_BULLET_MIN);
    const x = enemy.x + enemy.w / 2 + Math.cos(angle) * 24;
    const y = enemy.y + enemy.h / 2 + Math.sin(angle) * 24;
    bullets.push(createBullet(x, y, angle, { owner: "enemy", ownerId: enemy.id, type, speed }));
  }
}

function drawShooterWarning(enemy) {
  if (isPetrified(enemy) || enemy.shotTimer > SHOOTER_WINDUP + 1e-9) return;
  const x = enemy.x + enemy.w / 2;
  const y = enemy.y + enemy.h / 2;
  const angle = shooterAim(enemy);
  ctx.save();
  ctx.strokeStyle = "#ffae89";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, 31, angle - SHOOTER_SPREAD, angle + SHOOTER_SPREAD);
  ctx.stroke();
  ctx.fillStyle = "#fff2cc";
  ctx.font = "bold 12px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("発射予告", x, enemy.y + enemy.h / 2 + 5);
  ctx.restore();
}
