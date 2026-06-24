import Phaser from 'phaser';
import { COLORS, GAME_HEIGHT, GAME_WIDTH, OVERDRIVE, PLAYER, SCORE, levelScale } from '../config';
import { Boss } from '../entities/Boss';
import { Enemy } from '../entities/Enemy';
import { Player } from '../entities/Player';
import { EnemyBullet, PlayerBullet } from '../objects/Bullets';
import { LEVELS } from '../levels';
import { audio } from '../systems/AudioManager';
import { tilt } from '../systems/TiltControl';

const IS_TOUCH_DEVICE =
  typeof window !== 'undefined' && ('ontouchstart' in window || navigator.maxTouchPoints > 0);
import type { EnemySpec, WaveSpec } from '../types';

export interface HudState {
  score: number;
  hiscore: number;
  lives: number;
  power: number;
  chain: number;
  chainBest: number;
  graze: number;
  overdrive: number;
  overdriveMax: number;
  overdriveActive: boolean;
  overdriveLeft: number;
  multiplier: number;
  level: number;
  bossActive: boolean;
  bossName: string;
  bossHp: number;
  bossHpMax: number;
  banner: string;
  bannerSub: string;
  paused: boolean;
  muted: boolean;
}

type Phase = 'intro' | 'waves' | 'boss' | 'clear' | 'gameover' | 'complete';

interface ScheduledSpawn {
  enemy: EnemySpec;
  x: number;
  atMs: number;
  done: boolean;
}

const HISCORE_KEY = 'prism_hiscore';

export class GameScene extends Phaser.Scene {
  private player!: Player;
  private playerBullets!: Phaser.Physics.Arcade.Group;
  private enemyBullets!: Phaser.Physics.Arcade.Group;
  private enemies!: Phaser.Physics.Arcade.Group;
  private powerups!: Phaser.Physics.Arcade.Group;
  private boss!: Boss;

  private hud!: HudState;
  private lvScale!: ReturnType<typeof levelScale>;
  private phase: Phase = 'intro';
  private levelIndex = 0;

  // wave scheduling
  private waves: WaveSpec[] = [];
  private waveIndex = 0;
  private schedule: ScheduledSpawn[] = [];
  private waveStartAt = 0;
  private waveEmitted = false;

  // timers / banners
  private phaseTimer = 0;

  // overdrive
  private overdriveEndsAt = 0;
  private timeScale = 1;

  // input
  private keyOD!: Phaser.Input.Keyboard.Key;
  private keyODx!: Phaser.Input.Keyboard.Key;
  private keyPause!: Phaser.Input.Keyboard.Key;
  private keyPause2!: Phaser.Input.Keyboard.Key;
  private keyMute!: Phaser.Input.Keyboard.Key;
  private paused = false;

  // touch input (mobile): tap = overdrive; tilt-on → hold = focus; tilt-off → drag = move
  private pointerDownAt = 0;
  private pointerMoved = false;
  private pointerStart = { x: 0, y: 0 };
  private dragging = false;
  private dragTarget = { x: 0, y: 0 };

  // starfield
  private stars: { img: Phaser.GameObjects.Image; speed: number }[] = [];

  constructor() {
    super('Game');
  }

