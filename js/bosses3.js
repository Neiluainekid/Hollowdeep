/* Update 5.0 — five more corrupted-shrine minibosses for the deep stages.

   Tripolisis and Sarapolis's corrupted shrines now draw from eight
   minibosses instead of three (Shrines.rollCorruptMiniboss). The new five
   follow every miniboss rule (js/bosses.js, `MB`): 50,000 HP, too heavy to
   knock back, root, fling, freeze or execute, and only their gold HEAVY can
   be parried — which opens the rhythm break. Each strings light moves into
   a telegraphed HEAVY and has one signature of its own:

     Glass Matriarch     Prism Ward — on each new phase a ward of glass soaks
                         most of every blow and throws shards; parrying her
                         HEAVY shatters it
     Cistern Leviathan   Submerge — it dives under the floor (nothing reaches
                         it there) and breaches beneath you as a HEAVY
     Forgemaster         The forge overflows — molten eruptions are marked
                         around you, faster each phase, and leave the floor
                         burning
     Mycelid Queen       Mycelial link — while any sporeling she raised lives
                         she takes far less damage; a tether shows each one
     Ashen Headsman      At half health the hood burns away: a second kit,
                         faster, that steps through the dark to your side

   The hooks they use are generic Enemy ones: `def.tick` (every frame),
   `def.onPhase`, `def.onParried`, `def.damageTaken`, `def.shift` (a second
   kit) and a move's `blink` (step to the target before winding up). */
'use strict';

/* ================================================================= */
/* Tuning                                                             */
/* ================================================================= */

const MB3 = {
  wardTime: 8,            // Glass Matriarch: seconds a ward lasts
  wardTaken: 0.15,        // ...and the share of each blow that gets through
  wardShardsEvery: 2.2,   // ...and how often it throws a ring of shards
  wardShards: 8,
  linkTaken: 0.4,         // Mycelid Queen: share that gets through while linked
  linkCheck: 0.25,        // ...seconds between counts of her sporelings
  softMsgEvery: 0.7,      // WARDED / LINKED text, at most this often
  // Forgemaster: seconds between overflows, and eruptions per overflow, by phase.
  forgeEvery: [7, 5, 3.5],
  forgeCount: [2, 3, 4],
  forgeRadius: 70,
  forgeDelay: 1.2,
  forgeDamage: 30,
  forgeReach: 700,        // ...only while you are this close
  shiftAt: 0.5,           // Ashen Headsman: the hood burns away at half health
  shiftSpeed: 1.3,
  shiftTempo: 1.12,
};

/* ================================================================= */
/* The minibosses                                                     */
/* ================================================================= */

// Shared by the Mycelid Queen's tick and her tether.
function sporelings(queen, game) {
  let n = 0;
  for (const e of game.enemies) if (!e.dead && e.summoner === queen) n++;
  return n;
}

// "WARDED" / "LINKED" over a blow that was soaked, without spamming it.
function softened(e, game, label, color) {
  if ((e._softMsgAt || -99) > game.time - MB3.softMsgEvery) return;
  e._softMsgAt = game.time;
  game.fx.text(e.x, e.y - e.radius - 24, label, color, 13);
}

