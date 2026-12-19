/* Update 4.1 — the purple-shrine bosses.

   Break every red shrine and three purple shrines appear. Break those too
   (each wakes a miniboss) and the gate holds a harder fight:

     Tripolisis   Gail & Galor, the Twin Brothers — instead of the Forest Guardian
     Sarapolis    Thrall, King of Tripolisis, on his dragon — instead of the Sun God
                  then the Divine Luminescence of Death — instead of Judgement
     Day-ZEE      the Luminescence again, brighter — instead of Judgement 2.0

   Everything here plugs into the same kit machinery as js/bosses.js. Two new
   attack shapes live at the bottom: expanding SHOCKWAVES (dash through the
   ring) and the FLOOD (light over the whole arena but a few safe pools). */
'use strict';

/* ================================================================= */
/* The bosses                                                         */
/* ================================================================= */

Object.assign(ENEMY_TYPES, {
  /* Gail is the boss (and the health bar); Galor is chained to him and
     shares that one life — hit either and the chain carries it. */
  gail: {
    name: 'Gail & Galor', title: 'The Chained Brothers', hp: 150000, speed: 64, radius: 34,
    xp: 900, gold: 700, ai: 'boss', color: '#b0895a', dark: '#3e2a18', boss: true,
    bossDmgMul: 1.5, palette: 'twins', barColor: '#d8a66a',
    onSpawn(e, game) {
      const a = U.rand(0, Math.PI * 2);
      const spot = game.safeSpawnNear(e.x + 170, e.y, 30, a, 28);
      const g = game.spawnEnemy('galor', spot.x, spot.y, e.tier, false);
      g.linkTo = e;
      g.twin = e;
      e.twin = g;
      g.dmgScale = e.dmgScale;
      g.aggro = true;
      g.maxHp = e.maxHp; g.hp = e.hp;
    },
  },
  galor: {
    name: 'Galor', title: 'The Younger Brother', hp: 150000, speed: 96, radius: 26,
    xp: 0, gold: 0, ai: 'miniboss', big: true, noScale: true, noExecute: true,
    color: '#8a6a4a', dark: '#2e1f12', moveStyle: 'chase', gap: [1.9, 1.5, 1.1],
    moves: {
      jab: { id: 'ga_jab', kind: 'blue', shape: 'melee', range: 110, reach: 86, arc: 1.6,
        wind: 0.38, active: 0.12, recover: 0.3, damage: 12, cd: 0, lunge: 360 },
      axeThrow: { id: 'ga_axe', kind: 'blue', shape: 'shot', range: 620, wind: 0.48, active: 0.06, recover: 0.32,
        damage: 11, cd: 0, count: 3, spread: 0.26, shot: { speed: 420, radius: 9, color: '#c8b088', style: 'hammer' } },
      // The spinning lunge: he turns into a top and comes at you.
      spinLunge: { id: 'ga_spin', kind: 'red', shape: 'charge', range: 560, reach: 120, spin: true,
        wind: 0.65, active: 0.7, recover: 0.6, damage: 20, cd: 0, chargeSpeed: 760 },
      cleave: { id: 'ga_cleave', kind: 'heavy', shape: 'melee', range: 130, reach: 112, arc: 2.4,
        wind: 0.9, active: 0.16, recover: 0.7, damage: 24, cd: 0, lunge: 260 },
    },
    combos: [['jab', 'jab', 'cleave'], ['axeThrow', 'spinLunge', 'cleave'], ['spinLunge', 'jab', 'cleave']],
  },

  thrall: {
    name: 'Thrall, King of Tripolisis', title: 'Half Man, Half Demon, All Fire', hp: 300000,
    speed: 72, radius: 46, xp: 1100, gold: 900, ai: 'boss', color: '#c8452f', dark: '#3a1010', boss: true,
    bossDmgMul: 1.5, palette: 'thrall', barColor: '#ff6b3c',
    onSpawn(e) { e.mounted = true; },
  },

  luminescence: {
    name: 'Divine Luminescence of Death', title: 'The Light That Ends', hp: 300000,
    speed: 86, radius: 38, xp: 1500, gold: 1200, ai: 'boss', color: '#fff6d8', dark: '#6a5a30', boss: true,
    bossDmgMul: 1.7, palette: 'lumen', barColor: '#fff1a8',
    // Its parries are harder: more beats in the rhythm break, less time for each.
    rhythmHard: true,
  },
});

/* ================================================================= */
/* Kits                                                               */
/* ================================================================= */

