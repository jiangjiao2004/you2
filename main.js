import * as THREE from "./vendor/three.module.js";

const dom = {
  canvas: document.querySelector("#game-canvas"),
  menu: document.querySelector("#menu-layer"),
  hud: document.querySelector("#hud-layer"),
  upgrade: document.querySelector("#upgrade-layer"),
  upgradeCards: document.querySelector("#upgrade-cards"),
  upgradeKicker: document.querySelector("#upgrade-kicker"),
  upgradeTitle: document.querySelector("#upgrade-title"),
  upgradeContext: document.querySelector("#upgrade-context"),
  pause: document.querySelector("#pause-layer"),
  gameover: document.querySelector("#gameover-layer"),
  toast: document.querySelector("#toast-layer"),
  start: document.querySelector("#start-button"),
  menuSound: document.querySelector("#menu-sound-button"),
  hudSound: document.querySelector("#hud-sound-button"),
  menuFullscreen: document.querySelector("#menu-fullscreen-button"),
  hudFullscreen: document.querySelector("#hud-fullscreen-button"),
  hudHome: document.querySelector("#hud-home-button"),
  pauseButton: document.querySelector("#pause-button"),
  resume: document.querySelector("#resume-button"),
  restart: document.querySelector("#restart-button"),
  home: document.querySelector("#home-button"),
  retry: document.querySelector("#retry-button"),
  gameoverHome: document.querySelector("#gameover-home-button"),
  healthFill: document.querySelector("#health-fill"),
  healthValue: document.querySelector("#health-value"),
  shieldFill: document.querySelector("#shield-fill"),
  shieldValue: document.querySelector("#shield-value"),
  stageValue: document.querySelector("#stage-value"),
  levelValue: document.querySelector("#level-value"),
  killValue: document.querySelector("#kill-value"),
  timeValue: document.querySelector("#time-value"),
  xpFill: document.querySelector("#xp-fill"),
  xpValue: document.querySelector("#xp-value"),
  bossMeter: document.querySelector("#boss-meter"),
  bossFill: document.querySelector("#boss-fill"),
  portalHint: document.querySelector("#portal-hint"),
  portalHintTitle: document.querySelector("#portal-hint-title"),
  portalHintMessage: document.querySelector("#portal-hint-message"),
  resultTime: document.querySelector("#result-time"),
  resultLevel: document.querySelector("#result-level"),
  resultStage: document.querySelector("#result-stage"),
  resultKills: document.querySelector("#result-kills"),
  bestRecord: document.querySelector("#best-record"),
  continue: document.querySelector("#continue-button"),
  coverActions: document.querySelectorAll("[data-cover-action]"),
  coverPanels: document.querySelectorAll("[data-cover-panel]"),
  coverPanelClose: document.querySelectorAll("[data-close-cover-panel]"),
  volumeLabels: document.querySelectorAll("[data-volume-label]"),
};

const TAU = Math.PI * 2;
const ARENA_RADIUS = 20.8;
const ISLAND_RADIUS = 28.6;
const MAX_DPR = 1.8;
const PLAYER_RADIUS = 0.72;
const PLAYER_Y = 0;
const BULLET_BOUNDS_RADIUS = ISLAND_RADIUS + 1.2;
const ORDINARY_ENEMY_MAX = 8;
const ORDINARY_ENEMY_SPAWN_INTERVAL = 1.65;
const LEVEL_ENEMY_BASE_TARGET = 16;
const LEVEL_ENEMY_TARGET_STEP = 5;
const LEVEL_ENEMY_TARGET_MAX = 36;
const NEXT_LEVEL_PORTAL_RADIUS = 2.25;
const ELITE_ENEMY_MAX = 2;
const ELITE_ENEMY_SPAWN_CHANCE = 0.24;
const ELITE_ENEMY_UNLOCK_TIME = 8;
const STAGE_BOSS_FIRST_KILLS = 9;
const STAGE_BOSS_KILL_INTERVAL = 24;
const STAGE_BOSS_XP_REWARD = 96;
const STAGE_BOSS_GOLD_REWARD = 8;
const ENEMY_HEALTH_BAR_HEIGHT = 0.16;
const ENEMY_HEALTH_BAR_DEPTH = 0.012;
const PICKUP_COLLECT_RADIUS = 1.05;
const WEAPON_PICKUP_RADIUS = 2.35;
const PROJECTILE_COLORS = {
  shotgun: 0xff9d2e,
  shotgunCrit: 0xffc653,
  handCannon: 0xff4f45,
  handCannonCrit: 0xff7a4a,
  bow: 0xf5c84f,
  companion: 0xa2f2ff,
  enemy: 0xff8d67,
};
const TIGER_CROUCH_BASE_RADIUS = 3.2;
const TIGER_CROUCH_RADIUS = TIGER_CROUCH_BASE_RADIUS * 2.5;
const TIGER_CROUCH_STUN_DURATION = 1.45;
const TIGER_CROUCH_COOLDOWN = 8.5;
const ARROW_RAIN_ARROW_COUNT = 36;
const ARROW_RAIN_COOLDOWN = 7.5;
const VOLUME_STEPS = [1, 2 / 3, 1 / 3, 0];
const RUN_SAVE_KEY = "leafspark-save-v1";
const VOLUME_SAVE_KEY = "leafspark-volume-step-v1";

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x92dff2);
scene.fog = new THREE.Fog(0x92dff2, 38, 78);

const camera = new THREE.PerspectiveCamera(46, 1, 0.1, 120);
camera.position.set(0, 23, 18);

const renderer = new THREE.WebGLRenderer({
  canvas: dom.canvas,
  antialias: true,
  powerPreference: "high-performance",
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, MAX_DPR));
renderer.setSize(window.innerWidth, window.innerHeight, false);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const world = {
  root: new THREE.Group(),
  actors: new THREE.Group(),
  effects: new THREE.Group(),
  solidObstacles: [],
  swayers: [],
  ambient: [],
  waterTexture: null,
  grassTexture: null,
  pathTexture: null,
  stoneTexture: null,
  woodTexture: null,
  materialCanvases: {},
  nextLevelPortal: null,
};
scene.add(world.root);
world.root.add(world.actors, world.effects);

const gradientMap = createGradientMap();
const glowTexture = createGlowTexture();
const shadowTexture = createShadowTexture();
const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2(0, 0);
const aimPoint = new THREE.Vector3(0, 0, 6);
const aimDirection = new THREE.Vector3(0, 0, 1);
const moveDirection = new THREE.Vector3();
const cameraTarget = new THREE.Vector3();
const cameraDesired = new THREE.Vector3();

const input = {
  keys: new Set(),
  firing: false,
  pointerMoved: false,
};

const runtime = {
  phase: "menu",
  stage: 1,
  elapsed: 0,
  kills: 0,
  spawnMeter: 0,
  levelEnemiesSpawned: 0,
  levelEnemyTarget: LEVEL_ENEMY_BASE_TARGET,
  levelCleared: false,
  levelClearRewardChosen: false,
  upgradeMode: "level-up",
  nextBossAt: STAGE_BOSS_FIRST_KILLS,
  pendingLevelUps: 0,
  upgradeInputLockUntil: 0,
  boss: null,
  hudClock: 0,
  menuClock: 0,
  saveClock: 0,
  tigerCrouchCooldown: 0,
  arrowRainCooldown: 0,
};

const enemies = [];
const pickups = [];
const bullets = [];
const bulletPool = [];
const particles = [];
const rings = [];
const beams = [];
const companions = [];

const player = {
  root: null,
  visual: null,
  parts: {},
  pos: new THREE.Vector3(0, PLAYER_Y, 4),
  velocity: new THREE.Vector3(),
  yaw: 0,
  fireClock: 0,
  muzzleClock: 0,
  lastDamageAt: -999,
  overclockClock: 0,
  stats: createPlayerStats(),
};

const savedVolumeIndex = readSavedVolumeIndex();
const audio = {
  context: null,
  master: null,
  compressor: null,
  unlocked: false,
  enabled: VOLUME_STEPS[savedVolumeIndex] > 0,
  volumeIndex: savedVolumeIndex,
  volume: VOLUME_STEPS[savedVolumeIndex],
  ensure(options = {}) {
    if (!this.enabled) return false;
    if (!this.context) {
      const AudioEngine = window.AudioContext || window.webkitAudioContext;
      if (!AudioEngine) {
        showToast("当前浏览器不支持音效", "amber");
        return false;
      }
      this.context = new AudioEngine();
      this.master = this.context.createGain();
      this.master.gain.value = this.volume;
      this.compressor = this.context.createDynamicsCompressor();
      this.compressor.threshold.value = -18;
      this.compressor.knee.value = 18;
      this.compressor.ratio.value = 6;
      this.compressor.attack.value = 0.004;
      this.compressor.release.value = 0.16;
      this.master.connect(this.compressor);
      this.compressor.connect(this.context.destination);
    }
    this.applyVolume();
    if (this.context.state === "suspended") {
      this.context.resume()
        .then(() => {
          this.unlocked = true;
          if (options.notify) showToast("音效已开启", "green");
        })
        .catch(() => showToast("音效被浏览器拦截，请再点一次声音按钮", "amber"));
    } else {
      this.unlocked = true;
      if (options.notify) showToast("音效已开启", "green");
    }
    return true;
  },
  applyVolume() {
    this.enabled = this.volume > 0;
    if (this.master) {
      const now = this.context?.currentTime ?? 0;
      this.master.gain.cancelScheduledValues(now);
      this.master.gain.setTargetAtTime(this.enabled ? this.volume : 0, now, 0.018);
    }
  },
  setVolumeIndex(index, options = {}) {
    const next = ((index % VOLUME_STEPS.length) + VOLUME_STEPS.length) % VOLUME_STEPS.length;
    this.volumeIndex = next;
    this.volume = VOLUME_STEPS[next];
    this.applyVolume();
    saveVolumeIndex(next);
    updateVolumeButtons();
    if (options.toast) showToast(`音量 ${this.volumePercent()}%`, this.enabled ? "green" : "amber");
  },
  cycleVolume() {
    const wasEnabled = this.enabled;
    this.setVolumeIndex(this.volumeIndex + 1, { toast: true });
    if (this.enabled) {
      this.ensure({ notify: !wasEnabled });
      this.ui();
    }
  },
  volumePercent() {
    return Math.floor(this.volume * 100);
  },
  tone(startFrequency, endFrequency, duration, type = "sine", volume = 0.12, delay = 0) {
    if (!this.enabled) return;
    if (!this.ensure()) return;
    if (!this.context || !this.master) return;
    const now = this.context.currentTime + delay;
    const oscillator = this.context.createOscillator();
    const gain = this.context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(startFrequency, now);
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(endFrequency, 40), now + duration);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    oscillator.connect(gain);
    gain.connect(this.master);
    oscillator.start(now);
    oscillator.stop(now + duration + 0.02);
  },
  noise(duration, volume = 0.08, frequency = 1200, delay = 0) {
    if (!this.enabled) return;
    if (!this.ensure()) return;
    if (!this.context || !this.master) return;
    const sampleRate = this.context.sampleRate;
    const frameCount = Math.max(1, Math.floor(sampleRate * duration));
    const buffer = this.context.createBuffer(1, frameCount, sampleRate);
    const data = buffer.getChannelData(0);
    for (let index = 0; index < frameCount; index += 1) {
      data[index] = (Math.random() * 2 - 1) * (1 - index / frameCount);
    }
    const source = this.context.createBufferSource();
    const filter = this.context.createBiquadFilter();
    const gain = this.context.createGain();
    const now = this.context.currentTime + delay;
    source.buffer = buffer;
    filter.type = "bandpass";
    filter.frequency.value = frequency;
    filter.Q.value = 1.2;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    source.start(now);
    source.stop(now + duration + 0.02);
  },
  ui() {
    this.tone(520, 760, 0.08, "sine", 0.075);
  },
  shot(kind = "handCannon") {
    this.weaponShot(kind);
  },
  weaponShot(kind = "handCannon") {
    if (kind === "shotgun") {
      this.tone(520, 190, 0.085, "triangle", 0.16);
      this.tone(760, 310, 0.055, "sine", 0.08, 0.012);
      this.noise(0.075, 0.06, 1180);
      return;
    }
    if (kind === "bow") {
      this.tone(940, 520, 0.06, "triangle", 0.085);
      this.tone(420, 700, 0.1, "sine", 0.055, 0.028);
      this.noise(0.035, 0.022, 2400);
      return;
    }
    if (kind === "arrowRain") {
      this.tone(780, 430, 0.08, "triangle", 0.12);
      this.tone(980, 620, 0.12, "sine", 0.08, 0.035);
      this.noise(0.085, 0.04, 2100);
      return;
    }
    if (kind === "tigerCrouch") {
      this.tone(180, 74, 0.2, "sawtooth", 0.2);
      this.tone(640, 220, 0.13, "triangle", 0.16, 0.025);
      this.noise(0.12, 0.075, 560);
      return;
    }
    this.tone(300, 92, 0.11, "triangle", 0.19);
    this.tone(660, 170, 0.07, "sine", 0.11, 0.018);
    this.noise(0.06, 0.055, 740);
  },
  hit() {
    this.tone(180, 82, 0.09, "square", 0.095);
    this.noise(0.07, 0.055, 520);
  },
  enemyShot() {
    this.tone(360, 120, 0.12, "triangle", 0.075);
    this.noise(0.06, 0.028, 900);
  },
  enemyDeath(kind = "normal") {
    if (kind === "boss") {
      this.tone(190, 46, 0.5, "sawtooth", 0.16);
      this.noise(0.28, 0.12, 240);
      this.tone(360, 90, 0.24, "triangle", 0.1, 0.11);
      return;
    }
    this.tone(300, 76, 0.18, "triangle", 0.11);
    this.noise(0.12, 0.055, 420);
  },
  pickup() {
    this.tone(620, 980, 0.15, "sine", 0.1);
    this.tone(940, 1320, 0.12, "triangle", 0.065, 0.04);
  },
  level() {
    this.tone(420, 680, 0.16, "sine", 0.12);
    this.tone(680, 980, 0.18, "triangle", 0.11, 0.09);
    this.tone(980, 1320, 0.2, "sine", 0.08, 0.18);
  },
  hurt() {
    this.tone(180, 70, 0.22, "sawtooth", 0.13);
    this.noise(0.16, 0.08, 300);
  },
  boss() {
    this.tone(120, 48, 0.5, "sawtooth", 0.15);
    this.tone(72, 52, 0.7, "sine", 0.09, 0.05);
  },
  death() {
    this.tone(260, 48, 0.6, "triangle", 0.16);
    this.noise(0.32, 0.1, 180);
  },
};

const assets = {
  icons: {},
  materials: {},
};

function createPlayerStats() {
  return {
    hp: 100,
    maxHp: 100,
    shield: 28,
    maxShield: 28,
    shieldRegen: 8,
    moveSpeed: 7.4,
    damage: 20,
    fireRate: 3.4,
    projectileSpeed: 22,
    projectiles: 1,
    burstCount: 1,
    spread: 0.05,
    pierce: 0,
    chain: 0,
    critChance: 0.08,
    critMultiplier: 1.8,
    magnet: 4.6,
    droneCount: 0,
    xp: 0,
    level: 1,
    nextXp: 20,
  };
}

function createGradientMap() {
  const data = new Uint8Array([
    88, 88, 88, 255,
    154, 154, 154, 255,
    226, 226, 226, 255,
  ]);
  const texture = new THREE.DataTexture(data, 3, 1, THREE.RGBAFormat);
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.needsUpdate = true;
  return texture;
}

function createGlowTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const context = canvas.getContext("2d");
  const gradient = context.createRadialGradient(64, 64, 2, 64, 64, 64);
  gradient.addColorStop(0, "rgba(255,255,255,1)");
  gradient.addColorStop(0.18, "rgba(255,255,255,0.86)");
  gradient.addColorStop(0.48, "rgba(255,255,255,0.22)");
  gradient.addColorStop(1, "rgba(255,255,255,0)");
  context.fillStyle = gradient;
  context.fillRect(0, 0, 128, 128);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function createShadowTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const context = canvas.getContext("2d");
  const gradient = context.createRadialGradient(64, 64, 4, 64, 64, 62);
  gradient.addColorStop(0, "rgba(74,52,26,0.34)");
  gradient.addColorStop(0.55, "rgba(74,52,26,0.18)");
  gradient.addColorStop(1, "rgba(74,52,26,0)");
  context.fillStyle = gradient;
  context.fillRect(0, 0, 128, 128);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function makeToonMaterial(color, options = {}) {
  const material = new THREE.MeshToonMaterial({
    color,
    gradientMap,
    transparent: options.transparent ?? false,
    opacity: options.opacity ?? 1,
    side: options.side ?? THREE.FrontSide,
  });
  if (options.emissive !== undefined) {
    material.emissive.set(options.emissive);
    material.emissiveIntensity = options.emissiveIntensity ?? 0.7;
  }
  return material;
}

function makeStandardMaterial(options = {}) {
  const material = new THREE.MeshStandardMaterial({
    color: options.color ?? 0xffffff,
    map: options.map ?? null,
    roughness: options.roughness ?? 0.95,
    metalness: options.metalness ?? 0,
    transparent: options.transparent ?? false,
    opacity: options.opacity ?? 1,
    side: options.side ?? THREE.FrontSide,
    flatShading: options.flatShading ?? false,
  });
  if (options.emissive !== undefined) {
    material.emissive.set(options.emissive);
    material.emissiveIntensity = options.emissiveIntensity ?? 0.7;
  }
  return material;
}

function makeGlowSprite(color, size = 1, opacity = 0.56) {
  const material = new THREE.SpriteMaterial({
    map: glowTexture,
    color,
    transparent: true,
    opacity,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const sprite = new THREE.Sprite(material);
  sprite.scale.setScalar(size);
  return sprite;
}

function makeShadow(size = 1.4, opacity = 0.82) {
  const material = new THREE.MeshBasicMaterial({
    map: shadowTexture,
    color: 0x4a341f,
    transparent: true,
    opacity,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size, size * 0.56), material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.03;
  return mesh;
}

function seededRandom(seed = 42) {
  let value = seed >>> 0;
  return () => {
    value += 0x6d2b79f5;
    let t = value;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function rand(min, max) {
  return min + Math.random() * (max - min);
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function clamp01(value) {
  return clamp(value, 0, 1);
}

function formatTime(seconds) {
  const total = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(total / 60).toString().padStart(2, "0");
  const remainder = (total % 60).toString().padStart(2, "0");
  return `${minutes}:${remainder}`;
}

function getLevelEnemyTarget(stage) {
  return Math.min(LEVEL_ENEMY_TARGET_MAX, LEVEL_ENEMY_BASE_TARGET + (Math.max(1, stage) - 1) * LEVEL_ENEMY_TARGET_STEP);
}

function randomChoice(items) {
  return items[Math.floor(Math.random() * items.length)];
}

function angleDifference(a, b) {
  let delta = (b - a + Math.PI) % TAU - Math.PI;
  if (delta < -Math.PI) delta += TAU;
  return delta;
}

function smoothAngle(current, target, factor) {
  return current + angleDifference(current, target) * factor;
}

function loadImage(url) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`Failed to load ${url}`));
    image.src = url;
  });
}

async function loadFirstImage(urls) {
  let lastError = null;
  for (const url of urls) {
    try {
      return await loadImage(url);
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError ?? new Error("Failed to load image candidates");
}

function cropAtlas(image, columns, rows, column, row, inset = 6) {
  const cellWidth = image.width / columns;
  const cellHeight = image.height / rows;
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.floor(cellWidth - inset * 2));
  canvas.height = Math.max(1, Math.floor(cellHeight - inset * 2));
  const context = canvas.getContext("2d");
  context.drawImage(
    image,
    column * cellWidth + inset,
    row * cellHeight + inset,
    cellWidth - inset * 2,
    cellHeight - inset * 2,
    0,
    0,
    canvas.width,
    canvas.height,
  );
  return canvas;
}

function makeTexture(canvas, repeatX = 1, repeatY = 1) {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeatX, repeatY);
  texture.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 4);
  texture.needsUpdate = true;
  return texture;
}

function drawRoundRect(context, x, y, width, height, radius) {
  const safeRadius = Math.min(radius, width * 0.5, height * 0.5);
  context.beginPath();
  context.moveTo(x + safeRadius, y);
  context.lineTo(x + width - safeRadius, y);
  context.quadraticCurveTo(x + width, y, x + width, y + safeRadius);
  context.lineTo(x + width, y + height - safeRadius);
  context.quadraticCurveTo(x + width, y + height, x + width - safeRadius, y + height);
  context.lineTo(x + safeRadius, y + height);
  context.quadraticCurveTo(x, y + height, x, y + height - safeRadius);
  context.lineTo(x, y + safeRadius);
  context.quadraticCurveTo(x, y, x + safeRadius, y);
  context.closePath();
}

function drawStarShape(context, x, y, outerRadius, innerRadius, points = 5) {
  context.beginPath();
  for (let index = 0; index < points * 2; index += 1) {
    const radius = index % 2 === 0 ? outerRadius : innerRadius;
    const angle = -Math.PI / 2 + (index / (points * 2)) * TAU;
    const px = x + Math.cos(angle) * radius;
    const py = y + Math.sin(angle) * radius;
    if (index === 0) context.moveTo(px, py);
    else context.lineTo(px, py);
  }
  context.closePath();
}

function drawCrystal(context, x, y, width, height, fill, stroke) {
  context.beginPath();
  context.moveTo(x, y - height * 0.5);
  context.lineTo(x + width * 0.45, y - height * 0.08);
  context.lineTo(x + width * 0.26, y + height * 0.5);
  context.lineTo(x - width * 0.32, y + height * 0.42);
  context.lineTo(x - width * 0.45, y - height * 0.08);
  context.closePath();
  context.fillStyle = fill;
  context.fill();
  context.strokeStyle = stroke;
  context.lineWidth = 7;
  context.lineJoin = "round";
  context.stroke();
  context.strokeStyle = "rgba(255,255,255,0.54)";
  context.lineWidth = 4;
  context.beginPath();
  context.moveTo(x - width * 0.08, y - height * 0.38);
  context.lineTo(x + width * 0.12, y + height * 0.32);
  context.stroke();
}

