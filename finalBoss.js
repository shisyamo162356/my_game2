// 月華の刃：防御を読みながら戦う決闘 → 40秒の耐久 → フィニッシュ。
const FINAL_HP = 20;
const FINAL_CHARGE = 3;
const FINAL_SEAL_HP = 5;
const FINAL_WARNING_TIME = 2.4;
const FINAL_LAST_STAND_TIME = 10;
const FINAL_LAST_LASERS = [
  {at:2.0,sweep:.95},{at:3.65,sweep:.88},{at:5.05,sweep:.78},
  {at:6.30,sweep:.70},{at:7.40,sweep:.65},{at:8.40,sweep:.60},{at:9.25,sweep:.55}
];
const FINAL_LAST_SAFE = [
  {at:0,check:2.25,pattern:"checker",variant:1},
  {at:4.20,check:6.55,pattern:"split",variant:0}
];
const FINAL_HIT_GAP = 3;
const FINAL_FINISH_CLICKS = 24;
const FINAL_LASER_WIDTH = 27;
// 発射時刻の間隔を狭める。前のビームが消えてから次を予告する。
const FINAL_LASERS = [
  {at:3.00,sweep:1.65},{at:7.10,sweep:1.45},{at:10.50,sweep:1.30},
  {at:13.40,sweep:1.14},{at:15.70,sweep:.91},{at:17.10,sweep:.75},
  {at:18.23,sweep:.62},{at:19.15,sweep:.62}
];
const FINAL_SAFE_CYCLE=[
  {at:0,check:2.55,pattern:"checker",variant:1},
  {at:6.15,check:8.50,pattern:"lane",variant:1},
  {at:11.80,check:14.10,pattern:"checker",variant:1},
  {at:15.50,check:17.90,pattern:"split",variant:0}
];
const FINAL_WEAK = {
  stomp:{label:"踏みつけ",icon:"▼",color:"#ffcf70"},
  bullet:{label:"ショット",icon:"◎",color:"#8ee8ff"},
  shield:{label:"盾",icon:"◇",color:"#8affa9"}
};
const FINAL_ATTACKS = ["slash","reverse","zone"];
const FINAL_COUNTERMOVE = {
  stomp:"反撃：位置交換＋踏み返し",
  bullet:"反撃：分裂吸収弾",
  shield:"反撃：盾を奪う"
};

function findFinalBoss() {
  return enemies.find(e => e.alive && e.type === "finalBoss");
}

function rotateFinalWeak(e) {
  if (!e.weakBag.length) e.weakBag = Object.keys(FINAL_WEAK);
  const pool = e.weakBag.filter(key=>key!==e.weak);
  const choices = pool.length ? pool : e.weakBag;
  e.weak = choices[(Math.random()*choices.length)|0];
  e.weakBag.splice(e.weakBag.indexOf(e.weak),1);
}

function beginFinalForm(e) {
  clearRoundBullets();
  createReflectEffect(e.x+e.w/2,e.y+e.h/2,false);
  Object.assign(e,{
    type:"finalBoss",hp:FINAL_HP,maxHp:FINAL_HP,hitTimer:0,
    color:"#fd718e",w:55,h:60,y:floor.y-60,vx:0,
    nextMove:0, weak:null,weakBag:[], sealWait:0, orbitClock:0,
    reverseTime:0, stolenTime:0, counterWait:0, finishClicks:0,
    finishRays:[], finishWave:0, gatherRings:[], aerialClock:0, acroTrail:[], tilt:0
  });
  e.x = player.x < canvas.width/2 ? canvas.width-106 : 51;
  rotateFinalWeak(e);
  setFinalMove(e,"morph",1.5);
}

function setFinalMove(e,move,duration) {
  e.move=move; e.attackClock=0; e.moveDuration=duration; e.attackResolved=false;
}

function finalIsSurvival(e=findFinalBoss()) {
  return e?.move==="laser" || e?.move==="mixed" || e?.move==="cataclysm";
}
function finalHasDanmaku(e=findFinalBoss()){
  return e?.move==="mixed" || e?.move==="cataclysm";
}

function finalDuelIsOpen(e) {
  return e.move==="duel" || e.move==="charge";
}
function controlsAreReversed() {
  return (findFinalBoss()?.reverseTime ?? 0)>0;
}