Object.assign(BOSS_KITS, {
  twins: {
    gap: [2.0, 1.6, 1.2],
    moves: {
      chainLash: { id: 'tw_lash', kind: 'blue', shape: 'melee', range: 220, reach: 196, arc: 0.9,
        wind: 0.46, active: 0.14, recover: 0.3, damage: 12, cd: 0, lunge: 120 },
      /* The earthquake: 50×50 tiles, 50 damage flat. It is a gold HEAVY, so
         you can parry (or block) it — but it is fine to just take it. */
      earthquake: { id: 'tw_quake', kind: 'heavy', shape: 'nova', range: 900, reach: TILE * 25, arc: Math.PI * 2,
        wind: 1.15, active: 0.12, recover: 0.8, damage: 50, flat: true, cd: 0, color: '#c8a86a', quake: true },
      spinLunge: { id: 'tw_spin', kind: 'red', shape: 'charge', range: 620, reach: 140, spin: true,
        wind: 0.7, active: 0.75, recover: 0.6, damage: 22, cd: 0, chargeSpeed: 680 },
      boulder: { id: 'tw_boulder', kind: 'red', shape: 'impact', range: 700, wind: 0.6, active: 0.1, recover: 0.4,
        damage: 18, cd: 0, impactRadius: 96, impactDelay: 1.0, impactColor: '#c8a86a', impactStyle: 'shell' },
      chainSlam: SLAM('tw_slam', 26),
    },
    combos: [
      ['chainLash', 'chainLash', 'chainSlam'],
      ['boulder', 'spinLunge', 'chainSlam'],
      ['spinLunge', 'earthquake'],
      ['chainLash', 'boulder', 'earthquake'],
    ],
    phase2: [['earthquake', 'spinLunge', 'spinLunge', 'chainSlam']],
    phase3: [['boulder', 'earthquake', 'spinLunge', 'earthquake']],
    opener: ['chainLash', 'boulder'],
  },

  /* Thrall rides his dragon until it dies (phase 2), then fights on foot,
     enraged, with the pitchfork. */
  thrall: {
    gap: [1.9, 1.5, 1.15],
    moves: {
      // Dash and Fire: the dragon rushes you, spraying fire, and the ground
      // burns behind it for five seconds.
      dashFire: { id: 'th_dash', kind: 'red', shape: 'charge', range: 720, reach: 160,
        wind: 0.85, active: 0.95, recover: 0.7, damage: 20, cd: 0, chargeSpeed: 640,
        trail: { radius: 50, life: 5, damage: 3, spray: 9 }, sfx: 'roar' },
      // Super-Slam: the dragon stomps and shockwaves roll out. Dash through them.
      superSlam: { id: 'th_slam', kind: 'red', shape: 'shockwave', range: 900, wind: 1.0, active: 0.12, recover: 0.8,
        damage: 22, cd: 0, waves: { count: 3, every: 0.42, speed: 430, width: 30, max: 1100, color: '#ff8a3c' } },
      fireBreath: { id: 'th_breath', kind: 'blue', shape: 'shot', range: 640, wind: 0.5, active: 0.06, recover: 0.35,
        damage: 10, cd: 0, count: 9, spread: 0.13, shot: { speed: 430, radius: 8, color: '#ff8a3c' } },
      tailSweep: { id: 'th_tail', kind: 'heavy', shape: 'melee', range: 190, reach: 172, arc: Math.PI * 1.6,
        wind: 0.95, active: 0.18, recover: 0.7, damage: 26, cd: 0, lunge: 0 },
      // On foot.
      forkJab: { id: 'th_jab', kind: 'blue', shape: 'melee', range: 130, reach: 108, arc: 0.9,
        wind: 0.34, active: 0.12, recover: 0.26, damage: 13, cd: 0, lunge: 460 },
      forkThrow: { id: 'th_throw', kind: 'blue', shape: 'shot', range: 700, wind: 0.45, active: 0.06, recover: 0.3,
        damage: 12, cd: 0, count: 3, spread: 0.2, shot: { speed: 600, radius: 7, color: '#ff6b3c', style: 'beam' } },
      hellPillars: { id: 'th_pillars', kind: 'red', shape: 'barrage', range: 900, wind: 0.6, active: 0.1, recover: 0.4,
        damage: 18, cd: 0, barrage: { pattern: 'scatter', count: 8, spread: 210, radius: 62, delay: [0.95, 0.1], style: 'pillar', color: '#ff5a3c' } },
      flameRing: { id: 'th_ring', kind: 'red', shape: 'barrage', range: 900, wind: 0.6, active: 0.1, recover: 0.4,
        damage: 18, cd: 0, barrage: { pattern: 'circle', count: 10, spread: 130, radius: 52, delay: [1.0, 0], style: 'pillar', color: '#ff8a3c' } },
      hellSlam: SLAM('th_hellslam', 28),
      forkRush: RUSH('th_rush', 26, { chargeSpeed: 820, trail: { radius: 40, life: 5, damage: 3 } }),
    },
    phasePools: [
      [['fireBreath', 'dashFire', 'tailSweep'], ['superSlam', 'fireBreath', 'tailSweep'], ['dashFire', 'dashFire', 'superSlam', 'tailSweep']],
      [['forkJab', 'forkJab', 'hellSlam'], ['forkThrow', 'hellPillars', 'forkRush'], ['forkJab', 'forkThrow', 'forkJab', 'hellSlam']],
      [['forkJab', 'forkJab', 'hellSlam'], ['forkThrow', 'hellPillars', 'forkRush'], ['hellPillars', 'flameRing', 'forkRush'],
        ['flameRing', 'forkJab', 'forkThrow', 'hellSlam']],
    ],
    opener: ['forkJab', 'forkThrow'],
    onPhase(e, phase, game) {
      if (phase < 2 || !e.mounted) return;
      // The dragon dies under him. He does not take it well.
      e.mounted = false;
      e.radius = 26;
      e.speed = e.def.speed * 1.75;
      e.tempo *= 1.15;
      e.dmgScale *= 1.15;
      game.fx.spark(e.x, e.y, { count: 90, color: ['#c8452f', '#3a1010', '#ff8a3c', '#ffffff'], speedMax: 420, lifeMax: 1, sizeMax: 7 });
      game.fx.ring(e.x, e.y, 90, '#ff6b3c', 60);
      game.fx.addShake(24);
      game.fx.addFlash('#ff6b3c', 0.5);
      game.fx.text(e.x, e.y - 80, 'THE DRAGON FALLS', '#ffb347', 22);
      game.fx.text(e.x, e.y - 56, 'THRALL IS ENRAGED', '#ff5a3c', 18);
      game.audio.explode();
      // The corpse burns where it fell.
      game.zones.push(new Zone('goo', e.x, e.y, { radius: 120, life: 6, tickEvery: 0.5, damage: 3 * e.dmgScale, power: 1, hostile: true, tint: 'fire' }));
    },
  },

  /* The Divine Luminescence of Death — Judgement's light, without the mercy.
     Tighter heavies (less time to read the parry), and the Radiance: the
     whole arena floods with light except for a few pools of shadow. */
  lumen: {
    gap: [1.5, 1.2, 0.9],
    tempo: 1.15,
    moves: {
      lightLance: { id: 'lu_lance', kind: 'blue', shape: 'shot', range: 800, wind: 0.4, active: 0.06, recover: 0.28,
        damage: 12, cd: 0, count: 5, spread: 0.16, shot: { speed: 860, radius: 6, color: '#fff6d8', style: 'beam' }, sfx: 'laser' },
      radiance: { id: 'lu_radiance', kind: 'red', shape: 'flood', range: 2000, wind: 0.2, active: 0.1, recover: 0.5,
        damage: 30, cd: 0, flood: { safe: 3, safeR: 92, wind: 1.75, active: 0.35, color: '#fff6d8' } },
      halo: { id: 'lu_halo', kind: 'red', shape: 'beams', range: 900, wind: 0.1, active: 0.1, recover: 0.5,
        damage: 18, cd: 0, beams: { pattern: 'fan', count: 7, gap: 0.27, len: 900, width: 24, wind: 0.75, active: 0.3, color: '#fff1a8' } },
      judgementX: { id: 'lu_x', kind: 'red', shape: 'beams', range: 1000, wind: 0.1, active: 0.1, recover: 0.4,
        damage: 18, cd: 0, beams: { pattern: 'x', len: 1100, width: 30, wind: 0.75, active: 0.3, color: '#ffffff', effect: 'prejudice' } },
      sweep: { id: 'lu_sweep', kind: 'red', shape: 'beams', range: 900, wind: 0.1, active: 0.1, recover: 0.6,
        damage: 20, cd: 0, beams: { pattern: 'sweep', len: 1000, width: 28, wind: 0.7, active: 1.3, arc: 3.4, color: '#ffe6a8' } },
      pillars: { id: 'lu_pillars', kind: 'red', shape: 'barrage', range: 1000, wind: 0.5, active: 0.1, recover: 0.4,
        damage: 18, cd: 0, barrage: { pattern: 'scatter', count: 12, spread: 280, radius: 60, delay: [0.9, 0.06], style: 'pillar', color: '#fff1a8' },
        sfx: 'laserCharge' },
      // The heavies: shorter wind-ups than any other boss. Watch the ring.
      deathVerdict: { id: 'lu_verdict', kind: 'heavy', shape: 'melee', range: 160, reach: 150, arc: Math.PI * 2,
        wind: 0.62, active: 0.16, recover: 0.6, damage: 28, cd: 0, lunge: 0, slam: true, sfx: 'gavel' },
      lightRush: RUSH('lu_rush', 26, { wind: 0.6, chargeSpeed: 880 }),
      doubleVerdict: { id: 'lu_double', kind: 'heavy', shape: 'melee', range: 160, reach: 150, arc: Math.PI * 2,
        wind: 0.5, active: 0.16, recover: 0.45, damage: 30, cd: 0, lunge: 0, slam: true, sfx: 'gavel' },
    },
    combos: [
      ['lightLance', 'deathVerdict'],
      ['radiance', 'lightLance', 'lightRush'],
      ['halo', 'pillars', 'deathVerdict'],
      ['sweep', 'lightLance', 'deathVerdict', 'lightRush'],
      ['judgementX', 'lightLance', 'deathVerdict'],
    ],
    phase2: [['radiance', 'halo', 'deathVerdict'], ['pillars', 'judgementX', 'lightRush']],
    phase3: [['radiance', 'radiance', 'doubleVerdict', 'doubleVerdict'], ['pillars', 'sweep', 'halo', 'doubleVerdict']],
    opener: ['lightLance', 'halo'],
  },
});

