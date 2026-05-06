'use client';

import { useRef } from 'react';
import { Day, DrivingActivity, CampingSpot, ActivityType } from '@/types';
import { useTrip } from '@/lib/store';

// ─── DAY_COLORS palette (must match Map.tsx) ─────────────────────────────────
const DAY_COLORS = [
  '#2563eb', '#7c3aed', '#0891b2', '#d97706',
  '#db2777', '#0f766e', '#4f46e5', '#b45309',
  '#be185d', '#0e7490',
];

function getDayColor(dayIndex: number): string {
  return DAY_COLORS[((dayIndex % DAY_COLORS.length) + DAY_COLORS.length) % DAY_COLORS.length];
}

// ─── Helpers ─────────────────────────────────────────────────────────────────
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

interface LodgingInfo { name: string; isCamping: boolean; }

function getLodgingInfo(day: Day): LodgingInfo | null {
  const continuingLodging = day.activities.find(
    a => a.isContinuingStay && (a.type === 'hotel' || a.type === 'camping')
  );
  if (continuingLodging) return { name: continuingLodging.name, isCamping: continuingLodging.type === 'camping' };

  const candidates = day.activities.filter(
    a => !a.isContinuingStay && (a.type === 'hotel' || a.type === 'camping')
  );
  if (candidates.length === 0) return null;

  const primary = candidates.find(a => a.type === 'camping' && (a as CampingSpot).isPrimary !== false);
  const chosen = primary ?? candidates[0];
  return { name: chosen.name, isCamping: chosen.type === 'camping' };
}

const ACTIVITY_EMOJIS: Partial<Record<ActivityType, string>> = {
  trail: '🥾', restaurant: '🍽️', park: '🏞️', activity: '🎡', scenic: '🌄',
};

// ─── Props ───────────────────────────────────────────────────────────────────
interface MobileDayCardProps {
  onExpand: () => void;
  mode: 'all' | 'remaining';
  onModeChange: (mode: 'all' | 'remaining') => void;
  onCenterGPS: () => void;
  hasGPS: boolean;
}

const SWIPE_THRESHOLD = 48; // px horizontal movement to trigger day change