Object.assign(ENEMY_TYPES, {
  /* Sarapolis's Glass Waste grew a queen. */
  glassmatriarch: {
    ...MB, name: 'Glass Matriarch', title: 'Queen of the Glass Waste', speed: 84, radius: 28,
    color: '#9fdcff', dark: '#24364a', moveStyle: 'chase', gap: [2.0, 1.6, 1.2],
    moves: {
      shardFan: { id: 'gm_shards', kind: 'blue', shape: 'shot', range: 620, wind: 0.48, active: 0.06, recover: 0.35,
        damage: 20, cd: 0, count: 5, spread: 0.2, shot: { speed: 440, radius: 6, color: '#bfe8ff', style: 'beam' }, sfx: 'laser' },
      refract: { id: 'gm_refract', kind: 'red', shape: 'beams', range: 760, wind: 0.1, active: 0.1, recover: 0.55,
        damage: 40, cd: 0, beams: { pattern: 'fan', count: 4, gap: 0.38, len: 680, width: 22, wind: 0.85, active: 0.3, color: '#9fdcff' } },
      prismX: { id: 'gm_prismx', kind: 'red', shape: 'beams', range: 900, wind: 0.1, active: 0.1, recover: 0.5,
        damage: 40, cd: 0, beams: { pattern: 'x', len: 820, width: 26, wind: 0.9, active: 0.25, color: '#d8f2ff' } },
      glassRain: { id: 'gm_rain', kind: 'red', shape: 'barrage', range: 800, wind: 0.6, active: 0.1, recover: 0.45,
        damage: 42, cd: 0, barrage: { pattern: 'scatter', count: 7, spread: 200, radius: 60, delay: [1.0, 0.1], style: 'pillar', color: '#bfe8ff' },
        sfx: 'laserCharge' },
      shatter: { id: 'gm_shatter', kind: 'heavy', shape: 'melee', range: 140, reach: 128, arc: Math.PI * 2,
        wind: 1.0, active: 0.18, recover: 0.75, damage: 58, cd: 0, lunge: 0, slam: true },
    },
    combos: [['shardFan', 'shardFan', 'shatter'], ['refract', 'shardFan', 'shatter'], ['glassRain', 'prismX', 'shatter']],
    phase2: [['prismX', 'refract', 'shatter']],
    phase3: [['glassRain', 'refract', 'prismX', 'shatter']],
    opener: ['shardFan'],

    // Prism Ward: raised on each new phase.
    onPhase(e, phase, game) {
      e.wardT = MB3.wardTime;
      e.wardShardT = 0.8;
      game.fx.text(e.x, e.y - e.radius - 52, 'PRISM WARD', '#d8f2ff', 20);
      game.fx.ring(e.x, e.y, e.radius * 2, '#bfe8ff', 40);
      game.audio.ward();
    },
    tick(e, dt, game) {
      if (!(e.wardT > 0)) return;
      e.wardT -= dt;
      if (e.wardT <= 0) {
        e.wardT = 0;
        game.fx.text(e.x, e.y - e.radius - 30, 'WARD FADES', '#9fdcff', 14);
        return;
      }
      // The ward throws a ring of shards now and then.
      if (!e.canAct()) return;
      e.wardShardT -= dt * e.tempo;
      if (e.wardShardT <= 0) {
        e.wardShardT = MB3.wardShardsEvery;
        const o = U.rand(0, Math.PI * 2);
        for (let i = 0; i < MB3.wardShards; i++) {
          e.shoot(game, o + (i / MB3.wardShards) * Math.PI * 2,
            { damage: 16, speed: 250, radius: 6, color: '#d8f2ff', style: 'beam' }, 1, 'blue');
        }
        game.audio.laser();
      }
    },
    damageTaken(e, game) {
      if (!(e.wardT > 0)) return 1;
      softened(e, game, 'WARDED', '#bfe8ff');
      return MB3.wardTaken;
    },
    // Parrying her HEAVY shatters the ward.
    onParried(e, game) {
      if (!(e.wardT > 0)) return;
      e.wardT = 0;
      game.fx.text(e.x, e.y - e.radius - 52, 'WARD SHATTERED', '#ffffff', 20);
      game.fx.spark(e.x, e.y, { count: 60, color: ['#bfe8ff', '#ffffff', '#9fdcff'], speedMax: 420, lifeMax: 0.8, sizeMax: 6 });
      game.audio.freeze();
    },
  },

  /* The Weeping Cisterns of Tripolisis go deeper than the maps say. */
  leviathan: {
    ...MB, name: 'Cistern Leviathan', title: 'What the Cisterns Weep For', speed: 90, radius: 32,
    color: '#4f8fa8', dark: '#173040', moveStyle: 'chase', gap: [2.0, 1.6, 1.2],
    moves: {
      bite: { id: 'lv_bite', kind: 'blue', shape: 'melee', range: 120, reach: 96, arc: 1.5, wind: 0.42, active: 0.13, recover: 0.35,
        damage: 28, cd: 0, lunge: 380 },
      spit: { id: 'lv_spit', kind: 'blue', shape: 'shot', range: 560, wind: 0.5, active: 0.06, recover: 0.4,
        damage: 20, cd: 0, count: 4, spread: 0.24, shot: { speed: 360, radius: 8, color: '#8fd4ff' } },
      tidalRing: { id: 'lv_tide', kind: 'red', shape: 'shockwave', range: 700, wind: 0.85, active: 0.12, recover: 0.6,
        damage: 40, cd: 0, waves: { count: 2, every: 0.5, speed: 380, width: 30, max: 900, color: '#7fd0e8' } },
      geysers: { id: 'lv_geysers', kind: 'red', shape: 'barrage', range: 760, wind: 0.6, active: 0.1, recover: 0.45,
        damage: 42, cd: 0, barrage: { pattern: 'circle', count: 8, spread: 120, radius: 50, delay: [1.0, 0], style: 'pillar', color: '#8fd4ff' } },
      tailSlam: { id: 'lv_tail', kind: 'heavy', shape: 'melee', range: 150, reach: 136, arc: Math.PI * 1.6,
        wind: 0.95, active: 0.18, recover: 0.75, damage: 56, cd: 0, lunge: 0 },
      // Submerge: under the floor (untouchable), then up beneath you.
      breach: { id: 'lv_breach', kind: 'heavy', shape: 'nova', range: 640, reach: 118, arc: Math.PI * 2,
        wind: 1.7, active: 0.12, recover: 0.8, damage: 60, cd: 0, color: '#8fd4ff',
        burrow: { speed: 300, settle: 0.5 } },
    },
    combos: [['bite', 'spit', 'tailSlam'], ['tidalRing', 'bite', 'breach'], ['spit', 'geysers', 'breach']],
    phase2: [['geysers', 'tidalRing', 'tailSlam']],
    phase3: [['breach', 'spit', 'breach'], ['tidalRing', 'geysers', 'bite', 'tailSlam']],
    opener: ['bite', 'spit'],
  },

  /* The Emberworks' last smith, still at the anvil. */
  forgemaster: {
    ...MB, name: 'Forgemaster', title: 'Keeper of the Last Anvil', speed: 60, radius: 30,
    color: '#d8743a', dark: '#3a1a0c', moveStyle: 'slow', gap: [1.9, 1.5, 1.15],
    moves: {
      hammer: { id: 'fm_hammer', kind: 'blue', shape: 'melee', range: 125, reach: 102, arc: 1.9, wind: 0.48, active: 0.15, recover: 0.4,
        damage: 30, cd: 0, lunge: 220, sfx: 'gavel' },
      embers: { id: 'fm_embers', kind: 'blue', shape: 'shot', range: 560, wind: 0.5, active: 0.06, recover: 0.4,
        damage: 18, cd: 0, count: 7, spread: 0.15, shot: { speed: 400, radius: 6, color: '#ffb347' } },
      anvilQuake: { id: 'fm_quake', kind: 'red', shape: 'shockwave', range: 800, wind: 0.95, active: 0.12, recover: 0.7,
        damage: 42, cd: 0, waves: { count: 3, every: 0.42, speed: 410, width: 28, max: 950, color: '#ff8a3c' } },
      slagRain: { id: 'fm_slag', kind: 'red', shape: 'barrage', range: 760, wind: 0.75, active: 0.1, recover: 0.5,
        damage: 44, cd: 0, barrage: { pattern: 'scatter', count: 5, spread: 190, radius: 74, delay: [1.0, 0.14], style: 'shell', color: '#ff8a3c', leaves: 'fire' },
        sfx: 'cannon' },
      forgeSlam: SLAM('fm_slam', 60, { sfx: 'gavel' }),
      quench: RUSH('fm_rush', 56, { chargeSpeed: 560, trail: { radius: 40, life: 4, damage: 3 } }),
    },
    combos: [['hammer', 'hammer', 'forgeSlam'], ['embers', 'anvilQuake', 'forgeSlam'], ['slagRain', 'hammer', 'quench']],
    phase2: [['anvilQuake', 'slagRain', 'forgeSlam']],
    phase3: [['slagRain', 'embers', 'anvilQuake', 'quench']],
    opener: ['hammer', 'embers'],

    // The forge overflows: molten eruptions marked around you.
    tick(e, dt, game) {
      if (!e.aggro || !e.canAct()) return;
      const p = game.player;
      if (p.dead || U.dist(e.x, e.y, p.x, p.y) > MB3.forgeReach) return;
      const i = U.clamp(e.phase, 1, 3) - 1;
      e.forgeT = (e.forgeT === undefined ? MB3.forgeEvery[0] * 0.6 : e.forgeT) - dt * e.tempo;
      if (e.forgeT > 0) return;
      e.forgeT = MB3.forgeEvery[i];
      const n = MB3.forgeCount[i];
      for (let k = 0; k < n; k++) {
        const a = U.rand(0, Math.PI * 2), r = k === 0 ? 0 : U.rand(70, 220);
        const x = p.x + Math.cos(a) * r, y = p.y + Math.sin(a) * r;
        if (game.dungeon.isSolidAt(x, y)) continue;
        game.impacts.push({
          x, y, t: 0, delay: MB3.forgeDelay + k * 0.15, radius: MB3.forgeRadius, color: '#ff6b2c',
          style: null, leaves: 'fire', effect: null, fromX: e.x, fromY: e.y,
          aoeDamage: MB3.forgeDamage * e.dmgScale, hostile: true, source: e,
        });
      }
      game.fx.text(e.x, e.y - e.radius - 40, 'THE FORGE OVERFLOWS', '#ffb347', 16);
      game.audio.flame();
    },
  },

  /* Something in the Fungal Deeps and the Rot Terraces answers to her. */
  sporequeen: {
    ...MB, name: 'Mycelid Queen', title: 'Mother of the Rot', speed: 58, radius: 32,
    color: '#c86fae', dark: '#3a1834', moveStyle: 'slow', gap: [2.0, 1.6, 1.25],
    moves: {
      lash: { id: 'mq_lash', kind: 'blue', shape: 'melee', range: 180, reach: 160, arc: 0.9, wind: 0.48, active: 0.14, recover: 0.35,
        damage: 28, cd: 0, lunge: 110, sfx: 'vine' },
      sporeVolley: { id: 'mq_volley', kind: 'blue', shape: 'shot', range: 600, wind: 0.5, active: 0.06, recover: 0.4,
        damage: 18, cd: 0, count: 6, spread: 0.22, shot: { speed: 320, radius: 7, color: '#e0a0d0', style: 'petal' } },
      sporeBurst: { id: 'mq_burst', kind: 'red', shape: 'nova', range: 190, reach: 172, arc: Math.PI * 2, wind: 0.9, active: 0.1,
        recover: 0.6, damage: 40, cd: 0, leaves: 'spores', color: '#c86fae' },
      sporeTide: { id: 'mq_tide', kind: 'red', shape: 'flood', range: 1600, wind: 0.2, active: 0.1, recover: 0.6,
        damage: 40, cd: 0, flood: { safe: 3, safeR: 92, wind: 1.9, active: 0.35, color: '#d68ac4', label: 'SPORE TIDE', labelColor: '#e0a0d0' } },
      sprout: { id: 'mq_sprout', kind: 'blue', shape: 'summon', range: 900, wind: 0.8, active: 0.1, recover: 0.5,
        damage: 0, cd: 0, summon: { types: ['shroom'], count: 3, max: 4 } },
      crush: SLAM('mq_crush', 58),
    },
    combos: [['sprout', 'lash', 'crush'], ['sporeVolley', 'sporeBurst', 'crush'], ['lash', 'sporeVolley', 'lash', 'crush']],
    phase2: [['sporeTide', 'sporeVolley', 'crush'], ['sprout', 'sporeBurst', 'crush']],
    phase3: [['sporeTide', 'sprout', 'lash', 'crush']],
    opener: ['lash', 'sporeVolley'],

    // The mycelial link: counted a few times a second, read on every blow.
    tick(e, dt, game) {
      e.linkT = (e.linkT || 0) - dt;
      if (e.linkT > 0) return;
      e.linkT = MB3.linkCheck;
      e.linked = sporelings(e, game);
    },
    damageTaken(e, game) {
      if (!(e.linked > 0)) return 1;
      softened(e, game, 'LINKED', '#e0a0d0');
      return MB3.linkTaken;
    },
  },

  /* Warden's Reach kept an executioner. Devastation kept him working. */
  headsman: {
    ...MB, name: 'Ashen Headsman', title: 'The Sentence Never Served', speed: 100, radius: 26,
    color: '#a8a0a0', dark: '#1e1a1c', moveStyle: 'chase', gap: [1.9, 1.5, 1.15],
    moves: {
      chop: { id: 'hm_chop', kind: 'blue', shape: 'melee', range: 115, reach: 94, arc: 1.7, wind: 0.4, active: 0.13, recover: 0.3,
        damage: 26, cd: 0, lunge: 360 },
      axeThrow: { id: 'hm_throw', kind: 'blue', shape: 'shot', range: 620, wind: 0.5, active: 0.06, recover: 0.38,
        damage: 22, cd: 0, count: 2, spread: 0.3, shot: { speed: 420, radius: 10, color: '#c8ccd4', style: 'hammer' } },
      guillotine: { id: 'hm_guillotine', kind: 'red', shape: 'barrage', range: 640, wind: 0.6, active: 0.1, recover: 0.45,
        damage: 42, cd: 0, barrage: { pattern: 'line', count: 8, step: 64, start: 60, radius: 46, delay: [0.75, 0.07], style: 'hammer', color: '#c8ccd4' },
        sfx: 'gavel' },
      sentence: { id: 'hm_sentence', kind: 'heavy', shape: 'melee', range: 130, reach: 118, arc: 1.6,
        wind: 0.95, active: 0.16, recover: 0.7, damage: 58, cd: 0, lunge: 320, sfx: 'gavel' },
      march: RUSH('hm_march', 54, { chargeSpeed: 680 }),
    },
    combos: [['chop', 'chop', 'sentence'], ['axeThrow', 'guillotine', 'sentence'], ['guillotine', 'chop', 'march']],
    opener: ['chop'],

    // At half health the hood burns away: the ash kit, faster, blinking.
    shift: {
      at: MB3.shiftAt,
      kit: {
        moveStyle: 'blink', gap: [1.6, 1.3, 1.0],
        moves: {
          ashBolts: { id: 'hm_bolts', kind: 'blue', shape: 'shot', range: 640, wind: 0.42, active: 0.06, recover: 0.32,
            damage: 20, cd: 0, count: 4, spread: 0.3, shot: { speed: 300, radius: 7, color: '#ff8a5c', homing: 1.2 } },
          ashSweep: { id: 'hm_sweep', kind: 'red', shape: 'beams', range: 680, wind: 0.1, active: 0.1, recover: 0.55,
            damage: 42, cd: 0, beams: { pattern: 'sweep', len: 600, width: 24, wind: 0.75, active: 1.2, arc: 2.4, color: '#ff6b3c' } },
          marked: { id: 'hm_marked', kind: 'red', shape: 'barrage', range: 800, wind: 0.6, active: 0.1, recover: 0.4,
            damage: 44, cd: 0, barrage: { pattern: 'circle', count: 9, spread: 115, radius: 48, delay: [0.95, 0], style: 'pillar', color: '#ff6b3c', leaves: 'fire' } },
          chop: { id: 'hm_chop2', kind: 'blue', shape: 'melee', range: 115, reach: 94, arc: 1.7, wind: 0.34, active: 0.12, recover: 0.26,
            damage: 26, cd: 0, lunge: 380 },
          // He steps out of the ash beside you, then the axe comes down.
          execution: { id: 'hm_execution', kind: 'heavy', shape: 'melee', range: 900, reach: 124, arc: 2.0,
            wind: 1.0, active: 0.16, recover: 0.7, damage: 60, cd: 0, lunge: 260, blink: 105, sfx: 'gavel' },
          ashMarch: RUSH('hm_ashmarch', 56, { chargeSpeed: 820, trail: { radius: 38, life: 4, damage: 3 } }),
        },
        combos: [['chop', 'chop', 'execution'], ['ashBolts', 'ashSweep', 'execution'], ['marked', 'ashBolts', 'ashMarch']],
        phase3: [['marked', 'ashSweep', 'chop', 'execution']],
        opener: ['chop', 'ashBolts'],
      },
    },
    tick(e, dt, game) {
      if (e.shifted || e.hp / e.maxHp > e.def.shift.at) return;
      e.shifted = true;
      // Whatever he had queued belonged to the other kit.
      e.combo = null; e.state = 'idle'; e.stateT = 0;
      e.speed *= MB3.shiftSpeed;
      e.tempo *= MB3.shiftTempo;
      game.fx.spark(e.x, e.y, { count: 80, color: ['#ff6b3c', '#a8a0a0', '#1e1a1c', '#ffd479'], speedMax: 380, lifeMax: 0.9, sizeMax: 6 });
      game.fx.ring(e.x, e.y, 90, '#ff6b3c', 50);
      game.fx.addShake(18);
      game.fx.addFlash('#ff6b3c', 0.35);
      game.fx.text(e.x, e.y - e.radius - 52, 'THE HOOD BURNS AWAY', '#ff8a5c', 20);
      game.audio.roar();
      game.bossSay(e, 'shift');
      game.zones.push(new Zone('goo', e.x, e.y, { radius: 90, life: 5, tickEvery: 0.5, damage: 3 * e.dmgScale, power: 1, hostile: true, tint: 'fire' }));
    },
  },
});

