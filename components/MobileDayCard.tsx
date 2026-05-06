'use client';

import { useRef } from 'react';
import { Day, DrivingActivity, CampingSpot, ActivityType } from '@/types';
import { useTrip } from '@/lib/store';

const DAY_COLORS = [
  '#2563eb', '#7c3aed', '#0891b2', '#d97706',
  '#db2777', '#0f766e', '#4f46e5', '#b45309',
  '#be185d', '#0e7490',
];

function getDayColor(i: number) {
  return DAY_COLORS[((i % DAY_COLORS.length) + DAY_COLORS.length) % DAY_COLORS.length];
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

function getLodgingInfo(day: Day): { name: string; isCamping: boolean } | null {
  const cont = day.activities.find(a => a.isContinuingStay && (a.type === 'hotel' || a.type === 'camping'));
  if (cont) return { name: cont.name, isCamping: cont.type === 'camping' };
  const cands = day.activities.filter(a => !a.isContinuingStay && (a.type === 'hotel' || a.type === 'camping'));
  if (!cands.length) return null;
  const primary = cands.find(a => a.type === 'camping' && (a as CampingSpot).isPrimary !== false);
  const chosen = primary ?? cands[0];
  return { name: chosen.name, isCamping: chosen.type === 'camping' };
}

const ACTIVITY_EMOJIS: Partial<Record<ActivityType, string>> = {
  trail: '🥾', restaurant: '🍽️', park: '🏞️', activity: '🎡', scenic: '🌄',
};

const SWIPE_THRESHOLD = 48;

interface MobileDayCardProps {
  onExpand: () => void;
  mode: 'all' | 'remaining';
  onModeChange: (mode: 'all' | 'remaining') => void;
  onCenterGPS: () => void;
  hasGPS: boolean;
}

export default function MobileDayCard({ onExpand, mode, onModeChange, onCenterGPS, hasGPS }: MobileDayCardProps) {
  const { trip, selectedDay, setSelectedDay } = useTrip();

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
  const activeColor = getDayColor(activeDayIndex);

  const formatDate = (day: Day): string => {
    if (!day.date) return '';
    const d = new Date(day.date);
    if (isNaN(d.getTime())) return '';
    return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: '2-digit' });
  };

  const navigateTo = (day: Day) => {
    setSelectedDay(day.dayNumber);
    window.dispatchEvent(new CustomEvent('mobile-day-change', { detail: { dayNumber: day.dayNumber } }));
  };

  const onSwipeStart = (e: React.TouchEvent) => {
    swipeStartX.current = e.touches[0].clientX;
    swipeStartY.current = e.touches[0].clientY;
    swipeDeltaX.current = 0;
    swipeActive.current = true;
  };
  const onSwipeMove = (e: React.TouchEvent) => {
    if (!swipeActive.current) return;
    const dx = e.touches[0].clientX - swipeStartX.current;
    const dy = e.touches[0].clientY - swipeStartY.current;
    swipeDeltaX.current = dx;
    if (Math.abs(dy) > Math.abs(dx) + 10) { swipeActive.current = false; }
    else if (Math.abs(dx) > 8) { e.stopPropagation(); }
  };
  const onSwipeEnd = (e: React.TouchEvent) => {
    if (!swipeActive.current) return;
    swipeActive.current = false;
    const dx = swipeDeltaX.current;
    if (dx < -SWIPE_THRESHOLD && nextDay) { e.stopPropagation(); navigateTo(nextDay); }
    else if (dx > SWIPE_THRESHOLD && prevDay) { e.stopPropagation(); navigateTo(prevDay); }
  };

  // Drive info
  const drivingActs = (activeDay.activities ?? []).filter(a => a.type === 'driving' && !a.isContinuingStay) as DrivingActivity[];
  const totalHours = drivingActs.reduce((s, d) => s + (d.estimatedDriveHours ?? 0), 0);
  const routeLabel = (() => {
    if (!drivingActs.length) return '';
    const f = drivingActs[0];
    const from = f.startLocation?.name ?? '';
    const to = f.endLocation?.name ?? '';
    return from && to ? `${from} → ${to}` : to ? `→ ${to}` : '';
  })();
  const driveTime = (() => {
    if (totalHours <= 0) return '';
    const h = Math.floor(totalHours), m = Math.round((totalHours - h) * 60);
    return h > 0 && m > 0 ? `${h}h ${m}m` : h > 0 ? `${h}h` : `${m}m`;
  })();

  const cityLabel = getDerivedLabel(activeDay);
  const lodging = getLodgingInfo(activeDay);
  const lodgingId = activeDay.activities.find(a => !a.isContinuingStay && (a.type === 'hotel' || a.type === 'camping'))?.id
    ?? activeDay.activities.find(a => a.isContinuingStay && (a.type === 'hotel' || a.type === 'camping'))?.id;
  const chips = activeDay.activities.filter(a => a.type !== 'driving' && a.id !== lodgingId && !a.isContinuingStay).slice(0, 2);

  return (
    <div className="flex flex-col select-none h-full">

      {/* ── Thin control bar ─────────────────────────────────────────────── */}
      <div className="flex items-center gap-1 px-2 flex-shrink-0 border-b"
        style={{ height: 30, borderColor: 'rgba(0,0,0,0.06)' }}>

        {/* All / Remaining */}
        <button onClick={() => onModeChange('all')}
          className={`px-2 rounded-full text-xs font-semibold transition-colors ${mode === 'all' ? 'bg-orange-500 text-white' : 'text-gray-500 hover:bg-white/50'}`}
          style={{ height: 22 }}>
          All
        </button>
        <button onClick={() => hasGPS && onModeChange('remaining')} disabled={!hasGPS}
          className={`px-2 rounded-full text-xs font-semibold transition-colors ${mode === 'remaining' && hasGPS ? 'bg-orange-500 text-white' : hasGPS ? 'text-gray-500 hover:bg-white/50' : 'text-gray-300 cursor-not-allowed'}`}
          style={{ height: 22 }}
          title={!hasGPS ? 'Enable location to use' : undefined}>
          {!hasGPS ? '🔒 ' : ''}Rem.
        </button>

        {/* Day position dots — center */}
        <div className="flex items-center gap-0.5 flex-1 justify-center overflow-hidden px-1">
          {trip.days.map((d, i) => (
            <div key={d.dayNumber} onClick={() => setSelectedDay(d.dayNumber)}
              className="cursor-pointer flex-shrink-0 transition-all"
              style={{
                width: i === activeDayIndex ? 12 : 4, height: 4,
                borderRadius: 99,
                background: i === activeDayIndex ? activeColor : 'rgba(0,0,0,0.15)',
              }} />
          ))}
        </div>

        {/* Layers button */}
        <button
          onClick={() => window.dispatchEvent(new CustomEvent('mobile-toggle-layer-panel'))}
          className="text-gray-500 hover:text-gray-700 transition-colors flex items-center justify-center"
          style={{ width: 26, height: 26, fontSize: 15 }}
          aria-label="Map layers">
          ⊞
        </button>

        {/* GPS */}
        <button onClick={() => hasGPS && onCenterGPS()} disabled={!hasGPS}
          className={`flex items-center justify-center transition-colors ${hasGPS ? 'text-gray-500 hover:text-gray-700' : 'text-gray-300 cursor-not-allowed'}`}
          style={{ width: 26, height: 26, fontSize: 15 }}
          aria-label="Center on your location">
          ◉
        </button>
      </div>

      {/* ── Swipeable day card ────────────────────────────────────────────── */}
      <div className="flex-1 mx-2 mt-1.5 mb-0 rounded-2xl overflow-hidden cursor-pointer"
        style={{
          background: 'linear-gradient(135deg, rgba(255,255,255,0.88) 0%, rgba(248,250,252,0.82) 100%)',
          backdropFilter: 'blur(20px) saturate(160%)',
          WebkitBackdropFilter: 'blur(20px) saturate(160%)',
          border: `1px solid rgba(255,255,255,0.6)`,
          boxShadow: `0 4px 24px rgba(0,0,0,0.10), 0 1px 0 rgba(255,255,255,0.8) inset, 0 2px 12px ${activeColor}28`,
        }}
        onClick={onExpand}
        onTouchStart={onSwipeStart}
        onTouchMove={onSwipeMove}
        onTouchEnd={onSwipeEnd}
        role="button" aria-label="Open day detail">

        {/* Top color accent */}
        <div style={{ height: 3, background: `linear-gradient(90deg, ${activeColor}, ${activeColor}99)` }} />

        <div className="px-3 pt-2 pb-2">
          {/* Date + drive time */}
          <div className="flex items-center justify-between mb-0.5">
            <p className="text-xs font-bold tracking-widest uppercase" style={{ color: activeColor }}>
              {formatDate(activeDay)}
            </p>
            {driveTime && (
              <span className="text-xs font-semibold whitespace-nowrap ml-2 flex-shrink-0" style={{ color: activeColor }}>
                🚗 {driveTime}
              </span>
            )}
          </div>

          {/* City name */}
          <p className="text-xl font-bold leading-tight truncate mb-0.5" style={{ color: '#0f172a' }}>
            {cityLabel || <span className="text-gray-300 italic font-normal text-base">Set location</span>}
          </p>

          {/* Route label */}
          {routeLabel && (
            <p className="text-xs text-gray-400 truncate mb-1" style={{ fontWeight: 500 }}>
              {routeLabel}
            </p>
          )}

          {/* Lodging pill */}
          {lodging ? (
            <div className="inline-flex items-center gap-1 text-xs text-indigo-700 rounded-full px-2 py-0.5 mb-1 max-w-full"
              style={{ background: 'rgba(99,102,241,0.10)', border: '1px solid rgba(99,102,241,0.18)' }}>
              <span className="flex-shrink-0">{lodging.isCamping ? '⛺' : '🏨'}</span>
              <span className="truncate font-medium">Staying At: {lodging.name}</span>
            </div>
          ) : (
            <div className="inline-flex items-center gap-1 text-xs text-red-600 rounded-full px-2 py-0.5 mb-1"
              style={{ background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.20)' }}>
              <span>🏕️</span><span className="font-bold tracking-wide">MISSING LODGING</span>
            </div>
          )}

          {/* Activity chips */}
          {chips.length > 0 && (
            <div className="flex gap-1 flex-wrap">
              {chips.map(a => (
                <span key={a.id} className="inline-flex items-center gap-0.5 text-xs rounded-full px-2 py-0.5"
                  style={{ background: 'rgba(0,0,0,0.06)', color: '#374151' }}>
                  <span>{ACTIVITY_EMOJIS[a.type as ActivityType] ?? '📍'}</span>
                  <span className="truncate max-w-[100px]">{a.name}</span>
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Swipe hints */}
      <div className="flex justify-between px-3 pb-0.5 flex-shrink-0" style={{ minHeight: 14 }}>
        <span className="text-xs truncate max-w-[40%]" style={{ color: 'rgba(0,0,0,0.22)' }}>
          {prevDay ? `‹ ${getDerivedLabel(prevDay) || formatDate(prevDay) || '…'}` : ''}
        </span>
        <span className="text-xs truncate max-w-[40%] text-right" style={{ color: 'rgba(0,0,0,0.22)' }}>
          {nextDay ? `${getDerivedLabel(nextDay) || formatDate(nextDay) || '…'} ›` : ''}
        </span>
      </div>
    </div>
  );
}
