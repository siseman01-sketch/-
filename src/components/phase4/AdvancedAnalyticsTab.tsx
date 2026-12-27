import { useMemo, useState } from 'react';
import { BarChart3, Download } from 'lucide-react';
import { buildCsvDocument } from '../../lib/phase4Logic';
import { downloadTextFile } from '../../lib/network';
import type {
  HiringRequestRecord,
  InterviewScheduleRecord,
  UserAccount,
  WorkerProfilePrivate,
} from '../../lib/types';

interface AdvancedAnalyticsTabProps {
  users: UserAccount[];
  profiles: WorkerProfilePrivate[];
  requests: HiringRequestRecord[];
  interviews: InterviewScheduleRecord[];
}

export function AdvancedAnalyticsTab({
  users,
  profiles,
  requests,
  interviews,
}: AdvancedAnalyticsTabProps) {
  const [cityFilter, setCityFilter] = useState('all');
  const [modelFilter, setModelFilter] = useState<'all' | 'maraki_managed' | 'independent'>('all');

  const filteredProfiles = useMemo(
    () =>
      profiles.filter((p) => {
        if (cityFilter !== 'all' && p.city.toLowerCase() !== cityFilter.toLowerCase()) return false;
        if (modelFilter !== 'all' && p.employmentType !== modelFilter) return false;
        return true;
      }),
    [profiles, cityFilter, modelFilter],
  );

  const filteredRequests = useMemo(
    () =>
      requests.filter((r) => {
        if (cityFilter !== 'all' && !r.workLocation.toLowerCase().includes(cityFilter.toLowerCase())) return false;
        if (modelFilter !== 'all' && r.workerType !== modelFilter) return false;
        return true;
      }),
    [requests, cityFilter, modelFilter],
  );

  const cities = useMemo(() => {
    const set = new Set<string>(['Addis Ababa']);
    profiles.forEach((p) => set.add(p.city));
    return Array.from(set);
  }, [profiles]);

  const approvedWorkers = filteredProfiles.filter((p) => p.approvalStatus === 'approved').length;
  const managedWorkers = filteredProfiles.filter((p) => p.employmentType === 'maraki_managed').length;
  const independentWorkers = filteredProfiles.filter((p) => p.employmentType === 'independent').length;
  const employersCount = users.filter((u) => u.role === 'employer').length;
  const activeRequests = filteredRequests.filter((r) => !['cancelled', 'rejected', 'completed'].includes(r.status)).length;
  const completedPlacements = filteredRequests.filter((r) => r.status === 'completed').length;
  const pendingInterviews = interviews.filter((i) => ['requested', 'confirmed', 'reschedule_requested'].includes(i.status)).length;
  const conversionRate =
    filteredRequests.length > 0
      ? Math.round((completedPlacements / filteredRequests.length) * 100)
      : 0;

  // Popular categories chart (real counts only)
  const categoryBars = useMemo(() => {
    const map = new Map<string, number>();
    filteredRequests.forEach((r) => {
      map.set(r.serviceCategory, (map.get(r.serviceCategory) || 0) + 1);
    });
    const list = Array.from(map.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);
    const max = Math.max(1, ...list.map((i) => i.count));
    return list.map((i) => ({ ...i, pct: Math.round((i.count / max) * 100) }));
  }, [filteredRequests]);

  // City demand chart (real counts only)
  const cityBars = useMemo(() => {
    const map = new Map<string, number>();
    filteredProfiles.forEach((p) => {
      map.set(p.city, (map.get(p.city) || 0) + 1);
    });
    const list = Array.from(map.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);
    const max = Math.max(1, ...list.map((i) => i.count));
    return list.map((i) => ({ ...i, pct: Math.round((i.count / max) * 100) }));
  }, [filteredProfiles]);

  const handleExport = () => {
    const csv = buildCsvDocument(
      ['Metric', 'Value', 'Source Type'],
      [
        ['Registered Employers', employersCount, 'Confirmed DB Record'],
        ['Registered Workers', filteredProfiles.length, 'Confirmed DB Record'],
        ['Approved Workers', approvedWorkers, 'Confirmed DB Record'],
        ['Maraki-Managed Workers', managedWorkers, 'Confirmed DB Record'],
        ['Independent Workers', independentWorkers, 'Confirmed DB Record'],
        ['Active Hiring Requests', activeRequests, 'Confirmed DB Record'],
        ['Completed Placements', completedPlacements, 'Confirmed DB Record'],
        ['Pending Interviews', pendingInterviews, 'Confirmed DB Record'],
        ['Placement Conversion Rate %', `${conversionRate}%`, 'Derived Estimate'],
      ],
    );
    downloadTextFile('maraki-phase4-analytics.csv', csv);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-[#0B1D3A] inline-flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-[#9C751D]" />
            Advanced Business Analytics
          </h2>
          <p className="text-xs text-slate-600 mt-0.5">
            Real database records only. Confirmed financial figures live inside Payments &amp; Settings. Derived ratios are explicitly labelled as estimates.
          </p>
        </div>
        <button
          type="button"
          onClick={handleExport}
          className="px-3.5 py-2 border border-slate-300 bg-white rounded-md text-xs font-semibold text-[#0B1D3A] inline-flex items-center gap-1.5"
        >
          <Download className="w-3.5 h-3.5" /> Export Analytics CSV
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3 bg-white border border-slate-200 rounded-xl p-4">
        <select
          value={cityFilter}
          onChange={(e) => setCityFilter(e.target.value)}
          className="px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-md"
        >
          <option value="all">All Cities</option>
          {cities.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
        <select
          value={modelFilter}
          onChange={(e) => setModelFilter(e.target.value as 'all' | 'maraki_managed' | 'independent')}
          className="px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-md"
        >
          <option value="all">All Employment Models</option>
          <option value="maraki_managed">Maraki-Managed Only</option>
          <option value="independent">Independent Only</option>
        </select>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Total Employers', value: employersCount, tag: 'Confirmed' },
          { label: 'Approved / Registered Workers', value: `${approvedWorkers} / ${filteredProfiles.length}`, tag: 'Confirmed' },
          { label: 'Managed vs Independent', value: `${managedWorkers} / ${independentWorkers}`, tag: 'Confirmed' },
          { label: 'Active Hiring Requests', value: activeRequests, tag: 'Confirmed' },
          { label: 'Completed Placements', value: completedPlacements, tag: 'Confirmed' },
          { label: 'Pending Interviews', value: pendingInterviews, tag: 'Confirmed' },
          { label: 'Conversion Rate', value: `${conversionRate}%`, tag: 'Estimated' },
          { label: 'Total Requests (Filtered)', value: filteredRequests.length, tag: 'Confirmed' },
        ].map((kpi) => (
          <div key={kpi.label} className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] text-slate-500">{kpi.label}</p>
              <span
                className={`text-[9px] font-semibold px-1.5 py-0.5 rounded ${
                  kpi.tag === 'Confirmed' ? 'bg-emerald-50 text-emerald-800' : 'bg-amber-50 text-amber-800'
                }`}
              >
                {kpi.tag}
              </span>
            </div>
            <p className="text-xl font-bold text-[#0B1D3A] mt-1.5 tabular-nums">{kpi.value}</p>
          </div>
        ))}
      </div>

      {/* Lightweight CSS/Bar Charts (Zero heavy chart libraries for low-bandwidth) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <h3 className="text-sm font-semibold text-[#0B1D3A]">Most Requested Service Categories</h3>
          {categoryBars.length === 0 ? (
            <p className="text-xs text-slate-500">No hiring requests recorded for this filter yet.</p>
          ) : (
            <div className="space-y-2.5">
              {categoryBars.map((b) => (
                <div key={b.name} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="font-medium text-slate-700">{b.name}</span>
                    <span className="font-semibold text-[#0B1D3A] tabular-nums">{b.count}</span>
                  </div>
                  <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div className="h-full bg-[#0B1D3A] rounded-full" style={{ width: `${b.pct}%` }} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <h3 className="text-sm font-semibold text-[#0B1D3A]">Registered Worker Supply by City</h3>
          {cityBars.length === 0 ? (
            <p className="text-xs text-slate-500">No worker profiles recorded for this filter yet.</p>
          ) : (
            <div className="space-y-2.5">
              {cityBars.map((b) => (
                <div key={b.name} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="font-medium text-slate-700">{b.name}</span>
                    <span className="font-semibold text-[#0B1D3A] tabular-nums">{b.count}</span>
                  </div>
                  <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div className="h-full bg-[#C49A3A] rounded-full" style={{ width: `${b.pct}%` }} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
