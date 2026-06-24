import Phaser from 'phaser';
import { GAME_WIDTH } from '../config';
import { firePattern } from '../objects/patterns';
import type { BossSpec } from '../types';
import type { LevelScale } from './Enemy';

export class Boss extends Phaser.Physics.Arcade.Sprite {
  spec!: BossSpec;
  hp = 1;
  maxHp = 1;
  phaseIndex = 0;
  entering = true;
  defeated = false;
  private t = 0;
  /** integrated horizontal-sweep phase — advancing it (instead of multiplying
   *  absolute time by a per-phase frequency) keeps x continuous across phase
   *  changes, so the boss never "teleports" when moveSpeed changes. */
  private movePhase = 0;
  private spinDeg = 0;
  private fireTimer = 800;
  private hoverY = 120;
  private lvScale!: LevelScale;
  private flashUntil = 0;

  constructor(scene: Phaser.Scene) {
    super(scene, GAME_WIDTH / 2, -120, 'boss');
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setDepth(25);
    this.setActive(false).setVisible(false);
  }

  spawn(spec: BossSpec, scaleData: LevelScale) {
    this.spec = spec;
    this.lvScale = scaleData;
    this.hp = Math.ceil(spec.hp * (0.7 + 0.3 * scaleData.enemyHpMul));
    this.maxHp = this.hp;
    this.phaseIndex = 0;
    this.entering = true;
    this.defeated = false;
    this.t = 0;
    this.movePhase = 0;
    this.spinDeg = 0;
    this.fireTimer = 1200;
    this.setPosition(GAME_WIDTH / 2, -120);
    this.enableBody(true, GAME_WIDTH / 2, -120, true, true);
    const body = this.body as Phaser.Physics.Arcade.Body;
    body.setSize(this.width * 0.8, this.height * 0.6);
    body.setOffset(this.width * 0.1, this.height * 0.1);
    this.setTint(spec.phases[0].tint);
  }

  private currentPhase() {
    return this.spec.phases[this.phaseIndex];
  }

  private updatePhase() {
    const frac = this.hp / this.maxHp;
    let idx = 0;
    for (let i = 0; i < this.spec.phases.length; i++) {
      if (frac <= this.spec.phases[i].hpThreshold) idx = i;
    }
    if (idx !== this.phaseIndex) {
      this.phaseIndex = idx;
      this.setTint(this.currentPhase().tint);
      this.fireTimer = 600;
      this.flashUntil = this.scene.time.now + 200;
    }
  }

  tick(dtMs: number, targetX: number, targetYPos: number, group: Phaser.Physics.Arcade.Group) {
    if (!this.active) return;
    this.t += dtMs;
    const dt = dtMs / 1000;

    if (this.entering) {
      // constant-speed descent (framerate-independent)
      this.y += 240 * dt;
      if (this.y >= this.hoverY) {
        this.y = this.hoverY;
        this.entering = false;
      }
    } else {
      const phase = this.currentPhase();
      // integrate the sweep phase so a changing moveSpeed alters the *rate*,
      // not the absolute position (no teleport on phase transitions).
      this.movePhase += dt * 0.6 * phase.moveSpeed;
      this.x = GAME_WIDTH / 2 + Math.sin(this.movePhase) * (GAME_WIDTH / 2 - 90);
      this.y = this.hoverY + Math.sin(this.t * 0.0011) * 16;

      this.fireTimer -= dtMs;
      if (this.fireTimer <= 0) {
        this.fireTimer = phase.fireEveryMs / this.lvScale.fireRateMul;
        for (const p of phase.patterns) {
          this.spinDeg = firePattern(
            {
              group,
              ox: this.x,
              oy: this.y + 20,
              targetX,
              targetY: targetYPos,
              baseSpeed: this.lvScale.bulletSpeed,
              spinDeg: this.spinDeg,
              bulletTint: phase.tint,
            },
            p,
          );
        }
      }
    }

    const body = this.body as Phaser.Physics.Arcade.Body;
    body.reset(this.x, this.y);
    body.setSize(this.width * 0.8, this.height * 0.6);
    body.setOffset(this.width * 0.1, this.height * 0.1);

    if (this.scene.time.now < this.flashUntil) this.setTintFill(0xffffff);
    else this.setTint(this.currentPhase().tint);
  }

  takeDamage(n: number): boolean {
    if (this.entering || this.defeated) return false;
    this.hp -= n;
    this.flashUntil = this.scene.time.now + 50;
    this.updatePhase();
    if (this.hp <= 0) {
      this.defeated = true;
      return true;
    }
    return false;
  }
}
