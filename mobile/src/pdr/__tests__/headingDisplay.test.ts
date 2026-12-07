import {
  cartesianToCompassBearing,
  getCardinalFromCartesian,
  formatHeadingLabel,
} from '../headingDisplay';

describe('Heading Display Consistency (floor plan up = N)', () => {
  it('maps Cartesian angles to screen-consistent compass bearings', () => {
    // 270° Cartesian -> cos=0, sin=-1 -> arrow points UP (-y) -> 0° N
    expect(cartesianToCompassBearing(270)).toBe(0);
    // 0° Cartesian -> cos=1, sin=0 -> arrow points RIGHT (+x) -> 90° E
    expect(cartesianToCompassBearing(0)).toBe(90);
    // 90° Cartesian -> cos=0, sin=1 -> arrow points DOWN (+y) -> 180° S
    expect(cartesianToCompassBearing(90)).toBe(180);
    // 180° Cartesian -> cos=-1, sin=0 -> arrow points LEFT (-x) -> 270° W
    expect(cartesianToCompassBearing(180)).toBe(270);
  });

  it('matches cardinal labels with visual arrow direction for reported bug cases', () => {
    // At 93° Cartesian: cos(93°)=-0.052, sin(93°)=0.999 -> arrow points DOWN (South)
    expect(getCardinalFromCartesian(93)).toBe('S');
    expect(formatHeadingLabel(93)).toBe('183° S');

    // At 115° Cartesian: cos(115°)=-0.423, sin(115°)=0.906 -> arrow points DOWN-LEFT (SW)
    expect(getCardinalFromCartesian(115)).toBe('SW');
    expect(formatHeadingLabel(115)).toBe('205° SW');
  });

  it('handles negative and >= 360 angles cleanly', () => {
    expect(formatHeadingLabel(-90)).toBe('0° N');
    expect(formatHeadingLabel(360)).toBe('90° E');
    expect(formatHeadingLabel(359.6)).toBe('90° E');
  });
});
