import { useEffect, useState } from 'react';
import { WifiOff } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';

export function ConnectionBanner() {
  const { lang } = useApp();
  const [online, setOnline] = useState(
    typeof navigator === 'undefined' ? true : navigator.onLine,
  );

  useEffect(() => {
    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  if (online) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="bg-amber-600 text-white text-xs font-medium px-4 py-2 flex items-center justify-center gap-2"
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>
        {lang === 'am'
          ? 'ኢንተርኔት ተቋርጧል። ግንኙነት ሲመለስ መረጃዎች በራስ-ሰር ይዘመናሉ።'
          : 'You appear to be offline. Changes will resume once your connection returns.'}
      </span>
    </div>
  );
}