  create(data: { level?: number; carry?: Partial<HudState> }) {
    this.levelIndex = (data.level ?? 1) - 1;
    this.cameras.main.setBackgroundColor(COLORS.bg0);
    this.buildStarfield();

    this.playerBullets = this.physics.add.group({ classType: PlayerBullet, maxSize: 400, runChildUpdate: false });
    this.enemyBullets = this.physics.add.group({ classType: EnemyBullet, maxSize: 2200, runChildUpdate: false });
    this.enemies = this.physics.add.group({ classType: Enemy, maxSize: 80, runChildUpdate: false });
    this.powerups = this.physics.add.group({ maxSize: 40 });

    this.player = new Player(this, this.playerBullets);
    this.boss = new Boss(this);

    const hi = Number(localStorage.getItem(HISCORE_KEY) ?? '0');
    this.hud = {
      score: data.carry?.score ?? 0,
      hiscore: hi,
      lives: data.carry?.lives ?? PLAYER.lives,
      power: data.carry?.power ?? 1,
      chain: 0,
      chainBest: data.carry?.chainBest ?? 0,
      graze: data.carry?.graze ?? 0,
      overdrive: data.carry?.overdrive ?? 0,
      overdriveMax: OVERDRIVE.max,
      overdriveActive: false,
      overdriveLeft: 0,
      multiplier: 1,
      level: this.levelIndex + 1,
      bossActive: false,
      bossName: '',
      bossHp: 0,
      bossHpMax: 1,
      banner: '',
      bannerSub: '',
      paused: false,
      muted: audio.isMuted(),
    };
    this.player.lives = this.hud.lives;
    this.player.power = this.hud.power;
    this.registry.set('hud', this.hud);

    // input
    const kb = this.input.keyboard!;
    this.keyOD = kb.addKey('SPACE');
    this.keyODx = kb.addKey('X');
    this.keyPause = kb.addKey('P');
    this.keyPause2 = kb.addKey('ESC');
    this.keyMute = kb.addKey('M');

    this.setupTouch();

    // collisions (efficient many-vs-many)
    this.physics.add.overlap(this.playerBullets, this.enemies, this.onBulletEnemy, undefined, this);
    this.physics.add.overlap(this.playerBullets, this.boss, this.onBulletBoss, undefined, this);
    this.physics.add.overlap(this.player, this.powerups, this.onPowerup, undefined, this);

    // launch overlay UI scene once
    if (!this.scene.isActive('UI')) this.scene.launch('UI');

    this.startLevel(this.levelIndex);

    audio.startBgm();
    this.events.once('shutdown', () => audio.stopBgm());
  }

  // ── Level / wave control ───────────────────────────────────────────────────
  private startLevel(index: number) {
    const lv = LEVELS[index];
    this.lvScale = levelScale(lv.level);
    this.waves = lv.waves;
    this.waveIndex = 0;
    this.hud.level = lv.level;
    this.phase = 'intro';
    this.phaseTimer = 1700;
    this.hud.banner = `STAGE ${lv.level}`;
    this.hud.bannerSub = lv.boss.name + ' AHEAD';
  }

  private beginWave(i: number) {
    const wave = this.waves[i];
    this.schedule = [];
    let cursor = wave.delayMs;
    for (const s of wave.spawns) {
      for (let c = 0; c < s.count; c++) {
        const x = this.resolveX(s.x, c, s.count);
        this.schedule.push({ enemy: s.enemy, x, atMs: cursor, done: false });
        cursor += s.spacingMs;
      }
    }
    this.waveStartAt = this.time.now;
    this.waveEmitted = false;
  }

  private resolveX(x: number | 'sweep' | 'random' | undefined, c: number, count: number): number {
    const m = 50;
    if (x === 'random' || x === undefined) return Phaser.Math.Between(m, GAME_WIDTH - m);
    if (x === 'sweep') return m + ((GAME_WIDTH - 2 * m) * c) / Math.max(1, count - 1);
    return m + (GAME_WIDTH - 2 * m) * x;
  }

  private spawnEnemy(spec: EnemySpec, x: number) {
    const e = this.enemies.get() as Enemy | null;
    if (!e) return;
    e.spawn(x, spec, this.lvScale);
  }

