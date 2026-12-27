import { FormEvent, useEffect, useState } from 'react';
import { CheckCircle2, RefreshCw, Upload } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { fetchMyReplacementRequests, submitReplacementRequest } from '../../lib/dbPhase3';
import { REPLACEMENT_REASONS } from '../../lib/phase3Constants';
import type { ReplacementObligationType, ReplacementRequestRecord } from '../../lib/phase3Types';
import type { HiringRequestRecord } from '../../lib/types';

interface ReplacementsPanelProps {
  requests: HiringRequestRecord[];
  isSuspended?: boolean;
}

export function ReplacementsPanel({ requests, isSuspended = false }: ReplacementsPanelProps) {
  const { lang, user, account } = useApp();
  const isAm = lang === 'am';
  const uid = user?.uid || '';

  const [history, setHistory] = useState<ReplacementRequestRecord[]>([]);
  const [selectedReqId, setSelectedReqId] = useState('');
  const [prevWorkerName, setPrevWorkerName] = useState('');
  const [obligationType, setObligationType] = useState<ReplacementObligationType>('contractual_managed');
  const [reason, setReason] = useState<string>(REPLACEMENT_REASONS[0].value);
  const [description, setDescription] = useState('');
  const [supportingFileId, setSupportingFileId] = useState('');
  const [supportingFileName, setSupportingFileName] = useState('');
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const loadHistory = async () => {
    if (!uid) return;
    const list = await fetchMyReplacementRequests(uid).catch(() => []);
    setHistory(list);
  };

  useEffect(() => {
    loadHistory();
  }, [uid]);

  const handleSelectRequest = (id: string) => {
    setSelectedReqId(id);
    const req = requests.find((r) => r.id === id);
    if (req) {
      setPrevWorkerName(req.workerDisplayName || '');
      setObligationType(
        req.workerType === 'maraki_managed' ? 'contractual_managed' : 'optional_marketplace',
      );
    }
  };

  const handleFileUpload = async (file: File | undefined) => {
    if (!file) return;
    if (!user?.emailVerified) {
      setErr(isAm ? 'ፋይል ከመጫንዎ በፊት እባክዎ ይግቡ።' : 'Please sign in before uploading supporting documents.');
      return;
    }
    setUploading(true);
    setErr('');
    try {
      const idToken = await user.getIdToken();
      const form = new FormData();
      form.append('file', file);
      const res = await fetch('/api/uploads?kind=supporting', {
        method: 'POST',
        headers: { Authorization: `Bearer ${idToken}` },
        body: form,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Upload failed.');
      setSupportingFileId(data.fileId);
      setSupportingFileName(data.fileName);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Unable to upload file.');
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErr('');
    setMsg('');
    if (description.trim().length < 10) {
      setErr(isAm ? 'እባክዎ ቢያንስ 10 ፊደላት ያለው ዝርዝር ይጻፉ።' : 'Please provide at least 10 characters describing the issue.');
      return;
    }
    setSaving(true);
    try {
      const req = requests.find((r) => r.id === selectedReqId);
      await submitReplacementRequest({
        hiringRequestId: req?.id,
        employerName: account?.fullName || user?.displayName || 'Employer',
        previousWorkerId: req?.workerId,
        previousWorkerName: prevWorkerName.trim() || 'Assigned Worker',
        obligationType,
        reason,
        description: description.trim(),
        supportingFileId: supportingFileId || undefined,
        supportingFileName: supportingFileName || undefined,
      });
      setMsg(isAm ? 'የመተኪያ ጥያቄዎ ለአስተዳዳሪ ግምገማ ተልኳል።' : 'Replacement request submitted for admin review.');
      setDescription('');
      setSupportingFileId('');
      setSupportingFileName('');
      await loadHistory();
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Unable to submit replacement request.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1">
        <div className="flex items-center gap-2">
          <RefreshCw className="w-4 h-4 text-[#9C751D]" />
          <h3 className="text-base font-semibold text-[#0B1D3A]">
            {isAm ? 'የሠራተኛ መተኪያ አስተዳደር' : 'Worker Replacement Requests'}
          </h3>
        </div>
        <p className="text-xs text-slate-600">
          {isAm
            ? 'በማራኪ ውል የሚሸፈኑ መተኪያዎች እና የግል የገበያ ምርጫዎች በግልጽ ተለይተው ይመዘገባሉ።'
            : 'Contractual replacement obligations (Maraki-managed staff) are tracked separately from optional independent marketplace matching.'}
        </p>
      </div>

      {msg && (
        <p className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 px-4 py-2 rounded-lg flex items-center gap-1.5">
          <CheckCircle2 className="w-4 h-4" />
          <span>{msg}</span>
        </p>
      )}
      {err && <p className="text-xs text-red-700 bg-red-50 border border-red-200 px-4 py-2 rounded-lg">{err}</p>}

      <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <label className="block text-xs font-medium text-slate-700 space-y-1">
            <span>{isAm ? 'የተዛመደ የቅጥር ጥያቄ' : 'Related Hiring Request (Optional)'}</span>
            <select
              value={selectedReqId}
              onChange={(e) => handleSelectRequest(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-md text-sm bg-white"
            >
              <option value="">{isAm ? '— ይምረጡ —' : '— Select —'}</option>
              {requests.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.serviceCategory} · {r.workerDisplayName || 'Worker'} ({r.workerType === 'maraki_managed' ? 'Managed' : 'Independent'})
                </option>
              ))}
            </select>
          </label>

          <label className="block text-xs font-medium text-slate-700 space-y-1">
            <span>{isAm ? 'የመተኪያ አይነት' : 'Replacement Classification'}</span>
            <select
              value={obligationType}
              onChange={(e) => setObligationType(e.target.value as ReplacementObligationType)}
              className="w-full px-3 py-2 border border-slate-300 rounded-md text-sm bg-white"
            >
              <option value="contractual_managed">
                {isAm ? 'የውል ግዴታ (በማራኪ የሚተዳደር)' : 'Contractual Obligation (Maraki-Managed)'}
              </option>
              <option value="optional_marketplace">
                {isAm ? 'አማራጭ የገበያ ማዛመድ (የግል ሠራተኛ)' : 'Optional Marketplace Matching (Independent Worker)'}
              </option>
            </select>
          </label>

          <label className="block text-xs font-medium text-slate-700 space-y-1">
            <span>{isAm ? 'የቀድሞ ሠራተኛ ስም' : 'Previous Worker Name'}</span>
            <input
              type="text"
              required
              value={prevWorkerName}
              onChange={(e) => setPrevWorkerName(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-md text-sm"
            />
          </label>

          <label className="block text-xs font-medium text-slate-700 space-y-1">
            <span>{isAm ? 'ምክንያት' : 'Reason'}</span>
            <select
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-md text-sm bg-white"
            >
              {REPLACEMENT_REASONS.map((r) => (
                <option key={r.value} value={r.value}>
                  {isAm ? r.am : r.en}
                </option>
              ))}
            </select>
          </label>
        </div>

        <label className="block text-xs font-medium text-slate-700 space-y-1">
          <span>{isAm ? 'ዝርዝር መግለጫ' : 'Detailed Description'}</span>
          <textarea
            rows={3}
            required
            minLength={10}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full px-3 py-2 border border-slate-300 rounded-md text-sm"
            placeholder={isAm ? 'የመተኪያውን ምክንያትና የሚፈልጉትን መስፈርት ይግለጹ...' : 'Explain the situation and preferred replacement schedule...'}
          />
        </label>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          <label className="inline-flex items-center gap-1.5 px-3 py-2 border border-slate-300 rounded-md cursor-pointer hover:bg-slate-50">
            <Upload className="w-3.5 h-3.5 text-[#0B1D3A]" />
            <span>{uploading ? 'Uploading...' : supportingFileName || (isAm ? 'ድጋፍ ሰጪ ሰነድ ያያይዙ' : 'Attach supporting document (optional)')}</span>
            <input
              type="file"
              className="hidden"
              accept=".pdf,.doc,.docx,.jpg,.jpeg,.png,.webp"
              onChange={(e) => handleFileUpload(e.target.files?.[0])}
            />
          </label>
          <span className="text-slate-500">Stored privately (PDF/DOC/IMG, max 5 MB).</span>
        </div>

        <button
          type="submit"
          disabled={saving || isSuspended}
          className="px-4 py-2 bg-[#0B1D3A] hover:bg-[#16315B] disabled:opacity-50 text-white text-xs font-semibold rounded-md"
        >
          {saving ? (isAm ? 'በመላክ ላይ...' : 'Submitting...') : isAm ? 'የመተኪያ ጥያቄ አቅርብ' : 'Submit Replacement Request'}
        </button>
      </form>

      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
        <h4 className="text-sm font-semibold text-[#0B1D3A]">
          {isAm ? 'የመተኪያ ጥያቄ ታሪክ' : 'Replacement History'}
        </h4>
        {history.length === 0 ? (
          <p className="text-xs text-slate-500">{isAm ? 'ምንም የመተኪያ ጥያቄ የለም።' : 'No replacement requests submitted yet.'}</p>
        ) : (
          history.map((h) => (
            <div key={h.id} className="p-4 border border-slate-200 rounded-lg bg-[#F7F8FA] space-y-1 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-semibold text-[#0B1D3A]">
                  {h.previousWorkerName} → {h.replacementWorkerName || 'Pending Match'}
                </p>
                <span className="px-2 py-0.5 rounded border border-slate-200 bg-white font-semibold text-[#0B1D3A]">
                  {h.status.replace('_', ' ')}
                </span>
              </div>
              <p className="text-[#9C751D] font-medium">
                {h.obligationType === 'contractual_managed'
                  ? 'Contractual Replacement (Maraki-Managed)'
                  : 'Optional Marketplace Matching (Independent)'}
              </p>
              <p className="text-slate-600">{h.description}</p>
              {h.adminNotes && <p className="text-slate-500 italic">Admin note: {h.adminNotes}</p>}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
