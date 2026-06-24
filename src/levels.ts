import { COLORS } from './config';
import type { BossPhase, BossSpec, EnemySpec, LevelSpec, WaveSpec } from './types';

// ── Base enemy archetypes ───────────────────────────────────────────────────
function grunt(): EnemySpec {
  return {
    kind: 'grunt',
    hp: 2,
    baseScore: 100,
    move: 'sine',
    speed: 70,
    fireEveryMs: 1500,
    patterns: [{ kind: 'aimed', count: 1 }],
    dropChance: 0.08,
    tint: COLORS.enemy,
  };
}

function darter(): EnemySpec {
  return {
    kind: 'darter',
    hp: 1,
    baseScore: 70,
    move: 'straight',
    speed: 230,
    fireEveryMs: 2600,
    patterns: [{ kind: 'aimed', count: 1, speedMul: 1.2 }],
    dropChance: 0.05,
    tint: COLORS.enemy2,
  };
}

function weaver(): EnemySpec {
  return {
    kind: 'weaver',
    hp: 2,
    baseScore: 120,
    move: 'swoop',
    speed: 120,
    fireEveryMs: 1300,
    patterns: [{ kind: 'spread', count: 3, spreadDeg: 30 }],
    dropChance: 0.1,
    tint: 0x67e0ff,
  };
}

function turret(): EnemySpec {
  return {
    kind: 'turret',
    hp: 5,
    baseScore: 200,
    move: 'hover',
    speed: 55,
    fireEveryMs: 1800,
    patterns: [{ kind: 'ring', count: 12 }],
    dropChance: 0.16,
    tint: 0xc94f7c,
  };
}

function elite(): EnemySpec {
  return {
    kind: 'elite',
    hp: 11,
    baseScore: 450,
    move: 'hover',
    speed: 45,
    fireEveryMs: 1150,
    patterns: [
      { kind: 'spiral', count: 4, turnDeg: 17 },
      { kind: 'aimed', count: 3, spreadDeg: 26 },
    ],
    dropChance: 0.45,
    tint: COLORS.enemyElite,
  };
}

// Add extra danger to an archetype for later levels.
function spicier(spec: EnemySpec, level: number): EnemySpec {
  const s = { ...spec, patterns: spec.patterns.map((p) => ({ ...p })) };
  if (level >= 4 && s.kind === 'grunt') s.patterns = [{ kind: 'aimed', count: 2, spreadDeg: 14 }];
  if (level >= 6 && s.kind === 'weaver') s.patterns = [{ kind: 'spread', count: 5, spreadDeg: 44 }];
  if (level >= 5 && s.kind === 'turret')
    s.patterns = [
      { kind: 'ring', count: 16 },
      { kind: 'aimed', count: 3, spreadDeg: 20 },
    ];
  if (level >= 7 && s.kind === 'elite')
    s.patterns = [
      { kind: 'spiral', count: 6, turnDeg: 23 },
      { kind: 'aimed', count: 5, spreadDeg: 36 },
    ];
  if (level >= 9 && s.kind === 'grunt') s.patterns = [{ kind: 'aimed', count: 3, spreadDeg: 22 }];
  return s;
}

