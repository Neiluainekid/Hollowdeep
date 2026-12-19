/* Update 5.0 — boss and miniboss openings.

   The first time a save meets a boss or miniboss TYPE it plays a ~15 second
   opening: the camera finds it, it makes its entrance, the bars come down,
   its name card rises, it speaks, and it shows off one signature attack
   into an empty corner of the room. Every later meeting of the same type
   plays the short intro of Update 3.0. Both are the same thing underneath —
   a timeline of beats, played by `Cinematic`.

   A script is DATA. `Cinematics.full` builds the 15 s template from the
   name, epithet, intro lines (BOSS_LINES) and a signature move; a type with
   an entry in CINE_SCRIPTS picks its own entrance, move, accent colour and
   adds its own beats on top. Every boss and miniboss without one still gets
   the template, so nothing is left without an opening.

   Beats, `at` in seconds from the start:
     camera      { cam: 'boss'|'player'|'mid'|'spot'|'twin', zoom, rate }
                 the camera's target from `at` until the next camera beat
     entrance    { entrance: true, dur }  the boss arrives (CINE_ENTRANCES)
     card        { card: true, dur }      name, epithet
     line        { line: i, dur }         one intro line, typed out
     show        { show: true, dur }      the signature move, fired at nothing
     one-shots   { shake } { flash, amount } { sting } { rumble } { roar }
                 { burst: colour, count } { sfx: audio method }

   What a cinematic may touch: the camera, fx, sound, and the boss's pose
   (`e.cinePose`, plus a borrowed `e.atk` for the showcase). It puts the
   boss back where it stood with its attack state cleared when it ends.
   Nothing in it can deal damage — the showcase is drawn, never spawned —
   and the world does not tick while it plays. */
'use strict';

const CINE = {
  FULL: 15,               // the first meeting, in seconds (at least)
  SHORT_BASE: 2.2,        // later meetings: Update 3.0's length...
  SHORT_LINE: 1.9,        // ...plus this per line
  SKIP_TAIL: 0.35,        // a skip jumps to this close to the end
  RETURN: 0.6,            // the camera heads back to you this long before the end
  BAR: 0.12,              // letterbox height, as a share of the screen
  BAR_IN: 0.5, BAR_OUT: 0.4,
  CARD_IN: 0.6, CARD_OUT: 0.4,
  TYPE_RATE: 40,          // dialogue characters a second
  LINE_MIN: 1.9,          // no line is on screen for less than this
  WAKE_RANGE: 950,        // a placed miniboss this close that has seen you gets its opening
  SHOW_DIST: 240,         // how far from the boss the empty showcase spot is
  SHOW_WIND: 1.0,         // showcase clock: wind-up...
  SHOW_ACTIVE: 0.5,       // ...the blow (the rest of the beat is recovery)
  LAND_HEIGHT: 560,       // a 'land' entrance falls from this high
  LAND_FALL: 0.7,         // share of the entrance spent falling
  FLY_DIST: 760,          // a 'flyin' entrance starts this far off
  EMIT: 28,               // entrance particles a second
  KEYS: ['KeyE', 'Space', 'Enter', 'Escape'],
  HINT: 'E · SPACE · ENTER · ESC — skip',
};

/* How each entrance poses the boss. `k` runs 0 → 1 over the entrance beat
   (0 before it starts, so the boss is not there yet). The pose is
   { dx, dy, sx, sy, alpha }, applied about the boss's feet when drawn. */
const CINE_ENTRANCES = {
  // Up out of the floor (Update 3.0's intro, for everyone now).
  rise(k, pose) {
    const s = 1 - (1 - k) * (1 - k);
    pose.sx = 0.4 + s * 0.6; pose.sy = Math.max(0.02, s); pose.alpha = 0.3 + s * 0.7;
  },
  // Down from above, a hard landing, a squash.
  land(k, pose) {
    const f = Math.min(1, k / CINE.LAND_FALL);
    pose.dy = -CINE.LAND_HEIGHT * (1 - f * f);
    if (k > CINE.LAND_FALL) {
      const q = Math.sin(Math.PI * (k - CINE.LAND_FALL) / (1 - CINE.LAND_FALL));
      pose.sx = 1 + 0.18 * q; pose.sy = 1 - 0.18 * q;
    }
  },
  // Already here: it gathers itself, swelling with each pulse.
  power(k, pose) {
    const q = 0.04 * k * Math.sin(k * 22);
    pose.sx = 1 + q; pose.sy = 1 + q;
    pose.alpha = 0.55 + 0.45 * k;
  },
  // Out of nothing, flickering.
  materialize(k, pose) {
    pose.alpha = k >= 1 ? 1 : k * (0.55 + 0.45 * Math.abs(Math.sin(k * 31)));
  },
  // In from beyond the room (angle set by the cinematic, away from you).
  flyin(k, pose, c) {
    const e = 1 - Math.pow(1 - k, 3);
    pose.dx = -Math.cos(c.flyAngle) * CINE.FLY_DIST * (1 - e);
    pose.dy = -Math.sin(c.flyAngle) * CINE.FLY_DIST * (1 - e) - 160 * (1 - e);
  },
};