  // ── Update loop ────────────────────────────────────────────────────────────
  update(time: number, delta: number) {
    // pause / mute toggles read before any early return
    if (Phaser.Input.Keyboard.JustDown(this.keyPause) || Phaser.Input.Keyboard.JustDown(this.keyPause2)) {
      this.togglePause();
    }
    if (Phaser.Input.Keyboard.JustDown(this.keyMute)) {
      this.hud.muted = audio.toggleMute();
    }
    if (this.paused) return;

    const d = Math.min(delta, 40); // clamp spikes
    this.updateStars(d);

    // overdrive lifecycle
    const odActive = this.hud.overdriveActive;
    if (Phaser.Input.Keyboard.JustDown(this.keyOD) || Phaser.Input.Keyboard.JustDown(this.keyODx)) {
      this.tryOverdrive();
    }
    if (odActive && time >= this.overdriveEndsAt) this.endOverdrive();
    this.timeScale = this.hud.overdriveActive ? OVERDRIVE.timeScale : 1;
    this.hud.overdriveLeft = this.hud.overdriveActive ? Math.max(0, this.overdriveEndsAt - time) : 0;

    const dScaled = d * this.timeScale;

    // entities
    if (this.phase !== 'gameover') {
      this.player.update(time, this.hud.overdriveActive);
      this.applyTouchDrag(); // overrides velocity when finger-dragging (tilt off)
    }

    this.enemies.getChildren().forEach((obj) => {
      const e = obj as Enemy;
      if (e.active) e.tick(dScaled, this.player.x, this.player.y, this.enemyBullets);
    });
    if (this.boss.active) this.boss.tick(dScaled, this.player.x, this.player.y, this.enemyBullets);

    // enemy bullets are physics-driven; apply slow-mo + cull offscreen
    this.applyBulletTimeScale();
    this.cullBullets();

    // manual fine-grained collisions + graze
    if (this.phase !== 'gameover') this.checkPlayerDanger(time);

    this.updatePowerups(dScaled);

    // phase state machine
    this.advancePhase(time, d);

    // boss hud
    if (this.boss.active) {
      this.hud.bossActive = true;
      this.hud.bossHp = Math.max(0, this.boss.hp);
      this.hud.bossHpMax = this.boss.maxHp;
      this.hud.bossName = this.boss.spec.name;
    } else {
      this.hud.bossActive = false;
    }
  }

  private advancePhase(time: number, d: number) {
    this.phaseTimer -= d;
    switch (this.phase) {
      case 'intro':
        if (this.phaseTimer <= 0) {
          this.hud.banner = '';
          this.hud.bannerSub = '';
          this.phase = 'waves';
          tilt.calibrate(); // neutral = however the phone is held now
          this.beginWave(0);
        }
        break;
      case 'waves':
        this.tickWaves(time);
        break;
      case 'boss':
        if (this.boss.defeated && this.boss.active) {
          this.onBossDefeated();
        }
        break;
      case 'clear':
        if (this.phaseTimer <= 0) {
          if (this.levelIndex >= LEVELS.length - 1) {
            this.phase = 'complete';
            this.finish(true);
          } else {
            this.levelIndex += 1;
            this.startLevel(this.levelIndex);
          }
        }
        break;
      default:
        break;
    }
  }

  private tickWaves(time: number) {
    // emit scheduled spawns
    const elapsed = time - this.waveStartAt;
    let pending = false;
    for (const s of this.schedule) {
      if (!s.done) {
        if (elapsed >= s.atMs) {
          this.spawnEnemy(s.enemy, s.x);
          s.done = true;
        } else {
          pending = true;
        }
      }
    }
    if (!pending) this.waveEmitted = true;

    const enemiesAlive = this.countActive(this.enemies);
    const waveTimeout = elapsed > 14000;
    if (this.waveEmitted && (enemiesAlive === 0 || waveTimeout)) {
      this.waveIndex += 1;
      if (this.waveIndex >= this.waves.length) {
        this.spawnBoss();
      } else {
        this.beginWave(this.waveIndex);
      }
    }
  }

  private spawnBoss() {
    this.phase = 'boss';
    const lv = LEVELS[this.levelIndex];
    this.boss.spawn(lv.boss, this.lvScale);
    this.hud.banner = 'WARNING';
    this.hud.bannerSub = lv.boss.name;
    this.time.delayedCall(1500, () => {
      if (this.phase === 'boss') {
        this.hud.banner = '';
        this.hud.bannerSub = '';
      }
    });
    audio.play('overdrive');
  }

  private onBossDefeated() {
    const score = LEVELS[this.levelIndex].boss.baseScore;
    this.addScore(score, this.boss.x, this.boss.y, true);
    this.bigExplosion(this.boss.x, this.boss.y);
    audio.play('bossDie');
    this.boss.disableBody(true, true);
    this.clearEnemyBullets(true);
    this.phase = 'clear';
    this.phaseTimer = 2600;
    this.hud.banner = `STAGE ${this.hud.level} CLEAR`;
    this.hud.bannerSub = this.levelIndex >= LEVELS.length - 1 ? 'FINAL TARGET DOWN' : '+' + score;
    // small reward
    this.cameras.main.flash(400, 120, 200, 255);
  }

