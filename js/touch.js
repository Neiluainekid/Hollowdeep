/* Touch controls — phones and tablets.

   This file never touches the player or combat code. It writes into the
   same `game.input` and `game.mouse` the keyboard and mouse already drive,
   so every class, menu and mechanic works unchanged.

   Layout (landscape):
     left half      a floating MOVE stick — put your thumb down anywhere
     right half     a floating AIM stick — push it and you attack that way
     right cluster  ATTACK (hold: hits whatever you are locked on to) ·
                    HEAVY (hold to charge, drag to aim) · DASH · PARRY ·
                    LOCK (switch target) · ABILITY (tap to cycle, hold and
                    drag to pick) · USE (lights up when there is something)
                    Update 5.0: beside a downed companion USE reads REVIVE,
                    and holding it (or PARRY) revives them.
     top right      inventory · map · lock-on crosshair on/off · pause ·
                    fullscreen (Platform binds that one on click: a touch
                    press does not count as the gesture the Fullscreen API
                    demands, the release does)
     rhythm break   one big PARRY pad — tap it on the beat

   Update 4.1: lock-on. Without the aim stick you aim at a locked target,
   which sticks until it dies or leaves sight instead of flicking to
   whatever is nearest each frame, and it wears a crosshair so you know
   which one it is. LOCK cycles to the next; the ⌖ button turns the
   crosshair (and the sticky lock) off and on, and is remembered.

   Touch mode turns itself on with the first touch and back off the moment a
   real mouse moves or a key is pressed, so a touchscreen laptop can use both
   in one session. When it is off, none of this is visible. */
'use strict';

class TouchControls {
  constructor(game) {
    this.game = game;
    this.active = false;
    this.move = null;      // { id, ox, oy, dx, dy }
    this.aim = null;       // { id, ox, oy, dx, dy }
    this.heavy = null;     // { id, ox, oy, dx, dy }
    this.ability = null;   // { id, ox, oy, dx, dy, t }
    this.aimDir = 0;
    this.aimDist = 220;
    this.attackHeld = null;   // pointer id holding ATTACK
    this.useHeld = null;      // pointer id holding USE (a revive)
    this.parryHeld = null;    // pointer id holding PARRY (also a revive)
    this.lockTarget = null;
    this.lockOn = true;
    try { this.lockOn = localStorage.getItem('hollowdeep.lockon') !== 'off'; } catch { /* private mode */ }
    this.build();
    this.bindModeSwitch();
  }

  /* ---------------- DOM ---------------- */

