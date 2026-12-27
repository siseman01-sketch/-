import type { EmploymentType } from './types';
import type {
  CategoryFeeOverride,
  FeeCalculationType,
  PaymentModel,
  PaymentSettingsRecord,
  PaymentTransactionRecord,
} from './phase3Types';

export const DEFAULT_PAYMENT_SETTINGS: PaymentSettingsRecord = {
  marakiManagedEnabled: true,
  directWorkerEnabled: true,
  allowIndependentOnMarakiModel: false,
  defaultMarakiFeeType: 'percentage',
  defaultMarakiFeeValue: 15,
  defaultDirectCommissionType: 'percentage',
  defaultDirectCommissionValue: 5,
  categoryRatesJson: '{}',
  sandboxMode: true,
  currency: 'ETB',
  updatedByUid: 'system-default',
};

export interface FeeBreakdown {
  currency: 'ETB';
  paymentModel: PaymentModel;
  grossAmountEtb: number;
  feeType: FeeCalculationType;
  feeValue: number;
  marakiFeeEtb: number;
  platformCommissionEtb: number;
  workerPayableEtb: number;
}

export function parseCategoryRates(rawJson?: string): Record<string, CategoryFeeOverride> {
  if (!rawJson) return {};
  try {
    const parsed = JSON.parse(rawJson);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const out: Record<string, CategoryFeeOverride> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (typeof k !== 'string' || !v || typeof v !== 'object') continue;
      const entry = v as Record<string, unknown>;
      const override: CategoryFeeOverride = {};
      if (isValidRateObj(entry.modelA)) override.modelA = entry.modelA;
      if (isValidRateObj(entry.modelB)) override.modelB = entry.modelB;
      if (override.modelA || override.modelB) {
        out[k.toLowerCase().trim()] = override;
      }
    }
    return out;
  } catch {
    return {};
  }
}

function isValidRateObj(val: unknown): val is { type: FeeCalculationType; value: number } {
  if (!val || typeof val !== 'object') return false;
  const o = val as Record<string, unknown>;
  if (o.type !== 'percentage' && o.type !== 'fixed') return false;
  if (typeof o.value !== 'number' || !Number.isFinite(o.value) || o.value < 0) return false;
  if (o.type === 'percentage' && o.value > 50) return false;
  return true;
}

export function getAllowedPaymentModels(
  employmentType: EmploymentType,
  settings: PaymentSettingsRecord,
): PaymentModel[] {
  const allowed: PaymentModel[] = [];
  if (employmentType === 'maraki_managed') {
    if (settings.marakiManagedEnabled) allowed.push('maraki_collected');
    return allowed;
  }
  // Independent marketplace worker
  if (settings.directWorkerEnabled) allowed.push('direct_worker');
  if (settings.allowIndependentOnMarakiModel && settings.marakiManagedEnabled) {
    allowed.push('maraki_collected');
  }
  return allowed;
}

export function isPaymentModelAllowed(
  employmentType: EmploymentType,
  model: PaymentModel,
  settings: PaymentSettingsRecord,
): { allowed: boolean; reason?: string } {
  if (model === 'maraki_collected') {
    if (!settings.marakiManagedEnabled) {
      return { allowed: false, reason: 'Maraki-Collected Payment System is currently deactivated.' };
    }
    if (employmentType === 'independent' && !settings.allowIndependentOnMarakiModel) {
      return {
        allowed: false,
        reason: 'Independent marketplace agreements must use Direct Worker Payments unless enabled by an administrator.',
      };
    }
    return { allowed: true };
  }

  // model === 'direct_worker'
  if (employmentType === 'maraki_managed') {
    return {
      allowed: false,
      reason: 'Maraki-managed employment must use the Maraki-Collected Payment workflow.',
    };
  }
  if (!settings.directWorkerEnabled) {
    return { allowed: false, reason: 'Direct Worker Payment System is currently deactivated.' };
  }
  return { allowed: true };
}

