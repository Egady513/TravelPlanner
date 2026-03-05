# Recommended Departure Times — Design Doc

**Date:** 2026-03-04
**Sprint:** V10
**Status:** Approved

---

## Problem

When a user adds a driving route to a day, there is no guidance on when to leave. The user must manually enter departure times. Scout already knows the user's driving preference (`early` / `late` / `flexible`) and the planned activities — it should auto-recommend a departure time that the user can override.

## Solution: Hybrid Client Defaults + Scout Refinement

1. **Instant:** When a DrivingActivity is added or updated, client-side auto-fills `recommendedDepartureTime` using the driving preference + heuristics (camping arrival, activity count, long-drive override).
2. **Smart:** Scout's existing tips system and chat DEPARTURE TIME RULE surface refinements and warnings.
3. **Override:** User's manual `departureTime` always takes precedence. Arrival = departure + drive hours.

## Data Model

Add one new optional field to `DrivingActivity`:

```typescript
recommendedDepartureTime?: string;  // HH:MM 24h — auto-calculated
```

Display logic: if `departureTime` is set (user override) → show that. Otherwise → show `recommendedDepartureTime` with a visual "recommended" indicator.

## Auto-Calculation Rules (`lib/departureTimeUtils.ts`)

```
Base time = drivingPreference mapping:
  'early'    → "07:00"
  'late'     → "10:00"
  'flexible' → "08:30"

Adjustments (applied in order):
  1. Long drive override: if estimatedDriveHours >= 6 → cap base at "07:00"
  2. Camping arrival: if destination day has camping + arriving after 19:00 → shift earlier
  3. Activity pressure: if 3+ non-driving activities on the day → shift 30min earlier

Arrival = departure + estimatedDriveHours (already computed in AddActivityForm)
```

## Trigger Points (in `store.tsx`)

- `addActivity()` — when a DrivingActivity is added, calculate and set `recommendedDepartureTime`
- `updateActivity()` — when a DrivingActivity's route/hours change
- `applyRouteChange()` — when Scout adds driving activities

## UI Surfaces

### DayCard (sidebar compact view)
- Driving activities show departure time inline: `🚗 Moab → Capitol Reef · ⏰ 08:30`
- Recommended (not user-set): lighter gray color
- User-set: normal color, no clock emoji

### DayDetailPanel (expanded modal)
- Driving activity card shows departure/arrival row:
  - Recommended: `⏰ Recommended: depart 08:30 → arrive ~14:30`
  - User-set: `🕐 Depart 08:00 → Arrive ~14:00`

### Map hover tooltips
- Driving segment hover adds departure/arrival: `🚗 5.2h · 312 mi · Depart 08:30`

## Validation Rules (new in `validation.ts`)

1. **Late camping arrival:** "Arriving at camp ~20:30 — consider departing earlier"
2. **Day too packed:** "4 activities after a 5h drive arriving at 14:00 — day may be overpacked"

## Scout Tips Enhancement

- Tips API system prompt gets an added check: flag driving activities with no departure time AND drive > 3h
- Chat system prompt already has DEPARTURE TIME RULE — no changes needed

## YAGNI — Not Included

- No new API endpoint (uses existing client-side + tips)
- No toast/notification when recommendation is set
- No inline editing of departure time on DayCard (edit via AddActivityForm)
- No time-of-day scheduling for non-driving activities
