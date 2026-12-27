import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_PAYMENT_SETTINGS,
  buildIdempotencyKey,
  calculatePaymentBreakdown,
  getAllowedPaymentModels,
  isPaymentModelAllowed,
  summarizeTransactions,
  toCsv,
} from './payments.ts';
import type { PaymentSettingsRecord, PaymentTransactionRecord } from './phase3Types.ts';

test('1-4. Independent payment activation/deactivation and compatibility matrix', () => {
  const bothOn: PaymentSettingsRecord = {
    ...DEFAULT_PAYMENT_SETTINGS,
    marakiManagedEnabled: true,
    directWorkerEnabled: true,
    allowIndependentOnMarakiModel: false,
  };
  assert.deepEqual(getAllowedPaymentModels('maraki_managed', bothOn), ['maraki_collected']);
  assert.deepEqual(getAllowedPaymentModels('independent', bothOn), ['direct_worker']);
  assert.equal(isPaymentModelAllowed('maraki_managed', 'direct_worker', bothOn).allowed, false);
  assert.equal(isPaymentModelAllowed('independent', 'maraki_collected', bothOn).allowed, false);

  const allowBothForInd: PaymentSettingsRecord = {
    ...bothOn,
    allowIndependentOnMarakiModel: true,
  };
  assert.deepEqual(getAllowedPaymentModels('independent', allowBothForInd), [
    'direct_worker',
    'maraki_collected',
  ]);

  const onlyMarakiOn: PaymentSettingsRecord = {
    ...bothOn,
    marakiManagedEnabled: true,
    directWorkerEnabled: false,
  };
  assert.deepEqual(getAllowedPaymentModels('maraki_managed', onlyMarakiOn), ['maraki_collected']);
  assert.deepEqual(getAllowedPaymentModels('independent', onlyMarakiOn), []);
  assert.equal(isPaymentModelAllowed('independent', 'direct_worker', onlyMarakiOn).allowed, false);

  const onlyDirectOn: PaymentSettingsRecord = {
    ...bothOn,
    marakiManagedEnabled: false,
    directWorkerEnabled: true,
  };
  assert.deepEqual(getAllowedPaymentModels('maraki_managed', onlyDirectOn), []);
  assert.deepEqual(getAllowedPaymentModels('independent', onlyDirectOn), ['direct_worker']);
  assert.equal(isPaymentModelAllowed('maraki_managed', 'maraki_collected', onlyDirectOn).allowed, false);
});

test('6-7. Payment & commission calculations for Model A, Model B, fixed fee, and category override', () => {
  const settings: PaymentSettingsRecord = {
    ...DEFAULT_PAYMENT_SETTINGS,
    defaultMarakiFeeType: 'percentage',
    defaultMarakiFeeValue: 15,
    defaultDirectCommissionType: 'fixed',
    defaultDirectCommissionValue: 350,
    categoryRatesJson: JSON.stringify({
      'residential guard': {
        modelA: { type: 'percentage', value: 20 },
      },
      cooks: {
        modelB: { type: 'percentage', value: 8 },
      },
    }),
  };

  // Model A default percentage (15%)
  const aDefault = calculatePaymentBreakdown(10000, 'maraki_collected', 'Housekeepers', settings);
  assert.equal(aDefault.marakiFeeEtb, 1500);
  assert.equal(aDefault.platformCommissionEtb, 0);
  assert.equal(aDefault.workerPayableEtb, 8500);

  // Model A category override (20%)
  const aGuard = calculatePaymentBreakdown(12000, 'maraki_collected', 'Residential Guard', settings);
  assert.equal(aGuard.marakiFeeEtb, 2400);
  assert.equal(aGuard.workerPayableEtb, 9600);

  // Model B default fixed fee (350 ETB tracked separately from worker earnings)
  const bFixed = calculatePaymentBreakdown(8000, 'direct_worker', 'Nannies', settings);
  assert.equal(bFixed.marakiFeeEtb, 0);
  assert.equal(bFixed.platformCommissionEtb, 350);
  assert.equal(bFixed.workerPayableEtb, 8000);

  // Model B category override (8%)
  const bCook = calculatePaymentBreakdown(10000, 'direct_worker', 'Cooks', settings);
  assert.equal(bCook.platformCommissionEtb, 800);
  assert.equal(bCook.workerPayableEtb, 10000);
});

