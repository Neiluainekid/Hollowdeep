/* Update 5.0 — five new minibosses for Day-ZEE.

   Two more answer Day-ZEE's corrupted shrines, alongside the Abomination
   (Shrines.rollCorruptMiniboss). Three more hold yards of their own, like
   the Battle Tank's motor pool and the Battleship's dry dock, and each
   drops a unique accessory that no peddler sells (a second kill pays 1500
   instead): the yards are chosen by Dungeon.placeLateYards. All five
   follow every miniboss rule (js/bosses.js, `MB`): 50,000 HP, too heavy to
   knock back, root, fling, freeze or execute, and only their gold HEAVY can
   be parried — which opens the rhythm break. Each strings light moves into
   a telegraphed HEAVY and has one signature of its own:

     The Ravager       Adrenal rage — every blow it takes fills it; full,
     (shrine)          it goes BERSERK, faster in foot and fist. Parrying
                       its HEAVY drains the rage
     Major Grave       Chain of command — he calls a squad, then gives it
     (shrine)          orders: FIX BAYONETS (they frenzy) and SUPPRESSING
                       FIRE (they all fire on you). No squad: he calls one
     Gunship           Searchlight — the light hunts you; held in it, you
     (the helipad)     are LOCKED ON and a rocket salvo follows
     The Vatborn       Regrowth — it heals while it stands in liquid, and
     (the decon vats)  at each new phase it sinks back into its vat
     EXO-7             Heat — every move it fires heats the suit (a parried
     (the test range)  HEAVY most of all); overheated, it vents around
                       itself and stands shut down, taking 50% more

   The hooks are the generic Enemy ones js/bosses3.js uses (`def.tick`,
   `def.onPhase`, `def.onParried`, `def.damageTaken`). */
'use strict';

/* ================================================================= */
/* Tuning                                                             */
/* ================================================================= */

const MB4 = {
  // The Ravager: rage gained per whole max-health lost (so a sixth of its
  // health fills it), how long the berserk lasts and what it does.
  rageGain: 600,
  rageMax: 100,
  berserkTime: 7,
  berserkSpeed: 1.35,
  berserkTempo: 1.3,
  // Major Grave: seconds between orders by phase, the squad he calls, and
  // what the orders do.
  orderEvery: [9, 7.5, 6],
  reinforceEvery: 14,
  squad: { types: ['grunt', 'riot', 'gunner'], count: 3, max: 5 },
  chargeTime: 5,
  volleyShots: 3,
  volleySpread: 0.12,
  volleyDamage: 14,
  // Gunship: the searchlight's reach, half-width, turn rate by phase, how
  // long you can stand in it, the cooldown after a salvo, and the salvo.
  lightLen: 560,
  lightHalf: 0.24,
  lightTurn: [0.9, 1.15, 1.4],
  lockTime: 1.1,
  lockCooldown: 4.5,
  salvo: [4, 5, 6],
  salvoDamage: 18,
  // The Vatborn: share of max health regrown a second in liquid.
  regenPct: 0.0035,
  // EXO-7: the heat it can hold, cooling a second, a parried HEAVY's heat,
  // and the vent.
  heatMax: 100,
  heatCool: 3,
  heatParry: 35,
  ventTime: 3.5,
  ventTaken: 1.5,
  ventDamage: 34,
  ventRadius: 150,
  ventWarn: 0.55,
  msgEvery: 0.8,          // REGROWING / EXPOSED text, at most this often
};

/* ================================================================= */
/* The minibosses                                                     */
/* ================================================================= */

// Which phase table to read (1..3 → 0..2).
const phaseIx = (e) => U.clamp(e.phase || 1, 1, 3) - 1;

// A placed miniboss says its piece the first time it sees you (the shrine
// ones are announced by the shrine that wakes them).
function announce(e, game) {
  if (e._announced || !e.aggro) return;
  e._announced = true;
  game.bossSay(e, 'intro');
}

// Small text over a miniboss, without spamming it.
function remark(e, game, label, color) {
  if ((e._remarkAt || -99) > game.time - MB4.msgEvery) return;
  e._remarkAt = game.time;
  game.fx.text(e.x, e.y - e.radius - 24, label, color, 13);
}

// Major Grave's living squad.
function squadOf(e, game) {
  return game.enemies.filter(o => !o.dead && o.summoner === e);
}

const RAVAGER = {
  berserk(e, game) {
    e.berserk = true;
    e.berserkT = MB4.berserkTime;
    e.speed *= MB4.berserkSpeed;
    e.tempo *= MB4.berserkTempo;
    game.fx.text(e.x, e.y - e.radius - 52, 'BERSERK', '#ff3b1f', 22);
    game.fx.ring(e.x, e.y, e.radius * 2.2, '#ff3b1f', 44);
    game.fx.addShake(14);
    game.fx.addFlash('#ff3b1f', 0.25);
    game.audio.roar();
    game.bossSay(e, 'berserk');
  },
  calm(e, game, label) {
    if (e.berserk) {
      e.berserk = false;
      e.speed /= MB4.berserkSpeed;
      e.tempo /= MB4.berserkTempo;
    }
    e.berserkT = 0;
    e.rage = 0;
    game.fx.text(e.x, e.y - e.radius - 40, label, '#ffb27a', 16);
  },
};

