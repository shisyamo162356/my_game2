// ボス戦の支援アイテムと、1プレイ2回の盾ボム。
const POWER_SHIELD_TIME = 10;
const POWER_SHIELD_COUNT = 3;
const POWER_SPLIT_TIME = 10;
const SPLIT_SPREAD = 0.22;
const SPLIT_BOUNCES = 3;
const SPLIT_BULLET_LIFE = 4.5;
const SHIELD_BOMB_COUNT = 8;
const SHIELD_BOMB_CHARGES = 2;
const SHIELD_BOMB_TIME = 5;
const SHIELD_BOMB_SIZE = 27;
const SHIELD_BOMB_SPEED = 560;
const POWER_ITEM_LIFE = 9;
const ITEM_DEFS = {
  shield: {mark:"盾", color:"#7dd3fc"},
  split: {mark:"分", color:"#f0abfc"}
};

const power = {
  items: [], itemRound: 0, dropTimer: 0, shieldTimer: 0, splitTimer: 0,
  bombsLeft: SHIELD_BOMB_CHARGES, bombTimer: 0, bombShields: []
};

function resetPowerups() {
  power.items = [];
  power.itemRound = 0;
  power.dropTimer = 0;
  power.shieldTimer = 0;
  power.splitTimer = 0;
  power.bombsLeft = SHIELD_BOMB_CHARGES;
  power.bombTimer = 0;
  power.bombShields = [];
}

function isBombActive() {
  return power.bombTimer > 1e-9;
}

function inBombPhase() {
  return enemies.some(e => e.alive &&
    (e.type === "enduranceBoss" || (e.type === "finalBoss" && finalIsSurvival(e))));
}

function useShieldBomb() {
  if (gameState !== "play" || !inBombPhase() || player.hp <= 0 ||
      isBombActive() || power.bombsLeft <= 0) return false;
  power.bombsLeft--;
  playSfx("bomb");
  power.bombTimer = SHIELD_BOMB_TIME;
  const cx = player.x + player.w / 2;
  const cy = player.y + player.h / 2;
  const half = SHIELD_BOMB_SIZE / 2;
  power.bombShields = Array.from({length:SHIELD_BOMB_COUNT},(_,i)=>{
    const a = 0.28 + i * 2 * Math.PI / SHIELD_BOMB_COUNT;
    const speed = SHIELD_BOMB_SPEED * (0.94 + 0.025 * i);
    return {
      x: Math.max(0, Math.min(canvas.width-SHIELD_BOMB_SIZE,cx + Math.cos(a)*20 - half)),
      y: Math.max(0, Math.min(floor.y-SHIELD_BOMB_SIZE,cy + Math.sin(a)*20 - half)),
      w: SHIELD_BOMB_SIZE, h: SHIELD_BOMB_SIZE, vx: Math.cos(a)*speed, vy: Math.sin(a)*speed
    };
  });
  createReflectEffect(cx, cy, true);
  return true;
}

function updateBombShields(dt) {
  for (const orb of power.bombShields) {
    const x = orb.x, y = orb.y;
    orb.x += orb.vx * dt;
    orb.y += orb.vy * dt;
    const right = canvas.width - orb.w;
    const bottom = floor.y - orb.h;
    if (orb.x < 0 && orb.vx < 0) { orb.x = -orb.x; orb.vx *= -1; }
    if (orb.x > right && orb.vx > 0) { orb.x = 2*right-orb.x; orb.vx *= -1; }
    if (orb.y < 0 && orb.vy < 0) { orb.y = -orb.y; orb.vy *= -1; }
    if (orb.y > bottom && orb.vy > 0) { orb.y = 2*bottom-orb.y; orb.vy *= -1; }
    // 1フレーム分の移動範囲を含め、速い盾が弾を飛び越えないようにする。
    orb.sweep = {x:Math.min(x,orb.x),y:Math.min(y,orb.y),
      w:orb.w+Math.abs(x-orb.x),h:orb.h+Math.abs(y-orb.y)};
  }
}

function spawnPowerup(boss) {
  const type = boss.type==="mirrorBoss" && Math.random()<.5 ? "split" : "shield";
  const pcx = player.x+player.w/2;
  let x = 43 + Math.random()*(canvas.width-86);
  if (Math.abs(x-pcx)<57) x += pcx<canvas.width/2 ? 118 : -118;
  const y = floor.y-20 - (Math.random()<0.4 ? 67*Math.random() : 0);
  power.items.push({ type, x:x-10, y:y-10, w:20, h:20, life:POWER_ITEM_LIFE });
}

function collectPowerup(item) {
  if (item.type === "shield") power.shieldTimer = POWER_SHIELD_TIME;
  if (item.type === "split") power.splitTimer = POWER_SPLIT_TIME;
  createReflectEffect(item.x+10,item.y+10,item.type==="shield");
}

function updatePowerups(dt) {
  for (const key of ["shieldTimer","splitTimer","bombTimer"]) {
    power[key] = Math.max(0, power[key]-dt);
  }
  if (!isBombActive()) power.bombShields = [];

  const boss = enemies.find(e=>e.alive && (e.type === "enduranceBoss" || e.type === "mirrorBoss" || (e.type === "finalBoss" && !e.move.startsWith("finish"))));
  if (!boss) {
    power.items = [];
    power.itemRound = 0;
    return;
  }
  if (power.itemRound !== round) {
    power.items = [];
    power.itemRound = round;
    power.dropTimer = 1.3+Math.random()*1.7;
  }
  power.dropTimer -= dt;
  if (power.dropTimer <= 0 && power.items.length < 2) {
    spawnPowerup(boss);
    power.dropTimer = 4.2+Math.random()*2.3;
  }

  power.items = power.items.filter(item=>{
    item.life -= dt;
    if (item.life<=0) return false;
    if (!aabb(item,player)) return true;
    collectPowerup(item);
    return false;
  });
}

function drawPowerups() {
  ctx.save();
  ctx.font = "bold 13px sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineWidth = 2;
  for (const item of power.items) {
    const def = ITEM_DEFS[item.type];
    if (item.life<2 && Math.floor(item.life*7)%2===0) continue;
    ctx.fillStyle = "#15243c";
    ctx.strokeStyle = def.color;
    ctx.fillRect(item.x,item.y,item.w,item.h);
    ctx.strokeRect(item.x,item.y,item.w,item.h);
    ctx.fillStyle = def.color;
    ctx.fillText(def.mark,item.x+10,item.y+10);
  }
  ctx.restore();
}

function drawPowerHud() {
  if (gameState === "title" || (gameState === "win" && !isBombActive())) return;
  ctx.save();
  ctx.font = "bold 12px sans-serif";
  ctx.fillStyle = "#a5f3fc";
  ctx.textAlign = "right";
  if (isBombActive()) ctx.fillText("無敵 " + power.bombTimer.toFixed(1) + "秒", 620, 91);
  ctx.textAlign = "left";
  if (power.shieldTimer>0) ctx.fillText("盾3枚 " + Math.ceil(power.shieldTimer) + "秒", 10, 101);
  if (power.splitTimer>0) {
    ctx.fillStyle = "#f0abfc";
    ctx.fillText("反射分裂 " + Math.ceil(power.splitTimer) + "秒", 10, 119);
  }
  ctx.restore();
}