Object.assign(BOSS_LINES, {
  gail: {
    intro: [
      'GAIL: Brother. Someone came all this way.',
      'GALOR: Then we owe them the ground opening up.',
    ],
    phase2: ['GAIL: Pull, Galor! PULL!', 'GALOR: The chain holds. It always holds.'],
    phase3: ['GAIL: If one of us falls, we both fall!', 'GALOR: Then do not FALL!'],
    heavy: ['The earth splits!', 'Brace yourself!', 'TOGETHER!'],
    death: ['GAIL: ...the chain... finally... slack.'],
  },
  thrall: {
    intro: [
      'You walk into Tripolisis\'s throne room uninvited.',
      'I am Thrall. Half of me is man. The other half is HUNGRY.',
    ],
    phase2: ['MY DRAGON! You will burn for that!', 'No mount. No mercy. Just the fork.'],
    phase3: ['I was a KING!', 'The fire inside me never goes out!'],
    heavy: ['Kneel!', 'Burn!', 'The fork finds you!'],
    death: ['...the kingdom... was ash... anyway.'],
  },
  luminescence: {
    intro: [
      'Judgement was mercy. I am what mercy was hiding.',
      'There are no shadows where I stand. Find one, if you can.',
    ],
    phase2: ['The light grows.', 'Your shadow is shrinking.'],
    phase3: ['ALL. IS. LIGHT.', 'There is nowhere left to stand.'],
    heavy: ['Blind!', 'Be still!', 'Absolution!'],
    death: ['...dark... at last...'],
  },
});

