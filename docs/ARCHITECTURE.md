# CampusNav Architecture

## 1. System Overview

CampusNav separates **indoor position estimation** (on-device) from **map data storage** (backend). During a walking session, no sensor samples are sent over the network.

```mermaid
flowchart LR
    Phone["Android Phone (Expo Go SDK 57)"]
    Sensors["Phone Sensors (50 Hz)"]
    PDR["On-Device PDR Engine"]
    UI["2D SVG Floor Plan UI"]
    Backend["Node.js + Express API (:4000)"]
    DB["SQLite (Prisma)"]

    Sensors --> PDR --> UI
    UI -->|GET floor and graph| Backend
    Backend --> DB
```

- **Mobile App (`mobile/`):** Built with React Native, Expo SDK 57, `expo-sensors`, and `react-native-svg`.
- **Backend (`backend/`):** Node.js, Express, Zod validation, and Prisma ORM backed by a local SQLite database (`backend/prisma/dev.db`).

## 2. On-Device PDR Pipeline

The Pedestrian Dead Reckoning (PDR) engine lives in `mobile/src/pdr/` as pure TypeScript modules with no React Native or Expo imports, allowing deterministic Jest unit testing.

```mermaid
flowchart LR
    Acc["Accelerometer"] --> Step["Step Detector"]
    Gyro["Gyroscope"] --> Heading["Heading Estimator"]
    Mag["Magnetometer"] --> Heading
    Step --> Tracker["Position Tracker"]
    Heading --> Tracker
    Tracker --> UI["FloorPlanView + PositionDot + DebugPanel"]
```

- **`stepDetector.ts`:** Computes acceleration magnitude, applies an exponential moving average low-pass filter, detects peaks above threshold with a 300 ms debounce, and estimates step length via the Weinberg formula `K * (accMax - accMin)^(1/4)`.
- **`headingEstimator.ts`:** Performs hard-iron figure-8 calibration offsets on the magnetometer and fuses gyroscope angular velocity with magnetometer heading using a complementary filter (`0.98 * gyro + 0.02 * mag`).
- **`positionTracker.ts`:** Updates `(x, y)` coordinates in floor-local meters on each step, decays confidence per step and meter walked, and expands the uncertainty radius until the user recalibrates.
- **`headingDisplay.ts`:** Converts the internal Cartesian angle (`0° = +x`, `90° = +y`) into a floor-plan compass bearing where up (`-y`) is `0° N`, keeping the debug readout consistent with the rendered arrow.

## 3. App Startup Sequence

On launch, the app resolves the backend URL from `EXPO_PUBLIC_API_URL` or the Expo dev server's `hostUri` on port `4000`, then fetches the floor geometry and navigation graph.

```mermaid
sequenceDiagram
    participant App as Mobile App
    participant API as Express Backend
    participant DB as SQLite (Prisma)

    App->>API: GET /api/floors/demo-floor-ground-001
    API->>DB: Query floor and rooms
    DB-->>API: Floor + rooms JSON
    API-->>App: 200 OK (FloorData)

    App->>API: GET /api/floors/demo-floor-ground-001/graph
    API->>DB: Query nodes and edges
    DB-->>API: Nodes + edges JSON
    API-->>App: 200 OK (FloorGraphData)

    App->>App: Render SVG floor plan and await calibration
```

If the backend cannot be reached within 4 seconds, the user can edit the backend IP in-app or load the bundled offline demo floor (`mobile/src/api/fallbackData.ts`).
