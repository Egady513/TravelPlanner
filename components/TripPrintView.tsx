'use client';

import { useTrip } from '@/lib/store';
import { Day, DrivingActivity, ActivityType, CampingSpot } from '@/types';

const DAY_COLORS = [
  '#2563eb', '#7c3aed', '#0891b2', '#d97706',
  '#db2777', '#0f766e', '#4f46e5', '#b45309',
  '#be185d', '#0e7490',
];

const ACTIVITY_EMOJIS: Partial<Record<ActivityType, string>> = {
  trail: '🥾', hotel: '🏨', restaurant: '🍽️', camping: '⛺',
  park: '🏞️', driving: '🚗', activity: '🎡', scenic: '🌄',
};

function getDayColor(i: number) {
  return DAY_COLORS[((i % DAY_COLORS.length) + DAY_COLORS.length) % DAY_COLORS.length];
}

function formatDate(date?: Date | string): string {
  if (!date) return '';
  const d = date instanceof Date ? date : new Date(date);
  if (isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: 'numeric' }).format(d);
}

function formatFullDate(date?: Date | string): string {
  if (!date) return '';
  const d = date instanceof Date ? date : new Date(date);
  if (isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat('en-US', { month: 'long', day: 'numeric', year: 'numeric' }).format(d);
}

function getDerivedLabel(day: Day): string {
  if (day.locationLabel) return day.locationLabel;
  const driving = day.activities.find(a => a.type === 'driving' && !a.isContinuingStay) as DrivingActivity | undefined;
  if (driving?.endLocation?.name) return driving.endLocation.name;
  if (day.lodgingActivity?.name) return day.lodgingActivity.name;
  const first = day.activities.find(a => a.type !== 'driving' && !a.isContinuingStay);
  if (first?.name) return first.name;
  return day.activities.find(a => a.isContinuingStay)?.name ?? '';
}

function getLodging(day: Day): { name: string; isCamping: boolean; isContinuing: boolean } | null {
  const cont = day.activities.find(a => a.isContinuingStay && (a.type === 'hotel' || a.type === 'camping'));
  if (cont) return { name: cont.name, isCamping: cont.type === 'camping', isContinuing: true };
  const cands = day.activities.filter(a => !a.isContinuingStay && (a.type === 'hotel' || a.type === 'camping'));
  if (!cands.length) return null;
  const primary = cands.find(a => a.type === 'camping' && (a as CampingSpot).isPrimary !== false);
  const chosen = primary ?? cands[0];
  return { name: chosen.name, isCamping: chosen.type === 'camping', isContinuing: false };
}

function formatDriveTime(hours: number): string {
  const h = Math.floor(hours);
  const m = Math.round((hours - h) * 60);
  if (h > 0 && m > 0) return `${h}h ${m}m`;
  if (h > 0) return `${h}h`;
  if (m > 0) return `${m}m`;
  return '';
}

export default function TripPrintView() {
  const { trip } = useTrip();
  if (!trip) return null;

  const totalDrivingHours = trip.days
    .flatMap(d => d.activities)
    .filter(a => a.type === 'driving' && !a.isContinuingStay)
    .reduce((sum, a) => sum + ((a as DrivingActivity).estimatedDriveHours ?? 0), 0);

  return (
    <div className="hidden print:block bg-white text-gray-900" style={{ fontFamily: 'system-ui, -apple-system, sans-serif' }}>

      {/* ── Cover header ─────────────────────────────────────────── */}
      <div style={{ padding: '40px 48px 28px', borderBottom: '2px solid #111', marginBottom: 0 }}>
        <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase', color: '#9ca3af', marginBottom: 6 }}>
          Road Trip Itinerary
        </div>
        <h1 style={{ fontSize: 32, fontWeight: 800, color: '#111', margin: '0 0 12px' }}>
          {trip.name || 'My Road Trip'}
        </h1>
        <div style={{ display: 'flex', gap: 20, flexWrap: 'wrap', fontSize: 13, color: '#6b7280', alignItems: 'center' }}>
          <span>📅 {formatFullDate(trip.startDate)} – {formatFullDate(trip.endDate)}</span>
          <span style={{ color: '#d1d5db' }}>|</span>
          <span>🗓️ {trip.days.length} {trip.days.length === 1 ? 'day' : 'days'}</span>
          {trip.peopleCount && (
            <>
              <span style={{ color: '#d1d5db' }}>|</span>
              <span>👥 {trip.peopleCount} {trip.peopleCount === 1 ? 'person' : 'people'}</span>
            </>
          )}
          {trip.hasDog && (
            <>
              <span style={{ color: '#d1d5db' }}>|</span>
              <span>🐕 Dog-friendly</span>
            </>
          )}
          {trip.tripPace && (
            <>
              <span style={{ color: '#d1d5db' }}>|</span>
              <span style={{ textTransform: 'capitalize' }}>
                {trip.tripPace === 'relaxed' ? '☁️' : trip.tripPace === 'adventure' ? '⚡' : '🏕️'} {trip.tripPace} pace
              </span>
            </>
          )}
          {totalDrivingHours > 0 && (
            <>
              <span style={{ color: '#d1d5db' }}>|</span>
              <span>🚗 ~{formatDriveTime(totalDrivingHours)} total driving</span>
            </>
          )}
        </div>
      </div>

      {/* ── Days ─────────────────────────────────────────────────── */}
      {trip.days.map((day, idx) => {
        const color = getDayColor(idx);
        const location = getDerivedLabel(day);
        const lodging = getLodging(day);
        const lodgingId =
          day.activities.find(a => !a.isContinuingStay && (a.type === 'hotel' || a.type === 'camping'))?.id ??
          day.activities.find(a => a.isContinuingStay && (a.type === 'hotel' || a.type === 'camping'))?.id;

        const drives = day.activities.filter(
          a => a.type === 'driving' && !a.isContinuingStay
        ) as DrivingActivity[];

        const listActivities = day.activities.filter(
          a => !a.isContinuingStay && a.id !== lodgingId && a.type !== 'driving'
        );

        const isEmpty = drives.length === 0 && listActivities.length === 0 && !lodging;

        return (
          <div
            key={day.dayNumber}
            style={{
              padding: '24px 48px 20px 44px',
              borderLeft: `4px solid ${color}`,
              borderBottom: '1px solid #f3f4f6',
              pageBreakInside: 'avoid',
              breakInside: 'avoid',
            }}
          >
            {/* Day header */}
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 12, marginBottom: 10 }}>
              <span style={{ fontSize: 11, fontWeight: 800, letterSpacing: '0.1em', textTransform: 'uppercase', color, minWidth: 52 }}>
                Day {day.dayNumber}
              </span>
              {day.date && (
                <span style={{ fontSize: 15, fontWeight: 700, color: '#111' }}>
                  {formatDate(day.date)}
                </span>
              )}
              {location && (
                <span style={{ fontSize: 14, color: '#6b7280', marginLeft: 'auto' }}>
                  📍 {location}
                </span>
              )}
            </div>

            {/* Drive rows */}
            {drives.map(drive => {
              const timeStr = drive.estimatedDriveHours ? formatDriveTime(drive.estimatedDriveHours) : '';
              const from = drive.startLocation?.name;
              const to = drive.endLocation?.name;
              if (!from && !to && !timeStr) return null;
              return (
                <div key={drive.id} style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6, fontSize: 13 }}>
                  <span>🚗</span>
                  <span style={{ fontWeight: 600, color: '#374151' }}>
                    {from && to ? `${from} → ${to}` : to ?? from ?? 'Drive'}
                  </span>
                  {timeStr && <span style={{ color: '#9ca3af' }}>• {timeStr}</span>}
                  {drive.estimatedDriveDistance && (
                    <span style={{ color: '#9ca3af' }}>• {drive.estimatedDriveDistance}</span>
                  )}
                  {drive.departureTime && (
                    <span style={{ color: '#9ca3af' }}>• Depart {drive.departureTime}</span>
                  )}
                </div>
              );
            })}

            {/* Lodging */}
            <div style={{ marginBottom: 10 }}>
              {lodging ? (
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13 }}>
                  <span>{lodging.isCamping ? '⛺' : '🏨'}</span>
                  <span style={{ fontWeight: 600, color: '#374151' }}>{lodging.name}</span>
                  {lodging.isContinuing && (
                    <span style={{ fontSize: 11, color: '#9ca3af' }}>(continuing stay)</span>
                  )}
                </div>
              ) : (
                <div style={{ fontSize: 12, color: '#dc2626', fontWeight: 600 }}>
                  ⚠️ No lodging planned
                </div>
              )}
            </div>

            {/* Activities */}
            {listActivities.length > 0 && (
              <div style={{ marginLeft: 4, display: 'flex', flexDirection: 'column', gap: 6 }}>
                {listActivities.map(activity => (
                  <div key={activity.id}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
                      <span style={{ minWidth: 20 }}>{ACTIVITY_EMOJIS[activity.type as ActivityType] ?? '📍'}</span>
                      <span style={{ fontWeight: 600, color: '#111' }}>{activity.name}</span>
                      <span style={{ fontSize: 11, color: '#9ca3af', textTransform: 'capitalize' }}>
                        {activity.type}
                      </span>
                      {activity.requiresTickets && !activity.ticketsPurchased && (
                        <span style={{ fontSize: 11, color: '#d97706', fontWeight: 600 }}>🎟️ Tickets needed</span>
                      )}
                      {activity.requiresTickets && activity.ticketsPurchased && (
                        <span style={{ fontSize: 11, color: '#059669', fontWeight: 600 }}>🎟️ ✓</span>
                      )}
                    </div>
                    {activity.notes && (
                      <div style={{ fontSize: 12, color: '#6b7280', marginLeft: 28, marginTop: 2 }}>
                        {activity.notes}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            {isEmpty && (
              <p style={{ fontSize: 12, color: '#9ca3af', fontStyle: 'italic' }}>No activities planned yet</p>
            )}
          </div>
        );
      })}

      {/* ── Footer ───────────────────────────────────────────────── */}
      <div style={{ padding: '16px 48px', borderTop: '1px solid #e5e7eb', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span style={{ fontSize: 11, color: '#d1d5db' }}>Road Trip Planner</span>
        <span style={{ fontSize: 11, color: '#d1d5db' }}>
          Printed {new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' }).format(new Date())}
        </span>
      </div>
    </div>
  );
}
