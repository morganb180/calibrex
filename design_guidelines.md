# Calibrex iOS App - Design Guidelines

## Architecture Decisions

### Authentication
**No Authentication Required**
- Single-user fitness tracking app with local BLE connection
- Data is ephemeral (per-workout session)
- **Settings Screen Required**:
  - User avatar selection (generate 3 fitness-themed preset avatars: silhouettes doing different exercises)
  - Display name field for workout summaries
  - App preferences: haptic feedback toggle, theme selection
  - Units preference (metric/imperial if needed for future features)

### Navigation Structure
**Stack-Only Navigation**
- Primary flow: Connection → Workout → Summary
- Settings accessible via header button on main screen
- Modal presentation for:
  - Exercise selection sheet
  - Workout summary screen
  - Settings screen

**Screen Hierarchy**:
1. Main Screen (root)
2. Settings Screen (modal)
3. Workout Summary (modal, appears after set ends)

---

## Screen Specifications

### 1. Main Workout Screen
**Purpose**: Connect to sensor, track reps in real-time, control workout session

**Layout**:
- **Header**: 
  - Transparent background
  - Title: "Calibrex"
  - Right button: Settings gear icon
  - No left button
  - No search bar
- **Main Content** (non-scrollable, vertically centered):
  - Top section: Connection status + battery indicator
  - Center section: Large rep counter with set status
  - Bottom section: Exercise picker + workout controls
- **Safe Area Insets**: 
  - Top: `insets.top + Spacing.xl`
  - Bottom: `insets.bottom + Spacing.xl`

**Components**:
- **Connection Status Card** (top):
  - Bluetooth icon with animated pulse when scanning
  - Status text: "Disconnected" / "Connecting..." / "Connected to Calibrex"
  - Battery level indicator (iOS-style battery icon with percentage)
  - Subtle background card with border
- **Rep Counter Display** (center, largest element):
  - Massive number (120-150pt font)
  - "REPS" label below in small caps
  - "SET IN PROGRESS" pill indicator (green glow animation) when active
  - Spring animation on count increment
- **Exercise Selector** (below counter):
  - Segmented picker or menu button showing current exercise
  - Info icon next to picker (shows description sheet)
  - Description: "Auto mode works for any exercise. Select specific for best accuracy."
- **Control Button** (bottom):
  - Full-width rounded button
  - States: "Connect to Sensor" → "Start Workout" → "Stop Workout"
  - Destructive style for Stop

### 2. Workout Summary Screen
**Purpose**: Review completed set statistics

**Layout**:
- **Header**: 
  - Default navigation header
  - Title: "Set Complete"
  - Right button: "Done" (dismisses modal)
  - White/dark background (not transparent)
- **Main Content** (scrollable):
  - Celebration message with generated avatar
  - Stats cards grid
  - Action buttons
- **Safe Area Insets**: 
  - Top: `Spacing.xl`
  - Bottom: `insets.bottom + Spacing.xl`

**Components**:
- **Summary Header**:
  - User avatar (larger, 80pt)
  - "Great work, [Name]!" message
  - Exercise name performed
- **Stats Grid** (2 columns):
  - Total Reps (large number)
  - Duration (MM:SS)
  - Average Tempo (future placeholder)
  - Set Number (e.g., "Set #3")
- **Action Buttons**:
  - "Start New Set" (primary)
  - "Done" (secondary)

### 3. Settings Screen
**Purpose**: Configure app preferences and user profile

**Layout**:
- **Header**: 
  - Default navigation header
  - Title: "Settings"
  - Left button: "Cancel"
  - Right button: "Save" (if changes made)
- **Main Content** (scrollable form):
  - Profile section
  - Preferences section
  - About section
- **Safe Area Insets**: 
  - Top: `Spacing.xl`
  - Bottom: `insets.bottom + Spacing.xl`

**Components**:
- **Profile Section**:
  - Avatar picker (horizontal scroll of 3 preset avatars)
  - Text field for display name
- **Preferences**:
  - Haptic Feedback toggle
  - Theme selector (Auto/Light/Dark)
- **About**:
  - App version
  - Link to placeholder privacy policy

---

## Design System

### Color Palette
**Primary Theme**: Athletic/Technical
- **Primary**: Electric Blue (#0A84FF) - for active states, progress
- **Success**: Neon Green (#30D158) - for set in progress, completed reps
- **Destructive**: Red (#FF453A) - for stop actions
- **Background**: 
  - Light: #F2F2F7
  - Dark: #000000
- **Surface**: 
  - Light: #FFFFFF
  - Dark: #1C1C1E
- **Text**:
  - Primary: Default iOS (black/white)
  - Secondary: #8E8E93

### Typography
- **Huge Counter**: SF Pro Display, 120-150pt, Weight: Heavy
- **Headers**: SF Pro Display, 28pt, Weight: Bold
- **Body**: SF Pro Text, 17pt, Weight: Regular
- **Labels**: SF Pro Text, 13pt, Weight: Medium, All Caps

### Spacing Scale
```
xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, xxxl: 48
```

### Component Styling
**Cards**:
- Border radius: 16pt
- Border: 1pt hairline (light gray in light mode, #2C2C2E in dark)
- No drop shadows (flat design)

**Buttons**:
- Border radius: 12pt
- Minimum height: 56pt
- Haptic feedback on press
- Scale down to 0.96 when pressed

**Floating Action Buttons** (if added later):
- Drop shadow: `offset: {width: 0, height: 2}, opacity: 0.10, radius: 2`

---

## Interaction Design

### Animations
- **Rep Count Increment**: Spring animation (damping: 0.7, response: 0.3)
- **Set In Progress Indicator**: Slow pulse animation (1.5s cycle)
- **Connection Status**: Bluetooth icon rotates when scanning, checkmark appears on connect
- **Button Press**: Scale transform + haptic (medium impact)

### Haptic Feedback
- **Rep Counted**: Heavy impact haptic (if enabled in settings)
- **Set Start**: Notification success haptic
- **Set End**: Notification warning haptic
- **Button Press**: Light impact haptic

### Real-time Updates
- Rep counter updates immediately on detection
- Connection status updates within 200ms
- Battery level refreshes every 30s when connected

---

## Required Assets

### Generated Assets
1. **User Avatars** (3 variations):
   - Minimalist silhouettes performing exercises
   - Style: Line art, monochrome, athletic poses
   - Poses: Bicep curl, squat, shoulder press
   - Circular crop, 512x512px

2. **App Icon**:
   - Calibrex "C" monogram or abstract fitness sensor graphic
   - Style: Bold, technical, minimal
   - Colors: Electric blue gradient on dark background

### System Icons (Feather/SF Symbols)
- Bluetooth: "bluetooth" icon
- Battery: Use iOS native battery level indicator
- Settings: "gear" or "settings" icon
- Info: "info" circle icon
- Checkmark: for connection success

---

## Accessibility

- Minimum touch target: 44x44pt
- VoiceOver labels for all interactive elements
- Dynamic Type support for text (except the massive rep counter)
- High contrast mode support
- Rep count announced via VoiceOver when updated
- Color-independent status indicators (use icons + text)