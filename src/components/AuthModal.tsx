import React, { useEffect, useState } from 'react';
import { Check, Edit3, LogOut, MessageSquare, Package, Search, User, X } from 'lucide-react';
import { TEXT, type Lang } from '../i18n/translations.ts';
import { apiFetch, setAuthToken, type ApiUser, type OrderRecord } from '../lib/api.ts';
import { formatEgpPrice } from '../shared/catalogLogic.ts';

interface AuthModalProps {
  open: boolean;
  lang: Lang;
  user: ApiUser | null;
  onClose: () => void;
  onAuthSuccess: (user: ApiUser, token?: string) => void;
  onLogout: () => void;
  onOpenChat?: () => void;
  onOpenPortal?: () => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  open,
  lang,
  user,
  onClose,
  onAuthSuccess,
  onLogout,
  onOpenChat,
  onOpenPortal,
}) => {
  const t = TEXT[lang];
  const [tab, setTab] = useState<'login' | 'register' | 'track'>('login');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [defaultAddress, setDefaultAddress] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [loading, setLoading] = useState(false);

  const [myOrders, setMyOrders] = useState<OrderRecord[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);

  // Account profile editor state
  const [editingProfile, setEditingProfile] = useState(false);
  const [profileName, setProfileName] = useState('');
  const [profilePhone, setProfilePhone] = useState('');
  const [profileAddress, setProfileAddress] = useState('');
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileMsg, setProfileMsg] = useState('');

  // Guest order tracker
  const [trackCode, setTrackCode] = useState('');
  const [trackPhone, setTrackPhone] = useState('');
  const [trackedOrder, setTrackedOrder] = useState<OrderRecord | null>(null);

  useEffect(() => {
    if (!open || !user) return;
    setProfileName(user.name || '');
    setProfilePhone(user.phone || '');
    setProfileAddress(user.default_address || '');
    setProfileMsg('');
    setOrdersLoading(true);
    apiFetch<{ orders: OrderRecord[] }>('/api/orders/my')
      .then((res) => setMyOrders(res.orders || []))
      .catch(() => setMyOrders([]))
      .finally(() => setOrdersLoading(false));
  }, [open, user]);

  if (!open) return null;

  const readGuestRoomCode = () => {
    try {
      return window.localStorage.getItem('betar_chat_room_code') || '';
    } catch {
      return '';
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setLoading(true);
    try {
      const guestRoomCode = readGuestRoomCode();
      const res = await apiFetch<{ token: string; user: ApiUser }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password, guestRoomCode }),
      });
      setAuthToken(res.token);
      onAuthSuccess(res.user, res.token);
      if (res.user.role === 'customer' && onOpenPortal) {
        onOpenPortal();
      } else {
        onClose();
      }
    } catch (err: any) {
      setErrorMsg(err.message || (lang === 'ar' ? 'بيانات الدخول غير صحيحة' : 'Invalid credentials'));
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setLoading(true);
    try {
      const guestRoomCode = readGuestRoomCode();
      const res = await apiFetch<{ token: string; user: ApiUser }>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({ name, phone, email, password, defaultAddress, guestRoomCode }),
      });
      setAuthToken(res.token);
      onAuthSuccess(res.user, res.token);
      if (res.user.role === 'customer' && onOpenPortal) {
        onOpenPortal();
      } else {
        onClose();
      }
    } catch (err: any) {
      setErrorMsg(err.message || (lang === 'ar' ? 'تعذر إنشاء الحساب' : 'Registration failed'));
    } finally {
      setLoading(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileMsg('');
    setErrorMsg('');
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
      setProfileMsg(lang === 'ar' ? 'تم تحديث بيانات حسابك.' : 'Profile updated.');
    } catch (err: any) {
      setErrorMsg(err.message || (lang === 'ar' ? 'تعذر حفظ البيانات' : 'Failed to save profile'));
    } finally {
      setProfileSaving(false);
    }
  };

  const handleTrackOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setTrackedOrder(null);
    setLoading(true);
    try {
      const res = await apiFetch<{ order: OrderRecord }>(
        `/api/orders/lookup?orderCode=${encodeURIComponent(trackCode)}&phone=${encodeURIComponent(trackPhone)}`
      );
      setTrackedOrder(res.order);
    } catch (err: any) {
      setErrorMsg(err.message || (lang === 'ar' ? 'الطلب غير موجود' : 'Order not found'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-label={user ? t.myAccount : t.login}
    >
      <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-5 sm:p-7">
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-2">
            <User className="w-5 h-5 text-sky-700 dark:text-sky-400" />
            <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">
              {user ? t.myAccount : t.login}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={lang === 'ar' ? 'إغلاق' : 'Close'}
            className="p-2 rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {user ? (
          <div className="space-y-4">
            <div className="rounded-2xl bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800 p-4 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="font-extrabold text-slate-900 dark:text-white truncate">{user.name}</div>
                  <div className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 break-all">
                    {user.email} · <span className="font-mono-num">{user.phone}</span>
                  </div>
                  {user.default_address && (
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      {lang === 'ar' ? 'العنوان المحفوظ:' : 'Saved Address:'} {user.default_address}
                    </div>
                  )}
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setEditingProfile((v) => !v)}
                    aria-label={lang === 'ar' ? 'تعديل البيانات' : 'Edit profile'}
                    className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:border-sky-500 cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>{lang === 'ar' ? 'تعديل' : 'Edit'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={onLogout}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-bold text-rose-600 hover:bg-rose-50 cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>{lang === 'ar' ? 'خروج' : 'Logout'}</span>
                  </button>
                </div>
              </div>

              {profileMsg && (
                <div className="text-xs font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
                  <Check className="w-3.5 h-3.5" />
                  <span>{profileMsg}</span>
                </div>
              )}

              {errorMsg && (
                <div className="text-xs font-bold text-rose-600">{errorMsg}</div>
              )}

              {editingProfile && (
                <form onSubmit={handleSaveProfile} className="space-y-2.5 pt-2 border-t border-sky-200/70 dark:border-sky-800/70">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-bold mb-1">
                        {lang === 'ar' ? 'الاسم' : 'Name'}
                      </label>
                      <input
                        type="text"
                        required
                        value={profileName}
                        onChange={(e) => setProfileName(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold mb-1">
                        {lang === 'ar' ? 'الموبايل' : 'Phone'}
                      </label>
                      <input
                        type="tel"
                        required
                        value={profilePhone}
                        onChange={(e) => setProfilePhone(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-mono-num"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold mb-1">
                      {lang === 'ar' ? 'عنوان التوصيل الافتراضي' : 'Default Address'}
                    </label>
                    <input
                      type="text"
                      value={profileAddress}
                      onChange={(e) => setProfileAddress(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs"
                    />
                  </div>
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingProfile(false)}
                      className="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300 cursor-pointer"
                    >
                      {lang === 'ar' ? 'إلغاء' : 'Cancel'}
                    </button>
                    <button
                      type="submit"
                      disabled={profileSaving}
                      className="px-4 py-1.5 rounded-lg bg-sky-700 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                    >
                      {profileSaving
                        ? lang === 'ar'
                          ? 'جاري الحفظ...'
                          : 'Saving...'
                        : lang === 'ar'
                          ? 'حفظ البيانات'
                          : 'Save Profile'}
                    </button>
                  </div>
                </form>
              )}
            </div>

            {onOpenPortal && (
              <button
                type="button"
                onClick={onOpenPortal}
                className="w-full flex items-center justify-between px-4 py-3 rounded-2xl bg-[#162A45] hover:bg-[#0099E5] text-white transition-colors cursor-pointer"
              >
                <div className="text-start">
                  <div className="text-xs font-extrabold">
                    {lang === 'ar'
                      ? 'بوابة العميل (طلباتي، فواتيري، مدفوعاتي)'
                      : 'Customer Portal (Orders, Invoices, Payments)'}
                  </div>
                  <div className="text-[11px] text-sky-100/80">
                    {lang === 'ar'
                      ? 'عرض الفواتير التفصيلية ومتابعة حالة الشحن والتواصل المباشر'
                      : 'View itemized invoices, shipping tracker & direct sales chat'}
                  </div>
                </div>
                <span className="text-xs font-bold shrink-0">
                  {lang === 'ar' ? 'دخول' : 'Open'}
                </span>
              </button>
            )}

            {onOpenChat && (
              <button
                type="button"
                onClick={onOpenChat}
                className="w-full flex items-center justify-between px-4 py-3 rounded-2xl border border-sky-200 dark:border-sky-800 bg-white dark:bg-slate-900 hover:bg-sky-50 dark:hover:bg-sky-950/30 transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-2.5 text-start">
                  <MessageSquare className="w-4 h-4 text-sky-700 dark:text-sky-400 shrink-0" />
                  <div>
                    <div className="text-xs font-extrabold text-slate-900 dark:text-white">
                      {lang === 'ar' ? 'محادثتي مع الدعم الفني' : 'My Support Live Chat'}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {lang === 'ar'
                        ? 'محادثاتك محفوظة ومربوطة بحسابك'
                        : 'Your conversation history is synced to your account'}
                    </div>
                  </div>
                </div>
                <span className="text-xs font-bold text-sky-700 dark:text-sky-400">
                  {lang === 'ar' ? 'فتح' : 'Open'}
                </span>
              </button>
            )}

            <div className="space-y-3">
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                <Package className="w-4 h-4 text-sky-600" />
                <span>
                  {lang === 'ar' ? 'طلباتي السابقة' : 'My Order History'} ({myOrders.length})
                </span>
              </h3>

              {ordersLoading ? (
                <p className="text-xs text-slate-500">
                  {lang === 'ar' ? 'جاري تحميل الطلبات...' : 'Loading orders...'}
                </p>
              ) : myOrders.length === 0 ? (
                <p className="text-xs text-slate-500 py-4 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-2xl">
                  {lang === 'ar' ? 'لا توجد طلبات مسجلة حتى الآن.' : 'No orders placed yet.'}
                </p>
              ) : (
                <div className="space-y-2.5 max-h-64 overflow-y-auto pe-1">
                  {myOrders.map((order) => (
                    <div
                      key={order.id}
                      className="rounded-2xl border border-slate-200 dark:border-slate-800 p-3.5 text-xs space-y-2"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono-num font-extrabold text-sky-700 dark:text-sky-400">
                          {order.order_code}
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 font-bold uppercase">
                          {order.status}
                        </span>
                      </div>
                      <div className="flex justify-between text-slate-600 dark:text-slate-400">
                        <span>
                          {order.city} ·{' '}
                          {order.payment_method === 'visa_mastercard'
                            ? 'Visa / Mastercard'
                            : order.payment_method}
                          {order.payment_sender_name && ` (${order.payment_sender_name})`}
                          {(order.payment_sender_phone || order.sender_phone) &&
                            ` (${order.payment_sender_phone || order.sender_phone})`}
                        </span>
                        <span className="font-mono-num font-extrabold text-slate-900 dark:text-white">
                          {formatEgpPrice(order.total_egp)}
                        </span>
                      </div>
                      {order.payment_screenshot_url && (
                        <div className="flex items-center gap-2 pt-0.5 text-[11px]">
                          <span className="text-emerald-600 font-bold">✓ {lang === 'ar' ? 'سكرين التحويل مرفق:' : 'Screenshot attached:'}</span>
                          <a
                            href={order.payment_screenshot_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-sky-600 hover:underline font-bold"
                          >
                            {lang === 'ar' ? 'عرض السكرين' : 'View'}
                          </a>
                        </div>
                      )}
                      {order.items && order.items.length > 0 && (
                        <div className="border-t border-slate-100 dark:border-slate-800 pt-1.5 space-y-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                          {order.items.map((item) => (
                            <div key={item.id} className="truncate">
                              {item.quantity}x{' '}
                              {lang === 'ar' ? item.product_name_ar : item.product_name_en}
                              {item.customization ? ` (${item.customization})` : ''}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => {
                  setTab('login');
                  setErrorMsg('');
                }}
                className={`py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  tab === 'login'
                    ? 'bg-white dark:bg-slate-900 text-sky-700 dark:text-sky-400 shadow-xs'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                {lang === 'ar' ? 'تسجيل الدخول' : 'Sign In'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab('register');
                  setErrorMsg('');
                }}
                className={`py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  tab === 'register'
                    ? 'bg-white dark:bg-slate-900 text-sky-700 dark:text-sky-400 shadow-xs'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                {lang === 'ar' ? 'حساب جديد' : 'Register'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab('track');
                  setErrorMsg('');
                }}
                className={`py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  tab === 'track'
                    ? 'bg-white dark:bg-slate-900 text-sky-700 dark:text-sky-400 shadow-xs'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                {lang === 'ar' ? 'تتبع طلب' : 'Track Order'}
              </button>
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 px-3.5 py-2.5 text-xs font-semibold text-rose-700 dark:text-rose-300"
              >
                {errorMsg}
              </div>
            )}

            {tab === 'login' && (
              <form onSubmit={handleLogin} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-bold mb-1">
                    {lang === 'ar' ? 'البريد الإلكتروني' : 'Email'}
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">
                    {lang === 'ar' ? 'كلمة المرور' : 'Password'}
                  </label>
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 rounded-xl bg-sky-700 hover:bg-sky-800 text-white font-bold text-sm cursor-pointer disabled:opacity-60"
                >
                  {loading
                    ? lang === 'ar'
                      ? 'جاري الدخول...'
                      : 'Signing in...'
                    : lang === 'ar'
                      ? 'دخول'
                      : 'Sign In'}
                </button>
              </form>
            )}

            {tab === 'register' && (
              <form onSubmit={handleRegister} className="space-y-3">
                <div>
                  <label className="block text-xs font-bold mb-1">
                    {lang === 'ar' ? 'الاسم بالكامل *' : 'Full Name *'}
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2 text-sm"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold mb-1">
                      {lang === 'ar' ? 'رقم الموبايل *' : 'Phone Number *'}
                    </label>
                    <input
                      type="tel"
                      required
                      placeholder="01012345678"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2 text-sm font-mono-num"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold mb-1">
                      {lang === 'ar' ? 'البريد الإلكتروني *' : 'Email *'}
                    </label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2 text-sm"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">
                    {lang === 'ar' ? 'كلمة المرور (6 أحرف فأكثر) *' : 'Password (min 6 chars) *'}
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">
                    {lang === 'ar' ? 'عنوان التوصيل الافتراضي' : 'Default Address (optional)'}
                  </label>
                  <input
                    type="text"
                    value={defaultAddress}
                    onChange={(e) => setDefaultAddress(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2 text-sm"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 rounded-xl bg-sky-700 hover:bg-sky-800 text-white font-bold text-sm cursor-pointer disabled:opacity-60"
                >
                  {loading
                    ? lang === 'ar'
                      ? 'جاري التسجيل...'
                      : 'Creating account...'
                    : lang === 'ar'
                      ? 'إنشاء حساب'
                      : 'Create Account'}
                </button>
              </form>
            )}

            {tab === 'track' && (
              <div className="space-y-3.5">
                <form onSubmit={handleTrackOrder} className="space-y-3">
                  <div>
                    <label className="block text-xs font-bold mb-1">
                      {lang === 'ar' ? 'رقم الطلب' : 'Order Code'}
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="PZ-123456-789"
                      value={trackCode}
                      onChange={(e) => setTrackCode(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2 text-sm font-mono-num"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold mb-1">
                      {lang === 'ar' ? 'رقم الهاتف المسجل بالطلب' : 'Order Phone Number'}
                    </label>
                    <input
                      type="tel"
                      required
                      placeholder="01012345678"
                      value={trackPhone}
                      onChange={(e) => setTrackPhone(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2 text-sm font-mono-num"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-2.5 rounded-xl bg-sky-700 hover:bg-sky-800 text-white font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Search className="w-4 h-4" />
                    <span>{lang === 'ar' ? 'بحث عن الطلب' : 'Find Order'}</span>
                  </button>
                </form>

                {trackedOrder && (
                  <div className="rounded-2xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50/50 dark:bg-emerald-950/30 p-3.5 text-xs space-y-1">
                    <div className="flex justify-between font-bold">
                      <span className="font-mono-num">{trackedOrder.order_code}</span>
                      <span className="uppercase">{trackedOrder.status}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>{trackedOrder.city}</span>
                      <span className="font-mono-num font-bold">
                        {formatEgpPrice(trackedOrder.total_egp)}
                      </span>
                    </div>
                    {trackedOrder.payment_screenshot_url && (
                      <div className="flex items-center gap-1.5 pt-1 text-[11px]">
                        <span className="text-emerald-700 dark:text-emerald-300 font-bold">✓ {lang === 'ar' ? 'سكرين التحويل:' : 'Screenshot:'}</span>
                        <a
                          href={trackedOrder.payment_screenshot_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-sky-700 dark:text-sky-300 underline font-bold"
                        >
                          {lang === 'ar' ? 'عرض السكرين' : 'View Proof'}
                        </a>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
