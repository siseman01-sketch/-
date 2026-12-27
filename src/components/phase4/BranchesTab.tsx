import { FormEvent, useCallback, useEffect, useState } from 'react';
import { Building2, Plus, ShieldCheck } from 'lucide-react';
import {
  fetchBranches,
  fetchStaffAssignments,
  saveBranch,
  saveStaffAssignment,
} from '../../lib/dbPhase4';
import { STAFF_ROLE_META } from '../../lib/phase4Constants';
import type {
  BranchRecord,
  StaffAssignmentRecord,
  StaffRole,
} from '../../lib/phase4Types';

export function BranchesTab() {
  const [branches, setBranches] = useState<BranchRecord[]>([]);
  const [staff, setStaff] = useState<StaffAssignmentRecord[]>([]);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const [branchDraft, setBranchDraft] = useState({
    code: '',
    name: '',
    region: 'Addis Ababa',
    city: 'Addis Ababa',
    subCity: '',
    address: '',
    phone: '',
    managerName: '',
    active: false,
  });

  const [staffDraft, setStaffDraft] = useState({
    uid: '',
    email: '',
    fullName: '',
    staffRole: 'branch_manager' as StaffRole,
    branchId: '',
    active: true,
  });

  const loadAll = useCallback(async () => {
    try {
      const [b, s] = await Promise.all([
        fetchBranches().catch(() => []),
        fetchStaffAssignments().catch(() => []),
      ]);
      setBranches(b);
      setStaff(s);
    } catch {
      setError('Could not load branch records.');
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleAddBranch = async (e: FormEvent) => {
    e.preventDefault();
    setMsg('');
    setError('');
    try {
      await saveBranch(branchDraft);
      setBranchDraft({
        code: '',
        name: '',
        region: 'Addis Ababa',
        city: 'Addis Ababa',
        subCity: '',
        address: '',
        phone: '',
        managerName: '',
        active: false,
      });
      setMsg('Branch record created.');
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save branch.');
    }
  };

  const handleAssignStaff = async (e: FormEvent) => {
    e.preventDefault();
    setMsg('');
    setError('');
    try {
      await saveStaffAssignment(staffDraft);
      setStaffDraft({ uid: '', email: '', fullName: '', staffRole: 'branch_manager', branchId: '', active: true });
      setMsg('Staff role assignment saved.');
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save staff role.');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-[#0B1D3A] inline-flex items-center gap-2">
          <Building2 className="w-5 h-5 text-[#9C751D]" />
          Multi-Branch Management &amp; Staff Roles (RBAC)
        </h2>
        <p className="text-xs text-slate-600 mt-0.5">
          No fictional branches are activated by default. Create real branches only when ready. Branch managers are scoped strictly to their assigned branch.
        </p>
      </div>

      {msg && <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">{msg}</div>}
      {error && <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">{error}</div>}

      {/* Create Branch */}
      <form onSubmit={handleAddBranch} className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
        <h3 className="text-sm font-semibold text-[#0B1D3A]">Create Real Branch</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <input required placeholder="Branch Code (e.g., AA-BOLE)" value={branchDraft.code} onChange={(e) => setBranchDraft((d) => ({ ...d, code: e.target.value }))} className="px-3 py-2 text-xs border border-slate-300 rounded-md uppercase" />
          <input required placeholder="Branch Name *" value={branchDraft.name} onChange={(e) => setBranchDraft((d) => ({ ...d, name: e.target.value }))} className="px-3 py-2 text-xs border border-slate-300 rounded-md" />
          <input required placeholder="City *" value={branchDraft.city} onChange={(e) => setBranchDraft((d) => ({ ...d, city: e.target.value }))} className="px-3 py-2 text-xs border border-slate-300 rounded-md" />
          <input required placeholder="Office Address *" value={branchDraft.address} onChange={(e) => setBranchDraft((d) => ({ ...d, address: e.target.value }))} className="px-3 py-2 text-xs border border-slate-300 rounded-md" />
          <input placeholder="Phone (+251...)" value={branchDraft.phone} onChange={(e) => setBranchDraft((d) => ({ ...d, phone: e.target.value }))} className="px-3 py-2 text-xs border border-slate-300 rounded-md" />
          <input placeholder="Manager Name" value={branchDraft.managerName} onChange={(e) => setBranchDraft((d) => ({ ...d, managerName: e.target.value }))} className="px-3 py-2 text-xs border border-slate-300 rounded-md" />
          <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
            <input type="checkbox" checked={branchDraft.active} onChange={(e) => setBranchDraft((d) => ({ ...d, active: e.target.checked }))} />
            <span>Set Active</span>
          </label>
          <button type="submit" className="px-4 py-2 bg-[#0B1D3A] text-white text-xs font-semibold rounded-md inline-flex items-center justify-center gap-1.5">
            <Plus className="w-3.5 h-3.5" /> Save Branch
          </button>
        </div>
      </form>

      <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
            <tr>
              <th className="py-3 px-4">Code / Name</th>
              <th className="py-3 px-4">Location</th>
              <th className="py-3 px-4">Manager</th>
              <th className="py-3 px-4">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {branches.length === 0 ? (
              <tr><td colSpan={4} className="py-6 text-center text-slate-500">No branches created yet. Add your first real office above.</td></tr>
            ) : (
              branches.map((b) => (
                <tr key={b.id}>
                  <td className="py-3 px-4"><p className="font-semibold text-[#0B1D3A]">{b.name}</p><p className="text-[11px] font-mono text-slate-500">{b.code}</p></td>
                  <td className="py-3 px-4 text-slate-600">{b.city} · {b.address}</td>
                  <td className="py-3 px-4 text-slate-600">{b.managerName || 'Unassigned'}</td>
                  <td className="py-3 px-4">
                    <button
                      type="button"
                      onClick={() => b.id && saveBranch({ ...b, active: !b.active }, b.id).then(loadAll)}
                      className={`text-[10px] font-semibold px-2 py-0.5 rounded ${
                        b.active ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-700'
                      }`}
                    >
                      {b.active ? 'Active' : 'Inactive'}
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Staff RBAC Assignments */}
      <form onSubmit={handleAssignStaff} className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
        <h3 className="text-sm font-semibold text-[#0B1D3A] inline-flex items-center gap-1.5">
          <ShieldCheck className="w-4 h-4 text-[#9C751D]" />
          Assign Staff Permission Role
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <input required placeholder="Firebase User UID *" value={staffDraft.uid} onChange={(e) => setStaffDraft((d) => ({ ...d, uid: e.target.value }))} className="px-3 py-2 text-xs border border-slate-300 rounded-md font-mono" />
          <input required type="email" placeholder="Staff Email *" value={staffDraft.email} onChange={(e) => setStaffDraft((d) => ({ ...d, email: e.target.value }))} className="px-3 py-2 text-xs border border-slate-300 rounded-md" />
          <input required placeholder="Full Name *" value={staffDraft.fullName} onChange={(e) => setStaffDraft((d) => ({ ...d, fullName: e.target.value }))} className="px-3 py-2 text-xs border border-slate-300 rounded-md" />
          <select value={staffDraft.staffRole} onChange={(e) => setStaffDraft((d) => ({ ...d, staffRole: e.target.value as StaffRole }))} className="px-3 py-2 text-xs bg-white border border-slate-300 rounded-md">
            {(Object.keys(STAFF_ROLE_META) as StaffRole[]).map((role) => (
              <option key={role} value={role}>{STAFF_ROLE_META[role].labelEn}</option>
            ))}
          </select>
          <select value={staffDraft.branchId} onChange={(e) => setStaffDraft((d) => ({ ...d, branchId: e.target.value }))} className="px-3 py-2 text-xs bg-white border border-slate-300 rounded-md">
            <option value="">All Branches (if permitted)</option>
            {branches.map((b) => (
              <option key={b.id} value={b.id}>{b.name}</option>
            ))}
          </select>
        </div>
        <button type="submit" className="px-4 py-2 bg-[#0B1D3A] text-white text-xs font-semibold rounded-md">
          Save Role Assignment
        </button>

        {staff.length > 0 && (
          <div className="divide-y divide-slate-100 pt-2 text-xs">
            {staff.map((s) => (
              <div key={s.id} className="py-2 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-semibold text-[#0B1D3A]">{s.fullName} ({s.email})</p>
                  <p className="text-[11px] text-slate-500 font-mono">{s.uid}</p>
                </div>
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-slate-100 text-[#0B1D3A]">
                  {STAFF_ROLE_META[s.staffRole]?.labelEn || s.staffRole}
                  {s.branchId ? ` · ${branches.find((b) => b.id === s.branchId)?.name || s.branchId}` : ''}
                </span>
              </div>
            ))}
          </div>
        )}
      </form>
    </div>
  );
}
