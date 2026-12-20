// CHICKEN SPACE PROGRAM — Road to the Moon.
// Slingshot launch, glide physics, sky-surf currents, stunts and Rooster
// Overdrive through Misty Hills toward a flag on the Moon.
import * as THREE from "three";
import { buildAircraft, PALETTE } from "./aircraft.js";
import { buildWorld, groundHeight, COURSE } from "./world.js";

const $ = (id) => document.getElementById(id);
const clamp = THREE.MathUtils.clamp;
const lerp = THREE.MathUtils.lerp;

const UPGRADES = [
  { id: "sling", name: "SLINGSHOT", desc: "launch power" },
  { id: "wings", name: "WINGS", desc: "more lift" },
  { id: "engine", name: "ENGINE", desc: "boost thrust" },
  { id: "fuel", name: "FUEL TANK", desc: "boost time" },
  { id: "aero", name: "AERODYNAMICS", desc: "less drag" },
  { id: "control", name: "CONTROLS", desc: "sharper turns" },
  { id: "armor", name: "DURABILITY", desc: "softer crashes" },
  { id: "magnet", name: "COIN MAGNET", desc: "wider pickup" },
];
const TIERS = ["CARDBOARD DREAM", "FARM ENGINEERING", "SODA ROCKET", "HOMEMADE AIRPLANE",
  "TURBO CHICKEN", "SUPERSONIC ROOSTER", "SPACE CHICKEN", "GALACTIC LEGEND"];
const ZONES = [[0, "MISTY HILLS"], [700, "GREEN VALLEY"], [1350, "STORM WALL"],
  [1850, "FLOATING GARDEN"], [2400, "CLOUD KINGDOM"], [2850, "THE LONG CLIMB"]];

const save = JSON.parse(localStorage.getItem("chicken-space-v3") || "{}");
save.coins = save.coins || 0;
save.best = save.best || 0;
save.levels = save.levels || {};
for (const u of UPGRADES) save.levels[u.id] = save.levels[u.id] || 0;
function persist() { localStorage.setItem("chicken-space-v3", JSON.stringify(save)); }
function level(id) { return save.levels[id]; }
function tierName() {
  const total = UPGRADES.reduce((s, u) => s + level(u.id), 0);
  return TIERS[Math.min(TIERS.length - 1, Math.floor(total / 6))];
}

const renderer = new THREE.WebGLRenderer({ canvas: $("scene"), antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.98;

const scene = new THREE.Scene();
scene.background = new THREE.Color(PALETTE.sky);
scene.fog = new THREE.Fog(0xa8d8ee, 260, 1500);

const camera = new THREE.PerspectiveCamera(58, 1, 0.1, 5200);
function resize() {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
addEventListener("resize", resize);
resize();

const sun = new THREE.DirectionalLight(0xffe3b3, 2.6);
sun.position.set(180, 320, 140);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.camera.left = -160; sun.shadow.camera.right = 160;
sun.shadow.camera.top = 160; sun.shadow.camera.bottom = -160;
sun.shadow.camera.far = 900;
sun.shadow.bias = -0.0004;
scene.add(sun);
scene.add(sun.target);
scene.add(new THREE.HemisphereLight(0xbfe6ff, 0x6fae5e, 1.05));
const fill = new THREE.DirectionalLight(0xd6f0ff, 0.55);
fill.position.set(-160, 120, -200);
scene.add(fill);

const world = buildWorld(scene);
const craft = buildAircraft();
scene.add(craft.plane);

const START = new THREE.Vector3(0, COURSE.startY, 16);
const state = {
  mode: "menu", time: 0, pos: START.clone(), vel: new THREE.Vector3(),
  yaw: 0, pitch: 0.12, roll: 0, speed: 0, fuel: 100, over: 0,
  coins: 0, rings: 0, combo: 1, comboTimer: 0, bestCombo: 1,
  aimPower: 0.72, aimAngle: 0.42, stuntT: 0, overT: 0, surfT: 0,
  hull: 100, bannerT: 0, shake: 0, finished: false, perfect: false,
  muted: false, keys: {}, touch: {}, result: "",
};
let audio = null;
function beep(freq, dur = 0.12, type = "sine", gain = 0.08, slide = 0) {
  if (state.muted) return;
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    const osc = audio.createOscillator();
    const amp = audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, audio.currentTime);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), audio.currentTime + dur);
    amp.gain.setValueAtTime(gain, audio.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + dur);
    osc.connect(amp).connect(audio.destination);
    osc.start();
    osc.stop(audio.currentTime + dur);
  } catch { /* audio is decoration */ }
}
function jingle(notes, step = 0.11) {
  notes.forEach((n, i) => setTimeout(() => beep(n, 0.16, "triangle", 0.09), i * step * 1000));
}

