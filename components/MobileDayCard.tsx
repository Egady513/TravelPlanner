'use client';

import { Day, DrivingActivity, CampingSpot, ActivityType } from '@/types';
import { useTrip } from '@/lib/store';

// ─── DAY_COLORS palette (must match Map.tsx) ─────────────────────────────────
const DAY_COLORS = [
  '#2563eb', // cobalt blue
  '#7c3aed', // violet
  '#0891b2', // sky blue
  '#d97706', // amber
  '#db2777', // pink
  '#0f766e', // dark teal
  '#4f46e5', // indigo
  '#b45309', // warm brown
  '#be185d', // deep rose
  '#0e7490', // cyan-blue
];

function getDayColor(dayIndex: number): string {
  return DAY_COLORS[((dayIndex % DAY_COLORS.length) + DAY_COLORS.length) % DAY_COLORS.length];
}

// ─── Helpers copied from DayCard.tsx (not exported there) ────────────────────
function getDerivedLabel(day: Day): string {
  if (day.locationLabel) return day.locationLabel;
  const driving = day.activities.find(
    a => a.type === 'driving' && !a.isContinuingStay
  ) as DrivingActivity | undefined;
  if (driving?.endLocation?.name) return driving.endLocation.name;
  if (day.lodgingActivity?.name) return day.lodgingActivity.name;
  const first = day.activities.find(a => a.type !== 'driving' && !a.isContinuingStay);
  if (first?.name) return first.name;
  const continuing = day.activities.find(a => a.isContinuingStay);
  return continuing?.name ?? '';
}

interface LodgingInfo {
  name: string;
  isCamping: boolean;
}

function getLodgingInfo(day: Day): LodgingInfo | null {
  const continuingLodging = day.activities.find(
    a => a.isContinuingStay && (a.type === 'hotel' || a.type === 'camping')
  );
  if (continuingLodging) {
    return { name: continuingLodging.name, isCamping: continuingLodging.type === 'camping' };
  }

  const candidates = day.activities.filter(
    a => !a.isContinuingStay && (a.type === 'hotel' || a.type === 'camping')
  );
  if (candidates.length === 0) return null;

  const primary = candidates.find(
    a => a.type === 'camping' && (a as CampingSpot).isPrimary !== false
  );
  const chosen = primary ?? candidates[0];
  return { name: chosen.name, isCamping: chosen.type === 'camping' };
}

// Activity type → emoji map (subset — no driving or lodging)
const ACTIVITY_EMOJIS: Partial<Record<ActivityType, string>> = {
  trail: '🥾',
  restaurant: '🍽️',
  park: '🏞️',
  activity: '🎡',
  scenic: '🌄',
};

// ─── Props ───────────────────────────────────────────────────────────────────
interface MobileDayCardProps {
  onExpand: () => void;
  mode: 'all' | 'remaining';
  onModeChange: (mode: 'all' | 'remaining') => void;
  onCenterGPS: () => void;
  hasGPS: boolean;
}