/* Bespoke openings. Anything left out comes from the template. */
const CINE_SCRIPTS = {
  flowery: {
    entrance: 'rise', move: 'vineSnare', accent: '#7fd66a',
    beats: [
      { at: 1.9, burst: ['#ff9ad6', '#ffc4e6', '#a8e063'], count: 40 },
      { at: 2.6, sfx: 'vine' }, { at: 3.4, sfx: 'vine' },
      { at: 9.5, burst: ['#ff9ad6', '#ffc4e6'], count: 26 },
    ],
  },
  sungod: {
    entrance: 'land', move: 'laserPillars', accent: '#ffc24d',
    beats: [
      { at: 1.6, flash: '#ffd27a', amount: 0.35 }, { at: 1.7, sfx: 'laserCharge' },
      { at: 4.25, burst: ['#ffd27a', '#ffffff', '#ffb347'], count: 50 },
      { at: 9.4, flash: '#ffd27a', amount: 0.25 },
    ],
  },
  judgement: {
    entrance: 'land', move: 'prejudice', accent: '#e8e2d4',
    beats: [
      { at: 3.6, sfx: 'gavel' }, { at: 4.2, sfx: 'gavel' },
      { at: 9.6, sfx: 'gavel' },
    ],
  },
  colonel: {
    entrance: 'power', move: 'airstrike', accent: '#c4e86b',
    beats: [
      { at: 2.0, sfx: 'rifle' }, { at: 2.5, sfx: 'rifle' }, { at: 3.0, sfx: 'rifle' },
      { at: 9.5, sfx: 'groan' },
    ],
  },
  judgement2: {
    entrance: 'land', move: 'prejudiceFan', accent: '#ffe6a8',
    beats: [
      { at: 1.6, flash: '#ffe6a8', amount: 0.3 }, { at: 3.4, sfx: 'gavel' }, { at: 3.8, sfx: 'gavel' },
      { at: 4.25, burst: ['#ffe6a8', '#c8452f', '#ffffff'], count: 50 },
    ],
  },
  gail: {
    // The brothers: the camera visits Galor too.
    entrance: 'rise', move: 'earthquake', accent: '#d8a66a',
    beats: [
      { at: 9.3, cam: 'twin', zoom: 1.35, rate: 0.06 },
      { at: 9.6, sfx: 'gavel' },
    ],
  },
  thrall: {
    entrance: 'land', move: 'superSlam', accent: '#ff8a3c',
    beats: [
      { at: 1.7, sfx: 'flame' }, { at: 2.4, sfx: 'flame' },
      { at: 4.25, burst: ['#ff5a3c', '#ff8a3c', '#ffd479'], count: 56 },
    ],
  },
  luminescence: {
    entrance: 'materialize', move: 'halo', accent: '#fff6d8',
    beats: [
      { at: 1.6, sfx: 'ward' }, { at: 4.2, flash: '#ffffff', amount: 0.6 },
      { at: 4.25, burst: ['#ffffff', '#fff1a8'], count: 60 },
    ],
  },
  gunship: {
    entrance: 'flyin', move: 'hellfire',
    beats: [{ at: 1.6, sfx: 'engine' }, { at: 2.8, sfx: 'engine' }, { at: 4.0, sfx: 'engine' }],
  },
  battleship: { entrance: 'power', move: 'broadside', beats: [{ at: 2.2, sfx: 'cannon' }] },
  exo: { entrance: 'land', move: 'railgun', beats: [{ at: 1.8, sfx: 'engine' }] },
};

