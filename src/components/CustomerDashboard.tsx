import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CreditCard,
  Edit3,
  FileText,
  LogOut,
  MessageSquare,
  Package,
  Printer,
  RefreshCw,
  Send,
  Truck,
  User,
  X,
} from 'lucide-react';
import type { Lang } from '../i18n/translations.ts';
import {
  apiFetch,
  type ApiUser,
  type ChatMessage,
  type OrderRecord,
} from '../lib/api.ts';
import { formatEgpPrice } from '../shared/catalogLogic.ts';
import { getOrderStatusMeta } from '../shared/permissions.ts';

interface CustomerDashboardProps {
  lang: Lang;
  user: ApiUser | null;
  authChecked: boolean;
  onAuthSuccess: (user: ApiUser, token?: string) => void;
  onOpenAuth: () => void;
  onOpenChat: () => void;
  onLogout: () => Promise<void> | void;
  onBackToStore: () => void;
}

type PortalTab = 'orders' | 'invoices' | 'payments' | 'support';

function getOrderStepIndex(status: string): number {
  const s = String(status || '').toLowerCase();
  if (s === 'confirmed') return 1;
  if (s === 'shipped') return 2;
  if (s === 'delivered') return 3;
  return 0;
}

function formatPaymentMethodLabel(method: string, isAr: boolean): string {
  const lower = String(method || '').toLowerCase();
  if (lower === 'instapay') return isAr ? 'إنستاباي (InstaPay)' : 'InstaPay';
  if (lower === 'visa_mastercard') return isAr ? 'فيزا / ماستركارد' : 'Visa / Mastercard';
  if (lower === 'cod') return isAr ? 'الدفع عند الاستلام' : 'Cash on Delivery';
  return method || (isAr ? 'غير محدد' : 'Other');
}