/* ================================================================= */
/* New attack shapes and their hazards                                */
/* ================================================================= */

/* Enemy.fireAttack looks these up by `def.shape`; `this` is the attacker. */
const ENEMY_SHAPES = {
  // Rings that roll outward from the attacker. Only a dash gets you through.
  shockwave(game, def) {
    const w = def.waves;
    for (let i = 0; i < w.count; i++) {
      game.beams.push(new Shockwave({
        x: this.x, y: this.y, delay: i * w.every, speed: w.speed, width: w.width,
        max: w.max, color: w.color, damage: def.damage * this.dmgScale, source: this,
      }));
    }
    game.fx.ring(this.x, this.y, 90, w.color, 50);
    game.fx.addShake(16);
    game.audio.explode();
  },

  // Light over the whole arena, except a few safe pools near you.
  flood(game, def, p) {
    const f = def.flood;
    const d = game.dungeon;
    const area = d.arena ? { x: d.arena.x * TILE, y: d.arena.y * TILE, w: d.arena.w * TILE, h: d.arena.h * TILE }
      : { x: p.x - 1400, y: p.y - 1400, w: 2800, h: 2800 };
    const safe = this.phase >= 3 ? Math.max(1, f.safe - 1) : f.safe;
    const pools = [];
    for (let i = 0; i < safe * 6 && pools.length < safe; i++) {
      const a = U.rand(0, Math.PI * 2), r = U.rand(150, 380);
      const x = p.x + Math.cos(a) * r, y = p.y + Math.sin(a) * r;
      if (d.isSolidAt(x, y) || x < area.x || y < area.y || x > area.x + area.w || y > area.y + area.h) continue;
      if (pools.some(o => U.dist(o.x, o.y, x, y) < f.safeR * 2.4)) continue;
      pools.push({ x, y });
    }
    if (!pools.length) pools.push({ x: p.x + 200, y: p.y });
    game.beams.push(new Flood({
      area, pools, safeR: f.safeR, wind: f.wind, active: f.active, color: f.color,
      damage: def.damage * this.dmgScale, source: this,
    }));
    game.fx.text(this.x, this.y - this.radius - 40, f.label || 'RADIANCE', f.labelColor || '#fff6d8', 22);
    game.audio.laserCharge();
  },
};

