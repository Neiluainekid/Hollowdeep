/* Update 5.0: Sandbox mode.

   The third mode on the title screen, with any of the six weapons. No
   dungeon, no waves and no save: the 100×100-tile boss arena (the same one
   Endless fights in), empty, and a panel (B, or the SANDBOX button) that
   puts anything in the game into it. Six sections:

     Companions            summon any of them beside you; heal, revive,
                           knock one down, level up, dismiss
     Enemies & Spawners    any enemy, 1/5/10 at a time, elite or hard;
                           spawners that keep emitting one; freeze, kill
     Bosses & Minibosses   summon any of them (with or without its
                           opening), set its health, kill it
     Obstacles             walls, pillars, water, braziers, burning floor,
                           poison, fountains and chests, placed by a click
                           (or "Place here" by touch); an eraser
     Environment & Misc    the stage look, darkness, music, god mode,
                           endless stamina and mana, coins, any accessory,
                           any boon, any class and weapon tier, time scale
     Fun & Stuff           giant / tiny, big heads, a rain of Tridon's
                           Curses, chaos, knockback ×3, disco, confetti,
                           slow motion

   Everything listed is read from the live registries (COMPANIONS,
   ENEMY_TYPES, MAPS, CLASSES, ACCESSORIES, PERKS, MUSIC_TRACKS), so whatever
   is added to the game later shows up here by itself. Every action goes
   through what the game already does (Game.spawnEnemy, new Companion,
   Gear.equip, perk.apply, Companion.fall/revive, Enemy.die...); Game only
   asks this file a few questions where the mode changes something (see
   `isSandbox` in js/game.js). Nothing here writes to storage: no run save,
   no meta record, no death counted — fall and you get back up. */
'use strict';

const SANDBOX = {
  SEED: 0x5a4db0c5,            // the arena's floor (the same every time)
  FIRST_STAGE: 1,
  KEY: 'KeyB',                 // opens and closes the panel

  // Helpers and set pieces that make no sense on their own: a Sapper's
  // mine, and John Space (who is a story arrangement, not an enemy).
  HIDDEN_TYPES: ['landmine', 'johnspace'],
  COUNTS: [1, 5, 10],
  THREAT_MAX: 6,               // Enemy tier: 0 is a first-room enemy
  SPAWN_AHEAD: 220,            // px in front of you that spawns land
  SPAWN_SPREAD: 70,
  BOSS_AHEAD: 340,
  COMPANION_NEAR: 50,
  TOUCH_REACH: 3 * TILE,       // "Place here" by touch: this far along your aim

  SPAWNER_RATES: [1, 2, 3, 5, 10],     // seconds between enemies
  SPAWNER_RATE: 3,
  SPAWNER_CAP: 8,                      // alive from one spawner at once
  SPAWNER_RADIUS: 22,

  HP_STEPS: [100, 75, 50, 25, 10, 1],  // % of the boss's health
  COINS: [1000, 10000],
  LEVEL_CAP_COMPANION: 20,

  // The lighting pass's darkness (0 = none, 1 = black). null: the stage's own.
  DARKNESS: [
    { id: 'stage', label: 'Stage default', v: null },
    { id: 'day', label: 'Daylight', v: 0.12 },
    { id: 'dusk', label: 'Dusk', v: 0.5 },
    { id: 'dark', label: 'Deep dark', v: 0.9 },
    { id: 'pitch', label: 'Pitch black', v: 0.98 },
  ],
  MUSIC_STAGE: 'stage',        // the music select: the game picks, as usual
  MUSIC_NONE: 'none',          // ...or silence
  TIME_SCALES: [0.25, 0.5, 1, 1.5, 2],
  STATUS_EVERY: 0.4,           // s between refreshes of the panel's live counts

  // Placed obstacles.
  HAZARD_RADIUS: 62,
  HAZARD_LIFE: 1e9,            // as good as forever (and alpha stays sane)
  HAZARD_TICK: 0.6,
  HAZARD_DAMAGE: 8,
  ERASE_RADIUS: 46,
  HAZARD_TARGET: { ENEMIES: 'enemies', YOU: 'you' },

  // Fun & Stuff.
  GIANT: 2,
  TINY: 0.5,
  BIG_HEAD: 2.1,
  KNOCKBACK: 3,
  SLOWMO: 0.35,
  RAIN_EVERY: 0.45,            // s between Tridon's Curses
  RAIN_RADIUS: 420,
  RAIN_CAP: 24,
  RAIN_TYPE: 'tridon',
  CHAOS_DIZZY: 0.5,            // topped up every frame while chaos is on
  CONFETTI: ['#ff5b5b', '#ffd479', '#6fbf73', '#7ea8ff', '#c9b8ff', '#ff8adf'],
  DISCO_SPOTS: 4,

  RESPAWN_IFRAMES: 2,
};

// The six sections, in the order of their tabs.
const SANDBOX_TABS = [
  { id: 'companions', label: 'Companions' },
  { id: 'enemies', label: 'Enemies & Spawners' },
  { id: 'bosses', label: 'Bosses & Minibosses' },
  { id: 'obstacles', label: 'Obstacles' },
  { id: 'environment', label: 'Environment & Misc' },
  { id: 'fun', label: 'Fun & Stuff' },
];

/* What the Obstacles tab can place. `tile`: a floor tile it becomes;
   otherwise `put` names how it is built (see Sandbox.placeAt). */
const SANDBOX_TOOLS = [
  { id: 'wall', label: 'Wall', icon: '▇', tile: T.WALL },
  { id: 'pillar', label: 'Pillar / crate', icon: '▣', tile: T.PILLAR },
  { id: 'water', label: 'Water', icon: '≈', tile: T.WATER },
  { id: 'rubble', label: 'Rubble', icon: '∴', tile: T.RUBBLE },
  { id: 'brazier', label: 'Brazier', icon: '♨', put: 'torch' },
  { id: 'fire', label: 'Burning floor', icon: '🔥', put: 'zone', tint: 'fire' },
  { id: 'poison', label: 'Poison puddle', icon: '☣', put: 'zone', tint: 'spore' },
  { id: 'fountain', label: 'Fountain', icon: '⛲', put: 'prop' },
  { id: 'chest', label: 'Chest', icon: '▤', put: 'prop' },
  { id: 'erase', label: 'Eraser', icon: '⌫', put: 'erase' },
];

/* The sandbox room: the boss arena and nothing in it (Endless's arena,
   without its fountain and peddler — those are yours to place). The same
   seed every time, so changing the stage look never moves the floor. */
class SandboxArena extends EndlessArena {
  constructor(stageDef) { super(SANDBOX.SEED, stageDef); }

  generate() {
    super.generate();
    this.props.length = 0;
  }
}

class Sandbox {
  constructor(game) {
    this.game = game;
    this.open = false;
    this.paused = false;
    this.tab = SANDBOX_TABS[0].id;
    this.statusT = 0;

    // Enemies & Spawners options.
    this.count = SANDBOX.COUNTS[0];
    this.elite = false;
    this.hardSpawn = false;
    this.threat = 0;
    this.clickToPlace = false;
    this.spawners = [];
    this.spawnerType = null;
    this.spawnerRate = SANDBOX.SPAWNER_RATE;
    this.frozen = false;

    // Bosses.
    this.skipOpening = false;

    // Obstacles: the tool in hand, and everything placed (so it can be
    // cleared, and survives a change of stage look).
    this.tool = null;             // { kind: 'tool' | 'enemy' | 'spawner', ... }
    this.painting = false;
    this.lastTile = -1;
    this.hazardTarget = SANDBOX.HAZARD_TARGET.ENEMIES;
    this.placed = { tiles: new Map(), torches: [], props: [], zones: [] };

    // Environment.
    this.darkness = null;
    this.music = SANDBOX.MUSIC_STAGE;
    this.god = false;
    this.infStamina = false;
    this.infMana = false;
    this.baseScale = 1;

    // Fun.
    this.fun = { giant: false, tiny: false, bighead: false, rain: false, chaos: false,
      knock: false, disco: false, confetti: false, slowmo: false };
    this.rainT = 0;
    this.headR = null;            // the class builds' own head sizes, while big heads are on

    this.build();
  }

