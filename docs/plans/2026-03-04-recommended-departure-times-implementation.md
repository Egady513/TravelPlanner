# Recommended Departure Times Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Auto-recommend departure times for driving activities based on user preferences, display them on the sidebar and map, and warn when a day is overpacked.

**Architecture:** New `lib/departureTimeUtils.ts` module computes recommended departure times. Store mutations (`addActivity`, `updateActivity`, `applyRouteChange`) call this utility after adding/updating driving activities. UI surfaces (DayCard, DayDetailPanel, Map hover) conditionally display recommended vs. user-set times. Two new validation rules warn about late camping arrivals and overpacked days.

**Tech Stack:** Next.js 14 App Router, TypeScript, Tailwind CSS, React Context (`useTrip()`), Google Maps JS API.

**Verification after every task:** `npx tsc --noEmit` must pass. `npm run build` must pass before committing.

**Design doc:** `docs/plans/2026-03-04-recommended-departure-times-design.md`

---

## Task 1: V10-1 — Add `recommendedDepartureTime` to types + create `departureTimeUtils.ts`

**Files:**
- Modify: `types/index.ts`
- Create: `lib/departureTimeUtils.ts`

**What:** Add the `recommendedDepartureTime` field to `DrivingActivity` and create the pure utility function that computes it.

---

**Step 1: Add the new field to DrivingActivity**

In `types/index.ts`, find the `DrivingActivity` interface and add the new field after `arrivalTime`:

```typescript
export interface DrivingActivity extends Activity {
  type: 'driving';
  startLocation: {
    name: string;
    coordinates: Coordinates;
  };
  endLocation: {
    name: string;
    coordinates: Coordinates;
  };
  estimatedDriveHours?: number;
  estimatedDriveDistance?: string;
  departureTime?: string;
  arrivalTime?: string;
  recommendedDepartureTime?: string;  // HH:MM 24h — auto-calculated by departureTimeUtils
  waypoints?: Array<{ name: string; coordinates: Coordinates }>;
}
```

---

**Step 2: Create `lib/departureTimeUtils.ts`**

Create a new file `lib/departureTimeUtils.ts` with the following content:

```typescript
import type { DrivingActivity, DrivingPreference, Day } from '@/types';

/**
 * Base departure time from driving preference.
 */
function getBaseDepartureTime(preference: DrivingPreference): string {
  switch (preference) {
    case 'early': return '07:00';
    case 'late': return '10:00';
    case 'flexible': return '08:30';
  }
}

/**
 * Parse "HH:MM" into total minutes since midnight.
 */
function parseTime(time: string): number {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
}

/**
 * Format total minutes since midnight back to "HH:MM".
 */
function formatTime(totalMinutes: number): string {
  const clamped = Math.max(0, Math.min(totalMinutes, 23 * 60 + 59));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/**
 * Compute the recommended departure time for a driving activity.
 *
 * Rules (applied in order):
 * 1. Start with base time from drivingPreference
 * 2. Long drive override: if drive >= 6h, cap departure at 07:00
 * 3. Camping arrival guard: if destination day has camping and estimated arrival > 19:00, shift earlier
 * 4. Activity pressure: if 3+ non-driving activities on the day, shift 30min earlier
 *
 * Returns "HH:MM" string or undefined if drive hours are unknown.
 */
export function computeRecommendedDeparture(
  drive: DrivingActivity,
  day: Day,
  drivingPreference: DrivingPreference
): string | undefined {
  // Need estimated drive hours to make a meaningful recommendation
  if (!drive.estimatedDriveHours || drive.estimatedDriveHours <= 0) {
    return undefined;
  }

  let departureMins = parseTime(getBaseDepartureTime(drivingPreference));
  const driveMinutes = Math.round(drive.estimatedDriveHours * 60);

  // Rule 1: Long drive override — if >= 6h, depart no later than 07:00
  if (drive.estimatedDriveHours >= 6 && departureMins > parseTime('07:00')) {
    departureMins = parseTime('07:00');
  }

  // Rule 2: Camping arrival guard — must arrive before 19:00 (7 PM)
  const hasCamping = day.activities.some(a => a.type === 'camping');
  if (hasCamping) {
    const arrivalMins = departureMins + driveMinutes;
    const campingDeadline = parseTime('19:00');
    if (arrivalMins > campingDeadline) {
      // Shift departure earlier so arrival = 19:00
      departureMins = campingDeadline - driveMinutes;
    }
  }

  // Rule 3: Activity pressure — 3+ non-driving activities → depart 30min earlier
  const nonDrivingCount = day.activities.filter(a => a.type !== 'driving').length;
  if (nonDrivingCount >= 3) {
    departureMins -= 30;
  }

  // Floor at 05:00 — don't recommend absurdly early departures
  departureMins = Math.max(departureMins, parseTime('05:00'));

  return formatTime(departureMins);
}

/**
 * Compute the arrival time given departure time + drive hours.
 * Returns "HH:MM" or undefined.
 */
export function computeArrivalTime(departureTime: string, driveHours: number): string | undefined {
  if (!departureTime || driveHours <= 0) return undefined;
  const departureMins = parseTime(departureTime);
  const arrivalMins = departureMins + Math.round(driveHours * 60);
  // Allow times past midnight (mod 24)
  const h = Math.floor(arrivalMins / 60) % 24;
  const m = arrivalMins % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/**
 * Get the effective departure time for a driving activity.
 * User-set departureTime takes priority over recommendedDepartureTime.
 */
export function getEffectiveDeparture(drive: DrivingActivity): {
  time: string | undefined;
  isRecommended: boolean;
} {
  if (drive.departureTime) {
    return { time: drive.departureTime, isRecommended: false };
  }
  if (drive.recommendedDepartureTime) {
    return { time: drive.recommendedDepartureTime, isRecommended: true };
  }
  return { time: undefined, isRecommended: false };
}
```

