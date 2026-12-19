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
   better (TACTICS), and wear a Modifier like yours. And ten more: four in
   Tripolisis, three in Sarapolis, three in Day-ZEE (each map's list is in
   js/maps.js), with no more than five caged on any one map. And one more
   that is never caged: Grumpy Joe takes John Space's place in Day-ZEE and
   rides in once every purple-shrine miniboss there is dead. */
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

/* Update 5.0: Grumpy Joe's arrival (Game.updateGrumpyJoe). */
const GRUMPY_JOE = {
  DELAY: 2.5,        // seconds after the last purple keeper falls
  RIDE: 240,         // how far off he rides in from
  RIDE_TIME: 1.3,
  REACH: 70,         // how close you stand to ask him along (from his edge)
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

  /* Update 5.0: ten more. Which stage cages them is the map's own
     `companions` list in js/maps.js (they carry no `maps` key: that key
     drives the 4.0 placement only, which old saves still depend on). */

  /* ---------------- Update 5.0: Tripolisis ---------------- */
  ossian: {
    id: 'ossian',
    glyph: 'O',
    name: 'Brother Ossian',
    hp: 340, speed: 128, radius: 15,
    damage: 17, hitCd: 1.05, reach: 54, arc: 1.8,
    color: '#e6dcc0', dark: '#4e4636',
    skillPose: true,
    // Bone Bulwark: everything near turns on him, and he takes far less.
    bulwark: { time: 5, guard: 0.6, range: 240 },
    skill: { id: 'boneBulwark', name: 'Bone Bulwark', cd: 12, desc: 'Raises a wall of bone: everything nearby turns on him, and he takes 60% less for 5s.' },
    blurb: 'Kept the Ossuary for forty years. Every bone in it knows his name.',
  },
  gravekeeper: {
    id: 'gravekeeper',
    glyph: 'K',
    name: 'The Grave-Keeper',
    hp: 170, speed: 140, radius: 12,
    damage: 13, hitCd: 1.0, reach: 56, arc: 1.7,
    color: '#a8d0a0', dark: '#2c3a2a',
    skillPose: true,
    raise: { count: 2, type: 'thrall' },
    skill: { id: 'raiseDead', name: 'Raise the Ossuary', cd: 15, desc: 'Digs up two Thralls that fight beside him for 15s.' },
    blurb: 'Buries them. Digs them back up when they are needed.',
  },
  fen: {
    id: 'fen',
    glyph: 'F',
    name: 'Fen of the Cisterns',
    hp: 150, speed: 150, radius: 12,
    damage: 10, hitCd: 0.9, reach: 44, arc: 1.6,
    color: '#7fd0c8', dark: '#1e3e44',
    ranged: { range: 400, cd: 0.75, speed: 760, damage: 15, color: '#d8f4ee' },
    volley: { arrows: 7, spread: 0.9, damage: 22 },
    skill: { id: 'barbedVolley', name: 'Barbed Volley', cd: 10, desc: 'A fan of seven arrows that go straight through everything in a line.' },
    blurb: 'Hunted eels in the Weeping Cisterns. The eels grew. So did her bow.',
  },
  mossling: {
    id: 'mossling',
    glyph: 'P',
    name: 'Pip the Mossling',
    hp: 140, speed: 156, radius: 10,
    damage: 9, hitCd: 0.7, reach: 40, arc: 1.6,
    color: '#b6d86a', dark: '#3e5222',
    spores: { radius: 130, confuse: 3, poison: 5 },
    skill: { id: 'sporeBloom', name: 'Spore Bloom', cd: 12, desc: 'A burst of spores: everything caught is poisoned and fights its own side for 3s.' },
    blurb: 'Grew up in the Fungal Deeps. Smells faintly of bread.',
  },

  /* ---------------- Update 5.0: Sarapolis ---------------- */
  slaggolem: {
    id: 'slaggolem',
    glyph: 'R',
    name: 'Rusk, the Slag Golem',
    hp: 380, speed: 122, radius: 16,
    damage: 30, hitCd: 1.25, reach: 58, arc: 1.9,
    color: '#e0703a', dark: '#3a2418',
    charge: { speed: 620, time: 0.55, width: 34, slam: 110 },
    skill: { id: 'moltenCharge', name: 'Molten Charge', cd: 10, desc: 'Charges through everything in his way and slams the floor where he stops.' },
    blurb: 'Poured in the Slagworks, left to cool. He never did.',
  },
  verdigris: {
    id: 'verdigris',
    glyph: 'V',
    name: 'Sister Verdigris',
    hp: 160, speed: 146, radius: 12,
    damage: 10, hitCd: 0.8, reach: 44, arc: 1.6,
    color: '#6fd6b0', dark: '#1e4a3c',
    skillPose: true,
    ranged: { range: 360, cd: 0.7, speed: 600, damage: 11, color: '#9ff0d4', effect: 'frost' },
    spring: { time: 6, radius: 120, heal: 12 },   // heal: per second
    skill: { id: 'wellspring', name: 'Wellspring', cd: 16, support: true, desc: 'Opens a spring at your feet that heals you and the others standing in it for 6s.' },
    blurb: 'Tended the last clean aqueduct in Sarapolis. Brought some of it with her.',
  },
  shardwing: {
    id: 'shardwing',
    glyph: 'W',
    name: 'Shardwing',
    hp: 130, speed: 178, radius: 11,
    damage: 15, hitCd: 0.5, reach: 46, arc: 1.5,
    color: '#c8b4ff', dark: '#352a5c',
    steps: { count: 3, range: 300, damage: 45, gap: 0.16 },
    skill: { id: 'shatterstep', name: 'Shatterstep', cd: 8, desc: 'Blinks between up to three enemies, cutting each — hardest into the wounded.' },
    blurb: 'Flew out of the Glass Waste. Does not land for long.',
  },

  /* ---------------- Update 5.0: Day-ZEE ---------------- */
  dunn: {
    id: 'dunn',
    glyph: 'N',
    name: 'Cpl. Dunn',
    hp: 200, speed: 144, radius: 12,
    damage: 12, hitCd: 0.8, reach: 44, arc: 1.6,
    color: '#ffc94a', dark: '#4a3a14',
    skillPose: true,
    ranged: { range: 320, cd: 0.45, speed: 680, damage: 8, color: '#ffe9a8' },
    sentry: { time: 12, range: 380, cd: 0.28, damage: 9, speed: 720 },
    skill: { id: 'sentryDrop', name: 'Sentry Drop', cd: 16, desc: 'Sets down an automatic sentry gun that fires at anything near it for 12s.' },
    blurb: 'Motor Pool engineer. Fixed everything on the base except the ending.',
  },
  hazel: {
    id: 'hazel',
    glyph: 'Q',
    name: 'Officer Kyte',
    hp: 180, speed: 146, radius: 12,
    damage: 10, hitCd: 0.8, reach: 44, arc: 1.6,
    color: '#e8f06a', dark: '#3c4a1a',
    skillPose: true,
    ranged: { range: 300, cd: 0.5, speed: 560, damage: 9, color: '#f4f8d0', effect: 'frost' },
    foam: { radius: 120, root: 2.5, chill: 4, damage: 30 },
    skill: { id: 'quarantineFoam', name: 'Quarantine Foam', cd: 12, desc: 'A foam canister on the enemy: everything caught is stuck fast and slowed.' },
    blurb: 'Ran the Quarantine Zone. Still enforcing it.',
  },
  dockhand: {
    id: 'dockhand',
    glyph: 'L',
    name: 'Dockhand Lou',
    hp: 360, speed: 130, radius: 15,
    damage: 26, hitCd: 1.15, reach: 58, arc: 1.9,
    color: '#7fa6c8', dark: '#22324a',
    hook: { range: 380, min: 110, stun: 1.2, damage: 35 },
    skill: { id: 'anchorHook', name: 'Anchor Hook', cd: 9, desc: 'Hurls his anchor at an enemy and drags it to him, stunned — usually the one on you.' },
    blurb: 'Worked the Dry Dock. Still has the anchor. Still has the arm for it.',
  },

  /* ---------------- Update 5.0: the secret one ----------------
     Grumpy Joe is never caged (no `maps` key, in no map's `companions`
     list). A map whose `purpleCompanion` names him has no John Space; he
     rides in where the last purple-shrine miniboss falls and joins with E
     (Game.updateGrumpyJoe). He stands between you and the fight
     (`bodyguard`), and enemies close to him go for him instead of you. */
  grumpyjoe: {
    id: 'grumpyjoe',
    glyph: 'Y',
    name: 'Grumpy Joe',
    hp: 1000, speed: 120, radius: 18,
    damage: 100, hitCd: 0.6, reach: 50, arc: 1.6,
    color: '#d89a4a', dark: '#4a2e16',
    // Fan-the-hammer: three shots a second, 100 apiece.
    ranged: { range: 380, cd: 1 / 3, speed: 820, damage: 100, color: '#ffe3a0' },
    // Where he stands: this far out from you, toward the threat.
    bodyguard: { dist: 64, heel: 70, taunt: 150 },
    // Eagle's Eye: every target in a square this many pixels across, centred on him.
    eagle: { size: 10 * TILE, flash: 0.45 },
    skill: { id: 'eaglesEye', name: 'Eagle\'s Eye', cd: 20, desc: 'Shoots every enemy within 10×10 tiles of him — every shot a critical.' },
    blurb: 'Fat, fast on the trigger, and not happy about any of it. Stands in front of you whether you like it or not.',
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
    // Update 5.0: the ten new kits.
    this.guardT = 0;         // Bone Bulwark: taking less, drawing everything
    this.charge = null;      // Molten Charge in progress
    this.steps = null;       // Shatterstep in progress
    this.sentry = null;      // Cpl. Dunn's gun on the floor
    this.spring = null;      // Sister Verdigris's healing spring
    this.hookFx = null;      // Dockhand Lou's chain, for a moment
    // Grumpy Joe: standing where he rode in until you ask him along
    // (Game.updateGrumpyJoe), the ride in, and his Eagle's Eye on screen.
    this.waiting = false;
    this.arrive = null;
    this.eagleFx = null;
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
  // What the Grave-Keeper's Thralls hit with (Minion reads owner.minionPower).
  get minionPower() { return this.dmgMul; }
  // Enemies within this of a taunting companion turn on it (Enemy.pickFocus).
  // Grumpy Joe's is always on, and shorter.
  get tauntRange() {
    if (this.guardT > 0) return this.def.bulwark.range;
    return this.def.bodyguard ? this.def.bodyguard.taunt : 0;
  }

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
    if (this.guardT > 0) amount *= 1 - this.def.bulwark.guard;
    amount *= 1 - game.player.companionGuard;   // Brothers in Arms (a shrine boon)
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
    this.charge = this.steps = null;
    this.guardT = 0;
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

  // One hit from this companion, crediting it for the kill. `sure`: a
  // guaranteed critical (Grumpy Joe's Eagle's Eye).
  strike(game, foe, dmg, knock = 220, sure = false) {
    const crit = sure || U.chance(0.06 + this.gearCrit);
    if (this.bossDmg && foe.isHeavyweight) dmg *= 1 + this.bossDmg;
    if (this.execute && foe.hp / foe.maxHp < 0.33) dmg *= 1 + this.execute;
    dmg *= game.player.companionDmgMul;   // Brothers in Arms (a shrine boon)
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
    // A sentry or a spring already set down keeps working, whatever happens to its owner.
    this.updateDeployables(dt, game);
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
    this.guardT = Math.max(0, this.guardT - dt);
    if (this.hookFx) { this.hookFx.t -= dt; if (this.hookFx.t <= 0) this.hookFx = null; }
    if (this.eagleFx) { this.eagleFx.t -= dt; if (this.eagleFx.t <= 0) this.eagleFx = null; }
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
    if (this.charge) { this.updateCharge(dt, game); return; }
    if (this.steps) { this.updateSteps(dt, game); return; }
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

    if (this.def.bodyguard) {
      const v = this.guardStep(game, foe, dt);
      ax = v.x; ay = v.y;
    } else if (foe && this.def.ranged) {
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

  /* Grumpy Joe: he does not chase anything. He plants himself a step out
     from you, on the line to the threat, and shoots it from there — so
     whatever comes at you meets him first. No threat: he follows. */
  guardStep(game, foe, dt) {
    const bg = this.def.bodyguard;
    const p = game.player;
    if (!foe) return Follow.step(this, game, this.speed, bg.heel, dt);
    const toFoe = U.angle(p.x, p.y, foe.x, foe.y);
    const out = Math.min(bg.dist, U.dist(p.x, p.y, foe.x, foe.y) * 0.5);
    let tx = p.x + Math.cos(toFoe) * out, ty = p.y + Math.sin(toFoe) * out;
    // A wall where he wants to stand: tuck in at your side instead.
    if (game.dungeon.isSolidAt(tx, ty)) { tx = p.x; ty = p.y; }
    const d = U.dist(this.x, this.y, tx, ty);
    let vx = 0, vy = 0;
    if (d > 6) {
      const a = U.angle(this.x, this.y, tx, ty);
      const sp = this.speed * U.clamp(d / 50, 0.3, 1.5);
      vx = Math.cos(a) * sp; vy = Math.sin(a) * sp;
    }
    const rg = this.def.ranged;
    const ang = U.angle(this.x, this.y, foe.x, foe.y);
    if (this.hitCd <= 0 && U.dist(this.x, this.y, foe.x, foe.y) < rg.range
      && game.dungeon.lineOfSight(this.x, this.y, foe.x, foe.y)) {
      this.hitCd = rg.cd;
      this.shoot(game, ang, rg);
    }
    this.swingAngle = ang;   // he faces what he is guarding you from
    return { x: vx, y: vy };
  }

  /* Eagle's Eye: every hostile target inside the square around him takes
     a shot, each one a critical. False when the square is empty. */
  eaglesEye(game) {
    const ey = this.def.eagle;
    // A shot's damage, levelled and geared like every other one of his.
    const dmg = this.def.ranged.damage * this.dmgMul * this.skillMul;
    const half = ey.size / 2;
    const hits = [];
    for (const e of game.enemyHash.query(this.x, this.y, half * Math.SQRT2 + 40, this._q)) {
      if (!e.targetable) continue;
      if (Math.abs(e.x - this.x) > half || Math.abs(e.y - this.y) > half) continue;
      hits.push(e);
    }
    if (!hits.length) return false;
    const fx = { t: ey.flash, max: ey.flash, x: this.x, y: this.y, half, lines: [] };
    for (const e of hits) {
      fx.lines.push({ x: e.x, y: e.y });
      this.strike(game, e, dmg, 120, true);
      game.fx.spark(e.x, e.y, { count: 6, color: ['#ffe3a0', '#ffffff'], speedMax: 160, lifeMax: 0.3, sizeMax: 3 });
    }
    this.eagleFx = fx;
    this.swing = 0.3;
    game.fx.text(this.x, this.y - 40, 'EAGLE\'S EYE', '#ffe3a0', 16);
    game.fx.addShake(5);
    for (let i = 0; i < Math.min(4, hits.length); i++) game.audio.gunshot();
    return true;
  }

  /* While he waits where he rode in: the ride itself (dust behind him),
     then standing about, grumbling now and then. Nothing hurts him and he
     hurts nothing until he is with you. */
  updateWaiting(dt, game) {
    this.bob += dt * 6;
    this.updateBarks(dt, game);
    const ar = this.arrive;
    if (ar) {
      ar.t += dt;
      const k = U.clamp(ar.t / ar.dur, 0, 1);
      const e = 1 - (1 - k) * (1 - k);
      const nx = U.lerp(ar.fx, ar.tx, e), ny = U.lerp(ar.fy, ar.ty, e);
      this.vx = (nx - this.x) / Math.max(dt, 1e-3);
      this.vy = (ny - this.y) / Math.max(dt, 1e-3);
      this.x = nx; this.y = ny;
      if (Math.random() < 0.6) {
        game.fx.spark(this.x, this.y + this.radius, {
          count: 2, color: ['#b89a72', '#8a7458'], speedMax: 60, lifeMax: 0.7, sizeMax: 5,
        });
      }
      if (k >= 1) {
        this.arrive = null;
        this.vx = this.vy = 0;
        game.fx.spark(this.x, this.y + this.radius, {
          count: 26, color: ['#b89a72', '#8a7458', '#d8c4a0'], speedMax: 200, lifeMax: 0.9, sizeMax: 6,
        });
        this.say('arrive', game, 1, true);
      }
      return;
    }
    this.vx = this.vy = 0;
    this.idleT += dt;
    if (this.idleT > this.idleNext) { this.idleT = 0; this.idleNext = U.rand(10, 18); this.say('waiting', game, 1); }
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
        effect: rg.effect, pierce: !!rg.pierce,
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
    } else if (s.id === 'wellspring') {
      // Sister Verdigris: a spring at your feet, when someone needs it.
      const hurt = p.hp < p.maxHp * 0.75 || game.companions.some(c => c.active && c.hp < c.maxHp * 0.6);
      if (!hurt || U.dist(this.x, this.y, p.x, p.y) > 420) return;
      const sp = this.def.spring;
      this.spring = { x: p.x, y: p.y, t: sp.time, tick: 0 };
      game.fx.ring(p.x, p.y, sp.radius * 0.6, this.def.color, 30);
      game.fx.text(this.x, this.y - 34, 'WELLSPRING', this.def.color, 14);
      game.audio.blip(740, 0.18, 0.08, 'sine');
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
    } else if (!this.useNewSkill(game, foe, s, lv, sm)) {
      this.skillCd = 0.4;   // not now: look again in a moment, not every frame
      return;
    }
    this.say('skill', game, 0.3);
    this.skillCd = s.cd * this.skillCdMul;
  }

  /* Update 5.0: the ten new kits. True if the skill went off; false leaves
     it ready for a better moment (nothing in reach, nothing in sight). */
  useNewSkill(game, foe, s, lv, sm) {
    const d = U.dist(this.x, this.y, foe.x, foe.y);
    const ang = U.angle(this.x, this.y, foe.x, foe.y);
    const sight = game.dungeon.lineOfSight(this.x, this.y, foe.x, foe.y);
    if (s.id === 'eaglesEye') {
      // Grumpy Joe: only worth it with something in the square.
      if (!this.eaglesEye(game)) return false;
    } else if (s.id === 'boneBulwark') {
      // Brother Ossian: worth it once something is close to him or to you.
      const near = game.enemyHash.query(this.x, this.y, this.def.bulwark.range, this._q).filter(e => e.targetable).length;
      if (near < 1 || d > 200) return false;
      this.guardT = this.def.bulwark.time;
      for (const e of game.enemyHash.query(this.x, this.y, 110, this._q)) {
        if (!e.targetable || U.dist(this.x, this.y, e.x, e.y) > 90 + e.radius) continue;
        this.strike(game, e, (20 + lv * 3) * sm, 260);
      }
      this.clap = 0.5;
      game.fx.ring(this.x, this.y, 50, this.def.color, 30);
      game.fx.spark(this.x, this.y, { count: 24, color: [this.def.color, '#ffffff'], speedMax: 220, lifeMax: 0.6 });
      game.fx.text(this.x, this.y - 34, 'BONE BULWARK', this.def.color, 15);
      game.fx.addShake(5);
      game.audio.impact(true);
    } else if (s.id === 'raiseDead') {
      // The Grave-Keeper: two Thralls out of the floor beside him.
      const rz = this.def.raise;
      for (let i = 0; i < rz.count; i++) {
        const a = ang + (i - (rz.count - 1) / 2) * 1.2;
        const spot = game.safeSpawnNear(this.x, this.y, 34, a, 9);
        const m = new Minion(rz.type, spot.x, spot.y, this);
        game.minions.push(m);
        game.fx.ring(m.x, m.y, 20, this.def.color, 16);
        game.fx.spark(m.x, m.y, { count: 12, color: [this.def.color, '#5c6b52'], speedMax: 150, lifeMax: 0.5, gravity: -200 });
      }
      game.fx.text(this.x, this.y - 34, 'RAISE THE OSSUARY', this.def.color, 14);
      game.audio.summon();
    } else if (s.id === 'barbedVolley') {
      // Fen: seven arrows in a fan, every one of them through the line.
      if (!sight || d > this.def.ranged.range) return false;
      const v = this.def.volley;
      for (let i = 0; i < v.arrows; i++) {
        const a = ang + (i / (v.arrows - 1) - 0.5) * v.spread;
        game.projectiles.push(new Projectile({
          x: this.x + Math.cos(a) * 14, y: this.y + Math.sin(a) * 14,
          vx: Math.cos(a) * this.def.ranged.speed, vy: Math.sin(a) * this.def.ranged.speed,
          damage: (v.damage + lv * 3) * sm, life: 0.8, radius: 4, pierce: true,
          color: this.def.color, owner: 'player', knock: 120, creditTo: this,
        }));
      }
      this.swing = 0.2; this.swingAngle = ang;
      game.fx.text(this.x, this.y - 34, 'BARBED VOLLEY', this.def.color, 14);
      game.audio.gunshot();
    } else if (s.id === 'sporeBloom') {
      // Pip: a puff of spores around whatever he is on.
      if (d > 160) return false;
      const sp = this.def.spores;
      for (const e of game.enemyHash.query(foe.x, foe.y, sp.radius + 30, this._q)) {
        if (!e.targetable || U.dist(foe.x, foe.y, e.x, e.y) > sp.radius + e.radius) continue;
        e.poisonT = Math.max(e.poisonT, sp.poison);
        e.poisonStacks = Math.min(5, (e.poisonStacks || 0) + 2);
        e.poisonDps = Math.max(e.poisonDps || 0, 4 + lv);
        if (!e.isHeavyweight) e.dizzy = Math.max(e.dizzy || 0, sp.confuse);
        e.lastHitBy = this;
      }
      this.clap = 0.5;
      game.fx.ring(foe.x, foe.y, sp.radius * 0.6, this.def.color, 34);
      game.fx.spark(foe.x, foe.y, { count: 34, color: [this.def.color, '#e8f0a0', '#6b8a3a'], speedMax: 160, lifeMax: 1.1, sizeMax: 5, gravity: -40 });
      game.fx.text(this.x, this.y - 34, 'SPORE BLOOM', this.def.color, 14);
      game.audio.blip(300, 0.25, 0.1, 'sine');
    } else if (s.id === 'moltenCharge') {
      // Rusk: a charge across the room, through whatever stands in it.
      // Close or across the room: he goes through it either way.
      if (!sight || d > 380) return false;
      this.charge = { t: 0, angle: ang, hit: new Set() };
      game.fx.text(this.x, this.y - 34, 'MOLTEN CHARGE', this.def.color, 15);
      game.audio.telegraph('red');
    } else if (s.id === 'shatterstep') {
      // Shardwing: blink, cut, blink, cut.
      if (d > this.def.steps.range) return false;
      this.steps = { left: this.def.steps.count, t: 0, foe, done: new Set(), ox: this.x, oy: this.y };
      game.fx.text(this.x, this.y - 34, 'SHATTERSTEP', this.def.color, 15);
    } else if (s.id === 'sentryDrop') {
      // Cpl. Dunn: a sentry on the floor between him and the fight.
      if (d > 420) return false;
      const spot = game.safeSpawnNear(this.x, this.y, 30, ang, 10);
      this.sentry = { x: spot.x, y: spot.y, t: this.def.sentry.time, cd: 0.4, aim: ang, kick: 0 };
      game.fx.ring(spot.x, spot.y, 22, this.def.color, 18);
      game.fx.text(this.x, this.y - 34, 'SENTRY DROP', this.def.color, 14);
      game.audio.blip(520, 0.1, 0.08, 'square');
      game.audio.blip(780, 0.12, 0.08, 'square');
    } else if (s.id === 'quarantineFoam') {
      // Officer Kyte: a foam canister — everything in it is stuck fast.
      if (!sight || d > this.def.ranged.range + 60) return false;
      const fm = this.def.foam;
      for (const e of game.enemyHash.query(foe.x, foe.y, fm.radius + 30, this._q)) {
        if (!e.targetable || U.dist(foe.x, foe.y, e.x, e.y) > fm.radius + e.radius) continue;
        this.strike(game, e, (fm.damage + lv * 4) * sm, 0);
        if (e.dead) continue;
        e.chill = Math.max(e.chill || 0, fm.chill);
        if (!e.isHeavyweight) { e.root = Math.max(e.root || 0, fm.root); e.vx = e.vy = 0; }
      }
      this.swing = 0.2; this.swingAngle = ang;
      game.fx.ring(foe.x, foe.y, fm.radius * 0.6, this.def.color, 34);
      game.fx.spark(foe.x, foe.y, { count: 40, color: ['#ffffff', this.def.color, '#f4f8d0'], speedMax: 200, lifeMax: 0.9, sizeMax: 6 });
      game.fx.text(this.x, this.y - 34, 'QUARANTINE FOAM', this.def.color, 14);
      game.audio.freeze();
    } else if (s.id === 'anchorHook') {
      // Dockhand Lou: whatever is on you, or the furthest thing he can see.
      const hk = this.def.hook;
      const p = game.player;
      let target = null;
      for (const e of game.enemyHash.query(this.x, this.y, hk.range, this._q)) {
        if (!e.targetable || e.isHeavyweight) continue;
        const de = U.dist(this.x, this.y, e.x, e.y);
        if (de < hk.min || de > hk.range || !game.dungeon.lineOfSight(this.x, this.y, e.x, e.y)) continue;
        const score = (e.atk && e.atk.target === p ? 1000 : 0) + U.dist(e.x, e.y, p.x, p.y) * -1 + de * 0.2;
        if (!target || score > target.score) target = { e, score };
      }
      if (!target) return false;
      const e = target.e;
      this.hookFx = { x: e.x, y: e.y, t: 0.35 };
      const a = U.angle(this.x, this.y, e.x, e.y);
      const spot = game.safeSpawnNear(this.x, this.y, this.radius + e.radius + 8, a, e.radius);
      e.x = spot.x; e.y = spot.y;
      e.vx = e.vy = 0;
      this.strike(game, e, (hk.damage + lv * 5) * sm, 0);
      if (!e.dead) e.stun = Math.max(e.stun, hk.stun);
      this.swing = 0.22; this.swingAngle = a;
      game.fx.ring(e.x, e.y, 26, this.def.color, 22);
      game.fx.text(this.x, this.y - 34, 'ANCHOR HOOK', this.def.color, 15);
      game.fx.addShake(5);
      game.audio.impact(true);
    } else {
      return false;
    }
    return true;
  }

  // Rusk's charge: through the line, then a slam where he stops.
  updateCharge(dt, game) {
    const c = this.charge, ch = this.def.charge;
    c.t += dt;
    this.vx = Math.cos(c.angle) * ch.speed;
    this.vy = Math.sin(c.angle) * ch.speed;
    const bx = this.x, by = this.y;
    moveWithCollision(this, this.vx * dt, this.vy * dt, game.dungeon);
    this.ghosts.push({ x: this.x, y: this.y, t: 0.22 });
    game.fx.spark(this.x, this.y, { count: 2, color: [this.def.color, '#ffd479'], speedMax: 60, lifeMax: 0.3 });
    const lv = this.level, sm = this.skillMul * (1 + this.gearDmg);
    for (const e of game.enemyHash.query(this.x, this.y, ch.width + 40, this._q)) {
      if (!e.targetable || c.hit.has(e) || U.dist(this.x, this.y, e.x, e.y) > ch.width + e.radius) continue;
      c.hit.add(e);
      this.strike(game, e, (35 + lv * 4) * sm, 420);
      if (!e.dead) { e.burnT = 3; e.burnDps = Math.max(e.burnDps || 0, 8 + lv); }
    }
    const blocked = U.dist(bx, by, this.x, this.y) < ch.speed * dt * 0.3;
    if (c.t < ch.time && !blocked) return;
    this.charge = null;
    this.vx *= 0.1; this.vy *= 0.1;
    for (const e of game.enemyHash.query(this.x, this.y, ch.slam + 30, this._q)) {
      if (!e.targetable || U.dist(this.x, this.y, e.x, e.y) > ch.slam + e.radius) continue;
      this.strike(game, e, (45 + lv * 5) * sm, 360);
      if (!e.dead) e.stun = Math.max(e.stun, 0.7);
    }
    this.clap = 0.4;
    game.fx.ring(this.x, this.y, ch.slam * 0.6, this.def.color, 40);
    game.fx.spark(this.x, this.y, { count: 30, color: [this.def.color, '#ffd479', '#3a2418'], speedMax: 320, lifeMax: 0.7, sizeMax: 5 });
    game.fx.addShake(10);
    game.impactFreeze(0.05);
    game.audio.explode();
  }

  // Shardwing: from one foe to the next, a cut on each.
  updateSteps(dt, game) {
    const k = this.steps, st = this.def.steps;
    this.vx *= 0.6; this.vy *= 0.6;
    k.t -= dt;
    if (k.t > 0) return;
    let foe = k.foe && !k.foe.dead && !k.done.has(k.foe) ? k.foe : null;
    if (!foe) {
      foe = game.enemyHash.nearest(this.x, this.y, st.range,
        e => e.targetable && !k.done.has(e) && game.dungeon.lineOfSight(this.x, this.y, e.x, e.y));
    }
    if (!foe || k.left <= 0) { this.steps = null; return; }
    k.foe = null;
    k.done.add(foe);
    k.left--;
    k.t = st.gap;
    // Appear on the far side of it.
    const a = U.angle(this.x, this.y, foe.x, foe.y);
    this.ghosts.push({ x: this.x, y: this.y, t: 0.25 });
    game.fx.spark(this.x, this.y, { count: 8, color: [this.def.color, '#ffffff'], speedMax: 120, lifeMax: 0.3 });
    const spot = game.safeSpawnNear(foe.x, foe.y, foe.radius + this.radius + 6, a, this.radius);
    this.x = spot.x; this.y = spot.y;
    const back = U.angle(this.x, this.y, foe.x, foe.y);
    this.swing = 0.14; this.swingAngle = back; this._face = back;
    const wounded = foe.hp / foe.maxHp < 0.5 ? 1.6 : 1;
    this.strike(game, foe, (st.damage + this.level * 5) * this.skillMul * (1 + this.gearDmg) * wounded, 160);
    game.fx.ring(foe.x, foe.y, 18, this.def.color, 16);
    game.audio.impact(wounded > 1);
  }

  /* The sentry and the spring: set down by a skill, working on their own
     clock wherever they were set. */
  updateDeployables(dt, game) {
    const s = this.sentry;
    if (s) {
      s.t -= dt; s.cd -= dt; s.kick = Math.max(0, s.kick - dt);
      if (s.t <= 0) {
        game.fx.spark(s.x, s.y, { count: 10, color: [this.def.color, '#555555'], speedMax: 120, lifeMax: 0.4 });
        this.sentry = null;
      } else if (s.cd <= 0) {
        const sd = this.def.sentry;
        const foe = game.enemyHash.nearest(s.x, s.y, sd.range,
          e => e.targetable && game.dungeon.lineOfSight(s.x, s.y, e.x, e.y));
        if (foe) {
          s.cd = sd.cd;
          s.aim = U.angle(s.x, s.y, foe.x, foe.y);
          s.kick = 0.08;
          game.projectiles.push(new Projectile({
            x: s.x + Math.cos(s.aim) * 12, y: s.y + Math.sin(s.aim) * 12,
            vx: Math.cos(s.aim) * sd.speed, vy: Math.sin(s.aim) * sd.speed,
            damage: (sd.damage + this.level) * this.dmgMul, life: 0.8, radius: 3,
            color: this.def.color, owner: 'player', knock: 40, creditTo: this,
          }));
          game.audio.gunshot();
        } else s.cd = 0.2;
      }
    }
    const w = this.spring;
    if (w) {
      w.t -= dt; w.tick -= dt;
      if (w.t <= 0) { this.spring = null; return; }
      if (w.tick <= 0) {
        w.tick = 0.5;
        const sp = this.def.spring, amt = (sp.heal + this.level * 0.8) * 0.5;   // per half second
        const p = game.player;
        if (!p.dead && U.dist(p.x, p.y, w.x, w.y) < sp.radius) {
          const h = p.heal(amt);
          if (h > 0.5) game.fx.text(p.x, p.y - 30, `+${Math.round(h)}`, '#6fbf73', 12);
        }
        for (const c of game.companions) {
          if (c.active && U.dist(c.x, c.y, w.x, w.y) < sp.radius) c.heal(amt);
        }
      }
    }
  }

  drawDeployables(ctx, time) {
    const w = this.spring;
    if (w) {
      const r = this.def.spring.radius, f = Math.min(1, w.t);
      ctx.save();
      ctx.globalAlpha = 0.16 * f;
      ctx.fillStyle = this.def.color;
      ctx.beginPath(); ctx.ellipse(w.x, w.y, r, r * 0.55, 0, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 0.55 * f;
      ctx.strokeStyle = this.def.color; ctx.lineWidth = 2;
      for (let i = 0; i < 2; i++) {
        const k = (time * 0.6 + i * 0.5) % 1;
        ctx.beginPath(); ctx.ellipse(w.x, w.y, r * k, r * 0.55 * k, 0, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.restore();
    }
    const s = this.sentry;
    if (s) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, s.t * 2);
      ctx.fillStyle = 'rgba(0,0,0,.34)';
      ctx.beginPath(); ctx.ellipse(s.x, s.y + 9, 12, 4.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#3a3a40'; ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(s.x, s.y); ctx.lineTo(s.x - 8, s.y + 9);
      ctx.moveTo(s.x, s.y); ctx.lineTo(s.x + 8, s.y + 9);
      ctx.moveTo(s.x, s.y); ctx.lineTo(s.x, s.y + 10);
      ctx.stroke();
      ctx.translate(s.x, s.y - 3);
      ctx.rotate(s.aim);
      ctx.fillStyle = '#2a2a2e';
      ctx.fillRect(-2 - s.kick * 30, -2, 16, 4);
      ctx.fillStyle = this.def.color;
      ctx.fillRect(-7, -5, 10, 10);
      ctx.fillStyle = '#ff4a3a';
      ctx.globalAlpha *= 0.6 + 0.4 * Math.sin(time * 8);
      ctx.fillRect(-4, -1.5, 3, 3);
      ctx.restore();
    }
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
    a.skillK = this.def.skillPose ? Math.sin(Math.min(1, a._skT / 0.6) * Math.PI) : 0;
    a.fighting = this.swing > 0 || !!this.punch || !!this.combo || !!this.well || !!this.leap || !!this.flurry
      || !!this.charge || !!this.steps || this.inFight;
    // John: alternating jabs on the combo, the punch thrown full, both fists
    // up for the well, the leap and the uppercut.
    a.jab = this.punch ? 1 : this.swing > 0 ? Math.sin(Math.max(0, a.swingK) * Math.PI) : 0;
    a.jabSide = this.combo ? (this.combo.step % 2 ? 1 : -1) : this.flurry ? (this.flurry.hits % 2 ? 1 : -1) : 1;
    a.uppercut = this.well || this.leap ? 0.3 : (this.uppercut || 0);
    return a;
  }

  draw(ctx, time) {
    this.drawDeployables(ctx, time);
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

    // Bone Bulwark: a ring of bone around him while it holds.
    if (this.guardT > 0) {
      ctx.globalAlpha = 0.35 + 0.25 * Math.min(1, this.guardT) + Math.sin(time * 6) * 0.08;
      ctx.strokeStyle = this.def.color;
      ctx.lineWidth = 3;
      ctx.setLineDash([5, 4]);
      ctx.beginPath(); ctx.arc(this.x, y, r * 2.3, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
    }
    // Grumpy Joe's Eagle's Eye: the square he covered, and a tracer to each target.
    if (this.eagleFx) {
      const f = this.eagleFx, k = f.t / f.max;
      ctx.globalAlpha = 0.5 * k;
      ctx.strokeStyle = '#ffe3a0';
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 6]);
      ctx.strokeRect(f.x - f.half, f.y - f.half, f.half * 2, f.half * 2);
      ctx.setLineDash([]);
      ctx.globalAlpha = 0.9 * k;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      for (const l of f.lines) { ctx.moveTo(this.x, y - r * 0.4); ctx.lineTo(l.x, l.y); }
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    // Dockhand Lou's chain, out and back.
    if (this.hookFx) {
      ctx.globalAlpha = Math.min(1, this.hookFx.t / 0.15);
      ctx.strokeStyle = '#9aa4b0';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([4, 3]);
      ctx.beginPath(); ctx.moveTo(this.x, y); ctx.lineTo(this.hookFx.x, this.hookFx.y); ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
    }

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
    ctx.fillText(this.waiting ? this.def.name : `${this.def.name} · Lv ${this.level}`, this.x, y + r * 1.25 + 13);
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
