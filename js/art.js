/* Character art — Update 2.0 visual revamp.

   Everything that draws a body lives here, one function per creature, so the
   renderer no longer falls back to "a rectangle with a circle on top" for
   most of the cast.

   Two shared ideas do the heavy lifting:

     Art.pose(e)   turns an enemy's attack state into a pose — wind-up pulls
                   back and compresses, the active frame snaps forward and
                   stretches, recovery slumps. Every creature gets animated
                   attacks from this without writing per-enemy timelines.

     Art.gait(e)   a walk cycle derived from actual velocity, so things lean
                   into their movement and bob at a speed that matches it.

   Each draw function receives the pose already applied to the transform: it
   draws a creature standing at the origin facing +x, and the dispatcher
   handles position, facing, squash and flash. */
'use strict';

const Art = {
  /* ---------------- shared motion ---------------- */

  /* Update 5.0: pose() and gait() fill one scratch object each rather than
     allocating per creature per frame (read them before the next call). */
  _pose: { push: 0, squash: 1, stretch: 1, tell: 0 },
  _gait: { moving: false, cycle: 0, lean: 0, phase: 0, walk: 0, dir: 1 },

  pose(e) {
    const p = Art._pose;
    p.push = 0; p.squash = 1; p.stretch = 1; p.tell = 0;
    if (!e.atk || !e.atk.def) return p;
    const a = e.atk, d = a.def;
    if (a.t < d.wind) {
      // Coil: drift backwards and compress as the blow is loaded.
      const k = a.t / d.wind;
      p.push = -5 * k;
      p.squash = 1 + 0.16 * k;
      p.stretch = 1 - 0.12 * k;
      p.tell = k;
    } else if (a.t < d.wind + d.active) {
      // Release: snap through, stretched along the swing.
      const k = (a.t - d.wind) / d.active;
      p.push = 13 * (1 - k * 0.35);
      p.squash = 1 - 0.14;
      p.stretch = 1 + 0.24 * (1 - k);
      p.tell = 1;
    } else {
      // Recover: settle back to neutral, easing out (Update 5.0) — and soft
      // bodies wobble once as they settle.
      const k = U.clamp((a.t - d.wind - d.active) / d.recover, 0, 1);
      const q = (1 - k) * (1 - k);
      p.push = 6 * (1 - k);
      p.squash = 1 - 0.06 * q + (Art.SOFT[e.type] || 0) * 0.07 * Math.sin(k * Math.PI * 2) * (1 - k);
      p.stretch = 1;
    }
    return p;
  },

  /* The walk phase is integrated per creature (Update 5.0), so a change of
     speed changes the cadence without the legs jumping. Cadence follows the
     distance actually covered, so planted feet do not skate. Art memory
     (`e._at`, `e._ap`) lives on the creature; game code never reads it. */
  gait(e, time) {
    const g = Art._gait;
    const sp = Math.hypot(e.vx || 0, e.vy || 0);
    const r = e.radius || 13;
    let dt = e._at === undefined ? 0 : time - e._at;
    dt = dt < 0 ? 0 : dt > 0.1 ? 0.1 : dt;
    e._at = time;
    const walk = Math.sqrt(U.clamp(sp / 90, 0, 1.7));
    const rate = Math.max(1.6, walk > 0.05 ? (Math.PI * 2 * sp) / (4 * Art.STRIDE * r * walk) : 0);
    let ph = (e._ap === undefined ? (e.bob || 0) : e._ap) + dt * Math.min(rate, 26);
    if (ph > 6283) ph -= 6283.185307179586;
    e._ap = ph;
    g.moving = sp > 12;
    g.phase = ph;
    g.walk = walk;
    g.dir = 1;
    // Faster movement, faster stride — and a slight forward lean into it.
    g.cycle = g.moving ? Math.sin(ph) : Math.sin(ph) * 0.3;
    g.lean = g.moving ? U.clamp(sp / 260, 0, 1) * 0.16 : 0;
    return g;
  },

  // Stride as a fraction of the radius, shared by gait() and the figures.
  STRIDE: 0.6,

  /* Creatures with no limbs: how much idle breathing and step bounce their
     squash/stretch gets (1 = a blob; vehicles barely rock on their springs). */
  SOFT: {
    slime: 1, spitter: 1, tridon: 1, shroom: 1, mimic: 0.8, sunminion: 0.8,
    bat: 0.6, wraith: 0.6, mortar: 0.7, broodmother: 0.4, cop: 0.25, tank: 0.2,
    delveworm: 0.9, ooze: 1, seer: 0.6, landmine: 0.15,
  },

  /* ---------------- dispatcher ---------------- */

  // The per-frame arguments every draw function gets, reused.
  _S: { r: 0, time: 0, gait: null, pose: null, flip: 1, body: '', dark: '', accent: '' },
  // The rhythm break the renderer is showing (game.rhythm), for the boss recoil.
  rhythm: null,
  _rc: { k: 0, flinch: 0, t: 0 },

  drawEnemy(ctx, e, x, y, time, bodyColor) {
    const fn = Art.enemy[e.type] || Art.enemy._default;
    const pose = Art.pose(e);
    const gait = Art.gait(e, time);
    const face = e.face !== undefined ? e.face : 0;
    // Flip vertically rather than rotating, so creatures never appear upside
    // down when facing left — a full rotate reads badly in a top-down view.
    const flip = Math.cos(face) < 0 ? -1 : 1;
    gait.dir = (e.vx || 0) * flip < -20 ? -1 : 1;

    let sx = pose.stretch, sy = pose.squash;
    const soft = Art.SOFT[e.type];
    if (soft) {
      // Blobs breathe standing still and bounce on each step when moving.
      const w = gait.walk > 1 ? 1 : gait.walk;
      const q = soft * (0.08 * Math.abs(Math.sin(gait.phase)) * w - 0.04 * w
        + 0.035 * Math.sin(time * 2.6 + (e.bob || 0)) * (1 - w));
      sy *= 1 + q; sx *= 1 - q * 0.8;
    }

    ctx.save();
    ctx.translate(x + Math.cos(face) * pose.push, y + Math.sin(face) * pose.push);
    const rc = Art.recoil(ctx, e, flip, face, time);
    if (rc.flinch > 0) { sx *= 1 - 0.1 * rc.flinch; sy *= 1 + 0.08 * rc.flinch; }
    ctx.scale(flip * sx, sy);
    const S = Art._S;
    S.r = e.radius; S.time = time; S.gait = gait; S.pose = pose; S.flip = flip;
    S.body = bodyColor; S.dark = e.def.dark; S.accent = e.def.color;
    fn(ctx, e, S);
    ctx.restore();
    // In world space: some vehicles reset the transform for their turrets.
    if (rc.flinch > 0) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(flip, 1);
      Art.flinchFlash(ctx, e.radius, rc.flinch);
      ctx.restore();
    }
  },

  /* Update 5.0: the parried creature recoils. Every staggered creature
     rocks back on its heels; a boss or miniboss whose gold HEAVY you parried
     is thrown back for the whole rhythm break and flinches on every beat you
     land, then sags into its stagger. Applied as a transform about the feet
     (so it works on every silhouette, rig or not); returns the amounts. */
  recoilAmount(e, time) {
    const o = Art._rc;
    o.k = 0; o.flinch = 0; o.t = time;
    const rh = Art.rhythm;
    if (rh && rh.boss === e) {
      if (!rh.done) {
        // The world is frozen: the beat clock is the only clock running.
        const el = (rh.current - Seq.FIRST) * rh.window + rh.t;
        o.k = el < 0.16 ? el / 0.16 : 1;
        o.flinch = el < 0.22 ? 1 - el / 0.22 : 0;
        const prev = rh.current > Seq.FIRST ? Seq.get(rh.beats, rh.current - 1) : null;
        if (prev && prev.state === 'hit' && rh.t < 0.24) o.flinch = Math.max(o.flinch, 1 - rh.t / 0.24);
        o.t = el;
      } else {
        // The punish lands, then it sags toward the stagger that follows.
        const out = 1.1 - rh.outT;
        o.k = 1 - 0.4 * U.clamp((out - 0.5) / 0.6, 0, 1);
        if (rh.hits > 0 && out < 0.35) o.flinch = 1 - out / 0.35;
        o.t = 3 + out;
      }
    } else if (e.stagger > 0) {
      o.k = 0.6 * U.clamp(e.stagger / 0.4, 0, 1);
    }
    return o;
  },

  recoil(ctx, e, flip, face, time) {
    const o = Art.recoilAmount(e, time);
    if (o.k <= 0 && o.flinch <= 0) return o;
    const r = e.radius;
    const back = r * (0.25 * o.k + 0.15 * o.flinch);
    ctx.translate(-Math.cos(face) * back, -Math.sin(face) * back * 0.5);
    // Rock back about the feet, swaying while dazed.
    const tilt = 0.26 * o.k + 0.16 * o.flinch + Math.sin(o.t * 7) * 0.05 * o.k;
    ctx.translate(0, r);
    ctx.rotate(-flip * tilt);
    ctx.translate(0, -r);
    return o;
  },

  // A white impact burst on the chest for each beat that lands.
  flinchFlash(ctx, r, f) {
    ctx.save();
    ctx.globalAlpha = f * 0.9;
    ctx.fillStyle = '#ffffff';
    ctx.shadowBlur = 14; ctx.shadowColor = '#8fd4ff';
    Art.star(ctx, r * 0.25, -r * 0.35, r * (0.35 + 0.5 * (1 - f)));
    ctx.restore();
  },

  // Small helpers so the creature code stays readable.
  limb(ctx, x1, y1, x2, y2, w, col) {
    ctx.strokeStyle = col;
    ctx.lineWidth = w;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  },
  blob(ctx, x, y, rx, ry, col) {
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
  },
  eyes(ctx, x, y, gap, size, col) {
    ctx.fillStyle = col;
    ctx.fillRect(x - gap - size / 2, y, size, size);
    ctx.fillRect(x + gap - size / 2, y, size, size);
  },
  star(ctx, x, y, r) {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const ang = -Math.PI / 2 + i * Math.PI / 5;
      const rr = i % 2 ? r * 0.45 : r;
      ctx.lineTo(x + Math.cos(ang) * rr, y + Math.sin(ang) * rr);
    }
    ctx.closePath(); ctx.fill();
  },

  /* Update 4.0: one shambling body for the whole of Day-ZEE — hunched,
     arms reaching, a gait that drags — dressed differently per type. */
  /* Update 5.0: on the rig. `o` is one of the static Art.looks entries
     (null skin/shirt mean the creature's own colour). The legs drag, the
     arms reach — further on the wind-up — unless `o.hands` puts them on a
     weapon; the per-type function draws the weapon afterwards from the
     same numbers, so hands and weapon agree. */
  zombie(ctx, e, s, o) {
    const r = s.r, F = Art.fig;
    const skin = o.skin || s.body;
    F.look = o;
    F.begin(ctx, e, s, o.lanky ? Art.figs.zombieLanky : Art.figs.zombie, skin, skin, '#3a3a34');
    F.st.lean += o.lean || 0.18;
    F.body();
    const drag = s.gait.cycle;
    const lift = -s.pose.tell * r * 0.15;
    const h = o.hands;
    if (h === 'rifle') {
      F.hold(1, r * 0.05, -r * 0.2 + lift);
      F.hold(0, r * 0.6 * o.len, -r * 0.27 + lift);
    } else if (h === 'gun') {
      F.hold(1, r * 0.35, r * 0.1);
      F.hold(0, r * 0.95, -r * 0.1);
    } else if (h === 'shield') {
      F.hold(1, (e.stagger > 0 ? r * 0.4 : r * 0.9) - r * 0.05, -r * 0.05);
      F.hold(0, r * 0.95 + s.pose.tell * r * 0.4, r * 0.1 - drag * 2);
    } else if (h === 'grenade' && s.pose.tell > 0) {
      F.hold(1, -r * 0.2, -r * (1.2 + s.pose.tell * 0.4));
      F.hold(0, r * 0.8, r * 0.05);
    } else {
      // Arms reaching forward — further on the wind-up.
      const reach = r * (0.95 + s.pose.tell * 0.45);
      F.hold(1, reach, -r * 0.2 + drag * 2);
      F.hold(0, reach * 0.9, r * 0.1 - drag * 2);
    }
    F.draw(ctx, e, s, Art.zombieTorso);
  },

  // The zombie's torso and head, in the rig's leaning frame.
  zombieTorso(ctx, e, s) {
    const o = Art.fig.look;
    const r = s.r * (o.lanky ? 0.95 : 1);
    const belly = o.belly || 1;
    const skin = o.skin || s.body;
    // Torso.
    ctx.fillStyle = o.shirt || s.body;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.55 * belly, r * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();
    if (o.vest) { ctx.fillStyle = o.vest; ctx.fillRect(-r * 0.45 * belly, -r * 0.5, r * 0.9 * belly, r * 0.7); }
    if (o.ghillie) {
      ctx.fillStyle = '#4a5a32';
      for (let i = 0; i < 7; i++) Art.blob(ctx, -r * 0.5 + (i % 4) * r * 0.32, -r * 0.6 + Math.floor(i / 4) * r * 0.6, r * 0.2, r * 0.14, i % 2 ? '#4a5a32' : '#5e6b3a');
    }
    // Torn spots.
    ctx.fillStyle = 'rgba(120,20,20,.55)';
    ctx.fillRect(-r * 0.2, r * 0.1, r * 0.22, r * 0.14);
    // Head, lolling.
    const hx = r * 0.25, hy = -r * 0.95 + Math.sin(s.time * 2 + (e.bob || 0)) * 1.2;
    Art.blob(ctx, hx, hy, r * 0.38, r * 0.4, skin);
    if (o.hood) {
      ctx.fillStyle = o.hood;
      ctx.beginPath(); ctx.arc(hx, hy - r * 0.04, r * 0.44, Math.PI * 0.9, Math.PI * 2.1); ctx.fill();
    }
    if (o.helmet) {
      ctx.fillStyle = o.helmet;
      ctx.beginPath(); ctx.arc(hx, hy - r * 0.08, r * 0.44, Math.PI, 0); ctx.fill();
      ctx.fillRect(hx - r * 0.5, hy - r * 0.1, r * 1.0, r * 0.08);
    }
    if (o.visor) {
      ctx.fillStyle = 'rgba(160,200,230,.5)';
      ctx.fillRect(hx - r * 0.05, hy - r * 0.2, r * 0.42, r * 0.32);
    }
    // Glowing dead eyes.
    ctx.fillStyle = e.aggro ? '#e8ff8a' : '#6a7a4a';
    ctx.fillRect(hx + r * 0.06, hy - r * 0.08, 2.6, 2.4);
    ctx.fillRect(hx + r * 0.24, hy - r * 0.08, 2.6, 2.4);
    if (o.extra) o.extra(ctx, e, s, r);
  },

  rifle(ctx, s, len) {
    const r = s.r;
    const lift = -s.pose.tell * r * 0.15;
    ctx.fillStyle = '#1e1e22';
    ctx.fillRect(-r * 0.1, -r * 0.35 + lift, r * (1.2 * len), r * 0.16);
    ctx.fillStyle = '#5a4a32';
    ctx.fillRect(-r * 0.3, -r * 0.3 + lift, r * 0.35, r * 0.2);
  },

  /* ---------------- the cast ---------------- */

  enemy: {
    // Anything without its own art (the Hollow Warden among them): a plain
    // figure on the rig that punches with the near fist.
    _default(ctx, e, s) {
      const F = Art.fig;
      F.begin(ctx, e, s, Art.figs.plain, s.dark, s.body, s.dark);
      F.body();
      F.strike(1, 0);
      F.draw(ctx, e, s, Art.torso.plain);
    },

    slime(ctx, e, s) {
      // Wobbling drop that squashes as it lunges.
      const wob = Math.sin(s.time * 3 + e.bob) * 0.1;
      Art.blob(ctx, 0, s.r * 0.1, s.r * (1 + wob), s.r * (1 - wob * 0.7), s.body);
      ctx.globalAlpha = 0.35;
      Art.blob(ctx, -s.r * 0.3, -s.r * 0.25, s.r * 0.34, s.r * 0.26, '#ffffff');
      ctx.globalAlpha = 1;
      // A couple of drips clinging to the underside.
      Art.blob(ctx, s.r * 0.45, s.r * 0.55, s.r * 0.16, s.r * 0.22, s.body);
      Art.eyes(ctx, 0, -s.r * 0.15, 4.5, 3.4, e.aggro ? '#1c3a1c' : '#20301f');
    },

    bat(ctx, e, s) {
      const flap = Math.sin(s.time * 15 + e.bob) * s.r * 0.85;
      ctx.fillStyle = s.body;
      ctx.beginPath();
      ctx.moveTo(-s.r * 1.75, flap);
      ctx.quadraticCurveTo(0, -s.r * 1.1, s.r * 1.75, flap);
      ctx.quadraticCurveTo(0, s.r * 0.85, -s.r * 1.75, flap);
      ctx.fill();
      Art.blob(ctx, 0, 0, s.r * 0.62, s.r * 0.62, s.body);
      // Ears.
      ctx.fillStyle = s.dark;
      ctx.beginPath();
      ctx.moveTo(-s.r * 0.4, -s.r * 0.5); ctx.lineTo(-s.r * 0.15, -s.r * 1.1);
      ctx.lineTo(0, -s.r * 0.45); ctx.closePath(); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(s.r * 0.4, -s.r * 0.5); ctx.lineTo(s.r * 0.15, -s.r * 1.1);
      ctx.lineTo(0, -s.r * 0.45); ctx.closePath(); ctx.fill();
      Art.eyes(ctx, 0, -s.r * 0.1, 3.4, 2.8, '#ff6b52');
    },

    skeleton(ctx, e, s) {
      // Skull, ribs, and a bow drawn back with the wind-up: the front hand
      // holds the bow, the back hand pulls the string to the cheek.
      const r = s.r, F = Art.fig, draw = s.pose.tell;
      const bx = r * 0.45, br = r * 0.85;
      F.begin(ctx, e, s, Art.figs.skeleton, s.body, s.body, s.body);
      F.body();
      F.hold(1, bx + br, 0);
      F.hold(0, bx - draw * r * 0.5, 0);
      F.draw(ctx, e, s, Art.torso.skeleton);
      // Bow: string pulls back as the shot is loaded.
      ctx.strokeStyle = '#6b5334';
      ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.arc(bx, 0, br, -1.15, 1.15); ctx.stroke();
      ctx.strokeStyle = 'rgba(230,220,200,.8)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(bx + Math.cos(-1.15) * br, Math.sin(-1.15) * br);
      ctx.lineTo(bx - draw * r * 0.5, 0);
      ctx.lineTo(bx + Math.cos(1.15) * br, Math.sin(1.15) * br);
      ctx.stroke();
      F.fist(ctx, 1, s.body);
    },

    spitter(ctx, e, s) {
      // Bloated sac that swells before it spits.
      const swell = 1 + s.pose.tell * 0.2;
      Art.blob(ctx, 0, s.r * 0.15, s.r * swell, s.r * 0.9 * swell, s.body);
      ctx.globalAlpha = 0.4;
      Art.blob(ctx, -s.r * 0.25, -s.r * 0.2, s.r * 0.3, s.r * 0.22, '#e4f2a0');
      ctx.globalAlpha = 1;
      // Mouth, open when loaded.
      ctx.fillStyle = '#2c3a12';
      const mouth = 2 + s.pose.tell * 5;
      ctx.beginPath();
      ctx.ellipse(s.r * 0.75, 0, mouth * 0.7, mouth, 0, 0, Math.PI * 2);
      ctx.fill();
      Art.eyes(ctx, -s.r * 0.1, -s.r * 0.5, 4, 3, '#1f2a0c');
    },

    crossbow(ctx, e, s) {
      // Hooded sentinel with the weapon braced across the body, both hands
      // on it; the robe swings over the striding legs.
      const F = Art.fig;
      const lift = -s.pose.tell * s.r * 0.25;
      F.begin(ctx, e, s, Art.figs.robed, s.dark, '#c8b89a', '#2a2620');
      F.body();
      F.hold(1, s.r * 0.25, s.r * 0.12 + lift);
      F.hold(0, s.r * 0.85, s.r * 0.1 + lift);
      F.draw(ctx, e, s, Art.torso.sentinel);
      // The crossbow itself, levelled during the wind-up.
      ctx.strokeStyle = '#6b5b42';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-s.r * 0.1, s.r * 0.1 + lift); ctx.lineTo(s.r * 1.15, s.r * 0.1 + lift); ctx.stroke();
      ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(s.r * 0.8, s.r * 0.1 + lift - s.r * 0.5);
      ctx.lineTo(s.r * 0.8, s.r * 0.1 + lift + s.r * 0.5); ctx.stroke();
      F.fist(ctx, 1, '#c8b89a');
    },

    mortar(ctx, e, s) {
      // Squat pot with a tube angled up over its shoulder.
      Art.blob(ctx, 0, s.r * 0.25, s.r * 0.95, s.r * 0.78, s.body);
      ctx.fillStyle = s.dark;
      ctx.beginPath(); ctx.ellipse(0, s.r * 0.25, s.r * 0.62, s.r * 0.48, 0, 0, Math.PI); ctx.fill();
      // Tube, rising as it loads.
      const ang = -0.9 - s.pose.tell * 0.35;
      ctx.save();
      ctx.translate(-s.r * 0.15, -s.r * 0.35);
      ctx.rotate(ang);
      ctx.fillStyle = '#4a3a52';
      ctx.fillRect(0, -s.r * 0.24, s.r * 1.35, s.r * 0.48);
      ctx.fillStyle = '#2a2030';
      ctx.fillRect(s.r * 1.1, -s.r * 0.24, s.r * 0.25, s.r * 0.48);
      ctx.restore();
      Art.eyes(ctx, s.r * 0.15, -s.r * 0.05, 4, 3.2, e.aggro ? '#ff6b52' : '#241a2c');
    },

    brute(ctx, e, s) {
      // Boulder shoulders, tiny head, long heavy arms: the near fist is
      // thrown forward on the active frame, the far one swings with the gait.
      const F = Art.fig;
      F.begin(ctx, e, s, Art.figs.brute, s.dark, s.body, s.dark);
      F.body();
      const reach = s.r * (0.9 + s.pose.tell * 0.55);
      F.hold(1, reach, s.r * 0.35 + s.gait.cycle * s.r * 0.08);
      F.draw(ctx, e, s, Art.torso.brute);
    },

    revenant(ctx, e, s) {
      // Gaunt, tall, a curved blade in each hand; the arms scissor the blades
      // open on the wind-up (upper arm raised, lower arm dropped).
      const r = s.r, F = Art.fig;
      const spread = 0.5 + s.pose.tell * 0.9;
      F.begin(ctx, e, s, Art.figs.gaunt, s.dark, s.body, s.dark);
      F.body();
      const R = F.R;
      for (let i = 0; i < 2; i++) {
        const side = i ? -1 : 1;        // near hand takes the upper blade
        const a = side * spread * 0.75;
        F.hold(i, R.sx[i] + Math.cos(a) * R.reach * 0.82, R.sy[i] + r * 0.35 + Math.sin(a) * R.reach * 0.82);
      }
      F.draw(ctx, e, s, Art.torso.revenant);
      ctx.strokeStyle = '#d8d2c4';
      ctx.lineWidth = 2.6;
      for (let i = 0; i < 2; i++) {
        const side = i ? -1 : 1;
        const a = side * spread, L = R.arm[i];
        // The arc's middle sits in the hand; it curves forward around it.
        const cx = L.ex - Math.cos(a) * r * 0.95, cy = L.ey - Math.sin(a) * r * 0.95;
        ctx.beginPath();
        ctx.arc(cx, cy, r * 0.95, a - 0.55, a + 0.55);
        ctx.stroke();
      }
      F.fist(ctx, 1, s.body);
    },

    ironclad(ctx, e, s) {
      // A wall of plate. The shield sits on the facing side, which is exactly
      // the side that takes 70% less damage — the art states the rule. The
      // near hand is behind it, the other one hangs.
      const F = Art.fig;
      const guard = e.stagger > 0 ? s.r * 0.45 : s.r * 0.95;
      F.begin(ctx, e, s, Art.figs.plate, s.dark, s.body, s.dark);
      F.body();
      F.hold(1, guard + s.r * 0.05, s.r * 0.05);
      F.draw(ctx, e, s, Art.torso.ironclad);
      // The shield.
      ctx.fillStyle = '#b9c4d2';
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(guard, -s.r * 0.95, s.r * 0.36, s.r * 1.9, 4)
        : ctx.rect(guard, -s.r * 0.95, s.r * 0.36, s.r * 1.9);
      ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,.25)';
      ctx.fillRect(guard, -s.r * 0.95, s.r * 0.36, s.r * 0.3);
      if (e.stagger > 0) {
        ctx.globalAlpha = 0.5;
        ctx.fillStyle = '#8fd4ff';
        ctx.fillRect(guard, -s.r * 0.95, s.r * 0.36, s.r * 1.9);
        ctx.globalAlpha = 1;
      }
    },

    wraith(ctx, e, s) {
      // Tattered hem that ripples; no legs, it does not walk.
      ctx.globalAlpha = 0.78;
      ctx.fillStyle = s.body;
      ctx.beginPath();
      ctx.moveTo(0, -s.r * 1.1);
      ctx.quadraticCurveTo(s.r, -s.r * 0.2, s.r * 0.7, s.r);
      for (let i = 0; i < 5; i++) {
        const t2 = i / 4;
        ctx.quadraticCurveTo(
          s.r * 0.7 - s.r * 1.4 * (t2 + 0.1),
          s.r + Math.sin(s.time * 5 + i * 1.7) * 5,
          s.r * 0.7 - s.r * 1.4 * (t2 + 0.22), s.r);
      }
      ctx.quadraticCurveTo(-s.r, -s.r * 0.2, 0, -s.r * 1.1);
      ctx.fill();
      ctx.globalAlpha = 1;
      // Hollow face.
      ctx.fillStyle = '#101828';
      Art.blob(ctx, 0, -s.r * 0.5, s.r * 0.42, s.r * 0.5, '#101828');
      Art.eyes(ctx, 0, -s.r * 0.62, 3.6, 3.4, '#bcd8ff');
    },

    tridon(ctx, e, s) {
      // A walking bomb. The fuse is the whole read.
      const swell = e.lit ? 1 + Math.sin(s.time * 26) * 0.14 : 1;
      Art.blob(ctx, 0, s.r * 0.1, s.r * swell, s.r * 0.95 * swell, e.lit ? '#ff6b3c' : s.body);
      ctx.globalAlpha = 0.3;
      Art.blob(ctx, -s.r * 0.3, -s.r * 0.25, s.r * 0.28, s.r * 0.2, '#ffe0b0');
      ctx.globalAlpha = 1;
      // Stubby legs.
      Art.limb(ctx, -s.r * 0.35, s.r * 0.85, -s.r * 0.45, s.r * 1.25, s.r * 0.22, s.dark);
      Art.limb(ctx, s.r * 0.35, s.r * 0.85, s.r * 0.45, s.r * 1.25, s.r * 0.22, s.dark);
      // Fuse, burning down when lit.
      ctx.strokeStyle = '#4a3a2a';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(0, -s.r * 0.9);
      ctx.quadraticCurveTo(s.r * 0.35, -s.r * 1.4, s.r * 0.1, -s.r * 1.7);
      ctx.stroke();
      if (e.lit) {
        ctx.fillStyle = '#ffe08a';
        ctx.shadowBlur = 12; ctx.shadowColor = '#ff8a3c';
        Art.blob(ctx, s.r * 0.1, -s.r * 1.7, 3.5 + Math.sin(s.time * 30) * 1.5, 4.5, '#ffe08a');
        ctx.shadowBlur = 0;
      }
      Art.eyes(ctx, 0, -s.r * 0.2, 4.2, 3.4, e.lit ? '#ffffff' : '#3a1d0c');
    },

    /* ---------------- Update 3.0 ---------------- */

    cop(ctx, e, s) {
      // A squad car seen from above, with a light bar that never stops.
      const r = s.r;
      const L = r * 2.3, W = r * 1.35;
      // A car is the one thing that should turn to face where it drives:
      // undo the dispatcher's mirror and rotate to the real heading.
      const face = e.atk ? e.atk.angle : e.face;
      ctx.rotate(s.flip > 0 ? face : Math.PI - face);
      ctx.fillStyle = 'rgba(0,0,0,.35)';
      ctx.fillRect(-L / 2 + 3, -W / 2 + 4, L, W);
      ctx.fillStyle = s.body;
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(-L / 2, -W / 2, L, W, 6) : ctx.rect(-L / 2, -W / 2, L, W);
      ctx.fill();
      // White doors.
      ctx.fillStyle = e.flash > 0 ? '#ffffff' : '#e8ecf2';
      ctx.fillRect(-L * 0.18, -W / 2, L * 0.34, W);
      // Windscreen and rear window.
      ctx.fillStyle = '#1a2233';
      ctx.fillRect(L * 0.12, -W * 0.38, L * 0.14, W * 0.76);
      ctx.fillRect(-L * 0.34, -W * 0.34, L * 0.1, W * 0.68);
      // Light bar.
      const on = Math.floor(s.time * 8) % 2 === 0;
      ctx.fillStyle = on ? '#ff2b2b' : '#5a1010';
      ctx.fillRect(-L * 0.04, -W * 0.42, L * 0.08, W * 0.4);
      ctx.fillStyle = on ? '#1a2a5a' : '#2b6bff';
      ctx.fillRect(-L * 0.04, W * 0.02, L * 0.08, W * 0.4);
      ctx.globalAlpha = 0.5;
      ctx.shadowBlur = 18; ctx.shadowColor = on ? '#ff2b2b' : '#2b6bff';
      ctx.fillRect(-L * 0.04, -W * 0.42, L * 0.08, W * 0.84);
      ctx.shadowBlur = 0;
      ctx.globalAlpha = 1;
      // Headlights, blazing while it revs.
      ctx.fillStyle = s.pose.tell > 0 ? '#fff6c8' : '#c8c09a';
      if (s.pose.tell > 0) { ctx.shadowBlur = 16; ctx.shadowColor = '#fff6c8'; }
      ctx.fillRect(L / 2 - 3, -W * 0.42, 3, W * 0.22);
      ctx.fillRect(L / 2 - 3, W * 0.2, 3, W * 0.22);
      ctx.shadowBlur = 0;
      // Wheels.
      ctx.fillStyle = '#111';
      for (const wx of [-L * 0.3, L * 0.28]) for (const wy of [-W / 2 - 2, W / 2 - 2]) ctx.fillRect(wx - 4, wy, 8, 4);
    },

    // Four legs on the rig: the hind pair are its legs, the forelegs its
    // "arms" (spec.quad), a quarter-cycle out of step — a trot.
    hound(ctx, e, s) {
      const F = Art.fig;
      F.begin(ctx, e, s, Art.figs.hound, s.dark, s.dark, s.dark);
      F.st.hands[0] = F.st.hands[1] = false;
      // The bite: the body drops and the forelegs brace on the wind-up.
      F.st.crouch += s.pose.tell * s.r * 0.08;
      F.body();
      F.draw(ctx, e, s, e.type === 'k9' ? Art.torso.k9 : Art.torso.hound);
    },

    // Flies: the legs dangle and kick, the claws reach on the attack.
    imp(ctx, e, s) {
      const F = Art.fig;
      F.begin(ctx, e, s, Art.figs.imp, s.dark, s.dark, s.dark);
      F.body();
      F.strike(1, s.r * 0.1);
      F.draw(ctx, e, s, Art.torso.imp);
    },

    shroom(ctx, e, s) {
      const r = s.r;
      // Swells as the puff winds up.
      const puff = 1 + s.pose.tell * 0.25;
      Art.blob(ctx, 0, r * 0.45, r * 0.42, r * 0.6, '#e8dcc4');                  // stalk
      Art.blob(ctx, 0, -r * 0.2, r * 1.1 * puff, r * 0.75 * puff, s.body);       // cap
      ctx.fillStyle = '#f5d0ea';
      for (const [dx, dy, rr] of [[-0.5, -0.4, 0.2], [0.3, -0.55, 0.16], [0.55, -0.1, 0.14], [-0.15, -0.05, 0.12]]) {
        ctx.beginPath(); ctx.arc(dx * r * puff, dy * r * puff, rr * r, 0, Math.PI * 2); ctx.fill();
      }
      Art.eyes(ctx, 0, r * 0.3, 3.4, 3, '#3a1030');
      if (s.pose.tell > 0) {
        ctx.globalAlpha = s.pose.tell * 0.5;
        Art.blob(ctx, 0, 0, r * 1.6 * puff, r * 1.2 * puff, 'rgba(200,111,174,.35)');
        ctx.globalAlpha = 1;
      }
    },

    mimic(ctx, e, s) {
      // A chest — until it opens, and it is all teeth.
      const r = s.r;
      const open = e.awake ? 0.35 + s.pose.tell * 0.5 + Math.abs(s.gait.cycle) * 0.15 : 0;
      ctx.fillStyle = e.flash > 0 ? '#ffffff' : '#6b4a2c';
      ctx.fillRect(-r, -r * 0.2, r * 2, r * 1.0);                                 // base
      ctx.fillStyle = '#c0a070';
      ctx.fillRect(-r, -r * 0.25, r * 2, r * 0.16);
      ctx.save();
      ctx.translate(0, -r * 0.2);
      ctx.rotate(-open);
      ctx.fillStyle = e.flash > 0 ? '#ffffff' : '#8a6238';
      ctx.fillRect(-r, -r * 0.6, r * 2, r * 0.6);                                 // lid
      ctx.fillStyle = '#c0a070';
      ctx.fillRect(-r * 0.15, -r * 0.3, r * 0.3, r * 0.34);
      ctx.restore();
      if (open > 0) {
        ctx.fillStyle = '#2a0c0c';
        ctx.fillRect(-r * 0.85, -r * 0.2 - open * r * 0.7, r * 1.7, open * r * 0.7);
        ctx.fillStyle = '#f0e6d2';
        for (let i = 0; i < 6; i++) {
          const tx = -r * 0.8 + i * r * 0.32;
          ctx.beginPath(); ctx.moveTo(tx, -r * 0.2); ctx.lineTo(tx + r * 0.14, -r * 0.2 - r * 0.28 * open); ctx.lineTo(tx + r * 0.28, -r * 0.2); ctx.fill();
        }
        Art.blob(ctx, r * 0.3, -r * 0.2, r * 0.35, r * 0.12, '#c8452f');          // tongue
        Art.eyes(ctx, 0, -r * 0.2 - open * r * 0.6, 4, 3, '#ffd479');
      }
    },

    lancer(ctx, e, s) {
      // Both hands on a long lance, drawn back on the wind-up; the ghostly
      // robe swings over legs you only glimpse under the hem.
      const r = s.r, F = Art.fig;
      const back = s.pose.tell * r * 0.8;
      ctx.globalAlpha = 0.85;
      F.begin(ctx, e, s, Art.figs.robed, s.dark, '#cfe0d8', s.dark);
      F.body();
      F.hold(1, r * 0.15 - back, r * 0.1);
      F.hold(0, r * 0.8 - back, r * 0.1);
      F.draw(ctx, e, s, Art.torso.lancer);
      Art.limb(ctx, -r * 0.8 - back, r * 0.1, r * 2.4 - back, r * 0.1, 3, '#cfe0d8');
      ctx.fillStyle = '#e8fff8';
      ctx.beginPath();
      ctx.moveTo(r * 2.4 - back, r * 0.1 - 4); ctx.lineTo(r * 3.0 - back, r * 0.1); ctx.lineTo(r * 2.4 - back, r * 0.1 + 4);
      ctx.fill();
      F.fist(ctx, 1, '#cfe0d8');
      ctx.globalAlpha = 1;
    },

    /* ---------------- Update 5.0: the new bestiary ---------------- */

    // Segments wriggling behind a ringed maw; under the floor it is only a
    // travelling mound with stones jumping off it.
    delveworm(ctx, e, s) {
      const r = s.r, t = s.time, a = e.atk;
      if (e.burrowed) {
        const k = s.pose.tell;
        Art.blob(ctx, 0, r * 0.55, r * 1.05, r * 0.42, s.dark);
        Art.blob(ctx, -r * 0.1, r * 0.42, r * 0.78, r * 0.28, '#6a4a36');
        ctx.fillStyle = '#3a2a1e';
        for (let i = 0; i < 5; i++) {
          const px = Math.sin(t * 9 + i * 1.7) * r * 0.75;
          const py = r * 0.3 - Math.abs(Math.sin(t * 11 + i * 2.3)) * r * (0.25 + k * 0.5);
          ctx.fillRect(px - 1.3, py - 1.3, 2.6, 2.6);
        }
        ctx.strokeStyle = '#2a1c12'; ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(-r * 0.5, r * 0.4); ctx.lineTo(-r * 0.2, r * 0.55); ctx.lineTo(r * 0.05, r * 0.4);
        ctx.moveTo(r * 0.2, r * 0.5); ctx.lineTo(r * 0.5, r * 0.38);
        ctx.stroke();
        return;
      }
      // Just surfaced: the head rears up out of the floor and sinks back.
      let up = 0;
      if (a && a.def.burrow && a.t >= a.def.wind) {
        up = 1 - U.clamp((a.t - a.def.wind - a.def.active) / a.def.recover, 0, 1);
      }
      for (let i = 3; i >= 1; i--) {
        const sx = -i * r * 0.55;
        const sy = Math.sin(t * 6 - i * 0.9 + (e.bob || 0)) * r * 0.16 + r * 0.2;
        Art.blob(ctx, sx, sy, r * (0.62 - i * 0.07), r * (0.55 - i * 0.06), s.body);
        ctx.fillStyle = s.dark;
        ctx.fillRect(sx - r * 0.06, sy - r * (0.5 - i * 0.06), r * 0.12, r * (1 - i * 0.12));
      }
      const hy = -up * r * 0.6;
      Art.blob(ctx, r * 0.2, hy, r * 0.72, r * 0.66, s.body);
      const open = 0.25 + s.pose.tell * 0.6 + up * 0.4;
      Art.blob(ctx, r * 0.72, hy, r * (0.16 + open * 0.2), r * (0.2 + open * 0.3), '#3a1410');
      ctx.fillStyle = '#f0e6d2';
      for (let i = 0; i < 4; i++) {
        const ty = hy + (i - 1.5) * r * (0.12 + open * 0.12);
        ctx.beginPath(); ctx.moveTo(r * 0.62, ty - 2); ctx.lineTo(r * 0.8, ty); ctx.lineTo(r * 0.62, ty + 2); ctx.fill();
      }
      Art.eyes(ctx, r * 0.25, hy - r * 0.35, 3.2, 2.6, e.aggro ? '#ffcf6a' : '#3a2418');
    },

    // A translucent dome with two cores showing — it is going to split in
    // two — and only one in each half. It rears up to engulf.
    ooze(ctx, e, s) {
      const r = s.r, k = s.pose.tell;
      const wob = Math.sin(s.time * 2.4 + (e.bob || 0)) * 0.08;
      const rear = k * (e.atk && e.atk.def.id === 'engulf' ? 1 : 0.35);
      ctx.globalAlpha = 0.85;
      Art.blob(ctx, 0, r * 0.15 - rear * r * 0.3, r * (1.05 + wob - rear * 0.15), r * (0.85 - wob + rear * 0.35), s.body);
      ctx.globalAlpha = 1;
      Art.blob(ctx, -r * 0.55, r * 0.8, r * 0.14, r * 0.18, s.body);
      Art.blob(ctx, r * 0.35, r * 0.85, r * 0.12, r * 0.16, s.body);
      const n = e.gen ? 1 : 2;
      for (let i = 0; i < n; i++) {
        const cx = (n === 1 ? 0 : (i ? r * 0.32 : -r * 0.32)) + Math.sin(s.time * 1.7 + i * 2) * r * 0.08;
        Art.blob(ctx, cx, r * 0.15 - rear * r * 0.3, r * 0.24, r * 0.22, s.dark);
      }
      ctx.globalAlpha = 0.3;
      Art.blob(ctx, -r * 0.35, -r * 0.35 - rear * r * 0.4, r * 0.3, r * 0.18, '#ffffff');
      ctx.globalAlpha = 1;
      if (rear > 0.3) Art.blob(ctx, r * 0.6, -rear * r * 0.2, r * 0.18, r * 0.12 + rear * r * 0.3, '#10142a');
      Art.eyes(ctx, r * 0.35, -r * 0.4 - rear * r * 0.45, 4, 3.4, e.aggro ? '#e8ecff' : '#9aa4d8');
    },

    // Hooded and antlered, a lantern on its staff. It lifts the lantern
    // and the other hand to chant; the staff points on a bolt.
    chanter(ctx, e, s) {
      const r = s.r, F = Art.fig, tell = s.pose.tell;
      const chant = e.mend ? 1 : 0;
      F.begin(ctx, e, s, Art.figs.robed, s.dark, '#d8d2c4', s.dark);
      if (chant) { F.st.lean -= 0.14; F.st.breath += r * 0.05 * (1 + Math.sin(s.time * 8)); }
      F.body();
      F.hold(1, r * (0.55 + tell * 0.35), -r * (0.05 + chant * 0.6 + tell * 0.2));
      if (chant) F.hold(0, r * 0.15, -r * 1.0);
      F.draw(ctx, e, s, Art.torso.chanter);
      const h = F.R.arm[1];
      Art.limb(ctx, h.ex, h.ey + r * 0.9, h.ex, h.ey - r * 0.95, 2.6, '#6b5334');
      ctx.shadowBlur = 8 + chant * 12 + tell * 6; ctx.shadowColor = '#a8f08a';
      Art.blob(ctx, h.ex, h.ey - r * 1.05, r * 0.17, r * 0.2, chant || tell > 0 ? '#c8ffb0' : '#8fd47a');
      ctx.shadowBlur = 0;
      F.fist(ctx, 1, '#d8d2c4');
    },

    // Hunched and grey, chain wound round it. The hook whirls overhead on
    // the wind-up (that is the tell) and the arm throws it; it hauls on the
    // chain while you are reeled in. The free claw does the rest.
    ghoul(ctx, e, s) {
      const r = s.r, F = Art.fig, a = e.atk;
      const hookAtk = a && a.def.id === 'hook';
      F.begin(ctx, e, s, Art.figs.gaunt, s.dark, s.body, s.dark);
      F.st.lean += 0.15;
      F.body();
      const R = F.R;
      let thrown = false;
      if (e.reelT > 0) {
        thrown = true;
        F.hold(1, R.sx[1] - r * 0.25, R.sy[1] + r * 0.35);
        F.st.lean -= 0.2;
      } else if (hookAtk && a.phase === 'wind') {
        const sp = s.time * 16;
        F.hold(1, R.sx[1] + r * 0.1 + Math.cos(sp) * r * 0.35, R.sy[1] - r * 0.7 + Math.sin(sp) * r * 0.2);
      } else if (hookAtk) {
        thrown = true;
        F.strike(1, 0);
      } else {
        F.hold(1, r * 0.55, r * 0.35 + s.gait.cycle * r * 0.1);
      }
      if (a && !hookAtk) F.strike(0, r * 0.1);
      F.draw(ctx, e, s, Art.torso.ghoul);
      if (!thrown) {
        const h = R.arm[1];
        ctx.strokeStyle = '#8a8478'; ctx.lineWidth = 1.8; ctx.setLineDash([3, 2]);
        ctx.beginPath(); ctx.moveTo(h.ex, h.ey); ctx.lineTo(h.ex, h.ey + r * 0.45); ctx.stroke();
        ctx.setLineDash([]);
        ctx.strokeStyle = '#d8d2c4'; ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.arc(h.ex + r * 0.12, h.ey + r * 0.55, r * 0.2, Math.PI * 0.9, Math.PI * 2.4); ctx.stroke();
      }
      F.fist(ctx, 1, s.body);
    },

    // A crystal with an eye, three shards orbiting it. On a volley the
    // shards gather in front; before the beam the whole crystal kindles.
    seer(ctx, e, s) {
      const r = s.r, k = s.pose.tell;
      const beam = e.atk && e.atk.def.shape === 'beams';
      const spin = s.time * 2;
      ctx.fillStyle = '#e6d8ff';
      for (let i = 0; i < 3; i++) {
        const ang = spin + i * 2.094;
        const rad = r * (1.3 - (beam ? 0 : k * 0.5));
        const px = Math.cos(ang) * rad + (beam ? 0 : k * r * 0.6), py = Math.sin(ang) * rad * 0.6;
        ctx.beginPath();
        ctx.moveTo(px, py - r * 0.24); ctx.lineTo(px + r * 0.12, py); ctx.lineTo(px, py + r * 0.24); ctx.lineTo(px - r * 0.12, py);
        ctx.closePath(); ctx.fill();
      }
      if (beam || k > 0) { ctx.shadowBlur = 10 + k * 18; ctx.shadowColor = s.accent; }
      ctx.fillStyle = s.body;
      ctx.beginPath();
      ctx.moveTo(0, -r * 1.2); ctx.lineTo(r * 0.75, 0); ctx.lineTo(0, r * 1.0); ctx.lineTo(-r * 0.75, 0);
      ctx.closePath(); ctx.fill();
      ctx.shadowBlur = 0;
      ctx.globalAlpha = 0.45;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.moveTo(0, -r * 1.2); ctx.lineTo(r * 0.75, 0); ctx.lineTo(0, 0); ctx.closePath(); ctx.fill();
      ctx.fillStyle = s.dark;
      ctx.beginPath(); ctx.moveTo(0, r * 1.0); ctx.lineTo(-r * 0.75, 0); ctx.lineTo(0, 0); ctx.closePath(); ctx.fill();
      ctx.globalAlpha = 1;
      Art.blob(ctx, r * 0.1, -r * 0.05, r * 0.3, r * 0.2 + (beam ? k * r * 0.08 : 0), '#ffffff');
      Art.blob(ctx, r * 0.2, -r * 0.05, r * 0.11, r * 0.11, beam && k > 0 ? '#ff5a3c' : '#2a1c4a');
    },

    // A fencer: hat and plume, cape, the off hand raised behind, the rapier
    // drawn back en garde on the wind-up and out at full stretch on the
    // blow. The riposte cuts across; the flèche blade glows red.
    duelist(ctx, e, s) {
      const r = s.r, F = Art.fig, a = e.atk;
      F.begin(ctx, e, s, Art.figs.lean, s.dark, '#9a8a80', s.dark);
      F.st.stance += r * 0.12;
      F.body();
      const R = F.R;
      const ext = F.A.ext < 0 ? 0.55 : F.A.ext;
      F.hold(1, R.sx[1] + R.reach * ext, R.sy[1] + r * 0.25 * (1 - ext));
      F.hold(0, R.sx[0] - r * 0.45, R.sy[0] - r * 0.55);
      F.draw(ctx, e, s, Art.torso.duelist);
      const h = R.arm[1];
      let ang = -0.15 * s.pose.tell;
      if (a && a.def.id === 'riposte' && a.t >= a.def.wind) ang = U.lerp(-0.9, 0.7, U.clamp((a.t - a.def.wind) / (a.def.active + 0.08), 0, 1));
      const red = a && a.def.kind === 'red' && a.t < a.def.wind + a.def.active;
      ctx.strokeStyle = red ? '#ffb08a' : '#e8e8f0';
      if (red) { ctx.shadowBlur = 10; ctx.shadowColor = '#ff5a3c'; }
      ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.moveTo(h.ex, h.ey); ctx.lineTo(h.ex + Math.cos(ang) * r * 1.8, h.ey + Math.sin(ang) * r * 1.8); ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = '#e2b34a'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(h.ex + Math.cos(ang) * r * 0.15, h.ey + Math.sin(ang) * r * 0.15, r * 0.2, ang - 1.6, ang + 1.6); ctx.stroke();
      F.fist(ctx, 1, '#9a8a80');
    },

    // Molten stone. Both fists go up for the smash; for the leap it crouches
    // deep, rises off the floor (its shadow stays where it took off) and
    // comes down with its arms over its head.
    slaghulk(ctx, e, s) {
      const r = s.r, F = Art.fig, a = e.atk;
      const leap = a && a.def.shape === 'leap';
      let lift = 0;
      if (leap && a.t >= a.def.wind && a.t < a.def.wind + a.def.active) {
        lift = Math.sin(U.clamp((a.t - a.def.wind) / a.def.active, 0, 1) * Math.PI) * r * 1.8;
        ctx.translate(0, -lift);
      }
      F.begin(ctx, e, s, Art.figs.brute, s.dark, s.body, s.dark);
      if (leap && a.t < a.def.wind) F.st.crouch += r * 0.2 * s.pose.tell;
      F.body();
      const R = F.R;
      const smashWind = a && a.def.id === 'smash' && a.t < a.def.wind;
      if (lift > 0 || smashWind || (leap && a.t < a.def.wind)) {
        F.hold(1, R.sx[1] + r * 0.2, R.sy[1] - r * (0.5 + 0.45 * (lift > 0 ? 1 : s.pose.tell)));
        F.hold(0, R.sx[0] + r * 0.1, R.sy[0] - r * (0.5 + 0.45 * (lift > 0 ? 1 : s.pose.tell)));
      } else {
        F.hold(1, r * (0.9 + s.pose.tell * 0.55), r * 0.35 + s.gait.cycle * r * 0.08);
      }
      F.draw(ctx, e, s, Art.torso.slaghulk);
    },

    // Update 5.0: the Cursed-Totem companion is drawn as the companion it
    // was (Art.ally), in the totem's red; the plain figure if that is unknown.
    turncoat(ctx, e, s) {
      if (e.turnedFrom && Art.ally.looks[e.turnedFrom]) Art.ally.figure(ctx, e, s, Art.ally.looks[e.turnedFrom], true);
      else Art.enemy._default(ctx, e, s);
    },
    companion(ctx, e, s) { Art.enemy._default(ctx, e, s); },
    // A companion at your side (npcs.js hands over a persistent proxy).
    ally(ctx, e, s) { Art.ally.figure(ctx, e, s, Art.ally.looks[e.kind] || Art.ally.looks.disgraced, false); },

    /* ---------------- Update 4.0: Day-ZEE ---------------- */

    shambler(ctx, e, s) { Art.zombie(ctx, e, s, Art.looks.shambler); },
    sprinter(ctx, e, s) { Art.zombie(ctx, e, s, Art.looks.sprinter); },
    spewer(ctx, e, s) { Art.zombie(ctx, e, s, Art.looks.spewer); },
    hazmat(ctx, e, s) { Art.zombie(ctx, e, s, Art.looks.hazmat); },
    grunt(ctx, e, s) {
      Art.zombie(ctx, e, s, Art.looks.grunt);
      Art.rifle(ctx, s, 1.0);
      Art.fig.fist(ctx, 1, Art.looks.grunt.skin);
    },
    gunner(ctx, e, s) {
      Art.zombie(ctx, e, s, Art.looks.gunner);
      // A belt-fed gun, braced at the hip, barrel spinning while it fires.
      const firing = e.atk && e.atk.phase === 'active';
      ctx.fillStyle = '#1e1e22';
      ctx.fillRect(s.r * 0.1, -s.r * 0.15, s.r * 1.6, s.r * 0.42);
      ctx.fillStyle = '#3a3a40';
      for (let i = 0; i < 3; i++) ctx.fillRect(s.r * 1.6, -s.r * 0.12 + i * s.r * 0.13 + (firing ? Math.sin(s.time * 60 + i) * 1.2 : 0), s.r * 0.6, s.r * 0.08);
      ctx.fillStyle = '#c8a040';
      ctx.fillRect(-s.r * 0.2, s.r * 0.25, s.r * 0.5, s.r * 0.12);   // ammo belt
      if (firing && Math.sin(s.time * 50) > 0) Art.blob(ctx, s.r * 2.35, 0, s.r * 0.3, s.r * 0.22, '#ffd27a');
      Art.fig.fist(ctx, 1, Art.looks.gunner.skin);
    },
    grenadier(ctx, e, s) {
      Art.zombie(ctx, e, s, Art.looks.grenadier);
      // Grenades on the bandolier, one raised in hand on the wind-up.
      ctx.fillStyle = '#3f4a2c';
      for (let i = 0; i < 3; i++) Art.blob(ctx, -s.r * 0.35 + i * s.r * 0.28, -s.r * 0.15 + i * s.r * 0.15, s.r * 0.13, s.r * 0.13, '#3f4a2c');
      if (s.pose.tell > 0) {
        const h = Art.fig.R.arm[1];
        Art.blob(ctx, h.ex, h.ey - s.r * 0.1, s.r * 0.2, s.r * 0.2, '#3f4a2c');
      }
    },
    riot(ctx, e, s) {
      Art.zombie(ctx, e, s, Art.looks.riot);
      // A riot shield on the facing side — the side that blocks. The near
      // hand is behind it.
      const guard = e.stagger > 0 ? s.r * 0.4 : s.r * 0.9;
      ctx.fillStyle = 'rgba(160,190,220,.55)';
      ctx.fillRect(guard, -s.r * 1.1, s.r * 0.32, s.r * 2.1);
      ctx.strokeStyle = '#2a3440'; ctx.lineWidth = 2;
      ctx.strokeRect(guard, -s.r * 1.1, s.r * 0.32, s.r * 2.1);
      ctx.fillStyle = '#ffffff';
      ctx.font = `700 ${Math.round(s.r * 0.35)}px system-ui`;
      ctx.save(); ctx.translate(guard + s.r * 0.22, 0); ctx.rotate(Math.PI / 2); ctx.scale(s.flip, 1);
      ctx.textAlign = 'center'; ctx.fillText('POLICE', 0, 0); ctx.restore();
    },
    k9(ctx, e, s) { Art.enemy.hound(ctx, e, s); },
    sniper(ctx, e, s) {
      Art.zombie(ctx, e, s, Art.looks.sniper);
      Art.rifle(ctx, s, 1.6);
      Art.fig.fist(ctx, 1, Art.looks.sniper.skin);
      // The scope glints.
      if (s.pose.tell > 0) {
        ctx.fillStyle = '#ff3b1f';
        ctx.shadowBlur = 10; ctx.shadowColor = '#ff3b1f';
        Art.blob(ctx, s.r * 1.05, -s.r * 0.35 - s.pose.tell * s.r * 0.15, 2.4, 2.4, '#ff3b1f');
        ctx.shadowBlur = 0;
      }
    },

    /* ---------------- Update 5.0: three more for Day-ZEE ---------------- */

    // Mines on the pack; one raised to throw on the wind-up, or the
    // entrenching tool raised to chop.
    sapper(ctx, e, s) {
      Art.zombie(ctx, e, s, Art.looks.sapper);
      if (s.pose.tell <= 0) return;
      const h = Art.fig.R.arm[1], r = s.r;
      if (e.atk && e.atk.def.mine) {
        Art.blob(ctx, h.ex, h.ey - r * 0.12, r * 0.3, r * 0.16, '#5c5a46');
        Art.blob(ctx, h.ex, h.ey - r * 0.2, r * 0.07, r * 0.05, '#ff3b1f');
      } else {
        Art.limb(ctx, h.ex, h.ey, h.ex - r * 0.2, h.ey - r * 0.9, 2.4, '#6b5334');
        ctx.fillStyle = '#8a8f96';
        ctx.fillRect(h.ex - r * 0.42, h.ey - r * 1.25, r * 0.42, r * 0.38);
      }
      Art.fig.fist(ctx, 1, Art.looks.sapper.skin);
    },

    // The fuel tank is on its back (the side that takes double damage); the
    // nozzle's pilot light flares on the wind-up, then the flame plays out
    // along the cone it is aiming.
    incinerator(ctx, e, s) {
      const r = s.r;
      Art.zombie(ctx, e, s, Art.looks.incinerator);
      const nx = r * 0.95, ny = -r * 0.05;
      ctx.fillStyle = '#2a2a2e';
      ctx.fillRect(r * 0.2, ny - r * 0.1, r * 0.8, r * 0.2);
      ctx.fillStyle = '#4a4a52';
      ctx.fillRect(r * 0.85, ny - r * 0.14, r * 0.22, r * 0.28);
      const a = e.atk;
      const burning = a && a.def.cone && a.phase === 'active';
      ctx.shadowBlur = 8 + s.pose.tell * 10; ctx.shadowColor = '#ff8a3c';
      Art.blob(ctx, nx + r * 0.18, ny, r * (0.08 + s.pose.tell * 0.12), r * (0.08 + s.pose.tell * 0.1), '#ffd479');
      ctx.shadowBlur = 0;
      if (burning) {
        // Flipped, not rotated: turn back to the real aim to play the flame.
        ctx.save();
        ctx.translate(nx + r * 0.2, ny);
        ctx.rotate(s.flip > 0 ? a.angle : Math.PI - a.angle);
        const len = a.def.reach, half = a.def.arc / 2;
        const g = ctx.createLinearGradient(0, 0, len, 0);
        g.addColorStop(0, 'rgba(255,240,180,.95)');
        g.addColorStop(0.35, 'rgba(255,138,60,.8)');
        g.addColorStop(1, 'rgba(200,40,20,0)');
        ctx.fillStyle = g;
        ctx.globalAlpha = 0.75 + Math.sin(s.time * 40) * 0.15;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(half) * len, Math.sin(half) * len + Math.sin(s.time * 23) * 4);
        ctx.quadraticCurveTo(len * 1.08, 0, Math.cos(half) * len, -Math.sin(half) * len + Math.sin(s.time * 19) * 4);
        ctx.closePath(); ctx.fill();
        ctx.restore();
      }
      Art.fig.fist(ctx, 1, Art.looks.incinerator.skin);
    },

    // Lanky, jaw hanging; the head goes back and the jaw drops on the
    // wind-up, and rings of sound roll off it on the shriek.
    screamer(ctx, e, s) {
      Art.zombie(ctx, e, s, Art.looks.screamer);
      const a = e.atk;
      if (a && a.def.rally && a.t >= a.def.wind) {
        const k = U.clamp((a.t - a.def.wind) / (a.def.active + a.def.recover), 0, 1);
        ctx.strokeStyle = '#ff5a3c';
        ctx.lineWidth = 2;
        for (let i = 0; i < 3; i++) {
          const rr = s.r * (0.6 + k * 2.2 + i * 0.5);
          ctx.globalAlpha = (1 - k) * (0.8 - i * 0.2);
          ctx.beginPath(); ctx.arc(s.r * 0.4, -s.r * 0.85, rr, -0.8, 0.8); ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }
    },

    // A disc in the dirt. It drops in, arms, blinks; lit, it blinks fast and
    // shows how far it reaches.
    landmine(ctx, e, s) {
      const r = s.r, arm = e.armT > 0;
      const fall = arm ? e.armT * r * 2.2 : 0;
      if (e.lit || !arm) {
        ctx.globalAlpha = e.lit ? 0.5 + Math.sin(s.time * 30) * 0.2 : 0.3;
        ctx.strokeStyle = '#ff3b1f';
        ctx.lineWidth = e.lit ? 2.5 : 1.2;
        ctx.setLineDash([6, 6]);
        // Armed: how close sets it off. Lit: how far the blast reaches.
        ctx.beginPath(); ctx.arc(0, 0, e.lit ? e.def.suicide.radius : e.def.suicide.trigger, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
        ctx.globalAlpha = 1;
      }
      Art.blob(ctx, 0, r * 0.2 - fall, r * 1.1, r * 0.62, s.dark);
      Art.blob(ctx, 0, -fall, r, r * 0.55, s.body);
      ctx.strokeStyle = s.dark; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.ellipse(0, -fall, r * 0.6, r * 0.32, 0, 0, Math.PI * 2); ctx.stroke();
      const on = e.lit ? Math.sin(s.time * 34) > 0 : !arm && Math.sin(s.time * 6 + (e.bob || 0)) > 0.4;
      ctx.fillStyle = on ? '#ff3b1f' : '#5a1410';
      if (on) { ctx.shadowBlur = 10; ctx.shadowColor = '#ff3b1f'; }
      Art.blob(ctx, 0, -fall - r * 0.12, r * 0.2, r * 0.16, ctx.fillStyle);
      ctx.shadowBlur = 0;
    },

    sunminion(ctx, e, s) {
      // A little sun: a spiked corona around a hot core with one eye.
      const r = s.r;
      ctx.fillStyle = '#ff9a2e';
      for (let i = 0; i < 8; i++) {
        const ang = s.time * 1.4 + (i / 8) * Math.PI * 2;
        const len = r * (1.45 + Math.sin(s.time * 5 + i) * 0.15);
        ctx.beginPath();
        ctx.moveTo(Math.cos(ang - 0.25) * r * 0.8, Math.sin(ang - 0.25) * r * 0.8);
        ctx.lineTo(Math.cos(ang) * len, Math.sin(ang) * len);
        ctx.lineTo(Math.cos(ang + 0.25) * r * 0.8, Math.sin(ang + 0.25) * r * 0.8);
        ctx.fill();
      }
      ctx.shadowBlur = 18; ctx.shadowColor = '#ffd27a';
      Art.blob(ctx, 0, 0, r * 0.85, r * 0.85, s.body);
      ctx.shadowBlur = 0;
      Art.blob(ctx, r * 0.15, 0, r * 0.35, r * 0.35, '#fff6d0');
      Art.blob(ctx, r * 0.22, 0, r * 0.14, r * 0.18, '#6b3a08');
    },

    // Colonel Zee: an officer still in uniform, still in command (the cap
    // and medals are in Art.looks.colonel.extra).
    colonel(ctx, e, s) {
      const r = s.r;
      Art.zombie(ctx, e, s, Art.looks.colonel);
      Art.rifle(ctx, s, 1.3);
      // The bayonet glints as he winds up.
      ctx.fillStyle = s.pose.tell > 0 ? '#ffffff' : '#c9ccd2';
      ctx.fillRect(r * 1.45, -r * 0.33 - s.pose.tell * r * 0.15, r * 0.5, r * 0.08);
      Art.fig.fist(ctx, 1, Art.looks.colonel.skin);
    },

    /* ---------------- minibosses ---------------- */

    tank(ctx, e, s) {
      const r = s.r;
      const L = r * 2.3, W = r * 1.7;
      const heading = Math.hypot(e.vx, e.vy) > 6 ? Math.atan2(e.vy, e.vx) : (e._heading || e.face);
      e._heading = heading;
      ctx.rotate(s.flip > 0 ? heading : Math.PI - heading);
      ctx.fillStyle = 'rgba(0,0,0,.35)';
      ctx.fillRect(-L / 2 + 4, -W / 2 + 6, L, W);
      // Treads, rolling.
      ctx.fillStyle = '#1e2214';
      ctx.fillRect(-L / 2, -W / 2, L, W * 0.26);
      ctx.fillRect(-L / 2, W / 2 - W * 0.26, L, W * 0.26);
      ctx.fillStyle = '#3a3e2a';
      const roll = (s.time * Math.hypot(e.vx, e.vy) * 0.3) % 10;
      for (let x = -L / 2 + roll; x < L / 2; x += 10) {
        ctx.fillRect(x, -W / 2, 3, W * 0.26);
        ctx.fillRect(x, W / 2 - W * 0.26, 3, W * 0.26);
      }
      // Hull.
      ctx.fillStyle = s.body;
      ctx.fillRect(-L * 0.45, -W * 0.3, L * 0.9, W * 0.6);
      ctx.fillStyle = s.dark;
      ctx.fillRect(-L * 0.45, -W * 0.3, L * 0.9, W * 0.08);
      ctx.restore(); ctx.save();
      // The turret tracks you separately from the hull.
      const aim = e.atk ? e.atk.angle : e.face;
      ctx.translate(e.x, e.y);
      ctx.rotate(aim);
      ctx.fillStyle = '#2a2f1a';
      ctx.fillRect(r * 0.3, -r * 0.13 + (e.atk && e.atk.phase === 'active' ? -2 : 0), r * 1.5, r * 0.26);
      ctx.fillStyle = e.flash > 0 ? '#ffffff' : '#6b7a44';
      ctx.beginPath(); ctx.arc(0, 0, r * 0.55, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#2a2f1a';
      ctx.fillRect(-r * 0.15, -r * 0.4, r * 0.3, r * 0.22);
      // A star, because it is still army property.
      ctx.fillStyle = '#e8e2d4';
      Art.star(ctx, -r * 0.1, r * 0.15, r * 0.16);
    },

    battleship(ctx, e, s) {
      const r = s.r;
      const L = r * 3.2, W = r * 1.15;
      // A ship does not turn to face you; its guns do.
      if (s.flip < 0) ctx.scale(-1, 1);
      const bob = Math.sin(s.time * 1.2) * 1.5;
      ctx.translate(0, bob);
      // Wake / water foam.
      ctx.globalAlpha = 0.3;
      Art.blob(ctx, 0, 0, L * 0.58, W * 0.75, '#bfe0ff');
      ctx.globalAlpha = 1;
      // Hull: pointed bow at +x.
      ctx.fillStyle = s.dark;
      ctx.beginPath();
      ctx.moveTo(L / 2, 0);
      ctx.lineTo(L * 0.3, -W / 2); ctx.lineTo(-L / 2, -W / 2);
      ctx.lineTo(-L / 2, W / 2); ctx.lineTo(L * 0.3, W / 2);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = e.flash > 0 ? '#ffffff' : '#a8b0b8';
      ctx.beginPath();
      ctx.moveTo(L * 0.44, 0);
      ctx.lineTo(L * 0.27, -W * 0.38); ctx.lineTo(-L * 0.46, -W * 0.38);
      ctx.lineTo(-L * 0.46, W * 0.38); ctx.lineTo(L * 0.27, W * 0.38);
      ctx.closePath(); ctx.fill();
      // Deck planking.
      ctx.strokeStyle = 'rgba(60,66,74,.35)';
      ctx.lineWidth = 1;
      for (let k = -2; k <= 2; k++) {
        ctx.beginPath(); ctx.moveTo(-L * 0.45, k * W * 0.14); ctx.lineTo(L * 0.3, k * W * 0.14); ctx.stroke();
      }
      // Bridge and funnel.
      ctx.fillStyle = '#4a525c';
      ctx.fillRect(-L * 0.08, -W * 0.24, L * 0.18, W * 0.48);
      ctx.fillStyle = '#2a2e34';
      ctx.fillRect(-L * 0.22, -W * 0.14, L * 0.09, W * 0.28);
      if (Math.random() < 0.3) Art.blob(ctx, -L * 0.18 - Math.random() * 8, -Math.random() * 6, 4, 4, 'rgba(60,60,60,.5)');
      // Turrets, every one swung toward you.
      const aim = (e.atk ? e.atk.angle : e.face);
      const local = s.flip < 0 ? Math.PI - aim : aim;
      for (const tx of [L * 0.28, L * 0.16, -L * 0.32]) {
        ctx.save();
        ctx.translate(tx, 0);
        ctx.rotate(local);
        ctx.fillStyle = '#20242a';
        ctx.fillRect(r * 0.1, -r * 0.1, r * 0.55, r * 0.07);
        ctx.fillRect(r * 0.1, r * 0.03, r * 0.55, r * 0.07);
        ctx.fillStyle = '#7a848f';
        ctx.beginPath(); ctx.arc(0, 0, r * 0.2, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
    },

    colossus(ctx, e, s) {
      // Stone on the rig: boulder fists on heavy arms, the near one thrown
      // forward on the strike, the far one held back.
      const r = s.r, F = Art.fig;
      F.begin(ctx, e, s, Art.figs.colossus, s.dark, s.dark, s.dark);
      F.body();
      const reach = r * (0.95 + s.pose.tell * 0.5);
      F.hold(1, reach, r * 0.25);
      F.hold(0, -r * 0.75, r * 0.25 + s.gait.cycle * r * 0.1);
      F.draw(ctx, e, s, Art.torso.colossus);
    },

    broodmother(ctx, e, s) {
      const r = s.r;
      // Eight legs, scuttling — at the pace it actually moves (Update 5.0),
      // barely twitching when it stands.
      const ph0 = s.gait.phase * 2.2, amp = 0.08 + 0.17 * Math.min(1, s.gait.walk);
      ctx.strokeStyle = s.dark; ctx.lineWidth = r * 0.14; ctx.lineCap = 'round';
      for (let i = 0; i < 4; i++) {
        for (let side = -1; side <= 1; side += 2) {
          const ph = Math.sin(ph0 + i * 1.3 + (side > 0 ? 0 : 1.5)) * amp;
          const bx = r * (0.45 - i * 0.3);
          ctx.beginPath();
          ctx.moveTo(bx, side * r * 0.3);
          ctx.lineTo(bx + r * 0.3, side * r * (0.95 + ph));
          ctx.lineTo(bx + r * (0.1 + ph), side * r * 1.4);
          ctx.stroke();
        }
      }
      Art.blob(ctx, -r * 0.45, 0, r * 0.8, r * 0.65, s.body);          // abdomen
      ctx.fillStyle = '#c4e86b';
      ctx.beginPath(); ctx.moveTo(-r * 0.6, -r * 0.2); ctx.lineTo(-r * 0.3, 0); ctx.lineTo(-r * 0.6, r * 0.2); ctx.fill();
      Art.blob(ctx, r * 0.45, 0, r * 0.42, r * 0.38, s.dark);          // head
      ctx.fillStyle = '#ff6b52';
      for (let i = 0; i < 4; i++) ctx.fillRect(r * 0.55 + (i % 2) * r * 0.14, -r * 0.18 + Math.floor(i / 2) * r * 0.2, 2.6, 2.6);
      // Fangs, open on the wind-up.
      const open = 0.15 + s.pose.tell * 0.35;
      Art.limb(ctx, r * 0.8, -r * 0.08, r * 1.05, -r * (0.1 + open), 2.4, '#e8dcc4');
      Art.limb(ctx, r * 0.8, r * 0.08, r * 1.05, r * (0.1 + open), 2.4, '#e8dcc4');
    },

    hexknight(ctx, e, s) {
      // The hexed blade in the near hand, raised behind on the wind-up and
      // cut through on the strike; the off hand out for balance.
      const r = s.r, F = Art.fig;
      const ang = -0.9 + s.pose.tell * 1.6;
      F.begin(ctx, e, s, Art.figs.knight, '#3a2a4c', '#3a2a4c', s.dark);
      F.body();
      F.hold(1, Math.cos(ang) * r * 0.55, Math.sin(ang) * r * 0.55);
      F.hold(0, -r * 0.55, r * 0.1 - s.pose.tell * r * 0.25);
      F.draw(ctx, e, s, Art.torso.hexknight);
      // The blade, hexed: it trails violet.
      ctx.save();
      ctx.rotate(ang);
      ctx.fillStyle = '#d9c8ff';
      ctx.shadowBlur = 16; ctx.shadowColor = '#c06aff';
      ctx.fillRect(r * 0.55, -2.5, r * 1.6, 5);
      ctx.restore();
      F.fist(ctx, 1, '#3a2a4c');
    },

    abomination(ctx, e, s) {
      // One arm far bigger than the other: the huge one swings out on the
      // strike, the stunted one hangs.
      const r = s.r, F = Art.fig;
      F.begin(ctx, e, s, Art.figs.abomination, s.dark, s.dark, s.dark);
      F.body();
      const reach = r * (1.0 + s.pose.tell * 0.5);
      F.hold(1, reach, r * 0.2);
      F.hold(0, -r * 0.8, r * 0.2 + s.gait.cycle * r * 0.1);
      F.draw(ctx, e, s, Art.torso.abomination);
      F.fist(ctx, 1, s.dark, r * 0.5);
    },

    johnspace(ctx, e, s) {
      // Ordinary bloke, hands in pockets, right up until he isn't.
      const r = s.r, F = Art.fig;
      F.begin(ctx, e, s, Art.figs.john, e.enraged ? '#c8452f' : s.body, '#e8dcc4', s.dark);
      const jab = e.companion ? (e.jab || 0) : 0;
      if (e.uppercut > 0) F.st.lean -= 0.18 * (e.uppercut / 0.3);
      if (jab > 0) { F.st.lean += 0.1 * jab; F.st.step += r * 0.2 * jab; }
      F.body();
      if (e.companion && e.fighting) {
        // On your side: alternating jabs along the punch, the other fist up.
        const near = e.jabSide !== -1;
        const dx = Math.abs(Math.cos(e.face)), dy = Math.sin(e.face) * 0.6;
        const ext = r * (0.7 + 1.0 * jab);
        const up = e.uppercut > 0 ? -r * 0.9 * (e.uppercut / 0.3) : 0;
        F.hold(near ? 1 : 0, dx * ext, dy * ext - r * 0.1 + (near ? up : 0));
        F.hold(near ? 0 : 1, r * 0.55, -r * 0.45);
      } else if (e.companion) {
        F.st.hands[0] = F.st.hands[1] = false;
        F.hold(1, r * 0.3, r * 0.2);
        F.hold(0, -r * 0.05, r * 0.2);
      } else if (e.enraged) {
        // Fists up.
        const reach = r * (0.85 + s.pose.tell * 0.5);
        F.hold(1, reach, r * 0.1);
        F.hold(0, reach * 0.7, -r * 0.45);
      } else {
        // Hands in his pockets.
        F.st.hands[0] = F.st.hands[1] = false;
        F.hold(1, r * 0.3, r * 0.2);
        F.hold(0, -r * 0.05, r * 0.2);
      }
      F.draw(ctx, e, s, Art.torso.john);
      if (!e.companion && !e.enraged) {
        ctx.globalAlpha = 0.5;
        ctx.fillStyle = '#cfe0f5';
        ctx.font = '9px system-ui';
        ctx.textAlign = 'center';
        ctx.scale(s.flip, 1);   // keep the text readable when facing left
        ctx.fillText('...', 0, -r * 1.5);
        ctx.globalAlpha = 1;
      }
    },
  },
};

/* ------------------------------------------------------------------ */
/* Update 5.0: the four-limb rig.                                       */
/*                                                                      */
/* A reusable skeleton: shoulders and hips hang off a torso that can    */
/* lean, crouch, lunge and breathe, and each arm and leg is a two-bone  */
/* limb solved with simple IK, so a hand can sit on a weapon grip and a */
/* foot can stay planted while the body bobs over it.                   */
/*                                                                      */
/* Everything is data: a creature is a `spec` (bone lengths, anchors,   */
/* widths, colours) plus a `state` it fills each frame from what the    */
/* game already tracks (walk phase, attack phase, charge...). The rig   */
/* only reads that state. It draws in local space facing +x (the caller */
/* flips, never rotates) and allocates nothing per frame: `create()`    */
/* and `state()` hand out the scratch objects once.                     */
/*                                                                      */
/*   R = Art.rig.create(); st = Art.rig.state();     // once            */
/*   Art.rig.body(R, spec, st);     // torso transform, shoulders, hips */
/*   ...set st.hx/st.hy (or leave st.free) from R.sx/R.sy...           */
/*   Art.rig.limbs(R, spec, st);    // feet + arm IK                    */
/*   Art.rig.draw(ctx, R, spec, st, torsoFn, a, b);                    */
/* ------------------------------------------------------------------ */

Art.rig = {
  FAR: 0,
  NEAR: 1,

  // One scratch skeleton. Index 0 is the far limb (drawn behind the torso),
  // 1 the near one. Arms: root = shoulder, mid = elbow, end = hand.
  // Legs: root = hip, mid = knee, end = foot.
  create() {
    const limb = () => ({ rx: 0, ry: 0, mx: 0, my: 0, ex: 0, ey: 0 });
    return {
      arm: [limb(), limb()],
      leg: [limb(), limb()],
      sx: [0, 0], sy: [0, 0],     // shoulder anchors, after lean
      ox: 0, oy: 0,               // upper-body offset (lunge, crouch, breath)
      lean: 0, pivotY: 0,         // torso rotation and the hip it turns about
      reach: 0,                   // full arm length
    };
  },

  // The per-frame input. Fill what applies; the rest stays neutral.
  state() {
    return {
      phase: 0,      // walk cycle angle
      walk: 0,       // 0 still .. 1 full stride
      dir: 1,        // +1 striding forward, -1 backing away
      bobY: 0,       // body bob already in the origin; feet subtract it to stay planted
      lean: 0,       // torso tilt in radians, + leans forward
      crouch: 0,     // hips drop by this many px (bends the knees)
      stance: 0,     // feet spread wider by this many px each
      lunge: 0,      // upper body shifted forward by this many px
      step: 0,       // near foot steps forward by this many px
      breath: 0,     // shoulders rise by this many px
      shake: 0,      // tremble, px
      free: [true, true],   // a free hand hangs and counter-swings by itself
      hx: [0, 0], hy: [0, 0],
      tint: null,    // overrides every limb colour (hurt flash)
      hands: [true, true],  // draw a hand at the end of each arm
    };
  },

  /* Two-bone IK from a root toward a target with bone lengths a and b.
     Writes the middle joint (elbow / knee) into out.mx/my and the end
     (clamped to reach) into out.ex/ey. `bend` (+1/-1) picks which side the
     joint bows: in facing-right space +1 drops an arm's elbow, -1 pushes a
     leg's knee forward. */
  ik(out, sx, sy, tx, ty, a, b, bend) {
    let dx = tx - sx, dy = ty - sy;
    let d = Math.hypot(dx, dy);
    if (d < 1e-4) { dx = 0; dy = 1; d = 1; }
    const ux = dx / d, uy = dy / d;
    const max = a + b - 0.01, min = Math.abs(a - b) + 0.01;
    if (d > max) d = max; else if (d < min) d = min;
    let c = (a * a + d * d - b * b) / (2 * a * d);
    c = c > 1 ? 1 : c < -1 ? -1 : c;
    const s = Math.sqrt(1 - c * c) * bend;
    out.rx = sx; out.ry = sy;
    out.mx = sx + a * (c * ux - s * uy);
    out.my = sy + a * (c * uy + s * ux);
    out.ex = sx + ux * d;
    out.ey = sy + uy * d;
    return out;
  },

  // Torso transform, shoulder anchors and hips, from the state.
  body(R, spec, st) {
    R.lean = st.lean;
    R.pivotY = spec.hipY;
    R.ox = st.lunge + st.shake;
    R.oy = st.crouch - st.breath;
    R.reach = spec.armA + spec.armB - 0.2;
    const c = Math.cos(st.lean), s = Math.sin(st.lean);
    for (let i = 0; i < 2; i++) {
      // Shoulders sit on the leaning torso: rotate about the hip.
      const bx = (i ? spec.shoulderX : -spec.shoulderX) + (spec.shoulderOX || 0);
      const by = spec.shoulderY - spec.hipY;
      R.sx[i] = bx * c - by * s + R.ox;
      R.sy[i] = bx * s + by * c + spec.hipY + R.oy;
    }
  },

  // Feet (stride with planted contact, lifted swing) and both arms.
  limbs(R, spec, st) {
    const hipY = spec.hipY + st.crouch;
    const ground = spec.groundY - st.bobY;
    for (let i = 0; i < 2; i++) {
      const side = i ? 1 : -1;
      const th = st.phase + (i ? 0 : Math.PI);
      const sn = Math.sin(th), cs = Math.cos(th);
      // The foot moves with the body while it is lifted (cs > 0) and is
      // planted, sliding back under the body, while it is down.
      const lift = cs > 0 ? cs * spec.lift * st.walk : 0;
      const ox = spec.hipOX || 0;   // beasts: the hind legs sit behind the body
      const hx = side * spec.hipX + ox + st.lunge * 0.35;
      const fx = side * (spec.hipX + st.stance) + ox + st.dir * sn * spec.stride * st.walk + (i ? st.step : 0);
      Art.rig.ik(R.leg[i], hx, hipY, fx, ground - lift, spec.legA, spec.legB, -1);

      let tx, ty;
      if (spec.quad) {
        // Beasts: the "arms" are forelegs, a quarter-cycle out of step.
        const q = st.phase + (i ? Math.PI * 0.5 : Math.PI * 1.5);
        const ql = Math.cos(q) > 0 ? Math.cos(q) * spec.lift * st.walk : 0;
        tx = R.sx[i] + st.dir * Math.sin(q) * spec.stride * st.walk;
        ty = ground - ql;
      } else if (st.free[i]) {
        // A free hand hangs by the hip and swings against its own leg.
        tx = R.sx[i] - st.dir * sn * spec.armSwing * st.walk + 1;
        ty = R.sy[i] + R.reach * 0.86;
      } else {
        tx = st.hx[i]; ty = st.hy[i];
      }
      Art.rig.ik(R.arm[i], R.sx[i], R.sy[i], tx, ty, spec.armA, spec.armB, 1);
    }
  },

  // One stroked polyline per limb; legs get a short foot.
  limb(ctx, L, w, col, foot) {
    ctx.strokeStyle = col;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(L.rx, L.ry);
    ctx.lineTo(L.mx, L.my);
    ctx.lineTo(L.ex, L.ey);
    if (foot) ctx.lineTo(L.ex + foot, L.ey);
    ctx.stroke();
  },

  hand(ctx, L, r, col) {
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.arc(L.ex, L.ey, r, 0, Math.PI * 2); ctx.fill();
  },

  /* Back leg, front leg, back arm, torso (the caller's function, drawn in
     the leaning upper-body frame), front arm. */
  draw(ctx, R, spec, st, torsoFn, a, b) {
    const t = st.tint;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    Art.rig.limb(ctx, R.leg[0], spec.legW, t || spec.colLegFar, spec.foot);
    Art.rig.limb(ctx, R.leg[1], spec.legW, t || spec.colLeg, spec.foot);
    Art.rig.limb(ctx, R.arm[0], spec.armW, t || spec.colArmFar, 0);
    if (st.hands[0]) Art.rig.hand(ctx, R.arm[0], spec.handR, t || spec.colHandFar);
    ctx.save();
    ctx.translate(R.ox, R.oy + R.pivotY);
    ctx.rotate(R.lean);
    ctx.translate(0, -R.pivotY);
    torsoFn(ctx, a, b, R);
    ctx.restore();
    Art.rig.limb(ctx, R.arm[1], spec.armW, t || spec.colArm, 0);
    if (st.hands[1]) Art.rig.hand(ctx, R.arm[1], spec.handR, t || spec.colHand);
  },

  // A darker shade of a #rrggbb colour for the far limbs. Memoised, so it
  // only allocates the first time a colour is seen.
  _shades: new Map(),
  shade(hex, k) {
    const key = hex + k;
    let v = Art.rig._shades.get(key);
    if (!v) {
      const n = parseInt(hex.slice(1), 16);
      const f = (c) => Math.round(c * k);
      v = `rgb(${f(n >> 16 & 255)},${f(n >> 8 & 255)},${f(n & 255)})`;
      Art.rig._shades.set(key, v);
    }
    return v;
  },

  /* Builds a spec from a few body measurements. Task-sized creatures only
     need: h (height), w (width), arm (bone length), and colours. Shoulder,
     hip and ground lines follow the same proportions as the player. */
  spec(o) {
    const h = o.h, legLen = h * (0.78 - 0.42);
    const arm = o.arm || h * 0.36;
    return {
      shoulderX: o.shoulderX !== undefined ? o.shoulderX : o.w * 0.12,
      shoulderY: -h * 0.27,
      hipX: o.hipX !== undefined ? o.hipX : o.w * 0.12,
      hipY: h * 0.42,
      groundY: h * 0.78,
      legA: legLen * 0.56, legB: legLen * 0.56,
      armA: arm, armB: arm,
      stride: o.stride !== undefined ? o.stride : legLen * 0.62,
      lift: legLen * 0.32,
      armSwing: o.armSwing !== undefined ? o.armSwing : arm * 0.55,
      armW: o.armW || 3.4, legW: o.legW || 4.4,
      foot: o.foot !== undefined ? o.foot : 2.2,
      handR: o.handR || 2.1,
      quad: !!o.quad,
      colArm: o.armCol, colArmFar: Art.rig.shade(o.armCol, 0.72),
      colHand: o.handCol, colHandFar: Art.rig.shade(o.handCol, 0.8),
      colLeg: o.legCol, colLegFar: Art.rig.shade(o.legCol, 0.72),
    };
  },
};

/* ------------------------------------------------------------------ */
/* The player. One body, but each class silhouettes differently: the    */
/* Tanker is broad and armoured, the Mage is robed, the Ranger is lean. */
/* Update 5.0: on the rig — two arms and two legs, a hand on the weapon */
/* and per-state poses for walking, attacking, charging, blocking and   */
/* parrying.                                                            */
/* ------------------------------------------------------------------ */

Art.player = {
  /* Proportions and clothes per class, now also rig measurements: `arm` is
     one arm bone's length, `armW`/`legW` the limb thickness, `glove` the
     hand colour (null: bare skin). */
  build: {
    melee: { w: 15, h: 18, headR: 6.6, shoulders: 1.15, robe: false, helm: 'band', arm: 6.4, armW: 3.8, legW: 4.4, glove: '#8f7245' },
    tanker: { w: 19, h: 19, headR: 6.8, shoulders: 1.35, robe: false, helm: 'full', arm: 6.8, armW: 4.8, legW: 5.2, glove: '#8fa0b4', handR: 2.6 },
    ranger: { w: 13, h: 17, headR: 6.2, shoulders: 0.95, robe: false, helm: 'hood', arm: 6.6, armW: 3.2, legW: 4, glove: null },
    necromancer: { w: 14, h: 18, headR: 6.3, shoulders: 1.0, robe: true, helm: 'hood', arm: 6.2, armW: 3.6, legW: 3.8, glove: null },
    mage: { w: 13, h: 18, headR: 6.2, shoulders: 0.95, robe: true, helm: 'hood', arm: 6.2, armW: 3.6, legW: 3.8, glove: null },
    ninja: { w: 13, h: 17, headR: 6.1, shoulders: 1.0, robe: false, helm: 'mask', arm: 6.4, armW: 3.2, legW: 4, glove: null },
  },

  SKIN: '#f0e6d2',
  LEGS: '#4a4038',
  bob: 1.6,            // px the body rises and falls per step (the renderer adds it)

  /* What the weapon drawing needs from this frame's pose, filled by draw():
     gx/gy  the main-hand grip, as an offset from the player's position —
            the weapon is drawn there, rotated to the aim;
     mx/my, ox/oy  the main and off hand in that weapon frame;
     tilt   the sword's angle off the aim; fire  0..1 just after a shot. */
  hands: {
    gx: 0, gy: 0, mx: 0, my: 0, ox: 0, oy: 0, tilt: 0, fire: 0,
    mwx: 0, mwy: 0, mainOver: false, glow: false, riposte: -1,
  },

  _rig: Art.rig.create(),
  _st: Art.rig.state(),
  // Per-class choices for this frame (reused): main-arm angle off the aim
  // and reach (0..1 of the arm), and where the off hand goes — 0 free,
  // 1 weapon frame (relative to the grip), 2 aim frame from the far
  // shoulder, 3 body frame from the far shoulder.
  _ctl: { ang: 0, reach: 0.75, off: 0, ox: 0, oy: 0, mainOver: true, hands: true },
  _fire: { cd: 0, peak: 0 },
  _specs: {},
  _time: 0,

  specFor(p, b) {
    let s = Art.player._specs[p.classId];
    if (!s) {
      s = Art.player._specs[p.classId] = Art.rig.spec({
        h: b.h, w: b.w, arm: b.arm,
        armW: b.armW, legW: b.legW, handR: b.handR || 2.2,
        // Shoulders at the edges of the mantle, so both arms read.
        shoulderX: b.w * b.shoulders * 0.4,
        hipX: b.w * 0.22,
        armCol: p.cls.torso, handCol: b.glove || Art.player.SKIN, legCol: Art.player.LEGS,
      });
    }
    return s;
  },

  /* The sword's angle off the aim. A swing keeps the exact sweep the hit
     arc uses; the other poses raise the blade on the facing side. */
  swordTilt(p, flip) {
    const sw = p.swing;
    if (sw) return U.lerp(-1.3 * sw.side, 1.3 * sw.side, U.clamp(sw.t / sw.dur, 0, 1));
    if (p.parryFlash > 0) {
      const f = 1 - p.parryFlash / PARRY.flash;
      return U.lerp(-1.4, 1.2, 1 - (1 - f) * (1 - f)) * flip;   // the riposte cut
    }
    if (p.parryT > 0) return -1.35 * flip;                        // blade up, guard
    if (p.charging) return (-0.5 - 1.2 * U.clamp(p.chargeT / p.heavyChargeTime, 0, 1)) * flip;
    return -0.5 * flip;
  },

  // How far the slingshot pouch is drawn back: held at rest, snapped
  // forward on a shot and re-drawn, pulled all the way on a charge.
  slingPull(p) {
    if (p.charging) return 4 + 10 * U.clamp(p.chargeT / p.heavyChargeTime, 0, 1);
    return 4 * (1 - Art.player.hands.fire);
  },

  /* Per-class arm work. Each reads the shared sub-states (`k`) and writes
     the main arm's angle and reach and the off hand's target into `c`; it
     may also adjust the body state `st`. */
  hold: {
    melee(p, c, st, k) {
      c.ang = k.tilt * 0.55;
      c.reach = k.swing >= 0 ? 0.72 + 0.28 * Math.sin(k.swing * Math.PI)
        : k.riposte >= 0 ? 0.6 + 0.4 * Math.sin(k.riposte * Math.PI)
          : k.parry ? 0.55 : k.charge >= 0 ? 0.62 : 0.75;
      if (p.slotDef && p.slotDef.id === 'doubleSword') {
        c.off = 1; c.ox = -2; c.oy = 7;
      } else if (k.charge >= 0 || k.parry) {
        c.off = 3; c.ox = 6; c.oy = 6;              // off hand out for balance
      }
      if (k.swing >= 0) {
        const s = Math.sin(k.swing * Math.PI);
        st.lean += 0.14 * s * (p.swing.heavy ? 1.6 : 1);
        st.step += 2.5 * s;
      }
    },
    ranger(p, c, st, k) {
      if (p.weaponTier > Seq.FIRST) {
        // Rifle: shouldered, off hand on the foregrip, kicks on each shot.
        c.reach = 0.72 - 0.14 * k.fire;
        c.off = 1; c.ox = 13; c.oy = 2;
        st.lean -= 0.05 * k.fire;
        return;
      }
      // Slingshot: arm out straight, the off hand holds the pouch.
      c.reach = 0.95;
      c.off = 1; c.ox = 5 - Art.player.slingPull(p); c.oy = 0;
      if (k.charge >= 0) st.lean -= 0.06 * k.charge;
    },
    tanker(p, c, st, k) {
      c.mainOver = false;                       // the hand is behind the shield
      if (k.block) {
        c.reach = 0.86;
        c.off = 1; c.ox = 4; c.oy = 9;          // both hands on the shield
      } else if (k.swing >= 0) {
        const s = Math.sin(k.swing * Math.PI);  // the bash punches out
        c.reach = 0.5 + 0.5 * s;
        st.lunge += 3 * s;
        st.lean += 0.12 * s;
      } else if (k.parry || k.riposte >= 0) {
        c.reach = k.riposte >= 0 ? 0.6 + 0.4 * Math.sin(k.riposte * Math.PI) : 0.9;
        c.off = 1; c.ox = 4; c.oy = 9;
      } else {
        c.reach = 0.6;
      }
    },
    necromancer(p, c, st, k) { Art.player.hold.mage(p, c, st, k); },
    mage(p, c, st, k) {
      const flip = k.flip;
      c.ang = -0.2 * flip;
      c.reach = 0.7;
      if (k.charge >= 0) {
        // Staff raised high, off hand lifted to gather the spell.
        c.ang = (-0.2 - 0.8 * k.charge) * flip;
        c.reach = 0.7 + 0.28 * k.charge;
        c.off = 3; c.ox = 3; c.oy = -4 - 4 * k.charge;
      } else if (k.parry) {
        c.ang = -0.7 * flip; c.reach = 0.55;
        c.off = 3; c.ox = 5; c.oy = 1;
      } else if (k.riposte >= 0) {
        c.reach = 0.55 + 0.43 * Math.sin(k.riposte * Math.PI);
      } else if (k.fire > 0.05) {
        // Cast: the staff lifts and the off hand pushes the spell out.
        c.ang = (-0.2 - 0.5 * k.fire) * flip;
        c.reach = 0.7 + 0.25 * k.fire;
        c.off = 2; c.ox = 6 + 6 * k.fire; c.oy = 3 * flip;
      }
    },
    ninja(p, c, st, k) {
      const flip = k.flip;
      c.mainOver = false;
      c.hands = false;                          // the fists are the weapon
      c.off = 2;
      let jabM = 0, jabO = 0;
      if (k.swing >= 0) {
        // Alternating jabs, each fist on its own arm.
        const j = Math.sin(k.swing * Math.PI);
        if (p.swing.side === 1) jabM = j; else jabO = j;
        st.lean += 0.08 * j;
      } else if (k.riposte >= 0) {
        jabM = Math.sin(k.riposte * Math.PI);
      }
      c.ang = 0.15 * flip;
      c.reach = 0.58 + 0.42 * jabM;
      let offReach = 0.5 + 0.48 * jabO;
      if (k.charge >= 0) { c.reach = 0.58 - 0.18 * k.charge; offReach = 0.5 - 0.14 * k.charge; }
      if (k.parry) { c.ang = -0.35 * flip; c.reach = 0.45; offReach = 0.55; }
      const R = Art.player._rig;
      c.ox = R.reach * offReach; c.oy = -3 * flip;
    },
  },

  // Shared sub-states, computed once per frame.
  _k: { flip: 1, charge: -1, block: false, parry: false, riposte: -1, swing: -1, fire: 0, tilt: 0 },

  draw(ctx, p, x, y, time) {
    const P = Art.player;
    const b = P.build[p.classId] || P.build.melee;
    const spec = P.specFor(p, b);
    const R = P._rig, st = P._st, c = P._ctl, k = P._k, H = P.hands;
    const flip = Math.cos(p.aim) < 0 ? -1 : 1;
    P._time = time;

    // --- read the state the game keeps (never write it) ---
    k.flip = flip;
    k.charge = p.charging ? U.clamp(p.chargeT / p.heavyChargeTime, 0, 1) : -1;
    k.block = p.isBlocking();
    k.parry = p.parryT > 0;
    k.riposte = p.parryFlash > 0 ? 1 - p.parryFlash / PARRY.flash : -1;
    k.swing = p.swing ? U.clamp(p.swing.t / p.swing.dur, 0, 1) : -1;
    // A shot or cast has no swing to time it by: watch the attack
    // cooldown jump and fall instead (the art's own memory, not the game's).
    const m = P._fire;
    if (p.attackCd > m.cd + 1e-6) m.peak = p.attackCd;
    m.cd = p.attackCd;
    k.fire = !p.swing && m.peak > 0 ? U.clamp(p.attackCd / m.peak, 0, 1) : 0;
    k.tilt = p.cls.id === 'melee' ? P.swordTilt(p, flip) : 0;

    // --- body: walk, breathe, and the state poses ---
    const sp = Math.hypot(p.vx, p.vy);
    st.walk = p.dashT > 0 ? 1 : U.clamp((sp - 12) / 130, 0, 1);
    st.phase = p.bob * 0.8;
    st.dir = p.vx * flip < -20 ? -1 : 1;
    st.bobY = Math.sin(p.bob) * P.bob;
    st.lean = st.walk * 0.1 + (p.dashT > 0 ? 0.16 : 0);
    st.crouch = 0; st.stance = 0; st.lunge = 0; st.step = 0; st.shake = 0;
    st.breath = (1 - st.walk) * (0.5 + 0.5 * Math.sin(time * 2.2)) * 0.8;
    st.tint = p.hurtFlash > 0 ? '#ffffff' : null;
    if (k.block) {
      // Brace: planted wide, low, leaning into the shield.
      st.stance = 5; st.crouch = 2; st.lean += 0.1;
    } else if (k.charge >= 0) {
      // Coil: weight back, feet set; a tremble once it is full.
      st.lean -= 0.12 * k.charge; st.stance = 3; st.crouch = 1.2 * k.charge;
      if (k.charge >= 1) st.shake = Math.sin(time * 70) * 0.55;
    }
    if (k.parry) { st.lean -= 0.06; st.stance += 2; }
    if (k.riposte >= 0) {
      const s = Math.sin(k.riposte * Math.PI);
      st.lunge += 3 * s; st.lean += 0.12 * s; st.step += 2 * s;
    }

    R.reach = spec.armA + spec.armB - 0.2;   // hold() sizes reaches by it
    c.ang = 0; c.reach = 0.75; c.off = 0; c.ox = 0; c.oy = 0; c.mainOver = true; c.hands = true;
    (P.hold[p.cls.id] || P.hold.melee)(p, c, st, k);

    Art.rig.body(R, spec, st);

    // --- hands: the grip in world offsets, then into the rig's frame ---
    const ang = p.aim + c.ang + Math.sin(st.phase) * 0.06 * st.walk;
    const rr = R.reach * U.clamp(c.reach, 0.2, 1);
    H.gx = flip * R.sx[1] + Math.cos(ang) * rr;
    H.gy = R.sy[1] + Math.sin(ang) * rr;
    st.free[1] = false;
    st.hx[1] = H.gx * flip; st.hy[1] = H.gy;
    const ca = Math.cos(p.aim), sa = Math.sin(p.aim);
    st.free[0] = c.off === 0;
    if (c.off === 1 || c.off === 2) {
      const bx = c.off === 1 ? H.gx : flip * R.sx[0];
      const by = c.off === 1 ? H.gy : R.sy[0];
      st.hx[0] = (bx + ca * c.ox - sa * c.oy) * flip;
      st.hy[0] = by + sa * c.ox + ca * c.oy;
    } else if (c.off === 3) {
      st.hx[0] = R.sx[0] + c.ox; st.hy[0] = R.sy[0] + c.oy;
    }
    st.hands[0] = st.hands[1] = c.hands;
    Art.rig.limbs(R, spec, st);

    // Hand positions in the weapon frame, for drawWeapon.
    H.mwx = flip * R.arm[1].ex; H.mwy = R.arm[1].ey;
    let dx = H.mwx - H.gx, dy = H.mwy - H.gy;
    H.mx = dx * ca + dy * sa; H.my = -dx * sa + dy * ca;
    dx = flip * R.arm[0].ex - H.gx; dy = R.arm[0].ey - H.gy;
    H.ox = dx * ca + dy * sa; H.oy = -dx * sa + dy * ca;
    H.tilt = k.tilt;
    H.fire = k.fire;
    H.mainOver = c.mainOver;
    H.glow = k.charge >= 1 && !k.block;
    H.riposte = k.riposte;

    ctx.save();
    ctx.translate(x, y);
    ctx.scale(flip, 1);
    Art.rig.draw(ctx, R, spec, st, P.torso, p, b);
    ctx.restore();
  },

  // Torso, mantle, head and helm, in the rig's leaning upper-body frame.
  torso(ctx, p, b) {
    const time = Art.player._time;
    // Robe flares for casters; plate squares off for the Tanker.
    ctx.fillStyle = p.hurtFlash > 0 ? '#ffffff' : '#d8d2c4';
    if (b.robe) {
      ctx.beginPath();
      ctx.moveTo(-b.w * 0.4, -b.h * 0.34);
      ctx.lineTo(b.w * 0.4, -b.h * 0.34);
      ctx.lineTo(b.w * 0.62, b.h * 0.5);
      ctx.lineTo(-b.w * 0.62, b.h * 0.5);
      ctx.closePath(); ctx.fill();
    } else {
      ctx.fillRect(-b.w / 2, -b.h * 0.34, b.w, b.h * 0.84);
    }

    // Class-coloured mantle across the shoulders.
    ctx.fillStyle = p.cls.torso;
    ctx.fillRect(-b.w / 2 * b.shoulders, -b.h * 0.34, b.w * b.shoulders, b.h * 0.3);
    if (p.cls.id === 'tanker') {
      ctx.fillStyle = 'rgba(255,255,255,.14)';
      ctx.fillRect(-b.w / 2 * b.shoulders, -b.h * 0.34, b.w * b.shoulders, 3);
    }

    // Head, then the helm or hood over it.
    ctx.fillStyle = p.hurtFlash > 0 ? '#ffffff' : Art.player.SKIN;
    ctx.beginPath(); ctx.arc(0, -b.h * 0.62, b.headR, 0, Math.PI * 2); ctx.fill();
    if (b.helm === 'hood') {
      ctx.fillStyle = p.cls.torso;
      ctx.beginPath();
      ctx.arc(0, -b.h * 0.64, b.headR + 1.4, Math.PI * 0.92, Math.PI * 2.08);
      ctx.closePath(); ctx.fill();
    } else if (b.helm === 'mask') {
      // Wrapped head, a slit for the eyes, and the tails of the knot.
      ctx.fillStyle = p.cls.torso;
      ctx.beginPath(); ctx.arc(0, -b.h * 0.64, b.headR + 1, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = Art.player.SKIN;
      ctx.fillRect(-b.headR * 0.2, -b.h * 0.7, b.headR * 1.1, 2.4);
      ctx.strokeStyle = p.cls.color;
      ctx.lineWidth = 1.6;
      const flow = Math.sin(time * 9) * 2;
      ctx.beginPath();
      ctx.moveTo(-b.headR, -b.h * 0.66);
      ctx.lineTo(-b.headR - 7, -b.h * 0.6 + flow);
      ctx.moveTo(-b.headR, -b.h * 0.62);
      ctx.lineTo(-b.headR - 6, -b.h * 0.5 - flow);
      ctx.stroke();
    } else if (b.helm === 'full') {
      ctx.fillStyle = p.cls.torso;
      ctx.beginPath(); ctx.arc(0, -b.h * 0.64, b.headR + 1.2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#14171c';
      ctx.fillRect(-b.headR * 0.75, -b.h * 0.68, b.headR * 1.5, 2.6);
    } else {
      ctx.fillStyle = p.cls.color;
      ctx.fillRect(-b.headR, -b.h * 0.72, b.headR * 2, 2.4);
    }
  },

  /* Drawn after the weapon: the main hand closed over the grip, the glow of
     a full charge, and the glint of a successful parry's riposte. */
  drawHands(ctx, p, x, y, time) {
    const H = Art.player.hands;
    if (!H.mainOver && !H.glow && H.riposte < 0) return;
    const b = Art.player.build[p.classId] || Art.player.build.melee;
    const spec = Art.player.specFor(p, b);
    const hx = x + H.mwx, hy = y + H.mwy;
    const a0 = ctx.globalAlpha;   // keep the i-frame blink and the Ninja's hiding
    ctx.save();
    if (H.mainOver) {
      ctx.fillStyle = p.hurtFlash > 0 ? '#ffffff' : spec.colHand;
      ctx.beginPath(); ctx.arc(hx, hy, spec.handR, 0, Math.PI * 2); ctx.fill();
    }
    if (H.glow) {
      ctx.globalAlpha = a0 * (0.45 + Math.sin(time * 30) * 0.2);
      ctx.fillStyle = p.cls.color;
      ctx.shadowBlur = 14; ctx.shadowColor = p.cls.color;
      ctx.beginPath(); ctx.arc(hx, hy, 4.5, 0, Math.PI * 2); ctx.fill();
    }
    if (H.riposte >= 0) {
      ctx.globalAlpha = a0 * (1 - H.riposte);
      ctx.fillStyle = '#ffffff';
      ctx.shadowBlur = 12; ctx.shadowColor = '#8fd4ff';
      Art.star(ctx, x + H.gx + Math.cos(p.aim) * 10, y + H.gy + Math.sin(p.aim) * 10, 4 + 7 * H.riposte);
    }
    ctx.restore();
  },

  /* Update 5.0: the Ninja's Blitz trail. Each afterimage is an outline of
     the body where you were, in its own hue, so the trail runs through the
     rainbow; `life` is how long each one lasts, for the fade. */
  drawGhosts(ctx, p, ghosts, life) {
    const b = Art.player.build[p.classId] || Art.player.build.melee;
    ctx.save();
    ctx.lineWidth = 1.6;
    for (const g of ghosts) {
      const k = U.clamp(g.t / life, 0, 1);
      const col = `hsl(${Math.round(g.hue)}, 100%, 65%)`;
      ctx.globalAlpha = k * 0.7;
      ctx.strokeStyle = col;
      ctx.shadowColor = col;
      ctx.shadowBlur = 6;
      ctx.save();
      ctx.translate(g.x, g.y);
      ctx.scale(Math.cos(g.aim) < 0 ? -1 : 1, 1);
      ctx.strokeRect(-b.w / 2, -b.h * 0.34, b.w, b.h * 0.84);
      ctx.beginPath();
      ctx.moveTo(-b.w * 0.22, b.h * 0.5); ctx.lineTo(-b.w * 0.28, b.h * 0.72);
      ctx.moveTo(b.w * 0.22, b.h * 0.5); ctx.lineTo(b.w * 0.28, b.h * 0.72);
      ctx.stroke();
      ctx.beginPath(); ctx.arc(0, -b.h * 0.64, b.headR + 1, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  },
};

/* ------------------------------------------------------------------ */
/* Update 5.0: the cast on the rig.                                     */
/*                                                                      */
/* Every humanoid and legged creature — enemies, minibosses, bosses and */
/* companions — now stands on Art.rig, the skeleton the player uses.    */
/* A creature is a figure (Art.figs: bone lengths and anchors in units  */
/* of its radius, so one figure fits every size) plus its colours, and  */
/* its draw function does four things:                                   */
/*                                                                      */
/*   F.begin(ctx, e, s, fig, arm, hand, leg)  walk, breath, attack body */
/*   F.body()                                  torso, shoulders          */
/*   F.hold(i, x, y) / F.strike(i, dy)         hands on the weapon       */
/*   F.draw(ctx, e, s, torsoFn)                limbs + its own torso     */
/*                                                                      */
/* then draws its weapon from the same numbers the hands were given.    */
/* Attack tells are untouched: the weapon positions and the pose         */
/* transform are exactly what they were, the arms now simply reach them. */
/* Like Art.pose, nothing here writes game state; the only memory is     */
/* the walk clock gait() keeps on the creature. One scratch skeleton,    */
/* one state, specs cached per figure and radius: no per-frame garbage. */
/* ------------------------------------------------------------------ */

Art.fig = {
  R: Art.rig.create(),
  st: Art.rig.state(),
  // The attack in progress, by phase: each runs 0..1 through its phase and
  // is -1 outside it. `ext` is where an attacking hand sits along its reach
  // (drawn back on the wind-up, full on the blow, -1 with no attack); `k`
  // the recoil/stagger from Art.recoilAmount.
  A: { wind: -1, act: -1, rec: -1, ext: -1, k: 0 },
  sp: null,
  r: 0,
  look: null,          // the zombie or ally look being drawn
  _specs: new Map(),

  // A figure: measurements in units of the radius.
  def(o) {
    return Object.assign({
      sh: -0.55, sx: 0.4, hip: 0.45, hx: 0.24, ground: 1.12,
      arm: 0.5, armW: 0.24, legW: 0.3, hand: 0.19, foot: 0.16,
      stride: Art.STRIDE, lean: 0, bob: 0.06, quad: false, sox: 0, hox: 0, fly: false,
    }, o);
  },

  spec(Fg, r) {
    let m = Art.fig._specs.get(Fg);
    if (!m) { m = new Map(); Art.fig._specs.set(Fg, m); }
    let sp = m.get(r);
    if (!sp) {
      sp = Art.rig.spec({
        h: r * 2, w: r * 2, arm: Fg.arm * r,
        armW: Math.max(1.4, Fg.armW * r), legW: Math.max(1.6, Fg.legW * r),
        handR: Math.max(1.3, Fg.hand * r), foot: Fg.foot * r,
        shoulderX: Fg.sx * r, hipX: Fg.hx * r, quad: Fg.quad,
        armCol: '#808080', handCol: '#808080', legCol: '#808080',
      });
      sp.shoulderY = Fg.sh * r;
      sp.hipY = Fg.hip * r;
      sp.groundY = Fg.ground * r;
      const leg = sp.groundY - sp.hipY;
      sp.legA = sp.legB = leg * 0.56;
      sp.stride = Fg.stride * r;
      sp.lift = leg * 0.3;
      sp.armSwing = Fg.arm * r * 0.5;
      sp.shoulderOX = Fg.sox * r;
      sp.hipOX = Fg.hox * r;
      sp.bobAmp = Fg.bob * r;
      sp._a = sp._h = sp._l = '';
      m.set(r, sp);
    }
    return sp;
  },

  // Limb colours; the far-side shades are only recomputed when they change.
  paint(sp, arm, hand, leg) {
    if (sp._a !== arm) { sp._a = arm; sp.colArm = arm; sp.colArmFar = Art.rig.shade(arm, 0.72); }
    if (sp._h !== hand) { sp._h = hand; sp.colHand = hand; sp.colHandFar = Art.rig.shade(hand, 0.8); }
    if (sp._l !== leg) { sp._l = leg; sp.colLeg = leg; sp.colLegFar = Art.rig.shade(leg, 0.72); }
  },

  begin(ctx, e, s, Fg, arm, hand, leg) {
    const F = Art.fig, st = F.st, A = F.A, g = s.gait, r = s.r;
    const sp = F.spec(Fg, r);
    F.sp = sp; F.r = r;
    F.paint(sp, arm || '#555555', hand || '#cccccc', leg || '#444444');

    // Walk: the phase gait() integrates; flyers kick their dangling legs.
    const w = Fg.fly ? 0.3 : (g.walk > 1.3 ? 1.3 : g.walk);
    st.walk = w;
    st.phase = Fg.fly ? s.time * 7 + (e.bob || 0) : g.phase;
    st.dir = g.dir;
    const b = Fg.fly ? 0 : sp.bobAmp * (w > 1 ? 1 : w) * Math.abs(Math.sin(g.phase));
    st.bobY = -b;
    if (b) ctx.translate(0, -b);
    st.lean = Fg.lean + g.lean * 0.6;
    st.crouch = 0; st.stance = 0; st.lunge = 0; st.step = 0; st.shake = 0;
    st.breath = (1 - (w > 1 ? 1 : w)) * (0.5 + 0.5 * Math.sin(s.time * 2.2 + (e.bob || 0))) * r * 0.05;
    st.free[0] = st.free[1] = true;
    st.hands[0] = st.hands[1] = true;
    st.tint = e.flash > 0 ? '#ffffff' : null;

    // Attack: coil back on the wind-up, step into the blow, settle.
    A.wind = A.act = A.rec = A.ext = -1;
    const a = e.atk;
    if (a && a.def) {
      const d = a.def;
      if (a.t < d.wind) {
        const k = A.wind = a.t / d.wind;
        st.lean -= 0.1 * k; st.crouch += r * 0.07 * k; st.stance += r * 0.05 * k;
        A.ext = 0.45 - 0.4 * k;
      } else if (a.t < d.wind + d.active) {
        const k = A.act = (a.t - d.wind) / d.active;
        const f = 1 - 0.5 * k;
        st.lean += 0.14 * f; st.step += r * 0.25 * f; st.lunge += r * 0.06 * f;
        A.ext = 1;
      } else {
        const k = A.rec = U.clamp((a.t - d.wind - d.active) / d.recover, 0, 1);
        const q = (1 - k) * (1 - k);
        st.lean += 0.08 * q; st.step += r * 0.15 * q;
        A.ext = 1 - 0.55 * k;
      }
    }
    // Recoil / stagger: sagging at the knees.
    A.k = Art._rc.k;
    if (A.k > 0) { st.lean -= 0.12 * A.k; st.crouch += r * 0.08 * A.k; }
  },

  body() { Art.rig.body(Art.fig.R, Art.fig.sp, Art.fig.st); },

  hold(i, x, y) {
    const st = Art.fig.st;
    st.free[i] = false; st.hx[i] = x; st.hy[i] = y;
  },

  // The attacking hand along its reach; free when there is no attack.
  strike(i, dy) {
    const F = Art.fig, A = F.A;
    if (A.ext < 0) return;
    const R = F.R;
    F.hold(i, R.sx[i] + R.reach * A.ext, R.sy[i] + dy + (1 - A.ext) * F.r * 0.25);
  },

  draw(ctx, e, s, torso) {
    const F = Art.fig, st = F.st, R = F.R;
    // Thrown back: a free hand flies up.
    if (F.A.k > 0.4 && st.free[0]) F.hold(0, R.sx[0] - F.r * 0.3, R.sy[0] - F.r * 0.7 * F.A.k);
    Art.rig.limbs(R, F.sp, st);
    Art.rig.draw(ctx, R, F.sp, st, torso, e, s);
  },

  // Redraw hand i over a weapon drawn after the body.
  fist(ctx, i, col, rad) {
    const F = Art.fig, L = F.R.arm[i];
    ctx.fillStyle = F.st.tint || col;
    ctx.beginPath(); ctx.arc(L.ex, L.ey, rad || F.sp.handR, 0, Math.PI * 2); ctx.fill();
  },
};

// The figures. Units are the creature's radius.
Art.figs = {
  plain: Art.fig.def({}),
  zombie: Art.fig.def({ arm: 0.55, armW: 0.2, legW: 0.24, hand: 0.17, stride: 0.45 }),
  zombieLanky: Art.fig.def({ arm: 0.6, armW: 0.18, legW: 0.22, hand: 0.16, stride: 0.6, hip: 0.4 }),
  skeleton: Art.fig.def({ sx: 0.25, hx: 0.16, arm: 0.55, armW: 0.12, legW: 0.15, hand: 0.13, foot: 0.14 }),
  robed: Art.fig.def({ sx: 0.38, hx: 0.22, arm: 0.5, armW: 0.24, legW: 0.22, hand: 0.17, stride: 0.4 }),
  brute: Art.fig.def({ sh: -0.5, sx: 0.72, hx: 0.36, hip: 0.5, arm: 0.6, armW: 0.38, legW: 0.4, hand: 0.34, foot: 0.2, stride: 0.45, lean: 0.06 }),
  gaunt: Art.fig.def({ sh: -0.7, sx: 0.36, hx: 0.2, hip: 0.55, ground: 1.2, arm: 0.62, armW: 0.16, legW: 0.2, hand: 0.15 }),
  plate: Art.fig.def({ sx: 0.6, hx: 0.3, arm: 0.5, armW: 0.32, legW: 0.36, hand: 0.22, foot: 0.22, stride: 0.42, bob: 0.04 }),
  imp: Art.fig.def({ sh: -0.3, sx: 0.55, hx: 0.3, hip: 0.55, ground: 1.4, arm: 0.5, armW: 0.18, legW: 0.2, hand: 0.15, fly: true }),
  hound: Art.fig.def({
    quad: true, sh: 0.15, sx: 0.08, sox: 0.6, hip: 0.15, hx: 0.08, hox: -0.55, ground: 0.95,
    arm: 0.42, armW: 0.22, legW: 0.22, hand: 0.1, foot: 0.12, stride: 0.5, bob: 0.05,
  }),
  colossus: Art.fig.def({ sh: -0.55, sx: 0.8, hx: 0.4, hip: 0.55, ground: 1.15, arm: 0.6, armW: 0.38, legW: 0.38, hand: 0.42, foot: 0.24, stride: 0.4, bob: 0.03 }),
  knight: Art.fig.def({ sx: 0.5, hx: 0.25, arm: 0.5, armW: 0.24, legW: 0.28, hand: 0.18, foot: 0.2 }),
  abomination: Art.fig.def({ sh: -0.6, sx: 0.8, hx: 0.42, hip: 0.6, ground: 1.15, arm: 0.6, armW: 0.42, legW: 0.42, hand: 0.26, foot: 0.24, stride: 0.4, lean: 0.08 }),
  john: Art.fig.def({ sx: 0.45, hx: 0.26, arm: 0.5, armW: 0.24, legW: 0.28, hand: 0.24 }),
  slab: Art.fig.def({ sh: -0.35, sx: 0.55, hx: 0.3, hip: 0.5, ground: 1.05, arm: 0.62, armW: 0.32, legW: 0.32, hand: 0.34, foot: 0.2, stride: 0.45 }),
  lean: Art.fig.def({ sx: 0.35, hx: 0.26, hip: 0.5, ground: 1.1, arm: 0.62, armW: 0.24, legW: 0.28, hand: 0.24 }),
  ally: Art.fig.def({ sh: -0.6, sx: 0.48, hx: 0.26, hip: 0.45, ground: 1.15, arm: 0.5, armW: 0.24, legW: 0.28, hand: 0.2 }),
  // Grumpy Joe: broad, short in the leg, and he waddles.
  stout: Art.fig.def({ sh: -0.55, sx: 0.58, hx: 0.34, hip: 0.42, ground: 1.08, arm: 0.48, armW: 0.3, legW: 0.34, hand: 0.22, foot: 0.2, stride: 0.36, bob: 0.08 }),
};

/* Day-ZEE looks. A null skin or shirt is the creature's own colour; the
   hands mode says where Art.zombie puts the hands. Static, so drawing one
   allocates nothing. */
Art.looks = {
  shambler: { shirt: '#4a5a6a', skin: null },
  sprinter: { shirt: '#6a3a2a', skin: null, lean: 0.35, lanky: true },
  spewer: {
    shirt: '#5a5a3a', skin: null, belly: 1.35,
    // Bile at the mouth, worse as it loads.
    extra(ctx, e, s, r) {
      const k = s.pose.tell;
      if (k > 0) Art.blob(ctx, r * 0.6, -r * 0.85, r * (0.12 + k * 0.2), r * (0.1 + k * 0.14), '#c4e86b');
    },
  },
  hazmat: {
    shirt: null, skin: '#d8c860', belly: 1.15, hood: '#e0c84a',
    // Gas mask and a cracked visor that glows as it is about to rupture.
    extra(ctx, e, s, r) {
      ctx.fillStyle = '#2a2a24';
      ctx.fillRect(r * 0.2, -r * 1.0, r * 0.45, r * 0.35);
      ctx.fillStyle = s.pose.tell > 0 ? `rgba(196,232,107,${0.4 + s.pose.tell * 0.6})` : '#8a9a6a';
      ctx.fillRect(r * 0.05, -r * 1.28, r * 0.5, r * 0.22);
      ctx.fillStyle = '#1a1a1a';
      ctx.fillRect(-r * 0.15, -r * 0.95, r * 0.22, r * 0.22);   // filter canister
    },
  },
  grunt: { shirt: null, skin: '#9aa87a', helmet: '#4a5a2a', vest: '#3a4426', hands: 'rifle', len: 1.0 },
  gunner: { shirt: null, skin: '#8a9a6a', helmet: '#3a4426', vest: '#2a3018', belly: 1.25, hands: 'gun' },
  grenadier: { shirt: null, skin: '#9aa87a', helmet: '#5a4a2a', vest: '#4a3a1e', hands: 'grenade' },
  riot: { shirt: null, skin: '#8a9a7a', helmet: '#1c222c', visor: true, hands: 'shield' },
  sniper: { shirt: '#4a5a3a', skin: '#8a9a7a', hood: '#3c4a2c', ghillie: true, hands: 'rifle', len: 1.6 },
  // Update 5.0.
  sapper: {
    shirt: null, skin: '#9aa87a', helmet: '#4a4a32', vest: '#3a3a26', hands: 'grenade',
    // A pack of mines on the back.
    extra(ctx, e, s, r) {
      ctx.fillStyle = '#3a3a26';
      ctx.fillRect(-r * 0.85, -r * 0.6, r * 0.4, r * 0.95);
      for (let i = 0; i < 3; i++) {
        Art.blob(ctx, -r * 0.65, -r * 0.45 + i * r * 0.3, r * 0.22, r * 0.11, '#5c5a46');
        Art.blob(ctx, -r * 0.65, -r * 0.49 + i * r * 0.3, r * 0.05, r * 0.04, '#8a2a1a');
      }
    },
  },
  incinerator: {
    shirt: null, skin: '#8a9a6a', vest: '#4a3a1e', belly: 1.15, hands: 'gun',
    // The fuel tank on the back, glowing at the seams, and a gas mask.
    extra(ctx, e, s, r) {
      ctx.fillStyle = '#7a2a1a';
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(-r * 1.0, -r * 0.75, r * 0.5, r * 1.2, r * 0.2) : ctx.rect(-r * 1.0, -r * 0.75, r * 0.5, r * 1.2);
      ctx.fill();
      ctx.fillStyle = `rgba(255,170,70,${0.45 + Math.sin(s.time * 5 + (e.bob || 0)) * 0.25})`;
      ctx.fillRect(-r * 0.97, -r * 0.2, r * 0.44, r * 0.08);
      ctx.fillRect(-r * 0.97, r * 0.15, r * 0.44, r * 0.08);
      ctx.fillStyle = '#2a2a24';
      ctx.fillRect(r * 0.2, -r * 1.0, r * 0.45, r * 0.35);
      ctx.fillStyle = '#c8452f';
      ctx.fillRect(r * 0.3, -r * 1.15, r * 0.3, r * 0.12);
    },
  },
  screamer: {
    shirt: '#5a4a4a', skin: null, lean: 0.25, lanky: true,
    // The jaw hangs open, and drops further as the shriek is drawn in.
    extra(ctx, e, s, r) {
      const k = e.atk && e.atk.def.rally ? s.pose.tell : 0;
      Art.blob(ctx, r * 0.4, -r * 0.62 + k * r * 0.12, r * 0.15, r * (0.1 + k * 0.22), '#2a0c0c');
    },
  },
  colonel: {
    shirt: '#4a5a32', skin: '#9aa87a', vest: '#3a4426', belly: 1.1, hands: 'rifle', len: 1.3,
    // Officer's cap and a chest of medals.
    MEDALS: ['#ffd479', '#c8452f', '#7ea8ff', '#ffd479'],
    extra(ctx, e, s, r) {
      ctx.fillStyle = '#2a3218';
      ctx.fillRect(r * 0.0, -r * 1.42, r * 0.62, r * 0.16);
      ctx.fillRect(r * 0.05, -r * 1.56, r * 0.5, r * 0.16);
      ctx.fillStyle = '#ffd479';
      ctx.fillRect(r * 0.24, -r * 1.52, r * 0.1, r * 0.08);
      for (let i = 0; i < 4; i++) {
        ctx.fillStyle = Art.looks.colonel.MEDALS[i];
        ctx.fillRect(-r * 0.3 + i * r * 0.14, -r * 0.4, r * 0.1, r * 0.14);
      }
    },
  },
};

/* Torsos: each creature's body and head, drawn by Art.rig.draw in the
   leaning upper-body frame between the far limbs and the near ones. */
Art.torso = {
  plain(ctx, e, s) {
    const r = s.r;
    ctx.fillStyle = s.body;
    ctx.fillRect(-r * 0.6, -r * 0.85, r * 1.2, r * 1.38);
    ctx.fillStyle = s.dark;
    ctx.fillRect(-r * 0.6, -r * 0.85, r * 1.2, r * 0.38);
    Art.blob(ctx, 0, -r * 1.25, r * 0.5, r * 0.5, s.body);
    Art.eyes(ctx, r * 0.12, -r * 1.32, r * 0.17, Math.max(2.4, r * 0.18), e.aggro ? '#ff6b52' : '#1a1a20');
  },

  skeleton(ctx, e, s) {
    const r = s.r;
    Art.limb(ctx, -r * 0.05, r * 0.5, -r * 0.05, -r * 0.45, r * 0.34, s.body);
    ctx.strokeStyle = s.dark;
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(-r * 0.45, -r * 0.35 + i * r * 0.25);
      ctx.lineTo(r * 0.3, -r * 0.35 + i * r * 0.25);
      ctx.stroke();
    }
    Art.blob(ctx, 0, -r * 0.88, r * 0.52, r * 0.5, s.body);
    Art.eyes(ctx, 0, -r * 0.98, 3.6, 3, '#2a2418');
  },

  sentinel(ctx, e, s) {
    const r = s.r;
    ctx.fillStyle = s.dark;
    ctx.beginPath();
    ctx.moveTo(-r * 0.75, r * 0.95);
    ctx.lineTo(-r * 0.5, -r * 0.7);
    ctx.lineTo(r * 0.5, -r * 0.7);
    ctx.lineTo(r * 0.75, r * 0.95);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = s.body;
    ctx.beginPath();
    ctx.moveTo(-r * 0.55, -r * 0.55);
    ctx.quadraticCurveTo(0, -r * 1.5, r * 0.55, -r * 0.55);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#1a1a20';
    ctx.fillRect(-r * 0.28, -r * 0.85, r * 0.56, r * 0.22);
    ctx.fillStyle = e.aggro ? '#ff6b52' : '#5e5238';
    ctx.fillRect(-r * 0.2, -r * 0.8, r * 0.14, r * 0.12);
    ctx.fillRect(r * 0.06, -r * 0.8, r * 0.14, r * 0.12);
  },

  brute(ctx, e, s) {
    const r = s.r;
    ctx.fillStyle = s.body;
    ctx.beginPath();
    ctx.moveTo(-r * 0.95, r * 0.55);
    ctx.lineTo(-r * 0.8, -r * 0.75);
    ctx.lineTo(r * 0.8, -r * 0.75);
    ctx.lineTo(r * 0.95, r * 0.55);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = s.dark;
    ctx.fillRect(-r * 0.85, -r * 0.75, r * 1.7, r * 0.3);
    Art.blob(ctx, 0, -r * 1.0, r * 0.4, r * 0.36, s.body);
    Art.eyes(ctx, 0, -r * 1.08, 3.4, 3, e.aggro ? '#ff6b52' : '#2a1d13');
  },

  revenant(ctx, e, s) {
    const r = s.r;
    ctx.fillStyle = s.body;
    ctx.beginPath();
    ctx.moveTo(-r * 0.48, r * 0.75);
    ctx.lineTo(-r * 0.42, -r * 0.9);
    ctx.lineTo(r * 0.42, -r * 0.9);
    ctx.lineTo(r * 0.48, r * 0.75);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = s.dark;
    ctx.beginPath();
    ctx.moveTo(-r * 0.42, -r * 0.9); ctx.lineTo(0, -r * 0.2);
    ctx.lineTo(r * 0.42, -r * 0.9); ctx.closePath(); ctx.fill();
    Art.blob(ctx, 0, -r * 1.15, r * 0.38, r * 0.44, s.body);
    Art.eyes(ctx, 0, -r * 1.25, 3.2, 3, '#ff3b1f');
  },

  ironclad(ctx, e, s) {
    const r = s.r;
    ctx.fillStyle = s.body;
    ctx.fillRect(-r * 0.72, -r * 0.85, r * 1.44, r * 1.38);
    ctx.fillStyle = s.dark;
    ctx.fillRect(-r * 0.72, -r * 0.85, r * 1.44, r * 0.34);
    // Helm with a visor slit.
    Art.blob(ctx, 0, -r * 1.08, r * 0.44, r * 0.42, s.body);
    ctx.fillStyle = '#14171c';
    ctx.fillRect(-r * 0.34, -r * 1.14, r * 0.68, r * 0.16);
    if (e.aggro) {
      ctx.fillStyle = '#ff6b52';
      ctx.fillRect(-r * 0.22, -r * 1.12, r * 0.14, r * 0.1);
      ctx.fillRect(r * 0.08, -r * 1.12, r * 0.14, r * 0.1);
    }
  },

  k9(ctx, e, s) {
    Art.torso.hound(ctx, e, s);
    // A torn vest and the patch still hanging on.
    ctx.fillStyle = '#2a2a2a';
    ctx.fillRect(-s.r * 0.6, -s.r * 0.5, s.r * 1.1, s.r * 0.5);
    ctx.fillStyle = '#c8b060';
    ctx.fillRect(-s.r * 0.25, -s.r * 0.42, s.r * 0.35, s.r * 0.2);
  },

  lancer(ctx, e, s) {
    const r = s.r;
    // Ghostly robe with a ragged hem.
    ctx.fillStyle = s.body;
    ctx.beginPath();
    ctx.moveTo(-r * 0.6, -r * 0.7);
    ctx.lineTo(r * 0.6, -r * 0.7);
    for (let i = 0; i <= 4; i++) {
      const hx = r * 0.7 - i * r * 0.35;
      ctx.lineTo(hx, r * (0.95 + ((i % 2) ? 0.2 : 0) + Math.sin(s.time * 6 + i) * 0.08));
    }
    ctx.closePath(); ctx.fill();
    Art.blob(ctx, 0, -r * 0.95, r * 0.45, r * 0.45, s.dark);
    ctx.fillStyle = '#e8fff8';
    ctx.fillRect(-r * 0.3, -r * 1.0, r * 0.6, 2.4);                             // visor slit
  },

  colossus(ctx, e, s) {
    const r = s.r;
    // A stacked body of stone with violet cracks.
    ctx.fillStyle = s.body;
    ctx.beginPath();
    ctx.moveTo(-r * 1.0, r * 0.65); ctx.lineTo(-r * 0.85, -r * 0.8);
    ctx.lineTo(r * 0.85, -r * 0.8); ctx.lineTo(r * 1.0, r * 0.65);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#d0a6ff'; ctx.lineWidth = 2;
    ctx.globalAlpha = 0.6 + Math.sin(s.time * 4) * 0.3;
    ctx.beginPath();
    ctx.moveTo(-r * 0.4, -r * 0.6); ctx.lineTo(-r * 0.1, -r * 0.1); ctx.lineTo(-r * 0.3, r * 0.4);
    ctx.moveTo(r * 0.3, -r * 0.7); ctx.lineTo(r * 0.5, -r * 0.2);
    ctx.stroke();
    ctx.globalAlpha = 1;
    Art.blob(ctx, 0, -r * 1.05, r * 0.42, r * 0.36, s.body);
    Art.eyes(ctx, 0, -r * 1.12, 4, 3.5, '#d0a6ff');
  },

  hexknight(ctx, e, s) {
    const r = s.r;
    // A ragged cloak behind.
    ctx.fillStyle = '#24183a';
    ctx.beginPath(); ctx.moveTo(-r * 0.55, -r * 0.7); ctx.lineTo(-r * 1.1, r * 1.1 + Math.sin(s.time * 4) * 3); ctx.lineTo(-r * 0.3, r * 0.6); ctx.fill();
    ctx.fillStyle = '#3a2a4c';
    ctx.fillRect(-r * 0.6, -r * 0.8, r * 1.2, r * 1.35);
    ctx.fillStyle = s.body;
    ctx.fillRect(-r * 0.6, -r * 0.8, r * 1.2, r * 0.3);
    Art.blob(ctx, 0, -r * 1.1, r * 0.4, r * 0.42, '#3a2a4c');
    ctx.fillStyle = '#e0b3ff';
    ctx.shadowBlur = 10; ctx.shadowColor = '#c06aff';
    ctx.fillRect(-r * 0.25, -r * 1.15, r * 0.5, r * 0.1);
    ctx.shadowBlur = 0;
  },

  ABOM_SPOTS: [-0.4, 0.1, 0.3, -0.3, 0.1, 0.45],
  abomination(ctx, e, s) {
    const r = s.r;
    // A swollen mass of stitched flesh.
    Art.blob(ctx, 0, -r * 0.1, r * 1.05, r * 0.95, s.body);
    ctx.strokeStyle = '#3a2a2a'; ctx.lineWidth = 1.6;
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(-r * 0.5 + i * r * 0.3, -r * 0.7);
      ctx.lineTo(-r * 0.4 + i * r * 0.3, r * 0.4);
      ctx.stroke();
    }
    const P = Art.torso.ABOM_SPOTS;
    for (let i = 0; i < P.length; i += 2) {
      ctx.globalAlpha = 0.6 + Math.sin(s.time * 3 + P[i] * 9) * 0.3;
      Art.blob(ctx, P[i] * r, P[i + 1] * r, r * 0.16, r * 0.14, '#c4e86b');
    }
    ctx.globalAlpha = 1;
    Art.blob(ctx, r * 0.25, -r * 1.05, r * 0.32, r * 0.3, '#9aa87a');
    Art.eyes(ctx, r * 0.3, -r * 1.12, 3.2, 3, '#ff3b1f');
  },

  john(ctx, e, s) {
    const r = s.r;
    ctx.fillStyle = e.enraged ? '#c8452f' : s.body;
    ctx.fillRect(-r * 0.55, -r * 0.75, r * 1.1, r * 1.32);
    Art.blob(ctx, 0, -r * 1.0, r * 0.42, r * 0.44, '#e8dcc4');
    Art.eyes(ctx, 0, -r * 1.08, 3.4, 3, e.enraged ? '#ff3b1f' : '#2b3c66');
  },

  hound(ctx, e, s) {
    const r = s.r;
    const st = s.gait.cycle * r * 0.4;
    Art.blob(ctx, 0, 0, r * 1.05, r * 0.55, s.body);
    // Ribs showing.
    ctx.strokeStyle = 'rgba(0,0,0,.3)';
    ctx.lineWidth = 1.3;
    for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(i * r * 0.25, -r * 0.4); ctx.lineTo(i * r * 0.25, r * 0.3); ctx.stroke(); }
    Art.blob(ctx, r * 0.95, -r * 0.3, r * 0.48, r * 0.38, s.body);
    Art.blob(ctx, r * 1.3, -r * 0.2, r * 0.26, r * 0.18, s.dark);   // snout
    ctx.fillStyle = s.dark;
    ctx.beginPath(); ctx.moveTo(r * 0.75, -r * 0.6); ctx.lineTo(r * 0.85, -r * 1.05); ctx.lineTo(r * 1.0, -r * 0.62); ctx.fill();
    Art.limb(ctx, -r * 1.0, -r * 0.1, -r * 1.5, -r * 0.5 + st * 0.3, r * 0.16, s.dark);   // tail
    ctx.fillStyle = e.aggro ? '#ff6b52' : '#d8d2c4';
    ctx.fillRect(r * 1.05, -r * 0.45, 2.6, 2.6);
  },

  imp(ctx, e, s) {
    const r = s.r;
    const flap = Math.sin(s.time * 18) * 0.5;
    ctx.fillStyle = s.dark;
    for (let side = -1; side <= 1; side += 2) {
      ctx.beginPath();
      ctx.moveTo(-r * 0.2, -r * 0.2);
      ctx.lineTo(-r * 1.3, side * r * (0.9 + flap));
      ctx.lineTo(-r * 0.5, side * r * 0.35);
      ctx.closePath(); ctx.fill();
    }
    ctx.shadowBlur = 14; ctx.shadowColor = '#ff7a3c';
    Art.blob(ctx, 0, 0, r * 0.75, r * 0.85, s.body);
    ctx.shadowBlur = 0;
    // Horns and a little flame on top.
    ctx.fillStyle = s.dark;
    ctx.beginPath(); ctx.moveTo(-r * 0.4, -r * 0.6); ctx.lineTo(-r * 0.55, -r * 1.15); ctx.lineTo(-r * 0.15, -r * 0.75); ctx.fill();
    ctx.beginPath(); ctx.moveTo(r * 0.4, -r * 0.6); ctx.lineTo(r * 0.55, -r * 1.15); ctx.lineTo(r * 0.15, -r * 0.75); ctx.fill();
    Art.blob(ctx, 0, -r * 1.05, r * 0.2, r * 0.3 + Math.sin(s.time * 20) * 1.5, '#ffd479');
    Art.eyes(ctx, r * 0.15, -r * 0.2, 3.2, 3, '#fff1c9');
  },

  /* Update 5.0 bestiary. */
  chanter(ctx, e, s) {
    const r = s.r;
    ctx.fillStyle = s.body;
    ctx.beginPath();
    ctx.moveTo(-r * 0.7, r * 0.95); ctx.lineTo(-r * 0.45, -r * 0.7);
    ctx.lineTo(r * 0.45, -r * 0.7); ctx.lineTo(r * 0.7, r * 0.95);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = s.dark;
    ctx.fillRect(-r * 0.55, r * 0.05, r * 1.1, r * 0.16);
    // Hood, and a deer skull for a face, antlers through the cloth.
    ctx.strokeStyle = '#e8e2d0'; ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-r * 0.15, -r * 1.25); ctx.lineTo(-r * 0.45, -r * 1.75); ctx.lineTo(-r * 0.6, -r * 1.65);
    ctx.moveTo(-r * 0.33, -r * 1.55); ctx.lineTo(-r * 0.2, -r * 1.8);
    ctx.moveTo(r * 0.2, -r * 1.25); ctx.lineTo(r * 0.45, -r * 1.75); ctx.lineTo(r * 0.62, -r * 1.68);
    ctx.stroke();
    Art.blob(ctx, 0, -r * 0.95, r * 0.5, r * 0.48, s.dark);
    Art.blob(ctx, r * 0.1, -r * 0.92, r * 0.3, r * 0.36, '#e8e2d0');
    ctx.fillStyle = e.mend ? '#c8ffb0' : '#5a8a4a';
    ctx.fillRect(r * 0.0, -r * 1.02, r * 0.1, r * 0.1);
    ctx.fillRect(r * 0.2, -r * 1.02, r * 0.1, r * 0.1);
  },

  ghoul(ctx, e, s) {
    const r = s.r;
    // A hunched back, the head hanging out in front of it.
    ctx.fillStyle = s.body;
    ctx.beginPath();
    ctx.moveTo(-r * 0.35, r * 0.7);
    ctx.quadraticCurveTo(-r * 0.8, -r * 0.55, r * 0.05, -r * 0.85);
    ctx.quadraticCurveTo(r * 0.55, -r * 0.75, r * 0.42, -r * 0.15);
    ctx.lineTo(r * 0.3, r * 0.7);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = s.dark; ctx.lineWidth = 1.2;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath(); ctx.moveTo(r * 0.05, -r * 0.3 + i * r * 0.22); ctx.lineTo(r * 0.38, -r * 0.22 + i * r * 0.22); ctx.stroke();
    }
    // The chain wound over the shoulder.
    ctx.strokeStyle = '#8a8478'; ctx.lineWidth = 2; ctx.setLineDash([3, 2]);
    ctx.beginPath(); ctx.moveTo(-r * 0.55, -r * 0.5); ctx.lineTo(r * 0.35, r * 0.45); ctx.stroke();
    ctx.setLineDash([]);
    // A pale skull of a face, the jaw dropping on the wind-up.
    Art.blob(ctx, r * 0.48, -r * 0.78, r * 0.3, r * 0.27, '#d8d0b8');
    Art.blob(ctx, r * 0.58, -r * 0.52 + s.pose.tell * r * 0.1, r * 0.18, r * 0.09, s.dark);
    Art.eyes(ctx, r * 0.55, -r * 0.88, 2.6, 2.4, e.aggro ? '#ffd23a' : '#4a463c');
  },

  duelist(ctx, e, s) {
    const r = s.r;
    // The cape behind, swinging with the step.
    ctx.fillStyle = s.dark;
    ctx.beginPath();
    ctx.moveTo(-r * 0.3, -r * 0.8); ctx.lineTo(-r * 0.95, r * 0.75 + s.gait.cycle * r * 0.15);
    ctx.lineTo(-r * 0.2, r * 0.6); ctx.closePath(); ctx.fill();
    ctx.fillStyle = s.body;
    ctx.fillRect(-r * 0.38, -r * 0.82, r * 0.76, r * 1.32);
    ctx.fillStyle = '#e2b34a';
    ctx.fillRect(-r * 0.38, r * 0.15, r * 0.76, r * 0.1);
    Art.blob(ctx, r * 0.05, -r * 1.08, r * 0.32, r * 0.34, '#9a8a80');
    // Wide hat with a plume.
    ctx.fillStyle = '#1e1416';
    ctx.fillRect(-r * 0.45, -r * 1.36, r * 1.0, r * 0.1);
    ctx.fillRect(-r * 0.2, -r * 1.6, r * 0.5, r * 0.26);
    Art.blob(ctx, -r * 0.3, -r * 1.62, r * 0.32, r * 0.1, s.body);
    ctx.fillStyle = '#ffb347';
    ctx.fillRect(r * 0.12, -r * 1.12, r * 0.1, r * 0.08);
  },

  slaghulk(ctx, e, s) {
    const r = s.r;
    ctx.fillStyle = s.body;
    ctx.beginPath();
    ctx.moveTo(-r * 0.95, r * 0.55); ctx.lineTo(-r * 0.85, -r * 0.7);
    ctx.lineTo(r * 0.85, -r * 0.75); ctx.lineTo(r * 0.95, r * 0.55);
    ctx.closePath(); ctx.fill();
    // Lava in the cracks, brighter as it loads.
    ctx.strokeStyle = '#ff8a3c';
    ctx.lineWidth = 2;
    ctx.globalAlpha = 0.55 + Math.sin(s.time * 3 + (e.bob || 0)) * 0.2 + s.pose.tell * 0.3;
    ctx.shadowBlur = 8; ctx.shadowColor = '#ff8a3c';
    ctx.beginPath();
    ctx.moveTo(-r * 0.5, -r * 0.6); ctx.lineTo(-r * 0.2, -r * 0.1); ctx.lineTo(-r * 0.45, r * 0.4);
    ctx.moveTo(r * 0.2, -r * 0.65); ctx.lineTo(r * 0.45, -r * 0.15); ctx.lineTo(r * 0.3, r * 0.35);
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 1;
    Art.blob(ctx, r * 0.1, -r * 0.95, r * 0.38, r * 0.32, s.dark);
    Art.eyes(ctx, r * 0.15, -r * 1.02, 3.6, 3, '#ffb347');
  },
};

/* ------------------------------------------------------------------ */
/* Update 5.0: companions on the rig.                                   */
/*                                                                      */
/* Each companion kind is a look: what it holds and what it wears. The  */
/* figure reads a few numbers npcs.js hands it on a persistent proxy    */
/* (swingK: 0..1 through a strike or a shot, clapK: through a clap or a */
/* spin, skillK: through a support skill, the aim) — or, for the        */
/* Cursed-Totem turncoat, the ordinary enemy attack state.              */
/* ------------------------------------------------------------------ */

Art.ally = {
  SKIN: '#e8dcc4',
  looks: {
    disgraced: { weapon: 'fists' },
    switcher: { weapon: 'clap' },
    emberknight: { weapon: 'blade', pauldrons: '#3a2418' },
    glasssaint: { weapon: 'fists', halo: true, arm: '#cfe8ff' },
    medic: { weapon: 'pistol', cross: true, band: '#d42a2a' },
    sergeant: { weapon: 'rifle', helmet: '#4a5a2a' },
    // Update 5.0: the ten new companions.
    ossian: { weapon: 'blade', blade: '#e6dcc0', glow: '#fff4d8', pauldrons: '#bfb294', arm: '#8a7f68', hood: '#5c5242' },
    gravekeeper: { weapon: 'staff', staff: '#6b5a48', head: '#9aa0a8', spade: true, hood: '#2c3a2a' },
    fen: { weapon: 'bow', bow: '#5a4a32', band: '#2e6a66' },
    mossling: { weapon: 'fists', cap: '#b6d86a', spots: '#f4f0c8' },
    slaggolem: { weapon: 'fists', arm: '#5a3828', cracks: '#ff8a3c', pauldrons: '#2a1a12' },
    verdigris: { weapon: 'staff', staff: '#3a6a5a', head: '#9ff0d4', orb: true, hood: '#1e4a3c' },
    shardwing: { weapon: 'blade', blade: '#e4dcff', glow: '#c8b4ff', crest: '#c8b4ff' },
    dunn: { weapon: 'pistol', helmet: '#ffc94a', band: '#4a3a14' },
    hazel: { weapon: 'rifle', mask: '#3c4a1a', tank: '#e8f06a' },
    dockhand: { weapon: 'blade', blade: '#8a96a4', glow: '#5a6a7c', anchor: true, band: '#b03a2f' },
    // The secret one: a fat cowboy fanning the hammer of his revolver.
    grumpyjoe: { weapon: 'revolver', fig: 'stout', belly: true, hat: '#6a4626', stache: '#3a2818', brow: true, arm: '#a8743a' },
  },

  figure(ctx, e, s, look, cursed) {
    const r = s.r, F = Art.fig, A = F.A;
    F.look = look;
    F.begin(ctx, e, s, Art.figs[look.fig] || Art.figs.ally, look.arm && !cursed ? look.arm : s.dark, Art.ally.SKIN, s.dark);
    // How far into a strike: a companion's own swing timer, or the enemy
    // attack phases when it has turned.
    let k = -1;
    if (!cursed) {
      if (e.swingK >= 0) {
        k = Math.sin(e.swingK * Math.PI);
        F.st.lean += 0.12 * k; F.st.step += r * 0.2 * k;
      }
      if (e.skillK > 0) { F.st.crouch += r * 0.18 * e.skillK; F.st.lean += 0.1 * e.skillK; }
    } else if (A.ext >= 0) {
      k = A.act >= 0 ? 1 : A.wind >= 0 ? -0.6 * A.wind : 1 - A.rec;
    }
    F.body();
    const R = F.R;
    const ax = Math.abs(Math.cos(e.aim !== undefined ? e.aim : e.face)), ay = Math.sin(e.aim !== undefined ? e.aim : e.face) * 0.7;
    const w = look.weapon;
    if (w === 'clap') {
      // Hands apart, then together on the clap.
      const c = e.clapK > 0 ? Math.sin(Math.min(1, e.clapK * 1.6) * Math.PI * 0.5) : 0;
      F.hold(1, U.lerp(r * 0.85, r * 0.55, c), U.lerp(-r * 0.2, -r * 0.35, c));
      F.hold(0, U.lerp(-r * 0.55, r * 0.5, c), U.lerp(-r * 0.15, -r * 0.35, c));
      if (k > 0) F.hold(1, R.sx[1] + R.reach * (0.5 + 0.5 * k), R.sy[1] + r * 0.2);
    } else if (w === 'blade') {
      // Sword arm swings through the cut; the Flame Wheel spins it round.
      const ang = e.clapK > 0 ? -e.clapK * Math.PI * 4 : k >= 0 ? U.lerp(-1.3, 0.9, cursed ? (k + 0.6) / 1.6 : e.swingK) : -0.9;
      Art.ally.bladeAng = ang;
      F.hold(1, R.sx[1] + Math.cos(ang) * R.reach * 0.75, R.sy[1] + r * 0.35 + Math.sin(ang) * R.reach * 0.6);
    } else if (w === 'pistol') {
      const kick = k > 0 && !cursed ? k : 0;
      if (e.skillK > 0) {
        // Patch Up: both hands down at work.
        F.hold(1, r * 0.75, r * 0.55); F.hold(0, r * 0.45, r * 0.6);
      } else {
        F.hold(1, R.sx[1] + ax * R.reach * (0.92 - 0.15 * kick), R.sy[1] + ay * R.reach - kick * r * 0.15);
      }
    } else if (w === 'revolver') {
      // Gun hand out at the aim; the other hand fans the hammer, sweeping
      // across the gun on every shot.
      const kick = k > 0 && !cursed ? k : 0;
      const gx = R.sx[1] + ax * R.reach * (0.9 - 0.12 * kick), gy = R.sy[1] + ay * R.reach - kick * r * 0.22;
      F.hold(1, gx, gy);
      if (e.fighting || kick > 0) {
        const fan = !cursed && e.swingK >= 0 ? Math.sin(e.swingK * Math.PI) : 0;
        F.hold(0, gx - r * (0.45 - 0.3 * fan), gy - r * (0.3 - 0.12 * fan));
      }
    } else if (w === 'staff') {
      // A long haft in both hands, planted; raised high on the skill, jabbed on a strike.
      const up = e.skillK > 0 && !cursed ? e.skillK : 0;
      const kk = k > 0 ? k : 0;
      F.hold(1, r * 0.7 + kk * R.reach * 0.4, -r * 0.1 - up * r * 0.9);
      F.hold(0, r * 0.25, r * 0.15 - up * r * 0.5);
    } else if (w === 'bow') {
      // Bow arm out at the aim, the draw hand pulled back and let go.
      const kk = k > 0 && !cursed ? k : 0;
      F.hold(1, R.sx[1] + ax * R.reach * 0.95, R.sy[1] + ay * R.reach);
      F.hold(0, R.sx[1] + ax * R.reach * (0.25 + 0.5 * kk), R.sy[1] + ay * R.reach * 0.3);
    } else if (w === 'rifle') {
      const kick = k > 0 && !cursed ? k : 0;
      F.hold(1, r * 0.1 - kick * r * 0.12, -r * 0.2);
      F.hold(0, r * 0.75 - kick * r * 0.12, -r * 0.27);
      if (e.skillK > 0) F.hold(0, -r * 0.05, -r * 1.15);      // radio to the ear
    } else {
      // Fists: jab with one, guard with the other; support skills raise both.
      if (e.skillK > 0 && !cursed) {
        F.hold(1, r * 0.35, -r * 1.35 * e.skillK); F.hold(0, -r * 0.2, -r * 1.25 * e.skillK);
      } else if (k >= 0 || e.fighting) {
        const kk = k > 0 ? k : 0;
        const jab = e.jabSide === -1 ? 0 : 1;
        F.hold(jab, R.sx[jab] + R.reach * (0.4 + 0.6 * kk), R.sy[jab] + r * 0.3 - kk * r * 0.2);
        F.hold(1 - jab, r * 0.5, -r * 0.4);
      }
    }
    F.draw(ctx, e, s, Art.ally.torso);
    // What is in the hand, over it.
    const L = R.arm[1];
    if (w === 'blade') {
      ctx.save();
      ctx.translate(L.ex, L.ey);
      ctx.rotate(Art.ally.bladeAng);
      ctx.shadowBlur = 14; ctx.shadowColor = cursed ? '#ff3b1f' : look.glow || '#ff8a3c';
      ctx.fillStyle = cursed ? '#ff5a3c' : look.blade || '#ffb347';
      ctx.fillRect(2, -2, r * 1.85, 4);
      if (look.anchor) {
        // Lou's anchor: a crossbar and two flukes at the end of the shank.
        ctx.fillRect(r * 1.55, -r * 0.45, 3.5, r * 0.9);
        ctx.beginPath();
        ctx.arc(r * 1.85, 0, r * 0.5, -Math.PI * 0.5, Math.PI * 0.5);
        ctx.lineWidth = 3; ctx.strokeStyle = ctx.fillStyle; ctx.stroke();
      }
      ctx.fillStyle = '#5a4030';
      ctx.fillRect(-2, -3.5, 4, 7);
      ctx.restore();
      F.fist(ctx, 1, Art.ally.SKIN);
    } else if (w === 'pistol' && !(e.skillK > 0)) {
      ctx.save();
      ctx.translate(L.ex, L.ey);
      ctx.rotate(Math.atan2(ay, ax));
      ctx.fillStyle = '#2a2a2e'; ctx.fillRect(0, -2, r * 0.75, 3.4);
      ctx.restore();
      F.fist(ctx, 1, Art.ally.SKIN);
    } else if (w === 'revolver') {
      const kick = k > 0 && !cursed ? k : 0;
      ctx.save();
      ctx.translate(L.ex, L.ey);
      ctx.rotate(Math.atan2(ay, ax) - kick * 0.35);
      ctx.fillStyle = '#3a3a40'; ctx.fillRect(0, -1.7, r * 0.72, 3.4);       // barrel
      ctx.fillStyle = '#5a5a62'; ctx.fillRect(r * 0.02, -2.8, r * 0.26, 5.6); // cylinder
      ctx.fillStyle = '#6a4626'; ctx.fillRect(-r * 0.12, 0, r * 0.16, r * 0.3); // grip
      if (kick > 0.4) {
        ctx.fillStyle = '#ffe3a0';
        ctx.shadowBlur = 10; ctx.shadowColor = '#ffb347';
        ctx.beginPath(); ctx.arc(r * 0.8, 0, r * 0.16 * kick, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
      F.fist(ctx, 1, Art.ally.SKIN);
      if (!F.st.free[0]) F.fist(ctx, 0, Art.ally.SKIN);
    } else if (w === 'staff') {
      // The haft through both fists, and its head: a spade or an orb.
      const H = R.arm[0];
      const a = Math.atan2(L.ey - H.ey, L.ex - H.ex);
      ctx.save();
      ctx.translate(H.ex, H.ey);
      ctx.rotate(a);
      ctx.fillStyle = look.staff || '#6b5a48';
      ctx.fillRect(-r * 0.7, -1.6, r * 2.3, 3.2);
      ctx.translate(r * 1.6, 0);
      if (look.spade) {
        ctx.fillStyle = look.head || '#9aa0a8';
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.32); ctx.lineTo(r * 0.5, -r * 0.26); ctx.lineTo(r * 0.62, 0);
        ctx.lineTo(r * 0.5, r * 0.26); ctx.lineTo(0, r * 0.32); ctx.closePath(); ctx.fill();
      } else {
        ctx.shadowBlur = 12; ctx.shadowColor = look.head || '#ffffff';
        ctx.fillStyle = look.head || '#ffffff';
        ctx.beginPath(); ctx.arc(r * 0.18, 0, r * (0.24 + 0.1 * (e.skillK || 0)), 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
      F.fist(ctx, 1, Art.ally.SKIN);
    } else if (w === 'bow') {
      const H = R.arm[1];
      ctx.save();
      ctx.translate(H.ex, H.ey);
      ctx.rotate(Math.atan2(ay, ax));
      ctx.strokeStyle = look.bow || '#5a4a32'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(-r * 0.25, 0, r * 0.85, -1.1, 1.1); ctx.stroke();
      ctx.strokeStyle = 'rgba(240,236,220,.7)'; ctx.lineWidth = 1;
      const pull = k > 0 && !cursed ? (1 - k) * r * 0.45 : r * 0.1;
      const ex = -r * 0.25 + Math.cos(1.1) * r * 0.85, ey = Math.sin(1.1) * r * 0.85;
      ctx.beginPath(); ctx.moveTo(ex, -ey); ctx.lineTo(ex - pull, 0); ctx.lineTo(ex, ey); ctx.stroke();
      ctx.restore();
      F.fist(ctx, 1, Art.ally.SKIN);
    } else if (w === 'rifle') {
      ctx.fillStyle = look.tank && !cursed ? '#5a5a52' : '#2a2a2e';
      const kick = k > 0 && !cursed ? k * r * 0.12 : 0;
      ctx.fillRect(-r * 0.15 - kick, -r * 0.34, r * 1.65, r * 0.16);
      ctx.fillStyle = '#4a3a24';
      ctx.fillRect(-r * 0.35 - kick, -r * 0.3, r * 0.35, r * 0.2);
      F.fist(ctx, 1, Art.ally.SKIN);
    }
  },
  bladeAng: 0,

  // An afterimage: the figure's silhouette, mid-stride, in one colour.
  ghost(ctx, x, y, r, face, col, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(x, y);
    ctx.scale(Math.cos(face) < 0 ? -1 : 1, 1);
    ctx.fillStyle = col; ctx.strokeStyle = col;
    ctx.lineCap = 'round';
    ctx.lineWidth = r * 0.28;
    ctx.beginPath();
    ctx.moveTo(-r * 0.2, r * 0.45); ctx.lineTo(-r * 0.45, r * 1.1);
    ctx.moveTo(r * 0.2, r * 0.45); ctx.lineTo(r * 0.5, r * 1.05);
    ctx.moveTo(r * 0.35, -r * 0.5); ctx.lineTo(r * 1.2, -r * 0.35);
    ctx.stroke();
    ctx.fillRect(-r * 0.55, -r * 0.75, r * 1.1, r * 1.3);
    ctx.beginPath(); ctx.arc(0, -r * 1.0, r * 0.42, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  },

  // Body, head and what the kind wears, in the leaning frame.
  torso(ctx, e, s) {
    const r = s.r, o = Art.fig.look;
    const cursed = e.type === 'turncoat';
    ctx.fillStyle = s.body;
    ctx.shadowBlur = 9; ctx.shadowColor = cursed ? '#ff3b1f' : s.accent;
    ctx.fillRect(-r * 0.6, -r * 0.9, r * 1.2, r * 1.42);
    ctx.shadowBlur = 0;
    Art.blob(ctx, 0, -r * 1.32, r * 0.52, r * 0.52, s.body);
    const top = -r * 1.32;
    if (o.cracks && !cursed) {
      // Rusk: slag glowing through the cracks.
      ctx.strokeStyle = o.cracks; ctx.lineWidth = 1.4;
      ctx.globalAlpha = 0.7 + Math.sin(s.time * 4) * 0.25;
      ctx.beginPath();
      ctx.moveTo(-r * 0.4, -r * 0.6); ctx.lineTo(-r * 0.1, -r * 0.2); ctx.lineTo(-r * 0.3, r * 0.3);
      ctx.moveTo(r * 0.35, -r * 0.7); ctx.lineTo(r * 0.15, -r * 0.1); ctx.lineTo(r * 0.4, r * 0.25);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    if (o.belly) {
      // Grumpy Joe: a belly over the belt, a second revolver at the hip.
      ctx.fillStyle = s.body;
      ctx.beginPath(); ctx.ellipse(r * 0.08, -r * 0.12, r * 0.8, r * 0.66, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#3a2416'; ctx.fillRect(-r * 0.72, r * 0.3, r * 1.5, r * 0.17);
      ctx.fillStyle = '#e8c060'; ctx.fillRect(r * 0.0, r * 0.28, r * 0.2, r * 0.21);
      ctx.fillStyle = '#5a3a20'; ctx.fillRect(-r * 0.7, r * 0.42, r * 0.22, r * 0.36);
    }
    if (o.tank) { ctx.fillStyle = o.tank; ctx.fillRect(-r * 0.78, -r * 0.8, r * 0.3, r * 0.95); }
    if (o.pauldrons) { ctx.fillStyle = o.pauldrons; ctx.fillRect(-r * 0.68, -r * 0.92, r * 1.36, r * 0.42); }
    if (o.cross) {
      ctx.fillStyle = '#d42a2a';
      ctx.fillRect(-r * 0.12, -r * 0.55, r * 0.24, r * 0.8); ctx.fillRect(-r * 0.38, -r * 0.27, r * 0.76, r * 0.24);
    }
    if (o.band) { ctx.fillStyle = o.band; ctx.fillRect(-r * 0.52, top - r * 0.22, r * 1.04, r * 0.18); }
    if (o.helmet) {
      ctx.fillStyle = o.helmet;
      ctx.beginPath(); ctx.arc(0, top - r * 0.05, r * 0.62, Math.PI, 0); ctx.fill();
    }
    if (o.hood) {
      ctx.fillStyle = o.hood;
      ctx.beginPath(); ctx.arc(0, top - r * 0.02, r * 0.64, Math.PI * 1.05, -Math.PI * 0.05); ctx.fill();
      ctx.fillRect(-r * 0.64, top - r * 0.05, r * 0.16, r * 0.55);
    }
    if (o.cap) {
      // Pip's mushroom cap, spotted.
      ctx.fillStyle = o.cap;
      ctx.beginPath(); ctx.ellipse(0, top - r * 0.25, r * 0.95, r * 0.5, 0, Math.PI, 0); ctx.fill();
      ctx.fillStyle = o.spots || '#ffffff';
      for (const [sx, sy] of [[-0.45, -0.45], [0.1, -0.6], [0.5, -0.4]]) {
        ctx.beginPath(); ctx.arc(r * sx, top + r * sy, r * 0.11, 0, Math.PI * 2); ctx.fill();
      }
    }
    if (o.crest) {
      ctx.fillStyle = o.crest;
      ctx.beginPath();
      ctx.moveTo(-r * 0.2, top - r * 0.45); ctx.lineTo(-r * 0.55, top - r * 1.05); ctx.lineTo(r * 0.05, top - r * 0.5);
      ctx.moveTo(r * 0.05, top - r * 0.5); ctx.lineTo(r * 0.1, top - r * 1.15); ctx.lineTo(r * 0.35, top - r * 0.45);
      ctx.fill();
    }
    if (o.halo) {
      ctx.globalAlpha = 0.5 + Math.sin(s.time * 3) * 0.2 + (e.skillK > 0 ? 0.4 * e.skillK : 0);
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.ellipse(0, top - r * 0.62, r * 0.6, r * 0.2, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = 1;
    }
    if (o.hat) {
      // A cowboy hat: a wide brim and a dented crown.
      ctx.fillStyle = o.hat;
      ctx.beginPath(); ctx.ellipse(0, top - r * 0.32, r * 1.0, r * 0.2, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-r * 0.44, top - r * 0.32); ctx.lineTo(-r * 0.38, top - r * 0.92); ctx.lineTo(0, top - r * 0.78);
      ctx.lineTo(r * 0.38, top - r * 0.92); ctx.lineTo(r * 0.44, top - r * 0.32); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#3a2416'; ctx.fillRect(-r * 0.42, top - r * 0.46, r * 0.84, r * 0.1);
    }
    if (o.stache) {
      ctx.fillStyle = o.stache;
      ctx.beginPath(); ctx.ellipse(r * 0.2, top + r * 0.2, r * 0.3, r * 0.08, 0, 0, Math.PI * 2); ctx.fill();
    }
    if (o.brow && !cursed) {
      // Grumpy, always: brows pulled down to the middle.
      ctx.strokeStyle = 'rgba(30,20,14,.9)'; ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-r * 0.06, top - r * 0.22); ctx.lineTo(r * 0.12, top - r * 0.14);
      ctx.moveTo(r * 0.44, top - r * 0.22); ctx.lineTo(r * 0.26, top - r * 0.14);
      ctx.stroke();
    }
    if (o.mask) {
      // Officer Kyte's respirator: a dark snout and two lenses.
      ctx.fillStyle = o.mask;
      ctx.fillRect(r * 0.05, top + r * 0.05, r * 0.42, r * 0.3);
      ctx.fillStyle = cursed ? '#ff3b1f' : '#cfe8ff';
      ctx.fillRect(r * 0.0, top - r * 0.14, 3, 3);
      ctx.fillRect(r * 0.3, top - r * 0.14, 3, 3);
      return;
    }
    ctx.fillStyle = cursed ? '#ff3b1f' : 'rgba(20,16,24,.85)';
    ctx.fillRect(r * 0.0, top - r * 0.08, 2.3, 2.3);
    ctx.fillRect(r * 0.3, top - r * 0.08, 2.3, 2.3);
  },
};

/* Update 5.0: Judgement and Judgement 2.0, moved here from the renderer's
   drawBossForm onto the rig — a torso, two oversized fists on heavy arms,
   and the gavel-hammer in the near one, raised high on the wind-up and
   brought down on the blow, exactly as before. */
Art.figs.judge = Art.fig.def({ sh: -0.62, sx: 0.48, hx: 0.26, hip: 0.5, ground: 1.15, arm: 0.64, armW: 0.3, legW: 0.34, hand: 0.52, foot: 0.22, stride: 0.45 });

Object.assign(Art.enemy, {
  judgement(ctx, e, s) {
    const r = s.r, t = s.time, F = Art.fig;
    const v2 = e.def.palette === 'verdict';
    const swing = e.atk || e.state === 'chargeWind' || e.state === 'charging' ? 1 : 0;
    const reach = r * (0.95 + swing * 0.5);
    const fist = e.flash > 0 ? '#ffffff' : v2 ? '#ffe6a8' : '#cfc7b8';
    if (v2) {
      ctx.globalAlpha = 0.6 + Math.sin(t * 5) * 0.2;
      ctx.strokeStyle = '#ffb347'; ctx.lineWidth = 3;
      ctx.shadowBlur = 18; ctx.shadowColor = '#ffb347';
      ctx.beginPath(); ctx.ellipse(0, -r * 1.62, r * 0.55, r * 0.16, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.shadowBlur = 0; ctx.globalAlpha = 1;
    }
    F.begin(ctx, e, s, Art.figs.judge, s.dark, fist, s.dark);
    if (swing) F.st.lean += e.atk && e.atk.phase === 'wind' ? -0.08 : 0.1;
    F.body();
    F.hold(1, reach, Math.sin(t * 4 + 1) * 3);
    F.hold(0, -reach * 0.8, Math.sin(t * 4 - 1) * 3);
    F.draw(ctx, e, s, Art.torso.judgement);
    // The hammer, in the near fist.
    const L = F.R.arm[1];
    const lift = e.atk ? (e.atk.phase === 'wind' ? -1.2 : 0.6) : -0.4;
    ctx.save();
    ctx.translate(L.ex, L.ey);
    ctx.rotate(lift);
    ctx.fillStyle = '#6b5a48';
    ctx.fillRect(-3, -r * 1.3, 6, r * 1.3);
    ctx.fillStyle = v2 ? '#ffd479' : '#e8e2d4';
    ctx.fillRect(-r * 0.42, -r * 1.55, r * 0.84, r * 0.42);
    ctx.restore();
    F.fist(ctx, 1, fist);
  },
  judgement2(ctx, e, s) { Art.enemy.judgement(ctx, e, s); },
});

Art.torso.judgement = function (ctx, e, s) {
  const r = s.r;
  ctx.fillStyle = s.body;
  ctx.fillRect(-r * 0.5, -r * 0.95, r, r * 1.5);
  ctx.beginPath(); ctx.arc(0, -r * 1.12, r * 0.42, 0, Math.PI * 2); ctx.fill();
  if (e.def.palette === 'verdict') {
    ctx.fillStyle = '#c8452f';
    ctx.fillRect(-r * 0.3, -r * 1.18, r * 0.6, r * 0.1);   // a red blindfold
  }
};

/* ------------------------------------------------------------------ */
/* Update 5.0: shrine animations.                                       */
/*                                                                      */
/* Shrines are props, drawn by Game.drawProps; this is what moves on    */
/* them, read from the state the prop already has (used, active):       */
/*   idle      runes orbit the stone (faster while a fight is on)       */
/*   use       a flare: a pillar of light and a ring going out          */
/*   break     a burst: shards of the stone thrown out with a ring      */
/* The flare and the burst are timed from the moment the art first sees */
/* the change; a prop first seen already used plays nothing. The memory */
/* (`prop._anim`) is art-only and never saved.                          */
/* ------------------------------------------------------------------ */

Art.shrine = {
  FLARE: 0.9,
  BURST: 1.1,

  // Watch the prop's state; returns its memory with the event times.
  watch(prop, t) {
    let m = prop._anim;
    if (!m) m = prop._anim = { used: !!prop.used, active: !!prop.active, tUse: -99, tAct: -99 };
    if (prop.used && !m.used) m.tUse = t;
    if (prop.active && !m.active) m.tAct = t;
    m.used = !!prop.used; m.active = !!prop.active;
    return m;
  },

  // Small diamond runes on a tilted orbit; the ones behind the stone dim.
  runes(ctx, x, y, col, t, n, rad, speed, alpha) {
    ctx.save();
    ctx.fillStyle = col;
    ctx.shadowBlur = 8; ctx.shadowColor = col;
    for (let i = 0; i < n; i++) {
      const a = t * speed + (i / n) * Math.PI * 2;
      const px = x + Math.cos(a) * rad, py = y + Math.sin(a) * rad * 0.38;
      const s = 2.2 + Math.sin(a) * 0.8;
      ctx.globalAlpha = alpha * (Math.sin(a) > 0 ? 1 : 0.45);
      ctx.beginPath();
      ctx.moveTo(px, py - s * 1.4); ctx.lineTo(px + s, py); ctx.lineTo(px, py + s * 1.4); ctx.lineTo(px - s, py);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  },

  // Activation / use: a pillar of light and a ring going out.
  flare(ctx, x, y, col, k) {
    if (k < 0 || k >= 1) return;
    const f = 1 - k;
    ctx.save();
    ctx.globalAlpha = f * 0.55;
    ctx.fillStyle = col;
    ctx.shadowBlur = 24; ctx.shadowColor = col;
    const w = 14 * (1 - k * 0.6);
    ctx.fillRect(x - w / 2, y - 70 * Math.min(1, k * 4), w, 70 * Math.min(1, k * 4) + 10);
    ctx.globalAlpha = f * 0.9;
    ctx.strokeStyle = col; ctx.lineWidth = 3 * f + 1;
    ctx.beginPath(); ctx.ellipse(x, y + 8, 10 + k * 60, (10 + k * 60) * 0.4, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.globalAlpha = f;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(x, y - 14, 5 + 10 * f * (1 - f) * 4, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  },

  // Break / corruption: shards thrown out and falling, a ring, a flash.
  burst(ctx, x, y, col, k) {
    if (k < 0 || k >= 1) return;
    const f = 1 - k;
    ctx.save();
    ctx.globalAlpha = f;
    ctx.fillStyle = col;
    ctx.shadowBlur = 10; ctx.shadowColor = col;
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + i * 0.37;
      const d = 8 + k * (40 + (i % 3) * 14);
      const px = x + Math.cos(a) * d, py = y - 8 + Math.sin(a) * d * 0.55 - 30 * k + 60 * k * k;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(a + k * 8);
      ctx.fillRect(-2.5, -1.5, 5, 3);
      ctx.restore();
    }
    ctx.globalAlpha = f * 0.8;
    ctx.strokeStyle = col; ctx.lineWidth = 4 * f + 1;
    ctx.beginPath(); ctx.ellipse(x, y + 8, 8 + k * 80, (8 + k * 80) * 0.4, 0, 0, Math.PI * 2); ctx.stroke();
    if (k < 0.25) {
      ctx.globalAlpha = (0.25 - k) * 4 * 0.8;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(x, y - 8, 26 * (1 - k * 2), 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  },
};