function safeCells(pattern,variant) {
  if(pattern==="checker"){
    const w=canvas.width/5,h=floor.y/2;
    return Array.from({length:10},(_,i)=>i).filter(i=>(i%5+Math.floor(i/5))%2===variant%2)
      .map(i=>({x:i%5*w,y:Math.floor(i/5)*h,w,h}));
  }
  if(pattern==="split") return [{x:28,y:0,w:142,h:floor.y},{x:470,y:0,w:142,h:floor.y}];
  return [{x:variant%2 ? 429 : 69,y:0,w:142,h:floor.y}];
}
function insideFinalSafe(cells,p=player) {
  const x=p.x+p.w/2,y=p.y+p.h/2;
  return cells.some(r=>x>=r.x && x<r.x+r.w && y>=r.y && y<r.y+r.h);
}

function startFinalCharge(e,kind) {
  e.attackKind=kind;
  e.chargeBeat=-1;
  if(kind==="zone"){
    const pattern=["lane","checker","split"][e.zoneCycle??0];
    e.zoneCycle=((e.zoneCycle??0)+1)%3;
    e.zoneCells=safeCells(pattern,Math.random()<.5?0:1);
  }
  setFinalMove(e,"charge",FINAL_CHARGE);
}
function nextFinalAttack(e) {
  startFinalCharge(e,FINAL_ATTACKS[e.nextMove++%FINAL_ATTACKS.length]);
}

// 間違った攻撃はその場で返す。持続接触する盾だけ連続判定を抑える。
function finalAcceptHit(e,attack,b=null) {
  const family=attack==="reflected" ? "bullet" : attack;
  if(!FINAL_WEAK[family] || !finalDuelIsOpen(e) || e.hitTimer>1e-9) return 0;
  if(family!==e.weak){
    if(family!=="shield" || (e.counterWait<=0 && e.stolenTime<=0))
      fireFinalCounter(e,family,b);
    return 0;
  }
  if(e.sealWait>1e-9)return 0;
  e.hp=Math.max(FINAL_SEAL_HP,e.hp-1);
  e.hitTimer=.45;
  e.sealWait=FINAL_HIT_GAP;
  createHitEffect(e.x+e.w/2,e.y+e.h/2);
  if(e.hp<=FINAL_SEAL_HP) startFinalSurvival(e,"warning");
  else rotateFinalWeak(e);
  return 1;
}

function startFinalSlash(e) {
  const cx=player.x+player.w/2,behind=-player.facing;
  const place=s=>Math.max(2,Math.min(canvas.width-e.w-2,cx+s*90-e.w/2));
  e.x=place(behind);
  if(Math.abs(e.x+e.w/2-cx)<60)e.x=place(-behind);
  e.y=Math.max(8,Math.min(floor.y-e.h,player.y+player.h-e.h));
  const x=e.x+e.w/2,dir=Math.sign(cx-x);
  e.strikeArea={x:dir>0?x-9:x-100,y:e.y+21,w:109,h:39};
  setFinalMove(e,"slash",.72);
}
function fireFinalCounter(e,c,b) {
  e.counterKind=c;
  e.counterNotice=1.25;
  e.counterBanner=.68;
  if(c==="shield"){
    e.stolenTime=6;
    e.counterWait=1;
    updateShield(0);
    createReflectEffect(e.x+e.w/2,e.y+e.h/2,false);
    playSfx("enemyReflect");
  }else if(c==="bullet"){
    const cx=e.x+e.w/2,cy=e.y+e.h/2;
    const a=b ? Math.atan2(-b.vy,-b.vx) : Math.atan2(player.y-e.y,player.x-e.x);
    for(const o of [-.26,0,.26]){
      const t=a+o;
      const b=createBullet(cx+Math.cos(t)*41,cy+Math.sin(t)*41,t,
        {owner:"enemy",ownerId:e.id,type:"drain",speed:355});
      b.isBouncing=true;b.lifeTimer=3.2;b.bouncesLeft=3;
      bullets.push(b);
    }
    playSfx("enemyReflect");
  }else{
    const px=player.x+player.w/2,ex=e.x+e.w/2;
    const py=player.y+player.h,ey=e.y+e.h;
    player.x=Math.max(0,Math.min(canvas.width-player.w,ex-player.w/2));
    player.y=Math.max(0,Math.min(floor.y-player.h,ey-player.h));
    player.vy=0;player.jumpsLeft=Math.max(1,player.jumpsLeft);
    e.x=Math.max(0,Math.min(canvas.width-e.w,px-e.w/2));
    e.y=Math.max(0,Math.min(floor.y-e.h,py-e.h));
    e.swapSerial=(e.swapSerial??0)+1;
    e.swapX=ex; e.swapY=player.y+player.h;
    e.swapFlash=.26;
    triggerStompShake();
    playSfx("stomp");
    damagePlayer(1);
  }
}