  // ── Overdrive ──────────────────────────────────────────────────────────────
  private tryOverdrive() {
    if (this.hud.overdriveActive) return;
    if (this.hud.overdrive < OVERDRIVE.max) return;
    this.hud.overdriveActive = true;
    this.hud.overdrive = 0;
    this.hud.multiplier = OVERDRIVE.startMult;
    this.overdriveEndsAt = this.time.now + OVERDRIVE.durationMs;
    this.player.grantInvuln(PLAYER.bombInvulnMs);
    audio.play('overdrive');
    this.cameras.main.flash(220, 150, 110, 255);
    this.cameras.main.shake(160, 0.006);
    // clear-screen bullets → graze score
    this.clearEnemyBullets(false, true);
  }

  private endOverdrive() {
    this.hud.overdriveActive = false;
    this.hud.multiplier = 1;
  }

  private applyBulletTimeScale() {
    const s = this.timeScale;
    const arr = this.enemyBullets.getChildren();
    for (let i = 0; i < arr.length; i++) {
      const b = arr[i] as EnemyBullet;
      if (b.active) b.applyTimeScale(s);
    }
  }

  /** Recycle bullets that have left the playfield (replaces per-object preUpdate). */
  private cullBullets() {
    const M = 60;
    const eb = this.enemyBullets.getChildren();
    for (let i = 0; i < eb.length; i++) {
      const b = eb[i] as EnemyBullet;
      if (b.active && (b.y < -M || b.y > GAME_HEIGHT + M || b.x < -M || b.x > GAME_WIDTH + M)) b.kill();
    }
    const pb = this.playerBullets.getChildren();
    for (let i = 0; i < pb.length; i++) {
      const b = pb[i] as PlayerBullet;
      if (b.active && (b.y < -M || b.y > GAME_HEIGHT + M || b.x < -M || b.x > GAME_WIDTH + M)) b.kill();
    }
  }

  // ── Player danger: bullet hit + graze + enemy ram ─────────────────────────
  private checkPlayerDanger(time: number) {
    const cx = this.player.coreX();
    const cy = this.player.coreY();
    const core = PLAYER.coreRadius;
    const grazeR = PLAYER.grazeRadius;
    const grazeR2 = grazeR * grazeR;
    const invuln = this.player.isInvuln;

    // enemy bullets
    const bullets = this.enemyBullets.getChildren();
    for (let i = 0; i < bullets.length; i++) {
      const b = bullets[i] as EnemyBullet;
      if (!b.active) continue;
      const dx = b.x - cx;
      const dy = b.y - cy;
      const dist2 = dx * dx + dy * dy;
      const hitR = b.hitRadius + core;
      if (!invuln && dist2 <= hitR * hitR) {
        this.playerHit(time);
        return;
      } else if (!b.grazed && dist2 <= grazeR2) {
        b.grazed = true;
        this.onGraze();
      }
    }

    // enemy ramming
    if (!invuln) {
      const arr = this.enemies.getChildren();
      for (let i = 0; i < arr.length; i++) {
        const e = arr[i] as Enemy;
        if (!e.active) continue;
        const rr = e.width * 0.42 + core;
        const dx = e.x - cx;
        const dy = e.y - cy;
        if (dx * dx + dy * dy <= rr * rr) {
          this.playerHit(time);
          return;
        }
      }
      // boss ramming
      if (this.boss.active && !this.boss.entering) {
        const rr = this.boss.width * 0.36 + core;
        const dx = this.boss.x - cx;
        const dy = this.boss.y - cy;
        if (dx * dx + dy * dy <= rr * rr) this.playerHit(time);
      }
    }
  }

  private onGraze() {
    this.hud.graze += 1;
    this.hud.overdrive = Math.min(OVERDRIVE.max, this.hud.overdrive + OVERDRIVE.grazeGain);
    if (this.hud.overdriveActive) {
      this.hud.multiplier = Math.min(OVERDRIVE.maxMult, this.hud.multiplier + OVERDRIVE.grazeMultStep);
    }
    const odMult = this.hud.overdriveActive ? this.hud.multiplier : 1;
    this.hud.score += Math.round(SCORE.grazeBase * odMult);
    audio.play('graze');
    this.spawnSpark(this.player.coreX(), this.player.coreY() - 6, COLORS.graze, 1);
  }

