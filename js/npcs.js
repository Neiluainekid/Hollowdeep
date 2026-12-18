/* NPC companions — Update 2.0, reworked in 3.0.

   Two are found locked in cages and freed with `E`. The third, John Space,
   is not caged: he stands in the deep regions doing nothing at all, and what
   he becomes is entirely up to you.

   Companions are persistent — unlike Necromancer minions they have no expiry
   timer. They can be hurt, and drinking from a fountain heals every companion
   with you, so the fountains are worth saving rather than sipping on sight.

   Update 3.0:
     - they level up from kills, like the player, and get stronger each level
     - each has a unique skill on its own cooldown
     - they wear gear: the same four slots as you, set from your inventory
     - only one of each kind per dungeon; a new dungeon sends them all home
     - they follow you properly (see Follow below)

   Update 4.0: four more, and they only live in the two later stages — two
   caged in Sarapolis, two in Day-ZEE. Two of them fight from range, and two
   look after you rather than the enemy. John Space also keeps his own look
   once he joins you.

   Update 5.0: enemies now go for them too. At 0 HP a companion is downed,
   not gone — hold Space beside the body to revive it (see DOWNED). They
   dodge telegraphed blows (DODGE), pick their fights and their footing
   better (TACTICS), and wear a Modifier like yours. */
'use strict';

/* ------------------------------------------------------------------ */
/* Follow — the "tracker" every follower uses.                          */
/*                                                                      */
/* The player drops breadcrumbs as they move (Game.updateTrail). A       */
/* follower that can see the player walks straight at them; one that     */
/* cannot walks to the newest breadcrumb it CAN see, which threads it    */
/* back through the same doors and corridors the player took. If it is  */
/* hopelessly far, or wedged against a wall for too long, it is simply  */
/* brought back to the player's side.                                    */
/* ------------------------------------------------------------------ */

const Follow = {
  LEASH: 560,        // fight only within this of the player
  TELEPORT: 1150,    // beyond this, catch up instantly
  STUCK_AFTER: 1.6,  // seconds of not getting closer before a rescue

  /* Desired velocity toward the player, keeping `heel` distance. */
  step(actor, game, speed, heel, dt) {
    const p = game.player;
    const dun = game.dungeon;
    const d = U.dist(actor.x, actor.y, p.x, p.y);

    if (d > this.TELEPORT) { this.rescue(actor, game); return { x: 0, y: 0 }; }
    if (d <= heel) { actor._anchor = null; return { x: 0, y: 0 }; }

    // Stuck detection: judged by the follower's own movement, not by the gap
    // to the player — keeping pace with a running player is not being stuck.
    const an = actor._anchor || (actor._anchor = { x: actor.x, y: actor.y, t: 0 });
    if (U.dist2(an.x, an.y, actor.x, actor.y) > 22 * 22) { an.x = actor.x; an.y = actor.y; an.t = 0; }
    else an.t += dt;
    if (an.t > this.STUCK_AFTER && d > 200) { this.rescue(actor, game); return { x: 0, y: 0 }; }

    // Re-pick the waypoint a few times a second, not every frame: the trail
    // scan is the expensive part of following.
    actor._goalT = (actor._goalT || 0) - dt;
    if (actor._goal && actor._goalT > 0) {
      const g2 = actor._goal;
      const a2 = U.angle(actor.x, actor.y, g2.x, g2.y);
      const urg = U.clamp(d / 300, 0.75, 1.6);
      return { x: Math.cos(a2) * speed * urg, y: Math.sin(a2) * speed * urg };
    }
    actor._goalT = 0.15;

    let tx = p.x, ty = p.y;
    if (!this.clear(dun, actor.x, actor.y, p.x, p.y, actor.radius)) {
      // Newest crumb the whole body can reach in a straight line; failing
      // that, the newest one we can at least see.
      const trail = game.trail || [];
      let found = null, seen = null;
      for (let i = trail.length - 1; i >= 0; i--) {
        const c = trail[i];
        if (this.clear(dun, actor.x, actor.y, c.x, c.y, actor.radius)) { found = c; break; }
        if (!seen && dun.lineOfSight(actor.x, actor.y, c.x, c.y)) seen = c;
      }
      const to = found || seen;
      if (to) { tx = to.x; ty = to.y; }
    }
    actor._goal = (tx === p.x && ty === p.y) ? null : { x: tx, y: ty };
    // Run to catch up when far behind, stroll when close.
    const urgency = U.clamp(d / 300, 0.75, 1.6);
    const a = U.angle(actor.x, actor.y, tx, ty);
    return { x: Math.cos(a) * speed * urgency, y: Math.sin(a) * speed * urgency };
  },

  // A straight run wide enough for a body: the centre line plus both edges.
  clear(dun, x0, y0, x1, y1, r) {
    if (!dun.lineOfSight(x0, y0, x1, y1)) return false;
    const a = U.angle(x0, y0, x1, y1) + Math.PI / 2;
    const ox = Math.cos(a) * r * 0.9, oy = Math.sin(a) * r * 0.9;
    return dun.lineOfSight(x0 + ox, y0 + oy, x1 + ox, y1 + oy)
      && dun.lineOfSight(x0 - ox, y0 - oy, x1 - ox, y1 - oy);
  },

  // Put the follower back at the player's side, on real floor.
  rescue(actor, game) {
    const p = game.player;
    const spot = game.safeSpawnNear(p.x, p.y, 46, U.rand(0, Math.PI * 2), actor.radius);
    game.fx.spark(actor.x, actor.y, { count: 8, color: ['#ffffff'], speedMax: 90, lifeMax: 0.3 });
    actor.x = spot.x; actor.y = spot.y;
    actor.vx = actor.vy = 0;
    actor._anchor = null;
    game.fx.ring(actor.x, actor.y, 18, '#ffffff', 12);
  },
};

/* Update 5.0: a companion knocked to 0 HP is downed, not gone. The body
   stays where it fell with its gear on, out of the fight and ignored by
   enemies, until the player holds Space (or USE on touch) beside it, or
   drinks from a fountain. The next stage sends a downed one home like the
   rest. Game.updateRevive drives the hold; the numbers live here. */
const DOWNED = {
  REVIVE_TIME: 4,       // seconds of holding to stand one back up
  REVIVE_GRACE: 0.25,   // a tap is still a parry: only a hold counts
  REVIVE_RANGE: 40,     // how far from the body's edge the player may stand
  REVIVE_HP: 0.3,       // share of their health they get back
  REVIVE_SHIELD: 1,     // seconds untouchable after standing up
};

/* Update 5.0: companions read the same tells you do — an enemy winding up
   at them, a red attack about to land on them, a shot or a shell about to
   arrive — and sidestep it with a short dash and a moment of i-frames. */
const DODGE = {
  COOLDOWN: 2.5,     // per companion
  IFRAME: 0.32,      // untouchable for this long once the dash starts
  TIME: 0.18,        // length of the dash
  SPEED: 540,
  WARN: 0.32,        // react when a wind-up is this close to landing
  SCAN: 300,         // attackers further away than this are ignored
  SHOT_SCAN: 190,    // ...and shots
  SHOT_WARN: 0.3,    // seconds before a shot would arrive
  SLIP: 0.4,         // how far the sidestep angles away from the attacker
};

/* Update 5.0: how companions fight, beyond what each kind does. */
const TACTICS = {
  SIGHT: 460,          // how far a companion looks for a fight
  ATTACKING_ME: 0.5,   // an enemy attacking this companion counts as this much nearer
  ATTACKING_YOU: 0.6,  // ...and one attacking the player
  STICKY: 0.85,        // ...and the one it was already fighting
  LOW_HP: 0.35,        // below this a shooter backs off further
  STRAFE: 0.8,         // circling speed, as a share of their speed
  ORBIT_FLIP: [2.5, 5],
};

