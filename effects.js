// 命中・反射・回復の演出。どの粒子にも当たり判定はない。
const HIT_SPARK_COUNT = 12;
const HIT_EFFECT_TIME = 0.30;
const REFLECT_EFFECT_TIME = 0.24;
const HEAL_EFFECT_TIME = 0.65;
let sparks = [];
let healLabels = [];

function resetEffects() {
  sparks = [];
  healLabels = [];
}

function burstEffect(x, y, count, colors, life) {
  for (let i = 0; i < count; i++) {
    const angle = i * 2 * Math.PI / count;
    const speed = 85 + Math.random() * 90;
    sparks.push({
      x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
      size: 2 + Math.random() * 3, color: colors[i % colors.length], life, maxLife: life
    });
  }
}

function createHitEffect(x, y) {
  burstEffect(x, y, HIT_SPARK_COUNT, ["#ffdc45", "#ff8c2a"], HIT_EFFECT_TIME);
}

function createReflectEffect(x, y, byShield) {
  burstEffect(x, y, 9, byShield ? ["#e0f2fe", "#7dd3fc"] : ["#fbcfe8", "#f472b6"], REFLECT_EFFECT_TIME);
}

function createHealEffect(x, y, amount) {
  burstEffect(x, y, 10, ["#86efac", "#4ade80"], HIT_EFFECT_TIME);
  healLabels.push({ x, y, life: HEAL_EFFECT_TIME, amount });
}

function updateEffects(dt) {
  for (const spark of sparks) {
    spark.x += spark.vx * dt;
    spark.y += spark.vy * dt;
    spark.life -= dt;
  }
  for (const label of healLabels) {
    label.y -= 36 * dt;
    label.life -= dt;
  }
  sparks = sparks.filter((s) => s.life > 1e-9);
  healLabels = healLabels.filter((l) => l.life > 1e-9);
}

function drawEffects() {
  ctx.save();
  for (const spark of sparks) {
    ctx.globalAlpha = spark.life / spark.maxLife;
    ctx.fillStyle = spark.color;
    ctx.fillRect(spark.x - spark.size / 2, spark.y - spark.size / 2, spark.size, spark.size);
  }
  ctx.textAlign = "center";
  ctx.font = "bold 16px sans-serif";
  ctx.fillStyle = "#86efac";
  ctx.strokeStyle = "#0b1020";
  ctx.lineWidth = 3;
  for (const label of healLabels) {
    ctx.globalAlpha = label.life / HEAL_EFFECT_TIME;
    const text = "+" + label.amount + " HP";
    ctx.strokeText(text, label.x, label.y);
    ctx.fillText(text, label.x, label.y);
  }
  ctx.restore();
}