  private playerHit(time: number) {
    const fatal = this.player.hit();
    this.hud.lives = this.player.lives;
    this.hud.power = this.player.power;
    this.hud.chain = 0;
    if (this.hud.overdriveActive) this.endOverdrive();
    audio.play('playerHit');
    this.cameras.main.shake(260, 0.012);
    this.cameras.main.flash(180, 255, 60, 90);
    this.bigExplosion(this.player.x, this.player.y, 0xff6688);
    // clear nearby bullets to give breathing room
    this.clearBulletsNear(this.player.x, this.player.y, 110);

    if (fatal) {
      this.phase = 'gameover';
      this.player.setVisible(false);
      this.player.disableBody(true, false);
      this.phaseTimer = 0;
      this.time.delayedCall(1400, () => this.finish(false));
    } else {
      void time;
    }
  }

  // ── Collisions (physics callbacks) ────────────────────────────────────────
  private onBulletEnemy: Phaser.Types.Physics.Arcade.ArcadePhysicsCallback = (bulletObj, enemyObj) => {
    const bullet = bulletObj as PlayerBullet;
    const enemy = enemyObj as Enemy;
    if (!bullet.active || !enemy.active) return;
    const dead = enemy.takeDamage(bullet.damage);
    audio.play('enemyHit');
    if (bullet.pierce > 0) bullet.pierce -= 1;
    else bullet.kill();
    if (dead) this.killEnemy(enemy);
  };

  // NOTE: overlap(group, sprite) calls back sprite-first → (boss, bullet).
  private onBulletBoss: Phaser.Types.Physics.Arcade.ArcadePhysicsCallback = (_bossObj, bulletObj) => {
    const bullet = bulletObj as PlayerBullet;
    if (!bullet.active || !this.boss.active || this.boss.entering) return;
    const dead = this.boss.takeDamage(bullet.damage);
    audio.play('enemyHit');
    if (bullet.pierce > 0) bullet.pierce -= 1;
    else bullet.kill();
    if (dead) this.boss.defeated = true;
  };

  private killEnemy(enemy: Enemy) {
    const spec = enemy.spec;
    this.hud.chain += 1;
    this.hud.chainBest = Math.max(this.hud.chainBest, this.hud.chain);
    this.hud.overdrive = Math.min(OVERDRIVE.max, this.hud.overdrive + OVERDRIVE.killGain);
    this.addScore(spec.baseScore, enemy.x, enemy.y, false);
    this.spawnExplosion(enemy.x, enemy.y, spec.tint);
    audio.play('enemyDie');
    // drops
    if (Math.random() < spec.dropChance) this.spawnPowerup(enemy.x, enemy.y, 'powerup');
    else if (spec.kind === 'elite' && Math.random() < 0.12) this.spawnPowerup(enemy.x, enemy.y, 'lifeup');
    enemy.kill();
  }

  private scoreMultiplier() {
    const tier = Math.min(SCORE.chainMaxTier, Math.floor(this.hud.chain / SCORE.chainPerTier));
    const chainMult = 1 + tier;
    const odMult = this.hud.overdriveActive ? this.hud.multiplier : 1;
    return chainMult * odMult;
  }

  private addScore(base: number, x: number, y: number, big: boolean) {
    const mult = this.scoreMultiplier();
    const gained = Math.round(base * this.lvScale.scoreBonus * mult);
    this.hud.score += gained;
    if (this.hud.score > this.hud.hiscore) this.hud.hiscore = this.hud.score;
    this.floatText(x, y, '+' + gained, big ? 18 : 12, big ? COLORS.graze : 0xffffff);
  }

  // ── Power-ups ──────────────────────────────────────────────────────────────
  private spawnPowerup(x: number, y: number, kind: 'powerup' | 'lifeup') {
    const p = this.powerups.get(x, y, kind) as Phaser.Physics.Arcade.Image | null;
    if (!p) return;
    p.setActive(true).setVisible(true);
    p.setTexture(kind);
    p.setData('kind', kind);
    p.setDepth(30);
    const body = p.body as Phaser.Physics.Arcade.Body;
    body.reset(x, y);
    body.setCircle(11);
    p.setData('sway', Phaser.Math.FloatBetween(0, Math.PI * 2));
  }

