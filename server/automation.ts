import crypto from 'crypto';
import { GoogleGenAI } from '@google/genai';
import type { IntegrationStatusItem, SocialPlatform } from '../src/lib/phase4Types';

export function getAutomationIntegrationStatuses(): IntegrationStatusItem[] {
  const geminiConfigured = Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY');
  const fbMissing = ['META_PAGE_ID', 'META_PAGE_ACCESS_TOKEN'].filter((k) => !process.env[k]);
  const igMissing = ['INSTAGRAM_BUSINESS_ACCOUNT_ID', 'INSTAGRAM_ACCESS_TOKEN'].filter((k) => !process.env[k]);
  const ttMissing = ['TIKTOK_ACCESS_TOKEN'].filter((k) => !process.env[k]);
  const tgMissing = ['TELEGRAM_BOT_TOKEN', 'TELEGRAM_CHANNEL_ID'].filter((k) => !process.env[k]);
  const waMissing = ['WHATSAPP_ACCESS_TOKEN', 'WHATSAPP_PHONE_NUMBER_ID'].filter((k) => !process.env[k]);

  return [
    {
      id: 'gemini_ai',
      label: 'AI Matching & Bilingual Drafts',
      configured: geminiConfigured,
      statusLabel: geminiConfigured ? 'Active' : 'Fallback Ready',
      missingEnvVars: geminiConfigured ? [] : ['GEMINI_API_KEY'],
      note: geminiConfigured
        ? 'Connected via server-side Gemini Interactions API (gemini-helium).'
        : 'Using deterministic rule-based scoring and bilingual templates until GEMINI_API_KEY is configured.',
    },
    {
      id: 'facebook',
      label: 'Facebook Page Publishing',
      configured: fbMissing.length === 0,
      statusLabel: fbMissing.length === 0 ? 'Active' : 'Pending Configuration',
      missingEnvVars: fbMissing,
      note:
        fbMissing.length === 0
          ? 'Meta Page credentials detected on server.'
          : 'Draft generation and export available. External publishing requires Meta credentials.',
    },
    {
      id: 'instagram',
      label: 'Instagram Business Publishing',
      configured: igMissing.length === 0,
      statusLabel: igMissing.length === 0 ? 'Active' : 'Pending Configuration',
      missingEnvVars: igMissing,
      note:
        igMissing.length === 0
          ? 'Instagram Business credentials detected on server.'
          : 'Draft generation and export available. External publishing requires Instagram credentials.',
    },
    {
      id: 'tiktok',
      label: 'TikTok Publishing',
      configured: ttMissing.length === 0,
      statusLabel: ttMissing.length === 0 ? 'Active' : 'Pending Configuration',
      missingEnvVars: ttMissing,
      note:
        ttMissing.length === 0
          ? 'TikTok API token detected on server.'
          : 'Draft generation and export available. External publishing requires TikTok credentials.',
    },
    {
      id: 'telegram',
      label: 'Telegram Channel Publishing',
      configured: tgMissing.length === 0,
      statusLabel: tgMissing.length === 0 ? 'Active' : 'Pending Configuration',
      missingEnvVars: tgMissing,
      note:
        tgMissing.length === 0
          ? 'Telegram Bot token & channel ID detected on server.'
          : 'Draft generation and export available. External publishing requires Telegram Bot credentials.',
    },
    {
      id: 'whatsapp',
      label: 'WhatsApp Business Platform API',
      configured: waMissing.length === 0,
      statusLabel: waMissing.length === 0 ? 'Active' : 'Pending Configuration',
      missingEnvVars: waMissing,
      note:
        waMissing.length === 0
          ? 'WhatsApp Cloud API credentials detected on server.'
          : 'Running in clearly labelled Demo Mode (no external messages delivered).',
    },
  ];
}

function getGeminiClient(): GoogleGenAI | null {
  const key = process.env.GEMINI_API_KEY;
  if (!key || key === 'MY_GEMINI_API_KEY') return null;
  return new GoogleGenAI({
    apiKey: key,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

export async function generateMarketingDraftWithGemini(params: {
  platform: SocialPlatform;
  sourceType: 'service' | 'job' | 'announcement' | 'campaign';
  topic: string;
  city: string;
}): Promise<{
  title: string;
  campaignDescription: string;
  captionEn: string;
  captionAm: string;
  promoTextEn: string;
  promoTextAm: string;
  hashtags: string[];
  suggestedSchedule: string;
}> {
  const ai = getGeminiClient();
  if (!ai) {
    throw new Error('GEMINI_API_KEY_MISSING');
  }

  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    store: false,
    system_instruction:
      'You write honest, professional bilingual (English and Amharic) social media drafts for Maraki Domestic & Security Services in Ethiopia. Always distinguish Maraki-Managed employees from Independent Marketplace workers. Never claim unverified licenses, never include phone numbers, and never invent discounts or reviews.',
    input: `Create one ${params.platform} ${params.sourceType} draft about "${params.topic}" targeting "${params.city}". Return valid JSON matching the requested schema.`,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          campaignDescription: { type: 'string' },
          captionEn: { type: 'string' },
          captionAm: { type: 'string' },
          promoTextEn: { type: 'string' },
          promoTextAm: { type: 'string' },
          hashtags: { type: 'array', items: { type: 'string' } },
          suggestedSchedule: { type: 'string' },
        },
        required: [
          'title',
          'campaignDescription',
          'captionEn',
          'captionAm',
          'promoTextEn',
          'promoTextAm',
          'hashtags',
          'suggestedSchedule',
        ],
      },
    },
  });

  const raw = interaction.output_text?.trim();
  if (!raw) throw new Error('Empty response from Gemini API.');
  return JSON.parse(raw);
}