const COMPANIONS = {
  disgraced: {
    id: 'disgraced',
    glyph: 'D',
    name: 'The Disgraced One',
    hp: 200, speed: 142, radius: 13,
    damage: 22, hitCd: 0.85, reach: 52, arc: 1.7,
    color: '#c8a86a', dark: '#5c4426',
    skill: { id: 'flurry', name: 'Disgrace Flurry', cd: 8, desc: 'Six barehanded blows in a blur.' },
    blurb: 'Barehanded, and no longer interested in explaining himself.',
  },
  switcher: {
    id: 'switcher',
    glyph: 'S',
    name: 'Switcher',
    hp: 150, speed: 152, radius: 12,
    damage: 9, hitCd: 1.1, reach: 44, arc: 1.6,
    color: '#b58ad6', dark: '#4a2f61',
    swap: { cd: 4.2, range: 320 },
    skill: { id: 'thunderclap', name: 'Thunderclap', cd: 10, desc: 'A clap so loud it staggers everything nearby.' },
    blurb: 'Claps once, and something ends up somewhere it did not expect.',
  },
  johnspace: {
    id: 'johnspace',
    glyph: 'J',
    name: 'John Space',
    hp: 500, speed: 158, radius: 14,
    damage: 26, hitCd: 0.8, reach: 56, arc: 1.8,
    color: '#8fd4ff', dark: '#2b3c66',
    // Update 4.1: four moves rather than one — Space Punch, the Orbit Combo
    // (jab, jab, uppercut), a Gravity Well that drags a crowd in and slams
    // it, and a Meteor Drop that leaps onto a target from across the room.
    skill: { id: 'spacePunch', name: 'Space Moves', cd: 5, desc: 'Space Punch, Orbit Combo, Gravity Well and Meteor Drop — he picks the right one.' },
    blurb: 'You left him alone. He appreciated that.',
  },

  /* ---------------- Update 4.0: Sarapolis ---------------- */
  emberknight: {
    id: 'emberknight',
    glyph: 'E',
    name: 'The Ember Knight',
    hp: 260, speed: 136, radius: 14,
    damage: 24, hitCd: 0.9, reach: 58, arc: 1.9,
    color: '#ff8a3c', dark: '#5c200c',
    maps: [2],
    burns: { dps: 8, time: 3 },
    skill: { id: 'flameWheel', name: 'Flame Wheel', cd: 9, desc: 'Spins a burning blade through everything around him.' },
    blurb: 'Swore an oath to the Slagworks. The Slagworks is gone; the oath is not.',
  },
  glasssaint: {
    id: 'glasssaint',
    glyph: 'G',
    name: 'The Glass Saint',
    hp: 170, speed: 146, radius: 12,
    damage: 14, hitCd: 1.0, reach: 50, arc: 1.7,
    color: '#cfe8ff', dark: '#3a4a66',
    maps: [2],
    skill: { id: 'mirrorWard', name: 'Mirror Ward', cd: 14, support: true, desc: 'Wards you: the next hit is swallowed whole, and some of it goes back.' },
    blurb: 'Made of the Glass Waste. Shines on your behalf.',
  },

  /* ---------------- Update 4.0: Day-ZEE ---------------- */
  medic: {
    id: 'medic',
    glyph: '+',
    name: 'Field Medic Ross',
    hp: 190, speed: 150, radius: 12,
    damage: 12, hitCd: 0.6, reach: 44, arc: 1.6,
    color: '#f0f0f0', dark: '#8a1c1c',
    maps: [3],
    ranged: { range: 340, cd: 0.6, speed: 640, damage: 12, color: '#ffe08a' },
    skill: { id: 'patchUp', name: 'Patch Up', cd: 11, support: true, desc: 'Patches you (and the others) up mid-fight.' },
    blurb: 'Still has a full kit. Still has a pistol. Has stopped asking questions.',
  },
  sergeant: {
    id: 'sergeant',
    glyph: 'H',
    name: 'Sgt. Holloway',
    hp: 300, speed: 138, radius: 13,
    damage: 18, hitCd: 0.7, reach: 50, arc: 1.6,
    color: '#8a9a5a', dark: '#2a3218',
    maps: [3],
    ranged: { range: 420, cd: 0.32, speed: 700, damage: 9, color: '#ffd27a', burst: 3 },
    skill: { id: 'airstrike', name: 'Airstrike', cd: 13, desc: 'Calls the last working radio on the base: artillery on the enemy.' },
    blurb: 'Last man standing in his unit. Intends to stay that way.',
  },
};

function companionXpNeeded(level) { return Math.round(40 + Math.pow(level, 1.5) * 30); }

class Companion {
  constructor(kind, x, y) {
    const t = COMPANIONS[kind];
    this.kind = kind;
    this.def = t;
    this.x = x; this.y = y;
    this.vx = 0; this.vy = 0;
    this.radius = t.radius;
    this.maxHp = t.hp;
    this.hp = t.hp;
    this.hitCd = 0;
    this.swapCd = t.swap ? t.swap.cd : 0;
    this.skillCd = t.skill ? t.skill.cd * 0.5 : 0;
    this.flash = 0;
    this.swing = 0;          // slash animation timer
    this.clap = 0;           // Switcher's clap animation
    this.bob = U.rand(0, 10);
    this.dead = false;
    this.taunt = true;       // companions pull attacks, that's the point
    this.level = 1;
    this.xp = 0;
    this.xpNext = companionXpNeeded(1);
    this.equip = Gear.blankEquip();
    this.gearDef = 0;
    this.gearSpeed = 0;
    this.gearDmg = 0;
    this.gearCrit = 0;
    this.gearRegen = 0;
    this.flurry = null;      // Disgraced One's skill in progress
    this.punch = null;       // John's skill in progress
    // Update 4.1: John's other moves, and what every ring can do for a companion.
    this.combo = null;       // Orbit Combo
    this.well = null;        // Gravity Well
    this.leap = null;        // Meteor Drop
    this.ghosts = [];        // afterimages while John moves fast
    this.gearKillHeal = 0;
    this.gearGold = 0;
    this.gearDodge = 0;
    this.xpMul = 1;
    this.skillCdMul = 1;
    this.skillMul = 1;
    this.thorns = 0;
    this.bossDmg = 0;
    this.knockMul = 1;
    this.reachMul = 1;
    this.execute = 0;
    this.phoenix = false;
    this.phoenixUsed = false;
    // Update 4.1: dialogue.
    this.bark = null;        // { text, t }
    this.barkCd = U.rand(4, 9);
    this.idleT = 0;
    this.idleNext = U.rand(18, 34);
    this.inFight = false;
    this.lowSaid = false;
    this.playerLowSaid = false;
    this._q = [];
    // Update 5.0: downed and revived, dodging, and smarter footwork.
    this.downed = false;
    this.reviveT = 0;        // seconds of revive held so far (Game.updateRevive)
    this.fellSide = 1;       // which way the body lies
    this.dodgeCd = U.rand(0.4, 1.4);
    this.dodgeT = 0;
    this.dodgeVx = 0; this.dodgeVy = 0;
    this.iframe = 0;
    this.orbit = U.chance(0.5) ? 1 : -1;
    this.orbitT = U.rand(...TACTICS.ORBIT_FLIP);
    this._foe = null;
  }

