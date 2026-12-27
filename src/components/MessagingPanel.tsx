import { FormEvent, useEffect, useState } from 'react';
import { Send, MessageSquare } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import {
  fetchConversationMessages,
  fetchMyConversations,
  markConversationRead,
  sendConversationMessage,
} from '../lib/dbPhase2';
import type { ConversationMessageRecord, ConversationRecord } from '../lib/types';

export function MessagingPanel() {
  const { lang, user: firebaseUser, account: userAccount } = useApp();
  const isAm = lang === 'am';

  const [conversations, setConversations] = useState<ConversationRecord[]>([]);
  const [activeId, setActiveId] = useState<string>('');
  const [messages, setMessages] = useState<ConversationMessageRecord[]>([]);
  const [draft, setDraft] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  const uid = firebaseUser?.uid || '';
  const activeConversation = conversations.find((c) => c.id === activeId) || null;

  const loadConversations = async () => {
    if (!uid) return;
    setLoading(true);
    setError('');
    try {
      const list = await fetchMyConversations(uid);
      setConversations(list);
      if (!activeId && list[0]?.id) {
        setActiveId(list[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load messages.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadConversations();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid]);

  useEffect(() => {
    if (!activeId || !uid) return;
    let active = true;
    fetchConversationMessages(activeId)
      .then((list) => {
        if (!active) return;
        setMessages(list);
        const conv = conversations.find((c) => c.id === activeId);
        if (conv && conv.unreadForUid === uid) {
          markConversationRead(activeId);
          setConversations((prev) =>
            prev.map((c) => (c.id === activeId ? { ...c, unreadForUid: '' } : c)),
          );
        }
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load thread.');
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeId, uid]);

  const handleSend = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeConversation || !draft.trim()) return;
    setSending(true);
    setError('');
    try {
      const senderName = userAccount?.fullName || firebaseUser?.displayName || 'User';
      await sendConversationMessage(activeConversation, senderName, draft);
      setDraft('');
      const updated = await fetchConversationMessages(activeConversation.id!);
      setMessages(updated);
      await loadConversations();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send message.');
    } finally {
      setSending(false);
    }
  };

  if (loading && conversations.length === 0) {
    return (
      <p className="text-sm text-slate-500 py-6">
        {isAm ? 'መልዕክቶች በመጫን ላይ...' : 'Loading conversations...'}
      </p>
    );
  }

  if (conversations.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-2">
        <MessageSquare className="w-8 h-8 text-slate-400 mx-auto" />
        <h3 className="text-base font-semibold text-[#0B1D3A]">
          {isAm ? 'ምንም ውይይት የለም' : 'No Conversations Yet'}
        </h3>
        <p className="text-sm text-slate-600 max-w-md mx-auto">
          {isAm
            ? 'ከተፈቀዱ የሠራተኛ መገለጫዎች «መልዕክት» በመጫን ደህንነቱ የተጠበቀ ውይይት መጀመር ይችላሉ።'
            : 'Start a secure message thread from any approved worker profile that supports direct messaging.'}
        </p>
      </div>
    );
  }

  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden grid md:grid-cols-12 min-h-[420px]">
      <div className="md:col-span-4 border-b md:border-b-0 md:border-r border-slate-200 divide-y divide-slate-100 max-h-[420px] overflow-y-auto">
        {conversations.map((conv) => {
          const isUnread = conv.unreadForUid === uid;
          const counterpart = conv.employerUid === uid ? conv.workerName : conv.employerName;
          return (
            <button
              key={conv.id}
              type="button"
              onClick={() => setActiveId(conv.id || '')}
              className={`w-full text-left px-4 py-3.5 transition-colors ${
                activeId === conv.id ? 'bg-[#F7F8FA]' : 'hover:bg-slate-50'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-semibold text-[#0B1D3A] truncate">{counterpart}</p>
                {isUnread && (
                  <span className="text-[11px] font-semibold text-[#9C751D] shrink-0">
                    {isAm ? 'አዲስ' : 'Unread'}
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 truncate mt-0.5">{conv.subject}</p>
              {conv.lastMessagePreview && (
                <p className="text-xs text-slate-600 truncate mt-1">{conv.lastMessagePreview}</p>
              )}
            </button>
          );
        })}
      </div>

      <div className="md:col-span-8 flex flex-col">
        {activeConversation ? (
          <>
            <div className="px-5 py-3.5 border-b border-slate-200">
              <p className="text-sm font-semibold text-[#0B1D3A]">
                {activeConversation.employerUid === uid
                  ? activeConversation.workerName
                  : activeConversation.employerName}
              </p>
              <p className="text-xs text-slate-500">{activeConversation.subject}</p>
            </div>

            <div className="flex-1 p-5 space-y-3 max-h-[300px] overflow-y-auto bg-[#F7F8FA]">
              {messages.length === 0 ? (
                <p className="text-xs text-slate-500">
                  {isAm ? 'ውይይቱን ለመጀመር መልዕክት ይጻፉ።' : 'Send the first message below.'}
                </p>
              ) : (
                messages.map((m) => {
                  const mine = m.senderUid === uid;
                  return (
                    <div key={m.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                      <div
                        className={`max-w-[80%] rounded-lg px-3.5 py-2.5 text-sm border ${
                          mine
                            ? 'bg-[#0B1D3A] text-white border-[#0B1D3A]'
                            : 'bg-white text-slate-800 border-slate-200'
                        }`}
                      >
                        <p className={`text-[11px] mb-1 ${mine ? 'text-slate-300' : 'text-slate-500'}`}>
                          {m.senderName}
                        </p>
                        <p className="whitespace-pre-wrap break-words leading-relaxed">{m.body}</p>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {error && <p className="px-5 pt-2 text-xs text-red-700">{error}</p>}

            <form onSubmit={handleSend} className="p-3.5 border-t border-slate-200 flex gap-2 bg-white">
              <input
                type="text"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder={isAm ? 'መልዕክትዎን ይጻፉ...' : 'Write a message...'}
                className="flex-1 px-3.5 py-2 text-sm border border-slate-300 rounded-md maraki-focus"
              />
              <button
                type="submit"
                disabled={sending || !draft.trim()}
                className="px-4 py-2 bg-[#0B1D3A] hover:bg-[#16315B] disabled:opacity-50 text-white text-sm font-semibold rounded-md inline-flex items-center gap-1.5"
              >
                <Send className="w-4 h-4" />
                <span className="hidden sm:inline">{isAm ? 'ላክ' : 'Send'}</span>
              </button>
            </form>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center text-sm text-slate-500 p-6">
            {isAm ? 'ውይይት ይምረጡ።' : 'Select a conversation to view messages.'}
          </div>
        )}
      </div>
    </div>
  );
}