class Shockwave {
  constructor(o) {
    Object.assign(this, { t: 0, delay: 0, r: 20, speed: 420, width: 30, max: 1000, color: '#ff8a3c',
      damage: 10, hit: false, dead: false, angle: 0, len: 0 }, o);
  }

  update(dt, game) {
    this.t += dt;
    if (this.t < this.delay) return;
    this.r += this.speed * dt;
    if (this.r > this.max) { this.dead = true; return; }
    if (this.hit) return;
    const p = game.player;
    if (p.dead) return;
    const d = U.dist(this.x, this.y, p.x, p.y);
    if (Math.abs(d - this.r) > this.width / 2 + p.radius) return;
    this.hit = true;
    p.takeHit(this.damage, game, { x: this.x, y: this.y, kind: 'red', source: this.source });
  }

  draw(ctx) {
    if (this.t < this.delay) return;
    const k = 1 - this.r / this.max;
    ctx.save();
    ctx.globalAlpha = 0.25 + k * 0.6;
    ctx.strokeStyle = this.color;
    ctx.shadowBlur = 18; ctx.shadowColor = this.color;
    ctx.lineWidth = this.width;
    ctx.beginPath(); ctx.arc(this.x, this.y, this.r, 0, Math.PI * 2); ctx.stroke();
    ctx.globalAlpha = 0.6 * k + 0.2;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(this.x, this.y, this.r, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }
}

class Flood {
  constructor(o) {
    Object.assign(this, { t: 0, wind: 1.7, active: 0.35, safeR: 90, pools: [], damage: 20,
      color: '#fff6d8', hit: false, dead: false, angle: 0, len: 0 }, o);
    this.x = this.area.x + this.area.w / 2;
    this.y = this.area.y + this.area.h / 2;
  }

  update(dt, game) {
    this.t += dt;
    if (this.t >= this.wind + this.active) { this.dead = true; return; }
    if (this.t < this.wind || this.hit) return;
    if (!this.fired) { this.fired = true; game.fx.addFlash(this.color, 0.45); game.fx.addShake(14); game.audio.beam(); }
    const p = game.player;
    if (p.dead) return;
    const a = this.area;
    if (p.x < a.x || p.y < a.y || p.x > a.x + a.w || p.y > a.y + a.h) return;
    if (this.pools.some(o => U.dist(o.x, o.y, p.x, p.y) < this.safeR - p.radius * 0.4)) return;
    this.hit = true;
    p.takeHit(this.damage, game, { x: p.x, y: p.y - 10, kind: 'red', source: this.source });
  }