const Cinematics = {
  ease(k) { return 1 - (1 - k) * (1 - k); },

  // Its kit: a named boss's lives in BOSS_KITS by palette, a miniboss's on its def.
  kit(e) {
    return (e.def.palette && typeof BOSS_KITS !== 'undefined' && BOSS_KITS[e.def.palette]) || e.def;
  },

  /* The move it shows off: the script's pick, else the HEAVY that ends its
     first combo, else any heavy it has, else the generic slam. */
  signature(e, id) {
    const kit = Cinematics.kit(e);
    const moves = kit.moves || {};
    if (id && moves[id]) return moves[id];
    const combo = (kit.combos && kit.combos[0]) || (kit.phasePools && kit.phasePools[0] && kit.phasePools[0][0]);
    const last = combo && moves[combo[combo.length - 1]];
    if (last) return last;
    return Object.values(moves).find(m => m.kind === 'heavy') || BOSS_MOVES.heavySmash;
  },

  entranceFor(e, script) {
    if (script.entrance && CINE_ENTRANCES[script.entrance]) return script.entrance;
    const d = e.def;
    if (d.flying) return 'flyin';
    if (d.ghost || d.moveStyle === 'blink') return 'materialize';
    if (d.vehicle || d.moveStyle === 'anchored') return 'power';
    if (d.radius >= 34) return 'land';
    return 'rise';
  },

  /* The ~15 s opening. Times are tuned so the card, the lines and the
     showcase each get the screen to themselves. */
  full(c, script) {
    const n = c.lines.length;
    const lineAt = 6.9;
    const lineDur = Math.max(CINE.LINE_MIN, 4.2 / n);
    const showAt = Math.max(10.6, lineAt + n * lineDur - 0.4);
    const showDur = 2.4;
    const dur = Math.max(CINE.FULL, showAt + showDur + 2.0);
    const col = c.accent;
    const beats = [
      { at: 0, cam: 'mid', zoom: 1, rate: 0.05 },
      { at: 0.1, rumble: true }, { at: 0.1, shake: 6 },
      { at: 1.3, cam: 'boss', zoom: 1.3, rate: 0.045 },
      { at: 1.7, entrance: true, dur: 2.5 },
      { at: 4.2, shake: 18 }, { at: 4.2, flash: col, amount: 0.45 }, { at: 4.2, sting: true },
      { at: 4.2, burst: [col, '#ffffff'], count: 36 },
      { at: 4.6, card: true, dur: 4.6 },
      { at: 5.0, cam: 'boss', zoom: 1.5, rate: 0.02 },
      { at: showAt - 0.3, cam: 'spot', zoom: 1.15, rate: 0.06 },
      { at: showAt, show: true, dur: showDur },
      { at: showAt + showDur, cam: 'boss', zoom: 1.35, rate: 0.06 },
      { at: showAt + showDur + 0.2, roar: true }, { at: showAt + showDur + 0.2, shake: 10 },
      { at: showAt + showDur + 0.2, burst: [col, '#ffffff'], count: 28 },
      { at: dur - CINE.RETURN - 0.2, cam: 'player', zoom: 1, rate: 0.09 },
    ];
    c.lines.forEach((_, i) => beats.push({ at: lineAt + i * lineDur, line: i, dur: lineDur }));
    for (const b of script.beats || []) beats.push(b);
    return { beats, dur };
  },

  // Update 3.0's intro, as a script: it rises, the card, the lines, done.
  short(c) {
    const n = c.lines.length;
    const dur = CINE.SHORT_BASE + n * CINE.SHORT_LINE;
    const beats = [
      { at: 0, cam: 'boss', zoom: 1, rate: 0.09 },
      { at: 0, shake: 12 }, { at: 0, growl: true }, { at: 0, roar: true },
      { at: 0, entrance: true, dur: 1.1 },
      { at: 0.5, card: true, dur: dur - 0.5 },
      { at: dur - CINE.RETURN, cam: 'player', zoom: 1, rate: 0.09 },
    ];
    c.lines.forEach((_, i) => beats.push({ at: 1.2 + i * CINE.SHORT_LINE, line: i, dur: CINE.SHORT_LINE }));
    return { beats, dur };
  },
};

class Cinematic {
  constructor(game, boss, full) {
    const script = (full && CINE_SCRIPTS[boss.type]) || {};
    this.boss = boss;
    this.full = full;
    this.t = 0;
    this.done = false;
    this.lines = (BOSS_LINES[boss.type] || {}).intro || ['...'];
    this.name = boss.titleName || boss.def.name;
    this.epithet = boss.def.title || '';
    this.kicker = boss.def.boss ? 'BOSS' : boss.purpleGuard ? 'PURPLE SHRINE KEEPER'
      : boss.corruptGuard ? 'CORRUPTED SHRINE KEEPER' : 'MINIBOSS';
    this.accent = script.accent || boss.def.color;
    this.home = { x: boss.x, y: boss.y };
    this.entrance = full ? Cinematics.entranceFor(boss, script) : 'rise';
    const p = game.player;
    const away = U.angle(p.x, p.y, boss.x, boss.y);
    this.flyAngle = away + Math.PI;   // flies in from the far side, toward you
    this.emitAcc = 0;
    this.landed = false;
    this.shown = false;
    this.marks = [];

    if (full) {
      this.move = Cinematics.signature(boss, script.move);
      // An empty bit of floor off to one side, away from you.
      const side = away + (Math.random() < 0.5 ? 0.95 : -0.95);
      this.spot = game.safeSpawnNear(boss.x, boss.y, CINE.SHOW_DIST, side, 16);
      this.showAngle = U.angle(boss.x, boss.y, this.spot.x, this.spot.y);
      this.marks = this.planMarks();
    }
    const plan = full ? Cinematics.full(this, script) : Cinematics.short(this);
    this.dur = plan.dur;
    this.beats = plan.beats.sort((a, b) => a.at - b.at);
    this.fired = new Set();
    this.cam = this.beats.find(b => b.cam);
    this.pose = { dx: 0, dy: 0, sx: 1, sy: 1, alpha: 1 };
    boss.cinePose = this.pose;
    this.applyPose(game);
  }

