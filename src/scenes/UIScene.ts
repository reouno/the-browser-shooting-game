import Phaser from 'phaser';
import { COLORS, GAME_HEIGHT, GAME_WIDTH, OVERDRIVE } from '../config';
import { tilt } from '../systems/TiltControl';
import type { HudState } from './GameScene';

const FONT = 'monospace';
const IS_TOUCH = typeof window !== 'undefined' && ('ontouchstart' in window || navigator.maxTouchPoints > 0);

export class UIScene extends Phaser.Scene {
  private gfx!: Phaser.GameObjects.Graphics;
  private scoreText!: Phaser.GameObjects.Text;
  private hiText!: Phaser.GameObjects.Text;
  private rightText!: Phaser.GameObjects.Text;
  private chainText!: Phaser.GameObjects.Text;
  private odText!: Phaser.GameObjects.Text;
  private bossNameText!: Phaser.GameObjects.Text;
  private bannerText!: Phaser.GameObjects.Text;
  private bannerSub!: Phaser.GameObjects.Text;
  private hintText!: Phaser.GameObjects.Text;
  private pauseText!: Phaser.GameObjects.Text;
  private tiltText!: Phaser.GameObjects.Text;

  constructor() {
    super('UI');
  }

  create() {
    this.gfx = this.add.graphics().setDepth(100);

    const mk = (x: number, y: number, size: number, color: string, origin = 0) =>
      this.add
        .text(x, y, '', { fontFamily: FONT, fontSize: `${size}px`, color, stroke: '#000', strokeThickness: 3 })
        .setOrigin(origin, 0)
        .setDepth(101);

    this.scoreText = mk(10, 8, 18, '#ffffff');
    this.hiText = mk(10, 30, 11, '#8fb6ff');
    this.rightText = mk(GAME_WIDTH - 10, 8, 12, '#bfe0ff', 1);
    this.chainText = mk(GAME_WIDTH / 2, 8, 14, '#fff27a', 0.5);

    this.odText = this.add
      .text(12, GAME_HEIGHT - 40, '', { fontFamily: FONT, fontSize: '11px', color: '#d9c4ff', stroke: '#000', strokeThickness: 3 })
      .setDepth(101);

    this.bossNameText = this.add
      .text(GAME_WIDTH / 2, 44, '', { fontFamily: FONT, fontSize: '12px', color: '#ff9bb5', stroke: '#000', strokeThickness: 3 })
      .setOrigin(0.5, 0)
      .setDepth(101);

    this.bannerText = this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT / 2 - 30, '', {
        fontFamily: FONT,
        fontSize: '40px',
        color: '#ffffff',
        stroke: '#000',
        strokeThickness: 6,
        fontStyle: 'bold',
      })
      .setOrigin(0.5)
      .setDepth(102);

    this.bannerSub = this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT / 2 + 12, '', {
        fontFamily: FONT,
        fontSize: '15px',
        color: '#bfe0ff',
        stroke: '#000',
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setDepth(102);

    this.hintText = this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT - 16, 'MOVE: ←→↑↓ / WASD   FOCUS: SHIFT   OVERDRIVE: SPACE   PAUSE: P', {
        fontFamily: FONT,
        fontSize: '9px',
        color: '#5b6b9a',
      })
      .setOrigin(0.5)
      .setDepth(101);

