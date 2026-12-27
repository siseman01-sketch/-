import { Bell, CheckCheck } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { markAllNotificationsRead, markNotificationRead } from '../lib/dbPhase2';
import type { AppRoute, NotificationRecord } from '../lib/types';

interface NotificationsPanelProps {
  items: NotificationRecord[];
  onRefresh: () => void;
}

export function NotificationsPanel({ items, onRefresh }: NotificationsPanelProps) {
  const { lang, navigate } = useApp();
  const isAm = lang === 'am';
  const unreadCount = items.filter((n) => !n.isRead).length;

  const handleMarkOne = async (item: NotificationRecord) => {
    if (item.id && !item.isRead) {
      await markNotificationRead(item.id);
      onRefresh();
    }
    if (item.linkRoute && item.linkRoute.startsWith('/')) {
      navigate(item.linkRoute as AppRoute);
    }
  };

  const handleMarkAll = async () => {
    await markAllNotificationsRead(items);
    onRefresh();
  };

  if (items.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-2">
        <Bell className="w-8 h-8 text-slate-400 mx-auto" />
        <h3 className="text-base font-semibold text-[#0B1D3A]">
          {isAm ? 'ምንም ማሳወቂያ የለም' : 'No Notifications Yet'}
        </h3>
        <p className="text-sm text-slate-600">
          {isAm
            ? 'የቅጥር ጥያቄዎች፣ ቃለ-መጠይቆች እና አዲስ መልዕክቶች እዚህ ይታያሉ።'
            : 'Updates about hiring requests, interviews, messages, and profile approvals will appear here.'}
        </p>
      </div>
    );
  }

  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-4">
        <p className="text-sm font-semibold text-[#0B1D3A] tabular-nums">
          {isAm ? `ማሳወቂያዎች (${unreadCount} ያልተነበቡ)` : `Notifications (${unreadCount} unread)`}
        </p>
        {unreadCount > 0 && (
          <button
            type="button"
            onClick={handleMarkAll}
            className="text-xs font-semibold text-[#0B1D3A] hover:text-[#9C751D] inline-flex items-center gap-1.5"
          >
            <CheckCheck className="w-4 h-4" />
            <span>{isAm ? 'ሁሉንም አንብቤያለሁ' : 'Mark all read'}</span>
          </button>
        )}
      </div>

      <div className="divide-y divide-slate-100">
        {items.map((n) => (
          <button
            key={n.id}
            type="button"
            onClick={() => handleMarkOne(n)}
            className={`w-full text-left px-5 py-4 transition-colors hover:bg-slate-50 ${
              n.isRead ? 'bg-white' : 'bg-[#F7F8FA]'
            }`}
          >
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1">
                <p className="text-sm font-semibold text-[#0B1D3A]">
                  {isAm ? n.titleAm : n.titleEn}
                </p>
                <p className="text-xs text-slate-600 leading-relaxed">
                  {isAm ? n.bodyAm : n.bodyEn}
                </p>
              </div>
              {!n.isRead && (
                <span className="text-[11px] font-semibold text-[#9C751D] shrink-0">
                  {isAm ? 'አዲስ' : 'New'}
                </span>
              )}
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
