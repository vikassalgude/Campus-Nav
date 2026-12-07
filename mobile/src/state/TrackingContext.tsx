import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useRef,
  useCallback,
  ReactNode,
} from 'react';
import { AppState, AppStateStatus } from 'react-native';
import { Accelerometer, Gyroscope, Magnetometer } from 'expo-sensors';
import {
  FloorData,
  FloorGraphData,
  fetchFloor,
  fetchFloorGraph,
  getApiBaseUrl,
  setApiBaseUrl,
} from '../api/client';
import { FALLBACK_DEMO_FLOOR, FALLBACK_DEMO_GRAPH } from '../api/fallbackData';
import { StepDetector, DEFAULT_STEP_CONFIG } from '../pdr/stepDetector';
import { HeadingEstimator, HardIronCalibrationOffsets } from '../pdr/headingEstimator';
import { PositionTracker, PositionState, PositionPoint } from '../pdr/positionTracker';

export const DEMO_FLOOR_ID = 'demo-floor-ground-001';

interface SensorStatus {
  accelerometer: boolean;
  gyroscope: boolean;
  magnetometer: boolean;
  isAvailable: boolean;
  error?: string;
}

interface TrackingContextType {
  // Data
  floor: FloorData | null;
  graph: FloorGraphData | null;
  isLoading: boolean;
  error: string | null;
  backendUrl: string | null;
  retryFetch: () => void;
  loadOfflineFallback: () => void;
  updateBackendUrl: (url: string) => void;

  // Tracking state
  isTracking: boolean;
  positionState: PositionState;
  startPoint: PositionPoint | null;
  weinbergK: number;
  useFixedStep: boolean;
  sensorStatus: SensorStatus;
  isCalibratingHardIron: boolean;
  hardIronOffsets: HardIronCalibrationOffsets;

  // Actions
  setStartPoint: (point: PositionPoint) => void;
  startTracking: () => void;
  stopTracking: () => void;
  recalibrate: (point: PositionPoint) => void;
  updateWeinbergK: (k: number) => void;
  toggleFixedStep: (useFixed: boolean) => void;
  startFigure8Calibration: () => void;
  finishFigure8Calibration: () => HardIronCalibrationOffsets;
}

const defaultPosition: PositionState = {
  x: 1.0,
  y: 7.5,
  headingDeg: 0,
  confidencePercent: 100,
  uncertaintyRadiusMeters: 0.4,
  totalDistanceMeters: 0,
  totalSteps: 0,
  lastUpdatedTimestamp: Date.now(),
};

const TrackingContext = createContext<TrackingContextType | undefined>(undefined);