function createFallbackIcon(iconId, seedColor, accentColor) {
  const canvas = document.createElement("canvas");
  canvas.width = 640;
  canvas.height = 480;
  const context = canvas.getContext("2d");
  const sky = context.createLinearGradient(0, 0, 0, canvas.height);
  sky.addColorStop(0, "#fff6cd");
  sky.addColorStop(0.55, "#ffe6a6");
  sky.addColorStop(1, "#d4efa2");
  context.fillStyle = sky;
  context.fillRect(0, 0, canvas.width, canvas.height);

  context.fillStyle = "rgba(255,255,255,0.42)";
  for (const cloud of [
    [86, 92, 52],
    [142, 74, 38],
    [516, 96, 58],
    [454, 82, 34],
  ]) {
    context.beginPath();
    context.arc(cloud[0], cloud[1], cloud[2], 0, TAU);
    context.fill();
  }

  const ground = context.createLinearGradient(0, 284, 0, 480);
  ground.addColorStop(0, "#9ddf70");
  ground.addColorStop(1, "#4da95b");
  context.fillStyle = ground;
  context.beginPath();
  context.moveTo(0, 334);
  context.quadraticCurveTo(166, 270, 318, 330);
  context.quadraticCurveTo(490, 396, 640, 318);
  context.lineTo(640, 480);
  context.lineTo(0, 480);
  context.closePath();
  context.fill();

  context.fillStyle = "rgba(255,255,255,0.18)";
  drawRoundRect(context, 36, 34, 568, 398, 42);
  context.fill();
  context.strokeStyle = "rgba(112,75,35,0.18)";
  context.lineWidth = 5;
  context.stroke();

  context.save();
  context.translate(320, 238);
  context.shadowColor = "rgba(87,57,25,0.22)";
  context.shadowBlur = 24;
  context.shadowOffsetY = 12;

  if (iconId === "shield") {
    context.fillStyle = seedColor;
    context.beginPath();
    context.moveTo(0, -116);
    context.quadraticCurveTo(82, -82, 78, -6);
    context.quadraticCurveTo(68, 74, 0, 122);
    context.quadraticCurveTo(-68, 74, -78, -6);
    context.quadraticCurveTo(-82, -82, 0, -116);
    context.fill();
    context.strokeStyle = "#fff6ce";
    context.lineWidth = 12;
    context.stroke();
    context.strokeStyle = accentColor;
    context.lineWidth = 8;
    context.beginPath();
    context.moveTo(-32, 0);
    context.lineTo(-4, 34);
    context.lineTo(42, -44);
    context.stroke();
  } else if (iconId === "vitality") {
    context.fillStyle = seedColor;
    drawRoundRect(context, -58, -82, 116, 190, 34);
    context.fill();
    context.fillStyle = "#fff6ce";
    context.fillRect(-14, -42, 28, 110);
    context.fillRect(-50, -2, 100, 28);
    context.fillStyle = accentColor;
    drawRoundRect(context, -34, -132, 68, 52, 14);
    context.fill();
  } else if (iconId === "speed") {
    context.fillStyle = seedColor;
    context.beginPath();
    context.moveTo(-112, 52);
    context.lineTo(46, 52);
    context.quadraticCurveTo(116, 42, 124, 0);
    context.lineTo(20, -22);
    context.quadraticCurveTo(-24, -64, -72, -92);
    context.lineTo(-44, 18);
    context.lineTo(-116, 18);
    context.closePath();
    context.fill();
    context.strokeStyle = "#fff4c6";
    context.lineWidth = 12;
    context.stroke();
    context.strokeStyle = accentColor;
    context.lineWidth = 8;
    for (const y of [-38, -6, 26]) {
      context.beginPath();
      context.moveTo(-164, y);
      context.lineTo(-108, y - 8);
      context.stroke();
    }
  } else if (iconId === "magnet") {
    context.strokeStyle = seedColor;
    context.lineWidth = 46;
    context.lineCap = "round";
    context.beginPath();
    context.arc(0, -8, 92, Math.PI * 0.15, Math.PI * 0.85, true);
    context.stroke();
    context.strokeStyle = "#fff4c6";
    context.lineWidth = 14;
    context.stroke();
    context.fillStyle = accentColor;
    drawRoundRect(context, -120, -10, 46, 74, 12);
    context.fill();
    drawRoundRect(context, 74, -10, 46, 74, 12);
    context.fill();
  } else if (iconId === "crit") {
    context.fillStyle = seedColor;
    drawStarShape(context, 0, 0, 120, 52, 5);
    context.fill();
    context.strokeStyle = "#fff4c6";
    context.lineWidth = 10;
    context.stroke();
    drawCrystal(context, 0, 20, 70, 132, "rgba(255,255,255,0.46)", accentColor);
  } else if (iconId === "chain") {
    context.strokeStyle = seedColor;
    context.lineWidth = 32;
    context.lineJoin = "round";
    context.lineCap = "round";
    context.beginPath();
    context.moveTo(-54, -110);
    context.lineTo(28, -22);
    context.lineTo(-16, -22);
    context.lineTo(58, 110);
    context.lineTo(-42, 10);
    context.lineTo(10, 10);
    context.closePath();
    context.stroke();
    context.fillStyle = accentColor;
    context.fill();
  } else if (iconId === "scatter") {
    drawCrystal(context, -64, 18, 74, 148, seedColor, "#fff4c6");
    drawCrystal(context, 18, -28, 88, 178, accentColor, "#fff4c6");
    drawCrystal(context, 86, 30, 62, 122, seedColor, "#fff4c6");
  } else if (iconId === "beam") {
    context.fillStyle = seedColor;
    context.beginPath();
    context.arc(-40, 0, 74, 0, TAU);
    context.fill();
    context.strokeStyle = "#fff4c6";
    context.lineWidth = 14;
    context.stroke();
    context.fillStyle = "rgba(255,255,255,0.74)";
    context.beginPath();
    context.arc(-40, 0, 38, 0, TAU);
    context.fill();
    context.fillStyle = accentColor;
    context.beginPath();
    context.moveTo(30, -28);
    context.lineTo(142, 0);
    context.lineTo(30, 28);
    context.closePath();
    context.fill();
  } else if (iconId === "companion") {
    context.fillStyle = seedColor;
    context.beginPath();
    context.arc(0, 0, 72, 0, TAU);
    context.fill();
    context.fillStyle = "rgba(255,255,255,0.86)";
    context.beginPath();
    context.arc(-22, -20, 18, 0, TAU);
    context.arc(24, -20, 18, 0, TAU);
    context.fill();
    context.strokeStyle = accentColor;
    context.lineWidth = 9;
    context.beginPath();
    context.arc(0, 8, 112, -0.24 * TAU, 0.24 * TAU);
    context.stroke();
  } else if (iconId === "overclock") {
    context.fillStyle = seedColor;
    for (let index = 0; index < 12; index += 1) {
      context.save();
      context.rotate((index / 12) * TAU);
      drawRoundRect(context, -12, -132, 24, 54, 8);
      context.fill();
      context.restore();
    }
    context.beginPath();
    context.arc(0, 0, 82, 0, TAU);
    context.fill();
    context.fillStyle = "#fff4c6";
    context.beginPath();
    context.arc(0, 0, 42, 0, TAU);
    context.fill();
    context.strokeStyle = accentColor;
    context.lineWidth = 8;
    context.beginPath();
    context.moveTo(0, 0);
    context.lineTo(0, -52);
    context.moveTo(0, 0);
    context.lineTo(40, 24);
    context.stroke();
  } else if (iconId === "pulse") {
    context.strokeStyle = seedColor;
    context.lineWidth = 18;
    context.lineCap = "round";
    context.beginPath();
    context.moveTo(-88, 84);
    context.lineTo(56, -60);
    context.stroke();
    context.fillStyle = accentColor;
    context.beginPath();
    context.arc(76, -80, 44, 0, TAU);
    context.fill();
    context.strokeStyle = "rgba(255,255,255,0.74)";
    context.lineWidth = 7;
    for (const radius of [68, 100]) {
      context.beginPath();
      context.arc(76, -80, radius, -0.18 * TAU, 0.18 * TAU);
      context.stroke();
    }
  } else {
    context.fillStyle = seedColor;
    context.beginPath();
    context.arc(0, -16, 72, 0, TAU);
    context.fill();
    context.fillStyle = accentColor;
    drawStarShape(context, 0, -16, 116, 46, 6);
    context.fill();
    context.strokeStyle = "#fff4c6";
    context.lineWidth = 10;
    context.stroke();
  }

  context.restore();
  context.fillStyle = "rgba(255,255,255,0.22)";
  context.beginPath();
  context.arc(446, 94, 58, 0, TAU);
  context.fill();
  return canvas.toDataURL("image/png");
}

async function loadAssets() {
  const iconImagePromise = loadFirstImage(["./assets/icon-sheet.png", "./assets/icons.png"]);
  const materialImagePromise = loadFirstImage(["./assets/material-sheet.png", "./assets/materials.png"]);
  const [iconResult, materialResult] = await Promise.allSettled([iconImagePromise, materialImagePromise]);

  const iconMap = {
    pulse: [0, 0, "#4dbfe8", "#fff08a"],
    scatter: [1, 0, "#61c5ef", "#b9f3ff"],
    beam: [2, 0, "#56b9e8", "#fff08a"],
    chain: [3, 0, "#5bb9ee", "#fff08a"],
    shield: [0, 1, "#66c55e", "#d6ff9b"],
    vitality: [1, 1, "#77c85e", "#fff08a"],
    speed: [2, 1, "#f4af40", "#6bd7ff"],
    magnet: [3, 1, "#f3bd45", "#e85b64"],
    damage: [0, 2, "#f2b62e", "#ff744f"],
    crit: [1, 2, "#e65b5e", "#fff08a"],
    companion: [2, 2, "#52bce8", "#fff08a"],
    overclock: [3, 2, "#f0a73a", "#fff08a"],
  };

  for (const [name, [, , color, accent]] of Object.entries(iconMap)) {
    assets.icons[name] = createFallbackIcon(name, color, accent);
  }

  if (iconResult.status === "fulfilled") {
    for (const [name, [column, row]] of Object.entries(iconMap)) {
      const canvas = cropAtlas(iconResult.value, 4, 3, column, row, 4);
      assets.icons[name] = canvas.toDataURL("image/png");
    }
  }

  if (materialResult.status === "fulfilled") {
    const map = {
      grass: [0, 0],
      path: [1, 0],
      stone: [2, 0],
      wood: [0, 1],
      water: [1, 1],
      parchment: [2, 1],
    };
    for (const [name, [column, row]] of Object.entries(map)) {
      assets.materials[name] = cropAtlas(materialResult.value, 3, 2, column, row, 10);
    }
  }
}

function getBestRecord() {
  try {
    return Number(localStorage.getItem("leafspark-best") || 0);
  } catch {
    return 0;
  }
}

function setBestRecord(seconds) {
  try {
    const best = Math.max(getBestRecord(), seconds);
    localStorage.setItem("leafspark-best", String(best));
    return best;
  } catch {
    return seconds;
  }
}

function readSavedVolumeIndex() {
  try {
    const saved = Number(localStorage.getItem(VOLUME_SAVE_KEY));
    if (Number.isFinite(saved) && saved >= 0 && saved < VOLUME_STEPS.length) return Math.floor(saved);
  } catch {
    // Audio volume still works when storage is unavailable.
  }
  return 0;
}

function saveVolumeIndex(index) {
  try {
    localStorage.setItem(VOLUME_SAVE_KEY, String(index));
  } catch {
    // Volume persistence is best effort.
  }
}

function readSavedRun() {
  try {
    const raw = localStorage.getItem(RUN_SAVE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!data || data.version !== 1 || !data.playerStats || !data.runtime) return null;
    return data;
  } catch {
    return null;
  }
}

function clearSavedRun() {
  try {
    localStorage.removeItem(RUN_SAVE_KEY);
  } catch {
    // Ignore storage failures so the game can still start.
  }
  updateContinueButton();
}

function saveRun() {
  if (!["playing", "paused", "upgrade"].includes(runtime.phase)) return;
  try {
    const data = {
      version: 1,
      savedAt: Date.now(),
      playerStats: { ...player.stats },
      playerPos: { x: player.pos.x, z: player.pos.z },
      playerYaw: player.yaw,
      runtime: {
        stage: runtime.stage,
        elapsed: runtime.elapsed,
        kills: runtime.kills,
        spawnMeter: runtime.spawnMeter,
        levelEnemiesSpawned: runtime.levelEnemiesSpawned,
        levelEnemyTarget: runtime.levelEnemyTarget,
        levelCleared: runtime.levelCleared,
        levelClearRewardChosen: runtime.levelClearRewardChosen,
        nextBossAt: runtime.nextBossAt,
      },
      upgradeStacks: Array.from(upgradeStacks.entries()),
    };
    localStorage.setItem(RUN_SAVE_KEY, JSON.stringify(data));
    updateContinueButton();
  } catch {
    // Save slots are best effort in private or restricted storage modes.
  }
}

function updateContinueButton() {
  if (!dom.continue) return;
  const hasSave = Boolean(readSavedRun());
  dom.continue.classList.toggle("is-empty", !hasSave);
  dom.continue.setAttribute("aria-label", hasSave ? "继续游戏" : "没有可用存档");
  dom.continue.title = hasSave ? "继续游戏" : "没有可用存档";
}

function restoreRunFromSave(data) {
  clearEntities();
  const savedX = Number(data.playerPos?.x);
  const savedZ = Number(data.playerPos?.z);
  const savedYaw = Number(data.playerYaw);
  player.stats = { ...createPlayerStats(), ...data.playerStats };
  player.stats.hp = clamp(Number(player.stats.hp) || 1, 1, player.stats.maxHp);
  player.stats.shield = clamp(Number(player.stats.shield) || 0, 0, player.stats.maxShield);
  player.pos.set(Number.isFinite(savedX) ? savedX : 0, PLAYER_Y, Number.isFinite(savedZ) ? savedZ : 4);
  player.velocity.set(0, 0, 0);
  player.yaw = Number.isFinite(savedYaw) ? savedYaw : 0;
  player.fireClock = 0;
  player.muzzleClock = 0;
  player.lastDamageAt = -999;
  player.overclockClock = 0;
  runtime.stage = Math.max(1, Math.floor(Number(data.runtime.stage) || 1));
  runtime.elapsed = Math.max(0, Number(data.runtime.elapsed) || 0);
  runtime.kills = Math.max(0, Math.floor(Number(data.runtime.kills) || 0));
  runtime.spawnMeter = Math.max(0, Number(data.runtime.spawnMeter) || 0);
  runtime.levelEnemyTarget = Math.max(getLevelEnemyTarget(runtime.stage), Math.floor(Number(data.runtime.levelEnemyTarget) || 0));
  runtime.levelEnemiesSpawned = clamp(Math.floor(Number(data.runtime.levelEnemiesSpawned) || 0), 0, runtime.levelEnemyTarget);
  runtime.levelCleared = Boolean(data.runtime.levelCleared);
  runtime.levelClearRewardChosen = Boolean(data.runtime.levelClearRewardChosen);
  runtime.upgradeMode = "level-up";
  runtime.nextBossAt = Math.max(STAGE_BOSS_FIRST_KILLS, Math.floor(Number(data.runtime.nextBossAt) || STAGE_BOSS_FIRST_KILLS));
  runtime.pendingLevelUps = 0;
  runtime.boss = null;
  runtime.hudClock = 0;
  runtime.saveClock = 0;
  runtime.tigerCrouchCooldown = 0;
  runtime.arrowRainCooldown = 0;
  upgradeStacks.clear();
  if (Array.isArray(data.upgradeStacks)) {
    for (const [id, count] of data.upgradeStacks) {
      if (UPGRADE_DEFINITIONS.some((definition) => definition.id === id)) {
        upgradeStacks.set(id, Math.max(0, Math.floor(Number(count) || 0)));
      }
    }
  }
  companions.length = 0;
  const companionCount = Math.max(0, Math.floor(Number(player.stats.droneCount) || 0));
  for (let index = 0; index < companionCount; index += 1) addCompanion();
  if (player.root) {
    player.root.position.copy(player.pos);
    player.root.rotation.y = player.yaw;
  }
  camera.position.set(0, 23, 18);
  camera.lookAt(0, 0, 0);
  updateHUD();
  updateBossMeter(0);
  updateBestRecord();
  if (runtime.levelCleared) {
    spawnNextLevelPortal({ silent: true });
  }
}

function showToast(message, tone = "green") {
  const toast = document.createElement("div");
  toast.className = "toast";
  toast.textContent = message;
  toast.dataset.tone = tone;
  dom.toast.appendChild(toast);
  window.setTimeout(() => toast.remove(), 1800);
}

function buildLights() {
  const hemi = new THREE.HemisphereLight(0xefffff, 0x7b9556, 2.5);
  scene.add(hemi);

  const key = new THREE.DirectionalLight(0xfff1c7, 2.8);
  key.position.set(-14, 24, 10);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.left = -32;
  key.shadow.camera.right = 32;
  key.shadow.camera.top = 32;
  key.shadow.camera.bottom = -32;
  key.shadow.camera.near = 0.5;
  key.shadow.camera.far = 80;
  key.shadow.bias = -0.0008;
  scene.add(key);

  const fill = new THREE.DirectionalLight(0x9ee9ff, 0.72);
  fill.position.set(18, 15, -14);
  scene.add(fill);
}

function buildWorld() {
  buildLights();
  buildArena();
  buildAmbientParticles();
  buildPlayer();
  buildAimMarker();
}

function buildArena() {
  const materialCanvases = world.materialCanvases;
  const grassTexture = makeTexture(materialCanvases.grass || createSolidCanvas("#77be4a"), 4.8, 4.8);
  const pathTexture = makeTexture(materialCanvases.path || createSolidCanvas("#d6a55a"), 0.9, 0.9);
  const stoneTexture = makeTexture(materialCanvases.stone || createSolidCanvas("#b8ad91"), 1.1, 1.1);
  const woodTexture = makeTexture(materialCanvases.wood || createSolidCanvas("#b77a32"), 1.2, 1.2);
  const waterTexture = makeTexture(materialCanvases.water || createSolidCanvas("#55c9d8"), 7.5, 7.5);
  waterTexture.wrapS = THREE.RepeatWrapping;
  waterTexture.wrapT = THREE.RepeatWrapping;
  world.grassTexture = grassTexture;
  world.pathTexture = pathTexture;
  world.stoneTexture = stoneTexture;
  world.woodTexture = woodTexture;
  world.waterTexture = waterTexture;

  const water = new THREE.Mesh(
    new THREE.CircleGeometry(64, 96),
    makeStandardMaterial({
      map: waterTexture,
      color: 0x82e0ea,
      roughness: 0.32,
      transparent: true,
      opacity: 0.92,
    }),
  );
  water.rotation.x = -Math.PI / 2;
  water.position.y = -3.4;
  world.root.add(water);

  const cliffMaterial = makeStandardMaterial({
    color: 0x8e6c46,
    roughness: 1,
    map: stoneTexture,
  });
  const grassMaterial = makeStandardMaterial({
    color: 0xa8d85b,
    roughness: 1,
    map: grassTexture,
  });
  const island = new THREE.Mesh(
    new THREE.CylinderGeometry(ISLAND_RADIUS, 24.5, 4.2, 72, 1, false),
    [cliffMaterial, grassMaterial, cliffMaterial],
  );
  island.position.y = -2.15;
  island.receiveShadow = true;
  world.root.add(island);

  const grassTop = new THREE.Mesh(
    new THREE.CircleGeometry(ISLAND_RADIUS - 0.08, 72),
    makeStandardMaterial({ map: grassTexture, color: 0xb2dd65, roughness: 1 }),
  );
  grassTop.rotation.x = -Math.PI / 2;
  grassTop.position.y = 0.01;
  grassTop.receiveShadow = true;
  world.root.add(grassTop);

  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(ISLAND_RADIUS - 0.35, 0.28, 8, 96),
    makeToonMaterial(0x9b6e3b),
  );
  rim.rotation.x = Math.PI / 2;
  rim.position.y = -0.06;
  world.root.add(rim);

  enableSceneryShadows(island);
  enableSceneryShadows(rim);
  buildReferenceArenaDetails(pathTexture, woodTexture);
  addClouds();
}

function enableSceneryShadows(object) {
  object.traverse((child) => {
    if (!child.isMesh) return;
    const materials = Array.isArray(child.material) ? child.material : [child.material];
    if (materials.some((material) => material?.map === shadowTexture || material?.transparent)) return;
    child.castShadow = true;
    child.receiveShadow = true;
  });
}

function enableModelShadows(object) {
  object.traverse((child) => {
    if (!child.isMesh) return;
    const materials = Array.isArray(child.material) ? child.material : [child.material];
    if (materials.some((material) => material?.map === shadowTexture || material?.transparent)) return;
    child.castShadow = true;
    child.receiveShadow = false;
  });
}

function registerSolidObstacle(obstacle) {
  world.solidObstacles.push(obstacle);
  return obstacle;
}

function registerSolidBoxObstacle(object, halfWidth, halfDepth, padding = 0.12) {
  return registerSolidObstacle({
    type: "box",
    object,
    halfWidth,
    halfDepth,
    padding,
  });
}

function registerSolidCircleObstacle(object, radius, padding = 0.12) {
  return registerSolidObstacle({
    type: "circle",
    object,
    radius,
    padding,
  });
}

function resolveSolidObstacleCollisions(position, radius) {
  if (!world.solidObstacles.length) return false;
  let collided = false;
  for (let pass = 0; pass < 3; pass += 1) {
    let adjusted = false;
    for (const obstacle of world.solidObstacles) {
      const object = obstacle?.object;
      if (!object) continue;
      if (obstacle.type === "circle") {
        const dx = position.x - object.position.x;
        const dz = position.z - object.position.z;
        const limit = radius + obstacle.radius * Math.max(object.scale.x, object.scale.z) + obstacle.padding;
        const distance = Math.hypot(dx, dz);
        if (distance > 0 && distance < limit) {
          const push = (limit - distance) / distance;
          position.x += dx * push;
          position.z += dz * push;
          adjusted = collided = true;
        } else if (distance === 0 && limit > 0) {
          position.x += limit;
          adjusted = collided = true;
        }
        continue;
      }

      if (obstacle.type !== "box") continue;
      const centerX = object.position.x;
      const centerZ = object.position.z;
      const rotation = object.rotation.y || 0;
      const cos = Math.cos(rotation);
      const sin = Math.sin(rotation);
      const dx = position.x - centerX;
      const dz = position.z - centerZ;
      let localX = dx * cos + dz * sin;
      let localZ = -dx * sin + dz * cos;
      const scaleX = object.scale.x || 1;
      const scaleZ = object.scale.z || 1;
      const halfX = obstacle.halfWidth * scaleX + radius + obstacle.padding;
      const halfZ = obstacle.halfDepth * scaleZ + radius + obstacle.padding;
      const closestX = clamp(localX, -halfX, halfX);
      const closestZ = clamp(localZ, -halfZ, halfZ);
      const diffX = localX - closestX;
      const diffZ = localZ - closestZ;
      const inside = Math.abs(localX) <= halfX && Math.abs(localZ) <= halfZ;
      const distSq = diffX * diffX + diffZ * diffZ;
      if (inside) {
        const penX = halfX - Math.abs(localX);
        const penZ = halfZ - Math.abs(localZ);
        if (penX < penZ) {
          localX += localX >= 0 ? penX + 0.001 : -(penX + 0.001);
        } else {
          localZ += localZ >= 0 ? penZ + 0.001 : -(penZ + 0.001);
        }
        position.x = centerX + localX * cos - localZ * sin;
        position.z = centerZ + localX * sin + localZ * cos;
        adjusted = collided = true;
      } else if (distSq > 0 && distSq < radius * radius) {
        const dist = Math.sqrt(distSq);
        const push = (radius - dist) / dist;
        localX += diffX * push;
        localZ += diffZ * push;
        position.x = centerX + localX * cos - localZ * sin;
        position.z = centerZ + localX * sin + localZ * cos;
        adjusted = collided = true;
      }
    }
    if (!adjusted) break;
  }
  return collided;
}

