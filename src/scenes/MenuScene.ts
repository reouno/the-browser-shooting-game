import Phaser from 'phaser';
import { COLORS, GAME_HEIGHT, GAME_WIDTH } from '../config';
import { audio } from '../systems/AudioManager';
import { tilt } from '../systems/TiltControl';

const IS_TOUCH = typeof window !== 'undefined' && ('ontouchstart' in window || navigator.maxTouchPoints > 0);

export class MenuScene extends Phaser.Scene {
  private stars: { img: Phaser.GameObjects.Image; speed: number }[] = [];

  constructor() {
    super('Menu');
  }

  create() {
    this.cameras.main.setBackgroundColor(COLORS.bg0);
    for (let i = 0; i < 70; i++) {
      const layer = i % 3;
      const img = this.add
        .image(Phaser.Math.Between(0, GAME_WIDTH), Phaser.Math.Between(0, GAME_HEIGHT), 'star')
        .setAlpha(0.3 + layer * 0.25)
        .setScale(1 + layer)
        .setTint([0x5577ff, 0x88aaff, 0xffffff][layer]);
      this.stars.push({ img, speed: 25 + layer * 45 });
    }

    const title = this.add
      .text(GAME_WIDTH / 2, 170, 'PRISM\nSTRIKER', {
        fontFamily: 'monospace',
        fontSize: '58px',
        color: '#ffffff',
        align: 'center',
        fontStyle: 'bold',
        stroke: '#1a2b6b',
        strokeThickness: 8,
      })
      .setOrigin(0.5);
    this.tweens.add({ targets: title, scale: 1.03, duration: 1400, yoyo: true, repeat: -1, ease: 'Sine.inOut' });

    this.add
      .text(GAME_WIDTH / 2, 300, 'graze death. burn overdrive. break the 10th core.', {
        fontFamily: 'monospace',
        fontSize: '12px',
        color: '#8fb6ff',
      })
      .setOrigin(0.5);

    const start = this.add
      .text(GAME_WIDTH / 2, 430, IS_TOUCH ? '▶  TAP TO START' : '▶  PRESS SPACE / ENTER TO START', {
        fontFamily: 'monospace',
        fontSize: '17px',
        color: '#5cf2ff',
        stroke: '#000',
        strokeThickness: 3,
      })
      .setOrigin(0.5);
    this.tweens.add({ targets: start, alpha: 0.3, duration: 700, yoyo: true, repeat: -1 });

    const hi = Number(localStorage.getItem('prism_hiscore') ?? '0');
    this.add
      .text(GAME_WIDTH / 2, 480, `HI-SCORE  ${hi.toLocaleString()}`, {
        fontFamily: 'monospace',
        fontSize: '13px',
        color: '#fff27a',
      })
      .setOrigin(0.5);

    const help = IS_TOUCH
      ? [
          'TILT your phone to MOVE',
          'HOLD screen = FOCUS (slow + precise)',
          'TAP screen = OVERDRIVE (when gauge full)',
          '',
          'GRAZE bullets to charge OVERDRIVE.',
          'Keep your CHAIN alive for huge score.',
          'Getting hit drops power & breaks chain.',
        ]
      : [
          'MOVE  ←→↑↓ / WASD',
          'FOCUS (slow + precise)  SHIFT',
          'OVERDRIVE (when gauge full)  SPACE / X',
          '',
          'GRAZE bullets to charge OVERDRIVE.',
          'Keep your CHAIN alive for huge score.',
          'Getting hit drops power & breaks chain.',
        ];
    this.add
      .text(GAME_WIDTH / 2, 545, help.join('\n'), {
        fontFamily: 'monospace',
        fontSize: '11px',
        color: '#9fb0d8',
        align: 'center',
        lineSpacing: 4,
      })
      .setOrigin(0.5, 0);

    const begin = () => {
      audio.init();
      audio.resume();
      audio.play('select');
      tilt.init();
      // iOS needs this from a user gesture; resolves async, harmless elsewhere
      void tilt.requestPermission();
      this.cameras.main.fade(350, 5, 6, 13);
      this.time.delayedCall(360, () => this.scene.start('Game', { level: 1 }));
    };
    this.input.keyboard!.once('keydown-SPACE', begin);
    this.input.keyboard!.once('keydown-ENTER', begin);
    this.input.once('pointerdown', begin);
  }

  update(_t: number, d: number) {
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