  /* Where a barrage or impact showcase lands, worked out once (drawn
     every frame, so it must not reroll). */
  planMarks() {
    const m = this.move, b = m.barrage;
    const out = [];
    if (b) {
      const n = Math.min(b.count || 6, 14);
      for (let i = 0; i < n; i++) {
        let x = this.spot.x, y = this.spot.y;
        if (b.pattern === 'line' || b.pattern === 'carpet') {
          const d = (b.start || 40) + i * (b.step || 60);
          x = this.home.x + Math.cos(this.showAngle) * d; y = this.home.y + Math.sin(this.showAngle) * d;
        } else if (b.pattern === 'circle' || b.pattern === 'ringSelf') {
          const o = b.pattern === 'ringSelf' ? this.home : this.spot;
          const a = (i / n) * Math.PI * 2;
          x = o.x + Math.cos(a) * (b.spread || 120); y = o.y + Math.sin(a) * (b.spread || 120);
        } else {
          const a = U.rand(0, Math.PI * 2), r = U.rand(0, b.spread || 160) * 0.6;
          x += Math.cos(a) * r; y += Math.sin(a) * r;
        }
        out.push({ x, y, r: b.radius || 60 });
      }
    } else if (m.shape === 'impact' || m.shape === 'mine') {
      out.push({ x: this.spot.x, y: this.spot.y, r: m.impactRadius || 90 });
    }
    return out;
  }

  get color() {
    const m = this.move;
    if (!m) return this.accent;
    return m.color || (m.shot && m.shot.color) || (m.beams && m.beams.color) || (m.barrage && m.barrage.color)
      || (m.waves && m.waves.color) || (m.flood && m.flood.color) || m.impactColor
      || (m.kind === 'heavy' ? '#ffd479' : this.accent);
  }

  skip() {
    if (this.t >= this.dur - CINE.SKIP_TAIL) return;
    this.t = this.dur - CINE.SKIP_TAIL;
    // Nothing between here and there goes off all at once.
    for (const b of this.beats) if (b.at <= this.t) this.fired.add(b);
    this.cam = this.beats.filter(b => b.cam && b.at <= this.t).pop() || this.cam;
  }

  // Where the camera's current beat points.
  focus(game) {
    const b = this.boss, p = game.player, h = this.home;
    switch (this.cam.cam) {
      case 'player': return p;
      case 'mid': return { x: (p.x + h.x) / 2, y: (p.y + h.y) / 2 };
      case 'spot': return this.spot ? { x: (h.x + this.spot.x) / 2, y: (h.y + this.spot.y) / 2 } : h;
      case 'twin': return b.twin && !b.twin.dead ? b.twin : h;
      default: return h;
    }
  }

  update(dt, game) {
    this.t += dt;
    for (const b of this.beats) {
      if (b.at > this.t) break;
      if (b.cam) this.cam = b;
      if (this.fired.has(b)) continue;
      this.fired.add(b);
      this.oneShot(b, game);
    }
    const f = this.focus(game);
    const rate = this.cam.rate || 0.09;
    game.cam.x = U.damp(game.cam.x, f.x - game.vw / 2, rate, dt);
    game.cam.y = U.damp(game.cam.y, f.y - game.vh / 2, rate, dt);
    game.camZoom = U.damp(game.camZoom, this.cam.zoom || 1, rate, dt);
    this.applyPose(game, dt);
    if (this.t >= this.dur) this.done = true;
  }