// ─── Component ───────────────────────────────────────────────────────────────
export default function MobileDayCard({ onExpand, mode, onModeChange, onCenterGPS, hasGPS }: MobileDayCardProps) {
  const { trip, selectedDay, setSelectedDay } = useTrip();

  // Horizontal swipe state (refs — no re-renders)
  const swipeStartX = useRef(0);
  const swipeStartY = useRef(0);
  const swipeDeltaX = useRef(0);
  const swipeActive = useRef(false);

  if (!trip || !trip.days.length) {
    return <div className="px-4 py-3 text-xs text-gray-400 italic">No days planned yet.</div>;
  }

  const activeDay = trip.days.find(d => d.dayNumber === selectedDay) ?? trip.days[0];
  const activeDayIndex = trip.days.findIndex(d => d.dayNumber === activeDay.dayNumber);
  const prevDay = activeDayIndex > 0 ? trip.days[activeDayIndex - 1] : null;
  const nextDay = activeDayIndex < trip.days.length - 1 ? trip.days[activeDayIndex + 1] : null;

  const formatDayHeader = (day: Day): string => {
    if (!day.date) return `DAY ${day.dayNumber}`;
    const d = new Date(day.date);
    if (isNaN(d.getTime())) return `DAY ${day.dayNumber}`;
    const weekday = d.toLocaleDateString('en-US', { weekday: 'short' });
    const month = d.toLocaleDateString('en-US', { month: 'short' });
    const date = d.getDate().toString().padStart(2, '0');
    return `DAY ${day.dayNumber} · ${weekday} ${month} ${date}`;
  };

  const navigateTo = (day: Day) => {
    setSelectedDay(day.dayNumber);
    window.dispatchEvent(new CustomEvent('mobile-day-change', { detail: { dayNumber: day.dayNumber } }));
  };

  // Swipe handlers — horizontal only; let vertical pass through to sheet
  const onSwipeTouchStart = (e: React.TouchEvent) => {
    swipeStartX.current = e.touches[0].clientX;
    swipeStartY.current = e.touches[0].clientY;
    swipeDeltaX.current = 0;
    swipeActive.current = true;
  };

  const onSwipeTouchMove = (e: React.TouchEvent) => {
    if (!swipeActive.current) return;
    const dx = e.touches[0].clientX - swipeStartX.current;
    const dy = e.touches[0].clientY - swipeStartY.current;
    swipeDeltaX.current = dx;
    // If primarily vertical → hand off to sheet, don't interfere
    if (Math.abs(dy) > Math.abs(dx) + 10) {
      swipeActive.current = false;
    } else if (Math.abs(dx) > 8) {
      // Primarily horizontal — stop the sheet from also handling it
      e.stopPropagation();
    }
  };

  const onSwipeTouchEnd = (e: React.TouchEvent) => {
    if (!swipeActive.current) return;
    swipeActive.current = false;
    const dx = swipeDeltaX.current;
    if (dx < -SWIPE_THRESHOLD && nextDay) {
      e.stopPropagation();
      navigateTo(nextDay);
    } else if (dx > SWIPE_THRESHOLD && prevDay) {
      e.stopPropagation();
      navigateTo(prevDay);
    }
  };

  // Derive display data
  const cityLabel = getDerivedLabel(activeDay);
  const lodging = getLodgingInfo(activeDay);
  const lodgingActivityId = activeDay.activities.find(
    a => !a.isContinuingStay && (a.type === 'hotel' || a.type === 'camping')
  )?.id ?? activeDay.activities.find(
    a => a.isContinuingStay && (a.type === 'hotel' || a.type === 'camping')
  )?.id;
  const chipActivities = activeDay.activities
    .filter(a => a.type !== 'driving' && a.id !== lodgingActivityId && !a.isContinuingStay)
    .slice(0, 2);
  const activeColor = getDayColor(activeDayIndex);

  // Drive info
  const drivingActs = (activeDay.activities ?? [])
    .filter(a => a.type === 'driving' && !a.isContinuingStay) as DrivingActivity[];
  const totalDriveHours = drivingActs.reduce((sum, d) => sum + (d.estimatedDriveHours ?? 0), 0);
  const routeLabel = (() => {
    if (drivingActs.length === 0) return '';
    const first = drivingActs[0];
    const from = first.startLocation?.name ?? '';
    const to = first.endLocation?.name ?? '';
    if (from && to) return `${from} → ${to}`;
    if (to) return `→ ${to}`;
    return '';
  })();
  const driveTimeStr = (() => {
    if (totalDriveHours <= 0) return '';
    const h = Math.floor(totalDriveHours);
    const m = Math.round((totalDriveHours - h) * 60);
    return h > 0 && m > 0 ? `${h}h ${m}m` : h > 0 ? `${h}h` : `${m}m`;
  })();

  return (
    <div className="flex flex-col select-none h-full">
      {/* ── Mode toggle strip ─────────────────────────────────────────────── */}
      <div className="flex items-center gap-1.5 px-3 border-b border-white/30 flex-shrink-0" style={{ minHeight: 40 }}>
        <button
          onClick={() => onModeChange('all')}
          className={`px-3 py-2 rounded-full text-xs font-semibold transition-colors min-h-[36px] ${
            mode === 'all' ? 'bg-orange-500 text-white' : 'text-gray-600 hover:bg-white/50'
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
              ? 'text-gray-600 hover:bg-white/50'
              : 'text-gray-400 cursor-not-allowed opacity-50'
          }`}
          title={!hasGPS ? 'Enable location to use' : undefined}
        >
          {!hasGPS ? '🔒 Remaining' : 'Remaining'}
        </button>
        <div className="flex-1" />

        {/* Day position dots */}
        <div className="flex items-center gap-0.5 mr-1">
          {trip.days.map((d, i) => (
            <div
              key={d.dayNumber}
              onClick={() => setSelectedDay(d.dayNumber)}
              className="cursor-pointer transition-all"
              style={{
                width: i === activeDayIndex ? 12 : 5,
                height: 5,
                borderRadius: 99,
                background: i === activeDayIndex ? activeColor : '#d1d5db',
              }}
            />
          ))}
        </div>

        <button
          onClick={() => hasGPS && onCenterGPS()}
          disabled={!hasGPS}
          className={`px-2 py-2 rounded-full text-base transition-colors min-h-[36px] min-w-[36px] flex items-center justify-center ${
            hasGPS ? 'text-gray-600 hover:bg-white/50' : 'text-gray-400 cursor-not-allowed opacity-50'
          }`}
          title={hasGPS ? 'Center on your location' : 'Enable location to use'}
          aria-label="Center map on your location"
        >
          ◉
        </button>
      </div>

      {/* ── Main card body — swipeable ────────────────────────────────────── */}
      <div
        className="flex-1 mx-2 my-1.5 rounded-2xl overflow-hidden cursor-pointer"
        style={{
          background: `linear-gradient(135deg, rgba(255,255,255,0.88) 0%, rgba(248,250,252,0.82) 100%)`,
          backdropFilter: 'blur(20px) saturate(160%)',
          WebkitBackdropFilter: 'blur(20px) saturate(160%)',
          border: `1px solid rgba(255,255,255,0.6)`,
          boxShadow: `0 4px 24px rgba(0,0,0,0.10), 0 1px 0 rgba(255,255,255,0.8) inset, 0 2px 12px ${activeColor}28`,
        }}
        onClick={onExpand}
        onTouchStart={onSwipeTouchStart}
        onTouchMove={onSwipeTouchMove}
        onTouchEnd={onSwipeTouchEnd}
        role="button"
        aria-label="Open day detail"
      >
        {/* Top color accent */}
        <div style={{ height: 3, background: `linear-gradient(90deg, ${activeColor}, ${activeColor}99)` }} />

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
          <p className="text-xl font-bold leading-tight truncate mb-1.5" style={{ color: '#0f172a' }}>
            {cityLabel || <span className="text-gray-300 italic font-normal text-base">Set location</span>}
          </p>

          {/* Lodging pill */}
          {lodging ? (
            <div className="inline-flex items-center gap-1 text-xs text-indigo-700 rounded-full px-2 py-0.5 mb-1.5 max-w-full"
              style={{ background: 'rgba(99,102,241,0.10)', border: '1px solid rgba(99,102,241,0.18)' }}>
              <span className="flex-shrink-0">{lodging.isCamping ? '⛺' : '🏨'}</span>
              <span className="truncate font-medium">Staying At: {lodging.name}</span>
            </div>
          ) : (
            <div className="inline-flex items-center gap-1 text-xs text-red-600 rounded-full px-2 py-0.5 mb-1.5"
              style={{ background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.20)' }}>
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
                  className="inline-flex items-center gap-0.5 text-xs rounded-full px-2 py-0.5"
                  style={{ background: 'rgba(0,0,0,0.06)', color: '#374151' }}
                >
                  <span>{ACTIVITY_EMOJIS[a.type as ActivityType] ?? '📍'}</span>
                  <span className="truncate max-w-[100px]">{a.name}</span>
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Swipe hint: prev / next day name in small ghost text */}
      <div className="flex justify-between px-4 pb-0.5 flex-shrink-0" style={{ minHeight: 16 }}>
        <span className="text-xs text-gray-300 truncate max-w-[40%]">
          {prevDay ? `‹ ${getDerivedLabel(prevDay) || `Day ${prevDay.dayNumber}`}` : ''}
        </span>
        <span className="text-xs text-gray-300 truncate max-w-[40%] text-right">
          {nextDay ? `${getDerivedLabel(nextDay) || `Day ${nextDay.dayNumber}`} ›` : ''}
        </span>
      </div>
    </div>
  );
}