  /* ---------------- the run ---------------- */

  // Called once the arena and the player exist.
  begin() {
    this.attachPlayer(this.game.player);
    this.root.classList.remove('hidden');
    this.toggleBtn.classList.remove('hidden');
    this.renderAll();
  }

  /* God mode and confetti need to hear about two moments in the player's
     life. This player only — a class switch attaches the new one. */
  attachPlayer(p) {
    const sb = this;
    p.takeDamage = function (n, game, srcX, srcY) {
      if (sb.god) return;
      return Player.prototype.takeDamage.call(this, n, game, srcX, srcY);
    };
    p.onKill = function (game, enemy) {
      Player.prototype.onKill.call(this, game, enemy);
      if (sb.fun.confetti) sb.confetti(enemy);
    };
    if (this.fun.knock) p.knockMul *= SANDBOX.KNOCKBACK;
  }

  get isTouch() { return !!(this.game.touch && this.game.touch.active); }

  // Slow motion wins over the chosen scale while it is on.
  get timeScale() { return this.fun.slowmo ? SANDBOX.SLOWMO : this.baseScale; }

  get playerScale() { return this.fun.giant ? SANDBOX.GIANT : this.fun.tiny ? SANDBOX.TINY : 1; }

  // The music Game would play, or what the panel asks for instead.
  musicFor(track) {
    if (this.music === SANDBOX.MUSIC_STAGE) return track;
    return this.music === SANDBOX.MUSIC_NONE ? null : this.music;
  }

  // The lighting pass's darkness, when the panel overrides the stage's.
  shadeLight(l, outdoor) {
    if (this.darkness === null) return;
    l.fillStyle = outdoor ? `rgba(12,14,20,${this.darkness})` : `rgba(4,4,8,${this.darkness})`;
  }

  // Falling in the sandbox: you get back up where you fell.
  respawn() {
    const g = this.game, p = g.player;
    p.dead = false;
    p.hp = p.maxHp;
    p.energy = p.maxEnergy;
    if (p.usesMana) p.mana = p.maxMana;
    p.iframes = SANDBOX.RESPAWN_IFRAMES;
    g.fx.ring(p.x, p.y, 50, '#6fbf73', 36);
    g.fx.text(p.x, p.y - 46, 'BACK UP', '#6fbf73', 20);
    g.toast('You fell — in the sandbox you just get back up.', 3);
  }

  /* Once a frame from Game.update (dt already scaled by the time scale). */
  update(dt) {
    const g = this.game, p = g.player;
    if (!p.dead) {
      if (this.god) { p.hp = p.maxHp; p.hpCap = null; }
      if (this.infStamina) { p.energy = p.maxEnergy; p.blitzCrash = null; }
      if (this.infMana && p.usesMana) { p.manaLockT = 0; p.mana = p.maxMana; }
    }
    this.updateSpawners(dt);
    if (this.fun.chaos) {
      for (const e of g.enemies) {
        if (!e.dead && !e.isHeavyweight && e.targetable) { e.dizzy = Math.max(e.dizzy, SANDBOX.CHAOS_DIZZY); e.aggro = true; }
      }
    }
    if (this.fun.rain) this.updateRain(dt);
    this.statusT -= dt;
    if (this.statusT <= 0) { this.statusT = SANDBOX.STATUS_EVERY; if (this.open) this.renderLive(); }
  }

  /* ---------------- where things go ---------------- */

  // The point placed things go: the cursor, or (by touch) a step along your aim.
  target() {
    const g = this.game, p = g.player;
    if (this.isTouch) {
      return { x: p.x + Math.cos(p.aim) * SANDBOX.TOUCH_REACH, y: p.y + Math.sin(p.aim) * SANDBOX.TOUCH_REACH };
    }
    return { x: g.mouse.x + g.cam.x, y: g.mouse.y + g.cam.y };
  }

  // Open floor a little in front of you (where spawned things appear).
  spotAhead(bodyR, dist = SANDBOX.SPAWN_AHEAD) {
    const g = this.game, p = g.player;
    const a = p.aim + U.rand(-0.35, 0.35);
    const x = p.x + Math.cos(a) * dist, y = p.y + Math.sin(a) * dist;
    return g.safeSpawnNear(x, y, SANDBOX.SPAWN_SPREAD, U.rand(0, Math.PI * 2), bodyR);
  }

  inArena(tx, ty) {
    const a = this.game.dungeon.arena;
    return tx >= a.x && ty >= a.y && tx < a.x + a.w && ty < a.y + a.h;
  }

  /* ---------------- Companions ---------------- */

  summonCompanion(kind) {
    const g = this.game, p = g.player;
    const def = COMPANIONS[kind];
    const spot = g.safeSpawnNear(p.x, p.y, SANDBOX.COMPANION_NEAR, U.rand(0, Math.PI * 2), def.radius + 2);
    const c = new Companion(kind, spot.x, spot.y);
    g.companions.push(c);
    g.companionKinds.add(kind);
    g.fx.ring(c.x, c.y, 44, def.color, 30);
    c.say('join', g, 1, true);
    g.audio.summon();
    this.say(`${def.name} joins you.`);
  }

  party() { return this.game.companions.filter(c => !c.dead); }

  healParty() {
    const g = this.game;
    let n = 0;
    for (const c of this.party()) {
      if (c.downed) continue;
      c.heal(c.maxHp);
      g.fx.ring(c.x, c.y, 22, c.def.color, 16);
      n++;
    }
    this.say(n ? `Healed ${n} companion${n === 1 ? '' : 's'}.` : 'Nobody standing to heal.');
  }

  reviveParty() {
    let n = 0;
    for (const c of this.party()) if (c.downed) { c.revive(this.game, 1); n++; }
    this.say(n ? `Revived ${n}.` : 'Nobody is down.');
  }

  knockOneDown() {
    const up = this.party().filter(c => c.active);
    if (!up.length) { this.say('Nobody standing to knock down.'); return; }
    const c = U.pick(up);
    c.fall(this.game);
    this.say(`${c.def.name} is down.`);
  }

  levelParty() {
    const g = this.game;
    let n = 0;
    for (const c of this.party()) {
      if (!c.active || c.level >= SANDBOX.LEVEL_CAP_COMPANION) continue;
      c.gainXp((c.xpNext - c.xp) / c.xpMul + 0.01, g);
      n++;
    }
    this.say(n ? `${n} companion${n === 1 ? '' : 's'} levelled up.` : 'Nobody to level up (down, or at level 20).');
  }

  dismissParty() {
    const g = this.game;
    const list = this.party();
    for (const c of list) {
      g.returnCompanionGear(c);
      g.fx.ring(c.x, c.y, 30, c.def.color, 20);
      c.dead = true;
    }
    g.companionKinds.clear();
    this.say(list.length ? `Dismissed ${list.length}. Their gear is in your bag.` : 'Nobody to dismiss.');
  }

  /* ---------------- Enemies & Spawners ---------------- */

  enemyTypes() {
    return Object.keys(ENEMY_TYPES).filter((type) => {
      const t = ENEMY_TYPES[type];
      return !t.boss && !t.miniboss && !t.big && !SANDBOX.HIDDEN_TYPES.includes(type);
    });
  }

