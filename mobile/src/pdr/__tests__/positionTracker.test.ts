import { PositionTracker } from '../positionTracker';

describe('PositionTracker Unit Tests', () => {
  it('should update position according to dead-reckoning displacement', () => {
    // Start at (1.0, 7.5), Cartesian mode
    const tracker = new PositionTracker({ x: 1.0, y: 7.5 }, 0, {
      coordinateMode: 'cartesian',
    });

    // Walk 10 steps along 0 degrees (due East, cos(0)=1, sin(0)=0) with stepLength = 0.7m
    for (let i = 0; i < 10; i++) {
      tracker.step(0.7, 0);
    }

    const state = tracker.getState();
    expect(state.x).toBeCloseTo(1.0 + 7.0, 2); // 8.0m
    expect(state.y).toBeCloseTo(7.5, 2);
    expect(state.totalSteps).toBe(10);
    expect(state.totalDistanceMeters).toBeCloseTo(7.0, 2);
  });

  it('should decay confidence and expand uncertainty radius as steps accumulate', () => {
    const tracker = new PositionTracker({ x: 0, y: 0 }, 0, {
      initialConfidence: 100,
      confidenceDecayPerStep: 2.0,
      baseUncertaintyRadiusMeters: 0.5,
      maxUncertaintyRadiusMeters: 4.0,
    });

    const initial = tracker.getState();
    expect(initial.confidencePercent).toBe(100);
    expect(initial.uncertaintyRadiusMeters).toBe(0.5);

    // Walk 20 steps
    for (let i = 0; i < 20; i++) {
      tracker.step(0.7, 90);
    }

    const updated = tracker.getState();
    // Confidence must have decayed
    expect(updated.confidencePercent).toBeLessThan(70);
    // Uncertainty radius must have grown
    expect(updated.uncertaintyRadiusMeters).toBeGreaterThan(initial.uncertaintyRadiusMeters);
  });

  it('should reset drift and restore 100% confidence upon recalibration', () => {
    const tracker = new PositionTracker({ x: 0, y: 0 }, 0);

    for (let i = 0; i < 30; i++) {
      tracker.step(0.7, 45);
    }

    expect(tracker.getState().confidencePercent).toBeLessThan(80);

    // User taps recalibrate at a known junction (14.0, 7.5)
    tracker.recalibrate({ x: 14.0, y: 7.5 }, 90);

    const recalibrated = tracker.getState();
    expect(recalibrated.x).toBe(14.0);
    expect(recalibrated.y).toBe(7.5);
    expect(recalibrated.headingDeg).toBe(90);
    expect(recalibrated.confidencePercent).toBe(100);
    expect(recalibrated.uncertaintyRadiusMeters).toBe(tracker.getState().uncertaintyRadiusMeters);
  });

  it('should clamp position within floor boundaries', () => {
    const tracker = new PositionTracker({ x: 29.0, y: 14.0 }, 0);
    // Walk beyond the 30m x 15m floor
    tracker.step(5.0, 0); // moves x to 34.0
    tracker.clampToFloor(30.0, 15.0);

    expect(tracker.getState().x).toBe(30.0);
  });
});
