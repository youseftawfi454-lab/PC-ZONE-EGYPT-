import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Bell,
  Boxes,
  CheckCircle2,
  CreditCard,
  Gauge,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Mail,
  Menu,
  MessageSquare,
  Monitor,
  Package,
  Pencil,
  Phone,
  Plus,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  ShoppingBag,
  Trash2,
  Truck,
  UserCheck,
  UserCog,
  UserX,
  Users,
  X,
} from 'lucide-react';
import { CATEGORIES, type Lang } from '../i18n/translations.ts';
import {
  apiFetch,
  setAuthToken,
  type AdminAlertItem,
  type ApiUser,
  type ChatMessage,
  type ChatRoom,
  type CrmCustomerRecord,
  type OrderRecord,
  type PaymentMethodRecord,
  type StaffMember,
} from '../lib/api.ts';
import {
  estimateHardwareBenchmark,
  getTierFromScore,
  getTierLabel,
  type PerformanceTier,
} from '../shared/benchmarkLogic.ts';
import {
  formatEgpPrice,
  getPrimaryProductImage,
  getProductImages,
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
  type StaffPermissionKey,
  type StaffPermissions,
} from '../shared/permissions.ts';

interface AdminDashboardProps {
  lang: Lang;
  user: ApiUser | null;
  products: Product[];
  onRefreshProducts: () => Promise<void>;
  onRefreshPaymentMethods?: () => Promise<void> | void;
  onAuthSuccess: (user: ApiUser, token?: string) => void;
  onLogout?: () => Promise<void> | void;
  onBackToStore: () => void;
}

type AdminSection =
  | 'overview'
  | 'store'
  | 'products'
  | 'orders'
  | 'customers'
  | 'staff'
  | 'payments_chat';

interface AdminOverviewSummary {
  totalProducts: number;
  outOfStockCount: number;
  pendingOrdersCount: number;
  shippingOrdersCount: number;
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

