import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Cpu,
  Globe,
  Heart,
  Home,
  Layers,
  Menu,
  Moon,
  Search,
  ShoppingCart,
  Sun,
  User,
  X,
} from 'lucide-react';
import { CATEGORIES, TEXT, type Lang } from '../i18n/translations.ts';
import type { ApiUser } from '../lib/api.ts';
import {
  DRAWER_CATEGORIES,
  type DrawerFilterSelection,
  type ProductCategory,
} from '../shared/catalogLogic.ts';
import { AddToHomeScreenNote } from './PWAInstallButton.tsx';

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
  activeView: 'store' | 'admin';
  onNavigateView: (view: 'store' | 'admin') => void;
  categoryCounts: Record<string, number>;
  onOpenPCBuilder: () => void;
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
  activeView,
  onNavigateView,
  categoryCounts,
  onOpenPCBuilder,
}) => {
  const t = TEXT[lang];
  const [menuOpen, setMenuOpen] = useState(false);
  const [drawerTab, setDrawerTab] = useState<'menu' | 'categories'>('menu');
  const [expandedCats, setExpandedCats] = useState<Record<string, boolean>>({});
  const [categoriesOpen, setCategoriesOpen] = useState(false);
  const [searchExpanded, setSearchExpanded] = useState(false);

  const handleSelectCat = (cat: ProductCategory | 'all') => {
    onSelectDrawerFilter?.(null);
    onSelectCategory(cat);
    onNavigateView('store');
    setCategoriesOpen(false);
  };

  const handleSelectDrawerItem = (filter: DrawerFilterSelection) => {
    if (filter.id === 'laptops' || filter.id === 'monitors') {
      onSelectDrawerFilter?.(null);
      onSelectCategory(filter.id as ProductCategory);
    } else {
      onSelectCategory('all');
      onSelectDrawerFilter?.(filter);
    }
    onNavigateView('store');
    setMenuOpen(false);
  };

  const toggleDrawerExpand = (catId: string) => {
    setExpandedCats((prev) => ({ ...prev, [catId]: !prev[catId] }));
  };

  return (
    <>
      <header className="sticky top-0 z-40 bg-white/95 dark:bg-slate-950/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 transition-colors">
        <div className="max-w-7xl mx-auto px-3 sm:px-6">
          {/* Top Navigation Row */}
          <div className="flex items-center justify-between gap-2 h-16 min-w-0">
            {/* Start group: Hamburger + Search + Logo */}
            <div className="flex items-center gap-1.5 sm:gap-3 min-w-0 shrink-0">
              <button
                type="button"
                onClick={() => setMenuOpen(true)}
                aria-label={lang === 'ar' ? 'فتح القائمة' : 'Open menu'}
                className="p-2 rounded-xl border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:border-purple-400 dark:hover:border-purple-600 transition-colors cursor-pointer shrink-0"
              >
                <Menu className="w-4 h-4 sm:w-5 sm:h-5" />
              </button>

              <button
                type="button"
                onClick={() => setSearchExpanded((v) => !v)}
                aria-label={lang === 'ar' ? 'بحث' : 'Search'}
                className="md:hidden p-1.5 rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
              >
                <Search className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => {
                  onSelectCategory('all');
                  onNavigateView('store');
                }}
                className="flex items-center gap-1.5 sm:gap-2 text-start whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span className="inline-flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-purple-700 text-white shadow-sm shrink-0">
                  <svg className="w-5 h-5 sm:w-5.5 sm:h-5.5" viewBox="0 0 32 32" fill="none" aria-hidden="true">
                    <path
                      d="M6.5 4.5H21.5L27.5 10.5V25.5C27.5 26.6 26.6 27.5 25.5 27.5H10.5L4.5 21.5V6.5C4.5 5.4 5.4 4.5 6.5 4.5Z"
                      stroke="currentColor"
                      strokeWidth="2.1"
                      strokeLinejoin="round"
                    />
                    <path
                      d="M9.5 21.5V10.5H13.6C15.4 10.5 16.5 11.6 16.5 13.3C16.5 15 15.4 16.1 13.6 16.1H9.5"
                      stroke="currentColor"
                      strokeWidth="2.3"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    <path
                      d="M17.5 14H23L17.5 21.5H23"
                      stroke="currentColor"
                      strokeWidth="2.3"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    <circle cx="23.2" cy="9.8" r="1.35" fill="currentColor" />
                  </svg>
                </span>
                <span className="text-sm sm:text-lg font-extrabold tracking-tight text-purple-700 dark:text-purple-400">
                  {t.brandName}
                </span>
              </button>
            </div>

            {/* Desktop Search Bar */}
            <div className="hidden md:flex flex-1 max-w-md mx-2">
              <div className="relative w-full">
                <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => {
                    onSearchChange(e.target.value);
                    if (activeView !== 'store') onNavigateView('store');
                  }}
                  placeholder={t.searchPlaceholder}
                  aria-label={t.searchPlaceholder}
                  className="w-full rounded-full border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 ps-10 pe-9 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-purple-600 dark:focus:border-purple-500 transition-colors"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => onSearchChange('')}
                    aria-label={lang === 'ar' ? 'مسح البحث' : 'Clear search'}
                    className="absolute top-1/2 -translate-y-1/2 end-3 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>

            {/* End group: Lang, Dark Mode, Login/Account, Cart */}
            <div className="flex items-center gap-1 sm:gap-2 shrink-0">

              <button
                type="button"
                onClick={onToggleLang}
                aria-label={lang === 'ar' ? 'Switch to English' : 'التبديل للعربية'}
                className="inline-flex items-center gap-1 px-2 py-1.5 sm:px-2.5 sm:py-2 rounded-xl border border-slate-200 dark:border-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 hover:border-purple-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Globe className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400 hidden sm:inline" />
                <span>{lang === 'ar' ? 'EN' : 'عربي'}</span>
              </button>

              <button
                type="button"
                onClick={onToggleDark}
                aria-label={darkMode ? (lang === 'ar' ? 'الوضع الفاتح' : 'Light Mode') : (lang === 'ar' ? 'الوضع الداكن' : 'Dark Mode')}
                className="p-1.5 sm:p-2 rounded-xl border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:border-purple-400 transition-colors cursor-pointer"
              >
                {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
              </button>

              <button
                type="button"
                onClick={onOpenAuth}
                aria-label={user ? user.name : t.login}
                className="inline-flex items-center gap-1.5 p-1.5 sm:px-3 sm:py-2 rounded-xl border border-slate-200 dark:border-slate-800 text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-100 hover:border-purple-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <User className="w-4 h-4 text-purple-700 dark:text-purple-400" />
                <span className="hidden sm:inline max-w-[110px] truncate">
                  {user ? user.name.split(' ')[0] : t.login}
                </span>
              </button>

              <button
                type="button"
                onClick={onOpenCart}
                aria-label={`${t.cart} (${cartCount})`}
                className="relative inline-flex items-center gap-1 sm:gap-1.5 px-2 py-1.5 sm:px-3 sm:py-2 rounded-xl bg-purple-700 hover:bg-purple-800 text-white text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ShoppingCart className="w-4 h-4" />
                <span className="hidden sm:inline">{t.cart}</span>
                <span className="inline-flex items-center justify-center min-w-[18px] h-4.5 px-1 rounded-full bg-white text-purple-800 text-[11px] font-extrabold tabular-nums">
                  {cartCount}
                </span>
              </button>
            </div>
          </div>

          {/* Mobile Expandable Search Row */}
          {searchExpanded && (
            <div className="md:hidden pb-3 flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none" />
                <input
                  type="search"
                  autoFocus
                  value={searchQuery}
                  onChange={(e) => {
                    onSearchChange(e.target.value);
                    if (activeView !== 'store') onNavigateView('store');
                  }}
                  placeholder={t.searchPlaceholder}
                  aria-label={t.searchPlaceholder}
                  className="w-full rounded-full border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 ps-10 pe-4 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-purple-600"
                />
              </div>
              <button
                type="button"
                onClick={() => {
                  setSearchExpanded(false);
                  onSearchChange('');
                }}
                aria-label={lang === 'ar' ? 'إغلاق البحث' : 'Close search'}
                className="p-2 rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          )}

          {/* Full-Width Rounded Categories Dropdown Bar (Matches Screenshot 11) */}
          {activeView === 'store' && (
            <div className="pb-3 relative">
              <button
                type="button"
                onClick={() => setCategoriesOpen((v) => !v)}
                aria-expanded={categoriesOpen}
                className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-2xl border border-purple-200 dark:border-purple-800/80 bg-white dark:bg-slate-900 text-purple-700 dark:text-purple-300 font-bold text-sm hover:bg-purple-50/70 dark:hover:bg-purple-950/40 transition-colors cursor-pointer"
              >
                <span>
                  {drawerFilter
                    ? lang === 'ar'
                      ? drawerFilter.labelAr
                      : drawerFilter.labelEn
                    : selectedCategory === 'all'
                      ? t.categoriesBtn
                      : lang === 'ar'
                        ? CATEGORIES.find((c) => c.id === selectedCategory)?.labelAr
                        : CATEGORIES.find((c) => c.id === selectedCategory)?.labelEn}
                </span>
                <ChevronDown
                  className={`w-4 h-4 transition-transform ${categoriesOpen ? 'rotate-180' : ''}`}
                />
              </button>

              {categoriesOpen && (
                <div className="absolute inset-x-0 top-full mt-1 z-40 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl p-3 grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <button
                    type="button"
                    onClick={() => handleSelectCat('all')}
                    className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
                      selectedCategory === 'all'
                        ? 'bg-purple-700 text-white'
                        : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100'
                    }`}
                  >
                    <span>{t.allProducts}</span>
                    <span className="text-xs opacity-80 tabular-nums">
                      {Object.values(categoryCounts).reduce((a, b) => a + b, 0)}
                    </span>
                  </button>
                  {CATEGORIES.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => handleSelectCat(cat.id)}
                      className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
                        selectedCategory === cat.id
                          ? 'bg-purple-700 text-white'
                          : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100'
                      }`}
                    >
                      <span>{lang === 'ar' ? cat.labelAr : cat.labelEn}</span>
                      <span className="text-xs opacity-75 tabular-nums">
                        {categoryCounts[cat.id] || 0}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </header>

      {/* Slide-Over Navigation & Categories Drawer */}
      {menuOpen && (
        <div className="fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs"
            onClick={() => setMenuOpen(false)}
          />
          <aside
            role="dialog"
            aria-modal="true"
            aria-label={lang === 'ar' ? 'القائمة والفئات' : 'Menu and Categories'}
            className="relative z-10 w-80 max-w-[85vw] bg-white dark:bg-slate-900 h-full shadow-2xl border-e border-slate-200 dark:border-slate-800 flex flex-col"
          >
            {/* Top Drawer Search Input */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (activeView !== 'store') onNavigateView('store');
                setMenuOpen(false);
              }}
              className="flex items-center gap-2 px-4 py-3 border-b border-slate-200 dark:border-slate-800 shrink-0"
            >
              <div className="relative flex-1 flex items-center">
                <Search className="w-4 h-4 text-slate-400 shrink-0 pointer-events-none" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => {
                    onSelectDrawerFilter?.(null);
                    onSearchChange(e.target.value);
                    if (activeView !== 'store') onNavigateView('store');
                  }}
                  placeholder={lang === 'ar' ? 'ابحث عن منتجات' : 'Search products'}
                  aria-label={lang === 'ar' ? 'ابحث عن منتجات' : 'Search products'}
                  className="w-full bg-transparent px-2.5 py-1 text-sm font-medium text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
                />
              </div>
              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                aria-label={lang === 'ar' ? 'إغلاق القائمة' : 'Close menu'}
                className="p-1.5 rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </form>

            {/* Drawer Tab Bar: Categories & Menu */}
            <div
              role="tablist"
              aria-label={lang === 'ar' ? 'تبويبات القائمة' : 'Drawer tabs'}
              className="grid grid-cols-2 border-b border-slate-200 dark:border-slate-800 shrink-0"
            >
              <button
                type="button"
                role="tab"
                aria-selected={drawerTab === 'categories'}
                onClick={() => setDrawerTab('categories')}
                className={`py-3 text-xs sm:text-sm transition-colors border-b-2 cursor-pointer ${
                  drawerTab === 'categories'
                    ? 'bg-slate-100/90 dark:bg-slate-800/80 text-slate-900 dark:text-white font-bold border-purple-700 dark:border-purple-400'
                    : 'bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-400 font-semibold border-transparent hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                {lang === 'ar' ? 'الفئات' : 'Categories'}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={drawerTab === 'menu'}
                onClick={() => setDrawerTab('menu')}
                className={`py-3 text-xs sm:text-sm transition-colors border-b-2 cursor-pointer ${
                  drawerTab === 'menu'
                    ? 'bg-slate-100/90 dark:bg-slate-800/80 text-slate-900 dark:text-white font-bold border-purple-700 dark:border-purple-400'
                    : 'bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-400 font-semibold border-transparent hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                {lang === 'ar' ? 'القائمة' : 'Menu'}
              </button>
            </div>

            {drawerTab === 'categories' ? (
              <nav
                aria-label={lang === 'ar' ? 'فئات المتجر' : 'Store categories'}
                className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800"
              >
                {/* 1. PC Builder / صانع التجميعات (#1 First Item in Categories) */}
                <div className="bg-purple-50/70 dark:bg-purple-950/30">
                  <button
                    type="button"
                    onClick={() => {
                      onOpenPCBuilder();
                      setMenuOpen(false);
                    }}
                    className="w-full flex items-center justify-between px-5 py-3.5 text-sm font-extrabold text-purple-700 dark:text-purple-300 hover:bg-purple-100/70 dark:hover:bg-purple-900/40 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5">
                      <div className="w-7 h-7 rounded-lg bg-purple-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                        <Cpu className="w-4 h-4" />
                      </div>
                      <span>
                        {lang === 'ar' ? 'صانع التجميعات (PC Builder)' : 'PC Builder'}
                      </span>
                    </div>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-purple-200/80 dark:bg-purple-900/80 text-purple-800 dark:text-purple-200 uppercase shrink-0">
                      {lang === 'ar' ? 'تجميع جهاز' : 'Build PC'}
                    </span>
                  </button>
                </div>

                {DRAWER_CATEGORIES.map((cat) => {
                  const hasChildren = Boolean(cat.children && cat.children.length > 0);
                  const isExpanded = Boolean(expandedCats[cat.id]);
                  const isActiveParent = drawerFilter?.id === cat.id || (cat.id === selectedCategory && !drawerFilter);

                  return (
                    <div key={cat.id}>
                      <div className="flex items-stretch min-h-[50px]">
                        <button
                          type="button"
                          onClick={() => handleSelectDrawerItem(cat.filter)}
                          className={`flex-1 text-start px-5 py-3.5 text-sm font-semibold transition-colors cursor-pointer ${
                            isActiveParent
                              ? 'text-purple-700 dark:text-purple-300 bg-purple-50/50 dark:bg-purple-950/30'
                              : 'text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                          }`}
                        >
                          {lang === 'ar' ? cat.labelAr : cat.labelEn}
                        </button>
                        {hasChildren && (
                          <button
                            type="button"
                            onClick={() => toggleDrawerExpand(cat.id)}
                            aria-expanded={isExpanded}
                            aria-label={
                              lang === 'ar'
                                ? `${isExpanded ? 'إخفاء' : 'عرض'} أقسام ${cat.labelAr}`
                                : `${isExpanded ? 'Collapse' : 'Expand'} ${cat.labelEn}`
                            }
                            className={`w-14 shrink-0 flex items-center justify-center border-s border-slate-100 dark:border-slate-800 transition-colors cursor-pointer ${
                              isExpanded
                                ? 'bg-purple-700 text-white'
                                : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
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
                        <div className="bg-slate-50/70 dark:bg-slate-950/40 divide-y divide-slate-100 dark:divide-slate-800/80 border-t border-slate-100 dark:border-slate-800">
                          {cat.children!.map((child) => {
                            const isActiveChild = drawerFilter?.id === child.id;
                            return (
                              <button
                                key={child.id}
                                type="button"
                                onClick={() => handleSelectDrawerItem(child.filter)}
                                className={`w-full text-start px-6 py-3 text-sm font-medium transition-colors cursor-pointer ${
                                  isActiveChild
                                    ? 'text-purple-700 dark:text-purple-300 font-bold bg-purple-50 dark:bg-purple-950/40'
                                    : 'text-slate-600 dark:text-slate-300 hover:bg-purple-50/60 dark:hover:bg-purple-950/30 hover:text-purple-700 dark:hover:text-purple-300'
                                }`}
                              >
                                {lang === 'ar' ? child.labelAr : child.labelEn}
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
              <div className="flex-1 flex flex-col justify-between overflow-y-auto">
                <nav
                  aria-label={lang === 'ar' ? 'روابط القائمة' : 'Menu links'}
                  className="p-4 space-y-1.5"
                >
                  <button
                    type="button"
                    onClick={() => {
                      onSelectDrawerFilter?.(null);
                      onSelectCategory('all');
                      onNavigateView('store');
                      setMenuOpen(false);
                    }}
                    className="w-full flex items-center justify-between px-4 py-3 rounded-xl text-sm font-semibold text-slate-800 dark:text-slate-100 hover:bg-purple-50 dark:hover:bg-purple-950/40 cursor-pointer"
                  >
                    <span>{t.home}</span>
                    <Home className="w-4 h-4 text-purple-600" />
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onOpenWishlist();
                      setMenuOpen(false);
                    }}
                    className="w-full flex items-center justify-between px-4 py-3 rounded-xl text-sm font-semibold text-slate-800 dark:text-slate-100 hover:bg-purple-50 dark:hover:bg-purple-950/40 cursor-pointer"
                  >
                    <span>
                      {t.wishlist} ({wishlistCount})
                    </span>
                    <Heart className="w-4 h-4 text-rose-500" />
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onOpenCompare();
                      setMenuOpen(false);
                    }}
                    className="w-full flex items-center justify-between px-4 py-3 rounded-xl text-sm font-semibold text-slate-800 dark:text-slate-100 hover:bg-purple-50 dark:hover:bg-purple-950/40 cursor-pointer"
                  >
                    <span>
                      {t.compare} ({compareCount})
                    </span>
                    <Layers className="w-4 h-4 text-purple-600" />
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onOpenCart();
                      setMenuOpen(false);
                    }}
                    className="w-full flex items-center justify-between px-4 py-3 rounded-xl text-sm font-semibold text-slate-800 dark:text-slate-100 hover:bg-purple-50 dark:hover:bg-purple-950/40 cursor-pointer"
                  >
                    <span>
                      {t.cart} ({cartCount})
                    </span>
                    <ShoppingCart className="w-4 h-4 text-purple-600" />
                  </button>

                  <div className="my-3 border-t border-slate-200 dark:border-slate-800" />

                  <button
                    type="button"
                    onClick={() => {
                      onToggleLang();
                      setMenuOpen(false);
                    }}
                    className="w-full flex items-center justify-between px-4 py-3 rounded-xl text-sm font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <span>{lang === 'ar' ? 'English' : 'العربية'}</span>
                    <Globe className="w-4 h-4 text-slate-500" />
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onToggleDark();
                      setMenuOpen(false);
                    }}
                    className="w-full flex items-center justify-between px-4 py-3 rounded-xl text-sm font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <span>
                      {darkMode
                        ? lang === 'ar'
                          ? 'الوضع الفاتح'
                          : 'Light Mode'
                        : lang === 'ar'
                          ? 'الوضع الداكن'
                          : 'Dark Mode'}
                    </span>
                    {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
                  </button>
                </nav>

                {/* Lower Drawer Section: Login / Account & Browser Add to Home Screen Tip */}
                <div className="p-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 space-y-2.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      onOpenAuth();
                      setMenuOpen(false);
                    }}
                    className="w-full flex items-center justify-between px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-sm font-semibold text-slate-800 dark:text-slate-100 hover:border-purple-500 hover:bg-purple-50/40 dark:hover:bg-purple-950/30 transition-colors cursor-pointer"
                  >
                    <span>{user ? `${t.myAccount} (${user.name})` : t.login}</span>
                    <User className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                  </button>

                  <AddToHomeScreenNote lang={lang} />
                </div>
              </div>
            )}
          </aside>
        </div>
      )}
    </>
  );
};
