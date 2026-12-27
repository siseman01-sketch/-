import { useCallback, useEffect, useState } from 'react';
import { RefreshCw, CheckCircle2, AlertTriangle, ShieldCheck } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { auth } from '../../lib/firebase';
import {
  fetchAutomationAuditLogs,
  fetchAutomationSettings,
  saveAutomationSettings,
} from '../../lib/dbPhase4';
import { DEFAULT_AUTOMATION_SETTINGS } from '../../lib/phase4Constants';
import type {
  AutomationAuditLogRecord,
  AutomationSettings,
  IntegrationStatusItem,
} from '../../lib/phase4Types';

const SWITCH_ITEMS: Array<{
  key: keyof Omit<AutomationSettings, 'updatedByUid' | 'updatedAt'>;
  labelEn: string;
  labelAm: string;
  descEn: string;
}> = [
  {
    key: 'aiMatching',
    labelEn: 'AI Worker Matching Assistant',
    labelAm: 'የAI ሠራተኛ ማዛመጃ',
    descEn: 'Enables 10-criteria candidate scoring (0–100) with rule-based fallback. Never auto-hires or rejects.',
  },
  {
    key: 'recruitmentReminders',
    labelEn: 'Recruitment Workflow Reminders',
    labelAm: 'የምልመላ ሂደት ማስታወሻዎች',
    descEn: 'Flags overdue pipeline stages, pending interviews, and missing documents.',
  },
  {
    key: 'socialDraftGeneration',
    labelEn: 'Social Media Draft Generation',
    labelAm: 'የማህበራዊ ሚዲያ ረቂቅ ዝግጅት',
    descEn: 'Generates EN/AM drafts from services or campaigns. Requires admin approval before publishing.',
  },
  {
    key: 'socialPublishingIntegration',
    labelEn: 'External Social Publishing',
    labelAm: 'ውጫዊ ማህበራዊ ሚዲያ ህትመት',
    descEn: 'Allows approved posts to be sent when platform API tokens are configured server-side.',
  },
  {
    key: 'whatsappIntegration',
    labelEn: 'WhatsApp Business Integration',
    labelAm: 'የዋትስአፕ ቢዝነስ ትስስር',
    descEn: 'Runs official WhatsApp Cloud API when configured, or clearly labelled Demo Mode otherwise.',
  },
  {
    key: 'crmReminders',
    labelEn: 'CRM Follow-up Reminders',
    labelAm: 'የCRM ክትትል ማስታወሻዎች',
    descEn: 'Highlights upcoming and overdue client follow-ups inside the CRM module.',
  },
  {
    key: 'referralProgram',
    labelEn: 'Referral & Loyalty Program',
    labelAm: 'የማስተዋወቂያና ሽልማት ፕሮግራም',
    descEn: 'Enables referral codes and tracking. ETB rewards always require manual admin approval.',
  },
  {
    key: 'branchManagement',
    labelEn: 'Multi-Branch Operations',
    labelAm: 'የቅርንጫፍ አስተዳደር',
    descEn: 'Enables branch-scoped RBAC views once real branches are created by Super Admin.',
  },
  {
    key: 'automatedAnalyticsReports',
    labelEn: 'Automated Analytics Rollups',
    labelAm: 'ራስ-ሰር የትንታኔ ሪፖርቶች',
    descEn: 'Computes live KPI summaries and exportable CSV reports from real database records.',
  },
];

