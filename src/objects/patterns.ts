import Phaser from 'phaser';
import { COLORS } from '../config';
import type { BulletPattern } from '../types';
import { EnemyBullet } from './Bullets';

export interface FireContext {
  group: Phaser.Physics.Arcade.Group;
  ox: number;
  oy: number;
  targetX: number;
  targetY: number;
  baseSpeed: number;
  /** persistent spin (deg) for spiral patterns, owned by the shooter */
  spinDeg: number;
  bulletTint?: number;
}

const DEG = Math.PI / 180;

function spawn(
  group: Phaser.Physics.Arcade.Group,
  x: number,
  y: number,
  angle: number,
  speed: number,
  tint: number,
  small: boolean,
) {
  const b = group.get(x, y) as EnemyBullet | null;
  if (!b) return;
  if (small) b.fire(x, y, angle, speed, 'ebulletSm', tint, 4, 1);
  else b.fire(x, y, angle, speed, 'ebullet', tint, 6, 1);
}

/**
 * Emit one fire event for the given pattern. Returns the (possibly advanced)
 * spin angle so callers can persist spiral rotation between calls.
 * `aimedBurst` is decomposed by the caller into repeated `aimed` calls.
 */
export function firePattern(ctx: FireContext, p: BulletPattern): number {
  const { group, ox, oy, targetX, targetY, baseSpeed, bulletTint } = ctx;
  const tint = bulletTint ?? COLORS.enemyBullet;
  const aimAngle = Math.atan2(targetY - oy, targetX - ox);
  let spin = ctx.spinDeg;

  switch (p.kind) {
    case 'aimed':
    case 'aimedBurst': {
      const count = p.count ?? 1;
      const spread = (p.kind === 'aimed' ? p.spreadDeg ?? 0 : 0) * DEG;
      const speed = baseSpeed * (p.speedMul ?? 1);
      if (count === 1) {
        spawn(group, ox, oy, aimAngle, speed, tint, false);
      } else {
        const start = aimAngle - spread / 2;
        const step = count > 1 ? spread / (count - 1) : 0;
        for (let i = 0; i < count; i++) spawn(group, ox, oy, start + step * i, speed, tint, false);
      }
      break;
    }
    case 'spread': {
      const speed = baseSpeed * (p.speedMul ?? 1);
      const spread = p.spreadDeg * DEG;
      const start = aimAngle - spread / 2;
      const step = p.count > 1 ? spread / (p.count - 1) : 0;
      for (let i = 0; i < p.count; i++) spawn(group, ox, oy, start + step * i, speed, tint, false);
      break;
    }
    case 'ring': {
      const speed = baseSpeed * (p.speedMul ?? 1);
      const off = (p.offsetDeg ?? 0) * DEG;
      const step = (Math.PI * 2) / p.count;
      for (let i = 0; i < p.count; i++) spawn(group, ox, oy, off + step * i, speed, COLORS.enemyBullet2, true);
      break;
    }
    case 'spiral': {
      const speed = baseSpeed * (p.speedMul ?? 1);
      const step = (Math.PI * 2) / p.count;
      const base = spin * DEG;
      for (let i = 0; i < p.count; i++) spawn(group, ox, oy, base + step * i, speed, tint, true);
      spin = (spin + p.turnDeg) % 360;
      break;
    }
  }
  return spin;
}