Object.assign(ENEMY_TYPES, {
  /* Quarantine kept one of the soldiers they were trying to improve. */
  ravager: {
    ...MB, name: 'The Ravager', title: 'Failed Super-Soldier', speed: 92, radius: 32,
    color: '#b0685a', dark: '#3a1c18', moveStyle: 'chase', zombie: true, gap: [1.9, 1.5, 1.15],
    moves: {
      maul: { id: 'rv_maul', kind: 'blue', shape: 'melee', range: 125, reach: 100, arc: 2.0, wind: 0.42, active: 0.14, recover: 0.35,
        damage: 30, cd: 0, lunge: 300 },
      hurl: { id: 'rv_hurl', kind: 'red', shape: 'impact', range: 680, wind: 0.75, active: 0.1, recover: 0.5,
        damage: 46, cd: 0, impactRadius: 96, impactDelay: 0.9, impactColor: '#c8b8a0', impactStyle: 'shell' },
      pound: { id: 'rv_pound', kind: 'red', shape: 'shockwave', range: 700, wind: 0.85, active: 0.12, recover: 0.6,
        damage: 42, cd: 0, waves: { count: 2, every: 0.45, speed: 400, width: 30, max: 850, color: '#ff8a5c' } },
      leapSmash: { id: 'rv_leap', kind: 'red', shape: 'leap', range: 560, wind: 0.7, active: 0.75, recover: 0.7,
        damage: 50, cd: 0, impactRadius: 120, impactColor: '#ff6b52' },
      crush: SLAM('rv_crush', 60),
      rampage: RUSH('rv_rampage', 58, { chargeSpeed: 760 }),
    },
    combos: [['maul', 'maul', 'crush'], ['hurl', 'leapSmash', 'crush'], ['pound', 'maul', 'rampage']],
    phase2: [['leapSmash', 'pound', 'crush']],
    phase3: [['hurl', 'leapSmash', 'maul', 'rampage']],
    opener: ['maul'],

    // Adrenal rage: what it loses fills it. Not while it reels from a parry.
    tick(e, dt, game) {
      if (e._rageHp === undefined) { e._rageHp = e.hp; e.rage = 0; }
      const lost = e._rageHp - e.hp;
      e._rageHp = e.hp;
      if (e.berserk) {
        e.berserkT -= dt;
        if (e.berserkT <= 0) RAVAGER.calm(e, game, 'THE RAGE IS SPENT');
        return;
      }
      if (lost > 0 && e.stagger <= 0) e.rage = Math.min(MB4.rageMax, e.rage + lost / e.maxHp * MB4.rageGain);
      if (e.rage >= MB4.rageMax && e.canAct()) RAVAGER.berserk(e, game);
    },
    // Parrying its HEAVY drains the rage (and ends a berserk).
    onParried(e, game) {
      if (e.berserk || e.rage > 0) RAVAGER.calm(e, game, 'RAGE DRAINED');
    },
  },

  /* The base's last officer still holds roll call. */
  warlord: {
    ...MB, name: 'Major Grave', title: 'Commanding Officer, Deceased', speed: 88, radius: 24,
    color: '#7a8a5a', dark: '#262c1a', moveStyle: 'chase', zombie: true, military: true, gap: [2.0, 1.6, 1.25],
    moves: {
      saber: { id: 'wl_saber', kind: 'blue', shape: 'melee', range: 115, reach: 96, arc: 1.9, wind: 0.38, active: 0.13, recover: 0.3,
        damage: 26, cd: 0, lunge: 360 },
      sidearm: { id: 'wl_sidearm', kind: 'blue', shape: 'shot', range: 600, wind: 0.45, active: 0.06, recover: 0.35,
        damage: 20, cd: 0, count: 3, spread: 0.14, shot: { speed: 520, radius: 5, color: '#ffd27a' }, sfx: 'gunshot' },
      callSquad: { id: 'wl_squad', kind: 'blue', shape: 'summon', range: 900, wind: 0.8, active: 0.1, recover: 0.5,
        damage: 0, cd: 0, summon: MB4.squad },
      artillery: { id: 'wl_artillery', kind: 'red', shape: 'barrage', range: 820, wind: 0.7, active: 0.1, recover: 0.5,
        damage: 46, cd: 0, barrage: { pattern: 'carpet', count: 7, step: 70, radius: 70, delay: [1.0, 0.1], style: 'shell', color: '#ff8a3c' },
        sfx: 'cannon' },
      courtMartial: { id: 'wl_court', kind: 'heavy', shape: 'melee', range: 130, reach: 120, arc: 2.2,
        wind: 0.95, active: 0.16, recover: 0.7, damage: 58, cd: 0, lunge: 340 },
      bayonetCharge: RUSH('wl_charge', 56, { chargeSpeed: 720 }),
    },
    combos: [['saber', 'saber', 'courtMartial'], ['sidearm', 'artillery', 'courtMartial'], ['callSquad', 'sidearm', 'bayonetCharge']],
    phase2: [['artillery', 'saber', 'courtMartial']],
    phase3: [['callSquad', 'artillery', 'sidearm', 'bayonetCharge']],
    opener: ['saber', 'sidearm'],

    // Chain of command: an order every few seconds to whoever still stands.
    tick(e, dt, game) {
      if (!e.aggro || !e.canAct() || game.player.dead) return;
      e.reinforceT = (e.reinforceT || 0) - dt;
      e.orderT = (e.orderT === undefined ? MB4.orderEvery[0] * 0.5 : e.orderT) - dt * e.tempo;
      if (e.orderT > 0) return;
      e.orderT = MB4.orderEvery[phaseIx(e)];
      const squad = squadOf(e, game);
      if (!squad.length) {
        if (e.reinforceT > 0) return;
        e.reinforceT = MB4.reinforceEvery;
        e.summonHelp(game, MB4.squad);
        game.fx.text(e.x, e.y - e.radius - 44, 'REINFORCEMENTS!', '#ffd479', 17);
        game.bossSay(e, 'order');
        game.audio.groan();
        return;
      }
      e.orderN = (e.orderN || 0) + 1;
      const p = game.player;
      if (e.orderN % 2) {
        for (const o of squad) o.frenzy(game, MB4.chargeTime);
        game.fx.text(e.x, e.y - e.radius - 44, 'FIX BAYONETS!', '#ff6b52', 17);
      } else {
        for (const o of squad) {
          const a = U.angle(o.x, o.y, p.x, p.y);
          for (let i = 0; i < MB4.volleyShots; i++) {
            o.shoot(game, a + (i - (MB4.volleyShots - 1) / 2) * MB4.volleySpread,
              { damage: MB4.volleyDamage, speed: 480, radius: 5, color: '#ffd27a' }, 1, 'blue');
          }
        }
        game.fx.text(e.x, e.y - e.radius - 44, 'SUPPRESSING FIRE!', '#ffd479', 17);
        game.audio.gunshot();
      }
      game.fx.ring(e.x, e.y, 70, '#ffd479', 24);
    },
  },

  /* Somebody left the helipad's gunship idling. It never stopped. */
  gunship: {
    ...MB, name: 'Gunship', title: 'Black Widow, Still Flying', speed: 70, radius: 40,
    color: '#4a5560', dark: '#1a2026', vehicle: true, flying: true, moveStyle: 'slow',
    drops: 'pilot-wings', gap: [1.9, 1.5, 1.15], aggroRange: 640,
    moves: {
      chainGun: { id: 'gs_chaingun', kind: 'blue', shape: 'spray', range: 580, wind: 0.6, active: 1.3, recover: 0.5,
        damage: 13, cd: 0, spray: { every: 0.08, jitter: 0.1, track: 1.5 },
        shot: { speed: 620, radius: 4, color: '#ffd27a' }, sfx: 'gunshot' },
      rockets: { id: 'gs_rockets', kind: 'blue', shape: 'shot', range: 760, wind: 0.55, active: 0.06, recover: 0.45,
        damage: 20, cd: 0, count: 4, spread: 0.5, shot: { speed: 260, radius: 7, color: '#ff6b52', homing: 1.8, style: 'missile' },
        sfx: 'missile' },
      strafe: { id: 'gs_strafe', kind: 'red', shape: 'barrage', range: 820, wind: 0.75, active: 0.1, recover: 0.5,
        damage: 46, cd: 0, barrage: { pattern: 'carpet', count: 8, step: 64, radius: 62, delay: [0.9, 0.08], style: 'shell', color: '#ffb347' },
        sfx: 'cannon' },
      napalm: { id: 'gs_napalm', kind: 'red', shape: 'barrage', range: 780, wind: 0.8, active: 0.1, recover: 0.5,
        damage: 44, cd: 0, barrage: { pattern: 'scatter', count: 5, spread: 200, radius: 78, delay: [1.0, 0.14], style: 'shell', color: '#ff8a3c', leaves: 'fire' },
        sfx: 'cannon' },
      rotorWash: { id: 'gs_wash', kind: 'red', shape: 'nova', range: 200, reach: 185, arc: Math.PI * 2, wind: 0.85, active: 0.1,
        recover: 0.6, damage: 40, cd: 0, color: '#c8d4dc' },
      hellfire: { id: 'gs_hellfire', kind: 'heavy', shape: 'shot', range: 900, wind: 1.1, active: 0.06, recover: 0.8,
        damage: 80, cd: 0, shot: { speed: 520, radius: 14, color: '#ffd479', style: 'missile' }, sfx: 'missile' },
      diveRun: RUSH('gs_dive', 58, { chargeSpeed: 640 }),
    },
    combos: [['chainGun', 'rockets', 'hellfire'], ['strafe', 'chainGun', 'diveRun'], ['rockets', 'napalm', 'hellfire']],
    phase2: [['napalm', 'strafe', 'hellfire']],
    phase3: [['strafe', 'rockets', 'napalm', 'diveRun']],
    closeMove: 'rotorWash',
    opener: ['rockets'],

    // The searchlight hunts you; stay in it and the rockets come.
    tick(e, dt, game) {
      announce(e, game);
      const p = game.player;
      const want = U.angle(e.x, e.y, p.x, p.y);
      if (e.lightA === undefined) { e.lightA = want + Math.PI; e.lock = 0; e.lockCd = 0; }
      const turn = MB4.lightTurn[phaseIx(e)] * dt;
      e.lightA += U.clamp(U.angleDiff(e.lightA, want), -turn, turn);
      if (!e.aggro || p.dead || !e.canAct()) { e.lock = 0; return; }
      if (e.lockCd > 0) { e.lockCd -= dt; e.lock = 0; return; }
      const lit = U.dist(e.x, e.y, p.x, p.y) < MB4.lightLen
        && Math.abs(U.angleDiff(e.lightA, want)) < MB4.lightHalf
        && game.dungeon.lineOfSight(e.x, e.y, p.x, p.y);
      const before = e.lock;
      e.lock = lit ? e.lock + dt : Math.max(0, e.lock - dt * 0.6);
      // The tone quickens as the lock closes.
      if (lit && Math.floor(before * 6) !== Math.floor(e.lock * 6)) game.audio.blip(900 + e.lock * 600, 0.05, 0.05, 'square');
      if (e.lock < MB4.lockTime) return;
      e.lock = 0;
      e.lockCd = MB4.lockCooldown;
      const n = MB4.salvo[phaseIx(e)];
      for (let i = 0; i < n; i++) {
        e.shoot(game, want + (i - (n - 1) / 2) * 0.32,
          { damage: MB4.salvoDamage, speed: 250, radius: 7, color: '#ff6b52', homing: 2.2, style: 'missile' }, 1, 'blue');
      }
      game.fx.text(p.x, p.y - 46, 'LOCKED ON', '#ff3b1f', 16);
      game.audio.missile();
    },
  },

  /* Tank Nine in the decon vats was not empty when the base fell. */
  vatborn: {
    ...MB, name: 'The Vatborn', title: 'What Grew in Tank Nine', speed: 62, radius: 36,
    color: '#7fc04a', dark: '#1e3414', moveStyle: 'slow', zombie: true,
    drops: 'vat-catalyst', gap: [2.0, 1.6, 1.2],
    moves: {
      lash: { id: 'vb_lash', kind: 'blue', shape: 'melee', range: 190, reach: 170, arc: 0.9, wind: 0.46, active: 0.14, recover: 0.35,
        damage: 28, cd: 0, lunge: 100 },
      acidSpit: { id: 'vb_spit', kind: 'blue', shape: 'shot', range: 560, wind: 0.5, active: 0.06, recover: 0.4,
        damage: 18, cd: 0, count: 5, spread: 0.22, shot: { speed: 320, radius: 8, color: '#b8ff6a', leaves: 'bile' } },
      toxicBurst: { id: 'vb_burst', kind: 'red', shape: 'nova', range: 200, reach: 180, arc: Math.PI * 2, wind: 0.9, active: 0.1,
        recover: 0.6, damage: 40, cd: 0, leaves: 'spores', color: '#9cff5a' },
      acidRain: { id: 'vb_rain', kind: 'red', shape: 'barrage', range: 780, wind: 0.7, active: 0.1, recover: 0.5,
        damage: 44, cd: 0, barrage: { pattern: 'scatter', count: 6, spread: 210, radius: 64, delay: [1.0, 0.12], style: 'pillar', color: '#9cff5a', leaves: 'acid' } },
      engulf: SLAM('vb_engulf', 60),
      slither: RUSH('vb_slither', 56, { chargeSpeed: 600 }),
    },
    combos: [['lash', 'acidSpit', 'engulf'], ['toxicBurst', 'lash', 'engulf'], ['acidRain', 'acidSpit', 'slither']],
    phase2: [['acidRain', 'toxicBurst', 'engulf']],
    phase3: [['acidRain', 'lash', 'toxicBurst', 'slither']],
    opener: ['lash', 'acidSpit'],

    // Regrowth: it heals while it stands in liquid. Its vat is home.
    tick(e, dt, game) {
      announce(e, game);
      if (e.homeX === undefined) {
        const wet = game.dungeon.isWaterAt(e.x, e.y);
        e.homeX = wet ? e.x : null; e.homeY = wet ? e.y : null;
      }
      e.regrowing = game.dungeon.isWaterAt(e.x, e.y) && e.hp < e.maxHp && e.stagger <= 0;
      if (!e.regrowing) return;
      e.hp = Math.min(e.maxHp, e.hp + e.maxHp * MB4.regenPct * dt);
      remark(e, game, 'REGROWING', '#b8ff6a');
      if (Math.random() < dt * 8) game.fx.spark(e.x, e.y + e.radius * 0.5, { count: 2, color: ['#9cff5a', '#e8ffd0'], speedMax: 90, lifeMax: 0.6 });
    },
    // Each new phase it sinks back into its vat — draw it out again.
    onPhase(e, phase, game) {
      if (e.homeX === null || e.homeX === undefined) return;
      if (U.dist(e.x, e.y, e.homeX, e.homeY) < e.radius) return;
      game.fx.spark(e.x, e.y, { count: 30, color: ['#9cff5a', '#1e3414'], speedMax: 260, lifeMax: 0.6 });
      e.x = e.homeX; e.y = e.homeY; e.vx = e.vy = 0;
      e.atk = null;
      game.fx.ring(e.x, e.y, e.radius * 2, '#9cff5a', 40);
      game.fx.text(e.x, e.y - e.radius - 52, 'IT SINKS BACK INTO THE VAT', '#b8ff6a', 17);
      game.audio.groan();
    },
  },

  /* The test range's prototype walked off its stand with the pilot still in it. */
  exo: {
    ...MB, name: 'EXO-7', title: 'Project Juggernaut', speed: 66, radius: 30,
    color: '#b8a040', dark: '#2c2a20', moveStyle: 'slow', drops: 'exo-frame', gap: [1.9, 1.5, 1.15],
    moves: {
      servoPunch: { id: 'ex_punch', kind: 'blue', shape: 'melee', range: 120, reach: 98, arc: 1.8, wind: 0.42, active: 0.14, recover: 0.35,
        damage: 30, cd: 0, lunge: 320, heat: 8 },
      autocannon: { id: 'ex_cannon', kind: 'blue', shape: 'shot', range: 620, wind: 0.5, active: 0.06, recover: 0.4,
        damage: 22, cd: 0, count: 3, spread: 0.1, shot: { speed: 560, radius: 7, color: '#ffe08a' }, sfx: 'cannon', heat: 10 },
      microMissiles: { id: 'ex_micro', kind: 'red', shape: 'barrage', range: 780, wind: 0.75, active: 0.1, recover: 0.5,
        damage: 44, cd: 0, barrage: { pattern: 'scatter', count: 6, spread: 190, radius: 66, delay: [1.0, 0.12], style: 'shell', color: '#ffb347' },
        sfx: 'missile', heat: 14 },
      flamer: { id: 'ex_flamer', kind: 'red', shape: 'cone', range: 180, reach: 160, arc: 0.9, wind: 0.75, active: 1.3, recover: 0.7,
        damage: 9, cd: 0, cone: { every: 0.25, track: 0.9, puddleEvery: 2, puddle: 34, puddleLife: 2.5 }, heat: 22 },
      railgun: { id: 'ex_rail', kind: 'red', shape: 'beams', range: 900, wind: 0.1, active: 0.1, recover: 0.55,
        damage: 48, cd: 0, beams: { pattern: 'fan', count: 1, gap: 0, len: 880, width: 26, wind: 0.9, active: 0.2, color: '#8fd4ff' }, heat: 18 },
      jumpJets: { id: 'ex_jump', kind: 'red', shape: 'leap', range: 560, wind: 0.6, active: 0.8, recover: 0.7,
        damage: 48, cd: 0, impactRadius: 116, impactColor: '#ffb347', leaves: 'fire', heat: 16 },
      overload: SLAM('ex_overload', 60, { heat: 20 }),
      ram: RUSH('ex_ram', 56, { chargeSpeed: 700, heat: 16 }),
    },
    combos: [['servoPunch', 'servoPunch', 'overload'], ['autocannon', 'railgun', 'overload'],
      ['microMissiles', 'jumpJets', 'ram'], ['flamer', 'servoPunch', 'overload']],
    phase2: [['railgun', 'microMissiles', 'overload']],
    phase3: [['jumpJets', 'flamer', 'railgun', 'ram']],
    opener: ['servoPunch', 'autocannon'],

    // Heat: every move heats the suit; full, it vents and shuts down.
    tick(e, dt, game) {
      announce(e, game);
      if (e.heat === undefined) e.heat = 0;
      if (e.ventT > 0) {
        e.ventT -= dt;
        e.stun = Math.max(e.stun, e.ventT);       // shut down for the whole vent
        if (Math.random() < dt * 10) game.fx.spark(e.x, e.y - e.radius, { count: 2, color: ['#e8f4ff', '#a8b4bc'], speedMax: 120, lifeMax: 0.8, sizeMax: 6 });
        if (e.ventT <= 0) { e.ventT = 0; game.fx.text(e.x, e.y - e.radius - 30, 'SYSTEMS ONLINE', '#ffe08a', 14); }
        return;
      }
      if (e.atk && e.atk !== e._heatAtk) { e._heatAtk = e.atk; e.heat += e.atk.def.heat || 0; }
      if (!e.atk) e.heat = Math.max(0, e.heat - MB4.heatCool * dt);
      if (e.heat < MB4.heatMax || e.atk || !e.canAct()) return;
      // Overheat: the vents blow (marked), then the suit stands dead.
      e.heat = 0;
      e.ventT = MB4.ventTime;
      e.stun = Math.max(e.stun, MB4.ventTime);
      e.combo = null; e.state = 'idle'; e.stateT = 0;
      game.impacts.push({
        x: e.x, y: e.y, t: 0, delay: MB4.ventWarn, radius: MB4.ventRadius, color: '#e8f4ff',
        style: null, leaves: null, effect: null, fromX: e.x, fromY: e.y,
        aoeDamage: MB4.ventDamage * e.dmgScale, hostile: true, source: e,
      });
      game.fx.text(e.x, e.y - e.radius - 52, 'OVERHEAT', '#ff8a3c', 20);
      game.bossSay(e, 'overheat');
      game.audio.blip(160, 0.4, 0.15, 'sawtooth');
    },
    damageTaken(e, game) {
      if (!(e.ventT > 0)) return 1;
      remark(e, game, 'EXPOSED', '#ffe08a');
      return MB4.ventTaken;
    },
    // A parried HEAVY dumps heat into the suit.
    onParried(e, game) {
      e.heat = (e.heat || 0) + MB4.heatParry;
      game.fx.text(e.x, e.y - e.radius - 40, 'HEAT SPIKE', '#ff8a3c', 15);
    },
  },
});