  build() {
    const root = document.createElement('div');
    root.id = 'touch';
    root.className = 'hidden';
    root.innerHTML = `
      <div class="tz tz-move"></div>
      <div class="tz tz-aim"></div>
      <div class="stick" id="stickMove"><div class="knob"></div></div>
      <div class="stick" id="stickAim"><div class="knob"></div></div>
      <div class="tcluster">
        <button class="tb tb-attack" data-act="attack"><b>⚔</b><span id="tbAttackName">ATTACK</span></button>
        <button class="tb tb-heavy" data-act="heavy"><b>✦</b><span id="tbHeavyName">HEAVY</span></button>
        <button class="tb tb-dash" data-act="dash"><b>»</b><span>DASH</span></button>
        <button class="tb tb-parry" data-act="parry"><b>⛨</b><span>PARRY</span></button>
        <button class="tb tb-lock" data-act="lock"><b>⌖</b><span>LOCK</span></button>
        <button class="tb tb-ability" data-act="ability"><span id="tbAbilityIcon">R</span></button>
        <button class="tb tb-use" data-act="use"><b>✋</b><span id="tbUseName">USE</span></button>
      </div>
      <div class="ttop">
        <button class="ts" data-act="inventory" title="Inventory">🎒</button>
        <button class="ts" data-act="map" title="Map">🗺</button>
        <button class="ts ts-lock" data-act="lockToggle" title="Lock-on crosshair">⌖</button>
        <button class="ts" data-act="pause" title="Pause">❚❚</button>
        <button class="ts" data-fullscreen title="Fullscreen (F)">⛶</button>
      </div>
      <div class="trhythm hidden" id="touchRhythm">
        <button class="tr tr-parry" data-key="Parry">⛨<i>PARRY ON THE BEAT</i></button>
      </div>`;
    document.getElementById('stage').appendChild(root);

    const rotate = document.createElement('div');
    rotate.id = 'rotate';
    rotate.innerHTML = '<div><div class="rot-ic">⟳</div>Turn your phone sideways to play.</div>';
    document.getElementById('stage').appendChild(rotate);

    this.root = root;
    this.stickMove = root.querySelector('#stickMove');
    this.stickAim = root.querySelector('#stickAim');
    this.rhythmPad = root.querySelector('#touchRhythm');
    this.abilityIcon = root.querySelector('#tbAbilityIcon');
    this.attackName = root.querySelector('#tbAttackName');
    this.heavyName = root.querySelector('#tbHeavyName');
    this.useName = root.querySelector('#tbUseName');
    this.btn = {};
    for (const b of root.querySelectorAll('[data-act]')) this.btn[b.dataset.act] = b;
    this.btn.lockToggle.classList.toggle('off', !this.lockOn);

    root.querySelector('.tz-move').addEventListener('pointerdown', e => this.stickDown(e, 'move'));
    root.querySelector('.tz-aim').addEventListener('pointerdown', e => this.stickDown(e, 'aim'));
    for (const b of root.querySelectorAll('[data-act]')) {
      b.addEventListener('pointerdown', e => this.buttonDown(e, b.dataset.act, b));
    }
    for (const b of root.querySelectorAll('[data-key]')) {
      b.addEventListener('pointerdown', e => {
        e.preventDefault();
        this.game.rhythmKey(b.dataset.key);
      });
    }
    root.addEventListener('pointermove', e => this.pointerMove(e));
    root.addEventListener('pointerup', e => this.pointerUp(e));
    root.addEventListener('pointercancel', e => this.pointerUp(e));
    root.addEventListener('contextmenu', e => e.preventDefault());

    // On a touch screen the interaction prompt is itself a button.
    document.getElementById('prompt').addEventListener('pointerdown', e => {
      if (!this.active) return;
      e.preventDefault();
      this.game.interact();
    });
  }

  /* Touch turns the mode on; a real mouse or a key turns it off. Compat
     mouse events synthesised from taps do not fire `pointermove` with a
     mouse pointer type, so they cannot flip it back by accident. */
  bindModeSwitch() {
    addEventListener('pointerdown', e => { if (e.pointerType === 'touch') this.setActive(true); }, true);
    addEventListener('pointermove', e => { if (e.pointerType === 'mouse' && (e.movementX || e.movementY)) this.setActive(false); });
    addEventListener('keydown', () => this.setActive(false));
  }

  setActive(on) {
    if (this.active === on) return;
    this.active = on;
    document.body.classList.toggle('touch-mode', on);
    if (!on) this.releaseAll();
    this.game.hudCache = {};
  }

  /* ---------------- input ---------------- */

  // Keep receiving this finger's moves even if it slides off the control.
  // Capture can be refused (the pointer already lifted); that is harmless.
  capture(e) {
    try { this.root.setPointerCapture(e.pointerId); } catch { /* fine */ }
  }

  stickDown(e, which) {
    e.preventDefault();
    const g = this.game;
    // A boss intro is skipped by a tap anywhere.
    if (g.cinematic) { g.skipCinematic(); return; }
    if (this[which]) return;
    this.capture(e);
    this[which] = { id: e.pointerId, ox: e.clientX, oy: e.clientY, dx: 0, dy: 0 };
    const el = which === 'move' ? this.stickMove : this.stickAim;
    el.style.left = `${e.clientX}px`;
    el.style.top = `${e.clientY}px`;
    el.classList.add('on');
    // A tap on the aim side is a press, even before the stick moves.
    if (which === 'aim') g.input.lPressed = true;
  }

