import { StepDetector } from '../stepDetector';
import {
  generateWalkingAccelerometerStream,
  generateStationaryAccelerometerStream,
} from './pdrFixtures';

describe('StepDetector Unit Tests', () => {
  it('should detect steps accurately on simulated walking pattern', () => {
    const expectedSteps = 10;
    // 10 steps, 0.5s per step (2 steps/sec), 50Hz
    const walkingData = generateWalkingAccelerometerStream(expectedSteps, 0.5, 50, 4.0);

    const detector = new StepDetector({
      peakThreshold: 11.5,
      debounceMs: 300,
      weinbergK: 0.5,
    });

    const detectedSteps = detector.processBatch(walkingData);

    // In a sine wave with 10 periods, it should detect ~10 steps (allow +/- 1 due to boundary conditions)
    expect(detectedSteps.length).toBeGreaterThanOrEqual(9);
    expect(detectedSteps.length).toBeLessThanOrEqual(11);
    expect(detector.getStepCount()).toBe(detectedSteps.length);

    // Check step lengths are within human physical bounds [0.4m, 1.2m]
    for (const step of detectedSteps) {
      expect(step.stepLength).toBeGreaterThanOrEqual(0.4);
      expect(step.stepLength).toBeLessThanOrEqual(1.2);
    }
  });

  it('should NOT trigger steps when phone is stationary', () => {
    const stationaryData = generateStationaryAccelerometerStream(3.0, 50);
    const detector = new StepDetector();

    const detectedSteps = detector.processBatch(stationaryData);
    expect(detectedSteps.length).toBe(0);
    expect(detector.getStepCount()).toBe(0);
  });

  it('should respect debounceMs and prevent double-counting rapid spikes', () => {
    const detector = new StepDetector({
      peakThreshold: 11.5,
      debounceMs: 300,
    });

    // Fire two high peaks 100ms apart (less than 300ms debounce)
    const step1 = detector.processSample({ x: 0, y: 0, z: 14.0, timestamp: 1000 });
    detector.processSample({ x: 0, y: 0, z: 8.0, timestamp: 1050 });
    const step2 = detector.processSample({ x: 0, y: 0, z: 14.0, timestamp: 1100 });

    // The first peak triggers a step when it falls
    const fall1 = detector.processSample({ x: 0, y: 0, z: 9.8, timestamp: 1150 });
    // The second peak falls within debounce
    const fall2 = detector.processSample({ x: 0, y: 0, z: 9.8, timestamp: 1200 });

    expect(detector.getStepCount()).toBe(1);
  });

  it('should use fixed step length when config toggle is enabled', () => {
    const walkingData = generateWalkingAccelerometerStream(4, 0.6, 50, 4.0);
    const detector = new StepDetector({
      useFixedStepLength: true,
      fixedStepLengthMeters: 0.75,
      peakThreshold: 11.5,
    });

    const steps = detector.processBatch(walkingData);
    expect(steps.length).toBeGreaterThan(0);
    for (const step of steps) {
      expect(step.stepLength).toBeCloseTo(0.75);
    }
  });
});