  // Standing, with you, and in the fight — not downed, not gone.
  get active() { return !this.dead && !this.downed; }

  // The Modifier slot's effect, or null — the same effects your hits carry.
  get modifier() {
    const id = this.equip.modifier;
    const item = id ? Gear.get(id) : null;
    return item ? item.mod : null;
  }

  /* Say something from js/dialogue.js. One companion talks at a time, and
     none of them more than every few seconds, unless `force` (joining,
     levelling) says the moment matters. */
  say(moment, game, chance = 1, force = false) {
    if (!this.active) return false;
    if (!force && (this.barkCd > 0 || (game.barkT || 0) > 0 || Math.random() > chance)) return false;
    const text = Dialogue.line(this.kind, moment);
    if (!text) return false;
    this.bark = { text, t: 3.2, max: 3.2 };
    this.barkCd = U.rand(7, 12);
    game.barkT = 2.6;
    return true;
  }

  get name() { return this.def.name; }
  get dmgMul() { return (1 + (this.level - 1) * 0.12) * (1 + this.gearDmg); }
  get reach() { return this.def.reach * this.reachMul; }
  get speed() { return this.def.speed * (1 + this.gearSpeed); }

  heal(n) {
    if (this.downed) return 0;   // a body needs reviving, not a bandage
    const before = this.hp;
    this.hp = Math.min(this.maxHp, this.hp + n);
    return this.hp - before;
  }

  gainXp(n, game) {
    if (!this.active || this.level >= 20) return;
    this.xp += n * this.xpMul;
    while (this.xp >= this.xpNext && this.level < 20) {
      this.xp -= this.xpNext;
      this.level++;
      this.xpNext = companionXpNeeded(this.level);
      const gain = Math.round(this.def.hp * 0.12);
      this.maxHp += gain;
      this.hp = this.maxHp;
      game.fx.ring(this.x, this.y, 30, this.def.color, 24);
      game.fx.text(this.x, this.y - 40, `${this.def.name} LV ${this.level}`, this.def.color, 15);
      game.audio.blip(990, 0.16, 0.08, 'triangle');
      this.say('level', game, 1, true);
    }
  }

  // Same signature as Player/Minion so enemy attack code needs no branching.
  takeHit(amount, game, opts = {}) {
    if (!this.active) return 'none';
    if (this.iframe > 0) return 'dodge';   // mid-sidestep, or just stood up
    // A parry ring on a companion is a chance to slip the blow entirely.
    if (this.gearDodge > 0 && Math.random() < this.gearDodge) {
      game.fx.text(this.x, this.y - 30, 'DODGE', '#d8d2c4', 12);
      return 'dodge';
    }
    this.hp -= amount * (1 - U.clamp(this.gearDef, 0, 0.6));
    this.flash = 0.15;
    game.fx.spark(this.x, this.y, {
      count: 6, color: [this.def.color, '#ffffff'], speedMax: 150, lifeMax: 0.35, sizeMax: 3,
    });
    const src = opts.source;
    if (this.thorns > 0 && src && src.takeDamage && !src.dead && !src.neutral && !src.trial) {
      src.takeDamage(this.thorns, game, this.x, this.y, 0, false);
    }
    // The Phoenix Feather works for them too: one killing blow, survived.
    if (this.hp <= 0 && this.phoenix && !this.phoenixUsed) {
      this.phoenixUsed = true;
      this.hp = Math.round(this.maxHp * 0.3);
      game.fx.ring(this.x, this.y, 40, '#ffb347', 30);
      game.fx.text(this.x, this.y - 40, 'PHOENIX', '#ffb347', 16);
      return 'hit';
    }
    if (this.hp <= 0) this.fall(game);
    else if (!this.lowSaid && this.hp < this.maxHp * 0.35) { this.lowSaid = true; this.say('hurt', game, 0.9); }
    return 'hit';
  }

  /* Update 5.0: 0 HP puts a companion down, not out. The body stays where
     it fell, gear and all, until it is revived (held Space / USE beside it,
     or a fountain) or the next stage sends it home. `quiet` is a resumed
     save: no fanfare. */
  fall(game, quiet = false) {
    this.downed = true;
    this.hp = 0;
    this.reviveT = 0;
    this.vx = this.vy = 0;
    this.flurry = this.punch = this.combo = this.well = this.leap = null;
    this.hop = 0; this.uppercut = 0;
    this.swing = 0; this.clap = 0;
    this.dodgeT = 0; this.iframe = 0;
    this.bark = null;
    this.inFight = false;
    this._foe = null;
    this.fellSide = U.chance(0.5) ? 1 : -1;
    if (quiet) return;
    game.fx.spark(this.x, this.y, {
      count: 22, color: [this.def.color, this.def.dark], speedMax: 240, lifeMax: 0.8, sizeMax: 4,
    });
    game.fx.text(this.x, this.y - 28, `${this.def.name} is down`, '#8fa0b8', 15);
    game.toast(`${this.def.name} is down. Hold ${game.reviveKeyName()} beside them for ${DOWNED.REVIVE_TIME}s, or drink from a fountain.`, 4.5);
    game.audio.blip(220, 0.3, 0.1, 'triangle');
  }

  /* Back on their feet with `frac` of their health (a held revive gives
     DOWNED.REVIVE_HP; a fountain gives it all). */
  revive(game, frac = DOWNED.REVIVE_HP) {
    if (!this.downed) return;
    this.downed = false;
    this.reviveT = 0;
    this.hp = Math.max(1, Math.round(this.maxHp * frac));
    this.iframe = DOWNED.REVIVE_SHIELD;
    this.flash = 0.2;
    this.lowSaid = false;
    this._anchor = null; this._goal = null;
    game.fx.ring(this.x, this.y, 34, '#6fbf73', 28);
    game.fx.spark(this.x, this.y, { count: 20, color: ['#6fbf73', this.def.color, '#ffffff'], speedMax: 200, lifeMax: 0.6 });
    game.fx.text(this.x, this.y - 34, `${this.def.name} is back`, '#6fbf73', 15);
    game.audio.blip(660, 0.12, 0.08, 'triangle');
    game.audio.blip(990, 0.18, 0.07, 'triangle');
    this.say('revived', game, 1, true);
  }

  // One hit from this companion, crediting it for the kill.
  strike(game, foe, dmg, knock = 220) {
    const crit = U.chance(0.06 + this.gearCrit);
    if (this.bossDmg && foe.isHeavyweight) dmg *= 1 + this.bossDmg;
    if (this.execute && foe.hp / foe.maxHp < 0.33) dmg *= 1 + this.execute;
    foe.lastHitBy = this;
    const before = foe.hp;
    foe.takeDamage(dmg * (crit ? 1.7 : 1), game, this.x, this.y, knock * this.knockMul, crit);
    Mods.apply(this, foe, game, before - foe.hp);
    if (foe.dead) {
      if (this.gearKillHeal > 0) this.heal(this.gearKillHeal);
      if (this.gearGold > 0) game.player.gold += Math.round((foe.goldValue || 0) * this.gearGold);
      this.say('kill', game, 0.25);
    }
  }

  serialize() {
    return {
      kind: this.kind, hp: this.hp, level: this.level, xp: this.xp,
      equip: { ...this.equip },
      ...(this.downed ? { downed: true } : {}),
    };
  }

