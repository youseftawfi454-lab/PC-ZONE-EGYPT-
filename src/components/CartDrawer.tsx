import React, { useState } from 'react';
import { Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { TEXT, type Lang } from '../i18n/translations.ts';
import { calculateOrderTotals, formatEgpPrice, type CartItem } from '../shared/catalogLogic.ts';

interface CartDrawerProps {
  open: boolean;
  lang: Lang;
  items: CartItem[];
  couponCode: string;
  onApplyCoupon: (code: string) => void;
  onUpdateQty: (index: number, delta: number) => void;
  onRemoveItem: (index: number) => void;
  onClose: () => void;
  onProceedToCheckout: () => void;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({
  open,
  lang,
  items,
  couponCode,
  onApplyCoupon,
  onUpdateQty,
  onRemoveItem,
  onClose,
  onProceedToCheckout,
}) => {
  const t = TEXT[lang];
  const [couponInput, setCouponInput] = useState(couponCode);

  if (!open) return null;

  const totals = calculateOrderTotals(
    items.map((item) => ({
      unitPriceEgp: item.product.price_egp + (item.extraPriceEgp || 0),
      quantity: item.quantity,
    })),
    'Cairo',
    couponCode
  );

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-slate-950/55 backdrop-blur-xs"
        onClick={onClose}
      />
      <aside
        className="relative z-10 w-full max-w-md bg-white dark:bg-slate-900 h-full shadow-2xl border-s border-slate-200 dark:border-slate-800 flex flex-col"
        role="dialog"
        aria-modal="true"
        aria-label={t.cart}
      >
        <div className="flex items-center justify-between px-5 h-16 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <ShoppingBag className="w-5 h-5 text-purple-700 dark:text-purple-400" />
            <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
              {t.cart} ({items.reduce((s, i) => s + i.quantity, 0)})
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={lang === 'ar' ? 'إغلاق السلة' : 'Close cart'}
            className="p-2 rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {items.length === 0 ? (
            <div className="py-16 text-center space-y-4">
              <ShoppingBag className="w-12 h-12 mx-auto text-slate-300 dark:text-slate-700" />
              <p className="text-slate-600 dark:text-slate-300 font-semibold">{t.emptyCart}</p>
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2.5 rounded-xl bg-purple-700 text-white text-sm font-bold hover:bg-purple-800 cursor-pointer"
              >
                {t.continueShopping}
              </button>
            </div>
          ) : (
            items.map((item, idx) => {
              const unitPrice = item.product.price_egp + (item.extraPriceEgp || 0);
              const name = lang === 'ar' ? item.product.name_ar : item.product.name_en;
              return (
                <div
                  key={`${item.product.id}-${item.customization || ''}-${idx}`}
                  className="flex gap-3 p-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40"
                >
                  <img
                    src={item.product.image_url}
                    alt={name}
                    className="w-20 h-16 object-contain bg-white rounded-xl p-1 shrink-0"
                  />
                  <div className="flex-1 min-w-0 space-y-1">
                    <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white line-clamp-2">
                      {name}
                    </h3>
                    {item.customization && (
                      <p className="text-[11px] font-semibold text-purple-700 dark:text-purple-400">
                        {item.customization}
                      </p>
                    )}
                    <div className="flex items-center justify-between pt-1">
                      <span className="text-sm font-extrabold text-slate-900 dark:text-white font-mono-num">
                        {formatEgpPrice(unitPrice * item.quantity)}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onUpdateQty(idx, -1)}
                          aria-label={lang === 'ar' ? 'إنقاص الكمية' : 'Decrease quantity'}
                          className="w-7 h-7 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-700 cursor-pointer"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="w-6 text-center text-xs font-bold tabular-nums">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => onUpdateQty(idx, 1)}
                          aria-label={lang === 'ar' ? 'زيادة الكمية' : 'Increase quantity'}
                          className="w-7 h-7 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-700 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onRemoveItem(idx)}
                          aria-label={lang === 'ar' ? 'حذف من السلة' : 'Remove item'}
                          className="p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg ms-1 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {items.length > 0 && (
          <div className="border-t border-slate-200 dark:border-slate-800 p-5 space-y-4 bg-white dark:bg-slate-900">
            <div className="flex gap-2">
              <input
                type="text"
                value={couponInput}
                onChange={(e) => setCouponInput(e.target.value)}
                placeholder={t.couponPlaceholder}
                className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-purple-600"
              />
              <button
                type="button"
                onClick={() => onApplyCoupon(couponInput.trim())}
                className="px-4 py-2 rounded-xl border border-purple-300 dark:border-purple-700 text-xs font-bold text-purple-700 dark:text-purple-300 hover:bg-purple-50 dark:hover:bg-purple-950/40 cursor-pointer"
              >
                {t.apply}
              </button>
            </div>

            <div className="space-y-1.5 text-sm">
              <div className="flex justify-between text-slate-600 dark:text-slate-400">
                <span>{t.subtotal}</span>
                <span className="font-bold font-mono-num text-slate-900 dark:text-white">
                  {formatEgpPrice(totals.subtotalEgp)}
                </span>
              </div>
              <div className="flex justify-between text-slate-600 dark:text-slate-400">
                <span>{t.shipping}</span>
                <span className="font-bold text-emerald-600 dark:text-emerald-400">
                  {totals.shippingEgp === 0 ? t.free : formatEgpPrice(totals.shippingEgp)}
                </span>
              </div>
              <div className="flex justify-between text-base font-extrabold text-slate-900 dark:text-white pt-2 border-t border-slate-100 dark:border-slate-800">
                <span>{t.total}</span>
                <span className="text-purple-700 dark:text-purple-400 font-mono-num">
                  {formatEgpPrice(totals.totalEgp)}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={onProceedToCheckout}
              className="w-full py-3 rounded-xl bg-purple-700 hover:bg-purple-800 text-white font-bold text-sm shadow-sm transition-colors cursor-pointer"
            >
              {t.checkout}
            </button>
          </div>
        )}
      </aside>
    </div>
  );
};
