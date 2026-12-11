// ゲーム全体の管理

let gameState = "title";
let score = 0;

// 回転する盾
const shield = {
  x: 0,
  y: 0,
  w: 18,
  h: 18,
  angle: 0,
  radius: 52,
  speed: 3
};

// 盾の位置を更新
function updateShield(dt) {
  shield.angle += shield.speed * dt;

  const pcx = player.x + player.w / 2;
  const pcy = player.y + player.h / 2;

  shield.x =
    pcx +
    Math.cos(shield.angle) * shield.radius -
    shield.w / 2;

  shield.y =
    pcy +
    Math.sin(shield.angle) * shield.radius -
    shield.h / 2;
}

// 盾と敵の当たり判定
function collideWithShield() {
  for (const enemy of enemies) {
    if (enemy.alive && aabb(shield, enemy)) {
      damageEnemy(enemy, SHIELD_DAMAGE, "shield");
    }
  }

  enemies = enemies.filter((enemy) => enemy.alive);
}

// 盾を描く
function drawShield() {
  ctx.save();

  ctx.fillStyle = "#6dd3ff";

  ctx.fillRect(
    shield.x,
    shield.y,
    shield.w,
    shield.h
  );

  ctx.strokeStyle = "#e8eeff";
  ctx.lineWidth = 2;

  ctx.strokeRect(
    shield.x,
    shield.y,
    shield.w,
    shield.h
  );

  ctx.restore();
}

// ゲームを初期化
function resetGame() {
  score = 0;

  resetPlayer();
  resetChasers();
  resetEnemies();
  resetBullets();
  resetEffects();

  shield.angle = 0;
  updateShield(0);
}

// ゲーム開始
function startGame() {
  resetGame();
  gameState = "play";
}

// キーボード操作
document.addEventListener("keydown", (e) => {
  if (e.repeat) {
    return;
  }

  if (
    e.code === "Enter" &&
    (gameState === "title" || gameState === "gameover")
  ) {
    startGame();
  }

  if (e.code === "KeyP") {
    if (gameState === "play") {
      gameState = "pause";
    } else if (gameState === "pause") {
      gameState = "play";
    }
  }
});

// クリックでも開始
canvas.addEventListener("pointerdown", (e) => {
  if (
    gameState === "title" ||
    gameState === "gameover"
  ) {
    startGame();
  } else if (gameState === "play") {
    const rect = canvas.getBoundingClientRect();
    mouse.x = e.clientX - rect.left;
    mouse.y = e.clientY - rect.top;
    const cx = player.x + player.w / 2;
    const cy = player.y + player.h / 2;
    player.aim = Math.atan2(mouse.y - cy, mouse.x - cx);
    shoot();
  }
});

// 更新処理
function update(dt) {
  if (gameState !== "play") {
    return;
  }

  const prevBottom = player.y + player.h;

  updatePlayer(dt);

  spawnEnemies(dt);
  updateEnemies(dt);

  // 踏みつけと接触判定
  collideWithEnemies(prevBottom);

  // 弾の判定前に、回転盾を今フレームの位置へ更新する。
  updateShield(dt);
  updateEffects(dt);
  updateBullets(dt);
  collideWithShield();

  // 踏みつけと盾を優先し、その後に索敵型の接触を判定する。
  updateChasers(dt);
  collideWithChasers();

  const newState = decideState();

  if (newState !== player.state) {
    player.state = newState;
    player.frameIndex = 0;
    player.frameTimer = 0;
  }

  if (player.hp <= 0) {
    gameState = "gameover";
  }
}

// 中央にメッセージを描く
function drawMessage(text, sub) {
  ctx.save();

  ctx.fillStyle = "#e8eeff";
  ctx.textAlign = "center";

  ctx.font = "bold 32px sans-serif";
  ctx.fillText(text, canvas.width / 2, 150);

  ctx.font = "16px sans-serif";
  ctx.fillText(sub, canvas.width / 2, 190);

  ctx.restore();
}