  update(dt, game) {
    if (this.dead) return;
    if (this.downed) {
      // A body: it only breathes. Reviving it is Game.updateRevive's job.
      this.flash = Math.max(0, this.flash - dt);
      this.updateBarks(dt, game);
      return;
    }
    const p = game.player;
    this.dodgeCd = Math.max(0, this.dodgeCd - dt);
    this.iframe = Math.max(0, this.iframe - dt);
    this.hitCd = Math.max(0, this.hitCd - dt);
    this.swapCd = Math.max(0, this.swapCd - dt);
    this.skillCd = Math.max(0, this.skillCd - dt);
    this.flash = Math.max(0, this.flash - dt);
    this.swing = Math.max(0, this.swing - dt);
    this.clap = Math.max(0, this.clap - dt);
    this.bob += dt * 6;
    if (this.gearRegen > 0) this.heal(this.gearRegen * dt);
    this.updateBarks(dt, game);
    this.uppercut = Math.max(0, (this.uppercut || 0) - dt);
    for (const g of this.ghosts) g.t -= dt;
    while (this.ghosts.length && this.ghosts[0].t <= 0) this.ghosts.shift();

    if (this.flurry) { this.updateFlurry(dt, game); return; }
    if (this.punch) { this.updatePunch(dt, game); return; }
    if (this.combo) { this.updateCombo(dt, game); return; }
    if (this.well) { this.updateWell(dt, game); return; }
    if (this.leap) { this.updateLeap(dt, game); return; }
    if (this.dodgeT > 0) { this.updateDodge(dt, game); return; }
    if (this.tryDodge(game)) return;

    // Only fight things near the player: a companion should never wander
    // off chasing something across the map.
    const foe = this.pickFoe(game);
    let ax = 0, ay = 0;

    // Chatter: a fight starting, a quiet stretch, you in trouble.
    if (foe && !this.inFight) { this.inFight = true; this.idleT = 0; this.fightT = 0; this.say('fight', game, 0.6); }
    // A long fight gets the odd shout too.
    if (foe) {
      this.fightT = (this.fightT || 0) + dt;
      if (this.fightT > 14) { this.fightT = U.rand(-6, 0); this.say(U.chance(0.5) ? 'fight' : 'skill', game, 0.7); }
    }
    if (!foe) {
      this.inFight = false;
      this.idleT += dt;
      if (this.idleT > this.idleNext) { this.idleT = 0; this.idleNext = U.rand(22, 40); this.say('idle', game, 0.8); }
    }
    if (!this.playerLowSaid && p.hp < p.maxHp * 0.3 && !p.dead) { this.playerLowSaid = true; this.say('playerLow', game, 0.8); }
    else if (p.hp > p.maxHp * 0.55) this.playerLowSaid = false;
    if (this.hp > this.maxHp * 0.6) this.lowSaid = false;

    // Switcher's party trick: yank a distant enemy into its place and take
    // that enemy's place in return. Pulls things off the player.
    if (this.def.swap && this.swapCd <= 0) {
      const far = game.enemyHash.nearest(this.x, this.y, this.def.swap.range,
        e => e.targetable && !e.isHeavyweight && U.dist(e.x, e.y, p.x, p.y) < 260);
      if (far) {
        this.swapCd = this.def.swap.cd;
        this.clap = 0.35;
        const sx = this.x, sy = this.y;
        game.fx.ring(sx, sy, 26, '#b58ad6', 22);
        game.fx.ring(far.x, far.y, 26, '#b58ad6', 22);
        this.x = far.x; this.y = far.y;
        far.x = sx; far.y = sy;
        far.vx = 0; far.vy = 0;
        far.stun = Math.max(far.stun, 0.5);
        game.fx.text(sx, sy - 26, 'CLAP', '#d8b8f5', 16);
        game.audio.blip(880, 0.12, 0.1, 'triangle');
        game.audio.blip(440, 0.14, 0.08, 'square');
      }
    }

    const support = this.def.skill && this.def.skill.support;
    if (support && this.skillCd <= 0) this.useSupport(game);
    else if (foe && this.skillCd <= 0) this.useSkill(game, foe);

    if (foe && this.def.ranged) {
      /* Shooters hold a distance, sidle while they wait to fire, and back
         off further when they are hurt. */
      const rg = this.def.ranged;
      const d = U.dist(this.x, this.y, foe.x, foe.y);
      const ang = U.angle(this.x, this.y, foe.x, foe.y);
      const hurt = this.hp < this.maxHp * TACTICS.LOW_HP;
      const want = rg.range * (hurt ? 0.85 : 0.6);
      const drift = d > rg.range * 0.85 ? 1 : d < want * (hurt ? 0.9 : 0.6) ? -1 : 0;
      const side = drift === 0 ? TACTICS.STRAFE * 0.5 * this.orbit : 0;
      ax = Math.cos(ang) * this.speed * drift + Math.cos(ang + Math.PI / 2) * this.speed * side;
      ay = Math.sin(ang) * this.speed * drift + Math.sin(ang + Math.PI / 2) * this.speed * side;
      if (d < rg.range && this.hitCd <= 0 && game.dungeon.lineOfSight(this.x, this.y, foe.x, foe.y)) {
        this.hitCd = rg.cd;
        this.shoot(game, ang, rg);
      }
    } else if (foe) {
      const d = U.dist(this.x, this.y, foe.x, foe.y);
      const ang = U.angle(this.x, this.y, foe.x, foe.y);
      const inReach = d < this.reach + foe.radius;
      if (this.hitCd > 0.12 && d < this.reach + foe.radius + 40) {
        /* Between blows, circle the target at arm's length instead of
           standing in front of it — it has to turn to follow. */
        const hold = this.reach * 0.8 + foe.radius;
        const radial = U.clamp((d - hold) / 30, -1, 1);
        const t = ang + this.orbit * Math.PI / 2;
        ax = (Math.cos(ang) * radial + Math.cos(t) * TACTICS.STRAFE) * this.speed;
        ay = (Math.sin(ang) * radial + Math.sin(t) * TACTICS.STRAFE) * this.speed;
      } else {
        ax = Math.cos(ang) * this.speed;
        ay = Math.sin(ang) * this.speed;
      }
      if (inReach && this.hitCd <= 0) {
        this.hitCd = this.def.hitCd;
        this.swing = 0.22;
        this.swingAngle = ang;
        this.strike(game, foe, this.def.damage * this.dmgMul);
        // The Ember Knight's blade sets things alight.
        if (this.def.burns && !foe.dead) {
          foe.burnT = this.def.burns.time;
          foe.burnDps = Math.max(foe.burnDps || 0, this.def.burns.dps + this.level);
        }
        game.audio.impact(false);
        game.fx.spark(this.x + Math.cos(ang) * this.radius, this.y + Math.sin(ang) * this.radius, {
          count: 7, color: [this.def.color, '#ffffff'], dir: ang, spread: 0.7,
          speedMax: 180, lifeMax: 0.3, sizeMax: 3,
        });
      }
    } else {
      // Nothing to fight: follow the trail back to the player.
      const v = Follow.step(this, game, this.speed, 90, dt);
      ax = v.x; ay = v.y;
    }

    // Change circling direction now and then, or at once on hitting a wall.
    this.orbitT -= dt;
    if (this.orbitT <= 0) { this.orbitT = U.rand(...TACTICS.ORBIT_FLIP); this.orbit = -this.orbit; }
    this.vx = U.damp(this.vx, ax, 0.24, dt);
    this.vy = U.damp(this.vy, ay, 0.24, dt);
    const bx = this.x, by = this.y;
    moveWithCollision(this, this.vx * dt, this.vy * dt, game.dungeon);
    if (foe && this.orbitT < TACTICS.ORBIT_FLIP[0] - 0.5
      && U.dist(bx, by, this.x, this.y) < Math.hypot(this.vx, this.vy) * dt * 0.3) {
      this.orbit = -this.orbit;
      this.orbitT = U.rand(...TACTICS.ORBIT_FLIP);
    }
  }