/* What they say: an intro when the shrine wakes them, a line on each new
   phase, now and then before a HEAVY, and one as they fall. (Kept as data:
   the intros are meant to grow into proper cinematics.) */
Object.assign(BOSS_LINES, {
  glassmatriarch: {
    intro: ['You walked across my waste. Every grain of it was once someone.', 'Look closer. You are already in my glass.'],
    phase2: ['Facet by facet, I mend.', 'See yourself in me. See how small.'],
    phase3: ['I will not crack for you!', 'Shatter, then — and take the light with me!'],
    heavy: ['Break!', 'Splinter!', 'Be still as glass!'],
    death: ['...so many pieces... all of them me...'],
  },
  leviathan: {
    intro: ['The water rises. It always rises.', 'Every drain in Tripolisis runs down to me.'],
    phase2: ['Deeper. DEEPER.', 'The cisterns overflow.'],
    phase3: ['Drown with me!', 'Nothing floats forever!'],
    heavy: ['Beneath you!', 'Swallowed!', 'Down you go!'],
    death: ['...the water... goes still...'],
  },
  forgemaster: {
    intro: ['Another blade come to be reforged.', 'The anvil has been cold too long. You will do.'],
    phase2: ['Hotter! The steel is not ready!', 'Feed the forge!'],
    phase3: ['EVERYTHING BURNS IN THE END!', 'Quench it in your blood!'],
    heavy: ['On the anvil!', 'Temper!', 'Strike while it is hot!'],
    death: ['...the fire... goes out... at last.'],
  },
  sporequeen: {
    intro: ['Little rot. Little root. Come home to the mother.', 'Breathe in. My children already have.'],
    phase2: ['My children! Rise!', 'The rot spreads where it likes.'],
    phase3: ['Everything returns to the soil!', 'Bloom. BLOOM. BLOOM!'],
    heavy: ['Into the mulch!', 'Kneel to the rot!', 'Fall and feed us!'],
    death: ['...the spores... will remember...'],
  },
  headsman: {
    intro: ['Kneel. The block is ready.', 'The sentence was passed before you were born.'],
    phase2: ['Hold still. It is kinder.', 'Your neck. Now.'],
    phase3: ['No pardon! No reprieve!', 'The axe does not tire!'],
    shift: ['The hood was a mercy. For YOU.', 'Ash does not bleed.'],
    heavy: ['Sentence carried out!', 'Off with it!', 'The block!'],
    death: ['...the last... head... was mine...'],
  },
});