test('8. Idempotency key generation is deterministic and blocks duplicates', () => {
  const k1 = buildIdempotencyKey('emp123', 'req456', 'maraki_collected', 9500.5, '2026-12-26');
  const k2 = buildIdempotencyKey('emp123', 'req456', 'maraki_collected', 9500.5, '2026-12-26');
  const k3 = buildIdempotencyKey('emp123', 'req456', 'direct_worker', 9500.5, '2026-12-26');
  assert.equal(k1, k2);
  assert.notEqual(k1, k3);
  assert.match(k1, /^[a-zA-Z0-9_\-]+$/);
});

test('9-10 & 16. Financial report summary aggregates completed, pending, failed, refunded, and models accurately', () => {
  const base: Omit<PaymentTransactionRecord, 'id' | 'status' | 'paymentModel' | 'grossAmountEtb' | 'marakiFeeEtb' | 'platformCommissionEtb' | 'workerPayableEtb' | 'provider' | 'createdAt'> = {
    idempotencyKey: 'k',
    referenceCode: 'MRK-TX-1',
    employmentType: 'maraki_managed',
    serviceCategory: 'Housekeepers',
    employerUid: 'e1',
    employerName: 'Abebe',
    feeType: 'percentage',
    feeValue: 15,
    providerMode: 'sandbox',
  };

  const txs: PaymentTransactionRecord[] = [
    {
      ...base,
      id: '1',
      paymentModel: 'maraki_collected',
      grossAmountEtb: 10000,
      marakiFeeEtb: 1500,
      platformCommissionEtb: 0,
      workerPayableEtb: 8500,
      provider: 'sandbox',
      status: 'completed',
      createdAt: '2026-11-10T10:00:00Z',
    },
    {
      ...base,
      id: '2',
      paymentModel: 'direct_worker',
      grossAmountEtb: 8000,
      marakiFeeEtb: 0,
      platformCommissionEtb: 400,
      workerPayableEtb: 8000,
      provider: 'telebirr',
      status: 'paid',
      createdAt: '2026-12-05T10:00:00Z',
    },
    {
      ...base,
      id: '3',
      paymentModel: 'maraki_collected',
      grossAmountEtb: 5000,
      marakiFeeEtb: 750,
      platformCommissionEtb: 0,
      workerPayableEtb: 4250,
      provider: 'bank_transfer',
      status: 'awaiting_verification',
      createdAt: '2026-12-08T10:00:00Z',
    },
    {
      ...base,
      id: '4',
      paymentModel: 'maraki_collected',
      grossAmountEtb: 4000,
      marakiFeeEtb: 600,
      platformCommissionEtb: 0,
      workerPayableEtb: 3400,
      provider: 'cbe_birr',
      status: 'failed',
      createdAt: '2026-12-09T10:00:00Z',
    },
    {
      ...base,
      id: '5',
      paymentModel: 'maraki_collected',
      grossAmountEtb: 3000,
      marakiFeeEtb: 450,
      platformCommissionEtb: 0,
      workerPayableEtb: 2550,
      provider: 'sandbox',
      status: 'refunded',
      createdAt: '2026-12-10T10:00:00Z',
    },
  ];

  const summary = summarizeTransactions(txs);
  assert.equal(summary.totalMarakiFeesEtb, 1500);
  assert.equal(summary.totalPlatformCommissionsEtb, 400);
  assert.equal(summary.totalRevenueEtb, 1900);
  assert.equal(summary.totalWorkerPaymentsEtb, 16500);
  assert.equal(summary.pendingEtb, 5000);
  assert.equal(summary.failedEtb, 4000);
  assert.equal(summary.refundedEtb, 3000);
  assert.equal(summary.completedCount, 2);
  assert.equal(summary.byModel.maraki_collected.count, 4);
  assert.equal(summary.byModel.direct_worker.count, 1);
  assert.equal(summary.monthlyRevenue.length, 2);

  // Date filter excludes November
  const decOnly = summarizeTransactions(txs, { from: '2026-12-01' });
  assert.equal(decOnly.completedCount, 1);
  assert.equal(decOnly.totalRevenueEtb, 400);
});

test('CSV export neutralizes spreadsheet formula injection', () => {
  const csv = toCsv(['Ref', 'Note'], [['=SUM(A1:A2)', '+1234']]);
  assert.ok(csv.includes('"\'=SUM(A1:A2)"'));
  assert.ok(csv.includes('"\'+1234"'));
});
