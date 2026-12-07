import React, { useEffect, useMemo, useState } from 'react';
import {
  Banknote,
  CheckCircle2,
  Copy,
  CreditCard,
  ShieldCheck,
  Smartphone,
  Trash2,
  Upload,
  Wallet,
  X,
} from 'lucide-react';
import { EGYPT_CITIES, TEXT, type Lang } from '../i18n/translations.ts';
import {
  apiFetch,
  setAuthToken,
  type ApiUser,
  type OrderRecord,
  type PaymentConfig,
  type PaymentMethodRecord,
} from '../lib/api.ts';
import {
  calculateOrderTotals,
  formatEgpPrice,
  validateCheckoutInput,
  type CartItem,
  type PaymentMethod,
} from '../shared/catalogLogic.ts';

interface CheckoutModalProps {
  open: boolean;
  lang: Lang;
  items: CartItem[];
  couponCode: string;
  user: ApiUser | null;
  paymentConfig: PaymentConfig;
  paymentMethods?: PaymentMethodRecord[];
  onClose: () => void;
  onOrderSuccess: (order: OrderRecord) => void;
  onAuthSuccess?: (user: ApiUser, token?: string) => void;
  onOpenAccount?: () => void;
}

const FALLBACK_PAYMENT_METHODS: PaymentMethodRecord[] = [
  {
    id: 1,
    code: 'instapay',
    name_en: 'InstaPay',
    name_ar: 'إنستاباي (InstaPay)',
    description_en: 'Instant IPA transfer',
    description_ar: 'تحويل فوري عبر إنستاباي',
    instructions_en: 'Transfer to our InstaPay handle and attach your transfer screenshot.',
    instructions_ar: 'حوّل المبلغ إلى حساب إنستاباي وأرفق سكرين التحويل.',
    account_label_en: 'InstaPay Handle (IPA)',
    account_label_ar: 'حساب إنستاباي للتحويل',
    account_value: 'pczonestore@instapay',
    icon_type: 'instapay',
    requires_sender_name: true,
    requires_sender_phone: false,
    requires_tx_ref: false,
    requires_screenshot: true,
    is_active: true,
    sort_order: 1,
  },
  {
    id: 2,
    code: 'visa_mastercard',
    name_en: 'Visa & Mastercard',
    name_ar: 'فيزا وماستركارد',
    description_en: 'Bank Card Payment',
    description_ar: 'بطاقة بنكية Visa / Mastercard',
    instructions_en: 'Enter cardholder name and last 4 digits of your card for order verification.',
    instructions_ar: 'أدخل اسم حامل البطاقة وآخر 4 أرقام من البطاقة لتأكيد الطلب.',
    account_label_en: 'Accepted Cards',
    account_label_ar: 'البطاقات المقبولة',
    account_value: 'VISA / MASTERCARD (EGP)',
    icon_type: 'card',
    requires_sender_name: true,
    requires_sender_phone: false,
    requires_tx_ref: false,
    requires_screenshot: false,
    is_active: true,
    sort_order: 2,
  },
  {
    id: 3,
    code: 'cod',
    name_en: 'Cash on Delivery',
    name_ar: 'الدفع عند الاستلام',
    description_en: 'Pay cash to courier',
    description_ar: 'نقداً عند استلام الطلب',
    instructions_en: 'Inspect your order on delivery before paying cash to the courier.',
    instructions_ar: 'يمكنك فحص الجهاز والتأكد من مطابقته للمواصفات قبل الدفع نقداً للمندوب.',
    account_label_en: '',
    account_label_ar: '',
    account_value: '',
    icon_type: 'cod',
    requires_sender_name: false,
    requires_sender_phone: false,
    requires_tx_ref: false,
    requires_screenshot: false,
    is_active: true,
    sort_order: 3,
  },
];

