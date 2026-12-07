# PROJECT_SPEC.md — Sensor-Based Indoor Campus Navigation (Demo-First Build)

> **Audience:** This document is written for an autonomous coding agent (Google Antigravity) to implement directly. It is self-contained — do not assume access to any prior conversation.
>
> **Read this first:** The project has two scopes. **Build DEMO SCOPE completely and get it working on a physical Android phone before touching FULL SCOPE.** Section 15 marks exactly which phases belong to which. Do not skip ahead to route planning, multi-floor graphs, or auth until the demo's live position dot is visibly tracking real phone movement.

---

## 0. What "done" means for the demo

A working demo is: **you open the app on an Android phone, press Start, start walking, and a dot moves across a simple 2D floor-plan screen in roughly the direction and distance you actually walked** — driven entirely by the phone's accelerometer, gyroscope, and magnetometer (no GPS, no Wi-Fi, no BLE beacons). The screen also shows live debug readouts: step count, current heading in degrees, and a numeric (x, y) position. This is a dead-reckoning visualizer, not a finished navigation app. Accuracy will drift over time — that is expected and must be visible to the user, not hidden.

Full turn-by-turn navigation, destination search, multi-floor transitions, and admin tooling come after this is proven to work.

---

## 1. Project Overview

**Goal:** An indoor navigation app for a college campus that estimates a user's position using only smartphone sensors (no GPS indoors, no installed infrastructure), and routes them to a destination room using graph-based pathfinding (Dijkstra/A*).

**Why no GPS / no beacons:** GPS is unreliable indoors. The project deliberately avoids Wi-Fi fingerprinting and BLE beacons because no infrastructure can be installed in the building — positioning must work from an unmodified phone alone. This is a harder, more research-adjacent problem than infrastructure-assisted indoor positioning, and the spec is written with that honestly in mind.

**Builder:** This spec will be executed by an AI coding agent, not hand-written incrementally by the author. Everything the agent needs must be in this document.

**Two-stage delivery:**
- **Demo (build first):** proves the sensor pipeline works — live position visualization on a single synthetic floor plan.
- **Full app (build after demo is validated on a real phone):** destination search, Dijkstra/A* routing, multi-floor support, admin graph editor.

---

## 2. Assumptions and Decisions Made (and why)

The following decisions were not fully specified by the project owner and have been made here using standard engineering judgment. **Treat these as defaults that can be overridden, not as hard requirements.** Each is flagged `[ASSUMPTION]`.

- `[ASSUMPTION]` **Demo floor plan is synthetic, not the real campus.** A single rectangular floor with one corridor and 4–5 rooms, hardcoded as seed data and clearly labeled `isDemoData: true`. Real campus digitization is a full-scope task (surveying, measuring corridors) and should not block proving the sensor pipeline.
- `[ASSUMPTION]` **Single floor only for the demo.** Floor detection from phone sensors alone (barometric pressure trends) is unreliable without calibration per building and is explicitly deferred to full scope, where it will default to **manual floor selection** by the user rather than automatic inference — see Section 5.6.
- `[ASSUMPTION]` **Database: PostgreSQL.** Chosen over MongoDB because the data (floors → nodes → edges, with coordinate transforms) is inherently relational and benefits from foreign-key integrity and `JSONB` columns for flexible geometry fields. If the builder strongly prefers MongoDB for speed of iteration, it is an acceptable substitution — update Section 9 schema accordingly, but keep referential integrity enforced in application code if so.
- `[ASSUMPTION]` **No authentication for the demo.** All demo endpoints are open. Role-based auth (admin vs. user) is a full-scope item (Section 15, Phase 9).
- `[ASSUMPTION]` **Expo Go compatibility, not a custom dev build, for the demo.** `expo-sensors` (Accelerometer, Gyroscope, Magnetometer) works inside standard Expo Go — no native dev build is required to get the sensor pipeline running. This removes a major setup barrier for first testing. A dev build becomes necessary only if full scope later needs native modules Expo Go doesn't support (e.g., background step counting) — flagged again in Section 12.
- `[ASSUMPTION]` **Target test device:** generic Android phone, mid-range or better, Android 10+. Sensor quality varies by device; thresholds in Section 11 are starting points to be tuned on the actual test phone, not final numbers.

