import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  CreditCard,
  ExternalLink,
  Pencil,
  Receipt,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  apiFetch,
  type AdminPaymentsResponse,
  type AdminPaymentsSummary,
  type OrderRecord,
  type PaymentMethodRecord,
} from '../../lib/api.ts';
import { formatEgpPrice } from '../../shared/catalogLogic.ts';
import { ORDER_STATUS_LIST, getOrderStatusMeta } from '../../shared/permissions.ts';

interface PaymentsManagerProps {
  onRefreshPaymentMethods?: () => Promise<void> | void;
  onRefreshOverview?: () => Promise<void> | void;
  onAuthError?: (err: any, fallbackMessage: string) => Promise<void> | void;
}

const DEFAULT_SUMMARY: AdminPaymentsSummary = {
  totalOrdersCount: 0,
  prepaidCount: 0,
  codCount: 0,
  pendingReviewCount: 0,
  completedAmountEgp: 0,
};

const PAYMENT_METHOD_LABEL: Record<string, string> = {
  instapay: 'إنستاباي (InstaPay)',
  visa_mastercard: 'فيزا / ماستركارد',
  cod: 'الدفع عند الاستلام (COD)',
};

const STATUS_BADGE_CLASS: Record<string, string> = {
  amber: 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300',
  sky: 'bg-sky-50 text-sky-700 dark:bg-sky-950/40 dark:text-sky-300',
  indigo: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-300',
  emerald: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300',
  rose: 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300',
};