  /* Game.spawnEnemy, with the Hard toggle borrowing the game's own hard
     mode for the one call (more health, harder hits, faster). */
  spawn(type, x, y, elite) {
    const g = this.game;
    const wasHard = g.hard;
    g.hard = this.hardSpawn;
    try {
      return g.spawnEnemy(type, x, y, this.threat, elite);
    } finally {
      g.hard = wasHard;
    }
  }

  spawnEnemies(type, at = null) {
    const g = this.game;
    const def = ENEMY_TYPES[type];
    const bodyR = def.radius * (this.elite ? 1.25 : 1) + 2;
    for (let i = 0; i < this.count; i++) {
      const spot = at
        ? g.safeSpawnNear(at.x, at.y, i ? SANDBOX.SPAWN_SPREAD : 0, U.rand(0, Math.PI * 2), bodyR)
        : this.spotAhead(bodyR);
      const e = this.spawn(type, spot.x, spot.y, this.elite);
      e.aggro = true;
      g.fx.ring(e.x, e.y, 26, '#c8452f', 12);
    }
    this.say(`Spawned ${this.count} × ${def.name}${this.elite ? ' (elite)' : ''}${this.hardSpawn ? ' (hard)' : ''}.`);
  }

  hostiles() {
    return this.game.enemies.filter(e => !e.dead && !e.neutral);
  }

  regulars() {
    return this.hostiles().filter(e => !e.isHeavyweight);
  }

  // Everything ordinary dies as if you killed it (coins, xp and all).
  killAll() {
    const list = this.regulars();
    for (const e of list) e.die(this.game);
    this.say(list.length ? `Killed ${list.length}.` : 'Nothing to kill.');
  }

  // ...or simply disappears.
  clearAll() {
    const list = this.regulars();
    for (const e of list) this.removeEnemy(e);
    this.say(list.length ? `Cleared ${list.length} (no loot).` : 'Nothing to clear.');
  }

  removeEnemy(e) {
    const g = this.game;
    e.dead = true;
    if (e.twin) e.twin.dead = true;
    g.fx.ring(e.x, e.y, e.radius, '#8fa0b8', 12);
    if (e === g.boss) { g.boss = null; g.bossActive = false; }
  }

  setFrozen(on) {
    this.frozen = on;
    if (on) for (const e of this.game.enemies) { e.atk = null; e.vx = e.vy = 0; }
    this.say(on ? 'Every enemy is frozen (their AI is off).' : 'Enemies move again.');
  }

  placeSpawner(at) {
    const type = this.spawnerType;
    if (!type) return;
    this.spawners.push({
      x: at.x, y: at.y, type, rate: this.spawnerRate, t: 0.5, running: true, alive: [],
    });
    this.say(`Spawner placed: a ${ENEMY_TYPES[type].name} every ${this.spawnerRate}s.`);
    this.renderSpawners();
  }

  updateSpawners(dt) {
    for (const s of this.spawners) {
      s.alive = s.alive.filter(e => !e.dead);
      if (!s.running) continue;
      s.t -= dt;
      if (s.t > 0) continue;
      s.t = s.rate;
      if (s.alive.length >= SANDBOX.SPAWNER_CAP) continue;
      const def = ENEMY_TYPES[s.type];
      const spot = this.game.safeSpawnNear(s.x, s.y, SANDBOX.SPAWNER_RADIUS + def.radius, U.rand(0, Math.PI * 2), def.radius + 2);
      const e = this.spawn(s.type, spot.x, spot.y, this.elite);
      e.aggro = true;
      s.alive.push(e);
      this.game.fx.ring(s.x, s.y, SANDBOX.SPAWNER_RADIUS * 1.6, def.color, 14);
    }
  }

  removeSpawner(s) {
    this.spawners.splice(this.spawners.indexOf(s), 1);
    this.renderSpawners();
  }

  /* ---------------- Bosses & Minibosses ---------------- */

  bossTypes() { return Object.keys(ENEMY_TYPES).filter(type => ENEMY_TYPES[type].boss); }
  minibossTypes() { return Object.keys(ENEMY_TYPES).filter(type => ENEMY_TYPES[type].miniboss); }

  // A boss's tuned health and its stage, from the stage tables.
  bossInfo(type) {
    for (const m of MAPS) {
      const all = [...(m.bosses || []), m.finalBoss, m.purpleBoss, m.purpleFinal].filter(Boolean);
      const b = all.find(x => x.type === type);
      if (b) return { hp: b.hp, stage: m.name };
    }
    return { hp: 0, stage: '' };
  }

  // Its opening, unless the panel says skip — then it is treated as seen.
  opening(e) {
    if (this.skipOpening) { e.introPlayed = true; return; }
    this.game.startCinematic(e);
  }

  /* One boss at a time: the game has one boss bar and one boss fight, so a
     new one replaces whoever was there. */
  summonBoss(type) {
    const g = this.game;
    if (g.boss && !g.boss.dead) this.removeEnemy(g.boss);
    const def = ENEMY_TYPES[type];
    const spot = this.spotAhead(def.radius + 2, SANDBOX.BOSS_AHEAD);
    g.bossActive = true;
    const e = this.spawn(type, spot.x, spot.y, false);
    const { hp } = this.bossInfo(type);
    if (hp) e.maxHp = e.hp = hp;
    e.aggro = true;
    g.boss = e;
    if (def.onSpawn) def.onSpawn(e, g);
    this.opening(e);
    this.say(`${def.name} is here.`);
  }

  summonMiniboss(type) {
    const def = ENEMY_TYPES[type];
    const spot = this.spotAhead(def.radius + 2, SANDBOX.BOSS_AHEAD);
    const e = this.spawn(type, spot.x, spot.y, false);
    e.aggro = true;
    this.opening(e);
    this.say(`${def.name} is here.`);
  }

  bigOnes() {
    const g = this.game;
    return this.hostiles().filter(e => e === g.boss || e.def.miniboss);
  }

  setBigHp(pct) {
    const list = this.bigOnes();
    for (const e of list) e.hp = Math.max(1, Math.round(e.maxHp * pct / 100));
    this.say(list.length ? `Set ${list.length} to ${pct}% health.` : 'No boss or miniboss to set.');
  }

  killBig() {
    const list = this.bigOnes();
    for (const e of list) if (!e.dead) e.die(this.game);
    this.say(list.length ? `Killed ${list.length}.` : 'No boss or miniboss to kill.');
  }

  /* ---------------- Obstacles ---------------- */

  arm(tool) {
    const same = this.tool && tool && this.tool.kind === tool.kind && this.tool.id === tool.id;
    this.tool = same ? null : tool;
    this.painting = false;
    this.renderTool();
    this.renderPressed();
  }

  // Something with a body standing on this tile?
  tileOccupied(tx, ty) {
    const g = this.game;
    const cx = (tx + 0.5) * TILE, cy = (ty + 0.5) * TILE;
    const near = (b) => b && !b.dead && Math.abs(b.x - cx) < TILE / 2 + b.radius && Math.abs(b.y - cy) < TILE / 2 + b.radius;
    return near(g.player) || g.companions.some(near) || g.enemies.some(near) || g.minions.some(near);
  }

  setTile(tx, ty, v) {
    const d = this.game.dungeon;
    const i = d.idx(tx, ty);
    const rec = this.placed.tiles.get(i);
    if (rec) rec.v = v;
    else this.placed.tiles.set(i, { tx, ty, orig: d.at(tx, ty), v });
    d.set(tx, ty, v);
    this.game.exploreCanvas = null;   // the minimap repaints
  }

