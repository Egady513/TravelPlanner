# V10 — Mobile UI Sprint Plan

## Design Principles (Final)
- **Map is everything.** Single-finger pan/zoom like Yelp. No friction.
- **Cards are glanceable.** City, lodging, 2 activities. Nothing more in peek state.
- **No Scout on mobile.** Removed entirely. Heavy planning stays on desktop.
- **Add Activity is the primary CTA** in expanded view.
- **Bottom sheet never blocks map touch.** Proper pointer-events isolation.
- **Desktop untouched.** All changes are mobile-only via `useIsMobile()` hook.

---

## Final Wireframe

### STATE 1 — Peek (default)
```
┌─────────────────────────────────┐
│  [All Trip]  [Remaining]  [◉]  │  ← floating top bar
│                                 │
│                                 │
│         G O O G L E  M A P     │
│       (single finger pan/zoom)  │
│                                 │
│     📍 markers tap for info     │
│                                 │
├─────────────────────────────────┤
│  ⛽ Gas in 18mi — Day 5  [×]   │  ← warning banner ABOVE card
├─────────────────────────────────┤
│  ╔═════════════════════════════╗│
│  ║    ━━━  ↓  (drag handle)   ║│  ← down chevron = swipe to full map
│  ║  DAY 5  ·  Wed Jun 4       ║│
│  ║  Rapid City, SD            ║│  ← city name large
│  ║  🏨 Staying At: Virginian  ║│
│  ║  🌄 Mt. Rushmore  🥾 Hike  ║│  ← max 2 chips
│  ║  ◀                    ▶    ║│  ← primary day nav (swipe secondary)
│  ╚═════════════════════════════╝│
└─────────────────────────────────┘
Card: 140px  |  Map: ~65%+ of screen
```

### STATE 2 — Expanded
```
┌─────────────────────────────────┐
│     MAP (live, ~35%)            │
├─────────────────────────────────┤
│  ╔═════════════════════════════╗│
│  ║  ━━━  (drag down = peek)   ║│
│  ║  DAY 5  ·  Wed, Jun 4      ║│
│  ║  Rapid City, SD            ║│
│  ║  ─────────────────────     ║│
│  ║  🏨 Staying At: Virginian  ║│
│  ║  🚗 Drive: Buffalo → RC    ║│
│  ║     ↳ Mt. Rushmore         ║│
│  ║  🌄 Mt. Rushmore           ║│
│  ║  🥾 Sylvan Lake Hike       ║│
│  ║                            ║│
│  ║  [+  Add Activity        ] ║│  ← full-width primary CTA
│  ║                            ║│
│  ║  [◀ Day 4]    [Day 6 ▶]  ║│
│  ╚═════════════════════════════╝│
└─────────────────────────────────┘
```

### STATE 3 — Full Map
```
┌─────────────────────────────────┐
│  [All Trip]  [Remaining]  [◉]  │
│                                 │
│     FULL MAP                    │
│     (all markers, routes)       │
│                                 │
│                       ┌──────┐  │
│                       │ ↑    │  │  ← FAB
│                       │ Days │  │
│                       └──────┘  │
└─────────────────────────────────┘
Entry: drag card down from peek | Exit: tap FAB or swipe up
```

### STATE 4 — Marker Info Bubble
```
        ┌───────────────────┐
        │ 🌄 Mt. Rushmore   │
        │ Scenic Stop·Day 5 │
        │  [Navigate →]     │
        └────────┬──────────┘
                 📍
```
- Tap outside or tap ✕ to dismiss
- Works in all states (bubble floats above sheet)
- Navigate → deep-links: `https://maps.google.com/?daddr={lat},{lng}`

### STATE 5 — Add Activity (action sheet)
```
┌─────────────────────────────────┐
│                                 │
│                                 │
│  ╔═════════════════════════════╗│
│  ║  ━━━  Add Activity  ━━━━━  ║│
│  ║                            ║│
│  ║  [existing AddActivityForm]║│
│  ║  (scrollable)              ║│
│  ║                            ║│
│  ╚═════════════════════════════╝│
└─────────────────────────────────┘
```
Slides up from bottom. Drag handle to dismiss. Full existing form, no changes.

---

## Sprint Tasks

### V10-1: Mobile detection + layout shell
**Files:** `hooks/useIsMobile.ts`, `app/page.tsx`, `components/MobileLayout.tsx`
- `useIsMobile()` → `window.innerWidth < 768` with resize listener + SSR guard
- `app/page.tsx` conditionally renders `<MobileLayout>` vs existing desktop layout
- `MobileLayout` renders: full-viewport Google Maps + MobileBottomSheet overlay
- No changes to existing desktop components

### V10-2: Map fluidity (THE critical fix)
**Files:** `components/Map.tsx`, `components/MobileMap.tsx`
- On mobile: `gestureHandling: 'greedy'` (single finger pan/zoom — the Yelp fix)
- On desktop: keep `gestureHandling: 'cooperative'` (unchanged)
- Map fills 100% of viewport height on mobile (`h-screen` not `h-full`)
- Bottom sheet uses `pointer-events: none` on transparent areas so touches pass through to map
- Only the card content area itself captures touch events

