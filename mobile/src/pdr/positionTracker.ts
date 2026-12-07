/**
 * Position Tracker & Dead Reckoning Engine (Pure TypeScript)
 * Implements 2D dead-reckoning position updates, confidence decay,
 * uncertainty radius expansion, and recalibration re-anchoring.
 */

export interface PositionPoint {
  x: number; // in floor meters
  y: number; // in floor meters
}

export interface PositionState {
  x: number;
  y: number;
  headingDeg: number;
  confidencePercent: number; // 0 to 100
  uncertaintyRadiusMeters: number;
  totalDistanceMeters: number;
  totalSteps: number;
  lastUpdatedTimestamp: number;
}

export interface PositionTrackerConfig {
  initialConfidence: number; // default 100
  confidenceDecayPerStep: number; // default 1.2% decay per step
  confidenceDecayPerMeter: number; // default 0.8% decay per meter
  minConfidence: number; // default 10%
  baseUncertaintyRadiusMeters: number; // default 0.4m
  maxUncertaintyRadiusMeters: number; // default 5.0m
  /**
   * Angle interpretation:
   * 'cartesian': x_new = x + stepLength * cos(heading), y_new = y + stepLength * sin(heading)
   * 'compass_standard': 0° North (dy < 0), 90° East (dx > 0), 180° South (dy > 0), 270° West (dx < 0)
   */
  coordinateMode: 'cartesian' | 'compass_standard';
}

export const DEFAULT_TRACKER_CONFIG: PositionTrackerConfig = {
  initialConfidence: 100,
  confidenceDecayPerStep: 1.2,
  confidenceDecayPerMeter: 0.8,
  minConfidence: 10,
  baseUncertaintyRadiusMeters: 0.4,
  maxUncertaintyRadiusMeters: 5.0,
  coordinateMode: 'cartesian',
};

export class PositionTracker {
  private config: PositionTrackerConfig;
  private state: PositionState;

  constructor(
    startPoint: PositionPoint = { x: 0, y: 0 },
    initialHeadingDeg: number = 0,
    config: Partial<PositionTrackerConfig> = {}
  ) {
    this.config = { ...DEFAULT_TRACKER_CONFIG, ...config };
    this.state = {
      x: startPoint.x,
      y: startPoint.y,
      headingDeg: initialHeadingDeg,
      confidencePercent: this.config.initialConfidence,
      uncertaintyRadiusMeters: this.config.baseUncertaintyRadiusMeters,
      totalDistanceMeters: 0,
      totalSteps: 0,
      lastUpdatedTimestamp: Date.now(),
    };
  }

  public getState(): PositionState {
    return { ...this.state };
  }

  public updateConfig(newConfig: Partial<PositionTrackerConfig>): void {
    this.config = { ...this.config, ...newConfig };
  }

  /**
   * Re-anchors position to a known point (manual calibration mid-session)
   * Resets accumulated drift and restores 100% confidence.
   */
  public recalibrate(newPoint: PositionPoint, newHeadingDeg?: number): PositionState {
    this.state.x = newPoint.x;
    this.state.y = newPoint.y;
    if (newHeadingDeg !== undefined) {
      this.state.headingDeg = newHeadingDeg;
    }
    this.state.confidencePercent = this.config.initialConfidence;
    this.state.uncertaintyRadiusMeters = this.config.baseUncertaintyRadiusMeters;
    this.state.lastUpdatedTimestamp = Date.now();
    return this.getState();
  }

  /**
   * Update heading only (when rotating without stepping)
   */
  public updateHeading(headingDeg: number): void {
    this.state.headingDeg = headingDeg;
    this.state.lastUpdatedTimestamp = Date.now();
  }

  /**
   * Apply a step displacement vector using dead-reckoning
   */
  public step(
    stepLengthMeters: number,
    headingDeg: number,
    timestamp: number = Date.now()
  ): PositionState {
    this.state.headingDeg = headingDeg;
    const headingRad = (headingDeg * Math.PI) / 180;

    let dx = 0;
    let dy = 0;

    if (this.config.coordinateMode === 'cartesian') {
      // Direct formula per Section 5.6:
      // x_new = x_old + stepLength * cos(heading)
      // y_new = y_old + stepLength * sin(heading)
      dx = stepLengthMeters * Math.cos(headingRad);
      dy = stepLengthMeters * Math.sin(headingRad);
    } else {
      // Standard Compass: 0° is North (-y), 90° East (+x), 180° South (+y), 270° West (-x)
      dx = stepLengthMeters * Math.sin(headingRad);
      dy = stepLengthMeters * Math.cos(headingRad);
    }

    this.state.x += dx;
    this.state.y += dy;
    this.state.totalDistanceMeters += stepLengthMeters;
    this.state.totalSteps += 1;
    this.state.lastUpdatedTimestamp = timestamp;

    // Decay confidence
    const stepDecay = this.config.confidenceDecayPerStep;
    const distDecay = stepLengthMeters * this.config.confidenceDecayPerMeter;
    const totalDecay = stepDecay + distDecay;
    this.state.confidencePercent = Math.max(
      this.config.minConfidence,
      this.state.confidencePercent - totalDecay
    );

    // Expand uncertainty radius as confidence drops
    const confidenceFraction = this.state.confidencePercent / 100; // 1.0 -> 0.1
    const uncertaintySpread =
      (1 - confidenceFraction) *
      (this.config.maxUncertaintyRadiusMeters - this.config.baseUncertaintyRadiusMeters);

    this.state.uncertaintyRadiusMeters =
      this.config.baseUncertaintyRadiusMeters + uncertaintySpread;

    return this.getState();
  }

  /**
   * Clamp position to floor boundary box [0, widthMeters] x [0, heightMeters]
   */
  public clampToFloor(widthMeters: number, heightMeters: number): void {
    this.state.x = Math.max(0, Math.min(widthMeters, this.state.x));
    this.state.y = Math.max(0, Math.min(heightMeters, this.state.y));
  }
}