/* What they say. The yards' three greet you the first time they see you;
   the shrines announce the other two. */
Object.assign(BOSS_LINES, {
  ravager: {
    intro: ['THEY SAID. I WOULD BE. STRONGER.', 'No more needles. NO MORE NEEDLES.'],
    phase2: ['It HURTS! Good! GOOD!', 'Make it stop — no — MORE!'],
    phase3: ['I AM THE SERUM!', 'Break! Everything! BREAK!'],
    berserk: ['RAAAAGH!', 'You made me ANGRY!'],
    heavy: ['CRUSH!', 'Flatten!', 'Down you GO!'],
    death: ['...finally... quiet...'],
  },
  warlord: {
    intro: ['Roll call, soldier. You are late.', 'This base has not been relieved. Neither have I.'],
    phase2: ['Second wave! Move it!', 'I have buried better than you.'],
    phase3: ['No retreat! No surrender! No rest!', 'Every man to the line — dead or not!'],
    order: ['Squad! On me!', 'Fresh bodies to the front!'],
    heavy: ['Court-martial!', 'Dismissed!', 'At attention — forever!'],
    death: ['...stand... down...'],
  },
  gunship: {
    intro: ['[radio] ...Black Widow on station. Target acquired.', '[radio] ...Widow to base. Base? Base, respond...'],
    phase2: ['[radio] Taking fire! Going hot!', '[radio] Weapons free. Weapons free.'],
    phase3: ['[radio] Mayday — no. No mayday. Not today.', '[radio] All ordnance. Now.'],
    heavy: ['[radio] Hellfire away!', '[radio] Rifle, rifle!', '[radio] Splash one.'],
    death: ['[radio] ...Widow going down... going d—'],
  },
  vatborn: {
    intro: ['*something in the vat opens every eye it has*', '...warm... in the tank... so warm...'],
    phase2: ['...back... back to the warm...', '...grow... GROW...'],
    phase3: ['...MORE OF US... MORE OF US...', '...the glass... cannot hold...'],
    heavy: ['...ENGULF...', '...join...', '...be inside...'],
    death: ['...cold... it is... so cold...'],
  },
  exo: {
    intro: ['[EXO-7] PILOT VITALS: NONE. COMBAT MODE: ENGAGED.', '[EXO-7] TEST SEVEN RESUMING. TARGET: YOU.'],
    phase2: ['[EXO-7] DAMAGE 40%. SAFETIES: OFF.', '[EXO-7] REROUTING POWER TO WEAPONS.'],
    phase3: ['[EXO-7] CRITICAL. CRITICAL. CRITICAL.', '[EXO-7] TEST CANNOT FAIL. TEST CANNOT FAIL.'],
    overheat: ['[EXO-7] THERMAL LIMIT. VENTING.', '[EXO-7] COOLANT FAILURE.'],
    heavy: ['[EXO-7] OVERLOAD.', '[EXO-7] IMPACT IMMINENT.', '[EXO-7] RAMMING.'],
    death: ['[EXO-7] ...TEST... CONCLUDED...'],
  },
});