  const [tab, setTab] = useState<AdminSection>('overview');
  const [paymentsChatSubTab, setPaymentsChatSubTab] = useState<'payments' | 'chat'>('payments');
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);

  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  // Overview & Alerts
  const [overviewSummary, setOverviewSummary] = useState<AdminOverviewSummary>({
    totalProducts: products.length,
    outOfStockCount: 0,
    pendingOrdersCount: 0,
    shippingOrdersCount: 0,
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
  const [newCategory, setNewCategory] = useState<ProductCategory>('laptops');
  const [newBrand, setNewBrand] = useState('Lenovo');
  const [newCondition, setNewCondition] = useState<'New' | 'Used'>('New');
  const [newModelTag, setNewModelTag] = useState('');
  const [newPriceEgp, setNewPriceEgp] = useState('');
  const [newImages, setNewImages] = useState<string[]>([IMAGE_PRESETS[0].url]);
  const [imageUrlInput, setImageUrlInput] = useState('');
  const [newCustomizable, setNewCustomizable] = useState(false);
  const [newInStock, setNewInStock] = useState(true);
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

  // Edit Product Modal State
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [editNameEn, setEditNameEn] = useState('');
  const [editNameAr, setEditNameAr] = useState('');
  const [editSpecsEn, setEditSpecsEn] = useState('');
  const [editSpecsAr, setEditSpecsAr] = useState('');
  const [editCategory, setEditCategory] = useState<ProductCategory>('laptops');
  const [editBrand, setEditBrand] = useState('');
  const [editCondition, setEditCondition] = useState<'New' | 'Used'>('New');
  const [editModelTag, setEditModelTag] = useState('');
  const [editPriceEgp, setEditPriceEgp] = useState('');
  const [editImages, setEditImages] = useState<string[]>([]);
  const [editImageUrlInput, setEditImageUrlInput] = useState('');
  const [editInStock, setEditInStock] = useState(true);
  const [editCustomizable, setEditCustomizable] = useState(false);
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

  // Chat Inbox State
  const [rooms, setRooms] = useState<ChatRoom[]>([]);
  const [selectedRoomCode, setSelectedRoomCode] = useState('');
  const [roomMessages, setRoomMessages] = useState<ChatMessage[]>([]);
  const [staffReply, setStaffReply] = useState('');
  const [sendingReply, setSendingReply] = useState(false);

  // Payment Methods Manager State
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethodRecord[]>([]);
  const [pmLoading, setPmLoading] = useState(false);
  const [pmSaving, setPmSaving] = useState(false);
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

  const sidebarItems = useMemo(
    () => [
      { id: 'overview' as AdminSection, label: 'نظرة عامة', icon: LayoutDashboard, visible: true },
      { id: 'store' as AdminSection, label: 'المتجر والمخزون', icon: Boxes, visible: canProducts },
      { id: 'products' as AdminSection, label: 'التصنيفات والمنتجات', icon: Package, visible: canProducts },
      { id: 'orders' as AdminSection, label: 'تتبع الطلبات والشحن', icon: Truck, visible: canOrders },
      { id: 'customers' as AdminSection, label: 'العملاء (CRM)', icon: Users, visible: canCustomers },
      { id: 'staff' as AdminSection, label: 'الموظفون والصلاحيات', icon: UserCog, visible: canStaff },
      {
        id: 'payments_chat' as AdminSection,
        label: 'طرق الدفع والمحادثات',
        icon: CreditCard,
        visible: canPayments || canChat,
      },
    ],
    [canProducts, canOrders, canCustomers, canStaff, canPayments, canChat]
  );

  const visibleSidebarItems = useMemo(
    () => sidebarItems.filter((item) => item.visible),
    [sidebarItems]
  );

  // Ensure active tab is always permitted
  useEffect(() => {
    if (!isStaffOrAdmin) return;
    if (!visibleSidebarItems.some((i) => i.id === tab)) {
      setTab('overview');
    }
    if (tab === 'payments_chat') {
      if (paymentsChatSubTab === 'payments' && !canPayments && canChat) {
        setPaymentsChatSubTab('chat');
      } else if (paymentsChatSubTab === 'chat' && !canChat && canPayments) {
        setPaymentsChatSubTab('payments');
      }
    }
  }, [isStaffOrAdmin, tab, visibleSidebarItems, paymentsChatSubTab, canPayments, canChat]);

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

  const loadPaymentMethods = useCallback(async () => {
    if (!isStaffOrAdmin || !canPayments) return;
    setPmLoading(true);
    try {
      const res = await apiFetch<{ paymentMethods: PaymentMethodRecord[] }>('/api/admin/payment-methods');
      setPaymentMethods(res.paymentMethods || []);
    } catch (err: any) {
      await handleApiAuthOrError(err, 'تعذر تحميل طرق الدفع.');
    } finally {
      setPmLoading(false);
    }
  }, [isStaffOrAdmin, canPayments, handleApiAuthOrError]);

  const loadChatRooms = useCallback(async () => {
    if (!isStaffOrAdmin || !canChat) return;
    try {
      const res = await apiFetch<{ rooms: ChatRoom[] }>('/api/chat/rooms');
      setRooms(res.rooms || []);
      setSelectedRoomCode((prev) => prev || res.rooms?.[0]?.room_code || '');
    } catch (err: any) {
      if (err?.status === 401) {
        await handleApiAuthOrError(err, 'Session expired');
      }
    }
  }, [isStaffOrAdmin, canChat, handleApiAuthOrError]);

  const loadRoomMessages = useCallback(
    async (code: string) => {
      if (!isStaffOrAdmin || !canChat || !code) return;
      try {
        const res = await apiFetch<{ messages: ChatMessage[] }>(
          `/api/chat/messages?roomCode=${encodeURIComponent(code)}`
        );
        setRoomMessages(res.messages || []);
      } catch (err: any) {
        if (err?.status === 401) {
          await handleApiAuthOrError(err, 'Session expired');
        }
      }
    },
    [isStaffOrAdmin, canChat, handleApiAuthOrError]
  );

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
    if (canChat) loadChatRooms();
    if (canPayments) loadPaymentMethods();
  }, [isStaffOrAdmin, canChat, canPayments, loadOverview, loadChatRooms, loadPaymentMethods]);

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
    if (tab === 'payments_chat') {
      if (canPayments) loadPaymentMethods();
      if (canChat) loadChatRooms();
    }
  }, [
    isStaffOrAdmin,
    tab,
    canOrders,
    canCustomers,
    canStaff,
    canPayments,
    canChat,
    loadOverview,
    loadOrders,
    loadCustomers,
    loadStaffMembers,
    loadPaymentMethods,
    loadChatRooms,
  ]);

  // Poll overview notifications every 20s and live chat every 3s when open
  useEffect(() => {
    if (!isStaffOrAdmin) return;
    const timer = window.setInterval(() => {
      loadOverview();
    }, 20000);
    return () => window.clearInterval(timer);
  }, [isStaffOrAdmin, loadOverview]);

  useEffect(() => {
    if (!isStaffOrAdmin || !canChat || tab !== 'payments_chat' || paymentsChatSubTab !== 'chat') return;
    const timer = window.setInterval(() => {
      loadChatRooms();
      if (selectedRoomCode) loadRoomMessages(selectedRoomCode);
    }, 3000);
    return () => window.clearInterval(timer);
  }, [isStaffOrAdmin, canChat, tab, paymentsChatSubTab, selectedRoomCode, loadChatRooms, loadRoomMessages]);

  useEffect(() => {
    if (
      isStaffOrAdmin &&
      canChat &&
      tab === 'payments_chat' &&
      paymentsChatSubTab === 'chat' &&
      selectedRoomCode
    ) {
      loadRoomMessages(selectedRoomCode);
    }
  }, [selectedRoomCode, tab, paymentsChatSubTab, isStaffOrAdmin, canChat, loadRoomMessages]);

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
          category: newCategory,
          brand: newBrand,
          condition: newCondition,
          model_tag: newModelTag,
          price_egp: Number(newPriceEgp),
          image_url: finalImageUrl,
          customizable: newCustomizable,
          in_stock: newInStock,
          cpu: newCpu || newAutoBenchmark.cpu,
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
      setNewModelTag('');
      setNewPriceEgp('');
      setNewImages([IMAGE_PRESETS[0].url]);
      setNewCpu('');
      setNewGpu('');
      setNewRamGb('');
      setNewStorageGb('');
      setNewRefreshHz('');
      setManualBenchOverride(false);
      setNewBenchScore('');
      setNewGamingScore('');
      setNewProdScore('');
      setStatusMessage('تمت إضافة المنتج وحساب مؤشر الأداء بنجاح.');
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
    setEditCategory(p.category);
    setEditBrand(p.brand);
    setEditCondition(p.condition);
    setEditModelTag(p.model_tag);
    setEditPriceEgp(String(p.price_egp));
    setEditImages(getProductImages(p.image_url));
    setEditInStock(p.in_stock);
    setEditCustomizable(p.customizable);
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
          category: editCategory,
          brand: editBrand,
          condition: editCondition,
          model_tag: editModelTag,
          price_egp: Number(editPriceEgp),
          image_url: finalImageUrl,
          in_stock: editInStock,
          customizable: editCustomizable,
          cpu: editCpu,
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

  const handleSendStaffReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!staffReply.trim() || !selectedRoomCode || sendingReply) return;
    setSendingReply(true);
    setErrorMessage('');
    try {
      const res = await apiFetch<{ message: ChatMessage }>('/api/chat/send', {
        method: 'POST',
        body: JSON.stringify({
          roomCode: selectedRoomCode,
          senderType: 'staff',
          senderName: user?.name || 'دعم PC Zone Store',
          messageText: staffReply.trim(),
        }),
      });
      setStaffReply('');
      if (res?.message) {
        setRoomMessages((prev) =>
          prev.some((m) => m.id === res.message.id) ? prev : [...prev, res.message]
        );
      }
      await loadRoomMessages(selectedRoomCode);
      await loadChatRooms();
    } catch (err: any) {
      await handleApiAuthOrError(err, 'فشل إرسال الرد');
    } finally {
      setSendingReply(false);
    }
  };

  const handleToggleRoomStatus = async (room: ChatRoom) => {
    const nextStatus = room.status === 'closed' ? 'open' : 'closed';
    try {
      await apiFetch(`/api/admin/chat/rooms/${encodeURIComponent(room.room_code)}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      await loadChatRooms();
      await loadOverview();
    } catch (err: any) {
      await handleApiAuthOrError(err, 'فشل تحديث حالة المحادثة');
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
  };

  const handleSavePaymentMethod = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    setStatusMessage('');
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
        setStatusMessage('تم تحديث وسيلة الدفع بنجاح.');
      } else {
        await apiFetch('/api/admin/payment-methods', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        setStatusMessage('تمت إضافة وسيلة الدفع الجديدة بنجاح.');
      }
      resetPaymentMethodForm();
      await loadPaymentMethods();
      await onRefreshPaymentMethods?.();
    } catch (err: any) {
      await handleApiAuthOrError(err, 'فشل حفظ وسيلة الدفع.');
    } finally {
      setPmSaving(false);
    }
  };

  const handleTogglePaymentMethodActive = async (pm: PaymentMethodRecord) => {
    setErrorMessage('');
    setStatusMessage('');
    try {
      await apiFetch(`/api/admin/payment-methods/${pm.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ is_active: !pm.is_active }),
      });
      await loadPaymentMethods();
      await onRefreshPaymentMethods?.();
    } catch (err: any) {
      await handleApiAuthOrError(err, 'فشل تحديث وسيلة الدفع');
    }
  };

  const handleDeletePaymentMethod = async (id: number) => {
    setErrorMessage('');
    setStatusMessage('');
    try {
      await apiFetch(`/api/admin/payment-methods/${id}`, { method: 'DELETE' });
      if (editingPmId === id) resetPaymentMethodForm();
      setStatusMessage('تم حذف وسيلة الدفع.');
      await loadPaymentMethods();
      await onRefreshPaymentMethods?.();
    } catch (err: any) {
      await handleApiAuthOrError(err, 'فشل حذف وسيلة الدفع');
    }
  };

  const navigateFromAlert = (target: AdminAlertItem['targetTab']) => {
    setNotificationsOpen(false);
    if (target === 'chat') {
      setTab('payments_chat');
      setPaymentsChatSubTab('chat');
      return;
    }
    if (target === 'payments') {
      setTab('payments_chat');
      setPaymentsChatSubTab('payments');
      return;
    }
    if (target === 'store' || target === 'orders' || target === 'products' || target === 'customers' || target === 'staff' || target === 'overview') {
      setTab(target);
    }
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
  const activeRoom = rooms.find((r) => r.room_code === selectedRoomCode);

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
                setTab(item.id);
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
              {item.id === 'payments_chat' && canChat && overviewSummary.openChatsCount > 0 && (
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
    <div dir="rtl" className="min-h-screen bg-[#F4F7FA] dark:bg-[#09111e] text-slate-900 dark:text-slate-100 flex">
      {/* Desktop Right Sidebar (RTL) */}
      <aside className="hidden lg:block w-64 xl:w-72 shrink-0 border-e border-slate-200 dark:border-slate-800 sticky top-0 h-screen">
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
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Topbar */}
        <header className="sticky top-0 z-30 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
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
            {/* Notifications Bell */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotificationsOpen((v) => !v)}
                aria-label={`التنبيهات (${alerts.length})`}
                aria-expanded={notificationsOpen}
                className="relative w-10 h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:border-[#0099E5] flex items-center justify-center cursor-pointer"
              >
                <Bell className="w-4 h-4 text-slate-700 dark:text-slate-200" />
                {alerts.length > 0 && (
                  <span className="absolute -top-1.5 -start-1.5 min-w-[19px] h-[19px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-extrabold flex items-center justify-center font-mono-num">
                    {alerts.length}
                  </span>
                )}
              </button>

              {notificationsOpen && (
                <div className="absolute end-0 top-full mt-2 w-80 max-w-[90vw] rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl z-40 overflow-hidden">
                  <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                    <span className="text-xs font-extrabold text-slate-900 dark:text-white">
                      التنبيهات النشطة ({alerts.length})
                    </span>
                    <button
                      type="button"
                      onClick={loadOverview}
                      className="text-[11px] font-bold text-[#0099E5] hover:underline cursor-pointer"
                    >
                      تحديث
                    </button>
                  </div>
                  <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                    {alerts.length === 0 ? (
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
                            onClick={() => setTab(item.id)}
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
                  {CATEGORIES.map((c) => (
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
                              {CATEGORIES.find((c) => c.id === p.category)?.labelAr || p.category}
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
                    <label className="block text-xs font-bold mb-1">الفئة *</label>
                    <select
                      value={newCategory}
                      onChange={(e) => setNewCategory(e.target.value as ProductCategory)}
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
                    >
                      {CATEGORIES.map((c) => (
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
                      placeholder="Lenovo / Dell / HP / Asus"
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
                        placeholder="G10"
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold mb-1">المواصفات (إنجليزي)</label>
                    <input
                      type="text"
                      dir="ltr"
                      value={newSpecsEn}
                      onChange={(e) => setNewSpecsEn(e.target.value)}
                      placeholder="Core i7 · 16GB RAM · 512GB SSD"
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm text-start"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold mb-1">المواصفات (عربي)</label>
                    <input
                      type="text"
                      value={newSpecsAr}
                      onChange={(e) => setNewSpecsAr(e.target.value)}
                      placeholder="معالج Core i7 · رام 16 جيجا · هارد 512 SSD"
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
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

              {/* Catalog Table */}
              <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-start border-collapse">
                    <thead className="bg-slate-50 dark:bg-slate-800/70 text-xs font-bold text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
                      <tr>
                        <th className="py-3 px-4 text-start">المنتج</th>
                        <th className="py-3 px-4 text-start">الفئة</th>
                        <th className="py-3 px-4 text-start">الأداء</th>
                        <th className="py-3 px-4 text-start">السعر</th>
                        <th className="py-3 px-4 text-start">التوفر</th>
                        <th className="py-3 px-4 text-start">إجراءات</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {products.map((p) => {
                        const est = estimateHardwareBenchmark(p);
                        const score = p.benchmark_score || est.benchmark_score;
                        const tier = (p.performance_tier || est.performance_tier) as PerformanceTier;
                        const primaryImg = getPrimaryProductImage(p.image_url);
                        return (
                          <tr key={p.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30">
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
                              {CATEGORIES.find((c) => c.id === p.category)?.labelAr || p.category}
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
                      })}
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
                                      setSelectedRoomCode(c.chatRoomCode!);
                                      setTab('payments_chat');
                                      setPaymentsChatSubTab('chat');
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
                                    className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-[#0099E5]"
                                  >
                                    <Phone className="w-3.5 h-3.5" />
                                  </a>
                                )}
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

          {/* SECTION 7: PAYMENT METHODS & LIVE CHAT */}
          {tab === 'payments_chat' && (canPayments || canChat) && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
                {canPayments && (
                  <button
                    type="button"
                    onClick={() => setPaymentsChatSubTab('payments')}
                    className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                      paymentsChatSubTab === 'payments'
                        ? 'bg-[#162A45] text-white'
                        : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    <CreditCard className="w-4 h-4" />
                    <span>طرق الدفع</span>
                  </button>
                )}
                {canChat && (
                  <button
                    type="button"
                    onClick={() => setPaymentsChatSubTab('chat')}
                    className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                      paymentsChatSubTab === 'chat'
                        ? 'bg-[#162A45] text-white'
                        : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    <MessageSquare className="w-4 h-4" />
                    <span>المحادثات المباشرة ({rooms.length})</span>
                  </button>
                )}
              </div>

              {paymentsChatSubTab === 'payments' && canPayments && (
                <div className="space-y-6">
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

                  <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-extrabold">
                        وسائل الدفع المتاحة ({paymentMethods.length})
                      </h3>
                      <button
                        type="button"
                        onClick={loadPaymentMethods}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold cursor-pointer"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>تحديث</span>
                      </button>
                    </div>

                    {pmLoading ? (
                      <p className="text-xs text-slate-500">جاري التحميل...</p>
                    ) : (
                      <div className="divide-y divide-slate-100 dark:divide-slate-800">
                        {paymentMethods.map((pm) => (
                          <div
                            key={pm.id}
                            className="py-3.5 flex flex-wrap items-center justify-between gap-3"
                          >
                            <div className="space-y-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-bold text-sm text-slate-900 dark:text-white">
                                  {pm.name_ar || pm.name_en}
                                </span>
                                <span className="text-[11px] font-mono-num text-slate-500">
                                  ({pm.code})
                                </span>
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
                    )}
                  </div>
                </div>
              )}

              {paymentsChatSubTab === 'chat' && canChat && (
                <div className="grid grid-cols-1 md:grid-cols-12 gap-4 min-h-[460px]">
                  <div className="md:col-span-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3 space-y-2 overflow-y-auto max-h-[520px]">
                    <div className="flex items-center justify-between px-2 py-1">
                      <span className="text-xs font-extrabold text-slate-500">
                        المحادثات ({rooms.length})
                      </span>
                      <button
                        type="button"
                        onClick={loadChatRooms}
                        aria-label="تحديث المحادثات"
                        className="p-1 text-slate-500 hover:text-[#0099E5] cursor-pointer"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    {rooms.length === 0 && (
                      <p className="text-xs text-slate-500 text-center py-8">
                        لا توجد رسائل عملاء بعد.
                      </p>
                    )}
                    {rooms.map((r) => (
                      <button
                        key={r.room_code}
                        type="button"
                        onClick={() => setSelectedRoomCode(r.room_code)}
                        className={`w-full text-start p-3 rounded-xl border transition-colors cursor-pointer ${
                          selectedRoomCode === r.room_code
                            ? 'border-[#0099E5] bg-sky-50 dark:bg-sky-950/40'
                            : 'border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-bold text-slate-900 dark:text-white truncate">
                            {r.customer_name}
                          </span>
                          <span
                            className={`text-[11px] font-extrabold ${
                              r.status === 'closed'
                                ? 'text-slate-500'
                                : 'text-emerald-700 dark:text-emerald-400'
                            }`}
                          >
                            {r.status === 'closed' ? 'مغلق' : 'مفتوح'}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 mt-0.5">
                          <span className="truncate font-mono-num">
                            {r.customer_email || r.customer_phone || r.room_code}
                          </span>
                          {typeof r.messageCount === 'number' && (
                            <span className="font-mono-num font-bold">{r.messageCount}</span>
                          )}
                        </div>
                        {r.lastMessage && (
                          <p className="text-xs text-slate-500 truncate mt-1">
                            {r.lastMessage.sender_type === 'staff' ? '↪ ' : ''}
                            {r.lastMessage.message_text}
                          </p>
                        )}
                      </button>
                    ))}
                  </div>

                  <div className="md:col-span-8 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden max-h-[520px]">
                    <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 flex-wrap">
                      <div>
                        <div className="font-bold text-sm">
                          {activeRoom?.customer_name || 'اختر محادثة لعرض الرسائل'}
                        </div>
                        {activeRoom && (
                          <div className="text-[11px] text-slate-500 font-mono-num">
                            {activeRoom.room_code}
                            {activeRoom.customer_phone ? ` · ${activeRoom.customer_phone}` : ''}
                            {activeRoom.customer_email ? ` · ${activeRoom.customer_email}` : ''}
                          </div>
                        )}
                      </div>

                      {activeRoom && (
                        <button
                          type="button"
                          onClick={() => handleToggleRoomStatus(activeRoom)}
                          className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold hover:border-[#0099E5] cursor-pointer"
                        >
                          {activeRoom.status === 'closed' ? 'إعادة فتح المحادثة' : 'إغلاق المحادثة'}
                        </button>
                      )}
                    </div>

                    <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50 dark:bg-slate-950">
                      {roomMessages.map((msg) => {
                        const isStaff = msg.sender_type === 'staff';
                        return (
                          <div
                            key={msg.id}
                            className={`flex flex-col ${isStaff ? 'items-end' : 'items-start'}`}
                          >
                            <span className="text-[10px] font-semibold text-slate-400 mb-0.5 px-1">
                              {msg.sender_name}
                            </span>
                            <div
                              className={`max-w-[80%] rounded-2xl px-3.5 py-2 text-xs sm:text-sm ${
                                isStaff
                                  ? 'bg-[#162A45] text-white'
                                  : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white'
                              }`}
                            >
                              {msg.message_text}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    <form
                      onSubmit={handleSendStaffReply}
                      className="p-3 border-t border-slate-200 dark:border-slate-800 flex items-center gap-2"
                    >
                      <input
                        type="text"
                        value={staffReply}
                        onChange={(e) => setStaffReply(e.target.value)}
                        placeholder="اكتب رد فريق الدعم..."
                        className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm"
                      />
                      <button
                        type="submit"
                        disabled={sendingReply || !staffReply.trim() || !selectedRoomCode}
                        className="px-4 py-2.5 rounded-xl bg-[#0099E5] hover:bg-[#162A45] text-white text-xs font-bold flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                      >
                        <Send className="w-4 h-4" />
                        <span>إرسال</span>
                      </button>
                    </form>
                  </div>
                </div>
              )}
            </div>
          )}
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
          <div className="w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-5 sm:p-7 space-y-4">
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
                    {CATEGORIES.map((c) => (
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
                <div>
                  <label className="block text-xs font-bold mb-1">المواصفات (EN)</label>
                  <input
                    type="text"
                    dir="ltr"
                    value={editSpecsEn}
                    onChange={(e) => setEditSpecsEn(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm text-start"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">المواصفات (AR)</label>
                  <input
                    type="text"
                    value={editSpecsAr}
                    onChange={(e) => setEditSpecsAr(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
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