---

**Step 3: Verify**

Run: `npx tsc --noEmit`
Expected: PASS — no type errors

---

**Step 4: Commit**

```bash
git add types/index.ts lib/departureTimeUtils.ts
git commit -m "feat(types): add recommendedDepartureTime field and departure time utilities (V10-1)"
```

---

## Task 2: V10-2 — Wire store mutations to auto-calculate recommended departure times

**Files:**
- Modify: `lib/store.tsx`

**What:** After `addActivity`, `updateActivity`, and `applyRouteChange` add or update a DrivingActivity, compute and set `recommendedDepartureTime` using the new utility.

---

**Step 1: Import the utility**

At the top of `lib/store.tsx`, add the import:

```typescript
import { computeRecommendedDeparture } from './departureTimeUtils';
```

Also add `DrivingActivity` to the existing types import:

```typescript
import { Trip, Activity, WeatherData, Day, TripPreferences, DrivingActivity } from '@/types';
```

---

**Step 2: Create a helper function inside TripProvider**

Add this helper function inside `TripProvider`, before the `setTrip` callback:

```typescript
  /** Enrich driving activities on a set of days with recommendedDepartureTime */
  const enrichDrivingDepartures = useCallback((days: Day[], drivingPreference: DrivingPreference): Day[] => {
    return days.map(day => ({
      ...day,
      activities: day.activities.map(activity => {
        if (activity.type !== 'driving') return activity;
        const drive = activity as DrivingActivity;
        // Don't overwrite if user has manually set a departure time
        if (drive.departureTime) return activity;
        const recommended = computeRecommendedDeparture(drive, day, drivingPreference);
        if (recommended && recommended !== drive.recommendedDepartureTime) {
          return { ...drive, recommendedDepartureTime: recommended } as Activity;
        }
        return activity;
      }),
    }));
  }, []);
```

Also import `DrivingPreference` in the types import and `useCallback` if not already imported.

---

**Step 3: Wire into addActivity**

In the `addActivity` callback, after `const tripWithUpdates = { ...prev, days: updatedDays };` and before `const validatedDays = validateTrip(tripWithUpdates);`, add:

```typescript
      const enrichedDays = enrichDrivingDepartures(updatedDays, prev.drivingPreference);
      const tripWithUpdates = { ...prev, days: enrichedDays };
```

(Replace the existing `const tripWithUpdates = { ...prev, days: updatedDays };` line.)

---

**Step 4: Wire into updateActivity**

In the `updateActivity` callback, after `const tripWithUpdates = { ...prev, days: updatedDays };` and before `const validatedDays = validateTrip(tripWithUpdates);`, add the same enrichment:

```typescript
      const enrichedDays = enrichDrivingDepartures(updatedDays, prev.drivingPreference);
      const tripWithUpdates = { ...prev, days: enrichedDays };
```

