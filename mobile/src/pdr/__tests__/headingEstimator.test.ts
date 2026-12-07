import { HeadingEstimator } from '../headingEstimator';
import {
  generateGyroTurnStream,
  generateFigure8MagnetometerStream,
} from './pdrFixtures';

describe('HeadingEstimator Unit Tests', () => {
  it('should accurately integrate gyro turns', () => {
    // 90 degree turn over 1 second
    const turnData = generateGyroTurnStream(90, 1.0, 50);
    const estimator = new HeadingEstimator(0, {
      gyroAlpha: 1.0, // pure gyro for this test
      gyroInRadians: true,
    });

    for (const sample of turnData) {
      estimator.updateGyro(sample);
    }

    // Should be close to 90 degrees
    expect(estimator.getHeading()).toBeCloseTo(90, 0);
  });

  it('should wrap around 360 degrees correctly', () => {
    const estimator = new HeadingEstimator(350);
    expect(estimator.normalizeDegrees(370)).toBe(10);
    expect(estimator.normalizeDegrees(-20)).toBe(340);

    // Turn +20 degrees past 360
    const turnData = generateGyroTurnStream(20, 1.0, 50);
    for (const sample of turnData) {
      estimator.updateGyro(sample);
    }
    expect(estimator.getHeading()).toBeCloseTo(10, 0);
  });

  it('should compute hard-iron offsets from figure-8 calibration pattern', () => {
    const estimator = new HeadingEstimator();
    estimator.startCalibration();

    const expectedOffsetX = 15.0;
    const expectedOffsetY = -20.0;
    const calibStream = generateFigure8MagnetometerStream(expectedOffsetX, expectedOffsetY, 40.0, 100);

    for (const s of calibStream) {
      estimator.recordCalibrationSample(s);
    }

    const result = estimator.finishCalibration();
    expect(result.isCalibrated).toBe(true);
    expect(result.offsetX).toBeCloseTo(expectedOffsetX, 0);
    expect(result.offsetY).toBeCloseTo(expectedOffsetY, 0);
  });

  it('should converge towards magnetometer heading using complementary filter', () => {
    // Start at 0°, magnetometer reading is 90°
    const estimator = new HeadingEstimator(0, {
      gyroAlpha: 0.90, // faster convergence in test
    });

    const staticGyro = { z: 0, timestamp: 0 };
    const magHeading = 90;

    // Run 50 iterations of fuse with zero gyro rotation
    for (let i = 1; i <= 50; i++) {
      estimator.fuse({ z: 0, timestamp: i * 20 }, magHeading);
    }

    // Should converge towards 90°
    expect(estimator.getHeading()).toBeGreaterThan(85);
    expect(estimator.getHeading()).toBeLessThanOrEqual(90);
  });
});