function banner(text, color = "#ffc857") {
  const el = $("banner");
  el.textContent = text;
  el.style.color = color;
  el.style.opacity = 1;
  state.bannerT = 1.5;
}

function resetCourse() {
  for (const ring of world.rings) {
    ring.done = false;
    ring.mesh.material.emissiveIntensity = 0.55;
    ring.mesh.scale.setScalar(1);
    ring.inner.visible = true;
  }
  for (const coin of world.coins) { coin.taken = false; coin.pos.copy(coin.home); }
  for (const egg of world.eggs) { egg.taken = false; egg.mesh.visible = true; }
}

function toAim() {
  resetCourse();
  state.mode = "aim";
  state.pos.copy(START);
  state.vel.set(0, 0, 0);
  state.yaw = 0; state.pitch = state.aimAngle; state.roll = 0; state.speed = 0;
  state.fuel = 100; state.over = 0; state.coins = 0; state.rings = 0;
  state.combo = 1; state.bestCombo = 1; state.hull = 100; state.overT = 0;
  state.finished = false; state.perfect = false;
  craft.overdriveWings.visible = false;
  craft.exhaustGlow.visible = false;
  for (const id of ["menu", "results", "garage"]) $(id).style.display = "none";
  $("hint").innerHTML = "Drag or <b>W/S</b> aim &nbsp;<b>A/D</b> power &nbsp;<b>SPACE</b> LAUNCH &nbsp; green zone = PERFECT";
  updateObjective();
}

function launch() {
  if (state.mode !== "aim") return;
  const power = 46 + state.aimPower * 52 + level("sling") * 4;
  state.perfect = state.aimPower > 0.68 && state.aimPower < 0.82;
  const boost = state.perfect ? 1.25 : 1;
  state.vel.set(0, Math.sin(state.aimAngle) * power * boost, -Math.cos(state.aimAngle) * power * boost);
  state.pitch = state.aimAngle;
  state.mode = "fly";
  if (state.perfect) { banner("PERFECT LAUNCH!"); state.over = Math.min(100, state.over + 30); jingle([660, 880, 1320]); }
  else { banner("AWAY SHE GOES!", "#ffffff"); beep(300, 0.35, "sawtooth", 0.05, 500); }
  $("hint").innerHTML = "<b>A/D</b> steer &nbsp;<b>W/S</b> climb/dive &nbsp;<b>SPACE</b> boost &nbsp;<b>Q</b> stunt &nbsp;<b>F</b> overdrive &nbsp;<b>R</b> retry";
}

function forwardVec() {
  return new THREE.Vector3(
    -Math.sin(state.yaw) * Math.cos(state.pitch),
    Math.sin(state.pitch),
    -Math.cos(state.yaw) * Math.cos(state.pitch),
  );
}

function addCombo(amount, label) {
  state.combo = Math.min(20, state.combo + amount);
  state.bestCombo = Math.max(state.bestCombo, state.combo);
  state.comboTimer = 4;
  state.over = Math.min(100, state.over + 7 + amount * 3);
  if (label) banner(label);
}

