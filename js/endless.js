/* Update 5.0: Endless mode.

   Its own mode, picked on the title screen with any of the six weapons. No
   dungeon: you fight wave after wave in the 100×100-tile boss arena, and
   the arena wears each stage's look for ten waves at a time — Tripolisis,
   Sarapolis, Day-ZEE, then round again.

     every wave     a budget of enemies drawn from every stage's spawn tables,
                    the pool widening and the threat rising as the waves go up
     every 5th      a miniboss (any of them), with its opening the first time
     every 10th     a boss, at endless health
     after each     an upgrade pick (three boons; shrine boons mix in later),
                    then the companion shop — coins from kills buy allies,
                    500 for the first and 250 more for each one already with
                    you, five at most
     the break      the arena's fountain fills again: one drink per break

   No mid-run save. The best wave per class is kept in the meta record
   (Save.META_KEY: `endlessBest`, see js/save.js).

   This file holds the rules (what a wave is, what a companion costs, how a
   best is recorded) and the arena itself; Game (js/game.js) runs them. */
'use strict';

// Update 5.0: Sandbox mode (js/sandbox.js) is the third.
const GAME_MODE = { STORY: 'story', ENDLESS: 'endless', SANDBOX: 'sandbox' };

const ENDLESS = {
  // The stage look rotates every STAGE_WAVES waves, in this order (map numbers).
  STAGE_WAVES: 10,
  STAGE_ORDER: [1, 2, 3],
  MINIBOSS_EVERY: 5,
  BOSS_EVERY: 10,
  FIRST_WAVE: 1,

  // Wave size: BASE + PER_WAVE × wave, never more than MAX (enemies, not
  // counting a wave's boss or miniboss). Boss and miniboss waves bring a
  // share of that as escorts.
  COUNT_BASE: 6,
  COUNT_PER_WAVE: 1.5,
  COUNT_MAX: 36,
  MINIBOSS_ESCORTS: 0.5,
  BOSS_ESCORTS: 0.25,
  // They arrive in groups rather than all at once.
  SPAWN_BATCH: 6,
  SPAWN_GAP: 2.5,          // seconds between groups
  SPAWN_NEAR: 480,         // px: never closer to you than this...
  SPAWN_FAR: 1200,         // ...nor further (far enemies idle; see Game.update)

  // Threat (Enemy tier: health, damage, xp and gold) rises one step every
  // THREAT_EVERY waves; the spawn tables widen one tier every TABLE_EVERY.
  THREAT_EVERY: 3,
  TABLE_EVERY: 4,
  ELITE_BASE: 0.04,
  ELITE_PER_WAVE: 0.012,
  ELITE_MAX: 0.5,

  // Endless health for the big ones: the nth boss (wave 10n) and the nth
  // miniboss (wave 10n - 5).
  BOSS_HP: 60000,
  BOSS_HP_STEP: 0.5,
  MINIBOSS_HP: 20000,
  MINIBOSS_HP_STEP: 0.35,

  // Between waves.
  CLEAR_PAUSE: 2,          // seconds after the last kill before the upgrade pick
  BREATHER: 6,             // seconds from leaving the shop to the next wave
  FIRST_BREATHER: 4,       // before wave 1
  PERK_CHOICES: 3,
  BOONS_FROM_WAVE: 5,      // from here on the pick mixes in a shrine boon

  // The companion shop.
  COMPANION_PRICE: 500,
  COMPANION_PRICE_STEP: 250,
  PARTY_CAP: 5,
  NOT_FOR_SALE: ['grumpyjoe', 'johnspace'],

  // The arena: map width in tiles (the arena is 100 wide inside it), its seed
  // salt, and where the fountain and the peddler stand (tiles from its centre).
  ARENA_W: 104,
  SEED_SALT: 0x3c6ef372,
  FOUNTAIN_AT: { x: 0, y: -3 },
  MERCHANT_AT: { x: 4, y: 2 },
};

// Why a companion cannot be bought (Endless.refusal).
const RECRUIT_REFUSAL = { FULL: 'full', SHORT: 'short', OWNED: 'owned' };

