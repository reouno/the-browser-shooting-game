import Phaser from 'phaser';
import { COLORS, GAME_HEIGHT, GAME_WIDTH } from './config';
import { BootScene } from './scenes/BootScene';
import { MenuScene } from './scenes/MenuScene';
import { GameScene } from './scenes/GameScene';
import { UIScene } from './scenes/UIScene';
import { GameOverScene } from './scenes/GameOverScene';
import { audio } from './systems/AudioManager';
import { tilt } from './systems/TiltControl';

// Allow forcing the Canvas renderer (?renderer=canvas) — useful for headless
// environments whose software WebGL lacks framebuffer support.
const forceCanvas = new URLSearchParams(location.search).get('renderer') === 'canvas';

const config: Phaser.Types.Core.GameConfig = {
  type: forceCanvas ? Phaser.CANVAS : Phaser.AUTO,
  parent: 'app',
  width: GAME_WIDTH,
  height: GAME_HEIGHT,
  backgroundColor: COLORS.bg0,
  pixelArt: false,
  roundPixels: true,
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  physics: {
    default: 'arcade',
    arcade: {
      gravity: { x: 0, y: 0 },
      debug: false,
    },
  },
  scene: [BootScene, MenuScene, GameScene, UIScene, GameOverScene],
};

// Unlock audio + motion sensors on the first REAL DOM user gesture.
// iOS requires DeviceOrientationEvent.requestPermission() to run synchronously
// inside such a handler — Phaser's deferred input callbacks don't qualify, so we
// listen at the window level here. requestPermission() is idempotent and re-arms
// itself if denied, so it's safe to fire on every gesture.
const unlockMotion = () => {
  audio.init();
  audio.resume();
  tilt.init();
  void tilt.requestPermission();
};
for (const ev of ['pointerdown', 'touchend', 'click', 'keydown']) {
  window.addEventListener(ev, unlockMotion, { passive: true });
}

const game = new Phaser.Game(config);
// Expose for debugging / automated smoke tests.
(window as unknown as { __game: Phaser.Game }).__game = game;
