# V10 Mobile UI — Wireframe & Design Spec

## Design Philosophy
Treat this like a native iOS travel co-pilot app, not a responsive website.
Map is always the hero. Cards are context. Everything is reachable with one thumb.

---

## Screen States

### STATE 1 — Default (Map + Peek Card)
```
┌─────────────────────────────────┐
│ [≡ All Days ▾]    [◉ You]  [⊕] │  ← floating top bar (pill buttons)
│                                 │
│                                 │
│         G O O G L E             │
│              M A P              │
│                                 │
│     📍 [day markers visible]    │
│                                 │
│  ┌─ ⛽ Gas stop in 18mi [×] ──┐ │  ← warning banner (slides from top)
│  └────────────────────────────┘ │
│                                 │
│  ╔═════════════════════════════╗ │
│  ║  ━━━━  (drag handle)        ║ │
│  ║  DAY 5  ·  Wed Jun 4        ║ │
│  ║  Rapid City, SD             ║ │  ← city name large
│  ║  🏨 Staying At: Virginian   ║ │  ← lodging pill
│  ║  🌄 Mt. Rushmore  🥾 Hiking ║ │  ← 1-2 activity chips
│  ║  ◀           ▶              ║ │  ← prev/next day arrows
│  ╚═════════════════════════════╝ │
└─────────────────────────────────┘

Card height: ~160px  |  Drag handle visible  |  Map takes ~70% of screen
```

**Behavior:**
- Swipe card left/right (or tap ◀▶) → snap to adjacent day → map animates to that day's bounds
- Tap card body → expand to STATE 2
- Drag handle up → expand to STATE 2
- Drag handle down (or swipe card down) → collapse to STATE 3 (full map)
- GPS dot always visible on map

---

### STATE 2 — Expanded Day Detail (~65% of screen)
```
┌─────────────────────────────────┐
│                                 │
│       MAP (compressed ~35%)     │  ← map stays live but smaller
│                                 │
│  ╔═════════════════════════════╗ │
│  ║  ━━━━  (drag handle)        ║ │
│  ║                             ║ │
│  ║  DAY 5  ·  Wed, Jun 4       ║ │
│  ║  ██ Rapid City, SD          ║ │  ← city name + colored day accent
│  ║                             ║ │
│  ║  🏨 Staying At: Virginian   ║ │
│  ║  ─────────────────────────  ║ │
│  ║  🚗 Drive: Buffalo → RC     ║ │
│  ║     ↳ Mt. Rushmore          ║ │
│  ║  🌄 Mt. Rushmore            ║ │
│  ║  🥾 Sylvan Lake Hike        ║ │
│  ║                             ║ │
│  ║  [+ Add Activity]  [Scout🐕]║ │
│  ║                             ║ │
│  ║  [◀ Day 4]        [Day 6 ▶]║ │
│  ╚═════════════════════════════╝ │
└─────────────────────────────────┘

Card height: ~65% of screen  |  Map compressed to top 35%
```

**Behavior:**
- Drag handle down → back to STATE 1 (peek)
- Drag handle all the way down → STATE 3 (full map)
- Tap activity → edit sheet slides up (ACTION SHEET pattern)
- [+ Add Activity] → add form as bottom action sheet
- [Scout 🐕] → Scout chat panel

---

### STATE 3 — Full Map
```
┌─────────────────────────────────┐
│ [≡ All Days ▾]    [◉ You]  [⊕] │
│                                 │
│                                 │
│                                 │
│         G O O G L E             │
│              M A P              │
│       (full screen)             │
│                                 │
│                                 │
│                                 │
│                                 │
│                          ┌────┐ │
│                          │ ↑  │ │  ← FAB: tap to bring back card
│                          │Days│ │
│                          └────┘ │
└─────────────────────────────────┘
```

**Behavior:**
- Floating "Days" FAB in bottom-right → returns to STATE 1
- Tap any map marker → inline info card appears (STATE 4)
- All map interactions: single finger to pan/zoom (gestureHandling: greedy)

---

### STATE 4 — Marker Tap Info Card (floating)
```
┌─────────────────────────────────┐
│                                 │
│         G O O G L E  MAP        │
│                                 │
│            📍                   │
│      ┌─────────────┐            │
│      │ 🌄 Mt. Rush │            │  ← floating info bubble above marker
│      │ Scenic Stop │            │
│      │ Day 5       │            │
│      │ [Navigate→] │            │
│      └──────┬──────┘            │
│             │                   │
│  ╔══════════════════════════╗   │
│  ║  ━━━━  (drag handle)     ║   │
│  ║  DAY 5 · Rapid City      ║   │
│  ╚══════════════════════════╝   │
└─────────────────────────────────┘
```