  draw(ctx) {
    const a = this.area;
    const live = this.t >= this.wind;
    const k = U.clamp(this.t / this.wind, 0, 1);
    ctx.save();
    ctx.beginPath();
    ctx.rect(a.x, a.y, a.w, a.h);
    for (const o of this.pools) { ctx.moveTo(o.x + this.safeR, o.y); ctx.arc(o.x, o.y, this.safeR, 0, Math.PI * 2, true); }
    ctx.fillStyle = this.color;
    ctx.globalAlpha = live ? 0.82 : 0.06 + k * 0.28;
    ctx.fill('evenodd');
    // The pools of shadow: ringed, so they read against the glare.
    ctx.globalAlpha = live ? 0.9 : 0.5 + k * 0.5;
    ctx.strokeStyle = live ? '#ffffff' : '#3a3020';
    ctx.lineWidth = 3;
    ctx.setLineDash(live ? [] : [10, 8]);
    for (const o of this.pools) { ctx.beginPath(); ctx.arc(o.x, o.y, this.safeR, 0, Math.PI * 2); ctx.stroke(); }
    ctx.restore();
  }
}

/* ================================================================= */
/* Art                                                                */
/* ================================================================= */

Object.assign(Art.enemy, {
  // Gail: the big brother, a slab of a man, the chain wrapped round one fist.
  // Update 5.0: on the rig — the chain fist is his near hand.
  gail(ctx, e, s) {
    const r = s.r, F = Art.fig;
    const spin = e.atk && e.atk.def.spin && e.atk.phase === 'active';
    if (spin) ctx.rotate(s.time * 22);
    F.begin(ctx, e, s, Art.figs.slab, s.dark, '#d8b890', s.dark);
    F.body();
    const reach = r * (0.95 + s.pose.tell * 0.45);
    F.hold(1, reach, r * 0.08);
    F.hold(0, -r * 0.75, r * 0.15 + s.gait.cycle * r * 0.08);
    F.draw(ctx, e, s, Art.torso.gail);
    ctx.strokeStyle = '#8a8f9a'; ctx.lineWidth = 3;
    const L = F.R.arm[1];
    for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.ellipse(L.ex - i * 5, L.ey, 4, 6, 0.6, 0, Math.PI * 2); ctx.stroke(); }
  },

  // Galor: leaner, quicker, a hand-axe in each fist.
  galor(ctx, e, s) {
    const r = s.r, F = Art.fig;
    const spin = e.atk && e.atk.def.spin && e.atk.phase === 'active';
    if (spin) ctx.rotate(s.time * 26);
    F.begin(ctx, e, s, Art.figs.lean, s.dark, '#d8b890', s.dark);
    F.body();
    const hx = r * (0.85 + s.pose.tell * 0.4);
    F.hold(1, hx, r * 0.45);
    F.hold(0, hx, -r * 0.45);
    F.draw(ctx, e, s, Art.torso.galor);
    for (let i = 0; i < 2; i++) {
      const L = F.R.arm[i];
      const ax = L.ex, ay = L.ey;
      ctx.fillStyle = '#6b5a48'; ctx.fillRect(ax - 2, ay - r * 0.6, 4, r * 0.6);
      ctx.fillStyle = '#c8ccd4';
      ctx.beginPath(); ctx.moveTo(ax, ay - r * 0.6); ctx.lineTo(ax + r * 0.36, ay - r * 0.48); ctx.lineTo(ax, ay - r * 0.3); ctx.fill();
    }
    F.fist(ctx, 1, '#d8b890');
  },

  // Thrall: on the dragon until the dragon dies, then a horned, half-red
  // demon-man with a pitchfork.
  thrall(ctx, e, s) {
    const r = s.r, t = s.time;
    if (e.mounted) {
      // The dragon: long body, beating wings, a neck that rears on the wind-up.
      // Update 5.0: the whole beast rises on each downbeat.
      const beat = Math.sin(t * 7) * 0.5;
      ctx.translate(0, -Math.cos(t * 7) * r * 0.06);
      ctx.fillStyle = '#5a1a12';
      for (let side = -1; side <= 1; side += 2) {
        ctx.beginPath();
        ctx.moveTo(-r * 0.2, 0);
        ctx.lineTo(-r * 0.6, side * r * (1.5 + beat));
        ctx.lineTo(r * 0.5, side * r * (1.2 + beat * 0.6));
        ctx.closePath(); ctx.fill();
      }
      Art.blob(ctx, -r * 0.1, 0, r * 0.95, r * 0.55, e.flash > 0 ? '#ffffff' : '#8a2a1a');
      ctx.strokeStyle = '#8a2a1a'; ctx.lineWidth = r * 0.22; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-r * 0.9, 0); ctx.quadraticCurveTo(-r * 1.5, Math.sin(t * 3) * r * 0.4, -r * 1.9, r * 0.2); ctx.stroke();
      const rear = s.pose.tell * r * 0.35;
      ctx.beginPath(); ctx.moveTo(r * 0.6, 0); ctx.lineTo(r * 1.15, -r * 0.3 - rear); ctx.stroke();
      Art.blob(ctx, r * 1.3, -r * 0.36 - rear, r * 0.3, r * 0.22, '#9a3a22');
      Art.eyes(ctx, r * 1.36, -r * 0.46 - rear, 3, 3, '#ffd479');
      if (e.atk && e.atk.def.trail && e.atk.phase === 'active') {
        ctx.fillStyle = 'rgba(255,138,60,.8)';
        for (let i = 0; i < 5; i++) Art.blob(ctx, r * (1.6 + i * 0.25), -r * 0.36 - rear + Math.sin(t * 30 + i) * 6, r * (0.14 + i * 0.05), r * (0.1 + i * 0.04), i % 2 ? '#ffd479' : '#ff6b3c');
      }
      // Thrall in the saddle.
      ctx.translate(0, -r * 0.5);
      ctx.fillStyle = s.body; ctx.fillRect(-r * 0.2, -r * 0.42, r * 0.4, r * 0.5);
      Art.blob(ctx, 0, -r * 0.58, r * 0.17, r * 0.17, '#d8a080');
      ctx.fillStyle = '#2a0a0a';
      ctx.beginPath(); ctx.moveTo(-r * 0.12, -r * 0.7); ctx.lineTo(-r * 0.2, -r * 0.92); ctx.lineTo(-r * 0.02, -r * 0.72); ctx.fill();
      ctx.beginPath(); ctx.moveTo(r * 0.12, -r * 0.7); ctx.lineTo(r * 0.2, -r * 0.92); ctx.lineTo(r * 0.02, -r * 0.72); ctx.fill();
      ctx.strokeStyle = '#3a3a3a'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-r * 0.1, -r * 0.2); ctx.lineTo(r * 0.75, -r * 0.6); ctx.stroke();
      return;
    }
    // On foot, on the rig: both hands on the pitchfork, levelled on the wind-up.
    const F = Art.fig;
    const lift = e.atk && e.atk.phase === 'wind' ? -0.5 : 0;
    F.begin(ctx, e, s, Art.figs.lean, '#5a1a12', '#c89070', '#2a0a0a');
    F.body();
    const c = Math.cos(lift), sn = Math.sin(lift);
    F.hold(1, r * 0.5 + c * r * 0.15, sn * r * 0.15);
    F.hold(0, r * 0.5 + c * r * 0.75, sn * r * 0.75);
    F.draw(ctx, e, s, Art.torso.thrall);
    ctx.save();
    ctx.translate(r * 0.5, 0); ctx.rotate(lift);
    ctx.fillStyle = '#3a3a3a'; ctx.fillRect(-r * 0.4, -2.5, r * 2.0, 5);
    ctx.fillStyle = '#8a8f9a';
    for (let o = -1; o <= 1; o++) ctx.fillRect(r * 1.55, o * r * 0.22 - 2, r * 0.42, 4);
    ctx.fillRect(r * 1.52, -r * 0.24, 4, r * 0.48);
    ctx.restore();
    F.fist(ctx, 1, '#c89070');
  },

  // The Luminescence: a robed skull wreathed in halos and wings of light.
  // Update 5.0: arms of light reach to the two hands; under the robe it
  // walks.
  luminescence(ctx, e, s) {
    const r = s.r, t = s.time, F = Art.fig;
    ctx.save();
    ctx.globalAlpha = 0.5 + Math.sin(t * 4) * 0.15;
    ctx.fillStyle = '#fff1a8';
    for (let i = 0; i < 6; i++) {
      for (let side = -1; side <= 1; side += 2) {
        const a = -Math.PI / 2 + side * (0.6 + i * 0.22) + Math.sin(t * 2 + i) * 0.05;
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.3);
        ctx.lineTo(Math.cos(a - 0.06) * r * (2.4 - i * 0.18), -r * 0.3 + Math.sin(a - 0.06) * r * (2.4 - i * 0.18));
        ctx.lineTo(Math.cos(a + 0.06) * r * (2.4 - i * 0.18), -r * 0.3 + Math.sin(a + 0.06) * r * (2.4 - i * 0.18));
        ctx.closePath(); ctx.fill();
      }
    }
    ctx.restore();
    // Two hands of light, lifted on the wind-up (one each side, as before:
    // the near hand on the facing side).
    const lift = e.atk && e.atk.phase === 'wind' ? -r * 0.6 * s.pose.tell : 0;
    F.begin(ctx, e, s, Art.figs.robed, '#fff1a8', '#fff6d8', '#d8d0bc');
    F.body();
    F.hold(1, r * 1.05, r * 0.1 + lift);
    F.hold(0, -r * 1.05, r * 0.1 + lift);
    ctx.globalAlpha = 0.95;
    F.draw(ctx, e, s, Art.torso.luminescence);
    for (let i = 0; i < 2; i++) F.fist(ctx, i, '#fff6d8', r * 0.26);
    ctx.globalAlpha = 1;
  },
});