/* ================================================================= */
/* Art                                                                */
/* ================================================================= */

Object.assign(Art.SOFT, { gunship: 0.15, vatborn: 0.9 });

Object.assign(Art.figs, {
  ravager: Art.fig.def({ sh: -0.55, sx: 0.85, hx: 0.42, hip: 0.55, ground: 1.15, arm: 0.62, armW: 0.44, legW: 0.42, hand: 0.36, foot: 0.24, stride: 0.42, lean: 0.1 }),
  officer: Art.fig.def({ sx: 0.45, hx: 0.25, arm: 0.52, armW: 0.22, legW: 0.26, hand: 0.18, foot: 0.2, stride: 0.5 }),
  exo: Art.fig.def({ sh: -0.55, sx: 0.72, hx: 0.42, hip: 0.5, ground: 1.15, arm: 0.55, armW: 0.36, legW: 0.42, hand: 0.3, foot: 0.3, stride: 0.38, bob: 0.03 }),
});

Object.assign(Art.enemy, {
  // The Ravager: a hulking mutant on the rig, both fists rising overhead
  // on the wind-up. Its veins glow with the rage; berserk, it burns red.
  ravager(ctx, e, s) {
    const r = s.r, F = Art.fig;
    const mad = !!e.berserk;
    const skin = mad ? '#d04a3a' : s.body;
    F.begin(ctx, e, s, Art.figs.ravager, skin, skin, s.dark);
    F.body();
    const k = s.pose.tell;
    F.hold(1, r * (0.6 + k * 0.4), r * 0.2 - r * k * 0.95);
    F.hold(0, r * (0.25 + k * 0.3), r * 0.25 - r * k * 0.8);
    F.draw(ctx, e, s, Art.torso.ravager);
    F.fist(ctx, 1, skin, r * 0.4);
  },

  // Major Grave: an undead officer on the rig, saber raised behind on the
  // wind-up and brought through on the strike, pistol in the other hand.
  warlord(ctx, e, s) {
    const r = s.r, F = Art.fig;
    F.begin(ctx, e, s, Art.figs.officer, '#3a4228', '#8a9a6a', '#22261a');
    F.body();
    const ang = -1.4 + s.pose.tell * 2.0;
    const c = Math.cos(ang), sn = Math.sin(ang);
    F.hold(1, c * r * 0.55, sn * r * 0.55);
    F.hold(0, r * 0.7, -r * 0.12);
    F.draw(ctx, e, s, Art.torso.warlord);
    // The pistol in the far hand.
    const L = F.R.arm[0];
    ctx.fillStyle = '#22242a';
    ctx.fillRect(L.ex, L.ey - r * 0.08, r * 0.42, r * 0.14);
    ctx.save();
    ctx.rotate(ang);
    ctx.fillStyle = '#c8a040'; ctx.fillRect(r * 0.42, -2.5, r * 0.22, 5);              // hilt
    ctx.fillStyle = e.flash > 0 ? '#ffffff' : '#d8dce4';
    ctx.beginPath();                                                                    // the blade
    ctx.moveTo(r * 0.64, -2); ctx.quadraticCurveTo(r * 1.3, -r * 0.18, r * 1.85, -r * 0.05);
    ctx.lineTo(r * 0.64, 2); ctx.closePath(); ctx.fill();
    ctx.restore();
    F.fist(ctx, 1, '#8a9a6a');
  },

  // Gunship: seen from above, heading where it flies — rotor disc on top,
  // stub wings with pods, a chin gun that swings to its aim.
  gunship(ctx, e, s) {
    const r = s.r, t = s.time;
    const heading = Math.hypot(e.vx, e.vy) > 6 ? Math.atan2(e.vy, e.vx) : (e._heading !== undefined ? e._heading : e.face);
    e._heading = heading;
    // Its shadow on the ground below.
    ctx.fillStyle = 'rgba(0,0,0,.28)';
    ctx.beginPath(); ctx.ellipse(r * 0.2, r * 1.05, r * 1.1, r * 0.4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.save();
    ctx.rotate(s.flip > 0 ? heading : Math.PI - heading);
    const hull = e.flash > 0 ? '#ffffff' : s.body;
    // Tail boom, fin and tail rotor.
    ctx.fillStyle = s.dark;
    ctx.fillRect(-r * 1.7, -r * 0.1, r * 1.4, r * 0.2);
    ctx.fillRect(-r * 1.75, -r * 0.35, r * 0.18, r * 0.7);
    ctx.strokeStyle = 'rgba(200,210,220,.6)'; ctx.lineWidth = 2;
    const tr = t * 40;
    ctx.beginPath(); ctx.moveTo(-r * 1.66 + Math.cos(tr) * r * 0.3, Math.sin(tr) * r * 0.08); ctx.lineTo(-r * 1.66 - Math.cos(tr) * r * 0.3, -Math.sin(tr) * r * 0.08); ctx.stroke();
    // Stub wings and rocket pods.
    ctx.fillStyle = s.dark;
    ctx.fillRect(-r * 0.15, -r * 0.8, r * 0.26, r * 1.6);
    ctx.fillStyle = '#3a3f46';
    for (const y of [-0.8, 0.8]) Art.blob(ctx, 0, y * r, r * 0.24, r * 0.11, '#3a3f46');
    // The fuselage and the canopy.
    Art.blob(ctx, 0, 0, r * 0.75, r * 0.36, hull);
    ctx.fillStyle = s.dark;
    ctx.fillRect(-r * 0.5, -r * 0.05, r * 0.9, r * 0.1);
    Art.blob(ctx, r * 0.48, 0, r * 0.24, r * 0.2, '#9fc4d8');
    ctx.fillStyle = 'rgba(255,255,255,.5)';
    ctx.fillRect(r * 0.4, -r * 0.12, r * 0.1, r * 0.06);
    // The chin gun, swung toward its aim (world angle to this frame).
    const aim = e.atk ? e.atk.angle : e.face;
    ctx.save();
    ctx.translate(r * 0.7, 0);
    ctx.rotate(s.flip > 0 ? aim - heading : heading - aim);
    ctx.fillStyle = '#20242a';
    ctx.fillRect(0, -r * 0.05, r * 0.5, r * 0.1);
    ctx.fillStyle = e.atk && e.atk.phase === 'active' ? '#ffd27a' : '#3a3f46';
    ctx.beginPath(); ctx.arc(0, 0, r * 0.12, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    // The rotor: a blurred disc and two blades.
    ctx.globalAlpha = 0.16;
    Art.blob(ctx, 0, 0, r * 1.55, r * 1.55, '#c8d4dc');
    ctx.globalAlpha = 0.75;
    ctx.strokeStyle = '#1a1e24'; ctx.lineWidth = 3;
    const rot = t * 24;
    for (const off of [0, Math.PI / 2]) {
      ctx.beginPath();
      ctx.moveTo(Math.cos(rot + off) * r * 1.55, Math.sin(rot + off) * r * 1.55);
      ctx.lineTo(-Math.cos(rot + off) * r * 1.55, -Math.sin(rot + off) * r * 1.55);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    Art.blob(ctx, 0, 0, r * 0.12, r * 0.12, '#1a1e24');
    // Nav lights, blinking.
    if (Math.sin(t * 6) > 0) {
      Art.blob(ctx, -r * 1.75, -r * 0.35, 2.5, 2.5, '#ff3b1f');
      Art.blob(ctx, -r * 1.75, r * 0.35, 2.5, 2.5, '#4fffd0');
    }
    ctx.restore();
  },

  // The Vatborn: a heaving mass of green flesh in the wreck of its vat,
  // hoses still hanging off it, too many eyes; a tendril lashes forward on
  // the wind-up. It glows while it regrows.
  vatborn(ctx, e, s) {
    const r = s.r, t = s.time;
    const body = e.flash > 0 ? '#ffffff' : s.body;
    const k = s.pose.tell;
    // A puddle of what it leaks.
    ctx.globalAlpha = 0.5;
    Art.blob(ctx, 0, r * 0.75, r * 1.2, r * 0.35, '#4a8a2a');
    ctx.globalAlpha = 1;
    // The lashing tendril, reaching on the wind-up.
    ctx.strokeStyle = s.dark; ctx.lineWidth = r * 0.22; ctx.lineCap = 'round';
    const reach = r * (0.9 + k * 1.4);
    ctx.beginPath(); ctx.moveTo(r * 0.3, 0);
    ctx.quadraticCurveTo(reach * 0.6, -r * (0.6 + Math.sin(t * 3) * 0.2), reach, r * 0.1);
    ctx.stroke();
    ctx.strokeStyle = '#a8e070'; ctx.lineWidth = r * 0.1; ctx.stroke();
    // The mass: three lobes heaving out of step.
    for (let i = 0; i < 3; i++) {
      const h = Math.sin(t * 2 + i * 2.1) * r * 0.06;
      Art.blob(ctx, (i - 1) * r * 0.45, -r * 0.15 - (i === 1 ? r * 0.3 : 0) + h, r * (0.6 + (i === 1 ? 0.2 : 0)) + h, r * (0.62 + (i === 1 ? 0.2 : 0)), body);
    }
    // Pustules, glowing brighter while it regrows.
    const glow = e.regrowing ? 0.6 + Math.sin(t * 8) * 0.3 : 0.35;
    ctx.globalAlpha = glow;
    for (const [x, y, z] of Art.torso.VAT_PUSTULES) Art.blob(ctx, x * r, y * r, z * r, z * r, '#e8ffb0');
    ctx.globalAlpha = 1;
    // Eyes, scattered.
    for (const [x, y] of Art.torso.VAT_EYES) {
      Art.blob(ctx, x * r, y * r, r * 0.1, r * 0.08, '#f4f0c8');
      Art.blob(ctx, x * r + r * 0.02, y * r, r * 0.04, r * 0.05, e.aggro ? '#c8301e' : '#2a2a1a');
    }
    // Hoses still hanging off it, and the shards of its vat.
    ctx.strokeStyle = '#3a3f46'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-r * 0.5, -r * 0.7); ctx.quadraticCurveTo(-r * 0.9, -r * 1.4, -r * 0.4, -r * 1.6); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(r * 0.2, -r * 0.9); ctx.quadraticCurveTo(r * 0.5, -r * 1.5, r * 0.9, -r * 1.3); ctx.stroke();
    ctx.fillStyle = 'rgba(190,230,240,.45)';
    for (const [x, y] of [[-1.1, 0.4], [1.0, 0.5], [-0.8, 0.8]]) {
      ctx.beginPath(); ctx.moveTo(x * r, y * r); ctx.lineTo(x * r + r * 0.12, y * r - r * 0.45); ctx.lineTo(x * r + r * 0.22, y * r); ctx.closePath(); ctx.fill();
    }
  },

  // EXO-7: a walking prototype on the rig — autocannon arm forward, a
  // servo fist, a missile pod on the shoulder, vents glowing with its heat.
  exo(ctx, e, s) {
    const r = s.r, F = Art.fig;
    F.begin(ctx, e, s, Art.figs.exo, '#5a5a48', '#3a3a30', '#4a4a3c');
    if (e.ventT > 0) F.st.crouch += r * 0.12;         // slumped, shut down
    F.body();
    const k = s.pose.tell;
    F.hold(1, r * (0.75 + k * 0.25), -r * 0.05);
    F.hold(0, r * (0.25 + k * 0.45), r * 0.25 - r * k * 0.3);
    F.draw(ctx, e, s, Art.torso.exo);
    // The autocannon on the near arm.
    const L = F.R.arm[1];
    ctx.fillStyle = e.flash > 0 ? '#ffffff' : '#2a2c30';
    ctx.fillRect(L.ex - r * 0.1, L.ey - r * 0.16, r * 0.75, r * 0.32);
    ctx.fillStyle = '#16181c';
    ctx.fillRect(L.ex + r * 0.6, L.ey - r * 0.1, r * 0.35, r * 0.08);
    ctx.fillRect(L.ex + r * 0.6, L.ey + r * 0.02, r * 0.35, r * 0.08);
    F.fist(ctx, 1, '#3a3a30');
  },
});

Object.assign(Art.torso, {
  ravager(ctx, e, s) {
    const r = s.r, t = s.time;
    const mad = !!e.berserk;
    // A barrel of muscle in the rags of a uniform.
    Art.blob(ctx, 0, -r * 0.15, r * 0.85, r * 0.8, mad ? '#d04a3a' : s.body);
    ctx.fillStyle = '#3a4228';
    ctx.fillRect(-r * 0.6, r * 0.2, r * 1.2, r * 0.45);
    ctx.fillStyle = '#26281a';
    ctx.fillRect(-r * 0.6, r * 0.2, r * 1.2, r * 0.08);
    // Veins that fill with the rage.
    const rage = mad ? 1 : (e.rage || 0) / MB4.rageMax;
    ctx.strokeStyle = `rgba(255,${mad ? 60 : 120},60,${0.25 + rage * 0.7})`;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-r * 0.5, -r * 0.6); ctx.lineTo(-r * 0.2, -r * 0.2); ctx.lineTo(-r * 0.35, r * 0.1);
    ctx.moveTo(r * 0.45, -r * 0.55); ctx.lineTo(r * 0.15, -r * 0.15); ctx.lineTo(r * 0.3, r * 0.15);
    ctx.stroke();
    // Bone spurs through the shoulders, and a small head sunk between them.
    ctx.fillStyle = '#e8dcc4';
    for (const x of [-0.7, -0.5, 0.5, 0.7]) {
      ctx.beginPath(); ctx.moveTo(x * r - r * 0.06, -r * 0.7); ctx.lineTo(x * r, -r * 1.05); ctx.lineTo(x * r + r * 0.06, -r * 0.7); ctx.closePath(); ctx.fill();
    }
    Art.blob(ctx, r * 0.05, -r * 0.92, r * 0.3, r * 0.28, mad ? '#c03a2a' : s.body);
    Art.eyes(ctx, r * 0.12, -r * 0.98, 3.5, 3.5, mad ? '#ffd479' : '#ff6b52');
    if (mad) {
      // Steam rising off it.
      ctx.fillStyle = 'rgba(255,220,200,.35)';
      for (let i = 0; i < 4; i++) {
        const k = (t * 0.9 + i / 4) % 1;
        Art.blob(ctx, Math.sin(i * 2.1 + t) * r * 0.5, -r * (1.0 + k * 0.8), r * 0.12 * (1 + k), r * 0.1 * (1 + k), 'rgba(255,220,200,.3)');
      }
    }
  },

  warlord(ctx, e, s) {
    const r = s.r;
    // A greatcoat, the belt across it, medals that outlived him.
    ctx.fillStyle = '#3a4228';
    ctx.fillRect(-r * 0.55, -r * 0.8, r * 1.1, r * 1.5);
    ctx.fillStyle = '#2a3018';
    ctx.fillRect(-r * 0.05, -r * 0.8, r * 0.1, r * 1.5);
    ctx.strokeStyle = '#5a3a1a'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-r * 0.5, -r * 0.7); ctx.lineTo(r * 0.5, r * 0.25); ctx.stroke();
    ctx.fillStyle = '#c8a040';
    for (let i = 0; i < 3; i++) ctx.fillRect(r * 0.15 + i * r * 0.1, -r * 0.55, r * 0.07, r * 0.14);
    ctx.fillStyle = '#b03a2f'; ctx.fillRect(r * 0.15, -r * 0.62, r * 0.27, r * 0.05);
    // Grey-green face, one eye still burning, the peaked cap.
    Art.blob(ctx, 0, -r * 1.02, r * 0.32, r * 0.34, s.body);
    Art.eyes(ctx, r * 0.1, -r * 1.06, 3.5, 3, '#ffd479');
    ctx.fillStyle = '#2a3018';
    ctx.fillRect(-r * 0.38, -r * 1.36, r * 0.76, r * 0.2);
    ctx.fillRect(-r * 0.1, -r * 1.2, r * 0.6, r * 0.07);                         // peak
    ctx.fillStyle = '#c8a040';
    Art.star(ctx, 0, -r * 1.27, r * 0.08);
  },

  exo(ctx, e, s) {
    const r = s.r, t = s.time;
    // Armoured frame, a cockpit window, the missile pod on the shoulder.
    ctx.fillStyle = e.flash > 0 ? '#ffffff' : s.body;
    ctx.beginPath();
    ctx.moveTo(-r * 0.75, r * 0.45); ctx.lineTo(-r * 0.7, -r * 0.8);
    ctx.lineTo(r * 0.7, -r * 0.8); ctx.lineTo(r * 0.75, r * 0.45);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = s.dark;
    for (let i = 0; i < 3; i++) ctx.fillRect(-r * 0.6 + i * r * 0.45, r * 0.3, r * 0.3, r * 0.08);   // hazard stripes
    ctx.fillStyle = '#1a2a30';
    ctx.fillRect(-r * 0.35, -r * 0.65, r * 0.7, r * 0.42);                                  // cockpit
    ctx.fillStyle = e.ventT > 0 ? '#3a4a50' : `rgba(143,212,255,${0.5 + Math.sin(t * 4) * 0.2})`;
    ctx.fillRect(-r * 0.3, -r * 0.6, r * 0.6, r * 0.14);
    ctx.fillStyle = '#4a4a3c';
    ctx.fillRect(-r * 0.85, -r * 1.2, r * 0.6, r * 0.45);                                  // missile pod
    ctx.fillStyle = '#16181c';
    for (let i = 0; i < 4; i++) ctx.fillRect(-r * 0.8 + (i % 2) * r * 0.28, -r * 1.15 + Math.floor(i / 2) * r * 0.2, r * 0.18, r * 0.14);
    // Heat vents, cold blue to white-hot.
    const h = e.ventT > 0 ? 1 : U.clamp((e.heat || 0) / MB4.heatMax, 0, 1);
    ctx.fillStyle = `rgb(${Math.round(80 + h * 175)},${Math.round(120 + h * 20)},${Math.round(160 - h * 120)})`;
    ctx.shadowBlur = 6 + h * 14; ctx.shadowColor = ctx.fillStyle;
    for (let i = 0; i < 3; i++) ctx.fillRect(r * 0.3 + i * r * 0.13, -r * 1.0, r * 0.08, r * 0.25);
    ctx.shadowBlur = 0;
  },

  VAT_PUSTULES: [[-0.5, -0.3, 0.09], [0.35, -0.55, 0.11], [0.6, 0.0, 0.08], [-0.15, 0.15, 0.07], [0.1, -0.85, 0.07]],
  VAT_EYES: [[0.25, -0.35], [0.05, -0.6], [-0.35, -0.5], [0.5, -0.2], [-0.6, -0.05]],
});