If any of these conflict with how the author actually wants to proceed, they should be raised and corrected — but they should not block implementation from starting.

---

## 3. Technology Stack

| Layer | Choice | Notes |
|---|---|---|
| Mobile | React Native + TypeScript + **Expo** (SDK 51+) | Use Expo managed workflow; `expo-sensors` for Accelerometer/Gyroscope/Magnetometer works in Expo Go |
| Mobile state | React Context + `useReducer`, or Zustand | Avoid Redux boilerplate for a project this size |
| Mobile rendering | `react-native-svg` for the 2D floor plan + position dot | Lightweight, no native map SDK needed since this is indoor, not geo-mapped |
| Backend | Node.js + Express + TypeScript | REST only, no GraphQL needed |
| ORM | Prisma | Typed queries, easy migrations, works cleanly with Postgres |
| Database | PostgreSQL 15+ | See `[ASSUMPTION]` above |
| Validation | `zod` (shared types between backend and mobile where feasible) | |
| Testing (backend) | Jest + Supertest | |
| Testing (mobile) | Jest + React Native Testing Library | |
| Testing (algorithms) | Jest with mocked deterministic sensor streams (Section 13) | |

**Compatibility check performed:** `expo-sensors`, `react-native-svg`, and Prisma are all actively maintained and confirmed compatible with current Expo SDKs as of this spec's writing. The agent should verify exact version pins against the Expo SDK version it initializes the project with, since Expo pins native module versions tightly — run `npx expo install expo-sensors react-native-svg` (not raw `npm install`) so Expo resolves compatible versions automatically.

---

## 4. System Architecture

```mermaid
flowchart TB
    subgraph Phone["React Native App (Expo)"]
        Sensors["Accelerometer / Gyroscope / Magnetometer\n(expo-sensors)"]
        PDR["PDR Engine\n(step detection, heading, position update)"]
        State["Position State\n(x, y, heading, confidence)"]
        UI["Floor Plan View\n(react-native-svg, live position dot)"]
        Sensors --> PDR --> State --> UI
    end

    subgraph Backend["Node.js + Express + TypeScript"]
        API["REST API"]
        Graph["Graph Service\n(Dijkstra / A*, full scope only)"]
        API --> Graph
    end

    DB[(PostgreSQL\nfloors, nodes, edges, demo seed data)]

    UI -. "fetch floor map + graph (once, on load)" .-> API
    API --> DB
```

**Key separation (explicit, per project requirement):** Position *estimation* (PDR, entirely on-device) is a completely different concern from *route calculation* (Dijkstra/A*, backend, full scope only). The demo only needs the left half of this diagram. All PDR computation happens on-device in real time — nothing about step detection or heading is sent to the backend for the demo; the backend's only demo-stage job is serving the static floor plan and graph JSON once on app load.

---

## 5. Indoor Positioning Pipeline (the core of this project)

### 5.1 What phone sensors can and cannot do

Be explicit with the user in the UI about this — do not imply false precision:

- Accelerometer + step detection can estimate **how far** you've walked (step count × estimated step length), reasonably well over short distances.
- Gyroscope + magnetometer can estimate **which way you're facing**, but magnetometers are easily disturbed by nearby metal, electronics, and building rebar — common indoors.
- There is **no absolute position fix** available from phone sensors alone. Every position is relative to wherever the user last told the app they were standing (a manual calibration point). Error accumulates ("drift") with every step and is never self-correcting without an external reference (a QR code, a beacon, or the user manually re-anchoring).
- Floor-to-floor detection via barometric pressure is noisy without per-building calibration — not attempted in the demo.

### 5.2 Pipeline stages

```
raw sensor samples → low-pass filtering → step detection → step-length estimate
  → heading estimate (fused gyro + magnetometer) → per-step displacement vector
  → position update (dead reckoning) → map-matching (full scope only) → UI
```

All stages run **on-device** (React Native), at the sampling rates below. Nothing is sent to the backend during tracking.

