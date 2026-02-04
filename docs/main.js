const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");

const input = {
  keys: new Set(),
  mouseX: 0,
  mouseY: 0,
  mouseDown: false,
};

const palette = {
  bg: "#050508",
  neonBlue: "#6ef2ff",
  neonPink: "#ff5edf",
  neonGreen: "#7ef18b",
  neonAmber: "#f4c14b",
  neonRed: "#ff6b6b",
  ink: "#0b0b0f",
};

const WEAPONS = [
  { id: "pistol", name: "Pulse Pistol", fireRate: 3, bulletSpeed: 520, spread: 0.02, pellets: 1, damage: 12, color: palette.neonBlue, pierce: 0, burst: 1 },
  { id: "smg", name: "Arc SMG", fireRate: 9, bulletSpeed: 560, spread: 0.08, pellets: 1, damage: 7, color: palette.neonGreen, pierce: 0, burst: 1 },
  { id: "shotgun", name: "Shard Shotgun", fireRate: 1.4, bulletSpeed: 520, spread: 0.25, pellets: 7, damage: 6, color: palette.neonAmber, pierce: 0, burst: 1 },
  { id: "laser", name: "Rail Laser", fireRate: 4, bulletSpeed: 900, spread: 0.0, pellets: 1, damage: 14, color: palette.neonPink, pierce: 1, burst: 1 },
  { id: "burst", name: "Tri-Burst", fireRate: 2.2, bulletSpeed: 560, spread: 0.04, pellets: 1, damage: 9, color: "#9c7bff", pierce: 0, burst: 3 },
  { id: "plasma", name: "Plasma Coil", fireRate: 5, bulletSpeed: 640, spread: 0.05, pellets: 1, damage: 11, color: "#66ffcc", pierce: 0, burst: 1 },
];

const ENEMY_TYPES = [
  { id: "grunt", radius: 12, baseSpeed: 70, baseHealth: 26, score: 12, color: "#e05252", touchDamage: 8, behavior: "chase" },
  { id: "runner", radius: 9, baseSpeed: 125, baseHealth: 18, score: 16, color: "#f2b134", touchDamage: 6, behavior: "chase" },
  { id: "tank", radius: 18, baseSpeed: 48, baseHealth: 85, score: 26, color: "#b040c0", touchDamage: 10, behavior: "chase" },
  { id: "drifter", radius: 12, baseSpeed: 80, baseHealth: 34, score: 18, color: "#57c1ff", touchDamage: 7, behavior: "zigzag" },
  { id: "splitter", radius: 16, baseSpeed: 65, baseHealth: 40, score: 22, color: "#ff6bd6", touchDamage: 8, behavior: "split" },
  { id: "swarm", radius: 7, baseSpeed: 140, baseHealth: 10, score: 10, color: "#7ef18b", touchDamage: 4, behavior: "chase" },
  { id: "brute", radius: 26, baseSpeed: 42, baseHealth: 160, score: 60, color: "#ff8f4f", touchDamage: 14, behavior: "boss" },
];

const PERKS = [
  { id: "speed", name: "Adrenal Surge", desc: "+18% move speed", apply: (p) => { p.speedBonus += 0.18; } },
  { id: "fireRate", name: "Overclock", desc: "+20% fire rate", apply: (p) => { p.fireRateBonus += 0.2; } },
  { id: "vitality", name: "Nanofiber", desc: "+20 max health", apply: (p) => { p.maxHealth += 20; p.health += 20; } },
  { id: "magnet", name: "Magnet Lattice", desc: "+40 pickup radius", apply: (p) => { p.pickupRadius += 40; } },
  { id: "shield", name: "Phase Shield", desc: "+20 shield capacity", apply: (p) => { p.shieldMax += 20; p.shield += 20; } },
];

let viewWidth = 0;
let viewHeight = 0;
let dpr = 1;
let lastTime = performance.now();
let time = 0;