(Replace the existing `const tripWithUpdates = { ...prev, days: updatedDays };` line.)

---

**Step 5: Wire into applyRouteChange**

In the `applyRouteChange` callback, after `const normalizedDays = ...` and before `const updatedTrip = ...`, add:

```typescript
      const enrichedDays = enrichDrivingDepartures(normalizedDays, prev.drivingPreference);
      const updatedTrip = { ...prev, days: enrichedDays, endDate: newEndDate ?? prev.endDate };
```

(Replace the existing `const updatedTrip = { ...prev, days: normalizedDays, ... };` line.)

---

**Step 6: Wire into reorderActivities**

In the `reorderActivities` callback, reordering can change which activities follow a drive, affecting "activity pressure" calculations. After `const tripWithUpdates = { ...prev, days: updatedDays };` and before `const validatedDays`, add:

```typescript
      const enrichedDays = enrichDrivingDepartures(updatedDays, prev.drivingPreference);
      const tripWithUpdates = { ...prev, days: enrichedDays };
```

---

**Step 7: Verify**

Run: `npx tsc --noEmit`
Expected: PASS

---

**Step 8: Commit**

```bash
git add lib/store.tsx
git commit -m "feat(store): auto-calculate recommendedDepartureTime on drive mutations (V10-2)"
```

---

## Task 3: V10-3 — Display departure times on DayCard (sidebar)

**Files:**
- Modify: `components/DayCard.tsx`

**What:** Show departure time inline on driving activities in the compact sidebar view.

---

**Step 1: Import the utility**

Add to the top of `DayCard.tsx`:

```typescript
import { getEffectiveDeparture, computeArrivalTime } from '@/lib/departureTimeUtils';
import { DrivingActivity } from '@/types';
```

---

**Step 2: Add departure time display to driving activities**

In the activity list rendering section (the `day.activities.filter(a => !a.isContinuingStay).map(...)` block), find the inner div that shows the activity name:

```tsx
<div className="flex-1 min-w-0">
  <p className={`font-medium truncate ${activityColors[activity.type]}`}>
    {activity.name}
  </p>
  {activity.isDogFriendly && (
    <span className="text-xs text-green-600">🐕 Dog-friendly</span>
  )}
</div>
```

Replace with:

```tsx
<div className="flex-1 min-w-0">
  <p className={`font-medium truncate ${activityColors[activity.type]}`}>
    {activity.name}
  </p>
  {activity.type === 'driving' && (() => {
    const drive = activity as DrivingActivity;
    const dep = getEffectiveDeparture(drive);
    if (!dep.time) return null;
    const arrival = computeArrivalTime(dep.time, drive.estimatedDriveHours ?? 0);
    return (
      <span className={`text-xs ${dep.isRecommended ? 'text-gray-400' : 'text-gray-500'}`}>
        {dep.isRecommended ? '⏰' : '🕐'} {dep.time}
        {arrival && ` → ${arrival}`}
      </span>
    );
  })()}
  {activity.type !== 'driving' && activity.isDogFriendly && (
    <span className="text-xs text-green-600">🐕 Dog-friendly</span>
  )}
</div>
```

---

**Step 3: Verify**

Run: `npx tsc --noEmit`
Expected: PASS

---

**Step 4: Commit**

```bash
git add components/DayCard.tsx
git commit -m "feat(sidebar): display departure times on driving activities in DayCard (V10-3)"
```

---

## Task 4: V10-4 — Enhanced departure display on DayDetailPanel

**Files:**
- Modify: `components/DayDetailPanel.tsx`

**What:** Upgrade the driving activity departure/arrival display to differentiate recommended vs. user-set times.

---

**Step 1: Import the utility**

Add to the top of `DayDetailPanel.tsx`:

```typescript
import { getEffectiveDeparture, computeArrivalTime } from '@/lib/departureTimeUtils';
```

---

**Step 2: Replace the existing departure/arrival display**

Find this block in the activity rendering:

```tsx
{activity.type === 'driving' && (activity as DrivingActivity).departureTime && (
  <span className="text-xs text-gray-400">
    🕐 {(activity as DrivingActivity).departureTime}
    {(activity as DrivingActivity).arrivalTime && ` → ${(activity as DrivingActivity).arrivalTime}`}
  </span>
)}
```

Replace with:

