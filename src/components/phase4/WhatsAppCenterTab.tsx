import { FormEvent, useCallback, useEffect, useState } from 'react';
import { MessageSquare, Send, CheckCircle2, Info } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { auth } from '../../lib/firebase';
import {
  fetchWhatsAppMessages,
  fetchWhatsAppSettingsMeta,
  logWhatsAppMessage,
  saveWhatsAppSettingsMeta,
} from '../../lib/dbPhase4';
import { DEFAULT_WHATSAPP_TEMPLATES } from '../../lib/phase4Constants';
import { renderWhatsAppTemplate } from '../../lib/phase4Logic';
import type {
  IntegrationStatusItem,
  WhatsAppMessageRecord,
  WhatsAppSettingsMeta,
  WhatsAppTemplatePurpose,
} from '../../lib/phase4Types';

export function WhatsAppCenterTab() {
  const { lang } = useApp();
  const isAm = lang === 'am';

  const [meta, setMeta] = useState<WhatsAppSettingsMeta>({
    businessPhoneDisplay: '+251 (Pending owner confirmation)',
    webhookCallbackPath: '/api/whatsapp/webhook',
    autoAckInquiries: false,
    autoInterviewReminders: false,
  });
  const [waStatus, setWaStatus] = useState<IntegrationStatusItem | null>(null);
  const [messages, setMessages] = useState<WhatsAppMessageRecord[]>([]);
  const [recipientPhone, setRecipientPhone] = useState('+251911');
  const [contactName, setContactName] = useState('');
  const [templateId, setTemplateId] = useState(DEFAULT_WHATSAPP_TEMPLATES[0].id);
  const [body, setBody] = useState('');
  const [sending, setSending] = useState(false);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const loadAll = useCallback(async () => {
    try {
      const [m, list] = await Promise.all([
        fetchWhatsAppSettingsMeta(),
        fetchWhatsAppMessages().catch(() => []),
      ]);
      setMeta(m);
      setMessages(list);
      const user = auth.currentUser;
      if (user) {
        const token = await user.getIdToken();
        const resp = await fetch('/api/automation/integrations', {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (resp.ok) {
          const data = (await resp.json()) as { integrations?: IntegrationStatusItem[] };
          setWaStatus(data.integrations?.find((i) => i.id === 'whatsapp') || null);
        }
      }
    } catch {
      setError('Could not load WhatsApp Business center.');
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const applyTemplate = (tplId: string) => {
    setTemplateId(tplId);
    const tpl = DEFAULT_WHATSAPP_TEMPLATES.find((t) => t.id === tplId);
    if (!tpl) return;
    setBody(
      renderWhatsAppTemplate(
        tpl,
        {
          name: contactName || 'Client',
          ref: 'MRK-REF',
          role: 'Domestic Staff',
          date: 'YYYY-MM-DD',
          time: '10:00 EAT',
          method: 'Online',
          status: 'Under Review',
          message: 'Our team is reviewing your request.',
        },
        'both',
      ),
    );
  };

  const handleSaveMeta = async (e: FormEvent) => {
    e.preventDefault();
    setMsg('');
    setError('');
    try {
      await saveWhatsAppSettingsMeta(meta);
      setMsg('WhatsApp settings metadata saved (API secrets live strictly in server environment variables).');
    } catch {
      setError('Failed to save WhatsApp settings.');
    }
  };

  const handleSend = async (e: FormEvent) => {
    e.preventDefault();
    if (!contactName.trim() || !body.trim()) {
      setError('Enter contact name and message body.');
      return;
    }
    setSending(true);
    setMsg('');
    setError('');
    const tpl = DEFAULT_WHATSAPP_TEMPLATES.find((t) => t.id === templateId);
    const purpose: WhatsAppTemplatePurpose = tpl?.purpose || 'support_reply';

    try {
      const user = auth.currentUser;
      if (!user) throw new Error('Sign in required.');
      const token = await user.getIdToken();
      const resp = await fetch('/api/whatsapp/send', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ recipientPhone, contactName, purpose, body }),
      });
      const data = await resp.json();
      if (!resp.ok && data.deliveryStatus !== 'queued_demo') {
        throw new Error(data.error || 'WhatsApp request failed.');
      }
      await logWhatsAppMessage({
        direction: 'outbound',
        recipientPhone: recipientPhone.trim(),
        contactName: contactName.trim(),
        purpose,
        templateId,
        body: body.trim(),
        mode: data.mode || 'demo_not_sent',
        deliveryStatus: data.deliveryStatus || 'queued_demo',
        providerMessageId: data.providerMessageId,
      });
      setMsg(
        data.delivered
          ? `Sent via official WhatsApp Business API (ID: ${data.providerMessageId}).`
          : 'Logged in Demo Mode — NOT sent externally because WhatsApp Business API credentials are not configured.',
      );
      setContactName('');
      setBody('');
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to log WhatsApp message.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-[#0B1D3A] inline-flex items-center gap-2">
            <MessageSquare className="w-5 h-5 text-[#9C751D]" />
            {isAm ? 'የዋትስአፕ ቢዝነስ ማዕከል' : 'WhatsApp Business Platform Center'}
          </h2>
          <p className="text-xs text-slate-600 mt-0.5">
            Official Meta WhatsApp Business Platform API only. Secrets stay server-side only.
          </p>
        </div>
        <span
          className={`text-xs font-semibold px-3 py-1 rounded-md ${
            waStatus?.configured ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-900'
          }`}
        >
          {waStatus?.configured ? 'Connected (Server Env)' : 'Demo Mode — Pending Configuration'}
        </span>
      </div>

      {!waStatus?.configured && (
        <div className="bg-amber-50 border border-amber-200 rounded-lg px-4 py-3 text-xs text-amber-900 flex items-start gap-2">
          <Info className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
          <p>
            WhatsApp Business credentials (<span className="font-mono">WHATSAPP_ACCESS_TOKEN</span>, <span className="font-mono">WHATSAPP_PHONE_NUMBER_ID</span>, <span className="font-mono">WHATSAPP_VERIFY_TOKEN</span>, <span className="font-mono">WHATSAPP_WEBHOOK_SECRET</span>) are not configured on this server. Messages sent below are recorded honestly as <span className="font-semibold">Demo (Not Sent)</span>.
          </p>
        </div>
      )}

      {msg && (
        <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{msg}</span>
        </div>
      )}
      {error && <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">{error}</div>}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Integration Metadata Settings */}
        <form onSubmit={handleSaveMeta} className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <h3 className="text-sm font-semibold text-[#0B1D3A]">Integration Metadata (Non-Secret)</h3>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">Business Phone Number (display)</label>
            <input
              type="text"
              value={meta.businessPhoneDisplay}
              onChange={(e) => setMeta((m) => ({ ...m, businessPhoneDisplay: e.target.value }))}
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">Webhook Callback Endpoint</label>
            <input
              type="text"
              readOnly
              value={meta.webhookCallbackPath}
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-md bg-slate-50 font-mono"
            />
          </div>
          <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={meta.autoAckInquiries}
              onChange={(e) => setMeta((m) => ({ ...m, autoAckInquiries: e.target.checked }))}
            />
            <span>Auto-acknowledge new inquiries when live API is configured</span>
          </label>
          <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={meta.autoInterviewReminders}
              onChange={(e) => setMeta((m) => ({ ...m, autoInterviewReminders: e.target.checked }))}
            />
            <span>Send interview reminders when live API is configured</span>
          </label>
          <button type="submit" className="px-4 py-2 bg-[#0B1D3A] text-white text-xs font-semibold rounded-md">
            Save Metadata
          </button>
        </form>

        {/* Bilingual Composer */}
        <form onSubmit={handleSend} className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <h3 className="text-sm font-semibold text-[#0B1D3A]">Send / Test Bilingual Template Message</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              required
              placeholder="Contact Name *"
              value={contactName}
              onChange={(e) => setContactName(e.target.value)}
              className="px-3 py-2 text-xs border border-slate-300 rounded-md"
            />
            <input
              type="tel"
              required
              placeholder="+251911000000"
              value={recipientPhone}
              onChange={(e) => setRecipientPhone(e.target.value)}
              className="px-3 py-2 text-xs border border-slate-300 rounded-md"
            />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {DEFAULT_WHATSAPP_TEMPLATES.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                onClick={() => applyTemplate(tpl.id)}
                className={`px-2 py-1 text-[10px] font-semibold rounded border ${
                  templateId === tpl.id
                    ? 'bg-[#0B1D3A] text-white border-[#0B1D3A]'
                    : 'border-slate-300 text-slate-600'
                }`}
              >
                {tpl.name}
              </button>
            ))}
          </div>
          <textarea
            rows={4}
            required
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Select a template above or type a message..."
            className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md"
          />
          <button
            type="submit"
            disabled={sending}
            className="px-4 py-2 bg-[#0B1D3A] text-white text-xs font-semibold rounded-md inline-flex items-center gap-1.5 disabled:opacity-60"
          >
            <Send className="w-3.5 h-3.5" />
            {sending ? 'Processing...' : waStatus?.configured ? 'Send via WhatsApp API' : 'Log in Demo Mode (Not Sent)'}
          </button>
        </form>
      </div>

      {/* Conversation Log */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
        <div className="px-5 py-3 border-b border-slate-200">
          <h3 className="text-sm font-semibold text-[#0B1D3A]">WhatsApp Message History ({messages.length})</h3>
        </div>
        <table className="w-full text-xs text-left">
          <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
            <tr>
              <th className="py-2.5 px-4">Contact</th>
              <th className="py-2.5 px-4">Purpose</th>
              <th className="py-2.5 px-4">Message</th>
              <th className="py-2.5 px-4">Delivery Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {messages.length === 0 ? (
              <tr><td colSpan={4} className="py-6 text-center text-slate-500">No WhatsApp messages logged yet.</td></tr>
            ) : (
              messages.map((m) => (
                <tr key={m.id}>
                  <td className="py-2.5 px-4">
                    <p className="font-semibold text-[#0B1D3A]">{m.contactName}</p>
                    <p className="text-[11px] text-slate-500 tabular-nums">{m.recipientPhone}</p>
                  </td>
                  <td className="py-2.5 px-4 capitalize text-slate-600">{m.purpose.replace('_', ' ')}</td>
                  <td className="py-2.5 px-4 max-w-sm text-slate-700 truncate">{m.body}</td>
                  <td className="py-2.5 px-4">
                    <span
                      className={`text-[10px] font-semibold px-2 py-0.5 rounded ${
                        m.mode === 'demo_not_sent' ? 'bg-amber-100 text-amber-900' : 'bg-emerald-100 text-emerald-800'
                      }`}
                    >
                      {m.mode === 'demo_not_sent' ? 'Demo (Not Sent)' : m.deliveryStatus}
                    </span>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