### 5.3 Step detection

- Sample the accelerometer at ~50 Hz (`Accelerometer.setUpdateInterval(20)`).
- Compute the magnitude of the acceleration vector: `mag = sqrt(x² + y² + z²)`.
- Apply a simple low-pass filter (exponential moving average, α ≈ 0.2–0.3) to remove high-frequency noise.
- Detect a step as a **peak** in the filtered signal crossing above a threshold (start around `1.2 × gravity` ≈ 11.8 m/s², tune on-device) following a minimum-interval debounce (~300ms) to avoid double-counting a single step's up/down oscillation.
- This is a standard peak-detection step counter — it will not be as accurate as a phone OEM's built-in pedometer, and that's acceptable for the demo; log both the app's own count and (if available) `expo-sensors` Pedometer count side by side for comparison.

### 5.4 Step length estimation

- Use the **Weinberg formula** as a starting point: `stepLength = K × (accMax - accMin)^(1/4)`, where `accMax`/`accMin` are the max/min filtered acceleration magnitude within the step window, and `K` is a device-specific calibration constant (start at `K ≈ 0.5`, to be tuned against a measured real-world walk — see Section 11 calibration procedure).
- Fallback: a fixed average step length (0.70m) if the dynamic formula produces unstable values — make this a config toggle, not a silent fallback, so it's visible which mode is active.

### 5.5 Heading estimation

- Read magnetometer for compass heading, and gyroscope for short-term rotation rate.
- Fuse them with a **complementary filter**: `heading = 0.98 × (heading + gyroZ × dt) + 0.02 × magnetometerHeading`. The gyro handles fast, accurate short-term changes; the magnetometer slowly corrects long-term gyro drift.
- Apply **hard-iron calibration** on app start: prompt the user to rotate the phone in a figure-8 motion for ~5 seconds before tracking begins (standard magnetometer calibration pattern) — show this as an explicit on-screen step, not a silent background process.
- Known limitation to surface in the UI: heading accuracy degrades near metal objects, elevators, and electrical panels — common in buildings. Do not claim heading confidence higher than the data supports (Section 5.7).

### 5.6 Position update (dead reckoning)

On each detected step:
```
x_new = x_old + stepLength × cos(heading)
y_new = y_old + stepLength × sin(heading)
```
Position starts from a **manual calibration point** — the user taps their known starting location on the floor plan before pressing Start. This is the only "ground truth" the system ever gets; everything after is dead reckoning from there until the user re-calibrates (e.g., tapping a known landmark again mid-walk).

**Floor detection (full scope only, not demo):** default to manual floor selection via a floor-switcher UI (as in the earlier mockup), not automatic barometric inference, per the limitation in 5.1.

### 5.7 Communicating uncertainty to the UI

- Maintain a simple **confidence score** that decays with distance walked since last calibration (e.g., starts at 100%, decreases per step) and visually render it — e.g., the position dot grows a translucent "uncertainty radius" circle that expands over time/distance.
- Never render the position with pixel-perfect confidence after sustained walking without recalibration. This is a stated hard requirement from the project owner — the UI must not visually imply precision the system doesn't have.

---

## 6. Indoor Map & Navigation Graph (Demo Scope)

**Demo floor layout** (synthetic, seed data, `isDemoData: true` in every record):

- 1 floor, rectangular, ~30m × 15m represented in local meters (origin at one corner, x→east, y→south).
- 1 straight corridor running the long axis.
- 4 rooms off the corridor + 1 entrance point.
- Graph: ~8–10 nodes (room doors, corridor junctions, entrance), edges weighted by straight-line distance in meters.

Full-scope additions (not built yet, but the schema should accommodate them without rework): multiple floors, inter-floor edges (stairs/elevators tagged with a `connectionType`), accessibility flags on edges (e.g., `wheelchairAccessible: boolean`), real surveyed coordinates.

**Coordinate system:** Local Cartesian meters per floor, origin defined per floor record. Explicitly documented so no two floors' raw coordinates are ever compared without a defined transform (even though the demo only has one floor, build this correctly now — it is cheap now and expensive to retrofit).

