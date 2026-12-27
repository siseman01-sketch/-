import { FormEvent, useCallback, useEffect, useState } from 'react';
import { Download, Plus, Users } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import {
  createSupportTicket,
  fetchCrmRecords,
  fetchSupportTickets,
  saveCrmRecord,
  updateSupportTicket,
} from '../../lib/dbPhase4';
import { buildCsvDocument } from '../../lib/phase4Logic';
import { downloadTextFile } from '../../lib/network';
import type {
  CrmCustomerType,
  CrmLeadSource,
  CrmRecord,
  CrmSegment,
  CrmStatus,
  SupportTicketPriority,
  SupportTicketRecord,
  SupportTicketStatus,
} from '../../lib/phase4Types';

export function CrmTab() {
  const { lang } = useApp();
  const isAm = lang === 'am';

  const [records, setRecords] = useState<CrmRecord[]>([]);
  const [tickets, setTickets] = useState<SupportTicketRecord[]>([]);
  const [segmentFilter, setSegmentFilter] = useState<'all' | CrmCustomerType>('all');
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const [draft, setDraft] = useState({
    fullName: '',
    phone: '',
    email: '',
    customerType: 'lead' as CrmCustomerType,
    segment: 'new_lead' as CrmSegment,
    leadSource: 'website' as CrmLeadSource,
    city: 'Addis Ababa',
    followUpDate: '',
    internalNotes: '',
  });

  const [ticketDraft, setTicketDraft] = useState({
    requesterName: '',
    subject: '',
    description: '',
    category: 'general' as SupportTicketRecord['category'],
    priority: 'medium' as SupportTicketPriority,
  });

  const loadAll = useCallback(async () => {
    try {
      const [c, t] = await Promise.all([
        fetchCrmRecords().catch(() => []),
        fetchSupportTickets().catch(() => []),
      ]);
      setRecords(c);
      setTickets(t);
    } catch {
      setError('Could not load CRM data.');
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const todayIso = new Date().toISOString().slice(0, 10);
  const dueFollowUps = records.filter(
    (r) => r.followUpDate && r.followUpDate <= todayIso && !['closed', 'lost'].includes(r.status),
  );

  const handleAddRecord = async (e: FormEvent) => {
    e.preventDefault();
    setMsg('');
    setError('');
    try {
      await saveCrmRecord({
        ...draft,
        status: 'new',
      });
      setDraft({
        fullName: '',
        phone: '',
        email: '',
        customerType: 'lead',
        segment: 'new_lead',
        leadSource: 'website',
        city: 'Addis Ababa',
        followUpDate: '',
        internalNotes: '',
      });
      setMsg('CRM contact saved.');
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save CRM record.');
    }
  };

  const handleAddTicket = async (e: FormEvent) => {
    e.preventDefault();
    setMsg('');
    setError('');
    try {
      await createSupportTicket(ticketDraft);
      setTicketDraft({ requesterName: '', subject: '', description: '', category: 'general', priority: 'medium' });
      setMsg('Support ticket logged.');
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create ticket.');
    }
  };

  const handleExport = () => {
    const csv = buildCsvDocument(
      ['Name', 'Phone', 'Type', 'Segment', 'Lead Source', 'City', 'Status', 'Follow-Up Date', 'Notes'],
      records.map((r) => [
        r.fullName,
        r.phone,
        r.customerType,
        r.segment,
        r.leadSource,
        r.city,
        r.status,
        r.followUpDate || '',
        r.internalNotes,
      ]),
    );
    downloadTextFile('maraki-crm-export.csv', csv);
  };

  const filtered = segmentFilter === 'all' ? records : records.filter((r) => r.customerType === segmentFilter);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-[#0B1D3A] inline-flex items-center gap-2">
            <Users className="w-5 h-5 text-[#9C751D]" />
            {isAm ? 'የላቀ CRM እና ድጋፍ ስርዓት' : 'Advanced CRM & Support Tickets'}
          </h2>
          <p className="text-xs text-slate-600 mt-0.5">
            Strictly authorized administrators and assigned staff only. {dueFollowUps.length} follow-up(s) due today or overdue.
          </p>
        </div>
        <button
          type="button"
          onClick={handleExport}
          disabled={records.length === 0}
          className="px-3.5 py-2 border border-slate-300 bg-white rounded-md text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-40"
        >
          <Download className="w-3.5 h-3.5" /> Export CRM CSV
        </button>
      </div>

      {msg && <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">{msg}</div>}
      {error && <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">{error}</div>}

      {/* Add CRM Contact */}
      <form onSubmit={handleAddRecord} className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
        <h3 className="text-sm font-semibold text-[#0B1D3A]">Add CRM Contact / Lead</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <input required placeholder="Full Name *" value={draft.fullName} onChange={(e) => setDraft((d) => ({ ...d, fullName: e.target.value }))} className="px-3 py-2 text-xs border border-slate-300 rounded-md" />
          <input required placeholder="Phone (+251...) *" value={draft.phone} onChange={(e) => setDraft((d) => ({ ...d, phone: e.target.value }))} className="px-3 py-2 text-xs border border-slate-300 rounded-md" />
          <select value={draft.customerType} onChange={(e) => setDraft((d) => ({ ...d, customerType: e.target.value as CrmCustomerType }))} className="px-3 py-2 text-xs bg-white border border-slate-300 rounded-md">
            <option value="lead">Lead</option>
            <option value="employer">Employer</option>
            <option value="worker">Worker</option>
          </select>
          <select value={draft.leadSource} onChange={(e) => setDraft((d) => ({ ...d, leadSource: e.target.value as CrmLeadSource }))} className="px-3 py-2 text-xs bg-white border border-slate-300 rounded-md">
            <option value="website">Website</option>
            <option value="referral">Referral</option>
            <option value="facebook">Facebook</option>
            <option value="instagram">Instagram</option>
            <option value="tiktok">TikTok</option>
            <option value="telegram">Telegram</option>
            <option value="whatsapp">WhatsApp</option>
            <option value="walk_in">Walk-in</option>
          </select>
          <select value={draft.segment} onChange={(e) => setDraft((d) => ({ ...d, segment: e.target.value as CrmSegment }))} className="px-3 py-2 text-xs bg-white border border-slate-300 rounded-md">
            <option value="new_lead">New Lead</option>
            <option value="vip_household">VIP Household</option>
            <option value="recurring_client">Recurring Client</option>
            <option value="managed_worker">Managed Worker</option>
            <option value="independent_worker">Independent Worker</option>
          </select>
          <input type="text" placeholder="City" value={draft.city} onChange={(e) => setDraft((d) => ({ ...d, city: e.target.value }))} className="px-3 py-2 text-xs border border-slate-300 rounded-md" />
          <input type="date" value={draft.followUpDate} onChange={(e) => setDraft((d) => ({ ...d, followUpDate: e.target.value }))} className="px-3 py-2 text-xs border border-slate-300 rounded-md" />
          <input type="text" placeholder="Internal notes..." value={draft.internalNotes} onChange={(e) => setDraft((d) => ({ ...d, internalNotes: e.target.value }))} className="px-3 py-2 text-xs border border-slate-300 rounded-md" />
        </div>
        <button type="submit" className="px-4 py-2 bg-[#0B1D3A] text-white text-xs font-semibold rounded-md inline-flex items-center gap-1.5">
          <Plus className="w-3.5 h-3.5" /> Save Contact
        </button>
      </form>

      {/* Filter & Records Table */}
      <div className="flex gap-2">
        {(['all', 'lead', 'employer', 'worker'] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setSegmentFilter(t)}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md border capitalize ${
              segmentFilter === t ? 'bg-[#0B1D3A] text-white border-[#0B1D3A]' : 'bg-white border-slate-300 text-slate-700'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
            <tr>
              <th className="py-3 px-4">Contact</th>
              <th className="py-3 px-4">Type / Source</th>
              <th className="py-3 px-4">City / Follow-up</th>
              <th className="py-3 px-4">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.length === 0 ? (
              <tr><td colSpan={4} className="py-6 text-center text-slate-500">No CRM records yet.</td></tr>
            ) : (
              filtered.map((r) => (
                <tr key={r.id}>
                  <td className="py-3 px-4">
                    <p className="font-semibold text-[#0B1D3A]">{r.fullName}</p>
                    <p className="text-[11px] text-slate-500 tabular-nums">{r.phone}</p>
                  </td>
                  <td className="py-3 px-4 capitalize text-slate-600">{r.customerType} · {r.leadSource}</td>
                  <td className="py-3 px-4 text-slate-600">
                    {r.city} {r.followUpDate ? `· Follow-up: ${r.followUpDate}` : ''}
                  </td>
                  <td className="py-3 px-4">
                    <select
                      value={r.status}
                      onChange={async (e) => {
                        if (!r.id) return;
                        await saveCrmRecord({ ...r, status: e.target.value as CrmStatus }, r.id);
                        await loadAll();
                      }}
                      className="px-2 py-1 text-[11px] bg-white border border-slate-300 rounded"
                    >
                      {['new', 'contacted', 'qualified', 'active', 'follow_up_due', 'closed', 'lost'].map((s) => (
                        <option key={s} value={s}>{s.replace(/_/g, ' ')}</option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Support Tickets */}
      <form onSubmit={handleAddTicket} className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
        <h3 className="text-sm font-semibold text-[#0B1D3A]">Support Tickets ({tickets.length})</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <input required placeholder="Requester Name *" value={ticketDraft.requesterName} onChange={(e) => setTicketDraft((d) => ({ ...d, requesterName: e.target.value }))} className="px-3 py-2 text-xs border border-slate-300 rounded-md" />
          <input required placeholder="Subject *" value={ticketDraft.subject} onChange={(e) => setTicketDraft((d) => ({ ...d, subject: e.target.value }))} className="px-3 py-2 text-xs border border-slate-300 rounded-md" />
          <select value={ticketDraft.priority} onChange={(e) => setTicketDraft((d) => ({ ...d, priority: e.target.value as SupportTicketPriority }))} className="px-3 py-2 text-xs bg-white border border-slate-300 rounded-md">
            <option value="low">Low Priority</option>
            <option value="medium">Medium Priority</option>
            <option value="high">High Priority</option>
            <option value="urgent">Urgent</option>
          </select>
          <input required placeholder="Brief issue description *" value={ticketDraft.description} onChange={(e) => setTicketDraft((d) => ({ ...d, description: e.target.value }))} className="px-3 py-2 text-xs border border-slate-300 rounded-md" />
        </div>
        <button type="submit" className="px-4 py-2 bg-[#0B1D3A] text-white text-xs font-semibold rounded-md">
          Create Ticket
        </button>

        {tickets.length > 0 && (
          <div className="divide-y divide-slate-100 pt-3">
            {tickets.map((t) => (
              <div key={t.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div>
                  <p className="font-semibold text-[#0B1D3A]">{t.subject} · <span className="text-slate-500">{t.requesterName}</span></p>
                  <p className="text-slate-600">{t.description}</p>
                </div>
                <select
                  value={t.status}
                  onChange={async (e) => {
                    if (!t.id) return;
                    await updateSupportTicket(t.id, { status: e.target.value as SupportTicketStatus });
                    await loadAll();
                  }}
                  className="px-2 py-1 text-[11px] bg-white border border-slate-300 rounded"
                >
                  {['open', 'in_progress', 'waiting_customer', 'resolved', 'closed'].map((s) => (
                    <option key={s} value={s}>{s.replace(/_/g, ' ')}</option>
                  ))}
                </select>
              </div>
            ))}
          </div>
        )}
      </form>
    </div>
  );
}