  placeAt(at) {
    const t = this.tool;
    if (!t) return;
    if (t.kind === 'enemy') { this.spawnEnemies(t.id, at); return; }
    if (t.kind === 'spawner') { this.placeSpawner(at); return; }
    const g = this.game, d = g.dungeon;
    const tool = SANDBOX_TOOLS.find(x => x.id === t.id);
    const tx = Math.floor(at.x / TILE), ty = Math.floor(at.y / TILE);
    if (!this.inArena(tx, ty)) { this.say('Only inside the arena.'); return; }
    if (tool.put === 'erase') { this.eraseAt(at, tx, ty); return; }
    if (tool.tile !== undefined) {
      if (SOLID[tool.tile] && this.tileOccupied(tx, ty)) { this.say('Something is standing there.'); return; }
      this.setTile(tx, ty, tool.tile);
      return;
    }
    if (d.isSolidTile(tx, ty)) { this.say('That is solid — put it on open floor.'); return; }
    const cx = (tx + 0.5) * TILE, cy = (ty + 0.5) * TILE;
    if (tool.put === 'torch') {
      const tor = { x: cx, y: cy, phase: U.rand(0, 10), tier: d.arena.tier };
      d.torches.push(tor);
      this.placed.torches.push(tor);
    } else if (tool.put === 'zone') {
      const z = new Zone('goo', at.x, at.y, {
        radius: SANDBOX.HAZARD_RADIUS, life: SANDBOX.HAZARD_LIFE, tickEvery: SANDBOX.HAZARD_TICK,
        damage: SANDBOX.HAZARD_DAMAGE, power: 1, tint: tool.tint,
        hostile: this.hazardTarget === SANDBOX.HAZARD_TARGET.YOU,
      });
      g.zones.push(z);
      this.placed.zones.push(z);
    } else if (tool.put === 'prop') {
      const prop = { type: tool.id, x: cx, y: cy, room: d.arena, used: false };
      d.props.push(prop);
      this.placed.props.push(prop);
      g.propHash.rebuild(d.props);
      g.hudCache.prompt = null;
    }
    g.fx.ring(at.x, at.y, 18, '#ffd479', 10);
  }

  // The eraser: the tile goes back to floor, and anything placed nearby goes.
  eraseAt(at, tx, ty) {
    const g = this.game, d = g.dungeon;
    const near = (o) => U.dist(o.x, o.y, at.x, at.y) < SANDBOX.ERASE_RADIUS;
    if (d.at(tx, ty) !== T.FLOOR) this.setTile(tx, ty, T.FLOOR);
    for (const tor of this.placed.torches.filter(near)) this.dropFrom(d.torches, this.placed.torches, tor);
    for (const prop of this.placed.props.filter(near)) this.dropFrom(d.props, this.placed.props, prop);
    for (const z of this.placed.zones.filter(near)) { z.dead = true; this.placed.zones.splice(this.placed.zones.indexOf(z), 1); }
    const sp = this.spawners.filter(near);
    for (const s of sp) this.spawners.splice(this.spawners.indexOf(s), 1);
    if (sp.length) this.renderSpawners();
    g.propHash.rebuild(d.props);
    g.hudCache.prompt = null;
  }

  dropFrom(worldList, placedList, item) {
    const i = worldList.indexOf(item);
    if (i >= 0) worldList.splice(i, 1);
    placedList.splice(placedList.indexOf(item), 1);
  }

  clearPlaced() {
    const g = this.game, d = g.dungeon;
    for (const rec of this.placed.tiles.values()) d.set(rec.tx, rec.ty, rec.orig);
    for (const tor of this.placed.torches) { const i = d.torches.indexOf(tor); if (i >= 0) d.torches.splice(i, 1); }
    for (const prop of this.placed.props) { const i = d.props.indexOf(prop); if (i >= 0) d.props.splice(i, 1); }
    for (const z of this.placed.zones) z.dead = true;
    const n = this.placed.tiles.size + this.placed.torches.length + this.placed.props.length + this.placed.zones.length;
    this.placed = { tiles: new Map(), torches: [], props: [], zones: [] };
    g.propHash.rebuild(d.props);
    g.exploreCanvas = null;
    g.hudCache.prompt = null;
    this.say(n ? `Cleared ${n} placed thing${n === 1 ? '' : 's'}.` : 'Nothing placed yet.');
  }

  /* ---------------- Environment & Misc ---------------- */

  /* The arena puts on another stage's look (as Endless's does between
     waves). Same seed, same floor; whatever you placed is put back. */
  setStage(number) {
    const g = this.game;
    const def = Maps.byNumber(number);
    g.mapNumber = def.number;
    const d = new SandboxArena(def);
    for (const rec of this.placed.tiles.values()) d.set(rec.tx, rec.ty, rec.v);
    d.torches.push(...this.placed.torches);
    d.props.push(...this.placed.props);
    for (const p of this.placed.props) p.room = d.arena;
    g.dungeon = d;
    g.propHash.rebuild(d.props);
    g.exploreCanvas = null;
    g.hudCache = {};
    document.getElementById('stage').classList.toggle('outdoor', !!def.outdoor);
    g.fx.addFlash('#ffffff', 0.4);
    this.say(`The arena becomes ${def.name} — ${def.subtitle}.`);
    this.renderPressed();
  }

  /* A different class on the spot: a fresh character of that class where
     you stand, carrying your coins, your gear (to the bag) and the weapon
     tier. Boons and levels belong to the old one. */
  switchClass(classId) {
    const g = this.game, old = g.player;
    if (old.classId === classId) return;
    const p = new Player(classId, old.x, old.y);
    p.gold = old.gold;
    p.kills = old.kills;
    p.bag = old.bag.concat(Object.values(old.equip).filter(Boolean));
    p.weaponTier = Seq.clampTo(p.cls.tiers, old.weaponTier);
    p.aim = old.aim;
    for (const m of g.minions) if (m.owner === old) m.dead = true;
    g.closeRoulette();
    g.player = p;
    this.attachPlayer(p);
    g.refreshClassHud();
    g.hudCache = {};
    g.fx.ring(p.x, p.y, 44, p.cls.color, 32);
    g.fx.text(p.x, p.y - 46, `${p.cls.className.toUpperCase()} — ${p.weaponName}`, p.cls.color, 18);
    this.say(`You are now ${p.cls.className} with the ${p.weaponName}.`);
    this.renderEnvironment();
  }

  setWeaponTier(number) {
    const g = this.game, p = g.player;
    p.weaponTier = Seq.clampTo(p.cls.tiers, number);
    g.fx.ring(p.x, p.y, 40, p.cls.color, 30);
    g.fx.text(p.x, p.y - 40, p.weaponName, p.cls.color, 20);
    g.hudCache = {};
    this.say(`Weapon: ${p.weaponName}.`);
    this.renderPressed();
  }

  giveCoins(n) {
    this.game.player.gold += n;
    this.game.audio.coin();
    this.say(`+${n} coins.`);
  }

  healMe() {
    const p = this.game.player;
    p.hp = p.maxHp; p.energy = p.maxEnergy;
    if (p.usesMana) p.mana = p.maxMana;
    this.say('Full health, stamina and mana.');
  }

  levelMe() {
    const p = this.game.player;
    p.addXp((p.xpNext - p.xp) / p.xpMul + 0.01, this.game);
    this.say(`Level ${p.level} — pick a boon.`);
  }

  giveAccessory(id, wear) {
    const g = this.game, p = g.player;
    const item = Gear.get(id);
    if (!item) return;
    p.bag.push(id);
    if (wear) Gear.equip(p, p, id);
    g.audio.blip(820, 0.08, 0.07, 'triangle');
    this.say(wear ? `Now wearing: ${item.name}.` : `Added to your bag: ${item.name} (I to equip).`);
  }

  // Boons the current class can take (some only make sense for one class).
  perksForClass() {
    const id = this.game.player.classId;
    return PERKS.filter(k => !k.only || k.only === id);
  }

