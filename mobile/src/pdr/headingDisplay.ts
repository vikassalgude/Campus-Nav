/**
 * Heading Display Helpers (Pure TypeScript)
 *
 * PositionDot and PositionTracker (cartesian mode) draw and move using:
 *   dx = cos(headingRad), dy = sin(headingRad)
 * where SVG +x is Right (East) and +y is Down (South):
 *   0°   -> Right (East)
 *   90°  -> Down  (South)
 *   180° -> Left  (West)
 *   270° -> Up    (North)
 *
 * This module converts that internal Cartesian angle into a screen-consistent
 * compass bearing and cardinal label where floor-plan Up = 0° N.
 */

const CARDINALS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'] as const;

export function cartesianToCompassBearing(cartesianDeg: number): number {
  const normalized = ((cartesianDeg % 360) + 360) % 360;
  return (normalized + 90) % 360;
}

export function getCardinalFromCartesian(cartesianDeg: number): string {
  const bearing = cartesianToCompassBearing(cartesianDeg);
  const idx = Math.round(bearing / 45) % 8;
  return CARDINALS[idx];
}

export function formatHeadingLabel(cartesianDeg: number): string {
  const bearing = cartesianToCompassBearing(cartesianDeg);
  const rounded = Math.round(bearing) % 360;
  const idx = Math.round(bearing / 45) % 8;
  return `${rounded}° ${CARDINALS[idx]}`;
}
