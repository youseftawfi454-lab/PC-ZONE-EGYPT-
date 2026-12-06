import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  CreditCard,
  Gauge,
  KeyRound,
  LogOut,
  MessageSquare,
  Monitor,
  Package,
  Pencil,
  Plus,
  RefreshCw,
  Send,
  ShieldCheck,
  ShoppingBag,
  Trash2,
  UserCheck,
  UserX,
  Users,
  X,
} from 'lucide-react';
import { CATEGORIES, type Lang } from '../i18n/translations.ts';
import {
  apiFetch,
  setAuthToken,
  type ApiUser,
  type ChatMessage,
  type ChatRoom,
  type OrderRecord,
  type PaymentMethodRecord,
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

interface StaffMember {
  id: number;
  name: string;
  phone: string;
  email: string;
  role: 'admin' | 'staff';
  is_active: boolean;
  created_at?: string;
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

  const [tab, setTab] = useState<'products' | 'orders' | 'payments' | 'chat' | 'staff'>('products');
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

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

  // Orders State
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);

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

  // Staff Team State (Admin only)
  const [staffList, setStaffList] = useState<StaffMember[]>([]);
  const [staffLoading, setStaffLoading] = useState(false);
  const [staffName, setStaffName] = useState('');
  const [staffEmail, setStaffEmail] = useState('');
  const [staffPhone, setStaffPhone] = useState('');
  const [staffPassword, setStaffPassword] = useState('');
  const [addingStaff, setAddingStaff] = useState(false);
  const [updatingStaffId, setUpdatingStaffId] = useState<number | null>(null);
  const [resetPasswordId, setResetPasswordId] = useState<number | null>(null);
  const [resetPasswordValue, setResetPasswordValue] = useState('');

  const isStaffOrAdmin = (user?.role === 'admin' || user?.role === 'staff') && user?.is_active !== false;
  const isAdminOnly = user?.role === 'admin' && user?.is_active !== false;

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

  const handleApiAuthOrError = async (err: any, fallbackMessage: string) => {
    if (err?.status === 401) {
      setAuthToken(null);
      setAuthError(
        lang === 'ar'
          ? 'انتهت صلاحية الجلسة. يرجى تسجيل الدخول مرة أخرى.'
          : 'Your admin session expired. Please sign in again.'
      );
      await onLogout?.();
      return;
    }
    setErrorMessage(err?.message || fallbackMessage);
  };

  useEffect(() => {
    apiFetch<{ needsSetup: boolean }>('/api/admin/status')
      .then((res) => setNeedsSetup(res.needsSetup))
      .catch(() => setNeedsSetup(false));
  }, []);

  const loadOrders = async () => {
    if (!isStaffOrAdmin) return;
    setOrdersLoading(true);
    try {
      const res = await apiFetch<{ orders: OrderRecord[] }>('/api/admin/orders');
      setOrders(res.orders || []);
    } catch (err: any) {
      await handleApiAuthOrError(err, lang === 'ar' ? 'تعذر تحميل الطلبات.' : 'Failed to load orders.');
    } finally {
      setOrdersLoading(false);
    }
  };

  const loadPaymentMethods = async () => {
    if (!isStaffOrAdmin) return;
    setPmLoading(true);
    try {
      const res = await apiFetch<{ paymentMethods: PaymentMethodRecord[] }>('/api/admin/payment-methods');
      setPaymentMethods(res.paymentMethods || []);
    } catch (err: any) {
      await handleApiAuthOrError(
        err,
        lang === 'ar' ? 'تعذر تحميل طرق الدفع.' : 'Failed to load payment methods.'
      );
    } finally {
      setPmLoading(false);
    }
  };

  const loadChatRooms = async () => {
    if (!isStaffOrAdmin) return;
    try {
      const res = await apiFetch<{ rooms: ChatRoom[] }>('/api/chat/rooms');
      setRooms(res.rooms || []);
      if (!selectedRoomCode && res.rooms && res.rooms.length > 0) {
        setSelectedRoomCode(res.rooms[0].room_code);
      }
    } catch (err: any) {
      if (err?.status === 401) {
        await handleApiAuthOrError(err, 'Session expired');
      }
    }
  };

  const loadRoomMessages = async (code: string) => {
    if (!isStaffOrAdmin || !code) return;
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
  };

  const loadStaffMembers = async () => {
    if (!isAdminOnly) return;
    setStaffLoading(true);
    try {
      const res = await apiFetch<{ staff: StaffMember[] }>('/api/admin/staff');
      setStaffList(res.staff || []);
    } catch (err: any) {
      await handleApiAuthOrError(err, lang === 'ar' ? 'تعذر تحميل حسابات الموظفين.' : 'Failed to load staff accounts.');
    } finally {
      setStaffLoading(false);
    }
  };

  useEffect(() => {
    if (!isStaffOrAdmin) return;
    loadChatRooms();
    loadPaymentMethods();
  }, [isStaffOrAdmin]);

  useEffect(() => {
    setStatusMessage('');
    setErrorMessage('');
    setAuthPassword('');
    setResetPasswordId(null);
    setResetPasswordValue('');
    if (!isAdminOnly) {
      setStaffList([]);
      if (tab === 'staff') {
        setTab('products');
      }
    }
  }, [user?.id, isAdminOnly]);

  useEffect(() => {
    if (!isStaffOrAdmin) return;
    setErrorMessage('');
    if (tab === 'orders') loadOrders();
    if (tab === 'payments') loadPaymentMethods();
    if (tab === 'chat') loadChatRooms();
    if (tab === 'staff' && isAdminOnly) loadStaffMembers();
  }, [isStaffOrAdmin, isAdminOnly, tab]);

  useEffect(() => {
    if (!isStaffOrAdmin || tab !== 'chat') return;
    const timer = window.setInterval(() => {
      loadChatRooms();
      if (selectedRoomCode) loadRoomMessages(selectedRoomCode);
    }, 3000);
    return () => window.clearInterval(timer);
  }, [isStaffOrAdmin, tab, selectedRoomCode]);

  useEffect(() => {
    if (isStaffOrAdmin && tab === 'chat' && selectedRoomCode) {
      loadRoomMessages(selectedRoomCode);
    }
  }, [selectedRoomCode, tab, isStaffOrAdmin]);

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
        setAuthError(
          lang === 'ar'
            ? 'هذا الحساب ليس لديه صلاحيات الإدارة أو الدعم.'
            : 'This account does not have Admin or Staff privileges.'
        );
        return;
      }

      setAuthToken(res.token);
      onAuthSuccess(res.user, res.token);
      setNeedsSetup(false);
    } catch (err: any) {
      setAuthError(err.message || 'Authentication failed');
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
      setErrorMessage(err.message || 'Image upload failed');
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
      const finalBench = manualBenchOverride && newBenchScore ? Number(newBenchScore) : newAutoBenchmark.benchmark_score;
      const finalGaming = manualBenchOverride && newGamingScore ? Number(newGamingScore) : newAutoBenchmark.gaming_score;
      const finalProd = manualBenchOverride && newProdScore ? Number(newProdScore) : newAutoBenchmark.productivity_score;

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
      setStatusMessage(
        lang === 'ar' ? 'تمت إضافة المنتج وحساب مؤشر الأداء بنجاح.' : 'Product and benchmark score added successfully.'
      );
      await onRefreshProducts();
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to add product');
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
      setStatusMessage(lang === 'ar' ? 'تم تحديث بيانات المنتج والمؤشرات.' : 'Product updated successfully.');
      await onRefreshProducts();
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to update product');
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
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to update stock');
    }
  };

  const handleDeleteProduct = async (id: number) => {
    setErrorMessage('');
    try {
      await apiFetch(`/api/admin/products/${id}`, { method: 'DELETE' });
      setConfirmDeleteId(null);
      setStatusMessage(lang === 'ar' ? 'تم حذف المنتج من قاعدة البيانات.' : 'Product removed.');
      await onRefreshProducts();
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to delete product');
    }
  };

  const handleUpdateOrderStatus = async (orderId: number, status: string) => {
    try {
      await apiFetch(`/api/admin/orders/${orderId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      await loadOrders();
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to update order status');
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
          senderName: user?.name || 'PC Zone Store Support',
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
      setErrorMessage(err.message || 'Failed to send reply');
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
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to update chat status');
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
        }),
      });
      setStaffName('');
      setStaffEmail('');
      setStaffPhone('');
      setStaffPassword('');
      setStatusMessage(
        lang === 'ar' ? 'تمت إضافة عضو فريق الدعم بنجاح.' : 'Staff member account added successfully.'
      );
      await loadStaffMembers();
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to add staff member');
    } finally {
      setAddingStaff(false);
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
      setStatusMessage(
        nextActive
          ? lang === 'ar'
            ? `تم تفعيل حساب ${member.name}.`
            : `${member.name} account activated.`
          : lang === 'ar'
            ? `تم إيقاف حساب ${member.name}.`
            : `${member.name} account suspended.`
      );
      await loadStaffMembers();
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to update staff status');
    } finally {
      setUpdatingStaffId(null);
    }
  };

  const handleResetStaffPassword = async (e: React.FormEvent, member: StaffMember) => {
    e.preventDefault();
    if (resetPasswordValue.length < 6) {
      setErrorMessage(
        lang === 'ar'
          ? 'كلمة المرور الجديدة يجب أن تكون 6 أحرف على الأقل.'
          : 'New password must be at least 6 characters.'
      );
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
      setStatusMessage(
        lang === 'ar'
          ? `تم تحديث كلمة مرور ${member.name} بنجاح.`
          : `Password updated for ${member.name}.`
      );
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to reset staff password');
    } finally {
      setUpdatingStaffId(null);
    }
  };

  const handleDeleteStaff = async (id: number) => {
    setErrorMessage('');
    setStatusMessage('');
    try {
      await apiFetch(`/api/admin/staff/${id}`, { method: 'DELETE' });
      setStatusMessage(lang === 'ar' ? 'تم حذف حساب الموظف.' : 'Staff member removed.');
      await loadStaffMembers();
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to remove staff member');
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
        setStatusMessage(
          lang === 'ar' ? 'تم تحديث وسيلة الدفع بنجاح.' : 'Payment method updated successfully.'
        );
      } else {
        await apiFetch('/api/admin/payment-methods', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        setStatusMessage(
          lang === 'ar' ? 'تمت إضافة وسيلة الدفع الجديدة بنجاح.' : 'Payment method added successfully.'
        );
      }
      resetPaymentMethodForm();
      await loadPaymentMethods();
      await onRefreshPaymentMethods?.();
    } catch (err: any) {
      await handleApiAuthOrError(
        err,
        lang === 'ar' ? 'فشل حفظ وسيلة الدفع.' : 'Failed to save payment method.'
      );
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
      await handleApiAuthOrError(err, 'Failed to update payment method');
    }
  };

  const handleDeletePaymentMethod = async (id: number) => {
    setErrorMessage('');
    setStatusMessage('');
    try {
      await apiFetch(`/api/admin/payment-methods/${id}`, { method: 'DELETE' });
      if (editingPmId === id) {
        resetPaymentMethodForm();
      }
      setStatusMessage(lang === 'ar' ? 'تم حذف وسيلة الدفع.' : 'Payment method deleted.');
      await loadPaymentMethods();
      await onRefreshPaymentMethods?.();
    } catch (err: any) {
      await handleApiAuthOrError(err, 'Failed to delete payment method');
    }
  };

  if (!isStaffOrAdmin) {
    return (
      <section className="max-w-md mx-auto px-4 py-12">
        <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-lg p-6 sm:p-8 space-y-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="w-6 h-6 text-[#1d8cd8]" />
              <h1 className="text-xl font-extrabold text-slate-900 dark:text-white">
                {needsSetup
                  ? lang === 'ar'
                    ? 'إعداد حساب المدير لأول مرة'
                    : 'First-Run Admin Setup'
                  : lang === 'ar'
                    ? 'دخول لوحة إدارة PC Zone Store'
                    : 'PC Zone Store Admin Sign In'}
              </h1>
            </div>
            <button
              type="button"
              onClick={onBackToStore}
              className="text-xs font-bold text-[#1d8cd8] hover:underline cursor-pointer"
            >
              {lang === 'ar' ? 'المتجر' : 'Store'}
            </button>
          </div>

          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            {needsSetup
              ? lang === 'ar'
                ? 'أنشئ حساب مدير المتجر الأول لإدارة المنتجات والمخزون وطرق الدفع والطلبات والدردشة المباشرة.'
                : 'Create the initial Store Admin account to manage products, stock availability, payment methods, orders, and live chat.'
              : lang === 'ar'
                ? 'هذه المنطقة مخصصة للإدارة وفريق الدعم فقط. سجّل الدخول للوصول إلى لوحة التحكم.'
                : 'Restricted to Store Administrators and Support Staff. Sign in with your staff or admin credentials.'}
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
                <label className="block text-xs font-bold mb-1">
                  {lang === 'ar' ? 'اسم المدير' : 'Admin Name'}
                </label>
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
              <label className="block text-xs font-bold mb-1">
                {lang === 'ar' ? 'البريد الإلكتروني' : 'Admin / Staff Email'}
              </label>
              <input
                type="email"
                required
                placeholder="admin@pczonestore.com"
                value={authEmail}
                onChange={(e) => setAuthEmail(e.target.value)}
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
                minLength={6}
                value={authPassword}
                onChange={(e) => setAuthPassword(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={authLoading}
              className="w-full py-3 rounded-xl bg-[#1d8cd8] hover:bg-[#1778bc] text-white font-bold text-sm cursor-pointer disabled:opacity-60"
            >
              {authLoading
                ? lang === 'ar'
                  ? 'جاري التنفيذ...'
                  : 'Please wait...'
                : needsSetup
                  ? lang === 'ar'
                    ? 'إنشاء حساب الإدارة وفتح اللوحة'
                    : 'Claim Admin & Open Panel'
                  : lang === 'ar'
                    ? 'دخول لوحة التحكم'
                    : 'Sign In to Dashboard'}
            </button>
          </form>
        </div>
      </section>
    );
  }

  const activeRoom = rooms.find((r) => r.room_code === selectedRoomCode);

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBackToStore}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold hover:border-purple-500 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{lang === 'ar' ? 'العودة للمتجر' : 'Back to Store'}</span>
          </button>
          <div>
            <h1 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white">
              {lang === 'ar' ? 'لوحة تحكم PC Zone Store' : 'PC Zone Store Admin & Staff Dashboard'}
            </h1>
            <p className="text-xs text-slate-500">
              {user.name} ({user.email}) · <span className="uppercase font-bold text-[#1d8cd8]">{user.role}</span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => setTab('products')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
              tab === 'products'
                ? 'bg-[#102944] text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
            }`}
          >
            <Package className="w-4 h-4" />
            <span>{lang === 'ar' ? `المنتجات (${products.length})` : `Products (${products.length})`}</span>
          </button>

          <button
            type="button"
            onClick={() => setTab('orders')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
              tab === 'orders'
                ? 'bg-[#102944] text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
            }`}
          >
            <ShoppingBag className="w-4 h-4" />
            <span>{lang === 'ar' ? 'الطلبات' : 'Orders'}</span>
          </button>

          <button
            type="button"
            onClick={() => setTab('payments')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
              tab === 'payments'
                ? 'bg-[#102944] text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
            }`}
          >
            <CreditCard className="w-4 h-4" />
            <span>{lang === 'ar' ? 'طرق الدفع' : 'Payment Methods'}</span>
          </button>

          <button
            type="button"
            onClick={() => setTab('chat')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
              tab === 'chat'
                ? 'bg-[#102944] text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
            }`}
          >
            <MessageSquare className="w-4 h-4" />
            <span>
              {lang === 'ar' ? `الدردشة المباشرة (${rooms.length})` : `Live Chat (${rooms.length})`}
            </span>
          </button>

          {isAdminOnly && (
            <button
              type="button"
              onClick={() => setTab('staff')}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                tab === 'staff'
                  ? 'bg-[#102944] text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
              }`}
            >
              <Users className="w-4 h-4" />
              <span>{lang === 'ar' ? 'الموظفون' : 'Staff'}</span>
            </button>
          )}

          {onLogout && (
            <button
              type="button"
              onClick={() => onLogout()}
              aria-label={lang === 'ar' ? 'تسجيل الخروج' : 'Sign Out'}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 hover:border-rose-400 hover:text-rose-600 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>{lang === 'ar' ? 'خروج' : 'Sign Out'}</span>
            </button>
          )}
        </div>
      </div>

      {statusMessage && (
        <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 px-4 py-3 text-sm font-semibold text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" />
          <span>{statusMessage}</span>
        </div>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 px-4 py-3 text-sm font-semibold text-rose-700 dark:text-rose-300"
        >
          {errorMessage}
        </div>
      )}

      {/* TAB 1: PRODUCTS & BENCHMARKS */}
      {tab === 'products' && (
        <div className="space-y-6">
          <form
            onSubmit={handleAddProduct}
            className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4"
          >
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <Plus className="w-4 h-4 text-purple-600" />
              <span>{lang === 'ar' ? 'إضافة منتج جديد + حساب الأداء' : 'Add New Product & Benchmark'}</span>
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              <div>
                <label className="block text-xs font-bold mb-1">
                  {lang === 'ar' ? 'اسم المنتج (إنجليزي) *' : 'Product Title (English) *'}
                </label>
                <input
                  type="text"
                  required
                  value={newNameEn}
                  onChange={(e) => setNewNameEn(e.target.value)}
                  placeholder="HP ProBook 450 G10 - Core i7..."
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold mb-1">
                  {lang === 'ar' ? 'اسم المنتج (عربي)' : 'Product Title (Arabic)'}
                </label>
                <input
                  type="text"
                  value={newNameAr}
                  onChange={(e) => setNewNameAr(e.target.value)}
                  placeholder="لابتوب HP ProBook 450 G10..."
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold mb-1">
                  {lang === 'ar' ? 'السعر بالجنيه المصري (EGP) *' : 'Price (EGP) *'}
                </label>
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
                <label className="block text-xs font-bold mb-1">
                  {lang === 'ar' ? 'الفئة *' : 'Category *'}
                </label>
                <select
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value as ProductCategory)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {lang === 'ar' ? c.labelAr : c.labelEn}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold mb-1">
                  {lang === 'ar' ? 'العلامة التجارية *' : 'Brand *'}
                </label>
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
                  <label className="block text-xs font-bold mb-1">
                    {lang === 'ar' ? 'الحالة' : 'Condition'}
                  </label>
                  <select
                    value={newCondition}
                    onChange={(e) => setNewCondition(e.target.value as 'New' | 'Used')}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
                  >
                    <option value="New">New</option>
                    <option value="Used">Used</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">
                    {lang === 'ar' ? 'رمز الموديل' : 'Model Tag'}
                  </label>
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
                <label className="block text-xs font-bold mb-1">
                  {lang === 'ar' ? 'المواصفات (إنجليزي)' : 'Specs (English)'}
                </label>
                <input
                  type="text"
                  value={newSpecsEn}
                  onChange={(e) => setNewSpecsEn(e.target.value)}
                  placeholder="Core i7 · 16GB RAM · 512GB SSD"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold mb-1">
                  {lang === 'ar' ? 'المواصفات (عربي)' : 'Specs (Arabic)'}
                </label>
                <input
                  type="text"
                  value={newSpecsAr}
                  onChange={(e) => setNewSpecsAr(e.target.value)}
                  placeholder="معالج Core i7 · رام 16 جيجا · هارد 512 SSD"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold mb-1">
                  {lang === 'ar' ? 'صور المنتج (إضافة وحذف)' : 'Product Images (Add & Remove)'}
                </label>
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
                          className="absolute top-1 right-1 p-1 rounded-full bg-rose-600 text-white opacity-90 hover:opacity-100 cursor-pointer shadow"
                          title={lang === 'ar' ? 'إزالة الصورة' : 'Remove Image'}
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <label className="px-3 py-2 rounded-xl bg-purple-700 hover:bg-purple-800 text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1.5">
                      <Plus className="w-4 h-4" />
                      <span>{lang === 'ar' ? 'رفع صورة من الجهاز' : 'Upload Image File'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        className="hidden"
                        onChange={(e) => handleUploadFile(e, false)}
                      />
                    </label>

                    <div className="flex-1 min-w-[200px] flex items-center gap-1.5">
                      <input
                        type="url"
                        placeholder={lang === 'ar' ? 'أو أدخل رابط صورة URL' : 'Or paste image URL'}
                        value={imageUrlInput}
                        onChange={(e) => setImageUrlInput(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => handleAddUrl(false)}
                        className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
                      >
                        {lang === 'ar' ? 'إضافة' : 'Add URL'}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Hardware Specs & Auto-Calculated Benchmark Section */}
            <div className="rounded-2xl border border-purple-200 dark:border-purple-900/60 bg-purple-50/40 dark:bg-purple-950/20 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-extrabold text-purple-800 dark:text-purple-300">
                  <Gauge className="w-4 h-4" />
                  <span>
                    {lang === 'ar'
                      ? 'مواصفات الهاردوير ومؤشر الأداء التقديري'
                      : 'Hardware Specs & Estimated Benchmark'}
                  </span>
                </div>
                <div className="text-xs font-bold text-slate-700 dark:text-slate-200">
                  {lang === 'ar' ? 'التقدير التلقائي:' : 'Auto Estimate:'}{' '}
                  <span className="font-mono-num text-purple-700 dark:text-purple-300 font-extrabold">
                    {newAutoBenchmark.benchmark_score}/100 ({getTierLabel(newAutoBenchmark.performance_tier, lang)})
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                <div>
                  <label className="block text-[11px] font-bold mb-1">CPU</label>
                  <input
                    type="text"
                    value={newCpu}
                    onChange={(e) => setNewCpu(e.target.value)}
                    placeholder="Intel Core i7-13700H"
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold mb-1">GPU</label>
                  <input
                    type="text"
                    value={newGpu}
                    onChange={(e) => setNewGpu(e.target.value)}
                    placeholder="NVIDIA RTX 4060 8GB"
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold mb-1">RAM (GB)</label>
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
                  <label className="block text-[11px] font-bold mb-1">Storage (GB)</label>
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
                  <label className="block text-[11px] font-bold mb-1">Refresh (Hz)</label>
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
                    className="w-4 h-4 accent-purple-700"
                  />
                  <span>
                    {lang === 'ar'
                      ? 'تعديل درجات البنشمارك يدوياً'
                      : 'Manually adjust benchmark scores'}
                  </span>
                </label>

                {manualBenchOverride && (
                  <div className="flex items-center gap-2 flex-wrap">
                    <label className="text-[11px] font-bold">
                      Overall:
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
                      Gaming:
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
                      Productivity:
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
                    className="w-4 h-4 accent-purple-700"
                  />
                  <span>{lang === 'ar' ? 'متوفر (In Stock)' : 'In Stock'}</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newCustomizable}
                    onChange={(e) => setNewCustomizable(e.target.checked)}
                    className="w-4 h-4 accent-purple-700"
                  />
                  <span>{lang === 'ar' ? 'قابل للتخصيص (RAM/SSD)' : 'Customizable (RAM/SSD)'}</span>
                </label>
              </div>

              <button
                type="submit"
                disabled={addingProduct}
                className="px-6 py-2.5 rounded-xl bg-purple-700 hover:bg-purple-800 text-white text-sm font-bold cursor-pointer disabled:opacity-60"
              >
                {addingProduct
                  ? lang === 'ar'
                    ? 'جاري الحفظ...'
                    : 'Saving...'
                  : lang === 'ar'
                    ? 'إضافة المنتج'
                    : 'Add Product'}
              </button>
            </div>
          </form>

          {/* Catalog Table with Benchmark Score, Edit, Stock Toggle & Delete */}
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-start border-collapse">
                <thead className="bg-slate-50 dark:bg-slate-800/70 text-xs font-bold text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="py-3 px-4">{lang === 'ar' ? 'المنتج' : 'Product'}</th>
                    <th className="py-3 px-4">{lang === 'ar' ? 'الفئة' : 'Category'}</th>
                    <th className="py-3 px-4">{lang === 'ar' ? 'الأداء' : 'Benchmark'}</th>
                    <th className="py-3 px-4">{lang === 'ar' ? 'السعر' : 'Price'}</th>
                    <th className="py-3 px-4">{lang === 'ar' ? 'حالة التوفر' : 'Stock Status'}</th>
                    <th className="py-3 px-4">{lang === 'ar' ? 'إجراءات' : 'Actions'}</th>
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
                                alt={p.name_en}
                                referrerPolicy="no-referrer"
                                className="w-12 h-10 object-contain bg-white rounded-lg p-0.5 border border-slate-100 shrink-0"
                              />
                            ) : (
                              <div className="w-12 h-10 flex items-center justify-center bg-slate-100 dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700 text-purple-400 shrink-0">
                                <Monitor className="w-5 h-5" />
                              </div>
                            )}
                            <div className="min-w-0">
                              <div className="font-bold text-slate-900 dark:text-white truncate">
                                {lang === 'ar' ? p.name_ar : p.name_en}
                              </div>
                              <div className="text-xs text-slate-500">
                                {p.brand} · {p.condition} · {p.sku}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-xs font-semibold capitalize">
                          {p.category.replace('_', ' ')}
                        </td>
                        <td className="py-3 px-4 text-xs whitespace-nowrap">
                          <span className="font-mono-num font-extrabold text-purple-700 dark:text-purple-300">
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
                            className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-colors whitespace-nowrap cursor-pointer ${
                              p.in_stock
                                ? 'border-emerald-500/60 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-100'
                                : 'border-rose-500/60 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-400 hover:bg-rose-100'
                            }`}
                          >
                            {p.in_stock
                              ? lang === 'ar'
                                ? 'متوفر — انقر للتغيير'
                                : 'In Stock — Toggle'
                              : lang === 'ar'
                                ? 'غير متوفر — انقر للتغيير'
                                : 'Out of Stock — Toggle'}
                          </button>
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEditModal(p)}
                              aria-label={`Edit ${p.name_en}`}
                              className="p-2 rounded-lg text-purple-700 dark:text-purple-400 hover:bg-purple-50 dark:hover:bg-purple-950/40 cursor-pointer"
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
                                  {lang === 'ar' ? 'تأكيد الحذف' : 'Confirm'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs cursor-pointer"
                                >
                                  {lang === 'ar' ? 'إلغاء' : 'Cancel'}
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(p.id)}
                                aria-label={`Delete ${p.name_en}`}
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

      {/* TAB 2: ORDERS */}
      {tab === 'orders' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-extrabold">
              {lang === 'ar' ? 'طلبات العملاء' : 'Customer Orders'} ({orders.length})
            </h2>
            <button
              type="button"
              onClick={loadOrders}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>{lang === 'ar' ? 'تحديث' : 'Refresh'}</span>
            </button>
          </div>

          {ordersLoading ? (
            <p className="text-sm text-slate-500">{lang === 'ar' ? 'جاري التحميل...' : 'Loading...'}</p>
          ) : orders.length === 0 ? (
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-10 text-center text-slate-500">
              {lang === 'ar' ? 'لا توجد طلبات حتى الآن.' : 'No orders yet.'}
            </div>
          ) : (
            <div className="space-y-3">
              {orders.map((order) => (
                <div
                  key={order.id}
                  className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <span className="font-mono-num font-extrabold text-purple-700 dark:text-purple-400">
                        {order.order_code}
                      </span>
                      <span className="mx-2 text-slate-400">·</span>
                      <span className="font-bold text-sm">{order.customer_name}</span>
                      <span className="mx-2 text-slate-400">·</span>
                      <span className="font-mono-num text-xs">{order.customer_phone}</span>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="font-mono-num font-extrabold text-sm">
                        {formatEgpPrice(order.total_egp)}
                      </span>
                      <select
                        value={order.status}
                        onChange={(e) => handleUpdateOrderStatus(order.id, e.target.value)}
                        aria-label={`Order status for ${order.order_code}`}
                        className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs font-bold"
                      >
                        <option value="pending">Pending</option>
                        <option value="confirmed">Confirmed</option>
                        <option value="shipped">Shipped</option>
                        <option value="delivered">Delivered</option>
                        <option value="cancelled">Cancelled</option>
                      </select>
                    </div>
                  </div>

                  <div className="text-xs text-slate-600 dark:text-slate-300 grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div>
                      <strong>{lang === 'ar' ? 'العنوان:' : 'Address:'}</strong> {order.city} — {order.address}
                    </div>
                    <div>
                      <strong>{lang === 'ar' ? 'الدفع:' : 'Payment:'}</strong>{' '}
                      {order.payment_method === 'visa_mastercard'
                        ? lang === 'ar'
                          ? 'فيزا / ماستركارد'
                          : 'Visa & Mastercard'
                        : order.payment_method === 'instapay'
                          ? 'InstaPay'
                          : order.payment_method === 'cod'
                            ? lang === 'ar'
                              ? 'الدفع عند الاستلام'
                              : 'Cash on Delivery'
                            : order.payment_method}
                      {order.wallet_provider && ` · ${order.wallet_provider}`}
                      {order.payment_sender_name &&
                        ` · ${
                          order.payment_method === 'visa_mastercard'
                            ? lang === 'ar'
                              ? 'حامل البطاقة'
                              : 'Cardholder'
                            : lang === 'ar'
                              ? 'المرسل'
                              : 'Sender'
                        }: ${order.payment_sender_name}`}
                      {(order.payment_sender_phone || order.sender_phone) &&
                        ` · ${order.payment_sender_phone || order.sender_phone}`}
                      {order.tx_reference && ` · Ref: ${order.tx_reference}`}
                    </div>
                  </div>

                  {order.payment_screenshot_url && (
                    <div className="p-2.5 rounded-xl bg-purple-50/70 dark:bg-purple-950/30 border border-purple-200 dark:border-purple-800 flex items-center gap-3">
                      <a
                        href={order.payment_screenshot_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="shrink-0 group"
                      >
                        <img
                          src={order.payment_screenshot_url}
                          alt="Transfer Screenshot"
                          className="w-16 h-16 object-cover rounded-lg border border-purple-300 dark:border-purple-700 group-hover:opacity-90"
                        />
                      </a>
                      <div className="text-xs">
                        <div className="font-bold text-purple-900 dark:text-purple-200 flex items-center gap-1.5">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                          <span>{lang === 'ar' ? 'سكرين شوت تحويل المبلغ' : 'Transfer Screenshot Proof'}</span>
                        </div>
                        <a
                          href={order.payment_screenshot_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-purple-700 dark:text-purple-400 font-extrabold hover:underline mt-0.5 inline-block"
                        >
                          {lang === 'ar' ? 'معاينة السكرين بالحجم الكامل' : 'View Full Screenshot'}
                        </a>
                      </div>
                    </div>
                  )}

                  {order.items && order.items.length > 0 && (
                    <div className="border-t border-slate-100 dark:border-slate-800 pt-2 text-xs space-y-1">
                      {order.items.map((item) => (
                        <div key={item.id} className="flex justify-between">
                          <span>
                            {item.quantity}x {lang === 'ar' ? item.product_name_ar : item.product_name_en}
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
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB: PAYMENT METHODS MANAGER */}
      {tab === 'payments' && (
        <div className="space-y-6">
          <form
            onSubmit={handleSavePaymentMethod}
            className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                <CreditCard className="w-4 h-4 text-[#1d8cd8]" />
                <span>
                  {editingPmId
                    ? lang === 'ar'
                      ? 'تعديل وسيلة الدفع'
                      : 'Edit Payment Method'
                    : lang === 'ar'
                      ? 'إضافة وسيلة دفع جديدة'
                      : 'Add New Payment Method'}
                </span>
              </h2>
              {editingPmId && (
                <button
                  type="button"
                  onClick={resetPaymentMethodForm}
                  className="text-xs font-bold text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                >
                  {lang === 'ar' ? 'إلغاء التعديل' : 'Cancel Edit'}
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs font-bold mb-1">
                  {lang === 'ar' ? 'الكود البرمجي (مثل bank_transfer) *' : 'Method Code (e.g. bank_transfer) *'}
                </label>
                <input
                  type="text"
                  required
                  disabled={Boolean(editingPmId)}
                  value={pmCode}
                  onChange={(e) => setPmCode(e.target.value)}
                  placeholder="bank_transfer"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs font-mono-num disabled:opacity-60"
                />
              </div>

              <div>
                <label className="block text-xs font-bold mb-1">
                  {lang === 'ar' ? 'الاسم (إنجليزي) *' : 'Display Name (EN) *'}
                </label>
                <input
                  type="text"
                  required
                  value={pmNameEn}
                  onChange={(e) => setPmNameEn(e.target.value)}
                  placeholder="Bank Transfer (CIB / NBE)"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-bold mb-1">
                  {lang === 'ar' ? 'الاسم (عربي)' : 'Display Name (AR)'}
                </label>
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
                  <label className="block text-xs font-bold mb-1">
                    {lang === 'ar' ? 'الأيقونة' : 'Icon Type'}
                  </label>
                  <select
                    value={pmIconType}
                    onChange={(e) => setPmIconType(e.target.value as 'instapay' | 'card' | 'cod' | 'custom')}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-2 text-xs"
                  >
                    <option value="instapay">InstaPay</option>
                    <option value="card">Card / Visa</option>
                    <option value="cod">COD</option>
                    <option value="custom">Custom</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">
                    {lang === 'ar' ? 'الترتيب' : 'Order'}
                  </label>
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
                <label className="block text-xs font-bold mb-1">
                  {lang === 'ar' ? 'الوصف المختصر (إنجليزي)' : 'Short Description (EN)'}
                </label>
                <input
                  type="text"
                  value={pmDescEn}
                  onChange={(e) => setPmDescEn(e.target.value)}
                  placeholder="Direct bank transfer"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-bold mb-1">
                  {lang === 'ar' ? 'الوصف المختصر (عربي)' : 'Short Description (AR)'}
                </label>
                <input
                  type="text"
                  value={pmDescAr}
                  onChange={(e) => setPmDescAr(e.target.value)}
                  placeholder="تحويل بنكي مباشر"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-bold mb-1">
                  {lang === 'ar' ? 'عنوان الحساب / المرجع (إنجليزي)' : 'Account Label (EN)'}
                </label>
                <input
                  type="text"
                  value={pmAccountLabelEn}
                  onChange={(e) => setPmAccountLabelEn(e.target.value)}
                  placeholder="Account / IPA / IBAN"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-bold mb-1">
                  {lang === 'ar' ? 'قيمة الحساب (تظهر للعميل)' : 'Account Value (Shown at Checkout)'}
                </label>
                <input
                  type="text"
                  value={pmAccountValue}
                  onChange={(e) => setPmAccountValue(e.target.value)}
                  placeholder="pczonestore@instapay"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs font-mono-num"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-bold mb-1">
                  {lang === 'ar' ? 'التعليمات للعميل (إنجليزي)' : 'Customer Instructions (EN)'}
                </label>
                <input
                  type="text"
                  value={pmInstrEn}
                  onChange={(e) => setPmInstrEn(e.target.value)}
                  placeholder="Transfer the total amount and attach confirmation..."
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-bold mb-1">
                  {lang === 'ar' ? 'التعليمات للعميل (عربي)' : 'Customer Instructions (AR)'}
                </label>
                <input
                  type="text"
                  value={pmInstrAr}
                  onChange={(e) => setPmInstrAr(e.target.value)}
                  placeholder="حول إجمالي المبلغ وأرفق صورة التحويل..."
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
                    className="w-4 h-4 accent-[#1d8cd8]"
                  />
                  <span>{lang === 'ar' ? 'مفعل في الدفع' : 'Active at Checkout'}</span>
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={pmRequiresSenderName}
                    onChange={(e) => setPmRequiresSenderName(e.target.checked)}
                    className="w-4 h-4 accent-[#1d8cd8]"
                  />
                  <span>{lang === 'ar' ? 'يتطلب اسم المرسل' : 'Require Sender Name'}</span>
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={pmRequiresSenderPhone}
                    onChange={(e) => setPmRequiresSenderPhone(e.target.checked)}
                    className="w-4 h-4 accent-[#1d8cd8]"
                  />
                  <span>{lang === 'ar' ? 'يتطلب رقم الهاتف' : 'Require Phone'}</span>
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={pmRequiresTxRef}
                    onChange={(e) => setPmRequiresTxRef(e.target.checked)}
                    className="w-4 h-4 accent-[#1d8cd8]"
                  />
                  <span>{lang === 'ar' ? 'يتطلب رقم مرجعي' : 'Require Ref #'}</span>
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={pmRequiresScreenshot}
                    onChange={(e) => setPmRequiresScreenshot(e.target.checked)}
                    className="w-4 h-4 accent-[#1d8cd8]"
                  />
                  <span>{lang === 'ar' ? 'يتطلب سكرين شوت' : 'Require Screenshot'}</span>
                </label>
              </div>

              <button
                type="submit"
                disabled={pmSaving}
                className="px-5 py-2.5 rounded-xl bg-[#1d8cd8] hover:bg-[#1778bc] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                {pmSaving
                  ? lang === 'ar'
                    ? 'جاري الحفظ...'
                    : 'Saving...'
                  : editingPmId
                    ? lang === 'ar'
                      ? 'حفظ التعديلات'
                      : 'Update Payment Method'
                    : lang === 'ar'
                      ? 'إضافة وسيلة الدفع'
                      : 'Add Payment Method'}
              </button>
            </div>
          </form>

          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold">
                {lang === 'ar' ? 'وسائل الدفع المفعلة والمتاحة' : 'Configured Payment Methods'} (
                {paymentMethods.length})
              </h3>
              <button
                type="button"
                onClick={loadPaymentMethods}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>{lang === 'ar' ? 'تحديث' : 'Refresh'}</span>
              </button>
            </div>

            {pmLoading ? (
              <p className="text-xs text-slate-500">{lang === 'ar' ? 'جاري التحميل...' : 'Loading...'}</p>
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
                          {lang === 'ar' ? pm.name_ar : pm.name_en}
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-[10px] font-mono-num font-bold text-slate-600 dark:text-slate-300">
                          {pm.code}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            pm.is_active
                              ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                              : 'bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300'
                          }`}
                        >
                          {pm.is_active
                            ? lang === 'ar'
                              ? 'مفعل'
                              : 'Active'
                            : lang === 'ar'
                              ? 'معطل'
                              : 'Disabled'}
                        </span>
                      </div>
                      <div className="text-xs text-slate-500">
                        {lang === 'ar' ? pm.description_ar : pm.description_en}
                        {pm.account_value && (
                          <span className="ms-2 font-mono-num font-bold text-[#1d8cd8]">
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
                            ? 'border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-300 hover:bg-amber-50'
                            : 'border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50'
                        }`}
                      >
                        {pm.is_active
                          ? lang === 'ar'
                            ? 'تعطيل'
                            : 'Disable'
                          : lang === 'ar'
                            ? 'تفعيل'
                            : 'Enable'}
                      </button>

                      <button
                        type="button"
                        onClick={() => startEditPaymentMethod(pm)}
                        aria-label={`Edit payment method ${pm.code}`}
                        className="p-2 rounded-lg text-[#1d8cd8] hover:bg-sky-50 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>

                      {pm.code !== 'cod' && (
                        <button
                          type="button"
                          onClick={() => handleDeletePaymentMethod(pm.id)}
                          aria-label={`Delete payment method ${pm.code}`}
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

      {/* TAB 3: LIVE CHAT INBOX */}
      {tab === 'chat' && (
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 min-h-[460px]">
          {/* Rooms List */}
          <div className="md:col-span-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3 space-y-2 overflow-y-auto max-h-[520px]">
            <div className="flex items-center justify-between px-2 py-1">
              <span className="text-xs font-extrabold text-slate-500">
                {lang === 'ar' ? 'المحادثات' : 'Conversations'} ({rooms.length})
              </span>
              <button
                type="button"
                onClick={loadChatRooms}
                aria-label="Refresh chats"
                className="p-1 text-slate-500 hover:text-purple-700 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
              </button>
            </div>
            {rooms.length === 0 && (
              <p className="text-xs text-slate-500 text-center py-8">
                {lang === 'ar' ? 'لا توجد رسائل عملاء بعد.' : 'No customer chat rooms yet.'}
              </p>
            )}
            {rooms.map((r) => (
              <button
                key={r.room_code}
                type="button"
                onClick={() => setSelectedRoomCode(r.room_code)}
                className={`w-full text-start p-3 rounded-xl border transition-colors cursor-pointer ${
                  selectedRoomCode === r.room_code
                    ? 'border-purple-600 bg-purple-50 dark:bg-purple-950/40'
                    : 'border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-slate-900 dark:text-white truncate">
                    {r.customer_name}
                  </span>
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase ${
                      r.status === 'closed'
                        ? 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                        : 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400'
                    }`}
                  >
                    {r.status}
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

          {/* Active Conversation Thread */}
          <div className="md:col-span-8 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden max-h-[520px]">
            <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 flex-wrap">
              <div>
                <div className="font-bold text-sm">
                  {activeRoom?.customer_name ||
                    (lang === 'ar' ? 'اختر محادثة' : 'Select a conversation')}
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
                  className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold hover:border-purple-500 cursor-pointer"
                >
                  {activeRoom.status === 'closed'
                    ? lang === 'ar'
                      ? 'إعادة فتح المحادثة'
                      : 'Reopen Room'
                    : lang === 'ar'
                      ? 'إغلاق المحادثة'
                      : 'Mark Closed'}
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
                          ? 'bg-purple-700 text-white'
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
                placeholder={lang === 'ar' ? 'اكتب رد الدعم الفني...' : 'Type staff reply...'}
                className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm"
              />
              <button
                type="submit"
                disabled={sendingReply || !staffReply.trim() || !selectedRoomCode}
                className="px-4 py-2.5 rounded-xl bg-purple-700 hover:bg-purple-800 text-white text-xs font-bold flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
              >
                <Send className="w-4 h-4" />
                <span>{lang === 'ar' ? 'رد' : 'Reply'}</span>
              </button>
            </form>
          </div>
        </div>
      )}

      {/* TAB 4: STAFF MANAGEMENT (ADMIN ONLY) */}
      {tab === 'staff' && isAdminOnly && (
        <div className="space-y-6">
          <form
            onSubmit={handleAddStaff}
            className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4"
          >
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <Users className="w-4 h-4 text-purple-600" />
              <span>{lang === 'ar' ? 'إضافة موظف دعم / مبيعات' : 'Add Support Staff Account'}</span>
            </h2>
            <p className="text-xs text-slate-500">
              {lang === 'ar'
                ? 'يمكن لموظفي الدعم الرد على محادثات العملاء وإدارة الطلبات والمنتجات عبر /admin.'
                : 'Staff accounts can sign in at /admin to reply to Live Chat customers, manage orders, and update catalog products.'}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs font-bold mb-1">
                  {lang === 'ar' ? 'الاسم *' : 'Staff Name *'}
                </label>
                <input
                  type="text"
                  required
                  value={staffName}
                  onChange={(e) => setStaffName(e.target.value)}
                  placeholder="Sara Support"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">
                  {lang === 'ar' ? 'البريد الإلكتروني *' : 'Staff Email *'}
                </label>
                <input
                  type="email"
                  required
                  value={staffEmail}
                  onChange={(e) => setStaffEmail(e.target.value)}
                  placeholder="support@pczonestore.com"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">
                  {lang === 'ar' ? 'رقم الهاتف' : 'Phone'}
                </label>
                <input
                  type="tel"
                  value={staffPhone}
                  onChange={(e) => setStaffPhone(e.target.value)}
                  placeholder="01001122334"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm font-mono-num"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">
                  {lang === 'ar' ? 'كلمة المرور *' : 'Password *'}
                </label>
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
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={addingStaff}
                className="px-5 py-2.5 rounded-xl bg-purple-700 hover:bg-purple-800 text-white text-sm font-bold cursor-pointer disabled:opacity-60"
              >
                {addingStaff
                  ? lang === 'ar'
                    ? 'جاري الحفظ...'
                    : 'Adding...'
                  : lang === 'ar'
                    ? 'إضافة موظف'
                    : 'Create Staff Account'}
              </button>
            </div>
          </form>

          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-3">
            <h3 className="text-sm font-extrabold">
              {lang === 'ar' ? 'حسابات الموظفين' : 'Staff Accounts'} ({staffList.length})
            </h3>
            {staffLoading ? (
              <p className="text-xs text-slate-500">{lang === 'ar' ? 'جاري التحميل...' : 'Loading...'}</p>
            ) : staffList.length === 0 ? (
              <p className="text-xs text-slate-500 py-2">
                {lang === 'ar'
                  ? 'لا توجد حسابات موظفين حالياً. يمكنك إضافة موظف جديد من النموذج أعلاه.'
                  : 'No staff accounts yet. Create a staff account using the form above.'}
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {staffList.map((member) => (
                  <div key={member.id} className="py-3.5 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="font-bold text-sm text-slate-900 dark:text-white flex flex-wrap items-center gap-2">
                          <span>{member.name}</span>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-purple-100 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300">
                            {member.role}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              member.is_active
                                ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                                : 'bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300'
                            }`}
                          >
                            {member.is_active
                              ? lang === 'ar'
                                ? 'نشط'
                                : 'Active'
                              : lang === 'ar'
                                ? 'موقوف'
                                : 'Suspended'}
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
                            aria-label={
                              member.is_active
                                ? `Suspend ${member.name}`
                                : `Activate ${member.name}`
                            }
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer disabled:opacity-50 ${
                              member.is_active
                                ? 'border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/40'
                                : 'border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/40'
                            }`}
                          >
                            {member.is_active ? (
                              <>
                                <UserX className="w-3.5 h-3.5" />
                                <span>{lang === 'ar' ? 'إيقاف' : 'Suspend'}</span>
                              </>
                            ) : (
                              <>
                                <UserCheck className="w-3.5 h-3.5" />
                                <span>{lang === 'ar' ? 'تفعيل' : 'Activate'}</span>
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
                            aria-label={`Reset password for ${member.name}`}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold hover:border-purple-500 cursor-pointer"
                          >
                            <KeyRound className="w-3.5 h-3.5" />
                            <span>{lang === 'ar' ? 'تغيير كلمة المرور' : 'Reset Password'}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleDeleteStaff(member.id)}
                            aria-label={`Remove ${member.name}`}
                            className="p-2 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      )}
                    </div>

                    {resetPasswordId === member.id && (
                      <form
                        onSubmit={(e) => handleResetStaffPassword(e, member)}
                        className="flex flex-wrap items-center gap-2 pt-1 bg-slate-50 dark:bg-slate-800/60 p-3 rounded-xl"
                      >
                        <input
                          type="password"
                          required
                          minLength={6}
                          value={resetPasswordValue}
                          onChange={(e) => setResetPasswordValue(e.target.value)}
                          placeholder={
                            lang === 'ar' ? 'كلمة المرور الجديدة (6+ أحرف)' : 'New password (min 6 chars)'
                          }
                          aria-label={`New password for ${member.name}`}
                          className="flex-1 min-w-[200px] rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs"
                        />
                        <button
                          type="submit"
                          disabled={updatingStaffId === member.id}
                          className="px-3.5 py-1.5 rounded-lg bg-purple-700 hover:bg-purple-800 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                        >
                          {lang === 'ar' ? 'حفظ' : 'Save'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setResetPasswordId(null);
                            setResetPasswordValue('');
                          }}
                          className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-bold cursor-pointer"
                        >
                          {lang === 'ar' ? 'إلغاء' : 'Cancel'}
                        </button>
                      </form>
                    )}
                  </div>
                ))}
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
          aria-label={`Edit ${editingProduct.name_en}`}
        >
          <div className="w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-5 sm:p-7 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
                {lang === 'ar' ? 'تعديل المنتج والمواصفات' : 'Edit Product & Benchmark'}
              </h2>
              <button
                type="button"
                onClick={() => setEditingProduct(null)}
                aria-label={lang === 'ar' ? 'إغلاق' : 'Close'}
                className="p-2 rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold mb-1">
                    {lang === 'ar' ? 'الاسم (إنجليزي)' : 'Title (EN)'}
                  </label>
                  <input
                    type="text"
                    required
                    value={editNameEn}
                    onChange={(e) => setEditNameEn(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">
                    {lang === 'ar' ? 'الاسم (عربي)' : 'Title (AR)'}
                  </label>
                  <input
                    type="text"
                    value={editNameAr}
                    onChange={(e) => setEditNameAr(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">
                    {lang === 'ar' ? 'السعر (EGP)' : 'Price (EGP)'}
                  </label>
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
                  <label className="block text-xs font-bold mb-1">
                    {lang === 'ar' ? 'الفئة' : 'Category'}
                  </label>
                  <select
                    value={editCategory}
                    onChange={(e) => setEditCategory(e.target.value as ProductCategory)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {lang === 'ar' ? c.labelAr : c.labelEn}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Brand</label>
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
                    <label className="block text-xs font-bold mb-1">Condition</label>
                    <select
                      value={editCondition}
                      onChange={(e) => setEditCondition(e.target.value as 'New' | 'Used')}
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
                    >
                      <option value="New">New</option>
                      <option value="Used">Used</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold mb-1">Model</label>
                    <input
                      type="text"
                      value={editModelTag}
                      onChange={(e) => setEditModelTag(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Specs (EN)</label>
                  <input
                    type="text"
                    value={editSpecsEn}
                    onChange={(e) => setEditSpecsEn(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Specs (AR)</label>
                  <input
                    type="text"
                    value={editSpecsAr}
                    onChange={(e) => setEditSpecsAr(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold mb-1">
                  {lang === 'ar' ? 'صور المنتج (إضافة وحذف)' : 'Product Images (Add & Remove)'}
                </label>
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
                          className="absolute top-1 right-1 p-1 rounded-full bg-rose-600 text-white opacity-90 hover:opacity-100 cursor-pointer shadow"
                          title={lang === 'ar' ? 'إزالة الصورة' : 'Remove Image'}
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <label className="px-3 py-2 rounded-xl bg-purple-700 hover:bg-purple-800 text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1.5">
                      <Plus className="w-4 h-4" />
                      <span>{lang === 'ar' ? 'رفع صورة من الجهاز' : 'Upload Image File'}</span>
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
                        placeholder={lang === 'ar' ? 'أو أدخل رابط صورة URL' : 'Or paste image URL'}
                        value={editImageUrlInput}
                        onChange={(e) => setEditImageUrlInput(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => handleAddUrl(true)}
                        className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
                      >
                        {lang === 'ar' ? 'إضافة' : 'Add URL'}
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-purple-200 dark:border-purple-900 bg-purple-50/40 dark:bg-purple-950/20 p-3.5 space-y-3">
                <div className="flex items-center justify-between text-xs font-extrabold">
                  <span className="text-purple-800 dark:text-purple-300">
                    {lang === 'ar' ? 'المواصفات التفصيلية ومؤشر الأداء' : 'Hardware Specs & Benchmark'}
                  </span>
                  <span className="font-mono-num">
                    {lang === 'ar' ? 'تقدير تلقائي:' : 'Auto:'} {editAutoBenchmark.benchmark_score}/100 (
                    {getTierLabel(editAutoBenchmark.performance_tier, lang)})
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  <div>
                    <label className="block text-[11px] font-bold mb-1">CPU</label>
                    <input
                      type="text"
                      value={editCpu}
                      onChange={(e) => setEditCpu(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold mb-1">GPU</label>
                    <input
                      type="text"
                      value={editGpu}
                      onChange={(e) => setEditGpu(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs"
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
                    className="w-4 h-4 accent-purple-700"
                  />
                  <span>
                    {lang === 'ar'
                      ? 'تعديل الدرجات يدوياً (بدلاً من الحساب التلقائي)'
                      : 'Override auto-calculated scores manually'}
                  </span>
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
                      className="w-4 h-4 accent-purple-700"
                    />
                    <span>{lang === 'ar' ? 'متوفر' : 'In Stock'}</span>
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editCustomizable}
                      onChange={(e) => setEditCustomizable(e.target.checked)}
                      className="w-4 h-4 accent-purple-700"
                    />
                    <span>{lang === 'ar' ? 'قابل للتخصيص' : 'Customizable'}</span>
                  </label>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingProduct(null)}
                    className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold cursor-pointer"
                  >
                    {lang === 'ar' ? 'إلغاء' : 'Cancel'}
                  </button>
                  <button
                    type="submit"
                    disabled={savingEdit}
                    className="px-5 py-2 rounded-xl bg-purple-700 hover:bg-purple-800 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                  >
                    {savingEdit
                      ? lang === 'ar'
                        ? 'جاري الحفظ...'
                        : 'Saving...'
                      : lang === 'ar'
                        ? 'حفظ التعديلات'
                        : 'Save Changes'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
};
