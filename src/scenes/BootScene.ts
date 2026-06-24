import Phaser from 'phaser';
import { COLORS } from '../config';

// Generates every texture procedurally so the game ships with ZERO art assets.
export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  create() {
    this.makePlayer();
    this.makePlayerCore();
    this.makeBullets();
    this.makeEnemies();
    this.makeBoss();
    this.makePowerup();
    this.makeParticles();
    this.makeStar();
    this.makeGrazeRing();

    const el = document.getElementById('loading');
    if (el) el.style.display = 'none';

    this.scene.start('Menu');
  }

  private g(): Phaser.GameObjects.Graphics {
    return this.make.graphics({ x: 0, y: 0 }, false);
  }

  private makePlayer() {
    const g = this.g();
    // sleek arrow ship
    g.fillStyle(COLORS.player, 1);
    g.beginPath();
    g.moveTo(14, 0);
    g.lineTo(26, 30);
    g.lineTo(18, 26);
    g.lineTo(14, 34);
    g.lineTo(10, 26);
    g.lineTo(2, 30);
    g.closePath();
    g.fillPath();
    g.fillStyle(0xffffff, 0.9);
    g.fillRect(12, 6, 4, 18);
    g.fillStyle(0x2a6cff, 0.8);
    g.fillRect(11, 22, 6, 6);
    g.generateTexture('player', 28, 36);
    g.destroy();
  }

  private makePlayerCore() {
    const g = this.g();
    g.fillStyle(0xffffff, 1);
    g.fillCircle(6, 6, 5);
    g.fillStyle(COLORS.player, 0.6);
    g.fillCircle(6, 6, 6);
    g.generateTexture('playerCore', 12, 12);
    g.destroy();
  }

  private makeBullets() {
    // player bullet — bright bolt
    let g = this.g();
    g.fillStyle(0xffffff, 1);
    g.fillRoundedRect(2, 0, 4, 16, 2);
    g.fillStyle(COLORS.playerBullet, 0.85);
    g.fillRoundedRect(0, 2, 8, 14, 3);
    g.generateTexture('pbullet', 8, 16);
    g.destroy();

    // player overdrive bullet — fat beam
    g = this.g();
    g.fillStyle(0xffffff, 1);
    g.fillRoundedRect(3, 0, 8, 22, 3);
    g.fillStyle(COLORS.overdrive, 0.8);
    g.fillRoundedRect(0, 0, 14, 22, 5);
    g.generateTexture('pbulletOD', 14, 22);
    g.destroy();

    // enemy bullet (round) — two tints share one circle texture, tinted at runtime
    g = this.g();
    g.fillStyle(0xffffff, 1);
    g.fillCircle(7, 7, 4);
    g.fillStyle(0xffffff, 0.5);
    g.fillCircle(7, 7, 7);
    g.generateTexture('ebullet', 14, 14);
    g.destroy();

    // enemy bullet small
    g = this.g();
    g.fillStyle(0xffffff, 1);
    g.fillCircle(4, 4, 2.5);
    g.fillStyle(0xffffff, 0.5);
    g.fillCircle(4, 4, 4);
    g.generateTexture('ebulletSm', 8, 8);
    g.destroy();
  }

  private diamondShip(key: string, color: number, w: number, h: number) {
    const g = this.g();
    g.fillStyle(color, 1);
    g.beginPath();
    g.moveTo(w / 2, h);
    g.lineTo(w, h * 0.4);
    g.lineTo(w / 2, 0);
    g.lineTo(0, h * 0.4);
    g.closePath();
    g.fillPath();
    g.fillStyle(0xffffff, 0.85);
    g.fillCircle(w / 2, h * 0.42, Math.min(w, h) * 0.14);
    g.lineStyle(2, 0x000000, 0.25);
    g.strokePath();
    g.generateTexture(key, w, h);
    g.destroy();
  }

  private makeEnemies() {
    this.diamondShip('grunt', COLORS.enemy, 30, 30);
    this.diamondShip('darter', COLORS.enemy2, 24, 34);
    this.diamondShip('weaver', 0x67e0ff, 28, 28);

    // turret — hexagon
    let g = this.g();
    g.fillStyle(0xc94f7c, 1);
    const cx = 18, cy = 18, r = 16;
    g.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 3) * i - Math.PI / 2;
      const x = cx + r * Math.cos(a);
      const y = cy + r * Math.sin(a);
      if (i === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.closePath();
    g.fillPath();
    g.fillStyle(0xffffff, 0.8);
    g.fillCircle(cx, cy, 5);
    g.generateTexture('turret', 36, 36);
    g.destroy();

    // elite — star-ish
    g = this.g();
    g.fillStyle(COLORS.enemyElite, 1);
    const ecx = 22, ecy = 22;
    g.beginPath();
    for (let i = 0; i < 10; i++) {
      const rr = i % 2 === 0 ? 20 : 9;
      const a = (Math.PI / 5) * i - Math.PI / 2;
      const x = ecx + rr * Math.cos(a);
      const y = ecy + rr * Math.sin(a);
      if (i === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.closePath();
    g.fillPath();
    g.fillStyle(0xffffff, 0.9);
    g.fillCircle(ecx, ecy, 6);
    g.generateTexture('elite', 44, 44);
    g.destroy();
  }

  private makeBoss() {
    const g = this.g();
    const w = 150, h = 110;
    g.fillStyle(0x2a0d1c, 1);
    g.fillRoundedRect(0, 0, w, h * 0.7, 14);
    g.fillStyle(COLORS.boss, 1);
    g.beginPath();
    g.moveTo(w / 2, h);
    g.lineTo(w * 0.92, h * 0.35);
    g.lineTo(w * 0.7, h * 0.5);
    g.lineTo(w / 2, h * 0.2);
    g.lineTo(w * 0.3, h * 0.5);
    g.lineTo(w * 0.08, h * 0.35);
    g.closePath();
    g.fillPath();
    g.fillStyle(0xffffff, 0.9);
    g.fillCircle(w / 2, h * 0.42, 14);
    g.fillStyle(0xff9bb5, 1);
    g.fillCircle(w * 0.28, h * 0.4, 7);
    g.fillCircle(w * 0.72, h * 0.4, 7);
    g.generateTexture('boss', w, h);
    g.destroy();
  }

  private makePowerup() {
    const g = this.g();
    g.fillStyle(COLORS.powerup, 1);
    g.fillRoundedRect(0, 0, 22, 22, 5);
    g.fillStyle(0x06330f, 1);
    g.fillRect(9, 4, 4, 14);
    g.fillRect(5, 8, 12, 4);
    g.generateTexture('powerup', 22, 22);
    g.destroy();

    // life pickup (heart-ish square with cross)
    const g2 = this.g();
    g2.fillStyle(0xff6f91, 1);
    g2.fillRoundedRect(0, 0, 22, 22, 5);
    g2.fillStyle(0xffffff, 1);
    g2.fillRect(9, 5, 4, 12);
    g2.fillRect(5, 9, 12, 4);
    g2.generateTexture('lifeup', 22, 22);
    g2.destroy();
  }

  private makeParticles() {
    const g = this.g();
    g.fillStyle(0xffffff, 1);
    g.fillRect(0, 0, 4, 4);
    g.generateTexture('px', 4, 4);
    g.destroy();

    const g2 = this.g();
    g2.fillStyle(0xffffff, 1);
    g2.fillCircle(4, 4, 4);
    g2.generateTexture('spark', 8, 8);
    g2.destroy();
  }

  private makeStar() {
    const g = this.g();
    g.fillStyle(0xffffff, 1);
    g.fillRect(0, 0, 2, 2);
    g.generateTexture('star', 2, 2);
    g.destroy();
  }

  private makeGrazeRing() {
    const g = this.g();
    g.lineStyle(2, COLORS.graze, 0.9);
    g.strokeCircle(28, 28, 24);
    g.generateTexture('grazeRing', 56, 56);
    g.destroy();
  }
}