// ── Wave builder ────────────────────────────────────────────────────────────
function buildWaves(level: number): WaveSpec[] {
  const waves: WaveSpec[] = [];
  const n = (base: number) => Math.round(base + level * 0.8);

  waves.push({
    delayMs: 400,
    spawns: [{ enemy: spicier(grunt(), level), count: n(5), spacingMs: 360, x: 'sweep' }],
  });

  waves.push({
    delayMs: 700,
    spawns: [
      { enemy: spicier(darter(), level), count: n(4), spacingMs: 220, x: 'random' },
      { enemy: spicier(grunt(), level), count: n(3), spacingMs: 420, x: 'sweep' },
    ],
  });

  waves.push({
    delayMs: 800,
    spawns: [{ enemy: spicier(weaver(), level), count: n(4), spacingMs: 300, x: 'random' }],
  });

  if (level >= 2) {
    waves.push({
      delayMs: 900,
      spawns: [
        { enemy: spicier(turret(), level), count: Math.min(4, 1 + Math.floor(level / 2)), spacingMs: 500, x: 'sweep' },
        { enemy: spicier(darter(), level), count: n(3), spacingMs: 260, x: 'random' },
      ],
    });
  }

  if (level >= 4) {
    waves.push({
      delayMs: 1000,
      spawns: [
        { enemy: spicier(elite(), level), count: 1 + Math.floor((level - 4) / 2), spacingMs: 700, x: 'sweep' },
        { enemy: spicier(weaver(), level), count: n(3), spacingMs: 280, x: 'random' },
      ],
    });
  }

  // final pressure wave before boss
  waves.push({
    delayMs: 1100,
    spawns: [
      { enemy: spicier(grunt(), level), count: n(6), spacingMs: 200, x: 'sweep' },
      { enemy: spicier(darter(), level), count: n(4), spacingMs: 180, x: 'random' },
      ...(level >= 3 ? [{ enemy: spicier(turret(), level), count: 2, spacingMs: 600, x: 'sweep' as const }] : []),
    ],
  });

  return waves;
}

// ── Boss builder ────────────────────────────────────────────────────────────
const BOSS_NAMES = [
  'SENTINEL',
  'HALCYON',
  'NOVA WASP',
  'IRON CHORUS',
  'GORGON EYE',
  'TEMPEST',
  'OBSIDIAN',
  'SERAPH',
  'LEVIATHAN',
  'PRISM CORE',
];

function bossPhases(level: number): BossPhase[] {
  const phases: BossPhase[] = [];
  const tints = [COLORS.boss, 0xff7aa2, 0xb98bff, 0x5cf2ff];

  // Phase A — readable ring + aimed
  phases.push({
    hpThreshold: 1.0,
    fireEveryMs: 900 - level * 25,
    moveSpeed: 1 + level * 0.05,
    tint: tints[0],
    patterns: [
      { kind: 'ring', count: 10 + level },
      { kind: 'aimed', count: 3, spreadDeg: 22 },
    ],
  });

  // Phase B — spirals
  phases.push({
    hpThreshold: 0.66,
    fireEveryMs: 240 - level * 6,
    moveSpeed: 1.3 + level * 0.06,
    tint: tints[1],
    patterns: [{ kind: 'spiral', count: 3 + Math.floor(level / 3), turnDeg: 13 + level }],
  });

  if (level >= 4) {
    // Phase C — dense mixed
    phases.push({
      hpThreshold: 0.4,
      fireEveryMs: 520 - level * 12,
      moveSpeed: 1.6 + level * 0.07,
      tint: tints[2],
      patterns: [
        { kind: 'ring', count: 16 + level, offsetDeg: 11 },
        { kind: 'spread', count: 5, spreadDeg: 50, speedMul: 1.15 },
      ],
    });
  }

  if (level >= 8) {
    // Phase D — enrage
    phases.push({
      hpThreshold: 0.2,
      fireEveryMs: 170,
      moveSpeed: 2.2,
      tint: tints[3],
      patterns: [
        { kind: 'spiral', count: 5, turnDeg: 27 },
        { kind: 'ring', count: 22, offsetDeg: 8 },
        { kind: 'aimed', count: 5, spreadDeg: 40, speedMul: 1.25 },
      ],
    });
  }

  return phases;
}

function buildBoss(level: number): BossSpec {
  return {
    name: BOSS_NAMES[level - 1] ?? `BOSS ${level}`,
    hp: 70 + level * 55 + (level === 10 ? 260 : 0),
    baseScore: 5000 * level,
    phases: bossPhases(level),
  };
}

export const LEVELS: LevelSpec[] = Array.from({ length: 10 }, (_, i) => {
  const level = i + 1;
  return {
    level,
    name: `STAGE ${level}`,
    waves: buildWaves(level),
    boss: buildBoss(level),
  };
});
