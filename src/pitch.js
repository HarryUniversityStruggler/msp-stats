// Pitch geometry, all in metres.
// Stored positions are normalised so we ALWAYS attack the same way:
//   y = distance from OUR goal line (0) to THEIR goal line (pitch length)
//   x = distance from the left touchline, facing their goal (0 .. width)
// That way shot maps from every match overlay, whatever end we played.

import { CONFIG, longStartM } from './config.js';

export function clampToPitch(x, y, cfg = CONFIG) {
  const { lengthM, widthM } = cfg.PITCH;
  return { x: Math.min(widthM, Math.max(0, x)), y: Math.min(lengthM, Math.max(0, y)) };
}

// Screen view: pitch drawn sideways. dir 'right' = we attack to the right.
// View coords are metres too: vx along the length, vy across the width.
export function toView(x, y, dir, cfg = CONFIG) {
  const { lengthM, widthM } = cfg.PITCH;
  return dir === 'right' ? { vx: y, vy: x } : { vx: lengthM - y, vy: widthM - x };
}

export function fromView(vx, vy, dir, cfg = CONFIG) {
  const { lengthM, widthM } = cfg.PITCH;
  const p = dir === 'right' ? { x: vy, y: vx } : { x: widthM - vy, y: lengthM - vx };
  return clampToPitch(p.x, p.y, cfg);
}

// Distance from the centre of THEIR goal (the one we shoot at).
export function distanceToGoal(x, y, cfg = CONFIG) {
  const { lengthM, widthM } = cfg.PITCH;
  return Math.hypot(x - widthM / 2, lengthM - y);
}

export function beyondTwoPointArc(x, y, cfg = CONFIG) {
  return distanceToGoal(x, y, cfg) >= cfg.TWO_POINT_ARC_M;
}

// Kickout zone, measured from the KICKING team's goal line, as the
// kicking team faces up the pitch. team: 'ours' or 'theirs'.
// Returns { depth: 'short'|'mid'|'long', width: 'left'|'centre'|'right' }.
export function kickoutZone(x, y, team, cfg = CONFIG) {
  if (x == null || y == null) return null;
  const { lengthM, widthM } = cfg.PITCH;
  const dist = team === 'ours' ? y : lengthM - y;
  const across = team === 'ours' ? x : widthM - x;
  const depth = dist < cfg.KICKOUT.midStartM ? 'short' : dist < longStartM(cfg) ? 'mid' : 'long';
  const third = Math.min(2, Math.floor((across / widthM) * 3));
  return { depth, width: ['left', 'centre', 'right'][third] };
}

export const ZONE_DEPTHS = ['short', 'mid', 'long'];
export const ZONE_WIDTHS = ['left', 'centre', 'right'];
