import Phaser from 'phaser';
import { COLORS, GAME_WIDTH } from '../config';
import { audio } from '../systems/AudioManager';

interface OverData {
  win: boolean;
  score: number;
  chainBest: number;
  level: number;
}

export class GameOverScene extends Phaser.Scene {
  constructor() {
    super('GameOver');
  }

  create(data: OverData) {
    this.cameras.main.setBackgroundColor(COLORS.bg0);
    const hi = Number(localStorage.getItem('prism_hiscore') ?? '0');
    const isNewHi = data.score >= hi && data.score > 0;

    const title = data.win ? 'ALL CLEAR!' : 'GAME OVER';
    const color = data.win ? '#6dff8f' : '#ff5a7a';

    this.add
      .text(GAME_WIDTH / 2, 180, title, {
        fontFamily: 'monospace',
        fontSize: '46px',
        color,
        fontStyle: 'bold',
        stroke: '#000',
        strokeThickness: 6,
      })
      .setOrigin(0.5);

    if (data.win) {
      this.add
        .text(GAME_WIDTH / 2, 230, 'You broke the PRISM CORE.', {
          fontFamily: 'monospace',
          fontSize: '13px',
          color: '#bfe0ff',
        })
        .setOrigin(0.5);
    } else {
      this.add
        .text(GAME_WIDTH / 2, 230, `Reached STAGE ${data.level}/10`, {
          fontFamily: 'monospace',
          fontSize: '13px',
          color: '#bfe0ff',
        })
        .setOrigin(0.5);
    }

    const lines = [
      `SCORE        ${data.score.toLocaleString()}`,
      `BEST CHAIN   ${data.chainBest}`,
      `HI-SCORE     ${Math.max(hi, data.score).toLocaleString()}`,
    ];
    this.add
      .text(GAME_WIDTH / 2, 320, lines.join('\n'), {
        fontFamily: 'monospace',
        fontSize: '16px',
        color: '#ffffff',
        align: 'center',
        lineSpacing: 8,
      })
      .setOrigin(0.5, 0);

    if (isNewHi) {
      const nh = this.add
        .text(GAME_WIDTH / 2, 290, '★ NEW RECORD ★', {
          fontFamily: 'monospace',
          fontSize: '15px',
          color: '#fff27a',
        })
        .setOrigin(0.5);
      this.tweens.add({ targets: nh, alpha: 0.2, duration: 500, yoyo: true, repeat: -1 });
    }

    const retry = this.add
      .text(GAME_WIDTH / 2, 470, '▶ SPACE: RETRY      ESC: TITLE', {
        fontFamily: 'monospace',
        fontSize: '15px',
        color: '#5cf2ff',
        stroke: '#000',
        strokeThickness: 3,
      })
      .setOrigin(0.5);
    this.tweens.add({ targets: retry, alpha: 0.35, duration: 650, yoyo: true, repeat: -1 });

    this.input.keyboard!.once('keydown-SPACE', () => {
      audio.play('select');
      this.scene.start('Game', { level: 1 });
    });
    this.input.keyboard!.once('keydown-ENTER', () => {
      audio.play('select');
      this.scene.start('Game', { level: 1 });
    });
    this.input.keyboard!.once('keydown-ESC', () => {
      audio.play('select');
      this.scene.start('Menu');
    });
  }
}
