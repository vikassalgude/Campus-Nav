# CampusNav

## 1. What It Is

CampusNav is a mobile indoor positioning prototype that tracks a user's location inside a building on a 2D floor plan. It estimates movement using only the smartphone's built-in accelerometer, gyroscope, and magnetometer, without GPS, Wi-Fi fingerprinting, or Bluetooth beacons. A lightweight Node.js backend serves the floor geometry and navigation graph once at startup, while all sensor processing runs on the device.

## 2. Requirements

- **Node.js:** v20 LTS or v22 LTS (see `.nvmrc`; `>=20.0.0` required)
- **Git:** Any recent version
- **Android phone:** With the **Expo Go** app installed from Google Play, matching **Expo SDK 57** (`expo ~57.0.28`, React Native `0.86.3`)
- **Network:** Laptop and Android phone connected to the same Wi-Fi network

## 3. Quick Start

### Windows (PowerShell)

```powershell
git clone https://github.com/vikassalgude/Campus-Nav.git
cd Campus-Nav

Copy-Item backend\.env.example backend\.env
Copy-Item mobile\.env.example mobile\.env

npm run setup
```

Start the backend in one terminal:

```powershell
npm run dev:backend
```

Start the mobile app in a second terminal:

```powershell
npm run dev:mobile
```

Scan the QR code in the terminal with **Expo Go** on your Android phone.

### macOS / Linux (Bash / Zsh)

```bash
git clone https://github.com/vikassalgude/Campus-Nav.git
cd Campus-Nav

cp backend/.env.example backend/.env
cp mobile/.env.example mobile/.env

npm run setup
```

Start the backend in one terminal:

```bash
npm run dev:backend
```

Start the mobile app in a second terminal:

```bash
npm run dev:mobile
```

Scan the QR code in the terminal with **Expo Go** on your Android phone.

> **Note:** By default, the mobile app detects your laptop's LAN IP from the Expo dev server (`Constants.expoConfig?.hostUri`) and connects to port `4000`. If your backend runs on a different host or port, set `EXPO_PUBLIC_API_URL` in `mobile/.env`. If your phone cannot reach the backend, you can also tap **Use Offline Demo Map** on the calibration screen to test sensor tracking with the bundled demo floor.

## 4. How to Use the App

1. **Compass Figure-8 Calibration:** Tap **Start 5s Figure-8 Motion** and rotate the phone in a figure-8 pattern for 5 seconds to compute hard-iron magnetometer offsets.
2. **Pick Starting Position:** Tap your current location on the 2D floor plan (for example, the green entrance marker).
3. **Start Tracking:** Tap **START LIVE TRACKING** and walk while holding the phone flat in front of you.
4. **Tap-to-Recalibrate:** Tap **Tap Map to Recalibrate** during a walk and tap a known landmark on the map to reset accumulated drift and restore 100% confidence.
5. **Weinberg K Tuner:** Use the `-0.05` and `+0.05` buttons in the debug panel to adjust the step-length constant `K` (default `0.50`) so reported distance matches a known walked distance.

## 5. How It Works

- **Steps:** The accelerometer samples total acceleration at 50 Hz. A low-pass exponential moving average smooths the signal, and a peak detector with a 300 ms debounce counts each step. Step length is estimated with the Weinberg formula `K * (accMax - accMin)^(1/4)` (or a fixed 0.70 m fallback).
- **Heading:** The gyroscope tracks fast short-term rotation, while the magnetometer provides a long-term compass reference. A complementary filter (`0.98 * gyro + 0.02 * mag`) combines both to reduce gyro drift and magnetic jitter.
- **Position:** Each detected step advances the `(x, y)` position on the floor plan by `stepLength * cos(heading)` and `stepLength * sin(heading)` from the last calibrated anchor.
- **Drift:** Because there is no external position fix indoors, small errors in step length and heading accumulate over distance. The app lowers the confidence percentage on each step and expands a dashed uncertainty ring around the position dot so drift is always visible.

## 6. Architecture Diagrams

### System Overview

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

### PDR Pipeline

```mermaid
flowchart LR
    Acc["Accelerometer"] --> Step["Step Detector"]
    Gyro["Gyroscope"] --> Heading["Heading Estimator"]
    Mag["Magnetometer"] --> Heading
    Step --> Tracker["Position Tracker"]
    Heading --> Tracker
    Tracker --> UI["FloorPlanView + PositionDot + DebugPanel"]
```

### App Startup Sequence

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

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for a fuller explanation of each component.

## 7. Project Structure