function startFinalSurvival(e,phase) {
  clearRoundBullets(); power.items=[];
  e.stolenTime=0; e.reverseTime=0;
  e.laserHitWave=-1; e.zoneHitWave=-1; e.soundWave=-1; e.warningWave=-1;
  e.counterNotice=0; e.counterBanner=0; e.tilt=0; e.acroTrail=[];
  e.warningBeat=-1;
  e.waveTimer=phase==="cataclysm"?.32:.62;
  e.waveIndex=0;
  e.bodyAimed=true;
  if(phase==="cataclysm"){
    e.x=canvas.width/2-e.w/2;
    e.y=50;
    triggerStompShake();
    playSfx("frenzy");
  }
  setFinalMove(e,phase,phase==="warning" ? FINAL_WARNING_TIME : phase==="cataclysm" ? FINAL_LAST_STAND_TIME : 20);
}

function finalWave(e) {
  if(!finalIsSurvival(e))return null;
  const last=e.move==="cataclysm";
  const timeline=last ? FINAL_LAST_LASERS : FINAL_LASERS;
  let wave=timeline.findIndex(slot=>e.attackClock<slot.at+slot.sweep);
  if(wave<0)wave=timeline.length-1;
  const slot=timeline[wave];
  const start=wave ? timeline[wave-1].at+timeline[wave-1].sweep : 0;
  const dirs=last ? ["right","down","left","up","right","up","left"]
    : e.move==="mixed" ? ["down","left","up","right","down","left","up","right"] : ["right","down","left","up","right","down","left","up"];
  const moves=last ? [false,true,true,false,true,true,true] : [false,true,true,false,false,true,true,true];
  return {wave,elapsed:e.attackClock-start,lead:slot.at-start,
    fireElapsed:e.attackClock-slot.at,sweep:slot.sweep,dir:dirs[wave],
    moveToLive:moves[wave],frenzy:last || wave>=4};
}

function finalSafeWindow(e) {
  if(!finalHasDanmaku(e))return null;
  const cycle=e.move==="cataclysm" ? FINAL_LAST_SAFE : FINAL_SAFE_CYCLE;
  let id=0;
  while(id+1<cycle.length && e.attackClock>=cycle[id+1].at)id++;
  const slot=cycle[id];
  return {id,until:slot.check-e.attackClock,cells:safeCells(slot.pattern,slot.variant)};
}

function currentLaser(e) {
  const w=finalWave(e);
  if(!w || w.fireElapsed<0 || w.fireElapsed>=w.sweep)return null;
  const p=w.fireElapsed/w.sweep;
  const horizontal=w.dir==="left"||w.dir==="right";
  const reversed=w.dir==="left"||w.dir==="up";
  const length=horizontal?canvas.width:floor.y;
  const half=FINAL_LASER_WIDTH/2;
  const center=(-half)+(reversed?1-p:p)*(length+FINAL_LASER_WIDTH);
  return {...w,...(horizontal ? {x:center-half,y:0,w:FINAL_LASER_WIDTH,h:floor.y}
    : {x:0,y:center-half,w:canvas.width,h:FINAL_LASER_WIDTH})};
}

// 低く間合いへ寄る → 放物線で飛び越す → 空中反転 → 着地。
function finalDuelMotion(e,dt) {
  e.aerialClock+=dt;
  const phase=e.aerialClock%3.25;
  const flying=phase>=.84&&phase<2.48;
  const arc=flying?Math.sin(Math.PI*(phase-.84)/1.64):0;
  const lift=arc*(e.weak==="stomp"?82:113);
  const cx=player.x+player.w/2,ex=e.x+e.w/2;
  const side=Math.floor(e.aerialClock/3.25)%2===0 ? -1 : 1;
  const gap=e.weak==="bullet"?138:e.weak==="shield"?49:62;
  const goal=flying ? cx+side*205*Math.cos(Math.PI*(phase-.84)/1.64) : cx-side*gap;
  const dx=Math.max(29,Math.min(canvas.width-29,goal))-ex;
  const step=Math.min(Math.abs(dx),(flying?360:240)*dt);
  e.x=Math.max(4,Math.min(canvas.width-e.w-4,e.x+Math.sign(dx)*step));
  const desired=floor.y-e.h-lift,dy=desired-e.y;
  e.y+=Math.sign(dy)*Math.min(Math.abs(dy),360*dt);
  e.tilt=flying?side*.53*arc*Math.cos((phase-.84)*3.6):0;
  for(const after of e.acroTrail)after.life-=dt;
  e.acroTrail=e.acroTrail.filter(after=>after.life>0);
  e.trailWait=Math.max(0,(e.trailWait??0)-dt);
  if(flying&&e.trailWait===0){
    e.trailWait=.045;
    e.acroTrail.push({x:e.x,y:e.y,tilt:e.tilt,life:.23});
  }
}

