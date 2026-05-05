'use client';

interface MobileTopBarProps {
  mode: 'all' | 'remaining';
  onModeChange: (mode: 'all' | 'remaining') => void;
  onCenterGPS: () => void;
  hasGPS: boolean;
}

export default function MobileTopBar({ mode, onModeChange, onCenterGPS, hasGPS }: MobileTopBarProps) {
  return (
    <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 flex items-center gap-1.5 bg-white/90 backdrop-blur-sm rounded-full px-2 py-1.5 shadow-lg border border-gray-200">
      {/* All Trip pill */}
      <button
        onClick={() => onModeChange('all')}
        className={`px-3 py-1 rounded-full text-sm font-medium transition-colors ${
          mode === 'all'
            ? 'bg-orange-500 text-white'
            : 'text-gray-600 hover:bg-gray-100'
        }`}
      >
        All Trip
      </button>

      {/* Remaining pill — grayed out without GPS */}
      <div className="relative group">
        <button
          onClick={() => hasGPS && onModeChange('remaining')}
          className={`px-3 py-1 rounded-full text-sm font-medium transition-colors ${
            mode === 'remaining' && hasGPS
              ? 'bg-orange-500 text-white'
              : hasGPS
              ? 'text-gray-600 hover:bg-gray-100'
              : 'text-gray-300 cursor-not-allowed'
          }`}
          disabled={!hasGPS}
          aria-disabled={!hasGPS}
        >
          Remaining
        </button>
        {!hasGPS && (
          <div className="absolute top-full left-1/2 -translate-x-1/2 mt-1.5 px-2 py-1 bg-gray-800 text-white text-xs rounded whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-10">
            Enable location to use
          </div>
        )}
      </div>

      {/* GPS center button */}
      <button
        onClick={() => hasGPS && onCenterGPS()}
        className={`px-2 py-1 rounded-full text-sm transition-colors ${
          hasGPS
            ? 'text-gray-600 hover:bg-gray-100'
            : 'text-gray-300 cursor-not-allowed'
        }`}
        disabled={!hasGPS}
        aria-label="Center map on your location"
        title={hasGPS ? 'Center on your location' : 'Enable location to use'}
      >
        ◉
      </button>
    </div>
  );
}