export const CustomerDashboard: React.FC<CustomerDashboardProps> = ({
  lang,
  user,
  authChecked,
  onAuthSuccess,
  onOpenAuth,
  onOpenChat,
  onLogout,
  onBackToStore,
}) => {
  const isAr = lang === 'ar';
  const [tab, setTab] = useState<PortalTab>('orders');
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [ordersError, setOrdersError] = useState('');

  // Inline Profile Edit State
  const [editingProfile, setEditingProfile] = useState(false);
  const [profileName, setProfileName] = useState('');
  const [profilePhone, setProfilePhone] = useState('');
  const [profileAddress, setProfileAddress] = useState('');
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileMsg, setProfileMsg] = useState('');
  const [profileErr, setProfileErr] = useState('');

  // Invoice modal state
  const [selectedInvoice, setSelectedInvoice] = useState<OrderRecord | null>(null);

  // Direct Sales Support Chat state
  const [chatRoomCode, setChatRoomCode] = useState<string>('');
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [chatLoading, setChatLoading] = useState(false);
  const [chatDraft, setChatDraft] = useState('');
  const [sendingChat, setSendingChat] = useState(false);
  const [chatErr, setChatErr] = useState('');

  const loadOrders = useCallback(async () => {
    if (!user) return;
    setOrdersLoading(true);
    setOrdersError('');
    try {
      const res = await apiFetch<{ orders: OrderRecord[] }>('/api/orders/my');
      setOrders(res.orders || []);
    } catch (err: any) {
      setOrdersError(
        err?.message || (isAr ? 'تعذر تحميل الطلبات الخاصة بك.' : 'Failed to load your orders.')
      );
    } finally {
      setOrdersLoading(false);
    }
  }, [user, isAr]);

  const loadSupportChat = useCallback(async () => {
    if (!user) return;
    setChatLoading(true);
    setChatErr('');
    try {
      const res = await apiFetch<{ room: { room_code: string } | null; messages: ChatMessage[] }>(
        '/api/chat/messages'
      );
      if (res.room?.room_code) {
        setChatRoomCode(res.room.room_code);
      }
      setChatMessages(res.messages || []);
    } catch (err: any) {
      setChatErr(err?.message || (isAr ? 'تعذر تحميل المحادثة.' : 'Failed to load support chat.'));
    } finally {
      setChatLoading(false);
    }
  }, [user, isAr]);

  useEffect(() => {
    if (!user) {
      setOrders([]);
      setChatMessages([]);
      return;
    }
    setProfileName(user.name || '');
    setProfilePhone(user.phone || '');
    setProfileAddress(user.default_address || '');
    loadOrders();
    loadSupportChat();
  }, [user, loadOrders, loadSupportChat]);

  useEffect(() => {
    if (!user || tab !== 'support') return;
    const timer = window.setInterval(() => {
      loadSupportChat();
    }, 5000);
    return () => window.clearInterval(timer);
  }, [user, tab, loadSupportChat]);

  const invoices = useMemo(
    () => orders.filter((o) => String(o.status || '').toLowerCase() !== 'cancelled'),
    [orders]
  );

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileMsg('');
    setProfileErr('');
    setProfileSaving(true);
    try {
      const res = await apiFetch<{ user: ApiUser }>('/api/auth/profile', {
        method: 'PATCH',
        body: JSON.stringify({
          name: profileName,
          phone: profilePhone,
          defaultAddress: profileAddress,
        }),
      });
      onAuthSuccess(res.user);
      setEditingProfile(false);
      setProfileMsg(isAr ? 'تم تحديث بيانات حسابك بنجاح.' : 'Profile updated successfully.');
    } catch (err: any) {
      setProfileErr(err?.message || (isAr ? 'تعذر حفظ البيانات.' : 'Failed to save profile.'));
    } finally {
      setProfileSaving(false);
    }
  };

  const handleSendChatMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = chatDraft.trim();
    if (!text || !user || sendingChat) return;
    setSendingChat(true);
    setChatErr('');
    try {
      const res = await apiFetch<{ roomCode: string; message: ChatMessage }>('/api/chat/send', {
        method: 'POST',
        body: JSON.stringify({
          roomCode: chatRoomCode || undefined,
          customerName: user.name,
          customerPhone: user.phone,
          senderType: 'customer',
          messageText: text,
        }),
      });
      if (res.roomCode) setChatRoomCode(res.roomCode);
      if (res.message) {
        setChatMessages((prev) =>
          prev.some((m) => m.id === res.message.id) ? prev : [...prev, res.message]
        );
      }
      setChatDraft('');
    } catch (err: any) {
      setChatErr(err?.message || (isAr ? 'تعذر إرسال الرسالة.' : 'Failed to send message.'));
    } finally {
      setSendingChat(false);
    }
  };

  const askAboutOrder = (orderCode: string) => {
    setTab('support');
    setChatDraft(
      isAr
        ? `استفسار بخصوص الطلب رقم ${orderCode}: `
        : `Inquiry regarding order ${orderCode}: `
    );
  };

  if (!authChecked) {
    return (
      <section className="max-w-3xl mx-auto px-4 py-14 text-center">
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-8 text-sm font-semibold text-slate-600 dark:text-slate-300">
          {isAr ? 'جاري التحقق من حساب العميل...' : 'Verifying customer session...'}
        </div>
      </section>
    );
  }

  if (!user) {
    return (
      <section className="max-w-lg mx-auto px-4 py-14">
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-7 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-[#EEF6FC] dark:bg-sky-950/60 text-[#0099E5] flex items-center justify-center mx-auto">
            <User className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-extrabold text-slate-900 dark:text-white">
            {isAr ? 'بوابة العميل — PC Zone Store' : 'Customer Portal — PC Zone Store'}
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            {isAr
              ? 'سجّل الدخول أو أنشئ حساباً لمتابعة طلباتك وفواتيرك ومدفوعاتك والتواصل المباشر مع فريق المبيعات.'
              : 'Sign in or register to view your orders, invoices, payments, and contact sales directly.'}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <button
              type="button"
              onClick={onOpenAuth}
              className="px-5 py-2.5 rounded-xl bg-[#162A45] hover:bg-[#0099E5] text-white text-xs sm:text-sm font-bold transition-colors cursor-pointer"
            >
              {isAr ? 'تسجيل الدخول / إنشاء حساب' : 'Sign In / Register'}
            </button>
            <button
              type="button"
              onClick={onBackToStore}
              className="px-5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs sm:text-sm font-bold hover:border-[#1CA3EC] transition-colors cursor-pointer"
            >
              {isAr ? 'العودة للمتجر' : 'Back to Store'}
            </button>
          </div>
        </div>
      </section>
    );
  }

  const totalSpent = invoices.reduce((sum, o) => sum + Number(o.total_egp || 0), 0);

  return (
    <section
      dir={isAr ? 'rtl' : 'ltr'}
      className="max-w-6xl mx-auto px-3 sm:px-6 py-6 sm:py-8 space-y-6"
    >
      {/* Customer Header Card */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3.5 min-w-0">
            <div className="w-12 h-12 rounded-2xl bg-[#162A45] text-white flex items-center justify-center shrink-0 font-extrabold text-lg">
              {user.name.slice(0, 1).toUpperCase()}
            </div>
            <div className="min-w-0">
              <h1 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white truncate">
                {user.name}
              </h1>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 break-all">
                {user.email} · <span className="font-mono-num">{user.phone}</span>
              </div>
              <div className="text-[10px] text-[#0099E5] font-semibold mt-0.5">
                {isAr ? 'حساب عميل موثق — إصدار 2.5.0' : 'Verified Customer Account — v2.5.0'}
              </div>
              {user.default_address && (
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  {isAr ? 'عنوان التوصيل:' : 'Delivery Address:'} {user.default_address}
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setEditingProfile((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:border-[#1CA3EC] cursor-pointer"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>{isAr ? 'تعديل البيانات' : 'Edit Profile'}</span>
            </button>
            <button
              type="button"
              onClick={onBackToStore}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:border-[#1CA3EC] cursor-pointer"
            >
              {isAr ? <ArrowRight className="w-3.5 h-3.5" /> : <ArrowLeft className="w-3.5 h-3.5" />}
              <span>{isAr ? 'العودة للمتجر' : 'Back to Store'}</span>
            </button>
            <button
              type="button"
              onClick={() => onLogout()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-rose-200 dark:border-rose-800/70 text-xs font-bold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>{isAr ? 'تسجيل الخروج' : 'Sign Out'}</span>
            </button>
          </div>
        </div>

        {/* Summary KPI Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
          <div className="rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800 p-3">
            <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
              {isAr ? 'إجمالي الطلبات' : 'Total Orders'}
            </div>
            <div className="text-lg font-extrabold text-slate-900 dark:text-white font-mono-num mt-0.5">
              {orders.length}
            </div>
          </div>
          <div className="rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800 p-3">
            <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
              {isAr ? 'طلبات جارية' : 'Active Orders'}
            </div>
            <div className="text-lg font-extrabold text-[#0099E5] font-mono-num mt-0.5">
              {
                orders.filter((o) =>
                  ['pending', 'confirmed', 'shipped'].includes(String(o.status).toLowerCase())
                ).length
              }
            </div>
          </div>
          <div className="rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800 p-3">
            <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
              {isAr ? 'الفواتير الصادرة' : 'Invoices'}
            </div>
            <div className="text-lg font-extrabold text-slate-900 dark:text-white font-mono-num mt-0.5">
              {invoices.length}
            </div>
          </div>
          <div className="rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800 p-3">
            <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
              {isAr ? 'إجمالي المشتريات' : 'Total Spent'}
            </div>
            <div className="text-lg font-extrabold text-emerald-700 dark:text-emerald-400 font-mono-num mt-0.5">
              {formatEgpPrice(totalSpent)}
            </div>
          </div>
        </div>

        {profileMsg && (
          <div className="text-xs font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
            <Check className="w-4 h-4" />
            <span>{profileMsg}</span>
          </div>
        )}
        {profileErr && <div className="text-xs font-bold text-rose-600">{profileErr}</div>}

        {editingProfile && (
          <form
            onSubmit={handleSaveProfile}
            className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3"
          >
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-bold mb-1">
                  {isAr ? 'الاسم' : 'Full Name'}
                </label>
                <input
                  type="text"
                  required
                  value={profileName}
                  onChange={(e) => setProfileName(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold mb-1">
                  {isAr ? 'رقم الهاتف' : 'Phone'}
                </label>
                <input
                  type="tel"
                  required
                  value={profilePhone}
                  onChange={(e) => setProfilePhone(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs font-mono-num"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold mb-1">
                  {isAr ? 'عنوان التوصيل الافتراضي' : 'Default Address'}
                </label>
                <input
                  type="text"
                  value={profileAddress}
                  onChange={(e) => setProfileAddress(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs"
                />
              </div>
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingProfile(false)}
                className="px-3.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold cursor-pointer"
              >
                {isAr ? 'إلغاء' : 'Cancel'}
              </button>
              <button
                type="submit"
                disabled={profileSaving}
                className="px-4 py-1.5 rounded-xl bg-[#162A45] hover:bg-[#0099E5] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                {profileSaving
                  ? isAr
                    ? 'جاري الحفظ...'
                    : 'Saving...'
                  : isAr
                    ? 'حفظ البيانات'
                    : 'Save Profile'}
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Portal Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
        <button
          type="button"
          onClick={() => setTab('orders')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
            tab === 'orders'
              ? 'bg-[#162A45] text-white'
              : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:border-[#1CA3EC]'
          }`}
        >
          <Package className="w-4 h-4" />
          <span>{isAr ? 'طلباتي' : 'My Orders'}</span>
          <span className="font-mono-num text-[11px] opacity-80">({orders.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setTab('invoices')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
            tab === 'invoices'
              ? 'bg-[#162A45] text-white'
              : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:border-[#1CA3EC]'
          }`}
        >
          <FileText className="w-4 h-4" />
          <span>{isAr ? 'فواتيري' : 'My Invoices'}</span>
          <span className="font-mono-num text-[11px] opacity-80">({invoices.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setTab('payments')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
            tab === 'payments'
              ? 'bg-[#162A45] text-white'
              : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:border-[#1CA3EC]'
          }`}
        >
          <CreditCard className="w-4 h-4" />
          <span>{isAr ? 'مدفوعاتي' : 'My Payments'}</span>
        </button>

        <button
          type="button"
          onClick={() => setTab('support')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
            tab === 'support'
              ? 'bg-[#162A45] text-white'
              : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:border-[#1CA3EC]'
          }`}
        >
          <MessageSquare className="w-4 h-4" />
          <span>{isAr ? 'التواصل المباشر مع المبيعات' : 'Direct Sales Contact'}</span>
        </button>
      </div>

      {ordersError && (
        <div
          role="alert"
          className="rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 px-4 py-3 text-xs font-bold text-rose-700 dark:text-rose-300"
        >
          {ordersError}
        </div>
      )}

      {/* TAB 1: MY ORDERS */}
      {tab === 'orders' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
              {isAr ? 'متابعة حالة الطلبات والشحن' : 'Order & Shipping Status'}
            </h2>
            <button
              type="button"
              onClick={loadOrders}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>{isAr ? 'تحديث' : 'Refresh'}</span>
            </button>
          </div>

          {ordersLoading ? (
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-8 text-center text-xs text-slate-500">
              {isAr ? 'جاري تحميل طلباتك...' : 'Loading your orders...'}
            </div>
          ) : orders.length === 0 ? (
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-10 text-center space-y-3">
              <p className="text-sm font-semibold text-slate-500">
                {isAr ? 'لم تقم بإجراء أي طلبات حتى الآن.' : 'You have not placed any orders yet.'}
              </p>
              <button
                type="button"
                onClick={onBackToStore}
                className="px-4 py-2 rounded-xl bg-[#162A45] text-white text-xs font-bold cursor-pointer"
              >
                {isAr ? 'تصفح المنتجات' : 'Browse Store'}
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {orders.map((order) => {
                const statusMeta = getOrderStatusMeta(order.status);
                const isCancelled = String(order.status).toLowerCase() === 'cancelled';
                const stepIdx = getOrderStepIndex(order.status);
                const steps = isAr
                  ? ['جديد', 'قيد التجهيز', 'قيد الشحن', 'مكتمل']
                  : ['New', 'Preparing', 'Shipping', 'Delivered'];

                return (
                  <div
                    key={order.id}
                    className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5 space-y-3.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="font-mono-num font-extrabold text-sm text-[#0099E5]">
                          {order.order_code}
                        </span>
                        <span className="text-xs text-slate-400">·</span>
                        <span className="text-xs text-slate-500 font-mono-num">
                          {order.created_at ? new Date(order.created_at).toLocaleDateString() : ''}
                        </span>
                      </div>

                      <div className="flex items-center gap-3">
                        <span
                          className={`text-xs font-extrabold ${
                            statusMeta.tone === 'emerald'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : statusMeta.tone === 'rose'
                                ? 'text-rose-600 dark:text-rose-400'
                                : statusMeta.tone === 'indigo'
                                  ? 'text-indigo-700 dark:text-indigo-400'
                                  : statusMeta.tone === 'sky'
                                    ? 'text-sky-700 dark:text-sky-400'
                                    : 'text-amber-700 dark:text-amber-400'
                          }`}
                        >
                          {isAr ? statusMeta.labelAr : statusMeta.labelEn}
                        </span>
                        <span className="font-mono-num font-extrabold text-sm text-slate-900 dark:text-white">
                          {formatEgpPrice(order.total_egp)}
                        </span>
                      </div>
                    </div>

                    {/* Progress Tracker */}
                    {!isCancelled && (
                      <div className="grid grid-cols-4 gap-2 pt-1">
                        {steps.map((label, idx) => {
                          const done = idx <= stepIdx;
                          return (
                            <div key={label} className="space-y-1">
                              <div
                                className={`h-1.5 rounded-full transition-colors ${
                                  done ? 'bg-[#0099E5]' : 'bg-slate-200 dark:bg-slate-800'
                                }`}
                              />
                              <div
                                className={`text-[11px] font-bold flex items-center gap-1 ${
                                  done
                                    ? 'text-slate-900 dark:text-white'
                                    : 'text-slate-400 dark:text-slate-500'
                                }`}
                              >
                                {idx === 2 && <Truck className="w-3 h-3 shrink-0" />}
                                <span className="truncate">{label}</span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    <div className="text-xs text-slate-600 dark:text-slate-300 flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-100 dark:border-slate-800">
                      <span>
                        {order.city} — {order.address}
                      </span>
                      <div className="flex items-center gap-2">
                        {!isCancelled && (
                          <button
                            type="button"
                            onClick={() => setSelectedInvoice(order)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-bold hover:border-[#1CA3EC] cursor-pointer"
                          >
                            <FileText className="w-3.5 h-3.5" />
                            <span>{isAr ? 'عرض الفاتورة' : 'View Invoice'}</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => askAboutOrder(order.order_code)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#EEF6FC] dark:bg-sky-950/60 text-[#162A45] dark:text-sky-300 text-[11px] font-bold hover:bg-[#1CA3EC] hover:text-white transition-colors cursor-pointer"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                          <span>{isAr ? 'استفسار للمبيعات' : 'Ask Sales'}</span>
                        </button>
                      </div>
                    </div>

                    {order.items && order.items.length > 0 && (
                      <div className="space-y-1 text-xs text-slate-600 dark:text-slate-400 pt-1">
                        {order.items.map((item) => (
                          <div key={item.id} className="flex justify-between gap-2">
                            <span className="truncate">
                              {item.quantity}x {isAr ? item.product_name_ar : item.product_name_en}
                              {item.customization ? ` (${item.customization})` : ''}
                            </span>
                            <span className="font-mono-num font-bold shrink-0">
                              {formatEgpPrice(item.unit_price_egp * item.quantity)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: MY INVOICES */}
      {tab === 'invoices' && (
        <div className="space-y-4">
          <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
            {isAr ? 'فواتير المشتريات' : 'Purchase Invoices'} ({invoices.length})
          </h2>

          {invoices.length === 0 ? (
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-10 text-center text-xs text-slate-500">
              {isAr ? 'لا توجد فواتير صادرة حتى الآن.' : 'No issued invoices available yet.'}
            </div>
          ) : (
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-xs sm:text-sm text-start border-collapse">
                  <thead className="bg-slate-50 dark:bg-slate-800/70 text-xs font-bold text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
                    <tr>
                      <th className="py-3 px-4 text-start">{isAr ? 'رقم الفاتورة' : 'Invoice #'}</th>
                      <th className="py-3 px-4 text-start">{isAr ? 'التاريخ' : 'Date'}</th>
                      <th className="py-3 px-4 text-start">{isAr ? 'عدد الأصناف' : 'Items'}</th>
                      <th className="py-3 px-4 text-start">{isAr ? 'الإجمالي' : 'Total'}</th>
                      <th className="py-3 px-4 text-start">{isAr ? 'إجراء' : 'Action'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {invoices.map((inv) => (
                      <tr key={inv.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                        <td className="py-3 px-4 font-mono-num font-extrabold text-[#0099E5]">
                          INV-{inv.order_code}
                        </td>
                        <td className="py-3 px-4 font-mono-num text-slate-500">
                          {inv.created_at ? new Date(inv.created_at).toLocaleDateString() : ''}
                        </td>
                        <td className="py-3 px-4 font-mono-num">
                          {(inv.items || []).reduce((s, it) => s + Number(it.quantity || 1), 0)}
                        </td>
                        <td className="py-3 px-4 font-mono-num font-bold text-slate-900 dark:text-white">
                          {formatEgpPrice(inv.total_egp)}
                        </td>
                        <td className="py-3 px-4">
                          <button
                            type="button"
                            onClick={() => setSelectedInvoice(inv)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-bold hover:border-[#1CA3EC] cursor-pointer"
                          >
                            <FileText className="w-3.5 h-3.5" />
                            <span>{isAr ? 'معاينة / طباعة' : 'Preview / Print'}</span>
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: MY PAYMENTS */}
      {tab === 'payments' && (
        <div className="space-y-4">
          <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
            {isAr ? 'سجل المدفوعات والتحويلات' : 'Payments & Transfers Ledger'} ({orders.length})
          </h2>

          {orders.length === 0 ? (
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-10 text-center text-xs text-slate-500">
              {isAr ? 'لا توجد عمليات دفع مسجلة.' : 'No payment records yet.'}
            </div>
          ) : (
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-xs sm:text-sm text-start border-collapse">
                  <thead className="bg-slate-50 dark:bg-slate-800/70 text-xs font-bold text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
                    <tr>
                      <th className="py-3 px-4 text-start">{isAr ? 'الطلب' : 'Order'}</th>
                      <th className="py-3 px-4 text-start">{isAr ? 'وسيلة الدفع' : 'Method'}</th>
                      <th className="py-3 px-4 text-start">{isAr ? 'بيانات التحويل' : 'Details / Proof'}</th>
                      <th className="py-3 px-4 text-start">{isAr ? 'المبلغ' : 'Amount'}</th>
                      <th className="py-3 px-4 text-start">{isAr ? 'الحالة' : 'Status'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {orders.map((order) => {
                      const statusMeta = getOrderStatusMeta(order.status);
                      return (
                        <tr key={order.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                          <td className="py-3 px-4 font-mono-num font-bold text-[#0099E5]">
                            <div>{order.order_code}</div>
                            <div className="text-[11px] font-normal text-slate-400">
                              {order.created_at ? new Date(order.created_at).toLocaleDateString() : ''}
                            </div>
                          </td>
                          <td className="py-3 px-4 font-semibold">
                            {formatPaymentMethodLabel(order.payment_method, isAr)}
                          </td>
                          <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-300 space-y-0.5">
                            {order.payment_sender_name && <div>{order.payment_sender_name}</div>}
                            {(order.payment_sender_phone || order.sender_phone) && (
                              <div className="font-mono-num">
                                {order.payment_sender_phone || order.sender_phone}
                              </div>
                            )}
                            {order.tx_reference && (
                              <div className="font-mono-num text-[11px] text-slate-500">
                                Ref: {order.tx_reference}
                              </div>
                            )}
                            {order.payment_screenshot_url && (
                              <a
                                href={order.payment_screenshot_url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-block text-[#0099E5] font-bold hover:underline"
                              >
                                {isAr ? 'عرض إيصال التحويل' : 'View Transfer Proof'}
                              </a>
                            )}
                          </td>
                          <td className="py-3 px-4 font-mono-num font-extrabold text-slate-900 dark:text-white">
                            {formatEgpPrice(order.total_egp)}
                          </td>
                          <td className="py-3 px-4 text-xs font-bold">
                            {isAr ? statusMeta.labelAr : statusMeta.labelEn}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 4: DIRECT SALES CONTACT */}
      {tab === 'support' && (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                {isAr ? 'التواصل المباشر مع المبيعات والدعم' : 'Direct Sales & Support'}
              </h2>
              <p className="text-xs text-slate-500">
                {isAr
                  ? 'محادثاتك مرتبطة تلقائياً بحسابك لمتابعة استفسارات الطلبات والفواتير.'
                  : 'Your messages are automatically synced with your customer account.'}
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenChat}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold hover:border-[#1CA3EC] cursor-pointer"
            >
              <MessageSquare className="w-3.5 h-3.5 text-[#0099E5]" />
              <span>{isAr ? 'فتح نافذة المحادثة العائمة' : 'Open Floating Chat'}</span>
            </button>
          </div>

          {chatErr && (
            <div className="px-5 py-2 bg-rose-50 dark:bg-rose-950/40 text-xs font-bold text-rose-600">
              {chatErr}
            </div>
          )}

          <div className="p-4 sm:p-5 space-y-3 bg-slate-50 dark:bg-slate-950 min-h-[280px] max-h-[400px] overflow-y-auto">
            {chatLoading && chatMessages.length === 0 ? (
              <div className="text-xs text-slate-500 text-center py-10">
                {isAr ? 'جاري تحميل الرسائل...' : 'Loading conversation...'}
              </div>
            ) : chatMessages.length === 0 ? (
              <div className="text-xs text-slate-500 text-center py-12">
                {isAr
                  ? 'ابدأ محادثة مباشرة مع فريق مبيعات PC Zone Store وسيتم الرد عليك هنا.'
                  : 'Start a conversation with the PC Zone Store sales team below.'}
              </div>
            ) : (
              chatMessages.map((msg) => {
                const isCustomer = msg.sender_type === 'customer';
                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${isCustomer ? 'items-end' : 'items-start'}`}
                  >
                    <span className="text-[11px] font-semibold text-slate-400 mb-0.5 px-1">
                      {msg.sender_name}
                    </span>
                    <div
                      className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-xs sm:text-sm ${
                        isCustomer
                          ? 'bg-[#162A45] text-white'
                          : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white'
                      }`}
                    >
                      {msg.message_text}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <form
            onSubmit={handleSendChatMessage}
            className="p-3.5 border-t border-slate-200 dark:border-slate-800 flex items-center gap-2 bg-white dark:bg-slate-900"
          >
            <input
              type="text"
              value={chatDraft}
              onChange={(e) => setChatDraft(e.target.value)}
              placeholder={
                isAr ? 'اكتب رسالتك لفريق المبيعات...' : 'Type your message to sales...'
              }
              className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm"
            />
            <button
              type="submit"
              disabled={sendingChat || !chatDraft.trim()}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#0099E5] hover:bg-[#162A45] text-white text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
            >
              <Send className="w-4 h-4" />
              <span>{isAr ? 'إرسال' : 'Send'}</span>
            </button>
          </form>
        </div>
      )}

      {/* Invoice Detail Modal */}
      {selectedInvoice && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`INV-${selectedInvoice.order_code}`}
        >
          <div className="w-full max-w-xl max-h-[92vh] overflow-y-auto rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-5 sm:p-7 space-y-5">
            <div className="flex items-start justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
              <div>
                <div className="text-xs font-bold text-[#0099E5]">PC Zone Store</div>
                <h3 className="text-lg font-extrabold text-slate-900 dark:text-white font-mono-num">
                  INV-{selectedInvoice.order_code}
                </h3>
                <div className="text-xs text-slate-500 font-mono-num">
                  {selectedInvoice.created_at
                    ? new Date(selectedInvoice.created_at).toLocaleString()
                    : ''}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold hover:border-[#1CA3EC] cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>{isAr ? 'طباعة' : 'Print'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedInvoice(null)}
                  aria-label={isAr ? 'إغلاق' : 'Close'}
                  className="p-2 rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3 space-y-1">
                <div className="font-bold text-slate-500">{isAr ? 'بيانات العميل' : 'Billed To'}</div>
                <div className="font-extrabold text-slate-900 dark:text-white">
                  {selectedInvoice.customer_name}
                </div>
                <div className="font-mono-num text-slate-600 dark:text-slate-300">
                  {selectedInvoice.customer_phone}
                </div>
                <div className="text-slate-600 dark:text-slate-300">
                  {selectedInvoice.city} — {selectedInvoice.address}
                </div>
              </div>
              <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3 space-y-1">
                <div className="font-bold text-slate-500">{isAr ? 'بيانات السداد' : 'Payment'}</div>
                <div className="font-extrabold text-slate-900 dark:text-white">
                  {formatPaymentMethodLabel(selectedInvoice.payment_method, isAr)}
                </div>
                {selectedInvoice.tx_reference && (
                  <div className="font-mono-num text-slate-600 dark:text-slate-300">
                    {selectedInvoice.tx_reference}
                  </div>
                )}
              </div>
            </div>

            <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
              <table className="w-full text-xs border-collapse">
                <thead className="bg-slate-50 dark:bg-slate-800/70 font-bold text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="py-2.5 px-3 text-start">{isAr ? 'الصنف' : 'Item'}</th>
                    <th className="py-2.5 px-3 text-start">{isAr ? 'الكمية' : 'Qty'}</th>
                    <th className="py-2.5 px-3 text-start">{isAr ? 'السعر' : 'Unit'}</th>
                    <th className="py-2.5 px-3 text-start">{isAr ? 'الإجمالي' : 'Subtotal'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {(selectedInvoice.items || []).map((item) => (
                    <tr key={item.id}>
                      <td className="py-2.5 px-3">
                        <div className="font-bold">
                          {isAr ? item.product_name_ar : item.product_name_en}
                        </div>
                        {item.customization && (
                          <div className="text-[11px] text-slate-500">{item.customization}</div>
                        )}
                      </td>
                      <td className="py-2.5 px-3 font-mono-num">{item.quantity}</td>
                      <td className="py-2.5 px-3 font-mono-num">
                        {formatEgpPrice(item.unit_price_egp)}
                      </td>
                      <td className="py-2.5 px-3 font-mono-num font-bold">
                        {formatEgpPrice(item.unit_price_egp * item.quantity)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="space-y-1.5 text-xs border-t border-slate-200 dark:border-slate-800 pt-3">
              <div className="flex justify-between text-slate-600 dark:text-slate-300">
                <span>{isAr ? 'المجموع الفرعي' : 'Subtotal'}</span>
                <span className="font-mono-num font-bold">
                  {formatEgpPrice(selectedInvoice.subtotal_egp)}
                </span>
              </div>
              <div className="flex justify-between text-slate-600 dark:text-slate-300">
                <span>{isAr ? 'الشحن والتوصيل' : 'Shipping'}</span>
                <span className="font-mono-num font-bold">
                  {formatEgpPrice(selectedInvoice.shipping_egp)}
                </span>
              </div>
              <div className="flex justify-between text-sm font-extrabold text-slate-900 dark:text-white pt-1.5 border-t border-slate-100 dark:border-slate-800">
                <span>{isAr ? 'الإجمالي المستحق' : 'Total'}</span>
                <span className="font-mono-num text-[#0099E5]">
                  {formatEgpPrice(selectedInvoice.total_egp)}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