---

## 7. Mobile App — Demo Screens

### 7.1 Calibration Screen (first screen)
- Instructs user to do the figure-8 magnetometer calibration motion (5s countdown).
- Shows the floor plan; user taps their actual starting position.
- "Start Tracking" button, disabled until both calibration steps are done.

### 7.2 Live Tracking Screen (the core demo deliverable)
- 2D floor plan rendered via `react-native-svg` (rooms as rectangles, corridor as a path, labels).
- Live position dot, with the growing uncertainty-radius ring from 5.7.
- Debug readout panel (toggleable, on by default for demo): step count, current heading (°), raw (x, y) in meters, confidence %, calibration constant `K` in use.
- "Recalibrate" button — lets the user tap a known point on the map mid-session to reset accumulated drift to zero at that point.
- "Stop" button — ends the session and shows a simple summary (total steps, total distance, total session time).

### 7.3 States to handle explicitly
- **Permission denied** (motion/sensor permissions on Android): clear explanation screen, not a silent failure.
- **Sensor unavailable** (missing magnetometer, rare but possible on very cheap devices): degrade gracefully — show a warning that heading will be gyro-only and drift faster.
- **Loading** floor plan from backend on first launch; **error** state if backend unreachable, with a retry button.

Full-scope screens (destination search, route card, turn-by-turn steps, multi-floor switcher, admin panel) are **not** built in this phase — see Section 15.

---

## 8. Backend & API (Demo Scope)

Minimal for the demo — the backend's only job is serving the static demo floor plan and graph once.

| Method | Route | Purpose | Response |
|---|---|---|---|
| GET | `/api/health` | Health check | `{ status: "ok" }` |
| GET | `/api/floors/:floorId` | Floor metadata + room/corridor geometry | `Floor` object (Section 9) |
| GET | `/api/floors/:floorId/graph` | Nodes + edges for that floor | `{ nodes: Node[], edges: Edge[] }` |

All requests validated with `zod` schemas. 404 if `floorId` doesn't exist; 500 with a generic message (no stack traces) on unexpected errors, logged server-side via a simple logger (e.g., `pino`).

**Full-scope endpoints** (Phase 9+, not built yet): `/api/search`, `/api/route`, `/api/admin/nodes` (CRUD, auth-protected), `/api/admin/edges`.

---

## 9. Database Schema (PostgreSQL via Prisma)

```prisma
model Building {
  id        String   @id @default(uuid())
  name      String
  isDemoData Boolean @default(false)
  floors    Floor[]
}

model Floor {
  id          String   @id @default(uuid())
  buildingId  String
  building    Building @relation(fields: [buildingId], references: [id])
  level       Int                     // 0 = ground
  originNote  String?                 // human-readable description of local (0,0) origin
  widthMeters  Float
  heightMeters Float
  isDemoData  Boolean  @default(false)
  nodes       Node[]
  edges       Edge[]
  rooms       Room[]
}

model Room {
  id       String  @id @default(uuid())
  floorId  String
  floor    Floor   @relation(fields: [floorId], references: [id])
  name     String
  // rectangle geometry in floor-local meters
  x        Float
  y        Float
  width    Float
  height   Float
  isDemoData Boolean @default(false)
}

model Node {
  id       String  @id @default(uuid())
  floorId  String
  floor    Floor   @relation(fields: [floorId], references: [id])
  label    String
  type     String   // "room" | "junction" | "entrance" | "stairs" | "elevator"
  x        Float
  y        Float
  isDemoData Boolean @default(false)
  edgesFrom Edge[] @relation("EdgeFrom")
  edgesTo   Edge[] @relation("EdgeTo")
}

model Edge {
  id         String @id @default(uuid())
  floorId    String
  floor      Floor  @relation(fields: [floorId], references: [id])
  fromNodeId String
  toNodeId   String
  fromNode   Node   @relation("EdgeFrom", fields: [fromNodeId], references: [id])
  toNode     Node   @relation("EdgeTo", fields: [toNodeId], references: [id])
  weightMeters Float   // straight-line / walked distance, used by Dijkstra in full scope
  wheelchairAccessible Boolean @default(true)
  isDemoData Boolean @default(false)
}
```

