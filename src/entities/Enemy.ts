import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../config';
import { firePattern } from '../objects/patterns';
import type { EnemySpec } from '../types';

const TEX: Record<string, string> = {
  grunt: 'grunt',
  darter: 'darter',
  weaver: 'weaver',
  turret: 'turret',
  elite: 'elite',
};

export interface LevelScale {
  bulletSpeed: number;
  fireRateMul: number;
  enemyHpMul: number;
  enemySpeedMul: number;
}

export class Enemy extends Phaser.Physics.Arcade.Sprite {
  spec!: EnemySpec;
  hp = 1;
  maxHp = 1;
  private t = 0;
  private spinDeg = 0;
  private fireTimer = 0;
  private baseX = 0;
  private targetY = 130;
  private amp = 0;
  private freq = 0;
  private dwellMs = 6000;
  private speed = 80;
  private lvScale!: LevelScale;
  private flashUntil = 0;

  constructor(scene: Phaser.Scene) {
    super(scene, -100, -100, 'grunt');
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setActive(false).setVisible(false);
    this.setDepth(20);
  }

  spawn(x: number, spec: EnemySpec, scaleData: LevelScale) {
    this.spec = spec;
    this.lvScale = scaleData;
    this.hp = Math.ceil(spec.hp * scaleData.enemyHpMul);
    this.maxHp = this.hp;
    this.t = 0;
    this.spinDeg = Phaser.Math.Between(0, 359);
    this.fireTimer = Phaser.Math.Between(300, 900);
    this.baseX = x;
    this.speed = spec.speed * scaleData.enemySpeedMul;
    this.amp = spec.move === 'sine' ? 70 : spec.move === 'swoop' ? 120 : 30;
    this.freq = 0.0022 + Math.random() * 0.0012;
    this.targetY = Phaser.Math.Between(90, 180);
    this.dwellMs = Phaser.Math.Between(4500, 7000);
    this.setTexture(TEX[spec.kind] ?? 'grunt');
    this.setTint(spec.tint);
    this.enableBody(true, x, -30, true, true);
    const body = this.body as Phaser.Physics.Arcade.Body;
    body.setVelocity(0, 0);
    body.setCircle(this.width * 0.42, this.width * 0.08, this.height * 0.08);
    this.setAngle(0);
  }

  /** Manual, time-scalable movement + firing. dtMs already scaled by overdrive. */
  tick(
    dtMs: number,
    targetX: number,
    targetYPos: number,
    group: Phaser.Physics.Arcade.Group,
  ) {
    if (!this.active) return;
    this.t += dtMs;
    const dt = dtMs / 1000;

    switch (this.spec.move) {
      case 'straight':
        this.y += this.speed * dt;
        this.x = this.baseX + this.amp * Math.sin(this.t * this.freq * 0.5);
        break;
      case 'sine':
        this.y += this.speed * dt;
        this.x = this.baseX + this.amp * Math.sin(this.t * this.freq);
        break;
      case 'swoop': {
        const prog = Math.min(1, this.t / 1400);
        this.y += this.speed * dt * (0.5 + prog);
        this.x = this.baseX + this.amp * Math.sin(this.t * this.freq) * prog;
        break;
      }
      case 'hover': {
        if (this.t < this.dwellMs) {
          // constant-speed descent to the hover line, then hold + bob
          this.y = Math.min(this.targetY, this.y + 150 * dt);
          this.x = this.baseX + this.amp * Math.sin(this.t * this.freq);
        } else {
          this.y += this.speed * dt;
        }
        break;
      }
    }
    this.setRotation(0);

    // keep body synced (we move sprite directly)
    const body = this.body as Phaser.Physics.Arcade.Body;
    body.reset(this.x, this.y);

    // flash on hit
    if (this.scene.time.now < this.flashUntil) this.setTintFill(0xffffff);
    else this.setTint(this.spec.tint);

    // fire
    this.fireTimer -= dtMs;
    if (this.fireTimer <= 0 && this.y > 0 && this.y < GAME_HEIGHT - 60) {
      this.fireTimer = (this.spec.fireEveryMs / this.lvScale.fireRateMul) * Phaser.Math.FloatBetween(0.85, 1.15);
      for (const p of this.spec.patterns) {
        this.spinDeg = firePattern(
          {
            group,
            ox: this.x,
            oy: this.y + 10,
            targetX,
            targetY: targetYPos,
            baseSpeed: this.lvScale.bulletSpeed,
            spinDeg: this.spinDeg,
            bulletTint: this.spec.tint,
          },
          p,
        );
      }
    }

    // despawn off bottom
    if (this.y > GAME_HEIGHT + 50 || this.x < -80 || this.x > GAME_WIDTH + 80) {
      this.kill();
    }
  }

  takeDamage(n: number): boolean {
    this.hp -= n;
    this.flashUntil = this.scene.time.now + 60;
    return this.hp <= 0;
  }

  kill() {
    this.disableBody(true, true);
  }
}