### V10-3: Bottom sheet + useBottomSheet hook
**Files:** `hooks/useBottomSheet.ts`, `components/MobileBottomSheet.tsx`
- `useBottomSheet`: state machine (peek | expanded | hidden), drag delta tracking, snap logic
- Touch events: `onTouchStart`, `onTouchMove`, `onTouchEnd` on drag handle
- Snap thresholds: drag >60px up from peek → expanded; drag >60px down from peek → hidden; drag >60px down from expanded → peek
- CSS `transform: translateY()` with `transition` for smooth animation
- Drag handle shows ↓ chevron in peek state (hint to collapse), ↑ in expanded (hint to full map)

### V10-4: Peek card (swipeable day deck)
**Files:** `components/MobileDayCard.tsx`
- 140px height, shows: Day N · date, city name (text-xl bold), lodging pill, max 2 activity chips, ◀▶ arrows
- ◀▶ arrows = primary day navigation
- CSS `scroll-snap-type: x mandatory` on container for horizontal swipe (secondary)
- On day change: `map.fitBounds(dayBounds)` — map animates to that day's route
- Current day (from GPS in V10-8) gets colored left-border accent
- Past days in Remaining mode: `opacity-40`, not interactive (ghost cards at left edge of deck)

### V10-5: Expanded day detail
**Files:** `components/MobileDayDetail.tsx`
- Renders inside bottom sheet when expanded
- All activities listed (same style as DayDetailPanel but mobile-optimized, larger touch targets)
- Lodging pill at top
- Full-width `[+ Add Activity]` button — orange, 48px tall (thumb-friendly)
- Day navigation: `[◀ Day 4]` and `[Day 6 ▶]` at bottom
- Scrollable if activities overflow

### V10-6: Marker tap info bubble
**Files:** `components/MarkerInfoBubble.tsx`
- Rendered as Google Maps `InfoWindow` or custom overlay
- Shows: activity emoji + name, type label, "Day N"
- `[Navigate →]` button → opens `https://maps.google.com/?daddr={lat},{lng}` in new tab
- Tap outside map area OR tap ✕ → dismiss
- Integrates with existing marker click handlers in Map.tsx (mobile path only)

### V10-7: Top floating bar + trip modes
**Files:** `components/MobileTopBar.tsx`
- Three pill buttons: `[All Trip]` `[Remaining]` `[◉]`
- `All Trip`: default — all days on map + in card deck
- `Remaining`: hides days where GPS position is >30mi past day center AND calendar date has passed. Past days become ghost cards (dimmed, still visible but at left edge). Map removes past day routes/markers.
- `◉ You Are Here`: calls `map.panTo(currentGpsPosition)` + zooms to street level
- Floating above map, below status bar. Pill style with backdrop blur.

### V10-8: GPS dot + auto-advance
**Files:** `hooks/useGeoLocation.ts`
- `navigator.geolocation.watchPosition()` with 10s interval
- Returns `{ position, error, isSupported }`
- Renders blue pulsing dot on map at current position (Google Maps custom marker)
- Auto-advance: when GPS enters a new day's geographic bounds, scroll card deck to that day
- Graceful degradation: if GPS denied, top bar hides ◉ button, Remaining mode unavailable

### V10-9: Gas proximity warning banners
**Files:** `hooks/useProximityAlerts.ts`, `components/WarningBanner.tsx`
- `useProximityAlerts(gpsPosition, gasStops)` → fires when within 20 miles of a gas stop
- Dedupes alerts — each stop fires once per session (dismissed = persisted in sessionStorage)
- `WarningBanner`: amber (normal gas) or red (limited area), positioned above card deck
- Multiple warnings: stack up to 2, then collapse to `⛽ 2 warnings ahead →` badge that expands on tap
- Each banner has `[×]` to dismiss for session
- Banners don't appear if gas layer is not relevant (vehicleRangeMiles not set)

### V10-10: Add Activity action sheet (mobile)
**Files:** `components/MobileAddActivity.tsx`
- Bottom action sheet wrapper around existing `AddActivityForm`
- Slides up from bottom when `[+ Add Activity]` tapped
- Drag handle + backdrop tap to dismiss
- Handles keyboard avoidance (viewport shrinks when keyboard opens — sheet scrolls up)
- No new form logic — reuses `AddActivityForm` entirely

---

## Verification
```bash
npx tsc --noEmit
npm run build
```
Then test on actual mobile device (or Chrome DevTools device emulation):
- [ ] Single finger pans map
- [ ] Pinch zooms map
- [ ] Peek card visible, city readable
- [ ] ◀▶ arrows change day + map animates
- [ ] Swipe up → expanded
- [ ] Swipe down → full map
- [ ] Tap marker → info bubble + Navigate works
- [ ] Add Activity sheet opens and submits
- [ ] GPS dot visible (if permission granted)
- [ ] Warning banner appears and dismisses

---

## What's NOT in V10
- Scout chat (removed from mobile entirely)
- Supply alerts / "last store" warnings (V11)
- MapLibre migration (V11)
- Offline tile caching (V11)
- PWA / home screen install (V11)
