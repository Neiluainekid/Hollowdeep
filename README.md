# Hollowdeep

An open-world action game set in a single continuous dungeon. You start by picking
**one** weapon, and that choice *is* your class — there is no separate class menu, and
you cannot carry both.

| Weapon | Class | Identity |
|---|---|---|
| **Wooden Sword** | **Melee** | 140 HP, 15% damage reduction, wide arcing swings that hit everything in reach, a charged **Cleave** that stuns and throws, an i-frame **Dash**, and health restored on every kill. |
| **Slingshot** | **Ranger** | 85 HP, fastest movement, rapid self-refilling pebbles, a charged **Piercing Shot** that skewers a whole line, an i-frame **Roll**, and up to +45% bonus damage the further away the target is. |
| **Riot Shield** | **Tanker** | 200 HP and the slowest legs in the deep. Bracing raises the shield, which turns **red attacks blue** — nothing is unblockable to you. Brace into a **Heavy Dash** or a **Heavy Slam**. Upgrades to the **Spiky Shield** in Sarapolis. |
| **Bone Staff** | **Necromancer** | 100 HP and a mana pool. RMB raises whichever servant is on your wheel, four standing at once. |
| **Wooden Staff** | **Mage** | 82 HP, the thinnest skin in the deep, and four elements on a wheel — eight spells in total: homing meteor showers, plant turrets, an ice barrage and tornadoes that merge. |
| **Bare Fists** | **Ninja** | 85 HP and quick alternating jabs. A **Smoke Bomb** leaves enemies dizzy enough to attack each other, and **Ambush Mode** makes you unseen — strike from hiding for a guaranteed **100-damage critical**, or charge a **Flash Slash** that cuts down 5–10 enemies at once. |

The six share almost nothing: separate stat lines, separate resources, separate
level-up perk pools (8 shared boons + 6 exclusive to most classes), and each has
its own Forgotten Shrine boons.