function buildReferenceArenaDetails(pathTexture, woodTexture) {
  buildReferencePaths(pathTexture);
  buildCottage(-13.8, -8.8, 0.86, 0.34);

  const fenceLines = [
    [-20.5, -18.2, -12.6, -18.9],
    [-7.4, -20.6, 2.8, -20.2],
    [11.2, -19.2, 20.2, -14.8],
    [20.8, -3.8, 22.5, 3.8],
    [15.6, 16.8, 6.4, 20.4],
    [-5.4, 20.8, -14.6, 18.7],
    [-22.6, 9.2, -22.2, 1.2],
  ];
  fenceLines.forEach(([x1, z1, x2, z2]) => buildFenceLine(x1, z1, x2, z2, woodTexture));

  const treePositions = [
    [-20.6, -13.8, 1.08],
    [-22.2, 2.8, 1.18],
    [-16.2, 16.2, 1.08],
    [-3.2, 20.4, 1.0],
    [11.4, 18.6, 1.12],
    [21.4, 8.6, 1.18],
    [19.4, -6.4, 0.98],
    [3.4, -20.4, 0.9],
  ];
  for (const [x, z, scale] of treePositions) {
    const tree = buildTree(scale);
    tree.position.set(x, 0, z);
    tree.rotation.y = rand(0, TAU);
    enableSceneryShadows(tree);
    world.root.add(tree);
  }

  const shrubPositions = [
    [-18.4, -3.8, 0.95],
    [-8.4, -16.5, 0.74],
    [-6.6, 7.8, 0.68],
    [5.2, 11.4, 0.72],
    [13.6, -12.2, 0.92],
    [17.8, 2.2, 0.82],
    [8.2, 21.1, 0.82],
    [-19.6, 13.4, 0.86],
  ];
  for (const [x, z, scale] of shrubPositions) {
    const shrub = buildShrub(scale);
    shrub.position.set(x, 0, z);
    shrub.rotation.y = rand(0, TAU);
    enableSceneryShadows(shrub);
    world.root.add(shrub);
  }

  const rockSpots = [
    [-18.8, -18.1, 1.15],
    [-10.2, -20.2, 0.82],
    [8.9, -21.4, 1.2],
    [19.4, -16.2, 0.96],
    [22.1, -1.1, 0.74],
    [18.8, 14.4, 1.15],
    [6.2, 22.1, 0.8],
    [-8.6, 21.4, 0.92],
    [-20.4, 7.8, 1.08],
    [-15.8, 4.3, 0.58],
    [12.2, 7.7, 0.54],
    [6.8, -8.6, 0.5],
  ];
  rockSpots.forEach(([x, z, scale]) => {
    const rock = buildRock(scale);
    rock.position.set(x, 0, z);
    rock.rotation.y = rand(0, TAU);
    enableSceneryShadows(rock);
    world.root.add(rock);
  });

  addFlowers();
  addCratesAndBarrels(woodTexture);
}

function buildReferencePaths(pathTexture) {
  const pathMaterial = makeStandardMaterial({
    map: pathTexture,
    color: 0xf1cf84,
    roughness: 1,
  });
  pathMaterial.polygonOffset = true;
  pathMaterial.polygonOffsetFactor = -4;
  pathMaterial.polygonOffsetUnits = -4;

  const paths = [
    {
      width: 3.35,
      points: [
        [-2.8, -20.0],
        [-1.8, -12.8],
        [-0.3, -5.4],
        [0.6, 1.4],
        [2.3, 8.8],
        [4.2, 18.4],
      ],
    },
    {
      width: 3.2,
      points: [
        [-21.6, 2.8],
        [-13.2, 3.8],
        [-4.2, 2.7],
        [4.4, 1.4],
        [13.8, -0.4],
        [21.4, -2.6],
      ],
    },
    {
      width: 2.65,
      points: [
        [-14.8, -7.8],
        [-10.8, -4.0],
        [-5.4, -0.6],
        [0.2, 1.4],
      ],
    },
  ];

  paths.forEach((path, pathIndex) => buildPathRibbon(path.points, path.width, pathMaterial, pathIndex));
  addPathCrossingPlate(pathTexture);
  addPathStones();
}

function buildPathRibbon(points, width, material, pathIndex = 0) {
  const pathY = 0.07 + pathIndex * 0.014;
  for (let index = 0; index < points.length - 1; index += 1) {
    const [x1, z1] = points[index];
    const [x2, z2] = points[index + 1];
    const dx = x2 - x1;
    const dz = z2 - z1;
    const length = Math.hypot(dx, dz);
    const segment = new THREE.Mesh(new THREE.CircleGeometry(1, 28), material.clone());
    segment.rotation.x = -Math.PI / 2;
    segment.rotation.z = Math.atan2(dx, dz);
    segment.scale.set(width * 0.56, length * 0.62, 1);
    segment.position.set((x1 + x2) * 0.5, pathY + index * 0.0015, (z1 + z2) * 0.5);
    segment.renderOrder = 2 + pathIndex;
    segment.receiveShadow = true;
    world.root.add(segment);
  }
}

function addPathCrossingPlate(pathTexture) {
  const hubMaterial = makeStandardMaterial({
    map: pathTexture,
    color: 0xf3d186,
    roughness: 1,
  });
  hubMaterial.polygonOffset = true;
  hubMaterial.polygonOffsetFactor = -8;
  hubMaterial.polygonOffsetUnits = -8;

  const hub = new THREE.Mesh(new THREE.CircleGeometry(1, 36), hubMaterial);
  hub.rotation.x = -Math.PI / 2;
  hub.rotation.z = 0.18;
  hub.scale.set(4.2, 3.25, 1);
  hub.position.set(0.35, 0.13, 1.35);
  hub.receiveShadow = true;
  hub.renderOrder = 8;
  world.root.add(hub);

  const dust = new THREE.Mesh(
    new THREE.RingGeometry(0.82, 1, 40),
    new THREE.MeshBasicMaterial({
      color: 0xfff0bd,
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  dust.rotation.x = -Math.PI / 2;
  dust.scale.set(4.55, 3.6, 1);
  dust.position.set(0.35, 0.135, 1.35);
  dust.renderOrder = 9;
  world.root.add(dust);
}

function addPathStones() {
  const stoneMaterial = makeToonMaterial(0xd8d3c1, { flatShading: true });
  const stones = [
    [-2.2, -13.4, 0.44, 0.2],
    [-1.1, -8.8, 0.5, -0.2],
    [0.1, -3.8, 0.56, 0.32],
    [0.8, 3.2, 0.5, -0.26],
    [2.6, 9.3, 0.44, 0.12],
    [-15.4, 2.8, 0.34, 0.7],
    [-9.8, 3.8, 0.38, -0.34],
    [-4.8, 2.4, 0.42, 0.3],
    [6.4, 1.1, 0.46, -0.18],
    [13.4, -0.2, 0.34, 0.44],
    [-11.4, -4.1, 0.33, -0.5],
    [-6.1, -1.1, 0.37, 0.24],
  ];
  stones.forEach(([x, z, scale, rotation]) => {
    const stone = new THREE.Mesh(new THREE.DodecahedronGeometry(scale, 0), stoneMaterial);
    stone.scale.set(1.45, 0.15, 0.92);
    stone.rotation.y = rotation;
    const nearCrossing = Math.hypot(x - 0.35, z - 1.35) < 5.2;
    stone.position.set(x, nearCrossing ? 0.18 : 0.135, z);
    stone.renderOrder = nearCrossing ? 11 : 5;
    stone.castShadow = true;
    stone.receiveShadow = true;
    world.root.add(stone);
  });
}

function buildShrub(scale = 1) {
  const shrub = new THREE.Group();
  const leafMaterials = [
    makeToonMaterial(0x67b94a),
    makeToonMaterial(0x82cc58),
    makeToonMaterial(0x4f9f3f),
  ];
  const blobs = [
    [0, 0.52, 0, 0.58],
    [-0.42, 0.42, 0.08, 0.42],
    [0.42, 0.43, -0.08, 0.42],
    [0.04, 0.7, -0.12, 0.38],
  ];
  blobs.forEach(([x, y, z, size], index) => {
    const blob = new THREE.Mesh(new THREE.IcosahedronGeometry(size * scale, 1), leafMaterials[index % leafMaterials.length]);
    blob.scale.set(1.08, 0.82, 0.94);
    blob.position.set(x * scale, y * scale, z * scale);
    shrub.add(blob);
  });
  return shrub;
}

function createSolidCanvas(color) {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 64;
  const context = canvas.getContext("2d");
  context.fillStyle = color;
  context.fillRect(0, 0, 64, 64);
  return canvas;
}

function buildPath(pathTexture) {
  const pathMaterial = makeStandardMaterial({
    map: pathTexture,
    color: 0xf0c76e,
    roughness: 1,
  });
  const points = [];
  for (let index = 0; index < 17; index += 1) {
    const t = index / 16;
    const z = 15.5 - t * 29;
    const x = Math.sin(t * Math.PI * 1.28) * 3.8 - 0.7;
    points.push({ x, z, scale: 1.05 + Math.sin(t * 8) * 0.06 });
  }
  for (let index = 0; index < points.length; index += 1) {
    const point = points[index];
    const next = points[Math.min(points.length - 1, index + 1)];
    const segment = new THREE.Mesh(new THREE.PlaneGeometry(3.15, 2.2), pathMaterial.clone());
    segment.rotation.x = -Math.PI / 2;
    segment.rotation.z = Math.atan2(next.x - point.x, next.z - point.z);
    segment.position.set(point.x, 0.055, point.z);
    segment.scale.setScalar(point.scale);
    segment.receiveShadow = true;
    world.root.add(segment);
  }
}

function buildCottage(x, z, scale = 1, rotation = -0.18) {
  const cottage = new THREE.Group();
  const wall = makeToonMaterial(0xffe9be);
  const trim = makeToonMaterial(0xead39f);
  const roof = makeToonMaterial(0xe38b2d);
  const darkWood = makeToonMaterial(0x8a5426);
  const windowMaterial = makeToonMaterial(0x69cdea, { emissive: 0x3fc7e6, emissiveIntensity: 0.85 });

  const base = new THREE.Mesh(new THREE.BoxGeometry(5.2, 3.3, 4.6), wall);
  base.position.y = 1.65;
  cottage.add(base);

  const foundation = new THREE.Mesh(new THREE.BoxGeometry(5.55, 0.42, 4.9), trim);
  foundation.position.y = 0.24;
  cottage.add(foundation);

  const roofMesh = new THREE.Mesh(new THREE.ConeGeometry(3.7, 2.45, 4), roof);
  roofMesh.rotation.y = Math.PI / 4;
  roofMesh.position.y = 4.4;
  roofMesh.scale.z = 0.84;
  cottage.add(roofMesh);

  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.62, 1.8, 0.62), trim);
  chimney.position.set(1.25, 5.1, -0.45);
  cottage.add(chimney);

  const door = new THREE.Mesh(new THREE.BoxGeometry(1.05, 1.8, 0.14), darkWood);
  door.position.set(0, 1.05, 2.35);
  cottage.add(door);

  const windowLeft = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.72, 0.12), windowMaterial);
  windowLeft.position.set(-1.72, 2, 2.36);
  cottage.add(windowLeft);
  const windowRight = windowLeft.clone();
  windowRight.position.x = 1.72;
  cottage.add(windowRight);

  const sign = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.72, 0.12), trim);
  sign.position.set(-2.5, 1.7, 2.22);
  sign.rotation.y = 0.22;
  cottage.add(sign);

  cottage.position.set(x, 0, z);
  cottage.rotation.y = rotation;
  cottage.scale.setScalar(scale);
  registerSolidBoxObstacle(cottage, 2.75, 2.4, 0.14);
  enableSceneryShadows(cottage);
  world.root.add(cottage);
  world.swayers.push({ object: roofMesh, amount: 0.012, phase: rand(0, TAU) });
}

function buildFenceLine(x1, z1, x2, z2, woodTexture) {
  const fence = new THREE.Group();
  const postMaterial = makeStandardMaterial({ map: woodTexture, color: 0xb77731, roughness: 1 });
  const railMaterial = makeToonMaterial(0x99612b);
  const distance = Math.hypot(x2 - x1, z2 - z1);
  const steps = Math.max(2, Math.round(distance / 2.6));
  const direction = Math.atan2(x2 - x1, z2 - z1);
  for (let index = 0; index <= steps; index += 1) {
    const t = index / steps;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.22, 1.35, 7), postMaterial);
    post.position.set(x1 + (x2 - x1) * t, 0.68, z1 + (z2 - z1) * t);
    post.rotation.y = direction;
    fence.add(post);
  }
  for (const y of [0.46, 0.98]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, distance), railMaterial);
    rail.position.set((x1 + x2) * 0.5, y, (z1 + z2) * 0.5);
    rail.rotation.y = direction;
    fence.add(rail);
  }
  enableSceneryShadows(fence);
  world.root.add(fence);
}

function buildTree(scale = 1) {
  const tree = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.42 * scale, 0.58 * scale, 2.8 * scale, 8),
    makeToonMaterial(0x98602f),
  );
  trunk.position.y = 1.4 * scale;
  tree.add(trunk);

  const leafMaterials = [
    makeToonMaterial(0x6dbd43),
    makeToonMaterial(0x88d24d),
    makeToonMaterial(0x4c9c3a),
  ];
  const foliage = new THREE.Group();
  const blobs = [
    [0, 3.25, 0, 1.34],
    [-0.86, 3.02, 0.08, 0.94],
    [0.84, 3.05, -0.12, 0.96],
    [0, 3.9, 0.1, 1.02],
  ];
  blobs.forEach(([x, y, z, size], index) => {
    const blob = new THREE.Mesh(new THREE.IcosahedronGeometry(size * scale, 1), leafMaterials[index % leafMaterials.length]);
    blob.position.set(x * scale, y * scale, z * scale);
    blob.rotation.set(rand(-0.2, 0.2), rand(0, TAU), rand(-0.2, 0.2));
    foliage.add(blob);
  });
  tree.add(foliage);
  enableSceneryShadows(tree);
  world.swayers.push({ object: foliage, amount: 0.018, phase: rand(0, TAU) });
  return tree;
}

function buildRock(scale = 1) {
  const rock = new THREE.Group();
  const stone = new THREE.Mesh(
    new THREE.DodecahedronGeometry(scale, 0),
    makeToonMaterial(0x9e9b83, { flatShading: true }),
  );
  stone.scale.set(1.1, 0.75, 0.92);
  stone.position.y = scale * 0.52;
  rock.add(stone);

  const moss = new THREE.Mesh(new THREE.SphereGeometry(scale * 0.42, 7, 5), makeToonMaterial(0x78bd4b));
  moss.scale.set(1.2, 0.24, 0.72);
  moss.position.set(-scale * 0.18, scale * 0.95, scale * 0.2);
  rock.add(moss);
  enableSceneryShadows(rock);
  return rock;
}

function addFlowers() {
  const random = seededRandom(551);
  const colors = [0xffd35e, 0xffffff, 0xf18d94];
  const positions = [];
  for (let index = 0; index < 70; index += 1) {
    const angle = random() * TAU;
    const radius = 7.5 + random() * 14.6;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    if (Math.hypot(x + 0.7, z - 4) < 4) continue;
    positions.push({ x, z, scale: 0.7 + random() * 0.6 });
  }
  colors.forEach((color, colorIndex) => {
    const geometry = new THREE.SphereGeometry(0.12, 6, 4);
    const mesh = new THREE.InstancedMesh(geometry, makeToonMaterial(color), positions.length);
    const matrix = new THREE.Matrix4();
    positions.forEach((point, index) => {
      const scale = point.scale * (colorIndex === 1 ? 0.88 : 1);
      matrix.makeScale(scale, scale, scale);
      matrix.setPosition(point.x, 0.3 + colorIndex * 0.015, point.z);
      mesh.setMatrixAt(index, matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    world.root.add(mesh);
  });
}

function addClouds() {
  const cloudMaterial = makeToonMaterial(0xffffff, { transparent: true, opacity: 0.76 });
  const positions = [
    [-26, -7, 12, 1.5],
    [22, -6, 19, 1.25],
    [-28, -5, -7, 1.2],
    [25, -7, -16, 1.55],
  ];
  positions.forEach(([x, y, z, scale]) => {
    const cloud = new THREE.Group();
    const blobs = [
      [-1, 0, 0, 1.1],
      [0, 0.3, 0.1, 1.4],
      [1.1, 0, 0.1, 0.9],
      [0.2, -0.2, 0.55, 0.86],
    ];
    blobs.forEach(([bx, by, bz, bs]) => {
      const blob = new THREE.Mesh(new THREE.SphereGeometry(bs * scale, 10, 8), cloudMaterial);
      blob.position.set(bx * scale, by * scale, bz * scale);
      cloud.add(blob);
    });
    cloud.position.set(x, y, z);
    world.root.add(cloud);
    world.swayers.push({ object: cloud, amount: 0.008, phase: rand(0, TAU) });
  });
}

function addCratesAndBarrels(woodTexture) {
  const crateMaterial = makeStandardMaterial({ map: woodTexture, color: 0xc2863b, roughness: 1 });
  const braceMaterial = makeToonMaterial(0x87501f);
  const spots = [
    [-13, 4.8, 0.85],
    [15.7, 3.8, 0.9],
    [-11, -11.8, 0.72],
  ];
  spots.forEach(([x, z, scale]) => {
    const crate = new THREE.Group();
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.35, 1.25, 1.35), crateMaterial);
    base.position.y = 0.62 * scale;
    crate.add(base);
    const braceA = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.42, 1.48), braceMaterial);
    braceA.position.y = 0.62 * scale;
    braceA.rotation.z = 0.65;
    crate.add(braceA);
    const braceB = braceA.clone();
    braceB.rotation.z = -0.65;
    crate.add(braceB);
    crate.position.set(x, 0, z);
    crate.scale.setScalar(scale);
    crate.rotation.y = rand(0, TAU);
    registerSolidBoxObstacle(crate, 0.82, 0.82, 0.1);
    enableSceneryShadows(crate);
    world.root.add(crate);
  });

  const barrelMaterial = makeToonMaterial(0xb77837);
  const barrelBand = makeToonMaterial(0x7f4e22);
  const barrel = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.78, 1.35, 12), barrelMaterial);
  body.position.y = 0.68;
  barrel.add(body);
  for (const y of [0.25, 0.75, 1.08]) {
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.06, 6, 24), barrelBand);
    band.rotation.x = Math.PI / 2;
    band.position.y = y;
    barrel.add(band);
  }
  barrel.position.set(15.3, 0, -13.8);
  barrel.rotation.z = 0.05;
  registerSolidCircleObstacle(barrel, 0.85, 0.08);
  enableSceneryShadows(barrel);
  world.root.add(barrel);
}