let player;
let bullets = [];
let enemies = [];
let drops = [];
let particles = [];
let queuedShots = [];
let wave = 1;
let spawnRemaining = 0;
let spawnCooldown = 0;
let score = 0;
let kills = 0;
let highScore = Number(localStorage.getItem("crimsonland_high_score") || 0);
let gameOver = false;
let message = "";
let messageTimer = 0;
let screenShake = 0;
let selectingPerk = false;
let perkChoices = [];
let paused = false;

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function randRange(min, max) {
  return min + Math.random() * (max - min);
}

function resize() {
  dpr = Math.max(1, Math.min(2, window.devicePixelRatio || 1));
  viewWidth = window.innerWidth;
  viewHeight = window.innerHeight;
  canvas.width = Math.floor(viewWidth * dpr);
  canvas.height = Math.floor(viewHeight * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function announce(text) {
  message = text;
  messageTimer = 2.2;
}

function resetGame() {
  player = {
    x: viewWidth * 0.5,
    y: viewHeight * 0.5,
    radius: 14,
    speed: 220,
    speedBonus: 0,
    health: 120,
    maxHealth: 120,
    shield: 0,
    shieldMax: 0,
    weapon: WEAPONS[0],
    nextShotAt: 0,
    invuln: 0,
    fireRateBonus: 0,
    pickupRadius: 0,
    overclockTimer: 0,
  };
  bullets = [];
  enemies = [];
  drops = [];
  particles = [];
  queuedShots = [];
  wave = 1;
  spawnRemaining = 0;
  spawnCooldown = 0;
  score = 0;
  kills = 0;
  gameOver = false;
  selectingPerk = false;
  perkChoices = [];
  paused = false;
  announce("Wave 1");
  startWave();
}

function startWave() {
  spawnRemaining = 7 + wave * 4;
  spawnCooldown = 0.8;
  if (wave > 1) {
    spawnWeaponDrop();
    if (wave % 3 === 0) {
      openPerkSelection();
    }
  }
  if (wave % 5 === 0) {
    spawnBoss();
  }
}

function openPerkSelection() {
  selectingPerk = true;
  perkChoices = [];
  while (perkChoices.length < 3) {
    const perk = PERKS[Math.floor(Math.random() * PERKS.length)];
    if (!perkChoices.find((item) => item.id === perk.id)) {
      perkChoices.push(perk);
    }
  }
}

function applyPerk(index) {
  const choice = perkChoices[index];
  if (!choice) return;
  choice.apply(player);
  announce(`Perk: ${choice.name}`);
  selectingPerk = false;
}

function spawnWeaponDrop() {
  const weapon = WEAPONS[Math.floor(Math.random() * WEAPONS.length)];
  if (weapon.id === player.weapon.id) {
    return;
  }
  drops.push({
    x: viewWidth * (0.2 + Math.random() * 0.6),
    y: viewHeight * (0.2 + Math.random() * 0.6),
    radius: 11,
    type: "weapon",
    weapon,
    bob: 0,
  });
}

function spawnHealthDrop(x, y) {
  drops.push({
    x,
    y,
    radius: 9,
    type: "health",
    amount: 22,
    bob: 0,
  });
}

function spawnPowerDrop(x, y) {
  const types = ["overclock", "shield", "bomb"];
  const type = types[Math.floor(Math.random() * types.length)];
  drops.push({
    x,
    y,
    radius: 9,
    type,
    bob: 0,
  });
}

function pickEnemyType() {
  const weights = wave < 3
    ? [
        { id: "grunt", weight: 0.75 },
        { id: "runner", weight: 0.25 },
      ]
    : wave < 6
    ? [
        { id: "grunt", weight: 0.45 },
        { id: "runner", weight: 0.25 },
        { id: "tank", weight: 0.12 },
        { id: "drifter", weight: 0.18 },
      ]
    : [
        { id: "grunt", weight: 0.35 },
        { id: "runner", weight: 0.22 },
        { id: "tank", weight: 0.16 },
        { id: "drifter", weight: 0.14 },
        { id: "splitter", weight: 0.13 },
      ];

  const total = weights.reduce((sum, item) => sum + item.weight, 0);
  let roll = Math.random() * total;
  for (const item of weights) {
    roll -= item.weight;
    if (roll <= 0) {
      return ENEMY_TYPES.find((type) => type.id === item.id);
    }
  }
  return ENEMY_TYPES[0];
}

function spawnEnemy() {
  const edge = Math.floor(Math.random() * 4);
  const padding = 40;
  let x = 0;
  let y = 0;
  if (edge === 0) {
    x = -padding;
    y = Math.random() * viewHeight;
  } else if (edge === 1) {
    x = viewWidth + padding;
    y = Math.random() * viewHeight;
  } else if (edge === 2) {
    x = Math.random() * viewWidth;
    y = -padding;
  } else {
    x = Math.random() * viewWidth;
    y = viewHeight + padding;
  }

  const type = pickEnemyType();
  const health = type.baseHealth + wave * (type.id === "tank" ? 7 : 2.4);
  const speed = type.baseSpeed + wave * (type.id === "runner" ? 2.6 : 1.4);

  enemies.push({
    type: type.id,
    behavior: type.behavior,
    x,
    y,
    radius: type.radius,
    speed,
    health,
    maxHealth: health,
    color: type.color,
    score: type.score,
    touchDamage: type.touchDamage,
    touchCooldown: 0,
    wobble: Math.random() * Math.PI * 2,
  });
}

function spawnBoss() {
  const type = ENEMY_TYPES.find((enemy) => enemy.id === "brute");
  const x = Math.random() * viewWidth;
  const y = -40;
  enemies.push({
    type: type.id,
    behavior: type.behavior,
    x,
    y,
    radius: type.radius,
    speed: type.baseSpeed + wave * 0.9,
    health: type.baseHealth + wave * 12,
    maxHealth: type.baseHealth + wave * 12,
    color: type.color,
    score: type.score,
    touchDamage: type.touchDamage,
    touchCooldown: 0,
    wobble: Math.random() * Math.PI * 2,
  });
}

function scheduleShot(baseAngle, weapon, count) {
  for (let i = 0; i < count; i += 1) {
    queuedShots.push({
      fireAt: time + i * 0.08,
      angle: baseAngle,
      weapon,
    });
  }
}

function shoot(now) {
  const weapon = player.weapon;
  const fireRate = weapon.fireRate * (1 + player.fireRateBonus) * (player.overclockTimer > 0 ? 1.4 : 1);
  const interval = 1 / fireRate;
  if (now < player.nextShotAt) return;
  player.nextShotAt = now + interval;

  const dx = input.mouseX - player.x;
  const dy = input.mouseY - player.y;
  const baseAngle = Math.atan2(dy, dx);
  scheduleShot(baseAngle, weapon, weapon.burst || 1);
  screenShake = Math.min(12, screenShake + 2);
}

function fireQueuedShots() {
  if (queuedShots.length === 0) return;
  const remaining = [];
  for (const shot of queuedShots) {
    if (shot.fireAt > time) {
      remaining.push(shot);
      continue;
    }
    const weapon = shot.weapon;
    for (let i = 0; i < weapon.pellets; i += 1) {
      const spread = weapon.spread * (Math.random() * 2 - 1);
      const angle = shot.angle + spread;
      const speed = weapon.bulletSpeed;
      bullets.push({
        x: player.x + Math.cos(angle) * (player.radius + 6),
        y: player.y + Math.sin(angle) * (player.radius + 6),
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        radius: 3,
        life: 1.1,
        damage: weapon.damage,
        color: weapon.color,
        pierce: weapon.pierce,
        trail: [],
      });
    }
  }
  queuedShots = remaining;
}

function updatePlayer(dt, now) {
  let moveX = 0;
  let moveY = 0;
  if (input.keys.has("KeyW")) moveY -= 1;
  if (input.keys.has("KeyS")) moveY += 1;
  if (input.keys.has("KeyA")) moveX -= 1;
  if (input.keys.has("KeyD")) moveX += 1;
  const len = Math.hypot(moveX, moveY) || 1;
  moveX /= len;
  moveY /= len;

  const speed = player.speed * (1 + player.speedBonus);
  player.x += moveX * speed * dt;
  player.y += moveY * speed * dt;
  player.x = clamp(player.x, player.radius, viewWidth - player.radius);
  player.y = clamp(player.y, player.radius, viewHeight - player.radius);

  if (input.mouseDown) {
    shoot(now);
  }

  player.invuln = Math.max(0, player.invuln - dt);
  player.overclockTimer = Math.max(0, player.overclockTimer - dt);
  if (player.shield > 0) {
    player.shield = Math.min(player.shieldMax, player.shield + dt * 2);
  }
}

function updateBullets(dt) {
  for (const bullet of bullets) {
    bullet.x += bullet.vx * dt;
    bullet.y += bullet.vy * dt;
    bullet.life -= dt;
    bullet.trail.push({ x: bullet.x, y: bullet.y });
    if (bullet.trail.length > 8) bullet.trail.shift();
  }
  bullets = bullets.filter((bullet) => bullet.life > 0);
}

function updateEnemies(dt) {
  for (const enemy of enemies) {
    const dx = player.x - enemy.x;
    const dy = player.y - enemy.y;
    const dist = Math.hypot(dx, dy) || 1;
    const dirX = dx / dist;
    const dirY = dy / dist;
    if (enemy.behavior === "zigzag") {
      enemy.wobble += dt * 4;
      const offsetX = Math.cos(enemy.wobble) * 0.6;
      const offsetY = Math.sin(enemy.wobble) * 0.6;
      enemy.x += (dirX + offsetX) * enemy.speed * dt;
      enemy.y += (dirY + offsetY) * enemy.speed * dt;
    } else {
      enemy.x += dirX * enemy.speed * dt;
      enemy.y += dirY * enemy.speed * dt;
    }

    const hitDist = enemy.radius + player.radius;
    if (dist < hitDist) {
      if (enemy.touchCooldown <= 0 && player.invuln <= 0) {
        let damage = enemy.touchDamage + wave * 0.4;
        if (player.shield > 0) {
          const blocked = Math.min(player.shield, damage);
          player.shield -= blocked;
          damage -= blocked;
        }
        if (damage > 0) {
          player.health -= damage;
          player.invuln = 0.25;
        }
        enemy.touchCooldown = 0.5;
        screenShake = Math.min(18, screenShake + 6);
        if (player.health <= 0) {
          gameOver = true;
          announce("Game Over");
          highScore = Math.max(highScore, score);
          localStorage.setItem("crimsonland_high_score", String(highScore));
        }
      }
    }
    enemy.touchCooldown = Math.max(0, enemy.touchCooldown - dt);
  }
}

function spawnSwarm(x, y) {
  for (let i = 0; i < 2; i += 1) {
    const type = ENEMY_TYPES.find((enemy) => enemy.id === "swarm");
    enemies.push({
      type: type.id,
      behavior: type.behavior,
      x: x + randRange(-12, 12),
      y: y + randRange(-12, 12),
      radius: type.radius,
      speed: type.baseSpeed + wave * 1.2,
      health: type.baseHealth + wave * 1.2,
      maxHealth: type.baseHealth + wave * 1.2,
      color: type.color,
      score: type.score,
      touchDamage: type.touchDamage,
      touchCooldown: 0,
      wobble: Math.random() * Math.PI * 2,
    });
  }
}

function resolveBulletHits() {
  for (const bullet of bullets) {
    for (const enemy of enemies) {
      const dx = bullet.x - enemy.x;
      const dy = bullet.y - enemy.y;
      const dist = Math.hypot(dx, dy);
      if (dist < bullet.radius + enemy.radius) {
        enemy.health -= bullet.damage;
        if (bullet.pierce > 0) {
          bullet.pierce -= 1;
        } else {
          bullet.life = 0;
        }
        if (enemy.health <= 0) {
          score += enemy.score;
          kills += 1;
          spawnParticles(enemy.x, enemy.y, enemy.color, 14);
          if (enemy.type === "splitter") {
            spawnSwarm(enemy.x, enemy.y);
          }
          if (Math.random() < 0.1) {
            spawnHealthDrop(enemy.x, enemy.y);
          } else if (Math.random() < 0.07) {
            spawnPowerDrop(enemy.x, enemy.y);
          }
        }
        break;
      }
    }
  }
  enemies = enemies.filter((enemy) => enemy.health > 0);
  bullets = bullets.filter((bullet) => bullet.life > 0);
}

function updateDrops(dt) {
  for (const drop of drops) {
    drop.bob += dt * 4;
    const dx = player.x - drop.x;
    const dy = player.y - drop.y;
    const dist = Math.hypot(dx, dy);
    const pickupRange = player.radius + drop.radius + player.pickupRadius;
    if (dist < pickupRange) {
      if (drop.type === "weapon") {
        player.weapon = drop.weapon;
        announce(`Picked up ${drop.weapon.name}`);
      } else if (drop.type === "health") {
        player.health = Math.min(player.maxHealth, player.health + drop.amount);
        announce("Health restored");
      } else if (drop.type === "overclock") {
        player.overclockTimer = 8;
        announce("Overclock online");
      } else if (drop.type === "shield") {
        player.shield = Math.min(player.shieldMax + 30, player.shield + 30);
        player.shieldMax = Math.max(player.shieldMax, player.shield);
        announce("Shield boost");
      } else if (drop.type === "bomb") {
        screenShake = Math.min(20, screenShake + 12);
        for (const enemy of enemies) {
          enemy.health -= 40;
        }
        announce("Pulse bomb");
      }
      drop.collected = true;
    }
  }
  drops = drops.filter((drop) => !drop.collected);
}

function updateSpawning(dt) {
  if (spawnRemaining <= 0 || selectingPerk) return;
  spawnCooldown -= dt;
  if (spawnCooldown <= 0) {
    spawnEnemy();
    spawnRemaining -= 1;
    const baseRate = Math.max(0.18, 1.0 - wave * 0.05);
    spawnCooldown = baseRate;
  }
}

function checkWaveProgress() {
  if (spawnRemaining <= 0 && enemies.length === 0 && !gameOver) {
    wave += 1;
    announce(`Wave ${wave}`);
    startWave();
  }
}

function spawnParticles(x, y, color, count) {
  for (let i = 0; i < count; i += 1) {
    particles.push({
      x,
      y,
      vx: randRange(-120, 120),
      vy: randRange(-120, 120),
      life: randRange(0.5, 1.1),
      color,
    });
  }
}

function updateParticles(dt) {
  for (const particle of particles) {
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.life -= dt;
  }
  particles = particles.filter((particle) => particle.life > 0);
}

function drawBackground() {
  const gradient = ctx.createRadialGradient(
    viewWidth * 0.5,
    viewHeight * 0.2,
    60,
    viewWidth * 0.5,
    viewHeight * 0.5,
    Math.max(viewWidth, viewHeight)
  );
  gradient.addColorStop(0, "#131320");
  gradient.addColorStop(1, palette.bg);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, viewWidth, viewHeight);

  ctx.save();
  ctx.translate((Math.sin(time * 0.1) * 20), (Math.cos(time * 0.1) * 12));
  ctx.strokeStyle = "rgba(126, 240, 255, 0.08)";
  ctx.lineWidth = 1;
  const grid = 70;
  for (let x = -grid; x < viewWidth + grid; x += grid) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, viewHeight);
    ctx.stroke();
  }
  for (let y = -grid; y < viewHeight + grid; y += grid) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(viewWidth, y);
    ctx.stroke();
  }
  ctx.restore();
}

