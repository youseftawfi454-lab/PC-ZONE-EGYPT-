import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Bell,
  BellRing,
  Boxes,
  CheckCircle2,
  CreditCard,
  FileText,
  FolderTree,
  Gauge,
  KeyRound,
  LayoutDashboard,
  LayoutList,
  LogOut,
  Mail,
  Menu,
  MessageSquare,
  Monitor,
  Package,
  Palette,
  Pencil,
  Phone,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  ShoppingBag,
  Tag,
  Trash2,
  Truck,
  UserCheck,
  UserCog,
  UserX,
  Users,
  X,
} from 'lucide-react';
import { useWebNotifications } from '../hooks/useWebNotifications.ts';
import { CATEGORIES, type Lang } from '../i18n/translations.ts';
import {
  apiFetch,
  setAuthToken,
  type AdminAlertItem,
  type ApiUser,
  type CategoryRecord,
  type CrmCustomerRecord,
  type OrderRecord,
  type StaffMember,
} from '../lib/api.ts';
import {
  estimateHardwareBenchmark,
  getTierFromScore,
  getTierLabel,
  type PerformanceTier,
} from '../shared/benchmarkLogic.ts';
import {
  buildWhatsAppUrl,
  formatEgpPrice,
  getPrimaryProductImage,
  getProductImages,
  parseAdminSection,
  type AdminSectionKey,
  type Product,
  type ProductCategory,
} from '../shared/catalogLogic.ts';
import {
  DEFAULT_STAFF_PERMISSIONS,
  ORDER_STATUS_LIST,
  PERMISSION_DEFINITIONS,
  getOrderStatusMeta,
  hasPermission,
  normalizePermissions,
  type StaffPermissions,
} from '../shared/permissions.ts';
import type { PlacementMode } from '../shared/siteConfig.ts';
import {
  extractCpuSpecProfile,
  sanitizeSpecRows,
  type ProductSpecRow,
} from '../shared/specSheet.ts';
import { ErrorBoundary } from './ErrorBoundary.tsx';
import { BrandsManager } from './admin/BrandsManager.tsx';
import { CategoriesManager } from './admin/CategoriesManager.tsx';
import { CpuSpecsFields } from './admin/CpuSpecsFields.tsx';
import { MessagesInbox } from './admin/MessagesInbox.tsx';
import { NavigationSectionsManager } from './admin/NavigationSectionsManager.tsx';
import { PaymentsManager } from './admin/PaymentsManager.tsx';
import { ProductSpecsBuilder } from './admin/ProductSpecsBuilder.tsx';
import { RichTextEditor } from './admin/RichTextEditor.tsx';
import { SiteSettingsManager } from './admin/SiteSettingsManager.tsx';
import { VisualPageBuilder } from './admin/VisualPageBuilder.tsx';

interface AdminDashboardProps {
  lang: Lang;
  user: ApiUser | null;
  products: Product[];
  onRefreshProducts: () => Promise<void>;
  onRefreshPaymentMethods?: () => Promise<void> | void;
  onRefreshSiteConfig?: () => Promise<void> | void;
  onAuthSuccess: (user: ApiUser, token?: string) => void;
  onLogout?: () => Promise<void> | void;
  onBackToStore: () => void;
}

interface AdminOverviewSummary {
  totalProducts: number;
  outOfStockCount: number;
  pendingOrdersCount: number;
  shippingOrdersCount: number;
  pendingPaymentsCount?: number;
  openChatsCount: number;
  registeredCustomersCount: number;
}

const IMAGE_PRESETS = [
  {
    label: 'Gaming Laptop',
    url: '/src/assets/images/gaming_laptop_studio_1796425693713.jpg',
  },
  {
    label: 'Business Laptop',
    url: '/src/assets/images/business_laptop_studio_1796425694502.jpg',
  },
  {
    label: 'Desktop / Workstation Tower',
    url: '/src/assets/images/desktop_tower_studio_1796425694716.jpg',
  },
  {
    label: 'Monitor / All-in-One',
    url: '/src/assets/images/monitor_ips_studio_1796425695687.jpg',
  },
  {
    label: 'GPU / SSD Hardware',
    url: '/src/assets/images/hardware_gpu_ssd_studio_1796425695862.jpg',
  },
  {
    label: 'Keyboard & Mouse Combo',
    url: '/src/assets/images/accessories_combo_studio_1796425695844.jpg',
  },
];