  buttonDown(e, act, el) {
    e.preventDefault();
    e.stopPropagation();
    const g = this.game;
    if (g.cinematic) { g.skipCinematic(); return; }
    el.classList.add('down');
    setTimeout(() => el.classList.remove('down'), 140);
    // During the rhythm break the parry button is the beat, too.
    if (act === 'parry' && g.rhythm && !g.rhythm.done) { g.rhythmKey('Parry'); return; }
    switch (act) {
      case 'attack':
        this.capture(e);
        this.attackHeld = e.pointerId;
        el.classList.add('held');
        g.input.lPressed = true;
        break;
      case 'lock': this.cycleLock(); break;
      case 'lockToggle': this.toggleLock(); break;
      case 'heavy':
        this.capture(e);
        this.heavy = { id: e.pointerId, ox: e.clientX, oy: e.clientY, dx: 0, dy: 0, el };
        el.classList.add('held');
        g.input.mouseR = true;
        g.input.rPressed = true;
        break;
      case 'dash': g.input.dash = true; break;
      case 'parry':
        g.parryTap();
        setTimeout(() => { g.input.parry = false; }, 90);
        this.capture(e);
        this.parryHeld = e.pointerId;
        break;
      case 'ability':
        this.capture(e);
        this.ability = { id: e.pointerId, ox: e.clientX, oy: e.clientY, dx: 0, dy: 0, el };
        el.classList.add('held');
        g.openRoulette();
        break;
      case 'use':
        // Beside a downed companion USE is held, not tapped (Game.updateRevive).
        if (g.player && g.nearbyDowned()) {
          this.capture(e);
          this.useHeld = e.pointerId;
          el.classList.add('held');
        } else g.interact();
        break;
      case 'inventory': g.openInventory(); break;
      case 'map': g.toggleMap(); break;
      case 'pause': g.togglePause(); break;
    }
  }

  pointerMove(e) {
    for (const k of ['move', 'aim', 'heavy', 'ability']) {
      const s = this[k];
      if (!s || s.id !== e.pointerId) continue;
      s.dx = e.clientX - s.ox;
      s.dy = e.clientY - s.oy;
      if (k === 'move' || k === 'aim') {
        const el = k === 'move' ? this.stickMove : this.stickAim;
        const len = Math.hypot(s.dx, s.dy), max = 46;
        const f = len > max ? max / len : 1;
        el.firstElementChild.style.transform = `translate(${s.dx * f}px, ${s.dy * f}px)`;
      }
    }
  }

  pointerUp(e) {
    const g = this.game;
    if (this.move && this.move.id === e.pointerId) {
      this.move = null;
      this.stickMove.classList.remove('on');
      this.stickMove.firstElementChild.style.transform = '';
      g.input.left = g.input.right = g.input.up = g.input.down = 0;
    }
    if (this.aim && this.aim.id === e.pointerId) {
      this.aim = null;
      this.stickAim.classList.remove('on');
      this.stickAim.firstElementChild.style.transform = '';
      g.input.mouseL = false;
    }
    if (this.heavy && this.heavy.id === e.pointerId) {
      this.heavy.el.classList.remove('held');
      this.heavy = null;
      g.input.mouseR = false;
    }
    if (this.ability && this.ability.id === e.pointerId) {
      this.ability.el.classList.remove('held');
      this.ability = null;
      g.closeRoulette();
    }
    if (this.attackHeld === e.pointerId) {
      this.attackHeld = null;
      this.btn.attack.classList.remove('held');
    }
    if (this.useHeld === e.pointerId) {
      this.useHeld = null;
      this.btn.use.classList.remove('held');
    }
    if (this.parryHeld === e.pointerId) this.parryHeld = null;
  }

  // Held USE or PARRY: what a revive needs on touch.
  reviveHeld() {
    return this.active && (this.useHeld !== null || this.parryHeld !== null);
  }

  /* ---------------- lock-on ---------------- */

  validLock(e, p) {
    const g = this.game;
    return e && !e.dead && !e.neutral && !e.trial && e.targetable !== false
      && U.dist(p.x, p.y, e.x, e.y) < 560 && g.dungeon.lineOfSight(p.x, p.y, e.x, e.y);
  }

  // The enemies you could lock on to, nearest first.
  lockCandidates(p) {
    const g = this.game;
    return g.enemyHash.query(p.x, p.y, 560, [])
      .filter(e => this.validLock(e, p))
      .sort((a, b) => U.dist2(p.x, p.y, a.x, a.y) - U.dist2(p.x, p.y, b.x, b.y));
  }