export async function enhanceMatchSummariesWithGemini(params: {
  criteriaSummary: string;
  topCandidates: Array<{ id: string; displayName: string; profession: string; score: number; strengths: string[]; gaps: string[] }>;
}): Promise<Record<string, { explanationEn: string; explanationAm: string }>> {
  const ai = getGeminiClient();
  if (!ai) {
    throw new Error('GEMINI_API_KEY_MISSING');
  }

  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    store: false,
    system_instruction:
      'You explain worker match rankings neutrally in English and Amharic for Maraki Domestic & Security Services. Only reference job-relevant criteria supplied in the input. Never mention protected personal attributes, never recommend auto-hiring or rejecting, and remind readers that humans make the final decision.',
    input: `Employer criteria: ${params.criteriaSummary}\nCandidates: ${JSON.stringify(params.topCandidates)}\nProvide short neutral EN and AM explanations keyed by candidate id.`,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          items: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                id: { type: 'string' },
                explanationEn: { type: 'string' },
                explanationAm: { type: 'string' },
              },
              required: ['id', 'explanationEn', 'explanationAm'],
            },
          },
        },
        required: ['items'],
      },
    },
  });

  const raw = interaction.output_text?.trim();
  if (!raw) throw new Error('Empty response from Gemini API.');
  const parsed = JSON.parse(raw) as { items: Array<{ id: string; explanationEn: string; explanationAm: string }> };
  const map: Record<string, { explanationEn: string; explanationAm: string }> = {};
  for (const item of parsed.items || []) {
    map[item.id] = { explanationEn: item.explanationEn, explanationAm: item.explanationAm };
  }
  return map;
}

export async function publishToSocialPlatform(params: {
  platform: SocialPlatform;
  captionEn: string;
  captionAm: string;
  hashtags: string[];
}): Promise<{
  published: boolean;
  status: 'published' | 'pending_configuration' | 'failed';
  externalPostId?: string;
  missingEnvVars?: string[];
  error?: string;
}> {
  const fullText = `${params.captionEn}\n\n${params.captionAm}\n\n${params.hashtags.join(' ')}`.trim();

  if (params.platform === 'telegram') {
    const token = process.env.TELEGRAM_BOT_TOKEN;
    const chatId = process.env.TELEGRAM_CHANNEL_ID;
    if (!token || !chatId) {
      return {
        published: false,
        status: 'pending_configuration',
        missingEnvVars: ['TELEGRAM_BOT_TOKEN', 'TELEGRAM_CHANNEL_ID'].filter((k) => !process.env[k]),
      };
    }
    const resp = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(10000),
      body: JSON.stringify({ chat_id: chatId, text: fullText }),
    });
    const data = (await resp.json().catch(() => ({}))) as { ok?: boolean; result?: { message_id?: number }; description?: string };
    if (!resp.ok || !data.ok) {
      return { published: false, status: 'failed', error: data.description || 'Telegram API error.' };
    }
    return { published: true, status: 'published', externalPostId: String(data.result?.message_id ?? '') };
  }

  if (params.platform === 'facebook') {
    const pageId = process.env.META_PAGE_ID;
    const token = process.env.META_PAGE_ACCESS_TOKEN;
    if (!pageId || !token) {
      return {
        published: false,
        status: 'pending_configuration',
        missingEnvVars: ['META_PAGE_ID', 'META_PAGE_ACCESS_TOKEN'].filter((k) => !process.env[k]),
      };
    }
    const resp = await fetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(pageId)}/feed`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(10000),
      body: JSON.stringify({ message: fullText }),
    });
    const data = (await resp.json().catch(() => ({}))) as { id?: string; error?: { message?: string } };
    if (!resp.ok || !data.id) {
      return { published: false, status: 'failed', error: data.error?.message || 'Facebook Graph API error.' };
    }
    return { published: true, status: 'published', externalPostId: data.id };
  }

  if (params.platform === 'instagram') {
    const missing = ['INSTAGRAM_BUSINESS_ACCOUNT_ID', 'INSTAGRAM_ACCESS_TOKEN'].filter((k) => !process.env[k]);
    return {
      published: false,
      status: 'pending_configuration',
      missingEnvVars: missing,
      error: missing.length === 0 ? 'Instagram publishing requires a hosted media URL.' : undefined,
    };
  }

  const missingTt = ['TIKTOK_ACCESS_TOKEN'].filter((k) => !process.env[k]);
  return {
    published: false,
    status: 'pending_configuration',
    missingEnvVars: missingTt,
    error: missingTt.length === 0 ? 'TikTok Content Posting API requires a video asset upload.' : undefined,
  };
}

export function verifyMetaWebhookSignature(rawBody: Buffer, headerSig: string, secret: string): boolean {
  if (!headerSig.startsWith('sha256=')) return false;
  const providedHex = headerSig.slice('sha256='.length);
  const expectedHex = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
  const a = Buffer.from(providedHex, 'hex');
  const b = Buffer.from(expectedHex, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}