function finish(kind, title, sub) {
  if (state.finished) return;
  state.finished = true;
  state.mode = "results";
  state.result = kind;
  const dist = Math.max(0, Math.round(-state.pos.z));
  save.coins += state.coins;
  save.best = Math.max(save.best, dist);
  persist();
  $("resulttitle").textContent = title;
  $("resultsub").textContent = sub;
  $("rdist").textContent = dist;
  $("rcoins").textContent = state.coins;
  $("rrings").textContent = state.rings + "/" + world.rings.length;
  $("rbest").textContent = save.best;
  $("results").style.display = "flex";
  if (kind === "moon") jingle([523, 659, 784, 1046, 1318], 0.14);
  else if (kind === "land") jingle([523, 659, 784]);
  else beep(160, 0.5, "sawtooth", 0.07, -90);
}

function physics(dt) {
  const k = state.keys;
  const turnRate = (0.85 + level("control") * 0.06) * (state.overT > 0 ? 1.25 : 1);
  const steer = (k.KeyA || state.touch.left ? 1 : 0) - (k.KeyD || state.touch.right ? 1 : 0);
  const pitchIn = (k.KeyW || state.touch.up ? 1 : 0) - (k.KeyS || state.touch.down ? 1 : 0);
  state.yaw += steer * turnRate * dt;
  state.pitch = clamp(state.pitch + pitchIn * 0.85 * dt, -0.85, 0.95);
  state.roll = lerp(state.roll, steer * 0.85, 1 - Math.exp(-6 * dt));
  const fwd = forwardVec();
  const speed = state.vel.length();
  state.speed = speed;
  const boosting = (k.Space || state.touch.boost) && state.fuel > 0;
  if (boosting) {
    state.vel.addScaledVector(fwd, (26 + level("engine") * 3.2) * dt);
    state.fuel = Math.max(0, state.fuel - dt * (13 - level("fuel") * 0.8));
    craft.exhaustGlow.visible = true;
    if (Math.random() < 0.3) beep(90 + speed, 0.06, "sawtooth", 0.015);
  } else craft.exhaustGlow.visible = state.overT > 0;
  if (state.overT > 0) {
    state.overT -= dt;
    state.vel.addScaledVector(fwd, 34 * dt);
    craft.overdriveWings.visible = state.overT > 0;
    if (state.overT <= 0) banner("OVERDRIVE SPENT", "#ffffff");
  }
  // Lift fights gravity in proportion to airspeed; dive to buy speed back.
  const lift = clamp(speed / 42, 0, 1.25) * (0.82 + level("wings") * 0.045);
  state.vel.y -= 21 * (1 - lift * Math.cos(state.pitch)) * dt;
  if (speed < 17) {
    state.pitch = Math.max(-0.7, state.pitch - 1.5 * dt);
    if (state.time % 1 < dt) banner("STALL — DIVE!", "#ff8a7a");
  }
  const drag = Math.exp(-dt * (0.16 - level("aero") * 0.012));
  state.vel.multiplyScalar(drag);
  // Sky Surfing: ride a coloured current for lift, speed and combo.
  let surfing = false;
  for (const current of world.currents) {
    if (state.pos.z < current.z0 && state.pos.z > current.z1) {
      const t = (current.z0 - state.pos.z) / (current.z0 - current.z1);
      const centre = current.curve.getPoint(clamp(t, 0, 1));
      if (state.pos.distanceTo(centre) < 17) {
        surfing = true;
        state.vel.y += 30 * dt;
        state.vel.addScaledVector(fwd, 20 * dt);
        state.fuel = Math.min(100, state.fuel + 5 * dt);
        if (state.surfT <= 0) { addCombo(1, ["SKY SURF!", "LIFT CURRENT!", "GOLDEN CURRENT!", "TWISTER LIFT!"][current.kind]); beep(740, 0.2, "sine", 0.07, 420); }
        state.surfT = 1.6;
      }
    }
  }
  if (!surfing) state.surfT = Math.max(0, state.surfT - dt);
  state.pos.addScaledVector(state.vel, dt);
  state.pos.x = clamp(state.pos.x, -240, 240);
  state.pos.y = Math.min(state.pos.y, 420);
  if (state.comboTimer > 0) {
    state.comboTimer -= dt;
    if (state.comboTimer <= 0) state.combo = 1;
  }
  collect();
  const ground = Math.max(groundHeight(state.pos.x, state.pos.z), state.pos.z > -30 ? 21 : -99);
  if (state.pos.y < ground + 2.4) {
    state.pos.y = ground + 2.4;
    const gentle = state.vel.y > -8.5 - level("armor") * 0.8 && speed < 62;
    if (gentle && -state.pos.z > 120) {
      const rating = state.vel.y > -3.5 ? "PERFECT LANDING" : "SMOOTH LANDING";
      finish("land", rating, "Captain Cluck walks away. The Moon can wait one more flight.");
    } else if (-state.pos.z <= 120) {
      state.vel.y = Math.abs(state.vel.y) * 0.35;
      state.vel.multiplyScalar(0.7);
    } else {
      state.shake = 1;
      finish("crash", "TOTAL DISASTER", "Feathers everywhere. Nobody was hurt, the cardboard took it personally.");
    }
  }
  for (const balloon of world.balloons) {
    if (state.pos.distanceTo(balloon.group.position) < 10 && state.overT <= 0) {
      state.hull -= 34 - level("armor") * 3;
      state.vel.x += (state.pos.x < balloon.group.position.x ? -16 : 16);
      state.vel.multiplyScalar(0.72);
      state.shake = 0.7;
      banner("BALLOON BUMP!", "#ff8a7a");
      beep(140, 0.25, "square", 0.06, -60);
      balloon.group.position.x += state.pos.x < balloon.group.position.x ? 22 : -22;
      if (state.hull <= 0) finish("crash", "HULL GAVE UP", "The Eggspress is now modern art. Rebuild and retry.");
    }
  }
  if (-state.pos.z >= COURSE.moonDistance && state.pos.y > 120) {
    finish("moon", "FLAG ON THE MOON!", "One small glide for a chicken, one giant leap for the farm.");
  }
}

