/* ==========================================================================
   NEON FLAP PARTICLE SYSTEM
   Canvas-based high-performance particle engine for neon smoke, sparks, and score pops.
   ========================================================================== */

class Particle {
  constructor(x, y, vx, vy, size, color, decay, gravity = 0, shape = 'circle') {
    this.x = x;
    this.y = y;
    this.vx = vx;
    this.vy = vy;
    this.size = size;
    this.initialSize = size;
    this.color = color;
    this.alpha = 1.0;
    this.decay = decay;
    this.gravity = gravity;
    this.shape = shape;
    this.rotation = Math.random() * Math.PI * 2;
    this.rotationSpeed = (Math.random() - 0.5) * 0.1;
  }

  update() {
    this.vy += this.gravity;
    this.x += this.vx;
    this.y += this.vy;
    this.alpha -= this.decay;
    this.rotation += this.rotationSpeed;
    return this.alpha > 0 && this.size > 0.1;
  }

  draw(ctx) {
    ctx.save();
    ctx.globalAlpha = this.alpha;
    ctx.shadowBlur = this.size * 2.0;
    ctx.shadowColor = this.color;
    ctx.fillStyle = this.color;

    if (this.shape === 'star') {
      // Draw a retro star shape
      ctx.translate(this.x, this.y);
      ctx.rotate(this.rotation);
      ctx.beginPath();
      const spikes = 5;
      const outerRadius = this.size;
      const innerRadius = this.size / 2;
      let rot = (Math.PI / 2) * 3;
      let cx = 0;
      let cy = 0;
      let step = Math.PI / spikes;

      ctx.moveTo(cx, cy - outerRadius);
      for (let i = 0; i < spikes; i++) {
        cx = Math.cos(rot) * outerRadius;
        cy = Math.sin(rot) * outerRadius;
        ctx.lineTo(cx, cy);
        rot += step;

        cx = Math.cos(rot) * innerRadius;
        cy = Math.sin(rot) * innerRadius;
        ctx.lineTo(cx, cy);
        rot += step;
      }
      ctx.lineTo(0, 0 - outerRadius);
      ctx.closePath();
      ctx.fill();
    } else if (this.shape === 'ring') {
      ctx.strokeStyle = this.color;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      // Default: Glowing circles
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }
}

class ParticleSystem {
  constructor() {
    this.particles = [];
  }

  clear() {
    this.particles = [];
  }

  // Create smoke trail from bird engine
  spawnJetTrail(x, y, color) {
    const vx = -2 - Math.random() * 2;
    const vy = (Math.random() - 0.5) * 1.5;
    const size = 3 + Math.random() * 4;
    const decay = 0.02 + Math.random() * 0.02;
    
    this.particles.push(
      new Particle(x, y, vx, vy, size, color, decay, 0.01)
    );
  }

  // Create sparks on collision
  spawnExplosion(x, y, color) {
    const particleCount = 20;
    for (let i = 0; i < particleCount; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 2 + Math.random() * 6;
      const vx = Math.cos(angle) * speed;
      const vy = Math.sin(angle) * speed;
      const size = 2 + Math.random() * 3;
      const decay = 0.015 + Math.random() * 0.015;
      const gravity = 0.15;

      this.particles.push(
        new Particle(x, y, vx, vy, size, color, decay, gravity)
      );
    }
  }

  // Floating star score popped animation
  spawnScoreStars(x, y, color) {
    const particleCount = 8;
    for (let i = 0; i < particleCount; i++) {
      const angle = (i / particleCount) * Math.PI * 2;
      const speed = 1.5 + Math.random() * 1.5;
      const vx = Math.cos(angle) * speed;
      const vy = Math.sin(angle) * speed;
      const size = 4 + Math.random() * 4;
      const decay = 0.02;

      this.particles.push(
        new Particle(x, y, vx, vy, size, color, decay, 0, 'star')
      );
    }
  }

  // Spawn collectible absorption rings
  spawnCollectibleRings(x, y, color) {
    const count = 3;
    for (let i = 0; i < count; i++) {
      // Release rings delayed to expand
      setTimeout(() => {
        const size = 8;
        const decay = 0.03;
        // Ring expands instead of shifting, velocity = 0
        const ring = new Particle(x, y, 0, 0, size, color, decay, 0, 'ring');
        // Override update so it grows
        ring.update = function() {
          this.size += 1.5;
          this.alpha -= this.decay;
          return this.alpha > 0;
        };
        this.particles.push(ring);
      }, i * 150);
    }
  }

  update() {
    this.particles = this.particles.filter(p => p.update());
  }

  draw(ctx) {
    this.particles.forEach(p => p.draw(ctx));
  }
}

// Export a single instance to be used globally
const particles = new ParticleSystem();
