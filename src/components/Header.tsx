import React, { useState } from 'react';
import {
  Bell,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Cpu,
  Globe,
  Heart,
  Home,
  Layers,
  LayoutGrid,
  MapPin,
  Menu,
  Moon,
  Search,
  ShoppingCart,
  Sun,
  User,
  X,
} from 'lucide-react';
import { CATEGORIES, TEXT, type Lang } from '../i18n/translations.ts';
import type {
  ApiUser,
  CategoryRecord,
  SiteSettings,
  StorePageRecord,
  WebNotificationRecord,
} from '../lib/api.ts';
import {
  DRAWER_CATEGORIES,
  type DrawerFilterSelection,
  type ProductCategory,
} from '../shared/catalogLogic.ts';
import { DEFAULT_SITE_SETTINGS } from '../shared/siteConfig.ts';
import { AddToHomeScreenNote, PWAInstallButton } from './PWAInstallButton.tsx';

interface HeaderProps {
  lang: Lang;
  onToggleLang: () => void;
  darkMode: boolean;
  onToggleDark: () => void;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  selectedCategory: ProductCategory | 'all';
  onSelectCategory: (cat: ProductCategory | 'all') => void;
  drawerFilter?: DrawerFilterSelection | null;
  onSelectDrawerFilter?: (filter: DrawerFilterSelection | null) => void;
  cartCount: number;
  wishlistCount: number;
  compareCount: number;
  onOpenCart: () => void;
  onOpenWishlist: () => void;
  onOpenCompare: () => void;
  user: ApiUser | null;
  onOpenAuth: () => void;
  onNavigateAccount?: () => void;
  activeView: 'store' | 'admin' | 'product' | 'account' | 'page';
  onNavigateView: (view: 'store' | 'admin' | 'account') => void;
  categoryCounts: Record<string, number>;
  onOpenPCBuilder: () => void;
  inStockOnly?: boolean;
  onToggleInStockOnly?: () => void;
  siteSettings?: SiteSettings;
  dynamicCategories?: CategoryRecord[];
  dynamicPages?: Array<Pick<StorePageRecord, 'id' | 'slug' | 'title_ar' | 'title_en' | 'show_in_footer'>>;
  onNavigatePage?: (slug: string) => void;
  notifications?: WebNotificationRecord[];
  unreadNotifCount?: number;
  pushPermission?: NotificationPermission;
  onEnableNotifications?: () => void;
  onMarkNotifsRead?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  lang,
  onToggleLang,
  darkMode,
  onToggleDark,
  searchQuery,
  onSearchChange,
  selectedCategory,
  onSelectCategory,
  drawerFilter,
  onSelectDrawerFilter,
  cartCount,
  wishlistCount,
  compareCount,
  onOpenCart,
  onOpenWishlist,
  onOpenCompare,
  user,
  onOpenAuth,
  onNavigateAccount,
  activeView,
  onNavigateView,
  categoryCounts,
  onOpenPCBuilder,
  inStockOnly = false,
  onToggleInStockOnly,
  siteSettings = DEFAULT_SITE_SETTINGS,
  dynamicCategories = [],
  dynamicPages = [],
  onNavigatePage,
  notifications = [],
  unreadNotifCount = 0,
  pushPermission = 'default',
  onEnableNotifications,
  onMarkNotifsRead,
}) => {
  const t = TEXT[lang];
  const [menuOpen, setMenuOpen] = useState(false);
  const [drawerTab, setDrawerTab] = useState<'categories' | 'menu'>('categories');
  const [expandedCats, setExpandedCats] = useState<Record<string, boolean>>({});
  const [categoriesOpen, setCategoriesOpen] = useState(false);
  const [searchExpanded, setSearchExpanded] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const pcBuilderEnabled = siteSettings.pc_builder_enabled !== false;
  const storeDisplayName =
    lang === 'ar'
      ? siteSettings.store_name_ar || 'PC Zone Store'
      : siteSettings.store_name_en || 'PC Zone Store';
  const desktopLogo = darkMode
    ? siteSettings.logo_desktop_dark || siteSettings.logo_desktop_light
    : siteSettings.logo_desktop_light || siteSettings.logo_desktop_dark;
  const mobileLogo = darkMode
    ? siteSettings.logo_mobile_dark || siteSettings.logo_mobile_light || desktopLogo
    : siteSettings.logo_mobile_light || siteSettings.logo_mobile_dark || desktopLogo;

  const mergedCategoriesList =
    dynamicCategories.length > 0
      ? dynamicCategories.filter((c) => c.is_active !== false)
      : CATEGORIES.map((c, idx) => ({
          id: idx + 1,
          slug: c.id,
          route_path: `/category/${c.id}`,
          name_ar: c.labelAr,
          name_en: c.labelEn,
          image_url: c.image,
          filter_category: c.id,
          filter_keywords: '',
          show_in_nav: true,
          is_active: true,
          sort_order: idx + 1,
        }));

  const navItems = (siteSettings.nav_items || [])
    .filter((item) => item.visible !== false)
    .filter((item) => (item.type === 'pc_builder' ? pcBuilderEnabled : true))
    .sort((a, b) => a.sort_order - b.sort_order);

  const handleSelectCat = (cat: ProductCategory | 'all') => {
    onSelectDrawerFilter?.(null);
    onSelectCategory(cat);
    setCategoriesOpen(false);
  };

  const handleSelectDrawerItem = (filter: DrawerFilterSelection, parentCat?: string) => {
    if (['laptops', 'monitors', 'cpus', 'desktops', 'hardware', 'workstations', 'all_in_one', 'accessories'].includes(filter.id)) {
      onSelectDrawerFilter?.(null);
      onSelectCategory(filter.id as ProductCategory);
    } else if (filter.id === 'gpus' || filter.id === 'vga') {
      onSelectDrawerFilter?.(null);
      onSelectCategory('vga');
    } else if (filter.id === 'prebuilt') {
      onSelectDrawerFilter?.(null);
      onSelectCategory('desktops');
    } else {
      if (parentCat) {
        onSelectCategory(parentCat as ProductCategory);
      }
      onSelectDrawerFilter?.(filter);
    }
    setMenuOpen(false);
  };

  const getCategoryChildren = (slug: string) => {
    const s = String(slug || '').toLowerCase();
    if (s === 'vga' || s === 'gpus') {
      return DRAWER_CATEGORIES.find((d) => d.id === 'gpus')?.children;
    }
    if (s === 'cpus' || s === 'processors') {
      return DRAWER_CATEGORIES.find((d) => d.id === 'cpus')?.children;
    }
    if (s === 'desktops') {
      return DRAWER_CATEGORIES.find((d) => d.id === 'prebuilt')?.children;
    }
    if (s === 'hardware') {
      return DRAWER_CATEGORIES.filter((d) => ['storage_ram', 'motherboards', 'psu_cases'].includes(d.id)).map((d) => ({
        id: d.id,
        labelAr: d.labelAr,
        labelEn: d.labelEn,
        filter: d.filter,
      }));
    }
    return undefined;
  };

  const toggleDrawerExpand = (catId: string) => {
    setExpandedCats((prev) => ({ ...prev, [catId]: !prev[catId] }));
  };

  const scrollToFooterStores = () => {
    onNavigateView('store');
    window.setTimeout(() => {
      document.getElementById('store-footer')?.scrollIntoView({ behavior: 'smooth' });
    }, 60);
  };

  return (
    <>
      <header className="sticky top-0 z-40 shadow-sm mb-6 sm:mb-8 transition-colors">
        {/* Tier 1: Top Utility Bar (Deep Navy Slate #162A45) */}
        <div className="bg-gradient-to-r from-[#0e4577] via-[#162A45] to-[#0e2038] text-white text-xs border-b border-white/10">
          <div className="max-w-7xl mx-auto px-3 sm:px-6 h-9 flex items-center justify-between gap-2">
            {/* Start: Social Icons */}
            <div className="flex items-center gap-3 shrink-0">
              <a
                href="#store-footer"
                onClick={(e) => {
                  e.preventDefault();
                  scrollToFooterStores();
                }}
                aria-label="Facebook"
                className="opacity-90 hover:opacity-100 hover:text-[#1CA3EC] transition-colors"
              >
                <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M14 13.5h2.5l1-4H14v-2c0-1.03 0-2 2-2h1.5V2.14c-.326-.043-1.557-.14-2.857-.14C11.928 2 10 3.657 10 6.7v2.8H7v4h3V22h4v-8.5z" />
                </svg>
              </a>
              <a
                href="#store-footer"
                onClick={(e) => {
                  e.preventDefault();
                  scrollToFooterStores();
                }}
                aria-label="Telegram"
                className="opacity-90 hover:opacity-100 hover:text-[#1CA3EC] transition-colors"
              >
                <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M9.78 18.65l.28-4.23 7.68-6.92c.34-.31-.07-.46-.52-.19L7.74 13.3 3.64 12c-.88-.25-.89-.86.2-1.3l15.97-6.16c.73-.33 1.43.18 1.15 1.3l-2.72 12.81c-.19.91-.74 1.13-1.5.71L12.6 16.3l-1.99 1.93c-.23.23-.42.42-.83.42z" />
                </svg>
              </a>
              <a
                href="#store-footer"
                onClick={(e) => {
                  e.preventDefault();
                  scrollToFooterStores();
                }}
                aria-label="YouTube"
                className="opacity-90 hover:opacity-100 hover:text-[#1CA3EC] transition-colors"
              >
                <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M21.58 7.19a2.75 2.75 0 0 0-1.94-1.94C17.93 4.8 12 4.8 12 4.8s-5.93 0-7.64.45a2.75 2.75 0 0 0-1.94 1.94A28.7 28.7 0 0 0 2 12a28.7 28.7 0 0 0 .42 4.81 2.75 2.75 0 0 0 1.94 1.94c1.71.45 7.64.45 7.64.45s5.93 0 7.64-.45a2.75 2.75 0 0 0 1.94-1.94A28.7 28.7 0 0 0 22 12a28.7 28.7 0 0 0-.42-4.81zM10 15.1V8.9l5.2 3.1-5.2 3.1z" />
                </svg>
              </a>
            </div>

            {/* End: PWA Install, Stores, Account, Notifications, Language, Dark Mode */}
            <div className="flex items-center gap-2 sm:gap-3.5 shrink-0">
              <div className="hidden sm:block">
                <PWAInstallButton lang={lang} compact />
              </div>

              <button
                type="button"
                onClick={scrollToFooterStores}
                className="inline-flex items-center gap-1 text-white/90 hover:text-[#1CA3EC] transition-colors cursor-pointer font-semibold whitespace-nowrap shrink-0"
              >
                <MapPin className="w-3.5 h-3.5 text-[#1CA3EC]" />
                <span>{lang === 'ar' ? 'الفروع' : 'Stores'}</span>
              </button>

              <span className="text-white/25 hidden sm:inline">|</span>

              <button
                type="button"
                onClick={() => {
                  if (user && onNavigateAccount) {
                    onNavigateAccount();
                  } else {
                    onOpenAuth();
                  }
                }}
                aria-label={user ? user.name : t.login}
                className="inline-flex items-center gap-1 text-white/90 hover:text-[#1CA3EC] transition-colors cursor-pointer font-semibold whitespace-nowrap shrink-0"
              >
                <User className="w-3.5 h-3.5 text-[#1CA3EC]" />
                <span className="max-w-[90px] truncate">
                  {user ? user.name.split(' ')[0] : t.login}
                </span>
              </button>

              {onEnableNotifications && (
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => {
                      setNotifOpen((v) => !v);
                      if (!notifOpen && unreadNotifCount > 0) {
                        onMarkNotifsRead?.();
                      }
                    }}
                    aria-label={lang === 'ar' ? 'الإشعارات' : 'Notifications'}
                    className="relative w-6 h-6 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <Bell className="w-3.5 h-3.5" />
                    {unreadNotifCount > 0 && (
                      <span className="absolute -top-1 -end-1 min-w-[14px] h-[14px] px-0.5 rounded-full bg-rose-500 text-[9px] font-extrabold text-white flex items-center justify-center">
                        {unreadNotifCount}
                      </span>
                    )}
                  </button>

                  {notifOpen && (
                    <div className="absolute end-0 top-full mt-2 w-72 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 shadow-2xl p-3 z-50 space-y-2.5">
                      <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
                        <span className="text-xs font-extrabold">
                          {lang === 'ar' ? 'إشعارات المتجر والطلبات' : 'Store & Order Alerts'}
                        </span>
                        {pushPermission !== 'granted' && (
                          <button
                            type="button"
                            onClick={onEnableNotifications}
                            className="px-2 py-1 rounded-lg bg-[#1CA3EC] text-white text-[10px] font-bold cursor-pointer"
                          >
                            {lang === 'ar' ? 'تفعيل الإشعارات' : 'Enable Push'}
                          </button>
                        )}
                      </div>
                      {notifications.length === 0 ? (
                        <p className="text-[11px] text-slate-500 py-3 text-center">
                          {lang === 'ar' ? 'لا توجد إشعارات جديدة حالياً.' : 'No notifications yet.'}
                        </p>
                      ) : (
                        <div className="max-h-56 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                          {notifications.slice(0, 8).map((n) => (
                            <div key={n.id} className="py-2 text-[11px] space-y-0.5">
                              <div className="font-bold text-slate-900 dark:text-white">
                                {lang === 'ar' ? n.title_ar : n.title_en || n.title_ar}
                              </div>
                              <div className="text-slate-500 dark:text-slate-400">
                                {lang === 'ar' ? n.body_ar : n.body_en || n.body_ar}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              <span className="text-white/25">|</span>

              <button
                type="button"
                onClick={onToggleLang}
                aria-label={lang === 'ar' ? 'Switch to English' : 'التبديل للعربية'}
                className="inline-flex items-center gap-1 text-white/95 hover:text-[#1CA3EC] transition-colors cursor-pointer font-bold whitespace-nowrap shrink-0"
              >
                <Globe className="w-3.5 h-3.5 text-[#1CA3EC]" />
                <span>{lang === 'ar' ? 'English' : 'العربية'}</span>
              </button>

              <button
                type="button"
                onClick={onToggleDark}
                aria-label={
                  darkMode
                    ? lang === 'ar'
                      ? 'الوضع الفاتح'
                      : 'Light Mode'
                    : lang === 'ar'
                      ? 'الوضع الداكن'
                      : 'Dark Mode'
                }
                className="w-6 h-6 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
              >
                {darkMode ? <Sun className="w-3.5 h-3.5 text-amber-300" /> : <Moon className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>
        </div>

        {/* Tier 2: Main Header Bar (White #FFFFFF, Centered PC Zone Store Logo) */}
        <div className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800">
          <div className="max-w-7xl mx-auto px-3 sm:px-6 h-16 sm:h-[72px] grid grid-cols-[1fr_auto_1fr] items-center gap-2">
            {/* Start: Rounded Blue Square Hamburger Menu Button */}
            <div className="flex items-center justify-start gap-2">
              <button
                type="button"
                onClick={() => {
                  setDrawerTab('categories');
                  setMenuOpen(true);
                }}
                aria-label={lang === 'ar' ? 'فتح القائمة' : 'Open menu'}
                className="w-10 h-10 rounded-xl bg-[#3897D3] hover:bg-[#1CA3EC] text-white flex items-center justify-center shadow-xs transition-colors cursor-pointer shrink-0"
              >
                <Menu className="w-5 h-5" />
              </button>
            </div>

            {/* Center: Dynamic Store Logo (Desktop / Mobile + Light / Dark) */}
            <button
              type="button"
              onClick={() => {
                onSelectDrawerFilter?.(null);
                onSelectCategory('all');
                onNavigateView('store');
              }}
              className="flex items-center justify-center gap-2.5 text-center whitespace-nowrap shrink-0 cursor-pointer group"
            >
              {desktopLogo || mobileLogo ? (
                <>
                  {mobileLogo && (
                    <img
                      src={mobileLogo}
                      alt={storeDisplayName}
                      className="sm:hidden h-9 max-w-[150px] object-contain"
                      referrerPolicy="no-referrer"
                    />
                  )}
                  {desktopLogo && (
                    <img
                      src={desktopLogo}
                      alt={storeDisplayName}
                      className="hidden sm:block h-11 max-w-[210px] object-contain"
                      referrerPolicy="no-referrer"
                    />
                  )}
                </>
              ) : (
                <>
                  <span className="inline-flex items-center justify-center w-9 h-9 sm:w-11 sm:h-11 rounded-full bg-gradient-to-br from-[#1CA3EC] to-[#162A45] text-white shadow-sm ring-2 ring-sky-100 dark:ring-sky-900 shrink-0 group-hover:scale-105 transition-transform">
                    <svg className="w-5 h-5 sm:w-6 sm:h-6" viewBox="0 0 32 32" fill="none" aria-hidden="true">
                      <path
                        d="M7 9.5C7 8.12 8.12 7 9.5 7H22.5C23.88 7 25 8.12 25 9.5V19.5C25 20.88 23.88 22 22.5 22H9.5C8.12 22 7 20.88 7 19.5V9.5Z"
                        stroke="currentColor"
                        strokeWidth="2.2"
                      />
                      <path
                        d="M11.5 17V11.5H14.5C15.8 11.5 16.6 12.2 16.6 13.3C16.6 14.4 15.8 15.1 14.5 15.1H11.5"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                      <path
                        d="M17.5 12H21.2L17.5 17H21.2"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                      <path d="M12 25.5H20" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
                    </svg>
                  </span>
                  <div className="flex flex-col items-start leading-none">
                    <span className="text-lg sm:text-2xl font-extrabold tracking-tight text-[#162A45] dark:text-white">
                      {storeDisplayName === 'PC Zone Store' ? (
                        <>
                          PC <span className="text-[#0099E5]">Zone</span> Store
                        </>
                      ) : (
                        storeDisplayName
                      )}
                    </span>
                    <span className="hidden sm:block text-[10px] font-bold tracking-wider uppercase text-slate-500 dark:text-slate-400 mt-0.5">
                      {lang === 'ar'
                        ? siteSettings.tagline_ar || t.brandSub
                        : siteSettings.tagline_en || t.brandSub}
                    </span>
                  </div>
                </>
              )}
            </button>

            {/* End: Wishlist + Search Button + Cart Icon with Badge */}
            <div className="flex items-center justify-end gap-1.5 sm:gap-2.5 shrink-0">
              <button
                type="button"
                onClick={onOpenWishlist}
                aria-label={`${t.wishlist} (${wishlistCount})`}
                className="hidden sm:inline-flex relative w-10 h-10 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-200 hover:border-[#1CA3EC] hover:text-rose-500 items-center justify-center transition-colors cursor-pointer"
              >
                <Heart className={`w-4 h-4 ${wishlistCount > 0 ? 'text-rose-500 fill-rose-500' : ''}`} />
                {wishlistCount > 0 && (
                  <span className="absolute -top-1.5 -end-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-extrabold flex items-center justify-center tabular-nums">
                    {wishlistCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setSearchExpanded((v) => !v)}
                aria-expanded={searchExpanded}
                aria-label={lang === 'ar' ? 'بحث' : 'Search'}
                className="w-10 h-10 rounded-xl bg-[#3897D3] hover:bg-[#1CA3EC] text-white flex items-center justify-center shadow-xs transition-colors cursor-pointer shrink-0"
              >
                {searchExpanded ? <X className="w-4 h-4" /> : <Search className="w-4 h-4" />}
              </button>

              <button
                type="button"
                onClick={onOpenCart}
                aria-label={`${t.cart} (${cartCount})`}
                className="relative inline-flex items-center justify-center gap-1.5 h-10 px-2.5 sm:px-3.5 rounded-xl bg-[#162A45] hover:bg-[#0099E5] text-white text-xs sm:text-sm font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-xs"
              >
                <ShoppingCart className="w-4 h-4" />
                <span className="hidden md:inline">{t.cart}</span>
                <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full bg-[#1CA3EC] text-white text-[11px] font-extrabold tabular-nums">
                  {cartCount}
                </span>
              </button>
            </div>
          </div>

          {/* Expandable Instant Search Bar (All Viewports) */}
          {(searchExpanded || searchQuery.trim().length > 0) && (
            <div className="border-t border-slate-100 dark:border-slate-800 bg-[#F4F7FA] dark:bg-slate-900/95">
              <div className="max-w-7xl mx-auto px-3 sm:px-6 py-2.5 flex items-center gap-2">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-[#0099E5] absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none" />
                  <input
                    type="search"
                    autoFocus={searchExpanded}
                    value={searchQuery}
                    onChange={(e) => {
                      onSearchChange(e.target.value);
                      if (activeView !== 'store') onNavigateView('store');
                    }}
                    placeholder={t.searchPlaceholder}
                    aria-label={t.searchPlaceholder}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 ps-10 pe-9 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#1CA3EC]"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => onSearchChange('')}
                      aria-label={lang === 'ar' ? 'مسح البحث' : 'Clear search'}
                      className="absolute top-1/2 -translate-y-1/2 end-3 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
                {searchExpanded && (
                  <button
                    type="button"
                    onClick={() => setSearchExpanded(false)}
                    aria-label={lang === 'ar' ? 'إغلاق البحث' : 'Close search'}
                    className="px-3 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 hover:border-[#1CA3EC] cursor-pointer"
                  >
                    {lang === 'ar' ? 'إغلاق' : 'Close'}
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Tier 3: Dynamic Quick Links Sub-Navbar (Dark Navy) */}
        <div
          style={{ backgroundColor: siteSettings.secondary_color || '#1D3557' }}
          className="text-white border-b border-[#14253e]"
        >
          <div className="max-w-7xl mx-auto px-3 sm:px-6 flex items-center justify-between gap-2 relative">
            <nav
              aria-label={lang === 'ar' ? 'روابط الفئات السريعة' : 'Quick navigation'}
              className="flex items-center gap-1 sm:gap-2 overflow-x-auto no-scrollbar py-2 text-xs sm:text-sm font-semibold"
            >
              {navItems.map((item, idx) => (
                <React.Fragment key={item.id}>
                  {idx > 0 && <span className="text-white/25 select-none">|</span>}
                  {item.type === 'pc_builder' ? (
                    <button
                      type="button"
                      onClick={onOpenPCBuilder}
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-white hover:text-[#1CA3EC] transition-colors whitespace-nowrap shrink-0 cursor-pointer font-bold"
                    >
                      <Cpu className="w-3.5 h-3.5 text-[#1CA3EC]" />
                      <span>{lang === 'ar' ? item.label_ar : item.label_en}</span>
                    </button>
                  ) : item.type === 'page' ? (
                    <button
                      type="button"
                      onClick={() => {
                        onNavigatePage?.(item.target);
                      }}
                      className="px-2.5 py-1 rounded-lg text-slate-100 hover:text-[#1CA3EC] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {lang === 'ar' ? item.label_ar : item.label_en}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleSelectCat(item.type === 'all_products' ? 'all' : item.target)}
                      className={`px-2.5 py-1 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        selectedCategory === item.target
                          ? 'bg-white/15 text-[#1CA3EC]'
                          : 'text-slate-100 hover:text-[#1CA3EC]'
                      }`}
                    >
                      {lang === 'ar' ? item.label_ar : item.label_en}
                    </button>
                  )}
                </React.Fragment>
              ))}
            </nav>

            <button
              type="button"
              onClick={() => setCategoriesOpen((v) => !v)}
              aria-expanded={categoriesOpen}
              className="hidden sm:inline-flex shrink-0 items-center gap-1 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-[#1CA3EC] text-xs font-bold text-white transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>{t.categoriesBtn}</span>
              <ChevronDown className={`w-3.5 h-3.5 transition-transform ${categoriesOpen ? 'rotate-180' : ''}`} />
            </button>

            {categoriesOpen && (
              <div className="absolute inset-x-3 sm:inset-x-6 top-full mt-1 z-40 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl p-3 grid grid-cols-2 sm:grid-cols-4 gap-2 text-slate-900 dark:text-slate-100">
                {pcBuilderEnabled && (
                  <button
                    type="button"
                    onClick={() => {
                      setCategoriesOpen(false);
                      onOpenPCBuilder();
                    }}
                    className="flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-bold bg-[#EEF6FC] dark:bg-sky-950/60 text-[#162A45] dark:text-sky-300 hover:bg-[#1CA3EC] hover:text-white transition-colors cursor-pointer"
                  >
                    <span className="flex items-center gap-1.5">
                      <Cpu className="w-4 h-4" />
                      {lang === 'ar' ? 'صانع التجميعات' : 'PC Builder'}
                    </span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleSelectCat('all')}
                  className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
                    selectedCategory === 'all'
                      ? 'bg-[#162A45] text-white'
                      : 'hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <span>{t.allProducts}</span>
                  <span className="text-xs opacity-80 tabular-nums">
                    {Object.values(categoryCounts).reduce((a, b) => a + b, 0)}
                  </span>
                </button>
                {mergedCategoriesList.map((cat) => (
                  <button
                    key={cat.slug}
                    type="button"
                    onClick={() => handleSelectCat(cat.slug)}
                    className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
                      selectedCategory === cat.slug
                        ? 'bg-[#162A45] text-white'
                        : 'hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span>{lang === 'ar' ? cat.name_ar : cat.name_en}</span>
                    <span className="text-xs opacity-75 tabular-nums">
                      {categoryCounts[cat.slug] ?? categoryCounts[cat.filter_category] ?? ''}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Sigma Navy Slide-Over Drawer */}
      {menuOpen && (
        <div className="fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
            onClick={() => setMenuOpen(false)}
          />
          <aside
            role="dialog"
            aria-modal="true"
            aria-label={lang === 'ar' ? 'القائمة والفئات' : 'Menu and Categories'}
            className="relative z-10 w-80 max-w-[86vw] bg-[#162A45] text-white h-full shadow-2xl border-e border-white/10 flex flex-col"
          >
            {/* Top Bar: PC Zone Store Logo + X Close */}
            <div className="flex items-center justify-between px-5 py-4 shrink-0">
              <div className="flex items-center gap-2.5">
                <span className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-gradient-to-br from-[#1CA3EC] to-[#0099E5] text-white shadow-sm">
                  <Cpu className="w-4 h-4" />
                </span>
                <span className="text-lg font-extrabold tracking-tight text-white">
                  PC <span className="text-[#1CA3EC]">Zone</span> Store
                </span>
              </div>
              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                aria-label={lang === 'ar' ? 'إغلاق القائمة' : 'Close menu'}
                className="p-1.5 rounded-xl text-white/90 hover:bg-white/10 cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Centered Circular Icons for Categories & Account/Menu (Sigma Style) */}
            <div
              role="tablist"
              aria-label={lang === 'ar' ? 'تبويبات القائمة' : 'Drawer tabs'}
              className="flex items-center justify-center gap-5 py-3 border-b border-white/10 shrink-0"
            >
              <button
                type="button"
                role="tab"
                aria-selected={drawerTab === 'categories'}
                aria-label={lang === 'ar' ? 'الفئات' : 'Categories'}
                onClick={() => setDrawerTab('categories')}
                className={`w-11 h-11 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                  drawerTab === 'categories'
                    ? 'bg-white/20 text-white ring-1 ring-white/30'
                    : 'text-white/75 hover:bg-white/10 hover:text-white'
                }`}
              >
                <LayoutGrid className="w-5 h-5" />
              </button>

              <span className="h-7 w-px bg-white/20" aria-hidden="true" />

              <button
                type="button"
                role="tab"
                aria-selected={drawerTab === 'menu'}
                aria-label={lang === 'ar' ? 'الحساب والقائمة' : 'Account & Menu'}
                onClick={() => setDrawerTab('menu')}
                className={`w-11 h-11 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                  drawerTab === 'menu'
                    ? 'bg-white/20 text-white ring-1 ring-white/30'
                    : 'text-white/75 hover:bg-white/10 hover:text-white'
                }`}
              >
                <User className="w-5 h-5" />
              </button>
            </div>

            {drawerTab === 'categories' ? (
              <nav
                aria-label={lang === 'ar' ? 'فئات المتجر' : 'Store categories'}
                className="flex-1 overflow-y-auto divide-y divide-white/10"
              >
                {/* All Products Quick Filter */}
                <button
                  type="button"
                  onClick={() => {
                    onSelectDrawerFilter?.(null);
                    onSelectCategory('all');
                    setMenuOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-5 py-3.5 text-sm font-bold transition-colors cursor-pointer ${
                    selectedCategory === 'all' && !drawerFilter
                      ? 'bg-[#1CA3EC]/25 text-[#1CA3EC] border-s-4 border-[#1CA3EC]'
                      : 'text-white/95 hover:bg-white/10'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <LayoutGrid className="w-4 h-4 text-[#1CA3EC] shrink-0" />
                    <span>{t.allProducts}</span>
                  </span>
                  {selectedCategory === 'all' && !drawerFilter && (
                    <span className="w-2 h-2 rounded-full bg-[#1CA3EC]" />
                  )}
                </button>

                {pcBuilderEnabled && (
                  <button
                    type="button"
                    onClick={() => {
                      onOpenPCBuilder();
                      setMenuOpen(false);
                    }}
                    className="w-full flex items-center justify-between px-5 py-3.5 text-sm font-extrabold text-white bg-[#1D3557] hover:bg-[#1CA3EC]/25 transition-colors cursor-pointer"
                  >
                    <span className="flex items-center gap-2.5">
                      <Cpu className="w-4 h-4 text-[#1CA3EC] shrink-0" />
                      <span>{lang === 'ar' ? 'صانع التجميعات (PC Builder)' : 'PC Builder'}</span>
                    </span>
                    {lang === 'ar' ? (
                      <ChevronLeft className="w-4 h-4 text-sky-200" />
                    ) : (
                      <ChevronRight className="w-4 h-4 text-sky-200" />
                    )}
                  </button>
                )}

                {/* Dynamic categories synchronized with /admin/categories */}
                {mergedCategoriesList.map((cat) => {
                  const children = getCategoryChildren(cat.slug);
                  const hasChildren = Boolean(children && children.length > 0);
                  const isExpanded = Boolean(expandedCats[cat.slug]);
                  const isActiveCategory =
                    (selectedCategory === cat.slug && !drawerFilter) ||
                    (!drawerFilter && selectedCategory === cat.filter_category) ||
                    (cat.slug === 'vga' && selectedCategory === 'vga' && !drawerFilter) ||
                    (cat.slug === 'cpus' && selectedCategory === 'cpus' && !drawerFilter);

                  return (
                    <div key={cat.slug} className="transition-colors">
                      <div className="flex items-stretch min-h-[48px]">
                        <button
                          type="button"
                          onClick={() => {
                            onSelectDrawerFilter?.(null);
                            onSelectCategory(cat.slug as ProductCategory);
                            setMenuOpen(false);
                          }}
                          className={`flex-1 flex items-center justify-between text-start px-5 py-3 text-sm font-semibold transition-colors cursor-pointer ${
                            isActiveCategory
                              ? 'bg-[#1CA3EC]/25 text-[#1CA3EC] font-extrabold border-s-4 border-[#1CA3EC]'
                              : 'text-white/95 hover:bg-white/10'
                          }`}
                        >
                          <span>{lang === 'ar' ? cat.name_ar : cat.name_en}</span>
                          {isActiveCategory && (
                            <span className="w-2 h-2 rounded-full bg-[#1CA3EC]" />
                          )}
                        </button>
                        {hasChildren && (
                          <button
                            type="button"
                            onClick={() => toggleDrawerExpand(cat.slug)}
                            aria-expanded={isExpanded}
                            aria-label={
                              lang === 'ar'
                                ? `${isExpanded ? 'إخفاء' : 'عرض'} أقسام ${cat.name_ar}`
                                : `${isExpanded ? 'Collapse' : 'Expand'} ${cat.name_en}`
                            }
                            className={`w-12 shrink-0 flex items-center justify-center transition-colors cursor-pointer ${
                              isExpanded ? 'bg-[#1CA3EC] text-white' : 'text-white/80 hover:bg-white/10'
                            }`}
                          >
                            {isExpanded ? (
                              <ChevronDown className="w-4 h-4" />
                            ) : lang === 'ar' ? (
                              <ChevronLeft className="w-4 h-4" />
                            ) : (
                              <ChevronRight className="w-4 h-4" />
                            )}
                          </button>
                        )}
                      </div>

                      {hasChildren && isExpanded && (
                        <div className="bg-[#112238] divide-y divide-white/5 border-t border-white/10">
                          {children!.map((child) => {
                            const isActiveChild = drawerFilter?.id === child.id;
                            return (
                              <button
                                key={child.id}
                                type="button"
                                onClick={() => {
                                  onSelectCategory(cat.slug as ProductCategory);
                                  onSelectDrawerFilter?.(child.filter);
                                  setMenuOpen(false);
                                }}
                                className={`w-full flex items-center justify-between text-start px-7 py-2.5 text-sm font-medium transition-colors cursor-pointer ${
                                  isActiveChild
                                    ? 'text-[#1CA3EC] font-bold bg-[#1CA3EC]/15 border-s-2 border-[#1CA3EC]'
                                    : 'text-sky-100/80 hover:bg-white/5 hover:text-white'
                                }`}
                              >
                                <span>{lang === 'ar' ? child.labelAr : child.labelEn}</span>
                                {isActiveChild && (
                                  <span className="w-2 h-2 rounded-full bg-[#1CA3EC]" />
                                )}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </nav>
            ) : (
              <div className="flex-1 overflow-y-auto divide-y divide-white/10">
                {/* Home link */}
                <button
                  type="button"
                  onClick={() => {
                    onSelectDrawerFilter?.(null);
                    onSelectCategory('all');
                    onNavigateView('store');
                    setMenuOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-5 py-3.5 text-sm font-semibold transition-colors cursor-pointer ${
                    activeView === 'store' && selectedCategory === 'all' && !drawerFilter
                      ? 'bg-[#1CA3EC]/25 text-[#1CA3EC] border-s-4 border-[#1CA3EC]'
                      : 'text-white hover:bg-white/10'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Home className="w-4 h-4 text-[#1CA3EC]" />
                    <span>{t.home}</span>
                  </span>
                  {activeView === 'store' && selectedCategory === 'all' && !drawerFilter && (
                    <span className="w-2 h-2 rounded-full bg-[#1CA3EC]" />
                  )}
                </button>

                {pcBuilderEnabled && (
                  <button
                    type="button"
                    onClick={() => {
                      onOpenPCBuilder();
                      setMenuOpen(false);
                    }}
                    className="w-full flex items-center justify-between px-5 py-3.5 text-sm font-semibold text-white hover:bg-white/10 cursor-pointer"
                  >
                    <span className="flex items-center gap-2.5">
                      <Cpu className="w-4 h-4 text-[#1CA3EC]" />
                      <span>{lang === 'ar' ? 'صانع التجميعات' : 'PC Builder'}</span>
                    </span>
                    <ChevronLeft className="w-4 h-4 text-sky-200 rtl:rotate-0 ltr:rotate-180" />
                  </button>
                )}

                {/* Store Navigation Items configured in /admin/navigation */}
                {navItems.length > 0 && (
                  <div className="py-1">
                    <div className="px-5 py-2 text-[11px] font-bold uppercase tracking-wider text-sky-300">
                      {lang === 'ar' ? 'أقسام المتجر السريعة' : 'Quick Navigation'}
                    </div>
                    {navItems.map((item) => {
                      const label = lang === 'ar' ? item.label_ar : item.label_en;
                      const isItemActive = item.type === 'category' && selectedCategory === item.target;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            if (item.type === 'pc_builder') {
                              onOpenPCBuilder();
                            } else if (item.type === 'category') {
                              onSelectDrawerFilter?.(null);
                              onSelectCategory(item.target as ProductCategory);
                            } else if (item.type === 'page') {
                              onNavigatePage?.(item.target);
                            } else if (item.target.startsWith('http')) {
                              window.location.assign(item.target);
                            } else if (item.target.startsWith('/page/')) {
                              onNavigatePage?.(item.target.replace(/^\/page\//, ''));
                            } else if (item.target.startsWith('/category/')) {
                              onSelectDrawerFilter?.(null);
                              onSelectCategory(item.target.replace(/^\/category\//, '') as ProductCategory);
                            } else {
                              onSelectDrawerFilter?.(null);
                              onSelectCategory(item.target as ProductCategory);
                            }
                            setMenuOpen(false);
                          }}
                          className={`w-full flex items-center justify-between px-5 py-2.5 text-sm font-semibold transition-colors cursor-pointer ${
                            isItemActive
                              ? 'bg-[#1CA3EC]/25 text-[#1CA3EC] border-s-4 border-[#1CA3EC]'
                              : 'text-white/90 hover:bg-white/10'
                          }`}
                        >
                          <span>{label}</span>
                          <ChevronLeft className="w-4 h-4 text-sky-300/70 rtl:rotate-0 ltr:rotate-180" />
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Dynamic Store Pages from /admin/pages (Visual Builder) */}
                {dynamicPages && dynamicPages.length > 0 && (
                  <div className="py-1">
                    <div className="px-5 py-2 text-[11px] font-bold uppercase tracking-wider text-[#1CA3EC]">
                      {lang === 'ar' ? 'صفحات المتجر والمعلومات' : 'Store Pages & Info'}
                    </div>
                    {dynamicPages.map((page) => (
                      <button
                        key={page.id}
                        type="button"
                        onClick={() => {
                          onNavigatePage?.(page.slug);
                          setMenuOpen(false);
                        }}
                        className="w-full flex items-center justify-between px-5 py-2 text-sm font-medium text-sky-100 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
                      >
                        <span>{lang === 'ar' ? page.title_ar : page.title_en}</span>
                        <ChevronLeft className="w-4 h-4 text-sky-300/70 rtl:rotate-0 ltr:rotate-180" />
                      </button>
                    ))}
                  </div>
                )}

                {/* Quick actions: Wishlist, Compare, Cart, Account, Admin */}
                <div className="py-1">
                  <button
                    type="button"
                    onClick={() => {
                      onOpenWishlist();
                      setMenuOpen(false);
                    }}
                    className="w-full flex items-center justify-between px-5 py-3 text-sm font-semibold text-white hover:bg-white/10 cursor-pointer"
                  >
                    <span className="flex items-center gap-2.5">
                      <Heart className="w-4 h-4 text-rose-400" />
                      <span>{t.wishlist}</span>
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-rose-500/20 text-rose-300 tabular-nums">
                      {wishlistCount}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onOpenCompare();
                      setMenuOpen(false);
                    }}
                    className="w-full flex items-center justify-between px-5 py-3 text-sm font-semibold text-white hover:bg-white/10 cursor-pointer"
                  >
                    <span className="flex items-center gap-2.5">
                      <Layers className="w-4 h-4 text-[#1CA3EC]" />
                      <span>{t.compare}</span>
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-sky-500/20 text-sky-300 tabular-nums">
                      {compareCount}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onOpenCart();
                      setMenuOpen(false);
                    }}
                    className="w-full flex items-center justify-between px-5 py-3 text-sm font-semibold text-white hover:bg-white/10 cursor-pointer"
                  >
                    <span className="flex items-center gap-2.5">
                      <ShoppingCart className="w-4 h-4 text-[#1CA3EC]" />
                      <span>{t.cart}</span>
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-sky-500/20 text-sky-300 tabular-nums">
                      {cartCount}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      if (user && onNavigateAccount) {
                        onNavigateAccount();
                      } else {
                        onOpenAuth();
                      }
                      setMenuOpen(false);
                    }}
                    className="w-full flex items-center justify-between px-5 py-3 text-sm font-semibold text-white hover:bg-white/10 cursor-pointer"
                  >
                    <span className="flex items-center gap-2.5">
                      <User className="w-4 h-4 text-[#1CA3EC]" />
                      <span>{user ? `${t.myAccount} (${user.name})` : t.login}</span>
                    </span>
                    <ChevronLeft className="w-4 h-4 text-sky-300/70 rtl:rotate-0 ltr:rotate-180" />
                  </button>

                  {user?.role === 'admin' && (
                    <button
                      type="button"
                      onClick={() => {
                        onNavigateView('admin');
                        setMenuOpen(false);
                      }}
                      className="w-full flex items-center justify-between px-5 py-3 text-sm font-extrabold text-[#1CA3EC] bg-white/5 hover:bg-white/10 cursor-pointer"
                    >
                      <span>{lang === 'ar' ? 'لوحة التحكم (الإدارة)' : 'Admin Dashboard'}</span>
                      <ChevronLeft className="w-4 h-4 text-[#1CA3EC] rtl:rotate-0 ltr:rotate-180" />
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Drawer Footer Controls: In Stock Switch, English/Arabic Toggle, Theme Toggle */}
            <div className="p-4 border-t border-white/15 bg-[#122238] space-y-3 shrink-0">
              {onToggleInStockOnly && (
                <div className="flex items-center justify-center gap-3 px-1">
                  <span className="text-xs sm:text-sm font-semibold text-white">{t.inStockOnly}</span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={inStockOnly}
                    aria-label={t.inStockOnly}
                    onClick={onToggleInStockOnly}
                    className={`w-11 h-6 rounded-full transition-colors p-0.5 cursor-pointer flex items-center ${
                      inStockOnly ? 'bg-[#1CA3EC] justify-end' : 'bg-white/30 justify-start'
                    }`}
                  >
                    <span className="w-5 h-5 rounded-full bg-white shadow-sm block" />
                  </button>
                </div>
              )}

              <div className="flex items-center justify-between gap-2.5">
                <div className="flex-1 grid grid-cols-2 rounded-xl bg-white/10 p-1 text-xs font-bold">
                  <button
                    type="button"
                    onClick={() => {
                      if (lang !== 'en') onToggleLang();
                    }}
                    className={`py-1.5 rounded-lg inline-flex items-center justify-center gap-1 transition-colors cursor-pointer ${
                      lang === 'en' ? 'bg-white/25 text-white' : 'text-white/65 hover:text-white'
                    }`}
                  >
                    <Globe className="w-3.5 h-3.5" />
                    <span>English</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (lang !== 'ar') onToggleLang();
                    }}
                    className={`py-1.5 rounded-lg inline-flex items-center justify-center gap-1 transition-colors cursor-pointer ${
                      lang === 'ar' ? 'bg-white/25 text-white' : 'text-white/65 hover:text-white'
                    }`}
                  >
                    <Globe className="w-3.5 h-3.5" />
                    <span>العربية</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={onToggleDark}
                  aria-label={darkMode ? 'Light Mode' : 'Dark Mode'}
                  className="w-9 h-9 rounded-full bg-white text-[#162A45] flex items-center justify-center shrink-0 hover:bg-sky-100 transition-colors cursor-pointer"
                >
                  {darkMode ? <Sun className="w-4 h-4 text-amber-500" /> : <Moon className="w-4 h-4" />}
                </button>
              </div>

              <AddToHomeScreenNote lang={lang} variant="darkDrawer" />
            </div>
          </aside>
        </div>
      )}
    </>
  );
};