function collect() {
  const magnetR = 7 + level("magnet") * 1.6 + (state.overT > 0 ? 15 : 0);
  for (const coin of world.coins) {
    if (coin.taken) continue;
    const d = state.pos.distanceTo(coin.pos);
    if (d < magnetR && d > 3.4) coin.pos.lerp(state.pos, 0.24);
    if (d < 3.6) {
      coin.taken = true;
      state.coins += state.combo;
      state.over = Math.min(100, state.over + 1.6);
      beep(1180, 0.07, "triangle", 0.035);
    }
  }
  for (const egg of world.eggs) {
    if (!egg.taken && state.pos.distanceTo(egg.mesh.position) < 6) {
      egg.taken = true;
      egg.mesh.visible = false;
      state.coins += 25 * state.combo;
      state.fuel = Math.min(100, state.fuel + 45);
      addCombo(1, "GOLDEN EGG +FUEL");
      jingle([880, 1174, 1568], 0.08);
    }
  }
  for (const ring of world.rings) {
    if (ring.done) continue;
    const dz = state.pos.z - ring.pos.z;
    const prevDz = state.pos.z - state.vel.z * 0.016 - ring.pos.z;
    if (Math.sign(dz) !== Math.sign(prevDz) || Math.abs(dz) < 3) {
      const dx = state.pos.x - ring.pos.x;
      const dy = state.pos.y - ring.pos.y;
      if (Math.hypot(dx, dy) < ring.r) {
        ring.done = true;
        ring.inner.visible = false;
        ring.mesh.material.emissiveIntensity = 1.6;
        ring.mesh.scale.setScalar(1.12);
        state.rings++;
        state.coins += 15 * state.combo;
        addCombo(1, "RING " + state.rings + " / " + world.rings.length);
        jingle([784, 1046], 0.09);
        updateObjective();
      }
    }
  }
}