  private updatePowerups(dScaled: number) {
    void dScaled;
    this.powerups.getChildren().forEach((obj) => {
      const p = obj as Phaser.Physics.Arcade.Image;
      if (!p.active) return;
      p.y += 1.4;
      p.x += Math.sin((p.getData('sway') as number) + p.y * 0.03) * 0.8;
      p.angle += 2;
      if (p.y > GAME_HEIGHT + 30) p.setActive(false).setVisible(false);
    });
  }

  private onPowerup: Phaser.Types.Physics.Arcade.ArcadePhysicsCallback = (_playerObj, pObj) => {
    const p = pObj as Phaser.Physics.Arcade.Image;
    if (!p.active) return;
    const kind = p.getData('kind') as string;
    if (kind === 'lifeup') {
      this.player.lives = Math.min(6, this.player.lives + 1);
      this.hud.lives = this.player.lives;
      this.floatText(p.x, p.y, '1UP', 16, 0xff8fb0);
    } else {
      this.player.addPower(1);
      this.hud.power = this.player.power;
      this.hud.score += 250;
      this.floatText(p.x, p.y, 'POWER', 12, COLORS.powerup);
    }
    audio.play('powerup');
    p.setActive(false).setVisible(false);
  };

  // ── Bullet clearing helpers ────────────────────────────────────────────────
  private clearEnemyBullets(silent: boolean, asGraze = false) {
    const arr = this.enemyBullets.getChildren();
    for (let i = 0; i < arr.length; i++) {
      const b = arr[i] as EnemyBullet;
      if (!b.active) continue;
      if (asGraze) {
        this.hud.score += Math.round(SCORE.grazeBase * this.hud.multiplier * 0.5);
        this.hud.graze += 1;
      }
      this.spawnSpark(b.x, b.y, COLORS.overdrive, 0);
      b.kill();
    }
    if (!silent) audio.play('graze');
  }

  private clearBulletsNear(x: number, y: number, r: number) {
    const r2 = r * r;
    const arr = this.enemyBullets.getChildren();
    for (let i = 0; i < arr.length; i++) {
      const b = arr[i] as EnemyBullet;
      if (!b.active) continue;
      const dx = b.x - x;
      const dy = b.y - y;
      if (dx * dx + dy * dy <= r2) b.kill();
    }
  }