export const TrackingProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  // Floor and Graph Data
  const [floor, setFloor] = useState<FloorData | null>(null);
  const [graph, setGraph] = useState<FloorGraphData | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Tracking State
  const [isTracking, setIsTracking] = useState<boolean>(false);
  const [startPoint, setStartPointState] = useState<PositionPoint | null>({ x: 1.0, y: 7.5 });
  const [positionState, setPositionState] = useState<PositionState>(defaultPosition);
  const [weinbergK, setWeinbergK] = useState<number>(0.50);
  const [useFixedStep, setUseFixedStep] = useState<boolean>(false);
  const [isCalibratingHardIron, setIsCalibratingHardIron] = useState<boolean>(false);
  const [hardIronOffsets, setHardIronOffsets] = useState<HardIronCalibrationOffsets>({
    offsetX: 0,
    offsetY: 0,
    isCalibrated: false,
  });

  const [sensorStatus, setSensorStatus] = useState<SensorStatus>({
    accelerometer: true,
    gyroscope: true,
    magnetometer: true,
    isAvailable: true,
  });

  // PDR Engines (Pure TS Instances)
  const stepDetectorRef = useRef<StepDetector>(new StepDetector({ weinbergK: 0.50 }));
  const headingEstimatorRef = useRef<HeadingEstimator>(new HeadingEstimator(0));
  const positionTrackerRef = useRef<PositionTracker>(new PositionTracker({ x: 1.0, y: 7.5 }, 0));

  // Subscriptions refs
  const accSubRef = useRef<any>(null);
  const gyroSubRef = useRef<any>(null);
  const magSubRef = useRef<any>(null);

  // Latest magnetometer heading ref for gyro fusion
  const latestMagHeadingRef = useRef<number>(0);
  const isTrackingRef = useRef<boolean>(false);
  isTrackingRef.current = isTracking;

  const [backendUrl, setBackendUrlState] = useState<string | null>(getApiBaseUrl());

  // 1. Fetch Demo Floor and Graph Data
  const loadData = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [floorRes, graphRes] = await Promise.all([
        fetchFloor(DEMO_FLOOR_ID),
        fetchFloorGraph(DEMO_FLOOR_ID),
      ]);
      setFloor(floorRes);
      setGraph(graphRes);
      // Default start point to entrance node if found
      const entrance = graphRes.nodes.find((n) => n.type === 'entrance');
      if (entrance) {
        setStartPointState({ x: entrance.x, y: entrance.y });
        positionTrackerRef.current.recalibrate({ x: entrance.x, y: entrance.y }, 0);
        setPositionState(positionTrackerRef.current.getState());
      }
    } catch (err: any) {
      console.warn('[TrackingContext] Failed to load data from backend:', err);
      setError(err?.message || 'Failed to load floor map from backend');
    } finally {
      setIsLoading(false);
    }
  }, []);

  const loadOfflineFallback = useCallback(() => {
    setFloor(FALLBACK_DEMO_FLOOR);
    setGraph(FALLBACK_DEMO_GRAPH);
    setError(null);
    setIsLoading(false);
    const entrance = FALLBACK_DEMO_GRAPH.nodes.find((n) => n.type === 'entrance');
    if (entrance) {
      setStartPointState({ x: entrance.x, y: entrance.y });
      positionTrackerRef.current.recalibrate({ x: entrance.x, y: entrance.y }, 0);
      setPositionState(positionTrackerRef.current.getState());
    }
  }, []);

  const updateBackendUrl = useCallback((newUrl: string) => {
    setApiBaseUrl(newUrl);
    setBackendUrlState(getApiBaseUrl());
    loadData();
  }, [loadData]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // 2. Check sensor availability
  useEffect(() => {
    async function checkSensors() {
      try {
        const [accAvail, gyroAvail, magAvail] = await Promise.all([
          Accelerometer.isAvailableAsync(),
          Gyroscope.isAvailableAsync(),
          Magnetometer.isAvailableAsync(),
        ]);
        setSensorStatus({
          accelerometer: accAvail,
          gyroscope: gyroAvail,
          magnetometer: magAvail,
          isAvailable: accAvail && gyroAvail,
          error: !magAvail ? 'Magnetometer not found: Heading will use Gyroscope only.' : undefined,
        });
      } catch (e: any) {
        setSensorStatus({
          accelerometer: false,
          gyroscope: false,
          magnetometer: false,
          isAvailable: false,
          error: 'Sensors unavailable on this device or emulator.',
        });
      }
    }
    checkSensors();
  }, []);

  // 3. Start sensor subscriptions
  const startSensorStreams = useCallback(() => {
    // Set 50Hz update interval (20ms)
    Accelerometer.setUpdateInterval(20);
    Gyroscope.setUpdateInterval(20);
    Magnetometer.setUpdateInterval(20);

    // Accelerometer stream -> Step detection
    accSubRef.current = Accelerometer.addListener((data) => {
      if (!isTrackingRef.current) return;
      // Expo accelerometer returns in units of g (1g ≈ 9.81 m/s^2)
      // Convert to m/s^2 for physical Weinberg calculations
      const sample = {
        x: data.x * 9.81,
        y: data.y * 9.81,
        z: data.z * 9.81,
        timestamp: Date.now(),
      };

      const step = stepDetectorRef.current.processSample(sample);
      if (step) {
        const currentHeading = headingEstimatorRef.current.getHeading();
        const newState = positionTrackerRef.current.step(
          step.stepLength,
          currentHeading,
          step.timestamp
        );
        setPositionState({ ...newState });
      }
    });

    // Magnetometer stream -> Heading calculation & calibration
    magSubRef.current = Magnetometer.addListener((data) => {
      const timestamp = Date.now();
      const sample = { x: data.x, y: data.y, z: data.z, timestamp };

      if (headingEstimatorRef.current) {
        // Collect samples for Figure-8 calibration
        headingEstimatorRef.current.recordCalibrationSample(sample);

        // Compute magnetic heading
        const magHeading = headingEstimatorRef.current.computeMagnetometerHeading(sample);
        latestMagHeadingRef.current = magHeading;
      }
    });

    // Gyroscope stream -> Complementary Filter Fusion
    gyroSubRef.current = Gyroscope.addListener((data) => {
      if (!isTrackingRef.current) return;
      const timestamp = Date.now();
      const fusedHeading = headingEstimatorRef.current.fuse(
        { z: data.z, timestamp },
        latestMagHeadingRef.current
      );

      // Periodically update heading in position state
      positionTrackerRef.current.updateHeading(fusedHeading);
      setPositionState((prev) => ({
        ...prev,
        headingDeg: fusedHeading,
      }));
    });
  }, []);

  // 4. Stop sensor subscriptions
  const stopSensorStreams = useCallback(() => {
    if (accSubRef.current) {
      accSubRef.current.remove();
      accSubRef.current = null;
    }
    if (gyroSubRef.current) {
      gyroSubRef.current.remove();
      gyroSubRef.current = null;
    }
    if (magSubRef.current) {
      magSubRef.current.remove();
      magSubRef.current = null;
    }
  }, []);

  // 5. AppState Listener: Pause sensors when app is backgrounded (Section 12 requirement)
  useEffect(() => {
    const handleAppStateChange = (nextAppState: AppStateStatus) => {
      if (nextAppState === 'background' || nextAppState === 'inactive') {
        stopSensorStreams();
      } else if (nextAppState === 'active' && isTrackingRef.current) {
        startSensorStreams();
      }
    };

    const sub = AppState.addEventListener('change', handleAppStateChange);
    return () => {
      sub.remove();
      stopSensorStreams();
    };
  }, [startSensorStreams, stopSensorStreams]);

  // Actions
  const setStartPoint = (point: PositionPoint) => {
    setStartPointState(point);
    positionTrackerRef.current.recalibrate(point, headingEstimatorRef.current.getHeading());
    setPositionState(positionTrackerRef.current.getState());
  };

  const startTracking = () => {
    stepDetectorRef.current.reset();
    if (startPoint) {
      positionTrackerRef.current.recalibrate(startPoint, headingEstimatorRef.current.getHeading());
    }
    setPositionState(positionTrackerRef.current.getState());
    setIsTracking(true);
    startSensorStreams();
  };

  const stopTracking = () => {
    setIsTracking(false);
    stopSensorStreams();
  };

  const recalibrate = (point: PositionPoint) => {
    const newState = positionTrackerRef.current.recalibrate(
      point,
      headingEstimatorRef.current.getHeading()
    );
    setPositionState({ ...newState });
  };

  const updateWeinbergK = (newK: number) => {
    setWeinbergK(newK);
    stepDetectorRef.current.updateConfig({ weinbergK: newK });
  };

  const toggleFixedStep = (fixed: boolean) => {
    setUseFixedStep(fixed);
    stepDetectorRef.current.updateConfig({ useFixedStepLength: fixed });
  };

  const startFigure8Calibration = () => {
    setIsCalibratingHardIron(true);
    headingEstimatorRef.current.startCalibration();
    // Enable magnetometer if not already listening
    if (!magSubRef.current) {
      Magnetometer.setUpdateInterval(20);
      magSubRef.current = Magnetometer.addListener((data) => {
        headingEstimatorRef.current.recordCalibrationSample({
          x: data.x,
          y: data.y,
          z: data.z,
          timestamp: Date.now(),
        });
      });
    }
  };

  const finishFigure8Calibration = (): HardIronCalibrationOffsets => {
    setIsCalibratingHardIron(false);
    const offsets = headingEstimatorRef.current.finishCalibration();
    setHardIronOffsets(offsets);
    return offsets;
  };

  return (
    <TrackingContext.Provider
      value={{
        floor,
        graph,
        isLoading,
        error,
        backendUrl,
        retryFetch: loadData,
        loadOfflineFallback,
        updateBackendUrl,
        isTracking,
        positionState,
        startPoint,
        weinbergK,
        useFixedStep,
        sensorStatus,
        isCalibratingHardIron,
        hardIronOffsets,
        setStartPoint,
        startTracking,
        stopTracking,
        recalibrate,
        updateWeinbergK,
        toggleFixedStep,
        startFigure8Calibration,
        finishFigure8Calibration,
      }}
    >
      {children}
    </TrackingContext.Provider>
  );
};

export const useTracking = (): TrackingContextType => {
  const context = useContext(TrackingContext);
  if (!context) {
    throw new Error('useTracking must be used within a TrackingProvider');
  }
  return context;
};