  oneShot(b, game) {
    const e = this.boss, fx = game.fx, au = game.audio;
    if (b.shake) fx.addShake(b.shake);
    if (b.flash) fx.addFlash(b.flash, b.amount || 0.4);
    if (b.sting) au.sting();
    if (b.rumble) au.rumble();
    if (b.roar) au.roar();
    if (b.growl) au.blip(55, 1.2, 0.2, 'sawtooth');
    if (b.sfx && typeof au[b.sfx] === 'function') au[b.sfx]();
    if (b.burst) {
      fx.spark(this.home.x, this.home.y, {
        count: b.count || 30, color: b.burst, speedMin: 80, speedMax: 340, lifeMax: 0.9, sizeMax: 5,
      });
      fx.ring(this.home.x, this.home.y, e.radius * 1.6, Array.isArray(b.burst) ? b.burst[0] : b.burst, 36);
    }
  }

  beat(key) {
    for (const b of this.beats) if (b[key] !== undefined && this.t >= b.at && this.t < b.at + b.dur) return b;
    return null;
  }

  progress(key) {
    const b = this.beats.find(x => x[key] !== undefined);
    return b ? U.clamp((this.t - b.at) / b.dur, 0, 1) : 1;
  }

  /* The boss's pose this frame: its entrance, then (in the showcase) the
     borrowed attack that drives Art.pose and the telegraph ring. */
  applyPose(game, dt = 0) {
    const e = this.boss, pose = this.pose;
    pose.dx = 0; pose.dy = 0; pose.sx = 1; pose.sy = 1; pose.alpha = 1;
    const k = this.progress('entrance');
    CINE_ENTRANCES[this.entrance](k, pose, this);
    if (k > 0 && k < 1) this.emit(game, dt, k);
    if (this.entrance === 'land' && !this.landed && k >= CINE.LAND_FALL) {
      this.landed = true;
      game.fx.addShake(16);
      game.fx.ring(this.home.x, this.home.y + e.radius * 0.6, e.radius * 2.4, '#d8cfc0', 40);
      game.fx.spark(this.home.x, this.home.y + e.radius * 0.6, {
        count: 34, color: ['#8a7f70', '#d8cfc0', this.accent], speedMin: 90, speedMax: 320, lifeMax: 0.8, sizeMax: 5, drag: 0.86,
      });
      game.audio.cannon();
    }

    const show = this.beat('show');
    if (!show) { if (e.atk && e.atk.cine) e.atk = null; return; }
    const m = this.move, u = this.t - show.at;
    const W = CINE.SHOW_WIND, A = CINE.SHOW_ACTIVE, R = Math.max(0.1, show.dur - W - A);
    let t, phase;
    if (u < W) { t = m.wind * (u / W); phase = 'wind'; }
    else if (u < W + A) { t = m.wind + m.active * ((u - W) / A); phase = 'active'; }
    else { t = m.wind + m.active + m.recover * Math.min(1, (u - W - A) / R); phase = 'recover'; }
    e.atk = { def: m, t, phase, angle: this.showAngle, fired: true, hit: true, target: null, cine: true };
    e.face = this.showAngle;
    if (phase !== 'wind' && !this.shown) { this.shown = true; this.fire(game); }

    // Bodies that travel with the blow: a charge runs out and walks back,
    // a lunge steps in, a leap goes up and over.
    const reach = Math.max(0, U.dist(this.home.x, this.home.y, this.spot.x, this.spot.y) - e.radius);
    let along = 0;
    if (m.shape === 'charge') {
      along = phase === 'active' ? reach * Cinematics.ease((u - W) / A)
        : phase === 'recover' ? reach * (1 - Cinematics.ease(Math.min(1, (u - W - A) / R))) : 0;
    } else if (m.shape === 'leap') {
      const q = phase === 'active' ? (u - W) / A : 0;
      along = reach * 0.6 * Math.sin(Math.PI * q);
      pose.dy -= 120 * Math.sin(Math.PI * q);
    } else if (m.shape === 'melee' && m.lunge) {
      along = phase === 'active' ? Math.min(60, m.lunge * 0.15) * Math.sin(Math.PI * (u - W) / A) : 0;
    }
    pose.dx += Math.cos(this.showAngle) * along;
    pose.dy += Math.sin(this.showAngle) * along;
  }