**Seed data:** A `prisma/seed.ts` script creating exactly the synthetic floor from Section 6, every row with `isDemoData: true`. The seed script's output must be clearly labeled in logs as demonstration data, not real campus data, per the project owner's requirement — print a banner on seed completion: `"⚠️  Seeded DEMO data only — not the real campus. Replace before production use."`

---

## 10. Project Structure

```
/backend
  /src
    /routes        (floors.ts, health.ts)
    /services       (empty for demo; graph.ts added in full scope)
    /validation      (zod schemas)
    /prisma          (schema.prisma, seed.ts, migrations/)
    app.ts
    server.ts
  package.json
  .env.example

/mobile
  /src
    /screens        (CalibrationScreen.tsx, TrackingScreen.tsx)
    /pdr             (stepDetector.ts, headingEstimator.ts, positionTracker.ts — pure, testable TS, no RN imports)
    /components      (FloorPlanView.tsx, PositionDot.tsx, DebugPanel.tsx)
    /api             (client.ts — fetch wrapper with configurable base URL, see Section 12)
    /state           (TrackingContext.tsx)
  App.tsx
  app.json
  package.json
  .env.example

PROJECT_SPEC.md
README.md
```

Keep the PDR math (`stepDetector.ts`, `headingEstimator.ts`, `positionTracker.ts`) as **pure functions with no React Native or sensor-library imports** — they take arrays of sensor readings in, return numbers out. This is what makes them unit-testable with mocked data (Section 13) instead of requiring a physical device for every test run.

---

## 11. Sensor Accuracy & Validation (Demo-Appropriate)

This is explicitly a proof-of-concept stage — do not fabricate accuracy numbers. Instead:

**Calibration procedure (do this first, on the real test phone):**
1. Mark a straight 10-meter line on the floor with tape or a measured reference.
2. Walk it 5 times at a normal pace, holding the phone as it would normally be held (not flat/lab conditions).
3. Record the app's reported distance each time vs. the true 10m.
4. Adjust the Weinberg constant `K` (Section 5.4) until the average reported distance is within ~10–15% of 10m. This tolerance is a reasonable demo-stage target, not a final product spec — tighten it later if pursuing the full build seriously.

**Metrics to log (not guess) during this calibration walk:**
- Step count accuracy: app's count vs. true count (you know how many steps you took).
- Distance error: `|reported − 10m| / 10m`.
- Heading drift: stand facing a known compass direction (phone compass app as reference), rotate 90°, check reported heading change.
- Qualitative check: does the dot visibly move in the correct direction when you walk down the real corridor, even if the exact distance is off?

**Do not** claim specific percentile error figures (e.g., "95th percentile error of X cm") until these have actually been measured on-device — placeholder numbers in documentation are explicitly disallowed by the project owner. Record real measured numbers in `README.md` after the first physical test, or state plainly "not yet measured."

---

## 12. Security, Reliability, Performance (Demo Scope)

- No secrets needed for the demo backend (no auth yet) — still use `.env` for `DATABASE_URL` and `PORT`, never hardcoded.
- Mobile app's API base URL must be an environment-configurable value (`EXPO_PUBLIC_API_URL`), **never hardcoded to `localhost`** — on a physical phone, `localhost` refers to the phone itself, not the dev machine. See Section 14 for finding the right LAN IP.
- Sensor polling should pause when the app is backgrounded (use `AppState` listener) to avoid unnecessary battery drain during the demo — background tracking is explicitly out of scope and would require a dev build + native background task setup (full scope, if ever).
- Basic try/catch + user-visible error states on all network calls (floor/graph fetch failing should not crash the app).

---

## 13. Testing Strategy (Demo Scope)

