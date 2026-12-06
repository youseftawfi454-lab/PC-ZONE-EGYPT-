export type StaffPermissionKey =
  | 'manage_products'
  | 'manage_orders'
  | 'manage_chat'
  | 'view_customers'
  | 'manage_payments'
  | 'manage_staff'
  | 'manage_settings';

export type StaffPermissions = Record<StaffPermissionKey, boolean>;

export const ALL_PERMISSION_KEYS: StaffPermissionKey[] = [
  'manage_products',
  'manage_orders',
  'manage_chat',
  'view_customers',
  'manage_payments',
  'manage_staff',
  'manage_settings',
];

export const DEFAULT_STAFF_PERMISSIONS: StaffPermissions = {
  manage_products: true,
  manage_orders: true,
  manage_chat: true,
  view_customers: true,
  manage_payments: false,
  manage_staff: false,
  manage_settings: false,
};

export const ADMIN_FULL_PERMISSIONS: StaffPermissions = {
  manage_products: true,
  manage_orders: true,
  manage_chat: true,
  view_customers: true,
  manage_payments: true,
  manage_staff: true,
  manage_settings: true,
};

export const PERMISSION_DEFINITIONS: Array<{
  key: StaffPermissionKey;
  labelAr: string;
  labelEn: string;
  descAr: string;
  descEn: string;
  sensitive?: boolean;
}> = [
  {
    key: 'manage_products',
    labelAr: 'إدارة المنتجات والمخزون',
    labelEn: 'Products & Inventory',
    descAr: 'إضافة وتعديل وحذف المنتجات وتحديث المخزون والصور',
    descEn: 'Add, edit, delete products and manage stock & images',
  },
  {
    key: 'manage_orders',
    labelAr: 'إدارة الطلبات والشحن',
    labelEn: 'Orders & Shipping',
    descAr: 'متابعة الطلبات وتغيير حالات التجهيز والشحن والتسليم',
    descEn: 'View customer orders and update shipping statuses',
  },
  {
    key: 'manage_chat',
    labelAr: 'محادثات العملاء المباشرة',
    labelEn: 'Live Customer Chat',
    descAr: 'استقبال والرد على رسائل العملاء وإدارة المحادثات',
    descEn: 'Reply to customer inquiries and manage chat rooms',
  },
  {
    key: 'view_customers',
    labelAr: 'عرض قاعدة العملاء (CRM)',
    labelEn: 'Customers CRM',
    descAr: 'الاطلاع على بيانات العملاء وسجل مشترياتهم وفواتيرهم',
    descEn: 'Access customer profiles, spend totals, and order history',
  },
  {
    key: 'manage_payments',
    labelAr: 'إدارة طرق الدفع',
    labelEn: 'Payment Methods',
    descAr: 'تفعيل/تعطيل أو تعديل وسائل الدفع والحسابات البنكية',
    descEn: 'Enable, configure, or edit checkout payment methods',
    sensitive: true,
  },
  {
    key: 'manage_staff',
    labelAr: 'إدارة الموظفين والصلاحيات',
    labelEn: 'Staff & Permissions',
    descAr: 'إضافة أو إيقاف الموظفين وتعديل صلاحياتهم (حساس)',
    descEn: 'Create, suspend staff and modify permissions (sensitive)',
    sensitive: true,
  },
  {
    key: 'manage_settings',
    labelAr: 'إعدادات النظام المتقدمة',
    labelEn: 'System Settings',
    descAr: 'الإعدادات العامة والتهيئة الحساسة للمتجر',
    descEn: 'High-level system configuration',
    sensitive: true,
  },
];

export function normalizePermissions(
  raw: unknown,
  role: 'customer' | 'staff' | 'admin' = 'staff'
): StaffPermissions {
  if (role === 'admin') {
    return { ...ADMIN_FULL_PERMISSIONS };
  }
  if (role === 'customer') {
    return {
      manage_products: false,
      manage_orders: false,
      manage_chat: false,
      view_customers: false,
      manage_payments: false,
      manage_staff: false,
      manage_settings: false,
    };
  }

  let parsed: Record<string, unknown> = {};
  if (typeof raw === 'string') {
    try {
      const obj = JSON.parse(raw);
      if (obj && typeof obj === 'object') parsed = obj as Record<string, unknown>;
    } catch {
      parsed = {};
    }
  } else if (raw && typeof raw === 'object') {
    parsed = raw as Record<string, unknown>;
  }

  const out: StaffPermissions = { ...DEFAULT_STAFF_PERMISSIONS };
  for (const key of ALL_PERMISSION_KEYS) {
    if (typeof parsed[key] === 'boolean') {
      out[key] = parsed[key] as boolean;
    }
  }
  return out;
}

export function hasPermission(
  user: {
    role?: string;
    is_active?: boolean;
    permissions?: Partial<StaffPermissions> | string | null;
  } | null | undefined,
  permission: StaffPermissionKey
): boolean {
  if (!user || user.is_active === false) return false;
  if (user.role === 'admin') return true;
  if (user.role !== 'staff') return false;
  const perms = normalizePermissions(user.permissions, 'staff');
  return perms[permission] === true;
}

export interface OrderStatusMeta {
  value: 'pending' | 'confirmed' | 'shipped' | 'delivered' | 'cancelled';
  labelAr: string;
  labelEn: string;
  tone: 'amber' | 'sky' | 'indigo' | 'emerald' | 'rose';
}

