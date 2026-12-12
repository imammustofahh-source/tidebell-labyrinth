// A small pooled particle system: bell-note rings, gem sparkles, flood
// spray, torch embers, portal motes and the confetti of a successful escape.
// Particles live in world coordinates (cells) so the camera can move freely.

export class ParticleSystem {
  constructor(capacity = 900) {
    this.capacity = capacity;
    this.particles = [];
    this.rings = [];
    this.floaters = [];
  }

  spawn(options) {
    if (this.particles.length >= this.capacity) this.particles.shift();
    this.particles.push({
      x: options.x,
      y: options.y,
      vx: options.vx || 0,
      vy: options.vy || 0,
      life: options.life || 0.8,
      maxLife: options.life || 0.8,
      size: options.size || 3,
      color: options.color || '#ffd97a',
      gravity: options.gravity || 0,
      drag: options.drag === undefined ? 0.92 : options.drag,
      shape: options.shape || 'circle',
      spin: options.spin || 0,
      angle: options.angle || 0,
    });
  }

  burst(x, y, count, color, speed = 2.4, life = 0.8, size = 3) {
    for (let i = 0; i < count; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const velocity = speed * (0.3 + Math.random() * 0.9);
      this.spawn({
        x, y,
        vx: Math.cos(angle) * velocity,
        vy: Math.sin(angle) * velocity - 0.6,
        life: life * (0.6 + Math.random() * 0.8),
        size: size * (0.6 + Math.random() * 0.9),
        color,
        gravity: 2.2,
      });
    }
  }

  ring(x, y, color, maxRadius = 3.2, life = 1.1) {
    this.rings.push({ x, y, color, radius: 0.2, maxRadius, life, maxLife: life });
  }

  floater(x, y, text, color = '#ffd97a') {
    this.floaters.push({ x, y, text, color, life: 1.6, maxLife: 1.6 });
    if (this.floaters.length > 14) this.floaters.shift();
  }

  spray(x, y, count, color = '#6fd3f2') {
    for (let i = 0; i < count; i += 1) {
      this.spawn({
        x: x + (Math.random() - 0.5) * 0.7,
        y: y + (Math.random() - 0.5) * 0.7,
        vx: (Math.random() - 0.5) * 1.4,
        vy: -1.4 - Math.random() * 1.6,
        life: 0.5 + Math.random() * 0.5,
        size: 2 + Math.random() * 2.4,
        color,
        gravity: 4.4,
        shape: 'drop',
      });
    }
  }

  embers(x, y, count = 2) {
    for (let i = 0; i < count; i += 1) {
      this.spawn({
        x: x + (Math.random() - 0.5) * 0.4,
        y: y - 0.2,
        vx: (Math.random() - 0.5) * 0.35,
        vy: -0.7 - Math.random() * 0.6,
        life: 0.7 + Math.random() * 0.7,
        size: 1.6 + Math.random() * 1.8,
        color: Math.random() < 0.5 ? '#ffb347' : '#ffd97a',
        gravity: -0.4,
      });
    }
  }

  motes(x, y, color, count = 3) {
    for (let i = 0; i < count; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      this.spawn({
        x: x + Math.cos(angle) * 0.42,
        y: y + Math.sin(angle) * 0.42,
        vx: -Math.sin(angle) * 1.1,
        vy: Math.cos(angle) * 1.1 - 0.4,
        life: 0.9,
        size: 2.2,
        color,
        gravity: 0,
        drag: 0.98,
      });
    }
  }

  confetti(x, y, colors) {
    for (let i = 0; i < 90; i += 1) {
      this.spawn({
        x: x + (Math.random() - 0.5) * 3,
        y: y - 1,
        vx: (Math.random() - 0.5) * 3.4,
        vy: -2.4 - Math.random() * 2.4,
        life: 1.6 + Math.random(),
        size: 3 + Math.random() * 3,
        color: colors[i % colors.length],
        gravity: 3.2,
        shape: 'rect',
        spin: (Math.random() - 0.5) * 12,
        angle: Math.random() * Math.PI,
      });
    }
  }

  update(dt) {
    for (let i = this.particles.length - 1; i >= 0; i -= 1) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * dt;
      p.vx *= Math.pow(p.drag, dt * 60);
      p.vy *= Math.pow(p.drag, dt * 60);
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.angle += p.spin * dt;
    }
    for (let i = this.rings.length - 1; i >= 0; i -= 1) {
      const ring = this.rings[i];
      ring.life -= dt;
      const t = 1 - ring.life / ring.maxLife;
      ring.radius = 0.2 + (ring.maxRadius - 0.2) * t;
      if (ring.life <= 0) this.rings.splice(i, 1);
    }
    for (let i = this.floaters.length - 1; i >= 0; i -= 1) {
      const floater = this.floaters[i];
      floater.life -= dt;
      floater.y -= dt * 0.55;
      if (floater.life <= 0) this.floaters.splice(i, 1);
    }
  }

  draw(ctx, project, tile) {
    for (const ring of this.rings) {
      const pos = project(ring.x, ring.y);
      const alpha = Math.max(0, ring.life / ring.maxLife) * 0.85;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = ring.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, ring.radius * tile, 0, Math.PI * 2);
      ctx.stroke();
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, ring.radius * tile * 0.72, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    for (const p of this.particles) {
      const pos = project(p.x, p.y);
      const alpha = Math.max(0, Math.min(1, p.life / (p.maxLife * 0.6)));
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      if (p.shape === 'rect') {
        ctx.translate(pos.x, pos.y);
        ctx.rotate(p.angle);
        ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
      } else if (p.shape === 'drop') {
        ctx.beginPath();
        ctx.ellipse(pos.x, pos.y, p.size * 0.55, p.size, 0, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    ctx.save();
    ctx.font = '700 15px Georgia, serif';
    ctx.textAlign = 'center';
    for (const floater of this.floaters) {
      const pos = project(floater.x, floater.y);
      ctx.globalAlpha = Math.max(0, Math.min(1, floater.life / 0.8));
      ctx.fillStyle = '#060b12';
      ctx.fillText(floater.text, pos.x + 1, pos.y + 1);
      ctx.fillStyle = floater.color;
      ctx.fillText(floater.text, pos.x, pos.y);
    }
    ctx.restore();
  }

  clear() {
    this.particles.length = 0;
    this.rings.length = 0;
    this.floaters.length = 0;
  }
}
