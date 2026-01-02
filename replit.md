# Calibrex - iOS Fitness Sensor App

## Overview

Calibrex is a React Native (Expo) mobile application designed to connect to a Bluetooth Low Energy (BLE) fitness sensor and track workout reps in real-time. The app receives IMU data from the sensor at ~24 Hz, processes it to count exercise repetitions using gyroscope direction-change detection, and displays workout statistics.

**Core Purpose**: Connect to BLE workout sensor → Track reps in real-time → Display workout summary

**Key Features**:
- BLE sensor connection with battery monitoring
- Real-time rep counting with exercise-specific or auto-detection modes
- Workout session tracking with set management
- Workout history stored in database with viewing past workouts
- User settings for personalization (avatar, display name, haptic feedback)

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture

**Framework**: React Native with Expo SDK 54
- Uses the new React Native architecture (`newArchEnabled: true`)
- React 19.1.0 with React Compiler enabled for optimizations

**Navigation**: React Navigation with native stack
- Stack-only navigation (no tabs)
- Primary flow: Workout → Settings (modal) → Workout Summary (modal) → History (modal)
- Uses `@react-navigation/native-stack` for native performance

**State Management**:
- Local component state with React hooks
- TanStack React Query for server state (configured but minimally used currently)
- AsyncStorage for persistent user preferences

**Styling Approach**:
- StyleSheet API with theme system (light/dark mode support)
- Centralized design tokens in `client/constants/theme.ts`
- Reanimated for smooth animations

**Key UI Components**:
- `ThemedView`/`ThemedText` for consistent theming
- `RepCounter` with animated display
- `ConnectionStatus` for BLE state visualization
- `ExercisePicker` for exercise selection modal

### Backend Architecture

**Server**: Express.js running on Node.js
- Minimal backend - primarily serves the mobile app
- TypeScript with tsx for development
- CORS configured for Replit domains
- HTTP server created via `node:http`

**API Pattern**: RESTful with `/api` prefix (routes defined in `server/routes.ts`)

### Data Storage

**Client-side**:
- AsyncStorage for user preferences (display name, avatar, haptic settings, exercise selection)
- Ephemeral workout data (per-session, not persisted)

**Server-side**:
- PostgreSQL database configured via Drizzle ORM
- Schema defined in `shared/schema.ts`
- Tables: users, workouts (stores workout history with date, reps, duration, exercises)
- API endpoints: POST/GET /api/workouts for saving and retrieving workout history

### Rep Counting Algorithm

**Gyroscope-based detection**:
- EWMA smoothing (alpha = 0.2) for noise reduction
- Direction-change detection with 600ms debounce
- Motion threshold of 100 units
- 5-second inactivity timeout ends set

**Exercise Modes**:
- AUTO: Monitors all 3 gyro axes, may overcount ~20%
- Exercise-specific: Uses optimal axis (Curl→Z, Bench→X, Squat→Y, etc.)

### Path Aliases

Configured in `babel.config.js` and `tsconfig.json`:
- `@/` → `./client/`
- `@shared/` → `./shared/`
- `@assets/` → `./assets/`

## External Dependencies

### Core Mobile Framework
- **Expo SDK 54**: Managed workflow with native modules
- **React Native 0.81.5**: Cross-platform mobile runtime

### Navigation & UI
- **React Navigation 7.x**: Native stack navigation
- **React Native Reanimated 4.1**: Animation library
- **React Native Gesture Handler 2.28**: Touch handling
- **expo-haptics**: Haptic feedback for rep counting

### Data & Networking
- **TanStack React Query 5.90**: Server state management
- **AsyncStorage**: Local key-value persistence
- **Drizzle ORM 0.39**: PostgreSQL database toolkit
- **Zod**: Schema validation

### Server
- **Express 4.21**: HTTP server framework
- **pg 8.16**: PostgreSQL client
- **http-proxy-middleware**: Development proxy

### BLE Implementation
The app supports both real BLE hardware and simulated mode for development:

**Hardware Mode** (requires development build):
- `react-native-ble-plx` for native Bluetooth access
- Scans for devices advertising the Calibrex service UUID
- Connects, discovers characteristics, and subscribes to data notifications
- Reads battery level from standard BLE battery service

**Simulated Mode** (works in Expo Go and web):
- `client/lib/sensorSimulator.ts` generates realistic IMU packets
- Simulates sensor movement patterns for testing rep detection
- Always available as fallback when BLE unavailable

**Key BLE Files**:
- `client/lib/bleService.ts` - Low-level BLE operations (scan, connect, stream)
- `client/lib/bleScanner.ts` - Device discovery with callbacks
- `client/lib/bleManager.ts` - State machine managing connection lifecycle

**BLE Protocol**:
- Service UUID: `0000AAAA-EAD2-11E7-80C1-9A214CF093AE`
- Control Characteristic: `0000BBBB-EAD3-11E7-80C1-9A214CF093AE`
- Data Characteristic: `00006666-EAD3-11E7-80C1-9A214CF093AE`
- Battery Service: `180F` / Characteristic: `2A19`

**Development Build for Real BLE**:
Real Bluetooth requires a native development build (not compatible with Expo Go):
1. Install EAS CLI: `npm install -g eas-cli`
2. Login to Expo: `eas login`
3. Create development build: `eas build --profile development --platform ios` (or android)
4. Install the build on your physical device
5. Start the dev server: `npm run expo:dev`
6. Open the development build and scan for your Calibrex sensor

**Permissions** (configured in app.json):
- iOS: NSBluetoothAlwaysUsageDescription, NSBluetoothPeripheralUsageDescription
- Android: BLUETOOTH_SCAN, BLUETOOTH_CONNECT, ACCESS_FINE_LOCATION