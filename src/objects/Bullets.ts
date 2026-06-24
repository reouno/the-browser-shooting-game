import Phaser from 'phaser';

export class EnemyBullet extends Phaser.Physics.Arcade.Image {
  grazed = false;
  /** logical collision radius for the player core check */
  hitRadius = 6;

  constructor(scene: Phaser.Scene) {
    super(scene, -100, -100, 'ebullet');
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setActive(false).setVisible(false);
  }

  fire(
    x: number,
    y: number,
    angleRad: number,
    speed: number,
    texture: string,
    tint: number,
    radius: number,
    scale: number,
  ) {
    this.grazed = false;
    this.hitRadius = radius;
    this.setTexture(texture);
    this.enableBody(true, x, y, true, true);
    this.setScale(scale);
    this.setTint(tint);
    this.setRotation(angleRad - Math.PI / 2);
    const body = this.body as Phaser.Physics.Arcade.Body;
    body.setCircle(this.width / 2);
    this.setVelocity(Math.cos(angleRad) * speed, Math.sin(angleRad) * speed);
    // store base velocity so time-scaling (overdrive) can modulate it
    this.setData('vx', body.velocity.x);
    this.setData('vy', body.velocity.y);
  }

  /** Apply a time scale (1 = normal, <1 = overdrive slow-mo). */
  applyTimeScale(s: number) {
    const vx = this.getData('vx') as number;
    const vy = this.getData('vy') as number;
    this.setVelocity(vx * s, vy * s);
  }

  kill() {
    this.disableBody(true, true);
  }
}

export class PlayerBullet extends Phaser.Physics.Arcade.Image {
  damage = 1;
  pierce = 0;

  constructor(scene: Phaser.Scene) {
    super(scene, -100, -100, 'pbullet');
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setActive(false).setVisible(false);
  }

  fire(
    x: number,
    y: number,
    angleRad: number,
    speed: number,
    damage: number,
    pierce: number,
    texture: string,
  ) {
    this.damage = damage;
    this.pierce = pierce;
    this.setTexture(texture);
    this.enableBody(true, x, y, true, true);
    this.setRotation(angleRad + Math.PI / 2);
    this.setVelocity(Math.cos(angleRad) * speed, Math.sin(angleRad) * speed);
  }

  kill() {
    this.disableBody(true, true);
  }
}