export const ORDER_STATUS_LIST: OrderStatusMeta[] = [
  { value: 'pending', labelAr: 'جديد', labelEn: 'New / Pending', tone: 'amber' },
  { value: 'confirmed', labelAr: 'قيد التجهيز', labelEn: 'Preparing', tone: 'sky' },
  { value: 'shipped', labelAr: 'قيد الشحن / لم يصل بعد', labelEn: 'Shipping / In Transit', tone: 'indigo' },
  { value: 'delivered', labelAr: 'مكتمل', labelEn: 'Completed', tone: 'emerald' },
  { value: 'cancelled', labelAr: 'ملغي', labelEn: 'Cancelled', tone: 'rose' },
];

export function getOrderStatusMeta(status: string): OrderStatusMeta {
  const lower = String(status || '').toLowerCase();
  return (
    ORDER_STATUS_LIST.find((s) => s.value === lower) || {
      value: 'pending',
      labelAr: status || 'جديد',
      labelEn: status || 'Pending',
      tone: 'amber',
    }
  );
}

export interface CrmOrderSummary {
  id: number;
  order_code: string;
  user_id: number | null;
  customer_name: string;
  customer_phone: string;
  customer_email: string;
  city: string;
  address: string;
  payment_method: string;
  total_egp: number;
  status: string;
  created_at: string;
}

export interface CrmUserSummary {
  id: number;
  name: string;
  phone: string;
  email: string;
  default_address?: string;
  created_at?: string;
}

export interface CrmChatRoomSummary {
  room_code: string;
  user_id: number | null;
  customer_phone: string;
}

export interface CrmCustomerRecord {
  key: string;
  userId: number | null;
  isRegistered: boolean;
  name: string;
  phone: string;
  email: string;
  defaultAddress: string;
  orderCount: number;
  totalSpentEgp: number;
  lastOrderAt: string | null;
  chatRoomCode: string | null;
  orders: CrmOrderSummary[];
}

function normalizePhoneKey(phone: string): string {
  return String(phone || '').replace(/[\s\-+]/g, '').replace(/^0020/, '0').replace(/^20/, '0');
}

export function aggregateCustomersCrm(
  users: CrmUserSummary[],
  orders: CrmOrderSummary[],
  chatRooms: CrmChatRoomSummary[] = []
): CrmCustomerRecord[] {
  const map = new Map<string, CrmCustomerRecord>();
  const userIdToKey = new Map<number, string>();
  const emailToKey = new Map<string, string>();
  const phoneToKey = new Map<string, string>();

  for (const u of users) {
    const emailNorm = String(u.email || '').trim().toLowerCase();
    const phoneNorm = normalizePhoneKey(u.phone);
    const key = `user:${u.id}`;
    const room = chatRooms.find(
      (r) => r.user_id === u.id || (phoneNorm && normalizePhoneKey(r.customer_phone) === phoneNorm)
    );
    map.set(key, {
      key,
      userId: u.id,
      isRegistered: true,
      name: u.name,
      phone: u.phone,
      email: u.email,
      defaultAddress: u.default_address || '',
      orderCount: 0,
      totalSpentEgp: 0,
      lastOrderAt: null,
      chatRoomCode: room?.room_code || null,
      orders: [],
    });
    userIdToKey.set(u.id, key);
    if (emailNorm) emailToKey.set(emailNorm, key);
    if (phoneNorm) phoneToKey.set(phoneNorm, key);
  }

  for (const o of orders) {
    const emailNorm = String(o.customer_email || '').trim().toLowerCase();
    const phoneNorm = normalizePhoneKey(o.customer_phone);

    let key =
      (o.user_id ? userIdToKey.get(o.user_id) : undefined) ||
      (emailNorm ? emailToKey.get(emailNorm) : undefined) ||
      (phoneNorm ? phoneToKey.get(phoneNorm) : undefined);

    if (!key) {
      key = emailNorm ? `guest-email:${emailNorm}` : phoneNorm ? `guest-phone:${phoneNorm}` : `order:${o.id}`;
      const room = chatRooms.find((r) => phoneNorm && normalizePhoneKey(r.customer_phone) === phoneNorm);
      map.set(key, {
        key,
        userId: null,
        isRegistered: false,
        name: o.customer_name,
        phone: o.customer_phone,
        email: o.customer_email || '',
        defaultAddress: [o.city, o.address].filter(Boolean).join(' — '),
        orderCount: 0,
        totalSpentEgp: 0,
        lastOrderAt: null,
        chatRoomCode: room?.room_code || null,
        orders: [],
      });
      if (emailNorm) emailToKey.set(emailNorm, key);
      if (phoneNorm) phoneToKey.set(phoneNorm, key);
    }

    const rec = map.get(key)!;
    rec.orders.push(o);
    rec.orderCount += 1;
    if (String(o.status || '').toLowerCase() !== 'cancelled') {
      rec.totalSpentEgp += Number(o.total_egp || 0);
    }
    if (!rec.lastOrderAt || (o.created_at && new Date(o.created_at).getTime() > new Date(rec.lastOrderAt).getTime())) {
      rec.lastOrderAt = o.created_at;
    }
    if (!rec.defaultAddress && o.address) {
      rec.defaultAddress = [o.city, o.address].filter(Boolean).join(' — ');
    }
  }

  return Array.from(map.values()).sort((a, b) => {
    const tA = a.lastOrderAt ? new Date(a.lastOrderAt).getTime() : 0;
    const tB = b.lastOrderAt ? new Date(b.lastOrderAt).getTime() : 0;
    if (tB !== tA) return tB - tA;
    return b.totalSpentEgp - a.totalSpentEgp;
  });
}
