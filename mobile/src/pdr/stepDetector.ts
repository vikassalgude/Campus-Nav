/**
 * Step Detector & Step Length Estimator (Pure TypeScript)
 * Implements low-pass filtering, peak detection with debouncing,
 * and Weinberg formula step-length estimation.
 */

export interface AccelerometerSample {
  x: number;
  y: number;
  z: number;
  timestamp: number; // in milliseconds
}

export interface StepDetectionConfig {
  lowPassAlpha: number; // Exponential moving average weight (default 0.25)
  peakThreshold: number; // m/s^2, peak detection threshold (default 11.77 m/s^2 = 1.2 * 9.81)
  debounceMs: number; // Minimum time between consecutive steps (default 300ms)
  weinbergK: number; // Weinberg step length constant (default 0.50)
  useFixedStepLength: boolean; // Fallback toggle to fixed step length
  fixedStepLengthMeters: number; // Default 0.70m
}

export const DEFAULT_STEP_CONFIG: StepDetectionConfig = {
  lowPassAlpha: 0.25,
  peakThreshold: 11.77,
  debounceMs: 300,
  weinbergK: 0.50,
  useFixedStepLength: false,
  fixedStepLengthMeters: 0.70,
};

export interface DetectedStep {
  stepIndex: number;
  timestamp: number;
  stepLength: number; // in meters
  accPeak: number;
  accValley: number;
}

export class StepDetector {
  private config: StepDetectionConfig;
  private filteredMagnitude: number | null = null;
  private lastStepTimestamp: number = 0;
  private stepCount: number = 0;

  // Window min/max tracking for Weinberg formula
  private windowMaxAcc: number = 9.81;
  private windowMinAcc: number = 9.81;
  private previousFiltered: number = 9.81;
  private isRising: boolean = false;

  constructor(config: Partial<StepDetectionConfig> = {}) {
    this.config = { ...DEFAULT_STEP_CONFIG, ...config };
  }

  public updateConfig(newConfig: Partial<StepDetectionConfig>): void {
    this.config = { ...this.config, ...newConfig };
  }

  public getConfig(): StepDetectionConfig {
    return { ...this.config };
  }

  public getStepCount(): number {
    return this.stepCount;
  }

  public reset(): void {
    this.filteredMagnitude = null;
    this.lastStepTimestamp = 0;
    this.stepCount = 0;
    this.windowMaxAcc = 9.81;
    this.windowMinAcc = 9.81;
    this.previousFiltered = 9.81;
    this.isRising = false;
  }

  /**
   * Process a single accelerometer sample.
   * Returns a DetectedStep if a step was triggered on this sample, otherwise null.
   */
  public processSample(sample: AccelerometerSample): DetectedStep | null {
    // 1. Raw magnitude sqrt(x^2 + y^2 + z^2)
    const rawMag = Math.sqrt(
      sample.x * sample.x + sample.y * sample.y + sample.z * sample.z
    );

    // 2. Low-pass filter (Exponential Moving Average)
    if (this.filteredMagnitude === null) {
      this.filteredMagnitude = rawMag;
    } else {
      this.filteredMagnitude =
        this.config.lowPassAlpha * rawMag +
        (1 - this.config.lowPassAlpha) * this.filteredMagnitude;
    }

    const currentMag = this.filteredMagnitude;

    // Track window extremes for Weinberg formula
    if (currentMag > this.windowMaxAcc) {
      this.windowMaxAcc = currentMag;
    }
    if (currentMag < this.windowMinAcc) {
      this.windowMinAcc = currentMag;
    }

    let detected: DetectedStep | null = null;

    // Peak detection: signal was rising and now started falling
    if (currentMag > this.previousFiltered) {
      this.isRising = true;
    } else if (this.isRising && currentMag < this.previousFiltered) {
      // Local peak found at previousFiltered
      const peakVal = this.previousFiltered;
      this.isRising = false;

      // Check if peak is above threshold and debounce window has elapsed
      const timeSinceLast = sample.timestamp - this.lastStepTimestamp;
      if (peakVal >= this.config.peakThreshold && timeSinceLast >= this.config.debounceMs) {
        this.lastStepTimestamp = sample.timestamp;
        this.stepCount += 1;

        // Step length estimation
        let length: number;
        if (this.config.useFixedStepLength) {
          length = this.config.fixedStepLengthMeters;
        } else {
          // Weinberg formula: stepLength = K * (accMax - accMin)^(1/4)
          const diff = Math.max(0.1, this.windowMaxAcc - this.windowMinAcc);
          length = this.config.weinbergK * Math.pow(diff, 0.25);
          // Clamp to realistic human step length [0.4m, 1.2m]
          length = Math.max(0.4, Math.min(1.2, length));
        }

        detected = {
          stepIndex: this.stepCount,
          timestamp: sample.timestamp,
          stepLength: length,
          accPeak: this.windowMaxAcc,
          accValley: this.windowMinAcc,
        };

        // Reset window for next step
        this.windowMaxAcc = currentMag;
        this.windowMinAcc = currentMag;
      }
    }

    this.previousFiltered = currentMag;
    return detected;
  }

  /**
   * Process a sequence/array of samples.
   */
  public processBatch(samples: AccelerometerSample[]): DetectedStep[] {
    const steps: DetectedStep[] = [];
    for (const s of samples) {
      const step = this.processSample(s);
      if (step) {
        steps.push(step);
      }
    }
    return steps;
  }
}
