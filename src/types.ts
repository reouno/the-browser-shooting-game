// Shared types & level-definition schema.

export type BulletPattern =
  | { kind: 'aimed'; count?: number; spreadDeg?: number; speedMul?: number }
  | { kind: 'spread'; count: number; spreadDeg: number; speedMul?: number }
  | { kind: 'ring'; count: number; speedMul?: number; offsetDeg?: number }
  | { kind: 'spiral'; count: number; turnDeg: number; speedMul?: number }
  | { kind: 'aimedBurst'; count: number; gapMs: number; speedMul?: number };

export type EnemyKind = 'grunt' | 'darter' | 'weaver' | 'turret' | 'elite';

export interface EnemySpec {
  kind: EnemyKind;
  hp: number;
  baseScore: number;
  /** movement style */
  move: 'straight' | 'sine' | 'swoop' | 'hover';
  speed: number;
  /** ms between fire events (scaled by level) */
  fireEveryMs: number;
  patterns: BulletPattern[];
  /** chance [0..1] to drop a power-up on death */
  dropChance: number;
  tint: number;
}

export interface WaveSpec {
  /** delay before this wave starts (ms) after previous wave cleared/timeout */
  delayMs: number;
  /** spawn each entry: count copies of enemy, spaced spacingMs apart */
  spawns: Array<{
    enemy: EnemySpec;
    count: number;
    spacingMs: number;
    /** 0..1 horizontal position (or 'sweep' across) */
    x?: number | 'sweep' | 'random';
  }>;
}

export interface BossPhase {
  /** fraction of boss hp (0..1) at which this phase begins (descending). */
  hpThreshold: number;
  fireEveryMs: number;
  patterns: BulletPattern[];
  /** movement amplitude across the top of the screen */
  moveSpeed: number;
  tint: number;
}

export interface BossSpec {
  name: string;
  hp: number;
  baseScore: number;
  phases: BossPhase[];
}

export interface LevelSpec {
  level: number;
  name: string;
  waves: WaveSpec[];
  boss: BossSpec;
}
