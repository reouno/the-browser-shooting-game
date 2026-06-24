import Phaser from 'phaser';
import { COLORS, GAME_HEIGHT, GAME_WIDTH, PLAYER } from '../config';
import { PlayerBullet } from '../objects/Bullets';
import { audio } from '../systems/AudioManager';
import { tilt } from '../systems/TiltControl';

interface Keys {
  up: Phaser.Input.Keyboard.Key;
  down: Phaser.Input.Keyboard.Key;
  left: Phaser.Input.Keyboard.Key;
  right: Phaser.Input.Keyboard.Key;
  w: Phaser.Input.Keyboard.Key;
  a: Phaser.Input.Keyboard.Key;
  s: Phaser.Input.Keyboard.Key;
  d: Phaser.Input.Keyboard.Key;
  focus: Phaser.Input.Keyboard.Key;
  focus2: Phaser.Input.Keyboard.Key;
}

export class Player extends Phaser.Physics.Arcade.Sprite {
  power = 1;
  lives = PLAYER.lives;
  invulnUntil = 0;
  focusing = false;
  /** focus requested by touch-and-hold (set by GameScene) */
  externalFocus = false;
  private keys: Keys;
  private bullets: Phaser.Physics.Arcade.Group;
  private nextFire = 0;
  private core: Phaser.GameObjects.Image;
  private trail: Phaser.GameObjects.Particles.ParticleEmitter;

  constructor(scene: Phaser.Scene, bullets: Phaser.Physics.Arcade.Group) {
    super(scene, GAME_WIDTH / 2, GAME_HEIGHT - 90, 'player');
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.bullets = bullets;
    this.setDepth(50);
    this.setCollideWorldBounds(true);
    const body = this.body as Phaser.Physics.Arcade.Body;
    body.setCircle(14, this.width / 2 - 14, this.height / 2 - 14);

    // visible "true hitbox" core, shown brighter while focusing
    this.core = scene.add.image(this.x, this.y, 'playerCore').setDepth(51).setAlpha(0.0);

    const kb = scene.input.keyboard!;
    this.keys = {
      up: kb.addKey('UP'),
      down: kb.addKey('DOWN'),
      left: kb.addKey('LEFT'),
      right: kb.addKey('RIGHT'),
      w: kb.addKey('W'),
      a: kb.addKey('A'),
      s: kb.addKey('S'),
      d: kb.addKey('D'),
      focus: kb.addKey('SHIFT'),
      focus2: kb.addKey('Z'),
    };

    this.trail = scene.add.particles(0, 0, 'spark', {
      speedY: { min: 60, max: 120 },
      lifespan: 280,
      scale: { start: 0.6, end: 0 },
      alpha: { start: 0.7, end: 0 },
      tint: COLORS.player,
      frequency: 30,
      follow: this,
      followOffset: { x: 0, y: 16 },
      blendMode: 'ADD',
    });
    this.trail.setDepth(40);
  }

  get isInvuln() {
    return this.scene.time.now < this.invulnUntil;
  }

  coreX() {
    return this.x;
  }
  coreY() {
    return this.y - 2;
  }

  update(time: number, overdrive: boolean) {
    if (!this.active) return;
    const k = this.keys;
    this.focusing = k.focus.isDown || k.focus2.isDown || this.externalFocus;
    const speed = this.focusing ? PLAYER.focusSpeed : PLAYER.speed;

    let vx = 0;
    let vy = 0;
    if (k.left.isDown || k.a.isDown) vx -= 1;
    if (k.right.isDown || k.d.isDown) vx += 1;
    if (k.up.isDown || k.w.isDown) vy -= 1;
    if (k.down.isDown || k.s.isDown) vy += 1;

    // tilt (mobile) adds to keyboard; partial tilt = partial speed
    tilt.update();
    if (tilt.enabled) {
      vx += tilt.x;
      vy += tilt.y;
    }

    // normalise only when the combined vector exceeds unit length, so small
    // tilts still move slowly but diagonals never exceed full speed
    const len = Math.hypot(vx, vy);
    if (len > 1) {
      vx /= len;
      vy /= len;
    }
    this.setVelocity(vx * speed, vy * speed);

    // core follows; brightens under focus
    this.core.setPosition(this.coreX(), this.coreY());
    this.core.setAlpha(this.focusing ? 1 : 0.0);
    this.core.setScale(this.focusing ? 1 : 0.8);

    // blink while invulnerable
    if (this.isInvuln) {
      this.setAlpha(0.4 + 0.3 * Math.sin(time / 40));
    } else {
      this.setAlpha(1);
    }

    // auto fire
    if (time >= this.nextFire) {
      this.fire(overdrive);
      const delay = overdrive ? 70 : Math.max(70, PLAYER.baseFireDelay - this.power * 6);
      this.nextFire = time + delay * (this.focusing ? 0.92 : 1);
    }
  }

  private shoot(angleOffsetDeg: number, dx: number, overdrive: boolean) {
    const b = this.bullets.get(this.x + dx, this.y - 18) as PlayerBullet | null;
    if (!b) return;
    const ang = -Math.PI / 2 + angleOffsetDeg * (Math.PI / 180);
    if (overdrive) {
      b.fire(this.x + dx, this.y - 18, ang, 900, 4, 2, 'pbulletOD');
    } else {
      const dmg = this.power >= 4 ? 2 : 1;
      const pierce = this.power >= 4 ? 1 : 0;
      b.fire(this.x + dx, this.y - 18, ang, 760, dmg, pierce, 'pbullet');
    }
  }

  private fire(overdrive: boolean) {
    audio.play('shot');
    const narrow = this.focusing ? 0.5 : 1;
    if (overdrive) {
      // dense overdrive beam fan
      this.shoot(0, 0, true);
      this.shoot(-7 * narrow, -10, true);
      this.shoot(7 * narrow, 10, true);
      this.shoot(-16 * narrow, -16, true);
      this.shoot(16 * narrow, 16, true);
      return;
    }
    switch (this.power) {
      case 1:
        this.shoot(0, 0, false);
        break;
      case 2:
        this.shoot(0, -6, false);
        this.shoot(0, 6, false);
        break;
      case 3:
        this.shoot(0, 0, false);
        this.shoot(-9 * narrow, -8, false);
        this.shoot(9 * narrow, 8, false);
        break;
      case 4:
        this.shoot(-4, -6, false);
        this.shoot(4, 6, false);
        this.shoot(-13 * narrow, -10, false);
        this.shoot(13 * narrow, 10, false);
        break;
      default: // 5+
        this.shoot(0, 0, false);
        this.shoot(-8 * narrow, -7, false);
        this.shoot(8 * narrow, 7, false);
        this.shoot(-20 * narrow, -14, false);
        this.shoot(20 * narrow, 14, false);
        break;
    }
  }

  addPower(n = 1) {
    this.power = Phaser.Math.Clamp(this.power + n, 1, 5);
  }

  /** Called when the player is hit. Returns true if this was a fatal hit. */
  hit(): boolean {
    this.lives -= 1;
    this.power = Math.max(1, this.power - 1);
    this.invulnUntil = this.scene.time.now + PLAYER.invulnMs;
    return this.lives <= 0;
  }

  grantInvuln(ms: number) {
    this.invulnUntil = Math.max(this.invulnUntil, this.scene.time.now + ms);
  }

  destroy(fromScene?: boolean) {
    this.core?.destroy();
    this.trail?.destroy();
    super.destroy(fromScene);
  }
}