function buildAmbientParticles() {
  const particleMaterial = new THREE.PointsMaterial({
    color: 0xffffff,
    size: 0.12,
    transparent: true,
    opacity: 0.65,
    depthWrite: false,
  });
  const positions = new Float32Array(140 * 3);
  const random = seededRandom(712);
  for (let index = 0; index < 140; index += 1) {
    const angle = random() * TAU;
    const radius = 6 + random() * 25;
    positions[index * 3] = Math.cos(angle) * radius;
    positions[index * 3 + 1] = 0.4 + random() * 8;
    positions[index * 3 + 2] = Math.sin(angle) * radius;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  const points = new THREE.Points(geometry, particleMaterial);
  world.root.add(points);
  world.ambient.push({ object: points, phase: rand(0, TAU) });
}

function buildAimMarker() {
  const group = new THREE.Group();
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.26, 0.34, 24),
    new THREE.MeshBasicMaterial({
      color: 0x49c8ee,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
    }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.08;
  group.add(ring);

  const inner = makeGlowSprite(0x62d8f3, 0.65, 0.44);
  inner.position.y = 0.12;
  group.add(inner);
  group.userData.ring = ring;
  group.userData.inner = inner;
  world.root.add(group);
  world.aimMarker = group;
  world.aimMarker.visible = false;
}

function buildPlayer() {
  const root = new THREE.Group();
  const visual = new THREE.Group();
  const shadow = makeShadow(2.35, 0.68);
  root.add(shadow, visual);

  const skin = makeToonMaterial(0xf2b783);
  const blush = makeToonMaterial(0xff9f93);
  const hair = makeToonMaterial(0xfffbef);
  const hairShadow = makeToonMaterial(0xd9c6a6);
  const scarf = makeToonMaterial(0x2369ad);
  const scarfLight = makeToonMaterial(0x2f83c9);
  const armor = makeToonMaterial(0x33383c);
  const tunic = makeToonMaterial(0x596744);
  const leather = makeToonMaterial(0x8b5529);
  const leatherDark = makeToonMaterial(0x5f351a);
  const pants = makeToonMaterial(0x45583e);
  const boot = makeToonMaterial(0x73451f);
  const gold = makeToonMaterial(0xe2a737, { emissive: 0x8a5517, emissiveIntensity: 0.18 });
  const blade = makeToonMaterial(0xe9e3ce, { emissive: 0xd6f2ff, emissiveIntensity: 0.16 });
  const rune = makeToonMaterial(0x62d7f3, { emissive: 0x4dc5e9, emissiveIntensity: 1.25 });
  const eye = makeToonMaterial(0x173f57, { emissive: 0x173f57, emissiveIntensity: 0.2 });
  const dark = makeToonMaterial(0x2e251c);

  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.46, 0.62, 6, 10), armor);
  body.scale.set(0.96, 1.05, 0.84);
  body.position.y = 1.43;
  visual.add(body);

  const chestPlate = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.58, 0.12), armor);
  chestPlate.position.set(0, 1.55, 0.36);
  chestPlate.rotation.x = -0.08;
  visual.add(chestPlate);

  const vest = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 0.32, 6, 9), tunic);
  vest.scale.set(0.86, 0.7, 0.72);
  vest.position.y = 1.14;
  visual.add(vest);

  for (const x of [-0.24, 0.24]) {
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.76, 0.08), leather);
    strap.position.set(x, 1.48, 0.43);
    strap.rotation.z = x < 0 ? -0.14 : 0.14;
    visual.add(strap);
  }

  const belt = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.075, 7, 18), leather);
  belt.rotation.x = Math.PI / 2;
  belt.scale.set(1, 0.82, 1);
  belt.position.y = 1.13;
  visual.add(belt);

  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.08), gold);
  buckle.position.set(0, 1.13, 0.44);
  visual.add(buckle);

  for (const [x, y, z, sx, sy, sz] of [
    [0.49, 1.25, -0.12, 0.24, 0.3, 0.18],
    [-0.5, 1.12, -0.18, 0.18, 0.22, 0.14],
  ]) {
    const pouch = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), leatherDark);
    pouch.scale.set(sx, sy, sz);
    pouch.position.set(x, y, z);
    visual.add(pouch);
  }

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.57, 18, 13), skin);
  head.scale.set(1, 1.04, 0.92);
  head.position.set(0, 2.24, 0.03);
  visual.add(head);

  const eyes = [];
  for (const x of [-0.16, 0.16]) {
    const eyeMesh = new THREE.Mesh(new THREE.SphereGeometry(0.095, 9, 7), eye);
    eyeMesh.scale.set(0.76, 1.1, 0.42);
    eyeMesh.position.set(x, 2.26, 0.52);
    visual.add(eyeMesh);
    eyes.push(eyeMesh);

    const catchlight = new THREE.Mesh(new THREE.SphereGeometry(0.026, 6, 5), makeToonMaterial(0xffffff));
    catchlight.position.set(x - 0.018, 2.29, 0.56);
    visual.add(catchlight);

    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.025, 0.025), dark);
    brow.position.set(x, 2.43, 0.51);
    brow.rotation.z = x < 0 ? 0.28 : -0.28;
    visual.add(brow);
  }

  for (const x of [-0.33, 0.33]) {
    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.07, 7, 5), blush);
    cheek.scale.set(1, 0.55, 0.28);
    cheek.position.set(x, 2.15, 0.51);
    visual.add(cheek);
  }

  const smileCurve = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(-0.08, 2.11, 0.535),
    new THREE.Vector3(0, 2.06, 0.565),
    new THREE.Vector3(0.08, 2.11, 0.535),
  );
  const smile = new THREE.Mesh(new THREE.TubeGeometry(smileCurve, 8, 0.012, 6, false), dark);
  visual.add(smile);

  const hairTufts = [];
  const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.63, 16, 10), hair);
  hairCap.scale.set(1.08, 0.56, 0.96);
  hairCap.position.set(0, 2.53, 0.03);
  visual.add(hairCap);
  hairTufts.push(hairCap);

  const rearHair = new THREE.Mesh(new THREE.SphereGeometry(0.56, 12, 8), hairShadow);
  rearHair.scale.set(1.12, 0.48, 0.72);
  rearHair.position.set(0, 2.42, -0.32);
  visual.add(rearHair);
  hairTufts.push(rearHair);

  const bangPositions = [
    [-0.34, 2.46, 0.34, 0.28, 0.14, 0.36, -0.46, hair],
    [-0.12, 2.5, 0.41, 0.32, 0.14, 0.42, -0.16, hair],
    [0.13, 2.5, 0.4, 0.32, 0.14, 0.42, 0.14, hair],
    [0.35, 2.46, 0.33, 0.27, 0.13, 0.35, 0.46, hair],
    [0, 2.62, 0.26, 0.38, 0.16, 0.44, 0, hair],
    [-0.45, 2.45, 0.02, 0.28, 0.16, 0.3, -0.72, hairShadow],
    [0.45, 2.45, 0.02, 0.28, 0.16, 0.3, 0.72, hairShadow],
    [-0.36, 2.36, -0.28, 0.27, 0.14, 0.34, -0.56, hairShadow],
    [0.36, 2.36, -0.28, 0.27, 0.14, 0.34, 0.56, hairShadow],
  ];
  bangPositions.forEach(([x, y, z, sx, sy, sz, rotationZ, material]) => {
    const tuft = new THREE.Mesh(new THREE.SphereGeometry(1, 9, 7), material);
    tuft.scale.set(sx, sy, sz);
    tuft.position.set(x, y, z);
    tuft.rotation.z = rotationZ;
    tuft.rotation.x = 0.18;
    visual.add(tuft);
    hairTufts.push(tuft);
  });

  const crownTufts = [
    [-0.25, 2.82, 0.02, 0.17, 0.48, -0.5],
    [0, 2.88, 0.05, 0.19, 0.56, 0],
    [0.25, 2.82, 0.02, 0.17, 0.48, 0.5],
  ];
  crownTufts.forEach(([x, y, z, radius, height, rotationZ]) => {
    const tuft = new THREE.Mesh(new THREE.ConeGeometry(radius, height, 7), hair);
    tuft.position.set(x, y, z);
    tuft.rotation.z = rotationZ;
    tuft.rotation.x = 0.12;
    visual.add(tuft);
    hairTufts.push(tuft);
  });

  const scarfMesh = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.105, 7, 22), scarf);
  scarfMesh.rotation.x = Math.PI / 2;
  scarfMesh.scale.set(1.05, 0.82, 1);
  scarfMesh.position.y = 1.84;
  visual.add(scarfMesh);

  const scarfKnot = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), scarfLight);
  scarfKnot.scale.set(1.1, 0.85, 0.75);
  scarfKnot.position.set(0.34, 1.83, 0.39);
  visual.add(scarfKnot);

  for (const [x, y, z, sx, sy, sz, rz] of [
    [0.32, 1.76, -0.47, 0.18, 0.08, 0.72, -0.28],
    [0.55, 1.72, -0.7, 0.16, 0.065, 0.58, -0.5],
  ]) {
    const tail = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), scarf);
    tail.scale.set(sx, sy, sz);
    tail.position.set(x, y, z);
    tail.rotation.y = rz;
    tail.rotation.x = 0.14;
    visual.add(tail);
  }

  const cape = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.08, 0.8), scarf);
  cape.position.set(-0.02, 1.4, -0.45);
  cape.rotation.x = -0.24;
  cape.scale.set(1, 1, 0.94);
  visual.add(cape);

  const legs = [];
  for (const x of [-0.19, 0.19]) {
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.15, 0.42, 5, 8), pants);
    leg.position.set(x, 0.68, 0.02);
    visual.add(leg);
    const bootMesh = new THREE.Mesh(new THREE.SphereGeometry(0.22, 9, 7), boot);
    bootMesh.scale.set(1.25, 0.7, 1.45);
    bootMesh.position.set(x, 0.32, 0.12);
    visual.add(bootMesh);
    const bootBand = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.025, 5, 12), leather);
    bootBand.rotation.x = Math.PI / 2;
    bootBand.scale.set(1.35, 0.7, 1);
    bootBand.position.set(x, 0.48, 0.04);
    visual.add(bootBand);
    legs.push({ leg, boot: bootMesh });
  }

  const arms = [];
  for (const x of [-0.56, 0.56]) {
    const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.22, 9, 7), leather);
    shoulder.scale.set(1.08, 0.74, 0.82);
    shoulder.position.set(x * 0.86, 1.68, 0.08);
    visual.add(shoulder);

    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.135, 0.5, 5, 8), leather);
    arm.position.set(x, 1.43, 0.08);
    arm.rotation.z = x > 0 ? -0.64 : 0.58;
    arm.rotation.x = x > 0 ? -0.12 : 0.08;
    visual.add(arm);

    const glove = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 6), skin);
    glove.scale.set(0.9, 0.82, 0.9);
    glove.position.set(x * 1.1, 1.13, 0.22);
    visual.add(glove);
    arms.push(arm);
  }

  const weapon = new THREE.Group();
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.095, 0.48, 8), leatherDark);
  handle.rotation.x = Math.PI / 2;
  handle.position.z = 0.08;
  weapon.add(handle);

  const guard = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.12, 0.14), gold);
  guard.position.z = 0.32;
  weapon.add(guard);

  const gripGem = new THREE.Mesh(new THREE.SphereGeometry(0.105, 8, 6), rune);
  gripGem.scale.set(1, 0.82, 0.65);
  gripGem.position.set(0, 0.02, 0.34);
  weapon.add(gripGem);

  const bladeCore = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.065, 0.78), blade);
  bladeCore.position.z = 0.78;
  weapon.add(bladeCore);

  const bladeTip = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.34, 4), blade);
  bladeTip.rotation.x = Math.PI / 2;
  bladeTip.position.z = 1.33;
  weapon.add(bladeTip);

  const bladeRidge = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.083, 0.72), makeToonMaterial(0xffffff));
  bladeRidge.position.set(0, 0.04, 0.8);
  weapon.add(bladeRidge);

  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), rune);
  muzzle.position.z = 1.48;
  weapon.add(muzzle);
  const muzzleGlow = makeGlowSprite(0x62d8f3, 0.9, 0.5);
  muzzleGlow.position.z = 1.5;
  weapon.add(muzzleGlow);
  weapon.position.set(0.66, 1.34, 0.36);
  weapon.rotation.z = 0;
  visual.add(weapon);

  const shieldBuckle = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.32, 0.16), leather);
  shieldBuckle.position.set(-0.5, 1.36, -0.12);
  shieldBuckle.rotation.z = 0.36;
  visual.add(shieldBuckle);

  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.92, 0.045, 6, 40),
    new THREE.MeshBasicMaterial({
      color: 0x6edcf3,
      transparent: true,
      opacity: 0.36,
      blending: THREE.AdditiveBlending,
    }),
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.18;
  visual.add(ring);

  const shieldAura = new THREE.Group();
  shieldAura.visible = false;
  const shieldShell = new THREE.Mesh(
    new THREE.SphereGeometry(1.32, 18, 12),
    new THREE.MeshBasicMaterial({
      color: 0x74e6ff,
      transparent: true,
      opacity: 0.16,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  shieldShell.scale.set(0.86, 1.1, 0.86);
  shieldShell.position.y = 1.45;
  const shieldAuraRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.98, 0.032, 6, 42),
    new THREE.MeshBasicMaterial({
      color: 0xbdf8ff,
      transparent: true,
      opacity: 0.34,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  shieldAuraRing.rotation.x = Math.PI / 2;
  shieldAuraRing.position.y = 1.06;
  const shieldAuraRingHigh = shieldAuraRing.clone();
  shieldAuraRingHigh.material = shieldAuraRing.material.clone();
  shieldAuraRingHigh.position.y = 1.88;
  shieldAuraRingHigh.scale.setScalar(0.72);
  shieldAura.add(shieldShell, shieldAuraRing, shieldAuraRingHigh);
  root.add(shieldAura);

  const muzzleLight = new THREE.PointLight(0x6bdaf5, 0.6, 4.4, 2);
  muzzleLight.position.set(0.66, 1.34, 1.84);
  visual.add(muzzleLight);

  root.position.copy(player.pos);
  root.userData = { visual, legs, arms, hairTufts, eyes, ring, muzzle, muzzleLight, shieldAura, shieldShell, shieldAuraRing, shieldAuraRingHigh };
  enableModelShadows(root);
  world.actors.add(root);
  player.root = root;
  player.visual = visual;
  player.parts = root.userData;
}

function buildEnemyModel(kind, elite = false) {
  const root = new THREE.Group();
  const visual = new THREE.Group();
  root.add(makeShadow(kind === "boss" ? 4.2 : 1.85, kind === "boss" ? 0.76 : 0.64), visual);
  const scale = elite ? 1.12 : 1;
  const parts = { visual, body: null, cap: null, eyes: [], bob: 0, charge: null };

  if (kind === "slime") {
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.8, 14, 10), makeToonMaterial(elite ? 0x5caa35 : 0x7ac94b));
    body.scale.set(1.08 * scale, 0.78 * scale, 1.08 * scale);
    body.position.y = 0.68 * scale;
    visual.add(body);
    const leaf = makeToonMaterial(0x4c9c3a);
    for (const x of [-0.22, 0.22]) {
      const leafMesh = new THREE.Mesh(new THREE.SphereGeometry(0.28 * scale, 8, 6), leaf);
      leafMesh.scale.set(0.54, 0.16, 1.4);
      leafMesh.position.set(x, 1.4 * scale, 0);
      leafMesh.rotation.z = x < 0 ? -0.32 : 0.32;
      visual.add(leafMesh);
    }
    parts.body = body;
    parts.bob = rand(0, TAU);
    parts.eyes = addEnemyEyes(visual, 0.14 * scale, 0.57 * scale, 0.8 * scale);
  } else if (kind === "mushroom") {
    const stem = new THREE.Mesh(new THREE.CapsuleGeometry(0.46 * scale, 0.66 * scale, 6, 10), makeToonMaterial(0xffefce));
    stem.position.y = 0.78 * scale;
    visual.add(stem);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.95 * scale, 14, 10), makeToonMaterial(0xe76557));
    cap.scale.set(1.15, 0.48, 1.15);
    cap.position.y = 1.42 * scale;
    visual.add(cap);
    const spotMaterial = makeToonMaterial(0xfff4d2);
    for (const [x, z, size] of [
      [-0.32, 0.24, 0.18],
      [0.34, 0.15, 0.16],
      [0, -0.25, 0.14],
    ]) {
      const spot = new THREE.Mesh(new THREE.SphereGeometry(size * scale, 8, 6), spotMaterial);
      spot.scale.set(1.2, 0.38, 1.05);
      spot.position.set(x * scale, 1.66 * scale, z * scale);
      visual.add(spot);
    }
    const wand = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.9 * scale, 6), makeToonMaterial(0x8b5529));
    wand.position.set(0.65 * scale, 0.95 * scale, 0.14 * scale);
    wand.rotation.z = -0.55;
    visual.add(wand);
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.16 * scale, 8, 6), makeToonMaterial(0xffb247, { emissive: 0xff9e37, emissiveIntensity: 1 }));
    orb.position.set(0.93 * scale, 1.38 * scale, 0.24 * scale);
    visual.add(orb);
    parts.body = stem;
    parts.cap = cap;
    parts.bob = rand(0, TAU);
    parts.eyes = addEnemyEyes(visual, 0.12 * scale, 0.44 * scale, 0.79 * scale);
  } else if (kind === "beetle") {
    const shell = new THREE.Mesh(new THREE.SphereGeometry(0.9 * scale, 12, 9), makeToonMaterial(0x5f5143, { flatShading: true }));
    shell.scale.set(1.2, 0.66, 1.42);
    shell.position.y = 0.72 * scale;
    visual.add(shell);
    const plates = makeToonMaterial(0xf0a534);
    for (const [x, z, size] of [
      [-0.56, 0.16, 0.34],
      [0.56, 0.16, 0.34],
      [-0.42, -0.36, 0.26],
      [0.42, -0.36, 0.26],
    ]) {
      const plate = new THREE.Mesh(new THREE.SphereGeometry(size * scale, 8, 6), plates);
      plate.scale.set(1, 0.56, 1.16);
      plate.position.set(x * scale, 0.98 * scale, z * scale);
      visual.add(plate);
    }
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.42 * scale, 10, 8), makeToonMaterial(0x6d5b49));
    head.position.set(0, 0.72 * scale, 0.86 * scale);
    visual.add(head);
    for (const x of [-0.2, 0.2]) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.12 * scale, 0.45 * scale, 6), plates);
      horn.position.set(x * scale, 1.06 * scale, 1.12 * scale);
      horn.rotation.x = -0.54;
      visual.add(horn);
    }
    parts.body = shell;
    parts.bob = rand(0, TAU);
    parts.eyes = addEnemyEyes(visual, 0.1 * scale, 0.25 * scale, 1.18 * scale);
  } else if (kind === "golem" || kind === "boss") {
    const bossScale = kind === "boss" ? 1.66 : 1;
    const stone = makeToonMaterial(kind === "boss" ? 0x9c7a67 : 0x9da38a, { flatShading: true });
    const moss = makeToonMaterial(kind === "boss" ? 0x5b9c4b : 0x74b34a);
    const eyeMaterial = makeToonMaterial(kind === "boss" ? 0xff8c72 : 0x68d8ee, {
      emissive: kind === "boss" ? 0xff6f62 : 0x50cee5,
      emissiveIntensity: 1.4,
    });
    const torso = new THREE.Mesh(new THREE.DodecahedronGeometry(1.0 * bossScale * scale, 0), stone);
    torso.scale.set(1.05, 1.2, 0.84);
    torso.position.y = 1.08 * bossScale * scale;
    visual.add(torso);
    const head = new THREE.Mesh(new THREE.DodecahedronGeometry(0.66 * bossScale * scale, 0), stone);
    head.position.y = 2.28 * bossScale * scale;
    visual.add(head);
    for (const x of [-0.98, 0.98]) {
      const arm = new THREE.Mesh(new THREE.DodecahedronGeometry(0.48 * bossScale * scale, 0), stone);
      arm.position.set(x * bossScale * scale, 1.12 * bossScale * scale, 0);
      arm.scale.set(0.88, 1.25, 0.88);
      visual.add(arm);
    }
    for (const x of [-0.43, 0.43]) {
      const leg = new THREE.Mesh(new THREE.DodecahedronGeometry(0.46 * bossScale * scale, 0), stone);
      leg.position.set(x * bossScale * scale, 0.34 * bossScale * scale, 0);
      leg.scale.set(0.84, 0.96, 0.84);
      visual.add(leg);
    }
    const mossBlob = new THREE.Mesh(new THREE.SphereGeometry(0.48 * bossScale * scale, 8, 6), moss);
    mossBlob.scale.set(1.25, 0.3, 0.8);
    mossBlob.position.set(-0.34 * bossScale * scale, 2.76 * bossScale * scale, 0.12);
    visual.add(mossBlob);
    const mossBlob2 = mossBlob.clone();
    mossBlob2.position.x = 0.44 * bossScale * scale;
    mossBlob2.position.y = 1.58 * bossScale * scale;
    mossBlob2.scale.setScalar(0.8);
    visual.add(mossBlob2);
    parts.body = torso;
    parts.bob = rand(0, TAU);
    parts.eyes = addEnemyEyes(visual, 0.13 * bossScale * scale, 0.5 * bossScale * scale, 2.44 * bossScale * scale, eyeMaterial);
    if (kind === "boss") {
      const crown = new THREE.Mesh(
        new THREE.TorusGeometry(1.85, 0.08, 8, 36),
        new THREE.MeshBasicMaterial({
          color: 0xff9e54,
          transparent: true,
          opacity: 0.62,
          blending: THREE.AdditiveBlending,
        }),
      );
      crown.rotation.x = Math.PI / 2;
      crown.position.y = 0.22;
      visual.add(crown);
      parts.crown = crown;
    }
  }

  root.userData = parts;
  enableModelShadows(root);
  return { root, parts };
}

function addEnemyEyes(parent, size, y, z, material = makeToonMaterial(0x2d231c)) {
  const eyes = [];
  for (const x of [-size * 1.35, size * 1.35]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(size, 8, 6), material);
    eye.position.set(x, y, z);
    parent.add(eye);
    eyes.push(eye);
  }
  return eyes;
}

const UPGRADE_DEFINITIONS = [
  {
    id: "damage",
    name: "金色火花",
    description: "魔法弹伤害 +20%",
    icon: "damage",
    rarity: "common",
    max: 8,
    apply: () => {
      player.stats.damage *= 1.2;
    },
  },
  {
    id: "pulse",
    name: "符文快射",
    description: "射速 +18%",
    icon: "pulse",
    rarity: "common",
    max: 8,
    apply: () => {
      player.stats.fireRate *= 1.18;
    },
  },
  {
    id: "scatter",
    name: "晶簇散射",
    description: "额外弹丸 +1，散射略增",
    icon: "scatter",
    rarity: "rare",
    max: 4,
    apply: () => {
      player.stats.projectiles += 1;
      player.stats.spread = Math.min(0.21, player.stats.spread + 0.028);
    },
  },
  {
    id: "beam",
    name: "聚光镜",
    description: "穿透 +1，弹速 +12%",
    icon: "beam",
    rarity: "rare",
    max: 4,
    apply: () => {
      player.stats.pierce += 1;
      player.stats.projectileSpeed *= 1.12;
    },
  },
  {
    id: "chain",
    name: "连锁电光",
    description: "命中后跳跃至附近目标",
    icon: "chain",
    rarity: "epic",
    max: 3,
    apply: () => {
      player.stats.chain += 1;
    },
  },
  {
    id: "shield",
    name: "叶纹护盾",
    description: "护盾上限 +20，回复速度提高",
    icon: "shield",
    rarity: "common",
    max: 6,
    apply: () => {
      player.stats.maxShield += 20;
      player.stats.shield = player.stats.maxShield;
      player.stats.shieldRegen += 1.6;
    },
  },
  {
    id: "vitality",
    name: "青叶药剂",
    description: "生命上限 +18，并立即回复",
    icon: "vitality",
    rarity: "common",
    max: 6,
    apply: () => {
      player.stats.maxHp += 18;
      player.stats.hp = Math.min(player.stats.maxHp, player.stats.hp + 32);
    },
  },
  {
    id: "speed",
    name: "羽翼靴",
    description: "移动速度 +12%",
    icon: "speed",
    rarity: "common",
    max: 6,
    apply: () => {
      player.stats.moveSpeed *= 1.12;
    },
  },
  {
    id: "magnet",
    name: "磁力橡果",
    description: "拾取半径 +35%",
    icon: "magnet",
    rarity: "common",
    max: 5,
    apply: () => {
      player.stats.magnet *= 1.35;
    },
  },
  {
    id: "crit",
    name: "赤星棱镜",
    description: "暴击率 +8%",
    icon: "crit",
    rarity: "rare",
    max: 5,
    apply: () => {
      player.stats.critChance = Math.min(0.52, player.stats.critChance + 0.08);
    },
  },
  {
    id: "companion",
    name: "光灵伙伴",
    description: "召唤一只自动射击的光灵",
    icon: "companion",
    rarity: "epic",
    max: 3,
    apply: () => {
      player.stats.droneCount += 1;
      addCompanion();
    },
  },
  {
    id: "overclock",
    name: "日轮齿轮",
    description: "射速与弹速各 +10%",
    icon: "overclock",
    rarity: "rare",
    max: 6,
    apply: () => {
      player.stats.fireRate *= 1.1;
      player.stats.projectileSpeed *= 1.1;
    },
  },
];

const STAGE_CLEAR_UPGRADE = {
  id: "burst-plus",
  name: "子弹连射+1",
  description: "每次射击额外追加一轮连续发射。",
  icon: "scatter",
  rarity: "stage",
  apply: () => {
    player.stats.burstCount = Math.max(1, Math.floor(player.stats.burstCount || 1)) + 1;
  },
};

const upgradeStacks = new Map();

