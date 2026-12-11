// 連戦の最後に、通常の時間制耐性とは別ルールのボスを配置する。
const MIRROR_MIN_RANGE = 145;
const MIRROR_MAX_RANGE = 215;
const MIRROR_PULSE_SPEED = 205;
const MIRROR_PULSE_INTERVAL = 1.55;
const SEQUENCE_CHASE_STOP = 12;
const BOSS_SEQUENCE = [
  { attack: "shield", label: "盾を当てる", color: "#38bdf8" },
  { attack: "stomp", label: "上から踏む", color: "#facc15" },
  { attack: "bullet", label: "ショットを当てる", color: "#ffd166" }
];

function isGimmickBoss(enemy) {
  return enemy.type === "mirrorBoss" || enemy.type === "sequenceBoss";
}

function bossStep(enemy) {
  return BOSS_SEQUENCE[enemy.maxHp - enemy.hp];
}

function canDamageEnemy(enemy, attack) {
  if (enemy.type === "enduranceBoss") return false;
  if (enemy.type === "finalBoss") return false; // 最終形態は専用の受け付け処理
  if (enemy.type === "mirrorBoss") return attack === "reflected";
  const attackFamily = attack === "reflected" ? "bullet" : attack;
  if(enemy.type==="sequenceBoss"){
    if(attackFamily==="stomp"&&shieldEnabled)return false;
    if(attackFamily==="bullet"&&!shieldEnabled)return false;
    return bossStep(enemy)?.attack===attackFamily;
  }
  return resistanceOf(enemy).blocks !== attackFamily;
}

function updateBoss(enemy, dt) {
  if (enemy.type === "sequenceBoss") return;
  const dx = player.x + player.w / 2 - (enemy.x + enemy.w / 2);
  const distance = Math.abs(dx);
  const toward = Math.sign(dx) || (enemy.x > canvas.width / 2 ? -1 : 1);
  const mirror = enemy.type === "mirrorBoss";
  const direction = mirror
    ? (distance < MIRROR_MIN_RANGE ? -toward : (distance > MIRROR_MAX_RANGE ? toward : 0))
    : (distance > SEQUENCE_CHASE_STOP ? toward : 0);
  enemy.vx = direction * enemy.speed;
  enemy.x = Math.max(0, Math.min(canvas.width - enemy.w, enemy.x + enemy.vx * dt));
  if (!mirror) return;

  enemy.shotTimer -= dt;
  if (enemy.shotTimer > 1e-9) return;
  enemy.shotTimer = MIRROR_PULSE_INTERVAL;
  playSfx("wave");
  const angle = shooterAim(enemy);
  const reach = enemy.w / 2 + 9;
  const x = enemy.x + enemy.w / 2 + Math.cos(angle) * reach;
  const y = enemy.y + enemy.h / 2 + Math.sin(angle) * reach;
  bullets.push(createBullet(x, y, angle, { owner: "enemy", ownerId: enemy.id, speed: MIRROR_PULSE_SPEED }));
}

function drawBossGimmick(enemy) {
  const mirror = enemy.type === "mirrorBoss";
  const step = mirror ? null : bossStep(enemy);
  const winding = mirror && enemy.shotTimer <= SHOOTER_WINDUP && !isPetrified(enemy);
  const cx = enemy.x + enemy.w / 2;
  const safeX = Math.max(92, Math.min(canvas.width - 92, cx));
  const label = mirror ? (winding ? "発射予告：盾で返せ" : "盾で返した弾だけ有効")
    : enemy.recoveryLesson ? "4/4　全回復" : (enemy.maxHp - enemy.hp + 1) + "/4　" + step.label;
  const color = mirror ? (winding ? "#ffae89" : "#5eead4") : enemy.recoveryLesson ? "#80f4af" : step.color;

  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = winding ? 4 : 2;
  ctx.strokeRect(enemy.x - 4, enemy.y - 4, enemy.w + 8, enemy.h + 8);
  ctx.font = "bold 12px sans-serif";
  ctx.textAlign = "center";
  ctx.lineWidth = 4;
  ctx.strokeStyle = "#0b1020";
  ctx.fillStyle = color;
  ctx.strokeText(label, safeX, enemy.y - 34);
  ctx.fillText(label, safeX, enemy.y - 34);
  ctx.restore();
  drawPetrifyLabel(enemy, enemy.y - 49);
}
