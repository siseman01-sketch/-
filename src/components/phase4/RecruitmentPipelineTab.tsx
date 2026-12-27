import { FormEvent, useCallback, useEffect, useState } from 'react';
import { AlertTriangle, Plus, History } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import {
  createRecruitmentPipeline,
  fetchPipelineActivity,
  fetchRecruitmentPipelines,
  updateRecruitmentPipeline,
} from '../../lib/dbPhase4';
import { RECRUITMENT_STAGES } from '../../lib/phase4Constants';
import { detectDelayedPipelines, validatePipelineTransition } from '../../lib/phase4Logic';
import type { HiringRequestRecord } from '../../lib/types';
import type {
  PipelineActivityRecord,
  RecruitmentPipelineRecord,
  RecruitmentStage,
} from '../../lib/phase4Types';

interface RecruitmentPipelineTabProps {
  requests: HiringRequestRecord[];
}

export function RecruitmentPipelineTab({ requests }: RecruitmentPipelineTabProps) {
  const { lang } = useApp();
  const isAm = lang === 'am';

  const [items, setItems] = useState<RecruitmentPipelineRecord[]>([]);
  const [selectedActivity, setSelectedActivity] = useState<{
    pipelineId: string;
    events: PipelineActivityRecord[];
  } | null>(null);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const [newItem, setNewItem] = useState({
    hiringRequestId: '',
    employerUid: 'manual-admin',
    employerName: '',
    serviceCategory: 'Housekeeper',
    employmentType: 'maraki_managed' as 'maraki_managed' | 'independent',
    locationCity: 'Addis Ababa',
    dueDate: '',
    missingDocsText: '',
  });

  const loadAll = useCallback(async () => {
    setError('');
    try {
      const list = await fetchRecruitmentPipelines();
      setItems(list);
    } catch {
      setError('Could not load recruitment pipelines.');
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const todayIso = new Date().toISOString().slice(0, 10);
  const delayed = detectDelayedPipelines(items, todayIso);
  const delayedIds = new Set(delayed.map((d) => d.id));

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    setMsg('');
    setError('');
    const linked = newItem.hiringRequestId
      ? requests.find((r) => r.id === newItem.hiringRequestId)
      : undefined;
    const employerName = linked?.employerName || newItem.employerName.trim();
    if (!employerName) {
      setError('Enter an employer name or link an existing hiring request.');
      return;
    }
    try {
      await createRecruitmentPipeline({
        hiringRequestId: linked?.id,
        employerUid: linked?.employerUid || newItem.employerUid,
        employerName,
        workerId: linked?.workerId,
        workerName: linked?.workerDisplayName,
        serviceCategory: linked?.serviceCategory || newItem.serviceCategory,
        employmentType: linked?.workerType || newItem.employmentType,
        paymentModel:
          (linked?.workerType || newItem.employmentType) === 'maraki_managed'
            ? 'maraki_collected'
            : 'direct_worker',
        locationCity: newItem.locationCity.trim() || 'Addis Ababa',
        stage: 'job_request_received',
        dueDate: newItem.dueDate || undefined,
        missingDocuments: newItem.missingDocsText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        humanApprovalContract: false,
        humanApprovalPayment: false,
      });
      setNewItem((d) => ({ ...d, hiringRequestId: '', employerName: '', dueDate: '', missingDocsText: '' }));
      setMsg('Pipeline record created at Stage 1.');
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create pipeline item.');
    }
  };

  const handleStageChange = async (item: RecruitmentPipelineRecord, nextStage: RecruitmentStage) => {
    if (!item.id) return;
    setError('');
    setMsg('');
    const check = validatePipelineTransition(item, nextStage);
    if (!check.allowed) {
      setError(check.reason || 'Human approval required before advancing.');
      return;
    }
    try {
      await updateRecruitmentPipeline(
        item.id,
        { stage: nextStage },
        item.stage,
        `Moved from ${item.stage} to ${nextStage}`,
      );
      setMsg(`Updated stage to ${nextStage.replace(/_/g, ' ')}.`);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to advance stage.');
    }
  };

  const handleToggleGate = async (
    item: RecruitmentPipelineRecord,
    field: 'humanApprovalContract' | 'humanApprovalPayment',
  ) => {
    if (!item.id) return;
    const nextVal = !item[field];
    try {
      await updateRecruitmentPipeline(
        item.id,
        { [field]: nextVal },
        item.stage,
        `${field === 'humanApprovalContract' ? 'Contract' : 'Payment'} human approval set to ${nextVal}`,
      );
      await loadAll();
    } catch {
      setError('Failed to update approval gate.');
    }
  };

  const openHistory = async (pipelineId: string) => {
    try {
      const events = await fetchPipelineActivity(pipelineId);
      setSelectedActivity({ pipelineId, events });
    } catch {
      setError('Could not load activity history.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-[#0B1D3A]">
            {isAm ? '11-ደረጃ የምልመላ ሂደት' : 'Automated Recruitment Pipeline (11 Stages)'}
          </h2>
          <p className="text-xs text-slate-600 mt-0.5">
            Contracts and payments are never auto-created. Human approval gates are enforced before Payment Process and Placement Completed.
          </p>
        </div>
        {delayed.length > 0 && (
          <div className="text-xs font-semibold text-amber-900 bg-amber-50 border border-amber-300 rounded-md px-3 py-1.5 inline-flex items-center gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-700" />
            <span>{delayed.length} delayed / missing-doc reminder(s)</span>
          </div>
        )}
      </div>

      {msg && <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">{msg}</div>}
      {error && <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800" role="alert">{error}</div>}

      {/* Create Pipeline Entry */}
      <form onSubmit={handleCreate} className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
        <h3 className="text-sm font-semibold text-[#0B1D3A]">Add Recruitment Tracker</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <select
            value={newItem.hiringRequestId}
            onChange={(e) => setNewItem((d) => ({ ...d, hiringRequestId: e.target.value }))}
            className="px-3 py-2 text-xs bg-white border border-slate-300 rounded-md"
          >
            <option value="">Link hiring request (optional)...</option>
            {requests.map((r) => (
              <option key={r.id} value={r.id}>
                {r.employerName} — {r.serviceCategory}
              </option>
            ))}
          </select>
          <input
            type="text"
            placeholder="Employer name (if unlinked)"
            value={newItem.employerName}
            onChange={(e) => setNewItem((d) => ({ ...d, employerName: e.target.value }))}
            className="px-3 py-2 text-xs border border-slate-300 rounded-md"
          />
          <input
            type="text"
            placeholder="City (e.g., Addis Ababa)"
            value={newItem.locationCity}
            onChange={(e) => setNewItem((d) => ({ ...d, locationCity: e.target.value }))}
            className="px-3 py-2 text-xs border border-slate-300 rounded-md"
          />
          <input
            type="date"
            value={newItem.dueDate}
            onChange={(e) => setNewItem((d) => ({ ...d, dueDate: e.target.value }))}
            className="px-3 py-2 text-xs border border-slate-300 rounded-md"
          />
          <input
            type="text"
            placeholder="Missing docs (comma-sep)"
            value={newItem.missingDocsText}
            onChange={(e) => setNewItem((d) => ({ ...d, missingDocsText: e.target.value }))}
            className="px-3 py-2 text-xs border border-slate-300 rounded-md"
          />
        </div>
        <button
          type="submit"
          className="px-4 py-2 bg-[#0B1D3A] text-white text-xs font-semibold rounded-md inline-flex items-center gap-1.5"
        >
          <Plus className="w-3.5 h-3.5" /> Start Pipeline Entry
        </button>
      </form>

      {/* Pipeline List */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
            <tr>
              <th className="py-3 px-4">Employer / Role</th>
              <th className="py-3 px-4">Model &amp; Payment</th>
              <th className="py-3 px-4">Stage (1–11)</th>
              <th className="py-3 px-4">Human Gates</th>
              <th className="py-3 px-4">Due / Docs</th>
              <th className="py-3 px-4 text-right">Log</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {items.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-8 text-center text-slate-500">
                  No recruitment pipelines created yet.
                </td>
              </tr>
            ) : (
              items.map((item) => {
                const isDelayed = item.id ? delayedIds.has(item.id) : false;
                return (
                  <tr key={item.id} className={isDelayed ? 'bg-amber-50/40' : ''}>
                    <td className="py-3 px-4">
                      <p className="font-semibold text-[#0B1D3A]">{item.employerName}</p>
                      <p className="text-[11px] text-slate-500">
                        {item.serviceCategory} · {item.locationCity}
                      </p>
                    </td>
                    <td className="py-3 px-4 text-[11px] text-slate-600">
                      <p>{item.employmentType === 'maraki_managed' ? 'Maraki-Managed' : 'Independent'}</p>
                      <p className="text-slate-500">{item.paymentModel === 'maraki_collected' ? 'Model A: Maraki-Collected' : 'Model B: Direct'}</p>
                    </td>
                    <td className="py-3 px-4">
                      <select
                        value={item.stage}
                        onChange={(e) => handleStageChange(item, e.target.value as RecruitmentStage)}
                        className="px-2 py-1 text-[11px] bg-white border border-slate-300 rounded max-w-[210px]"
                      >
                        {RECRUITMENT_STAGES.map((st) => (
                          <option key={st.id} value={st.id}>
                            {st.order}. {isAm ? st.labelAm : st.labelEn}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3 px-4 space-y-1 text-[11px]">
                      <label className="flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={item.humanApprovalContract}
                          onChange={() => handleToggleGate(item, 'humanApprovalContract')}
                        />
                        <span>Contract approved</span>
                      </label>
                      <label className="flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={item.humanApprovalPayment}
                          onChange={() => handleToggleGate(item, 'humanApprovalPayment')}
                        />
                        <span>Payment verified</span>
                      </label>
                    </td>
                    <td className="py-3 px-4 text-[11px]">
                      {item.dueDate && <p className="tabular-nums text-slate-700">Due: {item.dueDate}</p>}
                      {item.missingDocuments.length > 0 ? (
                        <p className="text-amber-800">Missing: {item.missingDocuments.join(', ')}</p>
                      ) : (
                        <p className="text-emerald-700">Docs clear</p>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right">
                      {item.id && (
                        <button
                          type="button"
                          onClick={() => openHistory(item.id!)}
                          className="px-2.5 py-1 border border-slate-300 rounded inline-flex items-center gap-1 text-[11px] font-semibold"
                        >
                          <History className="w-3 h-3" /> Log
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {selectedActivity && (
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[#0B1D3A]">
              Pipeline Activity History ({selectedActivity.pipelineId.slice(0, 8)})
            </h3>
            <button type="button" onClick={() => setSelectedActivity(null)} className="text-xs text-slate-500">
              Close
            </button>
          </div>
          <div className="divide-y divide-slate-100 text-xs">
            {selectedActivity.events.map((ev) => (
              <div key={ev.id} className="py-2 flex flex-wrap justify-between gap-2">
                <span className="font-medium text-[#0B1D3A]">{ev.note}</span>
                <span className="text-slate-500">{ev.actorName}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