```tsx
{activity.type === 'driving' && (() => {
  const drive = activity as DrivingActivity;
  const dep = getEffectiveDeparture(drive);
  if (!dep.time) return null;
  const arrival = computeArrivalTime(dep.time, drive.estimatedDriveHours ?? 0);
  return (
    <span className={`text-xs ${dep.isRecommended ? 'text-orange-500' : 'text-gray-400'}`}>
      {dep.isRecommended ? '⏰ Recommended: depart' : '🕐'} {dep.time}
      {arrival && ` → arrive ~${arrival}`}
    </span>
  );
})()}
```

---

**Step 3: Verify**

Run: `npx tsc --noEmit`
Expected: PASS

---

**Step 4: Commit**

```bash
git add components/DayDetailPanel.tsx
git commit -m "feat(detail): show recommended vs user-set departure times (V10-4)"
```

---

## Task 5: V10-5 — Add departure/arrival to map hover tooltips

**Files:**
- Modify: `components/Map.tsx`

**What:** Add departure time info to the driving route segment hover tooltip.

---

**Step 1: Import the utility**

Add to the top of `Map.tsx`:

```typescript
import { getEffectiveDeparture, computeArrivalTime } from '@/lib/departureTimeUtils';
```

---

**Step 2: Enhance the driving route hover label**

In the driving route useEffect, find the block where `segmentInfoCache` is populated (inside the `.then(result => { ... })` handler after `directionsQueueRef.current.enqueue`):

```typescript
const leg = result.routes[0]?.legs[0];
if (leg?.distance && leg?.duration) {
  const drvDayLabel = formatDayLabel(drive.dayNumber);
  const label = `🚗 ${leg.duration.text} · ${leg.distance.text}<br/><span style="font-size:11px;color:#6b7280">${drvDayLabel}: ${capturedFrom.name} → ${capturedTo.name}</span>`;
  segmentInfoCache.current.set(capturedKey, label);
}
```

Replace with:

```typescript
const leg = result.routes[0]?.legs[0];
if (leg?.distance && leg?.duration) {
  const drvDayLabel = formatDayLabel(drive.dayNumber);
  const dep = getEffectiveDeparture(drive);
  const depStr = dep.time
    ? `<br/><span style="font-size:11px;color:${dep.isRecommended ? '#f97316' : '#6b7280'}">` +
      `${dep.isRecommended ? '⏰ Rec. depart' : '🕐 Depart'} ${dep.time}` +
      (computeArrivalTime(dep.time, drive.estimatedDriveHours ?? 0)
        ? ` → arrive ~${computeArrivalTime(dep.time, drive.estimatedDriveHours ?? 0)}`
        : '') +
      `</span>`
    : '';
  const label = `🚗 ${leg.duration.text} · ${leg.distance.text}<br/><span style="font-size:11px;color:#6b7280">${drvDayLabel}: ${capturedFrom.name} → ${capturedTo.name}</span>${depStr}`;
  segmentInfoCache.current.set(capturedKey, label);
}
```

---

**Step 3: Verify**

Run: `npx tsc --noEmit`
Expected: PASS

---

**Step 4: Commit**

```bash
git add components/Map.tsx
git commit -m "feat(map): add departure/arrival to driving route hover tooltips (V10-5)"
```

---

## Task 6: V10-6 — Add validation rules for departure time warnings

**Files:**
- Modify: `lib/validation.ts`

**What:** Add two new validation rules: (1) late camping arrival warning, (2) overpacked day warning based on arrival time + activity count.

---

**Step 1: Import departureTimeUtils**

Add to the top of `validation.ts`:

```typescript
import { getEffectiveDeparture, computeArrivalTime } from './departureTimeUtils';
```

---

**Step 2: Add Rule 9 — Late camping arrival**

After Rule 8 (geographically impossible activities) and before the `if (messages.length === 0)` block, add:

```typescript
  // Rule 9: Late camping arrival — warn if drive arrival + camping on same day after 19:00
  for (const act of day.activities) {
    if (act.type === 'driving') {
      const drive = act as DrivingActivity;
      const dep = getEffectiveDeparture(drive);
      if (dep.time && drive.estimatedDriveHours) {
        const arrival = computeArrivalTime(dep.time, drive.estimatedDriveHours);
        if (arrival && tonightLodging === 'camping') {
          const [arrH] = arrival.split(':').map(Number);
          if (arrH >= 19) {
            messages.push({
              level: 'warning',
              message: `Arriving ~${arrival} after dark with camping planned`,
              suggestion: 'Consider departing earlier or booking a nearby hotel',
            });
          }
        }
      }
    }
  }
```