    this.pauseText = this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT / 2, '', {
        fontFamily: FONT,
        fontSize: '34px',
        color: '#ffffff',
        stroke: '#000',
        strokeThickness: 6,
        fontStyle: 'bold',
      })
      .setOrigin(0.5)
      .setDepth(103);

    // mobile tilt status (top-centre, under the boss bar area)
    this.tiltText = this.add
      .text(GAME_WIDTH / 2, 26, '', {
        fontFamily: FONT,
        fontSize: '11px',
        color: '#6dff8f',
        stroke: '#000',
        strokeThickness: 3,
      })
      .setOrigin(0.5, 0)
      .setDepth(101);
  }

  update() {
    const hud = this.registry.get('hud') as HudState | undefined;
    if (!hud) return;
    this.gfx.clear();

    this.scoreText.setText(hud.score.toLocaleString());
    this.hiText.setText('HI ' + hud.hiscore.toLocaleString());

    const hearts = '♥'.repeat(Math.max(0, hud.lives));
    this.rightText.setText(`STAGE ${hud.level}/10   PWR ${hud.power}\n${hearts}`);
    this.rightText.setColor('#ff8fb0');

    // chain + multiplier
    const mult = this.scoreMult(hud);
    if (hud.chain > 0 || hud.overdriveActive) {
      this.chainText.setText(`CHAIN ${hud.chain}   ×${mult.toFixed(hud.overdriveActive ? 1 : 0)}`);
      this.chainText.setColor(hud.overdriveActive ? '#c9a8ff' : '#fff27a');
    } else {
      this.chainText.setText('');
    }

    // overdrive gauge (bottom-left bar)
    this.drawOverdrive(hud);

    // boss hp bar
    if (hud.bossActive) {
      this.drawBossBar(hud);
      this.bossNameText.setText(hud.bossName);
    } else {
      this.bossNameText.setText('');
    }

    // banner
    this.bannerText.setText(hud.banner);
    this.bannerSub.setText(hud.bannerSub);
    if (hud.banner) {
      const pulse = 1 + 0.04 * Math.sin(this.time.now / 120);
      this.bannerText.setScale(pulse);
      if (hud.banner === 'WARNING') this.bannerText.setColor('#ff5a7a');
      else this.bannerText.setColor('#ffffff');
    }

    // pause
    this.pauseText.setText(hud.paused ? 'PAUSED' : '');

    // mobile tilt diagnostic: only shown while tilt is NOT active
    if (IS_TOUCH && !tilt.enabled) {
      const why =
        tilt.status === 'denied'
          ? 'motion access denied — allow it & reload'
          : tilt.status === 'unsupported'
            ? 'no motion sensor on this device'
            : 'tap screen to enable';
      this.tiltText.setText(`⚠ TILT OFF — ${why}`).setColor('#ffd24d');
    } else {
      this.tiltText.setText('');
    }

    // control hint (adapts to input mode)
    const touchHint = tilt.enabled
      ? 'TILT MOVE   HOLD FOCUS   TAP OVERDRIVE'
      : 'DRAG MOVE   TAP OVERDRIVE';
    this.hintText.setText(
      IS_TOUCH
        ? `${touchHint}${hud.muted ? '   [MUTED]' : ''}`
        : `MOVE ←→↑↓/WASD  FOCUS SHIFT  OVERDRIVE SPACE  PAUSE P  MUTE M${hud.muted ? '  [MUTED]' : ''}`,
    );
  }

  private scoreMult(hud: HudState) {
    const tier = Math.min(8, Math.floor(hud.chain / 10));
    const chainMult = 1 + tier;
    return hud.overdriveActive ? chainMult * hud.multiplier : chainMult;
  }

  private drawOverdrive(hud: HudState) {
    const x = 12;
    const y = GAME_HEIGHT - 26;
    const w = 150;
    const h = 12;
    const ratio = Phaser.Math.Clamp(hud.overdrive / hud.overdriveMax, 0, 1);
    this.gfx.fillStyle(0x101631, 0.85);
    this.gfx.fillRoundedRect(x - 2, y - 2, w + 4, h + 4, 4);

    if (hud.overdriveActive) {
      const left = hud.overdriveLeft / OVERDRIVE.durationMs;
      this.gfx.fillStyle(COLORS.overdrive, 1);
      this.gfx.fillRoundedRect(x, y, w * left, h, 3);
      this.odText.setText('OVERDRIVE!');
      this.odText.setColor('#e7d6ff');
    } else {
      const full = ratio >= 1;
      this.gfx.fillStyle(full ? COLORS.graze : 0x6a5acd, 1);
      this.gfx.fillRoundedRect(x, y, w * ratio, h, 3);
      this.odText.setText(full ? 'OVERDRIVE READY [SPACE]' : 'OVERDRIVE');
      this.odText.setColor(full ? '#fff27a' : '#9b8bd6');
    }
    this.gfx.lineStyle(1, 0x6a7bd0, 0.8);
    this.gfx.strokeRoundedRect(x - 2, y - 2, w + 4, h + 4, 4);
  }

  private drawBossBar(hud: HudState) {
    const x = 40;
    const y = 36;
    const w = GAME_WIDTH - 80;
    const h = 7;
    const ratio = Phaser.Math.Clamp(hud.bossHp / hud.bossHpMax, 0, 1);
    this.gfx.fillStyle(0x250812, 0.9);
    this.gfx.fillRoundedRect(x - 2, y - 2, w + 4, h + 4, 3);
    this.gfx.fillStyle(0xff3860, 1);
    this.gfx.fillRoundedRect(x, y, w * ratio, h, 2);
    this.gfx.fillStyle(0xffd24d, 0.9);
    this.gfx.fillRoundedRect(x, y, w * ratio, 2, 2);
  }
}
