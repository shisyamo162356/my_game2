// ファイアバー：敵の種類に連動するステージギミック

const BALL_COUNT = 5;
const BALL_GAP = 20;
const BALL_SIZE = 14;

const SHOOTER_BAR_SPEED = 0.75;

let bars = [];
let barTime = 0;
let barRound = 0;

// ファイアバーを作る
function createBar(
  cx,
  cy,
  speed,
  count = BALL_COUNT,
  gap = BALL_GAP,
  size = BALL_SIZE,
  mode = "normal"
) {
  return {
    cx: cx,
    cy: cy,
    baseX: cx,
    baseY: cy,
    angle: 0,
    speed: speed,
    count: count,
    gap: gap,
    size: size,
    mode: mode
  };
}

// 敵の種類に応じてファイアバーを設定
function setupBars(type) {
  bars = [];
  barTime = 0;

  switch (type) {

    // 通常型：固定軸
    case "normal":
      bars.push(
        createBar(320, 190, 1.5)
      );

      bars.push(
        createBar(120, 150, -2)
      );
      break;

    // 高速型：左右に往復
    case "fast":
      bars.push(
        createBar(320, 190, 2, 5, 20, 14, "slide")
      );

      bars.push(
        createBar(120, 140, -1.8)
      );
      break;

    // 停止型：回転と停止
    case "stopGo":
      bars.push(
        createBar(200, 180, 2.5, 5, 20, 14, "stopGo")
      );

      bars.push(
        createBar(440, 180, -2.5, 5, 20, 14, "stopGo")
      );
      break;

    // 跳躍型：上下に揺れる
    case "jumper":
      bars.push(
        createBar(200, 170, 1.8, 5, 20, 14, "bounce")
      );

      bars.push(
        createBar(440, 170, -1.8, 5, 20, 14, "bounce")
      );
      break;

    // 追跡型：回転軸が楕円軌道を描く
    case "chaser":
      bars.push(
        createBar(320, 160, 2, 5, 20, 14, "orbit")
      );

      bars.push(
        createBar(120, 170, -1.5)
      );
      break;

    // 大型：巨大ファイアバー
    case "large":
      bars.push(
        createBar(320, 160, 0.9, 7, 23, 22, "giant")
      );
      break;

    // 射撃型：床付近の回避経路を残す短いバー1本。
    case "shooter":
      bars.push(createBar(320, 155, SHOOTER_BAR_SPEED, 4, 18, 12));
      break;

    default:
      bars.push(
        createBar(320, 190, 1.5)
      );
      break;
  }
}

// 初期化
function resetBars() {
  barRound = round;
  setupBars(getEnemyType().type);
}

// 火の玉の位置を求める
function ballsOf(bar) {
  const balls = [];

  for (let i = 1; i <= bar.count; i++) {
    const dist = i * bar.gap;

    const x =
      bar.cx + Math.cos(bar.angle) * dist;

    const y =
      bar.cy + Math.sin(bar.angle) * dist;

    balls.push({
      x: x - bar.size / 2,
      y: y - bar.size / 2,
      w: bar.size,
      h: bar.size
    });
  }

  return balls;
}

// ファイアバーを動かす
function updateBars(dt) {

  // 次の敵が出るまでは休憩
  if (enemies.length === 0) {
    bars = [];
    barRound = 0;
    return;
  }

  // 新しい敵が出現したら設定を変更
  if (barRound !== round) {
    barRound = round;
    setupBars(enemies[0].type);
  }

  barTime += dt;

  for (const bar of bars) {

    // 基本の回転
    if (bar.mode === "stopGo") {

      // 敵の停止・移動と連動
      if (enemies[0].moving) {
        bar.angle += bar.speed * dt;
      }

    } else {
      bar.angle += bar.speed * dt;
    }

    // 高速型：左右に往復
    if (bar.mode === "slide") {
      bar.cx =
        bar.baseX + Math.sin(barTime * 1.8) * 150;
    }

    // 跳躍型：上下に揺れる
    if (bar.mode === "bounce") {
      const phase = bar.baseX > 320 ? Math.PI : 0;

      bar.cy =
        bar.baseY +
        Math.sin(barTime * 2.5 + phase) * 60;
    }

    // 追跡型：楕円軌道
    if (bar.mode === "orbit") {
      bar.cx =
        bar.baseX + Math.cos(barTime * 1.2) * 130;

      bar.cy =
        bar.baseY + Math.sin(barTime * 1.2) * 50;
    }
  }
}

// プレイヤーとの当たり判定
function collideWithBars() {
  if (player.hitTimer > 0) {
    return;
  }

  for (const bar of bars) {
    for (const ball of ballsOf(bar)) {
      if (aabb(player, ball)) {
        damagePlayer(1);
        return;
      }
    }
  }
}

// ファイアバーを描く
function drawBars() {
  ctx.save();

  for (const bar of bars) {

    // 回転軸
    const centerSize =
      bar.mode === "giant" ? 18 : 10;

    ctx.fillStyle = "#64748b";

    ctx.fillRect(
      bar.cx - centerSize / 2,
      bar.cy - centerSize / 2,
      centerSize,
      centerSize
    );

    // 火の玉
    ctx.fillStyle =
      bar.mode === "giant"
        ? "#ef4444"
        : "#f97316";

    for (const ball of ballsOf(bar)) {
      ctx.fillRect(
        ball.x,
        ball.y,
        ball.w,
        ball.h
      );

      // 火の玉の中心を明るくする
      ctx.fillStyle = "#fbbf24";

      ctx.fillRect(
        ball.x + ball.w * 0.25,
        ball.y + ball.h * 0.25,
        ball.w * 0.5,
        ball.h * 0.5
      );

      ctx.fillStyle =
        bar.mode === "giant"
          ? "#ef4444"
          : "#f97316";
    }
  }

  ctx.restore();
}