```text
campus-nav/
├── .gitignore
├── .nvmrc
├── package.json                  # Root convenience scripts (setup, dev:backend, dev:mobile, test)
├── README.md
├── docs/
│   ├── ARCHITECTURE.md           # System diagrams and component notes
│   └── PROJECT_SPEC.md           # Original project specification
├── backend/
│   ├── .env.example
│   ├── package.json
│   ├── tsconfig.json
│   ├── jest.config.js
│   ├── prisma/
│   │   ├── schema.prisma         # Building, Floor, Room, Node, Edge models (SQLite)
│   │   └── seed.ts               # Synthetic 30m x 15m demo floor seed
│   └── src/
│       ├── app.ts                # Express app factory
│       ├── server.ts             # Server entry point (0.0.0.0:PORT)
│       ├── db.ts                 # Prisma client singleton
│       ├── routes/
│       │   ├── health.ts         # GET /api/health
│       │   └── floors.ts         # GET /api/floors/:floorId & /graph
│       ├── validation/
│       │   └── floorSchemas.ts   # Zod param validation
│       └── tests/
│           └── api.test.ts       # Supertest integration tests
└── mobile/
    ├── .env.example
    ├── App.tsx
    ├── app.json
    ├── package.json
    ├── tsconfig.json
    ├── jest.config.js
    ├── assets/
    └── src/
        ├── api/
        │   ├── client.ts         # API client (EXPO_PUBLIC_API_URL or Expo hostUri:4000)
        │   └── fallbackData.ts   # Bundled offline demo floor copy
        ├── components/
        │   ├── DebugPanel.tsx    # Live steps, heading, coords, K tuner
        │   ├── FloorPlanView.tsx # 2D SVG floor plan renderer
        │   └── PositionDot.tsx   # Position marker, heading arrow, uncertainty ring
        ├── pdr/
        │   ├── headingDisplay.ts # Cartesian-to-compass label helper
        │   ├── headingEstimator.ts
        │   ├── positionTracker.ts
        │   ├── stepDetector.ts
        │   └── __tests__/        # Deterministic unit tests and fixtures
        ├── screens/
        │   ├── CalibrationScreen.tsx
        │   └── TrackingScreen.tsx
        └── state/
            └── TrackingContext.tsx
```

## 8. API Reference

| Method | Path | Purpose | Success Response | Error Responses |
|---|---|---|---|---|
| `GET` | `/api/health` | Health check | `200 { "status": "ok" }` | — |
| `GET` | `/api/floors/:floorId` | Floor metadata, building, and rooms | `200 Floor` | `400`, `404`, `500` |
| `GET` | `/api/floors/:floorId/graph` | Walkable nodes and edges for floor | `200 { nodes, edges }` | `400`, `404`, `500` |

## 9. Running Tests

Run all backend and mobile tests from the repository root:

```bash
npm test
```

Or run checks per package:

```bash
# Backend
npm --prefix backend test
npm --prefix backend run typecheck

# Mobile
npm --prefix mobile test
npm --prefix mobile run typecheck
```

## 10. Troubleshooting

- **Phone and laptop must be on the same Wi-Fi:** Turn off mobile data or ensure your phone is on the same Wi-Fi subnet as your laptop.
- **Test the backend from your phone browser:** Open `http://<laptop-ip>:4000/api/health` in Chrome on your phone. If it does not return `{"status":"ok"}`, the phone cannot reach the backend.
- **Windows Firewall inbound rule for port 4000:** Windows Defender Firewall often blocks incoming Node.js connections on port 4000. Allow TCP port `4000` inbound on your Private Wi-Fi profile:
  ```powershell
  New-NetFirewallRule -DisplayName "CampusNav Backend 4000" -Direction Inbound -Protocol TCP -LocalPort 4000 -Action Allow -Profile Private
  ```
- **Expo Go SDK mismatch:** This project targets **Expo SDK 57**. If Expo Go reports an incompatible SDK version, update Expo Go from the Play Store or install the SDK 57 APK from `expo.dev/go`.
- **Stale Metro cache or `.env` changes:** Restart the mobile dev server with a clean cache:
  ```bash
  npx expo start -c
  ```

## 11. Known Limitations

- **Accumulated drift:** Dead reckoning has no absolute indoor fix; step-length and heading errors grow over distance until manually recalibrated.
- **Phone orientation:** The current step and heading math assumes the phone is held flat in front of the user.
- **Magnetometer interference:** Metal doors, rebar, elevators, and electronics distort magnetometer readings indoors.
- **Synthetic demo floor only:** The database seeds a single 30m × 15m synthetic floor (`isDemoData: true`), not a surveyed campus building.
- **Accuracy not yet measured on a real route:** Automated tests use deterministic synthetic sensor fixtures; real-world walking accuracy has not yet been benchmarked.

## 12. Roadmap

- Survey and import a real campus lab floor plan
- Map-matching drift correction along corridor edges
- Landmark-based re-anchoring (QR codes or named corridor checkpoints)
