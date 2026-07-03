/* ==========================================================================
   NEON FLAP GAME SYSTEM
   Core engine coordinating physics, entities, rendering, and UI states.
   ========================================================================== */

// --- Global Constants & Configurations ---
const CANVAS_WIDTH = 480;
const CANVAS_HEIGHT = 640;
const GRAVITY_DEFAULT = 0.35;
const JUMP_FORCE = -7.2;
const SCROLL_SPEED_DEFAULT = 3.0;
const BOOST_SPEED = 7.0;
const SPAWN_INTERVAL = 110; // Frames between pipe spawns
const DUST_COUNT = 40;
const POWERUP_SPAWN_CHANCE = 0.25; // 25% chance of powerup spawning in a gap

// --- Game State Variables ---
let canvas, ctx;
let gameState = 'MENU'; // MENU, PLAYING, GAMEOVER
let score = 0;
let highScores = [];
let frames = 0;
let scrollSpeed = SCROLL_SPEED_DEFAULT;
let screenShake = { x: 0, y: 0, duration: 0, intensity: 0 };
let currentSkin = 'neon-pink';

// Skins Color Definitions
const SKINS = {
  'neon-pink': { primary: '#ff007f', secondary: '#ff85a2', glow: 'rgba(255, 0, 127, 0.5)' },
  'neon-cyan': { primary: '#00f0ff', secondary: '#85f7ff', glow: 'rgba(0, 240, 255, 0.5)' },
  'neon-lime': { primary: '#39ff14', secondary: '#b0ff85', glow: 'rgba(57, 255, 20, 0.5)' },
  'neon-gold': { primary: '#ffbd00', secondary: '#ffe585', glow: 'rgba(255, 189, 0, 0.5)' }
};

// Powerups Definition
const POWERUPS = {
  SHIELD: { type: 'shield', color: '#00f0ff', label: 'SHIELD' },
  BOOST: { type: 'boost', color: '#ff007f', label: 'HYPER' }
};

// --- Entity Objects ---