/* Under the bodies: the Gunship's searchlight, which reddens as its lock
   closes, and the gold ring under each of Major Grave's squad. */
(function () {
  const before = Art.underlay;
  Art.underlay = function (ctx, game) {
    if (before) before(ctx, game);
    for (const e of game.enemies) {
      if (e.dead) continue;
      if (e.type === 'gunship' && e.aggro && e.lightA !== undefined) {
        const k = e.lockCd > 0 ? 0 : U.clamp(e.lock / MB4.lockTime, 0, 1);
        ctx.save();
        ctx.translate(e.x, e.y);
        ctx.rotate(e.lightA);
        ctx.globalAlpha = e.lockCd > 0 ? 0.06 : 0.12 + k * 0.18;
        ctx.fillStyle = k > 0.5 ? '#ff6b52' : '#fff6d8';
        ctx.beginPath(); ctx.moveTo(0, 0);
        ctx.arc(0, 0, MB4.lightLen, -MB4.lightHalf, MB4.lightHalf);
        ctx.closePath(); ctx.fill();
        ctx.restore();
        if (k > 0) {
          // The lock closing on you: brackets that tighten.
          const p = game.player, rr = 40 - k * 18;
          ctx.save();
          ctx.strokeStyle = '#ff3b1f'; ctx.lineWidth = 2; ctx.globalAlpha = 0.5 + k * 0.5;
          for (let i = 0; i < 4; i++) {
            const a = i * Math.PI / 2 + Math.PI / 4;
            ctx.beginPath(); ctx.arc(p.x, p.y, rr, a - 0.35, a + 0.35); ctx.stroke();
          }
          ctx.restore();
        }
      } else if (e.summoner && e.summoner.type === 'warlord' && !e.summoner.dead) {
        ctx.save();
        ctx.strokeStyle = '#ffd479'; ctx.lineWidth = 2; ctx.globalAlpha = 0.6;
        ctx.setLineDash([6, 4]);
        ctx.beginPath(); ctx.ellipse(e.x, e.y + e.radius * 0.8, e.radius * 1.1, e.radius * 0.45, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }
    }
  };
})();

/* On the floor: the late yards' markings (Dungeon.placeLateYards) — the
   helipad's pad, the test range's hazard border and targets, and the decon
   vats' glowing tanks — each with its name stencilled on. */
Art.floorlay = function (ctx, game) {
  const d = game.dungeon;
  for (const y of d.yards || []) {
    const room = y.room;
    const x0 = room.x * TILE, y0 = room.y * TILE, w = room.w * TILE, h = room.h * TILE;
    if (x0 > game.cam.x + game.vw || x0 + w < game.cam.x || y0 > game.cam.y + game.vh || y0 + h < game.cam.y) continue;
    const cx = room.wx, cy = room.wy, t = game.time;
    ctx.save();
    if (y.theme === 'helipad') {
      ctx.strokeStyle = 'rgba(240,230,200,.35)'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.arc(cx, cy, TILE * 3.6, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = 'rgba(240,230,200,.3)';
      ctx.fillRect(cx - TILE * 1.3, cy - TILE * 1.4, TILE * 0.5, TILE * 2.8);
      ctx.fillRect(cx + TILE * 0.8, cy - TILE * 1.4, TILE * 0.5, TILE * 2.8);
      ctx.fillRect(cx - TILE * 0.8, cy - TILE * 0.22, TILE * 1.6, TILE * 0.44);
      for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4;
        ctx.fillStyle = Math.sin(t * 3 + i * 0.8) > 0.3 ? 'rgba(255,214,120,.85)' : 'rgba(120,100,60,.5)';
        ctx.beginPath(); ctx.arc(cx + Math.cos(a) * TILE * 4.2, cy + Math.sin(a) * TILE * 4.2, 4, 0, Math.PI * 2); ctx.fill();
      }
    } else if (y.theme === 'range') {
      // A hazard border round the yard, and target rings on the floor.
      ctx.save();
      ctx.beginPath(); ctx.rect(x0, y0, w, h); ctx.rect(x0 + 16, y0 + 16, w - 32, h - 32); ctx.clip('evenodd');
      ctx.fillStyle = 'rgba(30,28,20,.45)'; ctx.fillRect(x0, y0, w, h);
      ctx.fillStyle = 'rgba(232,200,60,.45)';
      for (let k = -h; k < w; k += 28) {
        ctx.beginPath(); ctx.moveTo(x0 + k, y0); ctx.lineTo(x0 + k + 14, y0); ctx.lineTo(x0 + k + 14 + h, y0 + h); ctx.lineTo(x0 + k + h, y0 + h); ctx.closePath(); ctx.fill();
      }
      ctx.restore();
      ctx.strokeStyle = 'rgba(232,200,60,.3)'; ctx.lineWidth = 4;
      for (const [fx, fy] of [[0.25, 0.3], [0.75, 0.7]]) {
        for (const rr of [0.6, 1.3]) { ctx.beginPath(); ctx.arc(x0 + w * fx, y0 + h * fy, TILE * rr, 0, Math.PI * 2); ctx.stroke(); }
      }
    } else if (y.theme === 'vats') {
      // The flooded tanks glow; a steel rim round each.
      for (let ty = room.y; ty < room.y + room.h; ty++) {
        for (let tx = room.x; tx < room.x + room.w; tx++) {
          if (d.at(tx, ty) !== T.WATER) continue;
          const sh = Math.sin(t * 2 + tx * 0.9 + ty * 0.6) * 0.5 + 0.5;
          ctx.fillStyle = `rgba(140,255,90,${0.16 + sh * 0.12})`;
          ctx.fillRect(tx * TILE, ty * TILE, TILE, TILE);
        }
      }
      ctx.strokeStyle = 'rgba(150,160,170,.6)'; ctx.lineWidth = 5;
      for (const v of room.vats || []) {
        ctx.beginPath(); ctx.arc((v.x + 0.5) * TILE, (v.y + 0.5) * TILE, (v.r + 0.6) * TILE, 0, Math.PI * 2); ctx.stroke();
      }
    }
    // The yard's name, stencilled near the top.
    ctx.font = 'bold 22px system-ui';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = y.theme === 'vats' ? 'rgba(180,255,140,.28)' : 'rgba(240,220,160,.3)';
    ctx.fillText(y.label, cx, y0 + TILE * 1.4);
    ctx.restore();
  }
};