/* ================================================================= */
/* Art                                                                */
/* ================================================================= */

Object.assign(Art.SOFT, { leviathan: 0.5, sporequeen: 0.7 });

Object.assign(Art.figs, {
  matriarch: Art.fig.def({ sh: -0.65, sx: 0.38, hx: 0.22, hip: 0.5, ground: 1.2, arm: 0.6, armW: 0.16, legW: 0.2, hand: 0.16, stride: 0.4 }),
  smith: Art.fig.def({ sh: -0.5, sx: 0.7, hx: 0.36, hip: 0.5, ground: 1.12, arm: 0.6, armW: 0.36, legW: 0.38, hand: 0.3, foot: 0.22, stride: 0.42, lean: 0.06, bob: 0.04 }),
  headsman: Art.fig.def({ sx: 0.55, hx: 0.28, arm: 0.55, armW: 0.28, legW: 0.32, hand: 0.2, foot: 0.2, stride: 0.48 }),
});

Object.assign(Art.enemy, {
  // Glass Matriarch: a tall faceted figure on the rig, one hand raised to
  // cast, a crown of shards; the Prism Ward turns about her when it is up.
  glassmatriarch(ctx, e, s) {
    const r = s.r, F = Art.fig, t = s.time;
    F.begin(ctx, e, s, Art.figs.matriarch, '#6a9ab8', '#d8f2ff', '#3a5068');
    F.body();
    const lift = s.pose.tell;
    F.hold(1, r * (0.7 + lift * 0.3), -r * (0.2 + lift * 0.7));
    F.hold(0, -r * 0.6, r * 0.15);
    F.draw(ctx, e, s, Art.torso.glassmatriarch);
    // A shard in the casting hand, brighter on the wind-up.
    const L = F.R.arm[1];
    ctx.save();
    ctx.globalAlpha = 0.6 + lift * 0.4;
    ctx.fillStyle = '#ffffff'; ctx.shadowBlur = 10 + lift * 14; ctx.shadowColor = '#9fdcff';
    ctx.beginPath(); ctx.moveTo(L.ex, L.ey - r * 0.4); ctx.lineTo(L.ex + r * 0.12, L.ey); ctx.lineTo(L.ex, L.ey + r * 0.15); ctx.lineTo(L.ex - r * 0.12, L.ey); ctx.closePath(); ctx.fill();
    ctx.restore();
    if (e.wardT > 0) {
      // The ward: six panes of glass turning about her, flickering out at the end.
      ctx.save();
      ctx.globalAlpha = (e.wardT < 1.5 ? 0.25 + 0.25 * Math.sin(t * 30) : 0.45);
      ctx.strokeStyle = '#d8f2ff'; ctx.fillStyle = 'rgba(191,232,255,.18)'; ctx.lineWidth = 2;
      ctx.shadowBlur = 14; ctx.shadowColor = '#9fdcff';
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = t * 0.8 + i * Math.PI / 3;
        ctx.lineTo(Math.cos(a) * r * 1.7, Math.sin(a) * r * 1.5 - r * 0.2);
      }
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
    }
  },

  // Cistern Leviathan: an eel-serpent, coils trailing; its jaw gapes on the
  // wind-up. Under the water it is only a ring of ripples and a fin.
  leviathan(ctx, e, s) {
    const r = s.r, t = s.time;
    if (e.burrowed) {
      ctx.save();
      ctx.strokeStyle = '#8fd4ff'; ctx.lineWidth = 2;
      for (let i = 0; i < 3; i++) {
        const k = ((t * 1.4 + i / 3) % 1);
        ctx.globalAlpha = 0.6 * (1 - k);
        ctx.beginPath(); ctx.ellipse(0, r * 0.4, r * (0.5 + k * 1.2), r * (0.25 + k * 0.6), 0, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.globalAlpha = 0.9;
      ctx.fillStyle = s.dark;
      ctx.beginPath(); ctx.moveTo(-r * 0.3, r * 0.4); ctx.lineTo(r * 0.05, -r * 0.35 - s.pose.tell * r * 0.3); ctx.lineTo(r * 0.35, r * 0.4); ctx.closePath(); ctx.fill();
      ctx.restore();
      return;
    }
    // Rearing up out of the floor just after a breach.
    const a = e.atk;
    if (a && a.def.burrow && a.t >= a.def.wind) ctx.translate(0, -r * 0.2);
    const body = e.flash > 0 ? '#ffffff' : s.body;
    for (let i = 4; i >= 1; i--) {
      const sx = -i * r * 0.5;
      const sy = Math.sin(t * 4 - i * 0.9 + (e.bob || 0)) * r * 0.22 + r * 0.15;
      Art.blob(ctx, sx, sy, r * (0.6 - i * 0.07), r * (0.52 - i * 0.06), body);
      ctx.fillStyle = s.dark;
      ctx.fillRect(sx - r * 0.05, sy - r * (0.55 - i * 0.06), r * 0.1, r * 0.2);   // dorsal ridge
    }
    // Head: a wide flat skull and a hinged jaw.
    const open = 0.1 + s.pose.tell * 0.45;
    Art.blob(ctx, r * 0.25, 0, r * 0.75, r * 0.55, body);
    ctx.fillStyle = s.dark;
    ctx.beginPath(); ctx.moveTo(r * 0.5, -r * 0.05); ctx.lineTo(r * 1.15, -r * (0.1 + open)); ctx.lineTo(r * 1.15, r * 0.05); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(r * 0.5, r * 0.1); ctx.lineTo(r * 1.1, r * (0.2 + open)); ctx.lineTo(r * 1.1, r * 0.1); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e8f6ff';
    for (let i = 0; i < 4; i++) ctx.fillRect(r * (0.65 + i * 0.12), -r * (0.08 + open * (i + 1) / 5), 2, 4);
    // Fins and the glowing eyes.
    ctx.fillStyle = '#2a5a70';
    ctx.beginPath(); ctx.moveTo(r * 0.1, -r * 0.4); ctx.lineTo(-r * 0.3, -r * 0.95); ctx.lineTo(-r * 0.2, -r * 0.35); ctx.closePath(); ctx.fill();
    Art.eyes(ctx, r * 0.55, -r * 0.3, 4, 3.5, '#c8f4ff');
  },

  // Forgemaster: a broad smith on the rig, a great hammer in both hands —
  // raised behind on the wind-up, brought down on the strike — and a
  // furnace glowing in his chest.
  forgemaster(ctx, e, s) {
    const r = s.r, F = Art.fig;
    F.begin(ctx, e, s, Art.figs.smith, '#8a5a3a', '#c8906a', '#3a2418');
    F.body();
    const ang = -1.9 + s.pose.tell * 2.6;
    const c = Math.cos(ang), sn = Math.sin(ang);
    F.hold(1, c * r * 0.45, sn * r * 0.45);
    F.hold(0, c * r * 0.85, sn * r * 0.85);
    F.draw(ctx, e, s, Art.torso.forgemaster);
    ctx.save();
    ctx.rotate(ang);
    ctx.fillStyle = '#4a3020'; ctx.fillRect(r * 0.2, -3, r * 1.5, 6);           // haft
    ctx.fillStyle = e.flash > 0 ? '#ffffff' : '#5a5a62';
    ctx.fillRect(r * 1.5, -r * 0.35, r * 0.55, r * 0.7);                        // head
    ctx.fillStyle = `rgba(255,138,60,${0.4 + s.pose.tell * 0.6})`;
    ctx.fillRect(r * 1.5, -r * 0.35, r * 0.12, r * 0.7);                        // hot face
    ctx.restore();
    F.fist(ctx, 1, '#c8906a');
  },

  // Mycelid Queen: a swollen stalk under a great spotted cap, frilled gills
  // and root-tendrils; the cap puffs up as she winds up.
  sporequeen(ctx, e, s) {
    const r = s.r, t = s.time;
    const body = e.flash > 0 ? '#ffffff' : s.body;
    // Tendrils at the base, writhing.
    ctx.strokeStyle = s.dark; ctx.lineWidth = r * 0.12; ctx.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      const a = Math.PI * (0.15 + i * 0.14);
      const w = Math.sin(t * 3 + i) * r * 0.15;
      ctx.beginPath(); ctx.moveTo(0, r * 0.6);
      ctx.quadraticCurveTo(Math.cos(a) * r * 0.9 + w, r * 0.7, Math.cos(a) * r * 1.3, r * (0.85 + Math.sin(a) * 0.2));
      ctx.stroke();
    }
    // Stalk.
    ctx.fillStyle = '#e8d8c8';
    ctx.beginPath(); ctx.moveTo(-r * 0.35, r * 0.75); ctx.lineTo(-r * 0.25, -r * 0.4); ctx.lineTo(r * 0.25, -r * 0.4); ctx.lineTo(r * 0.35, r * 0.75); ctx.closePath(); ctx.fill();
    Art.eyes(ctx, r * 0.05, -r * 0.2, 5, 4, e.aggro ? '#ff6b52' : '#3a1834');
    // Gills and the cap.
    const puff = 1 + s.pose.tell * 0.18;
    Art.blob(ctx, 0, -r * 0.45, r * 1.15 * puff, r * 0.25, s.dark);
    ctx.fillStyle = body;
    ctx.beginPath(); ctx.ellipse(0, -r * 0.55, r * 1.2 * puff, r * 0.75 * puff, 0, Math.PI, 0); ctx.closePath(); ctx.fill();
    const SP = Art.torso.QUEEN_SPOTS;
    for (let i = 0; i < SP.length; i += 3) {
      ctx.globalAlpha = 0.7 + Math.sin(t * 2.5 + i) * 0.25;
      Art.blob(ctx, SP[i] * r * puff, -r * (0.55 + SP[i + 1]) * puff, r * SP[i + 2], r * SP[i + 2] * 0.8, '#f4d0ea');
    }
    ctx.globalAlpha = 1;
    // Spores drifting off the cap.
    ctx.fillStyle = '#e0a0d0';
    for (let i = 0; i < 5; i++) {
      const k = (t * 0.5 + i / 5) % 1;
      ctx.globalAlpha = 0.6 * (1 - k);
      ctx.fillRect(Math.sin(i * 2.3 + t) * r * 0.9, -r * (1.1 + k * 0.9), 2.5, 2.5);
    }
    ctx.globalAlpha = 1;
  },

  // Ashen Headsman: a hooded executioner on the rig with a broad axe in both
  // hands. Past half health the hood is gone and he is ash and embers.
  headsman(ctx, e, s) {
    const r = s.r, F = Art.fig, t = s.time;
    const ash = !!e.shifted;
    F.begin(ctx, e, s, Art.figs.headsman, ash ? '#6a6262' : '#2a2224', ash ? '#a8a0a0' : '#c8a088', ash ? '#4a4244' : '#1e1a1c');
    F.body();
    const ang = -1.6 + s.pose.tell * 2.2;
    const c = Math.cos(ang), sn = Math.sin(ang);
    F.hold(1, c * r * 0.4, sn * r * 0.4);
    F.hold(0, c * r * 0.85, sn * r * 0.85);
    if (ash) ctx.globalAlpha = 0.85 + Math.sin(t * 9) * 0.1;
    F.draw(ctx, e, s, Art.torso.headsman);
    ctx.save();
    ctx.rotate(ang);
    ctx.fillStyle = '#3a2a1e'; ctx.fillRect(r * 0.1, -2.5, r * 1.7, 5);          // haft
    ctx.fillStyle = e.flash > 0 ? '#ffffff' : ash ? '#ff8a5c' : '#c8ccd4';
    if (ash) { ctx.shadowBlur = 14; ctx.shadowColor = '#ff6b3c'; }
    ctx.beginPath();                                                           // the blade
    ctx.moveTo(r * 1.45, -2.5); ctx.lineTo(r * 1.85, -r * 0.55);
    ctx.quadraticCurveTo(r * 2.15, 0, r * 1.85, r * 0.55); ctx.lineTo(r * 1.45, 2.5);
    ctx.closePath(); ctx.fill();
    ctx.restore();
    F.fist(ctx, 1, ash ? '#a8a0a0' : '#c8a088');
    ctx.globalAlpha = 1;
    if (ash) {
      // Embers rising off him.
      ctx.fillStyle = '#ffb347';
      for (let i = 0; i < 6; i++) {
        const k = (t * 0.8 + i / 6) % 1;
        ctx.globalAlpha = 0.8 * (1 - k);
        ctx.fillRect(Math.sin(i * 1.9 + t * 2) * r * 0.6, -r * (0.6 + k * 1.4), 2.2, 2.2);
      }
      ctx.globalAlpha = 1;
    }
  },
});