export const PaymentsManager: React.FC<PaymentsManagerProps> = ({
  onRefreshPaymentMethods,
  onRefreshOverview,
  onAuthError,
}) => {
  const [payments, setPayments] = useState<OrderRecord[]>([]);
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethodRecord[]>([]);
  const [summary, setSummary] = useState<AdminPaymentsSummary>(DEFAULT_SUMMARY);
  const [loading, setLoading] = useState(false);
  const [savingStatusId, setSavingStatusId] = useState<number | null>(null);
  const [pmSaving, setPmSaving] = useState(false);

  const [paymentFilter, setPaymentFilter] = useState<'all' | 'prepaid' | 'pending_review' | 'cod'>('all');
  const [paymentSearch, setPaymentSearch] = useState('');

  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Payment Method Form State
  const [editingPmId, setEditingPmId] = useState<number | null>(null);
  const [pmCode, setPmCode] = useState('');
  const [pmNameEn, setPmNameEn] = useState('');
  const [pmNameAr, setPmNameAr] = useState('');
  const [pmDescEn, setPmDescEn] = useState('');
  const [pmDescAr, setPmDescAr] = useState('');
  const [pmInstrEn, setPmInstrEn] = useState('');
  const [pmInstrAr, setPmInstrAr] = useState('');
  const [pmAccountLabelEn, setPmAccountLabelEn] = useState('');
  const [pmAccountLabelAr, setPmAccountLabelAr] = useState('');
  const [pmAccountValue, setPmAccountValue] = useState('');
  const [pmIconType, setPmIconType] = useState<'instapay' | 'card' | 'cod' | 'custom'>('custom');
  const [pmRequiresSenderName, setPmRequiresSenderName] = useState(false);
  const [pmRequiresSenderPhone, setPmRequiresSenderPhone] = useState(false);
  const [pmRequiresTxRef, setPmRequiresTxRef] = useState(false);
  const [pmRequiresScreenshot, setPmRequiresScreenshot] = useState(false);
  const [pmIsActive, setPmIsActive] = useState(true);
  const [pmSortOrder, setPmSortOrder] = useState('10');

  const loadPaymentsData = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await apiFetch<AdminPaymentsResponse>('/api/admin/payments');
      setPayments(Array.isArray(res?.payments) ? res.payments : []);
      setPaymentMethods(Array.isArray(res?.paymentMethods) ? res.paymentMethods : []);
      setSummary(res?.summary || DEFAULT_SUMMARY);
    } catch (err: any) {
      if (onAuthError && err?.status === 401) {
        await onAuthError(err, 'انتهت الجلسة.');
        return;
      }
      setErrorMsg(err?.message || 'تعذر تحميل سجل المدفوعات ووسائل الدفع.');
    } finally {
      setLoading(false);
    }
  }, [onAuthError]);

  useEffect(() => {
    void loadPaymentsData();
  }, [loadPaymentsData]);

  const handleUpdatePaymentStatus = async (orderId: number, status: string) => {
    setErrorMsg('');
    setStatusMsg('');
    setSavingStatusId(orderId);
    try {
      await apiFetch(`/api/admin/payments/${orderId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      setStatusMsg('تم تحديث حالة الدفع والطلب وإشعار العميل بنجاح.');
      await loadPaymentsData();
      await onRefreshOverview?.();
    } catch (err: any) {
      if (onAuthError && err?.status === 401) {
        await onAuthError(err, 'انتهت الجلسة.');
        return;
      }
      setErrorMsg(err?.message || 'تعذر تحديث حالة الدفع.');
    } finally {
      setSavingStatusId(null);
    }
  };

  const resetPaymentMethodForm = () => {
    setEditingPmId(null);
    setPmCode('');
    setPmNameEn('');
    setPmNameAr('');
    setPmDescEn('');
    setPmDescAr('');
    setPmInstrEn('');
    setPmInstrAr('');
    setPmAccountLabelEn('');
    setPmAccountLabelAr('');
    setPmAccountValue('');
    setPmIconType('custom');
    setPmRequiresSenderName(false);
    setPmRequiresSenderPhone(false);
    setPmRequiresTxRef(false);
    setPmRequiresScreenshot(false);
    setPmIsActive(true);
    setPmSortOrder('10');
  };

  const startEditPaymentMethod = (pm: PaymentMethodRecord) => {
    setEditingPmId(pm.id);
    setPmCode(pm.code);
    setPmNameEn(pm.name_en);
    setPmNameAr(pm.name_ar);
    setPmDescEn(pm.description_en || '');
    setPmDescAr(pm.description_ar || '');
    setPmInstrEn(pm.instructions_en || '');
    setPmInstrAr(pm.instructions_ar || '');
    setPmAccountLabelEn(pm.account_label_en || '');
    setPmAccountLabelAr(pm.account_label_ar || '');
    setPmAccountValue(pm.account_value || '');
    setPmIconType(pm.icon_type || 'custom');
    setPmRequiresSenderName(Boolean(pm.requires_sender_name));
    setPmRequiresSenderPhone(Boolean(pm.requires_sender_phone));
    setPmRequiresTxRef(Boolean(pm.requires_tx_ref));
    setPmRequiresScreenshot(Boolean(pm.requires_screenshot));
    setPmIsActive(Boolean(pm.is_active));
    setPmSortOrder(String(pm.sort_order ?? 10));
    setStatusMsg('');
    setErrorMsg('');
  };

  const handleSavePaymentMethod = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setStatusMsg('');
    setPmSaving(true);
    try {
      const payload = {
        code: pmCode.trim(),
        name_en: pmNameEn.trim(),
        name_ar: pmNameAr.trim() || pmNameEn.trim(),
        description_en: pmDescEn.trim(),
        description_ar: pmDescAr.trim(),
        instructions_en: pmInstrEn.trim(),
        instructions_ar: pmInstrAr.trim(),
        account_label_en: pmAccountLabelEn.trim(),
        account_label_ar: pmAccountLabelAr.trim(),
        account_value: pmAccountValue.trim(),
        icon_type: pmIconType,
        requires_sender_name: pmRequiresSenderName,
        requires_sender_phone: pmRequiresSenderPhone,
        requires_tx_ref: pmRequiresTxRef,
        requires_screenshot: pmRequiresScreenshot,
        is_active: pmIsActive,
        sort_order: Number(pmSortOrder) || 10,
      };

      if (editingPmId) {
        await apiFetch(`/api/admin/payment-methods/${editingPmId}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        setStatusMsg('تم تحديث وسيلة الدفع بنجاح.');
      } else {
        await apiFetch('/api/admin/payment-methods', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        setStatusMsg('تمت إضافة وسيلة الدفع الجديدة بنجاح.');
      }
      resetPaymentMethodForm();
      await loadPaymentsData();
      await onRefreshPaymentMethods?.();
    } catch (err: any) {
      if (onAuthError && err?.status === 401) {
        await onAuthError(err, 'انتهت الجلسة.');
        return;
      }
      setErrorMsg(err?.message || 'فشل حفظ وسيلة الدفع.');
    } finally {
      setPmSaving(false);
    }
  };

  const handleTogglePaymentMethodActive = async (pm: PaymentMethodRecord) => {
    setErrorMsg('');
    setStatusMsg('');
    try {
      await apiFetch(`/api/admin/payment-methods/${pm.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ is_active: !pm.is_active }),
      });
      await loadPaymentsData();
      await onRefreshPaymentMethods?.();
    } catch (err: any) {
      setErrorMsg(err?.message || 'فشل تحديث وسيلة الدفع.');
    }
  };

  const handleDeletePaymentMethod = async (id: number) => {
    setErrorMsg('');
    setStatusMsg('');
    try {
      await apiFetch(`/api/admin/payment-methods/${id}`, { method: 'DELETE' });
      if (editingPmId === id) resetPaymentMethodForm();
      setStatusMsg('تم حذف وسيلة الدفع.');
      await loadPaymentsData();
      await onRefreshPaymentMethods?.();
    } catch (err: any) {
      setErrorMsg(err?.message || 'فشل حذف وسيلة الدفع.');
    }
  };

  const filteredPayments = useMemo(() => {
    const q = paymentSearch.trim().toLowerCase();
    return payments.filter((p) => {
      const method = String(p.payment_method || '').toLowerCase();
      const status = String(p.status || '').toLowerCase();
      if (paymentFilter === 'prepaid' && method === 'cod') return false;
      if (paymentFilter === 'cod' && method !== 'cod') return false;
      if (paymentFilter === 'pending_review' && (method === 'cod' || status !== 'pending')) return false;
      if (!q) return true;
      return (
        String(p.order_code || '').toLowerCase().includes(q) ||
        String(p.customer_name || '').toLowerCase().includes(q) ||
        String(p.customer_phone || '').toLowerCase().includes(q) ||
        String(p.tx_reference || '').toLowerCase().includes(q) ||
        String(p.payment_sender_name || '').toLowerCase().includes(q)
      );
    });
  }, [payments, paymentFilter, paymentSearch]);

  return (
    <div className="space-y-6">
      {statusMsg && (
        <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 px-4 py-3 text-xs sm:text-sm font-semibold text-emerald-700 dark:text-emerald-300 flex items-center justify-between gap-2">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{statusMsg}</span>
          </span>
          <button type="button" onClick={() => setStatusMsg('')} className="cursor-pointer">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 px-4 py-3 text-xs sm:text-sm font-semibold text-rose-700 dark:text-rose-300 flex items-center justify-between gap-2"
        >
          <span className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </span>
          <button type="button" onClick={() => setErrorMsg('')} className="cursor-pointer">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Summary KPIs for Payments Only */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-1">
          <div className="text-xs font-bold text-slate-500">تحويلات بانتظار المراجعة</div>
          <div className="text-2xl font-extrabold font-mono-num text-amber-600 dark:text-amber-400">
            {summary.pendingReviewCount}
          </div>
          <div className="text-[11px] font-semibold text-slate-500">إنستاباي / بطاقات قيد التأكيد</div>
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-1">
          <div className="text-xs font-bold text-slate-500">مدفوعات إلكترونية وتحويلات</div>
          <div className="text-2xl font-extrabold font-mono-num text-[#0099E5]">
            {summary.prepaidCount}
          </div>
          <div className="text-[11px] font-semibold text-slate-500">مقابل {summary.codCount} عند الاستلام</div>
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-1">
          <div className="text-xs font-bold text-slate-500">إجمالي معاملات الدفع</div>
          <div className="text-2xl font-extrabold font-mono-num text-slate-900 dark:text-white">
            {summary.totalOrdersCount}
          </div>
          <div className="text-[11px] font-semibold text-slate-500">كافة الطلبات المسجلة</div>
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-1">
          <div className="text-xs font-bold text-slate-500">صافي قيمة المعاملات النشطة</div>
          <div className="text-xl font-extrabold font-mono-num text-emerald-700 dark:text-emerald-400">
            {formatEgpPrice(summary.completedAmountEgp)}
          </div>
          <div className="text-[11px] font-semibold text-slate-500">باستثناء الطلبات الملغاة</div>
        </div>
      </div>

      {/* Payment Transactions & Proofs Verification Log */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <Receipt className="w-4 h-4 text-[#0099E5]" />
              <span>سجل المدفوعات وإيصالات التحويل ({filteredPayments.length})</span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              مراجعة مراجع التحويل والصور المرفقة وتأكيد استلام المبلغ لكل طلب.
            </p>
          </div>
          <button
            type="button"
            onClick={loadPaymentsData}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>تحديث السجل</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {[
            { id: 'all', label: `الكل (${payments.length})` },
            { id: 'pending_review', label: `بانتظار مراجعة الدفع (${summary.pendingReviewCount})` },
            { id: 'prepaid', label: `دفع إلكتروني / تحويل (${summary.prepaidCount})` },
            { id: 'cod', label: `الدفع عند الاستلام (${summary.codCount})` },
          ].map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setPaymentFilter(f.id as any)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                paymentFilter === f.id
                  ? 'bg-[#162A45] text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
              }`}
            >
              {f.label}
            </button>
          ))}

          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" />
            <input
              type="search"
              value={paymentSearch}
              onChange={(e) => setPaymentSearch(e.target.value)}
              placeholder="بحث برقم الطلب أو العميل أو المرجع (Ref)..."
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 ps-9 pe-3 py-1.5 text-xs"
            />
          </div>
        </div>

        {loading && payments.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-500">جاري تحميل سجل المدفوعات...</div>
        ) : filteredPayments.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-500">
            لا توجد معاملات دفع مطابقة للتصفية الحالية.
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {filteredPayments.map((ord) => {
              const meta = getOrderStatusMeta(ord.status);
              const methodCode = String(ord.payment_method || '').toLowerCase();
              const methodLabel =
                PAYMENT_METHOD_LABEL[methodCode] ||
                paymentMethods.find((m) => m.code.toLowerCase() === methodCode)?.name_ar ||
                ord.payment_method;

              return (
                <div
                  key={ord.id}
                  className="py-3.5 flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="space-y-1 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono-num font-extrabold text-sm text-[#0099E5]">
                        {ord.order_code}
                      </span>
                      <span className="font-bold text-xs sm:text-sm text-slate-900 dark:text-white">
                        {ord.customer_name}
                      </span>
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200">
                        {methodLabel}
                      </span>
                      <span
                        className={`text-[11px] font-bold px-2 py-0.5 rounded-md ${
                          STATUS_BADGE_CLASS[meta.tone] || STATUS_BADGE_CLASS.amber
                        }`}
                      >
                        {meta.labelAr}
                      </span>
                    </div>

                    <div className="text-xs text-slate-500 flex flex-wrap items-center gap-2">
                      <span className="font-mono-num font-extrabold text-slate-900 dark:text-white">
                        {formatEgpPrice(ord.total_egp)}
                      </span>
                      {ord.wallet_provider && <span>· {ord.wallet_provider}</span>}
                      {ord.payment_sender_name && <span>· المحوّل: {ord.payment_sender_name}</span>}
                      {(ord.payment_sender_phone || ord.sender_phone) && (
                        <span className="font-mono-num">
                          · {ord.payment_sender_phone || ord.sender_phone}
                        </span>
                      )}
                      {ord.tx_reference && (
                        <span className="font-mono-num text-[#0099E5]">· Ref: {ord.tx_reference}</span>
                      )}
                    </div>

                    {ord.payment_screenshot_url && (
                      <div className="pt-1">
                        <a
                          href={ord.payment_screenshot_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0099E5] hover:underline"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>معاينة إيصال التحويل المرفق</span>
                        </a>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {ord.status === 'pending' && (
                      <button
                        type="button"
                        disabled={savingStatusId === ord.id}
                        onClick={() => handleUpdatePaymentStatus(ord.id, 'confirmed')}
                        className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                      >
                        تأكيد الدفع
                      </button>
                    )}
                    <select
                      value={ord.status}
                      disabled={savingStatusId === ord.id}
                      onChange={(e) => handleUpdatePaymentStatus(ord.id, e.target.value)}
                      aria-label={`حالة دفع الطلب ${ord.order_code}`}
                      className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs font-bold"
                    >
                      {ORDER_STATUS_LIST.map((st) => (
                        <option key={st.value} value={st.value}>
                          {st.labelAr}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Payment Methods Configuration Form */}
      <form
        onSubmit={handleSavePaymentMethod}
        className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <CreditCard className="w-4 h-4 text-[#0099E5]" />
            <span>{editingPmId ? 'تعديل وسيلة الدفع' : 'إضافة وسيلة دفع جديدة'}</span>
          </h2>
          {editingPmId && (
            <button
              type="button"
              onClick={resetPaymentMethodForm}
              className="text-xs font-bold text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
            >
              إلغاء التعديل
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="block text-xs font-bold mb-1">الكود البرمجي *</label>
            <input
              type="text"
              required
              dir="ltr"
              disabled={Boolean(editingPmId)}
              value={pmCode}
              onChange={(e) => setPmCode(e.target.value)}
              placeholder="bank_transfer"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs font-mono-num disabled:opacity-60 text-start"
            />
          </div>

          <div>
            <label className="block text-xs font-bold mb-1">الاسم (إنجليزي) *</label>
            <input
              type="text"
              required
              dir="ltr"
              value={pmNameEn}
              onChange={(e) => setPmNameEn(e.target.value)}
              placeholder="Bank Transfer (CIB / NBE)"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs text-start"
            />
          </div>

          <div>
            <label className="block text-xs font-bold mb-1">الاسم (عربي)</label>
            <input
              type="text"
              value={pmNameAr}
              onChange={(e) => setPmNameAr(e.target.value)}
              placeholder="تحويل بنكي (CIB / الأهلي)"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs font-bold mb-1">الأيقونة</label>
              <select
                value={pmIconType}
                onChange={(e) =>
                  setPmIconType(e.target.value as 'instapay' | 'card' | 'cod' | 'custom')
                }
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-2 text-xs"
              >
                <option value="instapay">InstaPay</option>
                <option value="card">Card / Visa</option>
                <option value="cod">COD</option>
                <option value="custom">Custom</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">الترتيب</label>
              <input
                type="number"
                min={0}
                max={999}
                value={pmSortOrder}
                onChange={(e) => setPmSortOrder(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-2 text-xs font-mono-num"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold mb-1">الوصف المختصر (EN)</label>
            <input
              type="text"
              dir="ltr"
              value={pmDescEn}
              onChange={(e) => setPmDescEn(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs text-start"
            />
          </div>

          <div>
            <label className="block text-xs font-bold mb-1">الوصف المختصر (AR)</label>
            <input
              type="text"
              value={pmDescAr}
              onChange={(e) => setPmDescAr(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs"
            />
          </div>

          <div>
            <label className="block text-xs font-bold mb-1">عنوان الحساب (EN/AR)</label>
            <input
              type="text"
              value={pmAccountLabelAr || pmAccountLabelEn}
              onChange={(e) => {
                setPmAccountLabelAr(e.target.value);
                if (!pmAccountLabelEn) setPmAccountLabelEn(e.target.value);
              }}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs"
            />
          </div>

          <div>
            <label className="block text-xs font-bold mb-1">قيمة الحساب (تظهر للعميل)</label>
            <input
              type="text"
              dir="ltr"
              value={pmAccountValue}
              onChange={(e) => setPmAccountValue(e.target.value)}
              placeholder="pczonestore@instapay"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs font-mono-num text-start"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-bold mb-1">التعليمات للعميل (EN)</label>
            <input
              type="text"
              dir="ltr"
              value={pmInstrEn}
              onChange={(e) => setPmInstrEn(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs text-start"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-bold mb-1">التعليمات للعميل (AR)</label>
            <input
              type="text"
              value={pmInstrAr}
              onChange={(e) => setPmInstrAr(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
          <div className="flex flex-wrap items-center gap-4 text-xs font-bold">
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={pmIsActive}
                onChange={(e) => setPmIsActive(e.target.checked)}
                className="w-4 h-4 accent-[#0099E5]"
              />
              <span>مفعل</span>
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={pmRequiresSenderName}
                onChange={(e) => setPmRequiresSenderName(e.target.checked)}
                className="w-4 h-4 accent-[#0099E5]"
              />
              <span>يتطلب اسم المرسل</span>
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={pmRequiresSenderPhone}
                onChange={(e) => setPmRequiresSenderPhone(e.target.checked)}
                className="w-4 h-4 accent-[#0099E5]"
              />
              <span>يتطلب رقم الهاتف</span>
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={pmRequiresTxRef}
                onChange={(e) => setPmRequiresTxRef(e.target.checked)}
                className="w-4 h-4 accent-[#0099E5]"
              />
              <span>يتطلب رقم مرجعي</span>
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={pmRequiresScreenshot}
                onChange={(e) => setPmRequiresScreenshot(e.target.checked)}
                className="w-4 h-4 accent-[#0099E5]"
              />
              <span>يتطلب سكرين شوت</span>
            </label>
          </div>

          <button
            type="submit"
            disabled={pmSaving}
            className="px-5 py-2.5 rounded-xl bg-[#162A45] hover:bg-[#0099E5] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
          >
            {pmSaving ? 'جاري الحفظ...' : editingPmId ? 'حفظ التعديلات' : 'إضافة وسيلة الدفع'}
          </button>
        </div>
      </form>

      {/* Active Payment Methods List */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-extrabold">وسائل الدفع المتاحة ({paymentMethods.length})</h3>
          <button
            type="button"
            onClick={loadPaymentsData}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>تحديث</span>
          </button>
        </div>

        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {paymentMethods.map((pm) => (
            <div key={pm.id} className="py-3.5 flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold text-sm text-slate-900 dark:text-white">
                    {pm.name_ar || pm.name_en}
                  </span>
                  <span className="text-[11px] font-mono-num text-slate-500">({pm.code})</span>
                  <span
                    className={`text-xs font-extrabold ${
                      pm.is_active
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    — {pm.is_active ? 'مفعل' : 'معطل'}
                  </span>
                </div>
                <div className="text-xs text-slate-500">
                  {pm.description_ar || pm.description_en}
                  {pm.account_value && (
                    <span className="ms-2 font-mono-num font-bold text-[#0099E5]">
                      · {pm.account_value}
                    </span>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleTogglePaymentMethodActive(pm)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer ${
                    pm.is_active
                      ? 'border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-300'
                      : 'border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
                  }`}
                >
                  {pm.is_active ? 'تعطيل' : 'تفعيل'}
                </button>
                <button
                  type="button"
                  onClick={() => startEditPaymentMethod(pm)}
                  aria-label={`تعديل ${pm.code}`}
                  className="p-2 rounded-lg text-[#0099E5] hover:bg-sky-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <Pencil className="w-4 h-4" />
                </button>
                {pm.code !== 'cod' && (
                  <button
                    type="button"
                    onClick={() => handleDeletePaymentMethod(pm.id)}
                    aria-label={`حذف ${pm.code}`}
                    className="p-2 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