const STATUS_TEXT_CLASS: Record<string, string> = {
  amber: 'text-amber-700 dark:text-amber-400',
  sky: 'text-sky-700 dark:text-sky-400',
  indigo: 'text-indigo-700 dark:text-indigo-400',
  emerald: 'text-emerald-700 dark:text-emerald-400',
  rose: 'text-rose-600 dark:text-rose-400',
};

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  lang,
  user,
  products,
  onRefreshProducts,
  onRefreshPaymentMethods,
  onRefreshSiteConfig,
  onAuthSuccess,
  onLogout,
  onBackToStore,
}) => {
  const [needsSetup, setNeedsSetup] = useState<boolean | null>(null);
  const [authName, setAuthName] = useState('Store Admin');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  const [tab, setTab] = useState<AdminSectionKey>(() => {
    if (typeof window !== 'undefined') {
      return parseAdminSection(window.location.pathname, window.location.search) || 'overview';
    }
    return 'overview';
  });
  const [initialMessageRoomCode, setInitialMessageRoomCode] = useState('');
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [dynamicCats, setDynamicCats] = useState<CategoryRecord[]>([]);

  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  // Overview & Alerts
  const [overviewSummary, setOverviewSummary] = useState<AdminOverviewSummary>({
    totalProducts: products.length,
    outOfStockCount: 0,
    pendingOrdersCount: 0,
    shippingOrdersCount: 0,
    pendingPaymentsCount: 0,
    openChatsCount: 0,
    registeredCustomersCount: 0,
  });
  const [alerts, setAlerts] = useState<AdminAlertItem[]>([]);
  const [overviewLoading, setOverviewLoading] = useState(false);

  // Store Inventory Filters
  const [storeSearch, setStoreSearch] = useState('');
  const [storeCatFilter, setStoreCatFilter] = useState<string>('all');
  const [storeStockFilter, setStoreStockFilter] = useState<'all' | 'in_stock' | 'out_of_stock'>('all');

  // Add Product Form State
  const [newNameEn, setNewNameEn] = useState('');
  const [newNameAr, setNewNameAr] = useState('');
  const [newSpecsEn, setNewSpecsEn] = useState('');
  const [newSpecsAr, setNewSpecsAr] = useState('');
  const [newSpecRows, setNewSpecRows] = useState<ProductSpecRow[]>([]);
  const [newCategory, setNewCategory] = useState<ProductCategory>('laptops');
  const [newBrand, setNewBrand] = useState('Lenovo');
  const [newCondition, setNewCondition] = useState<'New' | 'Used'>('New');
  const [newModelTag, setNewModelTag] = useState('');
  const [newPriceEgp, setNewPriceEgp] = useState('');
  const [newImages, setNewImages] = useState<string[]>([IMAGE_PRESETS[0].url]);
  const [imageUrlInput, setImageUrlInput] = useState('');
  const [newCustomizable, setNewCustomizable] = useState(false);
  const [newInStock, setNewInStock] = useState(true);
  const [newPlacement, setNewPlacement] = useState<PlacementMode>('end');
  const [newAfterProductId, setNewAfterProductId] = useState<string>('');
  const [newCpu, setNewCpu] = useState('');
  const [newGpu, setNewGpu] = useState('');
  const [newRamGb, setNewRamGb] = useState('');
  const [newStorageGb, setNewStorageGb] = useState('');
  const [newRefreshHz, setNewRefreshHz] = useState('');
  const [manualBenchOverride, setManualBenchOverride] = useState(false);
  const [newBenchScore, setNewBenchScore] = useState('');
  const [newGamingScore, setNewGamingScore] = useState('');
  const [newProdScore, setNewProdScore] = useState('');
  const [addingProduct, setAddingProduct] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);

  // Catalog Filters & Reordering inside Products Tab
  const [catalogCatFilter, setCatalogCatFilter] = useState<string>('all');
  const [catalogSearch, setCatalogSearch] = useState<string>('');
  const [reorderingId, setReorderingId] = useState<number | null>(null);

  // Edit Product Modal State
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [editNameEn, setEditNameEn] = useState('');
  const [editNameAr, setEditNameAr] = useState('');
  const [editSpecsEn, setEditSpecsEn] = useState('');
  const [editSpecsAr, setEditSpecsAr] = useState('');
  const [editSpecRows, setEditSpecRows] = useState<ProductSpecRow[]>([]);
  const [editCategory, setEditCategory] = useState<ProductCategory>('laptops');
  const [editBrand, setEditBrand] = useState('');
  const [editCondition, setEditCondition] = useState<'New' | 'Used'>('New');
  const [editModelTag, setEditModelTag] = useState('');
  const [editPriceEgp, setEditPriceEgp] = useState('');
  const [editImages, setEditImages] = useState<string[]>([]);
  const [editImageUrlInput, setEditImageUrlInput] = useState('');
  const [editInStock, setEditInStock] = useState(true);
  const [editCustomizable, setEditCustomizable] = useState(false);
  const [editPlacement, setEditPlacement] = useState<'keep' | PlacementMode>('keep');
  const [editAfterProductId, setEditAfterProductId] = useState<string>('');
  const [editCpu, setEditCpu] = useState('');
  const [editGpu, setEditGpu] = useState('');
  const [editRamGb, setEditRamGb] = useState('');
  const [editStorageGb, setEditStorageGb] = useState('');
  const [editRefreshHz, setEditRefreshHz] = useState('');
  const [editManualBench, setEditManualBench] = useState(false);
  const [editBenchScore, setEditBenchScore] = useState('');
  const [editGamingScore, setEditGamingScore] = useState('');
  const [editProdScore, setEditProdScore] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  // Orders State & Filters
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [orderStatusFilter, setOrderStatusFilter] = useState<string>('all');
  const [orderSearch, setOrderSearch] = useState('');

  // Customers CRM State
  const [customers, setCustomers] = useState<CrmCustomerRecord[]>([]);
  const [customersLoading, setCustomersLoading] = useState(false);
  const [customerSearch, setCustomerSearch] = useState('');
  const [selectedCustomer, setSelectedCustomer] = useState<CrmCustomerRecord | null>(null);

  // Staff Team & Granular Permissions State
  const [staffList, setStaffList] = useState<StaffMember[]>([]);
  const [staffLoading, setStaffLoading] = useState(false);
  const [staffName, setStaffName] = useState('');
  const [staffEmail, setStaffEmail] = useState('');
  const [staffPhone, setStaffPhone] = useState('');
  const [staffPassword, setStaffPassword] = useState('');
  const [newStaffPerms, setNewStaffPerms] = useState<StaffPermissions>({ ...DEFAULT_STAFF_PERMISSIONS });
  const [staffPermDrafts, setStaffPermDrafts] = useState<Record<number, StaffPermissions>>({});
  const [addingStaff, setAddingStaff] = useState(false);
  const [updatingStaffId, setUpdatingStaffId] = useState<number | null>(null);
  const [resetPasswordId, setResetPasswordId] = useState<number | null>(null);
  const [resetPasswordValue, setResetPasswordValue] = useState('');

  const isStaffOrAdmin = (user?.role === 'admin' || user?.role === 'staff') && user?.is_active !== false;
  const canProducts = hasPermission(user, 'manage_products');
  const canOrders = hasPermission(user, 'manage_orders');
  const canCustomers = hasPermission(user, 'view_customers');
  const canStaff = hasPermission(user, 'manage_staff');
  const canPayments = hasPermission(user, 'manage_payments');
  const canChat = hasPermission(user, 'manage_chat');
  const canSettings = hasPermission(user, 'manage_settings');

  const adminPush = useWebNotifications({
    enabled: isStaffOrAdmin,
    lang,
  });

  const selectTab = useCallback((nextTab: AdminSectionKey) => {
    setTab(nextTab);
    if (typeof window !== 'undefined') {
      const targetUrl =
        nextTab === 'overview'
          ? '/admin'
          : `/admin/${nextTab === 'site_settings' ? 'site-settings' : nextTab}`;
      if (window.location.pathname !== targetUrl) {
        window.history.replaceState({}, '', targetUrl);
      }
    }
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onPopState = () => {
      const parsed = parseAdminSection(window.location.pathname, window.location.search);
      if (parsed) setTab(parsed);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const loadAdminCategories = useCallback(async () => {
    try {
      const res = await apiFetch<{ categories: CategoryRecord[] }>('/api/admin/categories');
      setDynamicCats(Array.isArray(res?.categories) ? res.categories : []);
    } catch {
      try {
        const pubRes = await apiFetch<{ categories: CategoryRecord[] }>('/api/categories');
        setDynamicCats(Array.isArray(pubRes?.categories) ? pubRes.categories : []);
      } catch {
        // ignore fallback
      }
    }
  }, []);

  const handleConfigRefresh = useCallback(async () => {
    await loadAdminCategories();
    await onRefreshProducts();
    await onRefreshSiteConfig?.();
  }, [loadAdminCategories, onRefreshProducts, onRefreshSiteConfig]);

  const categoryOptions = useMemo(() => {
    const map = new Map<string, { id: string; labelAr: string }>();
    for (const c of CATEGORIES) {
      map.set(c.id, { id: c.id, labelAr: c.labelAr });
    }
    for (const dc of dynamicCats) {
      if (dc.is_active === false) continue;
      map.set(dc.slug, { id: dc.slug, labelAr: dc.name_ar });
    }
    if (products.some((p) => p.category === 'uncategorized') && !map.has('uncategorized')) {
      map.set('uncategorized', { id: 'uncategorized', labelAr: 'بدون تصنيف' });
    }
    return Array.from(map.values());
  }, [dynamicCats, products]);

  const sortedProducts = useMemo(() => {
    return [...products].sort((a, b) => {
      const orderA = Number(a.sort_order) > 0 ? Number(a.sort_order) : a.id * 10;
      const orderB = Number(b.sort_order) > 0 ? Number(b.sort_order) : b.id * 10;
      if (orderA !== orderB) return orderA - orderB;
      return a.id - b.id;
    });
  }, [products]);

  const orderedNewCategoryProducts = useMemo(
    () => sortedProducts.filter((p) => String(p.category || '').toLowerCase() === String(newCategory).toLowerCase()),
    [sortedProducts, newCategory]
  );

  const orderedEditCategoryProducts = useMemo(
    () =>
      sortedProducts.filter(
        (p) =>
          String(p.category || '').toLowerCase() === String(editCategory).toLowerCase() &&
          p.id !== editingProduct?.id
      ),
    [sortedProducts, editCategory, editingProduct?.id]
  );

  const filteredCatalogProducts = useMemo(() => {
    const q = catalogSearch.trim().toLowerCase();
    return sortedProducts.filter((p) => {
      if (catalogCatFilter !== 'all' && String(p.category || '').toLowerCase() !== catalogCatFilter.toLowerCase()) {
        return false;
      }
      if (!q) return true;
      return (
        p.name_en.toLowerCase().includes(q) ||
        p.name_ar.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q)
      );
    });
  }, [sortedProducts, catalogCatFilter, catalogSearch]);

  const categoryLabelMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of CATEGORIES) {
      map.set(c.id, c.labelAr);
    }
    for (const dc of dynamicCats) {
      map.set(dc.slug, dc.name_ar);
    }
    map.set('uncategorized', 'بدون تصنيف');
    return map;
  }, [dynamicCats]);

  useEffect(() => {
    if (categoryOptions.length > 0 && !categoryOptions.some((c) => c.id === newCategory)) {
      setNewCategory(categoryOptions[0].id as ProductCategory);
    }
  }, [categoryOptions, newCategory]);

  useEffect(() => {
    setNewAfterProductId(orderedNewCategoryProducts[0] ? String(orderedNewCategoryProducts[0].id) : '');
  }, [newCategory, orderedNewCategoryProducts]);

  const sidebarItems = useMemo(
    () => [
      { id: 'overview' as AdminSectionKey, label: 'نظرة عامة', icon: LayoutDashboard, visible: true },
      { id: 'store' as AdminSectionKey, label: 'المتجر والمخزون', icon: Boxes, visible: canProducts },
      { id: 'products' as AdminSectionKey, label: 'المنتجات والأسعار', icon: Package, visible: canProducts },
      {
        id: 'categories' as AdminSectionKey,
        label: 'التصنيفات (/category)',
        icon: FolderTree,
        visible: canProducts || canSettings,
      },
      {
        id: 'brands' as AdminSectionKey,
        label: 'العلامات التجارية (/mark)',
        icon: Tag,
        visible: canProducts || canSettings,
      },
      { id: 'orders' as AdminSectionKey, label: 'تتبع الطلبات والشحن', icon: Truck, visible: canOrders },
      { id: 'customers' as AdminSectionKey, label: 'العملاء (CRM)', icon: Users, visible: canCustomers },
      { id: 'staff' as AdminSectionKey, label: 'الموظفون والصلاحيات', icon: UserCog, visible: canStaff },
      {
        id: 'payments' as AdminSectionKey,
        label: 'إدارة الدفع والمدفوعات',
        icon: CreditCard,
        visible: canPayments,
      },
      {
        id: 'messages' as AdminSectionKey,
        label: 'الرسائل والمحادثات',
        icon: MessageSquare,
        visible: canChat,
      },
      { id: 'pages' as AdminSectionKey, label: 'الصفحات والمحرر المرئي', icon: FileText, visible: canSettings },
      { id: 'navigation' as AdminSectionKey, label: 'القوائم وأقسام الرئيسية', icon: LayoutList, visible: canSettings },
      { id: 'site_settings' as AdminSectionKey, label: 'إعدادات الموقع والهوية', icon: Palette, visible: canSettings },
    ],
    [canProducts, canOrders, canCustomers, canStaff, canPayments, canChat, canSettings]
  );

  const visibleSidebarItems = useMemo(
    () => sidebarItems.filter((item) => item.visible),
    [sidebarItems]
  );

  // Ensure active tab is always permitted
  useEffect(() => {
    if (!isStaffOrAdmin) return;
    if (!visibleSidebarItems.some((i) => i.id === tab)) {
      selectTab('overview');
    }
  }, [isStaffOrAdmin, tab, visibleSidebarItems, selectTab]);

  const newAutoBenchmark = useMemo(
    () =>
      estimateHardwareBenchmark({
        category: newCategory,
        cpu: newCpu,
        gpu: newGpu,
        ram_gb: newRamGb ? Number(newRamGb) : undefined,
        storage_gb: newStorageGb ? Number(newStorageGb) : undefined,
        refresh_hz: newRefreshHz ? Number(newRefreshHz) : undefined,
        name_en: newNameEn,
        specs_en: newSpecsEn || newNameEn,
      }),
    [newCategory, newCpu, newGpu, newRamGb, newStorageGb, newRefreshHz, newNameEn, newSpecsEn]
  );

  const editAutoBenchmark = useMemo(
    () =>
      estimateHardwareBenchmark({
        category: editCategory,
        cpu: editCpu,
        gpu: editGpu,
        ram_gb: editRamGb ? Number(editRamGb) : undefined,
        storage_gb: editStorageGb ? Number(editStorageGb) : undefined,
        refresh_hz: editRefreshHz ? Number(editRefreshHz) : undefined,
        name_en: editNameEn,
        specs_en: editSpecsEn || editNameEn,
      }),
    [editCategory, editCpu, editGpu, editRamGb, editStorageGb, editRefreshHz, editNameEn, editSpecsEn]
  );

  const handleApiAuthOrError = useCallback(
    async (err: any, fallbackMessage: string) => {
      if (err?.status === 401) {
        setAuthToken(null);
        setAuthError('انتهت صلاحية الجلسة. يرجى تسجيل الدخول مرة أخرى.');
        await onLogout?.();
        return;
      }
      setErrorMessage(err?.message || fallbackMessage);
    },
    [onLogout]
  );

  useEffect(() => {
    apiFetch<{ needsSetup: boolean }>('/api/admin/status')
      .then((res) => setNeedsSetup(res.needsSetup))
      .catch(() => setNeedsSetup(false));
  }, []);

  const loadOverview = useCallback(async () => {
    if (!isStaffOrAdmin) return;
    setOverviewLoading(true);
    try {
      const res = await apiFetch<{ summary: AdminOverviewSummary; alerts: AdminAlertItem[] }>(
        '/api/admin/overview'
      );
      if (res.summary) setOverviewSummary(res.summary);
      setAlerts(res.alerts || []);
    } catch (err: any) {
      if (err?.status === 401) await handleApiAuthOrError(err, 'Session expired');
    } finally {
      setOverviewLoading(false);
    }
  }, [isStaffOrAdmin, handleApiAuthOrError]);

  const loadOrders = useCallback(async () => {
    if (!isStaffOrAdmin || !canOrders) return;
    setOrdersLoading(true);
    try {
      const res = await apiFetch<{ orders: OrderRecord[] }>('/api/admin/orders');
      setOrders(res.orders || []);
    } catch (err: any) {
      await handleApiAuthOrError(err, 'تعذر تحميل الطلبات.');
    } finally {
      setOrdersLoading(false);
    }
  }, [isStaffOrAdmin, canOrders, handleApiAuthOrError]);

  const loadCustomers = useCallback(async () => {
    if (!isStaffOrAdmin || !canCustomers) return;
    setCustomersLoading(true);
    try {
      const res = await apiFetch<{ customers: CrmCustomerRecord[] }>('/api/admin/customers');
      setCustomers(res.customers || []);
    } catch (err: any) {
      await handleApiAuthOrError(err, 'تعذر تحميل بيانات العملاء.');
    } finally {
      setCustomersLoading(false);
    }
  }, [isStaffOrAdmin, canCustomers, handleApiAuthOrError]);

  const loadStaffMembers = useCallback(async () => {
    if (!isStaffOrAdmin || !canStaff) return;
    setStaffLoading(true);
    try {
      const res = await apiFetch<{ staff: StaffMember[] }>('/api/admin/staff');
      const list = res.staff || [];
      setStaffList(list);
      const drafts: Record<number, StaffPermissions> = {};
      for (const m of list) {
        drafts[m.id] = normalizePermissions(m.permissions, 'staff');
      }
      setStaffPermDrafts(drafts);
    } catch (err: any) {
      await handleApiAuthOrError(err, 'تعذر تحميل حسابات الموظفين.');
    } finally {
      setStaffLoading(false);
    }
  }, [isStaffOrAdmin, canStaff, handleApiAuthOrError]);

  useEffect(() => {
    if (!isStaffOrAdmin) return;
    loadOverview();
    loadAdminCategories();
  }, [isStaffOrAdmin, loadOverview, loadAdminCategories]);

  useEffect(() => {
    setStatusMessage('');
    setErrorMessage('');
    setAuthPassword('');
    setResetPasswordId(null);
    setResetPasswordValue('');
    if (!canStaff) setStaffList([]);
  }, [user?.id, canStaff]);

  useEffect(() => {
    if (!isStaffOrAdmin) return;
    setErrorMessage('');
    if (tab === 'overview') loadOverview();
    if (tab === 'orders' && canOrders) loadOrders();
    if (tab === 'customers' && canCustomers) loadCustomers();
    if (tab === 'staff' && canStaff) loadStaffMembers();
    if (tab === 'products' || tab === 'store') loadAdminCategories();
  }, [
    isStaffOrAdmin,
    tab,
    canOrders,
    canCustomers,
    canStaff,
    loadOverview,
    loadOrders,
    loadCustomers,
    loadStaffMembers,
    loadAdminCategories,
  ]);

  // Poll overview notifications every 20s
  useEffect(() => {
    if (!isStaffOrAdmin) return;
    const timer = window.setInterval(() => {
      loadOverview();
    }, 20000);
    return () => window.clearInterval(timer);
  }, [isStaffOrAdmin, loadOverview]);

  const handleAdminAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthLoading(true);
    try {
      const endpoint = needsSetup ? '/api/admin/setup' : '/api/auth/login';
      const body = needsSetup
        ? { name: authName, email: authEmail, password: authPassword }
        : { email: authEmail, password: authPassword };

      const res = await apiFetch<{ token: string; user: ApiUser }>(endpoint, {
        method: 'POST',
        body: JSON.stringify(body),
      });

      if (res.user.role !== 'admin' && res.user.role !== 'staff') {
        setAuthError('هذا الحساب ليس لديه صلاحيات الإدارة أو الموظفين.');
        return;
      }

      setAuthToken(res.token);
      onAuthSuccess(res.user, res.token);
      setNeedsSetup(false);
    } catch (err: any) {
      setAuthError(err.message || 'فشل تسجيل الدخول');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleUploadFile = async (e: React.ChangeEvent<HTMLInputElement>, isEdit = false) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    try {
      for (let i = 0; i < files.length; i++) {
        const formData = new FormData();
        formData.append('image', files[i]);
        const res = await apiFetch<{ imageUrl: string }>('/api/admin/upload-image', {
          method: 'POST',
          body: formData,
        });
        if (res?.imageUrl) {
          if (isEdit) {
            setEditImages((prev) => [...prev, res.imageUrl]);
          } else {
            setNewImages((prev) => [...prev, res.imageUrl]);
          }
        }
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'فشل رفع الصورة');
    } finally {
      e.target.value = '';
    }
  };

  const handleAddUrl = (isEdit = false) => {
    const url = isEdit ? editImageUrlInput.trim() : imageUrlInput.trim();
    if (!url) return;
    if (isEdit) {
      setEditImages((prev) => [...prev, url]);
      setEditImageUrlInput('');
    } else {
      setNewImages((prev) => [...prev, url]);
      setImageUrlInput('');
    }
  };

  const handleRemoveImage = (idx: number, isEdit = false) => {
    if (isEdit) {
      setEditImages((prev) => prev.filter((_, i) => i !== idx));
    } else {
      setNewImages((prev) => prev.filter((_, i) => i !== idx));
    }
  };

  const handleAddProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    setStatusMessage('');
    setAddingProduct(true);
    try {
      const cpuProfile = newCategory === 'cpus' ? extractCpuSpecProfile(newSpecRows) : null;
      const derivedCpuText =
        newCpu.trim() ||
        (cpuProfile?.processor_number
          ? `${newBrand} ${cpuProfile.processor_number}`.trim()
          : newAutoBenchmark.cpu);

      const finalBench =
        manualBenchOverride && newBenchScore ? Number(newBenchScore) : newAutoBenchmark.benchmark_score;
      const finalGaming =
        manualBenchOverride && newGamingScore ? Number(newGamingScore) : newAutoBenchmark.gaming_score;
      const finalProd =
        manualBenchOverride && newProdScore ? Number(newProdScore) : newAutoBenchmark.productivity_score;

      const finalImageUrl = newImages.map((u) => u.trim()).filter(Boolean).join(',');

      await apiFetch('/api/admin/products', {
        method: 'POST',
        body: JSON.stringify({
          name_en: newNameEn,
          name_ar: newNameAr || newNameEn,
          specs_en: newSpecsEn || newNameEn,
          specs_ar: newSpecsAr || newSpecsEn || newNameAr || newNameEn,
          spec_rows: sanitizeSpecRows(newSpecRows),
          category: newCategory,
          brand: newBrand,
          condition: newCondition,
          model_tag: newModelTag || cpuProfile?.processor_number || '',
          price_egp: Number(newPriceEgp),
          image_url: finalImageUrl,
          customizable: newCustomizable,
          in_stock: newInStock,
          placement: newPlacement,
          afterProductId:
            newPlacement === 'after' && newAfterProductId ? Number(newAfterProductId) : undefined,
          cpu: derivedCpuText,
          gpu: newGpu || newAutoBenchmark.gpu,
          ram_gb: newRamGb ? Number(newRamGb) : newAutoBenchmark.ram_gb,
          storage_gb: newStorageGb ? Number(newStorageGb) : newAutoBenchmark.storage_gb,
          refresh_hz: newRefreshHz ? Number(newRefreshHz) : newAutoBenchmark.refresh_hz,
          benchmark_score: finalBench,
          gaming_score: finalGaming,
          productivity_score: finalProd,
          performance_tier: getTierFromScore(finalBench),
        }),
      });
      setNewNameEn('');
      setNewNameAr('');
      setNewSpecsEn('');
      setNewSpecsAr('');
      setNewSpecRows([]);
      setNewModelTag('');
      setNewPriceEgp('');
      setNewImages([IMAGE_PRESETS[0].url]);
      setNewPlacement('end');
      setNewAfterProductId('');
      setNewCpu('');
      setNewGpu('');
      setNewRamGb('');
      setNewStorageGb('');
      setNewRefreshHz('');
      setManualBenchOverride(false);
      setNewBenchScore('');
      setNewGamingScore('');
      setNewProdScore('');
      setStatusMessage('تمت إضافة المنتج وتحديد موضعه بنجاح.');
      await onRefreshProducts();
      await loadOverview();
    } catch (err: any) {
      await handleApiAuthOrError(err, 'تعذر إضافة المنتج');
    } finally {
      setAddingProduct(false);
    }
  };

  const openEditModal = (p: Product) => {
    setEditingProduct(p);
    setEditNameEn(p.name_en);
    setEditNameAr(p.name_ar);
    setEditSpecsEn(p.specs_en);
    setEditSpecsAr(p.specs_ar);
    setEditSpecRows(sanitizeSpecRows(p.spec_rows));
    setEditCategory(p.category);
    setEditBrand(p.brand);
    setEditCondition(p.condition);
    setEditModelTag(p.model_tag);
    setEditPriceEgp(String(p.price_egp));
    setEditImages(getProductImages(p.image_url));
    setEditInStock(p.in_stock);
    setEditCustomizable(p.customizable);
    setEditPlacement('keep');
    setEditAfterProductId('');
    setEditCpu(p.cpu || '');
    setEditGpu(p.gpu || '');
    setEditRamGb(p.ram_gb ? String(p.ram_gb) : '');
    setEditStorageGb(p.storage_gb ? String(p.storage_gb) : '');
    setEditRefreshHz(p.refresh_hz ? String(p.refresh_hz) : '');
    setEditManualBench(false);
    setEditBenchScore(p.benchmark_score ? String(p.benchmark_score) : '');
    setEditGamingScore(p.gaming_score ? String(p.gaming_score) : '');
    setEditProdScore(p.productivity_score ? String(p.productivity_score) : '');
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct) return;
    setSavingEdit(true);
    setErrorMessage('');
    setStatusMessage('');
    try {
      const cpuProfile = editCategory === 'cpus' ? extractCpuSpecProfile(editSpecRows) : null;
      const derivedCpuText =
        editCpu.trim() ||
        (cpuProfile?.processor_number ? `${editBrand} ${cpuProfile.processor_number}`.trim() : '');

      const finalBench =
        editManualBench && editBenchScore ? Number(editBenchScore) : editAutoBenchmark.benchmark_score;
      const finalGaming =
        editManualBench && editGamingScore ? Number(editGamingScore) : editAutoBenchmark.gaming_score;
      const finalProd =
        editManualBench && editProdScore ? Number(editProdScore) : editAutoBenchmark.productivity_score;

      const finalImageUrl = editImages.map((u) => u.trim()).filter(Boolean).join(',');

      await apiFetch(`/api/admin/products/${editingProduct.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          name_en: editNameEn,
          name_ar: editNameAr || editNameEn,
          specs_en: editSpecsEn || editNameEn,
          specs_ar: editSpecsAr || editSpecsEn || editNameAr,
          spec_rows: sanitizeSpecRows(editSpecRows),
          category: editCategory,
          brand: editBrand,
          condition: editCondition,
          model_tag: editModelTag,
          price_egp: Number(editPriceEgp),
          image_url: finalImageUrl,
          in_stock: editInStock,
          customizable: editCustomizable,
          placement: editPlacement,
          afterProductId:
            editPlacement === 'after' && editAfterProductId ? Number(editAfterProductId) : undefined,
          cpu: derivedCpuText,
          gpu: editGpu,
          ram_gb: editRamGb ? Number(editRamGb) : 0,
          storage_gb: editStorageGb ? Number(editStorageGb) : 0,
          refresh_hz: editRefreshHz ? Number(editRefreshHz) : 0,
          benchmark_score: finalBench,
          gaming_score: finalGaming,
          productivity_score: finalProd,
          performance_tier: getTierFromScore(finalBench),
        }),
      });
      setEditingProduct(null);
      setStatusMessage('تم تحديث بيانات المنتج والمؤشرات بنجاح.');
      await onRefreshProducts();
      await loadOverview();
    } catch (err: any) {
      await handleApiAuthOrError(err, 'فشل تحديث المنتج');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleReorderProduct = async (productId: number, direction: 'up' | 'down') => {
    setErrorMessage('');
    setReorderingId(productId);
    try {
      await apiFetch('/api/admin/products/reorder', {
        method: 'POST',
        body: JSON.stringify({
          productId,
          direction,
          category: catalogCatFilter,
        }),
      });
      await onRefreshProducts();
      setStatusMessage('تم تحديث ترتيب عرض المنتجات بنجاح.');
    } catch (err: any) {
      await handleApiAuthOrError(err, 'تعذر تغيير ترتيب المنتج');
    } finally {
      setReorderingId(null);
    }
  };

  const handleToggleStock = async (product: Product) => {
    setErrorMessage('');
    try {
      await apiFetch(`/api/admin/products/${product.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ in_stock: !product.in_stock }),
      });
      await onRefreshProducts();
      await loadOverview();
    } catch (err: any) {
      await handleApiAuthOrError(err, 'فشل تحديث حالة التوفر');
    }
  };

  const handleDeleteProduct = async (id: number) => {
    setErrorMessage('');
    try {
      await apiFetch(`/api/admin/products/${id}`, { method: 'DELETE' });
      setConfirmDeleteId(null);
      setStatusMessage('تم حذف المنتج من قاعدة البيانات.');
      await onRefreshProducts();
      await loadOverview();
    } catch (err: any) {
      await handleApiAuthOrError(err, 'فشل حذف المنتج');
    }
  };

  const handleUpdateOrderStatus = async (orderId: number, status: string) => {
    setErrorMessage('');
    try {
      await apiFetch(`/api/admin/orders/${orderId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      setStatusMessage('تم تحديث حالة الطلب والشحن بنجاح.');
      await loadOrders();
      await loadOverview();
    } catch (err: any) {
      await handleApiAuthOrError(err, 'فشل تحديث حالة الطلب');
    }
  };

  const handleAddStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    setStatusMessage('');
    setAddingStaff(true);
    try {
      await apiFetch('/api/admin/staff', {
        method: 'POST',
        body: JSON.stringify({
          name: staffName,
          email: staffEmail,
          phone: staffPhone,
          password: staffPassword,
          permissions: newStaffPerms,
        }),
      });
      setStaffName('');
      setStaffEmail('');
      setStaffPhone('');
      setStaffPassword('');
      setNewStaffPerms({ ...DEFAULT_STAFF_PERMISSIONS });
      setStatusMessage('تمت إضافة حساب الموظف وتحديد صلاحياته بنجاح.');
      await loadStaffMembers();
    } catch (err: any) {
      await handleApiAuthOrError(err, 'تعذر إنشاء حساب الموظف');
    } finally {
      setAddingStaff(false);
    }
  };

  const handleSaveStaffPermissions = async (member: StaffMember) => {
    const draft = staffPermDrafts[member.id];
    if (!draft) return;
    setErrorMessage('');
    setStatusMessage('');
    setUpdatingStaffId(member.id);
    try {
      await apiFetch(`/api/admin/staff/${member.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ permissions: draft }),
      });
      setStatusMessage(`تم تحديث صلاحيات ${member.name} بنجاح.`);
      await loadStaffMembers();
    } catch (err: any) {
      await handleApiAuthOrError(err, 'فشل تحديث صلاحيات الموظف');
    } finally {
      setUpdatingStaffId(null);
    }
  };

  const handleToggleStaffActive = async (member: StaffMember) => {
    setErrorMessage('');
    setStatusMessage('');
    setUpdatingStaffId(member.id);
    try {
      const nextActive = !member.is_active;
      await apiFetch(`/api/admin/staff/${member.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ is_active: nextActive }),
      });
      setStatusMessage(nextActive ? `تم تفعيل حساب ${member.name}.` : `تم إيقاف حساب ${member.name}.`);
      await loadStaffMembers();
    } catch (err: any) {
      await handleApiAuthOrError(err, 'فشل تحديث حالة الموظف');
    } finally {
      setUpdatingStaffId(null);
    }
  };

  const handleResetStaffPassword = async (e: React.FormEvent, member: StaffMember) => {
    e.preventDefault();
    if (resetPasswordValue.length < 6) {
      setErrorMessage('كلمة المرور الجديدة يجب أن تكون 6 أحرف على الأقل.');
      return;
    }
    setErrorMessage('');
    setStatusMessage('');
    setUpdatingStaffId(member.id);
    try {
      await apiFetch(`/api/admin/staff/${member.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ password: resetPasswordValue }),
      });
      setResetPasswordId(null);
      setResetPasswordValue('');
      setStatusMessage(`تم تحديث كلمة مرور ${member.name} بنجاح.`);
    } catch (err: any) {
      await handleApiAuthOrError(err, 'فشل تحديث كلمة المرور');
    } finally {
      setUpdatingStaffId(null);
    }
  };

  const handleDeleteStaff = async (id: number) => {
    setErrorMessage('');
    setStatusMessage('');
    try {
      await apiFetch(`/api/admin/staff/${id}`, { method: 'DELETE' });
      setStatusMessage('تم حذف حساب الموظف.');
      await loadStaffMembers();
    } catch (err: any) {
      await handleApiAuthOrError(err, 'فشل حذف حساب الموظف');
    }
  };

  const navigateFromAlert = (target: AdminAlertItem['targetTab']) => {
    setNotificationsOpen(false);
    if (target === 'chat' || target === 'messages') {
      selectTab('messages');
      return;
    }
    if (target === 'payments') {
      selectTab('payments');
      return;
    }
    selectTab(target as AdminSectionKey);
  };

  const filteredStoreProducts = useMemo(() => {
    const q = storeSearch.trim().toLowerCase();
    return products.filter((p) => {
      if (storeCatFilter !== 'all' && p.category !== storeCatFilter) return false;
      if (storeStockFilter === 'in_stock' && !p.in_stock) return false;
      if (storeStockFilter === 'out_of_stock' && p.in_stock) return false;
      if (!q) return true;
      return (
        p.name_en.toLowerCase().includes(q) ||
        p.name_ar.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q)
      );
    });
  }, [products, storeSearch, storeCatFilter, storeStockFilter]);

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return orders.filter((o) => {
      if (orderStatusFilter !== 'all' && String(o.status).toLowerCase() !== orderStatusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        o.order_code.toLowerCase().includes(q) ||
        o.customer_name.toLowerCase().includes(q) ||
        o.customer_phone.toLowerCase().includes(q) ||
        (o.customer_email || '').toLowerCase().includes(q)
      );
    });
  }, [orders, orderStatusFilter, orderSearch]);

  const filteredCustomers = useMemo(() => {
    const q = customerSearch.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        (c.email || '').toLowerCase().includes(q)
    );
  }, [customers, customerSearch]);

  // Standalone Login Gate when not authenticated as Admin/Staff
  if (!isStaffOrAdmin) {
    return (
      <div
        dir="rtl"
        className="min-h-screen bg-[#F4F7FA] dark:bg-[#09111e] flex items-center justify-center px-4 py-10"
      >
        <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-lg p-6 sm:p-8 space-y-5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="w-10 h-10 rounded-xl bg-[#162A45] text-white flex items-center justify-center shrink-0">
                <ShieldCheck className="w-5 h-5 text-[#1CA3EC]" />
              </span>
              <div>
                <h1 className="text-lg font-extrabold text-slate-900 dark:text-white">
                  {needsSetup ? 'تأسيس حساب المدير' : 'بوابة إدارة PC Zone Store'}
                </h1>
                <p className="text-[11px] text-slate-500">
                  {needsSetup ? 'إعداد أول مدير للنظام' : 'دخول الإدارة والموظفين فقط'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onBackToStore}
              className="inline-flex items-center gap-1 text-xs font-bold text-[#0099E5] hover:underline cursor-pointer shrink-0"
            >
              <span>المتجر</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            {needsSetup
              ? 'أنشئ حساب مدير المتجر الأول لإدارة المنتجات والمخزون والطلبات والعملاء والموظفين وطرق الدفع.'
              : 'هذه اللوحة معزولة عن واجهة المتجر ومخصصة للمدير وفريق العمل المصرّح له فقط.'}
          </p>

          {authError && (
            <div
              role="alert"
              className="rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 px-3.5 py-2.5 text-xs font-semibold text-rose-700 dark:text-rose-300"
            >
              {authError}
            </div>
          )}

          <form onSubmit={handleAdminAuth} className="space-y-3.5">
            {needsSetup && (
              <div>
                <label className="block text-xs font-bold mb-1">اسم المدير</label>
                <input
                  type="text"
                  required
                  value={authName}
                  onChange={(e) => setAuthName(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm"
                />
              </div>
            )}
            <div>
              <label className="block text-xs font-bold mb-1">البريد الإلكتروني</label>
              <input
                type="email"
                required
                dir="ltr"
                placeholder="admin@pczonestore.com"
                value={authEmail}
                onChange={(e) => setAuthEmail(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm text-start"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">كلمة المرور</label>
              <input
                type="password"
                required
                minLength={6}
                dir="ltr"
                value={authPassword}
                onChange={(e) => setAuthPassword(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm text-start"
              />
            </div>
            <button
              type="submit"
              disabled={authLoading}
              className="w-full py-3 rounded-xl bg-[#162A45] hover:bg-[#0099E5] text-white font-bold text-sm transition-colors cursor-pointer disabled:opacity-60"
            >
              {authLoading
                ? 'جاري التحقق...'
                : needsSetup
                  ? 'إنشاء حساب الإدارة وفتح اللوحة'
                  : 'تسجيل الدخول للوحة الإدارة'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  const activeSectionMeta = visibleSidebarItems.find((i) => i.id === tab) || visibleSidebarItems[0];

  const renderSidebarNav = () => (
    <div className="flex flex-col h-full bg-[#162A45] text-white">
      <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-9 h-9 rounded-xl bg-[#0099E5] text-white flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </span>
          <div className="min-w-0">
            <div className="text-sm font-extrabold tracking-tight truncate">PC Zone Store</div>
            <div className="text-[11px] text-sky-200/80 font-semibold truncate">لوحة الإدارة</div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileSidebarOpen(false)}
          aria-label="إغلاق القائمة"
          className="lg:hidden p-1.5 rounded-lg text-white/80 hover:bg-white/10 cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav aria-label="أقسام لوحة الإدارة" className="flex-1 overflow-y-auto p-3 space-y-1">
        {visibleSidebarItems.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                selectTab(item.id);
                setMobileSidebarOpen(false);
              }}
              className={`w-full flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
                active
                  ? 'bg-[#0099E5] text-white'
                  : 'text-slate-200 hover:bg-white/10 hover:text-white'
              }`}
            >
              <span className="flex items-center gap-2.5 truncate">
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </span>
              {item.id === 'orders' && overviewSummary.pendingOrdersCount > 0 && (
                <span className="font-mono-num text-[11px] opacity-90">
                  {overviewSummary.pendingOrdersCount}
                </span>
              )}
              {item.id === 'payments' && (overviewSummary.pendingPaymentsCount || 0) > 0 && (
                <span className="font-mono-num text-[11px] opacity-90">
                  {overviewSummary.pendingPaymentsCount}
                </span>
              )}
              {item.id === 'messages' && canChat && overviewSummary.openChatsCount > 0 && (
                <span className="font-mono-num text-[11px] opacity-90">
                  {overviewSummary.openChatsCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="p-3 border-t border-white/10 space-y-2">
        <div className="px-2 py-1 text-[10px] text-sky-200/70 font-mono text-center">
          PC Zone Store v2.5.0 (cPanel Prod)
        </div>
        <button
          type="button"
          onClick={onBackToStore}
          className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold text-white transition-colors cursor-pointer"
        >
          <ArrowRight className="w-4 h-4" />
          <span>العودة لواجهة المتجر</span>
        </button>
      </div>
    </div>
  );

  return (
    <div dir="rtl" className="min-h-screen bg-[#F4F7FA] dark:bg-[#09111e] text-slate-900 dark:text-slate-100">
      {/* Desktop Fixed Right Sidebar (RTL) */}
      <aside className="hidden lg:flex lg:flex-col lg:fixed lg:inset-y-0 lg:start-0 lg:w-72 border-e border-slate-200 dark:border-slate-800 z-30">
        {renderSidebarNav()}
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileSidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/60"
            onClick={() => setMobileSidebarOpen(false)}
          />
          <aside className="relative z-10 w-72 max-w-[85vw] h-full shadow-2xl">
            {renderSidebarNav()}
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="lg:ps-72 min-w-0 flex flex-col min-h-screen">
        {/* Topbar */}
        <header className="sticky top-0 z-20 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileSidebarOpen(true)}
              aria-label="فتح القائمة الجانبية"
              className="lg:hidden p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white truncate">
                {activeSectionMeta?.label || 'نظرة عامة'}
              </h1>
              <p className="text-[11px] text-slate-500 hidden sm:block">
                لوحة التحكم الإدارية — PC Zone Store
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {/* Web Push Activation */}
            <button
              type="button"
              onClick={() => {
                void adminPush.subscribePush();
              }}
              disabled={adminPush.subscribing}
              className={`hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-bold cursor-pointer ${
                adminPush.permission === 'granted'
                  ? 'border-emerald-200 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300'
                  : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:border-[#0099E5]'
              }`}
            >
              <BellRing className="w-3.5 h-3.5 text-[#0099E5]" />
              <span>
                {adminPush.permission === 'granted' ? 'إشعارات الويب مفعلة' : 'تفعيل إشعارات الويب'}
              </span>
            </button>

            {/* Notifications Bell */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  const next = !notificationsOpen;
                  setNotificationsOpen(next);
                  if (next && adminPush.unreadCount > 0) {
                    void adminPush.markAllRead();
                  }
                }}
                aria-label={`التنبيهات (${alerts.length + adminPush.unreadCount})`}
                aria-expanded={notificationsOpen}
                className="relative w-10 h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:border-[#0099E5] flex items-center justify-center cursor-pointer"
              >
                <Bell className="w-4 h-4 text-slate-700 dark:text-slate-200" />
                {(alerts.length + adminPush.unreadCount) > 0 && (
                  <span className="absolute -top-1.5 -start-1.5 min-w-[19px] h-[19px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-extrabold flex items-center justify-center font-mono-num">
                    {alerts.length + adminPush.unreadCount}
                  </span>
                )}
              </button>

              {notificationsOpen && (
                <div className="absolute end-0 top-full mt-2 w-80 max-w-[90vw] rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl z-40 overflow-hidden">
                  <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                    <span className="text-xs font-extrabold text-slate-900 dark:text-white">
                      التنبيهات والإشعارات ({alerts.length + adminPush.notifications.length})
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        void loadOverview();
                        void adminPush.pollNow();
                      }}
                      className="text-[11px] font-bold text-[#0099E5] hover:underline cursor-pointer"
                    >
                      تحديث
                    </button>
                  </div>
                  <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                    {adminPush.notifications.slice(0, 5).map((notif) => (
                      <div
                        key={`push-${notif.id}`}
                        className="px-4 py-2.5 bg-sky-50/40 dark:bg-sky-950/20 text-start"
                      >
                        <div className="text-xs font-extrabold text-[#0099E5]">{notif.title_ar}</div>
                        <div className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5 truncate">
                          {notif.body_ar}
                        </div>
                      </div>
                    ))}
                    {alerts.length === 0 && adminPush.notifications.length === 0 ? (
                      <div className="p-6 text-center text-xs text-slate-500">
                        لا توجد تنبيهات نشطة حالياً.
                      </div>
                    ) : (
                      alerts.map((alert) => (
                        <button
                          key={alert.id}
                          type="button"
                          onClick={() => navigateFromAlert(alert.targetTab)}
                          className="w-full text-start px-4 py-3 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors cursor-pointer block"
                        >
                          <div className="text-xs font-extrabold text-slate-900 dark:text-white">
                            {alert.titleAr}
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5 truncate">
                            {alert.subtitleAr}
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Active Admin/Staff Info */}
            <div className="hidden md:flex flex-col items-end leading-tight px-2">
              <span className="text-xs font-extrabold text-slate-900 dark:text-white">
                {user.name}
              </span>
              <span className="text-[11px] font-bold text-[#0099E5]">
                {user.role === 'admin' ? 'مدير النظام' : 'موظف'}
              </span>
            </div>

            {onLogout && (
              <button
                type="button"
                onClick={() => onLogout()}
                aria-label="تسجيل الخروج"
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:border-rose-400 hover:text-rose-600 cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span className="hidden sm:inline">تسجيل الخروج</span>
              </button>
            )}
          </div>
        </header>

        {/* Main Workspace Body */}
        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto space-y-5">
          {statusMessage && (
            <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 px-4 py-3 text-xs sm:text-sm font-semibold text-emerald-700 dark:text-emerald-300 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{statusMessage}</span>
              </div>
              <button
                type="button"
                onClick={() => setStatusMessage('')}
                className="p-1 opacity-70 hover:opacity-100 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {errorMessage && (
            <div
              role="alert"
              className="rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 px-4 py-3 text-xs sm:text-sm font-semibold text-rose-700 dark:text-rose-300 flex items-center justify-between gap-2"
            >
              <span>{errorMessage}</span>
              <button
                type="button"
                onClick={() => setErrorMessage('')}
                className="p-1 opacity-70 hover:opacity-100 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* SECTION 1: OVERVIEW */}
          <ErrorBoundary
            key={tab}
            lang={lang}
            titleAr="تعذر عرض هذا القسم في لوحة الإدارة"
            titleEn="Unable to render this admin section"
            onReset={() => selectTab('overview')}
          >
          {tab === 'overview' && (
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
                  ملخص تشغيلي مباشر لحالة المتجر والطلبات والعملاء والمحادثات.
                </p>
                <button
                  type="button"
                  onClick={loadOverview}
                  disabled={overviewLoading}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${overviewLoading ? 'animate-spin' : ''}`} />
                  <span>تحديث</span>
                </button>
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                {canProducts && (
                  <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-1">
                    <div className="text-xs font-bold text-slate-500">إجمالي المنتجات</div>
                    <div className="text-2xl font-extrabold font-mono-num text-slate-900 dark:text-white">
                      {overviewSummary.totalProducts || products.length}
                    </div>
                    <div className="text-[11px] font-semibold text-rose-600 dark:text-rose-400 font-mono-num">
                      {overviewSummary.outOfStockCount} غير متوفر
                    </div>
                  </div>
                )}

                {canOrders && (
                  <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-1">
                    <div className="text-xs font-bold text-slate-500">طلبات جديدة</div>
                    <div className="text-2xl font-extrabold font-mono-num text-amber-600 dark:text-amber-400">
                      {overviewSummary.pendingOrdersCount}
                    </div>
                    <div className="text-[11px] font-semibold text-[#0099E5] font-mono-num">
                      {overviewSummary.shippingOrdersCount} قيد التجهيز والشحن
                    </div>
                  </div>
                )}

                {canCustomers && (
                  <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-1">
                    <div className="text-xs font-bold text-slate-500">العملاء المسجلون</div>
                    <div className="text-2xl font-extrabold font-mono-num text-slate-900 dark:text-white">
                      {overviewSummary.registeredCustomersCount}
                    </div>
                    <div className="text-[11px] font-semibold text-slate-500">
                      حسابات العملاء
                    </div>
                  </div>
                )}

                {canChat && (
                  <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-1">
                    <div className="text-xs font-bold text-slate-500">محادثات مفتوحة</div>
                    <div className="text-2xl font-extrabold font-mono-num text-emerald-700 dark:text-emerald-400">
                      {overviewSummary.openChatsCount}
                    </div>
                    <div className="text-[11px] font-semibold text-slate-500">
                      بانتظار المتابعة
                    </div>
                  </div>
                )}

                {canPayments && (
                  <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-1">
                    <div className="text-xs font-bold text-slate-500">مدفوعات بانتظار المراجعة</div>
                    <div className="text-2xl font-extrabold font-mono-num text-[#0099E5]">
                      {overviewSummary.pendingPaymentsCount ?? 0}
                    </div>
                    <div className="text-[11px] font-semibold text-slate-500">
                      تحويلات إنستاباي وبطاقات
                    </div>
                  </div>
                )}

                {hasPermission(user, 'manage_settings') && (
                  <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-1">
                    <div className="text-xs font-bold text-slate-500">صلاحيات الإدارة والنظام</div>
                    <div className="text-sm font-extrabold text-[#162A45] dark:text-sky-300 pt-1">
                      وصول إداري كامل
                    </div>
                    <div className="text-[11px] font-semibold text-slate-500">
                      إدارة الموظفين، الدفع، والإعدادات مفعّلة
                    </div>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                <div className="lg:col-span-7 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                      أحدث التنبيهات التشغيلية ({alerts.length})
                    </h2>
                  </div>
                  {alerts.length === 0 ? (
                    <div className="text-xs text-slate-500 py-8 text-center">
                      لا توجد مهام معلقة أو تنبيهات حالياً.
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100 dark:divide-slate-800">
                      {alerts.map((a) => (
                        <button
                          key={a.id}
                          type="button"
                          onClick={() => navigateFromAlert(a.targetTab)}
                          className="w-full py-3 flex items-center justify-between gap-3 text-start hover:bg-slate-50 dark:hover:bg-slate-800/40 px-2 rounded-xl transition-colors cursor-pointer"
                        >
                          <div className="min-w-0">
                            <div className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">
                              {a.titleAr}
                            </div>
                            <div className="text-[11px] text-slate-500 truncate">{a.subtitleAr}</div>
                          </div>
                          <span className="text-xs font-bold text-[#0099E5] shrink-0">عرض</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="lg:col-span-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3">
                  <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                    الوصول السريع للأقسام المصرّح بها
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2">
                    {visibleSidebarItems
                      .filter((i) => i.id !== 'overview')
                      .map((item) => {
                        const Icon = item.icon;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => selectTab(item.id)}
                            className="flex items-center justify-between px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-[#0099E5] text-xs font-bold text-slate-800 dark:text-slate-200 transition-colors cursor-pointer"
                          >
                            <span className="flex items-center gap-2">
                              <Icon className="w-4 h-4 text-[#0099E5]" />
                              <span>{item.label}</span>
                            </span>
                            <span className="text-[11px] text-slate-400">فتح</span>
                          </button>
                        );
                      })}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* SECTION 2: STORE & INVENTORY */}
          {tab === 'store' && canProducts && (
            <div className="space-y-4">
              <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 flex flex-wrap items-center gap-3">
                <div className="relative flex-1 min-w-[200px]">
                  <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" />
                  <input
                    type="search"
                    value={storeSearch}
                    onChange={(e) => setStoreSearch(e.target.value)}
                    placeholder="ابحث بالاسم أو الماركة أو SKU..."
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 ps-9 pe-3 py-2 text-xs"
                  />
                </div>
                <select
                  value={storeCatFilter}
                  onChange={(e) => setStoreCatFilter(e.target.value)}
                  aria-label="تصفية حسب الفئة"
                  className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs font-bold"
                >
                  <option value="all">جميع التصنيفات</option>
                  {categoryOptions.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.labelAr}
                    </option>
                  ))}
                </select>
                <select
                  value={storeStockFilter}
                  onChange={(e) => setStoreStockFilter(e.target.value as any)}
                  aria-label="تصفية حسب التوفر"
                  className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs font-bold"
                >
                  <option value="all">كل الحالات</option>
                  <option value="in_stock">متوفر فقط</option>
                  <option value="out_of_stock">غير متوفر فقط</option>
                </select>
              </div>

              <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-xs sm:text-sm text-start border-collapse">
                    <thead className="bg-slate-50 dark:bg-slate-800/70 text-xs font-bold text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
                      <tr>
                        <th className="py-3 px-4 text-start">المنتج</th>
                        <th className="py-3 px-4 text-start">الفئة</th>
                        <th className="py-3 px-4 text-start">الأداء</th>
                        <th className="py-3 px-4 text-start">السعر</th>
                        <th className="py-3 px-4 text-start">المخزون</th>
                        <th className="py-3 px-4 text-start">تعديل سريع</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {filteredStoreProducts.map((p) => {
                        const est = estimateHardwareBenchmark(p);
                        const score = p.benchmark_score || est.benchmark_score;
                        const tier = (p.performance_tier || est.performance_tier) as PerformanceTier;
                        const primaryImg = getPrimaryProductImage(p.image_url);
                        return (
                          <tr key={p.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                            <td className="py-3 px-4">
                              <div className="flex items-center gap-3">
                                {primaryImg ? (
                                  <img
                                    src={primaryImg}
                                    alt={p.name_ar || p.name_en}
                                    referrerPolicy="no-referrer"
                                    className="w-11 h-10 object-contain bg-white rounded-lg border border-slate-100 shrink-0"
                                  />
                                ) : (
                                  <div className="w-11 h-10 flex items-center justify-center bg-slate-100 dark:bg-slate-800 rounded-lg shrink-0">
                                    <Monitor className="w-4 h-4 text-slate-400" />
                                  </div>
                                )}
                                <div className="min-w-0">
                                  <div className="font-bold text-slate-900 dark:text-white truncate max-w-[260px]">
                                    {p.name_ar || p.name_en}
                                  </div>
                                  <div className="text-[11px] text-slate-500 font-mono-num">
                                    {p.brand} · {p.sku}
                                  </div>
                                </div>
                              </div>
                            </td>
                            <td className="py-3 px-4 text-xs font-semibold">
                              {categoryLabelMap.get(p.category) || p.category}
                            </td>
                            <td className="py-3 px-4 text-xs whitespace-nowrap">
                              <span className="font-mono-num font-extrabold text-[#0099E5]">
                                {score}/100
                              </span>{' '}
                              <span className="text-slate-500">· {getTierLabel(tier, lang)}</span>
                            </td>
                            <td className="py-3 px-4 font-mono-num font-bold whitespace-nowrap">
                              {formatEgpPrice(p.price_egp)}
                            </td>
                            <td className="py-3 px-4">
                              <button
                                type="button"
                                onClick={() => handleToggleStock(p)}
                                className={`px-3 py-1 rounded-lg text-xs font-bold border transition-colors cursor-pointer whitespace-nowrap ${
                                  p.in_stock
                                    ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400'
                                    : 'border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-400'
                                }`}
                              >
                                {p.in_stock ? 'متوفر' : 'غير متوفر'}
                              </button>
                            </td>
                            <td className="py-3 px-4">
                              <button
                                type="button"
                                onClick={() => openEditModal(p)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-bold hover:border-[#0099E5] cursor-pointer"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                                <span>تعديل</span>
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* SECTION 3: CATEGORIES & PRODUCTS */}
          {tab === 'products' && canProducts && (
            <div className="space-y-6">
              <form
                onSubmit={handleAddProduct}
                className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4"
              >
                <h2 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                  <Plus className="w-4 h-4 text-[#0099E5]" />
                  <span>إضافة منتج جديد + حساب مؤشر الأداء</span>
                </h2>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                  <div>
                    <label className="block text-xs font-bold mb-1">اسم المنتج (إنجليزي) *</label>
                    <input
                      type="text"
                      required
                      dir="ltr"
                      value={newNameEn}
                      onChange={(e) => setNewNameEn(e.target.value)}
                      placeholder="HP ProBook 450 G10 - Core i7..."
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm text-start"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold mb-1">اسم المنتج (عربي)</label>
                    <input
                      type="text"
                      value={newNameAr}
                      onChange={(e) => setNewNameAr(e.target.value)}
                      placeholder="لابتوب HP ProBook 450 G10..."
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold mb-1">السعر بالجنيه المصري (EGP) *</label>
                    <input
                      type="number"
                      required
                      min={1}
                      value={newPriceEgp}
                      onChange={(e) => setNewPriceEgp(e.target.value)}
                      placeholder="32500"
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm font-mono-num"
                    />
                  </div>

                  <div>
                    <label htmlFor="new-product-category" className="block text-xs font-bold mb-1">
                      الفئة (القسم) *
                    </label>
                    <select
                      id="new-product-category"
                      value={newCategory}
                      onChange={(e) => setNewCategory(e.target.value as ProductCategory)}
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm font-semibold"
                    >
                      {categoryOptions.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.labelAr}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold mb-1">العلامة التجارية *</label>
                    <input
                      type="text"
                      required
                      value={newBrand}
                      onChange={(e) => setNewBrand(e.target.value)}
                      placeholder={newCategory === 'cpus' ? 'Intel / AMD' : newCategory === 'vga' ? 'MSI / ASUS / Gigabyte' : 'Lenovo / Dell / HP / Asus'}
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-xs font-bold mb-1">الحالة</label>
                      <select
                        value={newCondition}
                        onChange={(e) => setNewCondition(e.target.value as 'New' | 'Used')}
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
                      >
                        <option value="New">جديد (New)</option>
                        <option value="Used">استعمال (Used)</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-bold mb-1">رمز الموديل</label>
                      <input
                        type="text"
                        value={newModelTag}
                        onChange={(e) => setNewModelTag(e.target.value)}
                        placeholder={newCategory === 'cpus' ? 'i7-14700' : 'G10'}
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
                      />
                    </div>
                  </div>

                  <div className="sm:col-span-2 lg:col-span-3 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50/75 dark:bg-slate-800/40 p-3.5 grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="new-product-placement" className="block text-xs font-bold mb-1">
                        موضع نزول المنتج في القسم ({categoryLabelMap.get(newCategory) || newCategory})
                      </label>
                      <select
                        id="new-product-placement"
                        value={newPlacement}
                        onChange={(e) => setNewPlacement(e.target.value as PlacementMode)}
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-bold"
                      >
                        <option value="end">إضافة في نهاية القسم (افتراضي)</option>
                        <option value="start">إضافة في بداية القسم (الأول)</option>
                        <option value="after">إضافة بعد منتج محدد داخل القسم</option>
                      </select>
                    </div>

                    {newPlacement === 'after' && (
                      <div>
                        <label htmlFor="new-product-after-id" className="block text-xs font-bold mb-1">
                          اختر المنتج الذي ينزل هذا المنتج بعده مباشرة
                        </label>
                        {orderedNewCategoryProducts.length === 0 ? (
                          <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 px-3 py-2 text-xs text-slate-500">
                            لا توجد منتجات حالياً في هذا القسم، سينزل المنتج كأول عنصر.
                          </div>
                        ) : (
                          <select
                            id="new-product-after-id"
                            value={newAfterProductId}
                            onChange={(e) => setNewAfterProductId(e.target.value)}
                            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs"
                          >
                            {orderedNewCategoryProducts.map((cp, idx) => (
                              <option key={cp.id} value={String(cp.id)}>
                                #{idx + 1} · {cp.name_ar || cp.name_en} ({formatEgpPrice(cp.price_egp)})
                              </option>
                            ))}
                          </select>
                        )}
                      </div>
                    )}
                  </div>

                  {newCategory === 'cpus' && (
                    <div className="sm:col-span-2 lg:col-span-3">
                      <CpuSpecsFields
                        rows={newSpecRows}
                        onChangeRows={setNewSpecRows}
                        idPrefix="new"
                      />
                    </div>
                  )}

                  <div className="sm:col-span-2 lg:col-span-3 grid grid-cols-1 lg:grid-cols-2 gap-4">
                    <RichTextEditor
                      id="new-product-specs-ar"
                      label="المواصفات والوصف التفصيلي (عربي)"
                      value={newSpecsAr}
                      onChange={setNewSpecsAr}
                      defaultDir="rtl"
                      placeholder="أضف مواصفات المعالج، الرامات، كارت الشاشة، المنافذ أو جدول المواصفات الكامل..."
                      minHeightPx={190}
                    />
                    <RichTextEditor
                      id="new-product-specs-en"
                      label="المواصفات والوصف التفصيلي (إنجليزي)"
                      value={newSpecsEn}
                      onChange={setNewSpecsEn}
                      defaultDir="ltr"
                      placeholder="CPU, RAM, GPU, Display, Ports, and multi-line technical specifications..."
                      minHeightPx={190}
                    />
                  </div>

                  <div className="sm:col-span-2 lg:col-span-3">
                    <ProductSpecsBuilder
                      rows={newSpecRows}
                      onChange={setNewSpecRows}
                      idPrefix="new-product-specs"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold mb-1">صور المنتج (إضافة وحذف)</label>
                    <div className="space-y-2">
                      <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                        {newImages.map((imgUrl, idx) => (
                          <div
                            key={`${imgUrl}-${idx}`}
                            className="relative group aspect-square rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-1 flex items-center justify-center overflow-hidden"
                          >
                            <img
                              src={imgUrl}
                              alt={`Preview ${idx + 1}`}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-contain"
                            />
                            <button
                              type="button"
                              onClick={() => handleRemoveImage(idx, false)}
                              className="absolute top-1 end-1 p-1 rounded-full bg-rose-600 text-white opacity-90 hover:opacity-100 cursor-pointer shadow"
                              title="إزالة الصورة"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </div>
                        ))}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <label className="px-3 py-2 rounded-xl bg-[#162A45] hover:bg-[#0099E5] text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1.5">
                          <Plus className="w-4 h-4" />
                          <span>رفع صورة</span>
                          <input
                            type="file"
                            accept="image/*"
                            multiple
                            className="hidden"
                            onChange={(e) => handleUploadFile(e, false)}
                          />
                        </label>

                        <div className="flex-1 min-w-[180px] flex items-center gap-1.5">
                          <input
                            type="url"
                            placeholder="أو رابط صورة URL"
                            value={imageUrlInput}
                            onChange={(e) => setImageUrlInput(e.target.value)}
                            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs"
                          />
                          <button
                            type="button"
                            onClick={() => handleAddUrl(false)}
                            className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
                          >
                            إضافة
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Hardware Specs & Auto Benchmark */}
                <div className="rounded-2xl border border-sky-200 dark:border-sky-900/60 bg-sky-50/40 dark:bg-sky-950/20 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-extrabold text-[#162A45] dark:text-sky-300">
                      <Gauge className="w-4 h-4 text-[#0099E5]" />
                      <span>مواصفات الهاردوير ومؤشر الأداء التقديري</span>
                    </div>
                    <div className="text-xs font-bold text-slate-700 dark:text-slate-200">
                      التقدير التلقائي:{' '}
                      <span className="font-mono-num text-[#0099E5] font-extrabold">
                        {newAutoBenchmark.benchmark_score}/100 ({getTierLabel(newAutoBenchmark.performance_tier, lang)})
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold mb-1">المعالج (CPU)</label>
                      <input
                        type="text"
                        dir="ltr"
                        value={newCpu}
                        onChange={(e) => setNewCpu(e.target.value)}
                        placeholder="Intel Core i7-13700H"
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-start"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold mb-1">كرت الشاشة (GPU)</label>
                      <input
                        type="text"
                        dir="ltr"
                        value={newGpu}
                        onChange={(e) => setNewGpu(e.target.value)}
                        placeholder="NVIDIA RTX 4060 8GB"
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-start"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold mb-1">الرام (GB)</label>
                      <input
                        type="number"
                        min={0}
                        value={newRamGb}
                        onChange={(e) => setNewRamGb(e.target.value)}
                        placeholder="16"
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-mono-num"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold mb-1">التخزين (GB)</label>
                      <input
                        type="number"
                        min={0}
                        value={newStorageGb}
                        onChange={(e) => setNewStorageGb(e.target.value)}
                        placeholder="512"
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-mono-num"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold mb-1">التردد (Hz)</label>
                      <input
                        type="number"
                        min={0}
                        value={newRefreshHz}
                        onChange={(e) => setNewRefreshHz(e.target.value)}
                        placeholder="144"
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-mono-num"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <label className="inline-flex items-center gap-2 text-xs font-bold cursor-pointer">
                      <input
                        type="checkbox"
                        checked={manualBenchOverride}
                        onChange={(e) => {
                          const next = e.target.checked;
                          setManualBenchOverride(next);
                          if (next) {
                            setNewBenchScore(String(newAutoBenchmark.benchmark_score));
                            setNewGamingScore(String(newAutoBenchmark.gaming_score));
                            setNewProdScore(String(newAutoBenchmark.productivity_score));
                          }
                        }}
                        className="w-4 h-4 accent-[#0099E5]"
                      />
                      <span>تعديل درجات البنشمارك يدوياً</span>
                    </label>

                    {manualBenchOverride && (
                      <div className="flex items-center gap-2 flex-wrap">
                        <label className="text-[11px] font-bold">
                          العام:
                          <input
                            type="number"
                            min={10}
                            max={99}
                            value={newBenchScore}
                            onChange={(e) => setNewBenchScore(e.target.value)}
                            className="ms-1 w-16 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-xs font-mono-num"
                          />
                        </label>
                        <label className="text-[11px] font-bold">
                          الألعاب:
                          <input
                            type="number"
                            min={10}
                            max={99}
                            value={newGamingScore}
                            onChange={(e) => setNewGamingScore(e.target.value)}
                            className="ms-1 w-16 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-xs font-mono-num"
                          />
                        </label>
                        <label className="text-[11px] font-bold">
                          الإنتاجية:
                          <input
                            type="number"
                            min={10}
                            max={99}
                            value={newProdScore}
                            onChange={(e) => setNewProdScore(e.target.value)}
                            className="ms-1 w-16 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-xs font-mono-num"
                          />
                        </label>
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
                  <div className="flex items-center gap-5 text-xs font-bold">
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={newInStock}
                        onChange={(e) => setNewInStock(e.target.checked)}
                        className="w-4 h-4 accent-[#0099E5]"
                      />
                      <span>متوفر بالمخزون</span>
                    </label>
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={newCustomizable}
                        onChange={(e) => setNewCustomizable(e.target.checked)}
                        className="w-4 h-4 accent-[#0099E5]"
                      />
                      <span>قابل للتخصيص (RAM/SSD)</span>
                    </label>
                  </div>

                  <button
                    type="submit"
                    disabled={addingProduct}
                    className="px-6 py-2.5 rounded-xl bg-[#162A45] hover:bg-[#0099E5] text-white text-sm font-bold transition-colors cursor-pointer disabled:opacity-60"
                  >
                    {addingProduct ? 'جاري الحفظ...' : 'إضافة المنتج'}
                  </button>
                </div>
              </form>

              {/* Catalog Table with Category Filter & Up/Down Reordering */}
              <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
                <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 bg-slate-50/70 dark:bg-slate-800/40">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setCatalogCatFilter('all')}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
                        catalogCatFilter === 'all'
                          ? 'bg-[#162A45] text-white'
                          : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      الكل ({sortedProducts.length})
                    </button>
                    {categoryOptions.map((c) => {
                      const count = sortedProducts.filter(
                        (p) => String(p.category || '').toLowerCase() === c.id.toLowerCase()
                      ).length;
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => setCatalogCatFilter(c.id)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
                            catalogCatFilter === c.id
                              ? 'bg-[#0099E5] text-white'
                              : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          {c.labelAr} (<span className="font-mono-num">{count}</span>)
                        </button>
                      );
                    })}
                  </div>

                  <div className="relative min-w-[200px] sm:w-64">
                    <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" />
                    <input
                      type="search"
                      value={catalogSearch}
                      onChange={(e) => setCatalogSearch(e.target.value)}
                      placeholder="بحث في المنتجات..."
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 ps-9 pe-3 py-1.5 text-xs"
                    />
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-start border-collapse">
                    <thead className="bg-slate-50 dark:bg-slate-800/70 text-xs font-bold text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
                      <tr>
                        <th className="py-3 px-4 text-start w-28">الترتيب</th>
                        <th className="py-3 px-4 text-start">المنتج</th>
                        <th className="py-3 px-4 text-start">الفئة</th>
                        <th className="py-3 px-4 text-start">الأداء</th>
                        <th className="py-3 px-4 text-start">السعر</th>
                        <th className="py-3 px-4 text-start">التوفر</th>
                        <th className="py-3 px-4 text-start">إجراءات</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {filteredCatalogProducts.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="py-8 text-center text-xs text-slate-500">
                            لا توجد منتجات مطابقة للتصفية الحالية.
                          </td>
                        </tr>
                      ) : (
                        filteredCatalogProducts.map((p, idx) => {
                          const est = estimateHardwareBenchmark(p);
                          const score = p.benchmark_score || est.benchmark_score;
                          const tier = (p.performance_tier || est.performance_tier) as PerformanceTier;
                          const primaryImg = getPrimaryProductImage(p.image_url);
                          const canReorderRow = !catalogSearch.trim();
                          return (
                            <tr key={p.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30">
                              <td className="py-3 px-4 whitespace-nowrap">
                                <div className="flex items-center gap-1">
                                  <span className="text-xs font-mono-num font-bold text-slate-500 w-6">
                                    #{idx + 1}
                                  </span>
                                  {canReorderRow && (
                                    <>
                                      <button
                                        type="button"
                                        disabled={idx === 0 || reorderingId !== null}
                                        onClick={() => handleReorderProduct(p.id, 'up')}
                                        aria-label={`تحريك ${p.name_en} لأعلى`}
                                        title="تحريك لأعلى"
                                        className="p-1 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-[#0099E5] hover:text-[#0099E5] disabled:opacity-35 cursor-pointer"
                                      >
                                        <ArrowUp className="w-3.5 h-3.5" />
                                      </button>
                                      <button
                                        type="button"
                                        disabled={idx === filteredCatalogProducts.length - 1 || reorderingId !== null}
                                        onClick={() => handleReorderProduct(p.id, 'down')}
                                        aria-label={`تحريك ${p.name_en} لأسفل`}
                                        title="تحريك لأسفل"
                                        className="p-1 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-[#0099E5] hover:text-[#0099E5] disabled:opacity-35 cursor-pointer"
                                      >
                                        <ArrowDown className="w-3.5 h-3.5" />
                                      </button>
                                    </>
                                  )}
                                </div>
                              </td>
                              <td className="py-3 px-4 max-w-md">
                                <div className="flex items-center gap-3">
                                  {primaryImg ? (
                                    <img
                                      src={primaryImg}
                                      alt={p.name_ar || p.name_en}
                                      referrerPolicy="no-referrer"
                                      className="w-12 h-10 object-contain bg-white rounded-lg p-0.5 border border-slate-100 shrink-0"
                                    />
                                  ) : (
                                    <div className="w-12 h-10 flex items-center justify-center bg-slate-100 dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-400 shrink-0">
                                      <Monitor className="w-5 h-5" />
                                    </div>
                                  )}
                                  <div className="min-w-0">
                                    <div className="font-bold text-slate-900 dark:text-white truncate">
                                      {p.name_ar || p.name_en}
                                    </div>
                                    <div className="text-xs text-slate-500 font-mono-num">
                                      {p.brand} · {p.condition} · {p.sku}
                                    </div>
                                  </div>
                                </div>
                              </td>
                              <td className="py-3 px-4 text-xs font-semibold">
                                {categoryLabelMap.get(p.category) || p.category}
                              </td>
                              <td className="py-3 px-4 text-xs whitespace-nowrap">
                                <span className="font-mono-num font-extrabold text-[#0099E5]">
                                  {score}/100
                                </span>{' '}
                                <span className="text-slate-500">· {getTierLabel(tier, lang)}</span>
                              </td>
                              <td className="py-3 px-4 font-mono-num font-bold whitespace-nowrap">
                                {formatEgpPrice(p.price_egp)}
                              </td>
                              <td className="py-3 px-4">
                                <button
                                  type="button"
                                  onClick={() => handleToggleStock(p)}
                                  className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors whitespace-nowrap cursor-pointer ${
                                    p.in_stock
                                      ? 'border-emerald-500/60 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400'
                                      : 'border-rose-500/60 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-400'
                                  }`}
                                >
                                  {p.in_stock ? 'متوفر' : 'غير متوفر'}
                                </button>
                              </td>
                              <td className="py-3 px-4">
                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => openEditModal(p)}
                                    aria-label={`تعديل ${p.name_en}`}
                                    className="p-2 rounded-lg text-[#0099E5] hover:bg-sky-50 dark:hover:bg-sky-950/40 cursor-pointer"
                                  >
                                    <Pencil className="w-4 h-4" />
                                  </button>
                                  {confirmDeleteId === p.id ? (
                                    <div className="flex items-center gap-1.5">
                                      <button
                                        type="button"
                                        onClick={() => handleDeleteProduct(p.id)}
                                        className="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-xs font-bold cursor-pointer"
                                      >
                                        تأكيد
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setConfirmDeleteId(null)}
                                        className="px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs cursor-pointer"
                                      >
                                        إلغاء
                                      </button>
                                    </div>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteId(p.id)}
                                      aria-label={`حذف ${p.name_en}`}
                                      className="p-2 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                                    >
                                      <Trash2 className="w-4 h-4" />
                                    </button>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* SECTION 4: ORDER TRACKING & SHIPPING */}
          {tab === 'orders' && canOrders && (
            <div className="space-y-4">
              <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setOrderStatusFilter('all')}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                        orderStatusFilter === 'all'
                          ? 'bg-[#162A45] text-white'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      الكل ({orders.length})
                    </button>
                    {ORDER_STATUS_LIST.map((st) => {
                      const count = orders.filter(
                        (o) => String(o.status).toLowerCase() === st.value
                      ).length;
                      return (
                        <button
                          key={st.value}
                          type="button"
                          onClick={() => setOrderStatusFilter(st.value)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                            orderStatusFilter === st.value
                              ? 'bg-[#162A45] text-white'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          {st.labelAr} (<span className="font-mono-num">{count}</span>)
                        </button>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    onClick={loadOrders}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>تحديث</span>
                  </button>
                </div>

                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" />
                  <input
                    type="search"
                    value={orderSearch}
                    onChange={(e) => setOrderSearch(e.target.value)}
                    placeholder="ابحث برقم الطلب أو اسم العميل أو رقم الهاتف..."
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 ps-9 pe-3 py-2 text-xs"
                  />
                </div>
              </div>

              {ordersLoading ? (
                <p className="text-sm text-slate-500">جاري تحميل الطلبات...</p>
              ) : filteredOrders.length === 0 ? (
                <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-10 text-center text-slate-500 text-sm">
                  لا توجد طلبات مطابقة للتصفية الحالية.
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredOrders.map((order) => {
                    const meta = getOrderStatusMeta(order.status);
                    return (
                      <div
                        key={order.id}
                        className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono-num font-extrabold text-[#0099E5]">
                              {order.order_code}
                            </span>
                            <span className="text-slate-400">·</span>
                            <span className="font-bold text-sm">{order.customer_name}</span>
                            <span className="text-slate-400">·</span>
                            <span className="font-mono-num text-xs text-slate-600 dark:text-slate-300">
                              {order.customer_phone}
                            </span>
                            <span className={`text-xs font-extrabold ${STATUS_TEXT_CLASS[meta.tone]}`}>
                              — {meta.labelAr}
                            </span>
                          </div>

                          <div className="flex items-center gap-2.5">
                            <span className="font-mono-num font-extrabold text-sm">
                              {formatEgpPrice(order.total_egp)}
                            </span>
                            <select
                              value={order.status}
                              onChange={(e) => handleUpdateOrderStatus(order.id, e.target.value)}
                              aria-label={`تغيير حالة الطلب ${order.order_code}`}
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

                        <div className="text-xs text-slate-600 dark:text-slate-300 grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <div>
                            <strong>العنوان:</strong> {order.city} — {order.address}
                          </div>
                          <div>
                            <strong>الدفع:</strong>{' '}
                            {order.payment_method === 'visa_mastercard'
                              ? 'فيزا / ماستركارد'
                              : order.payment_method === 'instapay'
                                ? 'إنستاباي (InstaPay)'
                                : order.payment_method === 'cod'
                                  ? 'الدفع عند الاستلام'
                                  : order.payment_method}
                            {order.wallet_provider && ` · ${order.wallet_provider}`}
                            {order.payment_sender_name && ` · المرسل: ${order.payment_sender_name}`}
                            {(order.payment_sender_phone || order.sender_phone) &&
                              ` · ${order.payment_sender_phone || order.sender_phone}`}
                            {order.tx_reference && ` · Ref: ${order.tx_reference}`}
                          </div>
                        </div>

                        {order.payment_screenshot_url && (
                          <div className="p-2.5 rounded-xl bg-sky-50/70 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-800 flex items-center gap-3">
                            <a
                              href={order.payment_screenshot_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="shrink-0"
                            >
                              <img
                                src={order.payment_screenshot_url}
                                alt="إيصال التحويل"
                                className="w-14 h-14 object-cover rounded-lg border border-sky-300 dark:border-sky-700"
                              />
                            </a>
                            <div className="text-xs">
                              <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                                <span>سكرين شوت تحويل المبلغ مرفق</span>
                              </div>
                              <a
                                href={order.payment_screenshot_url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-[#0099E5] font-extrabold hover:underline mt-0.5 inline-block"
                              >
                                معاينة الصورة بالحجم الكامل
                              </a>
                            </div>
                          </div>
                        )}

                        {order.items && order.items.length > 0 && (
                          <div className="border-t border-slate-100 dark:border-slate-800 pt-2 text-xs space-y-1">
                            {order.items.map((item) => (
                              <div key={item.id} className="flex justify-between">
                                <span>
                                  {item.quantity}x {item.product_name_ar || item.product_name_en}
                                  {item.customization ? ` (${item.customization})` : ''}
                                </span>
                                <span className="font-mono-num font-semibold">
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

          {/* SECTION 5: CUSTOMERS CRM */}
          {tab === 'customers' && canCustomers && (
            <div className="space-y-4">
              <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="relative flex-1 min-w-[220px]">
                  <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" />
                  <input
                    type="search"
                    value={customerSearch}
                    onChange={(e) => setCustomerSearch(e.target.value)}
                    placeholder="ابحث باسم العميل أو رقم الهاتف أو البريد..."
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 ps-9 pe-3 py-2 text-xs"
                  />
                </div>

                <div className="flex items-center gap-4 text-xs font-bold">
                  <div>
                    إجمالي العملاء:{' '}
                    <span className="font-mono-num text-[#0099E5]">{customers.length}</span>
                  </div>
                  <div>
                    إجمالي الإنفاق:{' '}
                    <span className="font-mono-num text-emerald-700 dark:text-emerald-400">
                      {formatEgpPrice(
                        customers.reduce((sum, c) => sum + Number(c.totalSpentEgp || 0), 0)
                      )}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={loadCustomers}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>تحديث</span>
                  </button>
                </div>
              </div>

              <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
                {customersLoading ? (
                  <div className="p-8 text-center text-xs text-slate-500">جاري تحميل العملاء...</div>
                ) : filteredCustomers.length === 0 ? (
                  <div className="p-8 text-center text-xs text-slate-500">
                    لا توجد بيانات عملاء مطابقة.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs sm:text-sm text-start border-collapse">
                      <thead className="bg-slate-50 dark:bg-slate-800/70 text-xs font-bold text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
                        <tr>
                          <th className="py-3 px-4 text-start">العميل</th>
                          <th className="py-3 px-4 text-start">بيانات التواصل</th>
                          <th className="py-3 px-4 text-start">النوع</th>
                          <th className="py-3 px-4 text-start">عدد الطلبات</th>
                          <th className="py-3 px-4 text-start">إجمالي الإنفاق</th>
                          <th className="py-3 px-4 text-start">آخر طلب</th>
                          <th className="py-3 px-4 text-start">إجراءات</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {filteredCustomers.map((c) => (
                          <tr key={c.key} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                            <td className="py-3 px-4">
                              <div className="font-bold text-slate-900 dark:text-white">{c.name}</div>
                              {c.defaultAddress && (
                                <div className="text-[11px] text-slate-500 truncate max-w-[200px]">
                                  {c.defaultAddress}
                                </div>
                              )}
                            </td>
                            <td className="py-3 px-4 text-xs space-y-0.5">
                              {c.phone && <div className="font-mono-num">{c.phone}</div>}
                              {c.email && <div className="text-slate-500 truncate max-w-[180px]">{c.email}</div>}
                            </td>
                            <td className="py-3 px-4 text-xs font-bold">
                              <span
                                className={
                                  c.isRegistered
                                    ? 'text-emerald-700 dark:text-emerald-400'
                                    : 'text-slate-500'
                                }
                              >
                                {c.isRegistered ? 'حساب مسجل' : 'طلب كضيف'}
                              </span>
                            </td>
                            <td className="py-3 px-4 font-mono-num font-bold">{c.orderCount}</td>
                            <td className="py-3 px-4 font-mono-num font-extrabold text-slate-900 dark:text-white">
                              {formatEgpPrice(c.totalSpentEgp)}
                            </td>
                            <td className="py-3 px-4 font-mono-num text-xs text-slate-500">
                              {c.lastOrderAt
                                ? new Date(c.lastOrderAt).toLocaleDateString()
                                : '—'}
                            </td>
                            <td className="py-3 px-4">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setSelectedCustomer(c)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-bold hover:border-[#0099E5] cursor-pointer"
                                >
                                  <ShoppingBag className="w-3.5 h-3.5" />
                                  <span>السجل</span>
                                </button>
                                {c.chatRoomCode && canChat && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setInitialMessageRoomCode(c.chatRoomCode!);
                                      selectTab('messages');
                                    }}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#162A45] text-white text-[11px] font-bold hover:bg-[#0099E5] cursor-pointer"
                                  >
                                    <MessageSquare className="w-3.5 h-3.5" />
                                    <span>محادثة</span>
                                  </button>
                                )}
                                {c.phone && (
                                  <a
                                    href={`tel:${c.phone}`}
                                    aria-label={`اتصال بـ ${c.name}`}
                                    title={`اتصال هاتفي بـ ${c.name}`}
                                    className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-[#0099E5]"
                                  >
                                    <Phone className="w-3.5 h-3.5" />
                                  </a>
                                )}
                                {(() => {
                                  const waUrl = c.phone ? buildWhatsAppUrl(c.phone, c.name) : null;
                                  if (!waUrl) return null;
                                  return (
                                    <a
                                      href={waUrl}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      aria-label={`واتساب ${c.name}`}
                                      title={`مراسلة ${c.name} عبر واتساب`}
                                      className="p-1.5 rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-600 hover:text-white transition-colors"
                                    >
                                      <svg
                                        viewBox="0 0 24 24"
                                        fill="currentColor"
                                        className="w-3.5 h-3.5"
                                        aria-hidden="true"
                                      >
                                        <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91C21.95 6.45 17.5 2 12.04 2zm5.79 14.02c-.24.68-1.41 1.3-1.95 1.38-.5.07-1.13.1-1.82-.11-.42-.13-.96-.31-1.65-.61-2.9-1.26-4.79-4.18-4.94-4.38-.15-.2-1.18-1.57-1.18-3 0-1.43.75-2.13 1.01-2.42.26-.29.58-.36.77-.36.19 0 .39 0 .56.01.18.01.42-.07.66.5.24.58.83 2.02.9 2.17.07.15.12.33.02.53-.1.2-.15.33-.3.5-.15.17-.31.38-.45.51-.15.15-.3.31-.13.6.17.29.76 1.25 1.63 2.02 1.12 1 2.06 1.31 2.35 1.46.29.15.46.12.63-.07.17-.2.73-.85.92-1.14.19-.29.39-.24.66-.15.27.1 1.7.8 1.99.95.29.15.48.22.55.34.07.12.07.7-.17 1.38z" />
                                      </svg>
                                    </a>
                                  );
                                })()}
                                {c.email && (
                                  <a
                                    href={`mailto:${c.email}`}
                                    aria-label={`مراسلة بريد ${c.name}`}
                                    className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-[#0099E5]"
                                  >
                                    <Mail className="w-3.5 h-3.5" />
                                  </a>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* SECTION 6: STAFF & GRANULAR PERMISSIONS */}
          {tab === 'staff' && canStaff && (
            <div className="space-y-6">
              <form
                onSubmit={handleAddStaff}
                className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4"
              >
                <div>
                  <h2 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                    <Users className="w-4 h-4 text-[#0099E5]" />
                    <span>إضافة موظف وتحديد صلاحياته بدقة</span>
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    الصلاحيات الحساسة (إدارة الموظفين، طرق الدفع، الإعدادات) مغلقة افتراضياً ولا تُمنح إلا بقرار صريح من الإدارة.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-xs font-bold mb-1">اسم الموظف *</label>
                    <input
                      type="text"
                      required
                      value={staffName}
                      onChange={(e) => setStaffName(e.target.value)}
                      placeholder="سارة المبيعات"
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold mb-1">البريد الإلكتروني *</label>
                    <input
                      type="email"
                      required
                      dir="ltr"
                      value={staffEmail}
                      onChange={(e) => setStaffEmail(e.target.value)}
                      placeholder="staff@pczonestore.com"
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm text-start"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold mb-1">رقم الموبايل</label>
                    <input
                      type="tel"
                      value={staffPhone}
                      onChange={(e) => setStaffPhone(e.target.value)}
                      placeholder="01001122334"
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm font-mono-num"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold mb-1">كلمة المرور *</label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={staffPassword}
                      onChange={(e) => setStaffPassword(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 pt-1">
                  {PERMISSION_DEFINITIONS.map((def) => (
                    <label
                      key={def.key}
                      className="flex items-start gap-2.5 p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={newStaffPerms[def.key]}
                        onChange={(e) =>
                          setNewStaffPerms((prev) => ({
                            ...prev,
                            [def.key]: e.target.checked,
                          }))
                        }
                        className="mt-0.5 w-4 h-4 accent-[#0099E5]"
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                          <span>{def.labelAr}</span>
                          {def.sensitive && (
                            <span className="text-[10px] font-extrabold text-amber-700 dark:text-amber-400">
                              (حساس)
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">{def.descAr}</div>
                      </div>
                    </label>
                  ))}
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={addingStaff}
                    className="px-5 py-2.5 rounded-xl bg-[#162A45] hover:bg-[#0099E5] text-white text-sm font-bold cursor-pointer disabled:opacity-60"
                  >
                    {addingStaff ? 'جاري الإنشاء...' : 'إضافة الموظف'}
                  </button>
                </div>
              </form>

              <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-extrabold">
                    حسابات فريق العمل ({staffList.length})
                  </h3>
                  <button
                    type="button"
                    onClick={loadStaffMembers}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>تحديث</span>
                  </button>
                </div>

                {staffLoading ? (
                  <p className="text-xs text-slate-500">جاري تحميل حسابات الموظفين...</p>
                ) : staffList.length === 0 ? (
                  <p className="text-xs text-slate-500 py-4 text-center">
                    لا توجد حسابات موظفين مسجلة حالياً.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {staffList.map((member) => {
                      const draftPerms =
                        staffPermDrafts[member.id] || normalizePermissions(member.permissions, 'staff');
                      return (
                        <div key={member.id} className="py-4 space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <div>
                              <div className="font-bold text-sm text-slate-900 dark:text-white flex flex-wrap items-center gap-2">
                                <span>{member.name}</span>
                                <span
                                  className={`text-xs font-extrabold ${
                                    member.is_active
                                      ? 'text-emerald-700 dark:text-emerald-400'
                                      : 'text-rose-600 dark:text-rose-400'
                                  }`}
                                >
                                  — {member.is_active ? 'نشط' : 'موقوف'}
                                </span>
                              </div>
                              <div className="text-xs text-slate-500 mt-0.5">
                                {member.email} · <span className="font-mono-num">{member.phone}</span>
                              </div>
                            </div>

                            {member.role === 'staff' && (
                              <div className="flex flex-wrap items-center gap-2">
                                <button
                                  type="button"
                                  disabled={updatingStaffId === member.id}
                                  onClick={() => handleToggleStaffActive(member)}
                                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer disabled:opacity-50 ${
                                    member.is_active
                                      ? 'border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-300'
                                      : 'border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
                                  }`}
                                >
                                  {member.is_active ? (
                                    <>
                                      <UserX className="w-3.5 h-3.5" />
                                      <span>إيقاف</span>
                                    </>
                                  ) : (
                                    <>
                                      <UserCheck className="w-3.5 h-3.5" />
                                      <span>تفعيل</span>
                                    </>
                                  )}
                                </button>

                                <button
                                  type="button"
                                  onClick={() => {
                                    if (resetPasswordId === member.id) {
                                      setResetPasswordId(null);
                                      setResetPasswordValue('');
                                    } else {
                                      setResetPasswordId(member.id);
                                      setResetPasswordValue('');
                                    }
                                  }}
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold hover:border-[#0099E5] cursor-pointer"
                                >
                                  <KeyRound className="w-3.5 h-3.5" />
                                  <span>تغيير كلمة المرور</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => handleDeleteStaff(member.id)}
                                  aria-label={`حذف ${member.name}`}
                                  className="p-2 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            )}
                          </div>

                          {/* Granular Permissions Editor per Staff */}
                          {member.role === 'staff' && (
                            <div className="rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800 p-3 space-y-2.5">
                              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                                {PERMISSION_DEFINITIONS.map((def) => (
                                  <label
                                    key={def.key}
                                    className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer"
                                  >
                                    <input
                                      type="checkbox"
                                      checked={Boolean(draftPerms[def.key])}
                                      onChange={(e) => {
                                        const checked = e.target.checked;
                                        setStaffPermDrafts((prev) => ({
                                          ...prev,
                                          [member.id]: {
                                            ...draftPerms,
                                            [def.key]: checked,
                                          },
                                        }));
                                      }}
                                      className="w-4 h-4 accent-[#0099E5]"
                                    />
                                    <span className="truncate">
                                      {def.labelAr}
                                      {def.sensitive ? ' (حساس)' : ''}
                                    </span>
                                  </label>
                                ))}
                              </div>
                              <div className="flex justify-end">
                                <button
                                  type="button"
                                  disabled={updatingStaffId === member.id}
                                  onClick={() => handleSaveStaffPermissions(member)}
                                  className="px-3.5 py-1.5 rounded-lg bg-[#162A45] hover:bg-[#0099E5] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                                >
                                  حفظ الصلاحيات
                                </button>
                              </div>
                            </div>
                          )}

                          {resetPasswordId === member.id && (
                            <form
                              onSubmit={(e) => handleResetStaffPassword(e, member)}
                              className="flex flex-wrap items-center gap-2 bg-slate-50 dark:bg-slate-800/60 p-3 rounded-xl"
                            >
                              <input
                                type="password"
                                required
                                minLength={6}
                                value={resetPasswordValue}
                                onChange={(e) => setResetPasswordValue(e.target.value)}
                                placeholder="كلمة المرور الجديدة (6 أحرف فأكثر)"
                                className="flex-1 min-w-[200px] rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs"
                              />
                              <button
                                type="submit"
                                disabled={updatingStaffId === member.id}
                                className="px-3.5 py-1.5 rounded-lg bg-[#162A45] hover:bg-[#0099E5] text-white text-xs font-bold cursor-pointer"
                              >
                                حفظ
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setResetPasswordId(null);
                                  setResetPasswordValue('');
                                }}
                                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-bold cursor-pointer"
                              >
                                إلغاء
                              </button>
                            </form>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* SECTION 7A: PAYMENTS & TRANSACTIONS (COMPLETELY SEPARATED) */}
          {tab === 'payments' && canPayments && (
            <PaymentsManager
              onRefreshPaymentMethods={onRefreshPaymentMethods}
              onRefreshOverview={loadOverview}
              onAuthError={handleApiAuthOrError}
            />
          )}

          {/* SECTION 7B: MESSAGES & INBOX (COMPLETELY SEPARATED) */}
          {tab === 'messages' && canChat && (
            <MessagesInbox
              staffDisplayName={user?.name}
              initialRoomCode={initialMessageRoomCode}
              onRefreshOverview={loadOverview}
              onAuthError={handleApiAuthOrError}
            />
          )}

          {/* SECTION 8: SEPARATED CATEGORIES */}
          {tab === 'categories' && (canProducts || canSettings) && (
            <CategoriesManager
              lang={lang}
              onConfigChanged={handleConfigRefresh}
            />
          )}

          {/* SECTION 9: SEPARATED BRANDS */}
          {tab === 'brands' && (canProducts || canSettings) && (
            <BrandsManager
              lang={lang}
              onConfigChanged={handleConfigRefresh}
            />
          )}

          {/* SECTION 10: PAGES & VISUAL BUILDER */}
          {tab === 'pages' && canSettings && (
            <VisualPageBuilder lang={lang} onConfigChanged={handleConfigRefresh} />
          )}

          {/* SECTION 11: NAVIGATION & HOMEPAGE SECTIONS */}
          {tab === 'navigation' && canSettings && (
            <NavigationSectionsManager lang={lang} onConfigChanged={handleConfigRefresh} />
          )}

          {/* SECTION 12: SITE IDENTITY & SETTINGS */}
          {tab === 'site_settings' && canSettings && (
            <SiteSettingsManager lang={lang} onConfigChanged={handleConfigRefresh} />
          )}
          </ErrorBoundary>
        </main>
      </div>

      {/* CRM Customer Order History Modal */}
      {selectedCustomer && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`سجل طلبات ${selectedCustomer.name}`}
        >
          <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-5 sm:p-6 space-y-4">
            <div className="flex items-start justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
              <div>
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                  سجل العميل: {selectedCustomer.name}
                </h3>
                <div className="text-xs text-slate-500 mt-0.5">
                  <span className="font-mono-num">{selectedCustomer.phone}</span>
                  {selectedCustomer.email ? ` · ${selectedCustomer.email}` : ''}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCustomer(null)}
                aria-label="إغلاق"
                className="p-2 rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-3 text-xs">
              <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3">
                <div className="text-slate-500">عدد الطلبات</div>
                <div className="text-lg font-extrabold font-mono-num mt-0.5">
                  {selectedCustomer.orderCount}
                </div>
              </div>
              <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3">
                <div className="text-slate-500">إجمالي الإنفاق</div>
                <div className="text-lg font-extrabold font-mono-num text-emerald-700 dark:text-emerald-400 mt-0.5">
                  {formatEgpPrice(selectedCustomer.totalSpentEgp)}
                </div>
              </div>
              <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3">
                <div className="text-slate-500">العنوان</div>
                <div className="font-bold mt-0.5 truncate">
                  {selectedCustomer.defaultAddress || '—'}
                </div>
              </div>
            </div>

            {selectedCustomer.orders.length === 0 ? (
              <div className="text-xs text-slate-500 text-center py-6">
                لم يقم هذا العميل بإجراء أي طلبات بعد.
              </div>
            ) : (
              <div className="space-y-2.5">
                {selectedCustomer.orders.map((ord) => {
                  const meta = getOrderStatusMeta(ord.status);
                  return (
                    <div
                      key={ord.id}
                      className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 text-xs flex flex-wrap items-center justify-between gap-2"
                    >
                      <div>
                        <div className="font-mono-num font-extrabold text-[#0099E5]">
                          {ord.order_code}
                        </div>
                        <div className="text-slate-500">
                          {ord.city} · {ord.payment_method}
                        </div>
                      </div>
                      <div className="text-end">
                        <div className="font-mono-num font-bold">
                          {formatEgpPrice(ord.total_egp)}
                        </div>
                        <div className={`font-bold ${STATUS_TEXT_CLASS[meta.tone]}`}>
                          {meta.labelAr}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* EDIT PRODUCT MODAL */}
      {editingProduct && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`تعديل ${editingProduct.name_en}`}
        >
          <div className="w-full max-w-4xl max-h-[92vh] overflow-y-auto rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-5 sm:p-7 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
                تعديل بيانات المنتج والمواصفات
              </h2>
              <button
                type="button"
                onClick={() => setEditingProduct(null)}
                aria-label="إغلاق"
                className="p-2 rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold mb-1">الاسم (إنجليزي)</label>
                  <input
                    type="text"
                    required
                    dir="ltr"
                    value={editNameEn}
                    onChange={(e) => setEditNameEn(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm text-start"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">الاسم (عربي)</label>
                  <input
                    type="text"
                    value={editNameAr}
                    onChange={(e) => setEditNameAr(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">السعر (EGP)</label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={editPriceEgp}
                    onChange={(e) => setEditPriceEgp(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm font-mono-num"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">الفئة</label>
                  <select
                    value={editCategory}
                    onChange={(e) => setEditCategory(e.target.value as ProductCategory)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
                  >
                    {categoryOptions.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.labelAr}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">الماركة</label>
                  <input
                    type="text"
                    required
                    value={editBrand}
                    onChange={(e) => setEditBrand(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-bold mb-1">الحالة</label>
                    <select
                      value={editCondition}
                      onChange={(e) => setEditCondition(e.target.value as 'New' | 'Used')}
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
                    >
                      <option value="New">جديد (New)</option>
                      <option value="Used">استعمال (Used)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold mb-1">رمز الموديل</label>
                    <input
                      type="text"
                      value={editModelTag}
                      onChange={(e) => setEditModelTag(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
                    />
                  </div>
                </div>
                <div className="sm:col-span-2 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50/75 dark:bg-slate-800/40 p-3.5 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="edit-product-placement" className="block text-xs font-bold mb-1">
                      موضع الترتيب داخل القسم ({categoryLabelMap.get(editCategory) || editCategory})
                    </label>
                    <select
                      id="edit-product-placement"
                      value={editPlacement}
                      onChange={(e) => {
                        const nextMode = e.target.value as 'keep' | PlacementMode;
                        setEditPlacement(nextMode);
                        if (nextMode === 'after' && !editAfterProductId && orderedEditCategoryProducts[0]) {
                          setEditAfterProductId(String(orderedEditCategoryProducts[0].id));
                        }
                      }}
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-bold"
                    >
                      <option value="keep">الإبقاء على الموضع الحالي</option>
                      <option value="start">نقل إلى بداية القسم (الأول)</option>
                      <option value="end">نقل إلى نهاية القسم</option>
                      <option value="after">نقل بعد منتج محدد داخل القسم</option>
                    </select>
                  </div>

                  {editPlacement === 'after' && (
                    <div>
                      <label htmlFor="edit-product-after-id" className="block text-xs font-bold mb-1">
                        اختر المنتج الذي يوضع هذا المنتج بعده مباشرة
                      </label>
                      {orderedEditCategoryProducts.length === 0 ? (
                        <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 px-3 py-2 text-xs text-slate-500">
                          لا توجد منتجات أخرى داخل هذا القسم.
                        </div>
                      ) : (
                        <select
                          id="edit-product-after-id"
                          value={editAfterProductId}
                          onChange={(e) => setEditAfterProductId(e.target.value)}
                          className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs"
                        >
                          {orderedEditCategoryProducts.map((cp, idx) => (
                            <option key={cp.id} value={String(cp.id)}>
                              #{idx + 1} · {cp.name_ar || cp.name_en} ({formatEgpPrice(cp.price_egp)})
                            </option>
                          ))}
                        </select>
                      )}
                    </div>
                  )}
                </div>

                {editCategory === 'cpus' && (
                  <div className="sm:col-span-2">
                    <CpuSpecsFields
                      rows={editSpecRows}
                      onChangeRows={setEditSpecRows}
                      idPrefix="edit"
                    />
                  </div>
                )}

                <div className="sm:col-span-2 grid grid-cols-1 lg:grid-cols-2 gap-4">
                  <RichTextEditor
                    id="edit-product-specs-ar"
                    label="المواصفات والوصف التفصيلي (AR)"
                    value={editSpecsAr}
                    onChange={setEditSpecsAr}
                    defaultDir="rtl"
                    placeholder="أضف أو عدّل المواصفات الفنية وجدول المواصفات..."
                    minHeightPx={190}
                  />
                  <RichTextEditor
                    id="edit-product-specs-en"
                    label="المواصفات والوصف التفصيلي (EN)"
                    value={editSpecsEn}
                    onChange={setEditSpecsEn}
                    defaultDir="ltr"
                    placeholder="Edit multi-line English hardware specs and tables..."
                    minHeightPx={190}
                  />
                </div>

                <div className="sm:col-span-2">
                  <ProductSpecsBuilder
                    rows={editSpecRows}
                    onChange={setEditSpecRows}
                    idPrefix="edit-product-specs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold mb-1">صور المنتج (إضافة وحذف)</label>
                <div className="space-y-2">
                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                    {editImages.map((imgUrl, idx) => (
                      <div
                        key={`${imgUrl}-${idx}`}
                        className="relative group aspect-square rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-1 flex items-center justify-center overflow-hidden"
                      >
                        <img
                          src={imgUrl}
                          alt={`Edit Preview ${idx + 1}`}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-contain"
                        />
                        <button
                          type="button"
                          onClick={() => handleRemoveImage(idx, true)}
                          className="absolute top-1 end-1 p-1 rounded-full bg-rose-600 text-white opacity-90 hover:opacity-100 cursor-pointer shadow"
                          title="إزالة الصورة"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <label className="px-3 py-2 rounded-xl bg-[#162A45] hover:bg-[#0099E5] text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1.5">
                      <Plus className="w-4 h-4" />
                      <span>رفع صورة من الجهاز</span>
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        className="hidden"
                        onChange={(e) => handleUploadFile(e, true)}
                      />
                    </label>

                    <div className="flex-1 min-w-[200px] flex items-center gap-1.5">
                      <input
                        type="url"
                        placeholder="أو أدخل رابط صورة URL"
                        value={editImageUrlInput}
                        onChange={(e) => setEditImageUrlInput(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => handleAddUrl(true)}
                        className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
                      >
                        إضافة
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-sky-200 dark:border-sky-900 bg-sky-50/40 dark:bg-sky-950/20 p-3.5 space-y-3">
                <div className="flex items-center justify-between text-xs font-extrabold">
                  <span className="text-[#162A45] dark:text-sky-300">
                    المواصفات التفصيلية ومؤشر الأداء
                  </span>
                  <span className="font-mono-num">
                    تقدير تلقائي: {editAutoBenchmark.benchmark_score}/100 (
                    {getTierLabel(editAutoBenchmark.performance_tier, lang)})
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  <div>
                    <label className="block text-[11px] font-bold mb-1">CPU</label>
                    <input
                      type="text"
                      dir="ltr"
                      value={editCpu}
                      onChange={(e) => setEditCpu(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs text-start"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold mb-1">GPU</label>
                    <input
                      type="text"
                      dir="ltr"
                      value={editGpu}
                      onChange={(e) => setEditGpu(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs text-start"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold mb-1">RAM (GB)</label>
                    <input
                      type="number"
                      min={0}
                      value={editRamGb}
                      onChange={(e) => setEditRamGb(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs font-mono-num"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold mb-1">Storage (GB)</label>
                    <input
                      type="number"
                      min={0}
                      value={editStorageGb}
                      onChange={(e) => setEditStorageGb(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs font-mono-num"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold mb-1">Hz</label>
                    <input
                      type="number"
                      min={0}
                      value={editRefreshHz}
                      onChange={(e) => setEditRefreshHz(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs font-mono-num"
                    />
                  </div>
                </div>

                <label className="inline-flex items-center gap-2 text-xs font-bold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editManualBench}
                    onChange={(e) => {
                      const next = e.target.checked;
                      setEditManualBench(next);
                      if (next) {
                        setEditBenchScore(String(editAutoBenchmark.benchmark_score));
                        setEditGamingScore(String(editAutoBenchmark.gaming_score));
                        setEditProdScore(String(editAutoBenchmark.productivity_score));
                      }
                    }}
                    className="w-4 h-4 accent-[#0099E5]"
                  />
                  <span>تعديل الدرجات يدوياً</span>
                </label>

                {editManualBench && (
                  <div className="grid grid-cols-3 gap-2">
                    <label className="text-[11px] font-bold">
                      Overall (10-99)
                      <input
                        type="number"
                        min={10}
                        max={99}
                        value={editBenchScore}
                        onChange={(e) => setEditBenchScore(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs font-mono-num"
                      />
                    </label>
                    <label className="text-[11px] font-bold">
                      Gaming (10-99)
                      <input
                        type="number"
                        min={10}
                        max={99}
                        value={editGamingScore}
                        onChange={(e) => setEditGamingScore(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs font-mono-num"
                      />
                    </label>
                    <label className="text-[11px] font-bold">
                      Productivity (10-99)
                      <input
                        type="number"
                        min={10}
                        max={99}
                        value={editProdScore}
                        onChange={(e) => setEditProdScore(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs font-mono-num"
                      />
                    </label>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-4 text-xs font-bold">
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editInStock}
                      onChange={(e) => setEditInStock(e.target.checked)}
                      className="w-4 h-4 accent-[#0099E5]"
                    />
                    <span>متوفر</span>
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editCustomizable}
                      onChange={(e) => setEditCustomizable(e.target.checked)}
                      className="w-4 h-4 accent-[#0099E5]"
                    />
                    <span>قابل للتخصيص</span>
                  </label>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingProduct(null)}
                    className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold cursor-pointer"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    disabled={savingEdit}
                    className="px-5 py-2 rounded-xl bg-[#162A45] hover:bg-[#0099E5] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                  >
                    {savingEdit ? 'جاري الحفظ...' : 'حفظ التعديلات'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