const Endless = {
  /* ---------------- waves ---------------- */

  // Which stage (map number) wave n is fought in.
  stageFor(wave) {
    const leg = Math.floor((Math.max(ENDLESS.FIRST_WAVE, wave) - ENDLESS.FIRST_WAVE) / ENDLESS.STAGE_WAVES);
    return ENDLESS.STAGE_ORDER[leg % ENDLESS.STAGE_ORDER.length];
  },

  isBossWave(wave) { return wave % ENDLESS.BOSS_EVERY === 0; },
  isMinibossWave(wave) { return wave % ENDLESS.MINIBOSS_EVERY === 0 && !this.isBossWave(wave); },

  threatFor(wave) { return Math.floor((wave - ENDLESS.FIRST_WAVE) / ENDLESS.THREAT_EVERY); },

  eliteChance(wave) {
    return Math.min(ENDLESS.ELITE_MAX, ENDLESS.ELITE_BASE + wave * ENDLESS.ELITE_PER_WAVE);
  },

  regularCount(wave) {
    const n = Math.min(ENDLESS.COUNT_MAX, ENDLESS.COUNT_BASE + Math.floor(wave * ENDLESS.COUNT_PER_WAVE));
    if (this.isBossWave(wave)) return Math.ceil(n * ENDLESS.BOSS_ESCORTS);
    if (this.isMinibossWave(wave)) return Math.ceil(n * ENDLESS.MINIBOSS_ESCORTS);
    return n;
  },

  // Every stage's spawn tables, up to the tier this wave has reached.
  enemyPool(wave) {
    const tier = Math.floor((wave - ENDLESS.FIRST_WAVE) / ENDLESS.TABLE_EVERY);
    const pool = new Set();
    for (const m of MAPS) {
      const top = Math.min(tier, m.tables.length - 1);
      for (let i = 0; i <= top; i++) for (const type of m.tables[i]) pool.add(type);
    }
    return [...pool].filter(type => ENEMY_TYPES[type] && !ENEMY_TYPES[type].big);
  },

  // Every miniboss in the game, the corrupted-shrine and yard ones included.
  minibossTypes() {
    return Object.keys(ENEMY_TYPES).filter(type => ENEMY_TYPES[type].miniboss);
  },

  // The bosses of a stage, gate and purple paths alike, one of each.
  bossesFor(stage) {
    const m = Maps.byNumber(stage);
    const all = [...(m.bosses || []), m.finalBoss, m.purpleBoss, m.purpleFinal].filter(Boolean);
    const seen = new Set();
    return all.filter(b => ENEMY_TYPES[b.type] && !seen.has(b.type) && seen.add(b.type));
  },

  bossHp(wave) {
    const nth = Math.max(1, Math.round(wave / ENDLESS.BOSS_EVERY));
    return Math.round(ENDLESS.BOSS_HP * (1 + ENDLESS.BOSS_HP_STEP * (nth - 1)));
  },

  minibossHp(wave) {
    const nth = Math.max(1, Math.ceil(wave / ENDLESS.BOSS_EVERY));
    return Math.round(ENDLESS.MINIBOSS_HP * (1 + ENDLESS.MINIBOSS_HP_STEP * (nth - 1)));
  },

  /* What wave n holds. Random each time it is asked; Game asks once. */
  planWave(wave) {
    const stage = this.stageFor(wave);
    const pool = this.enemyPool(wave);
    const elite = this.eliteChance(wave);
    const regulars = [];
    for (let i = 0; i < this.regularCount(wave); i++) {
      regulars.push({ type: U.pick(pool), elite: U.chance(elite) });
    }
    let boss = null, miniboss = null;
    if (this.isBossWave(wave)) {
      const b = U.pick(this.bossesFor(stage));
      boss = { type: b.type, name: b.name, hp: this.bossHp(wave) };
    } else if (this.isMinibossWave(wave)) {
      miniboss = { type: U.pick(this.minibossTypes()), hp: this.minibossHp(wave) };
    }
    return { wave, stage, threat: this.threatFor(wave), regulars, boss, miniboss };
  },

  // The upgrade pick after a wave: plain boons first, shrine boons later.
  perkSource(wave) { return wave >= ENDLESS.BOONS_FROM_WAVE ? 'shrine' : 'level'; },

  /* ---------------- the companion shop ---------------- */

  forSale() {
    return Object.keys(COMPANIONS).filter(kind => !ENDLESS.NOT_FOR_SALE.includes(kind));
  },

  // 500, then 250 more for each companion already with you.
  price(owned) { return ENDLESS.COMPANION_PRICE + ENDLESS.COMPANION_PRICE_STEP * owned; },

  // Null when it can be bought; otherwise one of RECRUIT_REFUSAL.
  refusal({ owned, gold, alreadyWithYou }) {
    if (alreadyWithYou) return RECRUIT_REFUSAL.OWNED;
    if (owned >= ENDLESS.PARTY_CAP) return RECRUIT_REFUSAL.FULL;
    if (gold < this.price(owned)) return RECRUIT_REFUSAL.SHORT;
    return null;
  },

  // How a companion fights, for the shop card.
  role(def) {
    if (def.skill && def.skill.support) return 'Support';
    if (def.ranged) return 'Ranged';
    return 'Melee';
  },

  /* ---------------- the record ---------------- */

  bestWave(meta, classId) {
    const best = meta && meta.endlessBest && meta.endlessBest[classId];
    return Number.isFinite(best) ? best : 0;
  },

  // Writes the wave into the meta record if it beats the class's best.
  recordWave(meta, classId, wave) {
    const before = this.bestWave(meta, classId);
    if (!meta.endlessBest || typeof meta.endlessBest !== 'object') meta.endlessBest = {};
    if (wave > before) meta.endlessBest[classId] = wave;
    return { best: Math.max(before, wave), isNew: wave > before };
  },
};

/* The endless map: the boss arena and nothing else. Built by the same code
   that carves the arena under every stage (Dungeon.buildArena), so it looks
   and plays the same — with the stage's palette, a fountain and a peddler.
   The same seed gives the same floor whichever stage it wears, so the look
   can change under you between waves without moving anything. */
class EndlessArena extends Dungeon {
  constructor(seed, stageDef) {
    super(seed, {
      ...stageDef, w: ENDLESS.ARENA_W, h: 0,
      purpleCompanion: null, warMachines: null, lateYards: null,
    });
  }

  generate() {
    this.maxDepth = 1;
    this.boss = null;
    this.redShrineCount = 0;
    this.purpleShrineCount = 0;
    this.yards = [];
    this.sealSet = new Set();
    this.sealed = false;
    this.buildArena();

    const a = this.arena;
    this.start = a;
    this.startX = a.wx;
    this.startY = a.wy;
    this.explored.fill(1);    // nothing to find: the whole arena is on the map
    const at = (off) => ({ x: (a.cx + off.x + 0.5) * TILE, y: (a.cy + off.y + 0.5) * TILE });
    this.props.push({ type: 'fountain', ...at(ENDLESS.FOUNTAIN_AT), room: a, used: false });
    this.props.push({
      type: 'merchant', ...at(ENDLESS.MERCHANT_AT), room: a, used: false,
      stock: Shop.rollStock(this.seed, this.map.number),
    });
  }

  get fountain() { return this.props.find(p => p.type === 'fountain'); }
}