export function AutomationSettingsTab() {
  const { lang } = useApp();
  const isAm = lang === 'am';

  const [settings, setSettings] = useState<AutomationSettings>(DEFAULT_AUTOMATION_SETTINGS);
  const [integrations, setIntegrations] = useState<IntegrationStatusItem[]>([]);
  const [logs, setLogs] = useState<AutomationAuditLogRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [s, l] = await Promise.all([
        fetchAutomationSettings(),
        fetchAutomationAuditLogs(30).catch(() => []),
      ]);
      setSettings(s);
      setLogs(l);

      const user = auth.currentUser;
      if (user) {
        const token = await user.getIdToken();
        const resp = await fetch('/api/automation/integrations', {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (resp.ok) {
          const data = (await resp.json()) as { integrations?: IntegrationStatusItem[] };
          setIntegrations(data.integrations || []);
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load automation settings.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleSave = async () => {
    setSaving(true);
    setMsg('');
    setError('');
    try {
      await saveAutomationSettings(settings);
      setMsg(
        isAm
          ? 'የአውቶሜሽን ቅንብሮች ተቀምጠዋል። የቀድሞ መረጃዎች በሙሉ ተጠብቀዋል።'
          : 'Automation switches saved. Existing historical records are always preserved.',
      );
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save automation settings.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-[#0B1D3A]">
            {isAm ? 'የአውቶሜሽን ቅንብሮች ማዕከል' : 'Automation Settings Center'}
          </h2>
          <p className="text-xs text-slate-600 mt-0.5">
            {isAm
              ? 'ማንኛውንም አገልግሎት በነፃነት ያብሩ ወይም ያጥፉ። ማጥፋት አዲስ ድርጊቶችን ያቆማል፤ የቆዩ መዝገቦችን አያጠፋም።'
              : 'Independently enable or pause Phase 4 modules. Disabling pauses new automated actions while preserving historical data.'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={loadAll}
            disabled={loading}
            className="px-3 py-2 text-xs font-semibold border border-slate-300 bg-white rounded-md inline-flex items-center gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            {isAm ? 'አድስ' : 'Refresh'}
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="px-4 py-2 text-xs font-semibold bg-[#0B1D3A] text-white rounded-md hover:bg-[#16315B] disabled:opacity-60"
          >
            {saving ? (isAm ? 'በማስቀመጥ ላይ...' : 'Saving...') : isAm ? 'ቅንብሮችን አስቀምጥ' : 'Save Switches'}
          </button>
        </div>
      </div>

      {msg && (
        <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{msg}</span>
        </div>
      )}
      {error && (
        <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800" role="alert">
          {error}
        </div>
      )}

      {/* 9 Independent Feature Toggles */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {SWITCH_ITEMS.map((item) => {
          const checked = Boolean(settings[item.key]);
          return (
            <label
              key={item.key}
              className="bg-white border border-slate-200 rounded-xl p-4 flex items-start justify-between gap-3 cursor-pointer hover:border-[#0B1D3A]/40 transition-colors"
            >
              <div className="space-y-1">
                <p className="text-sm font-semibold text-[#0B1D3A]">
                  {isAm ? item.labelAm : item.labelEn}
                </p>
                <p className="text-xs text-slate-600 leading-relaxed">{item.descEn}</p>
              </div>
              <input
                type="checkbox"
                checked={checked}
                onChange={(e) =>
                  setSettings((prev) => ({ ...prev, [item.key]: e.target.checked }))
                }
                className="mt-1 w-4 h-4 rounded border-slate-300 text-[#0B1D3A] shrink-0"
              />
            </label>
          );
        })}
      </div>

      {/* Honest Server-Side Integration Status */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-[#9C751D]" />
          <h3 className="text-sm font-semibold text-[#0B1D3A]">
            {isAm ? 'የውጫዊ ትስስር ሁኔታ (ከሰርቨር)' : 'Server-Side Integration Readiness (No Secrets Exposed)'}
          </h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {integrations.length === 0 ? (
            <p className="text-xs text-slate-500 col-span-full">
              {isAm ? 'ሁኔታውን ለማየት እንደገና ይጫኑ።' : 'Integration statuses load for verified administrators.'}
            </p>
          ) : (
            integrations.map((intg) => (
              <div key={intg.id} className="border border-slate-200 rounded-lg p-3.5 space-y-1.5 bg-[#F7F8FA]">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#0B1D3A]">{intg.label}</span>
                  <span
                    className={`text-[10px] font-semibold px-2 py-0.5 rounded ${
                      intg.statusLabel === 'Active'
                        ? 'bg-emerald-100 text-emerald-800'
                        : intg.statusLabel === 'Fallback Ready'
                          ? 'bg-amber-100 text-amber-900'
                          : 'bg-slate-200 text-slate-700'
                    }`}
                  >
                    {intg.statusLabel}
                  </span>
                </div>
                <p className="text-[11px] text-slate-600 leading-relaxed">{intg.note}</p>
                {intg.missingEnvVars.length > 0 && (
                  <p className="text-[10px] text-slate-500 font-mono">
                    Missing: {intg.missingEnvVars.join(', ')}
                  </p>
                )}
              </div>
            ))
          )}
        </div>
        <p className="text-[11px] text-slate-500 flex items-start gap-1.5">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-600" />
          <span>
            Unconfigured external integrations never appear active and never fake live delivery or publishing.
          </span>
        </p>
      </div>

      {/* Immutable Audit Trail */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
        <div className="px-5 py-3.5 border-b border-slate-200">
          <h3 className="text-sm font-semibold text-[#0B1D3A]">
            {isAm ? 'የቅርብ ጊዜ የአውቶሜሽን ኦዲት መዝገብ' : 'Recent Automation Audit Log (Immutable)'}
          </h3>
        </div>
        <table className="w-full text-xs text-left">
          <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
            <tr>
              <th className="py-2.5 px-4">Module</th>
              <th className="py-2.5 px-4">Action</th>
              <th className="py-2.5 px-4">Actor</th>
              <th className="py-2.5 px-4">Details</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {logs.length === 0 ? (
              <tr>
                <td colSpan={4} className="py-6 px-4 text-center text-slate-500">
                  No Phase 4 audit actions logged yet.
                </td>
              </tr>
            ) : (
              logs.map((l) => (
                <tr key={l.id}>
                  <td className="py-2.5 px-4 font-semibold text-[#0B1D3A] capitalize">{l.module.replace('_', ' ')}</td>
                  <td className="py-2.5 px-4 font-mono text-[11px]">{l.action}</td>
                  <td className="py-2.5 px-4 text-slate-600">{l.actorEmail || l.actorUid.slice(0, 10)}</td>
                  <td className="py-2.5 px-4 text-slate-600">{l.details}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
