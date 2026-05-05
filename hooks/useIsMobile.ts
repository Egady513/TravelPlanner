import { useState, useEffect } from 'react';

/**
 * Returns true when the viewport width is less than 768px (mobile breakpoint).
 * Returns false during SSR to avoid hydration mismatches.
 */
export function useIsMobile(): boolean {
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < 768);

    // Set initial value after mount
    check();

    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

  return isMobile;
}