export function calculatePaymentBreakdown(
  grossAmountEtb: number,
  paymentModel: PaymentModel,
  serviceCategory: string,
  settings: PaymentSettingsRecord,
): FeeBreakdown {
  const amount = Math.max(0, roundEtb(Number.isFinite(grossAmountEtb) ? grossAmountEtb : 0));
  const rates = parseCategoryRates(settings.categoryRatesJson);
  const catKey = (serviceCategory || '').toLowerCase().trim();
  const override = rates[catKey];

  let feeType: FeeCalculationType;
  let feeValue: number;

  if (paymentModel === 'maraki_collected') {
    feeType = override?.modelA?.type ?? settings.defaultMarakiFeeType;
    feeValue = override?.modelA?.value ?? settings.defaultMarakiFeeValue;
  } else {
    feeType = override?.modelB?.type ?? settings.defaultDirectCommissionType;
    feeValue = override?.modelB?.value ?? settings.defaultDirectCommissionValue;
  }

  const safeFeeValue = feeType === 'percentage' ? Math.min(50, Math.max(0, feeValue)) : Math.max(0, feeValue);
  const rawFee = feeType === 'percentage' ? (amount * safeFeeValue) / 100 : safeFeeValue;
  const computedFee = Math.min(amount, roundEtb(rawFee));

  if (paymentModel === 'maraki_collected') {
    return {
      currency: 'ETB',
      paymentModel,
      grossAmountEtb: amount,
      feeType,
      feeValue: safeFeeValue,
      marakiFeeEtb: computedFee,
      platformCommissionEtb: 0,
      workerPayableEtb: roundEtb(amount - computedFee),
    };
  }

  // Direct worker payment: Maraki commission is tracked separately from worker's agreed earnings
  return {
    currency: 'ETB',
    paymentModel,
    grossAmountEtb: amount,
    feeType,
    feeValue: safeFeeValue,
    marakiFeeEtb: 0,
    platformCommissionEtb: computedFee,
    workerPayableEtb: amount,
  };
}