Object.assign(Art.torso, {
  glassmatriarch(ctx, e, s) {
    const r = s.r, t = s.time;
    // A faceted gown of glass, the facets catching the light in turn.
    ctx.fillStyle = s.body;
    ctx.beginPath();
    ctx.moveTo(-r * 0.4, -r * 0.7); ctx.lineTo(r * 0.4, -r * 0.7);
    ctx.lineTo(r * 0.8, r * 0.95); ctx.lineTo(-r * 0.8, r * 0.95);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.7); ctx.lineTo(-r * 0.4, r * 0.95);
    ctx.moveTo(0, -r * 0.7); ctx.lineTo(r * 0.4, r * 0.95);
    ctx.moveTo(-r * 0.6, r * 0.3); ctx.lineTo(r * 0.6, r * 0.3);
    ctx.stroke();
    ctx.globalAlpha = 0.35 + Math.sin(t * 3) * 0.2;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.moveTo(0, -r * 0.7); ctx.lineTo(r * 0.4, r * 0.95); ctx.lineTo(r * 0.6, r * 0.3); ctx.closePath(); ctx.fill();
    ctx.globalAlpha = 1;
    // Head and a crown of shards.
    Art.blob(ctx, 0, -r * 0.98, r * 0.32, r * 0.36, '#d8f2ff');
    Art.eyes(ctx, r * 0.08, -r * 1.02, 3.2, 2.8, '#24364a');
    ctx.fillStyle = '#ffffff'; ctx.shadowBlur = 10; ctx.shadowColor = '#9fdcff';
    for (let i = -2; i <= 2; i++) {
      const x = i * r * 0.14, h = r * (0.35 + (2 - Math.abs(i)) * 0.12);
      ctx.beginPath(); ctx.moveTo(x - r * 0.06, -r * 1.25); ctx.lineTo(x, -r * 1.25 - h); ctx.lineTo(x + r * 0.06, -r * 1.25); ctx.closePath(); ctx.fill();
    }
    ctx.shadowBlur = 0;
  },

  forgemaster(ctx, e, s) {
    const r = s.r, t = s.time;
    // A barrel chest, a leather apron, and the furnace inside it.
    ctx.fillStyle = s.body;
    ctx.beginPath();
    ctx.moveTo(-r * 0.9, r * 0.55); ctx.lineTo(-r * 0.75, -r * 0.75);
    ctx.lineTo(r * 0.75, -r * 0.75); ctx.lineTo(r * 0.9, r * 0.55);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#4a2a18';
    ctx.fillRect(-r * 0.55, -r * 0.2, r * 1.1, r * 0.85);                        // apron
    const glow = 0.55 + Math.sin(t * 5) * 0.2 + (e.phase - 1) * 0.12;
    ctx.fillStyle = `rgba(255,138,60,${U.clamp(glow, 0, 1)})`;
    ctx.shadowBlur = 16; ctx.shadowColor = '#ff8a3c';
    ctx.fillRect(-r * 0.25, -r * 0.6, r * 0.5, r * 0.3);                         // the furnace grate
    ctx.shadowBlur = 0;
    ctx.fillStyle = s.dark;
    for (let i = 0; i < 3; i++) ctx.fillRect(-r * 0.25 + i * r * 0.19, -r * 0.6, 2, r * 0.3);
    // Head: soot, a beard, goggles pushed up.
    Art.blob(ctx, 0, -r * 1.02, r * 0.38, r * 0.35, '#c8906a');
    Art.blob(ctx, r * 0.05, -r * 0.82, r * 0.32, r * 0.2, '#3a2418');
    Art.eyes(ctx, r * 0.1, -r * 1.08, 4, 3.2, '#ffb347');
    ctx.fillStyle = '#5a5a62'; ctx.fillRect(-r * 0.36, -r * 1.3, r * 0.72, r * 0.12);
  },

  QUEEN_SPOTS: [-0.6, 0.25, 0.16, -0.1, 0.5, 0.2, 0.45, 0.3, 0.14, 0.15, 0.12, 0.1, -0.35, 0.08, 0.1],

  headsman(ctx, e, s) {
    const r = s.r;
    const ash = !!e.shifted;
    ctx.fillStyle = ash ? '#5a5252' : '#2a2224';
    ctx.fillRect(-r * 0.6, -r * 0.8, r * 1.2, r * 1.35);
    ctx.fillStyle = ash ? '#7a6a62' : '#5a3a2a';                                 // leather jerkin
    ctx.fillRect(-r * 0.45, -r * 0.6, r * 0.9, r * 0.9);
    ctx.fillStyle = s.dark; ctx.fillRect(-r * 0.6, r * 0.2, r * 1.2, r * 0.14);  // belt
    if (ash) {
      // No hood: a skull of ash with burning eyes.
      Art.blob(ctx, 0, -r * 1.08, r * 0.38, r * 0.4, '#8a8282');
      ctx.fillStyle = '#ff6b3c'; ctx.shadowBlur = 10; ctx.shadowColor = '#ff6b3c';
      Art.eyes(ctx, r * 0.1, -r * 1.14, 4, 4, '#ff8a5c');
      ctx.shadowBlur = 0;
    } else {
      // The executioner's hood, two eye-holes cut in it.
      ctx.fillStyle = '#141012';
      ctx.beginPath();
      ctx.moveTo(-r * 0.42, -r * 0.75); ctx.lineTo(-r * 0.32, -r * 1.35);
      ctx.quadraticCurveTo(0, -r * 1.7, r * 0.32, -r * 1.35); ctx.lineTo(r * 0.42, -r * 0.75);
      ctx.closePath(); ctx.fill();
      Art.eyes(ctx, r * 0.1, -r * 1.16, 4, 3, '#c8a088');
    }
  },
});

/* Under the bodies: the Mycelid Queen's tether to each sporeling she raised.
   Chained after whatever underlay was already there (the Twins' chain). */
(function () {
  const before = Art.underlay;
  Art.underlay = function (ctx, game) {
    if (before) before(ctx, game);
    for (const q of game.enemies) {
      if (q.dead || q.type !== 'sporequeen' || !(q.linked > 0)) continue;
      ctx.save();
      ctx.strokeStyle = '#c86fae';
      ctx.lineWidth = 3.5;
      ctx.shadowBlur = 10; ctx.shadowColor = '#e0a0d0';
      ctx.setLineDash([10, 5]);
      ctx.lineDashOffset = -game.time * 30;
      ctx.globalAlpha = 0.9;
      for (const e of game.enemies) {
        if (e.dead || e.summoner !== q) continue;
        ctx.beginPath(); ctx.moveTo(q.x, q.y); ctx.lineTo(e.x, e.y); ctx.stroke();
      }
      ctx.restore();
    }
  };
})();
