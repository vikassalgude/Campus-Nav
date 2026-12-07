/**
 * Heading Estimator (Pure TypeScript)
 * Fuses Gyroscope and Magnetometer using a complementary filter:
 * heading = 0.98 * (heading + gyroZ * dt) + 0.02 * magHeading
 * Includes hard-iron calibration offset computation and circular angle normalization.
 */

export interface GyroSample {
  z: number; // Angular velocity around Z axis (rad/s or deg/s)
  timestamp: number; // in milliseconds
}

export interface MagnetometerSample {
  x: number;
  y: number;
  z?: number;
  timestamp: number;
}

export interface HeadingConfig {
  gyroAlpha: number; // Complementary filter gyro weight (default 0.98)
  gyroInRadians: boolean; // True if gyroZ is in rad/s, false if deg/s (Expo gyro is in rad/s)
  declinationDegrees: number; // Magnetic declination adjustment (default 0)
}

export const DEFAULT_HEADING_CONFIG: HeadingConfig = {
  gyroAlpha: 0.98,
  gyroInRadians: true,
  declinationDegrees: 0,
};

export interface HardIronCalibrationOffsets {
  offsetX: number;
  offsetY: number;
  isCalibrated: boolean;
}

export class HeadingEstimator {
  private config: HeadingConfig;
  private currentHeadingDeg: number = 0; // [0, 360)
  private lastGyroTimestamp: number | null = null;
  private hardIronOffsets: HardIronCalibrationOffsets = {
    offsetX: 0,
    offsetY: 0,
    isCalibrated: false,
  };

  // Figure-8 min/max tracking during calibration
  private calibMinX: number = Infinity;
  private calibMaxX: number = -Infinity;
  private calibMinY: number = Infinity;
  private calibMaxY: number = -Infinity;
  private isCalibrating: boolean = false;

  constructor(initialHeadingDeg: number = 0, config: Partial<HeadingConfig> = {}) {
    this.config = { ...DEFAULT_HEADING_CONFIG, ...config };
    this.currentHeadingDeg = this.normalizeDegrees(initialHeadingDeg);
  }

  public setHeading(degrees: number): void {
    this.currentHeadingDeg = this.normalizeDegrees(degrees);
    this.lastGyroTimestamp = null;
  }

  public getHeading(): number {
    return this.currentHeadingDeg;
  }

  public setHardIronOffsets(offsets: HardIronCalibrationOffsets): void {
    this.hardIronOffsets = offsets;
  }

  public getHardIronOffsets(): HardIronCalibrationOffsets {
    return { ...this.hardIronOffsets };
  }

  /**
   * Start recording samples for Figure-8 Hard-Iron magnetometer calibration
   */
  public startCalibration(): void {
    this.isCalibrating = true;
    this.calibMinX = Infinity;
    this.calibMaxX = -Infinity;
    this.calibMinY = Infinity;
    this.calibMaxY = -Infinity;
  }

  /**
   * Record a magnetometer reading during Figure-8 calibration
   */
  public recordCalibrationSample(sample: MagnetometerSample): void {
    if (!this.isCalibrating) return;
    if (sample.x < this.calibMinX) this.calibMinX = sample.x;
    if (sample.x > this.calibMaxX) this.calibMaxX = sample.x;
    if (sample.y < this.calibMinY) this.calibMinY = sample.y;
    if (sample.y > this.calibMaxY) this.calibMaxY = sample.y;
  }

  /**
   * Conclude Figure-8 calibration and calculate hard-iron offsets
   */
  public finishCalibration(): HardIronCalibrationOffsets {
    this.isCalibrating = false;
    if (
      this.calibMinX !== Infinity &&
      this.calibMaxX !== -Infinity &&
      this.calibMinY !== Infinity &&
      this.calibMaxY !== -Infinity
    ) {
      this.hardIronOffsets = {
        offsetX: (this.calibMaxX + this.calibMinX) / 2,
        offsetY: (this.calibMaxY + this.calibMinY) / 2,
        isCalibrated: true,
      };
    }
    return { ...this.hardIronOffsets };
  }

  /**
   * Convert raw magnetometer reading (μT) to compass heading [0, 360)
   * Formula: atan2(y - offsetY, x - offsetX) * 180 / PI
   */
  public computeMagnetometerHeading(sample: MagnetometerSample): number {
    const calX = sample.x - this.hardIronOffsets.offsetX;
    const calY = sample.y - this.hardIronOffsets.offsetY;

    // In standard mobile coordinate frames:
    // angle in radians = atan2(-calX, calY) or atan2(calY, calX)
    let angleRad = Math.atan2(calY, calX);
    let deg = (angleRad * 180) / Math.PI;
    deg = this.normalizeDegrees(deg + this.config.declinationDegrees);
    return deg;
  }

  /**
   * Update heading using gyroscope integration
   */
  public updateGyro(sample: GyroSample): number {
    if (this.lastGyroTimestamp === null) {
      this.lastGyroTimestamp = sample.timestamp;
      return this.currentHeadingDeg;
    }

    const dtSeconds = Math.max(0.001, (sample.timestamp - this.lastGyroTimestamp) / 1000);
    this.lastGyroTimestamp = sample.timestamp;

    // Convert gyro reading to degrees per second
    let rateDegPerSec = sample.z;
    if (this.config.gyroInRadians) {
      rateDegPerSec = (sample.z * 180) / Math.PI;
    }

    // Integrate: heading = heading + gyroZ * dt
    this.currentHeadingDeg = this.normalizeDegrees(
      this.currentHeadingDeg + rateDegPerSec * dtSeconds
    );
    return this.currentHeadingDeg;
  }

  /**
   * Fuse gyro update and magnetometer heading using complementary filter:
   * heading = 0.98 * (heading + gyroZ * dt) + 0.02 * magHeading
   */
  public fuse(gyroSample: GyroSample, magHeadingDeg: number): number {
    const gyroHeading = this.updateGyro(gyroSample);

    // Shortest angular difference between magHeading and gyroHeading
    let diff = this.normalizeDegrees(magHeadingDeg) - gyroHeading;
    if (diff > 180) diff -= 360;
    if (diff < -180) diff += 360;

    const magWeight = 1 - this.config.gyroAlpha; // e.g. 0.02
    const fusedHeading = gyroHeading + magWeight * diff;

    this.currentHeadingDeg = this.normalizeDegrees(fusedHeading);
    return this.currentHeadingDeg;
  }

  /**
   * Keep degrees within [0, 360)
   */
  public normalizeDegrees(deg: number): number {
    let normalized = deg % 360;
    if (normalized < 0) {
      normalized += 360;
    }
    return normalized;
  }
}