function newFinishRays(e) {
  const cx=player.x+player.w/2,cy=player.y+player.h/2;
  for(let i=0;i<26;i++){
    const a=i*Math.PI*2/26+e.attackClock*1.6;
    e.finishRays.push({x:cx,y:cy,vx:Math.cos(a)*265,vy:Math.sin(a)*265,
      life:1.3,color:i%2?"#ffe290":"#98dcff"});
  }
  playSfx("frenzy");
}
function chargeFinalFinish() {
  const e=findFinalBoss();
  if(gameState!=="play"||e?.move!=="finishCharge")return false;
  e.finishClicks++;
  const level=e.finishClicks/FINAL_FINISH_CLICKS;
  e.gatherRings.push({life:.68,total:.68,radius:Math.hypot(canvas.width,canvas.height)+22,level});
  playSfx("finishCharge",level);
  if(e.finishClicks>=FINAL_FINISH_CLICKS)setFinalMove(e,"finishBurst",4.6);
  return true;
}

function updateFinalDanmaku(e,dt){
  const floating=e.move==="cataclysm";
  const phase=e.attackClock;
  e.bodyAimed=Math.floor(phase/(floating?AIM_FRENZY_PHASE_TIME:AIM_PHASE_TIME))%2===0;
  if(floating){
    e.x=canvas.width/2-e.w/2+Math.sin(phase*1.39)*152;
    e.y=51+Math.sin(phase*2.34)*13;
  }
  e.waveTimer-=dt;
  if(e.waveTimer>1e-9)return;
  if(floating){
    fireEnduranceWave(e,true);
    e.waveTimer+=ENDURANCE_FRENZY_WAVE;
  }else{
    const dense=phase>=14;
    playSfx(dense?"frenzy":"wave");
    fireEnduranceRings(e,dense,e.waveIndex++,!e.bodyAimed);
    e.waveTimer+=dense?.83:1.10;
  }
}

