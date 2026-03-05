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