  /* Whom to fight: the nearest enemy near the player, but whatever is
     attacking this companion or the player comes first, and the one it
     was already on keeps it unless something clearly closer turns up. */
  pickFoe(game) {
    const p = game.player;
    if (U.dist(this.x, this.y, p.x, p.y) >= Follow.LEASH) { this._foe = null; return null; }
    let best = null, bestScore = Infinity;
    for (const e of game.enemyHash.query(this.x, this.y, TACTICS.SIGHT, this._q)) {
      if (!e.targetable || U.dist(e.x, e.y, p.x, p.y) >= Follow.LEASH) continue;
      let score = U.dist(this.x, this.y, e.x, e.y);
      if (score > TACTICS.SIGHT) continue;
      const t = e.atk && e.atk.target;
      if (t === this) score *= TACTICS.ATTACKING_ME;
      else if (t === p) score *= TACTICS.ATTACKING_YOU;
      if (e === this._foe) score *= TACTICS.STICKY;
      if (score < bestScore) { bestScore = score; best = e; }
    }
    this._foe = best;
    return best;
  }

  /* ---------------- Update 5.0: dodging ---------------- */

  /* The direction a blow is coming from (attacker -> this companion), if
     one is about to land: a wind-up aimed at this companion, a red or
     heavy tell whose swing covers it, a shot on course for it, or a shell
     about to come down on it. Null when there is nothing to dodge. */
  incoming(game) {
    for (const e of game.enemyHash.query(this.x, this.y, DODGE.SCAN, this._q)) {
      const a = e.atk;
      if (!a || a.phase !== 'wind' || e.dead) continue;
      const def = a.def;
      if ((def.wind - a.t) / (e.tempo || 1) > DODGE.WARN) continue;
      const atMe = a.target === this;
      const red = def.kind === 'red' || def.kind === 'heavy';
      if (!atMe && !red) continue;
      const d = U.dist(e.x, e.y, this.x, this.y);
      if (d > (def.reach || def.range || 120) + e.radius + this.radius + 20) continue;
      const toMe = U.angle(e.x, e.y, this.x, this.y);
      if (!atMe && Math.abs(U.angleDiff(a.angle, toMe)) > (def.arc ? def.arc / 2 : 0.5) + 0.3) continue;
      return toMe;
    }
    for (const pr of game.projectiles) {
      if (pr.dead || pr.owner === 'player') continue;
      const dx = this.x - pr.x, dy = this.y - pr.y;
      if (dx * dx + dy * dy > DODGE.SHOT_SCAN * DODGE.SHOT_SCAN) continue;
      const v2 = pr.vx * pr.vx + pr.vy * pr.vy;
      if (v2 < 1) continue;
      const t = (dx * pr.vx + dy * pr.vy) / v2;   // time to the closest pass
      if (t <= 0 || t > DODGE.SHOT_WARN) continue;
      const mx = pr.x + pr.vx * t - this.x, my = pr.y + pr.vy * t - this.y;
      if (mx * mx + my * my < (this.radius + pr.radius + 6) ** 2) return Math.atan2(pr.vy, pr.vx);
    }
    for (const m of game.impacts) {
      if (!m.hostile || m.delay - m.t > DODGE.WARN) continue;
      if (U.dist(m.x, m.y, this.x, this.y) < m.radius + this.radius) return U.angle(m.x, m.y, this.x, this.y);
    }
    return null;
  }

  // Sidestep across the blow, toward open floor. True if it started one.
  tryDodge(game) {
    if (this.dodgeCd > 0) return false;
    const from = this.incoming(game);
    if (from === null) return false;
    const dist = DODGE.SPEED * DODGE.TIME;
    let side = this.orbit;
    for (const s of [side, -side]) {
      const a = from + s * (Math.PI / 2 - DODGE.SLIP);
      if (!game.dungeon.isSolidAt(this.x + Math.cos(a) * dist, this.y + Math.sin(a) * dist)) { side = s; break; }
    }
    const a = from + side * (Math.PI / 2 - DODGE.SLIP);
    this.dodgeVx = Math.cos(a) * DODGE.SPEED;
    this.dodgeVy = Math.sin(a) * DODGE.SPEED;
    this.dodgeT = DODGE.TIME;
    this.iframe = DODGE.IFRAME;
    this.dodgeCd = DODGE.COOLDOWN;
    this.ghosts.push({ x: this.x, y: this.y, t: 0.25 });
    game.fx.text(this.x, this.y - 30, 'DODGE', 'rgba(216,210,196,.8)', 11);
    game.audio.dodge();
    return true;
  }

  updateDodge(dt, game) {
    this.dodgeT -= dt;
    this.vx = this.dodgeVx; this.vy = this.dodgeVy;
    moveWithCollision(this, this.vx * dt, this.vy * dt, game.dungeon);
    this.ghosts.push({ x: this.x, y: this.y, t: 0.22 });
    if (this.dodgeT <= 0) { this.vx *= 0.25; this.vy *= 0.25; }
  }

  // A companion's shot: credited to them, so the kill levels them up.
  shoot(game, ang, rg) {
    const burst = rg.burst || 1;
    for (let i = 0; i < burst; i++) {
      const a = ang + (i - (burst - 1) / 2) * 0.06;
      game.projectiles.push(new Projectile({
        x: this.x + Math.cos(a) * 14, y: this.y + Math.sin(a) * 14,
        vx: Math.cos(a) * rg.speed, vy: Math.sin(a) * rg.speed,
        damage: rg.damage * this.dmgMul, life: 1.1, radius: 4,
        color: rg.color, owner: 'player', knock: 60, creditTo: this,
      }));
    }
    this.swing = 0.12;
    this.swingAngle = ang;
    game.audio.gunshot();
  }

  /* Skills that look after you rather than hit anything. */
  useSupport(game) {
    const s = this.def.skill;
    const p = game.player;
    if (s.id === 'patchUp') {
      // Only worth it when someone is actually hurt.
      const hurt = p.hp < p.maxHp * 0.8 || game.companions.some(c => c.active && c.hp < c.maxHp * 0.7);
      if (!hurt || U.dist(this.x, this.y, p.x, p.y) > 420) return;
      const amt = 25 + this.level * 4;
      const h = p.heal(amt);
      if (h > 0) game.fx.text(p.x, p.y - 34, `+${Math.round(h)}`, '#6fbf73', 16);
      for (const c of game.companions) if (c.active) c.heal(amt);
      game.fx.ring(p.x, p.y, 28, '#ff6b6b', 22);
      game.fx.text(this.x, this.y - 34, 'PATCH UP', '#ffffff', 14);
      game.audio.blip(880, 0.12, 0.08, 'sine');
    } else if (s.id === 'mirrorWard') {
      if (p.ward > 0 || U.dist(this.x, this.y, p.x, p.y) > 460) return;
      p.ward = 1;
      game.fx.ring(p.x, p.y, 30, '#cfe8ff', 26);
      game.fx.text(this.x, this.y - 34, 'MIRROR WARD', '#cfe8ff', 14);
      game.audio.ward();
    }
    this.say('skill', game, 0.35);
    this.skillCd = s.cd * this.skillCdMul;
  }

  updateBarks(dt, game) {
    this.barkCd = Math.max(0, this.barkCd - dt);
    if (this.bark) { this.bark.t -= dt; if (this.bark.t <= 0) this.bark = null; }
    void game;
  }

  /* ---------------- unique skills ---------------- */