function createEnemy(kind, elite = false, position = null) {
  const model = buildEnemyModel(kind, elite);
  const root = model.root;
  const elapsedScale = 1 + runtime.elapsed * 0.006;
  const definitions = {
    slime: { hp: 34, speed: 2.25, damage: 10, radius: 0.8, xp: 6, cost: 0.85 },
    mushroom: { hp: 48, speed: 1.22, damage: 9, radius: 0.82, xp: 9, cost: 1.25 },
    beetle: { hp: 74, speed: 1.58, damage: 16, radius: 0.92, xp: 13, cost: 1.75 },
    golem: { hp: 138, speed: 0.88, damage: 22, radius: 1.08, xp: 22, cost: 2.6 },
    boss: { hp: 1100, speed: 0.66, damage: 14, radius: 2.3, xp: 140, cost: 0 },
  };
  const base = definitions[kind];
  const eliteScale = elite ? 1.72 : 1;
  const bossScale = kind === "boss" ? 1 + runtime.elapsed * 0.0012 : 1;
  const enemy = {
    id: crypto.randomUUID(),
    kind,
    elite,
    root,
    parts: model.parts,
    active: true,
    hp: base.hp * elapsedScale * eliteScale * bossScale,
    maxHp: base.hp * elapsedScale * eliteScale * bossScale,
    speed: base.speed * (1 + Math.min(0.45, runtime.elapsed * 0.0019)) * (elite ? 1.12 : 1),
    damage: base.damage * (1 + runtime.elapsed * 0.004) * (elite ? 1.28 : 1),
    radius: base.radius * (elite ? 1.12 : 1),
    xp: Math.round(base.xp * (elite ? 2.1 : 1)),
    shootClock: rand(0.4, 1.5),
    contactClock: 0,
    chargeClock: 0,
    chargeCooldown: rand(1.6, 3.5),
    chargeDirection: new THREE.Vector3(),
    summonClock: 4.5,
    flashClock: 0,
    stunClock: 0,
    stunEffect: null,
    velocity: new THREE.Vector3(),
    age: 0,
    cost: base.cost,
    healthBar: null,
  };

  if (position) {
    root.position.copy(position);
  } else {
    const angle = rand(0, TAU);
    const radius = ARENA_RADIUS + rand(1.2, 3.2);
    root.position.set(Math.cos(angle) * radius, 0, Math.sin(angle) * radius);
  }
  root.rotation.y = rand(0, TAU);
  if (elite && kind !== "boss") {
    root.scale.setScalar(1.12);
    const eliteGlow = makeGlowSprite(0xffc54d, 2.4, 0.22);
    eliteGlow.position.y = 0.8;
    root.add(eliteGlow);
  }
  world.actors.add(root);
  enemy.healthBar = createEnemyHealthBar(enemy);
  enemies.push(enemy);
  return enemy;
}

function getEnemyHealthBarConfig(enemy) {
  const configByKind = {
    slime: { width: 1.46, yOffset: 1.55 },
    mushroom: { width: 1.68, yOffset: 1.92 },
    beetle: { width: 1.76, yOffset: 1.48 },
    golem: { width: 2.08, yOffset: 2.62 },
    boss: { width: 4.15, yOffset: 4.55, height: 0.22 },
  };
  const base = configByKind[enemy.kind] ?? configByKind.slime;
  const eliteScale = enemy.elite && enemy.kind !== "boss" ? 1.14 : 1;
  return {
    width: base.width * eliteScale,
    height: base.height ?? ENEMY_HEALTH_BAR_HEIGHT,
    yOffset: base.yOffset + (enemy.elite && enemy.kind !== "boss" ? 0.2 : 0),
  };
}

function createEnemyHealthBar(enemy) {
  const config = getEnemyHealthBarConfig(enemy);
  const group = new THREE.Group();
  const innerWidth = config.width - 0.12;
  const innerHeight = Math.max(0.05, config.height - 0.06);
  const background = new THREE.Mesh(
    new THREE.PlaneGeometry(config.width, config.height),
    new THREE.MeshBasicMaterial({
      color: 0x2f241b,
      transparent: true,
      opacity: 0.82,
      depthTest: false,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  const fill = new THREE.Mesh(
    new THREE.PlaneGeometry(1, innerHeight),
    new THREE.MeshBasicMaterial({
      color: enemy.kind === "boss" ? 0xff8a72 : enemy.elite ? 0xffcf5a : 0x72d768,
      transparent: true,
      opacity: 0.96,
      depthTest: false,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  const shine = new THREE.Mesh(
    new THREE.PlaneGeometry(innerWidth, Math.max(0.018, innerHeight * 0.26)),
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.34,
      depthTest: false,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  fill.position.z = ENEMY_HEALTH_BAR_DEPTH;
  shine.position.set(0, innerHeight * 0.2, ENEMY_HEALTH_BAR_DEPTH * 2);
  background.renderOrder = 24;
  fill.renderOrder = 25;
  shine.renderOrder = 26;
  group.renderOrder = 24;
  group.userData = {
    fill,
    shine,
    innerWidth,
    yOffset: config.yOffset,
    fullColor: enemy.kind === "boss" ? 0xff8a72 : enemy.elite ? 0xffcf5a : 0x72d768,
  };
  group.add(background, fill, shine);
  world.effects.add(group);
  enemy.healthBar = group;
  updateEnemyHealthBar(enemy);
  return group;
}

function removeEnemyHealthBar(enemy) {
  if (!enemy?.healthBar) return;
  world.effects.remove(enemy.healthBar);
  disposeGroup(enemy.healthBar);
  enemy.healthBar = null;
}

function updateEnemyHealthBar(enemy) {
  const bar = enemy.healthBar;
  if (!bar) return;
  const ratio = clamp01(enemy.hp / Math.max(1, enemy.maxHp));
  bar.visible = enemy.active && ratio > 0;
  bar.position.copy(enemy.root.position);
  bar.position.y += bar.userData.yOffset;
  bar.quaternion.copy(camera.quaternion);

  const fillWidth = Math.max(0.001, bar.userData.innerWidth * ratio);
  bar.userData.fill.scale.x = fillWidth;
  bar.userData.fill.position.x = -bar.userData.innerWidth * 0.5 + fillWidth * 0.5;
  bar.userData.shine.scale.x = ratio;
  bar.userData.shine.position.x = -bar.userData.innerWidth * 0.5 + fillWidth * 0.5;
  if (ratio < 0.28) {
    bar.userData.fill.material.color.setHex(0xe85e59);
  } else if (ratio < 0.58) {
    bar.userData.fill.material.color.setHex(0xf1aa36);
  } else {
    bar.userData.fill.material.color.setHex(bar.userData.fullColor);
  }
}

function updateEnemyHealthBars() {
  for (const enemy of enemies) {
    if (!enemy.active) continue;
    updateEnemyHealthBar(enemy);
  }
}

function updateEnemyStunEffectsFacing() {
  for (const enemy of enemies) {
    if (!enemy.active || !enemy.stunEffect) continue;
    updateEnemyStunEffect(enemy, 0);
  }
}

function createEnemyStunEffect(enemy) {
  const group = new THREE.Group();
  const config = getEnemyHealthBarConfig(enemy);
  group.userData.yOffset = config.yOffset + 0.34;
  group.userData.phase = rand(0, TAU);
  for (let index = 0; index < 4; index += 1) {
    const star = new THREE.Mesh(
      new THREE.TetrahedronGeometry(0.12, 0),
      new THREE.MeshBasicMaterial({
        color: index % 2 === 0 ? 0xffdf5b : 0xfff4a8,
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    star.userData.angle = (index / 4) * TAU;
    group.add(star);
  }
  world.effects.add(group);
  enemy.stunEffect = group;
  return group;
}

function removeEnemyStunEffect(enemy) {
  if (!enemy?.stunEffect) return;
  world.effects.remove(enemy.stunEffect);
  disposeGroup(enemy.stunEffect);
  enemy.stunEffect = null;
}

function applyEnemyStun(enemy, duration = TIGER_CROUCH_STUN_DURATION) {
  if (!enemy.active) return;
  enemy.stunClock = Math.max(enemy.stunClock ?? 0, duration);
  if (!enemy.stunEffect) createEnemyStunEffect(enemy);
}

function updateEnemyStunEffect(enemy, delta) {
  if ((enemy.stunClock ?? 0) <= 0) {
    removeEnemyStunEffect(enemy);
    return;
  }
  const effect = enemy.stunEffect ?? createEnemyStunEffect(enemy);
  effect.position.copy(enemy.root.position);
  effect.position.y += effect.userData.yOffset;
  effect.quaternion.copy(camera.quaternion);
  effect.userData.phase += delta * 3.4;
  effect.children.forEach((star, index) => {
    const angle = effect.userData.phase + star.userData.angle;
    const radius = enemy.kind === "boss" ? 0.82 : 0.44;
    star.position.set(Math.cos(angle) * radius, Math.sin(angle * 1.7) * 0.08, Math.sin(angle) * 0.18);
    star.rotation.x += delta * (2.6 + index * 0.2);
    star.rotation.y += delta * (3.1 + index * 0.18);
    star.scale.setScalar(1 + Math.sin(runtime.elapsed * 8 + index) * 0.16);
    star.material.opacity = 0.68 + Math.sin(runtime.elapsed * 6 + index) * 0.18;
  });
}

function createPickup(kind, position, value = 1) {
  const root = new THREE.Group();
  const visual = new THREE.Group();
  root.add(makeShadow(1.1, 0.38), visual);
  let color = 0x55c8ef;

  if (kind === "xp") {
    const crystal = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.34, 0),
      makeToonMaterial(0x43bce9, { emissive: 0x36bde7, emissiveIntensity: 1.05 }),
    );
    crystal.scale.y = 1.35;
    crystal.position.y = 0.68;
    visual.add(crystal);
    visual.add(makeGlowSprite(0x56cdec, 1.18, 0.34));
  } else if (kind === "health") {
    color = 0x68c45e;
    const bottle = new THREE.Mesh(new THREE.SphereGeometry(0.36, 10, 8), makeToonMaterial(0x78d264));
    bottle.scale.set(0.82, 1.12, 0.82);
    bottle.position.y = 0.62;
    visual.add(bottle);
    const cork = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.24, 8), makeToonMaterial(0x9d6832));
    cork.position.y = 1.02;
    visual.add(cork);
    visual.add(makeGlowSprite(0x7dd96a, 1.25, 0.28));
  } else if (kind === "shield") {
    color = 0x5dcbe9;
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.38, 10, 8), makeToonMaterial(0x54c6e9));
    leaf.scale.set(0.72, 1.05, 0.36);
    leaf.rotation.z = -0.5;
    leaf.position.y = 0.68;
    visual.add(leaf);
    visual.add(makeGlowSprite(0x6ad8f3, 1.22, 0.3));
  } else if (kind === "weapon") {
    color = 0xf3bd45;
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.07, 0.78, 6), makeToonMaterial(0x8b5529));
    handle.rotation.x = Math.PI / 2;
    handle.position.set(0, 0.62, 0);
    visual.add(handle);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.08, 0.82), makeToonMaterial(0x85d9ef, { emissive: 0x3bb9dc, emissiveIntensity: 0.72 }));
    blade.position.set(0, 0.62, 0.46);
    visual.add(blade);
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.08, 0.12), makeToonMaterial(0xf2aa3a));
    guard.position.set(0, 0.62, 0.05);
    visual.add(guard);
    visual.rotation.y = rand(0, TAU);
    visual.add(makeGlowSprite(0xffd86a, 1.45, 0.28));
  } else {
    color = 0xf2aa3a;
    const sun = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.38, 0),
      makeToonMaterial(0xf4b83f, { emissive: 0xf3a82f, emissiveIntensity: 1.15 }),
    );
    sun.position.y = 0.7;
    visual.add(sun);
    visual.add(makeGlowSprite(0xffc75b, 1.34, 0.34));
  }

  root.position.copy(position);
  const pickup = {
    kind,
    root,
    visual,
    value,
    active: true,
    velocity: new THREE.Vector3(),
    phase: rand(0, TAU),
    age: 0,
    color,
  };
  resolveSolidObstacleCollisions(root.position, kind === "weapon" ? 0.28 : 0.2);
  world.actors.add(root);
  pickups.push(pickup);
  return pickup;
}

function resolveProjectileColor(owner, options = {}) {
  if (options.color !== undefined) return options.color;
  if (owner !== "player") return PROJECTILE_COLORS.enemy;
  const weaponType = options.weaponType ?? options.weapon ?? options.projectileKind;
  if (weaponType === "shotgun" || weaponType === "scatter") {
    return options.crit ? PROJECTILE_COLORS.shotgunCrit : PROJECTILE_COLORS.shotgun;
  }
  if (weaponType === "bow" || weaponType === "arrow" || weaponType === "arrowRain") {
    return PROJECTILE_COLORS.bow;
  }
  if (weaponType === "companion") return PROJECTILE_COLORS.companion;
  return options.crit ? PROJECTILE_COLORS.handCannonCrit : PROJECTILE_COLORS.handCannon;
}

function createBulletMesh(owner, color, visualType = "bolt") {
  const group = new THREE.Group();
  let core;
  if (visualType === "arrow") {
    const shaftMaterial = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.96 });
    const tipMaterial = new THREE.MeshBasicMaterial({ color: 0xfff0a8, transparent: true, opacity: 0.98 });
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.72, 6), shaftMaterial);
    shaft.rotation.x = Math.PI / 2;
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.28, 6), tipMaterial);
    tip.rotation.x = -Math.PI / 2;
    tip.position.z = -0.48;
    core = new THREE.Group();
    core.add(shaft, tip);
    core.userData.coloredMaterials = [shaftMaterial, tipMaterial];
  } else {
    const geometry = owner === "player"
      ? new THREE.OctahedronGeometry(visualType === "shotgun" ? 0.16 : 0.2, 0)
      : new THREE.SphereGeometry(0.17, 8, 6);
    core = new THREE.Mesh(
      geometry,
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.96 }),
    );
    core.userData.coloredMaterials = [core.material];
  }
  group.add(core);
  const glow = makeGlowSprite(color, owner === "player" ? 0.9 : 0.82, 0.48);
  group.add(glow);
  group.userData.core = core;
  group.userData.glow = glow;
  group.visible = false;
  world.effects.add(group);
  return group;
}

function spawnBullet(owner, position, direction, options = {}) {
  const visualType = options.visualType ?? (owner === "player" ? "bolt" : "orb");
  let bullet = bulletPool.find((item) => !item.active && item.owner === owner && item.visualType === visualType);
  if (!bullet) {
    const color = resolveProjectileColor(owner, options);
    bullet = {
      owner,
      visualType,
      mesh: createBulletMesh(owner, color, visualType),
      active: false,
      velocity: new THREE.Vector3(),
      hitIds: new Set(),
    };
    bulletPool.push(bullet);
  }
  bullet.active = true;
  bullet.delay = options.delay ?? 0;
  bullet.mesh.visible = bullet.delay <= 0;
  bullet.mesh.position.copy(position);
  if (Array.isArray(options.scale)) {
    bullet.mesh.scale.set(options.scale[0], options.scale[1], options.scale[2]);
  } else if (options.scale?.isVector3) {
    bullet.mesh.scale.copy(options.scale);
  } else {
    bullet.mesh.scale.setScalar(options.scale ?? 1);
  }
  bullet.velocity.copy(direction).multiplyScalar(options.speed ?? 12);
  bullet.damage = options.damage ?? 10;
  bullet.life = options.life ?? 2.7;
  bullet.pierce = options.pierce ?? 0;
  bullet.chain = options.chain ?? 0;
  bullet.crit = options.crit ?? false;
  bullet.radius = options.radius ?? 0.2;
  bullet.trailClock = options.trailDelay ?? 0;
  bullet.hitIds.clear();
  const color = resolveProjectileColor(owner, options);
  bullet.color = color;
  bullet.mesh.userData.core.userData.coloredMaterials?.forEach((material) => material.color.setHex(color));
  bullet.mesh.userData.glow.material.color.setHex(color);
  if (!bullets.includes(bullet)) bullets.push(bullet);
  return bullet;
}

function despawnBullet(bullet) {
  bullet.active = false;
  bullet.mesh.visible = false;
}

function addCompanion() {
  const root = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.SphereGeometry(0.28, 10, 8),
    makeToonMaterial(0x62cbed, { emissive: 0x48c4e7, emissiveIntensity: 1.1 }),
  );
  root.add(body);
  const wingMaterial = makeToonMaterial(0xdff8ff, { transparent: true, opacity: 0.86 });
  for (const x of [-0.32, 0.32]) {
    const wing = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), wingMaterial);
    wing.scale.set(0.36, 0.74, 0.16);
    wing.position.x = x;
    wing.rotation.z = x < 0 ? -0.7 : 0.7;
    root.add(wing);
  }
  root.add(makeGlowSprite(0x62cbed, 1.1, 0.28));
  world.actors.add(root);
  companions.push({
    root,
    angle: companions.length * (TAU / Math.max(1, player.stats.droneCount)),
    shootClock: rand(0.1, 0.7),
  });
}

function spawnBurst(position, color, count = 8, power = 2.4) {
  for (let index = 0; index < count; index += 1) {
    const mesh = new THREE.Mesh(
      new THREE.TetrahedronGeometry(rand(0.08, 0.16), 0),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.94 }),
    );
    mesh.position.copy(position);
    world.effects.add(mesh);
    const angle = rand(0, TAU);
    particles.push({
      mesh,
      velocity: new THREE.Vector3(Math.cos(angle) * rand(0.4, power), rand(0.8, 2.8), Math.sin(angle) * rand(0.4, power)),
      life: rand(0.28, 0.58),
      maxLife: 0.58,
    });
  }
}