function nextRing() { return world.rings.find((r) => !r.done); }
function updateObjective() {
  const ring = nextRing();
  if (state.mode === "aim") {
    $("objectivetext").innerHTML = "PULL BACK, AIM, <b>LAUNCH!</b>";
    return;
  }
  if (ring) {
    const dist = Math.max(0, Math.round(state.pos.distanceTo(ring.pos)));
    $("objectivetext").innerHTML = "FLY THROUGH THE <b>GOLD RING</b> " + dist + "m";
  } else {
    $("objectivetext").innerHTML = "CLIMB FOR THE <b>MOON FLAG</b>";
  }
}

const trajectoryDots = [];
{
  const dotGeo = new THREE.SphereGeometry(0.85, 10, 8);
  for (let i = 0; i < 26; i++) {
    const dot = new THREE.Mesh(dotGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 - i * 0.025 }));
    dot.visible = false;
    scene.add(dot);
    trajectoryDots.push(dot);
  }
}
function updateAimVisuals() {
  const power = 46 + state.aimPower * 52 + level("sling") * 4;
  const vel = new THREE.Vector3(0, Math.sin(state.aimAngle) * power, -Math.cos(state.aimAngle) * power);
  const p = START.clone();
  for (let i = 0; i < trajectoryDots.length; i++) {
    const step = 0.16;
    vel.y -= 21 * 0.55 * step;
    vel.multiplyScalar(Math.exp(-0.16 * step));
    p.addScaledVector(vel, step);
    trajectoryDots[i].position.copy(p);
    trajectoryDots[i].visible = state.mode === "aim";
    trajectoryDots[i].material.color.set(state.aimPower > 0.68 && state.aimPower < 0.82 ? 0x51e07a : 0xffffff);
  }
  state.pos.copy(START).z += state.aimPower * 7;
  state.pos.y = START.y - state.aimPower * 2.2;
  state.pitch = state.aimAngle;
  const pouch = world.slingshot.pouch;
  pouch.position.z = 2.5 + state.aimPower * 7;
  pouch.position.y = 13.4 - state.aimPower * 2.2;
  for (const { band, side } of world.slingshot.bands) {
    const top = new THREE.Vector3(side * 7.5, 17.1, 0);
    const grip = new THREE.Vector3(side * 3.4, state.pos.y - 16.1, state.pos.z - 12.5);
    const dir = new THREE.Vector3().subVectors(grip, top);
    band.scale.y = dir.length();
    band.position.copy(top).addScaledVector(dir, 0.5);
    band.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  }
}

function stunt() {
  if (state.mode !== "fly" || state.stuntT > 0) return;
  state.stuntT = 0.85;
  const names = ["BARREL ROLL!", "LOOP-THE-LOOP!", "CORKSCREW!", "CLOUD SURF!", "GROUND SKIM!"];
  addCombo(1, names[Math.floor(Math.random() * names.length)]);
  beep(520, 0.3, "sine", 0.06, 700);
}
function overdrive() {
  if (state.mode !== "fly" || state.over < 100 || state.overT > 0) return;
  state.over = 0;
  state.overT = 6;
  craft.overdriveWings.visible = true;
  banner("ROOSTER OVERDRIVE!");
  jingle([392, 587, 784, 1174], 0.09);
  beep(1568, 0.5, "sawtooth", 0.04, 600);
}