export const CheckoutModal: React.FC<CheckoutModalProps> = ({
  open,
  lang,
  items,
  couponCode,
  user,
  paymentConfig,
  paymentMethods,
  onClose,
  onOrderSuccess,
  onAuthSuccess,
  onOpenAccount,
}) => {
  const t = TEXT[lang];
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [createAccount, setCreateAccount] = useState(false);
  const [accountPassword, setAccountPassword] = useState('');
  const [city, setCity] = useState('Cairo');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('instapay');
  const [paymentSenderName, setPaymentSenderName] = useState('');
  const [paymentSenderPhone, setPaymentSenderPhone] = useState('');
  const [cardLast4, setCardLast4] = useState('');
  const [paymentScreenshotUrl, setPaymentScreenshotUrl] = useState('');
  const [uploadingScreenshot, setUploadingScreenshot] = useState(false);
  const [screenshotError, setScreenshotError] = useState('');
  const [txReference, setTxReference] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [copiedKey, setCopiedKey] = useState('');
  const [confirmedOrder, setConfirmedOrder] = useState<OrderRecord | null>(null);
  const [accountCreatedInCheckout, setAccountCreatedInCheckout] = useState(false);

  const activeMethods = useMemo(() => {
    const source = paymentMethods && paymentMethods.length > 0 ? paymentMethods : FALLBACK_PAYMENT_METHODS;
    return source
      .filter((m) => m.is_active && m.code.toLowerCase() !== 'mobile_wallet')
      .sort((a, b) => a.sort_order - b.sort_order || a.id - b.id);
  }, [paymentMethods]);

  const selectedMethodConfig = useMemo(
    () =>
      activeMethods.find((m) => m.code.toLowerCase() === String(paymentMethod).toLowerCase()) ||
      activeMethods[0] ||
      FALLBACK_PAYMENT_METHODS[0],
    [activeMethods, paymentMethod]
  );

  useEffect(() => {
    if (activeMethods.length > 0) {
      const stillValid = activeMethods.some((m) => m.code.toLowerCase() === String(paymentMethod).toLowerCase());
      if (!stillValid) {
        setPaymentMethod(activeMethods[0].code);
      }
    }
  }, [activeMethods, paymentMethod]);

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

  const activeCode = selectedMethodConfig.code.toLowerCase();
  const displayAccountValue =
    activeCode === 'instapay'
      ? selectedMethodConfig.account_value || paymentConfig.instapayHandle
      : selectedMethodConfig.account_value;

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
          : err.message || 'Failed to upload screenshot.'
      );
    } finally {
      setUploadingScreenshot(false);
      e.target.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const validation = validateCheckoutInput({
      customerName,
      customerPhone,
      customerEmail,
      city,
      address,
      paymentMethod: activeCode,
      senderPhone: paymentSenderPhone,
      txReference,
      couponCode,
      paymentSenderName,
      paymentSenderPhone,
      paymentScreenshotUrl,
      cardLast4: activeCode === 'visa_mastercard' ? cardLast4 : undefined,
      methodConfig: selectedMethodConfig,
    });

    if (!validation.valid) {
      setErrorMsg(lang === 'ar' ? validation.errorAr : validation.errorEn);
      return;
    }

    if (!user && createAccount) {
      const cleanEmail = customerEmail.trim();
      if (!cleanEmail || !cleanEmail.includes('@') || cleanEmail.length < 5) {
        setErrorMsg(
          lang === 'ar'
            ? 'يرجى إدخال بريد إلكتروني صحيح لإنشاء الحساب.'
            : 'Please enter a valid email address to create your account.'
        );
        return;
      }
      if (accountPassword.length < 6) {
        setErrorMsg(
          lang === 'ar'
            ? 'كلمة المرور يجب أن تكون 6 أحرف على الأقل.'
            : 'Password must be at least 6 characters.'
        );
        return;
      }
    }

    setSubmitting(true);
    try {
      let createdNewAccount = false;
      if (!user && createAccount) {
        let guestRoomCode = '';
        try {
          guestRoomCode = window.localStorage.getItem('betar_chat_room_code') || '';
        } catch {
          // ignore
        }
        const regRes = await apiFetch<{ token: string; user: ApiUser }>('/api/auth/register', {
          method: 'POST',
          body: JSON.stringify({
            name: customerName,
            phone: customerPhone,
            email: customerEmail,
            password: accountPassword,
            defaultAddress: [city, address].filter(Boolean).join(' — '),
            guestRoomCode,
          }),
        });
        setAuthToken(regRes.token);
        onAuthSuccess?.(regRes.user, regRes.token);
        createdNewAccount = true;
      }

      const res = await apiFetch<{ order: OrderRecord }>('/api/orders', {
        method: 'POST',
        body: JSON.stringify({
          customerName,
          customerPhone,
          customerEmail,
          city,
          address,
          notes,
          paymentMethod: activeCode,
          senderPhone: paymentSenderPhone,
          paymentSenderName,
          paymentSenderPhone,
          cardLast4: activeCode === 'visa_mastercard' ? cardLast4 : undefined,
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

      setAccountCreatedInCheckout(createdNewAccount);
      setCreateAccount(false);
      setAccountPassword('');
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
    setAccountCreatedInCheckout(false);
    setErrorMsg('');
    onClose();
  };

  const renderMethodIcon = (iconType: PaymentMethodRecord['icon_type']) => {
    if (iconType === 'instapay') return <Smartphone className="w-5 h-5 text-purple-600 mb-1.5" />;
    if (iconType === 'card') return <CreditCard className="w-5 h-5 text-[#1d8cd8] mb-1.5" />;
    if (iconType === 'cod') return <Banknote className="w-5 h-5 text-emerald-600 mb-1.5" />;
    return <Wallet className="w-5 h-5 text-amber-600 mb-1.5" />;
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
                  ? 'شكراً لتسوقك من PC Zone Store. تم تسجيل طلبك في قاعدة البيانات.'
                  : 'Thank you for shopping with PC Zone Store. Your order is saved.'}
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
                  {confirmedOrder.payment_method === 'visa_mastercard'
                    ? 'Visa / Mastercard'
                    : confirmedOrder.payment_method}
                </span>
              </div>
              <div className="flex justify-between text-base font-extrabold pt-2 border-t border-slate-100 dark:border-slate-800">
                <span>{t.total}</span>
                <span className="text-[#1565a8] dark:text-sky-400 font-mono-num">
                  {formatEgpPrice(confirmedOrder.total_egp)}
                </span>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5">
              {(user || accountCreatedInCheckout) && onOpenAccount && (
                <button
                  type="button"
                  onClick={() => {
                    handleCloseModal();
                    onOpenAccount();
                  }}
                  className="flex-1 py-3 rounded-xl bg-[#0099E5] hover:bg-[#162A45] text-white font-bold text-sm cursor-pointer transition-colors"
                >
                  {lang === 'ar'
                    ? 'دخول لوحة حسابي (طلباتي وفواتيري)'
                    : 'Open My Account (Orders & Invoices)'}
                </button>
              )}
              <button
                type="button"
                onClick={handleCloseModal}
                className="flex-1 py-3 rounded-xl bg-[#0f3860] hover:bg-[#1d8cd8] text-white font-bold text-sm cursor-pointer"
              >
                {lang === 'ar' ? 'العودة للمتجر' : 'Back to Store'}
              </button>
            </div>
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
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#1d8cd8]"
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
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm font-mono-num focus:outline-none focus:border-[#1d8cd8]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  {lang === 'ar'
                    ? createAccount && !user
                      ? 'البريد الإلكتروني *'
                      : 'البريد الإلكتروني (اختياري)'
                    : createAccount && !user
                      ? 'Email *'
                      : 'Email (optional)'}
                </label>
                <input
                  type="email"
                  required={createAccount && !user}
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#1d8cd8]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  {lang === 'ar' ? 'المحافظة *' : 'Governorate *'}
                </label>
                <select
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#1d8cd8]"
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
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#1d8cd8]"
                />
              </div>

              {!user && (
                <div className="sm:col-span-2 rounded-2xl border border-sky-200/80 dark:border-sky-800/70 bg-sky-50/50 dark:bg-sky-950/30 p-3.5 space-y-2.5">
                  <label className="inline-flex items-center gap-2 text-xs font-extrabold text-slate-900 dark:text-white cursor-pointer">
                    <input
                      type="checkbox"
                      checked={createAccount}
                      onChange={(e) => setCreateAccount(e.target.checked)}
                      className="w-4 h-4 accent-[#0099E5]"
                    />
                    <span>
                      {lang === 'ar'
                        ? 'إنشاء حساب عميل أثناء الشراء لمتابعة طلباتي وفواتيري ومدفوعاتي'
                        : 'Create a customer account during checkout to track orders, invoices & payments'}
                    </span>
                  </label>

                  {createAccount && (
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                        {lang === 'ar' ? 'كلمة المرور للحساب الجديد (6 أحرف فأكثر) *' : 'Account Password (min 6 chars) *'}
                      </label>
                      <input
                        type="password"
                        required
                        minLength={6}
                        value={accountPassword}
                        onChange={(e) => setAccountPassword(e.target.value)}
                        placeholder="••••••"
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-sm focus:outline-none focus:border-[#1d8cd8]"
                      />
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Dynamic Payment Methods */}
            <div className="space-y-3">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                {lang === 'ar' ? 'اختر طريقة الدفع *' : 'Select Payment Method *'}
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {activeMethods.map((method) => {
                  const isSelected = activeCode === method.code.toLowerCase();
                  return (
                    <button
                      key={method.code}
                      type="button"
                      onClick={() => {
                        setPaymentMethod(method.code);
                        setErrorMsg('');
                      }}
                      className={`p-3 rounded-2xl border text-start transition-colors cursor-pointer ${
                        isSelected
                          ? 'border-[#1d8cd8] bg-sky-50 dark:bg-sky-950/50 ring-1 ring-[#1d8cd8]/30'
                          : 'border-slate-200 dark:border-slate-700 hover:border-sky-300'
                      }`}
                    >
                      {renderMethodIcon(method.icon_type)}
                      <div className="text-sm font-extrabold text-slate-900 dark:text-white">
                        {lang === 'ar' ? method.name_ar : method.name_en}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {lang === 'ar' ? method.description_ar : method.description_en}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Details Panel for Selected Payment Method */}
              {activeCode === 'cod' ? (
                <div className="rounded-2xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50/50 dark:bg-emerald-950/25 p-3.5 text-xs sm:text-sm text-emerald-800 dark:text-emerald-300 font-medium">
                  {lang === 'ar'
                    ? selectedMethodConfig.instructions_ar ||
                      'يمكنك فحص الجهاز والتأكد من مطابقته للمواصفات قبل الدفع نقداً للمندوب.'
                    : selectedMethodConfig.instructions_en ||
                      'Inspect your order on delivery before paying cash to the courier.'}
                </div>
              ) : activeCode === 'visa_mastercard' ? (
                <div className="rounded-2xl border border-sky-200 dark:border-sky-800 bg-sky-50/60 dark:bg-sky-950/30 p-4 space-y-3.5">
                  <div className="flex items-start justify-between gap-2 flex-wrap">
                    <div className="space-y-1">
                      <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#0f3860] dark:text-sky-300">
                        <ShieldCheck className="w-4 h-4" />
                        <span>{lang === 'ar' ? 'الدفع ببطاقة فيزا أو ماستركارد' : 'Visa & Mastercard Card Payment'}</span>
                      </div>
                      <p className="text-[11px] text-slate-600 dark:text-slate-300">
                        {lang === 'ar'
                          ? selectedMethodConfig.instructions_ar ||
                            'أدخل اسم حامل البطاقة وآخر 4 أرقام فقط للتحقق الأمني (لا تشارك رقم البطاقة الكامل أو CVV).'
                          : selectedMethodConfig.instructions_en ||
                            'Enter cardholder name and optional last 4 digits for verification (never enter full card number or CVV).'}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="px-2 py-0.5 rounded bg-blue-900 text-white text-[10px] font-extrabold tracking-wider">
                        VISA
                      </span>
                      <span className="px-2 py-0.5 rounded bg-rose-600 text-white text-[10px] font-extrabold tracking-wider">
                        Mastercard
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold mb-1 text-slate-700 dark:text-slate-200">
                        {lang === 'ar' ? 'اسم حامل البطاقة *' : 'Cardholder Name *'}
                      </label>
                      <input
                        type="text"
                        required
                        placeholder={lang === 'ar' ? 'مثال: يوسف توفيق' : 'e.g. Yousef Tawfik'}
                        value={paymentSenderName}
                        onChange={(e) => setPaymentSenderName(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold mb-1 text-slate-700 dark:text-slate-200">
                        {lang === 'ar' ? 'آخر 4 أرقام من البطاقة (اختياري)' : 'Card Last 4 Digits (optional)'}
                      </label>
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={4}
                        placeholder="4821"
                        value={cardLast4}
                        onChange={(e) => setCardLast4(e.target.value.replace(/\D/g, '').slice(0, 4))}
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm font-mono-num"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold mb-1 text-slate-700 dark:text-slate-200">
                      {lang === 'ar' ? 'رقم مرجع العملية / الموافقة (اختياري)' : 'Approval / Reference Code (optional)'}
                    </label>
                    <input
                      type="text"
                      placeholder="AUTH-58291"
                      value={txReference}
                      onChange={(e) => setTxReference(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm font-mono-num"
                    />
                  </div>
                </div>
              ) : (
                <div className="rounded-2xl border border-sky-200 dark:border-sky-800 bg-sky-50/50 dark:bg-sky-950/25 p-4 space-y-3.5">
                  {(selectedMethodConfig.instructions_en || selectedMethodConfig.instructions_ar) && (
                    <p className="text-xs text-slate-600 dark:text-slate-300 font-medium">
                      {lang === 'ar' ? selectedMethodConfig.instructions_ar : selectedMethodConfig.instructions_en}
                    </p>
                  )}

                  {displayAccountValue && (
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-200">
                        {lang === 'ar'
                          ? selectedMethodConfig.account_label_ar || 'حساب الدفع:'
                          : selectedMethodConfig.account_label_en || 'Payment Account:'}{' '}
                        <span className="font-mono-num font-extrabold text-[#1565a8] dark:text-sky-300">
                          {displayAccountValue}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => copyValue(activeCode, displayAccountValue)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        <span>
                          {copiedKey === activeCode
                            ? lang === 'ar'
                              ? 'تم النسخ'
                              : 'Copied'
                            : lang === 'ar'
                              ? 'نسخ'
                              : 'Copy'}
                        </span>
                      </button>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {(activeCode === 'instapay' || selectedMethodConfig.requires_sender_name) && (
                      <div>
                        <label className="block text-xs font-bold mb-1 text-slate-700 dark:text-slate-200">
                          {activeCode === 'instapay'
                            ? lang === 'ar'
                              ? 'اسم الحساب المحوّل منه *'
                              : 'Sender InstaPay Account Name *'
                            : lang === 'ar'
                              ? 'اسم المحوّل *'
                              : 'Sender Name *'}
                        </label>
                        <input
                          type="text"
                          required
                          placeholder={
                            activeCode === 'instapay'
                              ? lang === 'ar'
                                ? 'مثال: يوسف توفيق أو user@instapay'
                                : 'e.g. Yousef Tawfik or user@instapay'
                              : ''
                          }
                          value={paymentSenderName}
                          onChange={(e) => setPaymentSenderName(e.target.value)}
                          className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
                        />
                      </div>
                    )}

                    {selectedMethodConfig.requires_sender_phone && (
                      <div>
                        <label className="block text-xs font-bold mb-1 text-slate-700 dark:text-slate-200">
                          {lang === 'ar' ? 'رقم التحويل *' : 'Sender Phone Number *'}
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
                    )}

                    <div>
                      <label className="block text-xs font-bold mb-1 text-slate-700 dark:text-slate-200">
                        {selectedMethodConfig.requires_tx_ref
                          ? lang === 'ar'
                            ? 'رقم مرجع العملية *'
                            : 'Transaction Reference *'
                          : lang === 'ar'
                            ? 'رقم مرجع العملية (اختياري)'
                            : 'Transaction Reference (optional)'}
                      </label>
                      <input
                        type="text"
                        required={selectedMethodConfig.requires_tx_ref}
                        placeholder="IPN-948271"
                        value={txReference}
                        onChange={(e) => setTxReference(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm font-mono-num"
                      />
                    </div>
                  </div>

                  {(activeCode === 'instapay' || selectedMethodConfig.requires_screenshot) && (
                    <div className="pt-2 border-t border-sky-200/70 dark:border-sky-800/70 space-y-2">
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
                        {lang === 'ar' ? 'إرفاق سكرين التحويل' : 'Transfer Screenshot'}
                      </label>

                      {paymentScreenshotUrl ? (
                        <div className="flex items-center gap-3 p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-sky-300 dark:border-sky-700">
                          <img
                            src={paymentScreenshotUrl}
                            alt="Transfer Proof"
                            className="w-14 h-14 object-cover rounded-lg border border-slate-200 dark:border-slate-800"
                          />
                          <div className="flex-1 min-w-0">
                            <div className="text-xs font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>
                                {lang === 'ar' ? 'تم إرفاق سكرين التحويل بنجاح' : 'Screenshot attached'}
                              </span>
                            </div>
                            <a
                              href={paymentScreenshotUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[11px] text-[#1d8cd8] hover:underline truncate block"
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
                          <label className="flex flex-col items-center justify-center p-3.5 border-2 border-dashed border-sky-300 dark:border-sky-800 rounded-xl bg-white dark:bg-slate-900 hover:bg-sky-50/50 dark:hover:bg-sky-950/40 transition-colors cursor-pointer">
                            <Upload className="w-5 h-5 text-[#1d8cd8] mb-1" />
                            <span className="text-xs font-bold text-[#1565a8] dark:text-sky-300">
                              {uploadingScreenshot
                                ? lang === 'ar'
                                  ? 'جاري رفع السكرين...'
                                  : 'Uploading...'
                                : lang === 'ar'
                                  ? 'اضغط لاختيار صورة سكرين شوت التحويل من جهازك'
                                  : 'Click to select transfer screenshot'}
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
                  )}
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
                <span className="text-[#1565a8] dark:text-sky-400 font-mono-num">
                  {formatEgpPrice(totals.totalEgp)}
                </span>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3.5 rounded-xl bg-[#0f3860] hover:bg-[#1d8cd8] text-white font-extrabold text-sm shadow-sm transition-colors disabled:opacity-60 cursor-pointer"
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
