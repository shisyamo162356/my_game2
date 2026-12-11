// ROUND 8：倒すのではなく、弾幕を時間切れまでしのぐ。
const ENDURANCE_TIME = 30;
const ENDURANCE_FRENZY = 10;
const ENDURANCE_WAVE = 1.10;
const ENDURANCE_FRENZY_WAVE = 0.57;
const ENDURANCE_HIT_SIZE = 10;
const AIM_PHASE_TIME = 3.3;
const AIM_FRENZY_PHASE_TIME = 1.8;

const DANMAKU = {
  aim: { color: "#ff80b5", glow: "#ff3588", core: "#fff0f7", size: 8 },
  gap: { color: "#77eaff", glow: "#24bce7", core: "#eaffff", size: 8 },
  bloom: { color: "#d4a5ff", glow: "#9f63ff", core: "#f8edff", size: 7 }
};

function initEnduranceBoss(enemy) {
  enemy.x = canvas.width / 2 - enemy.w / 2;
  enemy.y = 51;
  enemy.vx = 0;
  enemy.surviveTime = ENDURANCE_TIME;
  enemy.waveTimer = 0.9;
  enemy.waveIndex = 0;
  enemy.aimPhase = 0;
  enemy.bodyAimed = true;
}

function enduranceBoss() {
  return enemies.find(e => e.alive && e.type === "enduranceBoss");
}

function endurancePlayerHitbox() {
  const size = ENDURANCE_HIT_SIZE;
  return { x: player.x + (player.w - size) / 2, y: player.y + (player.h - size) / 2, w: size, h: size };
}

function spawnDanmaku(enemy, angle, speed, kind, origin) {
  const style = DANMAKU[kind];
  const cx = origin ? origin.x : enemy.x + enemy.w / 2;
  const cy = origin ? origin.y : enemy.y + enemy.h / 2;
  const b = createBullet(cx, cy, angle, { owner: "enemy", ownerId: enemy.id, speed, danmaku: kind });
  b.w = b.h = style.size;
  b.x = cx - b.w / 2;
  b.y = cy - b.h / 2;
  bullets.push(b);
}

function danmakuPortals(frenzy) {
  const high = frenzy ? 119 : 138;
  return [{x:18,y:high}, {x:canvas.width-18,y:high+39}];
}

function phaseForEndurance(timeLeft) {
  const normalSpan = ENDURANCE_TIME - ENDURANCE_FRENZY;
  if (timeLeft > ENDURANCE_FRENZY + 1e-9) {
    return Math.floor((ENDURANCE_TIME - timeLeft + 1e-9) / AIM_PHASE_TIME);
  }
  return Math.ceil(normalSpan / AIM_PHASE_TIME) +
    Math.floor((ENDURANCE_FRENZY - timeLeft + 1e-9) / AIM_FRENZY_PHASE_TIME);
}

function fireEnduranceWave(enemy, frenzy) {
  // 時間帯ごとに本体／左右の役割を入れ替える。発射時の自機位置は静止した基準。
  const aim = shooterAim(enemy);
  const n = enemy.waveIndex++;
  const aimed = enemy.bodyAimed;
  playSfx(frenzy ? "frenzy" : "wave");
  const angles = aimed
    ? (frenzy ? [-0.54,-0.33,-0.16,0,0.16,0.33,0.54] : [-0.44,-0.22,0,0.22,0.44])
    : (frenzy ? [-0.61,-0.42,-0.23,0.23,0.42,0.61] : [-0.58,-0.37,-0.23,0.23,0.37,0.58]);
  for (const a of angles) {
    const speed = (frenzy ? 224 : 176) - Math.abs(a) * 23;
    spawnDanmaku(enemy, aim + a, speed, aimed ? "aim" : "gap");
  }

  fireEnduranceRings(enemy, frenzy, n, !aimed);
}

function fireEnduranceRings(enemy, frenzy, n, sideAimed) {
  // 左右で交互に発射。発狂時は3波に1回、両側から同時に広がる。
  const portals = danmakuPortals(frenzy);
  const sources = frenzy && n % 3 === 0 ? portals : [portals[n % 2]];
  for (const origin of sources) {
    const target = Math.atan2(player.y + player.h / 2 - origin.y, player.x + player.w / 2 - origin.x);
    const count = frenzy ? 14 : 10;
    const step = 2 * Math.PI / count;
    for (let i = 0; i < count; i++) {
      const angle = target + step * (i + (sideAimed ? 0 : 0.5));
      const speed = (frenzy ? 156 : 126) + (i % 2 ? 0 : 10);
      spawnDanmaku(enemy, angle, speed, sideAimed ? "aim" : "gap", origin);
    }
  }
}

