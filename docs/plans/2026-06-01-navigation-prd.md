# PRD — In-App Driving Navigation

**Author:** Claude (with Eddie)
**Date:** 2026-06-01
**Status:** Draft — needs Eddie review
**Target:** Pre-June-7 trip (Charlie's Western Adventure leaves in 6 days)
**Related backlog:** Travel Planner P1

---

## 1. Problem

The current Navigate button drops the user into Waze with a single destination — the marker they tapped. That works for "I want to go to this one place," but it doesn't match how the trip is actually driven.

A real driving day has 5–8 stops. Today, the user must:
1. Tap stop 1's marker → Navigate → drive → arrive
2. Reopen the app → tap stop 2's marker → Navigate → drive → arrive
3. Repeat 6 more times

This is tedious, dangerous (touching the phone while driving), and loses the planned route context. The user wants **one tap → full day route loaded with all stops in order.**

Secondary issue, possibly unrelated: the existing Waze link opens the *website* instead of the app on Eddie's new phone. Likely a phone-side issue (Waze not installed / universal links not registered), but worth a code-side defense too.

---

## 2. Goals

- One-tap launch of the full day's driving route into a native navigation app
- All stops in correct chronological order
- Works on mobile (primary) and desktop (secondary — opens new tab)
- Survives missing coordinates on individual stops (skip gracefully, don't crash)
- Existing per-stop Navigate behavior preserved as a secondary action

## Non-Goals

- Replacing the in-app map with a turn-by-turn experience (stay deep-linking to native apps)
- Live progress tracking inside our app while user navigates
- Cross-day route stitching (each driving day is its own route)
- "Smart" stop ordering or skip-suggestions (that's Scout territory, future)

---

## 3. Key constraint — Waze can't do multi-stop

Waze's URL scheme accepts a **single destination only**: `https://waze.com/ul?ll=LAT,LNG&navigate=yes`. There is no documented way to deep-link a multi-stop route into Waze. Users can manually "Add Stop" inside the Waze app, but that's the opposite of what we're solving.

**Google Maps supports multi-stop natively:**
```
https://www.google.com/maps/dir/?api=1
  &origin=LAT,LNG
  &destination=LAT,LNG
  &waypoints=LAT,LNG|LAT,LNG|LAT,LNG
  &travelmode=driving
```
Up to 9 waypoints plus origin + destination. Works on iOS, Android, and web.

**Decision:** the new "Full Day Route" button uses Google Maps. The existing single-stop Navigate button can stay on Waze (or switch — see Open Question #1).

---

## 4. User stories

**US-1 — Morning launch (primary)**
> As Eddie waking up at camp, I want to open the app, see today's day card, tap one button, and have my phone hand me off to Google Maps with all 7 stops already queued so I can put the phone in the dash mount and drive.

**US-2 — Single destination (secondary)**
> As Eddie mid-day with the GF tag-teaming a tag-team stop, I want to tap a single marker on the map and navigate to just that one place quickly without losing the rest of the planned route.

**US-3 — Partial day (skipped)**
> Out of scope for v1. If Eddie skips Mud Volcano, the route still includes it — he handles the skip in the Maps app.

---

## 5. Solution

### 5.1 New: "Full Day Route" button

**Where:**
- **Mobile bottom sheet (MobileDayCard) — peek view:** A small route button next to the "Drive: X → Y" label. Thumb-friendly, glanceable while at camp.
- **Map driving InfoWindow:** When user taps a driving route segment on the map, the InfoWindow gets a second button below the existing single-destination Navigate.

**Label:** `🗺️ Full Day Route`

**Behavior:** Opens Google Maps in a new tab/app with:
- `origin` = start of day's drive (`DrivingActivity.startLocation.coordinates`)
- `destination` = end of day's drive (`DrivingActivity.endLocation.coordinates`)
- `waypoints` = ordered list of every non-driving, non-camping activity on that day that has valid coordinates
- `travelmode=driving`

**Stop ordering:** Use the array order of `Day.activities`. This is already the chronological order maintained by the app.

**Stops to include:** All activities of type `trail`, `restaurant`, `park`, `scenic`, `activity` with valid coordinates, in order. Skip:
- `camping` (it's the destination — already the route endpoint)
- `hotel` continuing-stay copies (`isContinuingStay: true`)
- Activities with `isPrimary === false` (backups)
- Activities missing valid `coordinates`

**Limit:** Google Maps caps at 9 waypoints. If a day has more, drop the lowest-priority ones (see Open Question #4). Most days have ≤7.

### 5.2 Existing: Per-stop Navigate button (kept)

No change. Still opens Waze single-destination from any marker tap.

### 5.3 Waze fallback for the per-stop button

Defensive change to address the "opens website on new phone" issue:

```ts
// Try the app URL scheme first (Waze installed → opens app)
// Fall back to universal link after a short timeout
const wazeUrl = `waze://?ll=${lat},${lng}&navigate=yes`;
const fallbackUrl = `https://waze.com/ul?ll=${lat},${lng}&navigate=yes`;
// Construct an anchor with the universal link as href (auto-fallback to web on iOS)
```

Per-platform reality: on iOS, `https://waze.com/ul?...` is a universal link that should open the app if installed. If it doesn't, the app likely isn't installed or universal links aren't registered. **Code can't force an app to install** — the fallback is the website. Recommend the user verify Waze is installed before changing code.

---

## 6. Detailed design

### 6.1 URL construction helper

New file: `lib/navigation.ts`

```ts
import { Day, Activity, DrivingActivity } from '@/types';

const MAX_WAYPOINTS = 9; // Google Maps limit

export function buildFullDayRouteUrl(day: Day): string | null {
  const driving = day.activities.find(a => a.type === 'driving') as DrivingActivity | undefined;
  if (!driving) return null;

  const origin = driving.startLocation?.coordinates;
  const destination = driving.endLocation?.coordinates;
  if (!origin || !destination) return null;

  const waypoints = day.activities
    .filter(a =>
      a.type !== 'driving' &&
      a.type !== 'camping' &&
      a.type !== 'hotel' &&
      !a.isContinuingStay &&
      (a as { isPrimary?: boolean }).isPrimary !== false &&
      a.coordinates &&
      typeof a.coordinates.lat === 'number' &&
      typeof a.coordinates.lng === 'number'
    )
    .slice(0, MAX_WAYPOINTS)
    .map(a => `${a.coordinates.lat},${a.coordinates.lng}`)
    .join('|');

  const params = new URLSearchParams({
    api: '1',
    origin: `${origin.lat},${origin.lng}`,
    destination: `${destination.lat},${destination.lng}`,
    travelmode: 'driving',
  });
  if (waypoints) params.set('waypoints', waypoints);

  return `https://www.google.com/maps/dir/?${params.toString()}`;
}

export function buildWazeSingleStopUrl(lat: number, lng: number): string {
  return `https://waze.com/ul?ll=${lat},${lng}&navigate=yes`;
}
```

### 6.2 Component touch points

| File | Change |
|------|--------|
| `lib/navigation.ts` | NEW — URL builders, single source of truth |
| `components/MobileDayCard.tsx` | Add Full Day Route button next to drive label in peek view |
| `components/Map.tsx` (driving InfoWindow path, ~line 362) | Add second button below existing Navigate, calls `buildFullDayRouteUrl(currentDay)` |
| `components/DayDetailPanel.tsx` | Add Full Day Route button in the day header (desktop) |

### 6.3 Visual spec — MobileDayCard

```
┌─────────────────────────────────────┐
│ MON, JUN 8 — Yellowstone            │
│ Staying At: Canyon Campground       │
│                                     │
│ 🚗 Tower Fall → Canyon Campground   │
│    13.5h day · 7 stops              │
│    ┌────────────────────────┐       │
│    │ 🗺️ Full Day Route       │  ← NEW
│    └────────────────────────┘       │
└─────────────────────────────────────┘
```

Single primary button. Tap → opens Google Maps.

### 6.4 Visual spec — Map InfoWindow (drive tap)

```
🚗 Tower Fall → Canyon Campground
13.5h · 120mi

┌──────────────────────────────────┐
│ 🧭 Navigate to End (Waze)         │  ← existing
└──────────────────────────────────┘
┌──────────────────────────────────┐
│ 🗺️ Full Day Route (Maps)          │  ← NEW
└──────────────────────────────────┘
```

---

## 7. Edge cases

| Case | Behavior |
|------|----------|
| Day has no driving activity | Hide both buttons |
| Driving activity missing start/end coords | Hide Full Day Route button; show Waze to end only |
| Day has 0 non-driving stops | Full Day Route opens Maps with just origin → destination (no waypoints) |
| Day has >9 stops | Drop scenic/optional stops first, keep meals + gas + parks |
| Stop has invalid coords | Skip silently from waypoints list |
| User on desktop | Open Google Maps in new tab (`target="_blank"`) |
| Waze app not installed (per-stop button) | Universal link falls back to web — acceptable, user installs Waze |

---

## 8. Open questions for Eddie

1. **Per-stop button — Waze or Google Maps?** Today it's Waze. Some users prefer everything in one app. Should the single-stop Navigate also switch to Google Maps for consistency, or keep Waze for traffic/cop alerts?
2. **Button labels.** "Full Day Route" vs "Navigate All Stops" vs "Start Drive"? My pick: "Full Day Route" — clear and short.
3. **Trip-level vs day-level only?** Should there be a trip-overview button somewhere ("see all 20 days as one Google Maps route" — split across multiple links since >9 waypoints)? Probably future.
4. **Stop priority for the >9 waypoints case.** Right now I'd drop scenic stops first. Should we expose a per-stop "essential" flag so the user marks must-includes? Future.
5. **Desktop behavior.** Open Google Maps in new tab — confirmed? Or render an embedded route preview?

---

## 9. Out of scope (future)

- "Remaining stops only" — after Eddie completes some stops manually, generate a route from current location through the rest. Requires tracking completion state.
- Apple Maps deep link for users who prefer it
- Custom in-app turn-by-turn
- Voice handoff ("Hey Siri, start my day route")
- Multi-day overview route

---

## 10. Acceptance criteria

- [ ] Tapping "Full Day Route" on the mobile day card opens Google Maps (web or app) with the correct origin, destination, and waypoints for that day
- [ ] Tapping a driving route segment on the map shows an InfoWindow with both Waze (end only) and Full Day Route (multi-stop) buttons
- [ ] Days with no driving activity hide the Full Day Route button entirely
- [ ] All coordinates in the URL are valid lat/lng pairs (no NaN, no undefined)
- [ ] Existing per-stop Waze button on activity markers continues to work unchanged
- [ ] Charlie's Western Adventure June 8 day card produces a working route with all 7 stops (Lamar → Grand Canyon → Canyon Village → Hayden → West Thumb → Kepler → Old Faithful → Canyon Campground)
- [ ] `npx tsc --noEmit && npm run build` both pass

---

## 11. Implementation plan (rough)

1. **T1** — Write `lib/navigation.ts` + unit-friendly URL builders. (~30 min)
2. **T2** — Wire into `Map.tsx` drive InfoWindow as second button. (~30 min)
3. **T3** — Wire into `MobileDayCard.tsx` peek view. (~30 min)
4. **T4** — Wire into `DayDetailPanel.tsx` desktop header. (~20 min)
5. **T5** — Verify on June 8 + June 9 data manually in dev server. (~15 min)
6. **T6** — Build + push to staging for Vercel preview review. (~10 min)

Total: ~2 hours of focused work.

**Branch strategy:** Branch off `claude/v10-mobile` (NOT master, which is 24 commits stale). Cleanest path: create `claude/nav-full-route` from `claude/v10-mobile`, do the work, merge back. Separately we need to rationalize master vs v10-mobile, but that's a different ticket.

---

## 12. Risks

- **Waypoint ordering** — if `Day.activities` array isn't strictly chronological (drag-reorder broken, AI inserts at wrong position), the route will reflect that. Verify with current data.
- **Coordinate format** — we just fixed a `{latitude, longitude}` vs `{lat, lng}` bug. Any future activity creation MUST use `{lat, lng}`. The URL builder validates, but bad data still produces a useless route.
- **Phone-side Waze install** — code can't fix it. If Eddie's new phone doesn't have Waze, the per-stop button falls back to web. Document this explicitly in the README or in-app help.