  useSkill(game, foe) {
    const s = this.def.skill;
    if (!s) return;
    const lv = this.level;
    const sm = this.skillMul * (1 + this.gearDmg);
    if (this.kind === 'johnspace') { this.johnMove(game, foe); return; }
    if (s.id === 'flurry') {
      if (U.dist(this.x, this.y, foe.x, foe.y) > this.def.reach + foe.radius + 30) return;
      this.flurry = { foe, hits: 0, t: 0 };
      game.fx.text(this.x, this.y - 34, s.name.toUpperCase(), this.def.color, 14);
    } else if (s.id === 'thunderclap') {
      if (U.dist(this.x, this.y, foe.x, foe.y) > 130) return;
      const r = 120;
      for (const e of game.enemyHash.query(this.x, this.y, r + 30, this._q)) {
        if (!e.targetable || U.dist(this.x, this.y, e.x, e.y) > r + e.radius) continue;
        this.strike(game, e, (25 + lv * 4) * sm, 380);
        e.stun = Math.max(e.stun, 0.9);
      }
      this.clap = 0.5;
      game.fx.ring(this.x, this.y, r * 0.55, '#d8b8f5', 36);
      game.fx.text(this.x, this.y - 34, 'THUNDERCLAP', '#d8b8f5', 15);
      game.fx.addShake(6);
      game.audio.blip(660, 0.2, 0.14, 'square');
      game.audio.explode();
    } else if (s.id === 'flameWheel') {
      if (U.dist(this.x, this.y, foe.x, foe.y) > 140) return;
      const r = 115;
      for (const e of game.enemyHash.query(this.x, this.y, r + 30, this._q)) {
        if (!e.targetable || U.dist(this.x, this.y, e.x, e.y) > r + e.radius) continue;
        this.strike(game, e, (40 + lv * 5) * sm, 300);
        e.burnT = 4; e.burnDps = Math.max(e.burnDps || 0, 12 + lv * 2);
      }
      this.clap = 0.5;
      game.fx.ring(this.x, this.y, r * 0.55, '#ff8a3c', 40);
      game.fx.spark(this.x, this.y, { count: 30, color: ['#ff8a3c', '#ffd479'], speedMax: 300, lifeMax: 0.6 });
      game.fx.text(this.x, this.y - 34, 'FLAME WHEEL', '#ffb347', 15);
      game.fx.addShake(6);
      game.audio.cast('fire', true);
    } else if (s.id === 'airstrike') {
      // Four shells around the target, a second and a half out.
      for (let i = 0; i < 4; i++) {
        const a = U.rand(0, Math.PI * 2), r = i === 0 ? 0 : U.rand(40, 120);
        game.impacts.push({
          x: foe.x + Math.cos(a) * r, y: foe.y + Math.sin(a) * r, t: 0, delay: 1.1 + i * 0.18,
          radius: 80, color: '#ffb347', style: 'shell', hostile: false,
          aoeDamage: (60 + lv * 8) * sm,
        });
      }
      game.fx.text(this.x, this.y - 34, 'AIRSTRIKE INBOUND', '#ffd27a', 15);
      game.audio.missile();
    }
    this.say('skill', game, 0.3);
    this.skillCd = s.cd * this.skillCdMul;
  }

  /* John Space picks his move from where the fight is: a crowd close by
     gets the Gravity Well, a lone foe close by the Orbit Combo, something
     across the room the Space Punch or — further still — the Meteor Drop. */
  johnMove(game, foe) {
    const d = U.dist(this.x, this.y, foe.x, foe.y);
    const sight = game.dungeon.lineOfSight(this.x, this.y, foe.x, foe.y);
    const crowd = game.enemyHash.query(this.x, this.y, 220, this._q).filter(e => e.targetable).length;
    let move = null;
    if (crowd >= 3 && U.chance(0.7)) move = 'well';
    else if (d < this.reach + foe.radius + 30) move = 'combo';
    else if (sight && d >= 90 && d <= 300) move = U.chance(0.6) ? 'punch' : 'leap';
    else if (sight && d > 300 && d < 460) move = 'leap';
    if (!move) return;
    const ang = U.angle(this.x, this.y, foe.x, foe.y);
    if (move === 'punch') {
      this.punch = { foe, t: 0, angle: ang };
      game.fx.text(this.x, this.y - 34, 'SPACE PUNCH', this.def.color, 15);
      game.audio.telegraph('blue');
    } else if (move === 'combo') {
      this.combo = { foe, step: 0, t: 0.05 };
      game.fx.text(this.x, this.y - 34, 'ORBIT COMBO', this.def.color, 15);
    } else if (move === 'well') {
      this.well = { t: 0, dur: 0.9 };
      game.fx.text(this.x, this.y - 34, 'GRAVITY WELL', '#b8a8ff', 15);
      game.audio.telegraph('blue');
    } else {
      this.leap = { foe, t: 0, dur: 0.6, sx: this.x, sy: this.y, tx: foe.x, ty: foe.y };
      game.fx.text(this.x, this.y - 34, 'METEOR DROP', '#ffd479', 15);
      game.audio.telegraph('blue');
    }
    this.say('skill', game, 0.4);
    this.skillCd = this.def.skill.cd * this.skillCdMul;
  }

  // Jab, jab, uppercut — the last one launches.
  updateCombo(dt, game) {
    const k = this.combo;
    k.t -= dt;
    this.vx *= 0.8; this.vy *= 0.8;
    const foe = k.foe;
    if (foe.dead || U.dist(this.x, this.y, foe.x, foe.y) > this.reach + foe.radius + 60) { this.combo = null; return; }
    if (k.t > 0) return;
    k.step++;
    k.t = k.step < 3 ? 0.17 : 0.3;
    const ang = U.angle(this.x, this.y, foe.x, foe.y);
    this.swingAngle = ang;
    this.swing = 0.16;
    this.vx = Math.cos(ang) * 160; this.vy = Math.sin(ang) * 160;
    if (k.step < 3) {
      this.strike(game, foe, this.def.damage * this.dmgMul * 0.6 * this.skillMul, 60);
      game.audio.impact(false);
    } else {
      this.strike(game, foe, (55 + this.level * 6) * this.skillMul * (1 + this.gearDmg), 520);
      if (!foe.dead) foe.stun = Math.max(foe.stun, 0.9);
      game.fx.ring(foe.x, foe.y, 30, this.def.color, 24);
      game.fx.spark(foe.x, foe.y, { count: 18, color: [this.def.color, '#ffffff'], dir: -Math.PI / 2, spread: 0.8, speedMax: 320, lifeMax: 0.5 });
      game.fx.addShake(6);
      game.impactFreeze(0.05);
      game.audio.impact(true);
    }
    if (k.step >= 3) { this.combo = null; this.uppercut = 0.3; }
  }

  // Everything near him is dragged in, then the floor is slammed.
  updateWell(dt, game) {
    const w = this.well;
    w.t += dt;
    this.vx *= 0.7; this.vy *= 0.7;
    const r = 240;
    for (const e of game.enemyHash.query(this.x, this.y, r + 30, this._q)) {
      if (!e.targetable || e.isHeavyweight) continue;
      const d = U.dist(this.x, this.y, e.x, e.y);
      if (d > r || d < 20) continue;
      const a = U.angle(e.x, e.y, this.x, this.y);
      e.vx += Math.cos(a) * 900 * dt; e.vy += Math.sin(a) * 900 * dt;
    }
    if (w.t < w.dur) return;
    this.well = null;
    for (const e of game.enemyHash.query(this.x, this.y, 170, this._q)) {
      if (!e.targetable || U.dist(this.x, this.y, e.x, e.y) > 150 + e.radius) continue;
      this.strike(game, e, (50 + this.level * 6) * this.skillMul * (1 + this.gearDmg), 420);
      if (!e.dead) e.stun = Math.max(e.stun, 0.7);
    }
    game.fx.ring(this.x, this.y, 90, '#b8a8ff', 40);
    game.fx.spark(this.x, this.y, { count: 30, color: ['#b8a8ff', this.def.color, '#ffffff'], speedMax: 320, lifeMax: 0.6 });
    game.fx.addShake(10);
    game.audio.explode();
  }