  // Entrance dust, embers or sparkles, depending on how it arrives.
  emit(game, dt, k) {
    this.emitAcc += dt * CINE.EMIT;
    const e = this.boss, h = this.home;
    while (this.emitAcc >= 1) {
      this.emitAcc -= 1;
      const a = U.rand(0, Math.PI * 2);
      if (this.entrance === 'power') {
        const r = e.radius * 2.6;
        game.fx.particles.push({
          x: h.x + Math.cos(a) * r, y: h.y + Math.sin(a) * r, vx: -Math.cos(a) * r * 2.2, vy: -Math.sin(a) * r * 2.2,
          life: 0.4, maxLife: 0.4, size: 3, color: this.accent, drag: 0.92, gravity: 0, glow: true,
        });
      } else if (this.entrance === 'materialize') {
        const r = U.rand(0, e.radius * 1.6);
        game.fx.spark(h.x + Math.cos(a) * r, h.y + Math.sin(a) * r, {
          count: 1, color: [this.accent, '#ffffff'], speedMax: 40, lifeMax: 0.6, sizeMax: 3,
        });
      } else if (this.entrance === 'flyin') {
        game.fx.spark(h.x + this.pose.dx, h.y + this.pose.dy, {
          count: 1, color: ['#ffb347', '#8a8a8a'], speedMax: 90, lifeMax: 0.5, sizeMax: 4,
        });
      } else if (this.entrance === 'rise') {
        game.fx.spark(h.x + Math.cos(a) * e.radius, h.y + e.radius * 0.7, {
          count: 1, color: ['#6a5f52', '#9a8f80', this.accent], dir: -Math.PI / 2, spread: 1.0,
          speedMin: 40, speedMax: 160, lifeMax: 0.6, sizeMax: 4, gravity: 260,
        });
      }
    }
  }

  // The moment the showcase lets go: particles and sound only.
  fire(game) {
    const m = this.move, fx = game.fx, col = this.color, h = this.home, s = this.spot;
    const sfx = m.sfx && typeof game.audio[m.sfx] === 'function' ? m.sfx : null;
    if (sfx) game.audio[sfx]();
    else if (m.shape === 'beams') game.audio.beam();
    else if (m.shape === 'shot' || m.shape === 'spray') game.audio.laser();
    else game.audio.impact(true);
    if (m.kind === 'heavy') fx.addFlash('#ffd479', 0.3);
    fx.addShake(m.kind === 'heavy' ? 14 : 9);
    switch (m.shape) {
      case 'nova': case 'shockwave': case 'flood':
        fx.ring(h.x, h.y, (m.reach && m.reach < 400 ? m.reach : 220) * 0.6, col, 44);
        break;
      case 'melee': {
        const r = m.reach || 100;
        if ((m.arc || 0) >= Math.PI * 1.5) fx.ring(h.x, h.y, r * 0.6, col, 40);
        else fx.spark(h.x + Math.cos(this.showAngle) * r, h.y + Math.sin(this.showAngle) * r, {
          count: 24, color: [col, '#ffffff'], dir: this.showAngle, spread: 0.9, speedMax: 260, lifeMax: 0.5,
        });
        break;
      }
      case 'summon':
        fx.ring(s.x, s.y, 70, col, 30);
        break;
      default: break;
    }
    // Marked ground goes up in a burst apiece.
    for (const mk of this.marks) {
      fx.spark(mk.x, mk.y, { count: 10, color: [col, '#ffffff'], speedMin: 60, speedMax: 260, lifeMax: 0.6, sizeMax: 4 });
    }
  }

  /* ---------------- drawing ---------------- */

  // In the world (camera space): the showcase and the power-up aura.
  drawWorld(ctx) {
    const e = this.boss, h = this.home;
    ctx.save();
    if (this.entrance === 'power') {
      const k = this.progress('entrance');
      if (k > 0 && k < 1) {
        for (let i = 0; i < 3; i++) {
          const q = (k * 3 + i / 3) % 1;
          ctx.globalAlpha = 0.5 * q;
          ctx.strokeStyle = this.accent;
          ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(h.x, h.y, e.radius * (3.2 - q * 2.1), 0, Math.PI * 2); ctx.stroke();
        }
      }
    }
    const show = this.beat('show');
    if (show) this.drawShow(ctx, this.t - show.at);
    ctx.restore();
  }

