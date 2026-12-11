// プレイヤー：移動・ジャンプ・状態・描画

const GRAVITY = 2000;
const JUMP_SPEED = 750;
const MOVE_SPEED = 300;
const MAX_JUMPS = 2;
const FALL_GRAVITY_RATE = 2;
const FAST_FALL_SPEED = 540;

const MAX_HP = 5;
const PLAYER_ID = "player";
const HIT_TIME = 1;

const player = {
  x: 80,
  y: 20,
  w: 32,
  h: 32,
  vx: 0,
  vy: 0,
  isGrounded: false,
  jumpsLeft: MAX_JUMPS,
  state: "idle",
  frameIndex: 0,
  frameTimer: 0,
  facing: 1,
  hp: MAX_HP,
  hitTimer: 0,
  aim: 0
};

// プレイヤーの初期化
function resetPlayer() {
  player.x = 80;
  player.y = 20;
  player.vx = 0;
  player.vy = 0;
  player.isGrounded = false;
  player.jumpsLeft = MAX_JUMPS;
  player.state = "idle";
  player.frameIndex = 0;
  player.frameTimer = 0;
  player.facing = 1;
  player.hp = MAX_HP;
  resetPetrify(player);
  player.hitTimer = 0;
  player.aim = 0;
}

// 状態ごとの色
const STATE_COLORS = {
  idle: "#7ef5e1",
  run: "#6dd3ff",
  jump: "#ffd166",
  fall: "#ff9999"
};

const ANIMS = {
  idle: { count: 2 },
  run: { count: 4 },
  jump: { count: 2 },
  fall: { count: 2 }
};

const FRAME_TIME = 0.12;
const keys = {};

// キー入力
document.addEventListener("keydown", (e) => {
  if (["ArrowRight", "ArrowLeft", "ArrowUp", "ArrowDown", "KeyW", "KeyA", "KeyS", "KeyD", "Space"].includes(e.code)) {
    e.preventDefault();
  }

  if (
    gameState === "play" &&
    ["Space", "KeyW", "ArrowUp"].includes(e.code) &&
    !keys.Space && !keys.KeyW && !keys.ArrowUp &&
    player.jumpsLeft > 0 &&
    !isPetrified(player)
  ) {
    player.vy = -JUMP_SPEED;
    player.jumpsLeft--;
    player.isGrounded = false;
  }

  keys[e.code] = true;
});

document.addEventListener("keyup", (e) => {
  keys[e.code] = false;
});

window.addEventListener("blur", () => {
  for (const key in keys) {
    keys[key] = false;
  }
});

// 床との当たり判定
function collideWithFloor(prevBottom) {
  const bottom = player.y + player.h;

  if (
    player.vy >= 0 &&
    prevBottom <= floor.y &&
    bottom >= floor.y &&
    player.x + player.w > floor.x &&
    player.x < floor.x + floor.w
  ) {
    player.y = floor.y - player.h;
    player.vy = 0;
    player.isGrounded = true;
    player.jumpsLeft = MAX_JUMPS;
  } else {
    player.isGrounded = false;
  }
}

// 状態を決める
function decideState() {
  if (!player.isGrounded) {
    if (player.vy < 0) {
      return "jump";
    }

    return "fall";
  }

  if (player.vx !== 0) {
    return "run";
  }

  return "idle";
}

// プレイヤーを動かす
function updatePlayer(dt) {
  player.vx = 0;

  if (!isPetrified(player) && (keys.ArrowRight || keys.KeyD)) {
    player.vx += MOVE_SPEED;
  }

  if (!isPetrified(player) && (keys.ArrowLeft || keys.KeyA)) {
    player.vx -= MOVE_SPEED;
  }

  player.x += player.vx * dt;

  player.x = Math.max(
    0,
    Math.min(player.x, canvas.width - player.w)
  );

  if (player.vx > 0) {
    player.facing = 1;
  }

  if (player.vx < 0) {
    player.facing = -1;
  }

  const prevBottom = player.y + player.h;

  if (!player.isGrounded && !isPetrified(player) && (keys.KeyS || keys.ArrowDown)) {
    player.vy = Math.max(player.vy, FAST_FALL_SPEED);
  }

  const g = player.vy > 0
    ? GRAVITY * FALL_GRAVITY_RATE
    : GRAVITY;

  player.vy += g * dt;
  player.y += player.vy * dt;

  collideWithFloor(prevBottom);

  const newState = decideState();

  if (newState !== player.state) {
    player.state = newState;
    player.frameIndex = 0;
    player.frameTimer = 0;
  }

  player.frameTimer += dt;

  if (player.frameTimer >= FRAME_TIME) {
    player.frameIndex =
      (player.frameIndex + 1) % ANIMS[player.state].count;

    player.frameTimer = 0;
  }

  if (player.hitTimer > 0) {
    player.hitTimer -= dt;
  }

  tickPetrify(player, dt);

  // 照準の向き：プレイヤーの中心から見たマウスの角度（９-６）
  const pcx = player.x + player.w / 2;
  const pcy = player.y + player.h / 2;
  player.aim = Math.atan2(mouse.y - pcy, mouse.x - pcx); // y の差が先
}

// 被弾判定・無敵時間を接触、ファイアバー、弾で共用する。
function damagePlayer(damage) {
  if (player.hp <= 0 || player.hitTimer > 0 || damage <= 0) return 0;
  const lost = Math.min(player.hp, damage);
  player.hp -= lost;
  player.hitTimer = HIT_TIME;
  return lost;
}

// プレイヤーを描く
function drawPlayer() {
  ctx.save();

  if (player.hitTimer > 0) {
    ctx.globalAlpha = 0.4;
  }

  ctx.fillStyle = isPetrified(player) ? STONE_COLOR : STATE_COLORS[player.state];

  let offsetY = 0;

  if (player.state === "idle") {
    offsetY = player.frameIndex * 2;
  }

  if (player.state === "run") {
    offsetY = player.frameIndex % 2 === 0 ? 0 : -3;
  }

  ctx.fillRect(
    player.x,
    player.y + offsetY,
    player.w,
    player.h
  );

  ctx.fillStyle = "#0b1020";

  const eyeX = player.facing === 1
    ? player.x + player.w - 9
    : player.x + 5;

  ctx.fillRect(
    eyeX,
    player.y + offsetY + 8,
    5,
    5
  );

  ctx.restore();

  drawPetrifyLabel(player, player.y >= 16 ? player.y - 7 : player.y + player.h + 15);

  // 照準の向きを度に直して表示（９-６）
  ctx.save();
  ctx.fillStyle = "#e8eeff";
  ctx.font = "14px monospace";
  ctx.textAlign = "left";
  ctx.fillText("aim = " + Math.round(player.aim * 180 / Math.PI), 10, 80);
  ctx.restore();
}

// 砲身を描く：照準の向きに回して描く（９-６）
// ★ main.js の draw から呼ばれる
function drawCannon() {
  ctx.save();
  ctx.translate(player.x + player.w / 2, player.y + player.h / 2);
  ctx.rotate(player.aim);
  ctx.fillStyle = "#ffd166";
  ctx.fillRect(0, -3, 28, 6);
  ctx.restore();
}
