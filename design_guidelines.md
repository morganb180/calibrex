# Calibrex iOS App - Design Guidelines

## Design Philosophy

**Whoop/8 Sleep-Inspired Data-First Design**
- Dark mode only with rich grays (not pure black) for reduced eye strain
- Data is the hero — large, bold metrics front and center
- Color-coded performance zones for visual hierarchy
- Minimal chrome, maximum information density
- Premium athletic aesthetic with smooth animations

---

## Color System

### Background Colors (Dark Mode Only)
```
backgroundRoot:      #0A0A0B  - App background
backgroundDefault:   #141517  - Primary surface
backgroundSecondary: #1E2023  - Cards, elevated surfaces
backgroundTertiary:  #282A2E  - Input fields, nested elements
backgroundElevated:  #32353A  - Highest elevation
```

### Text Colors
```
text:          #FFFFFF  - Primary text
textSecondary: #9CA3AF  - Secondary labels
textTertiary:  #6B7280  - Hints, disabled text
```

### Accent Colors
```
primary:     #22D3EE  - Cyan accent (active states, progress)
primaryMuted: rgba(34, 211, 238, 0.15)  - Primary backgrounds

success:      #22C55E  - Green (active sets, completion)
successMuted: rgba(34, 197, 94, 0.15)

warning:      #F59E0B  - Amber (caution states)
warningMuted: rgba(245, 158, 11, 0.15)

destructive:      #EF4444  - Red (end workout, reset)
destructiveMuted: rgba(239, 68, 68, 0.15)

accent:      #A855F7  - Purple (variety accent)
accentMuted: rgba(168, 85, 247, 0.15)
```

### Borders
```
border:       #2A2D32  - Standard borders
borderSubtle: #1F2227  - Subtle dividers
```

---

## Typography

### Type Scale
```typescript
metric: {
  fontSize: 72,
  fontWeight: "700",
  letterSpacing: -2,
}  // Large live data displays

huge: {
  fontSize: 120,
  fontWeight: "800",
  letterSpacing: -3,
}  // Hero numbers

h1: { fontSize: 32, fontWeight: "700" }
h2: { fontSize: 24, fontWeight: "600" }
h3: { fontSize: 20, fontWeight: "600" }
h4: { fontSize: 17, fontWeight: "600" }
body: { fontSize: 15, fontWeight: "400" }
small: { fontSize: 13, fontWeight: "500" }
caption: { fontSize: 11, fontWeight: "500" }
label: { fontSize: 11, fontWeight: "600", textTransform: "uppercase" }
```

---

## Spacing & Layout

### Spacing Scale
```
xs: 4    sm: 8    md: 12   lg: 16
xl: 24   xxl: 32  xxxl: 48
```

### Border Radius
```
xs: 8    sm: 12   md: 16   lg: 20   xl: 24   full: 9999
```

### Component Heights
```
inputHeight: 52
buttonHeight: 56
```

---

## Component Patterns

### Metric Cards
- Background: `backgroundSecondary`
- Label: `label` type, `textTertiary` color
- Value: `h2` or `metric` type
- Optional color accent for important values

### Buttons
- Primary: `primary` background, black text
- Secondary: `backgroundSecondary` background, white text
- Destructive: `destructive` background, white text
- Ghost: transparent with border
- Scale animation on press (0.97)

### Cards/Surfaces
- Use `backgroundSecondary` for cards
- Border: 1px `borderSubtle`
- Border radius: `md` (16)
- No shadows (flat design)

### Modals
- Overlay: `rgba(0, 0, 0, 0.8)`
- Content: `backgroundDefault`
- Handle bar at top
- Border radius `xl` on top corners

---

## Animations

### Rep Counter
- Spring scale on increment (1.05 → 1)
- Damping: 8, Stiffness: 400

### Buttons
- Scale to 0.97 on press
- Spring animation on release

### Set Active Indicator
- Pulsing green dot
- Success-muted background badge

---

## Haptic Feedback

- Rep counted: Heavy impact
- Set start: Notification success
- Set end: Notification warning
- Button press: Light impact
- Selection: Selection feedback

---

## Screen Structure

### Workout Screen (Main)
1. Header: App name + settings button
2. Connection status bar (when connected)
3. Live metric display (large rep counter)
4. Stats grid (2x2 cards)
5. Exercise picker
6. Control buttons

### Workout Summary
1. Success checkmark header
2. Completion message
3. Stats grid (2x2)
4. Exercise breakdown cards
5. Done button

### Settings
1. Profile section (avatar, name)
2. Preferences section (haptic toggle)
3. Data section (reset)
4. About section (version)

---

## Accessibility

- Minimum touch target: 44pt
- Dynamic Type support (except metric displays)
- High contrast via muted color backgrounds
- VoiceOver labels for all interactive elements
