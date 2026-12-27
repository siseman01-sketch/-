import { useEffect, useState } from 'react';
import { Bell, CheckCircle2, Mail, MessageSquare, Smartphone } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import {
  DEFAULT_NOTIFICATION_PREFS,
  fetchNotificationPreferences,
  saveNotificationPreferences,
} from '../../lib/dbPhase3';
import type { NotificationPreferencesRecord, NotificationProviderStatus } from '../../lib/phase3Types';

export function NotificationPreferencesPanel() {
  const { lang, user, account, isAdmin } = useApp();
  const isAm = lang === 'am';
  const uid = user?.uid || '';
  const isSuspended = Boolean(account?.suspended) && !isAdmin;

  const [prefs, setPrefs] = useState<Omit<NotificationPreferencesRecord, 'userId' | 'updatedAt'>>(
    DEFAULT_NOTIFICATION_PREFS,
  );
  const [providers, setProviders] = useState<NotificationProviderStatus | null>(null);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  useEffect(() => {
    if (!uid) return;
    fetchNotificationPreferences(uid).then((p) => {
      const { userId: _u, updatedAt: _t, ...rest } = p;
      setPrefs(rest);
    });
    fetch('/api/notifications/providers')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) setProviders(data);
      })
      .catch(() => {});
  }, [uid]);

  const handleSave = async () => {
    setSaving(true);
    setMsg('');
    setErr('');
    try {
      await saveNotificationPreferences(prefs);
      setMsg(isAm ? 'የማሳወቂያ ምርጫዎችዎ ተቀምጠዋል።' : 'Notification preferences saved.');
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Unable to save preferences.');
    } finally {
      setSaving(false);
    }
  };

  const toggle = (key: keyof typeof prefs) => {
    if (key === 'inApp') return; // In-app always stays enabled for security alerts
    setPrefs((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const channels: {
    key: 'inApp' | 'email' | 'sms' | 'push';
    icon: typeof Bell;
    labelEn: string;
    labelAm: string;
    configured: boolean;
  }[] = [
    { key: 'inApp', icon: Bell, labelEn: 'In-App Notifications', labelAm: 'የመተግበሪያ ውስጥ ማሳወቂያዎች', configured: true },
    {
      key: 'email',
      icon: Mail,
      labelEn: 'Email Notifications',
      labelAm: 'የኢሜይል ማሳወቂያዎች',
      configured: Boolean(providers?.email.configured),
    },
    {
      key: 'sms',
      icon: MessageSquare,
      labelEn: 'SMS Notifications',
      labelAm: 'የኤስኤምኤስ (SMS) ማሳወቂያዎች',
      configured: Boolean(providers?.sms.configured),
    },
    {
      key: 'push',
      icon: Smartphone,
      labelEn: 'Push Notifications',
      labelAm: 'የስልክ ፑሽ ማሳወቂያዎች',
      configured: Boolean(providers?.push.configured),
    },
  ];

  const events: { key: keyof typeof prefs; en: string; am: string }[] = [
    { key: 'hiringUpdates', en: 'Hiring request updates', am: 'የቅጥር ጥያቄ ለውጦች' },
    { key: 'interviewReminders', en: 'Interview reminders', am: 'የቃለ-መጠይቅ ማስታወሻዎች' },
    { key: 'paymentAlerts', en: 'Payment confirmations & failures', am: 'የክፍያ ማረጋገጫዎች እና ስህተቶች' },
    { key: 'contractAlerts', en: 'Contract generation & acceptance', am: 'የውል መፈጠር እና መቀበል' },
    { key: 'trainingUpdates', en: 'Training registration & completion', am: 'የስልጠና ምዝገባ እና ማጠናቀቅ' },
    { key: 'reviewAlerts', en: 'Reviews & ratings', am: 'ግምገማዎች እና ደረጃዎች' },
    { key: 'securityAlerts', en: 'Account security alerts', am: 'የመለያ ደህንነት ማንቂያዎች' },
  ];

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
      <div>
        <h3 className="text-base font-semibold text-[#0B1D3A]">
          {isAm ? 'የማሳወቂያ ምርጫዎች' : 'Notification Preferences'}
        </h3>
        <p className="text-xs text-slate-600 mt-1">
          {isAm
            ? 'የውጭ አገልግሎት ሰጪዎች (ኢሜይል/ኤስኤምኤስ/ፑሽ) የአገልጋይ ቁልፎች እስኪገቡ ድረስ እንደ መጠባበቂያ ይቆያሉ።'
            : 'External channels (Email, SMS, Push) activate only once server provider credentials are configured. In-app alerts are always active.'}
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {channels.map((ch) => {
          const Icon = ch.icon;
          const active = prefs[ch.key];
          return (
            <label
              key={ch.key}
              className="flex items-start justify-between gap-3 p-3.5 border border-slate-200 rounded-lg bg-[#F7F8FA] cursor-pointer"
            >
              <div className="flex items-start gap-2.5">
                <Icon className="w-4 h-4 text-[#0B1D3A] mt-0.5 shrink-0" />
                <div>
                  <p className="text-sm font-medium text-[#0B1D3A]">
                    {isAm ? ch.labelAm : ch.labelEn}
                  </p>
                  <p className={`text-[11px] font-medium mt-0.5 ${ch.configured ? 'text-emerald-700' : 'text-[#9C751D]'}`}>
                    {ch.configured
                      ? isAm
                        ? 'ዝግጁ ነው'
                        : 'Active'
                      : isAm
                        ? 'አገልጋይ ውቅር በመጠባበቅ ላይ'
                        : 'Provider Pending'}
                  </p>
                </div>
              </div>
              <input
                type="checkbox"
                checked={active}
                disabled={ch.key === 'inApp'}
                onChange={() => toggle(ch.key)}
                className="mt-1 accent-[#0B1D3A] w-4 h-4"
              />
            </label>
          );
        })}
      </div>

      <div className="border-t border-slate-100 pt-4 space-y-2.5">
        <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
          {isAm ? 'የማሳወቂያ ርዕሶች' : 'Alert Events'}
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {events.map((ev) => (
            <label key={ev.key} className="flex items-center gap-2.5 text-sm text-slate-700 py-1 cursor-pointer">
              <input
                type="checkbox"
                checked={prefs[ev.key]}
                onChange={() => toggle(ev.key)}
                className="accent-[#0B1D3A] w-4 h-4"
              />
              <span>{isAm ? ev.am : ev.en}</span>
            </label>
          ))}
        </div>
      </div>

      {msg && (
        <p className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-2 rounded-md inline-flex items-center gap-1.5">
          <CheckCircle2 className="w-3.5 h-3.5" />
          <span>{msg}</span>
        </p>
      )}
      {err && <p className="text-xs text-red-700 bg-red-50 border border-red-200 px-3 py-2 rounded-md">{err}</p>}

      <div>
        <button
          type="button"
          onClick={handleSave}
          disabled={saving || isSuspended}
          className="px-4 py-2 bg-[#0B1D3A] hover:bg-[#16315B] disabled:opacity-50 text-white text-xs font-semibold rounded-md"
        >
          {saving ? (isAm ? 'በማስቀመጥ ላይ...' : 'Saving...') : isAm ? 'ምርጫዎችን አስቀምጥ' : 'Save Preferences'}
        </button>
      </div>
    </div>
  );
}