  // ── Touch controls (mobile) ────────────────────────────────────────────────
  // tap = overdrive. With tilt active: hold = focus. Without tilt (sensor blocked
  // / unsupported): drag your finger and the ship follows it — so the game is
  // always playable on a phone.
  private setupTouch() {
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (!this.isTouch(p) || this.paused) return;
      this.pointerDownAt = this.time.now;
      this.pointerMoved = false;
      this.pointerStart = { x: p.x, y: p.y };
      if (tilt.enabled) {
        this.player.externalFocus = true; // hold to focus
      } else {
        this.dragging = true; // drag to move
        this.setDragTarget(p);
      }
    });
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (!p.isDown || !this.isTouch(p)) return;
      if (Phaser.Math.Distance.Between(p.x, p.y, this.pointerStart.x, this.pointerStart.y) > 14) {
        this.pointerMoved = true;
      }
      if (this.dragging && !tilt.enabled) this.setDragTarget(p);
    });
    this.input.on('pointerup', (p: Phaser.Input.Pointer) => {
      if (!this.isTouch(p)) return;
      this.player.externalFocus = false;
      this.dragging = false;
      if (this.paused || this.phase === 'gameover') return;
      const held = this.time.now - this.pointerDownAt;
      if (held < 200 && !this.pointerMoved) this.tryOverdrive(); // quick tap = overdrive
    });
  }

  private setDragTarget(p: Phaser.Input.Pointer) {
    // sit the ship a little above the finger so it isn't hidden
    this.dragTarget.x = p.x;
    this.dragTarget.y = p.y - 60;
  }

  /** Drive the ship toward the finger when dragging (tilt-off fallback). */
  private applyTouchDrag() {
    if (!this.dragging || tilt.enabled || this.phase === 'gameover') return;
    const dx = this.dragTarget.x - this.player.x;
    const dy = this.dragTarget.y - this.player.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 2) {
      this.player.setVelocity(0, 0);
      return;
    }
    const sp = Math.min(dist * 14, 1000); // rush to finger, then settle
    this.player.setVelocity((dx / dist) * sp, (dy / dist) * sp);
  }

  private isTouch(p: Phaser.Input.Pointer): boolean {
    const t = (p.event as { pointerType?: string } | undefined)?.pointerType;
    // real mobile reports 'touch'; tolerate missing type on touch-only devices,
    // but never treat an explicit 'mouse'/'pen' as touch (so desktop clicks are ignored)
    return t === 'touch' || (t === undefined && IS_TOUCH_DEVICE);
  }

  // ── Pause / finish ─────────────────────────────────────────────────────────
  private togglePause() {
    if (this.phase === 'gameover' || this.phase === 'complete') return;
    this.paused = !this.paused;
    this.hud.paused = this.paused;
    if (this.paused) {
      this.physics.pause();
      audio.stopBgm();
    } else {
      this.physics.resume();
      audio.startBgm();
    }
  }

  private finish(win: boolean) {
    localStorage.setItem(HISCORE_KEY, String(Math.max(this.hud.hiscore, this.hud.score)));
    audio.stopBgm();
    this.scene.stop('UI');
    this.scene.start('GameOver', { win, score: this.hud.score, chainBest: this.hud.chainBest, level: this.hud.level });
  }

  private countActive(group: Phaser.Physics.Arcade.Group) {
    let n = 0;
    group.getChildren().forEach((o) => {
      if ((o as Phaser.GameObjects.GameObject & { active: boolean }).active) n++;
    });
    return n;
  }

  // ── FX ─────────────────────────────────────────────────────────────────────
  private spawnSpark(x: number, y: number, tint: number, kind: number) {
    const e = this.add.particles(x, y, kind === 1 ? 'spark' : 'px', {
      speed: { min: 30, max: 120 },
      lifespan: 260,
      quantity: kind === 1 ? 6 : 3,
      scale: { start: 0.9, end: 0 },
      tint,
      blendMode: 'ADD',
      emitting: false,
    });
    e.setDepth(45);
    e.explode();
    this.time.delayedCall(300, () => e.destroy());
  }

  private spawnExplosion(x: number, y: number, tint: number) {
    const e = this.add.particles(x, y, 'spark', {
      speed: { min: 60, max: 220 },
      lifespan: 380,
      quantity: 12,
      scale: { start: 1.1, end: 0 },
      tint,
      blendMode: 'ADD',
      emitting: false,
    });
    e.setDepth(45);
    e.explode();
    this.time.delayedCall(420, () => e.destroy());
  }

  private bigExplosion(x: number, y: number, tint = 0xfff0a0) {
    for (let i = 0; i < 4; i++) {
      this.time.delayedCall(i * 90, () => {
        const ox = x + Phaser.Math.Between(-40, 40);
        const oy = y + Phaser.Math.Between(-30, 30);
        this.spawnExplosion(ox, oy, tint);
        audio.play('enemyDie');
      });
    }
    this.cameras.main.shake(200, 0.008);
  }

  private floatText(x: number, y: number, text: string, size: number, color: number) {
    const t = this.add
      .text(x, y, text, {
        fontFamily: 'monospace',
        fontSize: `${size}px`,
        color: '#' + color.toString(16).padStart(6, '0'),
        stroke: '#000000',
        strokeThickness: 3,
      })
      .setOrigin(0.5)
      .setDepth(60);
    this.tweens.add({
      targets: t,
      y: y - 26,
      alpha: 0,
      duration: 650,
      ease: 'Cubic.out',
      onComplete: () => t.destroy(),
    });
  }

  // ── Starfield ──────────────────────────────────────────────────────────────
  private buildStarfield() {
    for (let i = 0; i < 90; i++) {
      const layer = i % 3;
      const img = this.add
        .image(Phaser.Math.Between(0, GAME_WIDTH), Phaser.Math.Between(0, GAME_HEIGHT), 'star')
        .setDepth(1)
        .setAlpha(0.3 + layer * 0.25)
        .setScale(1 + layer);
      img.setTint([0x5577ff, 0x88aaff, 0xffffff][layer]);
      this.stars.push({ img, speed: 30 + layer * 55 });
    }
  }

  private updateStars(d: number) {
    const dt = d / 1000;
    for (const s of this.stars) {
      s.img.y += s.speed * dt;
      if (s.img.y > GAME_HEIGHT) {
        s.img.y = 0;
        s.img.x = Phaser.Math.Between(0, GAME_WIDTH);
      }
    }
  }
}