function drawPlayer() {
  ctx.save();
  ctx.translate(player.x, player.y);
  const angle = Math.atan2(input.mouseY - player.y, input.mouseX - player.x);
  ctx.rotate(angle);
  ctx.shadowColor = palette.neonBlue;
  ctx.shadowBlur = 16;
  ctx.fillStyle = player.invuln > 0 ? "#9bffff" : palette.neonBlue;
  ctx.beginPath();
  ctx.arc(0, 0, player.radius, 0, Math.PI * 2);
  ctx.fill();

  ctx.shadowBlur = 0;
  ctx.fillStyle = palette.ink;
  ctx.fillRect(4, -4, player.radius + 10, 8);
  ctx.restore();

  if (player.shield > 0) {
    ctx.strokeStyle = "rgba(120, 250, 255, 0.4)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(player.x, player.y, player.radius + 5 + Math.sin(time * 6) * 1.5, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawEnemies() {
  for (const enemy of enemies) {
    ctx.save();
    ctx.shadowColor = enemy.color;
    ctx.shadowBlur = 10;
    ctx.fillStyle = enemy.color;
    ctx.beginPath();
    ctx.arc(enemy.x, enemy.y, enemy.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    const barWidth = enemy.radius * 2;
    const ratio = enemy.health / enemy.maxHealth;
    ctx.fillStyle = "rgba(0,0,0,0.6)";
    ctx.fillRect(enemy.x - enemy.radius, enemy.y - enemy.radius - 8, barWidth, 4);
    ctx.fillStyle = palette.neonGreen;
    ctx.fillRect(enemy.x - enemy.radius, enemy.y - enemy.radius - 8, barWidth * ratio, 4);
  }
}

function drawBullets() {
  for (const bullet of bullets) {
    ctx.strokeStyle = bullet.color;
    ctx.beginPath();
    if (bullet.trail.length > 1) {
      ctx.moveTo(bullet.trail[0].x, bullet.trail[0].y);
      for (const point of bullet.trail) {
        ctx.lineTo(point.x, point.y);
      }
      ctx.stroke();
    }
    ctx.fillStyle = bullet.color;
    ctx.beginPath();
    ctx.arc(bullet.x, bullet.y, bullet.radius, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawDrops() {
  for (const drop of drops) {
    const bob = Math.sin(drop.bob) * 4;
    ctx.save();
    ctx.translate(drop.x, drop.y + bob);
    ctx.shadowBlur = 12;
    if (drop.type === "weapon") {
      ctx.shadowColor = palette.neonAmber;
      ctx.fillStyle = palette.neonAmber;
    } else if (drop.type === "health") {
      ctx.shadowColor = palette.neonGreen;
      ctx.fillStyle = palette.neonGreen;
    } else if (drop.type === "overclock") {
      ctx.shadowColor = palette.neonPink;
      ctx.fillStyle = palette.neonPink;
    } else if (drop.type === "shield") {
      ctx.shadowColor = palette.neonBlue;
      ctx.fillStyle = palette.neonBlue;
    } else {
      ctx.shadowColor = "#ff9f1c";
      ctx.fillStyle = "#ff9f1c";
    }
    ctx.beginPath();
    ctx.arc(0, 0, drop.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawParticles() {
  for (const particle of particles) {
    ctx.fillStyle = particle.color;
    ctx.globalAlpha = Math.max(0, particle.life);
    ctx.fillRect(particle.x, particle.y, 2, 2);
  }
  ctx.globalAlpha = 1;
}

function drawHud() {
  const padding = 16;
  ctx.fillStyle = "rgba(5,8,12,0.55)";
  ctx.fillRect(viewWidth - 240, padding, 220, 88);
  ctx.strokeStyle = "rgba(118,240,255,0.35)";
  ctx.strokeRect(viewWidth - 240, padding, 220, 88);
  ctx.fillStyle = "#f5f5f5";
  ctx.font = "14px Segoe UI, sans-serif";
  ctx.fillText(`Wave ${wave}`, viewWidth - 220, padding + 22);
  ctx.fillText(`Score ${score}`, viewWidth - 220, padding + 42);
  ctx.fillText(`High ${highScore}`, viewWidth - 220, padding + 62);
  ctx.fillText(player.weapon.name, viewWidth - 220, padding + 82);

  const barWidth = 220;
  const barHeight = 12;
  const ratio = Math.max(0, player.health / player.maxHealth);
  ctx.fillStyle = "rgba(0,0,0,0.6)";
  ctx.fillRect(padding, padding, barWidth, barHeight);
  ctx.fillStyle = ratio > 0.35 ? palette.neonBlue : palette.neonRed;
  ctx.fillRect(padding, padding, barWidth * ratio, barHeight);
  ctx.strokeStyle = "rgba(255,255,255,0.25)";
  ctx.strokeRect(padding, padding, barWidth, barHeight);

  if (player.shieldMax > 0) {
    const shieldRatio = clamp(player.shield / player.shieldMax, 0, 1);
    ctx.fillStyle = "rgba(0,0,0,0.6)";
    ctx.fillRect(padding, padding + 18, barWidth, 8);
    ctx.fillStyle = "rgba(120, 250, 255, 0.8)";
    ctx.fillRect(padding, padding + 18, barWidth * shieldRatio, 8);
    ctx.strokeStyle = "rgba(120, 250, 255, 0.4)";
    ctx.strokeRect(padding, padding + 18, barWidth, 8);
  }
}

function drawMessage(dt) {
  if (messageTimer <= 0) return;
  messageTimer -= dt;
  ctx.fillStyle = "rgba(0,0,0,0.55)";
  ctx.fillRect(viewWidth * 0.5 - 140, 18, 280, 34);
  ctx.fillStyle = "#f5f5f5";
  ctx.textAlign = "center";
  ctx.font = "15px Segoe UI, sans-serif";
  ctx.fillText(message, viewWidth * 0.5, 40);
  ctx.textAlign = "left";
}

function drawCrosshair() {
  ctx.save();
  ctx.strokeStyle = "rgba(255,255,255,0.6)";
  ctx.beginPath();
  ctx.arc(input.mouseX, input.mouseY, 6, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(input.mouseX - 10, input.mouseY);
  ctx.lineTo(input.mouseX - 4, input.mouseY);
  ctx.moveTo(input.mouseX + 4, input.mouseY);
  ctx.lineTo(input.mouseX + 10, input.mouseY);
  ctx.moveTo(input.mouseX, input.mouseY - 10);
  ctx.lineTo(input.mouseX, input.mouseY - 4);
  ctx.moveTo(input.mouseX, input.mouseY + 4);
  ctx.lineTo(input.mouseX, input.mouseY + 10);
  ctx.stroke();
  ctx.restore();
}

function drawPerkSelection() {
  if (!selectingPerk) return;
  ctx.fillStyle = "rgba(0,0,0,0.7)";
  ctx.fillRect(0, 0, viewWidth, viewHeight);
  ctx.fillStyle = palette.neonBlue;
  ctx.textAlign = "center";
  ctx.font = "22px Segoe UI, sans-serif";
  ctx.fillText("Choose a perk", viewWidth * 0.5, viewHeight * 0.3);
  ctx.font = "16px Segoe UI, sans-serif";
  perkChoices.forEach((perk, index) => {
    const y = viewHeight * 0.4 + index * 60;
    ctx.fillStyle = "rgba(5,8,12,0.8)";
    ctx.fillRect(viewWidth * 0.5 - 180, y - 24, 360, 44);
    ctx.strokeStyle = "rgba(120, 250, 255, 0.3)";
    ctx.strokeRect(viewWidth * 0.5 - 180, y - 24, 360, 44);
    ctx.fillStyle = "#f5f5f5";
    ctx.fillText(`${index + 1}. ${perk.name} - ${perk.desc}`, viewWidth * 0.5, y);
  });
  ctx.textAlign = "left";
}

function drawGameOver() {
  if (!gameOver) return;
  ctx.fillStyle = "rgba(0,0,0,0.6)";
  ctx.fillRect(0, 0, viewWidth, viewHeight);
  ctx.fillStyle = "#f5f5f5";
  ctx.textAlign = "center";
  ctx.font = "32px Segoe UI, sans-serif";
  ctx.fillText("Game Over", viewWidth * 0.5, viewHeight * 0.5 - 20);
  ctx.font = "16px Segoe UI, sans-serif";
  ctx.fillText("Press R to restart", viewWidth * 0.5, viewHeight * 0.5 + 12);
  ctx.textAlign = "left";
}

function loop(now) {
  const dt = Math.min(0.03, (now - lastTime) / 1000);
  lastTime = now;
  time += dt;

  if (!gameOver && !selectingPerk && !paused) {
    updatePlayer(dt, now / 1000);
    updateSpawning(dt);
    updateEnemies(dt);
    updateBullets(dt);
    fireQueuedShots();
    resolveBulletHits();
    updateDrops(dt);
    updateParticles(dt);
    checkWaveProgress();
  } else if (!paused) {
    updateParticles(dt * 0.6);
  }

  if (screenShake > 0) {
    screenShake -= dt * 20;
  }

  const shakeX = screenShake > 0 ? randRange(-screenShake, screenShake) : 0;
  const shakeY = screenShake > 0 ? randRange(-screenShake, screenShake) : 0;

  ctx.save();
  ctx.translate(shakeX, shakeY);
  drawBackground();
  drawDrops();
  drawBullets();
  drawEnemies();
  drawParticles();
  drawPlayer();
  drawHud();
  drawMessage(dt);
  drawCrosshair();
  ctx.restore();
  drawPerkSelection();
  drawGameOver();

  if (paused && !gameOver) {
    ctx.fillStyle = "rgba(0,0,0,0.6)";
    ctx.fillRect(0, 0, viewWidth, viewHeight);
    ctx.fillStyle = "#f5f5f5";
    ctx.textAlign = "center";
    ctx.font = "24px Segoe UI, sans-serif";
    ctx.fillText("Paused", viewWidth * 0.5, viewHeight * 0.5);
    ctx.textAlign = "left";
  }

  requestAnimationFrame(loop);
}

window.addEventListener("keydown", (event) => {
  input.keys.add(event.code);
  if (event.code === "KeyR" && gameOver) {
    resetGame();
  }
  if (event.code === "KeyP") {
    paused = !paused;
  }
  if (selectingPerk) {
    if (event.code === "Digit1") applyPerk(0);
    if (event.code === "Digit2") applyPerk(1);
    if (event.code === "Digit3") applyPerk(2);
  }
});

window.addEventListener("keyup", (event) => {
  input.keys.delete(event.code);
});

window.addEventListener("mousemove", (event) => {
  const rect = canvas.getBoundingClientRect();
  input.mouseX = event.clientX - rect.left;
  input.mouseY = event.clientY - rect.top;
});

window.addEventListener("mousedown", () => {
  input.mouseDown = true;
});

window.addEventListener("mouseup", () => {
  input.mouseDown = false;
});

window.addEventListener("blur", () => {
  paused = true;
});

document.addEventListener("visibilitychange", () => {
  if (document.hidden) paused = true;
});

window.addEventListener("resize", () => {
  resize();
  if (player) {
    player.x = clamp(player.x, player.radius, viewWidth - player.radius);
    player.y = clamp(player.y, player.radius, viewHeight - player.radius);
  }
});

resize();
resetGame();
requestAnimationFrame(loop);