function updateFinalBoss(e,dt) {
  e.attackClock+=dt;
  for(const k of ["sealWait","reverseTime","stolenTime","counterWait","counterNotice","counterBanner","swapFlash"])e[k]=Math.max(0,(e[k]??0)-dt);
  if(e.move==="charge"){
    const beat=e.attackClock>=2.15?2:e.attackClock>=1?1:0;
    if(e.chargeBeat!==beat){e.chargeBeat=beat;playSfx(["chargeLow","chargeMid","chargeHigh"][beat]);}
  }
  if(e.move==="duel" || (e.move==="charge" && e.attackKind!=="slash"))finalDuelMotion(e,dt);
  else {e.acroTrail=[];e.tilt=0;}
  if(e.move==="finishCharge" || e.move==="finishBurst"){
    for(const ring of e.gatherRings)ring.life-=dt;
    e.gatherRings=e.gatherRings.filter(ring=>ring.life>0);
  }
  if(e.move==="slash" && e.attackClock>=.36 && !e.attackResolved){
    e.attackResolved=true;playSfx("wave");
    if(aabb(e.strikeArea,player))damagePlayer(1);
  }
  if(e.move==="warning"){
    const beat=Math.min(2,Math.floor(e.attackClock/.65));
    if(e.warningBeat!==beat){e.warningBeat=beat;playSfx("survivalAlarm",beat/2);}
  }
  if(finalIsSurvival(e)){
    if(finalHasDanmaku(e) && e.attackClock<e.moveDuration)updateFinalDanmaku(e,dt);
    const wave=finalWave(e),l=currentLaser(e);
    if(e.warningWave!==wave.wave){e.warningWave=wave.wave;playSfx("laserWarning");}
    if(l && e.soundWave!==l.wave){e.soundWave=l.wave;playSfx(l.moveToLive?"laserMove":"laserStop");}
    if(l && aabb(player,l) && e.laserHitWave!==l.wave &&
      (l.moveToLive ? !player.movingNow : player.movingNow)){
      e.laserHitWave=l.wave;damagePlayer(1);
    }
    const safe=finalSafeWindow(e);
    // 独立した点検時刻だけ緑の区域にいれば良い。
    if(safe && safe.until<=0 && e.zoneHitWave!==safe.id){
      e.zoneHitWave=safe.id;
      if(!insideFinalSafe(safe.cells))damagePlayer(1);
    }
  }
  if(e.move==="finishBurst"){
    if(e.attackClock>=e.finishWave && e.attackClock<3.55){newFinishRays(e);e.finishWave=e.attackClock+.16;}
    for(const r of e.finishRays){r.x+=r.vx*dt;r.y+=r.vy*dt;r.life-=dt;}
    e.finishRays=e.finishRays.filter(r=>r.life>0);
  }
  if(e.attackClock+1e-9<e.moveDuration)return;
  switch(e.move){
    case "morph": case "duel": nextFinalAttack(e);break;
    case "charge":
      if(e.attackKind==="slash")startFinalSlash(e);
      else if(e.attackKind==="reverse"){e.reverseTime=4;playSfx("wave");setFinalMove(e,"duel",5.1);}
      else {e.attackResolved=true;if(!insideFinalSafe(e.zoneCells))damagePlayer(1);playSfx("wave");setFinalMove(e,"blast",.5);}
      break;
    case "slash": case "blast": setFinalMove(e,"duel",4.4);break;
    case "warning":startFinalSurvival(e,"laser");break;
    case "laser":startFinalSurvival(e,"mixed");break;
    case "mixed":startFinalSurvival(e,"cataclysm");break;
    case "cataclysm":
      clearRoundBullets();power.items=[];power.bombTimer=0;
      setFinalMove(e,"finishCharge",Infinity);break;
    case "finishBurst":
      e.hp=0;finishEnemy(e);break;
  }
}

function drawFinalForm(e) {
  const x = e.x+e.w/2, y = e.y+e.h/2;
  const pulse = Math.sin(e.attackClock*18);
  const color = (e.move === "charge") ? "#fdb0dc" : "#fc668d";
  ctx.save();
  if(e.tilt){ctx.translate(x,y);ctx.rotate(e.tilt);ctx.translate(-x,-y);}
  if ((e.move === "charge")) ctx.globalAlpha = pulse>0 ? 1 : 0.45;
  if (e.hitTimer>0 && Math.floor(e.hitTimer*18)%2===0) ctx.globalAlpha *= 0.58;
  ctx.shadowColor = color;
  ctx.shadowBlur = e.move==="morph" ? 25 : 12 + (e.move==="charge" || e.move==="counter" ? e.attackClock/FINAL_CHARGE*34 : 0);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x-e.w/2,y+e.h/2);
  ctx.lineTo(x-e.w/2+7,y-8);
  ctx.lineTo(x-e.w/2+13,y-e.h/2);
  ctx.lineTo(x,y-e.h/2+14);
  ctx.lineTo(x+e.w/2-13,y-e.h/2);
  ctx.lineTo(x+e.w/2-7,y-8);
  ctx.lineTo(x+e.w/2,y+e.h/2);
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur=0;
  ctx.fillStyle="#24142d";
  ctx.fillRect(x-15,y-6,30,10);
  ctx.fillStyle="#fff0d9";
  ctx.fillRect(x-11,y-4,7,4);
  ctx.fillRect(x+4,y-4,7,4);
  ctx.restore();
}


function drawTutorialHud() {
  const e=enemies.find(e=>e.alive&&e.type==="sequenceBoss");
  if (!e) return;
  const step=bossStep(e);
  const lesson=e.recoveryLesson;
  const text={shield:"近づいて、回転する青い盾を当てる", stomp:shieldEnabled?"Eで盾をOFFにしてから踏みつける":"盾OFF：W / Spaceで跳ぶ → 上から踏む",
    bullet:shieldEnabled?"敵を狙ってクリック。ショットを1発当てる":"Eで盾をONに戻してから、ショットを当てる"};
  ctx.save();
  ctx.fillStyle="#15203b";
  ctx.fillRect(108,90,424,44);
  ctx.fillStyle=lesson?"#78f5c5":step.color;
  ctx.font="bold 14px sans-serif";
  ctx.textAlign="center";
  ctx.fillText("チュートリアル　"+(lesson ? 4 : e.maxHp-e.hp+1)+"/4",320,108);
  ctx.fillStyle="#e8eeff";
  ctx.fillText(lesson==="heal"?"右クリックで全回復（練習は回数を消費しない）":lesson?"回復の練習：まずは避けられない弾幕演出":text[step.attack],320,125);
  ctx.restore();
}

