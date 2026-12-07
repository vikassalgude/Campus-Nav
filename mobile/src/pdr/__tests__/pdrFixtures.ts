import { AccelerometerSample } from '../stepDetector';
import { GyroSample, MagnetometerSample } from '../headingEstimator';

/**
 * Deterministic Mock Sensor Stream Fixtures for PDR Unit Tests
 */

/**
 * Generates a synthetic walking accelerometer stream (sine-wave-like vertical oscillations).
 * @param stepCount Number of simulated steps
 * @param stepCadenceSec Interval between steps in seconds (e.g. 0.5s = 2 steps/sec)
 * @param sampleRateHz Sampling rate in Hz (e.g. 50Hz = 20ms interval)
 * @param peakAmplitude Acceleration amplitude above gravity in m/s^2 (e.g. 3.0 m/s^2)
 */
export function generateWalkingAccelerometerStream(
  stepCount: number,
  stepCadenceSec: number = 0.5,
  sampleRateHz: number = 50,
  peakAmplitude: number = 3.5
): AccelerometerSample[] {
  const samples: AccelerometerSample[] = [];
  const totalDurationSec = stepCount * stepCadenceSec;
  const dtSec = 1 / sampleRateHz;
  const totalSamples = Math.floor(totalDurationSec / dtSec);

  const gravity = 9.81;

  for (let i = 0; i < totalSamples; i++) {
    const t = i * dtSec;
    // Step cycle frequency: freq = 1 / stepCadenceSec
    const omega = (2 * Math.PI) / stepCadenceSec;
    // Vertical acceleration oscillation (Z-axis in phone frame)
    const az = gravity + peakAmplitude * Math.sin(omega * t);
    // Slight side-to-side sway
    const ax = 0.5 * Math.sin((omega / 2) * t);
    const ay = 0.3 * Math.cos(omega * t);

    samples.push({
      x: ax,
      y: ay,
      z: az,
      timestamp: Math.round(t * 1000),
    });
  }

  return samples;
}

/**
 * Generates synthetic stationary accelerometer stream around 1g with slight white noise.
 */
export function generateStationaryAccelerometerStream(
  durationSec: number = 2,
  sampleRateHz: number = 50
): AccelerometerSample[] {
  const samples: AccelerometerSample[] = [];
  const dtSec = 1 / sampleRateHz;
  const count = Math.floor(durationSec / dtSec);

  for (let i = 0; i < count; i++) {
    const t = i * dtSec;
    samples.push({
      x: 0.05 * (Math.random() - 0.5),
      y: 0.05 * (Math.random() - 0.5),
      z: 9.81 + 0.05 * (Math.random() - 0.5),
      timestamp: Math.round(t * 1000),
    });
  }

  return samples;
}

/**
 * Generates deterministic rotation stream for Gyroscope
 */
export function generateGyroTurnStream(
  targetRotationDeg: number,
  turnDurationSec: number = 1.0,
  sampleRateHz: number = 50
): GyroSample[] {
  const samples: GyroSample[] = [];
  const dtSec = 1 / sampleRateHz;
  const count = Math.floor(turnDurationSec / dtSec);
  // Constant angular velocity in rad/sec
  const totalRad = (targetRotationDeg * Math.PI) / 180;
  const omegaRadPerSec = totalRad / turnDurationSec;

  // Baseline sample at t = 0
  samples.push({
    z: omegaRadPerSec,
    timestamp: 0,
  });

  for (let i = 1; i <= count; i++) {
    samples.push({
      z: omegaRadPerSec,
      timestamp: Math.round(i * dtSec * 1000),
    });
  }

  return samples;
}

/**
 * Generates Figure-8 pattern for Magnetometer hard-iron calibration testing
 */
export function generateFigure8MagnetometerStream(
  centerOffsetX: number = 15.0,
  centerOffsetY: number = -20.0,
  earthFieldRadius: number = 40.0,
  sampleCount: number = 100
): MagnetometerSample[] {
  const samples: MagnetometerSample[] = [];
  for (let i = 0; i < sampleCount; i++) {
    const theta = (2 * Math.PI * i) / sampleCount;
    // Lemniscate / figure-8 pattern
    const scale = earthFieldRadius;
    const x = centerOffsetX + scale * Math.cos(theta);
    const y = centerOffsetY + scale * Math.sin(2 * theta) / 2;

    samples.push({
      x,
      y,
      timestamp: i * 50,
    });
  }
  return samples;
}