/* Update 5.0: the bosses' bodies, in the rig's leaning frame. */
Object.assign(Art.torso, {
  gail(ctx, e, s) {
    const r = s.r;
    Art.blob(ctx, 0, 0, r * 0.82, r * 0.75, s.body);
    ctx.fillStyle = s.dark; ctx.fillRect(-r * 0.82, -r * 0.1, r * 1.64, r * 0.22);   // belt
    Art.blob(ctx, 0, -r * 0.88, r * 0.4, r * 0.38, '#d8b890');
    Art.eyes(ctx, r * 0.08, -r * 0.94, 5, 4, '#2a1a0a');
    ctx.fillStyle = '#5a3a1a'; ctx.fillRect(-r * 0.34, -r * 1.22, r * 0.68, r * 0.16);  // brow band
  },
  galor(ctx, e, s) {
    const r = s.r;
    ctx.fillStyle = s.body; ctx.fillRect(-r * 0.6, -r * 0.7, r * 1.2, r * 1.25);
    Art.blob(ctx, 0, -r * 0.98, r * 0.4, r * 0.4, '#d8b890');
    Art.eyes(ctx, r * 0.08, -r * 1.04, 4, 3.4, '#2a1a0a');
  },
  thrall(ctx, e, s) {
    const r = s.r, t = s.time;
    ctx.fillStyle = '#d8a080'; ctx.fillRect(-r * 0.55, -r * 0.7, r * 0.55, r * 1.25);   // the human half
    ctx.fillStyle = e.flash > 0 ? '#ffffff' : '#c8452f'; ctx.fillRect(0, -r * 0.7, r * 0.55, r * 1.25);   // the demon half
    Art.blob(ctx, 0, -r * 0.98, r * 0.42, r * 0.42, '#c89070');
    ctx.fillStyle = '#c8452f';
    ctx.beginPath(); ctx.arc(0, -r * 0.98, r * 0.42, -Math.PI / 2, Math.PI / 2); ctx.fill();
    ctx.fillStyle = '#1a0606';
    for (let side = -1; side <= 1; side += 2) {
      ctx.beginPath(); ctx.moveTo(side * r * 0.24, -r * 1.3); ctx.lineTo(side * r * 0.52, -r * 1.78); ctx.lineTo(side * r * 0.06, -r * 1.36); ctx.fill();
    }
    Art.eyes(ctx, r * 0.1, -r * 1.06, 5, 3.6, '#ffd479');
    // Enraged: he burns.
    ctx.globalAlpha = 0.35 + Math.sin(t * 9) * 0.15;
    Art.blob(ctx, 0, -r * 0.2, r * 1.1, r * 1.2, '#ff6b3c');
    ctx.globalAlpha = 1;
  },
  luminescence(ctx, e, s) {
    const r = s.r, t = s.time;
    ctx.fillStyle = e.flash > 0 ? '#ffffff' : '#f4ecd8';
    ctx.beginPath();
    ctx.moveTo(-r * 0.5, -r * 0.5); ctx.lineTo(r * 0.5, -r * 0.5);
    ctx.lineTo(r * 0.85, r * 1.0); ctx.lineTo(-r * 0.85, r * 1.0);
    ctx.closePath(); ctx.fill();
    Art.blob(ctx, 0, -r * 0.82, r * 0.42, r * 0.44, '#fffaf0');
    ctx.fillStyle = '#1a1408';
    Art.blob(ctx, -r * 0.15, -r * 0.86, r * 0.1, r * 0.12, '#1a1408');
    Art.blob(ctx, r * 0.15, -r * 0.86, r * 0.1, r * 0.12, '#1a1408');
    ctx.fillRect(-r * 0.16, -r * 0.62, r * 0.32, r * 0.06);
    for (let k = 0; k < 3; k++) {
      ctx.globalAlpha = 0.7 - k * 0.18;
      ctx.strokeStyle = '#ffd479'; ctx.lineWidth = 3 - k * 0.6;
      ctx.shadowBlur = 16; ctx.shadowColor = '#fff1a8';
      ctx.beginPath(); ctx.ellipse(0, -r * (1.45 + k * 0.28), r * (0.55 + k * 0.18), r * (0.16 + k * 0.05), Math.sin(t * 1.5 + k) * 0.2, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 0.95;
  },
});

/* Under the bodies: the chain between the Twin Brothers. */
Art.underlay = function (ctx, game) {
  for (const e of game.enemies) {
    if (e.dead || !e.twin || e.linkTo || e.twin.dead) continue;
    const o = e.twin;
    const d = U.dist(e.x, e.y, o.x, o.y);
    const sag = Math.max(0, 260 - d) * 0.25;
    const mx = (e.x + o.x) / 2, my = (e.y + o.y) / 2 + sag;
    ctx.save();
    ctx.strokeStyle = '#8a8f9a';
    ctx.lineWidth = 2.5;
    const links = Math.max(6, Math.floor(d / 16));
    for (let i = 0; i <= links; i++) {
      const k = i / links;
      const x = (1 - k) * (1 - k) * e.x + 2 * (1 - k) * k * mx + k * k * o.x;
      const y = (1 - k) * (1 - k) * e.y + 2 * (1 - k) * k * my + k * k * o.y;
      ctx.beginPath(); ctx.ellipse(x, y, 4.5, 3, i % 2 ? 0 : Math.PI / 2, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.restore();
  }
};