  // Up, over, and down on top of them.
  updateLeap(dt, game) {
    const l = this.leap;
    l.t += dt;
    const k = U.clamp(l.t / l.dur, 0, 1);
    if (!l.foe.dead) { l.tx = l.foe.x; l.ty = l.foe.y; }
    const nx = U.lerp(l.sx, l.tx, k), ny = U.lerp(l.sy, l.ty, k);
    if (!game.dungeon.isSolidAt(nx, ny)) { this.x = nx; this.y = ny; }
    this.vx = this.vy = 0;
    this.hop = Math.sin(k * Math.PI) * 90;
    if (Math.random() < 0.6) this.ghosts.push({ x: this.x, y: this.y - this.hop, t: 0.25 });
    if (k < 1) return;
    this.leap = null;
    this.hop = 0;
    for (const e of game.enemyHash.query(this.x, this.y, 140, this._q)) {
      if (!e.targetable || U.dist(this.x, this.y, e.x, e.y) > 115 + e.radius) continue;
      this.strike(game, e, (65 + this.level * 7) * this.skillMul * (1 + this.gearDmg), 600);
      if (!e.dead) e.stun = Math.max(e.stun, 0.8);
    }
    game.fx.ring(this.x, this.y, 70, '#ffd479', 44);
    game.fx.spark(this.x, this.y, { count: 36, color: ['#ffd479', this.def.color, '#ffffff'], speedMax: 360, lifeMax: 0.7, sizeMax: 5 });
    game.fx.addShake(12);
    game.impactFreeze(0.06);
    game.audio.explode();
  }

  updateFlurry(dt, game) {
    const f = this.flurry;
    f.t += dt;
    this.vx *= 0.7; this.vy *= 0.7;
    if (f.foe.dead || f.hits >= 6) { this.flurry = null; return; }
    if (f.t < 0.08) return;
    f.t = 0;
    f.hits++;
    const ang = U.angle(this.x, this.y, f.foe.x, f.foe.y);
    this.swing = 0.12;
    this.swingAngle = ang + U.rand(-0.6, 0.6);
    this.strike(game, f.foe, this.def.damage * this.dmgMul * 0.55, 40);
    game.audio.impact(f.hits === 6);
    if (f.hits === 6) { game.fx.addShake(5); game.impactFreeze(0.04); }
  }

  updatePunch(dt, game) {
    const k = this.punch;
    k.t += dt;
    const sp = 900;
    this.vx = Math.cos(k.angle) * sp;
    this.vy = Math.sin(k.angle) * sp;
    moveWithCollision(this, this.vx * dt, this.vy * dt, game.dungeon);
    game.fx.spark(this.x, this.y, { count: 2, color: [this.def.color, '#ffffff'], speedMax: 40, lifeMax: 0.25 });
    this.ghosts.push({ x: this.x, y: this.y, t: 0.22 });
    const foe = k.foe;
    if (!foe.dead && U.dist(this.x, this.y, foe.x, foe.y) < this.radius + foe.radius + 6) {
      this.strike(game, foe, (70 + this.level * 8) * this.skillMul * (1 + this.gearDmg), 900);
      foe.stun = Math.max(foe.stun, 1.0);
      game.fx.ring(this.x, this.y, 40, this.def.color, 28);
      game.fx.addShake(10);
      game.impactFreeze(0.06);
      game.audio.impact(true);
      this.punch = null;
      this.vx *= 0.1; this.vy *= 0.1;
      return;
    }
    if (k.t > 0.4) { this.punch = null; this.vx *= 0.2; this.vy *= 0.2; }
  }

  /* Update 5.0: companions are drawn on the four-limb rig (Art.ally in
     js/art.js). The art reads this persistent proxy — refreshed each frame,
     never reallocated — so walk, strike, clap and skill poses come from the
     timers the companion already keeps. `_art` also remembers the peak of
     each timer to turn it into progress; nothing here feeds back into play. */
  artProxy(time) {
    let a = this._art;
    if (!a) {
      a = this._art = {
        type: this.kind === 'johnspace' ? 'johnspace' : 'ally', kind: this.kind,
        radius: this.radius, def: { dark: this.def.dark, color: this.def.color },
        face: 0, aim: 0, vx: 0, vy: 0, bob: 0, flash: 0, atk: null, aggro: true,
        companion: true, enraged: false, fighting: false,
        swingK: -1, clapK: -1, skillK: 0, jab: 0, jabSide: 1, uppercut: 0,
        _sw: 0, _swPeak: 0.22, _cl: 0, _clPeak: 0.5, _sk: this.skillCd, _skT: 0, _t: time,
      };
    }
    const dt = U.clamp(time - a._t, 0, 0.1);
    a._t = time;
    if (this.swing > a._sw + 1e-6) a._swPeak = this.swing;
    a._sw = this.swing;
    if (this.clap > a._cl + 1e-6) a._clPeak = this.clap;
    a._cl = this.clap;
    // A skill going on cooldown is a skill just used.
    if (this.skillCd > a._sk + 0.5) a._skT = 0.6;
    a._sk = this.skillCd;
    a._skT = Math.max(0, a._skT - dt);
    const moving = Math.hypot(this.vx, this.vy) > 12;
    const face = this.punch ? this.punch.angle
      : this.swing > 0 && this.swingAngle !== undefined ? this.swingAngle
        : moving ? Math.atan2(this.vy, this.vx) : (this._face || 0);
    this._face = face;
    a.face = face; a.aim = face;
    a.vx = this.vx; a.vy = this.vy; a.bob = this.bob; a.flash = this.flash;
    a.radius = this.radius;
    a.swingK = this.swing > 0 ? 1 - this.swing / a._swPeak : -1;
    a.clapK = this.clap > 0 ? 1 - this.clap / a._clPeak : -1;
    a.skillK = (this.kind === 'medic' || this.kind === 'glasssaint' || this.kind === 'sergeant')
      ? Math.sin(Math.min(1, a._skT / 0.6) * Math.PI) : 0;
    a.fighting = this.swing > 0 || !!this.punch || !!this.combo || !!this.well || !!this.leap || !!this.flurry || this.inFight;
    // John: alternating jabs on the combo, the punch thrown full, both fists
    // up for the well, the leap and the uppercut.
    a.jab = this.punch ? 1 : this.swing > 0 ? Math.sin(Math.max(0, a.swingK) * Math.PI) : 0;
    a.jabSide = this.combo ? (this.combo.step % 2 ? 1 : -1) : this.flurry ? (this.flurry.hits % 2 ? 1 : -1) : 1;
    a.uppercut = this.well || this.leap ? 0.3 : (this.uppercut || 0);
    return a;
  }