**Behavior:**
- Tap marker → bubble appears with name, type, day, and [Navigate →] button
- [Navigate →] deep-links to Google Maps with coordinates
- Tap elsewhere → bubble dismisses
- Bottom card stays in peek state

---

### WARNING BANNERS (overlay, top of map)
```
  ┌──────────────────────────────────┐
  │ ⛽ Gas in 18 mi — Day 5 leg  [×] │  ← amber
  └──────────────────────────────────┘
  ┌──────────────────────────────────┐
  │ ⚠️ Limited gas ahead — Day 7   [×]│  ← red
  └──────────────────────────────────┘
```

**Behavior:**
- Appear when GPS within 20 miles of a gas stop point
- Stack vertically if multiple
- Each dismissable with ×
- Re-appear next session if stop not passed
- Also visible as ⛽ pins on map (existing gas layer)

---

### TOP FLOATING BAR
```
  ┌────────────────────────────────────┐
  │  [≡ All Trip]  [📍 Remaining]  [◉]│
  └────────────────────────────────────┘
```

**Modes:**
- **All Trip** — all days visible on map and in card scroll
- **Remaining** — GPS determines current day; past days hidden from map AND card scroll; current day card is first in the deck
- **◉ You** — centers map on current GPS position

---

## Card Deck Logic

### Peek Card Content (160px)
```
DAY {N}  ·  {weekday, Mon DD}
{City Name}                          ← text-xl font-bold
🏨 Staying At: {lodging name}        ← indigo pill
{emoji} {Activity 1}  {emoji} {Activity 2}   ← chips, truncated
◀                              ▶
```

### "Remaining Trip" filter
- Read GPS coordinates via `navigator.geolocation`
- Compare to each day's primary coordinates
- Mark days as "past" when GPS is >50 miles beyond that day's center and date has passed
- Past days: hidden from card scroll and dimmed/removed from map
- Current day: first card in deck, highlighted with day color accent

---

## Gas & Supply Warnings (Dual Mode)

### On Map
- ⛽ amber pin = normal gas stop (existing V9 behavior)
- 🔴 red pin = limited gas area (existing V9 behavior)
- NEW: 🏪 blue pin = last supply point before remote area (V11 — supply alert layer)

### Proximity Banners (new in V10)
- Triggered: GPS within 20 miles of gas stop
- Banner style: pill/toast at top of map, above card
- Color: amber for normal, red for limited
- Dismissable: × removes for current session
- Does NOT re-alert for the same stop once dismissed

### Future — Supply Alerts (V11 concept)
- "Last convenience store" flags on activities/waypoints
- Alert categories: fuel, water, food, cell service end
- Same banner pattern, different icon/color

---

## Gesture Map

| Gesture | Action |
|---------|--------|
| Single finger pan | Move map |
| Pinch | Zoom map |
| Swipe card left/right | Next/prev day |
| Tap card body | Expand to day detail |
| Drag card up | Expand to day detail |
| Drag card down | Collapse to full map |
| Tap map marker | Show info bubble |
| Tap ◉ | Center on GPS |
| Tap "Days" FAB | Show card deck |

---

## Component Plan

| Component | Notes |
|-----------|-------|
| `MobileLayout.tsx` | Detects mobile, renders instead of Sidebar+Map |
| `MobileBottomSheet.tsx` | Sheet container with drag, state machine |
| `MobileDayCard.tsx` | Peek card — swipeable, 160px |
| `MobileDayDetail.tsx` | Expanded day view |
| `MarkerInfoBubble.tsx` | Floating marker tap card |
| `WarningBanner.tsx` | Gas/supply proximity alert |
| `MobileTopBar.tsx` | All Trip / Remaining / You Are Here |
| `useGeoLocation.ts` | GPS hook — position + watch |
| `useProximityAlerts.ts` | Monitors GPS vs gas stops, fires banners |

**No changes to desktop components.** Mobile layout is conditionally rendered via a `useIsMobile()` hook (based on `window.innerWidth < 768px` or `md` breakpoint).

---

## Design Decisions

1. **Bottom sheet, not sidebar** — sidebar is desktop-only; mobile gets full-screen map + bottom sheet
2. **Horizontal swipe for days** — more native-feeling than vertical scroll; finger stays in thumb zone
3. **160px peek height** — enough for city + lodging + 2 activities without blocking >30% of map
4. **gestureHandling: 'greedy'** — single-finger map pan/zoom on mobile; fixes the 2-finger scroll issue
5. **GPS Remaining mode opt-in** — not default; user toggles it when they're on the road
6. **Gas banners stack, don't replace** — multiple gas warnings visible simultaneously
7. **Navigate → deep link** — no turn-by-turn built in; hand off to Google Maps/Apple Maps
8. **No modal stacking on mobile** — all overlays use bottom action sheets, not centered modals
