// ────────────────────────────────────────────────────────────────────────────
// Global tuning constants for PRISM STRIKER.
// Centralised so difficulty / feel can be tweaked in one place.
// ────────────────────────────────────────────────────────────────────────────

export const GAME_WIDTH = 480;
export const GAME_HEIGHT = 720;

export const COLORS = {
  bg0: 0x05060d,
  bg1: 0x0a0e22,
  player: 0x5cf2ff,
  playerCore: 0xffffff,
  playerBullet: 0x9affff,
  enemy: 0xff5a8a,
  enemy2: 0xffb05a,
  enemyElite: 0xb46aff,
  enemyBullet: 0xff4d6d,
  enemyBullet2: 0xffd24d,
  boss: 0xff3860,
  powerup: 0x6dff8f,
  graze: 0xfff27a,
  overdrive: 0xb98bff,
  ui: 0xbfe0ff,
} as const;

export const PLAYER = {
  speed: 290,
  focusSpeed: 130,
  /** True hitbox radius — deliberately tiny (bullet-hell "core"). */
  coreRadius: 3.2,
  /** Radius within which an enemy bullet counts as a graze. */
  grazeRadius: 26,
  lives: 3,
  invulnMs: 1600,
  baseFireDelay: 130, // ms between shots at power 1
  bombInvulnMs: 1500, // overdrive i-frames
};

export const OVERDRIVE = {
  /** Gauge required to activate (0..max). */
  max: 1000,
  grazeGain: 16,
  killGain: 6,
  durationMs: 5200,
  timeScale: 0.45, // how slow enemies/bullets move during overdrive
  startMult: 2,
  maxMult: 8,
  grazeMultStep: 0.12, // each graze during OD nudges multiplier up
};

export const SCORE = {
  grazeBase: 50,
  chainPerTier: 10, // every N chain = +1 multiplier tier
  chainMaxTier: 8,
};

// Per-level difficulty scaling. index = level-1 (levels 1..10).
export function levelScale(level: number) {
  const l = Phaserless.clamp(level, 1, 10);
  const t = (l - 1) / 9; // 0..1
  return {
    bulletSpeed: 120 + 150 * t, // px/s base enemy bullet speed
    fireRateMul: 1 + 1.25 * t, // enemies shoot faster at higher levels
    enemyHpMul: 1 + 2.2 * t,
    enemySpeedMul: 1 + 0.7 * t,
    spawnDensity: 1 + 1.4 * t,
    scoreBonus: 1 + 0.35 * (l - 1),
  };
}

// Tiny clamp helper that doesn't require importing Phaser here.
const Phaserless = {
  clamp(v: number, min: number, max: number) {
    return v < min ? min : v > max ? max : v;
  },
};
