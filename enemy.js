// 敵：連戦・行動・HP・当たり判定・描画

const MAX_ENEMIES = 1;
const NEXT_ENEMY_TIME = 1;

const STOMP_DAMAGE = 3;
const SHIELD_DAMAGE = 1;
const ENEMY_HIT_TIME = 0.5;
const DEFAULT_ENEMY_HP = 3;

let enemies = [];
let spawnTimer = 0;
let nextSpawn = NEXT_ENEMY_TIME;
let round = 1;
let nextEnemyId = 1;

// 敵の種類
const ENEMY_TYPES = [
  {
    type: "sequenceBoss",
    name: "稽古の門番",
    color: "#fbbf24",
    size: 53,
    speed: 0,
    hint: "攻略：盾 → 踏み → ショット"
  },
  {
    type: "normal",
    name: "通常型",
    color: "#ff6666",
    speed: 90,
    size: 32
  },
  {
    type: "fast",
    name: "高速型",
    color: "#fb923c",
    speed: 210,
    size: 32
  },
  {
    type: "stopGo",
    name: "停止型",
    color: "#ffd166",
    speed: 240,
    size: 32
  },
  {
    type: "jumper",
    name: "跳躍型",
    color: "#a78bfa",
    speed: 110,
    size: 32
  },
  {
    type: "chaser",
    name: "追跡型",
    color: "#f472b6",
    speed: 190,
    size: 32
  },
  {
    type: "large",
    name: "大型",
    color: "#ef4444",
    speed: 140,
    size: 72,
    hp: 6
  },
  {
    type: "shooter",
    name: "射撃型",
    color: "#818cf8",
    speed: 100,
    size: 40
  },
  {
    type: "mirrorBoss",
    name: "反鏡の番人",
    color: "#2dd4bf",
    size: 58,
    speed: 82,
    hint: "攻略：敵の弾を盾で返して当てる"
  },
  {
    type: "enduranceBoss",
    name: "月華の弾幕守",
    color: "#a78bfa",
    size: 50,
    speed: 0,
    hint: "攻略：" + ENDURANCE_TIME + "秒間、弾幕をかわす"
  }
];

// ラウンドに対応する敵の種類
function getEnemyType() {
  return ENEMY_TYPES[(round - 1) % ENEMY_TYPES.length];
}

// 敵を作る
function createEnemy() {
  const data = getEnemyType();

  // 連戦を1周するごとに強化
  const cycle = Math.floor(
    (round - 1) / ENEMY_TYPES.length
  );

  const speed = Math.min(
    data.speed * (1 + cycle * 0.15),
    420
  );

  // プレイヤーから離れた側に出現
  const spawnLeft = player.x > canvas.width / 2;

  return initEnemyCombat({
    x: spawnLeft ? 0 : canvas.width - data.size,
    y: floor.y - data.size,
    w: data.size,
    h: data.size,
    vx: spawnLeft ? speed : -speed,
    vy: 0,
    speed: data.type === "shooter" || isGimmickBoss(data) ? data.speed : speed,
    alive: true,
    type: data.type,
    name: data.name,
    color: data.color,
    timer: 0,
    moving: true,

    // 耐久力
    hp: data.hp ?? DEFAULT_ENEMY_HP,
    maxHp: data.hp ?? DEFAULT_ENEMY_HP,
    hitTimer: 0
  });
}

function initEnemyCombat(enemy) {
  enemy.id = nextEnemyId++;
  enemy.resistanceIndex = 0;
  enemy.resistanceTimer = 0;
  resetPetrify(enemy);
  if (enemy.type === "enduranceBoss") initEnduranceBoss(enemy);
  if (enemy.type === "sequenceBoss") enemy.x = canvas.width / 2 - enemy.w / 2;
  if (enemy.type === "shooter" || enemy.type === "mirrorBoss") enemy.shotTimer = nextShooterInterval();
  return enemy;
}

// 敵とラウンドを初期化
function resetEnemies() {
  enemies = [];
  round = 1;
  spawnTimer = 0;
  nextSpawn = NEXT_ENEMY_TIME;

  enemies.push(createEnemy());
}

// 次の敵を出す
function spawnEnemies(dt) {
  if (enemies.length >= MAX_ENEMIES) {
    return;
  }

  spawnTimer += dt;

  if (spawnTimer >= nextSpawn) {
    const enemy = createEnemy();
    enemies.push(enemy);
    spawnTimer = 0;
  }
}

