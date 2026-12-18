/* Update 4.1 — companion dialogue.

   Every companion talks now: when they join, when it goes quiet, when a
   fight starts, when they land a kill, when they are hurt, when YOU are
   hurt, when they level, when a boss shows itself, at fountains, and when
   you hand them something to wear. A speech bubble over their head, one
   speaker at a time, never chattering (see Companion.say in npcs.js).

   Lines per companion are keyed by moment; any moment a companion has no
   lines for falls back to the shared pool at the bottom. */
'use strict';

const COMPANION_LINES = {
  disgraced: {
    join: ['Fine. I will walk with you. Do not ask why.', 'They took my sword. They left my hands.'],
    idle: ['I used to have a name worth saying.', 'Quiet. I do not trust quiet.', 'My knuckles remember every one of them.',
      'Do not look at me like that. I know what I did.', 'Walk on. I will keep up.'],
    fight: ['Here they come.', 'Hands up.', 'Let me earn something back.'],
    kill: ['Down.', 'That one will not get up.', 'Still got it.', 'Disgraced. Not finished.'],
    hurt: ['I have had worse. Not much worse.', 'Find me a fountain, would you?'],
    level: ['I feel... less disgraced.', 'Stronger. Good.'],
    boss: ['That thing is bigger than my shame.', 'Stay behind me. Or do not. Just stay alive.'],
    fountain: ['Water. I forgot what clean tastes like.'],
    gear: ['Kind of you. I will try not to dishonour it.'],
    playerLow: ['You are bleeding badly. Back off!', 'Do not die on me. I cannot carry that too.'],
    skill: ['Six for the six I failed!', 'Flurry!'],
  },
  switcher: {
    join: ['Oh! A door! I mean — a person!', 'Clap once if you want a friend. *clap*'],
    idle: ['Have you ever been somewhere else really suddenly?', 'I swapped places with a rat once. It was a whole thing.',
      'Do the walls feel closer to you?', 'Left, right, here, there. It is all the same to me.', 'I am counting the doors. Seventeen.'],
    fight: ['Ooh, rearranging time!', 'Let me move the furniture.', 'Hold still, I am swapping you.'],
    kill: ['Out of place, out of mind!', 'Wrong spot, friend.', 'Ha! Didn\'t see that coming.'],
    hurt: ['Ow! Someone swap me OUT!', 'That one found the right place to hit.'],
    level: ['I can clap louder now!', 'I can feel more places!'],
    boss: ['That is a LOT of thing to swap.', 'Okay. Big one. Clap fast.'],
    fountain: ['Bubbly! Like a swap, but wet.'],
    gear: ['Shiny! Does it go here or there? Both?'],
    playerLow: ['You look like you are about to be somewhere else permanently!', 'Back, back, back!'],
    skill: ['THUNDERCLAP!', 'Everybody, ears!'],
  },
  johnspace: {
    join: ['Alright. I\'m with you.', 'You\'ve got manners. I like that in a person.'],
    idle: ['Nice down here. If you like screaming.', 'I was just standing there, you know. Minding my business.',
      'People always hit first. You didn\'t.', 'Space is big. This place is not.', 'I could go for a sandwich.'],
    fight: ['Right. Fists out.', 'Here we go again.', 'Leave the big ones to me.'],
    kill: ['Comet.', 'Should\'ve left me alone.', 'Orbit THAT.', 'Gravity wins.'],
    hurt: ['That stung. Hardly anything stings.', 'Okay, now I\'m annoyed.'],
    level: ['Feeling heavier. In a good way.', 'More mass. More punch.'],
    boss: ['Big fella. I\'ll take its knees.', 'I\'ve punched bigger. Probably.'],
    fountain: ['Cheers.'],
    gear: ['For me? You shouldn\'t have. No, really, you didn\'t have to.'],
    playerLow: ['Oi! Get back, I\'ve got this!', 'You\'re in a bad way. Breathe.'],
    skill: ['SPACE PUNCH!', 'Gravity well!', 'Incoming!', 'One, two — UP!'],
  },
  emberknight: {
    join: ['My oath was to the Slagworks. Now it is to you.', 'Point me at something that should burn.'],
    idle: ['The forges are cold. I am not.', 'An oath does not die with the one who swore it.',
      'Smell that? Old smoke. Home.', 'Keep your torch high. The dark here bites.', 'My armour remembers every fire.'],
    fight: ['For the Slagworks!', 'Kindle!', 'Let them come to the flame.'],
    kill: ['Ash.', 'Burned clean.', 'Return to the forge.', 'Embers to embers.'],
    hurt: ['My plate is cracking.', 'Still burning. Barely.'],
    level: ['The flame grows hotter.', 'Tempered.'],
    boss: ['A worthy pyre.', 'Stand in my light, and do not flinch.'],
    fountain: ['Hiss. Steam. Refreshing.'],
    gear: ['I shall wear it into the fire.'],
    playerLow: ['Fall back behind my blade!', 'You are dimming. Rest — I will hold!'],
    skill: ['FLAME WHEEL!', 'Burn, all of you!'],
  },
  glasssaint: {
    join: ['The Glass Waste sent me. I shall shine for you.', 'I will catch what is aimed at you.'],
    idle: ['Every shard of me reflects you.', 'Mind your step. I chip.', 'There is light even here. You only have to angle it.',
      'I pray, sometimes. Mostly to the sun.', 'Hush. Can you hear the glass sing?'],
    fight: ['Shield yourself.', 'Let them strike. I will answer.', 'Stay in my light.'],
    kill: ['Shattered.', 'Reflected.', 'Return to sand.'],
    hurt: ['I am cracking!', 'Careful — I am only glass.'],
    level: ['I shine brighter.', 'Clearer now.'],
    boss: ['Such darkness. It will not touch you.', 'Light against light, then.'],
    fountain: ['Polished. Thank you.'],
    gear: ['It catches the light beautifully.'],
    playerLow: ['Your light is failing — let me ward you!', 'Back, child of the deep!'],
    skill: ['Mirror Ward.', 'Be warded.'],
  },
  medic: {
    join: ['Name\'s Ross. I patch, I shoot, I don\'t ask.', 'Still got a full kit. Let\'s keep it that way.'],
    idle: ['Check your bandages. All of them.', 'Hydrate. Seriously.', 'I counted the bodies once. Stopped at four hundred.',
      'You\'re holding up better than most.', 'If it moves and groans, it\'s not a patient.'],
    fight: ['Contacts!', "Got 'em in my sights.", 'Stay close, I can\'t heal at range.'],
    kill: ['Confirmed.', 'Triage: deceased.', 'One less.'],
    hurt: ['Medic\'s hit! Medic is ME!', 'Taking fire!'],
    level: ['Better kit, better hands.', 'Getting the hang of this.'],
    boss: ['Oh, that\'s going to need more than a bandage.', 'Prepping trauma kit. Just in case.'],
    fountain: ['Clean water. You don\'t know how rare that is up here.'],
    gear: ['Regulation? Who cares. Thanks.'],
    playerLow: ['You\'re critical! Get back here!', 'Hold still, hold still—'],
    skill: ['Patching you up!', 'Bandages, coming in!'],
  },
  sergeant: {
    join: ['Sgt. Holloway. Last of my unit. Let\'s change that.', 'You\'re in charge, civilian. Don\'t make me regret it.'],
    idle: ['Eyes on the perimeter.', 'Keep your spacing. Bunched up, we die together.', 'My unit held this yard for nine days.',
      'Radio\'s got one call left in it. Make it count.', 'Hoo-ah.'],
    fight: ['Contact front!', 'Weapons free!', 'Suppressing fire!'],
    kill: ['Tango down.', 'Target neutralised.', 'Scratch one.', 'That\'s for my squad.'],
    hurt: ['I\'m hit!', 'Just a scratch. A big one.'],
    level: ['Promotion\'s overdue.', 'Field-tested.'],
    boss: ['That\'s a priority target.', 'All right — we do this by the book.'],
    fountain: ['Canteen\'s full. Moving out.'],
    gear: ['Not standard issue. I\'ll take it.'],
    playerLow: ['Man down! Get to cover!', 'Fall back, I\'ll cover you!'],
    skill: ['Airstrike inbound!', 'Danger close!'],
  },
};