  cycleLock() {
    const p = this.game.player;
    if (!p) return;
    const list = this.lockCandidates(p);
    if (!list.length) { this.lockTarget = null; return; }
    const i = list.indexOf(this.lockTarget);
    this.lockTarget = list[(i + 1) % list.length];
    this.game.audio.blip(1100, 0.05, 0.05, 'triangle');
  }

  toggleLock() {
    this.lockOn = !this.lockOn;
    try { localStorage.setItem('hollowdeep.lockon', this.lockOn ? 'on' : 'off'); } catch { /* fine */ }
    this.btn.lockToggle.classList.toggle('off', !this.lockOn);
    if (!this.lockOn) this.lockTarget = null;
    this.game.toast(`Lock-on crosshair ${this.lockOn ? 'on' : 'off'}`, 1.6);
  }

  /* The crosshair over the locked enemy, in world space (Game.renderFrame). */
  drawCrosshair(ctx, time) {
    const e = this.lockTarget;
    if (!this.active || !this.lockOn || !e || e.dead) return;
    const r = e.radius + 10;
    const spin = time * 1.6;
    ctx.save();
    ctx.translate(e.x, e.y);
    ctx.strokeStyle = '#ff5a3c';
    ctx.shadowBlur = 10; ctx.shadowColor = '#ff5a3c';
    ctx.globalAlpha = 0.9;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
    ctx.rotate(spin);
    ctx.lineWidth = 3;
    for (let k = 0; k < 4; k++) {
      ctx.rotate(Math.PI / 2);
      ctx.beginPath(); ctx.moveTo(r - 6, 0); ctx.lineTo(r + 9, 0); ctx.stroke();
    }
    ctx.restore();
    ctx.save();
    ctx.fillStyle = '#ff5a3c';
    ctx.beginPath(); ctx.arc(e.x, e.y, 2.5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  releaseAll() {
    const g = this.game;
    this.attackHeld = null;
    this.useHeld = null;
    this.parryHeld = null;
    if (this.btn) { this.btn.attack.classList.remove('held'); this.btn.use.classList.remove('held'); }
    this.move = this.aim = this.heavy = this.ability = null;
    g.input.left = g.input.right = g.input.up = g.input.down = 0;
    g.input.mouseL = g.input.mouseR = false;
    this.stickMove.classList.remove('on');
    this.stickAim.classList.remove('on');
  }

  /* ---------------- per frame ---------------- */

  /* Called by Game.update before the mouse is turned into a world position.
     Translates the sticks into the same input the keyboard and mouse use. */
  update() {
    const g = this.game;
    if (!this.active || !g.player) return;
    const p = g.player;

    // Move: full speed past a small deadzone, in any direction.
    const m = this.move;
    if (m && Math.hypot(m.dx, m.dy) > 10) {
      const a = Math.atan2(m.dy, m.dx);
      const cx = Math.cos(a), cy = Math.sin(a);
      g.input.right = cx > 0.38 ? 1 : 0;
      g.input.left = cx < -0.38 ? 1 : 0;
      g.input.down = cy > 0.38 ? 1 : 0;
      g.input.up = cy < -0.38 ? 1 : 0;
    } else if (m) {
      g.input.left = g.input.right = g.input.up = g.input.down = 0;
    }

    // Holding the ability button: drag to point at a wedge on the wheel.
    if (this.ability && g.roulette.open) {
      g.mouse.x = g.vw / 2 + this.ability.dx * 3 / g.zoom;
      g.mouse.y = g.vh / 2 + this.ability.dy * 3 / g.zoom;
      return;
    }

    // Aim, in priority order: the aim stick, a drag on the heavy button,
    // the nearest enemy you can see, and finally wherever you last aimed.
    const a = this.aim, h = this.heavy;
    const stick = a && Math.hypot(a.dx, a.dy) > 12 ? a : h && Math.hypot(h.dx, h.dy) > 12 ? h : null;
    if (stick) {
      this.aimDir = Math.atan2(stick.dy, stick.dx);
      // Push further to throw further (meteors, grenades, vines).
      this.aimDist = 110 + U.clamp(Math.hypot(stick.dx, stick.dy) / 60, 0, 1) * 300;
    } else {
      // Sticky lock: keep the target you have until it dies or leaves sight.
      let foe = this.lockOn && this.validLock(this.lockTarget, p) ? this.lockTarget : null;
      if (!foe) {
        foe = g.enemyHash.nearest(p.x, p.y, 460,
          e => !e.dead && !e.neutral && !e.trial && g.dungeon.lineOfSight(p.x, p.y, e.x, e.y));
        this.lockTarget = this.lockOn ? foe : null;
      }
      if (foe) {
        this.aimDir = U.angle(p.x, p.y, foe.x, foe.y);
        this.aimDist = U.dist(p.x, p.y, foe.x, foe.y);
      }
    }
    g.input.mouseL = !!(a && Math.hypot(a.dx, a.dy) > 18) || this.attackHeld !== null;
    g.mouse.x = p.x - g.cam.x + Math.cos(this.aimDir) * this.aimDist;
    g.mouse.y = p.y - g.cam.y + Math.sin(this.aimDir) * this.aimDist;
  }

  /* Visibility and labels, once a frame from the main loop. */
  sync() {
    const g = this.game;
    const inRun = g.state !== 'title' && g.state !== 'end';
    document.body.classList.toggle('in-run', inRun);
    const show = this.active && g.state === 'playing';
    if (this._shown !== show) {
      this._shown = show;
      this.root.classList.toggle('hidden', !show);
      if (!show) this.releaseAll();
    }
    if (!show) return;
    const rhythm = !!(g.rhythm && !g.rhythm.done);
    if (this._rhythm !== rhythm) {
      this._rhythm = rhythm;
      this.rhythmPad.classList.toggle('hidden', !rhythm);
    }
    const p = g.player;
    const slot = p && p.slotDef;
    const icon = slot ? slot.icon : 'R';
    if (this._icon !== icon) { this._icon = icon; this.abilityIcon.textContent = icon; }
    if (!p) return;
    // Labels follow the loadout (Ice Barrage, Flash Slash...).
    const an = p.primaryLabel.toUpperCase(), hn = p.heavyLabel.toUpperCase();
    if (this._an !== an) { this._an = an; this.attackName.textContent = an; }
    if (this._hn !== hn) { this._hn = hn; this.heavyName.textContent = hn; }
    // Cooldown sweeps on the buttons, so you never tap a dead one.
    const mob = p.cls.mobility;
    const dashCd = p.dashLockT > 0 ? 1 : p.mobCd > 0 ? p.mobCd / (mob.cd * p.mobCdMul) : 0;
    const dashEmpty = p.energy < mob.cost * p.mobCostMul * p.staminaCostMul;
    this.setCd('dash', dashCd, dashEmpty);
    const hk = p.heavyCdKey;
    const hcd = hk ? (p.minionCds[hk] || 0) : 0;
    const hmax = hk === 'smoke' ? p.cls.smoke.cooldown : hk === 'flash' ? p.cls.flash.cooldown : 1;
    this.setCd('heavy', hk ? hcd / hmax : 0, false);
    this.setCd('parry', p.parryCd > 0 ? 0.5 : 0, false);
    // USE glows only when there is something to use — and reads REVIVE
    // over a downed companion.
    const downed = !!g.nearbyDowned();
    const can = downed || !!(g.nearbyProp() || g.nearbyJohn() || g.nearbyJoe());
    if (this._use !== can) { this._use = can; this.btn.use.classList.toggle('ready', can); }
    if (this._revive !== downed) {
      this._revive = downed;
      this.useName.textContent = downed ? 'REVIVE' : 'USE';
      this.btn.use.classList.toggle('revive', downed);
    }
    const locked = !!(this.lockOn && this.lockTarget && !this.lockTarget.dead);
    if (this._locked !== locked) { this._locked = locked; this.btn.lock.classList.toggle('ready', locked); }
  }

  setCd(act, frac, empty) {
    const k = `${act}:${Math.round(U.clamp(frac, 0, 1) * 20)}:${empty}`;
    if (this['_cd' + act] === k) return;
    this['_cd' + act] = k;
    const el = this.btn[act];
    el.style.setProperty('--cd', `${Math.round(U.clamp(frac, 0, 1) * 360)}deg`);
    el.classList.toggle('cooling', frac > 0);
    el.classList.toggle('empty', !!empty);
  }
}