  grantPerk(id) {
    const g = this.game, p = g.player;
    const perk = PERKS.find(k => k.id === id);
    if (!perk) return;
    perk.apply(p);
    p.perksTaken.push(perk.id);
    g.fx.ring(p.x, p.y, 34, p.cls.color, 22);
    g.audio.blip(1200, 0.18, 0.1, 'triangle');
    this.say(`${perk.name} — ${perk.desc}`);
  }

  /* ---------------- Fun & Stuff ---------------- */

  setFun(key, on) {
    const g = this.game, p = g.player;
    this.fun[key] = on;
    if (key === 'giant' && on) this.fun.tiny = false;
    if (key === 'tiny' && on) this.fun.giant = false;
    if (key === 'bighead') this.setBigHeads(on);
    if (key === 'knock') p.knockMul = on ? p.knockMul * SANDBOX.KNOCKBACK : p.knockMul / SANDBOX.KNOCKBACK;
    if (key === 'chaos' && !on) for (const e of g.enemies) e.dizzy = 0;
    if (key === 'slowmo') g.fx.addFlash(on ? '#7ea8ff' : '#ffffff', 0.25);
    this.renderPressed();
  }

  // Your head, twice the size (in every class's build: they are shared art tables).
  setBigHeads(on) {
    const builds = Art.player.build;
    if (on && !this.headR) {
      this.headR = {};
      for (const [id, b] of Object.entries(builds)) { this.headR[id] = b.headR; b.headR *= SANDBOX.BIG_HEAD; }
    } else if (!on && this.headR) {
      for (const [id, r] of Object.entries(this.headR)) builds[id].headR = r;
      this.headR = null;
    }
  }

  updateRain(dt) {
    const g = this.game, p = g.player;
    this.rainT -= dt;
    if (this.rainT > 0) return;
    this.rainT = SANDBOX.RAIN_EVERY;
    const alive = g.enemies.filter(e => !e.dead && e.type === SANDBOX.RAIN_TYPE).length;
    if (alive >= SANDBOX.RAIN_CAP) return;
    const a = U.rand(0, Math.PI * 2), r = U.rand(SANDBOX.RAIN_RADIUS * 0.4, SANDBOX.RAIN_RADIUS);
    const def = ENEMY_TYPES[SANDBOX.RAIN_TYPE];
    const spot = g.safeSpawnNear(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r, 0, a, def.radius + 2);
    const e = this.spawn(SANDBOX.RAIN_TYPE, spot.x, spot.y, false);
    e.aggro = true;
    g.fx.spark(spot.x, spot.y - 60, { count: 10, color: [def.color, '#ffd479'], dir: Math.PI / 2, spread: 0.4, speedMax: 320, lifeMax: 0.4 });
    g.fx.ring(spot.x, spot.y, 22, def.color, 12);
  }

  confetti(e) {
    this.game.fx.spark(e.x, e.y, {
      count: 40, color: SANDBOX.CONFETTI, speedMin: 120, speedMax: 380,
      gravity: 520, lifeMax: 1.3, sizeMax: 4.5, glow: false,
    });
  }

  /* ---------------- drawing (Game.renderFrame) ---------------- */