// ─── Component ───────────────────────────────────────────────────────────────
export default function MobileDayCard({ onExpand, mode, onModeChange, onCenterGPS, hasGPS }: MobileDayCardProps) {
  const { trip, selectedDay, setSelectedDay } = useTrip();

  if (!trip || !trip.days.length) {
    return (
      <div className="px-4 py-3 text-xs text-gray-400 italic">No days planned yet.</div>
    );
  }

  // Resolve active day — default to first day if nothing selected
  const activeDay =
    trip.days.find(d => d.dayNumber === selectedDay) ?? trip.days[0];
  const activeDayIndex = trip.days.findIndex(d => d.dayNumber === activeDay.dayNumber);
  const prevDay = activeDayIndex > 0 ? trip.days[activeDayIndex - 1] : null;
  const nextDay = activeDayIndex < trip.days.length - 1 ? trip.days[activeDayIndex + 1] : null;

  // Format date header: "DAY 3 · Mon Jun 09"
  const formatDayHeader = (day: Day): string => {
    if (!day.date) return `DAY ${day.dayNumber}`;
    const d = new Date(day.date);
    if (isNaN(d.getTime())) return `DAY ${day.dayNumber}`;
    const weekday = d.toLocaleDateString('en-US', { weekday: 'short' });
    const month = d.toLocaleDateString('en-US', { month: 'short' });
    const date = d.getDate().toString().padStart(2, '0');
    return `DAY ${day.dayNumber} · ${weekday} ${month} ${date}`;
  };

  // Navigate to a different day
  const navigateTo = (day: Day, e: React.MouseEvent) => {
    e.stopPropagation();
    setSelectedDay(day.dayNumber);
    // Dispatch custom event so Map.tsx can fitBounds for the new day
    window.dispatchEvent(
      new CustomEvent('mobile-day-change', { detail: { dayNumber: day.dayNumber } })
    );
  };

  // Derive display data for active day
  const cityLabel = getDerivedLabel(activeDay);
  const lodging = getLodgingInfo(activeDay);
  const lodgingActivityId = activeDay.activities.find(
    a => !a.isContinuingStay && (a.type === 'hotel' || a.type === 'camping')
  )?.id ?? activeDay.activities.find(
    a => a.isContinuingStay && (a.type === 'hotel' || a.type === 'camping')
  )?.id;

  // Activity chips: exclude driving + exclude the lodging shown in the pill (max 2)
  const chipActivities = activeDay.activities
    .filter(a => a.type !== 'driving' && a.id !== lodgingActivityId && !a.isContinuingStay)
    .slice(0, 2);

  const activeColor = getDayColor(activeDayIndex);

  // Compute drive info for today: sum all driving segments
  const drivingActs = (activeDay.activities ?? [])
    .filter(a => a.type === 'driving' && !a.isContinuingStay) as DrivingActivity[];
  const totalDriveHours = drivingActs.reduce((sum, d) => sum + (d.estimatedDriveHours ?? 0), 0);
  // Route label: "Cincinnati → Madison" (from first drive's start/end location names)
  const routeLabel = (() => {
    if (drivingActs.length === 0) return '';
    const first = drivingActs[0];
    const from = first.startLocation?.name ?? '';
    const to = first.endLocation?.name ?? '';
    if (from && to) return `${from} → ${to}`;
    if (to) return `→ ${to}`;
    return '';
  })();
  // Drive time string: "6h 42m"
  const driveTimeStr = (() => {
    if (totalDriveHours <= 0) return '';
    const h = Math.floor(totalDriveHours);
    const m = Math.round((totalDriveHours - h) * 60);
    return h > 0 && m > 0 ? `${h}h ${m}m` : h > 0 ? `${h}h` : `${m}m`;
  })();

  return (
    <div className="flex flex-col select-none h-full">
      {/* ── Mode toggle strip ────────────────────────────────────────────── */}
      <div className="flex items-center gap-1.5 px-3 border-b border-gray-100 flex-shrink-0" style={{ minHeight: 40 }}>
        <button
          onClick={() => onModeChange('all')}
          className={`px-3 py-2 rounded-full text-xs font-semibold transition-colors min-h-[36px] ${
            mode === 'all' ? 'bg-orange-500 text-white' : 'text-gray-600 hover:bg-gray-100'
          }`}
        >
          All Trip
        </button>
        <button
          onClick={() => hasGPS && onModeChange('remaining')}
          disabled={!hasGPS}
          className={`px-3 py-2 rounded-full text-xs font-semibold transition-colors min-h-[36px] ${
            mode === 'remaining' && hasGPS
              ? 'bg-orange-500 text-white'
              : hasGPS
              ? 'text-gray-600 hover:bg-gray-100'
              : 'text-gray-400 cursor-not-allowed opacity-50'
          }`}
          title={!hasGPS ? 'Enable location to use' : undefined}
        >
          {!hasGPS ? '🔒 Remaining' : 'Remaining'}
        </button>
        <div className="flex-1" />
        <button
          onClick={() => hasGPS && onCenterGPS()}
          disabled={!hasGPS}
          className={`px-3 py-2 rounded-full text-base transition-colors min-h-[36px] min-w-[36px] flex items-center justify-center ${
            hasGPS ? 'text-gray-600 hover:bg-gray-100' : 'text-gray-400 cursor-not-allowed opacity-50'
          }`}
          title={hasGPS ? 'Center on your location' : 'Enable location to use'}
          aria-label="Center map on your location"
        >
          ◉
        </button>
      </div>

    <div className="relative flex items-center flex-1">
      {/* ── Left ghost sliver (prev day) ──────────────────────────────────── */}
      {prevDay ? (
        <button
          className="absolute left-0 top-0 bottom-0 z-10 flex items-center justify-start pl-0.5"
          style={{
            width: 32,
            background: 'transparent',
            border: 'none',
            cursor: 'pointer',
            WebkitTapHighlightColor: 'transparent',
          }}
          onClick={e => navigateTo(prevDay, e)}
          aria-label={`Go to Day ${prevDay.dayNumber}`}
        >
          {/* colored sliver */}
          <div
            className="rounded-r-lg"
            style={{
              width: 8,
              height: 80,
              backgroundColor: getDayColor(activeDayIndex - 1),
              opacity: 0.35,
            }}
          />
        </button>
      ) : (
        // keep spacing consistent
        <div style={{ width: 32 }} />
      )}

      {/* ── Main card body ────────────────────────────────────────────────── */}
      <div
        className="flex-1 mx-1 rounded-2xl overflow-hidden cursor-pointer"
        style={{
          background: 'linear-gradient(135deg, #ffffff 0%, #f8fafc 100%)',
          border: `1px solid ${activeColor}40`,
          boxShadow: `0 2px 12px ${activeColor}22`,
        }}
        onClick={onExpand}
        role="button"
        aria-label="Open day detail"
      >
        {/* Top color accent */}
        <div style={{ height: 3, background: activeColor }} />

        <div className="px-3 pt-2 pb-2">
          {/* Day header + drive info */}
          <div className="flex items-start justify-between mb-0.5">
            <p
              className="text-xs font-bold tracking-widest uppercase"
              style={{ color: activeColor }}
            >
              {formatDayHeader(activeDay)}
            </p>
            {(routeLabel || driveTimeStr) && (
              <div className="flex flex-col items-end ml-2 flex-shrink-0">
                {routeLabel && (
                  <span className="text-xs text-gray-500 font-medium whitespace-nowrap leading-tight">
                    {routeLabel}
                  </span>
                )}
                {driveTimeStr && (
                  <span className="text-xs text-gray-400 whitespace-nowrap leading-tight">
                    {driveTimeStr}
                  </span>
                )}
              </div>
            )}
          </div>

          {/* City name */}
          <p className="text-xl font-bold text-gray-900 leading-tight truncate mb-1.5">
            {cityLabel || <span className="text-gray-300 italic font-normal text-base">Set location</span>}
          </p>

          {/* Lodging pill */}
          {lodging ? (
            <div className="inline-flex items-center gap-1 text-xs text-indigo-600 bg-indigo-50 rounded-full px-2 py-0.5 mb-1.5 max-w-full">
              <span className="flex-shrink-0">{lodging.isCamping ? '⛺' : '🏨'}</span>
              <span className="truncate font-medium">Staying At: {lodging.name}</span>
            </div>
          ) : (
            <div className="inline-flex items-center gap-1 text-xs text-red-600 bg-red-50 border border-red-200 rounded-full px-2 py-0.5 mb-1.5">
              <span>🏕️</span>
              <span className="font-bold tracking-wide">MISSING LODGING</span>
            </div>
          )}

          {/* Activity chips */}
          {chipActivities.length > 0 && (
            <div className="flex gap-1 flex-wrap">
              {chipActivities.map(a => (
                <span
                  key={a.id}
                  className="inline-flex items-center gap-0.5 text-xs bg-gray-100 text-gray-600 rounded-full px-2 py-0.5"
                >
                  <span>{ACTIVITY_EMOJIS[a.type as ActivityType] ?? '📍'}</span>
                  <span className="truncate max-w-[100px]">{a.name}</span>
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* ── Right ghost sliver (next day) ─────────────────────────────────── */}
      {nextDay ? (
        <button
          className="absolute right-0 top-0 bottom-0 z-10 flex items-center justify-end pr-0.5"
          style={{
            width: 32,
            background: 'transparent',
            border: 'none',
            cursor: 'pointer',
            WebkitTapHighlightColor: 'transparent',
          }}
          onClick={e => navigateTo(nextDay, e)}
          aria-label={`Go to Day ${nextDay.dayNumber}`}
        >
          <div
            className="rounded-l-lg"
            style={{
              width: 8,
              height: 80,
              backgroundColor: getDayColor(activeDayIndex + 1),
              opacity: 0.35,
            }}
          />
        </button>
      ) : (
        <div style={{ width: 32 }} />
      )}

      {/* ── Navigation arrows ─────────────────────────────────────────────── */}
      {/* Prev arrow — floats over left sliver area */}
      <button
        className="absolute left-0 top-1/2 -translate-y-1/2 z-20 flex items-center justify-center rounded-full bg-white shadow-md border border-gray-100 active:scale-95 transition-transform"
        style={{
          width: 48,
          height: 48,
          opacity: prevDay ? 1 : 0.3,
          pointerEvents: prevDay ? 'auto' : 'none',
          left: -8,
        }}
        onClick={e => prevDay && navigateTo(prevDay, e)}
        disabled={!prevDay}
        aria-label="Previous day"
      >
        <span className="text-lg text-gray-600 leading-none">◀</span>
      </button>

      {/* Next arrow — floats over right sliver area */}
      <button
        className="absolute right-0 top-1/2 -translate-y-1/2 z-20 flex items-center justify-center rounded-full bg-white shadow-md border border-gray-100 active:scale-95 transition-transform"
        style={{
          width: 48,
          height: 48,
          opacity: nextDay ? 1 : 0.3,
          pointerEvents: nextDay ? 'auto' : 'none',
          right: -8,
        }}
        onClick={e => nextDay && navigateTo(nextDay, e)}
        disabled={!nextDay}
        aria-label="Next day"
      >
        <span className="text-lg text-gray-600 leading-none">▶</span>
      </button>
    </div>
    </div>
  );
}