// 敵にダメージを与える共通関数
function damageEnemy(enemy, damage, attackType) {
  if (enemy.recoveryLesson) return 0;
  if (enemy.alive && enemy.type==="finalBoss" && damage>0) return finalAcceptHit(enemy,attackType);
  if (!enemy.alive || enemy.hitTimer > 0 || damage <= 0 ||
      !canDamageEnemy(enemy, attackType)) return 0;

  const lost = Math.min(enemy.hp, enemy.type === "sequenceBoss" ? 1 : damage);
  enemy.hp -= lost;
  enemy.hitTimer = ENEMY_HIT_TIME;

  if (enemy.hp <= 0 && enemy.type==="sequenceBoss") {
    enemy.hp=1;
    enemy.recoveryLesson="barrage";
    enemy.lessonClock=0;
    clearRoundBullets();
  } else if (enemy.hp <= 0) finishEnemy(enemy);
  return lost;
}

function finishEnemy(enemy) {
  if (!enemy.alive) return;
  enemy.alive = false;
  score++;
  clearRoundBullets();
  if (enemy.type === "finalBoss") {
    power.items = [];
    gameState = "win";
    return;
  }
  round++;
  spawnTimer = 0;
}

// 敵を動かす
function updateEnemies(dt) {
  for (const enemy of enemies) {
    if (!enemy.alive) {
      continue;
    }

    if(enemy.recoveryLesson){updateRecoveryLesson(enemy,dt);continue;}
    if (enemy.type === "enduranceBoss") {
      updateEnduranceBoss(enemy, dt);
      continue;
    }
    if (enemy.type === "finalBoss") {
      enemy.hitTimer = Math.max(0, enemy.hitTimer - dt);
      updateFinalBoss(enemy, dt);
      continue;
    }
    if (!isGimmickBoss(enemy)) updateResistance(enemy, dt);
    const frozen = isPetrified(enemy);
    tickPetrify(enemy, dt);

    // 被弾後の無敵時間
    enemy.hitTimer = Math.max(
      0,
      enemy.hitTimer - dt
    );

    if (frozen) continue;
    enemy.timer += dt;
    if (enemy.type === "shooter") {
      updateShooter(enemy, dt);
      continue;
    }
    if (isGimmickBoss(enemy)) {
      updateBoss(enemy, dt);
      continue;
    }

    // 停止型
    if (enemy.type === "stopGo") {
      if (enemy.timer >= 0.8) {
        enemy.moving = !enemy.moving;
        enemy.timer = 0;
      }
    }

    // 跳躍型
    if (enemy.type === "jumper") {
      if (
        enemy.timer >= 1.3 &&
        enemy.y + enemy.h >= floor.y
      ) {
        enemy.vy = -550;
        enemy.timer = 0;
      }

      enemy.vy += 1500 * dt;
      enemy.y += enemy.vy * dt;

      if (enemy.y + enemy.h >= floor.y) {
        enemy.y = floor.y - enemy.h;
        enemy.vy = 0;
      }
    }

    // 追跡型
    if (enemy.type === "chaser") {
      const distance =
        player.x + player.w / 2 -
        (enemy.x + enemy.w / 2);

      if (Math.abs(distance) > 4) {
        enemy.vx = distance > 0
          ? enemy.speed
          : -enemy.speed;
      } else {
        enemy.vx = 0;
      }
    }

    // 横方向に移動
    if (enemy.type !== "stopGo" || enemy.moving) {
      enemy.x += enemy.vx * dt;
    }

    // 左端で跳ね返る
    if (enemy.x < 0) {
      enemy.x = 0;
      enemy.vx = Math.abs(enemy.vx);
    }

    // 右端で跳ね返る
    if (enemy.x + enemy.w > canvas.width) {
      enemy.x = canvas.width - enemy.w;
      enemy.vx = -Math.abs(enemy.vx);
    }
  }
}

// 敵に接触したときの共通ダメージ処理
function damagePlayerFromEnemy(enemy) {
  if (!damagePlayer(1)) return;

  if (player.x < enemy.x) {
    player.x -= 24;
  } else {
    player.x += 24;
  }

  player.x = Math.max(0, Math.min(player.x, canvas.width - player.w));
}