/* Anyone without a line of their own for a moment says one of these. */
const COMPANION_LINES_SHARED = {
  idle: ['Which way now?', 'Lead on.', 'I\'ve got your back.'],
  fight: ['Here they come!', 'Watch out!'],
  kill: ['Got one!', 'Down it goes.'],
  hurt: ['I need a fountain.'],
  level: ['Stronger!'],
  boss: ['Here it comes.'],
  fountain: ['Ahh.'],
  gear: ['Thanks.'],
  playerLow: ['Careful!'],
  skill: ['Now!'],
  arena: ['Where... are we?', 'This is no room. This is an arena.'],
  victory: ['We did it.', 'Is it dead? It looks dead.', 'Remind me never to do that again.'],
  // Update 5.0: back on their feet after being downed.
  revived: ['Thanks. I owe you one.', 'Still here. Barely.', 'Right. Where were we?'],
};

const Dialogue = {
  line(kind, moment) {
    const own = COMPANION_LINES[kind] && COMPANION_LINES[kind][moment];
    const pool = own && own.length ? own : COMPANION_LINES_SHARED[moment];
    return pool && pool.length ? U.pick(pool) : null;
  },
  // How many lines there are in all (the README quotes this).
  count() {
    let n = 0;
    for (const k of Object.values(COMPANION_LINES)) for (const v of Object.values(k)) n += v.length;
    for (const v of Object.values(COMPANION_LINES_SHARED)) n += v.length;
    return n;
  },
};