function drawFinalBackdrop(e){
  ctx.save();
  ctx.translate(canvas.width/2,102);
  ctx.scale(3.4,3.4);
  ctx.globalAlpha=.32;
  drawFinalForm({...e,x:-e.w/2,y:-e.h/2,hitTimer:0});
  ctx.restore();
}
function drawSafeCells(cells,flash){
  ctx.fillStyle=flash?"#d83e6465":"#651c4838";
  ctx.fillRect(0,0,canvas.width,floor.y);
  for(const r of cells){
    ctx.fillStyle="#32ebbe39";ctx.strokeStyle="#64faccbd";ctx.lineWidth=2;
    ctx.fillRect(r.x,r.y,r.w,r.h);ctx.strokeRect(r.x+1,r.y+1,r.w-2,r.h-2);
  }
}
function drawFinalHazards(){
  const e=findFinalBoss();if(!e)return;
  ctx.save();
  if(finalIsSurvival(e)){
    if(e.move!=="cataclysm")drawFinalBackdrop(e);
    const w=finalWave(e), l=currentLaser(e);
    const color=w.moveToLive?"#72efff":"#ffad65";
    const safe=finalSafeWindow(e);
    if(safe)drawSafeCells(safe.cells,safe.until<=0&&safe.until>-.16);
    if(e.move==="mixed")drawEndurancePortals(e.attackClock>=14,e.attackClock,!e.bodyAimed);
    ctx.strokeStyle=color;
    if(l){
      ctx.fillStyle=color;ctx.shadowColor=color;ctx.shadowBlur=14;
      ctx.globalAlpha=l.frenzy ? .57 : .48;ctx.fillRect(l.x,l.y,l.w,l.h);
      ctx.globalAlpha=.95;
      if(l.w===FINAL_LASER_WIDTH)ctx.fillRect(l.x+l.w/2-2,l.y,4,l.h);
      else ctx.fillRect(l.x,l.y+l.h/2-2,l.w,4);
    }else if(w.fireElapsed<0){
      ctx.globalAlpha=.3+.7*w.elapsed/w.lead;ctx.lineWidth=6;
      ctx.beginPath();
      if(w.dir==="right"){ctx.moveTo(4,0);ctx.lineTo(4,floor.y);}
      if(w.dir==="left"){ctx.moveTo(canvas.width-4,0);ctx.lineTo(canvas.width-4,floor.y);}
      if(w.dir==="down"){ctx.moveTo(0,4);ctx.lineTo(canvas.width,4);}
      if(w.dir==="up"){ctx.moveTo(0,floor.y-4);ctx.lineTo(canvas.width,floor.y-4);}
      ctx.stroke();
    }
  }
  if(e.attackKind==="zone" && (e.move==="charge" || e.move==="blast"))drawSafeCells(e.zoneCells,e.move==="blast");
  if(e.reverseTime>0){ctx.strokeStyle="#ca84fc";ctx.lineWidth=3;ctx.strokeRect(3,3,canvas.width-6,floor.y-6);}
  if(e.swapFlash>0){
    ctx.globalAlpha=e.swapFlash/.26;
    ctx.strokeStyle="#ff9dcf";ctx.lineWidth=3;
    ctx.strokeRect(e.swapX-26,Math.max(0,e.swapY-110),52,105);
    ctx.globalAlpha=1;
  }
  if(e.move==="slash"){
    const a=e.strikeArea;
    ctx.fillStyle=e.attackResolved?"#ff699866":"#ff90d035";
    ctx.strokeStyle="#ff97c9";ctx.lineWidth=2;
    ctx.fillRect(a.x,a.y,a.w,a.h);ctx.strokeRect(a.x,a.y,a.w,a.h);
  }
  ctx.restore();
}
function drawFinalHud(){
  const e=findFinalBoss();if(!e)return;
  const w=finalWave(e);
  const weak=FINAL_WEAK[e.weak];
  const direction={down:"↓ 上から",up:"↑ 下から",left:"← 右から",right:"→ 左から"};
  const tell={slash:"背後斬り：出現したら範囲から離れる",reverse:"反転術：発動後は左右が逆",zone:"爆発予告：緑の区域へ"};
  let msg=weak.icon+" 有効："+weak.label,color=weak.color,sub="";
  if(e.sealWait>1e-9)sub="次の有効打まで "+e.sealWait.toFixed(1)+" 秒";
  if(e.move==="morph")sub="第二形態：月華の刃";
  if(e.move==="warning"){msg="最終耐久へ";sub="弾幕・レーザー・安全圏に備えろ";color="#ffb870";}
  if(e.move==="charge")sub=tell[e.attackKind]+"  "+(3-e.attackClock).toFixed(1)+"s";
  if(e.counterNotice>0)sub=FINAL_COUNTERMOVE[e.counterKind];
  if(e.move==="slash")sub="背後斬り！　ピンクの範囲から離れる";
  if(e.move==="blast")sub="範囲爆発";
  if(e.stolenTime>0&&e.move==="duel"&&e.counterNotice<=0)sub="盾を奪われた　残り "+e.stolenTime.toFixed(1)+"s";
  else if(e.reverseTime>0&&e.move==="duel")sub="左右反転　残り "+e.reverseTime.toFixed(1)+"s";
  if(w){
    const cue=w.fireElapsed<0 ? "　予告 "+(-w.fireElapsed).toFixed(1)+"s" : "";
    msg=(e.move==="cataclysm"?"地獄絵図  ":e.move==="mixed" ? (w.frenzy?"円形弾幕・発狂 ":"円形弾幕＋レーザー ") : w.frenzy?"レーザー発狂 ":"レーザー耐久 ")+Math.max(0,e.moveDuration-e.attackClock).toFixed(1)+"s";
    color=w.moveToLive?"#72efff":"#ffad65";
    sub=direction[w.dir]+(w.moveToLive?"：動き続ける":"：止まる")+cue;
  }
  if(e.move==="finishCharge"){
    msg="ダウン！　左クリック連打";
    sub="フィニッシュ充填 "+e.finishClicks+" / "+FINAL_FINISH_CLICKS;
  }
  if(e.move==="finishBurst") {msg="月華を貫け";sub=""; }
  const cx=canvas.width/2;
  ctx.save();ctx.textAlign="center";ctx.fillStyle="#21132dea";ctx.fillRect(cx-139,8,278,67);
  ctx.font="bold 12px sans-serif";ctx.fillStyle="#ffe4f0";ctx.fillText("月華の刃　HP "+e.hp+" / "+e.maxHp,cx,24);
  ctx.fillStyle="#552941";ctx.fillRect(cx-115,30,230,5);
  ctx.fillStyle="#ff759a";ctx.fillRect(cx-115,30,230*e.hp/e.maxHp,5);
  ctx.font="bold 15px sans-serif";ctx.fillStyle=color;ctx.fillText(msg,cx,53);
  ctx.font="11px sans-serif";ctx.fillStyle="#fff3f7";ctx.fillText(sub,cx,68);
  const safe=finalSafeWindow(e);
  if(safe){
    ctx.fillStyle="#112d33e8";ctx.fillRect(cx-89,78,178,19);
    ctx.fillStyle="#89f9d9";ctx.font="bold 11px sans-serif";
    ctx.fillText(safe.until>0?"緑の安全圏へ　"+safe.until.toFixed(1)+"s":"安全圏 判定済み",cx,91);
  }
  ctx.restore();
}
function finalCinematicClock(){
  const e=findFinalBoss();
  if(e?.move==="finishBurst")return e.attackClock;
  return gameState==="win"?4.6:-1;
}
function drawFinalFinish(){
  const e=findFinalBoss(),t=finalCinematicClock();
  if(t<0)return;
  ctx.save();
  if(e){
    for(const r of e.finishRays){
      ctx.globalAlpha=Math.min(1,r.life*2);
      ctx.strokeStyle=r.color;ctx.lineWidth=2;ctx.beginPath();
      ctx.moveTo(r.x,r.y);ctx.lineTo(r.x-r.vx*.039,r.y-r.vy*.039);ctx.stroke();
    }
  }
  ctx.globalAlpha=Math.max(0,Math.min(1,(t-1.7)/2.2));
  ctx.fillStyle="#fff9f2";ctx.fillRect(0,0,canvas.width,canvas.height);
  if(t>3){
    const f=Math.max(0,Math.min(1,(t-3)/1.25));
    const y=-50+208*(1-(1-f)**3);
    ctx.globalAlpha=Math.min(1,f*3);
    ctx.fillStyle="#281930";ctx.textAlign="center";
    ctx.font="900 43px sans-serif";ctx.fillText("GAME CLEAR",canvas.width/2,y);
    ctx.font="bold 14px sans-serif";ctx.fillText("月華の刃を撃破",canvas.width/2,y+26);
    if(gameState==="win")ctx.fillText("Enter / クリックで最初から",canvas.width/2,y+62);
  }
  ctx.restore();
}