// プレイヤーと敵の当たり判定
function collideWithEnemies(prevBottom) {
  for (const enemy of enemies) {
    if (!enemy.alive || enemy.recoveryLesson || enemy.type === "enduranceBoss" ||
        (enemy.type==="finalBoss" && !finalDuelIsOpen(enemy))) continue;

    // 上から踏んだ場合
    if (
      aabb(player, enemy) &&
      prevBottom <= enemy.y &&
      player.vy > 0
    ) {
      const beforeSwap=enemy.swapSerial;
      damageEnemy(enemy, STOMP_DAMAGE, "stomp");
      if(enemy.swapSerial!==beforeSwap)continue;
      triggerStompShake();
      playSfx("stomp");

      // プレイヤーを跳ね返す
      player.y = enemy.y - player.h;
      player.vy = -JUMP_SPEED / 2;
      player.isGrounded = false;

      // 空中ジャンプを1回回復
      player.jumpsLeft = Math.max(
        player.jumpsLeft,
        1
      );

    // 横や下から接触した場合
    } else if (
      enemy.type !== "sequenceBoss" && enemy.type !== "finalBoss" && aabb(player, enemy)
    ) {
      damagePlayerFromEnemy(enemy);
    }
  }

  enemies = enemies.filter((enemy) => enemy.alive);
}

// 敵のHPゲージ
function drawEnemyHp(enemy) {
  if (enemy.maxHp <= 1) {
    return;
  }

  const x = enemy.x;
  const y = enemy.y - 15;
  const w = enemy.w;
  const h = 7;

  ctx.fillStyle = "#342b40";
  ctx.fillRect(x, y, w, h);

  ctx.fillStyle = "#ff6666";
  ctx.fillRect(
    x,
    y,
    w * enemy.hp / enemy.maxHp,
    h
  );

  ctx.strokeStyle = "#e8eeff";
  ctx.lineWidth = 1;
  ctx.strokeRect(x, y, w, h);

  ctx.fillStyle = "#e8eeff";
  ctx.font = "12px monospace";
  ctx.textAlign = "center";

  ctx.fillText(
    "HP " + enemy.hp + "/" + enemy.maxHp,
    enemy.x + enemy.w / 2,
    y - 5
  );
}

// 敵を描く
function drawEnemies() {
  for (const enemy of enemies) {
    if (!enemy.alive) continue;
    if (enemy.type === "enduranceBoss") {
      drawEnduranceBoss(enemy);
      continue;
    }
    if (enemy.type === "finalBoss") {
      if(enemy.move==="cataclysm")drawEnduranceBoss({...enemy,surviveTime:Math.max(0,enemy.moveDuration-enemy.attackClock)});
      else if(!finalIsSurvival(enemy)){
        if(enemy.move==="finishCharge" || enemy.move==="finishBurst"){
          ctx.save();ctx.globalAlpha=.58;
          drawFinalForm({...enemy,h:25,y:floor.y-25});ctx.restore();
        }else{
          for(const after of enemy.acroTrail){
            ctx.save();ctx.globalAlpha=after.life*.92;
            drawFinalForm({...enemy,x:after.x,y:after.y,tilt:after.tilt,move:"trail",hitTimer:0});
            ctx.restore();
          }
          drawFinalForm(enemy);
        }
      }
      continue;
    }

    ctx.save();

    // 被弾時に点滅
    if (enemy.hitTimer > 0) {
      ctx.globalAlpha =
        Math.floor(enemy.hitTimer * 20) % 2 === 0
          ? 0.35
          : 1;
    }

    ctx.fillStyle = isPetrified(enemy)
      ? STONE_COLOR : (resistanceOf(enemy).color || enemy.color);

    ctx.fillRect(
      enemy.x,
      enemy.y,
      enemy.w,
      enemy.h
    );

    // 敵の目
    ctx.fillStyle = "#111a33";

    const eyeX = enemy.vx >= 0
      ? enemy.x + enemy.w - 10
      : enemy.x + 5;

    ctx.fillRect(
      eyeX,
      enemy.y + 8,
      5,
      5
    );

    // 停止中のマーク
    if (enemy.type === "stopGo" && !enemy.moving) {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(enemy.x + 10, enemy.y + 17, 3, 9);
      ctx.fillRect(enemy.x + 18, enemy.y + 17, 3, 9);
    }

    ctx.globalAlpha = 1;

    drawEnemyHp(enemy);
    if (isGimmickBoss(enemy)) drawBossGimmick(enemy);
    else drawResistance(enemy);
    if (enemy.type === "shooter") drawShooterWarning(enemy);

    ctx.restore();
  }
}