  // World space: the spawners, and where the tool in hand would land.
  drawWorld(ctx) {
    const g = this.game, t = g.time;
    for (const s of this.spawners) {
      const def = ENEMY_TYPES[s.type];
      const col = s.running ? def.color : '#6a6670';
      ctx.save();
      ctx.globalAlpha = 0.25;
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.ellipse(s.x, s.y, SANDBOX.SPAWNER_RADIUS * 1.3, SANDBOX.SPAWNER_RADIUS * 0.7, 0, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 0.9;
      ctx.strokeStyle = col;
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 6]);
      ctx.lineDashOffset = s.running ? -t * 30 : 0;
      ctx.beginPath(); ctx.ellipse(s.x, s.y, SANDBOX.SPAWNER_RADIUS * 1.3, SANDBOX.SPAWNER_RADIUS * 0.7, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#f0e6d2';
      ctx.font = '600 11px system-ui';
      ctx.textAlign = 'center';
      ctx.fillText(`${def.name}${s.running ? '' : ' (stopped)'}`, s.x, s.y - SANDBOX.SPAWNER_RADIUS - 6);
      ctx.restore();
    }
    if (!this.tool) return;
    const at = this.target();
    ctx.save();
    ctx.strokeStyle = '#ffd479';
    ctx.lineWidth = 2;
    ctx.globalAlpha = 0.6 + Math.sin(t * 6) * 0.2;
    const tool = this.tool.kind === 'tool' ? SANDBOX_TOOLS.find(x => x.id === this.tool.id) : null;
    if (tool && (tool.tile !== undefined || tool.put === 'erase' || tool.put === 'torch' || tool.put === 'prop')) {
      const tx = Math.floor(at.x / TILE), ty = Math.floor(at.y / TILE);
      ctx.strokeStyle = this.inArena(tx, ty) ? (tool.put === 'erase' ? '#ff8a6a' : '#ffd479') : '#ff3b1f';
      ctx.strokeRect(tx * TILE + 1, ty * TILE + 1, TILE - 2, TILE - 2);
    } else {
      const r = tool ? SANDBOX.HAZARD_RADIUS : this.tool.kind === 'spawner' ? SANDBOX.SPAWNER_RADIUS * 1.3 : 20;
      ctx.beginPath(); ctx.arc(at.x, at.y, r, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.restore();
  }

  // Screen space, over the lighting: the disco.
  drawScreen(ctx) {
    if (!this.fun.disco) return;
    const g = this.game, t = g.time;
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    for (let i = 0; i < SANDBOX.DISCO_SPOTS; i++) {
      const a = t * (0.7 + i * 0.23) + i * 1.7;
      const x = g.vw / 2 + Math.cos(a) * g.vw * 0.32, y = g.vh / 2 + Math.sin(a * 1.3) * g.vh * 0.3;
      const r = Math.min(g.vw, g.vh) * 0.42;
      const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
      grad.addColorStop(0, `hsla(${(t * 90 + i * 90) % 360},100%,60%,0.32)`);
      grad.addColorStop(1, 'hsla(0,0%,0%,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, g.vw, g.vh);
    }
    ctx.restore();
  }

  /* ---------------- input ---------------- */

  /* Game's keydown asks this first. B opens and closes the panel; Escape
     closes it (before it would pause); and a key pressed on a control in
     the panel is the control's (Space on a button presses the button, it
     does not also parry). */
  handleKey(e) {
    const g = this.game;
    if (g.state !== 'playing') return false;
    const inPanel = e.target instanceof Node && this.root.contains(e.target);
    if (e.code === SANDBOX.KEY && !e.repeat) { this.setOpen(!this.open); e.preventDefault(); return true; }
    if (e.code === 'Escape' && this.tool) { this.arm(null); e.preventDefault(); return true; }
    if (e.code === 'Escape' && this.open) {
      this.setOpen(false);
      if (inPanel) this.toggleBtn.focus();
      e.preventDefault();
      return true;
    }
    return inPanel;
  }

  // With a tool in hand, a click on the floor places instead of attacking.
  bindPointer() {
    const g = this.game;
    addEventListener('mousedown', (e) => {
      if (!this.tool || g.state !== 'playing' || e.target !== g.canvas) return;
      e.stopPropagation();
      e.preventDefault();
      if (e.button === 2) { this.arm(null); return; }
      if (e.button !== 0) return;
      const r = g.canvas.getBoundingClientRect();
      g.mouse.x = (e.clientX - r.left) / g.zoom;
      g.mouse.y = (e.clientY - r.top) / g.zoom;
      const at = this.target();
      this.painting = this.paints();
      this.lastTile = this.tileKey(at);
      this.placeAt(at);
    }, true);
    addEventListener('mousemove', () => {
      if (!this.painting || !this.tool || g.state !== 'playing') return;
      const at = this.target();
      const key = this.tileKey(at);
      if (key === this.lastTile) return;
      this.lastTile = key;
      this.placeAt(at);
    });
    addEventListener('mouseup', () => { this.painting = false; });
  }

  // Tile tools (and the eraser) paint while the button is held.
  paints() {
    if (!this.tool || this.tool.kind !== 'tool') return false;
    const tool = SANDBOX_TOOLS.find(x => x.id === this.tool.id);
    return tool.tile !== undefined || tool.put === 'erase';
  }

  tileKey(at) { return Math.floor(at.y / TILE) * 100000 + Math.floor(at.x / TILE); }

  /* ---------------- the panel (DOM) ---------------- */

  setOpen(on) {
    this.open = on;
    this.panel.classList.toggle('hidden', !on);
    this.toggleBtn.setAttribute('aria-expanded', String(on));
    this.game.input.mouseL = this.game.input.mouseR = false;
    if (on) this.renderLive();
  }

  setPaused(on) {
    this.paused = on;
    this.pauseBtn.textContent = on ? 'Resume' : 'Pause';
    this.pauseBtn.setAttribute('aria-pressed', String(on));
    this.say(on ? 'The world is paused. You can still spawn and place.' : 'The world runs again.');
  }

  // The panel's status line (read out by screen readers), and the live counts with it.
  say(msg) {
    if (this.status) this.status.textContent = msg;
    if (this.open) this.renderLive();
  }

  build() {
    this.root = document.getElementById('sandbox');
    this.toggleBtn = document.getElementById('sbToggle');
    this.panel = document.getElementById('sbPanel');
    this.pauseBtn = document.getElementById('sbPause');
    this.status = document.getElementById('sbStatus');
    this.toolBar = document.getElementById('sbTool');
    this.toggleBtn.addEventListener('click', () => this.setOpen(!this.open));
    document.getElementById('sbClose').addEventListener('click', () => { this.setOpen(false); this.toggleBtn.focus(); });
    this.pauseBtn.addEventListener('click', () => this.setPaused(!this.paused));
    document.getElementById('sbToolPlace').addEventListener('click', () => this.placeAt(this.target()));
    document.getElementById('sbToolStop').addEventListener('click', () => this.arm(null));
    this.pointerUsed = false;
    this.root.addEventListener('pointerdown', () => { this.pointerUsed = true; });
    this.root.addEventListener('keydown', () => { this.pointerUsed = false; });
    // A pointer press leaves no focus behind, so Space stays the parry key.
    this.root.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (b && e.detail > 0) b.blur();
    });

    const tabs = document.getElementById('sbTabs');
    for (const t of SANDBOX_TABS) {
      const b = this.h('button', {
        type: 'button', role: 'tab', id: `sbTab-${t.id}`, class: 'sb-tab',
        'aria-controls': `sbPane-${t.id}`, 'aria-selected': String(t.id === this.tab),
      }, t.label);
      b.addEventListener('click', () => this.showTab(t.id));
      b.addEventListener('keydown', (e) => this.tabKey(e, t.id));
      tabs.appendChild(b);
    }
    this.bindPointer();
  }

  showTab(id) {
    this.tab = id;
    for (const t of SANDBOX_TABS) {
      const on = t.id === id;
      const tab = document.getElementById(`sbTab-${t.id}`);
      tab.setAttribute('aria-selected', String(on));
      tab.tabIndex = on ? 0 : -1;
      document.getElementById(`sbPane-${t.id}`).classList.toggle('hidden', !on);
    }
    document.getElementById(`sbPane-${id}`).scrollTop = 0;
    this.renderLive();
  }

  // Arrow keys move between the tabs (the usual tablist pattern).
  tabKey(e, id) {
    const i = SANDBOX_TABS.findIndex(t => t.id === id);
    const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const next = SANDBOX_TABS[(i + step + SANDBOX_TABS.length) % SANDBOX_TABS.length];
    this.showTab(next.id);
    document.getElementById(`sbTab-${next.id}`).focus();
  }

  // Tiny element builder: h('button', { class, ... }, children...).
  h(tag, attrs = {}, ...kids) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v === null || v === undefined || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'style') el.style.cssText = v;
      else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? '' : v);
    }
    for (const kid of kids.flat()) if (kid !== null && kid !== undefined && kid !== false) el.append(kid);
    return el;
  }

  section(title, ...kids) {
    return this.h('section', { class: 'sb-sec' }, this.h('h3', {}, title), ...kids);
  }

  // A button that runs `fn`. `press`: a key into this object for aria-pressed.
  btn(label, fn, opts = {}) {
    const b = this.h('button', {
      type: 'button', class: 'sb-btn' + (opts.cls ? ' ' + opts.cls : ''), title: opts.title,
      'aria-label': opts.aria, style: opts.style,
    }, label);
    b.addEventListener('click', fn);
    if (opts.press) { b.dataset.press = opts.press; b.setAttribute('aria-pressed', 'false'); }
    return b;
  }

  row(...kids) { return this.h('div', { class: 'sb-row' }, ...kids); }
  grid(...kids) { return this.h('div', { class: 'sb-grid' }, ...kids); }
  note(text) { return this.h('p', { class: 'sb-note' }, text); }

  select(label, options, value, onChange) {
    const id = `sbSel${Sandbox.uid = (Sandbox.uid || 0) + 1}`;
    const sel = this.h('select', { id, class: 'sb-select' });
    for (const o of options) {
      if (o.group) {
        const og = this.h('optgroup', { label: o.group });
        for (const x of o.options) og.appendChild(this.h('option', { value: x.value, selected: x.value === value }, x.label));
        sel.appendChild(og);
      } else {
        sel.appendChild(this.h('option', { value: o.value, selected: o.value === value }, o.label));
      }
    }
    sel.addEventListener('change', () => {
      onChange(sel.value);
      // Picked with a pointer: let go of it, so WASD moves you again.
      if (this.pointerUsed) sel.blur();
    });
    return this.h('label', { class: 'sb-field', for: id }, this.h('span', {}, label), sel);
  }

  // A labelled "chip" for an enemy or companion: a colour dot and a name.
  chip(color, glyph, name, sub) {
    return [
      this.h('i', { class: 'sb-dot', style: `background:${color}`, 'aria-hidden': 'true' }, glyph || ''),
      this.h('span', { class: 'sb-name' }, name, sub ? this.h('small', {}, sub) : null),
    ];
  }

  renderAll() {
    this.renderCompanions();
    this.renderEnemies();
    this.renderBosses();
    this.renderObstacles();
    this.renderEnvironment();
    this.renderFun();
    this.showTab(this.tab);
    this.renderTool();
  }

  pane(id) {
    const el = document.getElementById(`sbPane-${id}`);
    el.replaceChildren();
    return el;
  }

  renderCompanions() {
    const el = this.pane('companions');
    el.append(
      this.section('Summon beside you',
        this.note('Any of them, as many as you like — duplicates too.'),
        this.grid(Object.keys(COMPANIONS).map((kind) => {
          const d = COMPANIONS[kind];
          return this.btn(this.chip(d.color, d.glyph, d.name, `${d.hp} HP · ${Endless.role(d)}`),
            () => this.summonCompanion(kind), { cls: 'sb-item', aria: `Summon ${d.name}` });
        }))),
      this.section('Your party',
        this.h('p', { class: 'sb-live', id: 'sbParty' }),
        this.row(
          this.btn('Heal all', () => this.healParty()),
          this.btn('Revive all', () => this.reviveParty()),
          this.btn('Knock one down', () => this.knockOneDown()),
          this.btn('Level up all', () => this.levelParty()),
          this.btn('Dismiss all', () => this.dismissParty(), { cls: 'danger' }))),
    );
  }

  renderEnemies() {
    const el = this.pane('enemies');
    const types = this.enemyTypes();
    if (!this.spawnerType) this.spawnerType = types[0];
    const threats = [];
    for (let i = 0; i <= SANDBOX.THREAT_MAX; i++) threats.push({ value: String(i), label: i ? `Threat ${i}` : 'Threat 0 (first rooms)' });
    el.append(
      this.section('Spawn',
        this.row(
          this.h('span', { class: 'sb-label' }, 'How many'),
          ...SANDBOX.COUNTS.map(n => this.btn(`× ${n}`, () => { this.count = n; this.renderPressed(); }, { press: `count:${n}` }))),
        this.row(
          this.btn('Elite', () => { this.elite = !this.elite; this.renderPressed(); }, { press: 'elite' }),
          this.btn('Hard', () => { this.hardSpawn = !this.hardSpawn; this.renderPressed(); }, { press: 'hardSpawn' }),
          this.btn('Place by clicking', () => { this.clickToPlace = !this.clickToPlace; if (!this.clickToPlace && this.tool && this.tool.kind === 'enemy') this.arm(null); this.renderPressed(); }, { press: 'clickToPlace' })),
        this.select('Strength', threats, String(this.threat), (v) => { this.threat = Number(v); }),
        this.note(this.isTouch
          ? 'A tap spawns in front of you. With "Place by clicking" on, pick one, aim, then tap "Place here".'
          : 'A click spawns in front of you. With "Place by clicking" on, pick one, then click the floor.'),
        this.grid(types.map((type) => {
          const d = ENEMY_TYPES[type];
          return this.btn(this.chip(d.color, '', d.name), () => {
            if (this.clickToPlace) this.arm({ kind: 'enemy', id: type, label: d.name });
            else this.spawnEnemies(type);
          }, { cls: 'sb-item', aria: `Spawn ${d.name}`, press: `enemy:${type}` });
        }))),
      this.section('Spawners',
        this.select('Emits', types.map(t => ({ value: t, label: ENEMY_TYPES[t].name })), this.spawnerType, (v) => { this.spawnerType = v; }),
        this.select('Every', SANDBOX.SPAWNER_RATES.map(s => ({ value: String(s), label: `${s} second${s === 1 ? '' : 's'}` })), String(this.spawnerRate), (v) => { this.spawnerRate = Number(v); }),
        this.row(this.btn('Place a spawner', () => this.arm({ kind: 'spawner', id: 'spawner', label: 'Spawner' }), { press: 'tool:spawner' })),
        this.note(`At most ${SANDBOX.SPAWNER_CAP} alive from one spawner. Elite and Hard above apply to what it emits.`),
        this.h('div', { id: 'sbSpawners', class: 'sb-list' })),
      this.section('Every enemy',
        this.h('p', { class: 'sb-live', id: 'sbEnemyCount' }),
        this.row(
          this.btn('Freeze all', () => { this.setFrozen(!this.frozen); this.renderPressed(); }, { press: 'frozen' }),
          this.btn('Kill all', () => this.killAll()),
          this.btn('Clear (no loot)', () => this.clearAll(), { cls: 'danger' }))),
    );
    this.renderSpawners();
  }

  renderSpawners() {
    const box = document.getElementById('sbSpawners');
    if (!box) return;
    box.replaceChildren();
    if (!this.spawners.length) { box.append(this.note('No spawners yet.')); return; }
    this.spawners.forEach((s, i) => {
      const d = ENEMY_TYPES[s.type];
      box.append(this.h('div', { class: 'sb-li' },
        ...this.chip(d.color, String(i + 1), d.name, `every ${s.rate}s · ${s.running ? 'running' : 'stopped'}`),
        this.btn(s.running ? 'Stop' : 'Start', () => { s.running = !s.running; s.t = 0; this.renderSpawners(); },
          { aria: `${s.running ? 'Stop' : 'Start'} spawner ${i + 1}` }),
        this.btn('Remove', () => this.removeSpawner(s), { cls: 'danger', aria: `Remove spawner ${i + 1}` })));
    });
    if (this.spawners.length > 1) {
      box.append(this.row(this.btn('Remove all spawners', () => { this.spawners.length = 0; this.renderSpawners(); }, { cls: 'danger' })));
    }
  }

  renderBosses() {
    const el = this.pane('bosses');
    el.append(
      this.section('Options',
        this.row(this.btn('Skip the opening', () => { this.skipOpening = !this.skipOpening; this.renderPressed(); }, { press: 'skipOpening' })),
        this.note('One boss at a time: a new boss replaces the last. Minibosses stack.')),
      this.section('Bosses',
        this.grid(this.bossTypes().map((type) => {
          const d = ENEMY_TYPES[type], info = this.bossInfo(type);
          return this.btn(this.chip(d.barColor || d.color, '', d.name, info.stage || null),
            () => this.summonBoss(type), { cls: 'sb-item', aria: `Summon ${d.name}` });
        }))),
      this.section('Minibosses',
        this.grid(this.minibossTypes().map((type) => {
          const d = ENEMY_TYPES[type];
          return this.btn(this.chip(d.barColor || d.color, '', d.name), () => this.summonMiniboss(type),
            { cls: 'sb-item', aria: `Summon ${d.name}` });
        }))),
      this.section('The big ones here',
        this.h('p', { class: 'sb-live', id: 'sbBigCount' }),
        this.row(
          this.h('span', { class: 'sb-label' }, 'Health'),
          ...SANDBOX.HP_STEPS.map(pct => this.btn(`${pct}%`, () => this.setBigHp(pct), { aria: `Set boss and miniboss health to ${pct}%` }))),
        this.row(this.btn('Kill them', () => this.killBig(), { cls: 'danger' }))),
    );
  }

  renderObstacles() {
    const el = this.pane('obstacles');
    el.append(
      this.section('Place',
        this.note(this.isTouch
          ? 'Pick one, then tap "Place here": it lands where you aim.'
          : 'Pick one, then click the floor (hold and drag to paint tiles). Right-click or Esc puts it down.'),
        this.grid(SANDBOX_TOOLS.map(t => this.btn(
          [this.h('i', { class: 'sb-dot sb-ic', 'aria-hidden': 'true' }, t.icon), this.h('span', { class: 'sb-name' }, t.label)],
          () => this.arm({ kind: 'tool', id: t.id, label: t.label }),
          { cls: 'sb-item', press: `tool:${t.id}` })))),
      this.section('Burning floor and poison hurt',
        this.row(
          this.btn('Enemies', () => { this.hazardTarget = SANDBOX.HAZARD_TARGET.ENEMIES; this.renderPressed(); }, { press: `hazard:${SANDBOX.HAZARD_TARGET.ENEMIES}` }),
          this.btn('You', () => { this.hazardTarget = SANDBOX.HAZARD_TARGET.YOU; this.renderPressed(); }, { press: `hazard:${SANDBOX.HAZARD_TARGET.YOU}` })),
        this.note('Applies to the ones you place next.')),
      this.section('Placed',
        this.h('p', { class: 'sb-live', id: 'sbPlacedCount' }),
        this.row(this.btn('Clear everything placed', () => this.clearPlaced(), { cls: 'danger' }))),
    );
  }

  renderEnvironment() {
    const el = this.pane('environment');
    const p = this.game.player;
    const prettify = (k) => {
      const m = MAPS.find(x => x.music === k);
      return m ? m.name : k.replace(/([A-Z])/g, ' $1').replace(/^./, c => c.toUpperCase());
    };
    const perks = this.perksForClass();
    if (!perks.some(k => k.id === this.perk)) this.perk = (perks.find(k => !k.shrine) || perks[0]).id;
    if (!this.accessory) this.accessory = ACCESSORIES[0].id;
    el.append(
      this.section('Stage look',
        this.row(...MAPS.map(m => this.btn(m.name, () => this.setStage(m.number), { press: `stage:${m.number}` })))),
      this.section('Light and sound',
        this.select('Darkness', SANDBOX.DARKNESS.map(o => ({ value: o.id, label: o.label })),
          (SANDBOX.DARKNESS.find(o => o.v === this.darkness) || SANDBOX.DARKNESS[0]).id,
          (v) => { this.darkness = SANDBOX.DARKNESS.find(o => o.id === v).v; }),
        this.select('Music', [
          { value: SANDBOX.MUSIC_STAGE, label: 'As the game picks' },
          ...Object.keys(MUSIC_TRACKS).map(k => ({ value: k, label: prettify(k) })),
          { value: SANDBOX.MUSIC_NONE, label: 'Silence' },
        ], this.music, (v) => { this.music = v; }),
        this.note('M still turns music on and off.')),
      this.section('You',
        this.row(
          this.btn('God mode', () => { this.god = !this.god; this.renderPressed(); }, { press: 'god' }),
          this.btn('Endless stamina', () => { this.infStamina = !this.infStamina; this.renderPressed(); }, { press: 'infStamina' }),
          this.btn('Endless mana', () => { this.infMana = !this.infMana; this.renderPressed(); }, { press: 'infMana' })),
        this.row(
          this.btn('Heal me', () => this.healMe()),
          this.btn('Level up', () => this.levelMe()),
          ...SANDBOX.COINS.map(n => this.btn(`+${n.toLocaleString('en')} coins`, () => this.giveCoins(n))))),
      this.section('Class and weapon',
        this.grid(CLASS_IDS.map((id) => {
          const c = CLASSES[id];
          return this.btn(this.chip(c.color, c.icon, c.className, Seq.get(c.tiers, Seq.FIRST).weapon),
            () => this.switchClass(id), { cls: 'sb-item', press: `class:${id}`, aria: `Play as ${c.className}` });
        })),
        this.row(
          this.h('span', { class: 'sb-label' }, 'Tier'),
          ...Seq.map(p.cls.tiers, (t, n) => this.btn(t.weapon, () => this.setWeaponTier(n), { press: `tier:${n}` })))),
      this.section('Time',
        this.row(...SANDBOX.TIME_SCALES.map(s => this.btn(`× ${s}`, () => { this.baseScale = s; this.renderPressed(); }, { press: `scale:${s}` }))),
        this.note('Slow motion (Fun & Stuff) wins while it is on.')),
      this.section('Accessories',
        this.select('Item', ITEM_SLOTS.map(s => ({
          group: s.name,
          options: ACCESSORIES.filter(a => a.slot === s.id).map(a => ({ value: a.id, label: `${a.name}${a.cursed ? ' (cursed)' : ''}` })),
        })).filter(g => g.options.length), this.accessory, (v) => { this.accessory = v; }),
        this.row(
          this.btn('Give', () => this.giveAccessory(this.accessory, false)),
          this.btn('Give and wear', () => this.giveAccessory(this.accessory, true)))),
      this.section(`Boons (${p.cls.className})`,
        this.select('Boon', [
          { group: 'Boons', options: perks.filter(k => !k.shrine).map(k => ({ value: k.id, label: k.name })) },
          { group: 'Forgotten Shrine boons', options: perks.filter(k => k.shrine).map(k => ({ value: k.id, label: k.name })) },
        ].filter(g => g.options.length), this.perk, (v) => { this.perk = v; }),
        this.row(this.btn('Grant', () => this.grantPerk(this.perk))),
        this.note('Only the boons this class can take are listed.')),
    );
    this.renderPressed();
  }

  renderFun() {
    const el = this.pane('fun');
    const toggles = [
      ['giant', 'Giant you'], ['tiny', 'Tiny you'], ['bighead', 'Big head'],
      ['rain', "Rain of Tridon's Curses"], ['chaos', 'Chaos: everyone dizzy'], ['knock', 'Knockback × 3'],
      ['disco', 'Disco lights'], ['confetti', 'Confetti on kills'], ['slowmo', 'Slow motion'],
    ];
    el.append(this.section('Toggles',
      this.grid(toggles.map(([k, label]) => this.btn(label, () => this.setFun(k, !this.fun[k]), { cls: 'sb-item', press: `fun:${k}` })))),
    this.note('Chaos: the dizzy attack each other. Bosses and minibosses keep their heads.'));
    this.renderPressed();
  }

  /* Every toggle reads its state from here, so the panel never drifts. */
  pressedState(key) {
    const [k, v] = key.split(':');
    const p = this.game.player;
    switch (k) {
      case 'count': return this.count === Number(v);
      case 'elite': return this.elite;
      case 'hardSpawn': return this.hardSpawn;
      case 'clickToPlace': return this.clickToPlace;
      case 'frozen': return this.frozen;
      case 'skipOpening': return this.skipOpening;
      case 'enemy': return !!(this.tool && this.tool.kind === 'enemy' && this.tool.id === v);
      case 'tool': return !!(this.tool && this.tool.id === v);
      case 'hazard': return this.hazardTarget === v;
      case 'stage': return this.game.mapNumber === Number(v);
      case 'god': return this.god;
      case 'infStamina': return this.infStamina;
      case 'infMana': return this.infMana;
      case 'class': return !!p && p.classId === v;
      case 'tier': return !!p && p.weaponTier === Number(v);
      case 'scale': return this.baseScale === Number(v);
      case 'fun': return !!this.fun[v];
      default: return false;
    }
  }

  renderPressed() {
    for (const b of this.root.querySelectorAll('[data-press]')) {
      b.setAttribute('aria-pressed', String(this.pressedState(b.dataset.press)));
    }
  }

  renderTool() {
    const on = !!this.tool;
    this.toolBar.classList.toggle('hidden', !on);
    document.getElementById('sbToolPlace').classList.toggle('hidden', !this.isTouch);
    if (on) {
      document.getElementById('sbToolName').textContent = this.tool.label;
      document.getElementById('sbToolHint').textContent = this.isTouch
        ? 'aim, then Place here' : 'click the floor · right-click or Esc to stop';
    }
  }

  // The counts that change while you watch, refreshed a few times a second.
  renderLive() {
    const set = (id, text) => { const el = document.getElementById(id); if (el && el.textContent !== text) el.textContent = text; };
    const party = this.party();
    const down = party.filter(c => c.downed).length;
    set('sbParty', party.length
      ? `${party.length} with you${down ? `, ${down} down` : ''}: ${party.map(c => `${c.def.name} (Lv ${c.level})`).join(', ')}`
      : 'Nobody with you yet.');
    const hostile = this.hostiles();
    set('sbEnemyCount', `${hostile.length} enem${hostile.length === 1 ? 'y' : 'ies'} here${this.frozen ? ' — frozen' : ''}.`);
    const big = this.bigOnes();
    set('sbBigCount', big.length
      ? big.map(e => `${e.titleName || e.def.name}: ${Math.ceil(e.hp).toLocaleString('en')} / ${e.maxHp.toLocaleString('en')}`).join(' · ')
      : 'No boss or miniboss here.');
    const n = this.placed.tiles.size + this.placed.torches.length + this.placed.props.length + this.placed.zones.length;
    set('sbPlacedCount', `${n} placed${this.spawners.length ? ` · ${this.spawners.length} spawner${this.spawners.length === 1 ? '' : 's'}` : ''}.`);
    if (this._touch !== this.isTouch) {
      // Touch came on or went off: the hints that say "click" or "tap" follow.
      this._touch = this.isTouch;
      this.renderEnemies();
      this.renderObstacles();
      this.renderPressed();
      this.renderTool();
    }
  }
}