*Developed by Neil Uaine.* It's downloadable on mobile/pc — see
[Install it as an app](#on-a-phone-or-tablet).

## Update 5.0 — Animations and Representation

### Animations

- **Every class now has two arms and two legs.** The player is built on a
  new four-limb rig: each arm and leg bends at the elbow or knee, so the
  motion is smoother than the old body-and-head sprite.
- **Walking:** the legs stride with the feet planted on the ground while the
  body bobs over them, and the free arm swings against its leg. Standing
  still, the shoulders rise and fall with a slow breath.
- **Weapons sit in the hands.** The sword, slingshot (and rifles), shield
  and staffs are held in the front hand, and the other hand joins in where
  it should: on the second blade of the Double Sword, on the slingshot
  pouch or the rifle's foregrip, on the back of the shield while bracing.
- **Attacking:** the sword arm follows the arc of the swing, the slingshot
  pouch is released on each shot and drawn back again, the Riot Shield
  punches out on a bash, the staff lifts and the off hand pushes the spell
  out on a cast, and the Ninja jabs alternate between the two fists, each
  on its own arm.
- **Charging a heavy:** the body coils back with the feet set — the sword
  drawn back over the shoulder, the pouch pulled all the way, the staff
  raised high — and at full charge it trembles with a glow in the hand.
- **Blocking (Tanker):** bracing plants a wide, low stance with both hands
  behind the shield.
- **Parrying:** pressing parry snaps up a guard (the blade held upright,
  fists crossed, shield forward); landing one plays a quick riposte — a cut,
  a thrust or a jab — with a flash in the hand.
- Facing left mirrors the body as before. Nothing about combat changed: the
  poses read the same swing, charge and parry timings the game uses, so
  hitboxes and windows are exactly as they were. Blitz afterimages and the
  Frostbite haze still draw over the new body.
- **Everyone else has four limbs too.** Every companion, every humanoid or
  legged enemy, the minibosses and the humanoid bosses are on the same rig:
  they walk with planted feet at the pace they actually move, breathe
  standing still, coil back on the wind-up, step into the blow and settle
  on recovery. Hands sit on what they hold — the Bone Archer's bow and
  string, the Sentinel's crossbow, the Lancer's lance, the Ironclad's and
  Riot Zombie's shield (the hand behind it), rifles, the Machine Gunner's
  gun, the Grenadier's raised grenade, the Hex Knight's blade, Gail's chain
  fist, Galor's axes, Thrall's pitchfork, Judgement's hammer. The Revenant's
  blades are now held in its hands and scissor open with its arms. The
  Grave Hound and the Zombie K9 trot on four legs. Day-ZEE zombies shamble
  with arms reaching (further on the wind-up), the Ember Imp's legs dangle
  and kick as it flies, and the Divine Luminescence reaches out with arms
  of light.
- **Companions:** walk, strike and use their skills in pose — the Disgraced
  One jabs and guards, Switcher's hands meet on the clap, the Ember Knight
  cuts (and spins the blade on the Flame Wheel), the Glass Saint raises
  both hands with the halo flaring on the Mirror Ward, Field Medic Ross
  aims her pistol (kicking on each shot) and kneels to Patch Up, and Sgt.
  Holloway shoulders his rifle and puts the radio to his ear for the
  airstrike. John Space keeps his own look: hands in his pockets until a
  fight, then alternating jabs on the Orbit Combo, the arm thrown full on
  the Space Punch, fists up on the uppercut, the Gravity Well and the
  Meteor Drop; his afterimages are his silhouette. A companion who puts on
  the Cursed Totem now looks like the companion it was, in the totem's red.
- **Blobs and machines keep their silhouettes** — Cave Slimes, Dusk Bats,
  Bile Spitters, Rot Mortars, Hollow Wraiths, Tridon's Curse, Spore Puffers, the Chest Mimic, Sun
  Minions, the Cop Cruiser, the Battle Tank, the Battleship, the Brood
  Mother, the Sun God and the Forest Guardian — but move more smoothly: they
  breathe and bounce on each step, ease out of recovery with a wobble, and
  the Brood Mother scuttles at the pace it moves. Thrall's dragon rises on
  each wingbeat.
- **Boss parry:** parry a boss's or miniboss's gold HEAVY and it is thrown
  back on its heels for the whole rhythm break, flinching with a white burst
  on every beat you land (and once more when the punish hits), then sags into
  its stagger. Any staggered enemy rocks back the same way, less far.
- **Shrines:** runes orbit every shrine — racing while a red, corrupted or
  purple shrine is awake. Waking one sends up a flare; using a Forgotten,
  class or yellow shrine flares, and breaking a red, corrupted or purple one
  bursts it into shards.
- Attack tells read exactly as before: every weapon still moves by the same
  wind-up numbers, the warning rings and colours are untouched, and nothing
  in combat changed.

### Companions

- **Modifiers finally affect companions.** Each companion has its own
  **Modifier** slot, like your fifth slot. Put a modifier on them in the
  inventory (the card says *their hits and shots carry it*) and every hit
  they land — strikes, skills and shots — applies the same effect your
  weapon would: burn, frost, chain lightning, poison, bleed, hex or chaos.
- **Companions take damage.** Enemies now go for them the way they go for a
  Bone Brute — a companion standing nearer than you draws the attack — and
  enemy shots and shells hit them.
- **Downed, not dead.** At 0 HP a companion goes down where it stands,
  greyed out with a pulsing green cross, and keeps its gear. Enemies ignore
  the body. **Hold `SPACE` beside it for 4 seconds** to stand it back up at
  30% health (a gold ring fills; let go or step away and it starts over). A
  tap is still a parry — the revive only starts after a quarter-second
  hold. On touch, **hold USE** (it reads *REVIVE* beside a body) or PARRY.
  **Drinking from a fountain revives** every downed companion at full
  health. A downed companion stays down through a save, and the next stage
  sends it home with its gear like the others.
- **They dodge.** Companions read the same tells you do: a wind-up aimed at
  them, a red or gold attack about to land on them, a shot or a shell on
  its way. They sidestep with a short dash, a moment of invulnerability and
  a faint afterimage (and a *DODGE*), once every 2.5 seconds each. The
  parry-ring dodge chance still works on top.
- **They fight smarter.** They go first for whatever is attacking them or
  you, stay on their target, circle it between blows instead of standing in
  front of it, and the shooters sidle while they wait to fire and back off
  further when they are hurt.
- **The party bar.** Under your own bars, each companion has a small health
  bar with its icon (its colour and initial). A downed one goes grey with a
  green cross, and the bar fills gold while you revive it. It works on the
  phone layout too.

### New companions

- **Ten new companions**, each with its own skill, look and lines: four in
  Tripolisis, three in Sarapolis and three in Day-ZEE (the table is under
  [Companions](#companions)).
  - **Tripolisis:** **Brother Ossian**, a tank whose **Bone Bulwark** turns
    everything nearby on him while he shrugs off 60% of the damage; **the
    Grave-Keeper**, who digs up two Thralls with **Raise the Ossuary**;
    **Fen of the Cisterns**, an archer whose **Barbed Volley** puts seven
    arrows through everything in a line; and **Pip the Mossling**, whose
    **Spore Bloom** poisons a crowd and turns it on itself.
  - **Sarapolis:** **Rusk, the Slag Golem**, a bruiser whose **Molten
    Charge** goes through everything in his way and ends in a slam; **Sister
    Verdigris**, a healer whose **Wellspring** heals everyone standing in it;
    and **Shardwing**, who blinks between three enemies with **Shatterstep**,
    cutting the wounded hardest.
  - **Day-ZEE:** **Cpl. Dunn**, whose **Sentry Drop** sets down a gun that
    fires on its own; **Officer Kyte**, whose **Quarantine Foam** sticks a
    crowd to the floor; and **Dockhand Lou**, a tank whose **Anchor Hook**
    drags an enemy (usually the one on you) to him, stunned.
- They do everything the others do: level up, wear gear (Modifier included),
  talk, dodge, go down and get revived, and show in the party bar.
- **At most 5 cages per map.** Each map draws its caged companions from the
  two every stage has plus its own (six to choose from in Tripolisis, seven
  in Sarapolis and Day-ZEE), so a run never meets more than five caged
  companions on one map and each run meets a different five. John Space is
  not caged and does not count. A run saved before 5.0 keeps every cage it
  already had, and its maps are topped up to five with the new ones.

### Grumpy Joe

- **A secret companion for Day-ZEE, in John Space's place.** John Space no
  longer appears in Day-ZEE. Instead, break every red shrine, then all three
  **purple shrines**, and kill the three minibosses they wake: a couple of
  seconds after the last one falls, **Grumpy Joe** rides in on a cloud of
  dust where it died, says his piece, and waits. Press **`E`** beside him
  (USE on a phone) and he joins you — no cage, no trial, once per run. He is
  not a cage and does not count towards the five.
- **A fat but fast-firing cowboy: 1000 HP, 100 damage a shot, three shots a
  second** from a revolver he fans the hammer of (levels and gear scale it
  like any companion's).
- **Bodyguard.** He does not chase anything: he plants himself a step out
  from you, between you and whatever is coming, and shoots it from there.
  Enemies within about four tiles of him go for him instead of you (bosses
  and minibosses excepted, as with Brother Ossian's Bulwark).
- **Eagle's Eye** (every 20 s): every enemy in a **10×10-tile square**
  around him is shot at once, **every shot a guaranteed critical** —
  bosses and minibosses included. The square and the tracers flash up when
  he does it.
- He does everything the others do: levels, gear and Modifier, talks (and
  grumbles while he waits), dodges, goes down and gets revived, and shows in
  the party bar as **Y**.
- **Saves.** Whether he has arrived, is waiting (and where) or has joined
  survives a save. A Day-ZEE run saved before this keeps its John Space, and
  Grumpy Joe does not come to that one.

### New enemies

Ten more, each with a rule of its own and its tells on the new rig (or, for
the blobs and the crystal, the soft squash-and-stretch bodies). Blue is still
parry, red is still dodge.

- **Tripolisis:** the **Delve Worm** swims under the floor — untouchable
  while it is down — and erupts where its red ring closes; the **Grave
  Chanter** hangs back and mends the most hurt creature near it (a green
  tether; hitting the Chanter breaks the chant); the **Gloom Ooze** splits
  into two smaller oozes when it dies (its two cores give it away); the
  **Chain Ghoul** throws a hook you have to sidestep — caught, you are
  reeled in and a parryable **rend** follows.
- **Sarapolis:** the **Glass Seer** sweeps a beam through you after a
  dashed warning line; the **Cinder Duelist** fences in strings — thrust,
  riposte, flèche (blue, blue, red) — and a parried thrust ends the string;
  the **Slag Hulk** leaps onto a marked spot, cannot be hit in the air, and
  leaves the floor molten.
- **Day-ZEE:** the **Sapper** tosses mines that arm, blink and go off when
  anything comes near (shoot one to set it off safely; three at most); the
  **Incinerator** holds a cone of fire that turns after you, its fuel tank
  on its back takes double damage and goes up a beat after it falls; the
  **Screamer**'s shriek frenzies every other zombie that hears it for 6
  seconds.
- They come elite, scale with Hard Mode, carry your modifiers' effects like
  any enemy, go for companions, fall for the Ninja's smoke and the Bone
  Brute's taunt, and pay out XP, gold and drops (a Sapper's mines pay
  nothing). See [The bestiary](#the-bestiary) for each kit.
- **Saves:** a run saved in 4.x or 5.0 loads as before — the dungeon, its
  props and its rooms are unchanged; only which enemies wake in a room you
  have not cleared yet can differ.

### New minibosses

Five more answer the **corrupted shrines** of Tripolisis and Sarapolis, so a
corrupted shrine there now wakes one of eight instead of three (the purple
shrines' pools are unchanged; Day-ZEE's is below). Each follows the miniboss rules —
50,000 HP, too heavy to knock back, root, fling, freeze or execute, only the
gold HEAVY parries, into the rhythm break — strings light moves into a
telegraphed HEAVY, and has one thing of its own:

- **Glass Matriarch** — *Queen of the Glass Waste*. **Prism Ward:** at each
  new phase a ward of glass panes turns about her for 8 s; it lets through
  only 15% of each blow and throws a ring of shards every couple of seconds.
  **Parrying her HEAVY shatters it.**
- **Cistern Leviathan** — *What the Cisterns Weep For*. **Submerge:** it dives
  under the floor (nothing reaches it there, only ripples and a fin show) and
  **breaches beneath you as a HEAVY** — parry it as it comes up.
- **Forgemaster** — *Keeper of the Last Anvil*. **The forge overflows:**
  molten eruptions are marked around you every few seconds — more of them,
  more often, each phase — and leave the floor burning.
- **Mycelid Queen** — *Mother of the Rot*. **Mycelial link:** while any Spore
  Puffer she raised is alive she takes only 40% damage; a tether runs to
  each one. Kill the brood first. She also floods the room with a **Spore
  Tide** that only a few clear pools escape.
- **Ashen Headsman** — *The Sentence Never Served*. **At half health the
  hood burns away:** a second kit, faster, and his **Execution** steps out
  of the ash at your side before the axe comes down.
- Each has an intro line when the shrine wakes it, a line on each new
  phase, now and then before a HEAVY, and one as it falls. They pay out like
  the other corrupted-shrine minibosses, take modifiers' effects, scale with
  Hard Mode, and their marked ground attacks catch companions as well as you.
- **Saves.** A run saved before this keeps rolling its corrupted shrines from
  the old three, so nothing it rolled changes; the dungeon, its props and
  their indices are untouched either way.

Five more are **Day-ZEE's**. Two answer its corrupted shrines alongside the
Abomination (a corrupted shrine there now wakes the Abomination or one of
these two most of the time, the Colossus or the Hex Knight now and then);
three hold **yards of their own**, like the Battle Tank's motor pool and the
Battleship's dry dock, and each of those drops a **unique accessory** no
peddler sells — kill a second one and it pays 1500 coins instead. Same
miniboss rules, same light-into-HEAVY strings, one thing of its own each:

- **The Ravager** — *Failed Super-Soldier* (corrupted shrines). **Adrenal
  rage:** every blow it takes fills it (its veins show how full); full, it
  goes **BERSERK** for 7 s, faster in foot and fist. **Parrying its HEAVY
  drains the rage.** Leaps, hurls concrete, pounds out shockwaves.
- **Major Grave** — *Commanding Officer, Deceased* (corrupted shrines).
  **Chain of command:** he calls a squad (infected grunts, riot zombies,
  machine gunners — a gold ring under each), then gives it orders every few
  seconds: **FIX BAYONETS!** (they frenzy) and **SUPPRESSING FIRE!** (they all
  fire on you). No squad left: he calls in **reinforcements**. Kill the squad,
  then the officer. Saber, sidearm, a walking artillery carpet.
- **Gunship** — *Black Widow, Still Flying* — on the **helipad** (Motor Pool
  or the Barracks). **Searchlight:** the light turns after you; stand in it
  and you are **LOCKED ON** (the brackets close on you) and a homing rocket
  salvo follows. Chain gun, rockets, strafing runs, napalm, rotor wash if you
  crowd it, a **Hellfire** and a **dive** as its HEAVIES. Drops *Gunship
  Pilot's Wings*.
- **The Vatborn** — *What Grew in Tank Nine* — in the **decon vats** of the
  Quarantine Zone. **Regrowth:** it heals while it stands in liquid, and at
  each new phase it sinks back into its vat — draw it out to finish it. Acid
  spit, toxic bursts, acid rain, a lashing tendril, **engulf**. Drops the
  *Vat Catalyst*.
- **EXO-7** — *Project Juggernaut* — on **Test Range 7** (Dry Dock or Command
  Bunker). **Heat:** every move heats the suit, a parried HEAVY most of all;
  overheated, it **vents** (a marked blast around it) and stands shut down for
  3.5 s taking 50% more. Servo punches, autocannon, micro-missiles, a flamer,
  a railgun, jump jets, **overload** and **ram**. Drops the *EXO-7 Servo
  Frame*.
- The yards are marked on the floor — the pad, the hazard-striped range, the
  glowing vats — with their names stencilled on. The three greet you when
  they first see you; all five have lines on each phase, before a HEAVY and
  as they fall.
- **Saves.** A run saved before this keeps Day-ZEE's old corrupted-shrine pool
  and has no new yards, so it loads exactly as it was. In a new run the yards
  are chosen after everything else on their own seeded stream and add no
  props, so every prop keeps its index.

### Tanker

- **Ricochet is gone for good.** The Riot Shield's Brace Mode wheel now holds
  just **Heavy Dash** and **Heavy Slam**; the rolling dash, its bounce bar and
  the missed-ricochet stamina penalty are removed. The **Pinball Wizard**
  shrine boon, which only sped up that bar, is removed with it, and
  **Juggernaut** now names only the two heavies it boosts.
- **10% faster:** Tanker movement speed **118 → 130**. Still the slowest
  class in the deep.
- Old saves still load: a run saved in Ricochet mode resumes in **Heavy
  Dash**, and a Pinball Wizard boon taken before 5.0 is simply dropped.
- Not to be confused with the Ranger's **Ricochet** pebble perk, which still
  bounces exactly as before.

### Mage

- **The Blizzard finally has a price: Frostbite.** Cast it again and again
  and the cold turns on you. Each Blizzard cast **less than 8 seconds** after
  the one before adds to a chain:
  - **2nd in a row:** a warning — *FROSTBITE BUILDING* over your head and a
    status tag under the bars counting down until the chain resets.
  - **3rd in a row:** **Frostbite** — you lose **half your current health**
    (it can never take your last point, so it never kills) and move **24%
    slower for 6 seconds**, with a blue frost haze on the Mage and a
    *FROSTBITE* status tag. The chain then starts over.
  - Wait **8 seconds** between Blizzards and the chain resets — no penalty.
- The Ice element's description in the element wheel now says so. Works the
  same with the keyboard, mouse and touch controls; other classes are
  unaffected.

### Ninja

- **Blitz**, a third mode on top of either stance (Open Fists or Ambush
  Mode). **Double-tap `SPACE`** (two taps within 0.3 s) to turn it on, and
  double-tap again to turn it off. On touch, double-tap the **PARRY**
  button. The first tap still parries at once, so nothing is lost.
  - **In Blitz:** **+50% movement speed** and **+10% Fists damage**, with a
    trail of **rainbow afterimages** whenever you move and a *BLITZ* status
    tag under the bars.
  - **The cost:** stamina **does not regenerate**, it **drains 15 per
    second while you move**, and every stamina cost (Shadow Step and the
    rest) is **×1.5** — your stamina burns 1.5× faster.
  - **The crash:** turning Blitz off — or running out of stamina, which ends
    it on its own — takes **90% of your current stamina** away for **2
    seconds** (no regeneration meanwhile; it comes back after), and you take
    **20% more damage** for those 2 seconds. A *BLITZ CRASH* tag counts it
    down. Blitz cannot be restarted until the crash is over.
  - In **Ambush Mode**, bursting into Blitz gives you away once; you hide
    again after the usual quiet 3 seconds, and stay unseen while you blitz.
- The class card, the stance descriptions in the wheel and the opening tip
  mention it. Other classes are unaffected; Space is still just Parry for
  them.

### Forgotten Shrine boons

Twenty more boons only the blue Forgotten Shrines offer — three per class and
two for anyone — so a shrine now picks from 39. As before, every shrine offers
at least one, your class's own first, and a class never sees another class's.

- **Anyone (for your companions)**
  - **Lifeline** — revive a downed companion twice as fast (2 s instead of
    4 s); they stand up with 60% health instead of 30%.
  - **Brothers in Arms** — your companions deal 25% more damage and take 20%
    less.
- **Melee**
  - **Twin Fang** — the Double Sword's slice hits 40% harder and locks your
    dash for 1.5 s instead of 3 s.
  - **Steel Echo** — every successful parry heals 8 health and gives back 15
    more stamina.
  - **Berserker** — +30% damage while you are below half health.
- **Ranger**
  - **Cluster Charge** — the hand grenade blast grows from 5×5 to 7×7 tiles.
  - **Steady Draw** — charged shots and throws take 40% less time to charge
    and hit 30% harder.
  - **Scavenger** — every kill gives back 8 ammo.
- **Tanker** (in Pinball Wizard's place)
  - **Aftershock** — Heavy Slam's shockwave reaches 35% farther.
  - **Battering Ram** — Heavy Dash charges 40% longer, and what it hits is
    stunned for 1.5 s instead of 0.7 s.
  - **Shield Wall** — while braced, every hit that is not unblockable does 30%
    less damage too.
- **Necromancer**
  - **Everlasting** — your minions have 50% more health and last 40% longer.
  - **Death Pact** — whenever one of your minions is destroyed or fades, you
    regain 6 health and 10 mana.
  - **Marrow Bolt** — Bone Bolt hits 60% harder.
- **Mage** (Frostbite and the Meteor Shower)
  - **Winter's Patience** — Frostbite needs 4 Blizzards in a row instead of 3.
  - **Rime Hide** — Frostbite takes a quarter of your health instead of half,
    and slows you for 3 s instead of 6 s.
  - **Meteor Swarm** — the Meteor Shower calls down up to 15 meteors instead
    of 10.
- **Ninja** (Blitz and Flash Slash)
  - **Endless Rush** — Blitz drains 9 stamina a second while you move instead
    of 15.
  - **Soft Landing** — a Blitz crash holds back 45% of your stamina instead of
    90%, for 1 s instead of 2 s.
  - **Thousand Cuts** — Flash Slash is ready again in 5 seconds instead of 9.
- Boons that name exact numbers ("instead of …") are offered once per run; the
  rest can stack like the older shrine boons. Saves keep boons by id, so older
  saves load unchanged.

### Boss openings

Every boss and every miniboss now makes an entrance. The first time a save
meets one of a kind, the world stops for a **~15 second opening**:

- the camera pans from you to it and pushes in while the letterbox bars come
  down and the HUD steps aside;
- it **arrives** — rising out of the floor, dropping in from above, powering
  up where it stands, flickering into being, or (the Gunship) flying in;
- a hit, a flash and a music sting, then its **title card**: what it is
  (boss, miniboss, corrupted- or purple-shrine keeper), its name and epithet;
- it says its lines, typed out under the card;
- it shows off **one signature attack**, fired at an empty patch of floor off
  to one side — the Forest Guardian's vine snare, the Sun God's pillars,
  Judgement's Prejudice, Colonel Zee's airstrike, Thrall's Super-Slam, the
  Battleship's broadside, the Gunship's Hellfire, EXO-7's railgun, and so on;
- then the camera comes back to you and the fight starts.

The eight bosses (Gail & Galor, Thrall and the Divine Luminescence included)
and the Gunship, Battleship and EXO-7 have their own scripts; every other
miniboss gets the same 15 seconds built from its name, epithet, lines and the
heavy that ends its first combo. Later meetings with a type already seen get
the short intro. Minibosses have it too: when a corrupted or purple shrine
wakes its keeper, and when a placed one (the Battle Tank, the Battleship and
the Day-ZEE yards' Gunship, Vatborn and EXO-7) first sees you.

- **SKIP** sits in the top-left corner (inside the top bar), big enough for a
  thumb. A tap anywhere on a touch screen, or `E`, `Space`, `Enter` or `Esc`,
  skips too. The key that skips does nothing else until you let go of it, so
  skipping with `Space` never parries, never starts half of a Ninja's Blitz
  double-tap and never begins a revive.
- Nothing in an opening can hurt you or anyone else: the showcase is drawn,
  not fired. The fight begins with the boss where it stood and its attack
  timers fresh.
- The six Update 4.0 minibosses (Battle Tank, Battleship, Corrupted Colossus,
  Brood Mother, Hex Knight, Abomination) had nothing to say; each now has two
  opening lines.
- Which openings a save has seen is kept in the save. Older saves have seen
  none, so each type plays its full opening once.

### Endless mode

A second way to play, picked on the title screen: **Story** (the three stages,
saved to a slot) or **Endless**. Pick Endless, then any of the six weapons.

- You fight in the **100×100-tile boss arena**, wave after wave. The arena
  wears **Tripolisis** for waves 1–10, **Sarapolis** for 11–20 and **Day-ZEE**
  for 21–30, then goes round again; each new stage hands you that stage's
  weapon, as descending does in a story run.
- **Waves.** Wave *N* brings `6 + 1.5 × N` enemies (at most 36), arriving in
  groups of six, drawn from **every** stage's spawn tables — the newer enemies
  included — with the pool widening a tier every 4 waves. Their threat rises
  one step every 3 waves, and the chance of an elite is `4% + 1.2% × N` (at
  most 50%).
- **Every 5th wave** a **miniboss** joins (any of the sixteen, at 20,000 HP,
  +35% for each later one) with half the usual escort. **Every 10th** a
  **boss** of the current stage (gate or purple path) at 60,000 HP, +50% each
  time, with a quarter of the escort. Each plays its full opening the first
  time a run meets it.
- **After each wave** the coins on the floor fly to you, then you **pick one of
  three upgrades** (from wave 5 on the pick mixes in Forgotten Shrine boons),
  then the **companion shop** opens. Leave it and the next wave comes six
  seconds later.
- **Companions are bought with coins**: **500** for the first, **+250** for
  each one already with you, **five at most**. Every companion is for sale
  except Grumpy Joe and John Space. The shop lists each one's health, how they
  fight and their skill; it refuses (and says why) when you are short or full.
  Bought companions are ordinary companions: they can be downed and revived,
  sit in the party bar and wear gear.
- **The fountain** in the middle of the arena is dry while a wave is on and
  fills again when it ends — **one drink per break**. The Hollow Peddler
  stands beside it and restocks with each new stage.
- The HUD reads **Wave** and **Left** (or the countdown to the next wave), and
  a bar above your abilities counts the wave down; the last few stragglers get
  an arrow.
- **No save.** An Endless run cannot be suspended, and story saves are never
  touched. When you fall the screen shows **"Wave reached N · Best M"**, and the
  best wave for each class is kept and shown on the weapon cards when Endless
  is selected. Hard mode does not apply to Endless.

### Sandbox mode

The third mode on the title screen: **Sandbox**. Pick any of the six weapons
(you can switch later) and you stand in the **empty 100×100-tile arena** — no
waves, no shrines, no save. Press **`B`** (or the **SANDBOX** button: bottom left
on a desktop, beside the icons at the top right by touch) for a side panel with
six sections. Everything in it is read from the game's own tables, so new
companions, enemies, bosses, accessories and boons appear there by themselves.

- **Companions** — summon any of the eighteen beside you (Grumpy Joe and John
  Space included, duplicates allowed); **heal all**, **revive all**, **knock one
  down**, **level up all**, **dismiss all** (their gear goes back to your bag).
- **Enemies & Spawners** — spawn any enemy **×1 / ×5 / ×10**, optionally
  **elite** and/or **hard**, at a chosen strength (threat 0–6), in front of you
  or — with **Place by clicking** — where you click. **Spawners**: pick what one
  emits and how often (1–10 s), then click the floor; each has **Start / Stop**
  and **Remove**, and keeps at most 8 of its own alive. **Freeze all** turns
  every enemy's AI off (and on again); **Kill all** (with loot) or **Clear** (no
  loot).
- **Bosses & Minibosses** — summon any boss (one at a time: a new one replaces
  the last) or any miniboss, with its opening or with **Skip the opening** on;
  set the health of whatever big ones are here to **100 / 75 / 50 / 25 / 10 /
  1%**, or **kill them**.
- **Obstacles** — pick a tool, then click the floor (hold and drag to paint
  tiles; right-click or `Esc` puts it down): **wall**, **pillar / crate**,
  **water**, **rubble**, **brazier**, **burning floor**, **poison puddle**,
  **fountain**, **chest**, and an **eraser**. Burning floor and poison hurt
  **enemies** or **you** (your pick). **Clear everything placed** puts the arena
  back as it was. By touch, a **Place here** button drops it where you aim.
- **Environment & Misc** — the arena's look (**Tripolisis / Sarapolis /
  Day-ZEE**; whatever you placed stays), **darkness** (stage default, daylight,
  dusk, deep dark, pitch black), **music** (any track, or silence), **god
  mode**, **endless stamina**, **endless mana**, **heal me**, **level up**,
  **+1,000 / +10,000 coins**, **any class** on the spot (coins and gear carry
  over; boons and levels do not) and **any weapon tier**, **time scale** (×0.25
  to ×2), **any accessory** (give, or give and wear) and **any boon** your class
  can take.
- **Fun & Stuff** — **giant you**, **tiny you**, **big head**, **a rain of
  Tridon's Curses**, **chaos** (every ordinary enemy dizzy, so they fight each
  other), **knockback ×3**, **disco lights**, **confetti on kills** and **slow
  motion**.
- **Pause** in the panel holds the world while you keep spawning and placing.
  The world otherwise keeps running with the panel open.
- **Nothing is kept.** No run save, no runs, deaths or bosses counted, no
  Endless best. Fall and you get straight back up where you fell.

## Update 4.1 — Mobile Improvements and More Adventures

### Mobile

- **Lock-on with a crosshair.** Without the aim stick you now aim at a
  *locked* target, marked with a spinning red crosshair. The lock sticks
  until that enemy dies or leaves your sight, instead of flicking to
  whatever is nearest every frame. **LOCK** switches to the next target.
  The **⌖** button in the top-right row turns the crosshair (and the sticky
  lock) off and on, and the choice is remembered. Mobile only.
- **Better buttons.** A big **ATTACK** button (hold it to keep hitting your
  locked target — no aim stick needed), labelled buttons with icons that
  name your current move (*Ice Barrage*, *Flash Slash*…), a dark sweep
  showing each cooldown, a **USE** button that lights up only when there is
  something to use, and larger targets all round.
- **The rhythm break on a phone** is no longer four arrow pads. It is one
  big **PARRY** pad: tap it **on the beat** — while the closing ring is
  inside its gold arc — five times (six or seven in later phases). Tap too
  early and the beat is missed. The on-screen PARRY button works too.

### Mage — buffed and revamped

| | Light | Heavy |
|---|---|---|
| **Fire** | Fireball, 30–40 | **Meteor Shower** — a homing meteor locks onto each of up to **10** enemies in sight and follows it down (50 direct, 30 around). Your **dash is locked for 3 seconds** afterwards. |
| **Earth** | **Plant Turret** — plants a turret where you point that shoots the nearest enemy for **25** a hit. **Five** at most; a sixth uproots the oldest. | Earthquake (unchanged) |
| **Ice** | **Ice Barrage** — hold for **20 spikes a second**, **5** damage each, every one chilling | Blizzard (unchanged) |
| **Air** | Gust | **Tornado** — tornadoes drift toward each other and **merge**, climbing the scale **F0 → F1 → F2 → F3**. Each step is bigger, pulls harder and hits harder; an **F3 covers 30×30 tiles**. Cheaper to cast so you can actually stack them. |

### Ninja

In **Ambush Mode** the heavy is now a **Flash Slash** instead of the smoke
bomb. Hold it to **full power** (0.9s) and release: you flash through
**5–10** of the nearest enemies in sight and each takes **one blow that
ends it** — ordinary enemies and elites alike. **Minibosses and bosses are
unaffected.** A partial charge does nothing. 9 second cooldown. (Open Fists
still throws the Smoke Bomb.)

### Dungeons: the arena and the purple shrines

- **Every boss is fought in a 100×100-tile arena.** Opening the gate
  carries you and everyone with you into it. It sits below the map (it
  appears on the world map once you are inside), ringed with braziers and
  pillars for cover.
- **Purple shrines.** When the last red shrine dies, **three purple
  shrines appear** — with big arrows at the screen edge and markers on both
  maps, explored or not. Each one wakes a **miniboss** when you break it.
  Break all three before opening the gate and you get a **harder boss
  fight**. The HUD counts them (`Shrines 5/5 · Purple 1/3`), and the gate
  says when it is **empowered**.

### Purple-shrine bosses

| | Replaces | HP | Kit |
|---|---|---|---|
| **Gail & Galor** — *The Chained Brothers* | the Forest Guardian (Tripolisis) | 150,000 | Two brothers chained together, sharing **one** health bar — hit either. An **Earthquake** across **50×50 tiles** that does a flat **50** (a gold HEAVY, so it can be parried or blocked — but it is fine to just take it), a **spinning lunge** from each of them, boulders, chain lashes and slams |
| **Thrall, King of Tripolisis** — *half man, half demon* | the Sun God (Sarapolis) | 300,000 | Rides a **dragon**: **Dash and Fire** (it rushes you spraying fire and the ground burns for **5 seconds** behind it), **Super-Slam** (it stomps and shockwaves roll out — **dash** through them), fire breath, a tail sweep. In **phase 2 the dragon dies** and Thrall, **enraged**, fights on foot with his pitchfork: jabs, thrown forks, hellfire pillars, flame rings and a burning rush |
| **Divine Luminescence of Death** | Judgement (Sarapolis); Judgement 2.0 in Day-ZEE (750,000 there) | 300,000 | **Harder parries** — the shortest heavy wind-ups of any boss, and a rhythm break with two extra beats and less time for each. **Radiance**: light floods almost the **whole arena**, leaving only a few pools of shadow to stand in. Light lances, a fan of halo beams, crossing beams of judgement, sweeping beams and light pillars |

**Flowery is now the Forest Guardian** (same fight, new name).

### Companions

- **Companions can wear rings — all of them.** Every ring now does
  something on a companion; the ones built around your own mechanics are
  translated (mana and heavy rings become damage, the parry ring becomes a
  dodge chance, thorns hit back at their attackers, the Phoenix Feather
  saves them once, gold rings make their kills pay you more…). The
  inventory card says exactly what a ring will do for whoever you are
  dressing.
- **Over 100 lines of dialogue** (501 in all since 5.0) in `js/dialogue.js`.
  Companions speak in a bubble when they join, when it goes quiet, when a
  fight starts or drags on, on kills, when they are hurt, when *you* are
  low, when they level, when a boss appears, in the arena, after a boss
  falls, at fountains and when you hand them gear.
- **John Space has a real moveset** with new animations instead of one
  dash: **Space Punch** (now with afterimages), the **Orbit Combo** (jab,
  jab, a launching uppercut), a **Gravity Well** that drags a crowd in
  before slamming it, and a **Meteor Drop** that leaps across the room onto
  a target. He picks the right one for the fight. Provoked, he fights with
  a **starfall**, a **comet dash** and a **gravity slam** as well.

### Menu

The title screen says, in the bottom-left corner, that **it's downloadable
on mobile/pc** (it installs as an app — see below).

Saves from 4.0 keep working: the purple shrines and the arena are added
after everything older (the arena as extra rows below the map), so every
existing prop, room and explored tile keeps its index.

## Update 4.0 at a glance

- **A third stage: Day-ZEE.** After Sarapolis the run climbs out of the deep
  into a military base the dead overran — the first stage under open sky:
  roads, yards, sandbags, crates and floodlights, with a grey dusk instead of
  torchlight and ash on the wind. It has its own bestiary (nothing from the
  deep follows you up), two war machines, and two bosses at **500,000 HP**.
  Every class gets a third weapon tier there.
- **Ten new enemies**, all zombie or military: Shambler, Sprinter, Spewer,
  Hazmat Husk, Infected Grunt, Machine Gunner, Grenadier, Riot Zombie, Zombie
  K9 and Sniper (see the bestiary).
- **Two minibosses** — the **Battle Tank** in the motor pool and the
  **Battleship** sitting in a flooded dry dock. 50,000 HP each, and they hit
  hard. Each drops a **unique accessory** that no peddler sells (kill a second
  one and it pays 1500 coins instead).
- **Day-ZEE bosses:** **Colonel Zee**, then **Judgement 2.0** steps out of his
  wreckage. 500,000 HP each.
- **Boss reworks.** Flowery fights with **vines** (eruptions that root you,
  and a cage of them around you), **floral** attacks (petal bursts and fans)
  and a **slam**. The Sun God fires **laser projectiles**, brings down
  **laser pillars**, sweeps a beam, and from phase 2 calls **Sun Minions**
  (10,000 HP, never more than two). Judgement swings and throws **hammers**,
  passes **Prejudice** (crossing beams of judgement that mark you to take 30%
  more damage for 5s), and **slams** — every slam a parryable gold HEAVY.
- **Corrupted shrines** wake a genuine **50,000 HP miniboss** — the Corrupted
  Colossus, the Brood Mother, the Hex Knight, or (in Day-ZEE) the Abomination.
  They pay out accordingly.
- **The Ninja** — a sixth class (see the top table and the wheel below).
- **Tanker Ricochet, reworked:** no more timing window — you mashed M1 to
  fill a bounce bar instead. *(Removed in Update 5.0.)*
- **Mage Ice heavy → Blizzard:** 50 mana, two seconds of storm riding with
  you that slows everything around you and hits it for **200**.
- **Bloat** now explodes across **30×30 tiles** for **1000–5000** per enemy.
- **John Space** keeps his own look once he joins you, and his health bar
  only shows when you are near him.
- **100 more accessories and a fifth slot, the Modifier.** Modifiers change
  what your weapon does to whatever it hits — fire, frost, chain lightning,
  poison, bleeding, hexes, and chaos that turns enemies on each other — for
  **1000–5000** coins. The other new pieces are a military line of armor,
  boots and gauntlets above the old ceiling, and 24 new rings (stamina, mana,
  heavy damage, boss damage, a Phoenix Feather that survives one killing blow
  per map…).
- **Four new companions**, only in the later stages: the **Ember Knight** and
  the **Glass Saint** in Sarapolis, **Field Medic Ross** and **Sgt. Holloway**
  in Day-ZEE.
- **More Forgotten Shrine boons** — three per class plus two for anyone, only
  offered at the blue shrines, which always offer at least one.
- **Music and boss music.** A synthesised soundtrack per stage, plus miniboss,
  boss and final-boss tracks. `M` toggles it (it is remembered), as does the
  pause menu.
- **More sound effects:** gunfire, cannons, lasers, beams, groans, smoke,
  ambushes, blizzards, gavels, coins, level-ups, shrines, a low-health
  heartbeat and more.
- **Hard Mode**, toggled on the title screen: enemies have 60% more health,
  hit 50% harder, attack 15% faster and come in bigger, more elite packs;
  bosses have 50% more health; fountains heal less; the parry window is
  tighter. The HUD says HARD so you never forget.

Saves from 3.0 keep working: the first two maps generate exactly as before
(the new shrines and cages are appended after everything older), and a run
in progress simply carries on.

## Update 3.0 at a glance

- **Inventory (`I`) and shop.** Four gear slots — Armor (defense), Boots
  (speed), Ring (one specific buff), Gauntlets (damage) — on you *and* on each
  companion; the arrow on the right of the inventory flips to their pages.
  100 accessories in all, sold by the Hollow Peddler (`$` on the map) and
  occasionally found in chests. One of them is the **Cursed Totem**.
- **Bosses** now have **100,000 HP** (Tripolisis) and **200,000 HP**
  (Sarapolis), fight in **combos**, and only their gold **HEAVY** attacks can
  be parried. Each gets an intro and lines. Judgement now actually appears
  after the Sun God.
- **John Space** can be provoked with `E` into a two-minute trial with a
  parry-chain mechanic.
- **Six new enemies**, including a cop car that tries to run you over.
- **Companions** level up, have unique skills, wear gear, follow you properly,
  and are limited to one of each kind per dungeon.
- Class reworks: Sword / Double Sword, the 85-second grenade, slingshot
  deflects, Bloat / Bone Brute / Jarona Necklace, Earthquake and Tornado, and
  the Tanker's Ricochet mode (removed in Update 5.0).
- Fixes: red-shrine guardians no longer clip through walls; companions and
  minions no longer get lost; killing a boss that levels you up no longer
  stalls the descent.

### The wheel — `R`

**Every** class now carries a loadout on `R`, not just the casters. **Tap** to cycle
to the next; **hold** to open the wheel, point, and release to pick. Holding
slows time to a quarter speed, so switching mid-fight is a decision rather than
a scramble.

**Necromancer minions** — cap of four at once, the Brute included:

| | Cost | Cooldown | |
|---|---|---|---|
| **Thrall** | 14 | 2s | 10 damage a swing, crumbles after 15 seconds |
| **Bloat** | 22 | 10s | Detonates for **1000–5000** per enemy across a **30×30-tile** area. Summoning it drains **all** your mana for 5s and holds your health at **65%** for 5s (the trimmed health comes back) |
| **Bone Brute** | 40 | 30s | 200 HP, one at a time, enemies attack *it* instead of you, and it **bashes** for 100 |
| **Jarona** | 18 | 2s | A shouted **3-hit bounce combo**. Wear the **Jarona Necklace** (a ring) and every bounce is a **super dash** for 100–200 |

**Melee blades** — `R` swaps between **Sword** (the usual) and **Double Sword**:
slower on your feet, +10 health, and a heavy that **slices straight through**
a line of enemies — after which your dash is locked for 3 seconds.

**Ranger ordnance** — `R` swaps the slingshot for a **Hand Grenade**: one
every **1:25**, a **3 second** visible fuse, and **100–500** damage rolled
separately for every enemy in a **5×5-tile** blast. Slingshot pebbles with the
Ricochet perk also kick off walls, and **dashing into one (or parrying next to
it) deflects it** back out along your aim at 1.9x speed and 1.6x damage.

**Tanker brace modes** — **Heavy Dash** charges forward behind the shield,
trampling a lane; **Heavy Slam** drives it down in a radial shockwave. (A third
mode, Ricochet, was removed in Update 5.0.)

**Ninja stance** — `R` swaps **Open Fists** and **Ambush Mode**. In Ambush
Mode you vanish: enemies lose track of you and wander off (bosses and
minibosses are not fooled). Your first blow from hiding is a guaranteed
**100-damage critical**; attacking gives you away, and three quiet seconds
later you vanish again. The **Smoke Bomb** (RMB, 10 second cooldown) lands
where you aim: everything inside turns dizzy and attacks its own side, and the
cloud poisons lightly. Bosses only cough.

**Mage elements** — each has a light cast and a charged heavy:

| | Light | Heavy |
|---|---|---|
| **Fire** | Fireball, **30–40** | **Meteor Shower** — a homing meteor on each of up to **10** enemies (50 direct, 30 around). Half your mana, and your dash is locked for 3s. |
| **Earth** | **Plant Turret** — shoots the nearest enemy for **25** a hit, five at most | **Earthquake** — 100 damage every 2s to everything in a **10×10-tile** area around you. Drains **all** your mana and holds it at zero for 3s |
| **Ice** | **Ice Barrage** — 20 spikes a second, **5** each, all of them chilling | **Blizzard** — a storm rides with you for 2s: everything around you slowed and hit for **200**. 50 mana. The third Blizzard in a row (under 8s apart) gives you **Frostbite**: half your current health (never the last point) and 24% slower for 6s. |
| **Air** | Gust — flings the weak, shoves the rest | **Tornado** — sets down where you point and roams from enemy to enemy, **10 damage a second** to everything it touches. Tornadoes merge, F0 to **F3** (30×30 tiles) |

Elites and bosses are too heavy to root, fling or blow back, and can never be
frozen by a lucky shard — against them those spells are damage only.

## Running it

No build step, no dependencies. Either open `index.html` directly in a browser, or:

```bash
python3 -m http.server 8123
```

then visit `http://localhost:8123`.

On the title screen choose **Story** (pick a save slot, then a weapon),
**Endless** (just a weapon — no save; see *Endless mode* above) or **Sandbox**
(just a weapon — nothing saved; see *Sandbox mode* above).

## Controls

| | |
|---|---|
| `W A S D` / arrows | Move |
| Mouse | Aim |
| `LMB` (hold to repeat) | Primary attack — Swing / Pebble |
| `RMB` (hold to charge, release) | Heavy attack — Cleave / Piercing Shot |
| `SHIFT` | Dash / Roll — costs energy, grants brief invulnerability |
| `SPACE` | Parry — a short window that negates blue attacks. As the Ninja, **double-tap** to toggle **Blitz**. **Hold** beside a downed companion for 4 s to revive them |
| `R` | Tap to cycle your loadout, hold to pick from the wheel |
| `E` | Interact with chests, fountains, shrines, merchants, the Warden's Gate — and John Space. In Endless's companion shop, `E`, `Enter` or `Esc` starts the next wave |
| `M` | Music on / off |
| `I` | Inventory: your gear, your coins, your companions' gear |
| `TAB` | World map |
| `F` | Fullscreen on / off |
| `ESC` | Pause |
| `B` | Sandbox mode: open / close the sandbox panel. With a tool in hand, click to place, right-click or `Esc` to put it down |

### On a phone or tablet

The game plays in a mobile browser, in **landscape** (hold it upright and it
asks you to turn it). Touch controls appear the moment you touch the screen and
disappear again as soon as you use a mouse or keyboard, so a touchscreen laptop
can use either. On a desktop nothing changes.

| | |
|---|---|
| Left half of the screen | Move — put your thumb down anywhere for a floating stick |
| Right half of the screen | Aim stick — push it to attack that way. Without it, you aim at your **locked target** (red crosshair) |
| **ATTACK** | Hold to keep attacking your locked target — no aim stick needed |
| **HEAVY** | Hold to charge, release to fire; drag while holding to aim it. Shows a cooldown sweep |
| **DASH** · **PARRY** | As the keys. The parry window is 25% wider on touch. As the Ninja, double-tap **PARRY** to toggle **Blitz** |
| **LOCK** | Switch the lock to the next enemy |
| **Ability** (shows your loadout icon) | Tap to cycle, hold and drag to pick from the wheel |
| **USE** | Interact — lights up when there is something to use. The prompt at the bottom of the screen is tappable too. Beside a downed companion it reads **REVIVE**: hold it (or PARRY) for 4 s |
| Top right | Inventory · map · **⌖ lock-on crosshair on/off** · pause · fullscreen. In Sandbox mode, **SANDBOX** beside them opens its panel |
| Rhythm break | One big **PARRY** pad — tap it when the ring is in the gold |

Tap anywhere to skip a boss intro. Starting a run goes fullscreen and locks
landscape where the browser allows it (Android Chrome does; iPhone Safari has
no fullscreen for pages, so add it to the home screen for the best fit). Small
screens also render the world zoomed out a little, so you can still see
attacks coming. Double-tap and pinch zoom are blocked, so a fast double tap
never zooms the page.

**Install it as an app.** Hollowdeep is a PWA: on Android Chrome use *Install
app* (or *Add to Home screen*), on iPhone Safari use *Share → Add to Home
Screen*. It then launches from its own icon, full screen and landscape, with
no browser bars — the best way to play on an iPhone — and it keeps working
offline with the last version you loaded. Online it always fetches the newest
build, so updates arrive as soon as they are pushed. Saves are per browser (and
per installed app), so the phone keeps its own three slots.

**Fullscreen** is a button on the title screen, in the pause menu, and in the
touch controls, or `F` on a keyboard. Where a page cannot go fullscreen (iPhone
Safari) the button is replaced by a hint to add the game to the home screen.

## The red shrines

Five red shrines burn in every map, and the boss gate stays bound until all
five are out. They are placed evenly along the depth ladder rather than at
random, so finishing them means crossing the map instead of sweeping one corner.

Breaking one is a fight, not a fetch. Pressing `E` calls its guardians — four to
seven of them, scaled to the region, with an elite in the mix — and the shrine
only goes dark when the last of them is down. Walk away and it stays lit; the
guardians will still be there when you come back. Each shrine you extinguish
drops a heart and a weapon shard.

**While a shrine fight is live you always know what's left:**

- a **number floating over the shrine** — how many guardians still stand
- a **red diamond above each guardian**, so you can tell them apart from the
  ordinary enemies already in the room
- a **banner at the bottom of the screen** with a progress bar
- **arrows at the screen edge** pointing at any guardian that has wandered out
  of view, plus one back to the shrine itself
- guardians show **larger and in red on the minimap**

The HUD also tracks your overall count (`Shrines: 2/5`), and red shrines show on
both maps in red.

## The bestiary

Twenty-four enemy types in the deep and thirteen more on the surface, each built
around the parry/dodge read. Enemies in the first dungeon, Tripolisis, have
20% less health and damage and turn up elite less often than they used to.

| | Attacks |
|---|---|
| **Cave Slime** | lunge |
| **Dusk Bat** | dart — the tightest parry in the game at 0.3s |
| **Bone Archer** | arrow (parry it back at them) |
| **Bile Spitter** | spit that leaves a burning puddle where it lands |
| **Crossbow Sentinel** | quick bolt · **skewer**, a long-tell piercing shot |
| **Rot Mortar** | lobs shells at where you're standing — the marker is the only warning |
| **Stone Brute** | swipe · **charge** |
| **Revenant** | fast slash on a 1s rhythm · **overhead** |
| **Ironclad** | bash · **crush**. Takes 70% less damage from the front — parry it or get behind it |
| **Hollow Wraith** | homing orb · **rend**, and it walks through walls |
| **Tridon's Curse** | no attacks at all — it runs at you and detonates. A kaboom icon overhead flashes faster as the fuse burns, and killing a lit one only sets it off early |
| **Cop Cruiser** | **run over** — revs with its whole lane painted on the floor, then floors it in a straight line it cannot steer. One sidestep beats it; if it hits a wall it crashes and sits there dazed |
| **Grave Hound** | bite · pounce. Fast, fragile, comes in numbers |
| **Ember Imp** | a fan of three embers — parry the middle one |
| **Spore Puffer** | **puff**, an unblockable ring of spores that leaves the floor poisoned |
| **Chest Mimic** | sits still looking like furniture until you are close. chomp · **gulp** |
| **Phantom Lancer** | blinks out beside you. jab · **thrust**, long and narrow — step sideways, not back |
| **Delve Worm** | *Tripolisis.* bite · **erupt** — it swims under the floor toward you (nothing can hit it down there) and bursts up where its ring closes. Move before the ring touches |
| **Grave Chanter** | *Tripolisis.* hex bolt (parry it back) · **mends** the most hurt creature near it, a green tether while it chants. Hit it and the chant breaks |
| **Gloom Ooze** | *Tripolisis.* slap · **engulf**. Two cores show through it: kill it and it splits into two smaller oozes |
| **Chain Ghoul** | *Tripolisis.* claw · **hook**, whirled overhead and thrown. Caught, you are dragged in, and a **rend** follows — that one you can parry |
| **Glass Seer** | *Sarapolis.* a fan of three shards (parry the middle one) · **refract**, a beam that sweeps through you; the dashed line shows where it starts |
| **Cinder Duelist** | *Sarapolis.* fences in strings: thrust · riposte · **flèche**, long and narrow. Parry the thrust and the rest of the string never comes |
| **Slag Hulk** | *Sarapolis.* smash · **leap** — the marker is where it lands, nothing can hit it in the air, and the floor stays molten |

### Day-ZEE

| | Attacks |
|---|---|
| **Shambler** | bite · **grab** |
| **Sprinter** | claw · leap. Very fast |
| **Spewer** | three gouts of bile, each leaving a burning puddle |
| **Hazmat Husk** | slam · **rupture**, a ring of gas that leaves the floor poisoned |
| **Infected Grunt** | a three-round burst — parry the bullet coming at you · bayonet |
| **Machine Gunner** | a long tracking stream of bullets. Break line of sight |
| **Grenadier** | lobs grenades at where you stand |
| **Riot Zombie** | takes 70% less from the front, like an Ironclad. bash · **shove** |
| **Zombie K9** | bite · maul. Faster than you |
| **Sniper** | **snipe** — the red laser sight is the whole warning. Get off the line |
| **Sapper** | shovel · **mine**, tossed at your feet. A mine arms, blinks, and goes off a moment after anything steps near it — shoot it to set it off from a distance. Three in the ground at most |
| **Incinerator** | bash · **torch**, a cone of fire held for over a second that turns after you and leaves the floor burning. The fuel tank on its back takes double damage, and goes up a beat after it falls |
| **Screamer** | scratch · **shriek** — every other zombie that hears it is **frenzied** (faster feet and blows, a red glow) for 6 seconds. Kill it first |

### Minibosses

50,000 HP each. Too heavy to knock back, root, fling, freeze or execute, and —
like a boss — only their gold HEAVY attacks can be parried, which opens the
rhythm break.

| | Where | Kit |
|---|---|---|
| **Battle Tank** | Day-ZEE, the motor pool | machine gun · cannon · artillery · **tread crush**. Drops *Tank Commander's Treads* |
| **Battleship** | Day-ZEE, the flooded dry dock | flak · missiles · broadside · **main gun** · depth charges if you get close. Drops *Broadside Gauntlets* |
| **Corrupted Colossus** | corrupted shrines | pound · boulder · quake · **crush** |
| **The Brood Mother** | corrupted shrines | bite · venom · calls her brood · **pounce** |
| **Hex Knight** | corrupted shrines | blinks · slash · hex orbs · hex beams · **cleave** |
| **The Abomination** | Day-ZEE's corrupted shrines | swipe · bile · gas · **slam** |
| **Glass Matriarch** | Tripolisis and Sarapolis corrupted shrines | shard fans · refracted beams · prism X · glass rain · **shatter**. **Prism Ward** on each new phase (15% damage gets through, shard rings); parrying her HEAVY breaks it |
| **Cistern Leviathan** | Tripolisis and Sarapolis corrupted shrines | bite · spit · tidal rings · geysers around you · **tail slam** · **breach** — submerges (untouchable) and surfaces under you |
| **Forgemaster** | Tripolisis and Sarapolis corrupted shrines | hammer · embers · anvil shockwaves · slag rain · **forge slam** · **quench charge**. The forge overflows: marked molten eruptions around you, faster each phase |
| **Mycelid Queen** | Tripolisis and Sarapolis corrupted shrines | lash · spore volley · spore burst · Spore Tide (find a clear pool) · raises Spore Puffers · **crush**. Takes 40% damage while a puffer she raised lives |
| **Ashen Headsman** | Tripolisis and Sarapolis corrupted shrines | chop · axe throw · guillotine line · **sentence** · **march**. At half health: ash bolts · sweeping beam · marked ring of fire · **execution** (blinks to your side first) · **ash march** |
| **The Ravager** | Day-ZEE's corrupted shrines | maul · hurled concrete · ground pound · leap smash · **crush** · **rampage**. Blows it takes fill its rage; full, it goes BERSERK (faster). Parrying its HEAVY drains it |
| **Major Grave** | Day-ZEE's corrupted shrines | saber · sidearm · artillery carpet · calls a squad · **court-martial** · **bayonet charge**. Orders his squad: FIX BAYONETS (frenzy), SUPPRESSING FIRE (volley); none left, reinforcements |
| **Gunship** | Day-ZEE, the helipad | chain gun · rockets · strafing run · napalm · rotor wash up close · **Hellfire** · **dive**. Its searchlight hunts you: held in it, LOCKED ON, rocket salvo. Drops *Gunship Pilot's Wings* |
| **The Vatborn** | Day-ZEE, the decon vats | lash · acid spit · toxic burst · acid rain · **engulf** · **slither**. Regrows while it stands in liquid; sinks back into its vat at each new phase. Drops the *Vat Catalyst* |
| **EXO-7** | Day-ZEE, Test Range 7 | servo punch · autocannon · micro-missiles · flamer · railgun · jump jets · **overload** · **ram**. Its moves heat it (a parried HEAVY most); overheated it vents and stands shut down, taking 50% more. Drops the *EXO-7 Servo Frame* |

## Bosses

Five, each with a named health bar, an intro, things to say, and (since 4.0)
a kit of its own rather than a shared brain:

| | Map | HP | Kit |
|---|---|---|---|
| **The Forest Guardian** (once Flowery) — *The Bloom That Watches* | Tripolisis | 100,000 | **Vines** (a line of eruptions that roots you, a cage of them around you) · **floral** petal bursts and fans · pollen · the **Bloom Slam** |
| **The Sun God** — *Predicament King* | Sarapolis | 200,000 | **Laser** volleys and lances · **laser pillars** where you stand · a sweeping beam · **Sun Minions** from phase 2 (10,000 HP, two at most) · Solar Flare slam |
| **Judgement** — *Pure Devastation* | Sarapolis (final) | 200,000 | **Hammers** swung and thrown · **Prejudice**, crossing beams that mark you (+30% damage taken, 5s) · **slams**, all parryable |
| **Colonel Zee** — *Commander of the Dead* | Day-ZEE | 500,000 | Rifle bursts · bayonet · **airstrikes** walking across you · gas grenades · calls reinforcements · bayonet charge and stomp |
| **Judgement 2.0** — *The Final Verdict* | Day-ZEE (final) | 500,000 | Everything Judgement does, faster, plus a **storm of gavels**, a **sweeping verdict** and a **fan of Prejudice** |

Break every purple shrine first and three of these are replaced by harder
fights — **Gail & Galor**, **Thrall** and the **Divine Luminescence of
Death** (see Update 4.1). Every boss fight now happens in the 100×100 arena.

All three carry a **1.5x damage multiplier** on top of region scaling and fight
in **combos**: strings of light attacks that end in a **HEAVY**, telegraphed in
gold with a `HEAVY — PARRY` badge and a gong. **Only heavies can be parried on a
boss** — a parry against a light attack simply does not catch it. Parrying a
heavy opens the rhythm break, which is where the real damage is: chip damage
barely marks a six-figure health bar.

When the gate opens the world stops for the boss's **opening**: the camera
finds it, the bars come down, it makes its entrance, its name card rises and it
speaks. The first time a save meets a boss (or miniboss) it is the full ~15
second opening, signature attack and all; after that it is the short intro (see
*Boss openings* under Update 5.0). **SKIP** in the top-left corner, a tap, or
`E` / `Space` / `Enter` / `Esc` skips. It talks again on each phase change,
sometimes as a heavy winds up, and as it falls.

## Art

Every creature has its own silhouette and its own attack animation, all in
`js/art.js`. Two shared ideas do the work rather than per-enemy timelines:

- **`Art.pose`** turns attack state into a pose — the wind-up coils back and
  compresses, the active frame snaps forward and stretches, recovery settles.
  Every creature animates its attacks from this for free, and the pose is
  driven by the same timings the parry system reads, so what you see is
  exactly what you are timing against.
- **`Art.gait`** derives a walk cycle from actual velocity, so things stride
  faster when they move faster.

- **`Art.rig`** (Update 5.0) is a reusable four-limb skeleton: shoulder and
  hip anchors on a torso that can lean, crouch, lunge and breathe, and two
  arms and two legs as two-bone limbs solved with simple IK (`Art.rig.ik`),
  so hands can sit on a grip and feet stay planted while the body bobs.
  A creature is data — a `spec` from `Art.rig.spec({ h, w, arm, ...colours })`
  — plus a `state` it fills each frame from what the game already tracks
  (walk phase, lean, stance, hand targets; a free hand hangs and swings on
  its own). `Art.rig.body` places the torso and shoulders,
  `Art.rig.limbs` solves the feet and arms, and `Art.rig.draw` draws back
  leg, front leg, back arm, the creature's own torso function, front arm.
  It reuses scratch objects (`Art.rig.create()` / `Art.rig.state()`) and
  allocates nothing per frame — one stroked path per limb — so it can draw
  a crowd. `spec.quad` turns the arms into forelegs for beasts
  (`shoulderOX`/`hipOX` move the fore and hind pairs apart).
- **`Art.fig`** (Update 5.0) puts the rest of the cast on the rig. A figure
  in `Art.figs` is a set of measurements in units of the creature's radius;
  a draw function calls `Art.fig.begin` (walk, breath and the attack body
  from `e.atk`), `Art.fig.body`, places the hands with `Art.fig.hold` or
  `Art.fig.strike`, then `Art.fig.draw` with its own torso function from
  `Art.torso`, and draws its weapon from the same numbers it gave the hands.
  Day-ZEE zombies share one body dressed by `Art.looks`; companions (and the
  Cursed-Totem turncoat) are `Art.ally` looks. Specs are cached per figure
  and radius, and the walk phase `Art.gait` integrates per creature, so a
  crowd still allocates nothing per frame.
- **`Art.recoilAmount`/`Art.recoil`** rock a staggered creature back about
  its feet, and play the boss recoil and per-beat flinch from the rhythm
  break's own clock (the world is frozen while it is up).
- **`Art.shrine`** animates shrines from the prop state: orbiting runes,
  the flare on waking or use, the burst on breaking.

Creatures are flipped rather than rotated when facing left, because a full
rotation reads badly from overhead. The player has a per-class build — the
Tanker is broad and helmed, the casters are robed and hooded, the Ranger is
lean — expressed as rig measurements in `Art.player.build`. Per-class
`Art.player.hold` functions place the hands for each state (walk, attack,
charge, block, parry and riposte), and `Art.player.hands` hands the grip and
both hand positions to each class's `drawWeapon` in `js/weapons.js`, which
draws the weapon in the hand. Like `Art.pose`, the player's poses only read
the swing, charge and parry timers the combat code uses — art never changes
game state.

## Companions

They are found locked in cages and freed with `E`. The Disgraced One and
Switcher can turn up in every stage, the others only in their own (below).
Since 5.0 **no map has more than 5 cages**: each run draws five from the
map's list, so you meet a different five each time. John Space is not caged,
does not count, and decides for himself. Since 5.0 he no longer appears in
Day-ZEE: **Grumpy Joe** comes there instead (below), and is not caged either.
They are persistent — no expiry timer — they pull attacks off you, and
**drinking from a fountain heals every companion with you** (and revives any
that are down), which is the reason to save a fountain rather than sip it the
moment you find one.

Since 5.0 they **take hits** — enemies go for whichever of you is nearer —
and at 0 HP they are **downed**, not lost: the body stays where it fell, gear
and all, until you **hold `SPACE` beside it for 4 seconds** (hold **USE** on a
phone) or drink from a fountain. They **dodge** telegraphed attacks and shots
with a quick sidestep (every 2.5 s each), go for whatever is attacking them or
you, and circle their target between blows. Each one's health shows in the
**party bar** under yours, with its icon.

| | HP | Skill |
|---|---|---|
| **The Disgraced One** | 200 | **Disgrace Flurry** — six barehanded blows in a blur |
| **Switcher** | 150 | Swaps places with enemies near you, and **Thunderclap** staggers everything around it |
| **John Space** | 500 | **Space Moves** — Space Punch, the Orbit Combo, a Gravity Well and a Meteor Drop, picked to suit the fight |
| **The Ember Knight** *(Sarapolis)* | 260 | **Flame Wheel** — a burning spin; every hit sets things alight |
| **The Glass Saint** *(Sarapolis)* | 170 | **Mirror Ward** — the next hit on you is swallowed, and some goes back |
| **Field Medic Ross** *(Day-ZEE)* | 190 | Shoots from range; **Patch Up** heals you and the others |
| **Sgt. Holloway** *(Day-ZEE)* | 300 | Rifle bursts from range; **Airstrike** on whatever he is fighting |
| **Brother Ossian** *(Tripolisis)* | 340 | Tank. **Bone Bulwark** — everything nearby turns on him, and he takes 60% less for 5 s |
| **The Grave-Keeper** *(Tripolisis)* | 170 | Summoner. **Raise the Ossuary** — two Thralls fight beside him for 15 s |
| **Fen of the Cisterns** *(Tripolisis)* | 150 | Archer. **Barbed Volley** — a fan of seven arrows that go through everything in a line |
| **Pip the Mossling** *(Tripolisis)* | 140 | Crowd control. **Spore Bloom** — a crowd is poisoned and fights its own side for 3 s |
| **Rusk, the Slag Golem** *(Sarapolis)* | 380 | Bruiser. **Molten Charge** — charges through everything in his way, burning it, and slams the floor |
| **Sister Verdigris** *(Sarapolis)* | 160 | Healer; shoots slowing water bolts. **Wellspring** — a spring at your feet heals everyone in it for 6 s |
| **Shardwing** *(Sarapolis)* | 130 | Assassin. **Shatterstep** — blinks between up to three enemies, cutting the wounded hardest |
| **Cpl. Dunn** *(Day-ZEE)* | 200 | Engineer; a nail gun. **Sentry Drop** — a sentry gun that fires on its own for 12 s |
| **Officer Kyte** *(Day-ZEE)* | 180 | Crowd control; a slowing foam gun. **Quarantine Foam** — a crowd is stuck fast and slowed |
| **Dockhand Lou** *(Day-ZEE)* | 360 | Tank. **Anchor Hook** — drags an enemy to him, stunned, usually the one on you |
| **Grumpy Joe** *(Day-ZEE, secret)* | 1000 | Bodyguard; a revolver, 3 shots a second at 100. **Eagle's Eye** — every enemy within a 10×10-tile square, every shot a critical |

Companions **level up** from kills (the full kill if they landed it, a share of
any kill nearby), gaining health and damage each level. They wear gear in the
same five slots you do — since 5.0 that includes a **Modifier**, which their
hits and shots apply just as yours do. You get **one of each kind per dungeon**; going down to
the next dungeon sends them all home (their gear comes back to your bag) and
you have to find new ones there.

They **wear rings** too (since 4.1 every ring does something for them), and
they **talk** — a bubble over their head when they join, fight, kill, get
hurt, level up, see a boss, or notice you are in trouble.

They follow properly now: you leave a breadcrumb trail, and a companion or
minion that loses sight of you walks the trail back through the same doors you
took. One that falls hopelessly behind or wedges itself is brought back to your
side. Off-screen companions and minions get **trackers** — an arrow at the
screen edge in their colour, with the distance — and show on the minimap.

**The Cursed Totem** is a ring. Wear it and your maximum HP, mana and stamina
are halved until **4 seconds after you take it off**. Put it on a companion and
they **turn on you**: they become a cursed enemy wearing their face, and the
totem drops back to you when they fall.

### John Space

He stands in the deeper regions doing nothing, neutral, carrying his own bar so
you know he is Someone. What he becomes is entirely your choice:

- **Attack him** and the arrangement ends: he becomes a **1000 HP** chaser
  dealing **double damage** that does not stop following you.
- **Leave him alone for two minutes** and he simply joins you as a **500 HP**
  companion.
- **Press `E` beside him** and he fights you — **the trial**. A clock counts
  down two minutes; survive it **without hitting him back** and he joins you,
  a couple of levels up for the trouble. Strike him (thorns included) and it
  is the 1000 HP version instead. His light attacks cannot be parried. His
  gold **HEAVY** can, and parrying it starts a **parry chain**: two to four
  follow-up heavies, each faster than the last, every one of which has to be
  parried. Break the chain and he reels, and 15 seconds come off the clock.

### Grumpy Joe

The secret companion of **Day-ZEE**, where he replaces John Space. Break all
three purple shrines and kill their minibosses; when the last one falls, Grumpy
Joe rides in where it died and waits for you. Press **`E`** beside him and he
joins — no cage, no trial, once per run, and he does not count towards the
cage limit.

- **1000 HP**, a revolver: **100 damage a shot, 3 shots a second**.
- **He stays in front of you**: a step out from you, toward the threat, and
  anything close to him (about four tiles) turns on him instead of you.
- **Eagle's Eye**, every 20 seconds: every enemy in a 10×10-tile (340×340 px)
  square around him takes a shot, each a guaranteed critical.

A Day-ZEE run saved before he was added keeps its John Space, and he does not
come to that run.

### The rhythm break

**Parrying a boss stops the world.** All spatial movement freezes and a WASD
prompt sequence opens — 4 beats, rising to 6 in later phases, each on a 0.75s
timer with a closing ring (on a phone: five PARRY taps, each inside the gold
part of the ring; the Divine Luminescence adds two beats and shortens them).
Hit the beats and the boss eats 3% of its maximum
health per beat landed, 1.5x for a clean run, on top of the parry's stagger
multiplier — a perfect break removes about 29% of a boss. Miss them all and
you get nothing but the ordinary parry. Either way you leave with full energy.
Only a parried **HEAVY** opens it (see Bosses).

## Inventory and the shop

`I` opens the inventory: your coins, your four slots, and your bag. Click a bag
item to put it on whoever the page is showing; click a worn item to take it
off. With companions, the arrow on the right (or the arrow keys) flips to each
of their pages. Items that do nothing for a companion, and the totem, say so.

| Slot | Gives |
|---|---|
| **Armor** | Defense — a damage-reduction layer on top of class armour |
| **Boots** | Speed |
| **Ring** | One specific buff: health, regeneration, heal-on-kill, crit, coins, experience, faster attacks, a longer parry window, cheaper dashes, thorns, luck… plus the Jarona Necklace and the Cursed Totem |
| **Gauntlets** | Damage |
| **Modifier** | What your hits do: burn, frost, chain lightning, poison, bleed, hex, or chaos (enemies attack each other). Your own weapon — or, on a companion, their hits and shots (Update 5.0) |

There are **200 accessories** (and five uniques). The original hundred: 25 per
slot, the first 24 of each non-ring slot climbing a material ladder from Rag
to Starforged, plus one named legendary each. Update 4.0 added 28 modifiers
(seven families, four strengths, 1000–5000 coins), 16 each of military armor,
boots and gauntlets (Kevlar to Doomsday, sold from Sarapolis on), and 24 rings.
Every peddler keeps a few modifiers behind the counter.

The **uniques** are never sold: each drops once from one of Day-ZEE's placed
minibosses (a second kill pays 1500 coins instead).

| Unique | Slot | Drops from | Gives |
|---|---|---|---|
| *Tank Commander's Treads* | Boots | Battle Tank | +30% movement speed, 12% less damage taken |
| *Broadside Gauntlets* | Gauntlets | Battleship | +55% damage, +10% critical chance |
| *Gunship Pilot's Wings* | Ring | Gunship | +30% critical chance, +15% movement speed (both work on a companion too) |
| *Vat Catalyst* | Modifier | The Vatborn | Poison: 48 a second per stack, up to 5, for 4 s — stronger than any sold vial |
| *EXO-7 Servo Frame* | Armor | EXO-7 | 30% less damage taken, +100 maximum health |

The **Hollow Peddler** keeps a stall in the entrance hall of every map
and one or two more deeper in (`$` on the map); each stocks nine or so pieces,
and what you buy is gone from that stall for good. Chests sometimes hold an
accessory too.

## Combat: read the colour

Nothing damages you by touching you. Every enemy attack is a wind-up you can
see coming, and the colour tells you what to do about it:

- **Blue ring — parry it.** `SPACE` opens a 0.24s window. Land it and the hit
  is negated, the attacker is staggered for 1.3s and takes **60% extra damage**
  while it reels, and you get 25 energy back. Mistime it and you eat the hit
  plus a half-second lockout.
- **Red ring with a `!` — you cannot parry this.** Dash through it, or leave.
  Trying to parry a red costs you a 0.9s lockout on top of the damage.

A closing ring marks the timing: it touches the enemy at the exact moment the
blow lands. A shaded wedge shows where the blow will reach. Both have audio
tells, so you can hear a red wind up off-screen.

Parried projectiles are **reflected back at whoever fired them**, at boosted
damage — and the shooter is staggered, so the return shot lands on a target
taking 60% extra. Archers can be killed with their own arrows.

Dashing is the universal answer: invulnerability frames beat blue and red
alike. Parrying is the greedy one — it costs no energy, gives energy back, and
opens a damage window, but only works on blue.

## Saving

**Three independent save slots**, numbered 1 to 3 on the title screen. Each
autosaves every 5 seconds to `localStorage`, so you can close the tab or shut
the laptop down and pick any of the three runs up later. Clicking an occupied
slot resumes it; clicking an empty one selects it for a new run.

It is a *suspend/resume* save, not a checkpoint. The save is deleted the moment
it is loaded and the moment a run ends, so you can put a run down — but you
cannot reload to undo a death. A separate record (runs, wins, bosses felled,
best time) survives everything. It also keeps Endless mode's best wave per
class (`endlessBest`, e.g. `{ "melee": 12 }`); an Endless run itself is never
saved.

The save is ~1 KB because it stores inputs rather than results: map seeds, perk
ids, and which props you used. The dungeon itself is regenerated from its seed,
and perks are replayed through `perk.apply()` on load.

Note that `localStorage` is keyed to the origin, so serving the game on a
different port gives you a different set of save files.

### Indexing convention

Every authored sequence in this codebase counts **from 1**: save slots, UI
slots, loadout slots, map numbers, weapon tiers, shrine ids. `Seq` in
`js/util.js` is the only place the offset lives, so the convention is
greppable rather than smeared through the code as bare `+1`s.

Engine-internal buffers are the deliberate exception and remain 0-based — the
`Uint8Array` tile grid (`ty * w + tx`), spatial-hash buckets, typed arrays and
canvas pixel data. Those are addressed by hardware and DOM contracts that
define index 0 as the first element; renumbering them would not be a
convention change, it would be an off-by-one in the renderer and the collision
system.

## The world

One 152×152-tile dungeon generated at startup and fully connected — no level
transitions, no loading between areas. Rooms are joined by a minimum spanning tree
plus ~40% extra edges, so the map loops back on itself and can be roamed in any order.

Difficulty is driven by *graph distance from the entrance* rather than a floor counter.
As you push outward the region changes (Entry Halls → Weeping Cisterns → The Ossuary →
Fungal Deeps → The Emberworks → Warden's Reach), enemy tables get nastier, and health,
damage and rewards all scale with the tier. The **Hollow Warden** always sits in the
room furthest from where you started; opening its gate seals the room until one of you
is dead.

Five enemy archetypes with distinct AI (chaser, erratic flier, kiting archer,
telegraphed charger, wall-phasing wraith), plus elites, plus a three-phase boss that
slams, charges, summons and fires spirals.

Enter a world seed on the title screen to replay the same dungeon; the seed is shown on
the map and on the results screen.

## Layout

```
index.html        markup, HUD, title/level-up/pause/map/end screens
css/style.css     all styling
js/util.js        math, seeded RNG, particles, floating text, screen shake
js/spatial.js     uniform-grid spatial hash for all proximity queries
js/save.js        localStorage persistence and explored-map packing
js/maps.js        map definitions: size, palettes, spawn tables, boss
js/items.js       the 100 accessories, gear slots, and shop stock
js/dungeon.js     procedural generation, regions, props, lighting anchors
js/art.js         every creature and player silhouette, plus attack poses
js/shrines.js     shrine families, outcomes and the shared icon table
js/npcs.js        companions and Follow
js/summons.js     Necromancer minions and Mage ground effects
js/weapons.js     the classes and the perk pools — the core design file
js/entities.js    player, enemies, projectiles, pickups
js/bosses.js      Day-ZEE bestiary, minibosses, boss kits, beams (Update 4.0)
js/bosses2.js     purple-shrine bosses, shockwaves and the Radiance flood (4.1)
js/bosses3.js     five more corrupted-shrine minibosses for the deep stages (5.0)
js/bosses4.js     five Day-ZEE minibosses: two from its shrines, three in yards (5.0)
js/dialogue.js    companion lines (4.1)
js/cinematics.js  boss and miniboss openings: the timeline player and its scripts (5.0)
js/endless.js     Endless mode: wave rules, companion prices, best-wave record, the arena map (5.0)
js/sandbox.js     Sandbox mode: the empty arena, its six-section panel and every tool in it (5.0)
js/audio.js       synthesised sound effects and the music sequencer
js/platform.js    fullscreen, the mobile zoom guard, service-worker registration
js/touch.js       touch controls for phones and tablets
js/game.js        loop, camera, renderer, lighting, interaction, UI
js/main.js        bootstrap
sw.js             service worker: offline play, network-first so updates land
manifest.webmanifest, icons/   the installable-app manifest and icons
```

### Adding a class

Everything a class needs lives in one entry of `CLASSES` in `js/weapons.js`:
stats, weapon tiers, `onPrimary` / `onHeavy` behaviour, and `drawWeapon`.
Nothing outside that file branches on which class you are, so a new class is a
data change. Class-exclusive perks are tagged with `only: '<classId>'` in the
same file. Casters set `maxMana` and the mana bar appears on its own.

### Adding a map

Append an entry to `MAPS` in `js/maps.js` — size, room count, six region
palettes, six spawn tables, threat bias, boss and boss health. The run walks
the list in order and ends after the last one.