function drawFinalCounterBanner(){
  const e=findFinalBoss();
  if(!e || !(e.counterBanner>0))return;
  const t=1-e.counterBanner/.68;
  const zoom=1+.33*Math.exp(-t*12);
  ctx.save();
  ctx.globalAlpha=Math.min(1,e.counterBanner*5);
  ctx.translate(canvas.width/2,126-t*14);ctx.scale(zoom,zoom);
  ctx.font="900 42px sans-serif";ctx.textAlign="center";ctx.lineJoin="round";
  ctx.strokeStyle="#38142b";ctx.lineWidth=9;ctx.strokeText("反撃！",0,0);
  ctx.fillStyle="#fff0bb";ctx.shadowColor="#ff70ad";ctx.shadowBlur=16;ctx.fillText("反撃！",0,0);
  ctx.restore();
}

function drawFinalGather(){
  const e=findFinalBoss();
  if(!e || (e.move!=="finishCharge" && e.move!=="finishBurst"))return;
  const x=player.x+player.w/2,y=player.y+player.h/2;
  const level=e.finishClicks/FINAL_FINISH_CLICKS;
  if(level<=0)return;
  ctx.save();
  const glow=ctx.createRadialGradient(x,y,2,x,y,20+level*48);
  glow.addColorStop(0,"#fff2c8cf");glow.addColorStop(.34,"#95e9ff87");glow.addColorStop(1,"#70dfff00");
  ctx.globalAlpha=.22+level*.7;
  ctx.fillStyle=glow;ctx.fillRect(0,0,canvas.width,canvas.height);
  for(const r of e.gatherRings){
    const life=r.life/r.total,p=1-life;
    const radius=9+r.radius*life**1.78;
    ctx.globalAlpha=(.3+r.level*.65)*Math.min(1,p*5)*Math.min(1,life*9);
    ctx.strokeStyle=r.level>.66?"#ffe9a4":"#8deaff";
    ctx.lineWidth=1.4+r.level*2.6;
    ctx.shadowColor=ctx.strokeStyle;ctx.shadowBlur=11;
    ctx.beginPath();ctx.arc(x,y,radius,0,Math.PI*2);ctx.stroke();
  }
  ctx.restore();
}