function updateEnduranceBoss(enemy, dt) {
  const before = enemy.surviveTime;
  enemy.surviveTime = Math.max(0, before - dt);
  if (enemy.surviveTime < 1e-9) enemy.surviveTime = 0;
  if (!enemy.surviveTime) return;
  const frenzy = enemy.surviveTime <= ENDURANCE_FRENZY + 1e-9;
  const elapsed = ENDURANCE_TIME - enemy.surviveTime;

  // 中央寄りをゆったり移動。終盤は振幅よりテンポを上げる。
  const phase = elapsed * 0.86 + Math.max(0, ENDURANCE_FRENZY - enemy.surviveTime) * 0.53;
  enemy.x = canvas.width / 2 - enemy.w / 2 + Math.sin(phase) * 152;
  enemy.y = 51 + Math.sin(phase * 1.68) * 13;

  const nextPhase = phaseForEndurance(enemy.surviveTime);
  if (nextPhase !== enemy.aimPhase) {
    enemy.aimPhase = nextPhase;
    enemy.bodyAimed = nextPhase % 2 === 0;
  }
  enemy.waveTimer -= dt;
  if (before > ENDURANCE_FRENZY + 1e-9 && frenzy) enemy.waveTimer = 0;
  if (enemy.waveTimer <= 1e-9) {
    fireEnduranceWave(enemy, frenzy);
    enemy.waveTimer += frenzy ? ENDURANCE_FRENZY_WAVE : ENDURANCE_WAVE;
  }
}

function finishEnduranceIfSurvived() {
  const e = enduranceBoss();
  if (!e || e.surviveTime > 0 || player.hp <= 0) return;
  beginFinalForm(e);
}

function drawDanmakuBullet(b, x, y) {
  const style = DANMAKU[b.danmaku];
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.atan2(b.vy, b.vx));
  ctx.shadowColor = b.owner === "player" ? "#7dd3fc" : style.glow;
  ctx.shadowBlur = 7;
  ctx.fillStyle = style.color;
  ctx.beginPath();
  ctx.ellipse(0, 0, b.danmaku === "bloom" ? 4.2 : 6.6, 3.3, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = style.core;
  ctx.beginPath();
  ctx.ellipse(0.6, -0.45, b.danmaku === "bloom" ? 1.9 : 3.4, 1.6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawEndurancePortals(frenzy,clock,aimed){
  ctx.save();
  ctx.strokeStyle=aimed ? DANMAKU.aim.color : DANMAKU.gap.color;
  ctx.lineWidth=2;
  for(const gate of danmakuPortals(frenzy)){
    ctx.shadowColor=ctx.strokeStyle;ctx.shadowBlur=14;
    ctx.beginPath();
    ctx.arc(gate.x,gate.y,13+Math.sin(clock*6)*2,0,Math.PI*2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawEnduranceBoss(e) {
  const frenzy = e.surviveTime <= ENDURANCE_FRENZY + 1e-9;
  const x = e.x + e.w / 2, y = e.y + e.h / 2;
  const clock = ENDURANCE_TIME - e.surviveTime;
  const tone = e.bodyAimed ? DANMAKU.aim.color : DANMAKU.gap.color;
  drawEndurancePortals(frenzy,clock,!e.bodyAimed);
  ctx.save();
  ctx.translate(x, y);
  ctx.shadowColor = tone;
  ctx.shadowBlur = frenzy ? 21 : 12;
  for (let i = 0; i < 8; i++) {
    ctx.save();
    ctx.rotate(clock * (frenzy ? 1.1 : 0.64) + i * Math.PI / 4);
    ctx.strokeStyle = i % 2 ? tone : "#86f1ff";
    ctx.beginPath();
    ctx.ellipse(22, 0, 17, 8, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  ctx.fillStyle = tone;
  ctx.beginPath();
  ctx.arc(0, 0, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = "#fff4ff";
  ctx.beginPath();
  ctx.arc(0, 0, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawEnduranceHitbox() {
  if (!enduranceBoss() && !finalHasDanmaku()) return;
  const h = endurancePlayerHitbox();
  ctx.save();
  ctx.fillStyle = "#fff8ec";
  ctx.strokeStyle = "#44223b";
  ctx.lineWidth = 2;
  ctx.fillRect(h.x, h.y, h.w, h.h);
  ctx.strokeRect(h.x, h.y, h.w, h.h);
  ctx.restore();
}

function drawEnduranceHud() {
  const e = enduranceBoss();
  if (!e) return;
  const frenzy = e.surviveTime <= ENDURANCE_FRENZY + 1e-9;
  const tone = frenzy ? "#ff80b5" : "#a5b4fc";
  const cx = canvas.width / 2;
  ctx.save();
  ctx.fillStyle = "#151329";
  ctx.fillRect(cx - 98, 9, 196, 41);
  ctx.fillStyle = tone;
  ctx.textAlign = "center";
  ctx.font = "bold 17px monospace";
  ctx.fillText((frenzy ? "発狂 " : "耐久 ") + e.surviveTime.toFixed(1) + " 秒", cx, 28);
  ctx.fillRect(cx - 84, 35, 168 * e.surviveTime / ENDURANCE_TIME, 3);
  ctx.fillStyle = "#dbeafe";
  ctx.font = "10px sans-serif";
  ctx.fillText(e.bodyAimed ? "本体：桃・狙い　左右：水色・外し" : "本体：水色・外し　左右：桃・狙い", cx, 46);
  ctx.restore();
}
