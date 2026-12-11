// BGMはローカル素材、効果音はゲーム内で合成する。
const soundtrack = {
  normal: new Audio("audio/necropolis.mp3"),
  boss: new Audio("audio/desire-drive.mp3")
};
for (const track of Object.values(soundtrack)) {
  track.loop = true;
  track.volume = 0.26;
  track.preload = "auto";
}
const audioButton = document.getElementById("audioToggle");
let audioEnabled = true, audioUnlocked = false, currentMusic = null, soundContext = null;
let musicIntent = "";
let sfxBus = null;
const lastSfx = {};
const sfx = {
  shot:         ["triangle", 480, 290, .055, .05, .060],
  wave:         ["square",  590, 270, .09, .125, .100],
  frenzy:       ["square",  890, 410, .095, .150, .100],
  reflect:      ["sine",    720, 1600,.14, .26, .065],
  enemyReflect: ["triangle",980, 345, .16, .23, .065],
  stomp:        ["triangle",155, 55,  .13,  .14,  .065],
  bomb:         ["sine",    360, 75,  .29,  .20,  .150],
  heal:         ["sine",    410, 1060,.22,  .21,  .100],
  shieldOn:     ["sine",    520, 880, .095, .17,  .075],
  shieldOff:    ["triangle",520, 310,.095, .14,  .075],
  chargeLow:    ["triangle",200, 350,.16,  .19,  .090],
  chargeMid:    ["triangle",350, 590,.18,  .19,  .090],
  chargeHigh:   ["triangle",570, 930,.21,  .21,  .090],
  laserWarning: ["sine",    420, 710,.13,  .18,  .085],
  laserStop:    ["sawtooth",830, 190,.29,  .115, .10],
  laserMove:    ["triangle",320,1450,.26,  .21,  .10],
  finishCharge: ["triangle",220, 460,.20,  .19,  .026],
  survivalAlarm:["sawtooth",320, 675,.34,  .18,  .100]
};
function unlockGameAudio() {
  if (!audioEnabled) return;
  audioUnlocked = true;
  const AudioEngine = window.AudioContext || window.webkitAudioContext;
  if (!soundContext && AudioEngine) soundContext = new AudioEngine();
  if (soundContext?.state === "suspended") soundContext.resume().catch(() => {});
  // Retry a policy-blocked play only on a fresh user gesture, not every frame.
  if (currentMusic?.paused && gameState === "play") musicIntent = "";
}
function syncGameAudio() {
  const wanted = audioEnabled && audioUnlocked && (gameState === "play" || gameState === "pause")
    ? (round === ENEMY_TYPES.length ? "boss" : "normal") : "";
  const intent = wanted + "/" + gameState;
  if (intent === musicIntent) return;
  musicIntent = intent;
  const next = wanted ? soundtrack[wanted] : null;
  if (next !== currentMusic) {
    if (currentMusic) { currentMusic.pause(); currentMusic.currentTime = 0; }
    currentMusic = next;
  }
  if (gameState === "play") currentMusic?.play().catch(() => {});
  else currentMusic?.pause();
}
function playSfx(name, level=0) {
  if (!audioEnabled || soundContext?.state !== "running") return;
  const [wave, start, end, duration, volume, gap] = sfx[name];
  const t = soundContext.currentTime;
  if (t - (lastSfx[name] ?? -Infinity) < gap) return;
  lastSfx[name] = t;
  const osc = soundContext.createOscillator();
  const gain = soundContext.createGain();
  osc.type = wave;
  const pitch=name==="finishCharge" ? 2**(level*2.05) : name==="survivalAlarm" ? 1+level*.5 : 1;
  osc.frequency.setValueAtTime(start*pitch,t);
  osc.frequency.exponentialRampToValueAtTime(end*pitch,t+duration);
  gain.gain.setValueAtTime(.001,t);
  gain.gain.linearRampToValueAtTime(volume*(name==="finishCharge" ? .7+level*.55 : 1),t+.007);
  gain.gain.exponentialRampToValueAtTime(.001,t+duration);
  osc.connect(gain);
  if(!sfxBus){
    sfxBus=soundContext.createDynamicsCompressor();
    sfxBus.threshold.value=-13;
    sfxBus.ratio.value=7;
    sfxBus.connect(soundContext.destination);
  }
  gain.connect(sfxBus);
  osc.start(t);
  osc.stop(t+duration+.008);
  osc.onended = () => { osc.disconnect(); gain.disconnect(); };
}
for (const kind of ["keydown","pointerdown"]) document.addEventListener(kind, unlockGameAudio, true);
audioButton.addEventListener("click", () => {
  audioEnabled = !audioEnabled;
  if (audioEnabled) unlockGameAudio();
  audioButton.setAttribute("aria-pressed", String(audioEnabled));
  audioButton.textContent = audioEnabled ? "♪ 音 ON" : "♪ 音 OFF";
  musicIntent = "";
  syncGameAudio();
});