  draw(ctx, time) {
    if (this.downed) { this.drawDowned(ctx, time); return; }
    if (this.kind === 'johnspace') { this.drawJohn(ctx, time); return; }
    const y = this.y;
    const r = this.radius;
    ctx.save();
    // Afterimages from a dodge.
    for (const g of this.ghosts) {
      Art.ally.ghost(ctx, g.x, g.y, r, this._face || 0, this.def.color, U.clamp(g.t / 0.25, 0, 1) * 0.3);
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(0,0,0,.34)';
    ctx.beginPath();
    ctx.ellipse(this.x, this.y + r * 0.95, r * 0.85, r * 0.32, 0, 0, Math.PI * 2);
    ctx.fill();

    // Slash arc while striking.
    if (this.swing > 0 && this.swingAngle !== undefined && !this.def.ranged) {
      const prog = 1 - this.swing / 0.22;
      ctx.globalAlpha = (1 - prog) * 0.6;
      ctx.strokeStyle = this.def.color;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(this.x, y, this.def.reach * 0.8,
        this.swingAngle - 0.7 + prog * 1.4, this.swingAngle - 0.3 + prog * 1.4);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // The body: on the rig, dressed as what it is (Art.ally).
    Art.drawEnemy(ctx, this.artProxy(time), this.x, y, time, this.flash > 0 ? '#ffffff' : this.def.color);

    // Switcher's clap rings out.
    if (this.kind === 'switcher' && this.clap > 0) {
      ctx.globalAlpha = Math.min(1, this.clap / 0.35);
      ctx.strokeStyle = '#d8b8f5';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(this.x, y, r * 2.2, 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = 1;
    }

    const top = y - r * 1.9;
    // Health pip so you know when to find a fountain.
    if (this.hp < this.maxHp) {
      ctx.fillStyle = 'rgba(0,0,0,.6)';
      ctx.fillRect(this.x - 15, top - 8, 30, 4);
      ctx.fillStyle = this.hp / this.maxHp < 0.35 ? '#e1553c' : this.def.color;
      ctx.fillRect(this.x - 15, top - 8, 30 * (this.hp / this.maxHp), 4);
    }
    ctx.fillStyle = 'rgba(232,226,212,.55)';
    ctx.font = '9px system-ui';
    ctx.textAlign = 'center';
    ctx.fillText(`${this.def.name} · Lv ${this.level}`, this.x, y + r * 1.25 + 13);
    ctx.restore();
    this.drawBark(ctx, this.x, top - r * 0.4);
  }

  /* Update 5.0: a downed companion lies where it fell, greyed out, with a
     pulsing marker — and, while you hold the revive, a ring filling up. */
  drawDowned(ctx, time) {
    const r = this.radius;
    const pulse = 0.5 + 0.5 * Math.sin(time * 4);
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,.34)';
    ctx.beginPath();
    ctx.ellipse(this.x, this.y + r * 0.5, r * 1.5, r * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.fellSide * Math.PI * 0.46);
    ctx.globalAlpha = 0.8;
    ctx.filter = 'grayscale(1) brightness(.7)';
    Art.drawEnemy(ctx, this.artProxy(time), 0, 0, time, '#7d7a84');
    ctx.restore();

    const ring = r * 2 + 2;
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#6fbf73';
    ctx.globalAlpha = 0.3 + 0.4 * pulse;
    ctx.beginPath(); ctx.arc(this.x, this.y, ring + pulse * 4, 0, Math.PI * 2); ctx.stroke();
    const k = U.clamp(this.reviveT / DOWNED.REVIVE_TIME, 0, 1);
    if (k > 0) {
      ctx.globalAlpha = 0.35;
      ctx.strokeStyle = '#000000'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(this.x, this.y, ring, 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = '#ffd479';
      ctx.beginPath(); ctx.arc(this.x, this.y, ring, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k); ctx.stroke();
    }
    ctx.globalAlpha = 0.65 + 0.35 * pulse;
    ctx.fillStyle = '#6fbf73';
    ctx.font = 'bold 15px system-ui';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('✚', this.x, this.y - ring - 10);
    ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(232,226,212,.55)';
    ctx.font = '9px system-ui';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(`${this.def.name} · down`, this.x, this.y + ring + 12);
    ctx.restore();
  }

  // A speech bubble over the head.
  drawBark(ctx, x, y) {
    const b = this.bark;
    if (!b) return;
    ctx.save();
    ctx.globalAlpha = U.clamp(b.t / 0.3, 0, 1) * U.clamp((b.max - b.t) / 0.15, 0, 1);
    ctx.font = '600 10px system-ui';
    const w = Math.min(220, ctx.measureText(b.text).width + 14), h = 18;
    ctx.fillStyle = 'rgba(14,12,20,.88)';
    ctx.strokeStyle = this.def.color;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x - w / 2, y - h - 6, w, h, 6); else ctx.rect(x - w / 2, y - h - 6, w, h);
    ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x - 4, y - 6); ctx.lineTo(x, y); ctx.lineTo(x + 4, y - 6); ctx.fill();
    ctx.fillStyle = '#f0e6d2';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(b.text, x, y - h / 2 - 6, w - 8);
    ctx.restore();
  }

  /* Update 4.0: John Space looks like John Space on your side too — the same
     body he wears standing neutral in the deep, not a generic blue figure.
     His fists come up when he is fighting. Update 5.0: on the rig, the jabs
     are his arms (alternating on the Orbit Combo, thrown full on the Space
     Punch), and the afterimages are his silhouette. */
  drawJohn(ctx, time) {
    const r = this.radius;
    const a = this.artProxy(time);
    const face = a.face;
    const hop = this.hop || 0;
    ctx.save();
    // Afterimages from the punch and the leap.
    for (const g of this.ghosts) {
      Art.ally.ghost(ctx, g.x, g.y, r, face, this.def.color, U.clamp(g.t / 0.25, 0, 1) * 0.35);
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(0,0,0,.34)';
    ctx.beginPath();
    ctx.ellipse(this.x, this.y + r * 0.95, r * 0.85 * (1 - hop / 200), r * 0.32 * (1 - hop / 200), 0, 0, Math.PI * 2);
    ctx.fill();
    // The Gravity Well: rings collapsing in on him, arms raised.
    if (this.well) {
      const k = this.well.t / this.well.dur;
      for (let i = 0; i < 4; i++) {
        const rr = 240 * (1 - ((k * 2 + i * 0.25) % 1));
        ctx.globalAlpha = 0.25 + 0.3 * (1 - rr / 240);
        ctx.strokeStyle = '#b8a8ff'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(this.x, this.y, rr, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
    Art.drawEnemy(ctx, a, this.x, this.y - hop, time, this.flash > 0 ? '#ffffff' : this.def.color);
    if (this.uppercut > 0) {
      ctx.globalAlpha = this.uppercut / 0.3;
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(this.x + Math.cos(face) * r, this.y, r * 1.6, -Math.PI * 0.9, -Math.PI * 0.1); ctx.stroke();
      ctx.globalAlpha = 1;
    }
    if (this.hp < this.maxHp) {
      ctx.fillStyle = 'rgba(0,0,0,.6)';
      ctx.fillRect(this.x - 15, this.y - r * 2.2, 30, 4);
      ctx.fillStyle = this.hp / this.maxHp < 0.35 ? '#e1553c' : this.def.color;
      ctx.fillRect(this.x - 15, this.y - r * 2.2, 30 * (this.hp / this.maxHp), 4);
    }
    ctx.fillStyle = 'rgba(232,226,212,.55)';
    ctx.font = '9px system-ui';
    ctx.textAlign = 'center';
    ctx.fillText(`${this.def.name} · Lv ${this.level}`, this.x, this.y + r * 1.9);
    ctx.restore();
    this.drawBark(ctx, this.x, this.y - hop - r * 2.4);
  }
}
