const LEVELS={easy:10,normal:5,hard:2};
let difficulty="normal",healsLeft=LEVELS[difficulty];
const healStock=document.getElementById("healStock");
const difficulties=[...document.querySelectorAll("#difficulty [data-level]")];
for(const btn of difficulties){
  btn.addEventListener("click",()=>{
    if(gameState==="play"||gameState==="pause")return;
    difficulty=btn.dataset.level;healsLeft=LEVELS[difficulty];syncDifficulty();
  });
}
function syncDifficulty(){
  const training=enemies.some(e=>e.alive&&e.type==="sequenceBoss"&&e.recoveryLesson==="heal");
  const label=training?"右クリック：練習回復（消費なし）":"右クリック回復 "+healsLeft+" / "+LEVELS[difficulty];
  if(healStock.textContent!==label)healStock.textContent=label;
  const locked=gameState==="play"||gameState==="pause";
  for(const b of difficulties)if(b.disabled!==locked)b.disabled=locked;
  for(const b of difficulties){
    const pressed=String(b.dataset.level===difficulty);
    if(b.getAttribute("aria-pressed")!==pressed)b.setAttribute("aria-pressed",pressed);
  }
}
function useFullHeal(){
  if(gameState!=="play"||player.hp<=0||player.hp>=MAX_HP)return false;
  const lesson=enemies.find(e=>e.alive&&e.type==="sequenceBoss"&&e.recoveryLesson);
  if(lesson && lesson.recoveryLesson!=="heal")return false;
  if(!lesson&&healsLeft<=0)return false;
  if(!lesson)healsLeft--;
  const gain=MAX_HP-player.hp;
  player.hp=MAX_HP;
  player.hitTimer=Math.max(player.hitTimer,.8);
  createHealEffect(player.x+player.w/2,player.y+player.h/2,gain);
  playSfx("heal");
  if(lesson){lesson.hp=0;finishEnemy(lesson);}
  return true;
}
canvas.addEventListener("contextmenu",e=>{
  if(e.button===2 || gameState==="play")e.preventDefault();
});

function updateRecoveryLesson(e,dt){
  if(e.recoveryLesson!=="barrage")return;
  e.lessonClock+=dt;
  if(e.lessonClock>=3 && !e.lessonFired){
    e.lessonFired=true;
    player.hp=1;
    createHitEffect(player.x+player.w/2,player.y+player.h/2);
    triggerStompShake();playSfx("frenzy");
  }
  if(e.lessonClock>=3.7)e.recoveryLesson="heal";
}
function drawRecoveryLesson(){
  const e=enemies.find(e=>e.alive&&e.recoveryLesson==="barrage");
  if(!e)return;
  const t=e.lessonClock;
  ctx.save();
  if(t<3){
    ctx.globalAlpha=.2+.65*t/3;ctx.shadowBlur=9+t*5;ctx.shadowColor="#fb74bb";ctx.fillStyle="#ff97c9";
    ctx.beginPath();ctx.arc(e.x+e.w/2,e.y+e.h/2,7+t*5,0,Math.PI*2);ctx.fill();
  }else{
    ctx.globalAlpha=Math.max(0,1-(t-3)/.70);
    ctx.fillStyle="#ffd7eb";
    const x=e.x+e.w/2,y=e.y+e.h/2;
    for(let wave=0;wave<5;wave++)for(let i=0;i<32;i++){
      const a=i*Math.PI/16+wave*.085,r=18+(t-3)*660-wave*27;
      if(r>0)ctx.fillRect(x+Math.cos(a)*r,y+Math.sin(a)*r,7,7);
    }
  }
  ctx.restore();
}