function spawnRing(position, color, maxScale = 5, duration = 0.48) {
  const material = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(new THREE.RingGeometry(0.72, 0.88, 36), material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.copy(position);
  mesh.position.y = 0.12;
  world.effects.add(mesh);
  rings.push({ mesh, life: duration, maxLife: duration, maxScale });
}

function spawnBeam(start, end, color = 0x6ad8f3) {
  const midpoint = start.clone().lerp(end, 0.5);
  midpoint.x += rand(-0.35, 0.35);
  midpoint.y += rand(0.1, 0.5);
  midpoint.z += rand(-0.35, 0.35);
  const geometry = new THREE.BufferGeometry().setFromPoints([start, midpoint, end]);
  const material = new THREE.LineBasicMaterial({
    color,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
  });
  const line = new THREE.Line(geometry, material);
  world.effects.add(line);
  beams.push({ line, life: 0.13, maxLife: 0.13 });
}

function spawnEffectPuff(position, color, radius = 0.12, life = 0.22, gravity = 0.6) {
  const mesh = new THREE.Mesh(
    new THREE.OctahedronGeometry(radius, 0),
    new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  mesh.position.copy(position);
  world.effects.add(mesh);
  particles.push({
    mesh,
    velocity: new THREE.Vector3(rand(-0.18, 0.18), rand(0.08, 0.35), rand(-0.18, 0.18)),
    life,
    maxLife: life,
    gravity,
  });
}

function spawnMuzzleFlash(position, direction, color, critical = false) {
  const flash = position.clone().addScaledVector(direction, 0.36);
  spawnBurst(flash, color, critical ? 10 : 6, critical ? 2.2 : 1.35);
  spawnRing(flash.clone().setY(0.08), color, critical ? 3.8 : 2.6, 0.16);
  const beamEnd = flash.clone().addScaledVector(direction, critical ? 1.45 : 0.95);
  beamEnd.y += 0.05;
  spawnBeam(flash.clone(), beamEnd, color);
}

function spawnBulletTrail(bullet) {
  const color = bullet.color ?? (bullet.owner === "player" ? 0x5bd2f1 : 0xf07861);
  const position = bullet.mesh.position.clone();
  position.y += bullet.owner === "player" ? 0.02 : 0;
  spawnEffectPuff(position, color, bullet.owner === "player" ? 0.095 : 0.11, bullet.owner === "player" ? 0.16 : 0.2, 0.2);
}

function spawnHitEffect(enemy, impactPoint, bullet) {
  const color = bullet.color ?? (bullet.crit ? PROJECTILE_COLORS.shotgunCrit : 0x7ee7f8);
  const count = bullet.crit ? 14 : 8;
  spawnBurst(impactPoint, color, count, bullet.crit ? 3.3 : 2.2);
  spawnRing(impactPoint.clone().setY(0.1), color, enemy.kind === "boss" ? 4.2 : 2.35, 0.16);
  for (let index = 0; index < (bullet.crit ? 4 : 2); index += 1) {
    const angle = rand(0, TAU);
    const start = impactPoint.clone();
    start.y += 0.08;
    const end = start.clone().add(new THREE.Vector3(Math.cos(angle) * rand(0.45, 0.9), rand(0.05, 0.28), Math.sin(angle) * rand(0.45, 0.9)));
    spawnBeam(start, end, color);
  }
}

function spawnPlayerHitEffect(position) {
  const center = position.clone().setY(0.82);
  spawnBurst(center, 0xe7645d, 12, 2.1);
  spawnRing(center.clone().setY(0.08), 0xff8a72, 3.1, 0.18);
}

function spawnEnemyDeathEffect(enemy) {
  const isBoss = enemy.kind === "boss";
  const origin = enemy.root.position.clone();
  const mainColor = isBoss ? 0xffbc59 : enemy.stage === "elite" ? 0xffd66b : 0x7ed86f;
  const accentColor = isBoss ? 0xff8a72 : enemy.stage === "elite" ? 0x7ee7f8 : 0xf4ffd4;
  spawnBurst(origin.clone().setY(isBoss ? 1.4 : 0.9), mainColor, isBoss ? 42 : 18, isBoss ? 5.4 : 3.0);
  spawnBurst(origin.clone().setY(isBoss ? 2.1 : 1.2), accentColor, isBoss ? 24 : 9, isBoss ? 4.4 : 2.2);
  spawnRing(origin.clone(), mainColor, isBoss ? 9.4 : 4.4, isBoss ? 0.72 : 0.32);
  spawnRing(origin.clone().setY(0.12), accentColor, isBoss ? 6.4 : 2.6, isBoss ? 0.42 : 0.22);
  audio.enemyDeath(isBoss ? "boss" : "normal");
}

function localizeUiText() {
  const setText = (selector, text) => {
    const element = document.querySelector(selector);
    if (element) element.textContent = text;
  };
  const setLabel = (button, label) => {
    if (!button) return;
    button.setAttribute("aria-label", label);
    button.setAttribute("title", label);
  };
  document.title = "Skygrove Sentinels";
  dom.canvas.setAttribute("aria-label", "Skygrove Sentinels 3D 俯视射击游戏画面");
  setText('[data-cover-action="heroes"] span:last-child', "英雄");
  setText('[data-cover-action="upgrades"] span:last-child', "升级");
  setText('[data-cover-action="settings"] span:last-child', "设置");
  setText('[data-cover-action="quests"] span:last-child', "过关记录");
  setText('[data-cover-action="collection"] span:last-child', "怪物图志");
  setText('[data-cover-action="shop"] span:last-child', "商店");
  setText("#start-button span", "新开始游戏");
  setText("#continue-button span", "继续游戏");
  setText(".menu-record span", "最佳");
  setText(".run-stat:nth-child(1) span", "关卡");
  setText(".run-stat:nth-child(2) span", "LV");
  setText(".run-stat:nth-child(3) span", "击破");
  setText(".run-stat:nth-child(4) span", "时间");
  setText("#upgrade-kicker", "LEVEL UP");
  setText("#upgrade-title", "选择升级");
  setText("#upgrade-context", "选择一个增益继续冒险");
  setText("#pause-layer h2", "暂停");
  setText("#resume-button span", "继续");
  setText("#restart-button span", "重开");
  setText("#gameover-layer h2", "探索结束");
  setText(".result-item:nth-child(1) span", "时间");
  setText(".result-item:nth-child(2) span", "等级");
  setText(".result-item:nth-child(3) span", "关卡");
  setText(".result-item:nth-child(4) span", "击破");
  setText("#retry-button span", "再次出发");
  setLabel(dom.menuSound, "声音");
  setLabel(dom.hudSound, "声音");
  setLabel(dom.menuFullscreen, "全屏");
  setLabel(dom.hudFullscreen, "全屏");
  setLabel(dom.pauseButton, "暂停");
  setLabel(dom.continue, "继续游戏");
}

function setLayerVisible(layer, visible) {
  layer.classList.toggle("hidden", !visible);
}

function setPhase(phase) {
  runtime.phase = phase;
  setLayerVisible(dom.menu, phase !== "playing" && phase !== "upgrade" && phase !== "paused" && phase !== "gameover");
  setLayerVisible(dom.hud, phase === "playing" || phase === "upgrade" || phase === "paused");
  setLayerVisible(dom.upgrade, phase === "upgrade");
  setLayerVisible(dom.pause, phase === "paused");
  setLayerVisible(dom.gameover, phase === "gameover");
  if (dom.hudHome) dom.hudHome.disabled = phase === "menu" || phase === "gameover";
  dom.pauseButton.disabled = phase === "menu" || phase === "gameover" || phase === "upgrade";
  updatePortalHint();
}

function resetGame() {
  clearEntities();
  player.stats = createPlayerStats();
  player.pos.set(0, PLAYER_Y, 4);
  player.velocity.set(0, 0, 0);
  player.yaw = 0;
  player.fireClock = 0;
  player.muzzleClock = 0;
  player.lastDamageAt = -999;
  player.overclockClock = 0;
  runtime.stage = 1;
  runtime.elapsed = 0;
  runtime.kills = 0;
  runtime.spawnMeter = 0;
  runtime.levelEnemiesSpawned = 0;
  runtime.levelEnemyTarget = getLevelEnemyTarget(runtime.stage);
  runtime.levelCleared = false;
  runtime.levelClearRewardChosen = false;
  runtime.upgradeMode = "level-up";
  runtime.nextBossAt = STAGE_BOSS_FIRST_KILLS;
  runtime.pendingLevelUps = 0;
  runtime.upgradeInputLockUntil = 0;
  runtime.boss = null;
  runtime.hudClock = 0;
  runtime.saveClock = 0;
  runtime.tigerCrouchCooldown = 0;
  runtime.arrowRainCooldown = 0;
  upgradeStacks.clear();
  companions.length = 0;
  if (player.root) player.root.position.copy(player.pos);
  camera.position.set(0, 23, 18);
  camera.lookAt(0, 0, 0);
  updateHUD();
  updateBossMeter(0);
  updateBestRecord();
}

function clearEntities() {
  for (const enemy of enemies) {
    removeEnemyHealthBar(enemy);
    removeEnemyStunEffect(enemy);
    world.actors.remove(enemy.root);
    disposeGroup(enemy.root);
  }
  enemies.length = 0;
  for (const pickup of pickups) {
    world.actors.remove(pickup.root);
    disposeGroup(pickup.root);
  }
  pickups.length = 0;
  for (const bullet of bulletPool) {
    bullet.active = false;
    if (bullet.mesh) world.effects.remove(bullet.mesh);
    disposeGroup(bullet.mesh);
  }
  bullets.length = 0;
  bulletPool.length = 0;
  for (const particle of particles) {
    world.effects.remove(particle.mesh);
    disposeGroup(particle.mesh);
  }
  particles.length = 0;
  for (const ring of rings) {
    world.effects.remove(ring.mesh);
    disposeGroup(ring.mesh);
  }
  rings.length = 0;
  for (const beam of beams) {
    world.effects.remove(beam.line);
    disposeGeometry(beam.line.geometry);
    disposeMaterial(beam.line.material);
  }
  beams.length = 0;
  if (runtime.boss) {
    removeEnemyHealthBar(runtime.boss);
    removeEnemyStunEffect(runtime.boss);
    world.actors.remove(runtime.boss.root);
    disposeGroup(runtime.boss.root);
    runtime.boss = null;
  }
  removeNextLevelPortal();
}

function clearLevelResidue() {
  for (const pickup of pickups) {
    world.actors.remove(pickup.root);
    disposeGroup(pickup.root);
  }
  pickups.length = 0;
  for (const bullet of bulletPool) {
    despawnBullet(bullet);
  }
  bullets.length = 0;
  for (const particle of particles) {
    world.effects.remove(particle.mesh);
    disposeGroup(particle.mesh);
  }
  particles.length = 0;
  for (const ring of rings) {
    world.effects.remove(ring.mesh);
    disposeGroup(ring.mesh);
  }
  rings.length = 0;
  for (const beam of beams) {
    world.effects.remove(beam.line);
    disposeGeometry(beam.line.geometry);
    disposeMaterial(beam.line.material);
  }
  beams.length = 0;
  removeNextLevelPortal();
}

function disposeGroup(object) {
  if (!object) return;
  object.traverse((child) => {
    if (child.geometry) disposeGeometry(child.geometry);
    if (child.material) disposeMaterial(child.material);
  });
}

function disposeGeometry(geometry) {
  geometry?.dispose?.();
}

function disposeMaterial(material) {
  if (!material) return;
  if (Array.isArray(material)) {
    material.forEach(disposeMaterial);
    return;
  }
  if (material.map && material.map !== glowTexture && material.map !== shadowTexture) {
    material.map.dispose?.();
  }
  material.dispose?.();
}

function startRun() {
  closeCoverPanels({ playSound: false });
  clearSavedRun();
  resetGame();
  setPhase("playing");
  spawnLevelOpeningEnemies();
  updateHUD();
  showToast("冒险开始", "green");
  unlockAudio(false);
  audio.level();
}

function continueRun() {
  const saved = readSavedRun();
  if (!saved) {
    showToast("没有可用存档", "amber");
    updateContinueButton();
    return;
  }
  closeCoverPanels({ playSound: false });
  restoreRunFromSave(saved);
  setPhase("playing");
  if (runtime.levelCleared && !runtime.levelClearRewardChosen) {
    openStageClearUpgradeScreen();
  } else {
    trySpawnStageBoss();
  }
  saveRun();
  showToast("继续上次冒险", "green");
  unlockAudio(false);
  audio.level();
}

function endRun() {
  if (runtime.phase === "gameover") return;
  const best = setBestRecord(runtime.elapsed);
  clearSavedRun();
  dom.bestRecord.textContent = formatTime(best);
  dom.resultTime.textContent = formatTime(runtime.elapsed);
  dom.resultLevel.textContent = String(player.stats.level);
  dom.resultStage.textContent = String(runtime.stage);
  dom.resultKills.textContent = String(runtime.kills);
  setPhase("gameover");
  audio.death();
}

function pauseRun() {
  if (runtime.phase !== "playing") return;
  input.firing = false;
  saveRun();
  setPhase("paused");
  unlockAudio(false);
}

function resumeRun() {
  if (runtime.phase !== "paused") return;
  setPhase("playing");
  saveRun();
  unlockAudio(false);
}

function returnHome() {
  if (["playing", "paused", "upgrade"].includes(runtime.phase)) saveRun();
  input.firing = false;
  input.keys.clear();
  if (runtime.phase === "gameover") resetGame();
  closeCoverPanels({ playSound: false });
  setPhase("menu");
  updateContinueButton();
  updateBestRecord();
  showToast("已返回首页", "green");
}

function openUpgradeScreen() {
  input.firing = false;
  runtime.phase = "upgrade";
  runtime.upgradeInputLockUntil = performance.now() + 900;
  const isStageClearReward = runtime.upgradeMode === "stage-clear";
  dom.upgradeKicker.textContent = isStageClearReward ? "STAGE CLEAR / 已通关" : "LEVEL UP";
  dom.upgradeTitle.textContent = isStageClearReward ? `第 ${runtime.stage} 关已通关` : "选择升级";
  dom.upgradeContext.textContent = isStageClearReward
    ? "本关怪物已清空，先选择奖励；随后地上会出现光圈，踩上去进入下一关"
    : "选择一个增益继续冒险";
  setLayerVisible(dom.upgrade, true);
  setLayerVisible(dom.hud, true);
  setLayerVisible(dom.menu, false);
  setLayerVisible(dom.pause, false);
  setLayerVisible(dom.gameover, false);
  renderUpgradeChoices();
}

function openStageClearUpgradeScreen() {
  runtime.upgradeMode = "stage-clear";
  openUpgradeScreen();
}

function closeUpgradeScreen() {
  setPhase("playing");
}

function applyUpgradeChoice(definition) {
  if (performance.now() < runtime.upgradeInputLockUntil) return;
  const isStageClearReward = runtime.upgradeMode === "stage-clear";
  const current = upgradeStacks.get(definition.id) || 0;
  upgradeStacks.set(definition.id, current + 1);
  definition.apply();
  if (isStageClearReward) {
    runtime.levelClearRewardChosen = true;
    runtime.upgradeMode = "level-up";
    updateHUD();
    showToast(`获得 ${definition.name}`);
    audio.level();
    closeUpgradeScreen();
    spawnNextLevelPortal();
    showToast("已通关，踩蓝色光圈进入下一关", "green");
    saveRun();
    return;
  }
  runtime.pendingLevelUps = Math.max(0, runtime.pendingLevelUps - 1);
  updateHUD();
  showToast(`获得 ${definition.name}`);
  audio.level();
  if (runtime.pendingLevelUps > 0) {
    renderUpgradeChoices();
  } else {
    closeUpgradeScreen();
  }
  saveRun();
}

function getUpgradeChoices() {
  const available = UPGRADE_DEFINITIONS.filter((definition) => (upgradeStacks.get(definition.id) || 0) < definition.max);
  if (runtime.upgradeMode === "stage-clear") {
    const supportChoices = [...available].sort(() => Math.random() - 0.5).slice(0, 2);
    return [STAGE_CLEAR_UPGRADE, ...supportChoices];
  }
  return [...available].sort(() => Math.random() - 0.5).slice(0, 3);
}

function renderUpgradeChoices() {
  dom.upgradeCards.replaceChildren();
  dom.upgradeCards.scrollTop = 0;
  const available = UPGRADE_DEFINITIONS.filter((definition) => (upgradeStacks.get(definition.id) || 0) < definition.max);
  if (!available.length && runtime.upgradeMode !== "stage-clear") {
    runtime.pendingLevelUps = 0;
    closeUpgradeScreen();
    return;
  }
  const choices = getUpgradeChoices();

  choices.forEach((definition) => {
    const card = document.createElement("button");
    card.type = "button";
    card.className = "upgrade-card";
    if (definition.id === STAGE_CLEAR_UPGRADE.id) card.classList.add("is-stage-reward");
    card.dataset.upgradeId = definition.id;
    card.innerHTML = `
      <img class="upgrade-art" src="${assets.icons[definition.icon]}" alt="" />
      <div class="upgrade-copy">
        <div class="upgrade-rarity">${definition.rarity.toUpperCase()}</div>
        <h3>${definition.name}</h3>
        <p>${definition.description}</p>
      </div>
    `;
    card.addEventListener("click", () => applyUpgradeChoice(definition));
    dom.upgradeCards.appendChild(card);
  });
}

function updateBestRecord() {
  dom.bestRecord.textContent = formatTime(getBestRecord());
}

function updateHUD() {
  const hpRatio = clamp01(player.stats.hp / player.stats.maxHp);
  const shieldRatio = clamp01(player.stats.shield / player.stats.maxShield);
  const xpRatio = clamp01(player.stats.xp / player.stats.nextXp);
  dom.healthFill.style.transform = `scaleX(${hpRatio})`;
  dom.shieldFill.style.transform = `scaleX(${shieldRatio})`;
  dom.xpFill.style.transform = `scaleX(${xpRatio})`;
  dom.healthValue.textContent = Math.max(0, Math.round(player.stats.hp));
  dom.shieldValue.textContent = Math.max(0, Math.round(player.stats.shield));
  if (dom.stageValue) dom.stageValue.textContent = String(runtime.stage);
  dom.levelValue.textContent = String(player.stats.level);
  dom.killValue.textContent = String(runtime.kills);
  dom.timeValue.textContent = formatTime(runtime.elapsed);
  dom.xpValue.textContent = `${Math.round(player.stats.xp)} / ${player.stats.nextXp}`;
}

function updatePortalHint() {
  const visible = Boolean(world.nextLevelPortal && runtime.levelClearRewardChosen && runtime.phase === "playing");
  setLayerVisible(dom.portalHint, visible);
  if (!visible) return;
  dom.portalHintTitle.textContent = `第 ${runtime.stage + 1} 关入口已出现`;
  dom.portalHintMessage.textContent = "走到蓝色光圈进入下一关";
}

function updateBossMeter(value) {
  if (!runtime.boss) {
    setLayerVisible(dom.bossMeter, false);
    return;
  }
  setLayerVisible(dom.bossMeter, true);
  dom.bossFill.style.transform = `scaleX(${clamp01(value)})`;
}

function gainXp(amount) {
  player.stats.xp += amount;
  while (player.stats.xp >= player.stats.nextXp) {
    player.stats.xp -= player.stats.nextXp;
    player.stats.level += 1;
    player.stats.nextXp = Math.round(player.stats.nextXp * 1.18 + 8);
    runtime.pendingLevelUps += 1;
    showToast("升级了");
    audio.level();
  }
  updateHUD();
  if (runtime.pendingLevelUps > 0 && runtime.phase === "playing") {
    openUpgradeScreen();
  }
}

function addKill(enemy) {
  runtime.kills += 1;
  if (enemy.kind === "boss") {
    runtime.nextBossAt += STAGE_BOSS_KILL_INTERVAL;
  } else {
    gainXp(enemy.xp);
  }
  updateHUD();
  trySpawnStageBoss();
}

function trySpawnStageBoss() {
  if (runtime.phase === "playing" && !runtime.levelCleared && runtime.kills >= runtime.nextBossAt && !runtime.boss) {
    spawnBoss();
  }
}

function clearBattlefieldForBoss() {
  for (let index = enemies.length - 1; index >= 0; index -= 1) {
    const enemy = enemies[index];
    if (!enemy.active || enemy.kind === "boss") continue;
    enemy.active = false;
    removeEnemyHealthBar(enemy);
    removeEnemyStunEffect(enemy);
    world.actors.remove(enemy.root);
    disposeGroup(enemy.root);
    enemies.splice(index, 1);
  }
  for (const bullet of bulletPool) {
    if (bullet.active && bullet.owner === "enemy") {
      despawnBullet(bullet);
    }
  }
}

function spawnBoss() {
  const boss = createEnemy("boss", false, new THREE.Vector3(0, 0, -ARENA_RADIUS - 3.5));
  const stageIndex = Math.max(1, Math.floor(runtime.nextBossAt / STAGE_BOSS_KILL_INTERVAL) + 1);
  boss.root.position.y = 0;
  boss.root.position.z = -ARENA_RADIUS - 4;
  boss.root.position.x = 0;
  boss.velocity.set(0, 0, 0);
  boss.kind = "boss";
  boss.stage = "boss";
  boss.bossStage = stageIndex;
  boss.maxHp *= 1 + (stageIndex - 1) * 0.16;
  boss.hp = boss.maxHp;
  boss.damage *= 1 + (stageIndex - 1) * 0.1;
  boss.dropXp = STAGE_BOSS_XP_REWARD + (stageIndex - 1) * 28;
  boss.shootClock = 0.9;
  boss.summonClock = Infinity;
  runtime.boss = boss;
  runtime.spawnMeter = 0;
  clearBattlefieldForBoss();
  audio.boss();
  showToast("守卫出现，已清场");
  updateBossMeter(1);
  const target = new THREE.Vector3(0, 0, -8);
  boss.root.position.copy(target);
}

function spawnWave() {
  if (runtime.boss) return;
  const elapsed = runtime.elapsed;
  const count = Math.min(4 + Math.floor(elapsed / 18), 10);
  for (let index = 0; index < count; index += 1) {
    const roll = Math.random();
    let kind = "slime";
    if (elapsed > 30 && roll > 0.76) kind = "mushroom";
    if (elapsed > 50 && roll > 0.88) kind = "beetle";
    if (elapsed > 90 && roll > 0.96) kind = "golem";
    const elite = elapsed > 60 && Math.random() < 0.08;
    createEnemy(kind, elite);
  }
}

function updateSpawner(delta) {
  if (runtime.boss) return;
  runtime.spawnMeter += delta * (0.38 + Math.min(0.4, runtime.elapsed * 0.008));
  const threshold = runtime.boss ? 1.8 : 1;
  if (runtime.spawnMeter >= threshold) {
    runtime.spawnMeter = 0;
    spawnWave();
  }
}

function spawnOrdinaryEnemy() {
  const enemy = createEnemy("slime", false);
  enemy.stage = "ordinary";
  enemy.dropXp = enemy.xp;
  enemy.xp = 0;
  return enemy;
}

function decorateEliteEnemy(enemy) {
  const halo = new THREE.Mesh(
    new THREE.TorusGeometry(1.16, 0.055, 8, 36),
    new THREE.MeshBasicMaterial({
      color: 0xffc54d,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  halo.rotation.x = Math.PI / 2;
  halo.position.y = 0.28;
  enemy.root.add(halo);
  enemy.parts.eliteHalo = halo;
}

function spawnEliteEnemy() {
  const enemy = createEnemy("slime", true);
  enemy.stage = "elite";
  enemy.maxHp *= 1.35;
  enemy.hp = enemy.maxHp;
  enemy.speed *= 1.28;
  enemy.dropXp = enemy.xp;
  enemy.xp = 0;
  decorateEliteEnemy(enemy);
  return enemy;
}

function spawnLevelEnemy() {
  const activeEliteEnemies = enemies.filter((enemy) => enemy.active && enemy.stage === "elite").length;
  let enemy;
  if (
    runtime.elapsed >= ELITE_ENEMY_UNLOCK_TIME
    && activeEliteEnemies < ELITE_ENEMY_MAX
    && Math.random() < ELITE_ENEMY_SPAWN_CHANCE
  ) {
    enemy = spawnEliteEnemy();
  } else {
    enemy = spawnOrdinaryEnemy();
  }
  runtime.levelEnemiesSpawned = Math.min(runtime.levelEnemyTarget, runtime.levelEnemiesSpawned + 1);
  return enemy;
}

function spawnLevelOpeningEnemies() {
  const openingCount = Math.min(runtime.levelEnemyTarget, 3 + Math.floor(runtime.stage * 0.5));
  while (runtime.levelEnemiesSpawned < openingCount) {
    spawnLevelEnemy();
  }
}

function updateOrdinaryEnemySpawner(delta) {
  if (runtime.boss || runtime.levelCleared || runtime.levelEnemiesSpawned >= runtime.levelEnemyTarget) {
    runtime.spawnMeter = 0;
    return;
  }
  const activeOrdinaryEnemies = enemies.filter((enemy) => enemy.active && enemy.stage === "ordinary").length;
  if (activeOrdinaryEnemies >= ORDINARY_ENEMY_MAX) {
    runtime.spawnMeter = Math.min(runtime.spawnMeter, ORDINARY_ENEMY_SPAWN_INTERVAL);
    return;
  }
  runtime.spawnMeter += delta;
  if (runtime.spawnMeter >= ORDINARY_ENEMY_SPAWN_INTERVAL) {
    runtime.spawnMeter = 0;
    spawnLevelEnemy();
  }
}

function hasActiveEnemies() {
  return enemies.some((enemy) => enemy.active);
}

function removeNextLevelPortal() {
  if (!world.nextLevelPortal) return;
  world.effects.remove(world.nextLevelPortal);
  disposeGroup(world.nextLevelPortal);
  world.nextLevelPortal = null;
  updatePortalHint();
}

function createNextLevelPortal(position) {
  const group = new THREE.Group();
  group.position.copy(position);
  group.userData.age = 0;
  const inner = new THREE.Mesh(
    new THREE.CircleGeometry(1.55, 48),
    new THREE.MeshBasicMaterial({
      color: 0x89f3ff,
      transparent: true,
      opacity: 0.34,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  inner.rotation.x = -Math.PI / 2;
  inner.position.y = 0.075;
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(1.7, 2.28, 64),
    new THREE.MeshBasicMaterial({
      color: 0x5ee4ff,
      transparent: true,
      opacity: 0.82,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.1;
  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(1.98, 0.075, 8, 64),
    new THREE.MeshBasicMaterial({
      color: 0xfff0a8,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.18;
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.9, 1.7, 4.6, 36, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0x73ecff,
      transparent: true,
      opacity: 0.18,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  beam.position.y = 2.35;
  const glow = makeGlowSprite(0x74efff, 5.6, 0.54);
  glow.position.y = 0.86;
  const coreGlow = makeGlowSprite(0xffec8a, 3.1, 0.5);
  coreGlow.position.y = 1.05;
  group.add(inner, ring, rim, beam, glow, coreGlow);
  group.userData.inner = inner;
  group.userData.ring = ring;
  group.userData.rim = rim;
  group.userData.beam = beam;
  group.userData.glow = glow;
  group.userData.coreGlow = coreGlow;
  return group;
}

function spawnNextLevelPortal(options = {}) {
  if (world.nextLevelPortal) return;
  const angle = rand(0, TAU);
  const radius = rand(5.5, ARENA_RADIUS - 3.8);
  const position = new THREE.Vector3(Math.cos(angle) * radius, 0, Math.sin(angle) * radius);
  const portal = createNextLevelPortal(position);
  world.effects.add(portal);
  world.nextLevelPortal = portal;
  spawnRing(position.clone(), 0x72eaff, 7.2, 0.62);
  if (!options.silent) {
    showToast("下一关入口已出现", "green");
    audio.level();
  }
  updatePortalHint();
}

function enterNextLevel() {
  if (!world.nextLevelPortal) return;
  clearLevelResidue();
  runtime.stage += 1;
  runtime.levelEnemiesSpawned = 0;
  runtime.levelEnemyTarget = getLevelEnemyTarget(runtime.stage);
  runtime.levelCleared = false;
  runtime.levelClearRewardChosen = false;
  runtime.upgradeMode = "level-up";
  runtime.spawnMeter = 0;
  player.pos.set(0, PLAYER_Y, 4);
  player.velocity.set(0, 0, 0);
  if (player.root) player.root.position.copy(player.pos);
  spawnLevelOpeningEnemies();
  updateHUD();
  updatePortalHint();
  saveRun();
  showToast(`进入第 ${runtime.stage} 关`, "green");
  audio.level();
}

function updateNextLevelPortal(delta) {
  const portal = world.nextLevelPortal;
  if (!portal || runtime.phase !== "playing") return;
  portal.userData.age += delta;
  const age = portal.userData.age;
  const pulse = 1 + Math.sin(age * 5.2) * 0.075;
  portal.scale.setScalar(pulse);
  portal.userData.ring.rotation.z += delta * 1.2;
  portal.userData.rim.rotation.z -= delta * 0.9;
  portal.userData.inner.material.opacity = 0.18 + Math.sin(age * 6.5) * 0.08;
  portal.userData.ring.material.opacity = 0.62 + Math.sin(age * 7.2) * 0.2;
  portal.userData.beam.rotation.y += delta * 0.5;
  portal.userData.beam.material.opacity = 0.12 + Math.sin(age * 3.6) * 0.06;
  portal.userData.glow.material.opacity = 0.3 + Math.sin(age * 4.8) * 0.16;
  portal.userData.coreGlow.material.opacity = 0.22 + Math.sin(age * 5.8) * 0.18;
  const dx = player.pos.x - portal.position.x;
  const dz = player.pos.z - portal.position.z;
  if (dx * dx + dz * dz <= NEXT_LEVEL_PORTAL_RADIUS * NEXT_LEVEL_PORTAL_RADIUS) {
    enterNextLevel();
  }
}

function checkLevelClear() {
  if (runtime.phase !== "playing") return;
  if (runtime.levelCleared || runtime.pendingLevelUps > 0) return;
  if (runtime.levelEnemiesSpawned < runtime.levelEnemyTarget) return;
  if (hasActiveEnemies()) return;
  runtime.levelCleared = true;
  runtime.levelClearRewardChosen = false;
  runtime.spawnMeter = 0;
  spawnNextLevelPortal({ silent: true });
  showToast(`第 ${runtime.stage} 关清空，选择奖励后进下一关`, "green");
  openStageClearUpgradeScreen();
  saveRun();
}

function recordOrdinaryEnemyDefeat() {
  runtime.kills += 1;
  updateHUD();
  trySpawnStageBoss();
}

function recordEliteEnemyDefeat() {
  runtime.kills += 1;
  updateHUD();
  trySpawnStageBoss();
}

function scatterPickup(kind, origin, value, index, total) {
  const angle = (index / total) * TAU + rand(-0.28, 0.28);
  const radius = 0.42 + rand(0, 0.36);
  const position = origin.clone().add(new THREE.Vector3(Math.cos(angle) * radius, 0.22, Math.sin(angle) * radius));
  const pickup = createPickup(kind, position, value);
  const scatterSpeed = rand(0.85, 1.45);
  pickup.velocity.set(Math.cos(angle) * scatterSpeed, 0, Math.sin(angle) * scatterSpeed);
  return pickup;
}

function dropEnemyLoot(enemy) {
  const origin = enemy.root.position.clone();
  const xpValue = Math.max(1, Math.round(enemy.dropXp ?? enemy.xp ?? 1));
  const xpPieces = enemy.stage === "elite" ? 2 : 1;
  const baseValue = Math.floor(xpValue / xpPieces);
  let remainder = xpValue % xpPieces;
  for (let index = 0; index < xpPieces; index += 1) {
    const value = baseValue + (remainder > 0 ? 1 : 0);
    remainder -= 1;
    scatterPickup("xp", origin, value, index, xpPieces);
  }
}

function dropEliteReward(enemy) {
  const origin = enemy.root.position.clone();
  const rewardCount = 3;
  for (let index = 0; index < rewardCount; index += 1) {
    scatterPickup("gold", origin, 1, index, rewardCount);
  }
}

function dropBossReward(enemy) {
  const origin = enemy.root.position.clone();
  const xpReward = Math.max(STAGE_BOSS_XP_REWARD, Math.round(enemy.dropXp ?? enemy.xp ?? STAGE_BOSS_XP_REWARD));
  const xpPieces = 10;
  const baseValue = Math.floor(xpReward / xpPieces);
  let remainder = xpReward % xpPieces;
  for (let index = 0; index < xpPieces; index += 1) {
    const value = baseValue + (remainder > 0 ? 1 : 0);
    remainder -= 1;
    scatterPickup("xp", origin, value, index, xpPieces);
  }
  for (let index = 0; index < STAGE_BOSS_GOLD_REWARD; index += 1) {
    scatterPickup("gold", origin, 1, index, STAGE_BOSS_GOLD_REWARD);
  }
  scatterPickup("health", origin, 28, 0, 2);
  scatterPickup("shield", origin, 24, 1, 2);
}

function updateCamera(delta) {
  const leadX = input.pointerMoved ? clamp(aimPoint.x - player.pos.x, -5, 5) * 0.2 : player.velocity.x * 0.1;
  const leadZ = input.pointerMoved ? clamp(aimPoint.z - player.pos.z, -5, 5) * 0.2 : player.velocity.z * 0.1;
  cameraTarget.set(player.pos.x + leadX, 0.9, player.pos.z + leadZ);
  cameraDesired.set(cameraTarget.x, 23, cameraTarget.z + 17.4);
  camera.position.lerp(cameraDesired, 1 - Math.pow(0.0009, delta));
  camera.lookAt(cameraTarget);
}

function updateAim(delta) {
  raycaster.setFromCamera(pointer, camera);
  if (raycaster.ray.intersectPlane(groundPlane, aimPoint)) {
    const desired = Math.atan2(aimPoint.x - player.pos.x, aimPoint.z - player.pos.z);
    player.yaw = smoothAngle(player.yaw, desired, 1 - Math.pow(0.0005, delta));
    return;
  }
  const autoTarget = findNearestEnemyWithin(18);
  if (autoTarget) {
    const desired = Math.atan2(autoTarget.root.position.x - player.pos.x, autoTarget.root.position.z - player.pos.z);
    player.yaw = smoothAngle(player.yaw, desired, 1 - Math.pow(0.0005, delta));
  } else if (player.velocity.lengthSq() > 0.08) {
    const desired = Math.atan2(player.velocity.x, player.velocity.z);
    player.yaw = smoothAngle(player.yaw, desired, 1 - Math.pow(0.0005, delta));
  }
}

function findNearestEnemyWithin(range) {
  let nearest = null;
  let bestDistance = range * range;
  for (const enemy of enemies) {
    if (!enemy.active) continue;
    const dx = enemy.root.position.x - player.pos.x;
    const dz = enemy.root.position.z - player.pos.z;
    const distance = dx * dx + dz * dz;
    if (distance < bestDistance) {
      bestDistance = distance;
      nearest = enemy;
    }
  }
  return nearest;
}

function creditDefeatedEnemy(enemy) {
  if (enemy.stage === "ordinary") {
    recordOrdinaryEnemyDefeat();
  } else if (enemy.stage === "elite") {
    recordEliteEnemyDefeat();
  } else if (enemy.kind === "boss") {
    addKill(enemy);
  } else {
    addKill(enemy);
  }
}

function damageEnemyFromSkill(enemy, damage, impactPoint, options = {}) {
  if (!enemy.active) return;
  enemy.hp -= damage;
  enemy.flashClock = Math.max(enemy.flashClock, 0.14);
  spawnBurst(impactPoint, options.color ?? 0xff9d2e, options.critical ? 18 : 10, options.critical ? 3.8 : 2.5);
  spawnRing(impactPoint.clone().setY(0.1), options.color ?? 0xff9d2e, enemy.kind === "boss" ? 5.4 : 2.9, 0.2);
  if (options.stunDuration) {
    applyEnemyStun(enemy, enemy.kind === "boss" ? options.stunDuration * 0.48 : options.stunDuration);
  }
  if (enemy.hp <= 0) {
    defeatEnemy(enemy);
    creditDefeatedEnemy(enemy);
  }
}

function updateSkillCooldowns(delta) {
  runtime.tigerCrouchCooldown = Math.max(0, runtime.tigerCrouchCooldown - delta);
  runtime.arrowRainCooldown = Math.max(0, runtime.arrowRainCooldown - delta);
}

function castTigerCrouchCannon() {
  if (runtime.phase !== "playing" || runtime.tigerCrouchCooldown > 0) return;
  runtime.tigerCrouchCooldown = TIGER_CROUCH_COOLDOWN;
  const center = player.pos.clone();
  const color = PROJECTILE_COLORS.handCannonCrit;
  spawnRing(center.clone(), color, TIGER_CROUCH_RADIUS, 0.55);
  spawnRing(center.clone().setY(0.18), 0xffd36a, TIGER_CROUCH_RADIUS * 0.62, 0.34);
  spawnBurst(center.clone().setY(1.1), color, 28, 4.2);
  const radiusSq = TIGER_CROUCH_RADIUS * TIGER_CROUCH_RADIUS;
  const hitEnemies = [];
  for (const enemy of enemies) {
    if (!enemy.active) continue;
    const dx = enemy.root.position.x - center.x;
    const dz = enemy.root.position.z - center.z;
    const distanceSq = dx * dx + dz * dz;
    if (distanceSq > radiusSq) continue;
    hitEnemies.push({ enemy, distanceSq });
  }
  hitEnemies.sort((a, b) => a.distanceSq - b.distanceSq);
  for (const { enemy } of hitEnemies) {
    const impact = enemy.root.position.clone().setY(enemy.kind === "boss" ? 1.65 : 0.95);
    damageEnemyFromSkill(enemy, player.stats.damage * 2.55, impact, {
      color,
      critical: true,
      stunDuration: TIGER_CROUCH_STUN_DURATION,
    });
  }
  for (const { enemy } of hitEnemies.slice(0, 8)) {
    if (!enemy.active) continue;
    spawnBeam(center.clone().setY(1.15), enemy.root.position.clone().setY(enemy.kind === "boss" ? 1.8 : 1.05), color);
  }
  player.muzzleClock = 0.18;
  audio.weaponShot("tigerCrouch");
  showToast("虎蹲炮");
}

function castArrowRain() {
  if (runtime.phase !== "playing" || runtime.arrowRainCooldown > 0) return;
  runtime.arrowRainCooldown = ARROW_RAIN_COOLDOWN;
  const center = player.pos.clone();
  const color = PROJECTILE_COLORS.bow;
  spawnRing(center.clone(), color, 6.2, 0.36);
  spawnBurst(center.clone().setY(1.35), color, 18, 2.6);
  for (let index = 0; index < ARROW_RAIN_ARROW_COUNT; index += 1) {
    const angle = (index / ARROW_RAIN_ARROW_COUNT) * TAU + (index % 2) * 0.045;
    const direction = new THREE.Vector3(Math.sin(angle), 0, Math.cos(angle)).normalize();
    const offsetRadius = index % 2 === 0 ? 0.38 : 0.78;
    const spawnPos = center.clone().add(new THREE.Vector3(Math.cos(angle) * offsetRadius, 1.65, Math.sin(angle) * offsetRadius));
    const arrow = spawnBullet("player", spawnPos, direction, {
      weaponType: "bow",
      visualType: "arrow",
      speed: player.stats.projectileSpeed * 0.95,
      damage: player.stats.damage * 0.78,
      life: 1.55,
      pierce: Math.max(1, player.stats.pierce),
      chain: 0,
      radius: 0.17,
      scale: 1,
      trailDelay: 0.04,
    });
    arrow.mesh.lookAt(spawnPos.clone().add(direction));
  }
  audio.weaponShot("arrowRain");
  showToast("箭雨");
}

function firePlayer(delta) {
  player.fireClock -= delta;
  if (!input.firing) return;
  const interval = 1 / player.stats.fireRate;
  if (player.fireClock > 0) return;
  if (player.fireClock <= 0) {
    player.fireClock = interval;
    const baseDirection = new THREE.Vector3(Math.sin(player.yaw), 0, Math.cos(player.yaw)).normalize();
    const right = new THREE.Vector3(Math.cos(player.yaw), 0, -Math.sin(player.yaw));
    const projectiles = player.stats.projectiles;
    const burstCount = Math.max(1, Math.floor(player.stats.burstCount || 1));
    const spread = player.stats.spread;
    const centerOffset = (projectiles - 1) * 0.5;
    const weaponType = projectiles > 1 ? "shotgun" : "handCannon";
    for (let burstIndex = 0; burstIndex < burstCount; burstIndex += 1) {
      const burstDelay = burstIndex * 0.055;
      for (let index = 0; index < projectiles; index += 1) {
        const offsetIndex = index - centerOffset;
        const direction = baseDirection.clone();
        direction.addScaledVector(right, offsetIndex * spread);
        direction.normalize();
        const spawnPos = new THREE.Vector3(player.pos.x, 1.52, player.pos.z).addScaledVector(baseDirection, 1.1);
        spawnPos.y = 1.35;
        const critical = Math.random() < player.stats.critChance;
        const damage = player.stats.damage * (critical ? player.stats.critMultiplier : 1);
        const bullet = spawnBullet("player", spawnPos, direction, {
          speed: player.stats.projectileSpeed,
          damage,
          life: 2.2 + burstDelay,
          pierce: player.stats.pierce,
          chain: player.stats.chain,
          crit: critical,
          radius: 0.22,
          weaponType,
          visualType: weaponType === "shotgun" ? "shotgun" : "bolt",
          scale: critical ? 1.14 : 1,
          delay: burstDelay,
        });
        bullet.mesh.lookAt(spawnPos.clone().add(direction));
        if (burstIndex === 0) {
          spawnMuzzleFlash(spawnPos, direction, resolveProjectileColor("player", { weaponType, crit: critical }), critical);
        }
      }
    }
    player.muzzleClock = 0.12;
    audio.weaponShot(weaponType);
  }
}

function updateCompanions(delta) {
  if (!companions.length) return;
  const count = companions.length;
  companions.forEach((companion, index) => {
    companion.angle += delta * 1.8;
    const radius = 2.6;
    const height = 1.5 + Math.sin(runtime.elapsed * 4 + index) * 0.12;
    const x = player.pos.x + Math.cos(companion.angle + index) * radius;
    const z = player.pos.z + Math.sin(companion.angle + index) * radius;
    companion.root.position.set(x, height, z);
    companion.root.rotation.y += delta * 0.8;
    companion.shootClock -= delta;
    if (companion.shootClock <= 0) {
      const target = findNearestEnemyWithin(11);
      if (target) {
        companion.shootClock = 0.82 + Math.random() * 0.6;
        const direction = target.root.position.clone().sub(companion.root.position);
        direction.y = 0;
        if (direction.lengthSq() > 0.1) {
          direction.normalize();
          spawnBullet("player", companion.root.position.clone().add(new THREE.Vector3(0, 0.1, 0)), direction, {
            speed: 16,
            damage: Math.max(8, player.stats.damage * 0.55),
            life: 1.8,
            pierce: 0,
            chain: 0,
            radius: 0.14,
            weaponType: "companion",
            scale: 0.8,
          });
        }
      }
    }
  });
}

function updatePlayerShieldAura(delta) {
  const aura = player.parts.shieldAura;
  if (!aura) return;
  const ratio = clamp01(player.stats.shield / Math.max(1, player.stats.maxShield));
  aura.visible = ratio > 0.01;
  if (!aura.visible) return;
  const pulse = 1 + Math.sin(runtime.elapsed * 5.2) * 0.025;
  aura.scale.setScalar(pulse);
  player.parts.shieldShell.material.opacity = 0.08 + ratio * 0.14;
  player.parts.shieldAuraRing.material.opacity = 0.18 + ratio * 0.28;
  player.parts.shieldAuraRingHigh.material.opacity = 0.12 + ratio * 0.2;
  player.parts.shieldAuraRing.rotation.z += delta * 0.9;
  player.parts.shieldAuraRingHigh.rotation.z -= delta * 1.15;
}

function updatePlayer(delta) {
  const target = new THREE.Vector3(
    (input.keys.has("KeyD") || input.keys.has("ArrowRight") ? 1 : 0) - (input.keys.has("KeyA") || input.keys.has("ArrowLeft") ? 1 : 0),
    0,
    (input.keys.has("KeyS") || input.keys.has("ArrowDown") ? 1 : 0) - (input.keys.has("KeyW") || input.keys.has("ArrowUp") ? 1 : 0),
  );
  if (target.lengthSq() > 0) {
    target.normalize().multiplyScalar(player.stats.moveSpeed);
  }
  moveDirection.lerp(target, 1 - Math.pow(0.0002, delta));
  player.velocity.copy(moveDirection);
  player.pos.x += player.velocity.x * delta;
  player.pos.z += player.velocity.z * delta;
  const distance = Math.hypot(player.pos.x, player.pos.z);
  if (distance > ARENA_RADIUS - PLAYER_RADIUS) {
    player.pos.x = (player.pos.x / distance) * (ARENA_RADIUS - PLAYER_RADIUS);
    player.pos.z = (player.pos.z / distance) * (ARENA_RADIUS - PLAYER_RADIUS);
  }
  resolveSolidObstacleCollisions(player.pos, PLAYER_RADIUS);
  player.root.position.copy(player.pos);
  player.root.rotation.y = player.yaw;
  const walk = Math.min(1, player.velocity.length() / Math.max(0.1, player.stats.moveSpeed));
  player.parts.visual.position.y = Math.sin(runtime.elapsed * 8 * walk) * 0.06;
  player.parts.ring.scale.setScalar(1 + Math.sin(runtime.elapsed * 7) * 0.04);
  player.parts.muzzle.scale.setScalar(1 + player.muzzleClock * 1.6);
  player.parts.muzzleLight.intensity = 0.45 + player.muzzleClock * 3.8;
  player.parts.eyes.forEach((eye) => {
    eye.scale.setScalar(1 + Math.sin(runtime.elapsed * 6.2) * 0.04);
  });
  if (player.muzzleClock > 0) {
    player.muzzleClock = Math.max(0, player.muzzleClock - delta * 1.8);
  }
  player.stats.shield = Math.min(player.stats.maxShield, player.stats.shield + player.stats.shieldRegen * delta * 0.12);
  updatePlayerShieldAura(delta);
}

function updateEnemies(delta) {
  for (const enemy of enemies) {
    if (!enemy.active) continue;
    enemy.age += delta;
    const root = enemy.root;
    const offset = player.pos.clone().sub(root.position);
    offset.y = 0;
    const distance = offset.length();
    if (distance > 0.001) offset.divideScalar(distance);
    const rotateTarget = Math.atan2(player.pos.x - root.position.x, player.pos.z - root.position.z);
    root.rotation.y = smoothAngle(root.rotation.y, rotateTarget, 1 - Math.pow(0.01, delta));
    const stunned = (enemy.stunClock ?? 0) > 0;
    if (stunned) {
      enemy.stunClock = Math.max(0, enemy.stunClock - delta);
      enemy.velocity.multiplyScalar(Math.pow(0.04, delta));
      root.position.y = enemy.kind === "boss" ? 0 : Math.sin(enemy.age * 6 + enemy.parts.bob) * 0.07;

    } else if (enemy.kind === "slime") {
      enemy.velocity.lerp(offset.multiplyScalar(enemy.speed), 1 - Math.pow(0.01, delta));
      root.position.addScaledVector(enemy.velocity, delta);
      root.position.y = Math.sin(enemy.age * 5 + enemy.parts.bob) * 0.18;
    } else if (enemy.kind === "mushroom") {
      const desired = offset.clone().multiplyScalar(enemy.speed * (distance < 9 ? -0.65 : 1));
      enemy.velocity.lerp(desired, 1 - Math.pow(0.008, delta));
      root.position.addScaledVector(enemy.velocity, delta);
      root.position.y = Math.sin(enemy.age * 3.2 + enemy.parts.bob) * 0.1;
      enemy.shootClock -= delta;
      if (enemy.shootClock <= 0 && distance < 16) {
        enemy.shootClock = 2.05 + Math.random() * 0.6;
        const dir = player.pos.clone().sub(root.position);
        dir.y = 0;
        if (dir.lengthSq() > 0.1) {
          dir.normalize();
          const spawn = root.position.clone().addScaledVector(dir, 1.15);
          spawn.y = 0.95;
          const bullet = spawnBullet("enemy", spawn, dir, {
            speed: 10,
            damage: enemy.damage * 0.78,
            life: 3.1,
            radius: 0.18,
            color: 0xff8d67,
          });
          bullet.mesh.lookAt(spawn.clone().add(dir));
          spawnMuzzleFlash(spawn, dir, 0xff8d67, false);
          audio.enemyShot();
        }
      }
    } else if (enemy.kind === "beetle") {
      enemy.chargeCooldown -= delta;
      if (enemy.chargeClock > 0) {
        enemy.chargeClock -= delta;
        root.position.addScaledVector(enemy.chargeDirection, enemy.speed * 4.8 * delta);
        root.position.y = Math.sin(enemy.age * 10) * 0.04;
      } else if (enemy.chargeCooldown <= 0 && distance < 13) {
        enemy.chargeCooldown = 2.8 + Math.random() * 1.2;
        enemy.chargeClock = 0.72;
        enemy.chargeDirection.copy(offset).normalize();
        spawnRing(root.position.clone(), 0xf0a534, 4.2, 0.26);
      } else {
        enemy.velocity.lerp(offset.multiplyScalar(enemy.speed), 1 - Math.pow(0.02, delta));
        root.position.addScaledVector(enemy.velocity, delta);
      }
    } else if (enemy.kind === "golem") {
      const around = new THREE.Vector3(-offset.z, 0, offset.x).multiplyScalar(0.52);
      enemy.velocity.lerp(offset.multiplyScalar(enemy.speed).add(around), 1 - Math.pow(0.012, delta));
      root.position.addScaledVector(enemy.velocity, delta);
      root.position.y = Math.sin(enemy.age * 2.8 + enemy.parts.bob) * 0.05;
    } else if (enemy.kind === "boss") {
      const desired = offset.clone().multiplyScalar(enemy.speed);
      enemy.velocity.lerp(desired, 1 - Math.pow(0.004, delta));
      root.position.addScaledVector(enemy.velocity, delta);
      root.position.x = clamp(root.position.x, -11, 11);
      root.position.z = clamp(root.position.z, -13, 13);
      root.position.y = 0;
      enemy.summonClock -= delta;
      enemy.shootClock -= delta;
      if (enemy.summonClock <= 0) {
        enemy.summonClock = 4.6;
        for (let index = 0; index < 2; index += 1) {
          const angle = rand(0, TAU);
          const spawn = root.position.clone().add(new THREE.Vector3(Math.cos(angle) * 3.2, 0, Math.sin(angle) * 3.2));
          const summoned = createEnemy(index === 0 ? "slime" : "beetle", Math.random() < 0.32, spawn);
          summoned.stage = summoned.elite ? "elite" : "ordinary";
          summoned.dropXp = summoned.xp;
          summoned.xp = 0;
          if (summoned.elite) decorateEliteEnemy(summoned);
        }
        spawnRing(root.position.clone(), 0xffc264, 5.6, 0.36);
      }
      if (enemy.shootClock <= 0) {
        enemy.shootClock = 1.1 + Math.random() * 0.5;
        const shotCount = 2;
        for (let index = 0; index < shotCount; index += 1) {
          const angle = (index - (shotCount - 1) / 2) * 0.22 + Math.atan2(player.pos.x - root.position.x, player.pos.z - root.position.z);
          const dir = new THREE.Vector3(Math.sin(angle), 0, Math.cos(angle));
          const spawn = root.position.clone().addScaledVector(dir, 2.2);
          spawn.y = 1.4;
          const bullet = spawnBullet("enemy", spawn, dir, {
            speed: 11,
            damage: enemy.damage * 0.58,
            life: 3.4,
            radius: 0.22,
            color: 0xffa16a,
            scale: 1.18,
          });
          bullet.mesh.lookAt(spawn.clone().add(dir));
          spawnMuzzleFlash(spawn, dir, 0xffa16a, false);
        }
        audio.enemyShot();
      }
      const healthRatio = clamp01(enemy.hp / enemy.maxHp);
      updateBossMeter(healthRatio);
    }

    if (resolveSolidObstacleCollisions(root.position, enemy.radius)) {
      enemy.velocity.multiplyScalar(0.35);
    }
    root.position.x = clamp(root.position.x, -24, 24);
    root.position.z = clamp(root.position.z, -24, 24);

    const bob = Math.sin(enemy.age * 5.5 + enemy.parts.bob) * 0.04;
    enemy.parts.visual.position.y = bob;
    enemy.parts.visual.rotation.y += delta * 0.08;
    if (enemy.parts.eliteHalo) {
      enemy.parts.eliteHalo.rotation.z += delta * 2.4;
      enemy.parts.eliteHalo.scale.setScalar(1 + Math.sin(enemy.age * 6) * 0.06);
    }
    if (enemy.parts.crown) enemy.parts.crown.rotation.z = Math.sin(enemy.age * 2.3) * 0.04;
    updateEnemyStunEffect(enemy, delta);

    if (enemy.flashClock > 0) {
      enemy.flashClock -= delta;
      enemy.parts.visual.scale.setScalar(1 + enemy.flashClock * 0.06);
    } else {
      enemy.parts.visual.scale.setScalar(1);
    }
  }
}

function isWeaponPickup(pickup) {
  return pickup.kind === "weapon" || pickup.manualPickup === true || pickup.weapon === true;
}

function getPickupDistanceSq(pickup) {
  const dx = player.pos.x - pickup.root.position.x;
  const dz = player.pos.z - pickup.root.position.z;
  return dx * dx + dz * dz;
}

function collectPickup(pickup) {
  if (!pickup.active) return false;
  pickup.active = false;
  world.actors.remove(pickup.root);
  spawnBurst(pickup.root.position.clone(), pickup.color, 10, 2.8);
  audio.pickup();
  if (pickup.kind === "xp") {
    gainXp(pickup.value);
  } else if (pickup.kind === "health") {
    player.stats.hp = Math.min(player.stats.maxHp, player.stats.hp + pickup.value);
    showToast("生命恢复");
  } else if (pickup.kind === "shield") {
    player.stats.shield = Math.min(player.stats.maxShield, player.stats.shield + pickup.value);
    showToast("护盾恢复");
  } else if (isWeaponPickup(pickup)) {
    showToast(pickup.label ? `拾取 ${pickup.label}` : "武器已拾取", "green");
  } else if (pickup.kind === "gold") {
    showToast("得到奖励");
  }
  disposeGroup(pickup.root);
  return true;
}

function tryPickupNearbyWeapon() {
  if (runtime.phase !== "playing") return false;
  const maxDistanceSq = WEAPON_PICKUP_RADIUS * WEAPON_PICKUP_RADIUS;
  let nearest = null;
  let bestDistanceSq = maxDistanceSq;
  for (const pickup of pickups) {
    if (!pickup.active || !isWeaponPickup(pickup)) continue;
    const distanceSq = getPickupDistanceSq(pickup);
    if (distanceSq <= bestDistanceSq) {
      bestDistanceSq = distanceSq;
      nearest = pickup;
    }
  }
  if (!nearest) return false;
  return collectPickup(nearest);
}

function updatePickups(delta) {
  for (const pickup of pickups) {
    if (!pickup.active) continue;
    pickup.age += delta;
    pickup.root.position.y = Math.sin(pickup.age * 4 + pickup.phase) * 0.16 + 0.26;
    pickup.root.rotation.y += delta * 1.3;
    const dx = player.pos.x - pickup.root.position.x;
    const dz = player.pos.z - pickup.root.position.z;
    const distance = Math.hypot(dx, dz);
    if (!isWeaponPickup(pickup)) {
      const magnet = player.stats.magnet;
      if (distance > 0.001) {
        const pull = distance < magnet ? Math.max(5.4, (magnet - distance) * 6.2) : 7.2;
        pickup.velocity.x += dx / distance * pull * delta;
        pickup.velocity.z += dz / distance * pull * delta;
      }
    }
    pickup.root.position.x += pickup.velocity.x * delta;
    pickup.root.position.z += pickup.velocity.z * delta;
    pickup.velocity.multiplyScalar(0.92);
    if (resolveSolidObstacleCollisions(pickup.root.position, isWeaponPickup(pickup) ? 0.28 : 0.2)) {
      pickup.velocity.multiplyScalar(0.45);
    }
    const pickupDistance = Math.sqrt(getPickupDistanceSq(pickup));
    if (!isWeaponPickup(pickup) && pickupDistance < PICKUP_COLLECT_RADIUS) {
      collectPickup(pickup);
    }
  }
}

function updateBullets(delta) {
  for (const bullet of bulletPool) {
    if (!bullet.active) continue;
    bullet.life -= delta;
    if (bullet.delay > 0) {
      bullet.delay = Math.max(0, bullet.delay - delta);
      bullet.mesh.visible = bullet.delay <= 0;
      if (bullet.delay > 0) continue;
    }
    bullet.mesh.position.addScaledVector(bullet.velocity, delta);
    bullet.mesh.rotation.x += delta * 6.5;
    bullet.mesh.rotation.y += delta * 4.2;
    bullet.mesh.visible = true;
    bullet.trailClock -= delta;
    if (bullet.trailClock <= 0) {
      bullet.trailClock = bullet.owner === "player" ? 0.035 : 0.055;
      spawnBulletTrail(bullet);
    }

    const x = bullet.mesh.position.x;
    const z = bullet.mesh.position.z;
    if (Math.hypot(x, z) > BULLET_BOUNDS_RADIUS || bullet.life <= 0) {
      despawnBullet(bullet);
      continue;
    }

    if (bullet.owner === "player") {
      for (const enemy of enemies) {
        if (!enemy.active) continue;
        if (bullet.hitIds.has(enemy.id)) continue;
        const dx = bullet.mesh.position.x - enemy.root.position.x;
        const dz = bullet.mesh.position.z - enemy.root.position.z;
        const distance = dx * dx + dz * dz;
        const threshold = Math.pow(enemy.radius + bullet.radius, 2);
        if (distance <= threshold) {
          hitEnemy(enemy, bullet, bullet.mesh.position.clone());
          if (bullet.pierce <= 0 && bullet.chain <= 0) {
            despawnBullet(bullet);
            break;
          }
        }
      }
    } else {
      const dx = bullet.mesh.position.x - player.pos.x;
      const dz = bullet.mesh.position.z - player.pos.z;
      const distance = dx * dx + dz * dz;
      if (distance <= Math.pow(PLAYER_RADIUS + bullet.radius, 2)) {
        damagePlayer(bullet.damage);
        spawnPlayerHitEffect(player.pos);
        despawnBullet(bullet);
        continue;
      }
    }
  }
}

function hitEnemy(enemy, bullet, impactPoint) {
  if (!enemy.active) return;
  enemy.hp -= bullet.damage;
  enemy.flashClock = 0.12;
  bullet.hitIds.add(enemy.id);
  spawnHitEffect(enemy, impactPoint, bullet);
  if (bullet.pierce > 0) {
    bullet.pierce -= 1;
  } else if (bullet.chain > 0) {
    chainToNextEnemy(enemy, bullet);
    bullet.chain -= 1;
  }
  if (bullet.owner === "player") {
    const charm = enemy.kind === "boss" ? 26 : 4;
    if (enemy.hp <= 0) {
      defeatEnemy(enemy);
      if (enemy.stage === "ordinary") {
        recordOrdinaryEnemyDefeat();
      } else if (enemy.stage === "elite") {
        recordEliteEnemyDefeat();
      } else if (enemy.kind === "boss") {
        addKill(enemy);
      } else {
        gainXp(enemy.xp + charm);
        addKill(enemy);
      }
    }
  }
  if (enemy.hp > 0 && bullet.owner === "player") {
    if (bullet.chain <= 0 && bullet.pierce <= 0) {
      audio.hit();
    }
  }
}

function chainToNextEnemy(sourceEnemy, bullet) {
  let nextTarget = null;
  let best = Infinity;
  for (const enemy of enemies) {
    if (!enemy.active || enemy === sourceEnemy) continue;
    const distance = enemy.root.position.distanceToSquared(sourceEnemy.root.position);
    if (distance < 14 && distance < best) {
      best = distance;
      nextTarget = enemy;
    }
  }
  if (nextTarget) {
    const color = 0xc6f7ff;
    spawnBeam(sourceEnemy.root.position.clone().setY(1.1), nextTarget.root.position.clone().setY(1.15), color);
    nextTarget.hp -= bullet.damage * 0.7;
    nextTarget.flashClock = 0.08;
    if (nextTarget.hp <= 0) {
      defeatEnemy(nextTarget);
      if (nextTarget.stage === "ordinary") {
        recordOrdinaryEnemyDefeat();
      } else if (nextTarget.stage === "elite") {
        recordEliteEnemyDefeat();
      } else if (nextTarget.kind === "boss") {
        addKill(nextTarget);
      } else {
        gainXp(nextTarget.xp);
        addKill(nextTarget);
      }
    }
  }
}

function defeatEnemy(enemy) {
  if (!enemy.active) return;
  enemy.active = false;
  world.actors.remove(enemy.root);
  removeEnemyHealthBar(enemy);
  removeEnemyStunEffect(enemy);
  spawnEnemyDeathEffect(enemy);
  if (enemy.kind === "boss") {
    showToast("守卫倒下");
    runtime.boss = null;
    updateBossMeter(0);
    const best = setBestRecord(runtime.elapsed);
    dom.bestRecord.textContent = formatTime(best);
    dropBossReward(enemy);
    disposeGroup(enemy.root);
    return;
  }
  if (enemy.stage === "ordinary") {
    dropEnemyLoot(enemy);
    disposeGroup(enemy.root);
    return;
  }
  if (enemy.stage === "elite") {
    dropEnemyLoot(enemy);
    dropEliteReward(enemy);
    disposeGroup(enemy.root);
    return;
  }
  if (Math.random() < 0.45) {
    createPickup("xp", enemy.root.position.clone().add(new THREE.Vector3(rand(-0.6, 0.6), 0.2, rand(-0.6, 0.6))), enemy.kind === "boss" ? 16 : 4);
  }
  if (Math.random() < 0.16) {
    createPickup("health", enemy.root.position.clone().add(new THREE.Vector3(rand(-0.5, 0.5), 0.2, rand(-0.5, 0.5))), enemy.kind === "boss" ? 28 : 16);
  } else if (Math.random() < 0.12) {
    createPickup("shield", enemy.root.position.clone().add(new THREE.Vector3(rand(-0.5, 0.5), 0.2, rand(-0.5, 0.5))), enemy.kind === "boss" ? 24 : 14);
  }
  disposeGroup(enemy.root);
}

function damagePlayer(amount) {
  if (runtime.phase !== "playing") return;
  const now = runtime.elapsed;
  if (now - player.lastDamageAt < 0.4) return;
  player.lastDamageAt = now;
  let remaining = amount;
  if (player.stats.shield > 0) {
    const absorbed = Math.min(player.stats.shield, remaining);
    player.stats.shield -= absorbed;
    remaining -= absorbed;
  }
  if (remaining > 0) {
    player.stats.hp -= remaining;
  }
  audio.hurt();
  dom.hud.classList.add("hit-flash");
  window.setTimeout(() => dom.hud.classList.remove("hit-flash"), 120);
  updateHUD();
  if (player.stats.hp <= 0) {
    endRun();
  }
}

function updateParticles(delta) {
  for (let index = particles.length - 1; index >= 0; index -= 1) {
    const particle = particles[index];
    particle.life -= delta;
    particle.mesh.position.addScaledVector(particle.velocity, delta);
    particle.velocity.y -= delta * (particle.gravity ?? 6);
    particle.mesh.material.opacity = Math.max(0, particle.life / particle.maxLife);
    if (particle.life <= 0) {
      world.effects.remove(particle.mesh);
      disposeGroup(particle.mesh);
      particles.splice(index, 1);
    }
  }
  for (let index = rings.length - 1; index >= 0; index -= 1) {
    const ring = rings[index];
    ring.life -= delta;
    const progress = 1 - ring.life / ring.maxLife;
    ring.mesh.scale.setScalar(0.8 + progress * ring.maxScale);
    ring.mesh.material.opacity = Math.max(0, ring.life / ring.maxLife) * 0.72;
    if (ring.life <= 0) {
      world.effects.remove(ring.mesh);
      disposeGeometry(ring.mesh.geometry);
      disposeMaterial(ring.mesh.material);
      rings.splice(index, 1);
    }
  }
  for (let index = beams.length - 1; index >= 0; index -= 1) {
    const beam = beams[index];
    beam.life -= delta;
    beam.line.material.opacity = Math.max(0, beam.life / beam.maxLife);
    if (beam.life <= 0) {
      world.effects.remove(beam.line);
      disposeGeometry(beam.line.geometry);
      disposeMaterial(beam.line.material);
      beams.splice(index, 1);
    }
  }
}

function updateAmbient(delta) {
  for (const item of world.swayers) {
    item.object.rotation.y += Math.sin(runtime.elapsed * 0.75 + item.phase) * item.amount * delta;
    if (item.object.position.y !== undefined && item.object.userData?.floating) {
      item.object.position.y += Math.sin(runtime.elapsed * 1.6 + item.phase) * item.amount * 0.12;
    }
  }
  for (const ambient of world.ambient) {
    ambient.object.rotation.y += delta * 0.06;
    ambient.object.rotation.x = Math.sin(runtime.elapsed * 0.22 + ambient.phase) * 0.02;
  }
  if (world.waterTexture) {
    world.waterTexture.offset.x = runtime.elapsed * 0.008;
    world.waterTexture.offset.y = runtime.elapsed * 0.006;
  }
}

function updateFloatingEffects(delta) {
  if (world.aimMarker && runtime.phase === "playing") {
    raycaster.setFromCamera(pointer, camera);
    if (raycaster.ray.intersectPlane(groundPlane, aimPoint)) {
      world.aimMarker.visible = true;
      world.aimMarker.position.copy(aimPoint);
      world.aimMarker.position.y = 0.12;
      world.aimMarker.rotation.y += delta * 1.2;
      world.aimMarker.scale.setScalar(1 + Math.sin(runtime.elapsed * 8) * 0.05);
    } else {
      world.aimMarker.visible = false;
    }
  }
}

function updateGame(delta) {
  if (runtime.phase !== "playing") return;
  runtime.elapsed += delta;
  updateSkillCooldowns(delta);
  updateOrdinaryEnemySpawner(delta);
  updateAim(delta);
  updatePlayer(delta);
  updateEnemies(delta);
  firePlayer(delta);
  updateBullets(delta);
  updatePickups(delta);
  updateParticles(delta);
  updateAmbient(delta);
  updateCamera(delta);
  updateEnemyHealthBars();
  updateEnemyStunEffectsFacing();
  updateFloatingEffects(delta);
  updateNextLevelPortal(delta);
  checkLevelClear();
  updateHUD();
  if (!runtime.boss) updateBossMeter(0);
  runtime.saveClock += delta;
  if (runtime.saveClock >= 2) {
    runtime.saveClock = 0;
    saveRun();
  }
}

function onResize() {
  const width = window.innerWidth;
  const height = window.innerHeight;
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, MAX_DPR));
  renderer.setSize(width, height, false);
}

function updatePointerFromEvent(event) {
  const rect = dom.canvas.getBoundingClientRect();
  const clientX = event.clientX ?? (event.touches && event.touches[0]?.clientX) ?? rect.width * 0.5;
  const clientY = event.clientY ?? (event.touches && event.touches[0]?.clientY) ?? rect.height * 0.5;
  pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -(((clientY - rect.top) / rect.height) * 2 - 1);
}

function unlockAudio(showFeedback = false) {
  if (!audio.enabled) return;
  const needsUnlock = !audio.unlocked || audio.context?.state === "suspended";
  if (audio.ensure({ notify: showFeedback && needsUnlock }) && needsUnlock) {
    window.setTimeout(() => audio.ui(), 0);
  }
}

function updateVolumeButtons() {
  const percent = audio.volumePercent();
  document.body.classList.toggle("muted", percent === 0);
  dom.volumeLabels.forEach((label) => {
    label.textContent = `${percent}%`;
  });
  [dom.menuSound, dom.hudSound].forEach((button) => {
    if (!button) return;
    button.title = `音量 ${percent}%`;
    button.setAttribute("aria-label", `音量 ${percent}%`);
  });
}

function cycleAudioVolume() {
  audio.cycleVolume();
}

async function toggleFullscreen() {
  if (!document.fullscreenElement) {
    await document.documentElement.requestFullscreen?.();
  } else {
    await document.exitFullscreen?.();
  }
}

function isCoverPanelOpen() {
  return Array.from(dom.coverPanels).some((panel) => !panel.classList.contains("hidden"));
}

function closeCoverPanels(options = {}) {
  const { playSound = true } = options;
  const hadOpenPanel = isCoverPanelOpen();
  dom.coverPanels.forEach((panel) => panel.classList.add("hidden"));
  if (playSound && hadOpenPanel) audio.ui();
}

function openCoverPanel(panelName) {
  if (runtime.phase !== "menu") return;
  let matched = false;
  dom.coverPanels.forEach((panel) => {
    const isTarget = panel.dataset.coverPanel === panelName;
    panel.classList.toggle("hidden", !isTarget);
    if (isTarget) matched = true;
  });
  if (matched) audio.ui();
}

function handleCoverAction(event) {
  const action = event.currentTarget?.dataset?.coverAction;
  if (["quests", "collection", "shop"].includes(action)) {
    openCoverPanel(action);
    return;
  }
  const labels = {
    heroes: "英雄",
    upgrades: "升级",
    settings: "设置",
    quests: "过关记录",
    collection: "怪物图志",
    shop: "商店",
    gold: "金币",
    gems: "宝石",
    hearts: "体力",
  };
  audio.ui();
  showToast(`${labels[action] || "入口"} 已选中`, "green");
}

function bindEvents() {
  window.addEventListener("resize", onResize);
  window.addEventListener("keydown", (event) => {
    unlockAudio(false);
    input.keys.add(event.code);
    if (event.code === "Space") {
      event.preventDefault();
      if (runtime.phase === "playing") {
        input.firing = true;
        audio.ensure();
      }
    }
    if (event.code === "KeyE" && runtime.phase === "playing") {
      event.preventDefault();
      tryPickupNearbyWeapon();
    }
    if (event.code === "KeyQ" && runtime.phase === "playing") {
      event.preventDefault();
      castTigerCrouchCannon();
    }
    if (event.code === "KeyR" && runtime.phase === "playing") {
      event.preventDefault();
      castArrowRain();
    }
    if (event.code === "Escape") {
      if (runtime.phase === "menu" && isCoverPanelOpen()) {
        event.preventDefault();
        closeCoverPanels();
        return;
      }
      if (runtime.phase === "playing") pauseRun();
      else if (runtime.phase === "paused") resumeRun();
    }
  });
  window.addEventListener("keyup", (event) => {
    input.keys.delete(event.code);
    if (event.code === "Space") input.firing = false;
  });
  window.addEventListener("pointermove", (event) => {
    input.pointerMoved = true;
    updatePointerFromEvent(event);
  });
  window.addEventListener("pointerdown", (event) => {
    unlockAudio(false);
    updatePointerFromEvent(event);
    if (runtime.phase === "playing") {
      input.firing = true;
      audio.ensure();
    }
  });
  window.addEventListener("pointerup", () => {
    input.firing = false;
  });
  window.addEventListener("touchstart", (event) => {
    unlockAudio(false);
    input.pointerMoved = true;
    updatePointerFromEvent(event);
    if (runtime.phase === "playing") {
      input.firing = true;
      audio.ensure();
    }
  }, { passive: true });
  window.addEventListener("touchmove", (event) => {
    input.pointerMoved = true;
    updatePointerFromEvent(event);
  }, { passive: true });
  window.addEventListener("touchend", () => {
    input.firing = false;
  }, { passive: true });
  window.addEventListener("blur", () => {
    input.firing = false;
    input.keys.clear();
  });
  window.addEventListener("beforeunload", saveRun);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") saveRun();
  });

  dom.start.addEventListener("click", startRun);
  dom.continue?.addEventListener("click", continueRun);
  dom.coverActions.forEach((button) => button.addEventListener("click", handleCoverAction));
  dom.coverPanelClose.forEach((button) => button.addEventListener("click", closeCoverPanels));
  dom.retry.addEventListener("click", startRun);
  dom.restart.addEventListener("click", startRun);
  dom.home?.addEventListener("click", returnHome);
  dom.gameoverHome?.addEventListener("click", returnHome);
  dom.hudHome?.addEventListener("click", returnHome);
  dom.pauseButton.addEventListener("click", () => {
    if (runtime.phase === "playing") pauseRun();
    else if (runtime.phase === "paused") resumeRun();
  });
  dom.resume.addEventListener("click", resumeRun);
  dom.menuSound.addEventListener("click", cycleAudioVolume);
  dom.hudSound.addEventListener("click", cycleAudioVolume);
  dom.menuFullscreen.addEventListener("click", toggleFullscreen);
  dom.hudFullscreen.addEventListener("click", toggleFullscreen);
}

function render() {
  renderer.render(scene, camera);
}

async function bootstrap() {
  localizeUiText();
  await loadAssets();
  world.materialCanvases = assets.materials;
  buildWorld();
  updateBestRecord();
  bindEvents();
  updateVolumeButtons();
  onResize();
  resetGame();
  setPhase("menu");
  updateContinueButton();
  let last = performance.now();
  const tick = (now) => {
    const delta = Math.min(0.033, (now - last) / 1000);
    last = now;
    if (runtime.phase === "menu") {
      runtime.menuClock += delta;
      if (player.root) {
        player.root.position.y = Math.sin(runtime.menuClock * 2) * 0.04;
        player.root.rotation.y += delta * 0.4;
      }
      updateAmbient(delta);
      updateCamera(delta);
      if (world.aimMarker) world.aimMarker.visible = false;
    } else if (runtime.phase === "playing") {
      updateGame(delta);
    } else if (runtime.phase === "paused") {
      updateAmbient(delta * 0.25);
      updateCamera(delta * 0.25);
    } else if (runtime.phase === "upgrade") {
      updateAmbient(delta * 0.18);
      updateCamera(delta * 0.18);
      if (player.root) player.root.rotation.y += delta * 0.1;
    } else if (runtime.phase === "gameover") {
      updateAmbient(delta * 0.14);
      updateCamera(delta * 0.08);
    }
    render();
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

bootstrap();