function renderGarage() {
  $("tiername").textContent = tierName();
  $("garagecoins").textContent = save.coins;
  const grid = $("garagegrid");
  grid.innerHTML = "";
  for (const u of UPGRADES) {
    const lv = level(u.id);
    const cost = 40 + lv * 45;
    const btn = document.createElement("button");
    btn.className = "upg";
    btn.innerHTML = "<div class='nm'>" + u.name + "</div><div class='lv'>Lv " + lv + "/10 · " + u.desc +
      "</div><div class='cost'>" + (lv >= 10 ? "MAX" : cost + " coins") + "</div>";
    btn.disabled = lv >= 10 || save.coins < cost;
    btn.onclick = () => {
      save.coins -= cost;
      save.levels[u.id]++;
      persist();
      beep(880, 0.12, "triangle", 0.07);
      renderGarage();
    };
    grid.appendChild(btn);
  }
}
function openGarage() {
  for (const id of ["menu", "results"]) $(id).style.display = "none";
  renderGarage();
  $("garage").style.display = "flex";
  state.mode = "garage";
}
function openMenu() {
  state.mode = "menu";
  state.pos.copy(START);
  state.pitch = 0.12; state.yaw = 0; state.roll = 0;
  for (const id of ["results", "garage"]) $(id).style.display = "none";
  $("menustats").textContent = "Best flight " + save.best + " m · Coins " + save.coins + " · " + tierName();
  $("menu").style.display = "flex";
  $("objectivetext").innerHTML = "FLY THROUGH THE <b>GOLD RING</b>";
}

$("playbtn").onclick = () => { beep(660, 0.1, "triangle", 0.06); toAim(); };
$("againbtn").onclick = () => toAim();
$("garagebtn").onclick = openGarage;
$("rgaragebtn").onclick = openGarage;
$("garageback").onclick = openMenu;

addEventListener("keydown", (e) => {
  state.keys[e.code] = true;
  if (e.code === "Space") e.preventDefault();
  if (state.mode === "aim" && e.code === "Space") launch();
  else if (state.mode === "menu" && (e.code === "Space" || e.code === "Enter")) toAim();
  else if (state.mode === "results" && e.code === "KeyR") toAim();
  if (e.code === "KeyQ") stunt();
  if (e.code === "KeyF") overdrive();
  if (e.code === "KeyR" && state.mode === "fly") toAim();
  if (e.code === "KeyM") state.muted = !state.muted;
  if (e.code === "Escape") openMenu();
});
addEventListener("keyup", (e) => { state.keys[e.code] = false; });

let dragging = null;
addEventListener("pointerdown", (e) => {
  if (e.pointerType === "touch") $("touch").style.display = "flex";
  if (state.mode === "aim") dragging = { x: e.clientX, y: e.clientY };
});
addEventListener("pointermove", (e) => {
  if (!dragging || state.mode !== "aim") return;
  state.aimPower = clamp(0.72 + (e.clientY - dragging.y) / 260, 0.15, 1);
  state.aimAngle = clamp(0.42 + (dragging.x - e.clientX) / 700, 0.12, 0.85);
});
addEventListener("pointerup", () => { dragging = null; });
for (const [id, key] of [["tleft", "left"], ["tright", "right"], ["tup", "up"], ["tdown", "down"], ["tboost", "boost"]]) {
  const el = $(id);
  el.addEventListener("pointerdown", (e) => { e.preventDefault(); state.touch[key] = true; });
  el.addEventListener("pointerup", () => { state.touch[key] = false; });
  el.addEventListener("pointerleave", () => { state.touch[key] = false; });
}

function updateHud() {
  const dist = Math.max(0, Math.round(-state.pos.z));
  $("coinn").textContent = state.coins;
  $("speedv").textContent = Math.round(state.speed * 3.6);
  $("altv").textContent = Math.max(0, Math.round(state.pos.y));
  let hdg = Math.round((-state.yaw * 180 / Math.PI) % 360);
  if (hdg < 0) hdg += 360;
  $("hdgv").textContent = String(hdg).padStart(3, "0");
  $("fueln").textContent = Math.round(state.fuel);
  $("fuelfill").style.width = state.fuel + "%";
  $("overn").textContent = state.overT > 0 ? "ON!" : Math.round(state.over) + "%";
  $("overfill").style.width = (state.overT > 0 ? 100 : state.over) + "%";
  $("distlabel").textContent = dist + " m";
  $("moonfill").style.width = clamp(dist / COURSE.moonDistance * 100, 0, 100) + "%";
  let zone = ZONES[0][1];
  for (const [at, name] of ZONES) if (dist >= at) zone = name;
  $("zonelabel").textContent = zone + " · " + tierName();
  const comboEl = $("combo");
  if (state.combo > 1 && state.mode === "fly") {
    comboEl.style.display = "block";
    comboEl.textContent = "COMBO x" + state.combo;
  } else comboEl.style.display = "none";
  if (state.mode === "fly" && Math.floor(state.time * 4) !== Math.floor((state.time - 0.016) * 4)) updateObjective();
}

