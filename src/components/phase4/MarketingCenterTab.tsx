import { useCallback, useEffect, useState } from 'react';
import { Sparkles, Send, Download, CheckCircle2, Trash2 } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { auth } from '../../lib/firebase';
import {
  deleteMarketingPost,
  fetchMarketingPosts,
  saveMarketingPost,
  updateMarketingPost,
} from '../../lib/dbPhase4';
import { DEFAULT_MARKETING_TEMPLATES } from '../../lib/phase4Constants';
import { buildCsvDocument } from '../../lib/phase4Logic';
import { downloadTextFile } from '../../lib/network';
import type { MarketingPostRecord, SocialPlatform } from '../../lib/phase4Types';

export function MarketingCenterTab() {
  const { lang } = useApp();
  const isAm = lang === 'am';

  const [posts, setPosts] = useState<MarketingPostRecord[]>([]);
  const [platform, setPlatform] = useState<SocialPlatform>('facebook');
  const [sourceType, setSourceType] = useState<'service' | 'job' | 'announcement' | 'campaign'>('service');
  const [topic, setTopic] = useState('Trusted Domestic & Security Services in Addis Ababa');
  const [city, setCity] = useState('Addis Ababa');
  const [generating, setGenerating] = useState(false);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const loadPosts = useCallback(async () => {
    try {
      const list = await fetchMarketingPosts();
      setPosts(list);
    } catch {
      setError('Could not load marketing drafts.');
    }
  }, []);

  useEffect(() => {
    loadPosts();
  }, [loadPosts]);

  const handleGenerate = async () => {
    setGenerating(true);
    setMsg('');
    setError('');
    try {
      const user = auth.currentUser;
      if (!user) throw new Error('Admin sign in required.');
      const token = await user.getIdToken();
      const resp = await fetch('/api/marketing/generate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ platform, sourceType, topic, city }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Could not generate draft.');
      await saveMarketingPost(data.draft);
      setMsg(
        data.note || `Draft generated via ${data.generatedBy}. Saved for admin review (never auto-published).`,
      );
      await loadPosts();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Draft generation failed.');
    } finally {
      setGenerating(false);
    }
  };

  const handleUseTemplate = async (tplId: string) => {
    const tpl = DEFAULT_MARKETING_TEMPLATES.find((t) => t.id === tplId);
    if (!tpl) return;
    setMsg('');
    try {
      await saveMarketingPost({
        platform: tpl.platform,
        title: tpl.name,
        campaignDescription: 'Created from reusable EN/AM template.',
        captionEn: tpl.captionEn,
        captionAm: tpl.captionAm,
        promoTextEn: tpl.promoTextEn,
        promoTextAm: tpl.promoTextAm,
        hashtags: tpl.hashtags,
        suggestedSchedule: 'Admin to schedule',
        sourceType: tpl.sourceType,
        generatedBy: 'template_fallback',
        status: 'draft',
      });
      setMsg(`Template "${tpl.name}" added as a draft.`);
      await loadPosts();
    } catch {
      setError('Could not save template draft.');
    }
  };

  const handleAttemptPublish = async (post: MarketingPostRecord) => {
    if (!post.id) return;
    setMsg('');
    setError('');
    if (post.status !== 'approved' && post.status !== 'scheduled' && post.status !== 'pending_configuration') {
      setError('Approve the post first before attempting external publishing.');
      return;
    }
    try {
      const user = auth.currentUser;
      if (!user) throw new Error('Sign in required.');
      const token = await user.getIdToken();
      const resp = await fetch('/api/marketing/publish', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          platform: post.platform,
          captionEn: post.captionEn,
          captionAm: post.captionAm,
          hashtags: post.hashtags,
          adminApproved: true,
        }),
      });
      const data = await resp.json();
      if (resp.status === 503 || data.status === 'pending_configuration') {
        await updateMarketingPost(post.id, { status: 'pending_configuration' });
        setMsg(
          `Marked "Pending Configuration" — ${post.platform.toUpperCase()} API credentials are not configured on the server. Draft was NOT published externally.`,
        );
      } else if (!resp.ok) {
        setError(data.error || 'External publishing failed.');
      } else {
        await updateMarketingPost(post.id, {
          status: 'published',
          externalPostId: data.externalPostId || '',
        });
        setMsg(`Published to ${post.platform.toUpperCase()} (Ref: ${data.externalPostId}).`);
      }
      await loadPosts();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Publishing request failed.');
    }
  };

  const handleExportCsv = () => {
    const csv = buildCsvDocument(
      ['Platform', 'Status', 'Title', 'Caption EN', 'Caption AM', 'Hashtags', 'Schedule', 'External ID'],
      posts.map((p) => [
        p.platform,
        p.status,
        p.title,
        p.captionEn,
        p.captionAm,
        p.hashtags.join(' '),
        p.suggestedSchedule,
        p.externalPostId || 'Not published',
      ]),
    );
    downloadTextFile('maraki-marketing-drafts.csv', csv);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-[#0B1D3A]">
            {isAm ? 'የማህበራዊ ሚዲያ ማርኬቲንግ ማዕከል' : 'Social Media Marketing Center'}
          </h2>
          <p className="text-xs text-slate-600 mt-0.5">
            Facebook · Instagram · TikTok · Telegram. Drafts require explicit admin approval. Unconfigured platforms stay marked <span className="font-semibold">Pending Configuration</span>.
          </p>
        </div>
        <button
          type="button"
          onClick={handleExportCsv}
          disabled={posts.length === 0}
          className="px-3.5 py-2 border border-slate-300 bg-white rounded-md text-xs font-semibold text-[#0B1D3A] inline-flex items-center gap-1.5 disabled:opacity-40"
        >
          <Download className="w-3.5 h-3.5" /> Export Drafts CSV
        </button>
      </div>

      {msg && (
        <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{msg}</span>
        </div>
      )}
      {error && <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">{error}</div>}

      {/* Draft Generator */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <h3 className="text-sm font-semibold text-[#0B1D3A]">Generate Bilingual Campaign Draft (EN + AM)</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <select
            value={platform}
            onChange={(e) => setPlatform(e.target.value as SocialPlatform)}
            className="px-3 py-2 text-xs bg-white border border-slate-300 rounded-md"
          >
            <option value="facebook">Facebook</option>
            <option value="instagram">Instagram</option>
            <option value="tiktok">TikTok</option>
            <option value="telegram">Telegram</option>
          </select>
          <select
            value={sourceType}
            onChange={(e) => setSourceType(e.target.value as typeof sourceType)}
            className="px-3 py-2 text-xs bg-white border border-slate-300 rounded-md"
          >
            <option value="service">Approved Service</option>
            <option value="job">Job Opening</option>
            <option value="announcement">Announcement</option>
            <option value="campaign">Seasonal Campaign</option>
          </select>
          <input
            type="text"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder="Campaign topic..."
            className="px-3 py-2 text-xs border border-slate-300 rounded-md"
          />
          <input
            type="text"
            value={city}
            onChange={(e) => setCity(e.target.value)}
            placeholder="City (Addis Ababa)"
            className="px-3 py-2 text-xs border border-slate-300 rounded-md"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={generating}
            onClick={handleGenerate}
            className="px-4 py-2 bg-[#0B1D3A] text-white text-xs font-semibold rounded-md inline-flex items-center gap-1.5 disabled:opacity-60"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#D9B45B]" />
            {generating ? 'Generating...' : 'Generate Draft'}
          </button>
          <span className="text-[11px] text-slate-500 ml-2">Or load template:</span>
          {DEFAULT_MARKETING_TEMPLATES.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => handleUseTemplate(t.id)}
              className="px-2.5 py-1.5 text-[11px] border border-slate-300 rounded hover:border-[#0B1D3A]"
            >
              {t.name.split('—')[0].trim()}
            </button>
          ))}
        </div>
      </div>

      {/* Draft & Approval Queue */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {posts.length === 0 ? (
          <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-10 text-center text-xs text-slate-500">
            No social media drafts yet. Generate a bilingual draft above or load a template.
          </div>
        ) : (
          posts.map((post) => (
            <div key={post.id} className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-[11px] font-semibold uppercase text-[#9C751D]">
                    {post.platform} · {post.generatedBy === 'gemini_ai' ? 'AI Draft' : 'Template'}
                  </p>
                  <h4 className="text-sm font-semibold text-[#0B1D3A]">{post.title}</h4>
                </div>
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-700 capitalize">
                  {post.status.replace('_', ' ')}
                </span>
              </div>

              <div className="space-y-2 text-xs text-slate-700 bg-[#F7F8FA] p-3 rounded-lg border border-slate-100">
                <p><span className="font-semibold text-[#0B1D3A]">EN:</span> {post.captionEn}</p>
                <p><span className="font-semibold text-[#0B1D3A]">አማ:</span> {post.captionAm}</p>
                <p className="text-[11px] text-slate-500">{post.hashtags.join(' ')}</p>
                <p className="text-[11px] text-slate-500">Suggested schedule: {post.suggestedSchedule}</p>
                {post.externalPostId && (
                  <p className="text-[11px] text-emerald-800 font-mono">External ID: {post.externalPostId}</p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {post.id && post.status !== 'published' && (
                  <>
                    <button
                      type="button"
                      onClick={() => updateMarketingPost(post.id!, { status: 'approved' }).then(loadPosts)}
                      className="px-2.5 py-1 text-xs font-semibold bg-emerald-700 text-white rounded"
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={() => updateMarketingPost(post.id!, { status: 'rejected' }).then(loadPosts)}
                      className="px-2.5 py-1 text-xs border border-slate-300 text-slate-700 rounded"
                    >
                      Reject
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAttemptPublish(post)}
                      className="px-2.5 py-1 text-xs font-semibold bg-[#0B1D3A] text-white rounded inline-flex items-center gap-1"
                    >
                      <Send className="w-3 h-3" /> Publish
                    </button>
                  </>
                )}
                {post.id && (
                  <button
                    type="button"
                    aria-label="Delete draft"
                    onClick={() => deleteMarketingPost(post.id!).then(loadPosts)}
                    className="ml-auto p-1 text-slate-400 hover:text-red-700"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