// The Player (Bird)
const bird = {
  x: 100,
  y: 300,
  radius: 16,
  velocity: 0,
  gravity: GRAVITY_DEFAULT,
  jumpPower: JUMP_FORCE,
  rotation: 0,
  wingAngle: 0,
  
  // Power-up States
  shieldActive: false,
  shieldTime: 0,
  shieldMaxTime: 300, // 5 seconds at 60fps
  
  boostActive: false,
  boostTime: 0,
  boostMaxTime: 180, // 3 seconds at 60fps

  reset() {
    this.y = 300;
    this.velocity = 0;
    this.gravity = GRAVITY_DEFAULT;
    this.rotation = 0;
    this.wingAngle = 0;
    this.shieldActive = false;
    this.shieldTime = 0;
    this.boostActive = false;
    this.boostTime = 0;
  },

  jump() {
    if (this.boostActive) return; // Automatic thrust during boost
    this.velocity = this.jumpPower;
    audio.playJump();
    
    // Spawn thrust particle puff
    const skinColor = SKINS[currentSkin].primary;
    for (let i = 0; i < 5; i++) {
      particles.spawnJetTrail(this.x - 12, this.y, skinColor);
    }
  },

  update() {
    // Apply Physics
    if (this.boostActive) {
      // Float smoothly and cruise during hyper boost
      this.velocity = Math.sin(frames * 0.2) * 1.5;
      this.y += this.velocity;
      
      // Hyper engine particles
      particles.spawnJetTrail(this.x - 15, this.y, '#ff007f');
      particles.spawnJetTrail(this.x - 15, this.y, '#00f0ff');
      
      this.boostTime--;
      updateProgressBar('boost', this.boostTime, this.boostMaxTime);
      if (this.boostTime <= 0) {
        this.boostActive = false;
        document.getElementById('boost-timer').classList.add('hidden');
        scrollSpeed = SCROLL_SPEED_DEFAULT;
      }
    } else {
      // Normal physics
      this.velocity += this.gravity;
      this.y += this.velocity;
      
      // Ceiling/Floor boundaries
      if (this.y - this.radius < 0) {
        this.y = this.radius;
        this.velocity = 0;
      }
      
      // Jet exhaust smoke trailing
      if (frames % 2 === 0) {
        particles.spawnJetTrail(this.x - 12, this.y, SKINS[currentSkin].primary);
      }
    }

    // Shield Duration timer
    if (this.shieldActive) {
      this.shieldTime--;
      updateProgressBar('shield', this.shieldTime, this.shieldMaxTime);
      if (this.shieldTime <= 0) {
        this.shieldActive = false;
        document.getElementById('shield-timer').classList.add('hidden');
      }
    }

    // Adjust rotation angle based on vertical movement
    if (this.boostActive) {
      this.rotation = 0.05; // Sleek level flying
    } else {
      const targetRotation = Math.min(Math.PI / 4, Math.max(-Math.PI / 8, this.velocity * 0.06));
      this.rotation += (targetRotation - this.rotation) * 0.15;
    }

    // Wing flapping cycle
    this.wingAngle = Math.sin(frames * 0.4) * 0.6;
  },

  draw() {
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.rotation);

    const skin = SKINS[currentSkin];

    // Cyber shield visual bubble
    if (this.shieldActive) {
      ctx.save();
      ctx.strokeStyle = '#00f0ff';
      ctx.shadowBlur = 15;
      ctx.shadowColor = '#00f0ff';
      ctx.lineWidth = 2;
      ctx.globalAlpha = 0.3 + Math.sin(frames * 0.15) * 0.15;
      ctx.beginPath();
      ctx.arc(0, 0, this.radius * 1.7, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Boost glowing warp lines
    if (this.boostActive) {
      ctx.save();
      ctx.strokeStyle = '#ff007f';
      ctx.lineWidth = 3;
      ctx.shadowBlur = 20;
      ctx.shadowColor = '#ff007f';
      ctx.beginPath();
      ctx.arc(0, 0, this.radius * 1.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Draw Cyber-Bird / Vector-Jet Shape
    ctx.shadowBlur = 10;
    ctx.shadowColor = skin.primary;

    // Thruster Engine Cap (Back)
    ctx.fillStyle = '#1e1f29';
    ctx.beginPath();
    ctx.moveTo(-16, -6);
    ctx.lineTo(-12, -8);
    ctx.lineTo(-12, 8);
    ctx.lineTo(-16, 6);
    ctx.closePath();
    ctx.fill();

    // Thrust Flame (proportional to velocity or jump force)
    ctx.fillStyle = this.boostActive ? '#ff007f' : (this.velocity < 0 ? '#ffbd00' : skin.primary);
    ctx.beginPath();
    ctx.moveTo(-16, -4);
    const flameLength = this.boostActive ? 30 : (this.velocity < 0 ? 25 : 12 + Math.random() * 5);
    ctx.lineTo(-16 - flameLength, 0);
    ctx.lineTo(-16, 4);
    ctx.closePath();
    ctx.fill();

    // Sleek Jet Aerodynamic Fuselage
    ctx.fillStyle = '#0f111a';
    ctx.strokeStyle = skin.primary;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-12, -8);
    ctx.lineTo(8, -8);
    ctx.lineTo(20, 0); // Nose cone
    ctx.lineTo(8, 8);
    ctx.lineTo(-12, 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Glowing Neon Stripes / Panel Lines
    ctx.strokeStyle = skin.secondary;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-4, -4);
    ctx.lineTo(8, -4);
    ctx.moveTo(-6, 0);
    ctx.lineTo(12, 0);
    ctx.moveTo(-4, 4);
    ctx.lineTo(8, 4);
    ctx.stroke();

    // Cybernetic Glowing Eye / Cockpit
    ctx.fillStyle = this.boostActive ? '#ffffff' : skin.secondary;
    ctx.beginPath();
    ctx.moveTo(6, -5);
    ctx.lineTo(13, -2);
    ctx.lineTo(10, 2);
    ctx.lineTo(4, -1);
    ctx.closePath();
    ctx.fill();

    // Animated Wings (Synthesizer Style Panel)
    ctx.save();
    ctx.translate(-2, 0);
    ctx.rotate(this.wingAngle);
    ctx.fillStyle = '#1e1f29';
    ctx.strokeStyle = skin.primary;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-6, -2);
    ctx.lineTo(-15, -20);
    ctx.lineTo(0, -20);
    ctx.lineTo(6, -2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    
    // Glowing stabilizer wing stripe
    ctx.strokeStyle = skin.secondary;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-10, -14);
    ctx.lineTo(-2, -14);
    ctx.stroke();
    ctx.restore();

    ctx.restore();
  }
};

// Parallax City Skyline Background Layer
const skyline = {
  buildings: [],
  scrollPos: 0,
  speedFactor: 0.15,

  init() {
    this.buildings = [];
    let x = 0;
    while (x < CANVAS_WIDTH + 150) {
      const width = 45 + Math.random() * 45;
      const height = 100 + Math.random() * 180;
      this.buildings.push({ x, width, height });
      x += width;
    }
  },

  update() {
    this.scrollPos -= scrollSpeed * this.speedFactor;
    
    // Cycle buildings
    if (this.buildings[0] && this.buildings[0].x + this.buildings[0].width + this.scrollPos < 0) {
      const popped = this.buildings.shift();
      const lastBuilding = this.buildings[this.buildings.length - 1];
      popped.x = lastBuilding.x + lastBuilding.width;
      popped.width = 45 + Math.random() * 45;
      popped.height = 100 + Math.random() * 180;
      this.buildings.push(popped);
    }
  },

  draw() {
    ctx.save();
    ctx.translate(this.scrollPos, 0);

    // Draw silhouettes with slight gradient
    ctx.fillStyle = '#151325';
    ctx.shadowBlur = 0; // Performance preservation
    this.buildings.forEach(b => {
      ctx.fillRect(b.x, CANVAS_HEIGHT - b.height, b.width, b.height);
      
      // Draw neon window dots on buildings
      ctx.fillStyle = 'rgba(0, 240, 255, 0.15)';
      const winCols = Math.floor(b.width / 12);
      const winRows = Math.floor((b.height - 20) / 20);
      
      for (let c = 0; c < winCols; c++) {
        for (let r = 0; r < winRows; r++) {
          // Semi-randomly omit some windows to look inhabited
          if ((c + r) % 3 !== 0) {
            ctx.fillRect(b.x + 8 + c * 10, CANVAS_HEIGHT - b.height + 15 + r * 15, 3, 5);
          }
        }
      }
      ctx.fillStyle = '#151325'; // Reset building fill
    });

    ctx.restore();
  }
};

// Scrolling Star/Grid Background
const ambientBg = {
  stars: [],

  init() {
    this.stars = [];
    for (let i = 0; i < DUST_COUNT; i++) {
      this.stars.push({
        x: Math.random() * CANVAS_WIDTH,
        y: Math.random() * (CANVAS_HEIGHT - 120),
        size: 0.5 + Math.random() * 1.5,
        speed: 0.05 + Math.random() * 0.15,
        alpha: 0.2 + Math.random() * 0.8
      });
    }
  },

  update() {
    this.stars.forEach(s => {
      s.x -= scrollSpeed * s.speed;
      if (s.x < 0) {
        s.x = CANVAS_WIDTH;
        s.y = Math.random() * (CANVAS_HEIGHT - 120);
      }
      s.alpha = 0.3 + Math.sin(frames * 0.05 + s.y) * 0.3; // Twinkle effect
    });
  },

  draw() {
    // Synthwave sky background gradient
    const skyGrad = ctx.createLinearGradient(0, 0, 0, CANVAS_HEIGHT);
    skyGrad.addColorStop(0, '#04020a');
    skyGrad.addColorStop(0.5, '#0b061c');
    skyGrad.addColorStop(0.8, '#1e0c29');
    skyGrad.addColorStop(1, '#0b0c10');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    // Stars
    this.stars.forEach(s => {
      ctx.save();
      ctx.globalAlpha = s.alpha;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  }
};

// The Grid Floor
const floorGrid = {
  offset: 0,
  height: 60,

  update() {
    this.offset = (this.offset - scrollSpeed) % 40;
  },

  draw() {
    const floorY = CANVAS_HEIGHT - this.height;
    
    // Synthwave glowing grid backdrop
    ctx.save();
    const gridGrad = ctx.createLinearGradient(0, floorY, 0, CANVAS_HEIGHT);
    gridGrad.addColorStop(0, '#110022');
    gridGrad.addColorStop(1, '#050008');
    ctx.fillStyle = gridGrad;
    ctx.fillRect(0, floorY, CANVAS_WIDTH, this.height);

    // Neon horizon line
    ctx.strokeStyle = '#ff007f';
    ctx.shadowBlur = 10;
    ctx.shadowColor = '#ff007f';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, floorY);
    ctx.lineTo(CANVAS_WIDTH, floorY);
    ctx.stroke();

    // Perspective vertical grid lines
    ctx.strokeStyle = 'rgba(0, 240, 255, 0.2)';
    ctx.lineWidth = 1;
    ctx.shadowBlur = 0;
    const vanishPointX = CANVAS_WIDTH / 2;
    const vanishPointY = floorY - 60; // Illusion of depth

    for (let x = -100; x <= CANVAS_WIDTH + 100; x += 40) {
      ctx.beginPath();
      ctx.moveTo(x + this.offset, CANVAS_HEIGHT);
      ctx.lineTo(vanishPointX + (x - vanishPointX) * 0.1, floorY);
      ctx.stroke();
    }

    // Horizontal lines
    ctx.strokeStyle = 'rgba(0, 240, 255, 0.2)';
    const horizontalLineCount = 5;
    for (let i = 0; i <= horizontalLineCount; i++) {
      const ratio = i / horizontalLineCount;
      const y = floorY + (this.height * ratio);
      
      // Make lines closer to horizon thinner/transparent
      ctx.globalAlpha = ratio;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(CANVAS_WIDTH, y);
      ctx.stroke();
    }

    ctx.restore();
  }
};

// Pipes (Obstacles)
class Pipe {
  constructor(x) {
    this.x = x;
    this.width = 65;
    this.gap = 160; // Generous starting clearance
    
    // Adjust gap size based on score to scale difficulty
    if (score > 10) this.gap = 145;
    if (score > 25) this.gap = 135;
    if (score > 50) this.gap = 125;

    const minHeight = 80;
    const maxHeight = CANVAS_HEIGHT - floorGrid.height - this.gap - minHeight;
    this.topHeight = minHeight + Math.floor(Math.random() * (maxHeight - minHeight));
    this.bottomHeight = CANVAS_HEIGHT - floorGrid.height - this.gap - this.topHeight;
    this.passed = false;
    this.color = '#39ff14'; // Radiant radioactive green obstacle
    this.pulseDir = 1;
    this.pulseSize = 0;

    // Power-up attachment
    this.powerup = null;
    if (Math.random() < POWERUP_SPAWN_CHANCE) {
      const type = Math.random() < 0.6 ? POWERUPS.SHIELD : POWERUPS.BOOST;
      this.powerup = {
        type: type.type,
        color: type.color,
        label: type.label,
        y: this.topHeight + (this.gap / 2),
        radius: 12,
        collected: false
      };
    }
  }

  update() {
    this.x -= scrollSpeed;

    // Pulsate border glow on obstacles
    this.pulseSize += 0.1 * this.pulseDir;
    if (this.pulseSize > 5 || this.pulseSize < 0) {
      this.pulseDir *= -1;
    }

    return this.x + this.width > 0;
  }

  draw() {
    ctx.save();
    ctx.strokeStyle = this.color;
    ctx.lineWidth = 3;
    ctx.shadowBlur = 8 + this.pulseSize;
    ctx.shadowColor = this.color;
    
    // Dark core fill to look solid
    ctx.fillStyle = '#06070a';

    // Draw Top Pipe
    ctx.beginPath();
    ctx.rect(this.x, -10, this.width, this.topHeight + 10);
    ctx.fill();
    ctx.stroke();

    // Top Pipe Lip
    ctx.beginPath();
    ctx.rect(this.x - 4, this.topHeight - 15, this.width + 8, 15);
    ctx.fill();
    ctx.stroke();

    // Draw Bottom Pipe
    const bottomY = CANVAS_HEIGHT - floorGrid.height - this.bottomHeight;
    ctx.beginPath();
    ctx.rect(this.x, bottomY, this.width, this.bottomHeight + 10);
    ctx.fill();
    ctx.stroke();

    // Bottom Pipe Lip
    ctx.beginPath();
    ctx.rect(this.x - 4, bottomY, this.width + 8, 15);
    ctx.fill();
    ctx.stroke();

    // Render power-up if attached
    if (this.powerup && !this.powerup.collected) {
      ctx.restore();
      ctx.save();
      ctx.shadowBlur = 15;
      ctx.shadowColor = this.powerup.color;
      ctx.fillStyle = this.powerup.color;

      const p = this.powerup;
      const pulseRadius = p.radius + Math.sin(frames * 0.15) * 3;

      // Outer rings
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(this.x + this.width / 2, p.y, pulseRadius * 1.3, 0, Math.PI * 2);
      ctx.stroke();

      // Core bubble
      ctx.beginPath();
      ctx.arc(this.x + this.width / 2, p.y, pulseRadius * 0.7, 0, Math.PI * 2);
      ctx.fill();

      // Power-up symbol drawing
      ctx.fillStyle = '#000000';
      ctx.font = '900 8px ' + getComputedStyle(document.body).getPropertyValue('--font-display');
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const letter = p.type === 'shield' ? 'S' : 'H';
      ctx.fillText(letter, this.x + this.width / 2, p.y);
    }

    ctx.restore();
  }
}

let pipes = [];

// --- System Controller Logic ---

function addPipe() {
  const initialX = CANVAS_WIDTH + 50;
  pipes.push(new Pipe(initialX));
}

// Check rectangular collisions
function checkCollisions() {
  if (bird.boostActive) {
    // Hyper-boost destroys collision requirements, auto-collects powerups
    pipes.forEach(pipe => {
      if (pipe.powerup && !pipe.powerup.collected) {
        const pX = pipe.x + pipe.width / 2;
        if (bird.x + bird.radius > pX - pipe.powerup.radius && bird.x - bird.radius < pX + pipe.powerup.radius) {
          collectPowerup(pipe.powerup);
        }
      }
    });
    return; // Invincible!
  }

  // Ground collision
  if (bird.y + bird.radius >= CANVAS_HEIGHT - floorGrid.height) {
    triggerFailState();
    return;
  }

  for (let i = 0; i < pipes.length; i++) {
    const pipe = pipes[i];

    // Check collision bounding box
    const pipeTopEnd = pipe.topHeight;
    const pipeBottomStart = CANVAS_HEIGHT - floorGrid.height - pipe.bottomHeight;

    // Horizontal overlap check
    if (bird.x + bird.radius - 3 > pipe.x && bird.x - bird.radius + 3 < pipe.x + pipe.width) {
      // Vertical overlap check
      if (bird.y - bird.radius + 3 < pipeTopEnd || bird.y + bird.radius - 3 > pipeBottomStart) {
        
        // Shield absorption check
        if (bird.shieldActive) {
          bird.shieldActive = false;
          document.getElementById('shield-timer').classList.add('hidden');
          audio.playHit();
          triggerScreenShake(12, 18);
          // Destroy pipe color and blow it up visually, push it out
          pipe.color = '#ff007f';
          particles.spawnExplosion(bird.x, bird.y, '#00f0ff');
          // Clear pipe collision by bypassing x checks
          pipe.x -= 100;
          continue;
        }

        triggerFailState();
        return;
      }
    }

    // Powerup collision check
    if (pipe.powerup && !pipe.powerup.collected) {
      const p = pipe.powerup;
      const pX = pipe.x + pipe.width / 2;
      const dist = Math.hypot(bird.x - pX, bird.y - p.y);
      if (dist < bird.radius + p.radius) {
        collectPowerup(p);
      }
    }
  }
}

function collectPowerup(p) {
  p.collected = true;
  audio.playPowerUp();
  particles.spawnCollectibleRings(bird.x, bird.y, p.color);

  if (p.type === 'shield') {
    bird.shieldActive = true;
    bird.shieldTime = bird.shieldMaxTime;
    document.getElementById('shield-timer').classList.remove('hidden');
    // Hide boost if active
    bird.boostActive = false;
    document.getElementById('boost-timer').classList.add('hidden');
    scrollSpeed = SCROLL_SPEED_DEFAULT;
  } else if (p.type === 'boost') {
    bird.boostActive = true;
    bird.boostTime = bird.boostMaxTime;
    document.getElementById('boost-timer').classList.remove('hidden');
    scrollSpeed = BOOST_SPEED;
    // Hide shield if active
    bird.shieldActive = false;
    document.getElementById('shield-timer').classList.add('hidden');
    
    // Warp speed visual explosion
    triggerScreenShake(8, 12);
    particles.spawnExplosion(bird.x, bird.y, '#ff007f');
  }
}

function triggerScreenShake(intensity, duration) {
  screenShake.intensity = intensity;
  screenShake.duration = duration;
}

function applyScreenShake() {
  if (screenShake.duration > 0) {
    screenShake.x = (Math.random() - 0.5) * screenShake.intensity;
    screenShake.y = (Math.random() - 0.5) * screenShake.intensity;
    screenShake.duration--;
  } else {
    screenShake.x = 0;
    screenShake.y = 0;
  }
}

function triggerFailState() {
  gameState = 'GAMEOVER';
  audio.playHit();
  audio.stopMusic();
  triggerScreenShake(20, 30);
  particles.spawnExplosion(bird.x, bird.y, SKINS[currentSkin].primary);

  // Save leaderboards
  saveScore(score);
  
  // Show Game Over UI Overlay
  document.getElementById('hud').classList.add('hidden');
  document.getElementById('final-score').innerText = score;
  document.getElementById('game-over-best-score').innerText = getBestScore();
  renderLeaderboardUI();
  document.getElementById('game-over-screen').classList.remove('hidden');
}

function updateProgressBar(type, val, max) {
  const bar = document.getElementById(type + '-progress');
  if (bar) {
    const scale = Math.max(0, val / max);
    bar.style.transform = `scaleX(${scale})`;
  }
}

// --- Scoring & Leaderboards ---

function getBestScore() {
  return highScores[0] ? highScores[0] : 0;
}

function loadScores() {
  const store = localStorage.getItem('neon_flap_leaderboard');
  if (store) {
    highScores = JSON.parse(store);
  } else {
    highScores = [0, 0, 0];
  }
  document.getElementById('best-score-display').innerText = getBestScore();
}

function saveScore(newScore) {
  highScores.push(newScore);
  // Sort descending
  highScores.sort((a, b) => b - a);
  // Keep top 5
  highScores = highScores.slice(0, 5);
  localStorage.setItem('neon_flap_leaderboard', JSON.stringify(highScores));
  document.getElementById('best-score-display').innerText = getBestScore();
}

function renderLeaderboardUI() {
  const list = document.getElementById('leaderboard-list');
  list.innerHTML = '';
  // Show top 3 in layout
  for (let i = 0; i < 3; i++) {
    const val = highScores[i] !== undefined ? highScores[i] : 0;
    const li = document.createElement('li');
    li.innerHTML = `<span class="rank">${i+1}.</span> <span class="score">${String(val).padStart(4, '0')}</span>`;
    list.appendChild(li);
  }
}

// --- Game Loop Systems ---

function resetGame() {
  score = 0;
  frames = 0;
  scrollSpeed = SCROLL_SPEED_DEFAULT;
  pipes = [];
  particles.clear();
  bird.reset();
  ambientBg.init();
  skyline.init();
  document.getElementById('current-score').innerText = '0';
  document.getElementById('shield-timer').classList.add('hidden');
  document.getElementById('boost-timer').classList.add('hidden');
}

function startGame() {
  audio.init();
  audio.startMusic();
  resetGame();
  gameState = 'PLAYING';
  document.getElementById('start-screen').classList.add('hidden');
  document.getElementById('game-over-screen').classList.add('hidden');
  document.getElementById('hud').classList.remove('hidden');
}

function loop() {
  // Update state calculations
  applyScreenShake();
  
  if (gameState === 'PLAYING') {
    frames++;
    ambientBg.update();
    skyline.update();
    floorGrid.update();
    
    bird.update();

    // Pipe manager
    if (frames % SPAWN_INTERVAL === 0) {
      addPipe();
    }

    // Update pipes
    pipes = pipes.filter(pipe => {
      const active = pipe.update();
      
      // Score increment boundary
      if (!pipe.passed && pipe.x + pipe.width / 2 < bird.x) {
        pipe.passed = true;
        score++;
        document.getElementById('current-score').innerText = score;
        audio.playPoint();
        particles.spawnScoreStars(bird.x + bird.radius + 15, bird.y, '#ffbd00');
      }

      return active;
    });

    particles.update();
    checkCollisions();
  }

  // Draw Operations
  ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  
  ctx.save();
  // Apply Screen shake offset
  ctx.translate(screenShake.x, screenShake.y);

  // Background layers
  ambientBg.draw();
  skyline.draw();

  // Entities layers
  pipes.forEach(p => p.draw());
  particles.draw(ctx);
  bird.draw();

  // Floor grid layer
  floorGrid.draw();
  
  ctx.restore();

  // Request next frame
  requestAnimationFrame(loop);
}

// --- Event Handlers & Initialization ---

window.addEventListener('DOMContentLoaded', () => {
  canvas = document.getElementById('gameCanvas');
  ctx = canvas.getContext('2d');

  // Load Leaderboard Record
  loadScores();

  // Initialize background animations in main menu
  ambientBg.init();
  skyline.init();
  
  // Customization selection listener
  const skinBtns = document.querySelectorAll('.skin-btn');
  skinBtns.forEach(btn => {
    btn.addEventListener('click', (e) => {
      skinBtns.forEach(b => b.classList.remove('active'));
      const selection = e.currentTarget.getAttribute('data-skin');
      e.currentTarget.classList.add('active');
      currentSkin = selection;
      
      // Quick synth chirps to test/feedback skin choice
      audio.init();
      audio.playJump();
    });
  });

  // Action Launch triggers
  document.getElementById('btn-start').addEventListener('click', startGame);
  document.getElementById('btn-restart').addEventListener('click', startGame);
  
  // Audio toggle trigger
  document.getElementById('btn-audio-toggle').addEventListener('click', () => {
    const muted = audio.toggleMute();
    const svgOn = document.getElementById('svg-volume-on');
    const svgOff = document.getElementById('svg-volume-off');
    
    if (muted) {
      svgOn.classList.add('hidden');
      svgOff.classList.remove('hidden');
    } else {
      svgOn.classList.remove('hidden');
      svgOff.classList.add('hidden');
    }
  });

  // Spacebar and touch inputs routing
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space') {
      e.preventDefault(); // Prevent standard browser scroll downs
      
      if (gameState === 'PLAYING') {
        bird.jump();
      } else if (gameState === 'MENU') {
        startGame();
      } else if (gameState === 'GAMEOVER') {
        startGame();
      }
    }
  });

  canvas.addEventListener('touchstart', (e) => {
    e.preventDefault();
    if (gameState === 'PLAYING') {
      bird.jump();
    }
  }, { passive: false });

  canvas.addEventListener('mousedown', (e) => {
    if (gameState === 'PLAYING') {
      bird.jump();
    }
  });

  // Launch Loop
  requestAnimationFrame(loop);
});