| Area | Approach |
|---|---|
| Step detector | Jest unit tests feeding **mocked, deterministic accelerometer arrays** (e.g., a synthetic sine-wave-like walking pattern) — assert correct step count against known-good fixture data |
| Heading estimator | Jest unit tests with mocked gyro + magnetometer sequences — assert the complementary filter output converges toward the expected heading |
| Position tracker | Jest unit tests: given a fixed sequence of (step, heading) pairs, assert the resulting (x,y) matches hand-calculated expected values |
| Coordinate/geometry helpers | Pure unit tests |
| Backend routes | Supertest integration tests against a test Postgres instance (or Prisma's test mode) — assert correct floor/graph JSON shape, 404 on bad ID |
| Mobile screens | React Native Testing Library — render Calibration and Tracking screens, assert correct states for permission-denied / loading / error |
| Physical-device validation | **Not automated** — this is the manual calibration walk in Section 11, run by a human, results recorded in README, clearly distinguished from the automated test suite above |

Mocked sensor data must be clearly labeled `__mock__` or kept under a `/fixtures` directory so it's never confused with real sensor output during development.

---

## 14. Testing on a Physical Android Phone (Step by Step)

1. **Prerequisites:** Node.js 18+, npm/yarn, PostgreSQL running locally (or via Docker), Expo CLI (`npx expo` — no global install needed), Expo Go app installed on the Android phone from the Play Store.
2. **Backend setup:**
   ```
   cd backend
   cp .env.example .env     # set DATABASE_URL
   npm install
   npx prisma migrate dev
   npx prisma db seed
   npm run dev               # starts Express on e.g. port 4000
   ```
3. **Find your dev machine's LAN IP** (not `localhost` — the phone needs to reach your computer over Wi-Fi):
   - Windows: `ipconfig` → look for IPv4 Address under your active adapter.
   - macOS/Linux: `ifconfig` or `ip addr` → look for your Wi-Fi interface's `inet` address.
   - Example: `192.168.1.23`.
4. **Confirm phone and dev machine are on the same Wi-Fi network** (required for Expo Go to connect, and for the app to reach the backend).
5. **Mobile setup:**
   ```
   cd mobile
   cp .env.example .env
   # set EXPO_PUBLIC_API_URL=http://192.168.1.23:4000   (your actual LAN IP from step 3)
   npm install
   npx expo start
   ```
6. **Open on phone:** scan the QR code shown in the terminal/browser using the Expo Go app.
7. **Grant permissions** when prompted (motion sensors on Android are generally available without explicit runtime permission, but confirm the app doesn't silently fail if `expo-sensors` reports `isAvailableAsync() === false`).
8. **Run the calibration walk** from Section 11 and record results.
9. **Inspect logs:** backend logs appear in the terminal running `npm run dev`; mobile logs appear in the Expo CLI terminal/browser dev tools (shake the phone or press `m` in the Expo CLI for the dev menu → "Debug Remote JS" or use `npx expo start` logs directly — prefer the latter, simpler for this project).
10. **Troubleshooting:**
    - App can't reach backend → re-check LAN IP, re-check both devices on same Wi-Fi, check firewall isn't blocking the backend port.
    - Sensors report no data → confirm `expo-sensors` `isAvailableAsync()` for each sensor, test on a different phone if a budget device lacks a magnetometer.
    - Heading wildly inaccurate → redo the figure-8 calibration, move away from metal desks/laptops during testing.

---

## 15. Implementation Plan

### 🟢 DEMO SCOPE — build and validate these first, in order

| Phase | Deliverable | Completion criteria |
|---|---|---|
| 1 | Repo scaffold: `/backend` + `/mobile`, TypeScript configs, lint/format setup | Both apps boot with placeholder screens/routes |
| 2 | Postgres schema + migration + seed script (Section 9) | `npx prisma db seed` populates the synthetic floor; banner confirms demo data |
| 3 | Backend `/api/health`, `/api/floors/:id`, `/api/floors/:id/graph` | Supertest integration tests pass; manual `curl` returns correct JSON |
| 4 | Floor plan rendering in mobile (`react-native-svg`, static, no sensors yet) | Demo floor renders correctly on phone via Expo Go |
| 5 | PDR engine as pure TS modules (`stepDetector`, `headingEstimator`, `positionTracker`) + unit tests with mocked data | All Jest tests in Section 13 pass with fixture data |
| 6 | Wire PDR engine to live `expo-sensors` streams; Calibration screen; Live Tracking screen with position dot + debug panel | **Demo complete:** dot visibly moves on real device when walking |
| 7 | Physical-device calibration walk (Section 11), results recorded in README | Real (not placeholder) accuracy numbers documented |

**Do not proceed past Phase 7 until the position dot has been confirmed, on video or in person, to move in roughly the right direction/distance on a real walk.** This is the single most important checkpoint in the whole project.

### 🔵 FULL SCOPE — only after the demo is validated

| Phase | Deliverable |
|---|---|
| 8 | Multi-floor + multi-building graph data, real (surveyed) campus coordinates replacing synthetic demo data |
| 9 | Auth (admin vs. user roles), admin CRUD endpoints for nodes/edges |
| 10 | Destination search, Dijkstra/A* route service, route visualization + turn-by-turn instructions |
| 11 | Floor transition UX (stairs/elevator edges), manual floor switcher |
| 12 | Offline caching of floor/graph data, recalibration UX polish, battery/background handling |
| 13 | Expanded accuracy evaluation across multiple devices/routes, confidence-UI refinement |
| 14 | Final documentation, architecture diagrams update, demonstration video/report |

---

## 16. Instructions to the Coding Agent (Google Antigravity)

You are implementing this specification. Follow these rules exactly:

1. **Inspect the existing repository** before writing anything — if `/backend` or `/mobile` already partially exist, extend them rather than overwriting blindly.
2. **This document is the source of truth.** Where it's ambiguous, make a reasonable engineering decision, document it inline in code comments or the README, and keep moving — do not stall waiting for clarification on minor details.
3. **Build DEMO SCOPE phases 1–7 completely before starting any FULL SCOPE phase.** Do not build destination search, routing, or admin screens until the live position-tracking demo works on a physical device.
4. **No placeholder positioning logic.** The step detector, heading estimator, and position tracker must process real sensor data (or real mocked fixture data in tests) — never a hardcoded/fake moving dot presented as if it were sensor-driven. If a stage isn't implemented yet, say so in the UI/logs, don't fake it.
5. **Implement and run the automated tests in Section 13.** Do not report a phase complete if its tests are failing or missing.
6. **Run TypeScript type checks (`tsc --noEmit`) and the build** before declaring any phase done. Fix errors — do not suppress them with `// @ts-ignore` to make a check pass.
7. **Never claim physical-device testing happened, or report specific accuracy numbers, unless they were actually produced by running the app on a real device per Section 11/14.** If physical-device testing hasn't happened yet, say so explicitly in status reports.
8. **No destructive database operations** (`prisma migrate reset`, dropping tables) without explicit confirmation from the user first.
9. **Maintain an acceptance checklist** (a simple markdown checklist in `README.md` mirroring Section 15's phase table) and keep it honestly up to date — checked only when genuinely done and tested, not when code merely exists.
10. **Document all manual/native setup steps** required (Section 14) in the README so the project owner can run this without re-reading this entire spec.

---

## 17. Deliverables Checklist

- [ ] `/backend` — Express + TypeScript API (health, floors, graph endpoints)
- [ ] `/mobile` — Expo React Native app (Calibration + Live Tracking screens)
- [ ] Prisma schema, migrations, seed script with clearly labeled demo data
- [ ] PDR engine: step detector, heading estimator, position tracker (pure, tested TS modules)
- [ ] Automated test suite (Jest — backend, PDR modules, mobile component states)
- [ ] `.env.example` for both apps, with LAN-IP-configurable mobile API base URL
- [ ] README: setup instructions, physical-device testing walkthrough (Section 14), real calibration results once measured
- [ ] Architecture diagram (this document's Mermaid diagram, kept in sync if structure changes)
- [ ] Honest status report: what's demo-validated on a real phone vs. what's still simulated/untested

**Explicitly not required yet:** real campus floor data, routing algorithm, auth, admin panel, multi-floor support. These belong to Full Scope (Section 15) and should not be started until the demo checkpoint in Phase 7 is confirmed working.