const camPos = new THREE.Vector3(26, 44, 66);
function updateCamera(dt) {
  const target = new THREE.Vector3();
  const look = new THREE.Vector3();
  if (state.mode === "menu" || state.mode === "garage") {
    const a = state.time * 0.14;
    target.set(Math.sin(a) * 34, COURSE.startY + 9, 16 + Math.cos(a) * 34);
    look.copy(START).add(new THREE.Vector3(0, 2, -6));
  } else if (state.mode === "aim") {
    target.set(-21, COURSE.startY + 9, 47);
    look.set(2, COURSE.startY + 4, -45);
  } else {
    const back = new THREE.Vector3(Math.sin(state.yaw), 0, Math.cos(state.yaw));
    target.copy(state.pos).addScaledVector(back, 18).add(new THREE.Vector3(0, 7.5, 0));
    look.copy(state.pos).addScaledVector(forwardVec(), 40).add(new THREE.Vector3(0, 2.5, 0));
  }
  const k = 1 - Math.exp(-(state.mode === "fly" ? 4.2 : 2.2) * dt);
  camPos.lerp(target, k);
  camera.position.copy(camPos);
  if (state.shake > 0) {
    camera.position.x += (Math.random() - 0.5) * state.shake * 2.4;
    camera.position.y += (Math.random() - 0.5) * state.shake * 2.4;
    state.shake = Math.max(0, state.shake - dt * 2.2);
  }
  camera.lookAt(look);
  sun.position.set(state.pos.x + 180, 320, state.pos.z + 140);
  sun.target.position.copy(state.pos);
}

function animateWorld(dt) {
  craft.prop.rotation.z += dt * (state.mode === "fly" ? 42 : 7);
  craft.head.rotation.y = Math.sin(state.time * 0.9) * 0.16;
  craft.head.position.y = 1.28 + Math.sin(state.time * 3.1) * 0.03;
  craft.scarfTail.children.forEach((seg, i) => {
    seg.rotation.x = -Math.PI / 2 + 0.25 + Math.sin(state.time * 9 - i * 0.9) * 0.34;
    seg.position.y = Math.sin(state.time * 9 - i * 0.9) * 0.14;
  });
  world.blades.rotation.z += dt * 1.7;
  for (const balloon of world.balloons) {
    balloon.group.position.y = balloon.y + Math.sin(state.time * 0.5 + balloon.phase) * 3.2;
    balloon.group.rotation.y = Math.sin(state.time * 0.22 + balloon.phase) * 0.3;
  }
  for (const cloud of world.clouds) cloud.position.x += Math.sin(state.time * 0.05 + cloud.position.z) * dt * 1.6;
  for (const ring of world.rings) if (!ring.done) ring.mesh.rotation.z += dt * 0.35;
  {
    const dummy = new THREE.Object3D();
    for (const coin of world.coins) {
      dummy.position.copy(coin.pos);
      dummy.rotation.set(Math.PI / 2, 0, state.time * 3.4 + coin.index);
      dummy.scale.setScalar(coin.taken ? 0.0001 : 1);
      dummy.updateMatrix();
      world.coinMesh.setMatrixAt(coin.index, dummy.matrix);
    }
    world.coinMesh.instanceMatrix.needsUpdate = true;
  }
  for (const egg of world.eggs) if (!egg.taken) egg.mesh.rotation.y += dt * 2.2;
  for (const current of world.currents) current.ribbon.material.opacity = 0.3 + Math.sin(state.time * 3 + current.z0) * 0.14;
  const flash = Math.sin(state.time * 0.7) > 0.965 || Math.sin(state.time * 1.93 + 2) > 0.985;
  world.boltMat.opacity = flash ? 0.95 : 0;
  world.rain.position.y = -((state.time * 42) % 110);
  world.moon.rotation.y = Math.sin(state.time * 0.05) * 0.04;
  if (state.bannerT > 0) {
    state.bannerT -= dt;
    if (state.bannerT <= 0) $("banner").style.opacity = 0;
  }
}