  drawShow(ctx, u) {
    const m = this.move, h = this.home, s = this.spot, col = this.color, e = this.boss;
    const W = CINE.SHOW_WIND, A = CINE.SHOW_ACTIVE;
    const wind = U.clamp(u / W, 0, 1);
    const live = u >= W;
    const after = Math.max(0, u - W);            // seconds since it let go
    const fade = U.clamp(1 - (after - A) / 0.6, 0, 1);
    ctx.shadowBlur = 16; ctx.shadowColor = col;

    // Marked ground (barrages, impacts, mines): circles that fill, then burst.
    if (this.marks.length) {
      for (const mk of this.marks) {
        if (!live) {
          ctx.globalAlpha = 0.2 + wind * 0.5;
          ctx.strokeStyle = col; ctx.lineWidth = 2;
          ctx.setLineDash([8, 6]);
          ctx.beginPath(); ctx.arc(mk.x, mk.y, mk.r, 0, Math.PI * 2); ctx.stroke();
          ctx.setLineDash([]);
          ctx.globalAlpha = 0.1 + wind * 0.2;
          ctx.fillStyle = col;
          ctx.beginPath(); ctx.arc(mk.x, mk.y, mk.r * wind, 0, Math.PI * 2); ctx.fill();
        } else if (fade > 0) {
          ctx.globalAlpha = 0.75 * fade;
          ctx.fillStyle = col;
          ctx.beginPath(); ctx.arc(mk.x, mk.y, mk.r * (0.6 + 0.6 * (1 - fade)), 0, Math.PI * 2); ctx.fill();
          ctx.globalAlpha = 0.9 * fade;
          ctx.fillStyle = '#ffffff';
          ctx.beginPath(); ctx.arc(mk.x, mk.y, mk.r * 0.3 * fade, 0, Math.PI * 2); ctx.fill();
        }
      }
      return;
    }

    switch (m.shape) {
      case 'shot': case 'spray': case 'cone': {
        if (!live) return;
        const n = m.shape === 'spray' ? 10 : m.shape === 'cone' ? 12 : Math.min(m.count || 5, 14);
        const spread = m.shape === 'cone' ? 0.09 : (m.spread || 0.12);
        const dist = U.dist(h.x, h.y, s.x, s.y) + 60;
        const r = (m.shot && m.shot.radius) || 7;
        for (let i = 0; i < n; i++) {
          const delay = m.shape === 'spray' ? i * 0.05 : 0;
          const q = (after - delay) / 0.45;
          if (q < 0 || q > 1) continue;
          const a = this.showAngle + spread * (i - (n - 1) / 2) * (m.shape === 'spray' ? 0.3 : 1);
          const x = h.x + Math.cos(a) * (e.radius + dist * q), y = h.y + Math.sin(a) * (e.radius + dist * q);
          ctx.globalAlpha = 1 - q * 0.4;
          ctx.fillStyle = col;
          ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
          ctx.globalAlpha = 0.35 * (1 - q);
          ctx.strokeStyle = col; ctx.lineWidth = r;
          ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - Math.cos(a) * 40, y - Math.sin(a) * 40); ctx.stroke();
        }
        return;
      }
      case 'beams': {
        const bm = m.beams || {};
        const width = bm.width || 22, len = Math.min(bm.len || 640, 760);
        const lines = [];
        if (bm.pattern === 'cross' || bm.pattern === 'x') {
          const off = bm.pattern === 'x' ? Math.PI / 4 : 0;
          for (const a of [off, off + Math.PI / 2]) {
            lines.push({ x: s.x - Math.cos(a) * len / 2, y: s.y - Math.sin(a) * len / 2, a });
          }
        } else if (bm.pattern === 'fan') {
          const c = Math.min(bm.count || 3, 7), gap = bm.gap || 0.3;
          for (let i = 0; i < c; i++) lines.push({ x: h.x, y: h.y, a: this.showAngle + gap * (i - (c - 1) / 2) });
        } else {
          const swing = bm.pattern === 'sweep' && live ? (bm.arc || 1.6) * (U.clamp(after / A, 0, 1) - 0.5) * 0.6 : 0;
          lines.push({ x: h.x, y: h.y, a: this.showAngle + swing });
        }
        for (const l of lines) {
          ctx.save();
          ctx.translate(l.x, l.y);
          ctx.rotate(l.a);
          if (!live) {
            ctx.globalAlpha = 0.25 + wind * 0.5;
            ctx.strokeStyle = col; ctx.lineWidth = 1 + wind * 2;
            ctx.setLineDash([14, 10]);
            ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(len, 0); ctx.stroke();
            ctx.setLineDash([]);
          } else if (fade > 0) {
            ctx.globalAlpha = 0.85 * fade;
            ctx.fillStyle = col;
            ctx.fillRect(0, -width / 2 * fade, len, width * fade);
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, -width / 6 * fade, len, width / 3 * fade);
          }
          ctx.restore();
        }
        return;
      }
      case 'nova': case 'shockwave': case 'flood': case 'summon': {
        if (!live || fade <= 0) return;
        const o = m.shape === 'summon' ? s : h;
        const max = m.shape === 'summon' ? 90 : Math.min(m.reach || 260, 420);
        const waves = m.shape === 'shockwave' ? 3 : 1;
        for (let i = 0; i < waves; i++) {
          const q = U.clamp((after - i * 0.25) / 0.8, 0, 1);
          if (q <= 0 || q >= 1) continue;
          ctx.globalAlpha = 0.8 * (1 - q);
          ctx.strokeStyle = col; ctx.lineWidth = 6 * (1 - q) + 2;
          ctx.beginPath(); ctx.arc(o.x, o.y, e.radius + max * q, 0, Math.PI * 2); ctx.stroke();
        }
        return;
      }
      case 'melee': case 'leap': case 'charge': {
        if (!live || fade <= 0) return;
        const r = m.reach || e.radius * 3;
        const arc = Math.min(m.arc || 1.6, Math.PI * 2);
        const cx = h.x + this.pose.dx, cy = h.y + this.pose.dy;
        ctx.globalAlpha = 0.55 * fade;
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, r, this.showAngle - arc / 2, this.showAngle + arc / 2);
        ctx.closePath();
        ctx.fill();
        return;
      }
      default: return;
    }
  }

  // On the screen: bars, the name card, the dialogue, the key hint.
  draw(ctx, W, H, touch) {
    const t = this.t;
    const bar = Math.min(1, t / CINE.BAR_IN, (this.dur - t) / CINE.BAR_OUT) * H * CINE.BAR;
    ctx.save();
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, W, bar);
    ctx.fillRect(0, H - bar, W, bar);
    ctx.textAlign = 'center';

    const card = this.beat('card');
    if (card) {
      const a = U.clamp((t - card.at) / CINE.CARD_IN, 0, 1) * U.clamp((card.at + card.dur - t) / CINE.CARD_OUT, 0, 1);
      const y = H * 0.24 + (1 - a) * 20;
      ctx.globalAlpha = a;
      if (this.full) {
        ctx.fillStyle = 'rgba(240,230,210,.7)';
        ctx.font = '600 11px system-ui';
        ctx.fillText(`— ${this.kicker} —`, W / 2, y - 48);
      }
      ctx.fillStyle = this.boss.def.color;
      ctx.shadowBlur = 24; ctx.shadowColor = this.boss.def.color;
      // Long names (the Divine Luminescence of Death) shrink to fit a phone.
      const title = this.name.toUpperCase();
      let size = this.full ? 52 : 46;
      ctx.font = `400 ${size}px "Iowan Old Style", Palatino, Georgia, serif`;
      const tw = ctx.measureText(title).width;
      if (tw > W * 0.9) {
        size = Math.floor(size * W * 0.9 / tw);
        ctx.font = `400 ${size}px "Iowan Old Style", Palatino, Georgia, serif`;
      }
      ctx.fillText(title, W / 2, y);
      ctx.shadowBlur = 0;
      if (this.full) {
        const w = Math.min(W * 0.5, 360) * a;
        ctx.fillStyle = this.accent;
        ctx.fillRect(W / 2 - w / 2, y + 12, w, 1.5);
      }
      ctx.fillStyle = 'rgba(240,230,210,.85)';
      ctx.font = '600 13px system-ui';
      ctx.fillText(this.epithet.toUpperCase(), W / 2, y + (this.full ? 34 : 28));
    }

    const lb = this.beat('line');
    if (lb) {
      const line = this.lines[lb.line];
      const shown = line.slice(0, Math.floor((t - lb.at) * CINE.TYPE_RATE));
      const a = U.clamp((t - lb.at) / 0.2, 0, 1) * U.clamp((this.dur - t) / CINE.CARD_OUT, 0, 1);
      const bw = Math.min(640, W * 0.8), bh = 52;
      const bx = (W - bw) / 2, by = H - bar - bh - 18;
      ctx.globalAlpha = a * 0.85;
      ctx.fillStyle = 'rgba(10,8,14,.9)';
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeStyle = this.accent;
      ctx.lineWidth = 1;
      ctx.strokeRect(bx, by, bw, bh);
      ctx.globalAlpha = a;
      ctx.fillStyle = '#f0e6d2';
      ctx.font = 'italic 17px "Iowan Old Style", Palatino, Georgia, serif';
      ctx.fillText(`“${shown}”`, W / 2, by + 32);
    }
    // The keys, for a keyboard (a touch screen has the SKIP button and any tap).
    if (!touch) {
      ctx.globalAlpha = 0.55;
      ctx.fillStyle = '#f0e6d2';
      ctx.font = '11px system-ui';
      ctx.textAlign = 'right';
      ctx.fillText(CINE.HINT, W - 14, H - Math.max(12, bar / 2 - 4));
    }
    ctx.restore();
  }

  /* Put the boss back exactly as the fight expects it: where it stood,
     still, with no attack half-done and its opening gap ahead of it. */
  finish() {
    const e = this.boss;
    e.cinePose = null;
    e.atk = null;
    e.x = this.home.x; e.y = this.home.y;
    e.vx = e.vy = 0;
    e.state = 'idle'; e.stateT = 0;
    e.combo = null; e.comboWait = 0;
    e.atkCds = {};
  }
}
