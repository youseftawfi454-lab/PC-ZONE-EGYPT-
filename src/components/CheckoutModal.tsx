import React, { useEffect, useState } from 'react';
import { Banknote, CheckCircle2, Copy, Smartphone, Trash2, Upload, Wallet, X } from 'lucide-react';
import { EGYPT_CITIES, TEXT, type Lang } from '../i18n/translations.ts';
import { apiFetch, type ApiUser, type OrderRecord, type PaymentConfig } from '../lib/api.ts';
import {
  calculateOrderTotals,
  formatEgpPrice,
  validateCheckoutInput,
  type CartItem,
  type PaymentMethod,
  type WalletProvider,
} from '../shared/catalogLogic.ts';

interface CheckoutModalProps {
  open: boolean;
  lang: Lang;
  items: CartItem[];
  couponCode: string;
  user: ApiUser | null;
  paymentConfig: PaymentConfig;
  onClose: () => void;
  onOrderSuccess: (order: OrderRecord) => void;
}

export const CheckoutModal: React.FC<CheckoutModalProps> = ({
  open,
  lang,
  items,
  couponCode,
  user,
  paymentConfig,
  onClose,
  onOrderSuccess,
}) => {
  const t = TEXT[lang];
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [city, setCity] = useState('Cairo');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('instapay');
  const [walletProvider, setWalletProvider] = useState<WalletProvider>('vodafone_cash');
  const [senderPhone, setSenderPhone] = useState('');
  const [paymentSenderName, setPaymentSenderName] = useState('');
  const [paymentSenderPhone, setPaymentSenderPhone] = useState('');
  const [paymentScreenshotUrl, setPaymentScreenshotUrl] = useState('');
  const [uploadingScreenshot, setUploadingScreenshot] = useState(false);
  const [screenshotError, setScreenshotError] = useState('');
  const [txReference, setTxReference] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [copiedKey, setCopiedKey] = useState('');
  const [confirmedOrder, setConfirmedOrder] = useState<OrderRecord | null>(null);

  const prevUserIdRef = React.useRef<number | null>(user?.id ?? null);

  useEffect(() => {
    const prevId = prevUserIdRef.current;
    const nextId = user?.id ?? null;
    prevUserIdRef.current = nextId;

    if (user) {
      setCustomerName((prev) => (prevId !== nextId || !prev ? user.name || '' : prev));
      setCustomerPhone((prev) => (prevId !== nextId || !prev ? user.phone || '' : prev));
      setCustomerEmail((prev) => (prevId !== nextId || !prev ? user.email || '' : prev));
      setAddress((prev) => (prevId !== nextId || !prev ? user.default_address || '' : prev));
    } else if (prevId !== null) {
      setCustomerName('');
      setCustomerPhone('');
      setCustomerEmail('');
      setAddress('');
    }
  }, [user, open]);

  if (!open) return null;

  const totals = calculateOrderTotals(
    items.map((item) => ({
      unitPriceEgp: item.product.price_egp + (item.extraPriceEgp || 0),
      quantity: item.quantity,
    })),
    city,
    couponCode
  );

  const activeWalletNumber =
    walletProvider === 'vodafone_cash'
      ? paymentConfig.vodafoneCashNumber
      : walletProvider === 'etisalat_cash'
        ? paymentConfig.etisalatCashNumber
        : paymentConfig.orangeCashNumber;

  const copyValue = (key: string, value: string) => {
    navigator.clipboard?.writeText(value).catch(() => {});
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(''), 1500);
  };

  const handleScreenshotUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingScreenshot(true);
    setScreenshotError('');
    try {
      const formData = new FormData();
      formData.append('screenshot', file);
      const res = await apiFetch<{ screenshotUrl: string }>('/api/upload-payment-proof', {
        method: 'POST',
        body: formData,
      });
      if (res?.screenshotUrl) {
        setPaymentScreenshotUrl(res.screenshotUrl);
      }
    } catch (err: any) {
      setScreenshotError(
        lang === 'ar'
          ? 'فشل رفع سكرين التحويل. يرجى التأكد من اختيار صورة صحيحة.'
          : (err.message || 'Failed to upload screenshot.')
      );
    } finally {
      setUploadingScreenshot(false);
      e.target.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const effectiveSenderPhone = paymentMethod === 'mobile_wallet' ? (paymentSenderPhone || senderPhone) : '';

    const validation = validateCheckoutInput({
      customerName,
      customerPhone,
      customerEmail,
      city,
      address,
      paymentMethod,
      walletProvider: paymentMethod === 'mobile_wallet' ? walletProvider : '',
      senderPhone: effectiveSenderPhone,
      txReference,
      couponCode,
      paymentSenderName: paymentMethod === 'instapay' ? paymentSenderName : '',
      paymentSenderPhone: effectiveSenderPhone,
      paymentScreenshotUrl,
    });

    if (!validation.valid) {
      setErrorMsg(lang === 'ar' ? validation.errorAr : validation.errorEn);
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiFetch<{ order: OrderRecord }>('/api/orders', {
        method: 'POST',
        body: JSON.stringify({
          customerName,
          customerPhone,
          customerEmail,
          city,
          address,
          notes,
          paymentMethod,
          walletProvider: paymentMethod === 'mobile_wallet' ? walletProvider : '',
          senderPhone: effectiveSenderPhone,
          paymentSenderName: paymentMethod === 'instapay' ? paymentSenderName : '',
          paymentSenderPhone: effectiveSenderPhone,
          paymentScreenshotUrl,
          txReference,
          couponCode,
          items: items.map((item) => ({
            productId: item.product.id,
            quantity: item.quantity,
            customization: item.customization || '',
            extraPriceEgp: item.extraPriceEgp || 0,
          })),
        }),
      });

      setConfirmedOrder(res.order);
      onOrderSuccess(res.order);
    } catch (err: any) {
      setErrorMsg(
        (lang === 'ar' && err.errorAr) ||
          err.message ||
          (lang === 'ar' ? 'تعذر إرسال الطلب.' : 'Could not complete order.')
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleCloseModal = () => {
    setConfirmedOrder(null);
    setErrorMsg('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-label={t.checkout}
    >
      <div className="w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-5 sm:p-7">
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">
            {confirmedOrder
              ? lang === 'ar'
                ? 'تم استلام طلبك بنجاح!'
                : 'Order Confirmed!'
              : t.checkout}
          </h2>
          <button
            type="button"
            onClick={handleCloseModal}
            aria-label={lang === 'ar' ? 'إغلاق' : 'Close'}
            className="p-2 rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {confirmedOrder ? (
          <div className="space-y-5">
            <div className="rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 p-5 text-center space-y-2">
              <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto" />
              <p className="text-sm font-semibold text-emerald-800 dark:text-emerald-300">
                {lang === 'ar'
                  ? 'شكراً لتسوقك من بي سي زون إيجيبت. تم تسجيل طلبك في قاعدة البيانات.'
                  : 'Thank you for shopping with PC Zone Egypt. Your order is saved.'}
              </p>
              <div className="text-xl font-extrabold text-slate-900 dark:text-white font-mono-num">
                {confirmedOrder.order_code}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 p-4 space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-500">{lang === 'ar' ? 'العميل' : 'Customer'}</span>
                <span className="font-bold">{confirmedOrder.customer_name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">{lang === 'ar' ? 'الهاتف' : 'Phone'}</span>
                <span className="font-mono-num font-bold">{confirmedOrder.customer_phone}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">{lang === 'ar' ? 'طريقة الدفع' : 'Payment'}</span>
                <span className="font-bold uppercase">
                  {confirmedOrder.payment_method === 'mobile_wallet'
                    ? `${confirmedOrder.wallet_provider.replace('_', ' ')}`
                    : confirmedOrder.payment_method}
                </span>
              </div>
              <div className="flex justify-between text-base font-extrabold pt-2 border-t border-slate-100 dark:border-slate-800">
                <span>{t.total}</span>
                <span className="text-purple-700 dark:text-purple-400 font-mono-num">
                  {formatEgpPrice(confirmedOrder.total_egp)}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleCloseModal}
              className="w-full py-3 rounded-xl bg-purple-700 hover:bg-purple-800 text-white font-bold text-sm cursor-pointer"
            >
              {lang === 'ar' ? 'العودة للمتجر' : 'Back to Store'}
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5">
            {errorMsg && (
              <div
                role="alert"
                className="rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 px-4 py-3 text-sm font-semibold text-rose-700 dark:text-rose-300"
              >
                {errorMsg}
              </div>
            )}

            {/* Shipping Details */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  {lang === 'ar' ? 'الاسم بالكامل *' : 'Full Name *'}
                </label>
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm focus:outline-none focus:border-purple-600"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  {lang === 'ar' ? 'رقم الموبايل المصري *' : 'Egyptian Mobile *'}
                </label>
                <input
                  type="tel"
                  required
                  placeholder="01012345678"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm font-mono-num focus:outline-none focus:border-purple-600"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  {lang === 'ar' ? 'البريد الإلكتروني (اختياري)' : 'Email (optional)'}
                </label>
                <input
                  type="email"
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm focus:outline-none focus:border-purple-600"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  {lang === 'ar' ? 'المحافظة *' : 'Governorate *'}
                </label>
                <select
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm focus:outline-none focus:border-purple-600"
                >
                  {EGYPT_CITIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {lang === 'ar' ? c.ar : c.en}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  {lang === 'ar' ? 'عنوان التوصيل بالتفصيل *' : 'Detailed Delivery Address *'}
                </label>
                <input
                  type="text"
                  required
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder={lang === 'ar' ? 'الحي، الشارع، رقم العقار، الشقة' : 'District, Street, Building, Apartment'}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm focus:outline-none focus:border-purple-600"
                />
              </div>
            </div>

            {/* Egyptian Payment Methods */}
            <div className="space-y-3">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                {lang === 'ar' ? 'اختر طريقة الدفع في مصر *' : 'Select Egyptian Payment Method *'}
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <button
                  type="button"
                  onClick={() => setPaymentMethod('instapay')}
                  className={`p-3 rounded-2xl border text-start transition-colors cursor-pointer ${
                    paymentMethod === 'instapay'
                      ? 'border-purple-600 bg-purple-50 dark:bg-purple-950/50'
                      : 'border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <Smartphone className="w-5 h-5 text-purple-700 dark:text-purple-400 mb-1.5" />
                  <div className="text-sm font-extrabold text-slate-900 dark:text-white">
                    {lang === 'ar' ? 'انستا باي' : 'InstaPay'}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {lang === 'ar' ? 'تحويل فوري' : 'Instant IPA transfer'}
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setPaymentMethod('mobile_wallet')}
                  className={`p-3 rounded-2xl border text-start transition-colors cursor-pointer ${
                    paymentMethod === 'mobile_wallet'
                      ? 'border-purple-600 bg-purple-50 dark:bg-purple-950/50'
                      : 'border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <Wallet className="w-5 h-5 text-rose-600 mb-1.5" />
                  <div className="text-sm font-extrabold text-slate-900 dark:text-white">
                    {lang === 'ar' ? 'محفظة إلكترونية' : 'Mobile Wallet'}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {lang === 'ar' ? 'فودافون / اتصالات / أورنج' : 'Vodafone / Etisalat / Orange'}
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setPaymentMethod('cod')}
                  className={`p-3 rounded-2xl border text-start transition-colors cursor-pointer ${
                    paymentMethod === 'cod'
                      ? 'border-purple-600 bg-purple-50 dark:bg-purple-950/50'
                      : 'border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <Banknote className="w-5 h-5 text-emerald-600 mb-1.5" />
                  <div className="text-sm font-extrabold text-slate-900 dark:text-white">
                    {lang === 'ar' ? 'الدفع عند الاستلام' : 'Cash on Delivery'}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {lang === 'ar' ? 'نقداً للمندوب' : 'Pay cash to courier'}
                  </div>
                </button>
              </div>

              {/* InstaPay Transfer Box */}
              {paymentMethod === 'instapay' && (
                <div className="rounded-2xl border border-purple-200 dark:border-purple-800 bg-purple-50/60 dark:bg-purple-950/30 p-4 space-y-3.5">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-200">
                      {lang === 'ar' ? 'حساب انستا باي للتحويل:' : 'InstaPay Handle (IPA):'}{' '}
                      <span className="font-mono-num font-extrabold text-purple-700 dark:text-purple-300">
                        {paymentConfig.instapayHandle}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => copyValue('ipa', paymentConfig.instapayHandle)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>{copiedKey === 'ipa' ? (lang === 'ar' ? 'تم النسخ' : 'Copied') : (lang === 'ar' ? 'نسخ' : 'Copy')}</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold mb-1 text-slate-700 dark:text-slate-200">
                        {lang === 'ar' ? 'اسم الحساب المحوّل منه *' : 'Sender InstaPay Account Name *'}
                      </label>
                      <input
                        type="text"
                        required
                        placeholder={lang === 'ar' ? 'مثال: يوسف توفيق أو user@instapay' : 'e.g. Yousef Tawfik or user@instapay'}
                        value={paymentSenderName}
                        onChange={(e) => setPaymentSenderName(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold mb-1 text-slate-700 dark:text-slate-200">
                        {lang === 'ar' ? 'رقم مرجع العملية (اختياري)' : 'Transaction Reference (optional)'}
                      </label>
                      <input
                        type="text"
                        placeholder="IPN-948271"
                        value={txReference}
                        onChange={(e) => setTxReference(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm font-mono-num"
                      />
                    </div>
                  </div>

                  {/* Transfer Screenshot Upload Field */}
                  <div className="pt-2 border-t border-purple-200/70 dark:border-purple-800/70 space-y-2">
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
                      {lang === 'ar' ? 'إرفاق سكرين التحويل' : 'Transfer Screenshot'}
                    </label>

                    {paymentScreenshotUrl ? (
                      <div className="flex items-center gap-3 p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-purple-300 dark:border-purple-700">
                        <img
                          src={paymentScreenshotUrl}
                          alt="Transfer Proof"
                          className="w-14 h-14 object-cover rounded-lg border border-slate-200 dark:border-slate-800"
                        />
                        <div className="flex-1 min-w-0">
                          <div className="text-xs font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>{lang === 'ar' ? 'تم إرفاق سكرين التحويل بنجاح' : 'Screenshot attached'}</span>
                          </div>
                          <a
                            href={paymentScreenshotUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[11px] text-purple-600 dark:text-purple-400 hover:underline truncate block"
                          >
                            {lang === 'ar' ? 'معاينة الصورة بالحجم الكامل' : 'View full screenshot'}
                          </a>
                        </div>
                        <button
                          type="button"
                          onClick={() => setPaymentScreenshotUrl('')}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                          title={lang === 'ar' ? 'حذف الصورة' : 'Remove image'}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <div>
                        <label className="flex flex-col items-center justify-center p-3.5 border-2 border-dashed border-purple-300 dark:border-purple-800 rounded-xl bg-white dark:bg-slate-900 hover:bg-purple-50/50 dark:hover:bg-purple-950/40 transition-colors cursor-pointer">
                          <Upload className="w-5 h-5 text-purple-600 mb-1" />
                          <span className="text-xs font-bold text-purple-700 dark:text-purple-300">
                            {uploadingScreenshot
                              ? (lang === 'ar' ? 'جاري رفع السكرين...' : 'Uploading...')
                              : (lang === 'ar' ? 'اضغط لاختيار صورة سكرين شوت التحويل من جهازك' : 'Click to select transfer screenshot')}
                          </span>
                          <span className="text-[10px] text-slate-400 mt-0.5">PNG, JPG, WEBP (Max 10MB)</span>
                          <input
                            type="file"
                            accept="image/*"
                            disabled={uploadingScreenshot}
                            onChange={handleScreenshotUpload}
                            className="hidden"
                          />
                        </label>
                        {screenshotError && (
                          <p className="text-xs font-bold text-rose-600 mt-1">{screenshotError}</p>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Mobile Wallet Selector & Transfer Box */}
              {paymentMethod === 'mobile_wallet' && (
                <div className="rounded-2xl border border-rose-200 dark:border-rose-900 bg-rose-50/50 dark:bg-rose-950/25 p-4 space-y-3.5">
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { id: 'vodafone_cash' as WalletProvider, ar: 'فودافون كاش', en: 'Vodafone Cash' },
                      { id: 'etisalat_cash' as WalletProvider, ar: 'اتصالات كاش', en: 'Etisalat Cash' },
                      { id: 'orange_cash' as WalletProvider, ar: 'أورنج كاش', en: 'Orange Cash' },
                    ].map((w) => (
                      <button
                        key={w.id}
                        type="button"
                        onClick={() => setWalletProvider(w.id)}
                        className={`py-2 px-2.5 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                          walletProvider === w.id
                            ? 'border-rose-600 bg-rose-600 text-white'
                            : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        {lang === 'ar' ? w.ar : w.en}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-200">
                      {lang === 'ar' ? 'رقم المحفظة للتحويل:' : 'Transfer to Wallet Number:'}{' '}
                      <span className="font-mono-num font-extrabold text-rose-700 dark:text-rose-400">
                        {activeWalletNumber}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => copyValue('wallet', activeWalletNumber)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>{copiedKey === 'wallet' ? (lang === 'ar' ? 'تم النسخ' : 'Copied') : (lang === 'ar' ? 'نسخ' : 'Copy')}</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold mb-1 text-slate-700 dark:text-slate-200">
                        {lang === 'ar' ? 'رقم التحويل (رقم المحفظة المُرسِل) *' : 'Sender Wallet Number *'}
                      </label>
                      <input
                        type="tel"
                        required
                        placeholder="01012345678"
                        value={paymentSenderPhone}
                        onChange={(e) => setPaymentSenderPhone(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm font-mono-num"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold mb-1 text-slate-700 dark:text-slate-200">
                        {lang === 'ar' ? 'رقم مرجع التحويل (اختياري)' : 'Transaction Reference (optional)'}
                      </label>
                      <input
                        type="text"
                        placeholder="TX-839201"
                        value={txReference}
                        onChange={(e) => setTxReference(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm font-mono-num"
                      />
                    </div>
                  </div>

                  {/* Transfer Screenshot Upload Field */}
                  <div className="pt-2 border-t border-rose-200/70 dark:border-rose-900/70 space-y-2">
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
                      {lang === 'ar' ? 'إرفاق سكرين التحويل' : 'Transfer Screenshot'}
                    </label>

                    {paymentScreenshotUrl ? (
                      <div className="flex items-center gap-3 p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-rose-300 dark:border-rose-700">
                        <img
                          src={paymentScreenshotUrl}
                          alt="Transfer Proof"
                          className="w-14 h-14 object-cover rounded-lg border border-slate-200 dark:border-slate-800"
                        />
                        <div className="flex-1 min-w-0">
                          <div className="text-xs font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>{lang === 'ar' ? 'تم إرفاق سكرين التحويل بنجاح' : 'Screenshot attached'}</span>
                          </div>
                          <a
                            href={paymentScreenshotUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[11px] text-rose-600 dark:text-rose-400 hover:underline truncate block"
                          >
                            {lang === 'ar' ? 'معاينة الصورة بالحجم الكامل' : 'View full screenshot'}
                          </a>
                        </div>
                        <button
                          type="button"
                          onClick={() => setPaymentScreenshotUrl('')}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                          title={lang === 'ar' ? 'حذف الصورة' : 'Remove image'}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <div>
                        <label className="flex flex-col items-center justify-center p-3.5 border-2 border-dashed border-rose-300 dark:border-rose-800 rounded-xl bg-white dark:bg-slate-900 hover:bg-rose-50/50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer">
                          <Upload className="w-5 h-5 text-rose-600 mb-1" />
                          <span className="text-xs font-bold text-rose-700 dark:text-rose-300">
                            {uploadingScreenshot
                              ? (lang === 'ar' ? 'جاري رفع السكرين...' : 'Uploading...')
                              : (lang === 'ar' ? 'اضغط لاختيار صورة سكرين شوت التحويل من جهازك' : 'Click to select transfer screenshot')}
                          </span>
                          <span className="text-[10px] text-slate-400 mt-0.5">PNG, JPG, WEBP (Max 10MB)</span>
                          <input
                            type="file"
                            accept="image/*"
                            disabled={uploadingScreenshot}
                            onChange={handleScreenshotUpload}
                            className="hidden"
                          />
                        </label>
                        {screenshotError && (
                          <p className="text-xs font-bold text-rose-600 mt-1">{screenshotError}</p>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {paymentMethod === 'cod' && (
                <div className="rounded-2xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50/50 dark:bg-emerald-950/25 p-3.5 text-xs sm:text-sm text-emerald-800 dark:text-emerald-300 font-medium">
                  {lang === 'ar'
                    ? 'يمكنك فحص الجهاز والتأكد من مطابقته للمواصفات قبل الدفع نقداً للمندوب.'
                    : 'Inspect your order on delivery before paying cash to the courier.'}
                </div>
              )}
            </div>

            {/* Notes */}
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                {lang === 'ar' ? 'ملاحظات التوصيل (اختياري)' : 'Delivery Notes (optional)'}
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2 text-sm"
              />
            </div>

            {/* Order Summary Bar */}
            <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/60 p-4 space-y-1.5 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-500">{t.subtotal}</span>
                <span className="font-bold font-mono-num">{formatEgpPrice(totals.subtotalEgp)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">{t.shipping}</span>
                <span className="font-bold">
                  {totals.shippingEgp === 0 ? t.free : formatEgpPrice(totals.shippingEgp)}
                </span>
              </div>
              <div className="flex justify-between text-base font-extrabold pt-2 border-t border-slate-200 dark:border-slate-700">
                <span>{t.total}</span>
                <span className="text-purple-700 dark:text-purple-400 font-mono-num">
                  {formatEgpPrice(totals.totalEgp)}
                </span>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3.5 rounded-xl bg-purple-700 hover:bg-purple-800 text-white font-extrabold text-sm shadow-sm transition-colors disabled:opacity-60 cursor-pointer"
            >
              {submitting
                ? lang === 'ar'
                  ? 'جاري تأكيد الطلب...'
                  : 'Submitting Order...'
                : lang === 'ar'
                  ? `تأكيد الطلب (${formatEgpPrice(totals.totalEgp)})`
                  : `Place Order (${formatEgpPrice(totals.totalEgp)})`}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