let last = performance.now();
function tick(dt, render = true) {
  state.time += dt;
  if (state.mode === "aim") {
    if (state.keys.KeyW) state.aimAngle = clamp(state.aimAngle + dt * 0.5, 0.12, 0.85);
    if (state.keys.KeyS) state.aimAngle = clamp(state.aimAngle - dt * 0.5, 0.12, 0.85);
    if (state.keys.KeyA) state.aimPower = clamp(state.aimPower - dt * 0.55, 0.15, 1);
    if (state.keys.KeyD) state.aimPower = clamp(state.aimPower + dt * 0.55, 0.15, 1);
    updateAimVisuals();
  } else {
    for (const dot of trajectoryDots) dot.visible = false;
  }
  if (state.mode === "fly") physics(dt);
  if (state.stuntT > 0) state.stuntT -= dt;
  craft.plane.position.copy(state.pos);
  const stuntRoll = state.stuntT > 0 ? (0.85 - state.stuntT) / 0.85 * Math.PI * 2 : 0;
  craft.plane.rotation.set(0, 0, 0);
  craft.plane.rotateY(state.yaw);
  craft.plane.rotateX(-state.pitch);
  craft.plane.rotateZ(state.roll + stuntRoll);
  animateWorld(dt);
  updateCamera(dt);
  updateHud();
  if (render) renderer.render(scene, camera);
}
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  tick(dt);
}

// Screenshot / playtest presets: deterministic poses of the real game.
function shotPose(name) {
  if (name === "aim") { toAim(); state.aimPower = 0.75; state.aimAngle = 0.44; updateAimVisuals(); }
  if (name === "cover" || name === "overdrive" || name === "storm") {
    toAim();
    launch();
    state.mode = "fly";
    state.pos.set(name === "storm" ? 46 : -4, name === "storm" ? 88 : 47, name === "storm" ? -1420 : -128);
    state.vel.set(1, 2, -36);
    state.yaw = name === "storm" ? -0.1 : 0;
    state.pitch = 0.06;
    state.coins = 86; state.rings = 0; state.combo = 4; state.comboTimer = 99;
    state.fuel = 76; state.over = name === "overdrive" ? 0 : 64;
    if (name === "overdrive") { state.over = 100; overdrive(); }
    camPos.set(state.pos.x + 2, state.pos.y + 7.5, state.pos.z + 18);
    if (name === "cover") { state.bannerT = 0; document.getElementById("banner").style.opacity = 0; }
    updateObjective();
  }
  if (name === "garage") { save.coins = Math.max(save.coins, 420); openGarage(); }
  if (name === "menu") openMenu();
}
const shot = new URLSearchParams(location.search).get("shot");
if (shot) shotPose(shot);
else openMenu();
requestAnimationFrame(frame);

window.__chicken = {
  renderer, scene, camera, tick,
  state, save, toAim, launch, stunt, overdrive, openGarage, openMenu, shotPose,
  world, craft, groundHeight,
  setFly(x, y, z, vx, vy, vz) {
    state.mode = "fly"; state.finished = false; state.yaw = 0; state.pitch = 0; state.overT = 0;
    state.pos.set(x, y, z); state.vel.set(vx, vy, vz);
    camPos.set(x, y + 7.5, z + 18);
  },
};