function drawFinalWarning(){
  const e=findFinalBoss();if(e?.move!=="warning")return;
  const t=e.attackClock,opacity=Math.min(1,t*7+.35);
  const y=143;
  ctx.save();
  ctx.fillStyle="#281029b3";ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.globalAlpha=opacity;
  ctx.fillStyle="#200f21";ctx.fillRect(0,y-28,canvas.width,114);
  ctx.fillStyle="#fa7044";
  ctx.fillRect(0,y-31,canvas.width,3);ctx.fillRect(0,y+86,canvas.width,3);
  for(let x=-28;x<canvas.width;x+=26){
    ctx.beginPath();
    ctx.moveTo(x,y-31);ctx.lineTo(x+11,y-31);ctx.lineTo(x+22,y-43);ctx.lineTo(x+11,y-43);
    ctx.fill();
  }
  ctx.font="900 52px monospace";ctx.textAlign="center";
  ctx.shadowColor="#ff5730";ctx.shadowBlur=10+7*Math.sin(t*3-.8)**2;
  ctx.fillStyle="#ffaf74";ctx.fillText("! WARNING !",canvas.width/2,y+31);
  ctx.shadowBlur=0;
  ctx.font="bold 13px sans-serif";ctx.fillStyle="#ffe4db";
  ctx.fillText("最終耐久　レーザー → 円形弾幕 → 地獄絵図",canvas.width/2,y+58);
  ctx.fillStyle="#9b4537";ctx.fillRect(221,y+69,198,4);
  ctx.fillStyle="#ffc088";ctx.fillRect(221,y+69,198*Math.min(1,t/FINAL_WARNING_TIME),4);
  ctx.restore();
}