---

**Step 3: Add Rule 10 — Day overpacked after long drive**

After Rule 9, add:

```typescript
  // Rule 10: Day overpacked — too many activities after a long drive
  const drives = day.activities.filter(a => a.type === 'driving') as DrivingActivity[];
  const totalDriveHours = drives.reduce((sum, d) => sum + (d.estimatedDriveHours ?? 0), 0);
  const nonDriving = day.activities.filter(a => a.type !== 'driving' && !a.isContinuingStay);
  if (totalDriveHours >= 4 && nonDriving.length >= 3) {
    messages.push({
      level: 'warning',
      message: `${nonDriving.length} activities + ${totalDriveHours.toFixed(1)}h driving — day may be overpacked`,
      suggestion: 'Consider moving some activities to adjacent days',
    });
  }
```

---

**Step 4: Verify**

Run: `npx tsc --noEmit`
Expected: PASS

---

**Step 5: Commit**

```bash
git add lib/validation.ts
git commit -m "feat(validation): add late camping arrival and overpacked day warnings (V10-6)"
```

---

## Task 7: V10-7 — Enhance Scout tips to flag missing departure times

**Files:**
- Modify: `app/api/scout/tips/route.ts`

**What:** Add a check to the Scout tips system prompt so it flags driving activities with no departure time when drive > 3h.

---

**Step 1: Update the SYSTEM_PROMPT**

Find the existing `SYSTEM_PROMPT` const and add a new check item. Replace the `IMPORTANT checks to make:` section:

```typescript
const SYSTEM_PROMPT = `You are Scout, a road trip planning assistant. Analyze the trip and return 2-4 concise, actionable tips as a JSON array.

IMPORTANT checks to make:
1. For each driving activity, estimate drive time from start/end coordinates if estimatedDriveHours is not set. Flag any day where driving likely exceeds maxDrivingHours.
2. Check for days with no lodging (hotel or camping activity) — that's a planning gap.
3. Flag consecutive camping nights 3+ before a strenuous day.
4. Check dog-friendly conflicts if hasDog=true.
5. If a driving activity has no departureTime AND no recommendedDepartureTime AND estimatedDriveHours > 3, suggest a departure time based on drivingPreference (early=7am, late=10am, flexible=8:30am).
6. If a day has 3+ non-driving activities AND total driving > 4h, warn the day may be overpacked.

Return ONLY a JSON array: [{"id":"tip-1","message":"...","type":"warning|info|suggestion"}]
- type "warning" = something that needs fixing (long drive, missing lodging, dog conflict)
- type "info" = useful heads-up
- type "suggestion" = nice-to-have improvement
Be specific: name the day number and activity. No markdown, no prose, just the JSON array.`;
```

---

**Step 2: Verify**

Run: `npx tsc --noEmit`
Expected: PASS

---

**Step 3: Commit**

```bash
git add app/api/scout/tips/route.ts
git commit -m "feat(scout): enhance tips to flag missing departure times on long drives (V10-7)"
```

---

## Task 8: V10-8 — Full build verification and visual spot-check

**Files:** None (verification only)

**What:** Run the full build, start dev server, and visually verify the feature works end-to-end.

---

**Step 1: Full build**

Run: `npx tsc --noEmit && npm run build`
Expected: PASS — no errors

---

**Step 2: Visual spot-check (dev server)**

Run: `npm run dev`

Verify these scenarios:
1. Add a driving activity to any day → `recommendedDepartureTime` appears on the DayCard
2. Open DayDetailPanel → shows "⏰ Recommended: depart 08:30 → arrive ~14:30"
3. Edit the driving activity, set a manual departure time → DayCard/DayDetailPanel switch to "🕐" style
4. Hover over a driving route segment on the map → tooltip shows departure/arrival info
5. Add a camping activity to a day with a long drive → validation warning appears if arrival is after 19:00
6. Add 3+ non-driving activities to a day with a 4h+ drive → overpacked warning appears

---

**Step 3: Final commit (if any fixes needed)**

If any adjustments were made during spot-check, commit them.

---