export function roundEtb(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function formatEtb(value: number): string {
  return `ETB ${roundEtb(value).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function buildIdempotencyKey(
  employerUid: string,
  hiringRequestId: string | undefined,
  paymentModel: PaymentModel,
  grossAmountEtb: number,
  bucketKey: string,
): string {
  const raw = `${employerUid}-${hiringRequestId || 'direct'}-${paymentModel}-${Math.round(grossAmountEtb * 100)}-${bucketKey}`;
  return raw.replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 120);
}

export function generateReferenceCode(prefix = 'MRK-TX'): string {
  const rand = Math.random().toString(36).slice(2, 8).toUpperCase();
  const ts = Date.now().toString(36).toUpperCase().slice(-4);
  return `${prefix}-${ts}${rand}`;
}

export interface FinancialSummaryMetrics {
  totalRevenueEtb: number;
  totalWorkerPaymentsEtb: number;
  totalMarakiFeesEtb: number;
  totalPlatformCommissionsEtb: number;
  pendingEtb: number;
  completedEtb: number;
  failedEtb: number;
  refundedEtb: number;
  completedCount: number;
  pendingCount: number;
  failedCount: number;
  refundedCount: number;
  byModel: Record<PaymentModel, { count: number; volumeEtb: number }>;
  byProvider: Record<string, { count: number; volumeEtb: number }>;
  monthlyRevenue: { month: string; volumeEtb: number; marakiRevenueEtb: number }[];
}

export function summarizeTransactions(
  txs: PaymentTransactionRecord[],
  dateRange?: { from?: string; to?: string },
): FinancialSummaryMetrics {
  const filtered = txs.filter((tx) => {
    const iso = toIsoDate(tx.createdAt);
    if (!iso) return true;
    if (dateRange?.from && iso < dateRange.from) return false;
    if (dateRange?.to && iso > `${dateRange.to}T23:59:59Z`) return false;
    return true;
  });

  let totalRevenueEtb = 0;
  let totalWorkerPaymentsEtb = 0;
  let totalMarakiFeesEtb = 0;
  let totalPlatformCommissionsEtb = 0;
  let pendingEtb = 0;
  let completedEtb = 0;
  let failedEtb = 0;
  let refundedEtb = 0;
  let completedCount = 0;
  let pendingCount = 0;
  let failedCount = 0;
  let refundedCount = 0;

  const byModel: Record<PaymentModel, { count: number; volumeEtb: number }> = {
    maraki_collected: { count: 0, volumeEtb: 0 },
    direct_worker: { count: 0, volumeEtb: 0 },
  };
  const byProvider: Record<string, { count: number; volumeEtb: number }> = {};
  const monthMap = new Map<string, { volumeEtb: number; marakiRevenueEtb: number }>();

  for (const tx of filtered) {
    const gross = Number(tx.grossAmountEtb || 0);
    byModel[tx.paymentModel].count += 1;
    byModel[tx.paymentModel].volumeEtb = roundEtb(byModel[tx.paymentModel].volumeEtb + gross);

    if (!byProvider[tx.provider]) byProvider[tx.provider] = { count: 0, volumeEtb: 0 };
    byProvider[tx.provider].count += 1;
    byProvider[tx.provider].volumeEtb = roundEtb(byProvider[tx.provider].volumeEtb + gross);

    if (tx.status === 'completed' || tx.status === 'paid') {
      completedCount += 1;
      completedEtb = roundEtb(completedEtb + gross);
      totalMarakiFeesEtb = roundEtb(totalMarakiFeesEtb + Number(tx.marakiFeeEtb || 0));
      totalPlatformCommissionsEtb = roundEtb(totalPlatformCommissionsEtb + Number(tx.platformCommissionEtb || 0));
      totalRevenueEtb = roundEtb(totalMarakiFeesEtb + totalPlatformCommissionsEtb);
      totalWorkerPaymentsEtb = roundEtb(totalWorkerPaymentsEtb + Number(tx.workerPayableEtb || 0));

      const iso = toIsoDate(tx.createdAt);
      const monthKey = iso ? iso.slice(0, 7) : 'current';
      const curr = monthMap.get(monthKey) || { volumeEtb: 0, marakiRevenueEtb: 0 };
      curr.volumeEtb = roundEtb(curr.volumeEtb + gross);
      curr.marakiRevenueEtb = roundEtb(
        curr.marakiRevenueEtb + Number(tx.marakiFeeEtb || 0) + Number(tx.platformCommissionEtb || 0),
      );
      monthMap.set(monthKey, curr);
    } else if (tx.status === 'pending' || tx.status === 'awaiting_verification' || tx.status === 'overdue') {
      pendingCount += 1;
      pendingEtb = roundEtb(pendingEtb + gross);
    } else if (tx.status === 'failed') {
      failedCount += 1;
      failedEtb = roundEtb(failedEtb + gross);
    } else if (tx.status === 'refunded') {
      refundedCount += 1;
      refundedEtb = roundEtb(refundedEtb + gross);
    }
  }

  const monthlyRevenue = Array.from(monthMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, v]) => ({ month, ...v }));

  return {
    totalRevenueEtb,
    totalWorkerPaymentsEtb,
    totalMarakiFeesEtb,
    totalPlatformCommissionsEtb,
    pendingEtb,
    completedEtb,
    failedEtb,
    refundedEtb,
    completedCount,
    pendingCount,
    failedCount,
    refundedCount,
    byModel,
    byProvider,
    monthlyRevenue,
  };
}

export function toIsoDate(val: unknown): string {
  if (!val) return '';
  if (typeof val === 'string') return val;
  if (val instanceof Date) return val.toISOString();
  if (typeof val === 'object' && 'toDate' in val && typeof (val as { toDate: () => Date }).toDate === 'function') {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  return '';
}

export function toCsv(headers: string[], rows: (string | number | boolean | null | undefined)[][]): string {
  const escape = (v: unknown) => {
    const s = String(v ?? '');
    // Prevent CSV formula injection when opened in Excel/Sheets
    const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
    return `"${safe.replace(/"/g, '""')}"`;
  };
  return [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join('\n');
}

export function downloadCsv(filename: string, csvText: string): void {
  const blob = new Blob([csvText], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