// HUDを描く
function drawHud() {
  ctx.save();

  ctx.fillStyle = "#e8eeff";
  ctx.textAlign = "left";

  // ラウンド表示
  ctx.font = "bold 20px monospace";
  ctx.fillText("ROUND " + round, 20, 30);

  // 敵の種類
  ctx.fillStyle = getEnemyType().color;
  ctx.font = "14px sans-serif";
  ctx.fillText(getEnemyType().name, 20, 52);


  // スコア
  ctx.fillStyle = "#e8eeff";
  ctx.textAlign = "right";
  ctx.font = "bold 18px monospace";
  ctx.fillText("SCORE " + score, 620, 30);

  // HP
  ctx.font = "14px monospace";

  ctx.fillText(
    "HP " + player.hp + "/" + MAX_HP,
    620,
    50
  );

  // HPバー
  ctx.strokeStyle = "#e8eeff";
  ctx.strokeRect(470, 60, 150, 12);

  ctx.fillStyle =
    player.hp <= 1 ? "#ff6666" : "#7ef5e1";

  ctx.fillRect(
    470,
    60,
    150 * player.hp / MAX_HP,
    12
  );

  ctx.textAlign = "center";
  ctx.font = "bold 12px sans-serif";
  ctx.fillStyle = "#ff6666";
  ctx.fillText("■  通常", 207, 345);
  ctx.fillStyle = "#a78bfa";
  ctx.fillText("◆  石化", 288, 345);
  ctx.fillStyle = "#4ade80";
  ctx.fillText("✚  HP吸収", 382, 345);
  ctx.fillStyle = "#f472b6";
  ctx.fillText("▰  高速反射", 485, 345);

  ctx.restore();
}

// 次の敵の予告
function drawNextEnemy() {
  if (enemies.length !== 0) {
    return;
  }

  const data = getEnemyType();

  ctx.save();

  ctx.textAlign = "center";
  ctx.fillStyle = data.color;

  ctx.font = "bold 18px monospace";

  ctx.fillText(
    "NEXT ENEMY",
    canvas.width / 2,
    125
  );

  ctx.font = "bold 32px sans-serif";

  ctx.fillText(
    data.name,
    canvas.width / 2,
    165
  );

  // 次の敵までの時間
  ctx.strokeStyle = "#e8eeff";
  ctx.strokeRect(240, 185, 160, 6);

  ctx.fillRect(
    240,
    185,
    160 * Math.min(spawnTimer / nextSpawn, 1),
    6
  );

  // 次のボスだけ攻略条件を予告する。
  ctx.fillStyle = "#fbbf24";
  ctx.font = "14px sans-serif";

  ctx.fillText(
    data.hint || "踏む・盾・射撃を使い分けよう",
    canvas.width / 2,
    215
  );

  ctx.restore();
}

// 半透明の暗い背景
function drawOverlay() {
  ctx.save();

  ctx.fillStyle = "rgba(11, 16, 32, 0.75)";

  ctx.fillRect(
    0,
    0,
    canvas.width,
    canvas.height
  );

  ctx.restore();
}

// 描画処理
function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  drawStage();

  // タイトル画面
  if (gameState === "title") {
    drawMessage(
      "踏破 - STOMP RUSH -",
      "Enter かクリックで始める"
    );

    ctx.save();

    ctx.textAlign = "center";
    ctx.fillStyle = "#aabbdc";
    ctx.font = "14px sans-serif";

    ctx.fillText(
      "A/D・←→ 移動 ／ W・↑・Space で2段ジャンプ",
      canvas.width / 2,
      230
    );

    ctx.fillText(
      "S・↓ 急降下 ／ クリック 射撃 ／ 回転盾で反射 ／ P ポーズ",
      canvas.width / 2,
      255
    );

    ctx.fillText(
      "耐性：通常 → 黄・踏み無効 → 青・盾無効 → 紫・弾反射",
      canvas.width / 2,
      280
    );
    ctx.fillText("耐性は2.5秒ごと。切り替えの直前は外枠が点滅。", canvas.width / 2, 304);

    ctx.restore();

    drawAim();
    return;
  }

  drawEnemies();
  drawChasers();
  drawPlayer();
  drawCannon();
  drawBullets();
  drawShield();
  drawEffects();
  drawHud();

  // 次の敵を予告
  if (gameState === "play") {
    drawNextEnemy();
  }

  // 一時停止
  if (gameState === "pause") {
    drawOverlay();
    drawMessage("PAUSE", "P でつづける");
  }

  // ゲームオーバー
  if (gameState === "gameover") {
    drawOverlay();

    drawMessage(
      "GAME OVER",
      "撃破数：" + score + "体"
    );

    ctx.save();

    ctx.textAlign = "center";
    ctx.fillStyle = "#e8eeff";
    ctx.font = "14px sans-serif";

    ctx.fillText(
      "Enter かクリックでもう一度",
      canvas.width / 2,
      230
    );

    ctx.restore();
  }

  drawAim();
}

// ゲームループ
let last = performance.now();

function loop(now) {
  const dt = Math.min(
    (now - last) / 1000,
    0.033
  );

  last = now;

  update(dt);
  draw();

  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);
